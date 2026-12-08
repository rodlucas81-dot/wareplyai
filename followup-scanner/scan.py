"""Follow-up scanner for a decrypted WhatsApp (Android) msgstore.db.

Finds one-on-one chats that went quiet and builds a local HTML report:
  - "Waiting on them": your message was last and nobody answered.
  - "Waiting on you": their message was last and you never replied.

Everything runs locally. Nothing is sent anywhere.

Usage (Windows PowerShell):
  python scan.py --db C:\\wa-scan\\msgstore.db --contacts C:\\wa-scan\\contacts.vcf
  python scan.py --db C:\\wa-scan\\msgstore.db --diagnose
"""

import argparse
import csv
import datetime as dt
import html
import os
import re
import sqlite3
import sys
import webbrowser

# message_type values that are real messages (text, media, docs, etc.).
# Anything else (system notices, calls, ephemeral settings...) is ignored.
REAL_TYPES = (0, 1, 2, 3, 4, 5, 9, 13, 14, 20, 42, 43)
TYPE_LABEL = {
    1: "[imagem]", 2: "[audio]", 3: "[video]", 4: "[contato]", 5: "[localizacao]",
    9: "[documento]", 13: "[gif]", 14: "[contatos]", 20: "[sticker]",
    42: "[imagem unica]", 43: "[video unico]",
}

# Words that suggest a loop was left open when they appear in YOUR last message.
OPEN_LOOP = [
    r"document", r"docs?\b", r"lista", r"list\b", r"manda", r"mandar", r"envia", r"enviar",
    r"send", r"preciso", r"need", r"pre.?approv", r"pre.?aprova", r"aprova", r"approv",
    r"estimat", r"proje[cç]", r"taxa", r"rate", r"bank statement", r"extrato", r"paystub",
    r"w-?2", r"tax return", r"imposto", r"passaporte", r"passport", r"credit", r"credito",
    r"oferta", r"offer", r"contrato", r"contract", r"casa", r"house", r"home", r"imovel",
    r"\?",
]
OPEN_RE = re.compile("|".join(OPEN_LOOP), re.IGNORECASE)

# Short closings that usually mean the chat ended naturally:
# a message of at most 6 words that starts with one of these.
CLOSING_RE = re.compile(
    r"^\W*(ok|okay|blz|beleza|obrigad[oa]|valeu|thanks?|thank you|tmj|top|show|"
    r"perfeito|perfect|great|otimo|de nada|you'?re welcome|abs|abraco|bom dia|boa noite|"
    r"boa tarde|good (morning|night)|feliz|happy|amem|amen)\b(\W+\w+){0,5}\W*$",
    re.IGNORECASE,
)


def digits(s):
    return re.sub(r"\D", "", s or "")


def phone_key(s):
    d = digits(s)
    return d[-10:] if len(d) >= 10 else d


def load_contacts(path):
    """Read a .vcf (phone export) or .csv (Google Contacts export) into {last10digits: name}."""
    names = {}
    if not path:
        return names
    if path.lower().endswith(".vcf"):
        name = None
        with open(path, encoding="utf-8", errors="ignore") as f:
            for raw in f:
                line = raw.strip()
                if line.upper().startswith("BEGIN:VCARD"):
                    name = None
                elif line.upper().startswith("FN"):
                    name = line.split(":", 1)[-1].strip()
                elif line.upper().startswith("TEL") and name:
                    k = phone_key(line.split(":", 1)[-1])
                    if k:
                        names.setdefault(k, name)
    else:
        with open(path, encoding="utf-8-sig", errors="ignore", newline="") as f:
            for row in csv.DictReader(f):
                name = (row.get("Name") or " ".join(
                    x for x in (row.get("First Name"), row.get("Middle Name"), row.get("Last Name")) if x
                )).strip()
                if not name:
                    continue
                for col, val in row.items():
                    if col and "phone" in col.lower() and "value" in col.lower() and val:
                        for part in val.split(":::"):
                            k = phone_key(part)
                            if k:
                                names.setdefault(k, name)
    return names


def table_columns(con, table):
    return {r[1] for r in con.execute(f"pragma table_info({table})")}


def diagnose(con):
    print("Message types (type: count):")
    for t, n in con.execute("select message_type, count(*) from message group by 1 order by 2 desc"):
        print(f"  {t}: {n}")
    print("Chat jid servers (server: count):")
    for s, n in con.execute(
        "select j.server, count(*) from chat c join jid j on j._id = c.jid_row_id group by 1 order by 2 desc"
    ):
        print(f"  {s}: {n}")
    tables = [r[0] for r in con.execute("select name from sqlite_master where type='table' order by 1")]
    print("Tables that may map hidden ids (lid) to phone numbers:", [t for t in tables if "lid" in t or "jid_map" in t])


def lid_map(con):
    """Newer WhatsApp versions may key chats by a hidden id (@lid). Map those back to phone jids if possible."""
    tables = {r[0] for r in con.execute("select name from sqlite_master where type='table'")}
    if "jid_map" in tables:
        cols = table_columns(con, "jid_map")
        if {"lid_row_id", "jid_row_id"} <= cols:
            return dict(con.execute("select lid_row_id, jid_row_id from jid_map"))
    return {}


def fmt_msg(text, mtype):
    if text:
        return text
    return TYPE_LABEL.get(mtype, "[midia]")


def scan(con, silent_days, max_age_days, history):
    now_ms = dt.datetime.now().timestamp() * 1000
    newest = now_ms - silent_days * 86400000
    oldest = now_ms - max_age_days * 86400000 if max_age_days else 0
    jids = {r[0]: (r[1], r[2], r[3]) for r in con.execute("select _id, user, server, raw_string from jid")}
    lmap = lid_map(con)
    has_hidden = "hidden" in table_columns(con, "chat")
    types = ",".join(str(t) for t in REAL_TYPES)

    chats = con.execute(
        "select _id, jid_row_id, archived" + (", hidden" if has_hidden else ", 0") + " from chat"
    ).fetchall()

    results = []
    for chat_id, jid_row, archived, hidden in chats:
        if hidden or jid_row not in jids:
            continue
        user, server, raw = jids[jid_row]
        if server not in ("s.whatsapp.net", "lid"):
            continue  # skip groups, broadcasts, status, channels
        phone = user
        if server == "lid":
            mapped = jids.get(lmap.get(jid_row))
            phone = mapped[0] if mapped else None

        rows = con.execute(
            f"select from_me, timestamp, text_data, message_type from message "
            f"where chat_row_id = ? and message_type in ({types}) and timestamp > 0 "
            f"order by timestamp desc limit ?",
            (chat_id, history),
        ).fetchall()
        if not rows:
            continue
        from_me, ts, text, mtype = rows[0]
        if ts > newest or ts < oldest:
            continue

        if from_me:
            # Trailing run of my messages (everything after their last reply).
            mine = []
            for r in rows:
                if not r[0]:
                    break
                mine.append(fmt_msg(r[2], r[3]))
            joined = " ".join(mine)
            closing = all(CLOSING_RE.match(m) for m in mine)
            open_hits = len(OPEN_RE.findall(joined))
            had_reply = any(not r[0] for r in rows)
            score = (0 if closing else 2) + min(open_hits, 5) + (1 if had_reply else 0)
            kind = "them"
        else:
            closing = bool(text and CLOSING_RE.match(text))
            score = 0 if closing else 3 + (2 if text and "?" in text else 0)
            kind = "you"

        results.append({
            "chat_id": chat_id,
            "kind": kind,
            "phone": phone,
            "raw": raw,
            "ts": ts,
            "days": int((now_ms - ts) / 86400000),
            "score": score,
            "closing": closing,
            "archived": bool(archived),
            "history": [(r[0], r[1], fmt_msg(r[2], r[3])) for r in reversed(rows)],
        })
    return results


AI_SECTIONS = [
    ("esperando_cliente", "Follow-ups abertos (esperando o cliente)"),
    ("promessa_minha", "Promessas suas (o cliente esta esperando vc)"),
    ("encerrado", "Encerrados"),
    ("pessoal", "Pessoais e outros"),
]
PRIO = {"alta": 0, "media": 1, "baixa": 2}


def render(results, names, silent_days, out_path):
    def row_html(r):
        name = names.get(phone_key(r["phone"] or "")) if r["phone"] else None
        who = html.escape(name or ("+" + r["phone"] if r["phone"] else r["raw"]))
        link = f'https://wa.me/{digits(r["phone"])}' if r["phone"] else None
        last = html.escape(r["history"][-1][2][:200])
        hist = "".join(
            f'<div class="m {"me" if fm else "them"}"><span>{dt.datetime.fromtimestamp(ts/1000):%d/%m/%y %H:%M}</span> '
            f"{html.escape(t)}</div>"
            for fm, ts, t in r["history"]
        )
        tags = []
        if r["closing"]:
            tags.append('<span class="tag">parece encerrado</span>')
        if r["archived"]:
            tags.append('<span class="tag">arquivado</span>')
        open_link = f'<a href="{link}" target="_blank">abrir</a>' if link else ""
        ai = r.get("ai")
        extra, low = "", r["closing"]
        if ai:
            tags.insert(0, f'<span class="tag p-{ai["prioridade"]}">{ai["prioridade"]}</span>')
            low = ai["categoria"] in ("encerrado", "pessoal")
            if ai["pendente"]:
                extra += f'<div class="pend">{html.escape(ai["pendente"])}</div>'
            if ai["sugestao"]:
                extra += f'<div class="sug">{html.escape(ai["sugestao"])}</div>'
        return (
            f'<tr class="{"low" if low else ""}"><td>{r["days"]}d</td><td><b>{who}</b> {"".join(tags)}<br>{open_link}</td>'
            f"<td>{extra}{last}<details><summary>ultimas mensagens</summary>{hist}</details></td></tr>"
        )

    def table(rows, title, closed=False):
        body = "".join(row_html(r) for r in rows) or '<tr><td colspan="3">Nada aqui.</td></tr>'
        t = f"<table><tr><th>Silencio</th><th>Contato</th><th>Ultima mensagem</th></tr>{body}</table>"
        if closed:
            return f"<details><summary><h2>{title} ({len(rows)})</h2></summary>{t}</details>"
        return f"<h2>{title} ({len(rows)})</h2>{t}"

    def section(kind, title):
        rows = sorted((r for r in results if r["kind"] == kind and not r.get("ai")), key=lambda r: (-r["score"], r["days"]))
        if not rows and any(r.get("ai") for r in results):
            return ""
        return table(rows, title + (" (ainda nao classificados)" if any(r.get("ai") for r in results) else ""))

    def ai_section(cat, title):
        rows = sorted((r for r in results if r.get("ai", {}).get("categoria") == cat),
                      key=lambda r: (PRIO.get(r["ai"]["prioridade"], 3), r["days"]))
        return table(rows, title, closed=cat in ("encerrado", "pessoal"))

    page = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>Follow-ups</title>
<style>
body{{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#222;max-width:1100px}}
table{{border-collapse:collapse;width:100%;margin-bottom:32px}}
td,th{{border-bottom:1px solid #ddd;padding:8px;vertical-align:top;text-align:left}}
td:first-child{{white-space:nowrap;font-weight:600}}
tr.low{{opacity:.5}} .tag{{font-size:11px;background:#eee;border-radius:4px;padding:1px 5px;margin-left:4px}}
.m{{padding:3px 6px;margin:2px 0;border-radius:4px;font-size:13px}} .me{{background:#dcf8c6;margin-left:40px}}
.them{{background:#f1f1f1;margin-right:40px}} .m span{{color:#888;font-size:11px}} a{{color:#0a7}}
.pend{{font-weight:600;margin-bottom:4px}} .sug{{background:#eef6ff;border-left:3px solid #4a90d9;padding:4px 8px;margin:4px 0;font-size:14px}}
.p-alta{{background:#fdd}} .p-media{{background:#ffe9b3}} summary h2{{display:inline}}
</style></head><body>
<h1>Follow-ups</h1>
<p>Gerado em {dt.datetime.now():%d/%m/%Y %H:%M}. Conversas sem resposta ha mais de {silent_days} dias.
Os mais provaveis de precisar de follow-up aparecem primeiro. Em cinza, conversas que parecem encerradas.</p>
{"".join(ai_section(c, t) for c, t in AI_SECTIONS) if any(r.get("ai") for r in results) else ""}
{section("them", "Esperando o cliente (sua mensagem foi a ultima)")}
{section("you", "Esperando vc (a mensagem do cliente foi a ultima)")}
</body></html>"""
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(page)


def main():
    p = argparse.ArgumentParser(description="Find WhatsApp chats that need a follow-up.")
    p.add_argument("--db", default=r"C:\wa-scan\msgstore.db")
    p.add_argument("--contacts", help=".vcf or Google Contacts .csv export, for names")
    p.add_argument("--silent-days", type=int, default=7, help="minimum days of silence (default 7)")
    p.add_argument("--max-age-days", type=int, default=730, help="ignore chats quiet longer than this; 0 = no limit (default 730)")
    p.add_argument("--history", type=int, default=15, help="messages to show per chat (default 15)")
    p.add_argument("--out", help="report path (default: followups.html next to the db)")
    p.add_argument("--classify", nargs="?", const=-1, type=int, metavar="N",
                   help="sort chats with Claude; N = max new chats this run (omit N for all)")
    p.add_argument("--diagnose", action="store_true", help="print counts only, no report")
    p.add_argument("--no-open", action="store_true", help="don't open the report in the browser")
    a = p.parse_args()

    if not os.path.exists(a.db):
        sys.exit(f"Database not found: {a.db}")
    con = sqlite3.connect(f"file:{a.db}?mode=ro", uri=True)
    if a.diagnose:
        diagnose(con)
        return

    names = load_contacts(a.contacts)
    results = scan(con, a.silent_days, a.max_age_days, a.history)
    if a.classify is not None:
        import classify

        cache = os.path.join(os.path.dirname(os.path.abspath(a.db)), "classified.json")
        classify.classify(results, names, cache, None if a.classify < 0 else a.classify)
    out = a.out or os.path.join(os.path.dirname(os.path.abspath(a.db)), "followups.html")
    render(results, names, a.silent_days, out)
    them = sum(r["kind"] == "them" for r in results)
    print(f"{them} esperando o cliente, {len(results) - them} esperando vc. Relatorio: {out}")
    if names:
        named = sum(1 for r in results if r["phone"] and phone_key(r["phone"]) in names)
        print(f"{named} de {len(results)} com nome do contato.")
    if not a.no_open:
        webbrowser.open("file:///" + out.replace("\\", "/"))


if __name__ == "__main__":
    main()

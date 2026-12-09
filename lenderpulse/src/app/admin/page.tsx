import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/viewer";
import { CATEGORIES, NMLS_SEARCH_URL, nmlsLookupUrl, productLabel, quarterLabel } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { resolveReport, saveSettings, setLenderStatus, setReviewStatus, setUserStatus } from "./actions";

export const metadata = { title: "Admin" };

const TABS = [
  ["users", "Pending users"],
  ["lenders", "Lenders"],
  ["reviews", "Review queue"],
  ["reports", "Reported"],
  ["settings", "Settings"],
] as const;

type Tab = (typeof TABS)[number][0];

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tab: Tab = (TABS.find(([t]) => t === sp.tab)?.[0] ?? "users") as Tab;
  const supabase = await createClient();

  const [users, lenders, queue, reports] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("lenders").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("reviews").select("id", { count: "exact", head: true }).or("status.eq.pending,edited_after_publish.eq.true"),
    supabase.from("review_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);
  const counts: Record<string, number | null> = {
    users: users.count, lenders: lenders.count, reviews: queue.count, reports: reports.count,
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Admin</h1>
      <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {TABS.map(([t, label]) => (
          <Link
            key={t}
            href={`/admin?tab=${t}`}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${t === tab ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
          >
            {label}
            {counts[t] ? ` (${counts[t]})` : ""}
          </Link>
        ))}
      </nav>
      {tab === "users" && <PendingUsers />}
      {tab === "lenders" && <Lenders />}
      {tab === "reviews" && <ReviewQueue />}
      {tab === "reports" && <Reports />}
      {tab === "settings" && <Settings saved={!!sp.saved} />}
    </div>
  );
}

async function PendingUsers() {
  const supabase = await createClient();
  const [{ data: pending }, { data: lenderOptions }] = await Promise.all([
    supabase.from("profiles").select("*").eq("status", "pending").order("created_at"),
    supabase.from("lenders").select("id, name").eq("status", "approved").order("name"),
  ]);
  if (!pending?.length) return <p className="text-slate-600">No pending accounts.</p>;
  return (
    <ul className="space-y-3">
      {pending.map((p) => (
        <li key={p.id} className="card space-y-2 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base font-semibold">{p.full_name}</span>
            <span className="chip">{p.role === "lender_rep" ? "Lender rep" : "Loan officer"}</span>
          </div>
          <div className="text-slate-700">{p.company}</div>
          <div className="break-all text-slate-700">{p.work_email}</div>
          {p.role === "lo" && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>NMLS {p.nmls_id} · licensed in {p.license_state}</span>
              {p.nmls_id && (
                <a href={nmlsLookupUrl(p.nmls_id)} target="_blank" rel="noreferrer" className="font-medium text-brand-700 underline">
                  Look up on NMLS Consumer Access
                </a>
              )}
              <a href={NMLS_SEARCH_URL} target="_blank" rel="noreferrer" className="text-xs text-slate-500 underline">
                NMLS search page
              </a>
            </div>
          )}
          {p.role === "lender_rep" && <div>Says they represent: <strong>{p.requested_lender_name}</strong></div>}
          <div className="text-xs text-slate-500">Signed up {fmtDate(p.created_at)}</div>

          <div className="flex flex-wrap items-end gap-2 pt-1">
            <form action={setUserStatus} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="status" value="approved" />
              {p.role === "lender_rep" && (
                <select name="lender_id" required className="input w-auto" defaultValue="">
                  <option value="" disabled>Link to lender</option>
                  {lenderOptions?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
              <button className="btn-sm border-green-600 text-green-800">Approve</button>
            </form>
            <form action={setUserStatus}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="status" value="rejected" />
              <button className="btn-sm text-red-700">Reject</button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Lenders() {
  const supabase = await createClient();
  const { data: all } = await supabase.from("lenders").select("*").order("status").order("name");
  const pending = (all ?? []).filter((l) => l.status === "pending");
  const rest = (all ?? []).filter((l) => l.status !== "pending");
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="font-semibold">Suggested by LOs</h2>
        {pending.length === 0 && <p className="text-sm text-slate-600">No suggestions waiting.</p>}
        {pending.map((l) => (
          <div key={l.id} className="card space-y-2 text-sm">
            <div className="text-base font-semibold">{l.name}</div>
            {l.nmls_id && <div>NMLS {l.nmls_id}</div>}
            {l.suggestion_note && <p className="text-slate-700">{l.suggestion_note}</p>}
            <div className="flex gap-2">
              <form action={setLenderStatus}>
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="status" value="approved" />
                <button className="btn-sm text-green-800">Approve</button>
              </form>
              <form action={setLenderStatus}>
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="status" value="rejected" />
                <button className="btn-sm text-red-700">Reject</button>
              </form>
              <Link href={`/admin/lenders/${l.id}`} className="btn-sm">Edit details</Link>
            </div>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">All lenders</h2>
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-sm">
          {rest.map((l) => (
            <li key={l.id}>
              <Link href={`/admin/lenders/${l.id}`} className="flex items-center gap-2 px-4 py-2.5 hover:bg-slate-50">
                <span className="flex-1">{l.name}</span>
                {l.status === "rejected" && <span className="chip">rejected</span>}
                {!l.nmls_id && <span className="text-xs text-amber-700">needs details</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

async function ReviewQueue() {
  const supabase = await createClient();
  const { data: reviews } = await supabase
    .from("reviews")
    .select("*, lenders(name)")
    .or("status.eq.pending,edited_after_publish.eq.true")
    .order("created_at");
  if (!reviews?.length) return <p className="text-slate-600">Nothing waiting for review.</p>;
  const ids = reviews.map((r) => r.id);
  const { data: authors } = await supabase.from("review_authors").select("review_id, author_id").in("review_id", ids);
  const authorIds = [...new Set((authors ?? []).map((a) => a.author_id))];
  const { data: profiles } = await supabase.from("profiles").select("id, full_name, company, nmls_id").in("id", authorIds);
  const who = new Map((authors ?? []).map((a) => [a.review_id, profiles?.find((p) => p.id === a.author_id)]));

  return (
    <ul className="space-y-3">
      {reviews.map((r) => {
        const author = who.get(r.id);
        const lender = r.lenders as unknown as { name: string };
        const avg = CATEGORIES.reduce((s, c) => s + r[c.column], 0) / CATEGORIES.length;
        return (
          <li key={r.id} className="card space-y-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-base font-semibold">{lender.name}</span>
              <span className="tabular-nums">{avg.toFixed(1)} / 5</span>
            </div>
            {r.edited_after_publish && r.status === "published" && (
              <div className="rounded bg-blue-50 px-2 py-1 text-xs text-blue-900">Live review edited by its author. Check the new text.</div>
            )}
            {r.is_sample && <div className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Sample review</div>}
            <div className="text-xs text-slate-600">
              By {author ? `${author.full_name}, ${author.company}, NMLS ${author.nmls_id}` : "unknown"} · shows as &quot;{r.author_label}&quot;
            </div>
            <div className="text-xs text-slate-600">
              {[productLabel(r.product), r.state, r.close_quarter ? quarterLabel(r.close_quarter) : null].filter(Boolean).join(" · ")}
            </div>
            {r.went_well && <p><strong>Went well:</strong> {r.went_well}</p>}
            {r.went_wrong && <p><strong>Went wrong:</strong> {r.went_wrong}</p>}
            {r.tip && <p><strong>Tip:</strong> {r.tip}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              <form action={setReviewStatus}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="published" />
                <button className="btn-sm text-green-800">{r.status === "published" ? "Looks fine" : "Publish"}</button>
              </form>
              <form action={setReviewStatus} className="flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value={r.status === "published" ? "hidden" : "rejected"} />
                <input name="note" placeholder="Reason (optional)" className="input h-9 w-40 py-1 text-sm" />
                <button className="btn-sm text-red-700">{r.status === "published" ? "Hide" : "Reject"}</button>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

async function Reports() {
  const supabase = await createClient();
  const { data: reports } = await supabase
    .from("review_reports")
    .select("*, reviews(id, status, went_well, went_wrong, tip, author_label, lenders(name))")
    .eq("status", "open")
    .order("created_at");
  if (!reports?.length) return <p className="text-slate-600">No open reports.</p>;
  return (
    <ul className="space-y-3">
      {reports.map((rep) => {
        const r = rep.reviews as unknown as {
          id: string; status: string; went_well: string | null; went_wrong: string | null; tip: string | null;
          author_label: string; lenders: { name: string };
        };
        return (
          <li key={rep.id} className="card space-y-2 text-sm">
            <div className="font-semibold">{r.lenders.name}</div>
            <div className="rounded bg-red-50 px-2 py-1 text-red-900">Report: {rep.reason}</div>
            <div className="text-xs text-slate-500">Review status: {r.status} · {r.author_label}</div>
            {r.went_well && <p><strong>Went well:</strong> {r.went_well}</p>}
            {r.went_wrong && <p><strong>Went wrong:</strong> {r.went_wrong}</p>}
            {r.tip && <p><strong>Tip:</strong> {r.tip}</p>}
            <div className="flex gap-2">
              <form action={resolveReport}>
                <input type="hidden" name="id" value={rep.id} />
                <input type="hidden" name="review_id" value={r.id} />
                <input type="hidden" name="outcome" value="hide" />
                <button className="btn-sm text-red-700">Hide review</button>
              </form>
              <form action={resolveReport}>
                <input type="hidden" name="id" value={rep.id} />
                <input type="hidden" name="review_id" value={r.id} />
                <input type="hidden" name="outcome" value="dismiss" />
                <button className="btn-sm">Dismiss report</button>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

async function Settings({ saved }: { saved: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value");
  const get = (k: string) => data?.find((d) => d.key === k)?.value;
  return (
    <form action={saveSettings} className="card space-y-4">
      {saved && <p className="text-sm text-green-700">Saved.</p>}
      <label className="flex items-start gap-3">
        <input type="checkbox" name="moderation_required" defaultChecked={get("moderation_required") === true} className="mt-1 size-5" />
        <span>
          <span className="font-medium">Admin check before reviews go live</span>
          <span className="block text-sm text-slate-600">
            On for the launch period. When off, new reviews publish right away; the PII check still runs and reports still come in.
          </span>
        </span>
      </label>
      <div>
        <label className="label" htmlFor="state_label_min_los">Show the reviewer&apos;s state only when at least this many approved LOs share it</label>
        <input id="state_label_min_los" name="state_label_min_los" type="number" min={1} max={1000} defaultValue={Number(get("state_label_min_los") ?? 5)} className="input w-28" />
        <p className="mt-1 text-xs text-slate-500">Below this, reviews show &quot;Verified LO&quot; with no state. Applies to new reviews.</p>
      </div>
      <button className="btn">Save settings</button>
    </form>
  );
}

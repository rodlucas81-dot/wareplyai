import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireApprovedLo } from "@/lib/viewer";
import { PRODUCTS, productLabel, quarterLabel, quarterOf } from "@/lib/constants";
import { fmtScore } from "@/lib/format";

type ScoreRow = { lender_id: string; review_count: number; overall: number | null };

export default async function HomePage({ searchParams }: { searchParams: Promise<{ q?: string; product?: string }> }) {
  await requireApprovedLo();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const product = PRODUCTS.some((p) => p.value === sp.product) ? sp.product! : "dscr";
  const supabase = await createClient();

  const thisQuarter = quarterOf(new Date());
  const since = new Date();
  since.setUTCFullYear(since.getUTCFullYear() - 1);

  const [{ data: lenders }, { data: allScores }, { data: quarterScores }] = await Promise.all([
    (() => {
      let qb = supabase.from("lenders").select("id, name, slug, products").eq("status", "approved").order("name");
      if (q) qb = qb.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
      return qb;
    })(),
    supabase.rpc("lender_scores", {}),
    supabase.rpc("lender_scores", { p_product: product, p_quarter: thisQuarter }),
  ]);

  // "Best this quarter" is empty until enough reviews come in for the current
  // quarter. Fall back to the last 12 months and say so.
  let top = rank(quarterScores ?? []);
  let window = `this quarter (${quarterLabel(thisQuarter)})`;
  if (top.length === 0) {
    const { data } = await supabase.rpc("lender_scores", { p_product: product, p_since: since.toISOString().slice(0, 10) });
    top = rank(data ?? []);
    window = "the last 12 months";
  }

  const byId = new Map((allScores ?? []).map((s) => [s.lender_id, s as ScoreRow]));
  const names = new Map((lenders ?? []).map((l) => [l.id, l]));
  const { data: topLenders } = top.length
    ? await supabase.from("lenders").select("id, name, slug").in("id", top.map((t) => t.lender_id))
    : { data: [] };
  const topNames = new Map((topLenders ?? []).map((l) => [l.id, l]));

  return (
    <div className="space-y-6">
      <form method="get" className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search lenders" className="input" aria-label="Search lenders" />
        <button className="btn shrink-0">Search</button>
      </form>

      {!q && (
        <section className="card space-y-3">
          <h2 className="font-semibold">Top-rated for {productLabel(product)}, {window}</h2>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {PRODUCTS.map((p) => (
              <Link
                key={p.value}
                href={`/?product=${p.value}`}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${p.value === product ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
              >
                {p.label}
              </Link>
            ))}
          </div>
          {top.length === 0 ? (
            <p className="text-sm text-slate-600">
              No {productLabel(product)} lender has 3 or more reviews yet. Reviews you write fill this in.
            </p>
          ) : (
            <ol className="divide-y divide-slate-100">
              {top.slice(0, 5).map((t, i) => {
                const l = topNames.get(t.lender_id);
                if (!l) return null;
                return (
                  <li key={t.lender_id} className="flex items-center gap-3 py-2.5">
                    <span className="w-5 text-sm text-slate-400">{i + 1}</span>
                    <Link href={`/lenders/${l.slug}?product=${product}`} className="flex-1 font-medium text-slate-900">{l.name}</Link>
                    <span className="text-right">
                      <span className="font-semibold tabular-nums">{fmtScore(t.overall)}</span>
                      <span className="block text-[11px] text-slate-500">{t.review_count} reviews</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">{q ? `Lenders matching "${q}"` : "All lenders"}</h2>
          <Link href="/lenders/suggest" className="text-sm text-brand-700 underline">Suggest a lender</Link>
        </div>
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {(lenders ?? []).map((l) => {
            const s = byId.get(l.id);
            return (
              <li key={l.id}>
                <Link href={`/lenders/${l.slug}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="flex-1 font-medium">{names.get(l.id)?.name}</span>
                  {s?.overall != null ? (
                    <span className="text-right">
                      <span className="font-semibold tabular-nums">{fmtScore(s.overall)}</span>
                      <span className="block text-[11px] text-slate-500">{s.review_count} reviews</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">{s ? `${s.review_count} review${s.review_count === 1 ? "" : "s"}` : "No reviews"}</span>
                  )}
                </Link>
              </li>
            );
          })}
          {(lenders ?? []).length === 0 && <li className="px-4 py-3 text-sm text-slate-600">No lenders found.</li>}
        </ul>
      </section>
    </div>
  );
}

function rank(rows: ScoreRow[]) {
  return rows
    .filter((r) => r.overall != null)
    .sort((a, b) => Number(b.overall) - Number(a.overall) || b.review_count - a.review_count);
}

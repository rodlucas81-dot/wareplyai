import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireApproved } from "@/lib/viewer";
import { channelLabel, PRODUCTS, productLabel, US_STATES } from "@/lib/constants";
import { CategoryBars, QuarterTrend, type Scores } from "@/components/charts";
import { ScoreSummary } from "@/components/score-summary";
import { ReviewCard, type ReviewRow } from "@/components/review-card";

export default async function LenderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ product?: string; state?: string }>;
}) {
  const viewer = await requireApproved();
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: lender } = await supabase.from("lenders").select("*").eq("slug", slug).eq("status", "approved").maybeSingle();
  if (!lender) notFound();

  const isRep = viewer.profile?.role === "lender_rep";
  const isOwnLender = isRep && viewer.profile?.lender_id === lender.id;

  const product = PRODUCTS.some((p) => p.value === sp.product) ? sp.product! : null;
  const state = US_STATES.some(([c]) => c === sp.state) ? sp.state! : null;

  const [{ data: scoreRows }, { data: trend }, reviewsRes] = await Promise.all([
    supabase.rpc("lender_scores", { p_lender_id: lender.id, p_product: product ?? undefined, p_state: state ?? undefined }),
    supabase.rpc("lender_quarter_trend", { p_lender_id: lender.id }),
    (() => {
      let q = supabase
        .from("reviews")
        .select("*, lender_responses(id, body, created_at)")
        .eq("lender_id", lender.id)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(50);
      if (product) q = q.eq("product", product);
      if (state) q = q.eq("state", state);
      return q;
    })(),
  ]);

  const scores = (scoreRows?.[0] ?? null) as Scores | null;
  const reviews = (reviewsRes.data ?? []) as unknown as ReviewRow[];
  const filtered = Boolean(product || state);

  return (
    <div className="space-y-5">
      <div>
        <Link href={isRep ? "/rep" : "/"} className="text-sm text-slate-500">&larr; {isRep ? "My lender" : "All lenders"}</Link>
        <h1 className="mt-1 text-2xl font-bold">{lender.name}</h1>
        <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
          {lender.nmls_id && <span className="chip">NMLS {lender.nmls_id}</span>}
          {lender.channels.map((c) => <span key={c} className="chip">{channelLabel(c)}</span>)}
          {lender.products.map((p) => <span key={p} className="chip">{productLabel(p)}</span>)}
        </div>
        {lender.states.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">States: {lender.states.length > 20 ? `${lender.states.length} states` : lender.states.join(", ")}</p>
        )}
      </div>

      {!isRep && (
        <Link href={`/lenders/${lender.slug}/review`} className="btn w-full sm:w-auto">Write a review</Link>
      )}

      <form className="flex gap-2" method="get">
        <select name="product" defaultValue={product ?? ""} className="input">
          <option value="">All products</option>
          {PRODUCTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select name="state" defaultValue={state ?? ""} className="input">
          <option value="">All states</option>
          {US_STATES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
        <button className="btn-secondary shrink-0">Filter</button>
      </form>
      {filtered && (
        <p className="-mt-3 text-sm text-slate-600">
          Showing {[productLabel(product), US_STATES.find(([c]) => c === state)?.[1]].filter(Boolean).join(", ")} only.{" "}
          <Link href={`/lenders/${lender.slug}`} className="underline">Clear</Link>
        </p>
      )}

      <ScoreSummary scores={scores} />

      {scores?.overall != null && (
        <div className="card"><CategoryBars scores={scores} /></div>
      )}

      {!filtered && trend && trend.length > 0 && (
        <div className="card"><QuarterTrend points={trend} /></div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Reviews</h2>
        {reviews.length === 0 && <p className="text-sm text-slate-600">No reviews{filtered ? " match these filters" : " yet"}.</p>}
        {reviews.map((r) => (
          <ReviewCard key={r.id} review={r} lenderName={lender.name} mode={isOwnLender ? "rep" : isRep ? "readonly" : "lo"} />
        ))}
      </section>
    </div>
  );
}

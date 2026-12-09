import { CATEGORIES } from "@/lib/constants";
import { fmtScore } from "@/lib/format";
import { quarterLabel } from "@/lib/constants";

export type Scores = {
  review_count: number;
  overall: number | null;
  pricing: number | null;
  turn_times: number | null;
  underwriting: number | null;
  ae: number | null;
  processing: number | null;
  appraisal: number | null;
  closing: number | null;
  communication: number | null;
  would_send_again_pct: number | null;
  honored_lock_pct: number | null;
};

// One series, one hue. Bars grow from a shared baseline on a 0-5 scale,
// 10px thick with a rounded data-end; the value sits at the tip.
export function CategoryBars({ scores }: { scores: Scores }) {
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold text-slate-800">Score by category</figcaption>
      <ul className="space-y-3">
        {CATEGORIES.map((c) => {
          const v = scores[c.key];
          const pct = v == null ? 0 : (Number(v) / 5) * 100;
          return (
            <li key={c.key} title={v == null ? `${c.label}: no score` : `${c.label}: ${fmtScore(v)} out of 5`}>
              <div className="mb-1 text-sm text-slate-700">{c.label}</div>
              <div className="flex items-center gap-2">
                <div className="relative h-2.5 flex-1 border-l border-slate-300">
                  <div
                    className="h-2.5 rounded-r-[4px] bg-blue-600"
                    style={{ width: `${pct}%` }}
                    aria-hidden
                  />
                </div>
                <span className="w-8 text-right text-sm font-semibold tabular-nums text-slate-900">
                  {fmtScore(v) ?? "–"}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-slate-500">Scale 1 to 5. Reviews from the last 12 months count double.</p>
    </figure>
  );
}

// Column per quarter. Quarters under 3 reviews show the count but no column,
// same rule as the headline score.
export function QuarterTrend({ points }: { points: { quarter: string; review_count: number; overall: number | null }[] }) {
  const shown = points.slice(-8);
  if (shown.length === 0) return null;
  if (shown.every((p) => p.overall == null)) {
    return (
      <div>
        <div className="text-sm font-semibold text-slate-800">Overall score by quarter</div>
        <p className="mt-1 text-sm text-slate-600">
          No quarter has 3 reviews yet, so there&apos;s no trend to show. Reviews so far:{" "}
          {shown.map((p) => `${quarterLabel(p.quarter)} (${p.review_count})`).join(", ")}.
        </p>
      </div>
    );
  }
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold text-slate-800">Overall score by quarter</figcaption>
      <div className="flex h-36 items-end gap-2 border-b border-slate-300">
        {shown.map((p) => {
          const h = p.overall == null ? 0 : (Number(p.overall) / 5) * 100;
          return (
            <div
              key={p.quarter}
              className="flex h-full max-w-14 flex-1 flex-col items-center justify-end"
              title={`${quarterLabel(p.quarter)}: ${p.overall == null ? "not enough reviews" : `${fmtScore(p.overall)} out of 5`} (${p.review_count} review${p.review_count === 1 ? "" : "s"})`}
            >
              <span className="mb-1 text-xs font-semibold tabular-nums text-slate-900">
                {p.overall == null ? "" : fmtScore(p.overall)}
              </span>
              <div className="w-full max-w-6 rounded-t-[4px] bg-blue-600" style={{ height: `${h}%` }} aria-hidden />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-2">
        {shown.map((p) => (
          <div key={p.quarter} className="max-w-14 flex-1 text-center text-[11px] leading-tight text-slate-500">
            {quarterLabel(p.quarter)}
            <br />
            {p.review_count} rev.
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>Overall score by quarter</caption>
        <thead><tr><th>Quarter</th><th>Reviews</th><th>Score</th></tr></thead>
        <tbody>
          {shown.map((p) => (
            <tr key={p.quarter}><td>{quarterLabel(p.quarter)}</td><td>{p.review_count}</td><td>{p.overall == null ? "Not enough reviews" : fmtScore(p.overall)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">Quarters with fewer than 3 reviews show no score.</p>
    </figure>
  );
}

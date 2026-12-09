import type { Scores } from "./charts";
import { fmtPct, fmtScore } from "@/lib/format";

export function ScoreSummary({ scores }: { scores: Scores | null }) {
  const n = scores?.review_count ?? 0;
  if (!scores || scores.overall == null) {
    return (
      <div className="card">
        <div className="text-lg font-semibold text-slate-800">Not enough reviews yet</div>
        <p className="mt-1 text-sm text-slate-600">
          Scores show once a lender has at least 3 reviews. {n > 0 ? `${n} so far.` : "Be the first to review."}
        </p>
      </div>
    );
  }
  return (
    <div className="card grid grid-cols-3 gap-2 text-center">
      <div>
        <div className="text-3xl font-bold tabular-nums text-slate-900">{fmtScore(scores.overall)}</div>
        <div className="text-xs text-slate-500">overall, {n} review{n === 1 ? "" : "s"}</div>
      </div>
      <div>
        <div className="text-3xl font-bold tabular-nums text-slate-900">{fmtPct(scores.would_send_again_pct)}</div>
        <div className="text-xs text-slate-500">would send again</div>
      </div>
      <div>
        <div className="text-3xl font-bold tabular-nums text-slate-900">{fmtPct(scores.honored_lock_pct) ?? "–"}</div>
        <div className="text-xs text-slate-500">honored lock terms</div>
      </div>
    </div>
  );
}

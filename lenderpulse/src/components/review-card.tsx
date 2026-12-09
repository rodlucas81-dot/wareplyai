import { CATEGORIES, loanTypeLabel, productLabel, quarterLabel } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { ReportButton, ResponseForm } from "./review-actions";

export type ReviewRow = {
  id: string;
  r_pricing: number; r_turn_times: number; r_underwriting: number; r_ae: number;
  r_processing: number; r_appraisal: number; r_closing: number; r_communication: number;
  product: string | null; loan_type: string | null; state: string | null; close_quarter: string | null;
  honored_lock: boolean | null; would_send_again: boolean;
  went_well: string | null; went_wrong: string | null; tip: string | null;
  author_label: string; is_sample: boolean; created_at: string; status?: string;
  lender_responses?: { id: string; body: string; created_at: string } | { id: string; body: string; created_at: string }[] | null;
};

function avg(r: ReviewRow) {
  return CATEGORIES.reduce((s, c) => s + r[c.column], 0) / CATEGORIES.length;
}

function firstResponse(r: ReviewRow) {
  const x = r.lender_responses;
  if (!x) return null;
  return Array.isArray(x) ? x[0] ?? null : x;
}

export function ReviewCard({
  review,
  lenderName,
  mode = "lo",
}: {
  review: ReviewRow;
  lenderName: string;
  mode?: "lo" | "rep" | "readonly";
}) {
  const response = firstResponse(review);
  const tags = [
    productLabel(review.product),
    loanTypeLabel(review.loan_type),
    review.state,
    review.close_quarter ? `Closed ${quarterLabel(review.close_quarter)}` : null,
  ].filter(Boolean) as string[];

  return (
    <article className="card space-y-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-800">{review.author_label}</div>
          <div className="text-xs text-slate-500">Posted {fmtDate(review.created_at)}</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold tabular-nums">{avg(review).toFixed(1)}</div>
          <div className="text-[11px] text-slate-500">of 5</div>
        </div>
      </header>

      {review.is_sample && (
        <div className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">
          Sample review. Fake data for testing.
        </div>
      )}

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>
          Would send again: <strong className={review.would_send_again ? "text-green-700" : "text-red-700"}>{review.would_send_again ? "Yes" : "No"}</strong>
        </span>
        <span>
          Honored lock terms:{" "}
          <strong>{review.honored_lock == null ? "Not locked" : review.honored_lock ? "Yes" : "No"}</strong>
        </span>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-slate-600">Category ratings</summary>
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
          {CATEGORIES.map((c) => (
            <div key={c.key} className="contents">
              <dt className="text-slate-600">{c.label}</dt>
              <dd className="text-right font-medium tabular-nums">{review[c.column]}</dd>
            </div>
          ))}
        </dl>
      </details>

      {review.went_well && <Block title="What went well" text={review.went_well} />}
      {review.went_wrong && <Block title="What went wrong" text={review.went_wrong} />}
      {review.tip && <Block title="Tip for other LOs" text={review.tip} />}

      {response && (
        <div className="rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3">
          <div className="text-xs font-semibold text-slate-700">Response from {lenderName}</div>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{response.body}</p>
        </div>
      )}

      {mode === "rep" && <ResponseForm reviewId={review.id} existing={response} />}
      {mode === "lo" && <ReportButton reviewId={review.id} />}
    </article>
  );
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
      <p className="mt-0.5 whitespace-pre-line text-sm text-slate-800">{text}</p>
    </div>
  );
}

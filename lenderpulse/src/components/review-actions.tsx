"use client";

import { startTransition, useActionState, useState } from "react";
import { reportReview, respondToReview } from "@/app/reviews/actions";
import { FormError, FormOk } from "./form-message";

export function ReportButton({ reviewId }: { reviewId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reportReview, undefined);
  if (state?.ok) return <p className="text-xs text-slate-500">{state.ok}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs text-slate-500 underline">
        Report review
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-2"
    >
      <input type="hidden" name="review_id" value={reviewId} />
      <label className="label" htmlFor={`reason-${reviewId}`}>What&apos;s wrong with this review?</label>
      <textarea id={`reason-${reviewId}`} name="reason" rows={2} maxLength={1000} className="input" required />
      <FormError message={state?.error} />
      <div className="flex gap-2">
        <button className="btn-sm" disabled={pending}>Send report</button>
        <button type="button" className="btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

export function ResponseForm({ reviewId, existing }: { reviewId: string; existing: { id: string; body: string } | null }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(respondToReview, undefined);
  if (state?.ok) return <FormOk message={state.ok} />;
  if (!open) {
    return (
      <button type="button" className="btn-sm" onClick={() => setOpen(true)}>
        {existing ? "Edit your response" : "Respond publicly"}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-2"
    >
      <input type="hidden" name="review_id" value={reviewId} />
      {existing && <input type="hidden" name="response_id" value={existing.id} />}
      <label className="label" htmlFor={`resp-${reviewId}`}>Public response (one per review)</label>
      <textarea id={`resp-${reviewId}`} name="body" rows={3} maxLength={2000} className="input" defaultValue={existing?.body} required />
      <p className="text-xs text-slate-500">No borrower details. Your response shows under the review with your lender&apos;s name.</p>
      <FormError message={state?.error} />
      <div className="flex gap-2">
        <button className="btn-sm" disabled={pending}>Post response</button>
        <button type="button" className="btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

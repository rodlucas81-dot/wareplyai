"use client";

import { startTransition, useActionState } from "react";
import { submitReview, updateReview } from "@/app/reviews/actions";
import { CATEGORIES, LOAN_TYPES, PRODUCTS, US_STATES, quarterLabel } from "@/lib/constants";
import { FormError } from "./form-message";

type Initial = Record<string, string>;

function Segmented({ name, options, value }: { name: string; options: { value: string; label: string }[]; value?: string }) {
  return (
    <div className="flex gap-1.5">
      {options.map((o) => (
        <label
          key={o.value}
          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white text-base font-semibold text-slate-700 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-600 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-100"
        >
          <input type="radio" name={name} value={o.value} defaultChecked={value === o.value} className="sr-only" required />
          {o.label}
        </label>
      ))}
    </div>
  );
}

const ONE_TO_FIVE = ["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }));

export function ReviewForm({
  lenderId,
  reviewId,
  initial,
  quarters,
}: {
  lenderId: string;
  reviewId?: string;
  initial?: Initial;
  quarters: string[];
}) {
  const editing = Boolean(reviewId);
  const [state, action, pending] = useActionState(editing ? updateReview : submitReview, undefined);
  // After a failed submit, keep what the LO typed.
  const v = { ...(initial ?? {}), ...(state?.values ?? {}) };
  const formKey = state ? JSON.stringify(state) : "initial";

  return (
    <form
      key={formKey}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-6"
    >
      <input type="hidden" name="lender_id" value={lenderId} />
      {reviewId && <input type="hidden" name="review_id" value={reviewId} />}

      <section className="card space-y-5">
        <h2 className="font-semibold">Rate each area, 1 (poor) to 5 (excellent)</h2>
        {CATEGORIES.map((c) => (
          <fieldset key={c.key}>
            <legend className="mb-1.5 text-sm font-medium text-slate-800">
              {c.label}
              {c.hint && <span className="block text-xs font-normal text-slate-500">{c.hint}</span>}
            </legend>
            <Segmented name={c.column} options={ONE_TO_FIVE} value={v[c.column]} />
          </fieldset>
        ))}
      </section>

      <section className="card space-y-5">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-800">Did the lender honor the terms quoted at lock?</legend>
          <Segmented
            name="honored_lock"
            value={v.honored_lock}
            options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "na", label: "Didn't lock" }]}
          />
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-800">Would you send this lender another loan?</legend>
          <Segmented name="would_send_again" value={v.would_send_again} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
        </fieldset>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">About the loan <span className="text-sm font-normal text-slate-500">(optional)</span></h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="product">Product</label>
            <select id="product" name="product" className="input" defaultValue={v.product ?? ""}>
              <option value="">Skip</option>
              {PRODUCTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="loan_type">Loan type</label>
            <select id="loan_type" name="loan_type" className="input" defaultValue={v.loan_type ?? ""}>
              <option value="">Skip</option>
              {LOAN_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="state">Property state</label>
            <select id="state" name="state" className="input" defaultValue={v.state ?? ""}>
              <option value="">Skip</option>
              {US_STATES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="close_quarter">Quarter it closed</label>
            <select id="close_quarter" name="close_quarter" className="input" defaultValue={v.close_quarter ?? ""}>
              <option value="">Skip</option>
              {quarters.map((q) => <option key={q} value={q}>{quarterLabel(q)}</option>)}
            </select>
          </div>
        </div>
        <p className="text-xs text-slate-500">We only ask for the quarter, never the exact date.</p>
      </section>

      <section className="card space-y-4">
        <div>
          <label className="label" htmlFor="went_well">What went well</label>
          <textarea id="went_well" name="went_well" rows={3} maxLength={2000} className="input" defaultValue={v.went_well} />
        </div>
        <div>
          <label className="label" htmlFor="went_wrong">What went wrong</label>
          <textarea id="went_wrong" name="went_wrong" rows={3} maxLength={2000} className="input" defaultValue={v.went_wrong} />
        </div>
        <div>
          <label className="label" htmlFor="tip">Tip for other LOs</label>
          <textarea id="tip" name="tip" rows={2} maxLength={1000} className="input" defaultValue={v.tip} />
        </div>
      </section>

      {!editing && (
        <label className="flex items-start gap-3 text-sm text-slate-800">
          <input type="checkbox" name="one_loan" defaultChecked={v.one_loan === "on"} className="mt-0.5 size-5" required />
          This review is about one loan I sent to this lender, and I haven&apos;t reviewed that loan before.
        </label>
      )}

      <FormError message={state?.error} />
      <button className="btn w-full" disabled={pending}>
        {pending ? "Saving..." : editing ? "Save changes" : "Post review"}
      </button>
    </form>
  );
}

export function ReviewReminder() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="font-semibold">Before you write</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        <li>Stick to facts about your own experience with this lender.</li>
        <li>No borrower details: no names, addresses, loan numbers, phone numbers or emails.</li>
        <li>No accusations of illegal conduct.</li>
      </ul>
    </div>
  );
}

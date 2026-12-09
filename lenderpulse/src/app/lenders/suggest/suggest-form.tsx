"use client";

import { useActionState } from "react";
import { suggestLender } from "./actions";
import { FormError, FormOk } from "@/components/form-message";

export function SuggestForm() {
  const [state, action, pending] = useActionState(suggestLender, undefined);
  if (state?.ok) return <FormOk message={state.ok} />;
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="name">Lender name</label>
        <input id="name" name="name" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="nmls_id">Company NMLS ID (if you know it)</label>
        <input id="nmls_id" name="nmls_id" inputMode="numeric" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="note">Anything the admin should know</label>
        <textarea id="note" name="note" rows={3} maxLength={1000} className="input" placeholder="Channels, products, website" />
      </div>
      <FormError message={state?.error} />
      <button className="btn w-full" disabled={pending}>Send suggestion</button>
    </form>
  );
}

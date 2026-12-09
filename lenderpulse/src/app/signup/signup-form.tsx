"use client";

import { startTransition, useActionState, useState } from "react";
import { signUp } from "@/app/auth/actions";
import { FormError, FormOk } from "@/components/form-message";
import { US_STATES } from "@/lib/constants";

export function SignupForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  const [type, setType] = useState<"lo" | "lender_rep">("lo");

  if (state?.ok) return <FormOk message={state.ok} />;

  return (
    <form
      onSubmit={(e) => {
        // Submit without React's automatic form reset, so a typo doesn't wipe the form.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-4"
    >
      <fieldset>
        <legend className="label">I am a</legend>
        <div className="grid grid-cols-2 gap-2">
          {([
            ["lo", "Loan officer"],
            ["lender_rep", "Lender representative"],
          ] as const).map(([v, l]) => (
            <label
              key={v}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-medium has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700"
            >
              <input
                type="radio"
                name="account_type"
                value={v}
                checked={type === v}
                onChange={() => setType(v)}
                className="sr-only"
              />
              {l}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="full_name">Full name</label>
        <input id="full_name" name="full_name" autoComplete="name" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="company">Company</label>
        <input id="company" name="company" autoComplete="organization" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="email">Work email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>

      {type === "lo" ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="nmls_id">Individual NMLS ID</label>
            <input id="nmls_id" name="nmls_id" inputMode="numeric" pattern="[0-9]{3,10}" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="license_state">Main licensed state</label>
            <select id="license_state" name="license_state" required className="input" defaultValue="">
              <option value="" disabled>Pick one</option>
              {US_STATES.map(([c, n]) => (
                <option key={c} value={c}>{n}</option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        <div>
          <label className="label" htmlFor="lender_name">Lender you represent</label>
          <input id="lender_name" name="lender_name" required className="input" />
          <p className="mt-1 text-xs text-slate-500">
            Lender accounts can post one public response per review. They can&apos;t edit or remove reviews.
          </p>
        </div>
      )}

      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" minLength={10} autoComplete="new-password" required className="input" />
      </div>

      <FormError message={state?.error} />
      <button className="btn w-full" disabled={pending}>{pending ? "Creating account..." : "Create account"}</button>
      <p className="text-xs text-slate-500">
        Accounts are approved by hand after we check the NMLS ID. Other users never see your name or company; your
        reviews show as &quot;Verified LO&quot;.
      </p>
    </form>
  );
}

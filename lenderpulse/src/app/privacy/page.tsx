import { APP_NAME } from "@/config/brand";

export const metadata = { title: "Privacy Policy" };

export default function Page() {
  return (
    <div className="space-y-4">
      <div role="note" className="rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-900">
        Placeholder. This page needs attorney review before launch. It is not legal language.
      </div>
      <h1 className="text-2xl font-bold">{APP_NAME} Privacy Policy</h1>
      <div className="card space-y-3 text-sm text-slate-700">
        <p>[PLACEHOLDER: to be written by an attorney.]</p>
        <p>Topics for the attorney to cover:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>[What we collect at sign-up: name, company, work email, NMLS ID, licensed state]</li>
          <li>[How reviewer identity is kept from other users and lenders]</li>
          <li>[Who can see what, including administrators]</li>
          <li>[Service providers that host data]</li>
          <li>[Retention and deletion requests]</li>
          <li>[Contact for privacy questions]</li>
        </ul>
      </div>
    </div>
  );
}

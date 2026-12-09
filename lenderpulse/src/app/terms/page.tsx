import { APP_NAME } from "@/config/brand";

export const metadata = { title: "Terms of Use" };

export default function Page() {
  return (
    <div className="space-y-4">
      <div role="note" className="rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-900">
        Placeholder. This page needs attorney review before launch. It is not legal language.
      </div>
      <h1 className="text-2xl font-bold">{APP_NAME} Terms of Use</h1>
      <div className="card space-y-3 text-sm text-slate-700">
        <p>[PLACEHOLDER: to be written by an attorney.]</p>
        <p>Topics for the attorney to cover:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>[Who may use the site: licensed loan officers and verified lender representatives]</li>
          <li>[Rules for reviews: own experience only, no borrower information, no accusations of illegal conduct]</li>
          <li>[Moderation, removal of content and account suspension]</li>
          <li>[Lender responses]</li>
          <li>[Ownership and license of posted content]</li>
          <li>[Disclaimers and limits of liability]</li>
          <li>[Governing law and disputes]</li>
        </ul>
      </div>
    </div>
  );
}

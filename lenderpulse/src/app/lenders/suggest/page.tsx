import Link from "next/link";
import { requireApprovedLo } from "@/lib/viewer";
import { SuggestForm } from "./suggest-form";

export const metadata = { title: "Suggest a lender" };

export default async function SuggestPage() {
  await requireApprovedLo();
  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-slate-500">&larr; All lenders</Link>
      <h1 className="text-2xl font-bold">Suggest a lender</h1>
      <div className="card"><SuggestForm /></div>
    </div>
  );
}

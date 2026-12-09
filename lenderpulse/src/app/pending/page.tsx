import { redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";

export const metadata = { title: "Account pending" };

export default async function PendingPage() {
  const v = await getViewer();
  if (!v) redirect("/login");
  const p = v.profile;
  if (p?.status === "approved" && (p.role !== "lender_rep" || p.lender_id)) redirect(p.role === "lender_rep" ? "/rep" : "/");

  const rejected = p?.status === "rejected" || p?.status === "suspended";
  return (
    <div className="mx-auto max-w-md space-y-3 pt-4">
      <h1 className="text-2xl font-bold">{rejected ? "Account not approved" : "Your account is pending"}</h1>
      {rejected ? (
        <p className="text-slate-700">This account wasn&apos;t approved. If you think that&apos;s a mistake, reply to the email you signed up with.</p>
      ) : p?.role === "lender_rep" ? (
        <p className="text-slate-700">
          We&apos;re confirming that you work for {p.requested_lender_name ?? "the lender you named"}. You&apos;ll be able to respond to reviews once that&apos;s done.
        </p>
      ) : (
        <p className="text-slate-700">
          We check every NMLS ID by hand on NMLS Consumer Access before an account goes live. That usually takes a business day.
        </p>
      )}
    </div>
  );
}

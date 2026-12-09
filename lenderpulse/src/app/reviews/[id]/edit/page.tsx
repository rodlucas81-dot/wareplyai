import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireApprovedLo } from "@/lib/viewer";
import { CATEGORIES, EDIT_WINDOW_DAYS, recentQuarters } from "@/lib/constants";
import { daysSince } from "@/lib/format";
import { ReviewForm, ReviewReminder } from "@/components/review-form";

export const metadata = { title: "Edit review" };

export default async function EditReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireApprovedLo();
  const { id } = await params;
  const supabase = await createClient();

  // review_authors is only readable for your own reviews, so this also checks ownership.
  const { data: mine } = await supabase.from("review_authors").select("review_id").eq("review_id", id).eq("author_id", viewer.userId).maybeSingle();
  if (!mine) notFound();
  const { data: r } = await supabase.from("reviews").select("*, lenders(name, slug)").eq("id", id).maybeSingle();
  if (!r) notFound();

  const ageDays = daysSince(r.created_at);
  const lender = r.lenders as unknown as { name: string; slug: string };
  if (ageDays > EDIT_WINDOW_DAYS || r.status === "hidden") {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">This review can&apos;t be edited</h1>
        <p className="text-slate-600">Reviews can be edited for {EDIT_WINDOW_DAYS} days after posting.</p>
        <Link href="/my-reviews" className="underline">Back to my reviews</Link>
      </div>
    );
  }

  const quarters = recentQuarters();
  if (r.close_quarter && !quarters.includes(r.close_quarter)) quarters.push(r.close_quarter);

  const initial: Record<string, string> = {
    product: r.product ?? "", loan_type: r.loan_type ?? "", state: r.state ?? "", close_quarter: r.close_quarter ?? "",
    honored_lock: r.honored_lock == null ? "na" : r.honored_lock ? "yes" : "no",
    would_send_again: r.would_send_again ? "yes" : "no",
    went_well: r.went_well ?? "", went_wrong: r.went_wrong ?? "", tip: r.tip ?? "",
  };
  for (const c of CATEGORIES) initial[c.column] = String(r[c.column]);

  return (
    <div className="space-y-4">
      <div>
        <Link href="/my-reviews" className="text-sm text-slate-500">&larr; My reviews</Link>
        <h1 className="mt-1 text-2xl font-bold">Edit your review of {lender.name}</h1>
        <p className="text-sm text-slate-600">
          You can edit for {Math.max(0, Math.ceil(EDIT_WINDOW_DAYS - ageDays))} more day(s).
        </p>
      </div>
      <ReviewReminder />
      <ReviewForm lenderId={r.lender_id} reviewId={r.id} initial={initial} quarters={quarters} />
    </div>
  );
}

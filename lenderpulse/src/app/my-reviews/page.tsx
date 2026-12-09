import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireApprovedLo } from "@/lib/viewer";
import { EDIT_WINDOW_DAYS } from "@/lib/constants";
import { daysSince } from "@/lib/format";
import { FormOk } from "@/components/form-message";
import { ReviewCard, type ReviewRow } from "@/components/review-card";

export const metadata = { title: "My reviews" };

const STATUS_TEXT: Record<string, string> = {
  pending: "Waiting for admin check",
  published: "Live",
  rejected: "Not approved. Edit it to resubmit.",
  hidden: "Hidden by an admin",
};

export default async function MyReviewsPage({ searchParams }: { searchParams: Promise<{ posted?: string; edited?: string }> }) {
  const viewer = await requireApprovedLo();
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: authored } = await supabase.from("review_authors").select("review_id").eq("author_id", viewer.userId);
  const ids = (authored ?? []).map((a) => a.review_id);
  const { data: reviews } = ids.length
    ? await supabase
        .from("reviews")
        .select("*, lenders(name, slug), lender_responses(id, body, created_at)")
        .in("id", ids)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">My reviews</h1>
      {sp.posted && <FormOk message="Review saved. If admin checks are on, it goes live once approved." />}
      {sp.edited && <FormOk message="Changes saved." />}
      {(reviews ?? []).length === 0 && (
        <p className="text-slate-600">You haven&apos;t written any reviews yet. <Link href="/" className="underline">Find a lender</Link>.</p>
      )}
      {(reviews ?? []).map((r) => {
        const lender = r.lenders as unknown as { name: string; slug: string };
        const ageDays = daysSince(r.created_at);
        const editable = ageDays <= EDIT_WINDOW_DAYS && r.status !== "hidden";
        return (
          <div key={r.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/lenders/${lender.slug}`} className="font-semibold text-brand-700">{lender.name}</Link>
              <span className="text-xs text-slate-600">{STATUS_TEXT[r.status]}</span>
            </div>
            <ReviewCard review={r as unknown as ReviewRow} lenderName={lender.name} mode="readonly" />
            {editable && <Link href={`/reviews/${r.id}/edit`} className="btn-sm">Edit</Link>}
          </div>
        );
      })}
    </div>
  );
}

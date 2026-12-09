import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireApprovedLo } from "@/lib/viewer";
import { recentQuarters } from "@/lib/constants";
import { ReviewForm, ReviewReminder } from "@/components/review-form";

export const metadata = { title: "Write a review" };

export default async function WriteReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireApprovedLo();
  const { slug } = await params;
  const supabase = await createClient();
  const { data: lender } = await supabase.from("lenders").select("id, name, slug").eq("slug", slug).eq("status", "approved").maybeSingle();
  if (!lender) notFound();
  const { data: mod } = await supabase.from("app_settings").select("value").eq("key", "moderation_required").maybeSingle();

  return (
    <div className="space-y-4">
      <div>
        <Link href={`/lenders/${lender.slug}`} className="text-sm text-slate-500">&larr; {lender.name}</Link>
        <h1 className="mt-1 text-2xl font-bold">Review {lender.name}</h1>
        <p className="text-sm text-slate-600">
          Other users see you as a verified LO, never your name or company.
          {mod?.value === true && " New reviews go live after a quick admin check."}
        </p>
      </div>
      <ReviewReminder />
      <ReviewForm lenderId={lender.id} quarters={recentQuarters()} />
    </div>
  );
}

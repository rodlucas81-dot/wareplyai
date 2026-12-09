import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireApproved } from "@/lib/viewer";

// Lender reps land here and go straight to their own lender page.
export default async function RepHome() {
  const v = await requireApproved();
  if (v.profile?.role !== "lender_rep") redirect("/");
  if (!v.profile.lender_id) redirect("/pending");
  const supabase = await createClient();
  const { data } = await supabase.from("lenders").select("slug").eq("id", v.profile.lender_id).maybeSingle();
  if (!data) redirect("/pending");
  redirect(`/lenders/${data.slug}`);
}

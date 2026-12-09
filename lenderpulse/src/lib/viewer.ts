import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type Viewer = {
  userId: string;
  email: string | null;
  profile: Profile | null;
};

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return { userId: data.user.id, email: data.user.email ?? null, profile };
});

export function isApproved(v: Viewer | null) {
  return v?.profile?.status === "approved";
}

/** For pages only approved LOs and admins may see. Others are redirected. */
export async function requireApprovedLo(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (!isApproved(v)) redirect("/pending");
  if (v.profile!.role === "lender_rep") {
    redirect(v.profile!.lender_id ? "/rep" : "/pending");
  }
  return v;
}

export async function requireAdmin(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (v.profile?.role !== "admin" || v.profile.status !== "approved") redirect("/");
  return v;
}

/** Any approved account (LO, admin or rep). */
export async function requireApproved(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (!isApproved(v)) redirect("/pending");
  return v;
}

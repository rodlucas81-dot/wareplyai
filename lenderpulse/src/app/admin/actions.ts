"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/viewer";
import { CHANNELS, PRODUCTS, US_STATES } from "@/lib/constants";
import type { Database } from "@/lib/database.types";

// Every admin action re-checks the role here, and RLS checks it again in the
// database (only is_admin() can update these rows).

function done() {
  revalidatePath("/", "layout");
}

export async function setUserStatus(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const status = String(fd.get("status"));
  if (!["approved", "rejected", "suspended", "pending"].includes(status)) return;
  const lenderId = String(fd.get("lender_id") ?? "");
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["profiles"]["Update"] = {
    status: status as Database["public"]["Enums"]["account_status"],
    approved_at: status === "approved" ? new Date().toISOString() : null,
    approved_by: status === "approved" ? admin.userId : null,
  };
  if (lenderId) patch.lender_id = lenderId;
  await supabase.from("profiles").update(patch).eq("id", id);
  done();
}

export async function setLenderStatus(fd: FormData) {
  await requireAdmin();
  const status = String(fd.get("status"));
  if (!["approved", "rejected", "pending"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("lenders").update({ status: status as "approved" | "rejected" | "pending" }).eq("id", String(fd.get("id")));
  done();
}

export async function updateLender(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const name = String(fd.get("name") ?? "").trim();
  const nmls = String(fd.get("nmls_id") ?? "").replace(/\D/g, "");
  const website = String(fd.get("website") ?? "").trim();
  const channels = fd.getAll("channels").map(String).filter((c) => CHANNELS.some((x) => x.value === c));
  const products = fd.getAll("products").map(String).filter((c) => PRODUCTS.some((x) => x.value === c));
  const allStates = fd.get("all_states") === "on";
  const states = allStates
    ? US_STATES.map(([c]) => c)
    : String(fd.get("states") ?? "").toUpperCase().split(/[^A-Z]+/).filter((s) => US_STATES.some(([c]) => c === s));
  const supabase = await createClient();
  const { error } = await supabase
    .from("lenders")
    .update({ name, nmls_id: nmls || null, website: website || null, channels, products, states: [...new Set(states)] })
    .eq("id", id);
  if (error) redirect(`/admin/lenders/${id}?error=${encodeURIComponent(error.message)}`);
  done();
  redirect(`/admin/lenders/${id}?saved=1`);
}

export async function setReviewStatus(fd: FormData) {
  await requireAdmin();
  const status = String(fd.get("status"));
  if (!["published", "rejected", "hidden", "pending"].includes(status)) return;
  const note = String(fd.get("note") ?? "").trim();
  const supabase = await createClient();
  await supabase
    .from("reviews")
    .update({
      status: status as "published" | "rejected" | "hidden" | "pending",
      edited_after_publish: false,
      moderation_note: note || null,
    })
    .eq("id", String(fd.get("id")));
  done();
}

export async function resolveReport(fd: FormData) {
  const admin = await requireAdmin();
  const outcome = String(fd.get("outcome"));
  const supabase = await createClient();
  const reportId = String(fd.get("id"));
  if (outcome === "hide") {
    await supabase.from("reviews").update({ status: "hidden" }).eq("id", String(fd.get("review_id")));
  }
  await supabase
    .from("review_reports")
    .update({
      status: outcome === "hide" ? "actioned" : "dismissed",
      resolved_at: new Date().toISOString(),
      resolved_by: admin.userId,
    })
    .eq("id", reportId);
  done();
}

export async function hideResponse(fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("lender_responses").update({ hidden: true }).eq("id", String(fd.get("id")));
  done();
}

export async function saveSettings(fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const moderation = fd.get("moderation_required") === "on";
  const minLos = Math.max(1, Math.min(1000, Number(fd.get("state_label_min_los")) || 5));
  await supabase.from("app_settings").update({ value: moderation, updated_at: new Date().toISOString() }).eq("key", "moderation_required");
  await supabase.from("app_settings").update({ value: minLos, updated_at: new Date().toISOString() }).eq("key", "state_label_min_los");
  done();
  redirect("/admin?tab=settings&saved=1");
}

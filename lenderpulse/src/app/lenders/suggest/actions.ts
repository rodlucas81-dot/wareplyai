"use server";

import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { checkFields, describeFindings } from "@/lib/pii";

export type SuggestState = { error?: string; ok?: string } | undefined;

export async function suggestLender(_prev: SuggestState, fd: FormData): Promise<SuggestState> {
  const v = await getViewer();
  if (v?.profile?.status !== "approved" || v.profile.role === "lender_rep") return { error: "Only approved LOs can suggest lenders." };
  const name = String(fd.get("name") ?? "").trim();
  const nmls = String(fd.get("nmls_id") ?? "").replace(/\D/g, "");
  const note = String(fd.get("note") ?? "").trim();
  if (name.length < 2) return { error: "Enter the lender's name." };
  if (nmls && !/^\d{3,10}$/.test(nmls)) return { error: "The NMLS ID should be numbers only." };
  const pii = checkFields([{ field: "note", label: "Note", value: note }]);
  if (pii.length) return { error: describeFindings(pii) };

  const supabase = await createClient();
  const { error } = await supabase.from("lenders").insert({
    name,
    slug: "",
    nmls_id: nmls || null,
    suggestion_note: note || null,
    status: "pending",
    suggested_by: v.userId,
  });
  if (error) {
    if (error.code === "23505") return { error: "That lender is already listed or already suggested." };
    return { error: "Couldn't save the suggestion." };
  }
  return { ok: `Thanks. ${name} goes live once an admin approves it.` };
}

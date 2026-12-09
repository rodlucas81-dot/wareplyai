"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { CATEGORIES, LOAN_TYPES, PRODUCTS, US_STATES } from "@/lib/constants";
import { checkFields, describeFindings, PII_MESSAGES, type PiiKind } from "@/lib/pii";

export type ReviewFormState = { error?: string; values?: Record<string, string> } | undefined;

const TEXT_FIELDS = [
  { field: "went_well", label: "What went well" },
  { field: "went_wrong", label: "What went wrong" },
  { field: "tip", label: "Tip for other LOs" },
];

const DB_ERRORS: Record<string, string> = {
  not_allowed: "Your account can't do that.",
  attestation_required: "Confirm that this review is about one specific loan.",
  lender_not_found: "That lender isn't available for reviews.",
  rate_limited: "You've posted 3 reviews of this lender in the last 30 days. Try again later.",
  edit_window_closed: "Reviews can only be edited for 30 days after posting.",
};

function dbErrorMessage(err: { message: string; details?: string | null }) {
  if (err.message === "pii_detected") {
    const [field, kinds] = (err.details ?? "").split(":");
    const label = TEXT_FIELDS.find((f) => f.field === field)?.label ?? "Your text";
    const what = (kinds ?? "").split(",").map((k) => PII_MESSAGES[k as PiiKind] ?? "borrower information").join(" and ");
    return `"${label}" contains ${what}. Remove it and try again.`;
  }
  return DB_ERRORS[err.message] ?? "Something went wrong saving the review. Try again.";
}

function parse(fd: FormData) {
  const values: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === "string") values[k] = v; });

  const ratings: Record<string, number> = {};
  for (const c of CATEGORIES) {
    const n = Number(values[c.column]);
    if (!Number.isInteger(n) || n < 1 || n > 5) return { values, error: `Rate "${c.label}" from 1 to 5.` };
    ratings[c.key] = n;
  }
  const send = values.would_send_again;
  if (send !== "yes" && send !== "no") return { values, error: "Answer \"Would you send this lender another loan?\"" };
  const lock = values.honored_lock;
  if (!["yes", "no", "na"].includes(lock)) return { values, error: "Answer \"Did the lender honor the terms quoted at lock?\"" };

  const product = PRODUCTS.some((p) => p.value === values.product) ? values.product : "";
  const loanType = LOAN_TYPES.some((p) => p.value === values.loan_type) ? values.loan_type : "";
  const state = US_STATES.some(([c]) => c === values.state) ? values.state : "";
  const quarter = /^20\d{2}-Q[1-4]$/.test(values.close_quarter ?? "") ? values.close_quarter : "";

  const pii = checkFields(TEXT_FIELDS.map((f) => ({ ...f, value: values[f.field] })));
  if (pii.length) {
    return { values, error: `${describeFindings(pii)} Remove it before posting. Reviews can't include borrower details.` };
  }

  return {
    values,
    args: {
      p_pricing: ratings.pricing,
      p_turn_times: ratings.turn_times,
      p_underwriting: ratings.underwriting,
      p_ae: ratings.ae,
      p_processing: ratings.processing,
      p_appraisal: ratings.appraisal,
      p_closing: ratings.closing,
      p_communication: ratings.communication,
      p_would_send_again: send === "yes",
      p_honored_lock: lock === "na" ? undefined : lock === "yes",
      p_product: product,
      p_loan_type: loanType,
      p_state: state,
      p_close_quarter: quarter,
      p_went_well: values.went_well ?? "",
      p_went_wrong: values.went_wrong ?? "",
      p_tip: values.tip ?? "",
    },
  };
}

export async function submitReview(_prev: ReviewFormState, fd: FormData): Promise<ReviewFormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const parsed = parse(fd);
  if (!parsed.args) return { error: parsed.error, values: parsed.values };
  if (parsed.values.one_loan !== "on") {
    return { error: DB_ERRORS.attestation_required, values: parsed.values };
  }

  const supabase = await createClient();
  const lenderId = String(fd.get("lender_id") ?? "");
  const { error } = await supabase.rpc("submit_review", {
    p_lender_id: lenderId,
    ...parsed.args,
    p_one_loan_attested: true,
  });
  if (error) return { error: dbErrorMessage(error), values: parsed.values };

  revalidatePath("/", "layout");
  redirect("/my-reviews?posted=1");
}

export async function updateReview(_prev: ReviewFormState, fd: FormData): Promise<ReviewFormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const parsed = parse(fd);
  if (!parsed.args) return { error: parsed.error, values: parsed.values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_review", {
    p_review_id: String(fd.get("review_id") ?? ""),
    ...parsed.args,
  });
  if (error) return { error: dbErrorMessage(error), values: parsed.values };

  revalidatePath("/", "layout");
  redirect("/my-reviews?edited=1");
}

export type SimpleState = { error?: string; ok?: string } | undefined;

export async function reportReview(_prev: SimpleState, fd: FormData): Promise<SimpleState> {
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 5) return { error: "Tell us briefly what's wrong with this review." };
  const supabase = await createClient();
  const { error } = await supabase.from("review_reports").insert({
    review_id: String(fd.get("review_id") ?? ""),
    reason: reason.slice(0, 1000),
  });
  if (error) {
    if (error.code === "23505") return { ok: "You already reported this review. An admin will look at it." };
    return { error: "Couldn't send the report. Try again." };
  }
  return { ok: "Thanks. An admin will look at it." };
}

export async function respondToReview(_prev: SimpleState, fd: FormData): Promise<SimpleState> {
  const viewer = await getViewer();
  const lenderId = viewer?.profile?.role === "lender_rep" && viewer.profile.status === "approved" ? viewer.profile.lender_id : null;
  if (!lenderId) return { error: "Only an approved lender account can respond." };

  const body = String(fd.get("body") ?? "").trim();
  if (body.length < 2) return { error: "Write a response first." };
  const pii = checkFields([{ field: "body", label: "Your response", value: body }]);
  if (pii.length) return { error: `${describeFindings(pii)} Remove it before posting.` };

  const supabase = await createClient();
  const reviewId = String(fd.get("review_id") ?? "");
  const existing = String(fd.get("response_id") ?? "");
  const { error } = existing
    ? await supabase.from("lender_responses").update({ body }).eq("id", existing)
    : await supabase.from("lender_responses").insert({ review_id: reviewId, lender_id: lenderId, body });
  if (error) {
    if (error.code === "23505") return { error: "This review already has a response from your lender." };
    if (error.message === "pii_detected") return { error: "Your response contains borrower information. Remove it and try again." };
    return { error: "Couldn't save the response." };
  }
  revalidatePath("/", "layout");
  return { ok: "Response posted." };
}

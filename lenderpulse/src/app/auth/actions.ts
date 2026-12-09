"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { US_STATES } from "@/lib/constants";

export type AuthState = { error?: string; ok?: string } | undefined;

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Confirm your email first. Check your inbox for the link." };
    }
    return { error: "That email and password don't match." };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const accountType = formData.get("account_type") === "lender_rep" ? "lender_rep" : "lo";
  const fullName = String(formData.get("full_name") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nmls = String(formData.get("nmls_id") ?? "").replace(/\D/g, "");
  const state = String(formData.get("license_state") ?? "").toUpperCase();
  const lenderName = String(formData.get("lender_name") ?? "").trim();

  if (fullName.length < 2) return { error: "Enter your full name." };
  if (company.length < 2) return { error: "Enter your company." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid work email." };
  if (password.length < 10) return { error: "Use a password of at least 10 characters." };
  if (accountType === "lo") {
    if (!/^\d{3,10}$/.test(nmls)) return { error: "Enter your individual NMLS ID (numbers only)." };
    if (!US_STATES.some(([c]) => c === state)) return { error: "Pick the state you're licensed in." };
  } else if (lenderName.length < 2) {
    return { error: "Enter the lender you represent." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback`,
      data: {
        account_type: accountType,
        full_name: fullName,
        company,
        nmls_id: accountType === "lo" ? nmls : null,
        license_state: accountType === "lo" ? state : null,
        lender_name: accountType === "lender_rep" ? lenderName : null,
      },
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return { error: "An account with that email already exists. Sign in instead." };
    return { error: error.message };
  }
  return {
    ok: "Account created. Check your email to confirm it. After that, your account waits for approval; we check every NMLS ID by hand.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { APP_NAME, APP_TAGLINE } from "@/config/brand";
import { getViewer } from "@/lib/viewer";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; confirm?: string }> }) {
  const { next, confirm } = await searchParams;
  if (await getViewer()) redirect("/");
  return (
    <div className="mx-auto max-w-sm space-y-6 pt-4">
      <div>
        <h1 className="text-2xl font-bold">{APP_NAME}</h1>
        <p className="mt-1 text-slate-600">{APP_TAGLINE} Verified loan officers only.</p>
      </div>
      {confirm === "failed" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          That confirmation link didn&apos;t work or has expired. Sign in, or sign up again.
        </p>
      )}
      <div className="card">
        <LoginForm next={next} />
      </div>
      <p className="text-center text-sm text-slate-600">
        New here? <Link href="/signup" className="font-medium text-brand-700 underline">Create an account</Link>
      </p>
    </div>
  );
}

import Link from "next/link";
import { APP_NAME } from "@/config/brand";
import { getViewer } from "@/lib/viewer";
import { signOut } from "@/app/auth/actions";

export async function SiteHeader() {
  const viewer = await getViewer();
  const p = viewer?.profile;
  const approved = p?.status === "approved";

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight text-brand-700">
          {APP_NAME}
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-sm">
          {approved && p?.role !== "lender_rep" && (
            <Link href="/my-reviews" className="rounded-md px-2 py-1.5 text-slate-700 hover:bg-slate-100">
              My reviews
            </Link>
          )}
          {approved && p?.role === "lender_rep" && (
            <Link href="/rep" className="rounded-md px-2 py-1.5 text-slate-700 hover:bg-slate-100">
              My lender
            </Link>
          )}
          {approved && p?.role === "admin" && (
            <Link href="/admin" className="rounded-md px-2 py-1.5 text-slate-700 hover:bg-slate-100">
              Admin
            </Link>
          )}
          {viewer ? (
            <form action={signOut}>
              <button className="rounded-md px-2 py-1.5 text-slate-500 hover:bg-slate-100">Sign out</button>
            </form>
          ) : (
            <Link href="/login" className="rounded-md px-2 py-1.5 text-slate-700 hover:bg-slate-100">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

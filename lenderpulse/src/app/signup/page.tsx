import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6 pt-4">
      <h1 className="text-2xl font-bold">Create an account</h1>
      <div className="card">
        <SignupForm />
      </div>
      <p className="text-center text-sm text-slate-600">
        Already have one? <Link href="/login" className="font-medium text-brand-700 underline">Sign in</Link>
      </p>
    </div>
  );
}

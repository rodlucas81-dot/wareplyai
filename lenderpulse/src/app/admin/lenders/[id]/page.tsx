import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/viewer";
import { CHANNELS, PRODUCTS, US_STATES } from "@/lib/constants";
import { setLenderStatus, updateLender } from "../../actions";

export const metadata = { title: "Edit lender" };

export default async function EditLenderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: l } = await supabase.from("lenders").select("*").eq("id", id).maybeSingle();
  if (!l) notFound();
  const allStates = l.states.length >= US_STATES.length;

  return (
    <div className="space-y-4">
      <Link href="/admin?tab=lenders" className="text-sm text-slate-500">&larr; Lenders</Link>
      <h1 className="text-2xl font-bold">{l.name}</h1>
      {sp.saved && <p className="text-sm text-green-700">Saved.</p>}
      {sp.error && <p className="text-sm text-red-700">{sp.error}</p>}
      <form action={updateLender} className="card space-y-4">
        <input type="hidden" name="id" value={l.id} />
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" defaultValue={l.name} required className="input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="nmls_id">Company NMLS ID</label>
            <input id="nmls_id" name="nmls_id" defaultValue={l.nmls_id ?? ""} inputMode="numeric" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="website">Website</label>
            <input id="website" name="website" defaultValue={l.website ?? ""} className="input" />
          </div>
        </div>
        <fieldset>
          <legend className="label">Channels</legend>
          <div className="space-y-1.5">
            {CHANNELS.map((c) => (
              <label key={c.value} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="channels" value={c.value} defaultChecked={l.channels.includes(c.value)} className="size-5" />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Products</legend>
          <div className="grid grid-cols-2 gap-1.5">
            {PRODUCTS.map((p) => (
              <label key={p.value} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="products" value={p.value} defaultChecked={l.products.includes(p.value)} className="size-5" />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="all_states" defaultChecked={allStates} className="size-5" /> All states (and DC, PR)
          </label>
          <label className="label mt-2" htmlFor="states">Or list state codes</label>
          <input id="states" name="states" defaultValue={allStates ? "" : l.states.join(", ")} placeholder="FL, GA, TX" className="input" />
        </div>
        <button className="btn">Save lender</button>
      </form>
      <form action={setLenderStatus} className="flex items-center gap-2">
        <input type="hidden" name="id" value={l.id} />
        <span className="text-sm text-slate-600">Status: {l.status}</span>
        {l.status !== "approved" && (<><input type="hidden" name="status" value="approved" /><button className="btn-sm">Approve</button></>)}
        {l.status === "approved" && (<><input type="hidden" name="status" value="rejected" /><button className="btn-sm text-red-700">Remove from site</button></>)}
      </form>
    </div>
  );
}

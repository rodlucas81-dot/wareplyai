export function fmtScore(n: number | null | undefined) {
  return n == null ? null : Number(n).toFixed(1);
}
export function fmtPct(n: number | null | undefined) {
  return n == null ? null : `${Math.round(Number(n))}%`;
}
export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** Days elapsed since an ISO timestamp. Used by server-rendered pages only. */
export function daysSince(iso: string) {
  return (Date.now() - new Date(iso).getTime()) / 86_400_000;
}

export const CATEGORIES = [
  { key: "pricing", column: "r_pricing", label: "Pricing competitiveness", hint: "Rate sheet and pricing versus the market" },
  { key: "turn_times", column: "r_turn_times", label: "Turn times", hint: "Submission to approval, and conditions" },
  { key: "underwriting", column: "r_underwriting", label: "Underwriting reasonableness", hint: "Conditions follow their own guidelines, no overlays or surprises" },
  { key: "ae", column: "r_ae", label: "AE responsiveness", hint: "" },
  { key: "processing", column: "r_processing", label: "Processor and account manager support", hint: "" },
  { key: "appraisal", column: "r_appraisal", label: "Appraisal and valuation", hint: "AMC, desk reviews, how ROVs are handled" },
  { key: "closing", column: "r_closing", label: "Closing and funding", hint: "" },
  { key: "communication", column: "r_communication", label: "Communication with the broker", hint: "" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];
export type CategoryColumn = (typeof CATEGORIES)[number]["column"];

export const PRODUCTS = [
  { value: "agency", label: "Agency" },
  { value: "fha_va", label: "FHA/VA" },
  { value: "non_qm", label: "Non-QM" },
  { value: "dscr", label: "DSCR" },
  { value: "bank_statement", label: "Bank statement" },
  { value: "foreign_national", label: "Foreign national" },
  { value: "heloc", label: "HELOC" },
  { value: "fix_and_flip", label: "Fix and flip" },
  { value: "commercial", label: "Commercial" },
] as const;

export const CHANNELS = [
  { value: "wholesale", label: "Wholesale" },
  { value: "non_delegated_correspondent", label: "Non-delegated correspondent" },
] as const;

export const LOAN_TYPES = [
  { value: "purchase", label: "Purchase" },
  { value: "rate_term_refi", label: "Rate/term refi" },
  { value: "cash_out_refi", label: "Cash-out refi" },
  { value: "other", label: "Other" },
] as const;

export const US_STATES: [string, string][] = [
  ["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],
  ["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],
  ["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],
  ["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],
  ["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],
  ["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],
  ["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],
  ["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],
  ["PA","Pennsylvania"],["PR","Puerto Rico"],["RI","Rhode Island"],["SC","South Carolina"],
  ["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],
  ["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"],
];

export function productLabel(v: string | null | undefined) {
  return PRODUCTS.find((p) => p.value === v)?.label ?? null;
}
export function loanTypeLabel(v: string | null | undefined) {
  return LOAN_TYPES.find((p) => p.value === v)?.label ?? null;
}
export function channelLabel(v: string) {
  return CHANNELS.find((p) => p.value === v)?.label ?? v;
}

export function quarterOf(d: Date) {
  return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
}

/** The current quarter and the previous 7, newest first, for the close-quarter picker. */
export function recentQuarters(count = 8, now = new Date()) {
  const out: string[] = [];
  let y = now.getUTCFullYear();
  let q = Math.floor(now.getUTCMonth() / 3) + 1;
  for (let i = 0; i < count; i++) {
    out.push(`${y}-Q${q}`);
    q -= 1;
    if (q === 0) { q = 4; y -= 1; }
  }
  return out;
}

export function quarterLabel(q: string) {
  const [y, qq] = q.split("-");
  return `${qq} ${y}`;
}

// NMLS Consumer Access lookup for an individual. Opened by the admin by hand;
// the app never fetches it.
export function nmlsLookupUrl(nmlsId: string) {
  return `https://www.nmlsconsumeraccess.org/EntityDetails.aspx/INDIVIDUAL/${encodeURIComponent(nmlsId)}`;
}
export const NMLS_SEARCH_URL = "https://www.nmlsconsumeraccess.org/";

export const EDIT_WINDOW_DAYS = 30;
export const MIN_REVIEWS_FOR_SCORE = 3;

// Borrower-data check run on the server before a review or response is saved.
// The database runs the same patterns again in public.pii_findings() as a
// backstop (supabase/migrations/..._functions_rls.sql). If you change a
// pattern here, change it there too; `npm run test:pii` checks both agree.
//
// Regex can't catch everything and will sometimes block clean text. The
// admin review queue is the second line of defense.

export type PiiKind = "ssn" | "email" | "phone" | "loan_number" | "address" | "person_name";

const STREET = "Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Place|Pl|Circle|Cir|Terrace|Ter|Parkway|Pkwy|Trail|Trl|Highway|Hwy";

const PATTERNS: Record<PiiKind, RegExp[]> = {
  ssn: [/\b\d{3}[- ]\d{2}[- ]\d{4}\b/],
  email: [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  phone: [/(\(\d{3}\)\s?|\b\d{3}[ .-])\d{3}[ .-]\d{4}\b/],
  loan_number: [
    /\d{8,}/,
    /\b(loan|file|case|application|app|account|acct)\s*(#|no\.?|num(ber)?)\s*:?\s*#?\s*[a-z0-9-]*\d[a-z0-9-]{2,}/i,
  ],
  address: [
    new RegExp(`\\b\\d{1,6}\\s+([NSEW]\\.?\\s+)?([A-Z][A-Za-z0-9'.-]*\\s+){1,3}(${STREET})\\b`),
    /\b\d{1,6}\s+([a-z]+\s+){1,3}(street|avenue|road|drive|lane|boulevard|court|parkway|terrace)\b/i,
  ],
  person_name: [
    /\b([Bb]orrowers?|[Cc]o-[Bb]orrowers?|[Cc]lients?|[Bb]uyers?|[Ss]ellers?|[Aa]pplicants?)('s)?\s*(name\s*(is|was)?\s*:?\s*)?[A-Z][a-z]+(\s+[A-Z][a-z]+)?/,
    /\b(Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+/,
  ],
};

export const PII_MESSAGES: Record<PiiKind, string> = {
  ssn: "a Social Security number",
  email: "an email address",
  phone: "a phone number",
  loan_number: "a loan, file or account number (or another long number)",
  address: "a street address",
  person_name: "what looks like a borrower's or another person's name",
};

export function piiFindings(text: string | null | undefined): PiiKind[] {
  if (!text) return [];
  return (Object.keys(PATTERNS) as PiiKind[]).filter((kind) =>
    PATTERNS[kind].some((re) => re.test(text)),
  );
}

export type FieldFindings = { field: string; label: string; kinds: PiiKind[] }[];

export function checkFields(fields: { field: string; label: string; value: string | null | undefined }[]): FieldFindings {
  return fields
    .map((f) => ({ field: f.field, label: f.label, kinds: piiFindings(f.value) }))
    .filter((f) => f.kinds.length > 0);
}

export function describeFindings(found: FieldFindings): string {
  return found
    .map((f) => `"${f.label}" contains ${f.kinds.map((k) => PII_MESSAGES[k]).join(" and ")}.`)
    .join(" ");
}

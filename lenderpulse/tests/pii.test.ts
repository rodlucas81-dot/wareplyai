// PII checker tests. Run with: npm run test:pii
// With a local Supabase running, `npm run test:pii-sql` also checks that the
// database copy of the patterns gives the same answer for every case.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { piiFindings } from "../src/lib/pii.ts";

const cases: [string, string[]][] = [
  ["Borrower John Smith was great to work with", ["person_name"]],
  ["The client's name was Maria", ["person_name"]],
  ["Mrs. Lopez needed a gift letter", ["person_name"]],
  ["SSN 123-45-6789 was on the form", ["ssn"]],
  ["email me at lo@example.com", ["email"]],
  ["Call (555) 123-4567", ["phone"]],
  ["Call 555.123.4567 any time", ["phone"]],
  ["Loan # 23-8841 got suspended", ["loan_number"]],
  ["loan number: A12345 was delayed", ["loan_number"]],
  ["ref 1234567890 in their portal", ["loan_number"]],
  ["Property at 123 Main St in Orlando", ["address"]],
  ["it was 4500 sunset boulevard", ["address"]],
  // Clean text that must pass
  ["Took 30 days the way they ran it", []],
  ["Closed in 21 days, AE answered same day", []],
  ["Pricing was 0.25 better than UWM on a $450,000 loan", []],
  ["The borrower had a 720 FICO and 25% down", []],
  ["Submit with a full package; missing docs reset the clock.", []],
  ["DSCR 1.15 with rent schedule", []],
  ["Q3 2026 close, conditions cleared in 48 hours", []],
];

for (const [text, expected] of cases) {
  test(`app: ${text}`, () => {
    assert.deepEqual(piiFindings(text), expected);
  });
}

if (process.env.PII_SQL === "1") {
  const db = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  for (const [text] of cases) {
    test(`app and database agree: ${text}`, () => {
      const sql = "select array_to_string(public.pii_findings($q$" + text + "$q$), ',')";
      const res = execFileSync("psql", [db, "-tA", "-c", sql], { encoding: "utf8" }).trim();
      assert.equal(res, piiFindings(text).join(","));
    });
  }
}

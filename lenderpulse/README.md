# LenderPulse

Private review platform where licensed loan officers rate the wholesale and non-QM lenders they send loans to. "LenderPulse" is a working name: set `NEXT_PUBLIC_APP_NAME` to rename it in the UI.

Stack: Next.js 16 (App Router, TypeScript, Tailwind 4), Supabase (Postgres, Auth, RLS), Netlify.

This app lives in the `lenderpulse/` folder of the repo. The repo root is a separate static site with its own Netlify config; the two don't touch.

## How it's put together

- Every page runs as the signed-in user, so Supabase Row Level Security decides what each person can read. There is no service-role key anywhere in the app.
- Reviewer identity is stored in `review_authors`, not on `reviews`. Only the author and admins can read that table, so other LOs and lenders can't link reviews to a person or to each other.
- LOs can't insert reviews directly. Reviews go through the `submit_review` and `update_review` database functions, which check approval, the 30-day edit window, the "one loan" attestation, the 3-per-lender-per-30-days limit, and the borrower-data patterns.
- The borrower-data check runs twice: in `src/lib/pii.ts` for a clear message, and in `public.pii_findings()` in the database as a backstop. `npm run test:pii-sql` checks both give the same answers.
- Scoring is in `supabase/migrations/20261209000003_scoring.sql`, with the formula explained at the top of the file.

Database files:

| File | What it holds |
|---|---|
| `supabase/migrations/..._schema.sql` | Tables, types, settings |
| `supabase/migrations/..._functions_rls.sql` | Sign-up trigger, PII check, review functions, all RLS policies |
| `supabase/migrations/..._scoring.sql` | Score and trend functions |
| `supabase/migrations/..._seed_lenders.sql` | The 32 starter lender names |
| `supabase/seed.sql` | **Fake** sample accounts and reviews, for testing only |
| `supabase/remove_sample_data.sql` | Deletes every fake record |
| `supabase/tests/rls_test.sql` | 39 checks of the RLS rules |

## Run it locally

You need Node 22 and Docker running.

```bash
cd lenderpulse
npm install
npx supabase start        # starts a local Supabase in Docker and applies migrations + seed
cp .env.example .env.local
```

Put the `Publishable key` that `supabase start` printed into `.env.local` as `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (run `npx supabase status` to see it again). Then:

```bash
npm run dev
```

Open http://localhost:3000. Local email confirmation is off, so sign-up signs you in right away.

Sample logins from `supabase/seed.sql`, all with password `sample-password-123`:

| Email | Account |
|---|---|
| sample.lo.fl@example.com | Approved LO, Florida |
| sample.lo.tx@example.com | Approved LO, Texas |
| sample.lo.ca@example.com | Approved LO, California |
| sample.pending@example.com | Pending LO |
| sample.rep@example.com | Approved lender rep for Angel Oak |

To get an admin locally, sign up with any email and promote it (see "Make your account admin" below), using `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres"`.

Tests:

```bash
npm run test:pii          # borrower-data patterns
npm run db:reset          # fresh local DB with seed data
npm run test:rls          # RLS checks (needs a fresh reset)
npm run test:pii-sql      # app and database patterns agree
```

## Set up Supabase (hosted)

1. Create a project at supabase.com.
2. Apply the migrations. Either link the CLI and push:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   or paste each file in `supabase/migrations/` into the SQL editor, in filename order.
3. Sample data is optional. To see the pages working on the hosted project, paste `supabase/seed.sql` into the SQL editor. Delete it with `supabase/remove_sample_data.sql` before real LOs join.
4. Authentication settings:
   - URL Configuration: set Site URL to your Netlify URL, and add `https://<your-site>/auth/callback` to Redirect URLs.
   - Email: keep "Confirm email" on.
   - The built-in Supabase email sender has a low hourly limit. For more than a handful of sign-ups, add your own SMTP under Authentication settings.
5. From Project Settings > API, copy the Project URL and the publishable key (the legacy anon key also works).

## Deploy on Netlify

1. Add a new site from this Git repo.
2. Build settings:
   - Base directory: `lenderpulse`
   - Build command and publish directory come from `lenderpulse/netlify.toml`.
3. Environment variables (Site configuration > Environment variables):

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (or anon) key |
| `NEXT_PUBLIC_SITE_URL` | Your Netlify URL, e.g. `https://lenderpulse.netlify.app` |
| `NEXT_PUBLIC_APP_NAME` | `LenderPulse`, or the new name |

All four are safe to expose in the browser. RLS protects the data. Don't add the Supabase service-role key; the app doesn't use it.

## Make your account admin

Sign up through the site first, confirm the email, then run this in the Supabase SQL editor:

```sql
update public.profiles
set role = 'admin', status = 'approved', approved_at = now()
where work_email = 'you@yourcompany.com';
```

Sign out and back in. The Admin link appears in the header.

## Admin work

- **Pending users.** Each LO shows their NMLS ID with a link to NMLS Consumer Access. Check it there by hand, then approve or reject. For lender reps, pick the lender to link them to before approving. A rep can only respond on that lender's reviews.
- **Lenders.** Approve or reject LO suggestions, and fill in NMLS ID, channels, products and states for the starter list.
- **Review queue.** New reviews while the admin check is on, and live reviews their author edited. You see who wrote each one.
- **Reported.** Hide the review or dismiss the report.
- **Settings.** Turn the admin check off after the launch period. Set how many approved LOs must share a state before reviews show "Verified LO, <State>". The default is 5.

## Notes and limits

- The NMLS link uses the URL pattern `nmlsconsumeraccess.org/EntityDetails.aspx/INDIVIDUAL/<id>`. I couldn't open that site from the build environment to confirm it. If it doesn't open the right record, the "NMLS search page" link next to it goes to the search page.
- "One review per loan" can't be enforced without a loan identifier, and storing one would break the no-borrower-data rule. The app asks the LO to confirm the review covers one loan and caps each LO at 3 reviews of the same lender in 30 days.
- The borrower-data check is regex. It will miss some things and sometimes block clean text. Keep the admin check on until you trust what's coming in.
- The starter lender list is a draft. Some names may have merged, renamed or left the broker channel.
- Terms and Privacy are placeholders and need an attorney.

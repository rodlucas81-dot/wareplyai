-- Removes every FAKE sample record loaded by supabase/seed.sql.
-- Run once in the Supabase SQL editor before real LOs start posting.
delete from public.reviews where is_sample;  -- cascades to authors, responses, reports
delete from auth.users where email in (
  'sample.lo.fl@example.com', 'sample.lo.tx@example.com', 'sample.lo.ca@example.com',
  'sample.pending@example.com', 'sample.rep@example.com'
);  -- cascades to profiles

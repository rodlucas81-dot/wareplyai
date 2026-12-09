-- ===========================================================================
-- FAKE SAMPLE DATA. NOT REAL REVIEWS. NOT REAL PEOPLE.
-- Loads sample accounts and reviews so the pages have something to show.
-- Every sample review has is_sample = true and shows a "Sample review" badge.
-- Remove all of it with supabase/remove_sample_data.sql before real users join.
--
-- Sample logins (local only), password for all: sample-password-123
--   sample.lo.fl@example.com    approved LO, Florida
--   sample.lo.tx@example.com    approved LO, Texas
--   sample.lo.ca@example.com    approved LO, California
--   sample.pending@example.com  pending LO (shows up in the admin queue)
--   sample.rep@example.com      approved lender rep for Angel Oak Mortgage Solutions
-- ===========================================================================

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-4000-a000-000000000001'::uuid, 'sample.lo.fl@example.com', '{"account_type":"lo","full_name":"Sample LO Florida","company":"Sample Brokerage FL","nmls_id":"1000001","license_state":"FL"}'),
      ('00000000-0000-4000-a000-000000000002'::uuid, 'sample.lo.tx@example.com', '{"account_type":"lo","full_name":"Sample LO Texas","company":"Sample Brokerage TX","nmls_id":"1000002","license_state":"TX"}'),
      ('00000000-0000-4000-a000-000000000003'::uuid, 'sample.lo.ca@example.com', '{"account_type":"lo","full_name":"Sample LO California","company":"Sample Brokerage CA","nmls_id":"1000003","license_state":"CA"}'),
      ('00000000-0000-4000-a000-000000000004'::uuid, 'sample.pending@example.com', '{"account_type":"lo","full_name":"Sample Pending LO","company":"Sample Brokerage NJ","nmls_id":"1000004","license_state":"NJ"}'),
      ('00000000-0000-4000-a000-000000000005'::uuid, 'sample.rep@example.com', '{"account_type":"lender_rep","full_name":"Sample Lender Rep","company":"Angel Oak Mortgage Solutions","lender_name":"Angel Oak Mortgage Solutions"}')
    ) as t(id, email, meta)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('sample-password-123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, u.meta::jsonb, now(), now(),
      '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
    values (gen_random_uuid(), u.id, u.id::text,
            jsonb_build_object('sub', u.id::text, 'email', u.email), 'email', now(), now(), now())
    on conflict do nothing;
  end loop;
end $$;

update public.profiles set status = 'approved', approved_at = now(), admin_note = 'SAMPLE ACCOUNT'
where id in ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002',
             '00000000-0000-4000-a000-000000000003');

update public.profiles
set status = 'approved', approved_at = now(), admin_note = 'SAMPLE ACCOUNT',
    lender_id = (select id from public.lenders where name = 'Angel Oak Mortgage Solutions')
where id = '00000000-0000-4000-a000-000000000005';

update public.profiles set admin_note = 'SAMPLE ACCOUNT'
where id = '00000000-0000-4000-a000-000000000004';

-- Sample reviews. Inserted directly (bypassing submit_review) so the dates can
-- be spread across quarters for the trend chart.
create temporary table sample_reviews (
  lender text, author uuid, status public.review_status, created timestamptz,
  p int, t int, u int, ae int, pr int, ap int, cl int, co int,
  product text, loan_type text, state char(2), q text,
  lock boolean, again boolean, well text, wrong text, tip text
) on commit drop;

insert into sample_reviews values
  ('UWM', '00000000-0000-4000-a000-000000000001', 'published', now() - interval '20 days',
   5,5,4,4,4,3,5,4, 'agency', 'purchase', 'FL', null, true, true,
   '[SAMPLE] Fast initial underwrite. Clear to close came quicker than I quoted the realtor.',
   '[SAMPLE] Appraisal came in through their AMC and took longer than expected.',
   '[SAMPLE] Submit with a full package; missing docs reset the clock.'),
  ('UWM', '00000000-0000-4000-a000-000000000002', 'published', now() - interval '80 days',
   4,4,4,3,4,4,4,4, 'fha_va', 'purchase', 'TX', null, true, true,
   '[SAMPLE] Pricing was sharp on FHA that week.',
   '[SAMPLE] AE was slow to answer on a Friday afternoon.',
   null),
  ('UWM', '00000000-0000-4000-a000-000000000003', 'published', now() - interval '200 days',
   4,3,3,4,3,3,4,3, 'agency', 'rate_term_refi', 'CA', null, true, false,
   '[SAMPLE] Pricing competitive on the refi.',
   '[SAMPLE] A condition came back that their own guide did not require. Took two rounds to clear.',
   '[SAMPLE] Ask for the UW guideline reference when a condition looks like an overlay.'),
  ('UWM', '00000000-0000-4000-a000-000000000001', 'published', now() - interval '420 days',
   3,3,3,3,3,2,3,3, 'agency', 'purchase', 'FL', null, false, false,
   '[SAMPLE] Closing went fine in the end.',
   '[SAMPLE] Lock terms changed after a re-disclosure and pricing got worse.',
   null),
  ('Angel Oak Mortgage Solutions', '00000000-0000-4000-a000-000000000001', 'published', now() - interval '15 days',
   4,4,5,5,4,4,4,5, 'dscr', 'purchase', 'FL', null, true, true,
   '[SAMPLE] DSCR calc matched their matrix exactly. No surprises.',
   null,
   '[SAMPLE] Order the rent schedule with the appraisal up front.'),
  ('Angel Oak Mortgage Solutions', '00000000-0000-4000-a000-000000000002', 'published', now() - interval '110 days',
   3,4,4,4,4,3,4,4, 'bank_statement', 'cash_out_refi', 'TX', null, true, true,
   '[SAMPLE] Bank statement income worksheet was reasonable.',
   '[SAMPLE] Desk review added about a week.',
   null),
  ('Angel Oak Mortgage Solutions', '00000000-0000-4000-a000-000000000003', 'published', now() - interval '45 days',
   4,3,4,5,5,4,4,4, 'dscr', 'purchase', 'CA', null, null, true,
   '[SAMPLE] Processor stayed on top of every condition.',
   null, null),
  ('Angel Oak Mortgage Solutions', '00000000-0000-4000-a000-000000000002', 'published', now() - interval '300 days',
   3,3,4,4,4,3,3,4, 'foreign_national', 'purchase', 'TX', null, true, true,
   '[SAMPLE] One of the few with a workable foreign national program.',
   '[SAMPLE] Funding wire was a day late.', null),
  ('Kiavi', '00000000-0000-4000-a000-000000000003', 'published', now() - interval '30 days',
   4,5,4,4,4,4,5,4, 'fix_and_flip', 'purchase', 'CA', null, true, true,
   '[SAMPLE] Very quick close on a flip.', null, null),
  ('Kiavi', '00000000-0000-4000-a000-000000000001', 'published', now() - interval '60 days',
   3,4,4,3,3,4,4,3, 'fix_and_flip', 'purchase', 'FL', null, true, true,
   '[SAMPLE] Draw process was straightforward.', null, null),
  -- Extra UWM reviews so the quarterly trend has scored quarters.
  ('UWM', '00000000-0000-4000-a000-000000000002', 'published', now() - interval '25 days',
   4,4,4,5,4,3,4,4, 'agency', 'purchase', 'TX', null, true, true,
   '[SAMPLE] AE picked up on the first call.', null, null),
  ('UWM', '00000000-0000-4000-a000-000000000003', 'published', now() - interval '30 days',
   5,4,3,4,4,4,4,4, 'agency', 'cash_out_refi', 'CA', null, true, true,
   '[SAMPLE] Good price on a cash-out.', '[SAMPLE] One extra condition on the payoff.', null),
  ('UWM', '00000000-0000-4000-a000-000000000003', 'published', now() - interval '95 days',
   4,4,3,3,4,3,4,3, 'fha_va', 'purchase', 'CA', null, true, true,
   '[SAMPLE] FHA closed on time.', null, null),
  ('UWM', '00000000-0000-4000-a000-000000000001', 'published', now() - interval '100 days',
   3,4,4,4,3,3,4,4, 'agency', 'purchase', 'FL', null, true, true,
   '[SAMPLE] Steady, no surprises.', null, null),
  -- Waiting in the admin review queue:
  ('Kiavi', '00000000-0000-4000-a000-000000000002', 'pending', now() - interval '1 day',
   2,3,3,2,3,3,3,2, 'fix_and_flip', 'purchase', 'TX', null, true, false,
   '[SAMPLE] Pending review for the admin queue.', '[SAMPLE] Slow AE.', null);

do $$
declare
  s record;
  v_id uuid;
  v_label text;
begin
  for s in select * from sample_reviews loop
    v_label := case s.author
      when '00000000-0000-4000-a000-000000000001' then 'Verified LO, Florida'
      when '00000000-0000-4000-a000-000000000002' then 'Verified LO, Texas'
      else 'Verified LO, California' end;
    insert into public.reviews (
      lender_id, status, r_pricing, r_turn_times, r_underwriting, r_ae, r_processing,
      r_appraisal, r_closing, r_communication, product, loan_type, state, close_quarter,
      honored_lock, would_send_again, went_well, went_wrong, tip, author_label, is_sample,
      created_at, updated_at, published_at
    ) values (
      (select id from public.lenders where name = s.lender), s.status,
      s.p, s.t, s.u, s.ae, s.pr, s.ap, s.cl, s.co, s.product, s.loan_type, s.state,
      public.quarter_of((s.created - interval '20 days')::date),
      s.lock, s.again, s.well, s.wrong, s.tip, v_label, true,
      s.created, s.created, case when s.status = 'published' then s.created end
    ) returning id into v_id;
    insert into public.review_authors (review_id, author_id) values (v_id, s.author);
  end loop;
end $$;

-- A sample lender response.
insert into public.lender_responses (review_id, lender_id, author_id, body)
select r.id, r.lender_id, '00000000-0000-4000-a000-000000000005',
       '[SAMPLE] Thanks for the feedback. We have added staff to the desk review team to shorten that step.'
from public.reviews r
join public.lenders l on l.id = r.lender_id
where l.name = 'Angel Oak Mortgage Solutions' and r.went_wrong like '%Desk review%';

-- A sample report, so the reported-reviews queue isn't empty.
insert into public.review_reports (review_id, reporter_id, reason)
select r.id, '00000000-0000-4000-a000-000000000002', '[SAMPLE] Report to show the admin queue.'
from public.reviews r
join public.lenders l on l.id = r.lender_id
where l.name = 'UWM' and r.went_wrong like '%Lock terms changed%';

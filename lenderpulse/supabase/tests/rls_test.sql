-- RLS checks. Run against a freshly reset local DB (with seed):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Every check raises an exception on failure; the script prints PASS lines.
begin;

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %', label;
end $$;

-- Admin user for the test
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-0000000000aa', 'authenticated', 'authenticated', 'rls-admin@test.local',
        '{"account_type":"lo","full_name":"Test Admin","company":"Test","nmls_id":"999","license_state":"FL"}', now(), now(), '', '', '', '');
update public.profiles set role = 'admin', status = 'approved' where id = '00000000-0000-4000-a000-0000000000aa';

-- A user trying to sign up as admin through metadata gets 'lo'
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-a000-0000000000bb', 'authenticated', 'authenticated', 'sneaky@test.local',
        '{"account_type":"admin","role":"admin","full_name":"Sneaky","company":"Xco","nmls_id":"12345","license_state":"FL"}', now(), now(), '', '', '', '');
select pg_temp.check((select role = 'lo' and status = 'pending' from public.profiles where id = '00000000-0000-4000-a000-0000000000bb'),
  'sign-up metadata cannot create an admin');

-- ---- Anonymous
select pg_temp.as_anon();
select pg_temp.check((select count(*) from public.reviews) = 0, 'anon reads no reviews');
select pg_temp.check((select count(*) from public.lenders) = 0, 'anon reads no lenders');
select pg_temp.check((select count(*) from public.profiles) = 0, 'anon reads no profiles');

-- ---- Approved LO (Florida)
select pg_temp.as_user('00000000-0000-4000-a000-000000000001');
select pg_temp.check((select count(*) from public.profiles) = 1, 'LO sees only own profile');
select pg_temp.check((select count(*) from public.review_authors where author_id <> auth.uid()) = 0, 'LO sees no other authors');
select pg_temp.check((select count(*) from public.review_authors) = 5, 'LO sees own 5 authorship rows');
select pg_temp.check((select count(*) from public.reviews where status = 'pending') = 0, 'LO cannot see others pending reviews');
select pg_temp.check((select count(*) from public.reviews) = 14, 'LO sees all 14 published reviews');
select pg_temp.check((select count(*) from public.lenders) = 32, 'LO sees approved lenders');

-- LO cannot insert reviews directly
do $$ begin
  begin
    insert into public.reviews (lender_id, r_pricing, r_turn_times, r_underwriting, r_ae, r_processing, r_appraisal, r_closing, r_communication, would_send_again, author_label)
    values ((select id from public.lenders limit 1), 5,5,5,5,5,5,5,5, true, 'x');
    raise exception 'FAIL: direct insert allowed';
  exception when insufficient_privilege then raise notice 'PASS: direct review insert refused';
  end;
end $$;

-- LO cannot change own status/role
update public.profiles set role = 'admin' where id = auth.uid();
select pg_temp.check((select role from public.profiles where id = auth.uid()) = 'lo', 'LO cannot promote self');

-- LO cannot approve a review
update public.reviews set status = 'published' where status = 'pending';
reset role;
select pg_temp.check((select count(*) from public.reviews where status = 'pending') = 1, 'LO cannot approve a pending review');
select pg_temp.as_user('00000000-0000-4000-a000-000000000001');

-- submit_review: PII is blocked
do $$ begin
  begin
    perform public.submit_review((select id from public.lenders where name = 'Plaza Home Mortgage'), 4,4,4,4,4,4,4,4, true,
      p_went_wrong => 'Borrower John Smith at 123 Main St, call 555-123-4567', p_one_loan_attested => true);
    raise exception 'FAIL: PII accepted';
  exception when raise_exception then
    if sqlerrm <> 'pii_detected' then raise; end if;
    raise notice 'PASS: PII blocked by submit_review';
  end;
end $$;

-- submit_review without attestation
do $$ begin
  begin
    perform public.submit_review((select id from public.lenders where name = 'Plaza Home Mortgage'), 4,4,4,4,4,4,4,4, true);
    raise exception 'FAIL: no attestation accepted';
  exception when raise_exception then
    if sqlerrm <> 'attestation_required' then raise; end if;
    raise notice 'PASS: attestation required';
  end;
end $$;

-- Clean submit works and lands as pending (moderation on)
select pg_temp.check(public.submit_review((select id from public.lenders where name = 'Plaza Home Mortgage'), 4,4,4,4,4,4,4,4, true,
  p_went_well => 'Quick turn on conditions.', p_one_loan_attested => true) is not null, 'clean review submitted');
select pg_temp.check((select r.status from public.reviews r join public.lenders l on l.id = r.lender_id where l.name = 'Plaza Home Mortgage') = 'pending',
  'new review is pending while moderation is on, and author can see it');
select pg_temp.check((select author_label from public.reviews r join public.lenders l on l.id = r.lender_id where l.name = 'Plaza Home Mortgage') = 'Verified LO',
  'state hidden when fewer than 5 approved LOs share it');

-- Rate limit: 3 in 30 days
select public.submit_review((select id from public.lenders where name = 'Plaza Home Mortgage'), 4,4,4,4,4,4,4,4, true, p_one_loan_attested => true);
select public.submit_review((select id from public.lenders where name = 'Plaza Home Mortgage'), 4,4,4,4,4,4,4,4, true, p_one_loan_attested => true);
do $$ begin
  begin
    perform public.submit_review((select id from public.lenders where name = 'Plaza Home Mortgage'), 4,4,4,4,4,4,4,4, true, p_one_loan_attested => true);
    raise exception 'FAIL: 4th review accepted';
  exception when raise_exception then
    if sqlerrm <> 'rate_limited' then raise; end if;
    raise notice 'PASS: 4th review in 30 days refused';
  end;
end $$;

-- Own published review within 30 days: edit allowed, stays live, marked edited
do $$
declare v uuid := (select r.id from public.reviews r join public.review_authors a on a.review_id = r.id
                   where a.author_id = auth.uid() and r.status = 'published' and r.created_at > now() - interval '30 days' limit 1);
begin
  perform public.update_review(v, 5,5,5,5,5,5,5,5, true, p_went_well => 'Edited text.');
  if not (select status = 'published' and edited_after_publish from public.reviews where id = v) then
    raise exception 'FAIL: own edit';
  end if;
  raise notice 'PASS: own recent review editable, stays live, flagged edited';
end $$;

-- LO cannot edit someone else's review
reset role;
do $$
declare v uuid := (select review_id from public.review_authors where author_id = '00000000-0000-4000-a000-000000000002' limit 1);
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
  begin
    perform public.update_review(v, 1,1,1,1,1,1,1,1, false);
    raise exception 'FAIL: edited another LOs review';
  exception when raise_exception then
    if sqlerrm <> 'not_allowed' then raise; end if;
    raise notice 'PASS: cannot edit another LOs review';
  end;
end $$;

-- Edit window: own review older than 30 days refused
do $$
declare v uuid := (select r.id from public.reviews r join public.review_authors a on a.review_id = r.id
                   where a.author_id = auth.uid() and r.created_at < now() - interval '30 days' limit 1);
begin
  begin
    perform public.update_review(v, 1,1,1,1,1,1,1,1, false);
    raise exception 'FAIL: edit after 30 days';
  exception when raise_exception then
    if sqlerrm <> 'edit_window_closed' then raise; end if;
    raise notice 'PASS: edit window closes at 30 days';
  end;
end $$;

-- LO cannot write a lender response
do $$ begin
  begin
    insert into public.lender_responses (review_id, lender_id, body)
    select id, lender_id, 'hi there' from public.reviews where status = 'published' limit 1;
    raise exception 'FAIL: LO wrote a lender response';
  exception when insufficient_privilege then raise notice 'PASS: LO cannot write lender responses';
  end;
end $$;

-- Report a review
insert into public.review_reports (review_id, reason) select id, 'This looks off to me' from public.reviews where status = 'published' limit 1;
select pg_temp.check((select count(*) from public.review_reports) = 1, 'LO sees only own report');

-- Scores hide below 3 reviews
select pg_temp.check((select overall from public.lender_scores() s join public.lenders l on l.id = s.lender_id where l.name = 'Kiavi') is null,
  'Kiavi (2 published) shows no score');
select pg_temp.check((select overall from public.lender_scores() s join public.lenders l on l.id = s.lender_id where l.name = 'UWM') is not null,
  'UWM (4 published) has a score');

-- ---- Lender rep (Angel Oak)
reset role;
select pg_temp.as_user('00000000-0000-4000-a000-000000000005');
select pg_temp.check((select count(distinct lender_id) from public.reviews) = 1, 'rep sees only own lender reviews');
select pg_temp.check((select count(*) from public.review_authors) = 0, 'rep sees no authors');
select pg_temp.check((select count(*) from public.profiles) = 1, 'rep sees only own profile');
-- Rep responds on own lender: one review that has no response yet
insert into public.lender_responses (review_id, lender_id, body)
select r.id, r.lender_id, 'Thanks, we appreciate it.' from public.reviews r
where not exists (select 1 from public.lender_responses x where x.review_id = r.id) limit 1;
select pg_temp.check((select count(*) from public.lender_responses) = 2, 'rep responded on own lender');
-- Second response to same review refused
do $$ begin
  begin
    insert into public.lender_responses (review_id, lender_id, body)
    select review_id, lender_id, 'Again' from public.lender_responses limit 1;
    raise exception 'FAIL: two responses on one review';
  exception when unique_violation then raise notice 'PASS: one response per review';
  end;
end $$;
-- Rep cannot respond on another lender
reset role;
do $$
declare v uuid := (select r.id from public.reviews r join public.lenders l on l.id = r.lender_id where l.name = 'UWM' and r.status = 'published' limit 1);
        v_l uuid := (select id from public.lenders where name = 'Angel Oak Mortgage Solutions');
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000005","role":"authenticated"}', true);
  begin
    insert into public.lender_responses (review_id, lender_id, body) values (v, v_l, 'Not mine');
    raise exception 'FAIL: rep responded on another lender';
  exception when insufficient_privilege then raise notice 'PASS: rep cannot respond on another lender';
  end;
end $$;
-- Rep cannot edit or delete reviews
update public.reviews set went_well = 'changed' ;
delete from public.reviews;
reset role;
select pg_temp.check((select count(*) from public.reviews where went_well = 'changed') = 0, 'rep cannot edit reviews');
select pg_temp.check((select count(*) from public.reviews where is_sample) = 15, 'rep cannot delete reviews');

-- ---- Pending LO
select pg_temp.as_user('00000000-0000-4000-a000-000000000004');
select pg_temp.check((select count(*) from public.reviews) = 0, 'pending LO reads no reviews');
select pg_temp.check((select count(*) from public.lenders) = 0, 'pending LO reads no lenders');

-- ---- Admin
reset role;
select pg_temp.as_user('00000000-0000-4000-a000-0000000000aa');
select pg_temp.check((select count(*) from public.profiles) >= 7, 'admin sees all profiles');
select pg_temp.check((select count(*) from public.review_authors) >= 18, 'admin sees authorship');
update public.app_settings set value = 'false' where key = 'moderation_required';
select pg_temp.check((select value from public.app_settings where key = 'moderation_required') = 'false'::jsonb, 'admin can toggle moderation');

reset role;
rollback;

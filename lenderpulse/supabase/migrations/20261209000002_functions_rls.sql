-- Helper functions, sign-up trigger, PII backstop, write RPCs and RLS.

-- ---------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER so they can read profiles regardless of the
-- caller's RLS, and so policies that call them don't recurse into profiles.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'approved'
  );
$$;

-- Approved loan officer (admins count, so they can see everything an LO sees).
create or replace function public.is_approved_lo()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('lo', 'admin') and status = 'approved'
  );
$$;

-- The lender an approved lender rep speaks for, or null.
create or replace function public.my_lender_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select lender_id from public.profiles
  where id = auth.uid() and role = 'lender_rep' and status = 'approved';
$$;

create or replace function public.setting(p_key text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select value from public.app_settings where key = p_key;
$$;

-- ---------------------------------------------------------------------------
-- Sign-up: create the profile from the sign-up form's metadata. Role can only
-- be 'lo' or 'lender_rep' here; nobody can sign up as admin.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role public.user_role;
begin
  v_role := case when meta->>'account_type' = 'lender_rep' then 'lender_rep' else 'lo' end;

  insert into public.profiles (id, role, status, full_name, company, work_email,
                               nmls_id, license_state, requested_lender_name)
  values (
    new.id,
    v_role,
    'pending',
    coalesce(nullif(trim(meta->>'full_name'), ''), 'Unknown'),
    coalesce(nullif(trim(meta->>'company'), ''), 'Unknown'),
    new.email,
    nullif(regexp_replace(coalesce(meta->>'nmls_id', ''), '[^0-9]', '', 'g'), ''),
    nullif(upper(trim(meta->>'license_state')), ''),
    case when v_role = 'lender_rep' then nullif(trim(meta->>'lender_name'), '') end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- PII backstop. The app runs the same patterns (src/lib/pii.ts) first so the
-- LO gets a precise message; this copy stops anyone who calls the API
-- directly. Keep the two in sync: `npm run test:pii-sql` compares them.
-- Returns the kinds of borrower data found, empty when clean.
-- ---------------------------------------------------------------------------
create or replace function public.pii_findings(t text)
returns text[]
language plpgsql immutable set search_path = ''
as $$
declare
  found text[] := '{}';
begin
  if t is null or t = '' then
    return found;
  end if;

  if t ~ '\m[0-9]{3}[- ][0-9]{2}[- ][0-9]{4}\M' then
    found := array_append(found, 'ssn');
  end if;
  if t ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' then
    found := array_append(found, 'email');
  end if;
  if t ~ '(\([0-9]{3}\)\s?|\m[0-9]{3}[ .-])[0-9]{3}[ .-][0-9]{4}\M' then
    found := array_append(found, 'phone');
  end if;
  if t ~ '[0-9]{8,}'
     or t ~* '\m(loan|file|case|application|app|account|acct)\s*(#|no\.?|num(ber)?)\s*:?\s*#?\s*[a-z0-9-]*[0-9][a-z0-9-]{2,}' then
    found := array_append(found, 'loan_number');
  end if;
  if t ~ '\m[0-9]{1,6}\s+([NSEW]\.?\s+)?([A-Z][A-Za-z0-9''.-]*\s+){1,3}(Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Place|Pl|Circle|Cir|Terrace|Ter|Parkway|Pkwy|Trail|Trl|Highway|Hwy)\M'
     or t ~* '\m[0-9]{1,6}\s+([a-z]+\s+){1,3}(street|avenue|road|drive|lane|boulevard|court|parkway|terrace)\M' then
    found := array_append(found, 'address');
  end if;
  if t ~ '\m([Bb]orrowers?|[Cc]o-[Bb]orrowers?|[Cc]lients?|[Bb]uyers?|[Ss]ellers?|[Aa]pplicants?)(''s)?\s*(name\s*(is|was)?\s*:?\s*)?[A-Z][a-z]+(\s+[A-Z][a-z]+)?'
     or t ~ '\m(Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+' then
    found := array_append(found, 'person_name');
  end if;
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public label for a reviewer, e.g. "Verified LO, Florida".
-- ---------------------------------------------------------------------------
create or replace function public.author_label_for(p_user uuid)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_state char(2);
  v_name text;
  v_min int := coalesce((public.setting('state_label_min_los'))::int, 5);
  v_count int;
begin
  select license_state into v_state from public.profiles where id = p_user;
  if v_state is null then
    return 'Verified LO';
  end if;
  select count(*) into v_count from public.profiles
  where license_state = v_state and role = 'lo' and status = 'approved';
  if v_count < v_min then
    return 'Verified LO';
  end if;
  select name into v_name from public.us_states where code = v_state;
  return 'Verified LO, ' || v_name;
end;
$$;

create or replace function public.assert_clean(p_field text, p_value text)
returns void
language plpgsql immutable set search_path = ''
as $$
declare
  f text[] := public.pii_findings(p_value);
begin
  if array_length(f, 1) > 0 then
    raise exception using
      errcode = 'P0001',
      message = 'pii_detected',
      detail = p_field || ':' || array_to_string(f, ',');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Write a review. The only way an LO can create one: there is no INSERT
-- policy on reviews, so direct API inserts are refused.
-- ---------------------------------------------------------------------------
create or replace function public.submit_review(
  p_lender_id uuid,
  p_pricing int, p_turn_times int, p_underwriting int, p_ae int,
  p_processing int, p_appraisal int, p_closing int, p_communication int,
  p_would_send_again boolean,
  p_honored_lock boolean default null,
  p_product text default null,
  p_loan_type text default null,
  p_state text default null,
  p_close_quarter text default null,
  p_went_well text default null,
  p_went_wrong text default null,
  p_tip text default null,
  p_one_loan_attested boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_recent int;
  v_moderated boolean := coalesce((public.setting('moderation_required'))::boolean, true);
begin
  if v_uid is null or not exists (
    select 1 from public.profiles where id = v_uid and role = 'lo' and status = 'approved'
  ) then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;

  if not p_one_loan_attested then
    raise exception using errcode = 'P0001', message = 'attestation_required';
  end if;

  if not exists (select 1 from public.lenders where id = p_lender_id and status = 'approved') then
    raise exception using errcode = 'P0001', message = 'lender_not_found';
  end if;

  -- "One review per loan" can't be checked without a loan identifier, which we
  -- refuse to store. Instead: the LO attests the review covers one loan, and
  -- an LO can post at most 3 reviews of the same lender in any 30 days.
  select count(*) into v_recent
  from public.review_authors a
  join public.reviews r on r.id = a.review_id
  where a.author_id = v_uid and r.lender_id = p_lender_id
    and r.created_at > now() - interval '30 days';
  if v_recent >= 3 then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  perform public.assert_clean('went_well', p_went_well);
  perform public.assert_clean('went_wrong', p_went_wrong);
  perform public.assert_clean('tip', p_tip);

  insert into public.reviews (
    lender_id, status,
    r_pricing, r_turn_times, r_underwriting, r_ae, r_processing, r_appraisal, r_closing, r_communication,
    product, loan_type, state, close_quarter, honored_lock, would_send_again,
    went_well, went_wrong, tip, author_label, published_at
  ) values (
    p_lender_id,
    case when v_moderated then 'pending' else 'published' end::public.review_status,
    p_pricing, p_turn_times, p_underwriting, p_ae, p_processing, p_appraisal, p_closing, p_communication,
    nullif(p_product, ''), nullif(p_loan_type, ''), nullif(upper(p_state), ''), nullif(p_close_quarter, ''),
    p_honored_lock, p_would_send_again,
    nullif(trim(p_went_well), ''), nullif(trim(p_went_wrong), ''), nullif(trim(p_tip), ''),
    public.author_label_for(v_uid),
    case when v_moderated then null else now() end
  )
  returning id into v_id;

  insert into public.review_authors (review_id, author_id) values (v_id, v_uid);
  return v_id;
end;
$$;

-- Edit your own review within 30 days of posting. A published review stays
-- live and is marked edited, so it shows up in the admin queue for a look.
-- A rejected review goes back to pending when edited.
create or replace function public.update_review(
  p_review_id uuid,
  p_pricing int, p_turn_times int, p_underwriting int, p_ae int,
  p_processing int, p_appraisal int, p_closing int, p_communication int,
  p_would_send_again boolean,
  p_honored_lock boolean default null,
  p_product text default null,
  p_loan_type text default null,
  p_state text default null,
  p_close_quarter text default null,
  p_went_well text default null,
  p_went_wrong text default null,
  p_tip text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_review public.reviews%rowtype;
begin
  select r.* into v_review
  from public.reviews r
  join public.review_authors a on a.review_id = r.id
  where r.id = p_review_id and a.author_id = v_uid;

  if not found or not exists (
    select 1 from public.profiles where id = v_uid and status = 'approved'
  ) then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;
  if v_review.created_at < now() - interval '30 days' then
    raise exception using errcode = 'P0001', message = 'edit_window_closed';
  end if;
  if v_review.status = 'hidden' then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;

  perform public.assert_clean('went_well', p_went_well);
  perform public.assert_clean('went_wrong', p_went_wrong);
  perform public.assert_clean('tip', p_tip);

  update public.reviews set
    r_pricing = p_pricing, r_turn_times = p_turn_times, r_underwriting = p_underwriting,
    r_ae = p_ae, r_processing = p_processing, r_appraisal = p_appraisal,
    r_closing = p_closing, r_communication = p_communication,
    product = nullif(p_product, ''), loan_type = nullif(p_loan_type, ''),
    state = nullif(upper(p_state), ''), close_quarter = nullif(p_close_quarter, ''),
    honored_lock = p_honored_lock, would_send_again = p_would_send_again,
    went_well = nullif(trim(p_went_well), ''), went_wrong = nullif(trim(p_went_wrong), ''),
    tip = nullif(trim(p_tip), ''),
    status = case when v_review.status = 'rejected' then 'pending' else v_review.status end,
    edited_after_publish = (v_review.status = 'published') or v_review.edited_after_publish,
    updated_at = now()
  where id = p_review_id;
end;
$$;

-- Lender responses get the same PII check.
create or replace function public.lender_responses_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform public.assert_clean('body', new.body);
  new.updated_at := now();
  return new;
end;
$$;

create trigger lender_responses_guard
  before insert or update on public.lender_responses
  for each row execute function public.lender_responses_guard();

-- Keep published_at in step when an admin approves a review.
create or replace function public.reviews_status_stamp()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger reviews_status_stamp
  before update on public.reviews
  for each row execute function public.reviews_status_stamp();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.us_states enable row level security;
alter table public.profiles enable row level security;
alter table public.lenders enable row level security;
alter table public.reviews enable row level security;
alter table public.review_authors enable row level security;
alter table public.lender_responses enable row level security;
alter table public.review_reports enable row level security;
alter table public.app_settings enable row level security;

-- us_states: reference data, anyone may read (the sign-up form needs it).
create policy us_states_read on public.us_states for select using (true);

-- profiles: you see your own row; admins see all. Only admins change rows,
-- so nobody can approve themselves or change their own role.
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- lenders
create policy lenders_read on public.lenders for select to authenticated
  using (
    (status = 'approved' and (public.is_approved_lo() or public.my_lender_id() is not null))
    or suggested_by = auth.uid()
    or public.is_admin()
  );
create policy lenders_suggest on public.lenders for insert to authenticated
  with check (
    public.is_approved_lo() and status = 'pending' and suggested_by = auth.uid()
  );
create policy lenders_admin_write on public.lenders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reviews: published reviews are visible to approved LOs; a lender rep sees
-- only published reviews of their own lender; authors see their own in any
-- status; admins see all. Inserts and author edits go through the functions
-- above. Only admins update status or delete.
create policy reviews_read on public.reviews for select to authenticated
  using (
    (status = 'published' and (public.is_approved_lo() or lender_id = public.my_lender_id()))
    or exists (
      select 1 from public.review_authors a
      where a.review_id = reviews.id and a.author_id = auth.uid()
    )
    or public.is_admin()
  );
create policy reviews_admin_update on public.reviews for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy reviews_admin_delete on public.reviews for delete to authenticated
  using (public.is_admin());

-- review_authors: the identity link. Author and admin only. No client writes.
create policy review_authors_read on public.review_authors for select to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- lender_responses: readable by anyone who can read the review (the subquery
-- runs under the caller's RLS on reviews). A rep writes only on reviews of
-- their own lender.
create policy lender_responses_read on public.lender_responses for select to authenticated
  using (
    (not hidden and exists (select 1 from public.reviews r where r.id = review_id))
    or public.is_admin()
  );
create policy lender_responses_insert on public.lender_responses for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.my_lender_id() is not null
    and lender_id = public.my_lender_id()
    and exists (
      select 1 from public.reviews r
      where r.id = review_id and r.lender_id = public.my_lender_id() and r.status = 'published'
    )
  );
create policy lender_responses_update on public.lender_responses for update to authenticated
  using (author_id = auth.uid() and lender_id = public.my_lender_id() and not hidden)
  with check (author_id = auth.uid() and lender_id = public.my_lender_id() and not hidden);
create policy lender_responses_admin on public.lender_responses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- review_reports
create policy review_reports_insert on public.review_reports for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'open'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'approved')
    and exists (select 1 from public.reviews r where r.id = review_id)
  );
create policy review_reports_read on public.review_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
create policy review_reports_admin_update on public.review_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- app_settings
create policy app_settings_read on public.app_settings for select to authenticated using (true);
create policy app_settings_admin on public.app_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Column guard on lender_responses: the review/lender a response belongs to
-- can't be moved after insert.
revoke update on public.lender_responses from authenticated;
grant update (body, hidden, updated_at) on public.lender_responses to authenticated;

-- Functions: signed-in users only.
revoke execute on function public.submit_review from public, anon;
revoke execute on function public.update_review from public, anon;
grant execute on function public.submit_review to authenticated;
grant execute on function public.update_review to authenticated;
revoke execute on function public.author_label_for from public, anon, authenticated;
revoke execute on function public.handle_new_user from public, anon, authenticated;

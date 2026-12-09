-- Core schema for the lender review platform.
--
-- Identity rule that drives most of this file: no loan officer may ever read
-- another loan officer's identity. Postgres RLS filters rows, not columns, so a
-- reviewer's id is NOT stored on `reviews`. It lives in `review_authors`, which
-- only the author and admins can read. Storing it on `reviews` would let any LO
-- see the same user uuid across reviews and link them together.

create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('admin', 'lo', 'lender_rep');
create type public.account_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.lender_status as enum ('pending', 'approved', 'rejected');
create type public.review_status as enum ('pending', 'published', 'rejected', 'hidden');
create type public.report_status as enum ('open', 'dismissed', 'actioned');

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table public.us_states (
  code char(2) primary key,
  name text not null
);

insert into public.us_states (code, name) values
  ('AL','Alabama'),('AK','Alaska'),('AZ','Arizona'),('AR','Arkansas'),('CA','California'),
  ('CO','Colorado'),('CT','Connecticut'),('DE','Delaware'),('DC','District of Columbia'),
  ('FL','Florida'),('GA','Georgia'),('HI','Hawaii'),('ID','Idaho'),('IL','Illinois'),
  ('IN','Indiana'),('IA','Iowa'),('KS','Kansas'),('KY','Kentucky'),('LA','Louisiana'),
  ('ME','Maine'),('MD','Maryland'),('MA','Massachusetts'),('MI','Michigan'),('MN','Minnesota'),
  ('MS','Mississippi'),('MO','Missouri'),('MT','Montana'),('NE','Nebraska'),('NV','Nevada'),
  ('NH','New Hampshire'),('NJ','New Jersey'),('NM','New Mexico'),('NY','New York'),
  ('NC','North Carolina'),('ND','North Dakota'),('OH','Ohio'),('OK','Oklahoma'),('OR','Oregon'),
  ('PA','Pennsylvania'),('PR','Puerto Rico'),('RI','Rhode Island'),('SC','South Carolina'),
  ('SD','South Dakota'),('TN','Tennessee'),('TX','Texas'),('UT','Utah'),('VT','Vermont'),
  ('VA','Virginia'),('WA','Washington'),('WV','West Virginia'),('WI','Wisconsin'),('WY','Wyoming');

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user, created by trigger at sign-up)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'lo',
  status public.account_status not null default 'pending',
  full_name text not null check (char_length(full_name) between 2 and 120),
  company text not null check (char_length(company) between 2 and 160),
  work_email citext not null,
  nmls_id text check (nmls_id ~ '^[0-9]{3,10}$'),
  license_state char(2) references public.us_states (code),
  -- Lender reps type their lender's name at sign-up; an admin links the account
  -- to a lender row when approving it.
  requested_lender_name text check (char_length(requested_lender_name) <= 160),
  lender_id uuid,
  admin_note text,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references public.profiles (id),
  constraint lo_needs_nmls check (role <> 'lo' or nmls_id is not null),
  constraint lo_needs_state check (role <> 'lo' or license_state is not null)
);

-- ---------------------------------------------------------------------------
-- Lenders
-- ---------------------------------------------------------------------------
create table public.lenders (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 160),
  nmls_id text check (nmls_id ~ '^[0-9]{3,10}$'),
  website text,
  channels text[] not null default '{}'
    check (channels <@ array['wholesale', 'non_delegated_correspondent']),
  products text[] not null default '{}'
    check (products <@ array['agency', 'fha_va', 'non_qm', 'dscr', 'bank_statement',
                             'foreign_national', 'heloc', 'fix_and_flip', 'commercial']),
  states text[] not null default '{}',
  status public.lender_status not null default 'pending',
  suggested_by uuid references public.profiles (id) on delete set null,
  suggestion_note text check (char_length(suggestion_note) <= 1000),
  created_at timestamptz not null default now()
);

create unique index lenders_name_unique on public.lenders (lower(name));

alter table public.profiles
  add constraint profiles_lender_fk foreign key (lender_id) references public.lenders (id) on delete set null;

-- States must be real codes. A CHECK cannot run a subquery, so use a trigger.
create or replace function public.lenders_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  if exists (
    select 1 from unnest(new.states) s
    where s not in (select code from public.us_states)
  ) then
    raise exception 'Unknown state code in lender states';
  end if;

  if new.slug is null or new.slug = '' then
    base := trim(both '-' from regexp_replace(lower(new.name), '[^a-z0-9]+', '-', 'g'));
    if base = '' then base := 'lender'; end if;
    candidate := base;
    while exists (select 1 from public.lenders where slug = candidate and id <> new.id) loop
      n := n + 1;
      candidate := base || '-' || n;
    end loop;
    new.slug := candidate;
  end if;
  return new;
end;
$$;

create trigger lenders_validate
  before insert or update on public.lenders
  for each row execute function public.lenders_validate();

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  lender_id uuid not null references public.lenders (id) on delete cascade,
  status public.review_status not null default 'pending',

  r_pricing smallint not null check (r_pricing between 1 and 5),
  r_turn_times smallint not null check (r_turn_times between 1 and 5),
  r_underwriting smallint not null check (r_underwriting between 1 and 5),
  r_ae smallint not null check (r_ae between 1 and 5),
  r_processing smallint not null check (r_processing between 1 and 5),
  r_appraisal smallint not null check (r_appraisal between 1 and 5),
  r_closing smallint not null check (r_closing between 1 and 5),
  r_communication smallint not null check (r_communication between 1 and 5),

  product text check (product in ('agency', 'fha_va', 'non_qm', 'dscr', 'bank_statement',
                                  'foreign_national', 'heloc', 'fix_and_flip', 'commercial')),
  loan_type text check (loan_type in ('purchase', 'rate_term_refi', 'cash_out_refi', 'other')),
  state char(2) references public.us_states (code),
  -- Quarter the loan closed, e.g. '2026-Q3'. Never an exact date, by design.
  close_quarter text check (close_quarter ~ '^20[0-9]{2}-Q[1-4]$'),

  -- null means the loan was not locked with this lender.
  honored_lock boolean,
  would_send_again boolean not null,

  went_well text check (char_length(went_well) <= 2000),
  went_wrong text check (char_length(went_wrong) <= 2000),
  tip text check (char_length(tip) <= 1000),

  -- Snapshot of the public label at submission ("Verified LO, Florida").
  author_label text not null,
  is_sample boolean not null default false,
  edited_after_publish boolean not null default false,
  moderation_note text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create index reviews_lender_idx on public.reviews (lender_id, status);

create table public.review_authors (
  review_id uuid primary key references public.reviews (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index review_authors_author_idx on public.review_authors (author_id);

-- ---------------------------------------------------------------------------
-- Lender responses (one per review)
-- ---------------------------------------------------------------------------
create table public.lender_responses (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null unique references public.reviews (id) on delete cascade,
  lender_id uuid not null references public.lenders (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 2 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
create table public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id),
  unique (review_id, reporter_id)
);

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value) values
  -- New reviews wait for an admin check while this is true. Turn it off from
  -- the admin page once the launch period is over.
  ('moderation_required', 'true'::jsonb),
  -- A review shows "Verified LO, <State>" only when at least this many
  -- approved LOs share that state. Below it, the label is "Verified LO", so a
  -- small group can't be unmasked by state.
  ('state_label_min_los', '5'::jsonb);

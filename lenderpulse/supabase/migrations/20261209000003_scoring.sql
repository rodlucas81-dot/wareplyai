-- Scoring.
--
-- Formula, kept simple on purpose:
--   1. Each published review gets a weight:
--        1.0 if its loan period is within the last 12 months
--        0.5 if older
--      The loan period is the end of the close quarter the LO gave, or the
--      date the review was posted when no quarter was given.
--   2. Category score = sum(weight * rating) / sum(weight), per category.
--   3. Overall score = plain average of the 8 category scores.
--   4. Percentages (would send again, honored lock) use the same weights.
--      Honored lock ignores reviews where the loan wasn't locked.
--   5. With fewer than 3 matching reviews, every score comes back null and
--      the app shows "Not enough reviews yet". review_count is still returned.
--
-- These functions run as the caller (SECURITY INVOKER), so RLS on reviews
-- still decides which rows count: a lender rep only ever scores their own
-- lender.

create or replace function public.quarter_end(q text)
returns date
language sql immutable set search_path = ''
as $$
  select case when q is null then null else
    (make_date(substr(q, 1, 4)::int, (substr(q, 7, 1)::int) * 3, 1) + interval '1 month' - interval '1 day')::date
  end;
$$;

create or replace function public.review_period(r public.reviews)
returns date
language sql immutable set search_path = ''
as $$
  select coalesce(public.quarter_end(r.close_quarter), (r.created_at at time zone 'utc')::date);
$$;

create or replace function public.review_weight(r public.reviews)
returns numeric
language sql stable set search_path = ''
as $$
  select case
    when public.review_period(r) >= (current_date - interval '12 months') then 1.0
    else 0.5
  end;
$$;

create or replace function public.quarter_of(d date)
returns text
language sql immutable set search_path = ''
as $$
  select extract(year from d)::int || '-Q' || extract(quarter from d)::int;
$$;

-- Scores per lender, with optional filters. p_quarter limits to reviews whose
-- loan period falls in that quarter; p_since limits to periods on or after a date.
create or replace function public.lender_scores(
  p_lender_id uuid default null,
  p_product text default null,
  p_state text default null,
  p_quarter text default null,
  p_since date default null
)
returns table (
  lender_id uuid,
  review_count int,
  overall numeric,
  pricing numeric,
  turn_times numeric,
  underwriting numeric,
  ae numeric,
  processing numeric,
  appraisal numeric,
  closing numeric,
  communication numeric,
  would_send_again_pct numeric,
  honored_lock_pct numeric
)
language sql stable security invoker set search_path = ''
as $$
  with base as (
    select r.*, public.review_weight(r) as w
    from public.reviews r
    where r.status = 'published'
      and (p_lender_id is null or r.lender_id = p_lender_id)
      and (p_product is null or r.product = p_product)
      and (p_state is null or r.state = p_state)
      and (p_quarter is null or public.quarter_of(public.review_period(r)) = p_quarter)
      and (p_since is null or public.review_period(r) >= p_since)
  ),
  agg as (
    select
      b.lender_id,
      count(*)::int as n,
      sum(b.w * b.r_pricing) / sum(b.w) as pricing,
      sum(b.w * b.r_turn_times) / sum(b.w) as turn_times,
      sum(b.w * b.r_underwriting) / sum(b.w) as underwriting,
      sum(b.w * b.r_ae) / sum(b.w) as ae,
      sum(b.w * b.r_processing) / sum(b.w) as processing,
      sum(b.w * b.r_appraisal) / sum(b.w) as appraisal,
      sum(b.w * b.r_closing) / sum(b.w) as closing,
      sum(b.w * b.r_communication) / sum(b.w) as communication,
      100 * sum(b.w * (b.would_send_again)::int) / sum(b.w) as send_again,
      100 * sum(b.w * (b.honored_lock)::int) filter (where b.honored_lock is not null)
        / nullif(sum(b.w) filter (where b.honored_lock is not null), 0) as honored
    from base b
    group by b.lender_id
  )
  select
    a.lender_id,
    a.n,
    case when a.n >= 3 then round((a.pricing + a.turn_times + a.underwriting + a.ae
                                   + a.processing + a.appraisal + a.closing + a.communication) / 8, 2) end,
    case when a.n >= 3 then round(a.pricing, 2) end,
    case when a.n >= 3 then round(a.turn_times, 2) end,
    case when a.n >= 3 then round(a.underwriting, 2) end,
    case when a.n >= 3 then round(a.ae, 2) end,
    case when a.n >= 3 then round(a.processing, 2) end,
    case when a.n >= 3 then round(a.appraisal, 2) end,
    case when a.n >= 3 then round(a.closing, 2) end,
    case when a.n >= 3 then round(a.communication, 2) end,
    case when a.n >= 3 then round(a.send_again, 0) end,
    case when a.n >= 3 then round(a.honored, 0) end
  from agg a;
$$;

-- Quarterly trend for one lender. Quarters with fewer than 3 reviews return a
-- count but no score, same rule as above. Weights don't apply inside a single
-- quarter (every review in it has the same age bucket).
create or replace function public.lender_quarter_trend(p_lender_id uuid)
returns table (quarter text, review_count int, overall numeric)
language sql stable security invoker set search_path = ''
as $$
  select
    public.quarter_of(public.review_period(r)) as quarter,
    count(*)::int,
    case when count(*) >= 3 then round(avg(
      (r.r_pricing + r.r_turn_times + r.r_underwriting + r.r_ae
       + r.r_processing + r.r_appraisal + r.r_closing + r.r_communication)::numeric / 8), 2) end
  from public.reviews r
  where r.status = 'published' and r.lender_id = p_lender_id
  group by 1
  order by 1;
$$;

revoke execute on function public.lender_scores from public, anon;
revoke execute on function public.lender_quarter_trend from public, anon;
grant execute on function public.lender_scores to authenticated;
grant execute on function public.lender_quarter_trend to authenticated;

-- /stats: how many people wrote something each week, month or quarter, from analytics.write_actions (the same rows
-- PostHog syncs). Returns counts only, never user ids, so anyone may call it. Periods start Monday / the 1st, in UTC.
--
-- One row per period and kind. kind 'all' is everyone who wrote anything; a person who did two kinds counts once
-- there and once in each kind. new_writers: of those, the people whose first write ever fell in this period.
-- Donations group project donations, profile donations and tips; offers are bids.

create or replace function public.get_activity(p_period text default 'month')
returns table (period date, kind text, writers integer, new_writers integer)
language sql
stable
security definer
set search_path = ''
as $$
  with actions as (
    select
      w.user_id,
      (date_trunc(p_period, w.created_at at time zone 'UTC'))::date as period,
      case
        when w.kind in ('project donation', 'profile donation', 'tip') then 'donation'
        when w.kind = 'bid' then 'offer'
        else w.kind
      end as kind
    from analytics.write_actions w
    where w.user_id is not null and p_period in ('week', 'month', 'quarter')
  ),
  firsts as (
    select a.user_id, min(a.period) as first_period from actions a group by a.user_id
  )
  select
    a.period,
    coalesce(a.kind, 'all') as kind,
    count(distinct a.user_id)::integer as writers,
    count(distinct a.user_id) filter (where a.period = f.first_period)::integer as new_writers
  from actions a
  join firsts f on f.user_id = a.user_id
  group by grouping sets ((a.period), (a.period, a.kind))
  order by 1, 2
$$;

revoke all on function public.get_activity(text) from public;
grant execute on function public.get_activity(text) to anon, authenticated, service_role;

-- PostHog "active users" = people who wrote something on the site, not page viewers.
-- analytics.write_actions has one row per write a person made (one user_id, one time), back to the start of the
-- site. PostHog's Supabase source syncs it into its data warehouse as the base of the active-users insights.
--
-- The view lives in its own schema so the PostgREST API (public) never exposes it. It runs as its owner, so the
-- posthog_reader role needs SELECT on this view and nothing else: no access to the tables underneath.
--
-- Left out for lack of a timestamp: project_votes, comment_rxns, project_follows.
-- Project donations are dated when the money moved, which for an offer is the day the project activated; the
-- offer itself is counted on the day it was made (bids).

create schema if not exists analytics;

create or replace view analytics.write_actions as
  select c.id::text as id, c.commenter as user_id, c.created_at, 'comment' as kind
  from public.comments c
union all
  select p.id::text, p.creator, p.created_at, 'project'
  from public.projects p
union all
  select b.id::text, coalesce(b.actor_id, b.bidder), b.created_at, 'bid'
  from public.bids b
union all
  select t.id::text, t.to_id, t.created_at, 'deposit'
  from public.txns t
  where t.type = 'deposit'
union all
  select t.id::text, coalesce(t.actor_id, t.from_id), t.created_at, t.type::text
  from public.txns t
  where t.type in ('project donation', 'profile donation', 'tip', 'withdraw')
    and coalesce(t.actor_id, t.from_id) is not null
union all
  select f.follower_id::text || ':' || f.followed_id::text, f.follower_id, f.created_at, 'follow'
  from public.profile_follows f;

comment on view analytics.write_actions is
  'One row per write a person made (comment, project, bid, deposit, donation, tip, withdraw, follow). Synced to PostHog for active users.';

-- PostHog's login. No password here: set one by hand in the SQL editor
-- (alter role posthog_reader password '...') and paste it into PostHog only.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'posthog_reader') then
    create role posthog_reader login;
  end if;
end
$$;

revoke all on schema analytics from public;
grant usage on schema analytics to posthog_reader;
grant select on analytics.write_actions to posthog_reader;

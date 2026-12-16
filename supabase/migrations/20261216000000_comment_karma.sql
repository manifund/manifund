-- Comment karma and quality (docs/product/comments C43-C50). The formula lives in
-- utils/karma.ts; these columns store its latest output and the inputs Claude and
-- Pangram give it. Comments take no writes from browsers (server code only), so
-- these columns need no guard trigger.

-- People's up/down votes on comments. Public record, like project votes; written
-- only by server code (lib/comments/votes.ts), so the only policy is read.
create table public.comment_votes (
  comment_id uuid not null references public.comments (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  magnitude smallint not null check (magnitude in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (comment_id, voter_id)
);
create index comment_votes_voter_idx on public.comment_votes (voter_id);

alter table public.comment_votes enable row level security;
create policy "Enable read access for all users" on public.comment_votes
  for select using (true);

alter table public.comments
  -- Latest computed karma (author's self-upvote + Claude's vote + people's votes + reactions)
  add column karma double precision not null default 0,
  add column karma_breakdown jsonb,
  -- Claude's first vote: 1 up, -1 down, 0 no vote; null = not assessed yet
  add column ai_vote smallint check (ai_vote in (-1, 0, 1)),
  add column ai_vote_reason text,
  -- Pangram fraction_ai for comments of at least 100 words; null = not checked
  add column ai_fraction real,
  -- Pangram says it's AI-written: hidden like a negative-karma comment
  add column ai_written boolean not null default false,
  -- Collapsed in threads, out of the feed and digest, notifies nobody
  add column collapsed boolean generated always as (ai_written or karma < 0) stored;

create index comments_collapsed_created_idx on public.comments (collapsed, created_at desc);

-- Live nudge when someone votes: the comment and its author move at once; the
-- hourly recompute rewrites both, correcting any drift.
create or replace function public.adjust_comment_karma(
  p_comment_id uuid,
  p_comment_delta double precision,
  p_profile_id uuid,
  p_profile_delta double precision
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.comments set karma = karma + p_comment_delta where id = p_comment_id;
  update public.profiles set karma = karma + p_profile_delta where id = p_profile_id;
$$;

-- Bulk writer for the recompute (only rows whose karma changed are sent).
create or replace function public.apply_comment_karma(comment_rows jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  update public.comments c
     set karma = r.karma,
         karma_breakdown = r.breakdown
    from jsonb_to_recordset(comment_rows) as r(id uuid, karma double precision, breakdown jsonb)
   where c.id = r.id;
$$;

revoke all on function public.adjust_comment_karma(uuid, double precision, uuid, double precision) from public, anon, authenticated;
revoke all on function public.apply_comment_karma(jsonb) from public, anon, authenticated;
grant execute on function public.adjust_comment_karma(uuid, double precision, uuid, double precision) to service_role;
grant execute on function public.apply_comment_karma(jsonb) to service_role;

-- A likely AI-written comment collapses only while its karma is at or below zero (C48): an upvote
-- from Claude or a person keeps it visible. Below zero still collapses any comment.
drop index if exists public.comments_collapsed_created_idx;
alter table public.comments drop column collapsed;
alter table public.comments
  add column collapsed boolean generated always as (karma < 0 or (ai_written and karma <= 0)) stored;
create index comments_collapsed_created_idx on public.comments (collapsed, created_at desc);

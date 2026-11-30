-- Progress-update accountability (docs/product/projects/README.md, P24-P31).
--
-- 1. Each project has an update interval: 6 months under the old agreements, 2 months for projects that sign
--    agreement v4 (individual) or v2 (org). Projects run by a 501(c)(3) can have updates marked optional.
-- 2. update_reminders logs each reminder email, so the daily cron sends each step once per deadline.
-- 3. Admins record a follow-up, then can mark a project's report overdue. While it is set the project takes no
--    donations and its creator can't withdraw or start projects.
-- 4. comments.admin_seen_* tracks which progress updates an admin has read.
--
-- Only the server may change these columns: creators can update their own project rows under RLS.

alter table public.projects
  add column update_interval_months smallint not null default 6,
  add column updates_optional boolean not null default false,
  add column update_followup_at timestamptz,
  add column report_overdue_at timestamptz;

alter table public.comments
  add column admin_seen_at timestamptz,
  add column admin_seen_by uuid references public.profiles (id) on delete set null;

create table public.update_reminders (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  due_on date not null,
  step smallint not null check (step between 0 and 2),
  sent_at timestamptz not null default now(),
  unique (project_id, due_on, step)
);

alter table public.update_reminders enable row level security;

create or replace function public.protect_project_update_columns()
returns trigger
language plpgsql
security invoker
as $$
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    if tg_op = 'INSERT' then
      new.update_interval_months := 6;
      new.updates_optional := false;
      new.update_followup_at := null;
      new.report_overdue_at := null;
    else
      new.update_interval_months := old.update_interval_months;
      new.updates_optional := old.updates_optional;
      new.update_followup_at := old.update_followup_at;
      new.report_overdue_at := old.report_overdue_at;
    end if;
  end if;
  return new;
end;
$$;

create trigger protect_project_update_columns
  before insert or update on public.projects
  for each row execute function public.protect_project_update_columns();

create index comments_unseen_updates_idx on public.comments (created_at desc)
  where special_type in ('progress update', 'final report') and admin_seen_at is null;

-- Updates posted before this change don't belong in the admins' reading queue.
update public.comments set admin_seen_at = now()
  where special_type in ('progress update', 'final report');

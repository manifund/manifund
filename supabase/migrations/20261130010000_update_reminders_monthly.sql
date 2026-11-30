-- Optional monthly update reminders (docs/product/projects/README.md, P34) are logged in
-- update_reminders with step = -1, so the daily cron sends each one once. Steps 0-2 stay the
-- required reminders (due date, +1 week, +2 weeks).
alter table public.update_reminders drop constraint update_reminders_step_check;
alter table public.update_reminders
  add constraint update_reminders_step_check check (step between -1 and 2);

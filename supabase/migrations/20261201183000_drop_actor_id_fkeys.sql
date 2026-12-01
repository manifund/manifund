-- Hotfix (2026-12-01): a second foreign key from bids (and txns) to profiles made PostgREST embeds like
-- bids?select=*,profiles(*) ambiguous, which broke pages across the site. actor_id stays a plain uuid column; code
-- fetches actor profiles separately (attachActors in db/profile.ts).
alter table public.bids drop constraint if exists bids_actor_id_fkey;
alter table public.txns drop constraint if exists txns_actor_id_fkey;
notify pgrst, 'reload schema';

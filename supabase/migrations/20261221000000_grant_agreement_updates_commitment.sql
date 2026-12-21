-- P38: when the creator signs (or sends the agreement out for signature), they also tick a box
-- committing to a public progress update at least every 3 months. Null for agreements from
-- before this box existed. Written only by the server (service role), like the rest of the row.
ALTER TABLE public.grant_agreements ADD COLUMN updates_committed_at timestamptz;

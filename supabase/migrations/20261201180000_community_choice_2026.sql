-- Community Choice 2026 (docs/product/funds, F13 onward). Additive only.
--  1. fund_allowances: what each participant may give from a fund, and why.
--  2. bids.actor_id / txns.actor_id: the person who directed a fund's gift.
--  3. profile_roles_2024: a frozen copy of the 2024 role claims, read by /causes/ea-community-choice,
--     taken before anyone re-claims in 2026.
--  4. claim_fund_allowance: checks the round's cap and inserts in one transaction.
--  5. activate_proposal: carries an offer's actor_id onto the donation it becomes.

-- 1
create table public.fund_allowances (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric not null check (amount > 0),
  reason text not null check (reason in ('roles', 'reviewer')),
  -- roles claimed, or the review's comment id
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (fund_id, user_id, reason)
);
create index fund_allowances_user_idx on public.fund_allowances (user_id);

alter table public.fund_allowances enable row level security;
create policy "Enable read access for all users" on public.fund_allowances
  for select using (true);
-- Written only by the server (service role).

-- 2
-- (applied with foreign keys to profiles; dropped in 20261201183000_drop_actor_id_fkeys.sql)
alter table public.bids add column actor_id uuid references public.profiles (id);
alter table public.txns add column actor_id uuid references public.profiles (id);
create index bids_actor_id_idx on public.bids (actor_id) where actor_id is not null;
create index txns_actor_id_idx on public.txns (actor_id) where actor_id is not null;

-- 3
create table public.profile_roles_2024 as select * from public.profile_roles;
alter table public.profile_roles_2024 add primary key (id);
alter table public.profile_roles_2024
  add constraint profile_roles_2024_id_fkey foreign key (id) references public.profiles (id) on delete cascade;
alter table public.profile_roles_2024 enable row level security;
create policy "Enable read access for all users" on public.profile_roles_2024
  for select using (true);

-- 4
create or replace function public.claim_fund_allowance(
  p_fund_id uuid,
  p_user_id uuid,
  p_amount numeric,
  p_reason text,
  p_details jsonb,
  p_cap numeric
)
returns public.fund_allowances
language plpgsql
set search_path = public
as $$
declare
  claimed numeric;
  row public.fund_allowances;
begin
  -- one claim at a time per fund, so two can't both fit under the cap
  perform pg_advisory_xact_lock(hashtext('fund_allowances:' || p_fund_id::text));
  if exists (
    select 1 from fund_allowances a
    where a.fund_id = p_fund_id and a.user_id = p_user_id and a.reason = p_reason
  ) then
    raise exception 'claim_fund_allowance: already claimed';
  end if;
  select coalesce(sum(a.amount), 0) into claimed
  from fund_allowances a
  where a.fund_id = p_fund_id and a.revoked_at is null;
  if claimed + p_amount > p_cap then
    raise exception 'claim_fund_allowance: cap reached';
  end if;
  insert into fund_allowances (fund_id, user_id, amount, reason, details)
  values (p_fund_id, p_user_id, p_amount, p_reason, coalesce(p_details, '{}'::jsonb))
  returning * into row;
  return row;
end;
$$;
revoke execute on function public.claim_fund_allowance(uuid, uuid, numeric, text, jsonb, numeric)
  from public, anon, authenticated;

-- 5: as in 20261013170000_activate_proposal_checked_offers.sql, plus actor_id on grant donations.
create or replace function public.activate_proposal(project_id uuid, offers jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  proj record;
  funding_type bid_type;
  bid_row record;
  bundle_id uuid;
begin
  select p.id, p.creator, p.type, p.stage into proj
  from projects p
  where p.id = activate_proposal.project_id
  for update;
  if not found or proj.stage <> 'proposal' then
    raise exception 'activate_proposal: project % is not a proposal', activate_proposal.project_id;
  end if;
  funding_type := case when proj.type = 'grant' then 'donate'::bid_type else 'assurance buy'::bid_type end;

  perform 1 from bids b
  where b.project = proj.id and b.status = 'pending' and b.type = funding_type
  for update;

  if exists (
    -- a pending funding offer that wasn't checked, or whose amount changed
    select 1 from bids b
    where b.project = proj.id and b.status = 'pending' and b.type = funding_type
      and not exists (
        select 1 from jsonb_array_elements(activate_proposal.offers) o
        where (o ->> 'id')::uuid = b.id and abs(b.amount - (o ->> 'amount')::numeric) <= 0.005
      )
  ) or exists (
    -- a checked offer that is no longer pending
    select 1 from jsonb_array_elements(activate_proposal.offers) o
    where not exists (
      select 1 from bids b
      where b.id = (o ->> 'id')::uuid and b.project = proj.id and b.status = 'pending'
        and b.type = funding_type
    )
  ) then
    raise exception 'activate_proposal: offers on project % changed since they were checked', proj.id;
  end if;

  update projects set stage = 'active' where id = proj.id;

  for bid_row in
    select b.id, b.bidder, b.amount, b.valuation, b.actor_id from bids b
    where b.project = proj.id and b.status = 'pending' and b.type = funding_type
  loop
    update bids set status = 'accepted' where id = bid_row.id;
    if proj.type = 'grant' then
      insert into txns (from_id, to_id, project, amount, token, type, actor_id)
      values (bid_row.bidder, proj.creator, proj.id, bid_row.amount, 'USD', 'project donation',
              bid_row.actor_id);
    else
      bundle_id := gen_random_uuid();
      insert into txns (from_id, to_id, project, amount, token, bundle, type)
      values (bid_row.bidder, proj.creator, proj.id, bid_row.amount, 'USD', bundle_id, 'user to user trade');
      insert into txns (from_id, to_id, project, amount, token, bundle, type)
      values (proj.creator, bid_row.bidder, proj.id, bid_row.amount / bid_row.valuation * 10000000,
              proj.id, bundle_id, 'user to user trade');
    end if;
  end loop;

  if proj.type <> 'grant' then
    update bids set status = 'accepted'
    where project = proj.id and status = 'pending' and type = 'assurance sell';
  end if;
end;
$$;
revoke execute on function public.activate_proposal(uuid, jsonb) from public, anon, authenticated;

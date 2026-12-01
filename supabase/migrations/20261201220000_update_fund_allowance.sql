-- Community Choice 2026: people can change their roles while the round is open (F26).
-- update_fund_allowance changes an unrevoked allowance's amount and details under the same per-fund lock as
-- claim_fund_allowance, so raising an allowance can't take the round over its cap. The previous amount and details
-- are kept in details.edits, newest last, for review in /admin/community-choice.

create or replace function public.update_fund_allowance(
  p_fund_id uuid,
  p_user_id uuid,
  p_reason text,
  p_amount numeric,
  p_details jsonb,
  p_cap numeric
)
returns public.fund_allowances
language plpgsql
set search_path = public
as $$
declare
  current_row public.fund_allowances;
  claimed numeric;
  row public.fund_allowances;
begin
  perform pg_advisory_xact_lock(hashtext('fund_allowances:' || p_fund_id::text));
  select * into current_row
  from fund_allowances a
  where a.fund_id = p_fund_id and a.user_id = p_user_id and a.reason = p_reason
  for update;
  if not found then
    raise exception 'update_fund_allowance: not claimed';
  end if;
  if current_row.revoked_at is not null then
    raise exception 'update_fund_allowance: revoked';
  end if;
  select coalesce(sum(a.amount), 0) into claimed
  from fund_allowances a
  where a.fund_id = p_fund_id and a.revoked_at is null;
  if p_amount > current_row.amount and claimed - current_row.amount + p_amount > p_cap then
    raise exception 'update_fund_allowance: cap reached';
  end if;
  update fund_allowances
  set amount = p_amount,
      details = coalesce(p_details, '{}'::jsonb) || jsonb_build_object(
        'edits',
        coalesce(current_row.details -> 'edits', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
          'at', now(),
          'amount', current_row.amount,
          'roles', current_row.details -> 'roles',
          'answers', current_row.details -> 'answers'
        ))
      )
  where id = current_row.id
  returning * into row;
  return row;
end;
$$;
revoke execute on function public.update_fund_allowance(uuid, uuid, text, numeric, jsonb, numeric)
  from public, anon, authenticated;

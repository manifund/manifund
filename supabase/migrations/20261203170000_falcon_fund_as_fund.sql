-- Make Falcon Fund a proper fund (docs/product/funds, F1-F16), at /funds/falcon with Marcus as its only admin.
--
-- Fund profile:  03df2bff-4bb5-436c-9b2d-9bbdf5efc2ed  (@falcon-fund -> @falcon, falcon@manifund.org)
-- Marcus:        b11620f2-fdc7-414c-8a63-9ddee17ee669  (@MarcusAbramovitch)
-- Old project:   ebbcd92e-e49f-c4ea-b69f-cb38fc9313fd  (/projects/falcon-fund)
--
-- The profile keeps its id, so its donations, grants, offers and the falcon-fund cause (fund_id) stay attached.
-- Left alone: the falcon@manifund.org login, amounts, the old project's donors and comments, the cause and its
-- applications, Marcus's personal regrantor grants.
--
-- To reverse: type 'individual', username 'falcon-fund', regranter_status true, long_description and bio back
-- to null and ''; delete the fund_admins row; set commenter back to the fund on the 4 comments below; set
-- actor_id null on the fund's txns and bids; delete the cash-to-charity txn created 2026-12-03; project stage
-- back to 'active'.

do $$
declare
  fund constant uuid := '03df2bff-4bb5-436c-9b2d-9bbdf5efc2ed';
  marcus constant uuid := 'b11620f2-fdc7-414c-8a63-9ddee17ee669';
  old_project constant uuid := 'ebbcd92e-e49f-c4ea-b69f-cb38fc9313fd';
  cash numeric;
  n int;
begin
  -- 1. The profile becomes a fund at /funds/falcon, with the cause's About as its long description
  update profiles p
  set type = 'fund',
      username = 'falcon',
      regranter_status = false,
      bio = c.subtitle,
      long_description = c.description
  from causes c
  where p.id = fund
    and p.type = 'individual'
    and p.username = 'falcon-fund'
    and c.slug = 'falcon-fund';
  get diagnostics n = row_count;
  assert n = 1, format('expected to update 1 profile, got %s', n);

  -- 2. Marcus is its only admin
  insert into fund_admins (fund_id, profile_id) values (fund, marcus);

  -- 3. What the shared login did moves to Marcus: its comments become his (so they read as the fund's grant
  --    comments, F11), and he directed its grants and offers (F16)
  update comments
  set commenter = marcus
  where commenter = fund
    and id in (
      '0b155a1d-c10c-48f3-8801-4b79475a8b6f', -- aianimal-observatory
      '95142df0-4fa7-4db9-b30c-d8069950d9a0', -- american-food--farm-alliance
      'd0c3545d-1e5a-4560-9591-fbbca9d59fac', -- research-disease-from-vulture-population-crashes-and-prevention
      '9ce11f0f-7d61-4d75-961d-7ca9c6a919ad'  -- ai-and-wild-animal-governance
    );
  get diagnostics n = row_count;
  assert n = 4, format('expected to move 4 comments, got %s', n);

  update txns
  set actor_id = marcus
  where from_id = fund
    and to_id <> fund
    and type = 'project donation'
    and actor_id is null;
  get diagnostics n = row_count;
  assert n = 4, format('expected to credit 4 grant txns, got %s', n);

  update bids
  set actor_id = marcus
  where bidder = fund
    and type = 'donate'
    and actor_id is null;
  get diagnostics n = row_count;
  assert n = 7, format('expected to credit 7 offers, got %s', n);

  -- 4. Donations to the old project arrived as cash; move what hasn't been moved yet to charity balance, so all
  --    of it is grantable (F3)
  select coalesce(sum(amount) filter (where to_id = fund and project = old_project and type = 'project donation'), 0)
       - coalesce(sum(amount) filter (where from_id = fund and to_id = fund and type = 'cash to charity transfer'), 0)
  into cash
  from txns
  where token = 'USD' and (to_id = fund or from_id = fund);
  cash := round(cash, 2); -- amounts may be floats
  assert cash = 7800, format('expected $7,800 of cash, got %s', cash);
  insert into txns (from_id, to_id, amount, token, type)
  values (fund, fund, cash, 'USD', 'cash to charity transfer');

  -- 5. The old fundraising project stops taking donations; its card points to the fund page
  update projects
  set stage = 'complete'
  where id = old_project
    and stage = 'active';
  get diagnostics n = row_count;
  assert n = 1, format('expected to close 1 project, got %s', n);
end $$;

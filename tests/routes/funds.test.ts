// Giving as a fund (F2): bob runs a fund made for the run, alice doesn't. Everything the tests write (the
// fund, its admin row, its txns and offers, the proposal) is deleted at the end.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { anonymous, as, type Client } from '../helpers/http'
import { getWorld, makeProject, type World } from '../helpers/fixtures'
import { sql } from '../helpers/db'
import { RUN } from '../helpers/content'
import { smoke, standard } from '../helpers/levels'
import { isRoundOpen } from '@/utils/community-choice'

let w: World
let alice: Client
let bob: Client
let fundId: string
let proposal: { id: string }

beforeAll(async () => {
  w = await getWorld()
  ;[alice, bob] = await Promise.all([as('alice'), as('bob')])
  const [fund] = await sql`
    insert into profiles (username, full_name, type) values (${`${RUN}-fund`}, 'Test fund', 'fund')
    returning id`
  fundId = fund.id
  await sql`insert into fund_admins (fund_id, profile_id) values (${fundId}, ${w.people.bob.id})`
  await sql`insert into txns (from_id, to_id, amount, token, type)
            values (${w.people.rita.id}, ${fundId}, 1000, 'USD', 'profile donation')`
  proposal = await makeProject(sql, w.people.alice.id, 'proposal', `${RUN}-funds-proposal`)
})

afterAll(async () => {
  await sql`delete from fund_allowances where fund_id = ${fundId}`
  await sql`delete from bids where bidder = ${fundId}`
  await sql`delete from txns where from_id = ${fundId} or to_id = ${fundId}`
  await sql`delete from profiles where id = ${fundId}`
})

const fundTxns = async () =>
  Array.from(
    await sql`select to_id, amount::float as amount, type, project from txns where from_id = ${fundId}`
  )

describe('F2 only a fund’s admins give from it', () => {
  smoke('an admin donates from the fund to an active project', async () => {
    const r = await bob.post('/api/transfer-money', {
      fromId: fundId,
      toId: alice.id,
      amount: 40,
      projectId: w.project.id,
    })
    expect(r.status).toBe(200)
    expect(await fundTxns()).toMatchObject([
      { to_id: alice.id, amount: 40, type: 'project donation', project: w.project.id },
    ])
  })

  standard('someone else cannot donate from the fund', async () => {
    const before = (await fundTxns()).length
    const r = await alice.post('/api/transfer-money', {
      fromId: fundId,
      toId: alice.id,
      amount: 30,
      projectId: w.project.id,
    })
    expect(r.status).not.toBe(200)
    expect((await fundTxns()).length).toBe(before)
  })

  smoke('an admin offers from the fund on a proposal', async () => {
    const r = await bob.post('/api/place-bid', {
      projectId: proposal.id,
      valuation: 0,
      amount: 25,
      type: 'donate',
      asFundId: fundId,
    })
    expect(r.status).toBe(200)
    const bids =
      await sql`select amount::float as amount, status from bids where bidder = ${fundId}`
    expect(Array.from(bids)).toMatchObject([{ amount: 25, status: 'pending' }])
  })

  standard('someone else cannot offer as the fund', async () => {
    const r = await alice.post('/api/place-bid', {
      projectId: proposal.id,
      valuation: 0,
      amount: 25,
      type: 'donate',
      asFundId: fundId,
    })
    expect(r.status).toBe(401)
  })

  standard('the fund’s balance, not the admin’s, limits what they give', async () => {
    const r = await bob.post('/api/place-bid', {
      projectId: proposal.id,
      valuation: 0,
      amount: 5000,
      type: 'donate',
      asFundId: fundId,
    })
    expect(r.status).toBe(401)
  })
})

// Community Choice (F14, F16): rita (not one of its admins) holds a $60 allowance in the test fund. Giving within it depends on the round
// being open, so those tests only run during it.
describe('F14 allowance holders give as the fund, within their allowance', () => {
  let rita: Client
  const during = isRoundOpen() ? standard : test.skip
  beforeAll(async () => {
    rita = await as('rita')
    await sql`insert into fund_allowances (fund_id, user_id, amount, reason)
              values (${fundId}, ${w.people.rita.id}, 60, 'roles')`
  })

  during('a holder offers on a proposal, recorded as theirs (F16)', async () => {
    const r = await rita.post('/api/place-bid', {
      projectId: proposal.id,
      valuation: 0,
      amount: 40,
      type: 'donate',
      asFundId: fundId,
    })
    expect(r.status).toBe(200)
    const bids = await sql`select amount::float as amount from bids
                           where bidder = ${fundId} and actor_id = ${w.people.rita.id}`
    expect(Array.from(bids)).toMatchObject([{ amount: 40 }])
  })

  during('a gift over what is left of the allowance is refused', async () => {
    const r = await rita.post('/api/transfer-money', {
      fromId: fundId,
      toId: alice.id,
      amount: 30,
      projectId: w.project.id,
    })
    expect(r.status).toBe(400)
  })

  standard('a holder cannot transfer the fund’s money to a profile', async () => {
    const before = (await fundTxns()).length
    const r = await rita.post('/api/transfer-money', { fromId: fundId, toId: rita.id, amount: 10 })
    expect(r.status).not.toBe(200)
    expect((await fundTxns()).length).toBe(before)
  })

  standard('someone without an allowance still cannot give as the fund', async () => {
    const r = await alice.post('/api/place-bid', {
      projectId: proposal.id,
      valuation: 0,
      amount: 10,
      type: 'donate',
      asFundId: fundId,
    })
    expect(r.status).toBe(401)
  })
})

describe('F15 claim_fund_allowance holds the cap and one claim per reason', () => {
  standard('a second claim for the same reason is refused', async () => {
    await expect(
      sql`select claim_fund_allowance(${fundId}, ${w.people.rita.id}, 50, 'roles', '{}'::jsonb, 100000)`
    ).rejects.toThrow(/already claimed/)
  })

  standard('a claim over the cap is refused', async () => {
    await expect(
      sql`select claim_fund_allowance(${fundId}, ${w.people.bob.id}, 50, 'roles', '{}'::jsonb, 100)`
    ).rejects.toThrow(/cap reached/)
  })
})

describe('F26 update_fund_allowance changes a claim within the cap', () => {
  const allowance = async (userId: string) =>
    (
      await sql`select amount::float as amount, details, revoked_at from fund_allowances
                where fund_id = ${fundId} and user_id = ${userId} and reason = 'roles'`
    )[0]

  standard('lowering works and keeps the previous amount in details.edits', async () => {
    const before = await allowance(w.people.rita.id)
    await sql`select update_fund_allowance(${fundId}, ${w.people.rita.id}, 'roles', ${before.amount - 1},
              '{"roles":["member"]}'::jsonb, 100000)`
    const after = await allowance(w.people.rita.id)
    expect(after.amount).toBe(before.amount - 1)
    expect(after.details.roles).toEqual(['member'])
    expect(after.details.edits.at(-1).amount).toBe(before.amount)
    // put it back for the other tests
    await sql`update fund_allowances set amount = ${before.amount}, details = ${before.details}
              where fund_id = ${fundId} and user_id = ${w.people.rita.id} and reason = 'roles'`
  })

  standard('a raise over the cap is refused', async () => {
    const before = await allowance(w.people.rita.id)
    await expect(
      sql`select update_fund_allowance(${fundId}, ${w.people.rita.id}, 'roles', ${before.amount + 50},
          '{}'::jsonb, ${before.amount})`
    ).rejects.toThrow(/cap reached/)
  })

  standard('someone without a claim, or with a revoked one, is refused', async () => {
    await expect(
      sql`select update_fund_allowance(${fundId}, ${w.people.bob.id}, 'roles', 50, '{}'::jsonb, 100000)`
    ).rejects.toThrow(/not claimed/)
    await sql`update fund_allowances set revoked_at = now()
              where fund_id = ${fundId} and user_id = ${w.people.rita.id} and reason = 'roles'`
    try {
      await expect(
        sql`select update_fund_allowance(${fundId}, ${w.people.rita.id}, 'roles', 50, '{}'::jsonb, 100000)`
      ).rejects.toThrow(/revoked/)
    } finally {
      await sql`update fund_allowances set revoked_at = null
                where fund_id = ${fundId} and user_id = ${w.people.rita.id} and reason = 'roles'`
    }
  })

  standard('the route refuses edits from someone signed out', async () => {
    const r = await anonymous().put('/api/community-choice/claim', { donor: true })
    expect(r.status).toBe(401)
  })
})

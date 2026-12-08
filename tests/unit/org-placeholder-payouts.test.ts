import { describe, expect, test } from 'bun:test'
import { placeholderPayouts } from '@/utils/org-pledge'

const UNCLAIMED = 'unclaimed'
const BANK = 'bank'
const metr = { id: 'org-metr', creator: UNCLAIMED }
const txn = (
  type: string,
  from: string | null,
  to: string,
  amount: number,
  project: string | null = metr.id,
  token = 'USD'
) => ({ type, from_id: from, to_id: to, amount, project, token })

describe('O22 what Manifund still owes an org is counted per placeholder', () => {
  test('donations received minus payments recorded', () => {
    const result = placeholderPayouts(metr, [
      txn('project donation', 'eric', UNCLAIMED, 63231),
      txn('project donation', 'someone', UNCLAIMED, 500),
      txn('withdraw', UNCLAIMED, BANK, 50000),
    ])
    expect(result).toEqual({ received: 63731, paidOut: 50000, owed: 13731 })
  })

  test("another org's money in the shared account doesn't count", () => {
    const result = placeholderPayouts(metr, [
      txn('project donation', 'eric', UNCLAIMED, 1000),
      txn('project donation', 'eric', UNCLAIMED, 9000, 'org-miri'),
      txn('withdraw', UNCLAIMED, BANK, 9000, 'org-miri'),
    ])
    expect(result).toEqual({ received: 1000, paidOut: 0, owed: 1000 })
  })

  test('the shares minted to the creator are not money', () => {
    const result = placeholderPayouts(metr, [
      txn('mint cert', null, UNCLAIMED, 10_000_000, metr.id, metr.id),
      txn('project donation', 'eric', UNCLAIMED, 700),
    ])
    expect(result.received).toBe(700)
  })
})

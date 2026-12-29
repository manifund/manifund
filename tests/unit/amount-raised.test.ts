// P37: what a project raised counts payments to its owner and donations that went to an earlier owner.
import { describe, expect, test } from 'bun:test'
import { countsAsRaised, getAmountRaised, sumRaised } from '@/utils/math'

const OWNER = 'owner'
const project = { creator: OWNER, stage: 'active', type: 'grant' } as any
const txn = (to_id: string, amount: number, type: string, from_id = 'donor', token = 'USD') =>
  ({ to_id, from_id, amount, type, token }) as any

describe('P37 a project raised what was paid to its owner, past or present', () => {
  test('donations to an earlier owner still count after a transfer', () => {
    const txns = [
      txn('earlier-owner', 5000, 'project donation'),
      txn('earlier-owner', 650, 'project donation', 'community-choice'),
      txn(OWNER, 100, 'project donation'),
    ]
    expect(getAmountRaised(project, [], txns)).toBe(5750)
  })
  test('share trades between investors do not count', () => {
    expect(
      countsAsRaised(txn('investor-b', 300, 'user to user trade', 'investor-a'), project)
    ).toBe(false)
    expect(countsAsRaised(txn(OWNER, 300, 'user to user trade', 'investor-a'), project)).toBe(true)
  })
  test("the owner's own payouts tagged with the project do not count", () => {
    expect(countsAsRaised(txn('someone', 51000, 'project donation', OWNER), project)).toBe(false)
  })
  test('P26 P27 a dummy project has raised only what went through Manifund', () => {
    const dummy = { ...project, type: 'dummy', funding_goal: 65000 } as any
    expect(getAmountRaised(dummy, [], [])).toBe(65000)
    expect(sumRaised([], dummy)).toBe(0)
    expect(sumRaised([txn('earlier-owner', 40, 'project donation')], dummy)).toBe(40)
  })
  test('only USD counts', () => {
    expect(countsAsRaised(txn(OWNER, 1e7, 'mint cert', 'x', 'cert-token'), project)).toBe(false)
  })
})

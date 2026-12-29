// Helpers of the admin pages (app/admin/utils.ts).
import { describe, expect, test } from 'bun:test'
import {
  csvValue,
  dollars,
  lifetimeDepositsOf,
  likeTerm,
  pageParam,
  userBalances,
} from '@/app/admin/utils'

describe('admin page helpers', () => {
  test('dollars: exact, with cents only when there are some', () => {
    expect(dollars(1500)).toBe('$1,500')
    expect(dollars(10.126)).toBe('$10.13')
    expect(dollars(-3)).toBe('-$3')
    expect(dollars(-1e-9)).toBe('$0') // float dust from adding txns
  })
  test('a CSV value with a comma, quote or line break is quoted', () => {
    expect(csvValue('Ann')).toBe('Ann')
    expect(csvValue('Doe, "Ann"')).toBe('"Doe, ""Ann"""')
    expect(csvValue(null)).toBe('')
    expect(csvValue(0)).toBe('0')
  })
  test('a search is quoted, so it cannot add filters or wildcards', () => {
    expect(likeTerm('ann')).toBe('"%ann%"')
    expect(likeTerm('a,id.eq.1)"\\%*')).toBe('"%a,id.eq.1)%"')
  })
  test('page numbers: anything odd is the first page', () => {
    expect(['3', undefined, '0', '-1', '1.5', 'x'].map(pageParam)).toEqual([3, 1, 1, 1, 1, 1])
  })
  test('balances and lifetime deposits', () => {
    const txns = [
      { from_id: 'bank', to_id: 'ann', amount: 100, type: 'deposit' as const },
      { from_id: 'ann', to_id: 'bob', amount: 30, type: 'project donation' as const },
    ]
    expect(userBalances(txns).get('ann')).toBe(70)
    expect(lifetimeDepositsOf(txns)).toEqual(new Map([['ann', 100]]))
  })
})

import type { Txn } from '@/db/txn'

export function userBalances(txns: Pick<Txn, 'from_id' | 'to_id' | 'amount'>[]) {
  const balances = new Map<string, number>()
  txns.forEach((txn) => {
    if (txn.from_id) {
      const from = balances.get(txn.from_id) ?? 0
      balances.set(txn.from_id, from - txn.amount)
    }
    const to = balances.get(txn.to_id) ?? 0
    balances.set(txn.to_id, to + txn.amount)
  })
  return balances
}

// What each person has deposited so far: sets the donor fee on the next deposit.
export function lifetimeDepositsOf(txns: Pick<Txn, 'to_id' | 'amount' | 'type'>[]) {
  const deposits = new Map<string, number>()
  for (const txn of txns) {
    if (txn.type === 'deposit') {
      deposits.set(txn.to_id, (deposits.get(txn.to_id) ?? 0) + txn.amount)
    }
  }
  return deposits
}

// "%term%" for ilike inside a PostgREST or(): quoted, so commas and parentheses in the search are
// plain text; the characters that would end the quotes or act as wildcards are dropped.
export function likeTerm(search: string) {
  return `"%${search.replace(/["\\%*]/g, '').trim()}%"`
}

const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const whole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
// $1,500 or $1,500.25: exact amounts, with cents only when there are some.
export function dollars(amount: number) {
  const rounded = Math.round(amount * 100) / 100 || 0 // no "-$0"
  return Number.isInteger(rounded) ? whole.format(rounded) : exact.format(rounded)
}

// One value of a CSV row: quoted when it has a comma, quote or line break.
export function csvValue(value: string | number | null | undefined) {
  const text = String(value ?? '')
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// ?page=3 → 3; anything else → 1.
export function pageParam(value: string | undefined) {
  const page = Number(value)
  return Number.isInteger(page) && page > 0 ? page : 1
}

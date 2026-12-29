'use client'
import { useState } from 'react'
import { AmountInput } from '@/components/input'
import { formatLargeNumber, roundLargeNumber } from '@/utils/formatting'

export function RoundBidAmounts() {
  const [amount, setAmount] = useState<number>()
  return (
    <section>
      <h2 className="text-base font-semibold text-gray-900">Round bid amounts</h2>
      <p className="mb-3 mt-1 text-sm text-gray-500">How the site shortens and rounds a number.</p>
      <AmountInput
        id="amount"
        name="amount"
        amount={amount}
        onChangeAmount={setAmount}
        allowFloat={false}
      />
      <dl className="mt-3 grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-1 text-sm">
        <dt className="text-gray-500">Formatted</dt>
        <dd className="tabular-nums text-gray-900">{formatLargeNumber(amount ?? 0)}</dd>
        <dt className="text-gray-500">Rounded</dt>
        <dd className="tabular-nums text-gray-900">{roundLargeNumber(amount ?? 0)}</dd>
      </dl>
    </section>
  )
}

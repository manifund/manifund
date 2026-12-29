'use client'

import clsx from 'clsx'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import toast from 'react-hot-toast'
import type { PayUserProps } from '@/app/api/pay-user/route'
import { calculateDonorFee } from '@/utils/math'
import { dollars } from '../utils'
import { Td } from '../ui'

export function AccreditedToggle(props: { userId: string; accredited: boolean; who: string }) {
  const { userId, accredited, who } = props
  const [value, setValue] = useState(accredited)
  return (
    <input
      type="checkbox"
      aria-label={`${who} is an accredited investor`}
      checked={value}
      className="h-4 w-4 cursor-pointer rounded border-gray-300 text-emerald-600 focus:ring-emerald-600"
      onChange={async () => {
        const next = !value
        setValue(next)
        const res = await fetch('/api/verify-investor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, accredited: next }),
        }).catch(() => null)
        const body = await res?.json().catch(() => null)
        if (!res?.ok || body?.error) {
          setValue(!next)
          toast.error('Accreditation was not saved')
        }
      }}
    />
  )
}

const smallInput =
  'h-8 rounded-md border-gray-300 px-2 text-right text-sm tabular-nums placeholder-gray-400'

// Two cells of the users table: the balance (click it to fill in a payout of all of it), and the
// amount to deposit or pay out. The receipt, the donor fee and the button appear once there's an amount.
export function PayControls(props: {
  userId: string
  who: string
  balance: number
  lifetimeDeposits: number
}) {
  const { userId, who, balance, lifetimeDeposits } = props
  const [amount, setAmount] = useState('')
  const [receipt, setReceipt] = useState(false)
  // null = use the suggested fee; cleared whenever the amount changes
  const [feeInput, setFeeInput] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const parsed = parseFloat(amount)
  const hasAmount = !isNaN(parsed) && parsed !== 0
  const isDeposit = hasAmount && parsed > 0
  const suggestedFee = isDeposit ? calculateDonorFee(lifetimeDeposits, parsed) : 0
  const feeText = feeInput ?? (suggestedFee ? suggestedFee.toString() : '')
  const fee = isDeposit ? Number(feeText) || 0 : 0
  const feeInvalid = fee < 0 || (fee > 0 && fee >= parsed)
  const action = `${isDeposit ? 'Deposit' : 'Pay out'} ${dollars(Math.abs(parsed))}`

  const changeAmount = (next: string) => {
    setAmount(next)
    setFeeInput(null)
    setError('')
  }
  const submit = async () => {
    setLoading(true)
    setError('')
    const res = await fetch('/api/pay-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        amount: parsed,
        sendDonationReceipt: receipt,
        fee,
      } satisfies PayUserProps),
    }).catch(() => null)
    setLoading(false)
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? 'Failed: check Transactions')
      return
    }
    toast.success(
      `${isDeposit ? 'Deposited' : 'Paid out'} ${dollars(Math.abs(parsed))} ${isDeposit ? 'to' : 'from'} ${who}`
    )
    changeAmount('')
    setReceipt(false)
    router.refresh()
  }

  return (
    <>
      <Td right>
        <button
          type="button"
          title="Fill in a payout of the whole balance"
          onClick={() => changeAmount((-balance).toString())}
          disabled={!balance}
          className={clsx(
            'rounded px-1 tabular-nums enabled:hover:text-orange-600 enabled:hover:underline',
            balance > 0 ? 'text-gray-900' : balance < 0 ? 'text-rose-600' : 'text-gray-400'
          )}
        >
          {dollars(balance)}
        </button>
      </Td>
      <Td className="w-[19rem] min-w-[19rem]">
        <div className="flex items-center gap-2">
          <input
            type="text"
            inputMode="text"
            aria-label={`Amount to deposit to ${who}, or negative to pay out`}
            className={clsx(
              smallInput,
              'w-24 focus:border-orange-500 focus:ring-orange-500',
              !amount && 'bg-gray-50'
            )}
            placeholder="0"
            value={amount}
            onChange={(e) => changeAmount(e.target.value.replace(/[^\d.\-]/g, ''))}
          />
          {hasAmount && (
            <button
              type="button"
              className="h-8 whitespace-nowrap rounded-md bg-orange-500 px-3 text-sm font-medium text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-gray-200"
              disabled={feeInvalid || loading}
              onClick={submit}
            >
              {loading ? 'Saving…' : action}
            </button>
          )}
        </div>
        {hasAmount && (
          <div className="mt-2 flex items-center gap-4 text-xs text-gray-600">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 cursor-pointer rounded border-gray-300 text-orange-600 focus:ring-orange-600"
                checked={receipt}
                onChange={(e) => setReceipt(e.target.checked)}
              />
              Email a receipt
            </label>
            {isDeposit && (
              <label
                className="flex items-center gap-1.5"
                title={`Lifetime deposits so far: ${dollars(lifetimeDeposits)}`}
              >
                Fee $
                <input
                  type="text"
                  inputMode="decimal"
                  className={clsx(
                    'h-7 w-16 rounded-md px-2 text-right text-xs tabular-nums placeholder-gray-400',
                    feeInvalid
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-gray-300 focus:border-orange-500 focus:ring-orange-500'
                  )}
                  placeholder="0"
                  value={feeText}
                  onChange={(e) => setFeeInput(e.target.value.replace(/[^\d.]/g, ''))}
                />
              </label>
            )}
          </div>
        )}
        {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      </Td>
    </>
  )
}

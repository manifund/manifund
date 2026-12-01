'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import clsx from 'clsx'
import { Button } from '@/components/button'
import { Checkbox, Input } from '@/components/input'
import type { ProfileRoles } from '@/db/profile'
import { Answers, DetailKey, prefill } from './answers'
import { CC_ROLES, CcClaim, CcRole, claimAmount, claimedRoleKeys } from '@/utils/community-choice'
import { formatMoneyPrecise } from '@/utils/formatting'

type ClaimError = { error: string; code?: string; waitlistUrl?: string | null }

export function ClaimForm(props: {
  profileRoles?: ProfileRoles
  accountCreatedAt: string
  // F26: editing an existing claim, starting from these answers; saving replaces the claim's roles and amount
  edit?: { answers: Answers; currentAmount: number; onDone: () => void }
}) {
  const { profileRoles, accountCreatedAt, edit } = props
  const router = useRouter()
  const [answers, setAnswers] = useState<Answers>(() => edit?.answers ?? prefill(profileRoles))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ClaimError | null>(null)

  // Display only: the server works out the amount again from the same rules (F21).
  const keys = claimedRoleKeys(answers as CcClaim, new Date(accountCreatedAt))
  const total = claimAmount(keys)
  const missingDetail = CC_ROLES.some(
    (role) => role.kind === 'detail' && answers[role.key as DetailKey]?.trim() === ''
  )

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (missingDetail) return
    setSubmitting(true)
    setError(null)
    try {
      const response = await fetch('/api/community-choice/claim', {
        method: edit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(answers),
      })
      const data = (await response.json().catch(() => ({}))) as ClaimError
      if (!response.ok) {
        setError({ ...data, error: data.error || 'That did not go through. Try again.' })
        if (data.code === 'already_claimed') router.refresh()
        return
      }
      edit?.onDone()
      router.refresh()
    } catch {
      setError({ error: 'That did not go through. Check your connection and try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl bg-white shadow-sm">
      <ul className="divide-y divide-gray-100">
        {CC_ROLES.map((role) => (
          <RoleRow
            key={role.key}
            role={role}
            answers={answers}
            setAnswers={setAnswers}
            counted={keys.includes(role.key)}
          />
        ))}
      </ul>
      <div className="sticky bottom-0 rounded-b-xl border-t border-gray-100 bg-white/95 px-5 py-4 backdrop-blur-sm sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div>
            <div className="text-sm text-gray-500">
              {edit ? 'Your allowance for roles' : 'Your allowance'}
            </div>
            <div
              className="text-[28px] font-medium leading-tight tabular-nums text-gray-900"
              aria-live="polite"
            >
              {formatMoneyPrecise(total)}
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-3 sm:w-auto">
            {edit && (
              <Button
                type="button"
                size="lg"
                color="light-orange"
                onClick={edit.onDone}
                disabled={submitting}
                className="flex-1 sm:flex-none"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              size="lg"
              loading={submitting}
              disabled={missingDetail || submitting}
              className="flex-1 sm:flex-none"
            >
              {submitting
                ? edit
                  ? 'Saving…'
                  : 'Claiming…'
                : missingDetail
                  ? 'Add a line for each role you ticked'
                  : edit
                    ? saveLabel(total, edit.currentAmount)
                    : `Claim ${formatMoneyPrecise(total)}`}
            </Button>
          </div>
        </div>
        {error && (
          <p className="mt-3 text-sm text-rose-600" role="alert">
            {error.error}
            {error.code === 'cap_reached' && error.waitlistUrl && (
              <>
                {' '}
                <a href={error.waitlistUrl} className="underline">
                  Join the waitlist
                </a>
                .
              </>
            )}
          </p>
        )}
      </div>
    </form>
  )
}

function RoleRow(props: {
  role: CcRole
  answers: Answers
  setAnswers: React.Dispatch<React.SetStateAction<Answers>>
  counted: boolean
}) {
  const { role, answers, setAnswers, counted } = props
  const inputId = `cc-role-${role.key}`

  if (role.kind === 'automatic' || role.kind === 'computed') {
    return (
      <li className="flex items-start gap-3 px-5 py-4 sm:px-6">
        <StateMark on={counted} />
        <div className="min-w-0 flex-1">
          <RoleText role={role} />
        </div>
        <span
          className={clsx(
            'shrink-0 rounded-full px-2.5 py-0.5 text-xs',
            counted ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
          )}
        >
          {counted ? 'Included' : 'Not included'}
        </span>
      </li>
    )
  }

  if (role.kind === 'checkbox') {
    const key = role.key as 'donor'
    return (
      <li className="px-5 py-4 sm:px-6">
        <label htmlFor={inputId} className="flex cursor-pointer items-start gap-3">
          <Checkbox
            id={inputId}
            checked={answers[key]}
            onChange={(e) => setAnswers((prev) => ({ ...prev, [key]: e.target.checked }))}
          />
          <div className="min-w-0 flex-1">
            <RoleText role={role} />
          </div>
        </label>
      </li>
    )
  }

  // detail: ticking it asks for one line (F21)
  const key = role.key as DetailKey
  const value = answers[key]
  const ticked = value !== null
  return (
    <li className={clsx('px-5 py-4 sm:px-6', ticked && 'bg-orange-50/40')}>
      <label htmlFor={inputId} className="flex cursor-pointer items-start gap-3">
        <Checkbox
          id={inputId}
          checked={ticked}
          onChange={(e) => setAnswers((prev) => ({ ...prev, [key]: e.target.checked ? '' : null }))}
        />
        <div className="min-w-0 flex-1">
          <RoleText role={role} />
        </div>
      </label>
      {ticked && (
        <div className="mt-2.5 pl-7">
          <Input
            aria-label={`${role.name}: ${role.placeholder ?? ''}`}
            value={value}
            onChange={(e) => setAnswers((prev) => ({ ...prev, [key]: e.target.value }))}
            placeholder={role.placeholder}
            maxLength={500}
            autoFocus={value === ''}
            className="h-10 w-full text-sm"
          />
          {value.trim() === '' && (
            <p className="mt-1 text-xs text-gray-500">Required to count this role.</p>
          )}
        </div>
      )}
    </li>
  )
}

// "Save", or "Save: +$50" / "Save: −$50" when the allowance changes.
function saveLabel(total: number, current: number) {
  const diff = total - current
  if (diff === 0) return 'Save'
  return `Save: ${diff > 0 ? '+' : '−'}${formatMoneyPrecise(Math.abs(diff))}`
}

function RoleText(props: { role: CcRole }) {
  return (
    <>
      <div className="font-normal text-gray-900">{props.role.name}</div>
      <p className="text-pretty text-sm leading-snug text-gray-600">{props.role.description}</p>
    </>
  )
}

// A fixed tick in place of a checkbox, for roles the person doesn't choose.
function StateMark(props: { on: boolean }) {
  return (
    <span className="flex h-6 items-center" aria-hidden>
      <span
        className={clsx(
          'flex h-4 w-4 items-center justify-center rounded',
          props.on ? 'bg-orange-600 text-white' : 'border border-gray-300 bg-gray-50'
        )}
      >
        {props.on && (
          <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none">
            <path
              d="M2.5 6.2 5 8.5l4.5-5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
    </span>
  )
}

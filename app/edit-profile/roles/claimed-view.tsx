import Link from 'next/link'
import clsx from 'clsx'
import type { Profile } from '@/db/profile'
import { revokeReason, type AllowanceSummary, type FundAllowance } from '@/db/fund-allowance'
import { CC_FUND_USERNAME, CC_REVIEWER, CC_ROLES } from '@/utils/community-choice'
import { formatMoneyPrecise } from '@/utils/formatting'
import { buttonClass } from '@/components/button'
import { fundPath } from '@/utils/funds'
import { lastDay } from './round-dates'
import { EditRoles } from './edit-roles'
import { prefill } from './answers'

// The role keys a claim recorded in its details ({ roles: [...] }).
function claimedRoles(allowance: FundAllowance) {
  const details = allowance.details as { roles?: unknown } | null
  const keys = Array.isArray(details?.roles) ? details.roles : []
  return CC_ROLES.filter((role) => keys.includes(role.key))
}

// The answers a claim recorded in its details ({ answers: {...} }), to start an edit from (F26).
function claimedAnswers(allowance: FundAllowance) {
  const details = allowance.details as { answers?: Record<string, unknown> } | null
  return prefill(details?.answers as Parameters<typeof prefill>[0])
}

// F25: what the person claimed, what's left, the deadline and where to give it.
export function ClaimedView(props: {
  fund: Profile
  rolesAllowance: FundAllowance
  reviewerAllowance?: FundAllowance
  summary: AllowanceSummary
  open: boolean
  accountCreatedAt: string
}) {
  const { fund, rolesAllowance, reviewerAllowance, summary, open, accountCreatedAt } = props
  const roles = claimedRoles(rolesAllowance)
  const lines = [
    {
      label: 'Claimed for your roles',
      amount: rolesAllowance.amount,
      revoked: !!rolesAllowance.revoked_at,
      reason: revokeReason(rolesAllowance),
    },
    ...(reviewerAllowance
      ? [
          {
            label: `${CC_REVIEWER.name} bonus`,
            amount: reviewerAllowance.amount,
            revoked: !!reviewerAllowance.revoked_at,
            reason: revokeReason(reviewerAllowance),
          },
        ]
      : []),
  ]

  return (
    <>
      <div className="max-w-[60ch]">
        <p className="text-pretty text-2xl leading-snug text-gray-900">
          {open
            ? `You have ${formatMoneyPrecise(summary.remaining)} left to give.`
            : `The round closed with ${formatMoneyPrecise(summary.remaining)} of your allowance unspent.`}
        </p>
        <p className="mt-2 text-pretty text-lg leading-normal text-gray-700">
          {open
            ? `Give it by the end of ${lastDay()}, anywhere on Earth. What you haven't given by then stays with the fund.`
            : `It closed at the end of ${lastDay()}, anywhere on Earth. Unspent allowances stay with the fund.`}
        </p>
      </div>

      <div className="rounded-xl bg-white shadow-sm">
        <dl className="divide-y divide-gray-100">
          {lines.map((line) => (
            <div
              key={line.label}
              className="flex items-baseline justify-between gap-4 px-5 py-3 sm:px-6"
            >
              <dt className="text-gray-700">
                {line.label}
                {line.revoked && <span className="ml-2 text-sm text-rose-600">withdrawn</span>}
                {line.revoked && line.reason && (
                  <span className="mt-0.5 block text-sm text-gray-500">{line.reason}</span>
                )}
              </dt>
              <dd
                className={clsx(
                  'tabular-nums text-gray-900',
                  line.revoked && 'text-gray-400 line-through'
                )}
              >
                {formatMoneyPrecise(line.amount)}
              </dd>
            </div>
          ))}
          {summary.given > 0 && <Row label="Given so far" amount={-summary.given} />}
          {summary.pending > 0 && (
            <Row label="Offered to proposals, not yet paid out" amount={-summary.pending} />
          )}
          <div className="flex items-baseline justify-between gap-4 px-5 py-4 sm:px-6">
            <dt className="font-normal text-gray-900">Left to give</dt>
            <dd className="text-[28px] font-medium leading-tight tabular-nums text-gray-900">
              {formatMoneyPrecise(summary.remaining)}
            </dd>
          </div>
        </dl>
      </div>

      {roles.length > 0 && (
        <EditRoles
          answers={claimedAnswers(rolesAllowance)}
          currentAmount={rolesAllowance.amount}
          accountCreatedAt={accountCreatedAt}
          canEdit={open && !rolesAllowance.revoked_at}
        >
          <ul className="mt-2 flex flex-wrap gap-2">
            {roles.map((role) => (
              <li
                key={role.key}
                className="rounded-full bg-orange-50 px-3 py-1 text-sm text-orange-800"
              >
                {role.name}
              </li>
            ))}
            {reviewerAllowance && !reviewerAllowance.revoked_at && (
              <li className="rounded-full bg-orange-50 px-3 py-1 text-sm text-orange-800">
                {CC_REVIEWER.name}
              </li>
            )}
          </ul>
        </EditRoles>
      )}

      {rolesAllowance.revoked_at && (
        <p className="text-sm text-gray-600">
          The round&apos;s admins withdrew your roles allowance. Questions:{' '}
          <a href="mailto:hi@manifund.org" className="text-orange-600 hover:underline">
            hi@manifund.org
          </a>
          .
        </p>
      )}

      {open && (
        <section>
          <h2 className="font-normal text-gray-900">How to give</h2>
          <p className="mt-1 max-w-[60ch] text-pretty text-gray-600">
            On a proposal, an active project or an org&apos;s page, open the donate box and choose
            to give as {fund.full_name || 'the fund'}. You can split your allowance across as many
            projects as you like.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/projects" className={buttonClass('md', 'orange')}>
              Browse proposals
            </Link>
            <Link href="/orgs" className={buttonClass('md', 'light-orange')}>
              Charities and orgs
            </Link>
            <Link href={fundPath(CC_FUND_USERNAME)} className={buttonClass('md', 'light-orange')}>
              About the round
            </Link>
          </div>
        </section>
      )}
      {!open && (
        <Link href={fundPath(CC_FUND_USERNAME)} className="text-orange-600 hover:underline">
          See where the round&apos;s money went
        </Link>
      )}
    </>
  )
}

function Row(props: { label: string; amount: number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 py-3 sm:px-6">
      <dt className="text-gray-600">{props.label}</dt>
      <dd className="tabular-nums text-gray-600">−{formatMoneyPrecise(Math.abs(props.amount))}</dd>
    </div>
  )
}

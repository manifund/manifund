import Link from 'next/link'
import { requireAdmin } from '@/lib/require-admin'
import { createAdminClient } from '@/db/supabase-admin'
import { getAllowances, getCommunityChoiceFund, revokeReason } from '@/db/fund-allowance'
import { commentHref, TARGET_EMBEDS, targetTitle, type TargetEmbeds } from '@/lib/comments/links'
import { CC_CAP, CC_FUND_USERNAME } from '@/utils/community-choice'
import { formatMoneyPrecise } from '@/utils/formatting'
import { RevokeAllowanceButton } from './revoke-button'

export const dynamic = 'force-dynamic'

const cell = 'whitespace-nowrap px-2 py-1'

// Every allowance in the Community Choice fund (F41), newest first, with revoke/unrevoke (F42).
export default async function AdminCommunityChoicePage() {
  await requireAdmin()
  const admin = createAdminClient()
  const fund = await getCommunityChoiceFund(admin)
  if (!fund) {
    return <p className="text-sm text-gray-500">No fund with the username @{CC_FUND_USERNAME}.</p>
  }
  const allowances = (await getAllowances(admin, fund.id)).reverse()

  const userIds = [...new Set(allowances.map((a) => a.user_id))]
  const commentIds = allowances
    .map((a) => (a.details as { comment_id?: string } | null)?.comment_id)
    .filter((id): id is string => !!id)
  const [{ data: profiles }, { data: comments }, { data: txns }, { data: bids }] =
    await Promise.all([
      userIds.length
        ? admin.from('profiles').select('id, username, full_name').in('id', userIds).throwOnError()
        : Promise.resolve({ data: [] }),
      commentIds.length
        ? admin.from('comments').select(`id, ${TARGET_EMBEDS}`).in('id', commentIds).throwOnError()
        : Promise.resolve({ data: [] }),
      admin
        .from('txns')
        .select('amount')
        .eq('from_id', fund.id)
        .eq('token', 'USD')
        .not('actor_id', 'is', null)
        .throwOnError(),
      admin
        .from('bids')
        .select('amount')
        .eq('bidder', fund.id)
        .eq('status', 'pending')
        .not('actor_id', 'is', null)
        .throwOnError(),
    ])
  const profileOf = new Map((profiles ?? []).map((p) => [p.id, p]))
  const commentOf = new Map(
    ((comments ?? []) as unknown as ({ id: string } & TargetEmbeds)[]).map((c) => [c.id, c])
  )

  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
  const live = allowances.filter((a) => !a.revoked_at)
  const claimed = sum(live.map((a) => a.amount))
  const reviewers = live.filter((a) => a.reason === 'reviewer')
  const revoked = sum(allowances.filter((a) => a.revoked_at).map((a) => a.amount))
  const given = sum((txns ?? []).map((t) => t.amount))
  const pending = sum((bids ?? []).map((b) => b.amount))

  return (
    <div className="flex flex-col gap-6 text-sm">
      <div className="flex flex-wrap items-baseline gap-4">
        <h2 className="text-lg font-semibold">Community Choice</h2>
        <Link href={`/funds/${fund.username}`} className="text-orange-600 hover:underline">
          @{fund.username}
        </Link>
      </div>

      <dl className="grid max-w-xl grid-cols-2 gap-x-6 gap-y-1">
        <dt className="text-gray-500">Claimed</dt>
        <dd>
          {formatMoneyPrecise(claimed)} of {formatMoneyPrecise(CC_CAP)} cap (
          {formatMoneyPrecise(Math.max(0, CC_CAP - claimed))} left)
        </dd>
        <dt className="text-gray-500">People</dt>
        <dd>
          {new Set(live.map((a) => a.user_id)).size} ({reviewers.length} with the Reviewer bonus,{' '}
          {formatMoneyPrecise(sum(reviewers.map((a) => a.amount)))})
        </dd>
        <dt className="text-gray-500">Revoked</dt>
        <dd>{formatMoneyPrecise(revoked)}</dd>
        <dt className="text-gray-500">Given</dt>
        <dd>
          {formatMoneyPrecise(given)} donated, {formatMoneyPrecise(pending)} in pending offers
        </dd>
      </dl>

      {!allowances.length ? (
        <p className="text-gray-500">No allowances claimed yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="bg-white">
            <thead className="bg-gray-100 text-xs text-gray-600">
              <tr>
                <th className={`${cell} text-left`}>Person</th>
                <th className={`${cell} text-left`}>Reason</th>
                <th className={`${cell} text-right`}>Amount</th>
                <th className={`${cell} text-left`}>Roles or review</th>
                <th className={`${cell} text-left`}>Created</th>
                <th className={`${cell} text-left`}>Revoked</th>
                <th className={cell} />
              </tr>
            </thead>
            <tbody>
              {allowances.map((a) => {
                const person = profileOf.get(a.user_id)
                const details = (a.details ?? {}) as Record<string, unknown>
                const comment =
                  typeof details.comment_id === 'string'
                    ? commentOf.get(details.comment_id)
                    : undefined
                return (
                  <tr key={a.id} className={a.revoked_at ? 'border-t text-gray-400' : 'border-t'}>
                    <td className={cell}>
                      {person ? (
                        <Link href={`/${person.username}`} className="hover:underline">
                          {person.full_name}{' '}
                          <span className="text-gray-400">@{person.username}</span>
                        </Link>
                      ) : (
                        a.user_id
                      )}
                    </td>
                    <td className={cell}>{a.reason}</td>
                    <td className={`${cell} text-right ${a.revoked_at ? 'line-through' : ''}`}>
                      {formatMoneyPrecise(a.amount)}
                    </td>
                    <td className="max-w-md px-2 py-1">
                      {a.reason === 'reviewer' ? (
                        comment ? (
                          <Link
                            href={commentHref(comment)}
                            className="text-orange-600 hover:underline"
                          >
                            Review on {targetTitle(comment)}
                          </Link>
                        ) : (
                          <span className="text-gray-500">Comment not found</span>
                        )
                      ) : (
                        <DetailsText details={details} />
                      )}
                    </td>
                    <td className={cell}>{new Date(a.created_at).toLocaleString()}</td>
                    <td className="max-w-xs px-2 py-1">
                      {a.revoked_at ? new Date(a.revoked_at).toLocaleString() : ''}
                      {a.revoked_at && revokeReason(a) && (
                        <div className="text-xs text-gray-500">{revokeReason(a)}</div>
                      )}
                    </td>
                    <td className={cell}>
                      <RevokeAllowanceButton
                        id={a.id}
                        revoked={!!a.revoked_at}
                        reason={revokeReason(a)}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// What a roles claim recorded: a list of role keys, or the role answers the person gave.
function DetailsText(props: { details: Record<string, unknown> }) {
  const { details } = props
  if (Array.isArray(details.roles)) return <>{details.roles.join(', ')}</>
  const entries = Object.entries(details).filter(([, v]) => v !== null && v !== false && v !== '')
  if (!entries.length) return null
  return (
    <span className="whitespace-normal">
      {entries
        .map(([k, v]) =>
          v === true ? k : `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`
        )
        .join('; ')}
    </span>
  )
}

import Link from 'next/link'
import { requireAdmin } from '@/lib/require-admin'
import { createAdminClient } from '@/db/supabase-admin'
import { getAllowances, getCommunityChoiceFund, revokeReason } from '@/db/fund-allowance'
import { commentHref, TARGET_EMBEDS, targetTitle, type TargetEmbeds } from '@/lib/comments/links'
import { CC_CAP, CC_FUND_USERNAME } from '@/utils/community-choice'
import { formatMoneyPrecise } from '@/utils/formatting'
import { SearchBox } from '../filters'
import { Day, Empty, PageHeader, Pager, PersonLink, Table, Td, Th, Tr } from '../ui'
import { likeTerm, pageParam } from '../utils'
import { RevokeAllowanceButton } from './revoke-button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Community Choice' }

// Every allowance in the Community Choice fund (F41), newest first, with revoke/unrevoke (F42).
const PER_PAGE = 100

export default async function AdminCommunityChoicePage(props: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  await requireAdmin()
  const params = await props.searchParams
  const search = params.q?.trim() ?? ''
  const page = pageParam(params.page)
  const admin = createAdminClient()
  const fund = await getCommunityChoiceFund(admin)
  if (!fund) {
    return <p className="text-sm text-gray-500">No fund with the username @{CC_FUND_USERNAME}.</p>
  }
  const allowances = (await getAllowances(admin, fund.id)).reverse()

  let listed = allowances
  if (search) {
    const term = likeTerm(search)
    const { data: people } = await admin
      .from('profiles')
      .select('id')
      .or(`username.ilike.${term},full_name.ilike.${term}`)
      .throwOnError()
    const ids = new Set((people ?? []).map((p) => p.id))
    listed = allowances.filter((a) => ids.has(a.user_id))
  }
  // Names and reviews for this page's rows only: a thousand ids don't fit in one request.
  const shown = listed.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const userIds = [...new Set(shown.map((a) => a.user_id))]
  const commentIds = shown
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
    <>
      <PageHeader
        title="Community Choice"
        description={
          <Link href={`/funds/${fund.username}`} className="text-orange-600 hover:underline">
            @{fund.username}
          </Link>
        }
      />
      <dl className="mb-6 grid gap-x-8 gap-y-4 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Figure
          label="Claimed"
          value={formatMoneyPrecise(claimed)}
          detail={`${formatMoneyPrecise(Math.max(0, CC_CAP - claimed))} left of the ${formatMoneyPrecise(CC_CAP)} cap`}
        />
        <Figure
          label="People"
          value={new Set(live.map((a) => a.user_id)).size.toLocaleString('en-US')}
          detail={`${reviewers.length} with the Reviewer bonus, ${formatMoneyPrecise(sum(reviewers.map((a) => a.amount)))}`}
        />
        <Figure
          label="Given"
          value={formatMoneyPrecise(given)}
          detail={`and ${formatMoneyPrecise(pending)} in pending offers`}
        />
        <Figure label="Revoked" value={formatMoneyPrecise(revoked)} />
      </dl>

      <div className="mb-3">
        <SearchBox placeholder="Search person" />
      </div>
      {!shown.length ? (
        <Empty>{search ? 'Nobody who claimed matches.' : 'No allowances claimed yet.'}</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Person</Th>
              <Th>Reason</Th>
              <Th right>Amount</Th>
              <Th>Roles or review</Th>
              <Th>Created</Th>
              <Th>Revoked</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {shown.map((a) => {
              const person = profileOf.get(a.user_id)
              const details = (a.details ?? {}) as Record<string, unknown>
              const comment =
                typeof details.comment_id === 'string'
                  ? commentOf.get(details.comment_id)
                  : undefined
              return (
                <Tr key={a.id} className={a.revoked_at ? 'text-gray-400' : undefined}>
                  <Td className="whitespace-nowrap">
                    {person ? (
                      <PersonLink username={person.username} name={person.full_name} />
                    ) : (
                      a.user_id
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">{a.reason}</Td>
                  <Td right className={a.revoked_at ? 'line-through' : undefined}>
                    {formatMoneyPrecise(a.amount)}
                  </Td>
                  <Td className="min-w-[14rem] max-w-md">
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
                  </Td>
                  <Td className="whitespace-nowrap">
                    <Day date={a.created_at} />
                  </Td>
                  <Td className="max-w-xs">
                    <Day date={a.revoked_at} />
                    {a.revoked_at && revokeReason(a) && (
                      <div className="text-xs text-gray-500">{revokeReason(a)}</div>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">
                    <RevokeAllowanceButton
                      id={a.id}
                      revoked={!!a.revoked_at}
                      reason={revokeReason(a)}
                    />
                  </Td>
                </Tr>
              )
            })}
          </tbody>
        </Table>
      )}
      <Pager
        path="/admin/community-choice"
        params={{ q: search }}
        page={page}
        perPage={PER_PAGE}
        total={listed.length}
      />
    </>
  )
}

function Figure(props: { label: string; value: string; detail?: string }) {
  return (
    <div>
      <dt className="text-sm text-gray-500">{props.label}</dt>
      <dd>
        <span className="text-lg font-semibold tabular-nums text-gray-900">{props.value}</span>
        {props.detail && <span className="block text-xs text-gray-500">{props.detail}</span>}
      </dd>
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

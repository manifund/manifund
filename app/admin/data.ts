import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/db/supabase-admin'
import { listOverdueProjects } from '@/lib/update-accountability'
import { likeTerm, lifetimeDepositsOf, userBalances } from './utils'

// Reads shared by the admin pages and the counts in their navigation. Every caller checks for an
// admin first. cache() is per request, so a page and its count cost one query.

// The database API returns at most 10,000 rows per request and cuts the rest silently, so anything
// that needs a whole table reads it in pages, side by side.
const CHUNK = 5000
export async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; count: number | null }>
): Promise<T[]> {
  const first = await query(0, CHUNK - 1)
  const starts: number[] = []
  for (let from = CHUNK; from < (first.count ?? 0); from += CHUNK) starts.push(from)
  const rest = await Promise.all(starts.map((from) => query(from, from + CHUNK - 1)))
  return [first, ...rest].flatMap((r) => r.data ?? [])
}

// USD txns, only what balances need; all of them, or those to and from the given accounts.
export function fetchUsdTxns(ids?: string[]) {
  return fetchAll((from, to) => {
    let query = createAdminClient()
      .from('txns')
      .select('from_id, to_id, amount, type', { count: 'exact' })
      .eq('token', 'USD')
    if (ids) query = query.or(`from_id.in.(${ids.join(',')}),to_id.in.(${ids.join(',')})`)
    return query.order('id').range(from, to).throwOnError()
  })
}

// Proposals that reached their minimum and have no verdict yet (A28), newest first.
export const listProposalsToApprove = cache(async () => {
  const { data } = await createAdminClient()
    .from('projects')
    .select(
      'id, title, slug, min_funding, auction_close, lobbying, signed_agreement, alerts_paused, location_description, profiles!projects_creator_fkey(username, full_name), bids(amount, type, status), grant_agreements(recipient_entity_class, recipient_country)'
    )
    .eq('stage', 'proposal')
    .is('approved', null)
    .order('created_at', { ascending: false })
    .throwOnError()
  return (data ?? [])
    .map((project) => ({
      ...project,
      offered: project.bids
        .filter(
          (bid) =>
            bid.status === 'pending' && (bid.type === 'assurance buy' || bid.type === 'donate')
        )
        .reduce((sum, bid) => sum + bid.amount, 0),
    }))
    .filter((project) => project.offered >= project.min_funding)
})

export const listOverdue = cache(() => listOverdueProjects())

export type UserRow = {
  id: string
  // null: a fund or organization nobody signs in as
  email: string | null
  username: string | null
  fullName: string | null
  accredited: boolean
  balance: number
  lifetimeDeposits: number
}
export type UserSort = 'newest' | 'balance'

export const USERS_PER_PAGE = 50
const SEARCH_LIMIT = 100

// One page of accounts: search results (most karma first, no further pages), or everyone, newest or
// richest first. Only the listed accounts' emails and txns are read. Market makers (amm) are left out.
export async function listUsers(props: { search: string; sort: UserSort; page: number }) {
  const { search, sort, page } = props
  const admin = createAdminClient()
  const start = (page - 1) * USERS_PER_PAGE
  const profileColumns = 'id, username, full_name, accreditation_status, karma'
  const profilesIn = async (ids: string[]) =>
    ids.length
      ? ((await admin.from('profiles').select(profileColumns).in('id', ids).throwOnError()).data ??
        [])
      : []

  let profiles: Awaited<ReturnType<typeof profilesIn>>
  let total: number | null = null
  let capped = false
  if (search) {
    const term = likeTerm(search)
    const [byName, byEmail] = await Promise.all([
      admin
        .from('profiles')
        .select(profileColumns)
        .neq('type', 'amm')
        .or(`username.ilike.${term},full_name.ilike.${term}`)
        .order('karma', { ascending: false, nullsFirst: false })
        .limit(SEARCH_LIMIT)
        .throwOnError(),
      admin.from('users').select('id').or(`email.ilike.${term}`).limit(SEARCH_LIMIT).throwOnError(),
    ])
    const named = byName.data ?? []
    const known = new Set(named.map((p) => p.id))
    const emailIds = (byEmail.data ?? []).flatMap((u) => (u.id && !known.has(u.id) ? [u.id] : []))
    capped = named.length === SEARCH_LIMIT || byEmail.data?.length === SEARCH_LIMIT
    // Someone's exact username first, then by karma.
    const isExact = (username: string) => (username.toLowerCase() === search.toLowerCase() ? 1 : 0)
    profiles = [...named, ...(await profilesIn(emailIds))].sort(
      (a, b) => isExact(b.username) - isExact(a.username) || (b.karma ?? 0) - (a.karma ?? 0)
    )
    capped ||= profiles.length > SEARCH_LIMIT
    profiles = profiles.slice(0, SEARCH_LIMIT)
  } else if (sort === 'balance') {
    const [txns, { data: amms }] = await Promise.all([
      fetchUsdTxns(),
      admin.from('profiles').select('id').eq('type', 'amm').throwOnError(),
    ])
    const ammIds = new Set((amms ?? []).map((p) => p.id))
    const ids = [...userBalances(txns)]
      .filter(([id, balance]) => balance >= 0.005 && !ammIds.has(id))
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id)
    total = ids.length
    const pageIds = ids.slice(start, start + USERS_PER_PAGE)
    const found = new Map((await profilesIn(pageIds)).map((p) => [p.id, p]))
    profiles = pageIds.flatMap((id) => found.get(id) ?? [])
  } else {
    const { data, count } = await admin
      .from('profiles')
      .select(profileColumns, { count: 'exact' })
      .neq('type', 'amm')
      .order('created_at', { ascending: false })
      .order('id')
      .range(start, start + USERS_PER_PAGE - 1)
      .throwOnError()
    profiles = data ?? []
    total = count
  }

  const ids = profiles.map((p) => p.id)
  const [{ data: emails }, txns] = ids.length
    ? await Promise.all([
        admin.from('users').select('id, email').in('id', ids).throwOnError(),
        fetchUsdTxns(ids),
      ])
    : [{ data: [] }, []]
  const emailOf = new Map((emails ?? []).map((u) => [u.id, u.email]))
  const balances = userBalances(txns)
  const deposits = lifetimeDepositsOf(txns)
  const rows: UserRow[] = profiles.map((p) => ({
    id: p.id,
    email: emailOf.get(p.id) ?? null,
    username: p.username,
    fullName: p.full_name,
    accredited: !!p.accreditation_status,
    balance: balances.get(p.id) ?? 0,
    lifetimeDeposits: deposits.get(p.id) ?? 0,
  }))
  return { rows, total, capped }
}

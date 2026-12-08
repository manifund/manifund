import { SupabaseClient } from '@supabase/supabase-js'
import { chunk, orderBy, sum, uniq } from 'es-toolkit'
import type { MiniProfile } from '@/db/profile'
import type { FundAllowance } from '@/db/fund-allowance'
import type { FullProject } from '@/db/project'
import type { TxnAndProject } from '@/db/txn'
import type { BidAndProject } from '@/db/bid'
import type { CommentAndProfileAndRxns } from '@/db/comment'
import { TARGET_EMBEDS, type TargetEmbeds, isListed } from '@/lib/comments/links'
import { withCurrentMentionLabels } from '@/lib/comments/mentions'
import {
  CC_FUND_USERNAME,
  CC_REVIEWER,
  CC_REVIEWER_AMOUNT,
  CC_ROLE_AMOUNT,
  CC_ROLES,
} from '@/utils/community-choice'

// The Community Choice round page (F30–F36): what /funds/community-choice shows beyond a fund page.

// Every role, plus the Reviewer bonus: $500
export const CC_MAX_PER_PERSON = CC_ROLES.length * CC_ROLE_AMOUNT + CC_REVIEWER_AMOUNT

// The one place that decides whether a fund page is the round's.
export function isCommunityChoiceFund(fund: { username: string }) {
  return fund.username === CC_FUND_USERNAME
}

export type AllowanceWithProfile = FundAllowance & { profiles: MiniProfile | null }

// Every allowance in the fund, revoked ones included (their holders may already have given), with who holds it.
export async function getAllowancesWithProfiles(supabase: SupabaseClient, fundId: string) {
  const { data } = await supabase
    .from('fund_allowances')
    .select('*, profiles!fund_allowances_user_id_fkey(id, username, full_name, avatar_url, type)')
    .eq('fund_id', fundId)
    .order('created_at')
    .throwOnError()
  return (data ?? []) as unknown as AllowanceWithProfile[]
}

export type RoundReview = CommentAndProfileAndRxns & TargetEmbeds

// F37: the reviews that earned an unrevoked Reviewer bonus, newest bonus first. A review since removed, held, or
// on a hidden project drops out.
export async function getRoundReviews(supabase: SupabaseClient, allowances: FundAllowance[]) {
  const ids = orderBy(
    allowances.filter((a) => a.reason === 'reviewer' && !a.revoked_at),
    [(a) => a.created_at],
    ['desc']
  ).flatMap((a) => {
    const id = (a.details as { comment_id?: unknown } | null)?.comment_id
    return typeof id === 'string' ? [id] : []
  })
  if (ids.length === 0) return []
  // Chunked: a long .in() list overflows the request URL
  const parts = await Promise.all(
    chunk(uniq(ids), 100).map(async (part) => {
      const { data } = await supabase
        .from('comments')
        .select(
          `*, profiles!comments_commenter_fkey(*), ${TARGET_EMBEDS}, comment_rxns(reactor_id, reaction, profiles!comment_rxns_reactor_id_fkey(id, username, avatar_url, full_name))`
        )
        .in('id', part)
        .is('deleted_at', null)
        .is('held_at', null)
        .throwOnError()
      return (data ?? []) as unknown as RoundReview[]
    })
  )
  const byId = new Map(parts.flat().map((c) => [c.id, c]))
  const reviews = uniq(ids).flatMap((id) => {
    const c = byId.get(id)
    return c && isListed(c) ? [c] : []
  })
  return withCurrentMentionLabels(supabase, reviews)
}

export async function getMiniProfilesByIds(supabase: SupabaseClient, ids: string[]) {
  if (ids.length === 0) return []
  // Chunked: a long .in() list overflows the request URL
  const results = await Promise.all(
    chunk(uniq(ids), 100).map(async (part) => {
      const { data } = await supabase
        .from('profiles')
        .select('id, username, full_name, avatar_url, type')
        .in('id', part)
        .throwOnError()
      return (data ?? []) as MiniProfile[]
    })
  )
  return results.flat()
}

// A gift a participant directed from the fund: a donation, or an offer on a proposal that's still pending.
export type RoundGift = {
  id: string
  amount: number
  createdAt: string
  pending: boolean
  projectId: string
  actorId: string
}

// points: the givers' contributor scores summed (F32)
export type RoundProject = { project: FullProject; amount: number; givers: number; points: number }

export type RoundGiftRow = RoundGift & {
  actor: MiniProfile | undefined
  project: { title: string; slug: string; creator: string } | undefined
  ownProject: boolean
}

export type Participant = { profile: MiniProfile; roles: string[]; joinedAt: string }

export type CommunityChoiceRound = {
  // unrevoked allowances, reviewer bonuses included: what getClaimedTotal counts (F15)
  claimed: number
  given: number
  projects: RoundProject[]
  recentGifts: RoundGiftRow[]
  participants: Participant[]
}

// The fund's gifts that a participant directed (F31): its donations with an actor_id, and its pending offers
// with one. An accepted offer became a donation, which carries the same actor_id, so it counts once.
export function roundGifts(
  fundId: string,
  txns: TxnAndProject[],
  bids: BidAndProject[]
): RoundGift[] {
  const donations = txns.flatMap((txn) =>
    txn.from_id === fundId &&
    txn.to_id !== fundId &&
    txn.token === 'USD' &&
    txn.actor_id &&
    txn.project
      ? [
          {
            id: txn.id,
            amount: txn.amount,
            createdAt: txn.created_at,
            pending: false,
            projectId: txn.project,
            actorId: txn.actor_id,
          },
        ]
      : []
  )
  const offers = bids.flatMap((bid) =>
    bid.bidder === fundId && bid.status === 'pending' && bid.type === 'donate' && bid.actor_id
      ? [
          {
            id: bid.id,
            amount: bid.amount,
            createdAt: bid.created_at,
            pending: true,
            projectId: bid.project,
            actorId: bid.actor_id,
          },
        ]
      : []
  )
  return [...donations, ...offers]
}

// The labels shown for an allowance: its roles' names (details.roles holds role keys), or Reviewer.
function allowanceRoles(allowance: FundAllowance): string[] {
  if (allowance.reason === 'reviewer') return [CC_REVIEWER.name]
  const details = allowance.details as { roles?: unknown } | null
  const keys = Array.isArray(details?.roles) ? details.roles : []
  return keys.flatMap((key) => {
    if (typeof key !== 'string') return []
    return [CC_ROLES.find((role) => role.key === key)?.name ?? key]
  })
}

export function summarizeRound(args: {
  gifts: RoundGift[]
  allowances: AllowanceWithProfile[]
  // the projects the gifts went to, as FullProjects (hidden and draft ones are missing)
  projects: FullProject[]
  // the gifts' projects as the fund's txns and bids carry them, for projects missing above
  projectSummaries: Record<string, { title: string; slug: string; creator: string }>
  // givers whose allowances don't name them (an allowance deleted by hand)
  extraProfiles: MiniProfile[]
  recentLimit?: number
}): CommunityChoiceRound {
  const { gifts, allowances, projects, projectSummaries, extraProfiles, recentLimit = 20 } = args
  const live = allowances.filter((a) => !a.revoked_at)
  const claimed = live.reduce((sum, a) => sum + a.amount, 0)
  const given = gifts.reduce((sum, gift) => sum + gift.amount, 0)

  const profiles = new Map<string, MiniProfile>()
  for (const profile of extraProfiles) profiles.set(profile.id, profile)
  for (const a of allowances) if (a.profiles) profiles.set(a.user_id, a.profiles)

  // F32: a giver's contributor score is how many roles they claimed besides Member (the Reviewer
  // bonus doesn't count); a project's points are its distinct givers' scores summed
  const scores = new Map<string, number>()
  for (const a of live) {
    if (a.reason !== 'roles') continue
    const details = a.details as { roles?: unknown } | null
    const keys = Array.isArray(details?.roles) ? details.roles : []
    scores.set(a.user_id, keys.filter((key) => key !== 'member').length)
  }
  const byProject = new Map<string, { amount: number; givers: Set<string> }>()
  for (const gift of gifts) {
    const entry = byProject.get(gift.projectId) ?? { amount: 0, givers: new Set<string>() }
    entry.amount += gift.amount
    entry.givers.add(gift.actorId)
    byProject.set(gift.projectId, entry)
  }
  const ranked = orderBy(
    projects.flatMap((project) => {
      const entry = byProject.get(project.id)
      if (!entry) return []
      const points = sum([...entry.givers].map((id) => scores.get(id) ?? 0))
      return [{ project, amount: entry.amount, givers: entry.givers.size, points }]
    }),
    [(row) => row.points, (row) => row.amount, (row) => row.givers],
    ['desc', 'desc', 'desc']
  )

  // F33: newest first, flagged when someone gave to their own project
  const projectInfo = new Map<string, { title: string; slug: string; creator: string }>(
    Object.entries(projectSummaries)
  )
  for (const p of projects) projectInfo.set(p.id, p)
  const recentGifts = orderBy(gifts, [(gift) => gift.createdAt], ['desc'])
    .slice(0, recentLimit)
    .map((gift) => {
      const project = projectInfo.get(gift.projectId)
      return {
        ...gift,
        actor: profiles.get(gift.actorId),
        project,
        ownProject: project?.creator === gift.actorId,
      }
    })

  // F34: everyone with an unrevoked roles allowance, Reviewer added when they also hold that bonus
  const reviewers = new Set(live.filter((a) => a.reason === 'reviewer').map((a) => a.user_id))
  const participants = live.flatMap((a) =>
    a.reason === 'roles' && a.profiles
      ? [
          {
            profile: a.profiles,
            roles: [...allowanceRoles(a), ...(reviewers.has(a.user_id) ? [CC_REVIEWER.name] : [])],
            joinedAt: a.created_at,
          },
        ]
      : []
  )

  return { claimed, given, projects: ranked, recentGifts, participants }
}

// The givers a set of allowances doesn't cover, to look up separately.
export function giversWithoutAllowance(gifts: RoundGift[], allowances: AllowanceWithProfile[]) {
  const known = new Set(allowances.filter((a) => a.profiles).map((a) => a.user_id))
  return uniq(gifts.map((gift) => gift.actorId).filter((id) => !known.has(id)))
}

// The last day to give, as a person reads it: CC_END is noon UTC the day after, the end of that day
// anywhere on Earth (UTC-12).
export function lastGivingDay(end: Date) {
  return new Date(end.getTime() - 12 * 60 * 60 * 1000 - 1)
}

export function formatGivingDay(end: Date, month: 'long' | 'short' = 'long') {
  return lastGivingDay(end).toLocaleDateString('en-US', {
    month,
    day: 'numeric',
    timeZone: 'UTC',
  })
}

import { SupabaseClient } from '@supabase/supabase-js'
import { FullProject } from '@/db/project'
import { sendEmail, sendBatchEmail } from './email'
import { getAmountRaised } from './math'
import { formatMoney } from './formatting'
import { getUserEmail } from './email'
import { getSponsoredAmount } from './constants'
import { toPlaintext } from './tiptap-parsing'
import { aiRankingScore } from './karma'
import {
  closesAt,
  DIGEST_PROJECT_RULES,
  selectHighlyRatedStillRaising,
  selectNewProjects,
} from './digest-projects'
import { NOTABLE_COMMENT_RULES, notableCommentScore } from './notable-comments'
import { DIGEST_HIGHLIGHT_RULES, onePerProject, selectHighlights } from './digest-highlights'
import { isLikelyAiWritten } from './slop'

/* TODOs:
- [x] Pull out regrantor emails from Supabase
- [x] Sort by "great" score
- [x] Add comments section with regrantor comments and top emoji reactions
- [x] Pull out large donor emails from Supabase
- [x] Send out batch emails on batch endpoint
- [ ] Prettify email, rename
- [x] Simplify code & payload
*/

interface NotableComment {
  id: string
  content: any
  commenter: string
  project: string
  profiles?: { username?: string; full_name?: string }
  projects?: { title?: string; slug?: string }
  comment_rxns?: Array<{ reaction: string }>
  reactionCounts: Record<string, number>
  totalScore: number
  isRegrantor: boolean
}

interface NotableGrant {
  id: string
  amount: number
  // Bids are pledges to proposal-stage projects; donations are completed txns
  // to active projects. Both count as notable grants. A donor's grants to one
  // project in the week are combined; 'mixed' means some of each.
  kind: 'bid' | 'donation' | 'mixed'
  donorId: string
  projectId: string
  createdAt: string
  profiles?: { username?: string; full_name?: string }
  projects?: { title?: string; slug?: string }
  isRegrantor: boolean
}

interface WeekRange {
  weekStart: string
  weekEnd: string
}

// Constants
const NOTABLE_GRANT_THRESHOLD = 1000
const LARGE_DONOR_THRESHOLD = 1000

// Utility functions
const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const getDisplayName = (profile?: { full_name?: string; username?: string }): string =>
  profile?.full_name || profile?.username || 'Anonymous'

const formatWeekRange = (now: Date): WeekRange => {
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }

  return {
    weekStart: oneWeekAgo.toLocaleDateString('en-US', options),
    weekEnd: now.toLocaleDateString('en-US', options),
  }
}

const getOneWeekAgo = (now: Date): Date => new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

// The digest can be rebuilt as of a past moment (the /digest archive). Rows created after it are
// dropped; values with no history (karma, votes, reactions, names) are today's.
const isPast = (now: Date) => now.getTime() < Date.now() - 60 * 60 * 1000
const before = (now: Date) => (row: { created_at: string }) =>
  new Date(row.created_at).getTime() <= now.getTime()

// Supabase's PostgREST rejects an `.in(col, ids)` once the id list makes the
// request URL too long, returning a "Bad Request"
// error rather than the rows. Split large id lists into batches to avoid errors.
const IN_CHUNK_SIZE = 200

async function selectByIdsChunked<Row>(
  ids: string[],
  runChunk: (
    chunk: string[]
  ) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>
): Promise<Row[]> {
  const rows: Row[] = []
  for (let i = 0; i < ids.length; i += IN_CHUNK_SIZE) {
    const { data, error } = await runChunk(ids.slice(i, i + IN_CHUNK_SIZE))
    if (error) throw new Error(`weekly digest chunked query failed: ${error.message}`)
    if (data) rows.push(...data)
  }
  return rows
}

// Data fetching functions
export async function getRegrantorEmails(
  supabase: SupabaseClient,
  year?: number
): Promise<string[]> {
  const { data: regrantors } = await supabase
    .from('profiles')
    .select('id')
    .eq('regranter_status', true)
    .throwOnError()

  if (!regrantors?.length) return []

  const filteredRegrantors = year
    ? regrantors.filter((r) => getSponsoredAmount(r.id, year) > 0)
    : regrantors

  const emails = await Promise.all(filteredRegrantors.map((r) => getUserEmail(supabase, r.id)))

  return Array.from(new Set(emails.filter((email): email is string => email !== null)))
}

const PROJECT_FIELDS = `
  *,
  profiles!projects_creator_fkey(*),
  rounds(title, slug),
  causes(title, slug),
  project_ai_evals(score, created_at)
`

// Adds the votes, comments, bids and txns the cards and ranking need
async function hydrateProjects(
  supabase: SupabaseClient,
  projectsBase: any[],
  now: Date
): Promise<FullProject[]> {
  if (!projectsBase.length) return []
  const projectIds = projectsBase.map((p) => p.id)
  const [votes, comments, bids, txns] = await Promise.all([
    selectByIdsChunked(projectIds, (chunk) =>
      supabase.from('project_votes').select('project_id, magnitude').in('project_id', chunk)
    ),
    selectByIdsChunked(projectIds, (chunk) =>
      supabase.from('comments').select('project, id, created_at').in('project', chunk)
    ),
    selectByIdsChunked(projectIds, (chunk) =>
      supabase.from('bids').select('*').in('project', chunk)
    ),
    selectByIdsChunked(projectIds, (chunk) =>
      supabase.from('txns').select('*').in('project', chunk)
    ),
  ])
  const past = isPast(now)
  return projectsBase.map((project) => ({
    ...project,
    project_ai_evals: (project.project_ai_evals ?? []).filter(before(now)),
    project_votes: votes.filter((v) => v.project_id === project.id),
    comments: comments.filter((c) => c.project === project.id && before(now)(c)),
    bids: bids
      .filter((b) => b.project === project.id && before(now)(b))
      // A bid since accepted or declined was still pending back then
      .map((b) =>
        past && (b.status === 'accepted' || b.status === 'declined')
          ? { ...b, status: 'pending' }
          : b
      ),
    txns: txns.filter((t) => t.project === project.id && before(now)(t)),
    project_transfers: [],
    project_follows: [],
  }))
}

// In the past, a project funded or closed since was still a proposal if it hadn't yet closed
const asOfStage = (now: Date) => (p: any) =>
  isPast(now) && p.stage !== 'proposal' && (closesAt(p) ?? 0) > now.getTime()
    ? { ...p, stage: 'proposal' }
    : p

// Proposals rated 4-5 still short of their minimum, in their first week or the week before they close
export async function getHighlyRatedStillRaising(
  supabase: SupabaseClient,
  now = new Date()
): Promise<FullProject[]> {
  const past = isPast(now)
  // In the past, a project funded or closed since was still a proposal if it hadn't yet closed
  const { data } = await supabase
    .from('projects')
    .select(PROJECT_FIELDS)
    .in('stage', past ? ['proposal', 'active', 'not funded', 'complete'] : ['proposal'])
    .lte('created_at', now.toISOString())
    .throwOnError()
  const rated = (data ?? [])
    .map((p: any) => ({ ...p, project_ai_evals: (p.project_ai_evals ?? []).filter(before(now)) }))
    .filter(
      (p: any) =>
        (aiRankingScore(p.project_ai_evals) ?? 0) >= DIGEST_PROJECT_RULES.highlyRatedMinScore &&
        (!past || p.stage === 'proposal' || (closesAt(p) ?? 0) > now.getTime())
    )
    .map((p: any) => (past ? { ...p, stage: 'proposal' } : p))
  return selectHighlyRatedStillRaising(await hydrateProjects(supabase, rated, now), now.getTime())
}

// The week's new projects, ranked by karma plus the AI head start
export async function getNewProjectsLastWeek(
  supabase: SupabaseClient,
  excludeIds = new Set<string>(),
  now = new Date()
): Promise<FullProject[]> {
  const { data } = await supabase
    .from('projects')
    .select(PROJECT_FIELDS)
    .neq('stage', 'hidden')
    .neq('stage', 'draft')
    .gte('created_at', getOneWeekAgo(now).toISOString())
    .lte('created_at', now.toISOString())
    .throwOnError()
  return selectNewProjects(
    await hydrateProjects(supabase, (data ?? []).map(asOfStage(now)), now),
    now.getTime(),
    excludeIds
  )
}

async function countNewProjectsLastWeek(supabase: SupabaseClient, now: Date): Promise<number> {
  // Counted as the homepage shows them: AI-written ones are left out
  const { data } = await supabase
    .from('projects')
    .select('id, ai_fraction')
    .not('stage', 'in', '("hidden","draft")')
    .gte('created_at', getOneWeekAgo(now).toISOString())
    .lte('created_at', now.toISOString())
    .throwOnError()
  return (data ?? []).filter((p) => !isLikelyAiWritten(p.ai_fraction)).length
}

async function getProjectsByIds(
  supabase: SupabaseClient,
  ids: string[],
  now: Date
): Promise<FullProject[]> {
  if (!ids.length) return []
  const { data } = await supabase
    .from('projects')
    .select(PROJECT_FIELDS)
    .in('id', ids)
    .throwOnError()
  return hydrateProjects(supabase, (data ?? []).map(asOfStage(now)), now)
}

export async function getNotableCommentsLastWeek(
  supabase: SupabaseClient,
  limit = NOTABLE_COMMENT_RULES.limit,
  now = new Date()
): Promise<NotableComment[]> {
  return (await getCommentsLastWeek(supabase, now)).notable.slice(0, limit)
}

// The week's live project comments: how many, and the notable ones (C36), best first
async function getCommentsLastWeek(
  supabase: SupabaseClient,
  now: Date
): Promise<{ total: number; notable: NotableComment[] }> {
  const oneWeekAgo = getOneWeekAgo(now)

  const [{ data: regrantors }, { data: comments }] = await Promise.all([
    supabase.from('profiles').select('id').eq('regranter_status', true).throwOnError(),
    supabase
      .from('comments')
      .select(
        `
      *,
      profiles!comments_commenter_fkey(id, username, full_name, avatar_url, karma),
      projects(id, title, slug, stage),
      comment_rxns(reactor_id, reaction, txn_id)
    `
      )
      .gte('created_at', oneWeekAgo.toISOString())
      .lte('created_at', now.toISOString())
      .not('project', 'is', null) // the digest is about project comments
      .is('deleted_at', null)
      .is('held_at', null)
      .eq('collapsed', false) // collapsed comments (C48) aren't digest material
      .order('created_at', { ascending: false })
      .throwOnError(),
  ])

  // An embedded filter can't drop the parent row, so comments on hidden projects are dropped here
  const live = (comments ?? []).filter((c) => c.projects && c.projects.stage !== 'hidden')
  if (!live.length) return { total: 0, notable: [] }

  const reactorIds = Array.from(
    new Set(live.flatMap((c) => (c.comment_rxns ?? []).map((r: any) => r.reactor_id as string)))
  )
  const reactors = await selectByIdsChunked<{ id: string; karma: number }>(reactorIds, (chunk) =>
    supabase.from('profiles').select('id, karma').in('id', chunk)
  )
  const karmaById = new Map(reactors.map((r) => [r.id, r.karma]))
  const regrantorIds = new Set(regrantors?.map((r) => r.id) || [])

  const scored = live.flatMap((comment) => {
    const reactions = comment.comment_rxns || []
    const totalScore = notableCommentScore({
      commenter: comment.commenter,
      commenterKarma: comment.profiles?.karma ?? 0,
      replyingTo: comment.replying_to,
      specialType: comment.special_type,
      textLength: toPlaintext(comment.content).trim().length,
      reactions: reactions.map((r: any) => ({
        reactorId: r.reactor_id,
        reactorKarma: karmaById.get(r.reactor_id) ?? 0,
        reaction: r.reaction,
        tipped: !!r.txn_id,
      })),
    })
    if (totalScore === null) return []
    const reactionCounts: Record<string, number> = {}
    reactions.forEach((rxn: any) => {
      reactionCounts[rxn.reaction] = (reactionCounts[rxn.reaction] || 0) + 1
    })
    return [
      { ...comment, reactionCounts, totalScore, isRegrantor: regrantorIds.has(comment.commenter) },
    ]
  })

  return { total: live.length, notable: scored.sort((a, b) => b.totalScore - a.totalScore) }
}

const isNotableGrant = (grant: NotableGrant) =>
  grant.isRegrantor || grant.amount >= NOTABLE_GRANT_THRESHOLD

export async function getNotableGrantsLastWeek(
  supabase: SupabaseClient,
  limit = 15,
  now = new Date()
): Promise<NotableGrant[]> {
  return (await getGrantsLastWeek(supabase, now)).filter(isNotableGrant).slice(0, limit)
}

// Every donor's money for each project this week, offers and donations combined, largest first
async function getGrantsLastWeek(supabase: SupabaseClient, now: Date): Promise<NotableGrant[]> {
  const oneWeekAgo = getOneWeekAgo(now)

  const [{ data: regrantors }, { data: bids }, { data: donations }] = await Promise.all([
    supabase.from('profiles').select('id').eq('regranter_status', true).throwOnError(),
    supabase
      .from('bids')
      .select(
        `
      id, amount, bidder, project, created_at, status,
      profiles!bids_bidder_fkey(id, username, full_name, avatar_url),
      projects(id, title, slug, stage)
    `
      )
      .neq('status', 'deleted')
      .gte('created_at', oneWeekAgo.toISOString())
      .lte('created_at', now.toISOString())
      .not('project', 'is', null) // the digest is about project comments
      .neq('projects.stage', 'hidden')
      .order('created_at', { ascending: false })
      .throwOnError(),
    // Donations to active projects don't create bids; they land directly in txns
    supabase
      .from('txns')
      .select(
        `
      id, amount, from_id, project, created_at,
      profiles!txns_from_id_fkey(id, username, full_name, avatar_url),
      projects(id, title, slug, stage)
    `
      )
      .eq('type', 'project donation')
      .eq('token', 'USD')
      .not('project', 'is', null)
      .not('from_id', 'is', null)
      .gte('created_at', oneWeekAgo.toISOString())
      .lte('created_at', now.toISOString())
      .not('project', 'is', null) // the digest is about project comments
      .neq('projects.stage', 'hidden')
      .order('created_at', { ascending: false })
      .throwOnError(),
  ])

  const regrantorIds = new Set(regrantors?.map((r) => r.id) || [])

  // When a proposal activates, each pending bid is marked accepted and a
  // matching txn is inserted (see activate_grant). That txn carries no link
  // back to its bid, so match on (bidder, project, amount) against accepted
  // bids for these projects, and drop matched donations. Each grant is then
  // announced exactly once, in the week the money was committed.
  const donationProjectIds = Array.from(
    new Set((donations ?? []).map((txn: any) => txn.project as string))
  )
  const acceptedBids = await selectByIdsChunked<{
    bidder: string
    project: string
    amount: number
    created_at: string
  }>(donationProjectIds, (chunk) =>
    supabase
      .from('bids')
      .select('bidder, project, amount, created_at')
      .in('project', chunk)
      .eq('status', 'accepted')
  )
  // Match over each project's whole donation history, oldest first: a bid converted in an
  // earlier week must not claim a later, unrelated donation of the same amount.
  const allDonations = await selectByIdsChunked<{
    id: string
    from_id: string
    project: string
    amount: number
    created_at: string
  }>(donationProjectIds, (chunk) =>
    supabase
      .from('txns')
      .select('id, from_id, project, amount, created_at')
      .in('project', chunk)
      .eq('type', 'project donation')
      .eq('token', 'USD')
  )
  const unmatchedBids = [...acceptedBids]
  const convertedTxnIds = new Set<string>()
  for (const txn of allDonations.sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const idx = unmatchedBids.findIndex(
      (bid) =>
        bid.bidder === txn.from_id &&
        bid.project === txn.project &&
        bid.amount === txn.amount &&
        bid.created_at <= txn.created_at
    )
    if (idx === -1) continue
    unmatchedBids.splice(idx, 1)
    convertedTxnIds.add(txn.id)
  }
  const isConvertedBid = (txn: any) => convertedTxnIds.has(txn.id)

  const grants: NotableGrant[] = [
    ...(bids ?? []).map((bid: any) => ({
      id: bid.id,
      amount: bid.amount,
      // An accepted bid has already turned into a donation; say so (unless that's still ahead)
      kind: (bid.status === 'accepted' && !isPast(now)
        ? 'donation'
        : 'bid') as NotableGrant['kind'],
      createdAt: bid.created_at,
      donorId: bid.bidder,
      projectId: bid.project,
      profiles: bid.profiles ?? undefined,
      projects: bid.projects ?? undefined,
      isRegrantor: regrantorIds.has(bid.bidder),
    })),
    ...(donations ?? [])
      .filter((txn: any) => !isConvertedBid(txn))
      .map((txn: any) => ({
        id: txn.id,
        amount: txn.amount,
        kind: 'donation' as const,
        createdAt: txn.created_at,
        donorId: txn.from_id,
        projectId: txn.project,
        profiles: txn.profiles ?? undefined,
        projects: txn.projects ?? undefined,
        isRegrantor: regrantorIds.has(txn.from_id),
      })),
  ]

  // One line per donor and project, with the week's total
  const combined = new Map<string, NotableGrant>()
  for (const grant of grants) {
    const key = `${grant.donorId}:${grant.projectId}`
    const prev = combined.get(key)
    combined.set(
      key,
      prev
        ? {
            ...prev,
            amount: prev.amount + grant.amount,
            kind: prev.kind === grant.kind ? prev.kind : 'mixed',
            createdAt: prev.createdAt > grant.createdAt ? prev.createdAt : grant.createdAt,
          }
        : grant
    )
  }

  return Array.from(combined.values()).sort((a, b) => b.amount - a.amount)
}

export async function getLargeDonorsEmails(
  supabase: SupabaseClient,
  minAmount = LARGE_DONOR_THRESHOLD
): Promise<string[]> {
  const { data: txns } = await supabase
    .from('txns')
    .select('*')
    .eq('token', 'USD')
    .eq('type', 'deposit')
    .throwOnError()

  if (!txns?.length) return []

  const donatedByUserId: Record<string, number> = {}
  txns.forEach((txn) => {
    donatedByUserId[txn.to_id] = (donatedByUserId[txn.to_id] || 0) + txn.amount
  })

  const largeDonorIds = Object.entries(donatedByUserId)
    .filter(([_, amount]) => amount >= minAmount)
    .map(([userId]) => userId)

  if (!largeDonorIds.length) return []

  const profiles = await selectByIdsChunked<{ id: string }>(largeDonorIds, (chunk) =>
    supabase.from('profiles').select('id').in('id', chunk).eq('regranter_status', false)
  )

  if (!profiles.length) return []

  const emails = await Promise.all(profiles.map((p) => getUserEmail(supabase, p.id)))
  return Array.from(new Set(emails.filter((email): email is string => email !== null)))
}

// Everyone active enough on Manifund to want the digest, beyond donors and regrantors
const DIGEST_MIN_KARMA = 50

export async function getHighKarmaEmails(
  supabase: SupabaseClient,
  minKarma = DIGEST_MIN_KARMA
): Promise<string[]> {
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id')
    .gte('karma', minKarma)
    .throwOnError()
  const users = await selectByIdsChunked<{ email: string | null }>(
    (profiles ?? []).map((p) => p.id),
    (chunk) => supabase.from('users').select('email').in('id', chunk)
  )
  return users.map((u) => u.email).filter((email): email is string => email !== null)
}

// Content generation functions
// The email is tables and inline styles so mail clients keep the layout; one column, at most 560px.
const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif`
const C = {
  ink: '#1c1917',
  body: '#44403c',
  muted: '#78716c',
  faint: '#a8a29e',
  rule: '#e7e5e4',
  track: '#f5f5f4',
  accent: '#ea580c',
  quote: '#fdba74',
}
const SITE = 'https://manifund.org'
// The site's wordmark font; mail clients that ignore web fonts (Gmail) fall back to a slab serif
const LOGO_FONT = `'Josefin Slab', Rockwell, 'Roboto Slab', Georgia, serif`
const projectUrl = (slug?: string) => `${SITE}/projects/${escapeHtml(slug ?? '')}`
const dollars = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const link = (href: string, text: string, style = '') =>
  `<a href="${href}" style="color:${C.ink};text-decoration:none;${style}">${text}</a>`

const COMMENT_PREVIEW_CHARS = 280
const SHORT_COMMENT_PREVIEW_CHARS = 200

// Cut at a word boundary so previews don't end mid-word
const previewText = (raw: string, max = COMMENT_PREVIEW_CHARS) => {
  // Paragraphs come through as blank-line breaks; keep at most one blank line
  const text = raw.trim().replace(/\n{3,}/g, '\n\n')
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'))
  const words = cut.slice(0, lastSpace > 0 ? lastSpace : cut.length)
  return words.replace(/[\s,;:.\-–—]+$/, '') + '…'
}

const commentUrl = (comment: NotableComment) =>
  `${SITE}/projects/${comment.projects?.slug || ''}?tab=comments#${comment.id}`

const regrantorMark = (isRegrantor: boolean) =>
  isRegrantor ? ` <span title="Regrantor" style="color:${C.accent};">&#9733;</span>` : ''

const reactionsText = (comment: NotableComment) =>
  Object.entries(comment.reactionCounts)
    .map(([emoji, count]) => `${emoji}${count > 1 ? count : ''}`)
    .join(' ')

const GRANT_VERBS: Record<NotableGrant['kind'], string> = {
  donation: 'donated',
  bid: 'offered',
  mixed: 'offered and donated',
}

const raisedText = (p: FullProject) => {
  const raised = getAmountRaised(p, p.bids, p.txns)
  return p.stage === 'proposal'
    ? `${formatMoney(raised)} of ${formatMoney(p.funding_goal)}`
    : `${formatMoney(raised)} raised`
}

const closeDate = (p: FullProject) => {
  const close = closesAt(p)
  return close
    ? new Date(close).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'America/Los_Angeles',
      })
    : null
}

const sectionHeading = (title: string) => `
  <tr><td style="padding:36px 0 0;">
    <div style="font-size:13px;font-weight:600;color:${C.ink};padding-bottom:8px;border-bottom:1px solid ${C.ink};">${title}</div>
  </td></tr>`

const progressBar = (p: FullProject) => {
  if (p.stage !== 'proposal' && p.stage !== 'active') return ''
  const raised = getAmountRaised(p, p.bids, p.txns)
  const goal = p.funding_goal
  const pct = goal > 0 ? Math.min((raised / goal) * 100, 100) : 0
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;"><tr>
      <td style="height:4px;line-height:4px;font-size:0;background:${C.track};border-radius:2px;">
        <div style="height:4px;width:${pct > 0 ? Math.max(pct, 1.5) : 0}%;background:${C.accent};border-radius:2px;"></div>
      </td>
    </tr></table>`
}

// The creator's profile picture, or their initial on a pale orange circle
const avatar = (p: FullProject) => {
  const name = getDisplayName(p.profiles)
  const url = p.profiles?.avatar_url
  return url
    ? `<img src="${escapeHtml(url)}" width="20" height="20" alt="" style="display:inline-block;width:20px;height:20px;border-radius:10px;vertical-align:middle;object-fit:cover;" />`
    : `<span style="display:inline-block;width:20px;height:20px;border-radius:10px;background:#ffedd5;color:${C.accent};font-size:11px;font-weight:600;line-height:20px;text-align:center;vertical-align:middle;">${escapeHtml(name.charAt(0).toUpperCase())}</span>`
}

const generateHighlight = (h: Highlight): string => {
  const p = h.project
  const url = projectUrl(p.slug)
  const shown = h.grants.slice(0, 3)
  const rest = h.grants.slice(3)
  const grantLine = shown.length
    ? `<div style="margin:10px 0 0;font-size:14px;line-height:1.5;color:${C.body};">${shown
        .map(
          (g) =>
            `<strong style="color:${C.ink};font-weight:600;">${dollars(g.amount)}</strong> from ${escapeHtml(getDisplayName(g.profiles))}${regrantorMark(g.isRegrantor)}`
        )
        .join(', ')}${
        rest.length
          ? `, and ${dollars(rest.reduce((sum, g) => sum + g.amount, 0))} from ${rest.length} more`
          : ''
      }</div>`
    : ''
  const c = h.comment
  const quote = c
    ? `<div style="margin:12px 0 0;padding:0 0 0 12px;border-left:2px solid ${C.quote};font-size:14px;line-height:1.5;color:${C.body};">
        <span style="color:${C.ink};font-weight:600;">${escapeHtml(getDisplayName(c.profiles))}</span>${regrantorMark(c.isRegrantor)}:
        ${escapeHtml(previewText(toPlaintext(c.content))).replace(/\n+/g, ' ')}
        <a href="${escapeHtml(commentUrl(c))}" style="color:${C.accent};text-decoration:none;white-space:nowrap;">Read&nbsp;more</a>
      </div>`
    : ''
  return `
  <tr><td style="padding:18px 0 36px;border-bottom:1px solid ${C.rule};">
    ${link(url, escapeHtml(p.title), `display:block;font-size:17px;font-weight:600;line-height:1.3;color:${C.accent};`)}
    <div style="margin:6px 0 0;font-size:13px;line-height:20px;color:${C.muted};">${avatar(p)}&nbsp;&nbsp;<span style="vertical-align:middle;">${escapeHtml(getDisplayName(p.profiles))}, ${raisedText(p)}</span></div>
    ${progressBar(p)}
    ${grantLine}
    ${quote}
  </td></tr>`
}

const generateGrantRow = (g: NotableGrant): string => `
  <tr>
    <td valign="top" align="right" style="padding:7px 12px 7px 0;width:76px;font-size:14px;font-weight:600;color:${C.ink};white-space:nowrap;">${dollars(g.amount)}</td>
    <td valign="top" style="padding:7px 0;font-size:14px;line-height:1.45;color:${C.body};border-bottom:1px solid ${C.track};">
      ${escapeHtml(getDisplayName(g.profiles))}${regrantorMark(g.isRegrantor)} ${GRANT_VERBS[g.kind]} to
      ${link(projectUrl(g.projects?.slug), escapeHtml(g.projects?.title || 'a project'), 'font-weight:500;')}
    </td>
  </tr>`

const generateCommentRow = (c: NotableComment): string => {
  const reactions = reactionsText(c)
  return `
  <tr><td style="padding:12px 0;border-bottom:1px solid ${C.track};">
    <div style="font-size:13px;color:${C.muted};">
      <span style="color:${C.ink};font-weight:600;">${escapeHtml(getDisplayName(c.profiles))}</span>${regrantorMark(c.isRegrantor)}
      on ${link(projectUrl(c.projects?.slug), escapeHtml(c.projects?.title || 'a project'), 'font-weight:500;')}
    </div>
    <div style="margin:4px 0 0;font-size:14px;line-height:1.5;color:${C.body};">
      ${escapeHtml(previewText(toPlaintext(c.content), SHORT_COMMENT_PREVIEW_CHARS)).replace(/\n+/g, ' ')}
      <a href="${escapeHtml(commentUrl(c))}" style="color:${C.accent};text-decoration:none;white-space:nowrap;">Read&nbsp;more</a>
    </div>
    ${reactions ? `<div style="margin:4px 0 0;font-size:12px;color:${C.faint};">${reactions}</div>` : ''}
  </td></tr>`
}

const generateListedProject = (item: ListedProject): string => {
  const p = item.project
  const close = closeDate(p)
  const when = item.closing && close ? `closes ${close}` : 'new'
  return `
  <tr><td style="padding:10px 0;border-bottom:1px solid ${C.track};">
    ${link(projectUrl(p.slug), escapeHtml(p.title), 'font-size:15px;font-weight:500;line-height:1.35;')}
    <div style="margin:2px 0 0;font-size:13px;color:${C.muted};">${escapeHtml(getDisplayName(p.profiles))}, ${raisedText(p)}, ${when}</div>
  </td></tr>`
}

const summaryHeadline = (s: DigestStats) =>
  s.given > 0
    ? `${dollars(s.given)} given to ${s.fundedProjects} project${s.fundedProjects === 1 ? '' : 's'}`
    : 'A quiet week for giving'

const summaryDetail = (s: DigestStats) => {
  const parts = [
    s.given > 0 ? `by ${s.donors} donor${s.donors === 1 ? '' : 's'}` : null,
    `${s.newProjects} new proposal${s.newProjects === 1 ? '' : 's'}`,
    `${s.comments} comment${s.comments === 1 ? '' : 's'}`,
  ].filter(Boolean) as string[]
  return s.given > 0
    ? `${parts[0]}, plus ${parts[1]} and ${parts[2]}.`
    : `${parts[0]} and ${parts[1]}.`
}

const rows = (title: string, items: string[]) =>
  items.length
    ? `${sectionHeading(title)}<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items.join('')}</table></td></tr>`
    : ''

export function generateHtmlDigest(d: DigestContent): string {
  const { weekStart, weekEnd } = formatWeekRange(d.now)
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Manifund weekly digest</title>
  <link href="https://fonts.googleapis.com/css2?family=Josefin+Slab:wght@700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#ffffff;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
    <tr><td align="center" style="padding:28px 16px 40px;font-family:${FONT};">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};">
        <tr><td>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="font-family:${LOGO_FONT};font-size:24px;font-weight:700;line-height:40px;color:${C.accent};">${link(
              SITE,
              `<img src="${SITE}/Manifox.png" width="40" height="40" alt="" style="display:inline-block;width:40px;height:40px;margin:0 4px 0 0;vertical-align:middle;border:0;" /><span style="display:inline-block;vertical-align:middle;padding-top:4px;">Manifund</span>`,
              `color:${C.accent};font-family:${LOGO_FONT};`
            )}</td>
            <td align="right" style="font-size:13px;color:${C.muted};">${weekStart.replace(/, \d{4}$/, '')} to ${weekEnd}</td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:28px 0 0;">
          <div style="font-size:28px;line-height:1.15;font-weight:700;letter-spacing:-0.02em;color:${C.ink};">${summaryHeadline(d.stats)}</div>
          <div style="margin:8px 0 0;font-size:15px;line-height:1.5;color:${C.body};">${summaryDetail(d.stats)}</div>
        </td></tr>
        ${d.highlights.length ? `${sectionHeading('Highlights')}${d.highlights.map(generateHighlight).join('')}` : ''}
        ${rows('More grants', d.moreGrants.map(generateGrantRow))}
        ${rows('From the comments', d.moreComments.map(generateCommentRow))}
        ${rows('New and closing soon', d.newAndClosing.map(generateListedProject))}
        <tr><td style="padding:36px 0 0;font-size:13px;line-height:1.6;color:${C.muted};">
          <a href="${SITE}/projects" style="color:${C.ink};">Browse all projects</a> &nbsp;
          <a href="${SITE}/digest" style="color:${C.ink};">Past digests</a> &nbsp;
          <a href="{{{ pm:unsubscribe }}}" style="color:${C.muted};">Unsubscribe</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export function generatePlaintextDigest(d: DigestContent): string {
  const { weekStart, weekEnd } = formatWeekRange(d.now)
  const out: string[] = [
    `Manifund weekly digest, ${weekStart} to ${weekEnd}`,
    '',
    `${summaryHeadline(d.stats)}, ${summaryDetail(d.stats)}`,
  ]
  const section = (title: string, lines: string[]) => {
    if (lines.length) out.push('', `${title}:`, '', ...lines)
  }
  const star = (r: boolean) => (r ? ' ⭐️' : '')
  section(
    'Highlights',
    d.highlights.map((h) => {
      const p = h.project
      const lines = [`- ${p.title} (${raisedText(p)}) ${SITE}/projects/${p.slug}`]
      if (h.grants.length)
        lines.push(
          `  ${h.grants.map((g) => `${dollars(g.amount)} from ${getDisplayName(g.profiles)}${star(g.isRegrantor)}`).join(', ')}`
        )
      if (h.comment)
        lines.push(
          `  ${getDisplayName(h.comment.profiles)}: ${previewText(toPlaintext(h.comment.content)).replace(/\n+/g, ' ')}`
        )
      return lines.join('\n')
    })
  )
  section(
    'More grants',
    d.moreGrants.map(
      (g) =>
        `- ${getDisplayName(g.profiles)}${star(g.isRegrantor)} ${GRANT_VERBS[g.kind]} ${dollars(g.amount)} to ${g.projects?.title || 'a project'}`
    )
  )
  section(
    'From the comments',
    d.moreComments.map(
      (c) =>
        `- ${getDisplayName(c.profiles)}${star(c.isRegrantor)} on "${c.projects?.title || 'a project'}": ${previewText(toPlaintext(c.content), SHORT_COMMENT_PREVIEW_CHARS).replace(/\n+/g, ' ')} ${commentUrl(c)}`
    )
  )
  section(
    'New and closing soon',
    d.newAndClosing.map(
      ({ project: p, closing }) =>
        `- ${p.title}, by ${getDisplayName(p.profiles)} (${raisedText(p)}${closing && closeDate(p) ? `, closes ${closeDate(p)}` : ''}) ${SITE}/projects/${p.slug}`
    )
  )
  out.push('', `Past digests: ${SITE}/digest`)
  return out.join('\n') + '\n'
}

type Highlight = { project: FullProject; grants: NotableGrant[]; comment: NotableComment | null }
type ListedProject = { project: FullProject; closing: boolean }
type DigestStats = {
  given: number
  donors: number
  fundedProjects: number
  newProjects: number
  comments: number
}
export type DigestContent = {
  now: Date
  stats: DigestStats
  highlights: Highlight[]
  moreGrants: NotableGrant[]
  moreComments: NotableComment[]
  newAndClosing: ListedProject[]
}

// Everything the digest says, as of `now` (P10, P23, C36)
export async function getDigestContent(
  supabase: SupabaseClient,
  now = new Date()
): Promise<DigestContent> {
  const [grants, comments, featured, newCount] = await Promise.all([
    getGrantsLastWeek(supabase, now),
    getCommentsLastWeek(supabase, now),
    getHighlyRatedStillRaising(supabase, now),
    countNewProjectsLastWeek(supabase, now),
  ])
  // Very short comments ("lfg!") count toward a highlight but aren't quoted
  const quotable = comments.notable.filter(
    (c) => toPlaintext(c.content).trim().length >= DIGEST_HIGHLIGHT_RULES.minQuoteLength
  )
  const highlightIds = selectHighlights(
    grants,
    comments.notable.map((c) => ({ projectId: c.project, totalScore: c.totalScore }))
  )
  const highlighted = new Set(highlightIds)
  const [highlightProjects, newProjects] = await Promise.all([
    getProjectsByIds(supabase, highlightIds, now),
    getNewProjectsLastWeek(supabase, new Set([...highlightIds, ...featured.map((p) => p.id)]), now),
  ])
  const byId = new Map(highlightProjects.map((p) => [p.id, p]))
  const highlights = highlightIds.flatMap((id) => {
    const project = byId.get(id)
    if (!project) return []
    return [
      {
        project,
        grants: grants.filter((g) => g.projectId === id),
        comment: quotable.find((c) => c.project === id) ?? null,
      },
    ]
  })
  return {
    now,
    stats: {
      given: grants.reduce((sum, g) => sum + g.amount, 0),
      donors: new Set(grants.map((g) => g.donorId)).size,
      fundedProjects: new Set(grants.map((g) => g.projectId)).size,
      newProjects: newCount,
      comments: comments.total,
    },
    highlights,
    moreGrants: grants
      .filter((g) => isNotableGrant(g) && !highlighted.has(g.projectId))
      .slice(0, DIGEST_HIGHLIGHT_RULES.moreGrantsLimit),
    moreComments: onePerProject(
      quotable.filter((c) => !highlighted.has(c.project)),
      (c) => c.project,
      DIGEST_HIGHLIGHT_RULES.moreCommentsLimit
    ),
    newAndClosing: [
      ...featured
        .filter((p) => !highlighted.has(p.id))
        .map((project) => ({ project, closing: true })),
      ...newProjects.map((project) => ({ project, closing: false })),
    ],
  }
}

export const DIGEST_FROM = 'Manifund Digest <digest@manifund.org>'

export type BuiltDigest = {
  subject: string
  htmlBody: string
  textBody: string
  counts: { highlights: number; grants: number; comments: number; projects: number }
}

// The digest as it would be sent at `now` (default: right now)
export async function buildWeeklyDigest(
  supabase: SupabaseClient,
  now = new Date()
): Promise<BuiltDigest> {
  const content = await getDigestContent(supabase, now)
  const { weekStart } = formatWeekRange(now)
  return {
    subject: `Manifund: Weekly Digest, from ${weekStart}`,
    htmlBody: generateHtmlDigest(content),
    textBody: generatePlaintextDigest(content),
    counts: {
      highlights: content.highlights.length,
      grants: content.moreGrants.length,
      comments: content.moreComments.length,
      projects: content.newAndClosing.length,
    },
  }
}

// Main function
export async function sendWeeklyDigest(supabase: SupabaseClient): Promise<void> {
  console.log('Starting weekly digest generation...')

  const { subject, htmlBody, textBody, counts } = await buildWeeklyDigest(supabase)

  console.log(
    `Found ${counts.highlights} highlights, ${counts.grants} more grants, ${counts.comments} more comments, ${counts.projects} new or closing projects`
  )

  // Karma 50+, $1,000+ deposited, or a regrantor (N8)
  const recipients = [
    ...(await getHighKarmaEmails(supabase)),
    ...(await getLargeDonorsEmails(supabase)),
    ...(await getRegrantorEmails(supabase)),
  ]
  const uniqueRecipients = new Set(recipients.map((email) => email.toLowerCase()))

  const batchEmails = Array.from(uniqueRecipients).map((email) => ({
    toEmail: email,
    subject,
    htmlBody,
    textBody,
    fromEmail: DIGEST_FROM,
    messageStream: 'broadcast' as const,
  }))

  // Postmark takes at most 500 messages per batch call
  for (let i = 0; i < batchEmails.length; i += 500) {
    try {
      await sendBatchEmail(batchEmails.slice(i, i + 500))
    } catch (error) {
      console.error('Failed to send weekly digest batch:', error)
    }
  }
  console.log(`Weekly digest sent to ${batchEmails.length} recipients via batch API`)
}

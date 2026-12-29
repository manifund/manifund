// No 'server-only' marker: Pages Router API routes (create-project, place-bid...) import this.
// It only works with the service-role key, which the browser never has.
import { createAdminClient } from '@/db/supabase-admin'
import { nextUpdateDue, needsAdminFollowUp } from '@/utils/update-schedule'
import { UNCLAIMED_USERNAME } from '@/utils/org-pledge'

// Progress-update accountability (docs/product/projects/README.md, P24-P31): the admin
// follow-up queue, the "report overdue" mark and what it blocks, and which updates an admin
// has read.

const UPDATE_TYPES = ['progress update', 'final report'] as const

export const REPORT_OVERDUE_MESSAGE =
  'One of your projects has an overdue progress report, so this is paused until you post an update on it. Questions: hi@manifund.org.'

// P30: while any of a person's projects has an overdue report, they can't withdraw or start
// new projects.
export async function hasOverdueReport(userId: string) {
  const { count } = await createAdminClient()
    .from('projects')
    .select('id', { count: 'exact', head: true })
    .eq('creator', userId)
    .not('report_overdue_at', 'is', null)
    .throwOnError()
  return (count ?? 0) > 0
}

// The same, with the projects to post on (for the blocked pages' notice).
export async function overdueProjectsOf(userId: string) {
  const { data } = await createAdminClient()
    .from('projects')
    .select('title, slug')
    .eq('creator', userId)
    .not('report_overdue_at', 'is', null)
    .throwOnError()
  return data ?? []
}

// P30: an overdue project takes no donations.
export async function isReportOverdue(projectId: string) {
  const { data } = await createAdminClient()
    .from('projects')
    .select('report_overdue_at')
    .eq('id', projectId)
    .maybeSingle()
    .throwOnError()
  return !!data?.report_overdue_at
}

// P31: posting an update (or a final report) clears the mark and the follow-up, and puts the
// update in the admins' reading queue (admin_seen_at stays null).
export async function afterUpdatePosted(projectId: string) {
  await createAdminClient()
    .from('projects')
    .update({ report_overdue_at: null, update_followup_at: null })
    .eq('id', projectId)
    .throwOnError()
}

// P32: an admin reacting to or replying to an update counts as reading it.
export async function markUpdateSeen(commentId: string, adminId: string) {
  await createAdminClient()
    .from('comments')
    .update({ admin_seen_at: new Date().toISOString(), admin_seen_by: adminId })
    .eq('id', commentId)
    .in('special_type', [...UPDATE_TYPES])
    .is('admin_seen_at', null)
    .throwOnError()
}

export type OverdueProject = {
  id: string
  title: string
  slug: string
  creator: { id: string; username: string; full_name: string }
  due: Date
  updateIntervalMonths: number
  remindersSent: number
  followedUpAt: string | null
  reportOverdueAt: string | null
  signatoryEmail: string | null
  creatorEmail: string | null
  // From the grant agreement: 'individual', or the organization's entity class (us_501c3...).
  recipientKind: string | null
  // Money given to the project (USD donations to its creator), as on its funding card.
  amountRaised: number
  // Hidden from the public: its creator can't post on it until it's unhidden.
  hidden: boolean
}

// P27: the admins' follow-up queue. Active projects whose required update is two weeks past due
// (after the last reminder), plus every project already marked overdue. Also funded projects
// that were hidden without a final report: they still owe updates (hiding an approved project
// was allowed until P7 changed in November 2026).
export async function listOverdueProjects(now = new Date()): Promise<OverdueProject[]> {
  const admin = createAdminClient()
  const { data: projects } = await admin
    .from('projects')
    .select(
      'id, title, slug, stage, created_at, update_interval_months, updates_optional, update_followup_at, report_overdue_at, profiles!projects_creator_fkey(id, username, full_name), comments(created_at, special_type), grant_agreements(approved_at, recipient_type, recipient_entity_class)'
    )
    .or('stage.eq.active,and(stage.eq.hidden,approved.eq.true)')
    .throwOnError()

  const rows = (projects ?? []).flatMap((p) => {
    // A final report closes the project; a hidden one may have been closed before it was hidden.
    if (p.comments.some((c) => c.special_type === 'final report')) return []
    // O22: an org's placeholder owes no updates; Manifund pays the org itself.
    if (p.profiles?.username === UNCLAIMED_USERNAME) return []
    const lastUpdateAt =
      p.comments
        .filter((c) => c.special_type === 'progress update')
        .map((c) => c.created_at)
        .sort()
        .at(-1) ?? null
    const agreement = [p.grant_agreements].flat()[0]
    const due = nextUpdateDue({
      intervalMonths: p.update_interval_months,
      lastUpdateAt,
      approvedAt: agreement?.approved_at ?? null,
      createdAt: p.created_at,
    })
    const listed =
      !!p.report_overdue_at || needsAdminFollowUp({ due, now, updatesOptional: p.updates_optional })
    if (!listed || !p.profiles) return []
    return [{ p, due, agreement }]
  })
  if (!rows.length) return []

  const ids = rows.map((r) => r.p.id)
  const creatorIds = [...new Set(rows.map((r) => r.p.profiles!.id))]
  // Hundreds of ids: chunked so the URL stays short, and paged past the 1,000-row cap.
  const [reminders, signatories, users, txns] = await Promise.all([
    selectAllIn(ids, (chunk, from, to) =>
      admin
        .from('update_reminders')
        .select('project_id, due_on')
        .in('project_id', chunk)
        .gte('step', 0) // required reminders only, not the optional monthly ones (P34)
        .order('id')
        .range(from, to)
        .throwOnError()
    ),
    selectAllIn(ids, (chunk, from, to) =>
      admin
        .from('grant_agreement_private')
        .select('project_id, signatory_email')
        .in('project_id', chunk)
        .order('project_id')
        .range(from, to)
        .throwOnError()
    ),
    selectAllIn(creatorIds, (chunk, from, to) =>
      admin.from('users').select('id, email').in('id', chunk).range(from, to).throwOnError()
    ),
    selectAllIn(ids, (chunk, from, to) =>
      admin
        .from('txns')
        .select('id, project, to_id, amount')
        .in('project', chunk)
        .eq('token', 'USD')
        .order('id')
        .range(from, to)
        .throwOnError()
    ),
  ])
  const signatoryOf = new Map(signatories.map((s) => [s.project_id, s.signatory_email]))
  const emailOf = new Map(users.map((u) => [u.id, u.email]))

  return (
    rows
      .map(({ p, due, agreement }) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        creator: p.profiles!,
        due,
        updateIntervalMonths: p.update_interval_months,
        remindersSent: reminders.filter((r) => r.project_id === p.id).length,
        followedUpAt: p.update_followup_at,
        reportOverdueAt: p.report_overdue_at,
        signatoryEmail: signatoryOf.get(p.id) ?? null,
        creatorEmail: emailOf.get(p.profiles!.id) ?? null,
        hidden: p.stage === 'hidden',
        amountRaised: txns
          .filter((t) => t.project === p.id && t.to_id === p.profiles!.id)
          .reduce((sum, t) => sum + t.amount, 0),
        recipientKind:
          agreement?.recipient_type === 'organization'
            ? (agreement.recipient_entity_class ?? 'organization')
            : (agreement?.recipient_type ?? null),
      }))
      // The most money at stake first.
      .sort((a, b) => b.amountRaised - a.amountRaised)
  )
}

const CHUNK = 50
const PAGE = 1000

// Every row of a query filtered on a long list of ids: runs it per chunk of ids, side by side,
// paging each.
async function selectAllIn<T>(
  ids: string[],
  query: (chunk: string[], from: number, to: number) => PromiseLike<{ data: T[] | null }>
): Promise<T[]> {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += CHUNK) chunks.push(ids.slice(i, i + CHUNK))
  const rows = await Promise.all(
    chunks.map(async (chunk) => {
      const out: T[] = []
      for (let from = 0; ; from += PAGE) {
        const { data } = await query(chunk, from, from + PAGE - 1)
        out.push(...(data ?? []))
        if (!data || data.length < PAGE) return out
      }
    })
  )
  return rows.flat()
}

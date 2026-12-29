import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/utils/cron-auth'
import { createAdminClient } from '@/db/edge'
import { sendTemplateEmail, TEMPLATE_IDS } from '@/utils/email'
import { notify, notifyAddressOnly, templateEmail } from '@/lib/notifications/notify'
import { isProd } from '@/db/env'
import {
  dueOn,
  isTracked,
  monthlyReminderDate,
  MONTHLY_STEP,
  nextUpdateDue,
  reminderStep,
  type ReminderStep,
} from '@/utils/update-schedule'
import { monthlyReminderEmail, reminderEmail } from '@/lib/update-reminder-email'
import { getUpdateAudience } from '@/lib/update-audience'
import { UNCLAIMED_USERNAME } from '@/utils/org-pledge'
import { sumRaised } from '@/utils/math'

export const maxDuration = 300

// Daily. Emails the creator of each active project whose progress update is due: on the due
// date, a week later and two weeks later, each once (P25, P26). Projects on the 3-month agreement
// also get one optional reminder a month in between, creator only (P34). If someone else signed the grant
// agreement, they get the same email (P29). After the last one, required updates show up for the
// admins at /admin/overdue-updates (P27). Projects that raised nothing are skipped.
//
// ?dryRun=1 lists what a run would send, without sending or logging anything (and works outside
// production); ?now=YYYY-MM-DD simulates another day in a dry run. Same cron secret as a real run.
async function handler(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const params = new URL(req.url).searchParams
  const dryRun = params.get('dryRun') === '1'
  if (!dryRun && !isProd()) {
    return NextResponse.json('not prod')
  }
  const supabase = createAdminClient()
  const { data: projects } = await supabase
    .from('projects')
    .select(
      'id, creator, title, type, slug, created_at, update_interval_months, updates_optional, report_overdue_at, comments(created_at, special_type), txns(token, to_id, from_id, type, amount), grant_agreements(approved_at), profiles!projects_creator_fkey(username)'
    )
    .eq('stage', 'active')
    .is('report_overdue_at', null)
    .eq('txns.token', 'USD')
    .throwOnError()

  const simulated = dryRun && params.get('now') ? new Date(`${params.get('now')}T15:00:00Z`) : null
  if (simulated && isNaN(simulated.getTime())) {
    return NextResponse.json({ error: 'now must be YYYY-MM-DD' }, { status: 400 })
  }
  const now = simulated ?? new Date()
  type Project = NonNullable<typeof projects>[number]
  type Entry =
    | { project: Project; dueDate: Date; step: ReminderStep }
    | { project: Project; dueDate: Date; step: typeof MONTHLY_STEP; monthly: Date }
  const due = (projects ?? []).flatMap((project): Entry[] => {
    // O22: an org's placeholder owes no updates; Manifund pays the org itself.
    if (project.profiles?.username === UNCLAIMED_USERNAME) return []
    // Nothing raised through Manifund, nothing to report on (P26).
    if (sumRaised(project.txns, project) <= 0) return []
    const updates = project.comments
      .filter((c) => c.special_type === 'progress update')
      .map((c) => c.created_at)
      .sort()
    const agreement = Array.isArray(project.grant_agreements)
      ? project.grant_agreements[0]
      : project.grant_agreements
    const schedule = {
      intervalMonths: project.update_interval_months,
      lastUpdateAt: updates.at(-1) ?? null,
      approvedAt: agreement?.approved_at ?? null,
      createdAt: project.created_at,
    }
    const dueDate = nextUpdateDue(schedule)
    const step = reminderStep(dueDate, now)
    if (step !== null) return isTracked(dueDate) ? [{ project, dueDate, step }] : []
    // Not due yet: maybe this month's optional reminder (P34).
    const monthly = monthlyReminderDate(schedule, now)
    return monthly ? [{ project, dueDate, step: MONTHLY_STEP, monthly }] : []
  })
  if (!due.length) return NextResponse.json('no reminders due')

  const ids = due.map((d) => d.project.id)
  const [{ data: signatories }, { data: creators }] = await Promise.all([
    supabase
      .from('grant_agreement_private')
      .select('project_id, signatory_email')
      .in('project_id', ids)
      .throwOnError(),
    supabase
      .from('users')
      .select('id, email')
      .in(
        'id',
        due.map((d) => d.project.creator)
      )
      .throwOnError(),
  ])
  const signatoryOf = new Map((signatories ?? []).map((s) => [s.project_id, s.signatory_email]))
  const emailOf = new Map((creators ?? []).map((u) => [u.id, u.email]))

  if (dryRun) {
    // What the claims below would find already sent (a real run skips those).
    const { data: logged } = await supabase
      .from('update_reminders')
      .select('project_id, due_on, step')
      .in('project_id', ids)
      .throwOnError()
    const sentBefore = new Set((logged ?? []).map((r) => `${r.project_id}|${r.due_on}|${r.step}`))
    const plan = due.map((entry) => {
      const { project, dueDate } = entry
      const on = dueOn('monthly' in entry ? entry.monthly : dueDate)
      const signatory = signatoryOf.get(project.id)?.trim()
      const creatorEmail = emailOf.get(project.creator)
      return {
        project: project.slug,
        email:
          'monthly' in entry
            ? 'monthly (optional)'
            : ['due today', '1 week overdue', '2 weeks overdue (last)'][entry.step],
        due: dueOn(dueDate),
        interval_months: project.update_interval_months,
        updates_optional: project.updates_optional,
        also_to_signatory:
          !('monthly' in entry) &&
          !!signatory &&
          signatory.toLowerCase() !== creatorEmail?.toLowerCase(),
        already_sent: sentBefore.has(`${project.id}|${on}|${entry.step}`),
      }
    })
    return NextResponse.json({
      now: now.toISOString(),
      would_send: plan.filter((p) => !p.already_sent).length,
      plan,
    })
  }

  let sent = 0
  for (const entry of due) {
    const { project, dueDate } = entry
    // Claim the reminder first: the unique key makes a second run (or a retry) a no-op.
    const { data: claimed } = await supabase
      .from('update_reminders')
      .upsert(
        {
          project_id: project.id,
          due_on: dueOn('monthly' in entry ? entry.monthly : dueDate),
          step: entry.step,
        },
        { onConflict: 'project_id,due_on,step', ignoreDuplicates: true }
      )
      .select('id')
      .throwOnError()
    if (!claimed?.length) continue

    const audience = await getUpdateAudience(project.id, project.creator)
    if ('monthly' in entry) {
      // Optional, creator only, no follow-up (P34).
      await notify({
        to: project.creator,
        reason: 'update_due',
        projectId: project.id,
        email: templateEmail(
          TEMPLATE_IDS.NOTIFICATION,
          monthlyReminderEmail({ ...project, dueDate, audience }),
          project.creator
        ),
      })
      sent++
      continue
    }
    const model = reminderEmail({ ...project, dueDate, step: entry.step, audience })
    await notify({
      to: project.creator,
      reason: 'update_due',
      projectId: project.id,
      email: templateEmail(TEMPLATE_IDS.NOTIFICATION, model, project.creator),
    })
    const signatory = signatoryOf.get(project.id)?.trim()
    const creatorEmail = emailOf.get(project.creator)
    if (signatory && signatory.toLowerCase() !== creatorEmail?.toLowerCase()) {
      await notifyAddressOnly(() =>
        sendTemplateEmail(TEMPLATE_IDS.NOTIFICATION, model, undefined, signatory)
      )
    }
    sent++
  }
  return NextResponse.json(`sent ${sent} update reminders`)
}

export { handler as GET }

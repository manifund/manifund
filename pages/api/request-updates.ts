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

export const config = {
  runtime: 'edge',
  regions: ['sfo1'],
}

// Daily. Emails the creator of each active project whose progress update is due: on the due
// date, a week later and two weeks later, each once (P25, P26). Projects on the 3-month agreement
// also get one optional reminder a month in between, creator only (P34). If someone else signed the grant
// agreement, they get the same email (P29). After the last one, required updates show up for the
// admins at /admin/overdue-updates (P27).
export default async function handler(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isProd()) {
    return NextResponse.json('not prod')
  }
  const supabase = createAdminClient()
  const { data: projects } = await supabase
    .from('projects')
    .select(
      'id, creator, title, type, slug, created_at, update_interval_months, updates_optional, report_overdue_at, comments(created_at, special_type), grant_agreements(approved_at)'
    )
    .eq('stage', 'active')
    .is('report_overdue_at', null)
    .throwOnError()

  const now = new Date()
  type Project = NonNullable<typeof projects>[number]
  type Entry =
    | { project: Project; dueDate: Date; step: ReminderStep }
    | { project: Project; dueDate: Date; step: typeof MONTHLY_STEP; monthly: Date }
  const due = (projects ?? []).flatMap((project): Entry[] => {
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
          TEMPLATE_IDS.GENERIC_NOTIF,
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
      email: templateEmail(TEMPLATE_IDS.GENERIC_NOTIF, model, project.creator),
    })
    const signatory = signatoryOf.get(project.id)?.trim()
    const creatorEmail = emailOf.get(project.creator)
    if (signatory && signatory.toLowerCase() !== creatorEmail?.toLowerCase()) {
      await notifyAddressOnly(() =>
        sendTemplateEmail(TEMPLATE_IDS.GENERIC_NOTIF, model, undefined, signatory)
      )
    }
    sent++
  }
  return NextResponse.json(`sent ${sent} update reminders`)
}

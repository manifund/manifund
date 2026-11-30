import { format } from 'date-fns'
import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/utils/cron-auth'
import { createAdminClient } from '@/db/edge'
import { sendTemplateEmail, TEMPLATE_IDS } from '@/utils/email'
import { notify, notifyAddressOnly, templateEmail } from '@/lib/notifications/notify'
import { isProd } from '@/db/env'
import {
  dueOn,
  isTracked,
  nextUpdateDue,
  reminderStep,
  type ReminderStep,
} from '@/utils/update-schedule'

export const config = {
  runtime: 'edge',
  regions: ['sfo1'],
}

// Daily. Emails the creator of each active project whose progress update is due: on the due
// date, a week later and two weeks later, each once (P25, P26). If someone else signed the grant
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
  const due = (projects ?? []).flatMap((project) => {
    const updates = project.comments
      .filter((c) => c.special_type === 'progress update')
      .map((c) => c.created_at)
      .sort()
    const agreement = Array.isArray(project.grant_agreements)
      ? project.grant_agreements[0]
      : project.grant_agreements
    const dueDate = nextUpdateDue({
      intervalMonths: project.update_interval_months,
      lastUpdateAt: updates.at(-1) ?? null,
      approvedAt: agreement?.approved_at ?? null,
      createdAt: project.created_at,
    })
    const step = reminderStep(dueDate, now)
    if (step === null || !isTracked(dueDate)) return []
    return [{ project, dueDate, step }]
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
  for (const { project, dueDate, step } of due) {
    // Claim the reminder first: the unique key makes a second run (or a retry) a no-op.
    const { data: claimed } = await supabase
      .from('update_reminders')
      .upsert(
        { project_id: project.id, due_on: dueOn(dueDate), step },
        { onConflict: 'project_id,due_on,step', ignoreDuplicates: true }
      )
      .select('id')
      .throwOnError()
    if (!claimed?.length) continue

    const model = reminderEmail({ ...project, dueDate, step })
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

function reminderEmail(props: {
  title: string
  slug: string
  type: string
  update_interval_months: number
  updates_optional: boolean
  dueDate: Date
  step: ReminderStep
}) {
  const { title, slug, type, update_interval_months, updates_optional, dueDate, step } = props
  const funders = type === 'cert' ? 'investors' : 'donors'
  const dueText = format(dueDate, 'MMMM do')
  const opening =
    step === 0
      ? `A progress update on your project "${title}" is due today (${dueText}).`
      : `A progress update on your project "${title}" was due on ${dueText} and we haven't seen one yet.`
  const why = `Your grant agreement asks for an update at least every ${update_interval_months} months, so Manifund and your ${funders} know how things are going.`
  const next =
    step === 2 && !updates_optional
      ? ' This is our last automatic reminder: next, someone from the Manifund team will follow up with you. Projects with an overdue report are marked publicly and can’t take donations or withdraw funds until they post.'
      : ''
  const close =
    " If you're done working on this or want to end your grant period, you can close your project and post a final report instead."
  return {
    notifText: `${opening} ${why}${next}${close}`,
    buttonUrl: `https://manifund.org/projects/${slug}#creator-actions`,
    buttonText: 'Post an update',
    subject:
      step === 0
        ? 'Your Manifund project update is due today'
        : step === 1
          ? 'Reminder: your Manifund project update is overdue'
          : 'Final reminder: your Manifund project update is overdue',
  }
}

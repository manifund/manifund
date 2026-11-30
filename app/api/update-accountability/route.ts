import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { createAdminClient } from '@/db/supabase-admin'
import { getProfileById, getUser, isAdmin } from '@/db/profile'
import { post } from '@/lib/comments'
import { log } from '@/lib/log'
import { markUpdateSeen } from '@/lib/update-accountability'
import { notify, notifyAddressOnly, templateEmail } from '@/lib/notifications/notify'
import { sendTemplateEmail, TEMPLATE_IDS } from '@/utils/email'

export const runtime = 'nodejs'

type Action = 'followed_up' | 'mark_overdue' | 'clear' | 'updates_optional' | 'mark_seen'

// Admin actions on progress-update accountability (P27-P32):
//   followed_up       an admin emailed the project about its missed update
//   mark_overdue      mark the report overdue (public; blocks donations, withdrawals, new projects)
//   clear             clear the follow-up and the overdue mark
//   updates_optional  the recipient turns out to be a 501(c)(3): updates become optional
//   mark_seen         an admin has read this progress update (commentId)
export async function POST(req: Request) {
  const supabase = await createServerSupabaseClient()
  const user = await getUser(supabase)
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Only admins can do this.' }, { status: 403 })
  }
  const body = (await req.json().catch(() => null)) as {
    action?: Action
    projectId?: string
    commentId?: string
  } | null
  const admin = createAdminClient()
  const now = new Date().toISOString()

  if (body?.action === 'mark_seen') {
    if (!body.commentId) return NextResponse.json({ error: 'commentId required' }, { status: 400 })
    await markUpdateSeen(body.commentId, user.id)
    return NextResponse.json({ ok: true })
  }

  const projectId = body?.projectId
  if (!projectId) return NextResponse.json({ error: 'projectId required' }, { status: 400 })
  const { data: project } = await admin
    .from('projects')
    .select('id, title, slug, creator, report_overdue_at')
    .eq('id', projectId)
    .maybeSingle()
    .throwOnError()
  if (!project) return NextResponse.json({ error: 'project not found' }, { status: 404 })

  switch (body?.action) {
    case 'followed_up':
      await admin
        .from('projects')
        .update({ update_followup_at: now })
        .eq('id', projectId)
        .throwOnError()
      return NextResponse.json({ ok: true })

    case 'clear':
      await admin
        .from('projects')
        .update({ update_followup_at: null, report_overdue_at: null })
        .eq('id', projectId)
        .throwOnError()
      return NextResponse.json({ ok: true })

    case 'updates_optional':
      await admin
        .from('projects')
        .update({ updates_optional: true, update_followup_at: null, report_overdue_at: null })
        .eq('id', projectId)
        .throwOnError()
      return NextResponse.json({ ok: true })

    case 'mark_overdue': {
      if (project.report_overdue_at) return NextResponse.json({ ok: true })
      await admin
        .from('projects')
        .update({ report_overdue_at: now })
        .eq('id', projectId)
        .throwOnError()
      log.info('project.report_overdue', { project_id: projectId, admin_id: user.id })

      // The public record of why the project is marked (P30).
      const adminProfile = await getProfileById(admin, user.id)
      let noteError: string | undefined
      if (adminProfile) {
        const note = await post(
          adminProfile,
          {
            target: { project: projectId },
            content: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'This project’s progress report is overdue: we sent several reminders and followed up, but haven’t received an update. Under the grant agreement, the project can’t receive donations and its creator can’t withdraw funds or start new projects until an update is posted.',
                    },
                  ],
                },
              ],
            },
            type: 'admin note',
          },
          'server'
        )
        if (!note.ok) noteError = note.message
      }

      const model = {
        notifText: `Your project "${project.title}" is now marked as having an overdue progress report. Until you post an update, the project can't receive donations, and you can't withdraw funds or start new projects on Manifund. Posting an update clears this right away.`,
        buttonUrl: `https://manifund.org/projects/${project.slug}#creator-actions`,
        buttonText: 'Post an update',
        subject: 'Your Manifund project report is overdue',
      }
      await notify({
        to: project.creator,
        reason: 'update_due',
        projectId,
        email: templateEmail(TEMPLATE_IDS.GENERIC_NOTIF, model, project.creator),
      })
      // Someone else signed the agreement: they hear about it too (P29).
      const [{ data: signatory }, { data: creatorUser }] = await Promise.all([
        admin
          .from('grant_agreement_private')
          .select('signatory_email')
          .eq('project_id', projectId)
          .maybeSingle()
          .throwOnError(),
        admin.from('users').select('email').eq('id', project.creator).maybeSingle().throwOnError(),
      ])
      const signatoryEmail = signatory?.signatory_email?.trim()
      if (signatoryEmail && signatoryEmail.toLowerCase() !== creatorUser?.email?.toLowerCase()) {
        await notifyAddressOnly(() =>
          sendTemplateEmail(TEMPLATE_IDS.GENERIC_NOTIF, model, undefined, signatoryEmail)
        )
      }
      return NextResponse.json({ ok: true, noteError })
    }

    default:
      return NextResponse.json({ error: 'unknown action' }, { status: 400 })
  }
}

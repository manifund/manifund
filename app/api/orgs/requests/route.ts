import { NextResponse } from 'next/server'
import { getSignedInProfile } from '@/lib/comments/auth'
import { createAdminClient } from '@/db/supabase-admin'
import { getTraceOrg } from '@/lib/org-requests'
import { notifyAddressOnly } from '@/lib/notifications/notify'
import { sendTemplateEmail, TEMPLATE_IDS } from '@/utils/email'
import { getURL } from '@/utils/constants'
import { CLAIM_EMAIL } from '@/utils/org-pledge'

export const runtime = 'nodejs'

const TRACE_URL = 'https://trace.manifund.org'

// POST /api/orgs/requests { traceSlug }: ask the team to add an org from Trace to /orgs (O21). Signed in only, so
// the team's inbox can't be flooded anonymously; the email says who asked.
export async function POST(request: Request) {
  const me = await getSignedInProfile()
  if (!me) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const { traceSlug } = (await request.json().catch(() => ({}))) as { traceSlug?: string }
  if (!traceSlug) return NextResponse.json({ error: 'traceSlug needed' }, { status: 400 })
  const admin = createAdminClient()
  const org = await getTraceOrg(admin, traceSlug)
  if (!org) return NextResponse.json({ error: 'no such org in Trace' }, { status: 404 })
  const { data: listed } = await admin
    .from('orgs')
    .select('slug')
    .eq('trace_slug', traceSlug)
    .maybeSingle()
    .throwOnError()
  if (listed) return NextResponse.json({ ok: true, alreadyListed: true })
  const requester = me.full_name || me.username
  await notifyAddressOnly(() =>
    sendTemplateEmail(
      TEMPLATE_IDS.GENERIC_NOTIF,
      {
        notifText: `${requester} (${getURL()}/${me.username}) asked to add ${org.name} to manifund.org/orgs.${
          org.website ? `\n\nWebsite: ${org.website}` : ''
        }\n\nTrace: ${TRACE_URL}/orgs/${org.slug}`,
        buttonUrl: `${TRACE_URL}/orgs/${org.slug}`,
        buttonText: `${org.name} on Trace`,
        subject: `Org request: ${org.name}`,
      },
      undefined,
      CLAIM_EMAIL
    )
  )
  return NextResponse.json({ ok: true })
}

import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { createAdminClient } from '@/db/supabase-admin'
import { isAdmin } from '@/db/profile'
import { log } from '@/lib/log'
import { placeholderPayouts, UNCLAIMED_USERNAME } from '@/utils/org-pledge'

export const runtime = 'nodejs'

// O22: an admin has paid an org, through normal channels, the donations its approved placeholder received, and
// records it here: a withdrawal from the unclaimed account, tagged with the placeholder so what's owed is counted
// per org.
export async function POST(req: Request) {
  const { projectId, amount } = (await req.json()) as { projectId: string; amount: number }
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Only admins can record payments.' }, { status: 403 })
  }
  if (!(typeof amount === 'number' && amount > 0)) {
    return NextResponse.json({ error: 'Enter an amount above $0.' }, { status: 400 })
  }
  const bankId = process.env.NEXT_PUBLIC_PROD_BANK_ID
  if (!bankId) {
    return NextResponse.json({ error: 'No bank account configured.' }, { status: 500 })
  }
  const admin = createAdminClient()
  const { data: project } = await admin
    .from('projects')
    .select('id, title, creator, stage, profiles!projects_creator_fkey(username)')
    .eq('id', projectId)
    .maybeSingle()
    .throwOnError()
  if (!project) return NextResponse.json({ error: 'No such project.' }, { status: 404 })
  const owner = (project.profiles as unknown as { username: string } | null)?.username
  if (owner !== UNCLAIMED_USERNAME || project.stage !== 'active') {
    return NextResponse.json(
      { error: 'Payments are recorded only on an approved org placeholder.' },
      { status: 409 }
    )
  }
  const { data: txns } = await admin
    .from('txns')
    .select('from_id, to_id, amount, token, type, project')
    .eq('project', project.id)
    .throwOnError()
  const { owed } = placeholderPayouts(project, txns ?? [])
  // Half a cent of slack for floating point sums
  if (amount > owed + 0.005) {
    return NextResponse.json(
      { error: `Only $${owed.toLocaleString()} donated to ${project.title} is still to pay.` },
      { status: 400 }
    )
  }
  await admin
    .from('txns')
    .insert({
      from_id: project.creator,
      to_id: bankId,
      amount,
      token: 'USD',
      project: project.id,
      type: 'withdraw',
    })
    .throwOnError()
  log.info('org.placeholder_payout_recorded', {
    project_id: project.id,
    amount,
    admin_id: user.id,
  })
  return NextResponse.json({ ok: true })
}

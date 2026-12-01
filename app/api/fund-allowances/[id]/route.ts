import { NextResponse } from 'next/server'
import { createAdminClient } from '@/db/supabase-admin'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { getUser, isAdmin } from '@/db/profile'
import { getClaimedTotal } from '@/db/fund-allowance'
import { log } from '@/lib/log'
import { CC_CAP } from '@/utils/community-choice'

export const runtime = 'nodejs'

// POST /api/fund-allowances/:id  { action: 'revoke' | 'unrevoke' } (site admins, F42). A revoked allowance stops
// counting toward the person's remaining allowance and the round's cap; money already given stays given.
// Unrevoking is refused when it would take the round over its cap.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const user = await getUser(supabase)
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Admins only' }, { status: 403 })
  }
  const body = await request.json().catch(() => null)
  const action = body?.action
  if (action !== 'revoke' && action !== 'unrevoke') {
    return NextResponse.json({ error: 'action must be revoke or unrevoke' }, { status: 400 })
  }
  const admin = createAdminClient()
  const { data: allowance } = await admin
    .from('fund_allowances')
    .select('id, fund_id, amount, revoked_at')
    .eq('id', id)
    .maybeSingle()
    .throwOnError()
  if (!allowance) return NextResponse.json({ error: 'allowance not found' }, { status: 404 })
  if (action === 'unrevoke' && allowance.revoked_at) {
    const claimed = await getClaimedTotal(admin, allowance.fund_id)
    if (claimed + allowance.amount > CC_CAP) {
      return NextResponse.json(
        { error: `Unrevoking would take the round over its $${CC_CAP.toLocaleString()} cap` },
        { status: 409 }
      )
    }
  }
  const { data, error } = await admin
    .from('fund_allowances')
    .update({ revoked_at: action === 'revoke' ? new Date().toISOString() : null })
    .eq('id', id)
    .select('id, revoked_at')
    .single()
  if (error) {
    log.error('fund_allowance.update_failed', { allowance_id: id, action, error })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  log.info(`fund_allowance.${action}d`, { allowance_id: id, by: user.id })
  return NextResponse.json({ allowance: data })
}

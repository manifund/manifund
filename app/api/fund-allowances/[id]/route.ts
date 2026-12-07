import { NextResponse } from 'next/server'
import { createAdminClient } from '@/db/supabase-admin'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { getUser, isAdmin } from '@/db/profile'
import { getClaimedTotal } from '@/db/fund-allowance'
import { log } from '@/lib/log'
import { CC_CAP } from '@/utils/community-choice'
import type { Json } from '@/db/database.types'

export const runtime = 'nodejs'

const REASON_MAX = 500

// POST /api/fund-allowances/:id  { action: 'revoke' | 'unrevoke', reason?: string } (site admins, F42). A revoked
// allowance stops counting toward the person's remaining allowance and the round's cap; money already given stays
// given. The reason is shown to the person on their claim page; revoking an already revoked allowance just replaces
// it. Unrevoking clears it, and is refused when it would take the round over its cap.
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
  if (body?.reason !== undefined && typeof body.reason !== 'string') {
    return NextResponse.json({ error: 'reason must be a string' }, { status: 400 })
  }
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, REASON_MAX) : ''
  const admin = createAdminClient()
  const { data: allowance } = await admin
    .from('fund_allowances')
    .select('id, fund_id, amount, revoked_at, details')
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
  const details = { ...((allowance.details ?? {}) as Record<string, unknown>) }
  delete details.revoke_reason
  const { data, error } = await admin
    .from('fund_allowances')
    .update({
      revoked_at: action === 'revoke' ? (allowance.revoked_at ?? new Date().toISOString()) : null,
      details: (action === 'revoke' && reason
        ? { ...details, revoke_reason: reason }
        : details) as Json,
    })
    .eq('id', id)
    .select('id, revoked_at, details')
    .single()
  if (error) {
    log.error('fund_allowance.update_failed', { allowance_id: id, action, error })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  log.info(`fund_allowance.${action}d`, { allowance_id: id, by: user.id, reason })
  return NextResponse.json({ allowance: data })
}

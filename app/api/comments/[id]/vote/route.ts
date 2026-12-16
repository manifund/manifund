import { NextResponse } from 'next/server'
import { vote } from '@/lib/comments/votes'
import { getSignedIn } from '@/lib/comments/auth'

export const runtime = 'nodejs'

// POST /api/comments/:id/vote  { magnitude: 1 | 0 | -1 }  →  { magnitude, delta }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await getSignedIn()
  if (!me) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  if (typeof body?.magnitude !== 'number') {
    return NextResponse.json({ error: 'magnitude is required' }, { status: 400 })
  }
  const result = await vote(me.profile, id, body.magnitude)
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: result.status })
  return NextResponse.json({ magnitude: result.magnitude, delta: result.delta })
}

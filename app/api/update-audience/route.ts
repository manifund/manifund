import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { createAdminClient } from '@/db/supabase-admin'
import { getUser } from '@/db/profile'
import { getUpdateAudience } from '@/lib/update-audience'

export const runtime = 'nodejs'

// GET /api/update-audience?projectId=  →  UpdateAudience (utils/update-audience.ts)
// Who will read a progress update (P33). For the project's creator only.
export async function GET(req: Request) {
  const projectId = new URL(req.url).searchParams.get('projectId')
  if (!projectId) return NextResponse.json({ error: 'projectId required' }, { status: 400 })
  const [user, { data: project }] = await Promise.all([
    createServerSupabaseClient().then(getUser),
    createAdminClient()
      .from('projects')
      .select('creator')
      .eq('id', projectId)
      .maybeSingle()
      .throwOnError(),
  ])
  if (!user) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  if (!project || project.creator !== user.id) {
    return NextResponse.json({ error: 'not your project' }, { status: 403 })
  }
  return NextResponse.json(await getUpdateAudience(projectId, user.id))
}

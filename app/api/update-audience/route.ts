import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { createAdminClient } from '@/db/supabase-admin'
import { ADMINS, getUser } from '@/db/profile'

export const runtime = 'nodejs'

const SHOWN = 8

export type AudiencePerson = {
  id: string
  username: string
  full_name: string
  avatar_url: string | null
}
export type UpdateAudience = {
  followers: AudiencePerson[]
  followerCount: number
  admins: AudiencePerson[]
}

// GET /api/update-audience?projectId=  →  UpdateAudience
// Who will read a progress update (P33): the project's followers, who are notified, and the
// Manifund admins, who read every update. For the project's creator only.
export async function GET(req: Request) {
  const projectId = new URL(req.url).searchParams.get('projectId')
  if (!projectId) return NextResponse.json({ error: 'projectId required' }, { status: 400 })
  const user = await getUser(await createServerSupabaseClient())
  if (!user) return NextResponse.json({ error: 'sign in first' }, { status: 401 })

  const admin = createAdminClient()
  const { data: project } = await admin
    .from('projects')
    .select('creator')
    .eq('id', projectId)
    .maybeSingle()
    .throwOnError()
  if (!project || project.creator !== user.id) {
    return NextResponse.json({ error: 'not your project' }, { status: 403 })
  }

  const [{ data: follows }, { data: adminUsers }] = await Promise.all([
    admin
      .from('project_follows')
      .select('profiles!project_follows_follower_id_fkey(id, username, full_name, avatar_url)')
      .eq('project_id', projectId)
      .neq('follower_id', user.id)
      .throwOnError(),
    admin.from('users').select('id').in('email', ADMINS).throwOnError(),
  ])
  const adminIds = (adminUsers ?? []).map((u) => u.id).filter((id): id is string => !!id)
  const { data: admins } = adminIds.length
    ? await admin
        .from('profiles')
        .select('id, username, full_name, avatar_url')
        .in('id', adminIds)
        .throwOnError()
    : { data: [] }

  const followers = (follows ?? [])
    .map((f) => f.profiles)
    .filter((p): p is AudiencePerson => !!p)
    // People with a photo first: a wall of placeholder avatars motivates no one.
    .sort((a, b) => Number(!!b.avatar_url) - Number(!!a.avatar_url))

  return NextResponse.json({
    followers: followers.slice(0, SHOWN),
    followerCount: followers.length,
    admins: admins ?? [],
  } satisfies UpdateAudience)
}

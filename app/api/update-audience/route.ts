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
  const admin = createAdminClient()
  // All at once: who's asking, whose project it is, its followers, and the admins.
  const [user, { data: project }, { data: follows }, admins] = await Promise.all([
    createServerSupabaseClient().then(getUser),
    admin.from('projects').select('creator').eq('id', projectId).maybeSingle().throwOnError(),
    admin
      .from('project_follows')
      .select(
        'follower_id, profiles!project_follows_follower_id_fkey(id, username, full_name, avatar_url)'
      )
      .eq('project_id', projectId)
      .throwOnError(),
    adminProfiles(),
  ])
  if (!user) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  if (!project || project.creator !== user.id) {
    return NextResponse.json({ error: 'not your project' }, { status: 403 })
  }

  const followers = (follows ?? [])
    .filter((f) => f.follower_id !== user.id)
    .map((f) => f.profiles)
    .filter((p): p is AudiencePerson => !!p)
    // People with a photo first: a wall of placeholder avatars motivates no one.
    .sort((a, b) => Number(!!b.avatar_url) - Number(!!a.avatar_url))

  return NextResponse.json({
    followers: followers.slice(0, SHOWN),
    followerCount: followers.length,
    admins,
  } satisfies UpdateAudience)
}

// The admins' profiles change rarely: cached per server instance for 10 minutes.
let adminCache: { at: number; profiles: AudiencePerson[] } | null = null
async function adminProfiles(): Promise<AudiencePerson[]> {
  if (adminCache && Date.now() - adminCache.at < 10 * 60_000) return adminCache.profiles
  const admin = createAdminClient()
  const { data: users } = await admin.from('users').select('id').in('email', ADMINS).throwOnError()
  const ids = (users ?? []).map((u) => u.id).filter((id): id is string => !!id)
  const { data: profiles } = ids.length
    ? await admin
        .from('profiles')
        .select('id, username, full_name, avatar_url')
        .in('id', ids)
        .throwOnError()
    : { data: [] }
  adminCache = { at: Date.now(), profiles: profiles ?? [] }
  return adminCache.profiles
}

// No 'server-only' marker: the Pages Router cron (request-updates) imports this. It only works
// with the service-role key, which the browser never has.
import { createAdminClient } from '@/db/supabase-admin'
import { ADMINS } from '@/db/profile'
import type { AudiencePerson, UpdateAudience } from '@/utils/update-audience'

const SHOWN = 8

// Who will read a progress update on this project (P33): its followers (except the creator),
// who are notified, and the Manifund admins, who read every update.
export async function getUpdateAudience(
  projectId: string,
  creatorId: string
): Promise<UpdateAudience> {
  const [{ data: follows }, admins] = await Promise.all([
    createAdminClient()
      .from('project_follows')
      .select(
        'follower_id, profiles!project_follows_follower_id_fkey(id, username, full_name, avatar_url, karma)'
      )
      .eq('project_id', projectId)
      .throwOnError(),
    adminProfiles(),
  ])
  const followers = (follows ?? [])
    // The creator isn't their own reader; admins are listed as the Manifund team instead.
    .filter((f) => f.follower_id !== creatorId && !admins.some((a) => a.id === f.follower_id))
    .map((f) => f.profiles)
    .filter((p) => !!p)
    // Highest karma first: the people whose attention means most come first.
    .sort((a, b) => b.karma - a.karma)
    .map(({ karma: _, ...p }): AudiencePerson => p)
  return { followers: followers.slice(0, SHOWN), followerCount: followers.length, admins }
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

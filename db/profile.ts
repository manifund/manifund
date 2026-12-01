import { Database } from '@/db/database.types'
import { SupabaseClient, User } from '@supabase/supabase-js'
import { Txn } from '@/db/txn'
import { Bid } from './bid'
import { ProjectEval } from './eval'
export type Profile = Database['public']['Tables']['profiles']['Row']
export type ProfileAndTxns = Profile & { txns: Txn[] }
export type ProfileAndBids = Profile & { bids: Bid[] }
// Only the columns the People page shows, searches and sorts by (all 6,000+ profiles go to the browser)
const PEOPLE_COLUMNS =
  'id, username, full_name, avatar_url, bio, type, regranter_status, accreditation_status'
export type ProfileAndProjectTitles = Pick<
  Profile,
  | 'id'
  | 'username'
  | 'full_name'
  | 'avatar_url'
  | 'bio'
  | 'type'
  | 'regranter_status'
  | 'accreditation_status'
> & {
  projects: { title: string }[]
}
export type ProfileAndEvals = Profile & { project_evals: ProjectEval[] }
export type ProfileRoles = Database['public']['Tables']['profile_roles']['Row']

export type ProfileWithRoles = Profile & {
  roles: ProfileRoles
}

export const ADMINS = ['akrolsmir@gmail.com', 'carol@manifund.org']

// Local development only: extra admin emails for test accounts (e.g. the local stack sets
// rita@local.test), comma-separated. Empty in production builds whatever the variable says.
const LOCAL_ADMINS =
  process.env.NODE_ENV === 'development'
    ? (process.env.NEXT_PUBLIC_LOCAL_ADMIN_EMAILS ?? '')
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean)
    : []

export function isAdmin(user: User | null) {
  return ADMINS.includes(user?.email ?? '') || LOCAL_ADMINS.includes(user?.email ?? '')
}

export async function getProfileById(supabase: SupabaseClient, id: string = '') {
  if (!id) {
    return undefined
  }
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id)
  if (error) {
    throw error
  }
  return data[0] ? (data[0] as Profile) : undefined
}

export async function getProfileAndBidsById(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.from('profiles').select('*, bids(*)').eq('id', id)
  if (error) {
    throw error
  }
  return data[0] as ProfileAndBids
}

export async function getProfileByUsername(supabase: SupabaseClient, username: string = '') {
  if (!username) {
    return null
  }
  const { data, error } = await supabase.from('profiles').select('*').eq('username', username)
  if (error) {
    throw error
  }
  return data[0] ? (data[0] as Profile) : null
}
export async function getProfileAndBidsByUsername(supabase: SupabaseClient, username: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*, bids(*)')
    .eq('username', username)
  if (error) {
    throw error
  }
  return data[0] as ProfileAndBids
}

export async function getUser(supabase: SupabaseClient<Database>) {
  const resp = await supabase.auth.getUser()
  return resp.data.user
}

export type MiniProfile = Pick<Profile, 'id' | 'username' | 'avatar_url' | 'full_name' | 'type'>
export async function getAllMiniProfiles(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, full_name, type')
  if (error) {
    throw error
  }
  return data as MiniProfile[]
}

// Doesn't account for charities giving to other organizations yet
export async function listOrgs(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*, txns!txns_to_id_fkey(*)')
    .eq('type', 'org')
  if (error) {
    throw error
  }
  return data as ProfileAndTxns[]
}

export async function getRegranters(supabase: SupabaseClient) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('regranter_status', true)
    .throwOnError()
  return data as Profile[]
}

export async function listProfiles(supabase: SupabaseClient) {
  const { data } = await supabase
    .from('profiles')
    .select(`${PEOPLE_COLUMNS}, projects!projects_creator_fkey(title)`)
    .throwOnError()
  return data as ProfileAndProjectTitles[]
}

export async function getTeamProfiles(supabase: SupabaseClient) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .or('full_name.eq.Austin Chen, full_name.eq.Rachel Weinberg')
    .throwOnError()
  return data as Profile[]
}

export async function listProfilesAndEvals(supabase: SupabaseClient) {
  const { data: profiles, error } = await supabase.from('profiles').select('*, project_evals(*)')
  if (error) {
    throw error
  }
  return profiles as ProfileAndEvals[]
}

export async function getFundByUsername(supabase: SupabaseClient, username: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .eq('type', 'fund')
    .maybeSingle()
  if (error) {
    throw error
  }
  return data as Profile | null
}

export async function getProfileRoles(supabase: SupabaseClient, id: string) {
  const { data } = await supabase
    .from('profile_roles')
    .select('*')
    .eq('id', id)
    .maybeSingle()
    .throwOnError()
  return data as ProfileRoles | undefined
}

// The 2024 EA Community Choice participants, from the copy frozen before 2026's claims (F13), so that round's page
// doesn't change as people claim again.
export async function getProfilesWithRoles(supabase: SupabaseClient): Promise<ProfileWithRoles[]> {
  const { data } = await supabase
    .from('profile_roles_2024')
    .select(`*, profiles (*)`)
    .throwOnError()

  return (data ?? []).map(
    (item) =>
      ({
        ...item.profiles,
        roles: { ...item, profiles: undefined },
      }) as ProfileWithRoles
  )
}

// Adds `actor` (who directed a fund's gift, F16) to bids or txns. actor_id has no foreign key, so that
// `profiles(*)` embeds on bids and txns stay unambiguous; the profiles are fetched in one query here.
export async function attachActors<T extends { actor_id: string | null }>(
  supabase: SupabaseClient,
  rows: T[]
): Promise<(T & { actor: MiniProfile | null })[]> {
  const ids = [...new Set(rows.flatMap((row) => (row.actor_id ? [row.actor_id] : [])))]
  if (ids.length === 0) return rows.map((row) => ({ ...row, actor: null }))
  const { data } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, type')
    .in('id', ids)
    .throwOnError()
  const byId = new Map((data ?? []).map((p) => [p.id, p as MiniProfile]))
  return rows.map((row) => ({
    ...row,
    actor: row.actor_id ? (byId.get(row.actor_id) ?? null) : null,
  }))
}

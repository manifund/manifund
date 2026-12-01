import { Database } from '@/db/database.types'
import { SupabaseClient } from '@supabase/supabase-js'
import { MiniProfile, Profile } from './profile'
import { Project, ProjectSummary } from './project'

export type Bid = Database['public']['Tables']['bids']['Row']
export type BidInsert = Database['public']['Tables']['bids']['Insert']
export type BidAndProject = Bid & { projects: ProjectSummary }
// `actor`: who directed a fund's offer (F16)
export type BidAndProfile = Bid & { profiles: Profile; actor?: MiniProfile | null }
export type FullBid = Bid & { profiles: Profile } & { projects: Project }
// Home's offers list: the bidder and the project, as the rows show them
export type RecentBid = BidAndProject & { profiles: MiniProfile }

export async function getBidsByUser(supabase: SupabaseClient, userId: string) {
  if (!userId) {
    return []
  }
  const { data, error } = await supabase
    .from('bids')
    .select('*, projects(id, title, slug, stage, type, creator)')
    .eq('bidder', userId)
  if (error) {
    throw error
  }
  return data as BidAndProject[]
}

export async function getPendingBidsByUser(supabase: SupabaseClient, userId: string) {
  if (!userId) {
    return []
  }
  const { data, error } = await supabase
    .from('bids')
    .select('*, projects(creator, stage, type)')
    .eq('bidder', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
  if (error) {
    throw error
  }
  return data as BidAndProject[]
}

export async function getBidsByProject(supabase: SupabaseClient, project: string) {
  const { data, error } = await supabase
    .from('bids')
    .select(
      '*, profiles!bids_bidder_fkey(*), actor:profiles!bids_actor_id_fkey(id, username, full_name, avatar_url, type)'
    )
    .eq('project', project)
  if (error) {
    throw error
  }
  return data.filter((bid) => bid.status === 'pending') as BidAndProfile[]
}

export async function getBidsForResolution(supabase: SupabaseClient, projectId: string) {
  const { data, error } = await supabase
    .from('bids')
    .select('*, profiles(*)')
    .eq('project', projectId)
    .eq('status', 'pending')
    .eq('type', 'assurance buy')
    .order('valuation', { ascending: false })
  if (error) {
    throw error
  }
  return data.filter((bid) => bid.status === 'pending') as BidAndProfile[]
}

export async function getBidById(bidId: string, supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('bids')
    .select('*, projects(*), profiles(*)')
    .eq('id', bidId)
  if (error) {
    throw error
  }
  return data[0] as FullBid
}

export async function deleteBid(supabase: SupabaseClient, bidId: string) {
  const { error } = await supabase.from('bids').update({ status: 'deleted' }).eq('id', bidId)
  if (error) {
    console.log(error)
  }
}

export async function getRecentFullBids(
  supabase: SupabaseClient,
  size: number = 10,
  start: number = 0
) {
  const { data } = await supabase
    .from('bids')
    .select(
      '*, profiles(id, username, avatar_url, full_name, type), projects(id, title, slug, stage, type, creator)'
    )
    .order('created_at', { ascending: false })
    .eq('status', 'pending')
    .or('type.eq.donate, type.eq.buy, type.eq."assurance buy"')
    .range(start, start + size)
    .throwOnError()
  return data as RecentBid[]
}

export async function insertBid(supabase: SupabaseClient, bid: BidInsert) {
  const { error } = await supabase.from('bids').insert([bid])
  if (error) {
    console.error(error)
  }
}

// Return all bids on projects with this cause slug
export async function getMatchBids(
  supabase: SupabaseClient,
  causeSlug: string,
  start: string,
  end: string
) {
  const { data } = await supabase
    .from('bids')
    .select(
      `
      *,
      projects!inner(
        project_causes!inner(cause_slug)
      ),
      profiles!inner(*)
    `
    )
    .eq('projects.project_causes.cause_slug', causeSlug)
    .gte('created_at', start)
    .lt('created_at', end)
    .order('created_at', { ascending: false })
    .limit(1000)
    .throwOnError()

  return data as BidAndProfile[]
}

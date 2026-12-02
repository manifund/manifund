import { revalidateTag, unstable_cache } from 'next/cache'
import { SupabaseClient } from '@supabase/supabase-js'
import { createPublicSupabaseClient } from './supabase-server'
import { getHotProjects } from './project-hot'
import {
  FullProject,
  getFullProjectBySlug,
  getFullSimilarProjects,
  getProjectBySlug,
  listProjects,
} from './project'
import { getBidsByProject, getRecentFullBids } from './bid'
import { getRecentFullTxns, getTxnsByProject } from './txn'
import { countFeedComments, getCommentsByProject, getRecentFullComments } from './comment'
import { getPrizeCause, listSimpleCauses } from './cause'

// Signed-out visitors, crawlers among them, read public data through these caches: a burst of crawlers then costs
// the database one read a minute per page instead of one per request (twice in Nov-Dec 2026 a crawl took it down).
// Signed-in people keep reading live, so what they just did shows at once. Every table read here is public (RLS
// lets anyone select every row), so the cached rows are the rows any visitor's own client would get.
const PUBLIC_SECONDS = 60

// `read`, run with the public client and kept for `seconds` in the data cache shared by every server instance.
// The arguments are part of the key. Entries over the data cache's ~2 MB limit aren't kept, so `read` just runs.
function publicCached<A extends unknown[], T>(
  name: string,
  read: (supabase: SupabaseClient, ...args: A) => Promise<T>,
  seconds = PUBLIC_SECONDS
) {
  return unstable_cache((...args: A) => read(createPublicSupabaseClient(), ...args), [name], {
    revalidate: seconds,
  })
}

// What a project's page reads before it can show its top half (P35)
export const getProjectPageCached = publicCached('project-page', async (supabase, slug: string) => {
  const project = await getFullProjectBySlug(supabase, slug)
  if (!project) return null
  const [bids, txns, prizeCause] = await Promise.all([
    getBidsByProject(supabase, project.id),
    getTxnsByProject(supabase, project.id),
    getPrizeCause(
      project.causes.map((c) => c.slug),
      supabase
    ),
  ])
  return { project, bids, txns, prizeCause: prizeCause ?? null }
})
export const getProjectBySlugCached = publicCached('project-by-slug', getProjectBySlug)
export const getCommentsByProjectCached = publicCached('project-comments', getCommentsByProject)

// The homepage feed (P35)
export const getRecentFullCommentsCached = publicCached('recent-comments', getRecentFullComments)
export const countFeedCommentsCached = publicCached('count-feed-comments', countFeedComments)
export const getRecentFullTxnsCached = publicCached('recent-txns', getRecentFullTxns)
export const getRecentFullBidsCached = publicCached('recent-bids', getRecentFullBids)

// Causes and how many projects each has: on the homepage and every project page, for everyone, and it changes
// only when a project joins or leaves a cause, so five minutes is fine
export const listSimpleCausesCached = publicCached('simple-causes', listSimpleCauses, 300)

// Every listed project with its bids and txns, for the homepage's search and sorts: about 4 MB, too big for the
// data cache, so each server instance keeps its own copy for a minute, and concurrent requests share one read.
let allProjects: { at: number; projects: Promise<FullProject[]> } | null = null
export function listProjectsCached(): Promise<FullProject[]> {
  if (!allProjects || Date.now() - allProjects.at > PUBLIC_SECONDS * 1000) {
    const entry = { at: Date.now(), projects: listProjects(createPublicSupabaseClient()) }
    // A failed read isn't kept: the next request tries again
    void entry.projects.catch(() => {
      if (allProjects === entry) allProjects = null
    })
    allProjects = entry
  }
  return allProjects.projects
}

let inFlight: Promise<FullProject[]> | null = null

export const getHotProjectsCached = unstable_cache(
  async () => {
    // A failed revalidation leaves the cache empty, so without this every concurrent
    // request starts its own copy of the query and they pile onto each other.
    if (!inFlight) {
      inFlight = getHotProjects(createPublicSupabaseClient(), 20).finally(() => {
        inFlight = null
      })
    }
    return await inFlight
  },
  ['hot-projects'],
  {
    revalidate: 3600, // 1 hr
    tags: ['hot-projects'], // cache key
  }
)

// Similar projects come from a vector search over every project's embedding (~140 ms on
// production, run on every project page view, mostly by crawlers). Embeddings change only
// with the daily sync, so an hour-old answer is fine. Every table it reads is public, so
// the public client returns the same rows as the viewer's own.
export const getFullSimilarProjectsCached = unstable_cache(
  async (projectId: string, count: number) =>
    getFullSimilarProjects(createPublicSupabaseClient(), projectId, count),
  ['similar-projects'],
  { revalidate: 3600, tags: ['similar-projects'] }
)

export function invalidateProjectsCache() {
  // revalidateTag is an App Router-only API: called from a Pages Router API
  // route it throws "Invariant: static generation store missing" and 500s the
  // whole request. Swallow that so Pages Router callers survive; the actual
  // revalidation for create/edit/publish happens in /api/score-project (App
  // Router), and the hot-projects cache otherwise expires within an hour.
  try {
    revalidateTag('hot-projects', 'max')
  } catch (error) {
    console.error('invalidateProjectsCache failed (Pages Router context?):', error)
  }
}

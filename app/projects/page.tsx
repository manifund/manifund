import { Suspense } from 'react'
import { createPublicSupabaseClient, createServerSupabaseClient } from '@/db/supabase-server'
import { getUser } from '@/db/profile'
import { Col } from '@/components/layout/col'
import { FeedTabs } from './feed-tabs'
import { countFeedComments, getRecentFullComments } from '@/db/comment'
import { getRecentFullTxns } from '@/db/txn'
import { getRecentFullBids } from '@/db/bid'
import { listProjects } from '@/db/project'
import {
  countFeedCommentsCached,
  getHotProjectsCached,
  getRecentFullBidsCached,
  getRecentFullCommentsCached,
  getRecentFullTxnsCached,
  listProjectsCached,
  listSimpleCausesCached,
} from '@/db/project-cached'
import { LandingSection } from './landing-section'
import { listMySavedSearches } from '@/db/profile-follows'
import { networkFor } from '@/db/network'
import type { NetworkActivity } from '@/components/follows/network-tag'
import type { MySavedSearches } from '@/components/follows/save-search'

// The page is dynamic (it reads the session cookie), so the data it reads for signed-out visitors is cached
// instead (P35)

export default async function Projects(props: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const supabase = await createServerSupabaseClient()
  const user = await getUser(supabase)
  // what people the viewer follows did, for the band above cards (F8), and their saved searches for the
  // save-search line (F5)
  const [network, mySearches] = user
    ? await Promise.all([
        networkFor(supabase, user.id),
        listMySavedSearches(supabase, user.id).then((searches): MySavedSearches => ({
          searches: searches.map((s) => ({ id: s.id, query: s.query })),
        })),
      ])
    : [undefined, null]

  return (
    <Col className="gap-16 px-3 py-5 sm:px-6">
      {user === null && (
        <>
          <LandingSection />
          {/* <CausesSection /> */}
          {/* Or use <CausesWithFeatured /> to include active rounds */}
        </>
      )}
      <Suspense fallback={<FeedTabsSkeleton />}>
        <AsyncFeedTabs
          searchParams={await props.searchParams}
          userId={user?.id}
          network={network}
          mySearches={mySearches}
        />
      </Suspense>
    </Col>
  )
}

// Separate component for async feed data
async function AsyncFeedTabs({
  searchParams,
  userId,
  network,
  mySearches,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
  userId?: string
  network?: NetworkActivity
  mySearches: MySavedSearches | null
}) {
  const PAGE_SIZE = 20
  const page = parseInt(searchParams?.p as string) || 1
  const tab = searchParams?.tab as string
  const show = searchParams?.show as string
  const filter = (['updates', 'grants', 'discussion'] as const).find((f) => f === show)
  // Hack for faster loading: don't load projects on other tabs
  // Ideally, we'd structure NextJS routing to only load the needed data
  const shouldLoadProjects = !tab || tab === 'projects'
  const start = (page - 1) * PAGE_SIZE

  const supabase = createPublicSupabaseClient()
  // Signed out, the feed comes from a copy up to a minute old (P35); signed in, it's read live
  const cached = !userId
  // The cached hot projects render first; the full list streams in to the same FeedTabs, so
  // nothing remounts and a search being typed survives the swap.
  const allProjects = shouldLoadProjects
    ? (cached ? listProjectsCached() : listProjects(supabase)).catch((error) => {
        console.error('Failed to load all projects for the home feed', error)
        return null
      })
    : undefined

  const [projects, recentComments, commentsTotal, recentDonations, recentBids, causesList] =
    await Promise.all([
      shouldLoadProjects ? getHotProjectsCached() : Promise.resolve([]),
      cached
        ? getRecentFullCommentsCached(PAGE_SIZE, start, filter)
        : getRecentFullComments(supabase, PAGE_SIZE, start, filter),
      tab !== 'comments'
        ? Promise.resolve(0)
        : cached
          ? countFeedCommentsCached(filter)
          : countFeedComments(supabase, filter),
      cached
        ? getRecentFullTxnsCached(PAGE_SIZE, start)
        : getRecentFullTxns(supabase, PAGE_SIZE, start),
      cached
        ? getRecentFullBidsCached(PAGE_SIZE, start)
        : getRecentFullBids(supabase, PAGE_SIZE, start),
      listSimpleCausesCached(),
    ])

  return (
    <FeedTabs
      recentComments={recentComments}
      commentsTotal={commentsTotal}
      recentDonations={recentDonations}
      recentBids={recentBids}
      projects={projects}
      allProjects={allProjects}
      causesList={causesList}
      userId={userId}
      network={network}
      savedSearches={{ mine: mySearches, initialQuery: toQueryString(searchParams) }}
    />
  )
}

function toQueryString(searchParams: { [key: string]: string | string[] | undefined }) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams ?? {}))
    for (const v of Array.isArray(value) ? value : value ? [value] : []) params.append(key, v)
  return params.toString()
}

function FeedTabsSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-10 w-full rounded bg-gray-200" />
      <div className="mt-4 space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-32 rounded bg-gray-200" />
        ))}
      </div>
    </div>
  )
}

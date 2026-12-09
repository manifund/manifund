import { createServerSupabaseClient } from '@/db/supabase-server'
import { getUser, isAdmin, getProfileAndBidsById } from '@/db/profile'
import { Suspense } from 'react'
import { getFullProjectBySlug } from '@/db/project'
import { getBidsByProject } from '@/db/bid'
import { getTxnsByProject, getTxnAndProjectsByUser } from '@/db/txn'
import { getUserEmail } from '@/utils/email'
import { createAdminClient } from '@/db/edge'
import { ProjectDisplay } from './project-display'
import { ProjectTabsSection } from './project-tabs-section'
import { ProjectTabsSkeleton } from './skeletons'
import { getPrizeCause } from '@/db/cause'
import {
  getProjectBySlugCached,
  getProjectPageCached,
  listSimpleCausesCached,
} from '@/db/project-cached'
import { getBidsByUser } from '@/db/bid'
import NoAccess from '@/app/no-access'
import { notFound } from 'next/navigation'
import { networkFor } from '@/db/network'
import { getDonateBoxFunds } from '@/db/fund-allowance'

export const revalidate = 0

export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  // The title and blurb, up to a minute old (P35)
  const project = await getProjectBySlugCached(slug)
  if (!project) {
    return { title: 'Project not found' }
  }
  const description = project.blurb?.trim() || 'A project on Manifund'
  return {
    title: project.title,
    description: description,
    openGraph: {
      title: project.title,
      description: description,
      type: 'website',
      url: `https://manifund.org/projects/${project.slug}`,
      siteName: 'Manifund',
    },
    robots: {
      index: project.stage !== 'hidden' && project.stage !== 'draft',
    },
  }
}

export default async function ProjectPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const supabase = await createServerSupabaseClient()
  // Signed out, the top half comes from a copy up to a minute old (P35); signed in, it's read live
  const user = await getUser(supabase)
  const cached = user ? null : await getProjectPageCached(slug)
  const project = user ? await getFullProjectBySlug(supabase, slug) : cached?.project
  if (!project) {
    notFound()
  }
  // What the top of the page needs, in one round. Comments and similar projects load in
  // ProjectTabsSection, streamed in below once the top is on screen.
  const [
    userProfile,
    userTxns,
    userBids,
    projectBids,
    projectTxns,
    causesList,
    prizeCause,
    network,
    givingFunds,
  ] = await Promise.all([
    user ? getProfileAndBidsById(supabase, user.id) : null,
    user ? getTxnAndProjectsByUser(supabase, user.id) : [],
    user ? getBidsByUser(supabase, user.id) : [],
    cached ? cached.bids : getBidsByProject(supabase, project.id),
    cached ? cached.txns : getTxnsByProject(supabase, project.id),
    listSimpleCausesCached(),
    cached
      ? (cached.prizeCause ?? undefined)
      : getPrizeCause(
          project.causes.map((c) => c.slug),
          supabase
        ),
    // what people the viewer follows did on this project (F8)
    user ? networkFor(supabase, user.id) : undefined,
    user ? getDonateBoxFunds(supabase, user.id) : [],
  ])
  const creatorEmail = userProfile?.regranter_status
    ? await getUserEmail(createAdminClient(), project.creator)
    : undefined
  const userIsAdmin = user ? isAdmin(user) : false
  // For the admin banner's verdict: an agreement saying 501(c)(3) pre-ticks "updates optional" (P28), and its
  // recipient country is checked for sanctions (P36).
  const agreement =
    userIsAdmin && project.stage === 'proposal' && project.approved === null
      ? (
          await createAdminClient()
            .from('grant_agreements')
            .select('recipient_entity_class, recipient_country')
            .eq('project_id', project.id)
            .maybeSingle()
        ).data
      : null
  const recipientIs501c3 = agreement?.recipient_entity_class === 'us_501c3'
  const userIsOwner = user?.id === project.creator
  const projectIsPrivate = project.stage === 'hidden' || project.stage === 'draft'
  return (
    <div className="p-4">
      {projectIsPrivate && !userIsOwner && !userIsAdmin ? (
        <NoAccess />
      ) : (
        <ProjectDisplay
          project={project}
          userTxns={userTxns}
          userBids={userBids}
          projectBids={projectBids}
          projectTxns={projectTxns}
          creatorEmail={creatorEmail}
          userProfile={userProfile ?? undefined}
          causesList={causesList}
          prizeCause={prizeCause}
          userIsAdmin={userIsAdmin}
          recipientIs501c3={recipientIs501c3}
          recipientCountry={agreement?.recipient_country}
          network={network?.[project.id]}
          givingFunds={givingFunds}
          tabs={
            <Suspense fallback={<ProjectTabsSkeleton />}>
              <ProjectTabsSection
                project={project}
                userProfile={userProfile ?? undefined}
                userTxns={userTxns}
                userBids={userBids}
                projectBids={projectBids}
                projectTxns={projectTxns}
                prizeCause={prizeCause}
                cached={!user}
                adminFundIds={givingFunds.filter((g) => !g.allowance).map((g) => g.fund.id)}
              />
            </Suspense>
          }
        />
      )}
    </div>
  )
}

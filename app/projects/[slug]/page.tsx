import { createServerSupabaseClient } from '@/db/supabase-server'
import { getUser, isAdmin, getProfileAndBidsById } from '@/db/profile'
import { Suspense } from 'react'
import { getFullProjectBySlug, getProjectBySlug } from '@/db/project'
import { getBidsByProject } from '@/db/bid'
import { getTxnsByProject, getTxnAndProjectsByUser } from '@/db/txn'
import { getUserEmail } from '@/utils/email'
import { createAdminClient } from '@/db/edge'
import { ProjectDisplay } from './project-display'
import { ProjectTabsSection } from './project-tabs-section'
import { ProjectTabsSkeleton } from './skeletons'
import { getPrizeCause, listSimpleCauses } from '@/db/cause'
import { getBidsByUser } from '@/db/bid'
import NoAccess from '@/app/no-access'
import { notFound } from 'next/navigation'
import { networkFor } from '@/db/network'
import { getDonateBoxFunds } from '@/db/fund-allowance'

export const revalidate = 0

export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const supabase = await createServerSupabaseClient()
  const project = await getProjectBySlug(supabase, slug)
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
  const [project, user] = await Promise.all([
    getFullProjectBySlug(supabase, slug),
    getUser(supabase),
  ])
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
    getBidsByProject(supabase, project.id),
    getTxnsByProject(supabase, project.id),
    listSimpleCauses(supabase),
    getPrizeCause(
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
  // For the admin banner's verdict: an agreement saying 501(c)(3) pre-ticks "updates optional" (P28).
  const recipientIs501c3 =
    userIsAdmin && project.stage === 'proposal' && project.approved === null
      ? (
          await createAdminClient()
            .from('grant_agreements')
            .select('recipient_entity_class')
            .eq('project_id', project.id)
            .maybeSingle()
        ).data?.recipient_entity_class === 'us_501c3'
      : false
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
                adminFundIds={givingFunds.filter((g) => !g.allowance).map((g) => g.fund.id)}
              />
            </Suspense>
          }
        />
      )}
    </div>
  )
}

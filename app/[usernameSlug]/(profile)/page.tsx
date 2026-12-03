import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { SectionNav } from '@/components/section-nav'
import { fundPath } from '@/utils/funds'
import { ProfileHeader } from '@/app/[usernameSlug]/profile-header'
import { getProfile, getViewer } from '@/app/[usernameSlug]/profile-data'
import { getProfileById } from '@/db/profile'
import { createPublicSupabaseClient } from '@/db/supabase-server'
import {
  AboutSection,
  CommentsSection,
  DonationsSection,
  DonorLink,
  GivingLine,
  HeaderActions,
  ProfileNav,
  ProjectsSection,
  SECTIONS,
  TransactionsSection,
} from '@/app/[usernameSlug]/sections/sections'
import { SectionSkeleton } from '@/app/[usernameSlug]/sections/skeletons'
import { OldTabLink } from '@/app/[usernameSlug]/sections/old-tab-link'

export async function generateMetadata(props: { params: Promise<{ usernameSlug: string }> }) {
  const { usernameSlug } = await props.params
  const profile = await getProfile(usernameSlug)
  if (!profile) return { title: 'Not found' }
  return { title: profile.full_name || profile.username, description: profile.bio || undefined }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A person's profile (E11-E15). Only the profile itself is waited for: the header shows at once, and every
// section streams in on its own as its data arrives (see ./profile-data for what's read and cached).
export default async function UserProfilePage(props: {
  params: Promise<{ usernameSlug: string }>
}) {
  const { usernameSlug } = await props.params
  const [profile, viewer] = await Promise.all([getProfile(usernameSlug), getViewer()])
  if (!profile) {
    // Accounts made before June 2026 had their id as username, so /<id> links are out there; they follow a rename (U9). Sunset in Jan 2027
    const byId = UUID.test(usernameSlug)
      ? await getProfileById(createPublicSupabaseClient(), usernameSlug)
      : undefined
    if (byId) permanentRedirect(`/${encodeURIComponent(byId.username)}`)
    notFound()
  } else if (profile.type === 'fund') {
    // A fund's page is at /funds/<slug> (F1)
    permanentRedirect(fundPath(profile.username))
  } else if (profile.type !== 'individual') {
    return <div>Profile type not supported</div>
  }
  const isOwn = viewer?.id === profile.id
  const sectionProps = { profile, isOwn }

  return (
    // One column, narrow enough to read comfortably; balances live in About.
    <div className="mx-auto w-full max-w-[720px] px-4 pb-16 pt-7 font-light">
      <OldTabLink />
      <div className="flex gap-1.5 text-[13px] text-gray-500">
        <Link href="/people" className="hover:underline">
          People
        </Link>
        <span>/</span>
        <span className="text-gray-900">{profile.full_name || profile.username}</span>
      </div>

      <div className="mt-5">
        <ProfileHeader
          profile={profile}
          isOwnProfile={isOwn}
          email={isOwn ? viewer?.email : undefined}
          actions={
            <Suspense>
              <HeaderActions {...sectionProps} />
            </Suspense>
          }
          links={
            <Suspense>
              <DonorLink {...sectionProps} />
            </Suspense>
          }
          giving={
            <Suspense>
              <GivingLine {...sectionProps} />
            </Suspense>
          }
        />
      </div>

      <Suspense fallback={<SectionNav sections={SECTIONS.map((s) => ({ ...s }))} />}>
        <ProfileNav {...sectionProps} />
      </Suspense>

      <main className="flex flex-col gap-16 pt-8">
        <Suspense fallback={<SectionSkeleton id="about" shape="text" />}>
          <AboutSection {...sectionProps} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton id="projects" title="Projects" shape="cards" />}>
          <ProjectsSection {...sectionProps} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton id="comments" title="Comments" shape="text" />}>
          <CommentsSection {...sectionProps} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton id="donations" title="Donations" shape="rows" />}>
          <DonationsSection {...sectionProps} />
        </Suspense>
        <Suspense
          fallback={<SectionSkeleton id="transactions" title="Transactions" shape="rows" />}
        >
          <TransactionsSection {...sectionProps} />
        </Suspense>
      </main>
    </div>
  )
}

import Link from 'next/link'
import { requireAdmin } from '@/lib/require-admin'
import { createAdminClient } from '@/db/supabase-admin'
import { ProfileKarmaBreakdown, ProjectKarmaBreakdown } from '@/utils/karma'
import { PageHeader, PersonLink, Table, Td, Th, Tr, ViewTabs, linkClass } from '../ui'
import { RecomputeKarmaButton } from './recompute-button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Karma' }

const fmt = (n: number | null | undefined) =>
  n == null ? '' : Math.round(n).toLocaleString('en-US')
const count = (n: number | undefined) => n?.toLocaleString('en-US')

export default async function AdminKarmaPage(props: { searchParams: Promise<{ view?: string }> }) {
  await requireAdmin()
  const { view } = await props.searchParams
  const showProjects = view === 'projects'
  const path = '/admin/karma'
  const { data: latest } = await createAdminClient()
    .from('profiles')
    .select('karma_updated_at')
    .order('karma', { ascending: false })
    .limit(1)
    .maybeSingle()
    .throwOnError()

  return (
    <>
      <PageHeader
        title="Karma"
        description={
          <>
            Last computed:{' '}
            {latest?.karma_updated_at ? new Date(latest.karma_updated_at).toUTCString() : 'never'}.{' '}
            <Link href="/about/karma" className="text-orange-600 hover:underline">
              How it&apos;s calculated
            </Link>
          </>
        }
      >
        <RecomputeKarmaButton />
      </PageHeader>
      <ViewTabs
        current={showProjects ? `${path}?view=projects` : path}
        tabs={[
          { label: 'Top 100 people', href: path },
          { label: 'Top 100 projects', href: `${path}?view=projects` },
        ]}
      />
      {showProjects ? <TopProjects /> : <TopPeople />}
    </>
  )
}

async function TopPeople() {
  const { data: profiles } = await createAdminClient()
    .from('profiles')
    .select('id, username, full_name, karma, karma_breakdown')
    .order('karma', { ascending: false })
    .limit(100)
    .throwOnError()
  return (
    <Table>
      <thead>
        <tr>
          <Th right>#</Th>
          <Th>Person</Th>
          <Th right>Karma</Th>
          <Th right>From giving</Th>
          <Th right>From receiving</Th>
          <Th right>From votes</Th>
          <Th right>From reacts</Th>
          <Th right>Projects donated to</Th>
          <Th right>Votes</Th>
          <Th right>Reacts</Th>
        </tr>
      </thead>
      <tbody>
        {(profiles ?? []).map((p, i) => {
          const b = p.karma_breakdown as ProfileKarmaBreakdown | null
          return (
            <Tr key={p.id}>
              <Td right className="text-gray-400">
                {i + 1}
              </Td>
              <Td className="max-w-[20rem] truncate">
                <PersonLink username={p.username} name={p.full_name} />
              </Td>
              <Td right className="font-semibold text-gray-900">
                {fmt(p.karma)}
              </Td>
              <Td right>{fmt(b?.donationsGiven)}</Td>
              <Td right>{fmt(b?.donationsReceived)}</Td>
              <Td right>{fmt(b?.votes)}</Td>
              <Td right>{fmt(b?.reacts)}</Td>
              <Td right>{count(b?.projectsDonatedTo)}</Td>
              <Td right>{count(b?.voteCount)}</Td>
              <Td right>{count(b?.reactCount)}</Td>
            </Tr>
          )
        })}
      </tbody>
    </Table>
  )
}

async function TopProjects() {
  const { data: projects } = await createAdminClient()
    .from('projects')
    .select('id, title, slug, stage, karma, karma_breakdown')
    .order('karma', { ascending: false })
    .limit(100)
    .throwOnError()
  return (
    <Table>
      <thead>
        <tr>
          <Th right>#</Th>
          <Th>Project</Th>
          <Th>Stage</Th>
          <Th right>Karma</Th>
          <Th right>Votes</Th>
          <Th right>Comments</Th>
          <Th right>Donations</Th>
          <Th right>Creator prior</Th>
          <Th right>Donors</Th>
          <Th>Accepting donations</Th>
        </tr>
      </thead>
      <tbody>
        {(projects ?? []).map((p, i) => {
          const b = p.karma_breakdown as ProjectKarmaBreakdown | null
          return (
            <Tr key={p.id}>
              <Td right className="text-gray-400">
                {i + 1}
              </Td>
              <Td className="max-w-[24rem] truncate" title={p.title}>
                <Link prefetch={false} href={`/projects/${p.slug}`} className={linkClass}>
                  {p.title}
                </Link>
              </Td>
              <Td className="whitespace-nowrap text-gray-500">{p.stage}</Td>
              <Td right className="font-semibold text-gray-900">
                {fmt(p.karma)}
              </Td>
              <Td right>{fmt(b?.votes)}</Td>
              <Td right>{fmt(b?.comments)}</Td>
              <Td right>{fmt(b?.donations)}</Td>
              <Td right>{fmt(b?.creator)}</Td>
              <Td right>{count(b?.donorCount)}</Td>
              <Td className="text-gray-500">{b ? (b.acceptingDonations ? 'Yes' : 'No') : ''}</Td>
            </Tr>
          )
        })}
      </tbody>
    </Table>
  )
}

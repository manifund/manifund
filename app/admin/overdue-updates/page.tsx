import Link from 'next/link'
import { format, formatDistanceToNowStrict } from 'date-fns'
import { requireAdmin } from '@/lib/require-admin'
import type { listOverdueProjects } from '@/lib/update-accountability'
import { listOverdue } from '../data'
import { UpdateActionButton } from '../update-action-button'
import { MarkOverdueButton } from '../mark-overdue-button'
import { Empty, linkClass, PageHeader, PersonLink, Pill, Table, Td, Th, Tr, ViewTabs } from '../ui'
import { dollars } from '../utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Overdue updates' }

// What the agreement says the recipient is. Only agreements signed since July 2026 record an
// entity class; older organizations signed as individuals.
const RECIPIENT_KIND_LABELS: Record<string, string> = {
  individual: 'individual (per agreement)',
  organization: 'organization',
  us_501c3: '501(c)(3) per agreement',
  us_nonprofit_other: 'US nonprofit (not 501(c)(3))',
  us_for_profit: 'US for-profit',
  foreign_org: 'non-US organization',
}

// P27: projects whose required progress update is two weeks past due (the creator got all three
// reminders), and projects already marked overdue. Email them; if they still don't post, mark the
// report overdue (P30). Posting an update takes a project off this list (P31).
export default async function OverdueUpdatesPage(props: {
  searchParams: Promise<{ view?: string }>
}) {
  await requireAdmin()
  const { view } = await props.searchParams
  const projects = await listOverdue()
  const toFollowUp = projects.filter((p) => !p.reportOverdueAt)
  const marked = projects.filter((p) => p.reportOverdueAt)
  const showMarked = view === 'marked'
  const path = '/admin/overdue-updates'

  return (
    <>
      <PageHeader title="Overdue updates" />
      <ViewTabs
        current={showMarked ? `${path}?view=marked` : path}
        tabs={[
          { label: 'Needs follow-up', href: path, count: toFollowUp.length },
          { label: 'Marked overdue', href: `${path}?view=marked`, count: marked.length },
        ]}
      />
      <p className="mb-4 max-w-3xl text-sm text-gray-500">
        {showMarked
          ? 'Shown publicly; no donations, withdrawals or new projects until they post an update.'
          : 'The creator got reminders on the due date, a week later and two weeks later (projects already overdue before December 2026 got none, and are listed straight away). Email them (and the signatory, if different); if they still don’t post, mark the report overdue. If the recipient is a 501(c)(3), make updates optional instead.'}
      </p>
      <OverdueTable projects={showMarked ? marked : toFollowUp} />
    </>
  )
}

function OverdueTable(props: { projects: Awaited<ReturnType<typeof listOverdueProjects>> }) {
  if (!props.projects.length) return <Empty>No projects here.</Empty>
  return (
    <Table>
      <thead>
        <tr>
          <Th>Project</Th>
          <Th>Creator</Th>
          <Th right>Raised</Th>
          <Th>Due</Th>
          <Th right>Reminders</Th>
          <Th>Followed up</Th>
          <Th />
        </tr>
      </thead>
      <tbody className="align-top">
        {props.projects.map((p) => {
          const emails = [p.creatorEmail, p.signatoryEmail].filter(
            (e, i, all): e is string => !!e && all.indexOf(e) === i
          )
          const mailto = `mailto:${emails.join(',')}?subject=${encodeURIComponent(
            `Progress update on "${p.title}"`
          )}`
          return (
            <Tr key={p.id}>
              <Td className="min-w-[14rem]">
                <Link
                  href={`/projects/${p.slug}`}
                  className={`line-clamp-2 ${linkClass}`}
                  title={p.title}
                >
                  {p.title}
                </Link>
                {p.hidden && (
                  <span title="Its creator can’t post updates until it’s unhidden">
                    <Pill>Hidden, so can’t post updates</Pill>
                  </span>
                )}
                <div className="text-xs text-gray-500">every {p.updateIntervalMonths} months</div>
              </Td>
              <Td className="min-w-[12rem]">
                <PersonLink username={p.creator.username} name={p.creator.full_name} />
                {p.recipientKind && (
                  <div
                    className={
                      p.recipientKind === 'us_501c3'
                        ? 'text-xs font-semibold text-emerald-700'
                        : 'text-xs text-gray-500'
                    }
                  >
                    {RECIPIENT_KIND_LABELS[p.recipientKind] ?? p.recipientKind}
                  </div>
                )}
                {p.signatoryEmail && p.signatoryEmail !== p.creatorEmail && (
                  <div className="text-xs text-gray-500">signatory: {p.signatoryEmail}</div>
                )}
              </Td>
              <Td right className="font-medium text-gray-900">
                {dollars(p.amountRaised)}
              </Td>
              <Td className="whitespace-nowrap">
                {format(p.due, 'MMM d, yyyy')}
                <div className="text-xs text-gray-500">{formatDistanceToNowStrict(p.due)} ago</div>
              </Td>
              <Td right>{p.remindersSent}</Td>
              <Td className="whitespace-nowrap">
                {p.followedUpAt ? format(new Date(p.followedUpAt), 'MMM d') : '—'}
              </Td>
              <Td className="min-w-[17rem]">
                <div className="flex flex-wrap gap-2">
                  {emails.length > 0 && (
                    <a
                      href={mailto}
                      className="inline-flex items-center rounded-md bg-gray-100 px-2 py-1.5 text-xs font-medium text-gray-500 shadow-sm hover:bg-gray-200"
                    >
                      Email
                    </a>
                  )}
                  {!p.reportOverdueAt && !p.followedUpAt && (
                    <UpdateActionButton
                      action="followed_up"
                      projectId={p.id}
                      label="Mark followed up"
                    />
                  )}
                  {!p.reportOverdueAt && !p.hidden && (
                    <MarkOverdueButton projectId={p.id} title={p.title} />
                  )}
                  {!p.reportOverdueAt && (
                    <UpdateActionButton
                      action="updates_optional"
                      projectId={p.id}
                      label="501(c)(3): updates optional"
                    />
                  )}
                  {(p.reportOverdueAt || p.followedUpAt) && (
                    <UpdateActionButton action="clear" projectId={p.id} label="Clear" />
                  )}
                </div>
              </Td>
            </Tr>
          )
        })}
      </tbody>
    </Table>
  )
}

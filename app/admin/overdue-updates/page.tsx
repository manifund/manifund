import Link from 'next/link'
import { format, formatDistanceToNowStrict } from 'date-fns'
import { requireAdmin } from '@/lib/require-admin'
import { listOverdueProjects } from '@/lib/update-accountability'
import { UpdateActionButton } from '../update-action-button'
import { formatMoney } from '@/utils/formatting'

export const dynamic = 'force-dynamic'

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
export default async function OverdueUpdatesPage() {
  await requireAdmin()
  const projects = await listOverdueProjects()
  const toFollowUp = projects.filter((p) => !p.reportOverdueAt)
  const marked = projects.filter((p) => p.reportOverdueAt)

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-1 text-lg font-semibold">Needs follow-up ({toFollowUp.length})</h2>
        <p className="mb-3 text-sm text-gray-500">
          The creator got reminders on the due date, a week later and two weeks later (projects
          already overdue before December 2026 got none, and are listed straight away). Email them
          (and the signatory, if different); if they still don’t post, mark the report overdue. If
          the recipient is a 501(c)(3), make updates optional instead.
        </p>
        <OverdueTable projects={toFollowUp} />
      </section>
      <section>
        <h2 className="mb-1 text-lg font-semibold">Marked overdue ({marked.length})</h2>
        <p className="mb-3 text-sm text-gray-500">
          Shown publicly; no donations, withdrawals or new projects until they post an update.
        </p>
        <OverdueTable projects={marked} />
      </section>
    </div>
  )
}

function OverdueTable(props: { projects: Awaited<ReturnType<typeof listOverdueProjects>> }) {
  if (!props.projects.length) return <p className="text-sm text-gray-500">None.</p>
  // Scrolls on its own, so the next list is a glance away rather than a long scroll down.
  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_rgb(229,231,235)]">
          <tr>
            <th className="p-2 text-left">Project</th>
            <th className="p-2 text-left">Creator</th>
            <th className="p-2 text-left">Raised</th>
            <th className="p-2 text-left">Due</th>
            <th className="p-2 text-left">Reminders</th>
            <th className="p-2 text-left">Followed up</th>
            <th className="p-2 text-left">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 align-top">
          {props.projects.map((p) => {
            const emails = [p.creatorEmail, p.signatoryEmail].filter(
              (e, i, all): e is string => !!e && all.indexOf(e) === i
            )
            const mailto = `mailto:${emails.join(',')}?subject=${encodeURIComponent(
              `Progress update on "${p.title}"`
            )}`
            return (
              <tr key={p.id}>
                <td className="w-64 min-w-[12rem] max-w-[16rem] whitespace-normal p-2">
                  <Link
                    href={`/projects/${p.slug}`}
                    className="line-clamp-2 font-medium text-gray-900"
                    title={p.title}
                  >
                    {p.title}
                  </Link>
                  {p.hidden && (
                    <span className="mt-0.5 inline-block rounded bg-gray-100 px-1.5 text-xs text-gray-600">
                      Hidden: can’t post updates until unhidden
                    </span>
                  )}
                  <div className="text-xs text-gray-500">every {p.updateIntervalMonths} months</div>
                </td>
                <td className="p-2">
                  <Link href={`/${p.creator.username}`}>{p.creator.full_name}</Link>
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
                </td>
                <td className="whitespace-nowrap p-2 text-sm tabular-nums">
                  {formatMoney(p.amountRaised)}
                </td>
                <td className="p-2 text-sm">
                  {format(p.due, 'MMM d, yyyy')}
                  <div className="text-xs text-gray-500">
                    {formatDistanceToNowStrict(p.due)} ago
                  </div>
                </td>
                <td className="p-2 text-sm">{p.remindersSent}</td>
                <td className="p-2 text-sm">
                  {p.followedUpAt ? format(new Date(p.followedUpAt), 'MMM d') : '—'}
                </td>
                <td className="min-w-[14rem] whitespace-normal p-2">
                  <div className="flex flex-wrap gap-2">
                    {emails.length > 0 && (
                      <a
                        href={mailto}
                        className="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600 hover:bg-gray-200"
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
                      <UpdateActionButton
                        action="mark_overdue"
                        projectId={p.id}
                        label="Mark report overdue"
                        color="rose"
                        confirm={`Mark "${p.title}" as report overdue? This is public, posts an admin note, and blocks donations to it and withdrawals and new projects by its creator until they post an update.`}
                      />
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
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

import NoAccess from '../no-access'
import { type ReactNode, Suspense } from 'react'
import { createAdminClient } from '@/db/supabase-admin'
import { getAdmin } from '@/lib/require-admin'
import { AdminNav, type NavGroup } from './admin-nav'
import { listOverdue, listProposalsToApprove } from './data'

export const metadata = { title: { default: 'Admin', template: '%s | Manifund admin' } }

// How many items wait in a review queue; each loads on its own, after the page's frame.
async function QueueCount(props: { load: () => Promise<number> }) {
  const count = await props.load()
  if (!count) return <span className="text-xs tabular-nums text-gray-300">0</span>
  return (
    <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-medium tabular-nums text-white">
      {count}
    </span>
  )
}

const waiting = (load: () => Promise<number>) => (
  <Suspense fallback={<span className="h-1.5 w-1.5 rounded-full bg-gray-200" />}>
    <QueueCount load={load} />
  </Suspense>
)

const rows = (table: 'comment_reports' | 'account_holds' | 'comments') =>
  createAdminClient().from(table).select('*', { count: 'exact', head: true })

const GROUPS: NavGroup[] = [
  {
    name: 'To review',
    items: [
      {
        name: 'Approvals',
        path: '/admin/approvals',
        count: waiting(
          async () => (await listProposalsToApprove()).filter((p) => !p.alerts_paused).length
        ),
      },
      {
        name: 'Comments',
        path: '/admin/comment-reports',
        count: waiting(
          async () => (await rows('comment_reports').is('resolved_at', null)).count ?? 0
        ),
      },
      {
        name: 'Held accounts',
        path: '/admin/held-accounts',
        count: waiting(
          async () =>
            (await rows('account_holds').not('held_at', 'is', null).is('cleared_at', null)).count ??
            0
        ),
      },
      {
        name: 'Updates to read',
        path: '/admin/updates',
        count: waiting(
          async () =>
            (
              await rows('comments')
                .in('special_type', ['progress update', 'final report'])
                .is('admin_seen_at', null)
                .is('deleted_at', null)
            ).count ?? 0
        ),
      },
      {
        name: 'Overdue updates',
        path: '/admin/overdue-updates',
        count: waiting(async () => (await listOverdue()).filter((p) => !p.reportOverdueAt).length),
      },
    ],
  },
  {
    name: 'Records',
    items: [
      { name: 'Users', path: '/admin/users' },
      { name: 'Transactions', path: '/admin/transactions' },
      { name: 'Projects', path: '/admin/projects' },
    ],
  },
  {
    name: 'More',
    items: [
      { name: 'Community Choice', path: '/admin/community-choice' },
      { name: 'Karma', path: '/admin/karma' },
      { name: 'Tools', path: '/admin/tools' },
    ],
  },
]

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getAdmin()
  if (!user) return <NoAccess />

  return (
    <div className="fixed inset-0 flex flex-col bg-gray-50 lg:flex-row">
      <AdminNav groups={GROUPS} email={user.email} />
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
        <div className="mx-auto max-w-7xl">{children}</div>
      </div>
    </div>
  )
}

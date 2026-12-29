import Link from 'next/link'
import { format } from 'date-fns'
import type { JSONContent } from '@tiptap/core'
import { createAdminClient } from '@/db/supabase-admin'
import { requireAdmin } from '@/lib/require-admin'
import { toPlaintext } from '@/utils/tiptap-parsing'
import { Empty, PageHeader } from '../ui'
import { UpdateActionButton } from '../update-action-button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Updates to read' }

// P32: progress updates and final reports no admin has read yet. Reacting to one or replying to
// it on the project page marks it read; so does "Mark read" here.
export default async function UnreadUpdatesPage() {
  await requireAdmin()
  const { data: updates } = await createAdminClient()
    .from('comments')
    .select(
      'id, content, created_at, special_type, projects(title, slug), profiles!comments_commenter_fkey(username, full_name)'
    )
    .in('special_type', ['progress update', 'final report'])
    .is('admin_seen_at', null)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(100)
    .throwOnError()

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <PageHeader
          title="Updates to read"
          count={updates?.length ?? 0}
          description="Replying or reacting on the project page marks an update read. So does the button here."
        />
        {!updates?.length && <Empty>All caught up: no unread updates.</Empty>}
      </div>
      {(updates ?? []).map((u) => {
        const text = toPlaintext(u.content as JSONContent)
        return (
          <div key={u.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <Link
                  href={`/projects/${u.projects?.slug}?tab=comments#${u.id}`}
                  className="font-semibold text-gray-900 hover:underline"
                >
                  {u.projects?.title}
                </Link>
                <span className="ml-2 text-sm text-gray-500">
                  {u.special_type} by {u.profiles?.full_name},{' '}
                  {format(new Date(u.created_at), 'MMM d, yyyy')}
                </span>
              </div>
              <UpdateActionButton action="mark_seen" commentId={u.id} label="Mark read" />
            </div>
            <p className="line-clamp-6 whitespace-pre-line text-sm text-gray-700">{text}</p>
          </div>
        )
      })}
    </div>
  )
}

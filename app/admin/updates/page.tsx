import Link from 'next/link'
import { format } from 'date-fns'
import type { JSONContent } from '@tiptap/core'
import { createAdminClient } from '@/db/supabase-admin'
import { requireAdmin } from '@/lib/require-admin'
import { toPlaintext } from '@/utils/tiptap-parsing'
import { UpdateActionButton } from '../update-action-button'

export const dynamic = 'force-dynamic'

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

  if (!updates?.length) {
    return <p className="text-sm text-gray-500">All caught up: no unread updates.</p>
  }
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-sm text-gray-500">
        Read each one and reply or react on the project page (either marks it read), or mark it read
        here.
      </p>
      {updates.map((u) => {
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
                  {u.special_type} by {u.profiles?.full_name} ·{' '}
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

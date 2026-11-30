import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { getUser, isAdmin } from '@/db/profile'
import { getProjectBySlug } from '@/db/project'
import { UserAvatarAndBadge } from '@/components/user-link'

export const revalidate = 0

// Everyone who follows a project, and so gets its updates (P33). Follows are public (F2); hidden
// and draft projects only to their owner and admins, as their pages.
export default async function ProjectFollowersPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const supabase = await createServerSupabaseClient()
  const [user, project] = await Promise.all([getUser(supabase), getProjectBySlug(supabase, slug)])
  if (!project) notFound()
  const isPrivate = project.stage === 'hidden' || project.stage === 'draft'
  if (isPrivate && user?.id !== project.creator && !isAdmin(user)) notFound()

  const { data: follows } = await supabase
    .from('project_follows')
    .select(
      'follower_id, profiles!project_follows_follower_id_fkey(id, username, full_name, avatar_url, type, regranter_status, karma)'
    )
    .eq('project_id', project.id)
    .neq('follower_id', project.creator)
    .throwOnError()
  const followers = (follows ?? [])
    .map((f) => f.profiles)
    .filter((p) => !!p)
    .sort((a, b) => b.karma - a.karma) // highest karma first, as in the update reminders

  return (
    <div className="flex flex-col gap-4 p-5">
      <div>
        <Link href={`/projects/${slug}`} className="text-sm text-gray-500 hover:underline">
          ← {project.title}
        </Link>
        <h1 className="mt-1 text-xl font-semibold">
          {followers.length} {followers.length === 1 ? 'follower' : 'followers'}
        </h1>
        <p className="text-sm text-gray-500">
          They get this project&apos;s progress updates by email.
        </p>
      </div>
      {followers.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {followers.map((p) => (
            <li key={p.id}>
              <UserAvatarAndBadge profile={p} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-gray-500">No one follows this project yet.</p>
      )}
    </div>
  )
}

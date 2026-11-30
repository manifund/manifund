'use client'
import { useEffect, useState } from 'react'
import { Avatar } from '@/components/avatar'
import { Tooltip } from '@/components/tooltip'
import { firstName, names, type AudiencePerson, type UpdateAudience } from '@/utils/update-audience'

// Each face shows the person's name on hover and opens their profile in a new tab, so the update
// being written stays open.
function Faces(props: { people: AudiencePerson[] }) {
  return (
    <div className="flex -space-x-1.5">
      {props.people.map((p) => (
        <Tooltip key={p.id} text={p.full_name || p.username}>
          <a
            href={`/${p.username}`}
            target="_blank"
            rel="noreferrer"
            className="block rounded-full"
          >
            <Avatar
              id={p.id}
              username={p.username}
              avatarUrl={p.avatar_url}
              size="xs"
              noLink
              className="ring-2 ring-white transition hover:ring-orange-300"
            />
          </a>
        </Tooltip>
      ))}
    </div>
  )
}

// "Maya, Sam, Lee and 25 others", the others linking to the full list of followers. A new tab,
// so the update being written stays open.
function FollowerNames(props: {
  followers: AudiencePerson[]
  followerCount: number
  slug: string
}) {
  const { followers, followerCount, slug } = props
  const shown = followers.slice(0, 3).map(firstName)
  const rest = followerCount - shown.length
  if (rest <= 0) return <>{names(followers, followerCount)}</>
  return (
    <>
      {shown.join(', ')} and{' '}
      <a
        href={`/projects/${slug}/followers`}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-orange-600 hover:underline"
      >
        {rest} other{rest === 1 ? '' : 's'}
      </a>
    </>
  )
}

// Loaded as soon as the owner's page is up, so the box is ready when they open the form.
export function useUpdateAudience(projectId: string, enabled: boolean) {
  const [audience, setAudience] = useState<UpdateAudience | null>(null)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetch(`/api/update-audience?projectId=${projectId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => !cancelled && data && setAudience(data))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [projectId, enabled])
  return audience
}

// Who will actually read this update (P33): the followers it's emailed to and the Manifund team.
// Named, so the update feels like writing to people rather than filling in a form.
export function UpdateAudienceRow(props: { audience: UpdateAudience | null; slug: string }) {
  const { audience, slug } = props
  if (!audience) return null
  const { followers, followerCount, admins } = audience
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
      <p className="font-medium text-gray-900">Who will read this</p>
      {followerCount > 0 && (
        <div className="flex items-center gap-2">
          <Faces people={followers} />
          <span>
            <FollowerNames followers={followers} followerCount={followerCount} slug={slug} />{' '}
            {followerCount === 1 ? 'follows' : 'follow'} this project and will get it by email.
          </span>
        </div>
      )}
      {admins.length > 0 && (
        <div className="flex items-center gap-2">
          <Faces people={admins} />
          <span>{names(admins, admins.length)} from the Manifund team read every update.</span>
        </div>
      )}
      <p className="text-xs text-gray-500">It’s also posted publicly on your project page.</p>
    </div>
  )
}

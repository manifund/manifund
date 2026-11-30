'use client'
import { useEffect, useState } from 'react'
import { Avatar } from '@/components/avatar'
import type { AudiencePerson, UpdateAudience } from '@/app/api/update-audience/route'

const firstName = (p: AudiencePerson) => p.full_name?.split(' ')[0] || p.username

function names(people: AudiencePerson[], total: number) {
  const shown = people.slice(0, 3).map(firstName)
  const rest = total - shown.length
  if (rest > 0) return `${shown.join(', ')} and ${rest} other${rest === 1 ? '' : 's'}`
  if (shown.length <= 1) return shown.join('')
  return `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
}

function Faces(props: { people: AudiencePerson[] }) {
  return (
    <div className="flex -space-x-1.5">
      {props.people.map((p) => (
        <Avatar
          key={p.id}
          id={p.id}
          username={p.username}
          avatarUrl={p.avatar_url}
          size="xs"
          noLink
          className="ring-2 ring-white"
        />
      ))}
    </div>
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
export function UpdateAudienceRow(props: { audience: UpdateAudience | null }) {
  const { audience } = props
  if (!audience) return null
  const { followers, followerCount, admins } = audience
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
      <p className="font-medium text-gray-900">Who will read this</p>
      {followerCount > 0 && (
        <div className="flex items-center gap-2">
          <Faces people={followers} />
          <span>
            {names(followers, followerCount)} {followerCount === 1 ? 'follows' : 'follow'} this
            project and will get it by email.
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

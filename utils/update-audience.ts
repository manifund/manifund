// Who will read a progress update (P33), as people and as words. Client-safe: no server imports.

export type AudiencePerson = {
  id: string
  username: string
  full_name: string
  avatar_url: string | null
}
export type UpdateAudience = {
  followers: AudiencePerson[] // the first few, people with a photo first
  followerCount: number
  admins: AudiencePerson[]
}

export const firstName = (p: AudiencePerson) => p.full_name?.split(' ')[0] || p.username

// "Maya", "Maya and Sam", "Maya, Sam, Lee and 9 others"
export function names(people: AudiencePerson[], total: number) {
  const shown = people.slice(0, 3).map(firstName)
  const rest = total - shown.length
  if (rest > 0) return `${shown.join(', ')} and ${rest} other${rest === 1 ? '' : 's'}`
  if (shown.length <= 1) return shown.join('')
  return `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
}

// For emails: one sentence naming the readers, or '' if there are none.
export function audienceSentence(audience: UpdateAudience) {
  const { followers, followerCount, admins } = audience
  const parts: string[] = []
  if (followerCount > 0) {
    parts.push(
      `${names(followers, followerCount)} ${followerCount === 1 ? 'follows' : 'follow'} your project and will get your update by email`
    )
  }
  if (admins.length > 0) {
    parts.push(`${names(admins, admins.length)} from the Manifund team read every update`)
  }
  if (!parts.length) return ''
  return `Who will read it: ${parts.join('; ')}.`
}

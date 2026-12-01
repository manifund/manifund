import type { ProfileRoles } from '@/db/profile'

export type DetailKey = 'organizer' | 'scholar' | 'volunteer' | 'worker' | 'senior'
// A detail role is ticked when its answer is a string (maybe still empty), unticked when null.
export type Answers = { donor: boolean } & Record<DetailKey, string | null>

// F24: answers start from the person's profile_roles row, so 2024 claimants see what they said then.
export function prefill(roles?: Partial<ProfileRoles> | null): Answers {
  return {
    donor: !!roles?.donor,
    organizer: roles?.organizer || null,
    scholar: roles?.scholar || null,
    volunteer: roles?.volunteer || null,
    worker: roles?.worker || null,
    senior: roles?.senior || null,
  }
}

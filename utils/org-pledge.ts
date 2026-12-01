// Pledges to an org that has no fundraiser of its own on Manifund (O17–O20). They go to a placeholder project
// that Manifund creates for the org, owned by one shared profile until someone from the org claims it.
export const UNCLAIMED_USERNAME = 'unclaimed-orgs'
export const UNCLAIMED_NAME = 'Unclaimed org'
export const PLACEHOLDER_MIN_FUNDING = 500
export const PLACEHOLDER_FUNDING_GOAL = 1_000_000
// How long a placeholder stays open for pledges before the usual close (P7) declines them.
export const PLACEHOLDER_OPEN_DAYS = 365
export const CLAIM_EMAIL = 'hi@manifund.org'

export const placeholderSlug = (orgSlug: string) => `org-${orgSlug}`

export const isPlaceholder = (project: { profiles?: { username: string } | null }) =>
  project.profiles?.username === UNCLAIMED_USERNAME

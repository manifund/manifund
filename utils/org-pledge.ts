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

// Orgs we don't take pledges for, by org slug, with why.
export const NO_PLEDGES: Record<string, string> = {
  // Community Choice, which participants can pledge from, is funded by AI company employees.
  metr: "METR doesn't accept donations from AI company employees.",
}

// O17: only orgs that take donations on their own site (so they take general donations at all), and not one
// we've turned pledges off for.
export const canPledge = (org: { slug: string; donation_url: string | null }) =>
  !!org.donation_url && !(org.slug in NO_PLEDGES)

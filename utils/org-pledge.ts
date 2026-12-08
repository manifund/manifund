import type { FullProject } from '@/db/project'
import { fundingLeft } from '@/utils/donation-limits'
import { getAmountRaised } from '@/utils/math'

// Pledges to an org that has no fundraiser of its own on Manifund (O17–O20). They go to a placeholder project
// that Manifund creates for the org, owned by one shared profile until someone from the org claims it.
export const UNCLAIMED_USERNAME = 'unclaimed-orgs'
// Shown as the owner of every placeholder (O19): Manifund's logo, name and official badge, so the page reads as
// Manifund's own rather than an impostor's.
export const UNCLAIMED_NAME = 'Manifund placeholder'
export const UNCLAIMED_AVATAR = '/manifund-avatar.png'
export const PLACEHOLDER_MIN_FUNDING = 500
export const PLACEHOLDER_FUNDING_GOAL = 1_000_000
// How long a placeholder stays open for pledges before the usual close (P7) declines them.
export const PLACEHOLDER_OPEN_DAYS = 365
export const CLAIM_EMAIL = 'hi@manifund.org'

export const placeholderSlug = (orgSlug: string) => `org-${orgSlug}`

export const isPlaceholder = (project: { profiles?: { username: string } | null }) =>
  project.profiles?.username === UNCLAIMED_USERNAME

// O2: a project of the org's that can still take money: a proposal, or an active project short of its goal. A
// fully funded active project is done fundraising even though it's still active.
export const takesDonations = (project: FullProject) =>
  project.stage === 'proposal' ||
  (project.stage === 'active' &&
    fundingLeft(project.funding_goal, getAmountRaised(project, project.bids, project.txns)) > 0)

// Orgs we don't take pledges for, by org slug, with why.
export const NO_PLEDGES: Record<string, string> = {
  // Community Choice, which participants can pledge from, is funded by AI company employees.
  metr: "METR doesn't accept donations from AI company employees.",
  // Pledges pool money from anyone on Manifund, so we can't vouch for who it came from.
  'secure-ai-project':
    'Secure AI Project only accepts donations from US citizens and permanent residents.',
  'foundation-for-secure-ai':
    'Foundation for Secure AI only accepts donations from US citizens and permanent residents.',
}

// O17: only orgs that take donations on their own site (so they take general donations at all), and not one
// we've turned pledges off for.
export const canPledge = (org: { slug: string; donation_url: string | null }) =>
  !!org.donation_url && !(org.slug in NO_PLEDGES)

// O22: once a placeholder is approved, the donations it receives sit in the unclaimed account until an admin pays
// the org through normal channels and records it: a withdrawal from that account, tagged with the placeholder.
// The account is shared by every placeholder, so what's owed is counted per project.
export function placeholderPayouts(
  project: { id: string; creator: string },
  txns: {
    from_id: string | null
    to_id: string
    amount: number
    token: string
    type: string | null
    project: string | null
  }[]
) {
  const usd = txns.filter((txn) => txn.token === 'USD' && txn.project === project.id)
  const received = usd
    .filter((txn) => txn.type === 'project donation' && txn.to_id === project.creator)
    .reduce((sum, txn) => sum + txn.amount, 0)
  const paidOut = usd
    .filter((txn) => txn.type === 'withdraw' && txn.from_id === project.creator)
    .reduce((sum, txn) => sum + txn.amount, 0)
  return { received, paidOut, owed: Math.max(0, received - paidOut) }
}

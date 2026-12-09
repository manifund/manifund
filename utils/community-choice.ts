// Community Choice 2026: every figure and date for the round lives here (F13).
// Participants claim an allowance from the fund and give it to projects as the fund.

export const CC_FUND_USERNAME = 'community-choice'

// Giving Tuesday, 2026-12-01, to the end of Dec 9 anywhere on Earth (UTC-12), extended a day from Dec 8.
export const CC_START = new Date('2026-12-01T00:00:00Z')
export const CC_END = new Date('2026-12-10T12:00:00Z')
// How the deadline reads in copy
export const CC_END_LABEL = 'the end of December 9, anywhere on Earth'

// Total allowances the round hands out, reviewer bonuses included; first come, first served.
export const CC_CAP = 100_000
export const CC_ROLE_AMOUNT = 50
export const CC_REVIEWER_AMOUNT = 100
export const CC_REVIEW_MIN_WORDS = 250
// A review Pangram reads as at least this share AI-written or AI-assisted earns no Reviewer bonus (F40).
export const CC_REVIEW_MAX_AI_FRACTION = 0.5
// Preset amounts in the giving widget when giving from the Community Choice fund, as a participant or an admin
export const CC_PRESETS = [50, 100, 200, 500]
// Insider: had a Manifund account before the round.
export const CC_INSIDER_BEFORE = new Date('2026-12-01T00:00:00Z')

// Shown once the cap is reached. TODO(Austin): the waitlist form's link.
export const CC_WAITLIST_URL: string | null = null

// Wording from the launch email (Notion draft). `field` is the profile_roles column;
// attested roles with `detail` ask the person to say a line about it.
export type CcRole = {
  key: 'member' | 'donor' | 'organizer' | 'scholar' | 'volunteer' | 'worker' | 'senior' | 'insider'
  name: string
  description: string
  // how the role is granted
  kind: 'automatic' | 'checkbox' | 'detail' | 'computed'
  placeholder?: string
}

export const CC_ROLES: CcRole[] = [
  {
    key: 'member',
    name: 'Member',
    description: '$50 for everyone who signs up',
    kind: 'automatic',
  },
  {
    key: 'donor',
    name: 'Donor',
    description: '$50 for donating or pledging 10% of your income',
    kind: 'checkbox',
  },
  {
    key: 'organizer',
    name: 'Organizer',
    description: '$50 for organizing any EA or AI safety group',
    kind: 'detail',
    placeholder: 'Which group?',
  },
  {
    key: 'scholar',
    name: 'Scholar',
    description: '$50 for having 100 or more karma on EA Forum or Lesswrong',
    kind: 'detail',
    placeholder: 'Link to your EA Forum or LessWrong profile',
  },
  {
    key: 'volunteer',
    name: 'Volunteer',
    description: '$50 for volunteering at an event like Manifest, LessOnline, or EAG(x)',
    kind: 'detail',
    placeholder: 'Which event?',
  },
  {
    key: 'worker',
    name: 'Worker',
    description: '$50 for working 3+ months full time in EA or AI safety',
    kind: 'detail',
    placeholder: 'Where, and what did you do?',
  },
  {
    key: 'senior',
    name: 'Senior',
    description: '$50 for having done any of the above prior to 2022',
    kind: 'detail',
    placeholder: 'Which, and when?',
  },
  {
    key: 'insider',
    name: 'Insider',
    description: '$50 if you had a Manifund account before Dec 2026',
    kind: 'computed',
  },
]

export const CC_REVIEWER = {
  name: 'Reviewer',
  description:
    '$100 for writing a 250+ word review of one charity or project on Manifund—you can post your review as a comment on the project page or on https://manifund.org/orgs. It has to be in your own words: reviews that read as AI-written don’t earn it',
}

export function isRoundOpen(now = new Date()) {
  return now >= CC_START && now < CC_END
}

// The roles a claim is worth, given what the person ticked and when their account was made.
export type CcClaim = {
  donor?: boolean
  organizer?: string | null
  scholar?: string | null
  volunteer?: string | null
  worker?: string | null
  senior?: string | null
}

export function claimedRoleKeys(claim: CcClaim, accountCreatedAt: Date): CcRole['key'][] {
  const keys: CcRole['key'][] = ['member']
  if (claim.donor) keys.push('donor')
  for (const key of ['organizer', 'scholar', 'volunteer', 'worker', 'senior'] as const) {
    if (claim[key]?.trim()) keys.push(key)
  }
  if (accountCreatedAt < CC_INSIDER_BEFORE) keys.push('insider')
  return keys
}

export function claimAmount(keys: CcRole['key'][]) {
  return keys.length * CC_ROLE_AMOUNT
}

export function countWords(text: string) {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}

// F40: whether a Pangram score counts a review as AI-written. AI-assisted text counts too: a review that is a third
// AI-written and a third AI-assisted isn't the person's own writing.
export function isAiWrittenReview(score: { fraction_ai: number; fraction_ai_assisted: number }) {
  return score.fraction_ai + score.fraction_ai_assisted >= CC_REVIEW_MAX_AI_FRACTION
}

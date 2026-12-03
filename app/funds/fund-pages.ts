import { CC_END, CC_FUND_USERNAME, CC_ROLE_AMOUNT } from '@/utils/community-choice'
import { CC_MAX_PER_PERSON, formatGivingDay } from '@/db/community-choice'

// What a fund's page shows beyond its profile: a cover, a one-line mission and the facts in its side card.
// Keyed by the fund's username. A fund without an entry gets its avatar as the cover and no facts.
export type FundPageExtras = {
  cover?: string
  mission?: string
  facts?: { label: string; value: string }[]
  // Leave out the Applications section and its tab, for a fund that considers any public proposal
  hideApplications?: boolean
  // Leave out "Run by" (cover, index card, preview card); the admins can still give from and withdraw for the fund
  hideAdmins?: boolean
  // List it with the past programs on /funds (F10), not as a card with the funds
  past?: boolean
}

export const FUND_PAGES: Record<string, FundPageExtras> = {
  'acx-grants': {
    mission: "Microgrants for ACX reader's charity & science projects",
  },
  GeneralRegranting: { past: true },
  sunlight: {
    // Rehosted from Midjourney, whose CDN refuses server fetches (the preview card needs one)
    cover:
      'https://fkousziwzbnkdkldjper.supabase.co/storage/v1/object/public/image-uploads/funds/sunlight-cover.jpg',
    mission: 'Fast, transparent, early-stage grants for AI safety',
    facts: [
      { label: 'Grant sizes', value: '$1k to $50k' },
      { label: 'Decisions', value: 'Within a week' },
      { label: 'Focus', value: 'AI safety' },
      { label: 'Fee', value: '5% of donations' },
    ],
    hideApplications: true,
  },
  // Its About is the falcon-fund cause's description, copied to the profile when it became a fund
  falcon: {
    cover:
      'https://fkousziwzbnkdkldjper.supabase.co/storage/v1/object/public/round-header-images/falcon-fund/erik-van-dijk-falcon-3x1.jpg',
    mission: 'AI-pilled grants for Animal Welfare',
    facts: [
      { label: 'Grant sizes', value: '$25k to $150k' },
      { label: 'Decisions', value: 'Within a week' },
      { label: 'Focus', value: 'Animal welfare and AI' },
      { label: 'Fee', value: '5% of donations' },
    ],
  },
  // Community Choice 2026 (F30)
  [CC_FUND_USERNAME]: {
    // Rehosted from Midjourney, like Sunlight's
    cover:
      'https://fkousziwzbnkdkldjper.supabase.co/storage/v1/object/public/image-uploads/funds/community-choice-cover-2.jpg',
    mission: "This Giving Season, we're inviting the community to help direct $100k to charities",
    facts: [
      // Short value: the preview card (F12) has room for two narrow facts
      { label: 'Ends', value: formatGivingDay(CC_END, 'short') },
      { label: 'Per person', value: `$${CC_ROLE_AMOUNT}–$${CC_MAX_PER_PERSON}` },
      { label: 'Funded by', value: 'Joel Becker and Ross Rheingans-Yoo' },
    ],
    hideApplications: true,
    hideAdmins: true,
  },
}

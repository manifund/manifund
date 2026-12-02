// A fixed color per fund, for marking the gifts someone directed through it (profile Donations). Orange is
// Manifund's own accent, so no fund gets it. Class names are spelled out in full so Tailwind keeps them.
export type FundColor = {
  stripe: string // the bar on the left of a row
  dot: string
  pill: string // an unselected filter pill
  pillOn: string // the selected one
}

const PALETTE = {
  teal: {
    stripe: 'bg-teal-500',
    dot: 'bg-teal-500',
    pill: 'bg-teal-50 text-teal-800 ring-teal-200 hover:bg-teal-100',
    pillOn: 'bg-teal-600 text-white ring-teal-600',
  },
  violet: {
    stripe: 'bg-violet-500',
    dot: 'bg-violet-500',
    pill: 'bg-violet-50 text-violet-800 ring-violet-200 hover:bg-violet-100',
    pillOn: 'bg-violet-600 text-white ring-violet-600',
  },
  sky: {
    stripe: 'bg-sky-500',
    dot: 'bg-sky-500',
    pill: 'bg-sky-50 text-sky-800 ring-sky-200 hover:bg-sky-100',
    pillOn: 'bg-sky-600 text-white ring-sky-600',
  },
  rose: {
    stripe: 'bg-rose-500',
    dot: 'bg-rose-500',
    pill: 'bg-rose-50 text-rose-800 ring-rose-200 hover:bg-rose-100',
    pillOn: 'bg-rose-600 text-white ring-rose-600',
  },
  lime: {
    stripe: 'bg-lime-500',
    dot: 'bg-lime-500',
    pill: 'bg-lime-50 text-lime-800 ring-lime-200 hover:bg-lime-100',
    pillOn: 'bg-lime-600 text-white ring-lime-600',
  },
  indigo: {
    stripe: 'bg-indigo-500',
    dot: 'bg-indigo-500',
    pill: 'bg-indigo-50 text-indigo-800 ring-indigo-200 hover:bg-indigo-100',
    pillOn: 'bg-indigo-600 text-white ring-indigo-600',
  },
} satisfies Record<string, FundColor>

const BY_FUND: Record<string, keyof typeof PALETTE> = {
  'community-choice': 'teal',
  sunlight: 'violet',
  'acx-grants': 'sky',
  GeneralRegranting: 'indigo',
}

// Funds without a fixed color get one from the palette by their username, so it stays the same everywhere
export function fundColor(username: string): FundColor {
  const fixed = BY_FUND[username]
  if (fixed) return PALETTE[fixed]
  const names = Object.keys(PALETTE) as (keyof typeof PALETTE)[]
  let hash = 0
  for (const char of username) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return PALETTE[names[hash % names.length]]
}

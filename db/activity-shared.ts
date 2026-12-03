// Types and constants for /stats activity data, safe to import from client components

export type ActivityPeriod = 'month' | 'quarter' | 'week'
export const ACTIVITY_KINDS = [
  'comment',
  'offer',
  'donation',
  'project',
  'deposit',
  'withdraw',
  'follow',
] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export type ActivityRow = {
  period: string // yyyy-mm-dd, the period's first day (UTC)
  writers: number
  newWriters: number
  byKind: Partial<Record<ActivityKind, number>>
}

// Of the people whose first write was in `cohort` (a month), how many wrote again `monthsLater` months on.
// Index 0 of `people` is the cohort's size.
export type RetentionCohort = { cohort: string; people: number[] }

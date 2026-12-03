import { unstable_cache } from 'next/cache'
import { createPublicSupabaseClient } from './supabase-server'

// How many people wrote something on Manifund per period (public.get_activity over analytics.write_actions,
// the same rows PostHog's "Active users (writers)" dashboard reads). Counts only, no user ids.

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

async function getActivity(period: ActivityPeriod): Promise<ActivityRow[]> {
  const { data, error } = await createPublicSupabaseClient().rpc('get_activity', {
    p_period: period,
  })
  if (error) throw error
  const rows = new Map<string, ActivityRow>()
  for (const r of data ?? []) {
    const row = rows.get(r.period) ?? { period: r.period, writers: 0, newWriters: 0, byKind: {} }
    if (r.kind === 'all') {
      row.writers = r.writers
      row.newWriters = r.new_writers
    } else {
      row.byKind[r.kind as ActivityKind] = r.writers
    }
    rows.set(r.period, row)
  }
  return [...rows.values()].sort((a, b) => a.period.localeCompare(b.period))
}

// An hour old at most: the page is a trend, not a live counter
export const getActivityCached = unstable_cache(getActivity, ['activity'], { revalidate: 3600 })

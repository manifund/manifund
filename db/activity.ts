import 'server-only'
import { unstable_cache } from 'next/cache'
import { ActivityKind, ActivityPeriod, ActivityRow, RetentionCohort } from './activity-shared'
import { createPublicSupabaseClient } from './supabase-server'

// How many people wrote something on Manifund per period (public.get_activity over analytics.write_actions,
// the same rows PostHog's "Active users (writers)" dashboard reads). Counts only, no user ids.

async function getActivity(period: ActivityPeriod): Promise<ActivityRow[]> {
  const { data, error } = await createPublicSupabaseClient().rpc('get_activity', {
    p_period: period,
  })
  if (error) throw error
  const rows = new Map<string, ActivityRow>()
  for (const r of data ?? []) {
    const row: ActivityRow = rows.get(r.period) ?? {
      period: r.period,
      writers: 0,
      newWriters: 0,
      byKind: {},
    }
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

async function getRetention(): Promise<RetentionCohort[]> {
  const { data, error } = await createPublicSupabaseClient().rpc('get_retention')
  if (error) throw error
  const cohorts = new Map<string, number[]>()
  for (const r of data ?? []) {
    const people = cohorts.get(r.cohort) ?? []
    people[r.months_later] = r.people
    cohorts.set(r.cohort, people)
  }
  return [...cohorts.entries()]
    .map(([cohort, people]) => ({ cohort, people: Array.from(people, (p) => p ?? 0) }))
    .sort((a, b) => a.cohort.localeCompare(b.cohort))
}

export const getRetentionCached = unstable_cache(getRetention, ['retention'], { revalidate: 3600 })

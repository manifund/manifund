import 'server-only'
import { unstable_cache } from 'next/cache'
import { Period, periodOf } from '@/app/stats/charts/theme'
import { isLikelyAiWritten } from '@/utils/slop'
import { MONEY_SOURCES, MoneySource, SiteRow, SiteStats, TreeGroup } from './stats-shared'
import { createPublicSupabaseClient } from './supabase-server'

// Money, projects and comments per period for /stats, summed here from public tables (a few thousand rows each)

async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
) {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < 1000) return rows
  }
}

const emptyRow = (period: string): SiteRow => ({
  period,
  given: { regrantors: 0, acx: 0, grantmakingAi: 0, aistof: 0, donors: 0 },
  deposits: 0,
  withdrawals: 0,
  funded: 0,
  notFunded: 0,
  open: 0,
  slop: 0,
  comments: 0,
})

function sourceOf(from: { regranter_status: boolean; username: string } | null): MoneySource {
  const named = MONEY_SOURCES.find((s) => 'username' in s && s.username === from?.username)
  if (named) return named.key
  return from?.regranter_status ? 'regrantors' : 'donors'
}

async function getSiteStats(): Promise<SiteStats> {
  const supabase = createPublicSupabaseClient()
  const [donations, flows, projects, comments, projectCauses, titles, causes] = await Promise.all([
    fetchAll((a, b) =>
      supabase
        .from('txns')
        .select(
          'amount, created_at, project, from_id, profiles!txns_from_id_fkey(regranter_status, username)'
        )
        .eq('type', 'project donation')
        .eq('token', 'USD')
        .order('id')
        .range(a, b)
    ),
    fetchAll((a, b) =>
      supabase
        .from('txns')
        .select('amount, created_at, type')
        .in('type', ['deposit', 'withdraw'])
        .eq('token', 'USD')
        .order('id')
        .range(a, b)
    ),
    fetchAll((a, b) =>
      supabase
        .from('projects')
        .select('id, title, slug, created_at, stage, ai_fraction')
        .in('type', ['grant', 'cert'])
        .in('stage', ['proposal', 'active', 'complete', 'not funded'])
        .order('id')
        .range(a, b)
    ),
    fetchAll((a, b) => supabase.from('comments').select('created_at').order('id').range(a, b)),
    fetchAll((a, b) =>
      supabase
        .from('project_causes')
        .select('project_id, cause_slug')
        .order('project_id')
        .order('cause_slug')
        .range(a, b)
    ),
    fetchAll((a, b) =>
      supabase.from('projects').select('id, title, slug, stage').order('id').range(a, b)
    ),
    fetchAll((a, b) =>
      supabase.from('causes').select('slug, title, prize, sort').order('slug').range(a, b)
    ),
  ])

  const build = (period: Period) => {
    const rows = new Map<string, SiteRow>()
    const row = (date: string) => {
      const key = periodOf(date.slice(0, 10), period)
      const r = rows.get(key) ?? emptyRow(key)
      rows.set(key, r)
      return r
    }
    for (const d of donations) {
      const from = d.profiles as { regranter_status: boolean; username: string } | null
      row(d.created_at).given[sourceOf(from)] += d.amount
    }
    for (const f of flows) {
      row(f.created_at)[f.type === 'deposit' ? 'deposits' : 'withdrawals'] += f.amount
    }
    for (const p of projects) {
      const r = row(p.created_at)
      // Same rule as the feed's slop filter: AI-written and no real money behind it
      if (p.stage === 'active' || p.stage === 'complete') r.funded++
      else if (isLikelyAiWritten(p.ai_fraction)) r.slop++
      else if (p.stage === 'proposal') r.open++
      else r.notFunded++
    }
    for (const c of comments) row(c.created_at).comments++
    return [...rows.values()].sort((a, b) => a.period.localeCompare(b.period))
  }

  const raised = new Map<string, number>()
  for (const d of donations) {
    if (d.project) raised.set(d.project, (raised.get(d.project) ?? 0) + d.amount)
  }

  // Treemap: each project under its first topical cause (rounds and funds are causes too, but not topics), or
  // under who gave its money
  const projectInfo = new Map(titles.map((p) => [p.id, p]))
  const topics = new Map(causes.filter((c) => !c.prize).map((c) => [c.slug, c]))
  const causeOf = new Map<string, { slug: string; title: string; sort: number }>()
  for (const pc of projectCauses) {
    const c = topics.get(pc.cause_slug)
    const prev = causeOf.get(pc.project_id)
    if (c && (!prev || c.sort < prev.sort)) causeOf.set(pc.project_id, c)
  }
  const tree = (groupOf: (d: (typeof donations)[number]) => { key: string; name: string }) => {
    const groups = new Map<
      string,
      { name: string; projects: Map<string, { value: number; byYear: Record<number, number> }> }
    >()
    for (const d of donations) {
      if (!d.project) continue
      const g = groupOf(d)
      const group = groups.get(g.key) ?? { name: g.name, projects: new Map() }
      const leaf = group.projects.get(d.project) ?? { value: 0, byYear: {} }
      const year = parseInt(d.created_at.slice(0, 4))
      leaf.value += d.amount
      leaf.byYear[year] = (leaf.byYear[year] ?? 0) + d.amount
      group.projects.set(d.project, leaf)
      groups.set(g.key, group)
    }
    return [...groups.entries()]
      .map(([key, g]): TreeGroup => {
        const leaves = [...g.projects.entries()]
          .filter(([, v]) => v.value > 0)
          .sort((a, b) => b[1].value - a[1].value)
          .map(([id, { value, byYear }]) => {
            const p = projectInfo.get(id)
            // Hidden projects keep their money in the totals but not their name or link
            const visible = p && p.stage !== 'hidden'
            return {
              key: id,
              name: visible ? p.title : 'Hidden project',
              slug: visible ? p.slug : null,
              value,
              byYear,
            }
          })
        return {
          key,
          name: g.name,
          value: leaves.reduce((s, l) => s + l.value, 0),
          children: leaves,
        }
      })
      .sort((a, b) => b.value - a.value)
  }

  return {
    byCause: tree((d) => {
      const c = d.project ? causeOf.get(d.project) : undefined
      return c ? { key: c.slug, name: c.title } : { key: '~other', name: 'No cause area' }
    }),
    bySource: tree((d) => {
      const key = sourceOf(d.profiles as { regranter_status: boolean; username: string } | null)
      return { key, name: MONEY_SOURCES.find((m) => m.key === key)!.label }
    }),
    month: build('month'),
    quarter: build('quarter'),
    week: build('week'),
    projectRaised: [...raised.values()].filter((v) => v > 0),
    donors: new Set(donations.map((d) => d.from_id).filter(Boolean)).size,
  }
}

// An hour old at most, like the activity counts
export const getSiteStatsCached = unstable_cache(getSiteStats, ['site-stats-v6'], {
  revalidate: 3600,
})

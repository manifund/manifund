import { getSiteStatsCached } from '@/db/stats'
import { StatsView } from '@/app/stats/stats-view'

// Three charts from /stats, linking to the rest
export async function AboutStats() {
  const site = await getSiteStatsCached()
  return (
    <StatsView activity={{ month: [], quarter: [], week: [] }} retention={[]} site={site} excerpt />
  )
}

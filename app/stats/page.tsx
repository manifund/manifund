import { Metadata } from 'next'
import { getActivityCached, getRetentionCached } from '@/db/activity'
import { getSiteStatsCached } from '@/db/stats'
import { StatsView } from './stats-view'

export const metadata: Metadata = {
  title: 'Stats',
  description: 'Money, projects and people on Manifund since 2023.',
}

export const revalidate = 3600

export default async function StatsPage() {
  const [month, quarter, week, retention, site] = await Promise.all([
    getActivityCached('month'),
    getActivityCached('quarter'),
    getActivityCached('week'),
    getRetentionCached(),
    getSiteStatsCached(),
  ])
  return (
    <div className="px-4 pb-24 pt-10 font-light sm:px-6">
      <div className="max-w-4xl">
        <StatsView activity={{ month, quarter, week }} retention={retention} site={site} />
      </div>
    </div>
  )
}

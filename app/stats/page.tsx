import { Metadata } from 'next'
import { getActivityCached, getRetentionCached } from '@/db/activity'
import { PeopleSection } from './people-section'

export const metadata: Metadata = {
  title: 'Stats',
  description: 'How many people take part in Manifund, and what they do.',
}

export const revalidate = 3600

export default async function StatsPage() {
  const [month, quarter, week, retention] = await Promise.all([
    getActivityCached('month'),
    getActivityCached('quarter'),
    getActivityCached('week'),
    getRetentionCached(),
  ])
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
      <h1 className="text-2xl font-semibold text-gray-900 sm:text-3xl">Stats</h1>
      <h2 className="mt-8 text-lg font-semibold text-gray-900">People</h2>
      <p className="mb-6 mt-1 max-w-2xl text-sm text-gray-600">
        Someone is active when they comment, post a project, make an offer or donation, add or
        withdraw money, or follow someone.
      </p>
      <PeopleSection activity={{ month, quarter, week }} retention={retention} />
    </div>
  )
}

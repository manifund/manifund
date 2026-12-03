import { Metadata } from 'next'
import { getActivityCached } from '@/db/activity'
import { Activity } from './activity'

export const metadata: Metadata = {
  title: 'Stats',
  description:
    'How many people take part in Manifund: comments, projects, offers, donations and more.',
}

export const revalidate = 3600

export default async function StatsPage() {
  const [month, quarter, week] = await Promise.all([
    getActivityCached('month'),
    getActivityCached('quarter'),
    getActivityCached('week'),
  ])
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
      <h1 className="text-2xl font-semibold text-gray-900 sm:text-3xl">Activity</h1>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">
        People who did something on Manifund: commented, posted a project, made an offer or
        donation, added or withdrew money, or followed someone.
      </p>
      <Activity data={{ month, quarter, week }} />
    </div>
  )
}

import { Metadata } from 'next'
import { getActivityCached, getRetentionCached } from '@/db/activity'
import { PeopleSection } from './people-section'

export const metadata: Metadata = {
  title: 'Stats',
  description: 'How many people take part in Manifund, and what they do.',
}

export const revalidate = 3600

export default async function StatsPage() {
  const [month, week, retention] = await Promise.all([
    getActivityCached('month'),
    getActivityCached('week'),
    getRetentionCached(),
  ])
  return (
    <div className="px-4 pb-24 pt-10 font-light sm:px-6">
      <div className="max-w-4xl">
        <h1 className="text-[34px] font-medium leading-tight tracking-tight text-gray-900">
          Stats
        </h1>
        <PeopleSection activity={{ month, week }} retention={retention} />
      </div>
    </div>
  )
}

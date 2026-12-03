import { createServerSupabaseClient } from '@/db/supabase-server'
import { listFundSummaries } from '@/db/fund'
import { listFullCauses } from '@/db/cause'
import { FundCard } from './fund-card'
import { CauseList } from './cause-list'
import { FUND_PAGES } from './fund-pages'

export const revalidate = 60
export const metadata = {
  title: 'Funds',
  description:
    'Give to a fund on Manifund, and its grantmakers give to projects in public. Or browse projects by cause.',
}

export default async function FundsPage() {
  const supabase = await createServerSupabaseClient()
  const [funds, causes] = await Promise.all([listFundSummaries(supabase), listFullCauses(supabase)])
  // F10: a fund marked past in fund-pages.ts sits with the past programs instead
  const current = funds.filter((s) => !FUND_PAGES[s.fund.username]?.past)
  const past = funds.filter((s) => FUND_PAGES[s.fund.username]?.past)
  return (
    <div className="px-4 pb-24 pt-10 font-light sm:px-6">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] gap-5">
        {current.map((summary) => (
          <FundCard key={summary.fund.id} summary={summary} />
        ))}
      </div>
      {funds.length === 0 && <p className="mt-8 text-gray-500">No funds yet.</p>}
      <p className="mt-6 text-[13px] text-gray-500">
        Want to run a fund on Manifund?{' '}
        <a
          href={`mailto:hi@manifund.org?subject=${encodeURIComponent('Running a fund on Manifund')}`}
          className="text-orange-600 hover:underline"
        >
          Email us
        </a>
        .
      </p>
      <CauseList causes={causes} pastFunds={past} />
    </div>
  )
}

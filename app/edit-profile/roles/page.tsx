import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { getProfileById, getProfileRoles, getUser } from '@/db/profile'
import {
  getAllowances,
  getClaimedTotal,
  getCommunityChoiceFund,
  getRemainingAllowance,
} from '@/db/fund-allowance'
import {
  CC_CAP,
  CC_FUND_USERNAME,
  CC_REVIEWER,
  CC_REVIEWER_AMOUNT,
  CC_ROLE_AMOUNT,
  CC_START,
  CC_WAITLIST_URL,
  isRoundOpen,
} from '@/utils/community-choice'
import { formatMoneyPrecise } from '@/utils/formatting'
import { fundPath } from '@/utils/funds'
import { ClaimForm } from './claim-form'
import { ClaimedView } from './claimed-view'
import { CC_MAX_ALLOWANCE, firstDay, lastDay } from './round-dates'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Claim your Community Choice allowance' }

const THIS_PAGE = '/edit-profile/roles'

export default async function ClaimPage() {
  const supabase = await createServerSupabaseClient()
  const user = await getUser(supabase)
  // F20: signed-out visitors sign in and come back here.
  if (!user) redirect(`/login?next=${encodeURIComponent(THIS_PAGE)}`)

  const fund = await getCommunityChoiceFund(supabase)
  if (!fund) {
    return (
      <Shell>
        <Notice>
          Community Choice isn&apos;t set up yet. Try again later, or email{' '}
          <a href="mailto:hi@manifund.org" className="text-orange-600 hover:underline">
            hi@manifund.org
          </a>
          .
        </Notice>
      </Shell>
    )
  }

  const [profile, allowances, profileRoles] = await Promise.all([
    getProfileById(supabase, user.id),
    getAllowances(supabase, fund.id, user.id),
    getProfileRoles(supabase, user.id),
  ])
  const rolesAllowance = allowances.find((a) => a.reason === 'roles')
  const reviewerAllowance = allowances.find((a) => a.reason === 'reviewer')

  // F25: once claimed, the page shows what you have to give instead of the form.
  if (rolesAllowance) {
    const summary = await getRemainingAllowance(supabase, fund.id, user.id)
    return (
      <Shell>
        <ClaimedView
          fund={fund}
          rolesAllowance={rolesAllowance}
          reviewerAllowance={reviewerAllowance}
          summary={summary}
          open={isRoundOpen()}
          accountCreatedAt={profile?.created_at ?? ''}
        />
      </Shell>
    )
  }

  const now = new Date()
  const claimedTotal = await getClaimedTotal(supabase, fund.id)
  const full = CC_CAP - claimedTotal < CC_ROLE_AMOUNT

  return (
    <Shell>
      <Intro />
      {now < CC_START ? (
        <Notice>Claims open on {firstDay()}.</Notice>
      ) : !isRoundOpen(now) ? (
        <Notice>
          Community Choice closed at the end of {lastDay()}, anywhere on Earth. <RoundLink />
        </Notice>
      ) : full ? (
        // F23
        <Notice>
          The round is full.
          {CC_WAITLIST_URL && (
            <>
              {' '}
              <a href={CC_WAITLIST_URL} className="text-orange-600 hover:underline">
                Join the waitlist
              </a>
              .
            </>
          )}
        </Notice>
      ) : (
        <ClaimForm profileRoles={profileRoles} accountCreatedAt={profile?.created_at ?? ''} />
      )}
      <ReviewerBonus credited={reviewerAllowance?.amount} />
      <Deadline />
    </Shell>
  )
}

function Shell(props: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-10 font-light sm:px-6">
      <h1 className="text-[34px] font-medium leading-tight tracking-tight text-gray-900">
        Community Choice
      </h1>
      <div className="mt-2.5 space-y-8">{props.children}</div>
    </div>
  )
}

function Intro() {
  return (
    <div className="max-w-[60ch] space-y-3 text-pretty text-lg leading-normal text-gray-700">
      <p>
        Manifund is running Community Choice, a small grant round where the decisions are made by
        members of the community.
      </p>
      <p>
        You&apos;re eligible to give away {formatMoneyPrecise(CC_ROLE_AMOUNT)}, and as much as{' '}
        {formatMoneyPrecise(CC_MAX_ALLOWANCE)} (while supplies last). You unlock a bigger budget for
        each of these:
      </p>
    </div>
  )
}

function Deadline() {
  return (
    <p className="max-w-[60ch] text-pretty text-base leading-normal text-gray-600">
      Give it to any Manifund proposal or active project by the end of {lastDay()}, anywhere on
      Earth. What you haven&apos;t given by then stays with the fund. <RoundLink />
    </p>
  )
}

function RoundLink() {
  return (
    <Link href={fundPath(CC_FUND_USERNAME)} className="text-orange-600 hover:underline">
      About the round
    </Link>
  )
}

function Notice(props: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl bg-white px-5 py-4 text-gray-700 shadow-sm sm:px-6">
      {props.children}
    </p>
  )
}

const ORGS_URL = 'https://manifund.org/orgs'

function ReviewerBonus(props: { credited?: number }) {
  // Link the /orgs mention in the Notion copy.
  const [before, after] = CC_REVIEWER.description.split(ORGS_URL)
  return (
    <section className="max-w-[60ch] border-l-2 border-orange-200 pl-4">
      <h2 className="font-normal text-gray-900">And a special one: {CC_REVIEWER.name}</h2>
      <p className="mt-1 text-pretty text-sm leading-snug text-gray-600">
        {before}
        {after !== undefined && (
          <>
            <Link href="/orgs" className="text-orange-600 hover:underline">
              manifund.org/orgs
            </Link>
            {after}
          </>
        )}
      </p>
      <p className="mt-2 text-sm text-gray-600">
        {props.credited
          ? `You've been credited ${formatMoneyPrecise(props.credited)} for your review.`
          : `There's nothing to claim here: we add the ${formatMoneyPrecise(CC_REVIEWER_AMOUNT)} to your allowance when you post a review during the round.`}
      </p>
    </section>
  )
}

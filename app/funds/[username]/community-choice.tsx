import Link from 'next/link'
import clsx from 'clsx'
import { Avatar } from '@/components/avatar'
import { RelativeTime } from '@/components/relative-time'
import { DonationsHistory } from '@/components/donations-history'
import { buttonClass } from '@/components/button'
import { formatMoney } from '@/utils/formatting'
import {
  CC_CAP,
  CC_END,
  CC_REVIEWER,
  CC_ROLE_AMOUNT,
  CC_ROLES,
  CC_START,
  CC_WAITLIST_URL,
} from '@/utils/community-choice'
import {
  CC_MAX_PER_PERSON,
  formatGivingDay,
  type CommunityChoiceRound,
  type RoundReview,
} from '@/db/community-choice'
import type { Profile } from '@/db/profile'
import type { AllowanceSummary } from '@/db/fund-allowance'
import type { TxnAndProfiles } from '@/db/txn'
import type { Section } from '@/components/section-nav'
import { ProjectCardWithBand } from './grant-cards'
import { RoundCountdown } from './round-countdown'
import { RoundProjects } from './round-projects'
import { ReviewComments } from './review-comments'

// The Community Choice round's parts of its fund page (F30–F36). The page decides when to show them
// (isCommunityChoiceFund); everything round-specific it shows lives here.

const RANGE = `$${CC_ROLE_AMOUNT}–$${CC_MAX_PER_PERSON}`
const sectionClass = 'flex scroll-mt-20 flex-col gap-5'
const headingClass = 'text-2xl font-normal tracking-tight text-gray-900'
const link = 'text-orange-600 hover:underline'

export type RoundPhase = 'before' | 'open' | 'closed'

export function roundPhase(now = new Date()): RoundPhase {
  return now < CC_START ? 'before' : now < CC_END ? 'open' : 'closed'
}

export function roundSections(
  round: CommunityChoiceRound,
  reviewCount: number,
  donationCount: number
): Section[] {
  const count = (n: number) => (n > 0 ? `${n}` : undefined)
  return [
    { id: 'about', label: 'About' },
    { id: 'projects', label: 'Projects', stat: count(round.projects.length) },
    { id: 'gifts', label: 'Gifts' },
    { id: 'reviews', label: 'Reviews', stat: count(reviewCount) },
    { id: 'participants', label: 'Participants', stat: count(round.participants.length) },
    { id: 'pool', label: 'Pool', stat: count(donationCount) },
  ]
}

// F30: under the cover, how to take part and until when
export function RoundBar(props: {
  phase: RoundPhase
  // the viewer's allowance, when they're signed in and have claimed
  allowance: AllowanceSummary | null
  full: boolean
}) {
  const { phase, allowance, full } = props
  const lastDay = formatGivingDay(CC_END)
  const claimed = allowance && allowance.total > 0

  let status: React.ReactNode
  let action: React.ReactNode = null
  if (phase === 'before') {
    status = (
      <p>
        Claiming opens on{' '}
        {CC_START.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}.
      </p>
    )
  } else if (phase === 'closed') {
    status = (
      <p>
        Giving closed on {lastDay}.
        {claimed && ` You gave ${formatMoney(allowance.given + allowance.pending)}.`}
      </p>
    )
  } else if (claimed) {
    status =
      allowance.remaining > 0 ? (
        <p>
          You have{' '}
          <span className="font-normal text-gray-900">{formatMoney(allowance.remaining)}</span> left
          to give, of {formatMoney(allowance.total)}. Give it from the donate box on any proposal or
          active project.
        </p>
      ) : (
        <p>You’ve given all {formatMoney(allowance.total)} of your allowance.</p>
      )
    action = (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {allowance.remaining > 0 && (
          <Link href="/projects" className={buttonClass('lg', 'orange')}>
            Find a project
          </Link>
        )}
        <Link href="/edit-profile/roles" className={clsx('text-sm', link)}>
          Your roles
        </Link>
      </div>
    )
  } else if (full) {
    status = (
      <p>
        The round is full: all {formatMoney(CC_CAP)} has been claimed.
        {CC_WAITLIST_URL && (
          <>
            {' '}
            <a href={CC_WAITLIST_URL} className={link}>
              Join the waitlist
            </a>
            .
          </>
        )}
      </p>
    )
  } else {
    status = (
      <p>
        Claim {RANGE}, based on your past community contributions, and give it to any Manifund
        proposal or active project.
      </p>
    )
    action = (
      <Link href="/edit-profile/roles" className={buttonClass('lg', 'orange')}>
        Claim your {RANGE}
      </Link>
    )
  }

  return (
    <div className="mt-4 flex flex-col gap-4 rounded-lg bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="text-xl font-normal tracking-tight text-gray-900">
          {phase === 'closed' ? 'Giving has closed' : `Give by ${lastDay}`}
        </div>
        <div className="max-w-[60ch] text-pretty text-[15px] leading-normal text-gray-600">
          {status}
        </div>
        {phase === 'open' && (
          <RoundCountdown end={CC_END.toISOString()} className="text-sm text-orange-700" />
        )}
      </div>
      {action && <div className="flex-none">{action}</div>}
    </div>
  )
}

// F31: the round's figures, in place of the fund's (F4)
export function RoundFigures(props: { round: CommunityChoiceRound; leftInPool: number }) {
  const { round, leftInPool } = props
  const share = Math.min(round.claimed / CC_CAP, 1)
  const figures = [
    { label: 'Given', value: formatMoney(round.given) },
    { label: 'Left in pool', value: formatMoney(Math.max(leftInPool, 0)) },
    { label: 'Participants', value: `${round.participants.length}` },
  ]
  return (
    <div className="rounded-lg bg-white shadow-sm">
      <div className="px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-gray-500">Claimed</span>
          <span className="text-lg font-normal tabular-nums text-gray-900">
            {formatMoney(round.claimed)}
            <span className="text-sm font-light text-gray-500"> of {formatMoney(CC_CAP)}</span>
          </span>
        </div>
        <div
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100"
          role="img"
          aria-label={`${Math.round(share * 100)}% of the round’s allowances claimed`}
        >
          <div className="h-full rounded-full bg-orange-500" style={{ width: `${share * 100}%` }} />
        </div>
      </div>
      <dl className="grid grid-cols-3 border-t border-gray-100 xl:grid-cols-1">
        {figures.map((figure, i) => (
          <div
            key={figure.label}
            className={clsx(
              'px-5 py-4 xl:flex xl:items-baseline xl:justify-between',
              i > 0 && 'border-l border-gray-100 xl:border-l-0 xl:border-t'
            )}
          >
            <dt className="text-xs text-gray-500 xl:text-sm">{figure.label}</dt>
            <dd className="mt-1 text-xl font-normal tabular-nums text-gray-900 xl:mt-0 xl:text-lg">
              {figure.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function RoundSections(props: {
  round: CommunityChoiceRound
  reviews: RoundReview[]
  donations: TxnAndProfiles[]
  phase: RoundPhase
  userId?: string
  userProfile?: Profile
  userCharityBalance?: number
}) {
  const { round, reviews, donations, phase, userId, userProfile, userCharityBalance } = props
  const open = phase === 'open'
  return (
    <>
      <section id="about" className={sectionClass}>
        <RoundAbout />
      </section>

      <section id="projects" className={sectionClass}>
        <h2 className={headingClass}>Projects</h2>
        {round.projects.length > 0 ? (
          <RoundProjects
            items={round.projects.map(({ project, amount, givers, points }) => ({
              id: project.id,
              amount,
              givers,
              points,
              card: (
                <ProjectCardWithBand project={project}>
                  <span className="font-medium">{formatMoney(amount)}</span> from{' '}
                  {givers === 1 ? '1 person' : `${givers} people`}
                </ProjectCardWithBand>
              ),
            }))}
          />
        ) : (
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-gray-500">
            {open
              ? 'Nobody has given yet. Each project that receives money in the round will appear here.'
              : 'No projects received money in the round.'}
          </p>
        )}
      </section>

      <section id="gifts" className={sectionClass}>
        <h2 className={headingClass}>Gifts</h2>
        {round.recentGifts.length > 0 ? (
          <ul className="divide-y divide-gray-100 rounded-lg bg-white shadow-sm">
            {round.recentGifts.map((gift) => (
              <li
                key={gift.id}
                className="flex items-start gap-3 px-4 py-3 sm:items-center sm:px-5"
              >
                {gift.actor ? (
                  <Avatar
                    username={gift.actor.username}
                    avatarUrl={gift.actor.avatar_url}
                    id={gift.actor.id}
                    size={8}
                  />
                ) : (
                  <div className="h-8 w-8 flex-none rounded-full bg-gray-100" />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <p className="min-w-0 text-pretty text-[15px] leading-snug text-gray-600">
                    {gift.actor ? (
                      <Link
                        href={`/${gift.actor.username}`}
                        className="font-normal text-gray-900 hover:underline"
                      >
                        {gift.actor.full_name}
                      </Link>
                    ) : (
                      'Someone'
                    )}{' '}
                    {gift.pending ? 'offered' : 'gave'}{' '}
                    <span className="font-normal tabular-nums text-gray-900">
                      {formatMoney(gift.amount)}
                    </span>{' '}
                    to{' '}
                    {gift.project ? (
                      <Link
                        href={`/projects/${gift.project.slug}`}
                        className="text-gray-900 hover:underline"
                      >
                        {gift.project.title}
                      </Link>
                    ) : (
                      'a project'
                    )}
                    {gift.ownProject && (
                      <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-gray-100 px-2 py-0.5 align-[1px] text-xs text-gray-600">
                        own project
                      </span>
                    )}
                  </p>
                  <RelativeTime
                    date={gift.createdAt}
                    className="flex-none whitespace-nowrap text-xs text-gray-400"
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-gray-500">
            {open ? 'No gifts yet. The newest appear here first.' : 'No gifts were made.'}
          </p>
        )}
      </section>

      <section id="reviews" className={sectionClass}>
        <h2 className={headingClass}>Reviews</h2>
        {reviews.length > 0 ? (
          <ReviewComments
            reviews={reviews}
            userId={userId}
            userProfile={userProfile}
            userCharityBalance={userCharityBalance}
          />
        ) : (
          <p className="text-[15px] text-gray-500">
            {open ? 'No reviews have earned the bonus yet.' : 'No reviews earned the bonus.'}
          </p>
        )}
      </section>

      <section id="participants" className={sectionClass}>
        <h2 className={headingClass}>Participants</h2>
        {round.participants.length > 0 ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-x-6 gap-y-4">
            {round.participants.map(({ profile, roles }) => (
              <li key={profile.id} className="flex min-w-0 items-center gap-3">
                <Avatar
                  username={profile.username}
                  avatarUrl={profile.avatar_url}
                  id={profile.id}
                  size={10}
                />
                <div className="min-w-0">
                  <Link
                    href={`/${profile.username}`}
                    className="block truncate text-[15px] font-normal text-gray-900 hover:underline"
                  >
                    {profile.full_name || profile.username}
                  </Link>
                  {roles.length > 0 && (
                    <p className="text-xs leading-snug text-gray-500">{roles.join(', ')}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-gray-500">
            {open ? 'Nobody has claimed yet.' : 'Nobody claimed an allowance.'}
          </p>
        )}
      </section>

      <section id="pool" className={sectionClass}>
        <h2 className={headingClass}>Who funded the pool</h2>
        {donations.length > 0 ? (
          <div className="font-normal">
            <DonationsHistory donations={donations} />
          </div>
        ) : (
          <p className="text-[15px] text-gray-500">No donations to the pool yet.</p>
        )}
      </section>
    </>
  )
}

const REVIEWER_LINK = 'https://manifund.org/orgs'

// Austin's launch copy (Notion draft, 2026-12-01), as written; figures and roles come from utils/community-choice.
function RoundAbout() {
  const prose = 'max-w-[68ch] text-[15px] leading-relaxed text-gray-700'
  const [reviewerBefore, reviewerAfter] = CC_REVIEWER.description.split(REVIEWER_LINK)
  return (
    <div className="flex flex-col gap-12">
      <div className="flex max-w-[60ch] flex-col gap-4 text-pretty text-xl font-light leading-relaxed text-gray-800">
        <p>
          Manifund is running Community Choice, a small grant round where the decisions are made by
          members of the community.
        </p>
        <p>
          You’re eligible to give away ${CC_ROLE_AMOUNT}, and as much as ${CC_MAX_PER_PERSON} (while
          supplies last). You unlock a bigger budget for each of these:
        </p>
      </div>

      <div className="flex flex-col gap-5">
        <dl className="grid max-w-[880px] gap-x-10 gap-y-4 sm:grid-cols-2">
          {CC_ROLES.map((role) => (
            <div key={role.key} className="border-l-2 border-amber-400 pl-4">
              <dt className="font-normal text-gray-900">{role.name}</dt>
              <dd className="text-[15px] leading-snug text-gray-600">{role.description}</dd>
            </div>
          ))}
        </dl>
        <p className="max-w-[880px] text-[15px] text-gray-500">and a special one:</p>
        <dl className="max-w-[880px]">
          <div className="border-l-2 border-orange-500 pl-4">
            <dt className="font-normal text-gray-900">{CC_REVIEWER.name}</dt>
            <dd className="max-w-[68ch] text-[15px] leading-snug text-gray-600">
              {reviewerBefore}
              {reviewerAfter !== undefined && (
                <>
                  <Link href="/orgs" className={link}>
                    {REVIEWER_LINK}
                  </Link>
                  {reviewerAfter}
                </>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <p className={prose}>
        <strong>
          However! You have to give away this money by {formatGivingDay(CC_END, 'short')}.
        </strong>{' '}
        You can gift this to any existing Manifund project, or to any 501c3 charity listed{' '}
        <Link href="/orgs" className={link}>
          here
        </Link>{' '}
        (or ask us to add new ones).
      </p>

      <p className={prose}>
        But the best place to give your money might be to a project that doesn’t exist yet. Nudge
        somebody you know to get off their butt and submit a new Manifund proposal, for that project
        you both think would be awesome.
      </p>

      <div className="flex flex-col gap-4">
        <h2 className={headingClass}>Why are we running Community Choice?</h2>
        <p className={prose}>
          We previously ran Community Choice in 2024, which was great; see{' '}
          <a
            href="https://forum.effectivealtruism.org/posts/aBHAkfzagh3Peywff/retro-on-ea-community-choice-2024"
            className={link}
          >
            our retrospective
          </a>
          . (We’re skipping the quadratic funding round this time.)
        </p>
        <p className={prose}>
          But you might be thinking, “what good is $50 or even $500 now, when there’s soon going to
          be a huge wave of money in EA”? Well:
        </p>
        <ul className="flex max-w-[68ch] flex-col gap-2.5 text-[15px] leading-relaxed text-gray-700">
          {WHY.map((item, i) => (
            <li key={i} className="flex gap-3">
              <span
                className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-amber-400"
                aria-hidden
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className={prose}>
          To start, sign in and claim your funds at{' '}
          <Link href="/edit-profile/roles" className={link}>
            https://manifund.org/edit-profile/roles
          </Link>
          .
        </p>
      </div>
    </div>
  )
}

const WHY: React.ReactNode[] = [
  <>
    Small donations help larger donors (like our own{' '}
    <Link href="/funds/sunlight" className={link}>
      Sunlight Fund
    </Link>
    ) prioritize where to give. Comments and vouches are also super helpful!
  </>,
  'Small donations are rewarding to the folks who work in charity. Doing good can sometimes be lonely, and we hope this makes it a bit less so.',
  'Making small donations is great practice in evaluating charities.',
  'Funding in EA & AI safety has historically been quite centralized, but we want the movement to be much more plural and incorporate local knowledge.',
  'A lot of EA funding may be earmarked for standard cause areas (AI xrisk, GHD, animal welfare); you might want to fund new areas which don’t yet have large funders behind them.',
  'We’re hoping Community Choice also nudges people to start new projects! When money is abundant, good projects are scarce.',
]

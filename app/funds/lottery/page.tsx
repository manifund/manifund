import Link from 'next/link'
import clsx from 'clsx'
import { SectionNav } from '@/components/section-nav'
import { buttonClass } from '@/components/button'
import { formatMoneyShort } from '@/utils/formatting'
import {
  CC_MAX_ENTRY,
  EXAMPLE_ENTRANTS,
  formatOdds,
  lotteryOdds,
  lotteryPool,
  MATCH_CAP,
  MAX_ENTRY,
  selfShare,
  type Entrant,
} from '@/utils/liquid-lottery'
import {
  ChainFigure,
  DelegateFigure,
  ExplainerView,
  PoolFigure,
  SandboxFigure,
  SplitFigure,
} from './explainer'

// The 2026 Liquid Lottery (F50). A preview: no entries are stored yet, so it shows made-up entrants (F55).
// Every sentence of copy is from the announcement; don't write new prose here.

export const metadata = {
  title: '2026 Liquid Lottery',
  description:
    'We propose combining donor lotteries with another underappreciated mechanism: “liquid democracy”.',
}

const sectionClass = 'flex scroll-mt-20 flex-col gap-5'
const headingClass = 'text-2xl font-normal tracking-tight text-gray-900'
const prose = 'max-w-[640px] text-[17px] leading-relaxed text-gray-700'
const link = 'text-orange-600 hover:underline'

export default function LotteryPage() {
  const entrants = EXAMPLE_ENTRANTS
  const odds = lotteryOdds(entrants)
  const { entered, match, pool } = lotteryPool(entrants)
  const byId = new Map(entrants.map((e) => [e.id, e]))
  const backers = (id: string) =>
    entrants.flatMap((e) =>
      e.delegations.filter((d) => d.to === id).map((d) => ({ entrant: e, share: d.share }))
    )
  // Candidates: anyone campaigning, or holding someone else's tickets
  const candidates = entrants
    .filter((e) => e.campaign || backers(e.id).length > 0)
    .sort((a, b) => odds.decide[b.id] - odds.decide[a.id])
  const voters = entrants.filter((e) => e.amount > 0).sort((a, b) => b.amount - a.amount)

  const sections = [
    { id: 'about', label: 'About' },
    { id: 'candidates', label: 'Candidates', stat: `${candidates.length}` },
    { id: 'ballots', label: 'Ballots', stat: `${voters.length}` },
    { id: 'rules', label: 'Rules' },
  ]
  const figures = [
    { label: 'Pool', value: formatMoneyShort(pool) },
    { label: 'Entered', value: formatMoneyShort(entered) },
    { label: 'Match', value: formatMoneyShort(match) },
  ]
  const facts = [
    { label: 'Draw', value: 'Dec 16' },
    { label: 'Writeup due', value: 'Dec 31' },
    { label: 'Match', value: `1:1 up to ${formatMoneyShort(MATCH_CAP)}` },
    { label: 'Most per donor', value: formatMoneyShort(MAX_ENTRY) },
    { label: 'Fee', value: 'None' },
  ]

  return (
    <div className="px-4 pb-16 pt-7 font-light">
      <div className="flex gap-1.5 text-[13px] text-gray-500">
        <Link href="/funds" className="hover:underline">
          Funds
        </Link>
        <span>/</span>
        <span className="text-gray-900">2026 Liquid Lottery</span>
      </div>

      <header className="relative mt-5 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-500 to-orange-400">
        <CoverPattern />
        <div className="relative flex min-h-[300px] flex-col justify-end px-6 pb-7 pt-24 sm:min-h-[380px] sm:px-10 sm:pb-9">
          <h1 className="text-[40px] font-medium leading-none tracking-tight text-white sm:text-6xl">
            2026 Liquid Lottery
          </h1>
          <p className="mt-3 max-w-[38ch] text-pretty text-lg leading-snug text-white/90 sm:text-xl">
            We propose combining donor lotteries with another underappreciated mechanism: “liquid
            democracy”.
          </p>
        </div>
      </header>

      <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
        Preview: entries aren’t open yet, and everyone below is made up.
      </div>

      <SectionNav sections={sections} />

      <div className="flex flex-col gap-7 pt-7 xl:flex-row xl:items-start">
        <main className="order-2 flex min-w-0 flex-1 flex-col gap-16 xl:order-1">
          <section id="about" className={clsx(sectionClass, 'gap-6')}>
            <ExplainerView>
              <p className={prose}>
                <a
                  href="https://forum.effectivealtruism.org/topics/donor-lotteries"
                  className={link}
                >
                  Donor lotteries
                </a>{' '}
                are such a cool concept: each donor commits some money into a pool, then we run a
                lottery, and the winning donor decides what charities to send all the money to. So,
                say you put in $1000 into a donor lottery of $100k total. Then you’d have a 1%
                chance of deciding what charities to give $100k to; and a 99% chance of not thinking
                about your donations this year.
              </p>
              <PoolFigure />
              <p className={prose}>
                After entering the lottery, you can choose to delegate your lottery tickets to
                somebody else. If your ticket wins, your delegate is responsible for the final
                allocation.
              </p>
              <DelegateFigure />
              <p className={prose}>
                As with regular liquid democracy, delegations can chain — eg Alice might delegate to
                Bob, who delegates to Charlie. We expect that this will increase the odds that a
                competent evaluator ends up as the final decider.
              </p>
              <ChainFigure />
              <p className={prose}>
                You can divide up your shares between multiple delegates — eg you can set “50%
                myself, 25% Alice, 25% Bob”.
              </p>
              <SplitFigure />
              <p className={prose}>
                You can delegate to anybody else in the lottery, and also nominate any other human
                on Manifund, or in the world; they’ll have 24 hours to decide whether to join the
                pool.
              </p>
              <SandboxFigure entrants={entrants} />
            </ExplainerView>
          </section>

          <section id="candidates" className={sectionClass}>
            <h2 className={headingClass}>Candidates</h2>
            <p className={prose}>
              You can publicly register your intended decision criteria, to attract more
              delegations.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {candidates.map((c) => (
                <CandidateCard
                  key={c.id}
                  candidate={c}
                  decide={odds.decide[c.id]}
                  backing={odds.backing[c.id]}
                  backers={backers(c.id)}
                  pool={pool}
                />
              ))}
            </div>
          </section>

          <section id="ballots" className={sectionClass}>
            <h2 className={headingClass}>Ballots</h2>
            <p className={prose}>All participation and delegations are public!</p>
            <div className="flex flex-col divide-y divide-gray-100 rounded-lg bg-white shadow-sm">
              {voters.map((v) => (
                <Ballot key={v.id} voter={v} byId={byId} />
              ))}
            </div>
          </section>

          <section id="rules" className={sectionClass}>
            <h2 className={headingClass}>Rules</h2>
            <ul className={clsx(prose, 'flex list-disc flex-col gap-2 pl-5 text-[15px]')}>
              <li>
                Manifund will seed the pool with a 1:1 match up to $10k to encourage participation;
                that is to say, the EV of participating for the first $10k is +100%.
              </li>
              <li>We also won’t take our usual 5% fee for this.</li>
              <li>Any individual donor is allowed to enter up to $50k into the pool.</li>
              <li>
                You can enter with up to ${CC_MAX_ENTRY} of funds from{' '}
                <Link href="/funds/community-choice" className={link}>
                  2026 Community Choice
                </Link>
                .
              </li>
              <li>
                To keep the recursion from going crazy: everyone must keep a “5% myself” baseline.
              </li>
              <li>You can change your delegations any time before the final draw.</li>
              <li>
                Most Manifund projects and 501c3s are eligible to be the final recipients, so long
                as it’s not your own org or project.
              </li>
              <li>
                Though: in the spirit of actually making a decision somewhere rather than passing
                the buck, we ask that at least 50% of the final allocation is to direct
                opportunities rather than funds or regrantors — ideally, 100% of it.
              </li>
              <li>
                The winner is expected to write up a public rationale for the recommendations they
                made. Doesn’t have to be long, but at least a few sentences per recipient and a
                paragraph on your process would be great.
              </li>
              <li>
                We plan to use a quantum random number generator, so that everybody is a winner (in
                some branch of the multiverse.)
              </li>
            </ul>
            <h3 className="mt-2 text-lg font-normal text-gray-900">Timeline</h3>
            <ul className={clsx(prose, 'flex flex-col gap-1 text-[15px]')}>
              <li>Dec 4 — donor lottery opens</li>
              <li>Dec 16 — lottery draw</li>
              <li>Dec 31 — final allocation and writeup due</li>
            </ul>
          </section>
        </main>

        <aside className="contents xl:sticky xl:top-16 xl:order-2 xl:flex xl:w-80 xl:flex-none xl:flex-col xl:gap-4">
          <div className="order-1 flex flex-col gap-4">
            <dl className="grid grid-cols-3 rounded-lg bg-white shadow-sm xl:grid-cols-1">
              {figures.map((figure, i) => (
                <div
                  key={figure.label}
                  className={
                    i > 0
                      ? 'border-l border-gray-100 px-5 py-4 xl:flex xl:items-baseline xl:justify-between xl:border-l-0 xl:border-t'
                      : 'px-5 py-4 xl:flex xl:items-baseline xl:justify-between'
                  }
                >
                  <dt className="text-xs text-gray-500 xl:text-sm">{figure.label}</dt>
                  <dd className="mt-1 text-xl font-normal tabular-nums text-gray-900 xl:mt-0 xl:text-lg">
                    {figure.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col gap-3 rounded-lg bg-white p-5 shadow-sm">
              <div className="text-[15px] font-normal text-gray-900">Enter the lottery</div>
              <button disabled className={clsx(buttonClass('lg', 'orange'), 'w-full')}>
                Entries open soon
              </button>
              <div className="flex gap-2">
                <button disabled className={clsx(buttonClass('md', 'gray'), 'flex-1')}>
                  Run as a candidate
                </button>
                <button disabled className={clsx(buttonClass('md', 'gray'), 'flex-1')}>
                  Nominate someone
                </button>
              </div>
            </div>
          </div>
          <div className="order-3 rounded-lg bg-white p-5 shadow-sm">
            <div className="mb-3 text-[13px] font-medium text-gray-900">At a glance</div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px]">
              {facts.map((fact) => (
                <div key={fact.label} className="contents">
                  <dt className="text-gray-500">{fact.label}</dt>
                  <dd className="text-gray-900">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Initials(props: { entrant: Entrant; size?: 'sm' | 'lg' }) {
  const { entrant, size = 'sm' } = props
  return (
    <span
      className={clsx(
        'inline-flex flex-none items-center justify-center rounded-full font-medium text-white',
        size === 'lg' ? 'h-11 w-11 text-base' : 'h-6 w-6 text-[11px]',
        entrant.nominee && 'border-2 border-dashed bg-white/0'
      )}
      style={
        entrant.nominee
          ? { borderColor: entrant.color, color: entrant.color }
          : { background: entrant.color }
      }
    >
      {entrant.name
        .split(' ')
        .map((w) => w[0])
        .join('')}
    </span>
  )
}

function CandidateCard(props: {
  candidate: Entrant
  decide: number
  backing: number
  backers: { entrant: Entrant; share: number }[]
  pool: number
}) {
  const { candidate: c, decide, backers } = props
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <Initials entrant={c} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-normal text-gray-900">{c.name}</div>
          <div className="text-[13px] text-gray-500">
            {c.nominee
              ? `Nominated by ${backers.map((b) => b.entrant.name).join(', ')} · 24 hours to join`
              : `Entered ${formatMoneyShort(c.amount)}`}
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-normal tabular-nums text-gray-900">
            {formatOdds(decide)}
          </div>
          <div className="text-[12px] text-gray-500">to decide</div>
        </div>
      </div>
      {c.campaign && (
        <blockquote className="border-l-2 border-orange-300 pl-3 text-[15px] leading-relaxed text-gray-700">
          {c.campaign}
        </blockquote>
      )}
      {backers.length > 0 && (
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-gray-500">
          <span>Backed by</span>
          {backers.map((b) => (
            <span key={b.entrant.id} className="flex items-center gap-1.5 text-gray-700">
              <Initials entrant={b.entrant} />
              {b.entrant.name}
              <span className="tabular-nums text-gray-400">{Math.round(b.share * 100)}%</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function Ballot(props: { voter: Entrant; byId: Map<string, Entrant> }) {
  const { voter: v, byId } = props
  const self = selfShare(v)
  const parts = [
    { entrant: v, share: self, label: 'Myself' },
    ...v.delegations.map((d) => ({ entrant: byId.get(d.to)!, share: d.share, label: undefined })),
  ].filter((p) => p.entrant && p.share > 0)
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:gap-6">
      <div className="flex w-44 flex-none items-center gap-2.5">
        <Initials entrant={v} />
        <div>
          <div className="text-[15px] text-gray-900">{v.name}</div>
          <div className="text-[13px] tabular-nums text-gray-500">{formatMoneyShort(v.amount)}</div>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-gray-100">
          {parts.map((p) => (
            <div
              key={p.entrant.id}
              style={{ width: `${p.share * 100}%`, background: p.entrant.color }}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-gray-600">
          {parts.map((p) => (
            <span key={p.entrant.id} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: p.entrant.color }}
              />
              {p.label ?? p.entrant.name}
              <span className="tabular-nums text-gray-400">{Math.round(p.share * 100)}%</span>
            </span>
          ))}
        </div>
        {v.reason && <p className="text-[15px] leading-relaxed text-gray-700">“{v.reason}”</p>}
      </div>
    </div>
  )
}

// Tickets and the arrows between them, faint behind the title
function CoverPattern() {
  const dots = [
    [8, 30, 3],
    [20, 62, 5],
    [33, 22, 2.5],
    [46, 48, 6],
    [61, 18, 3.5],
    [72, 56, 4],
    [86, 28, 7],
    [93, 70, 3],
    [55, 80, 2.5],
  ]
  const links = [
    [0, 1],
    [1, 3],
    [2, 3],
    [3, 5],
    [4, 6],
    [5, 6],
    [7, 6],
    [8, 5],
  ]
  return (
    <svg
      viewBox="0 0 300 100"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full opacity-40"
      aria-hidden
    >
      {links.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          x1={dots[a][0] * 3}
          y1={dots[a][1]}
          x2={dots[b][0] * 3}
          y2={dots[b][1]}
          stroke="white"
          strokeWidth={0.25}
          strokeDasharray="1 0.8"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {dots.map(([x, y, r], i) => (
        <circle key={i} cx={x * 3} cy={y} r={r} fill="white" fillOpacity={0.5} />
      ))}
    </svg>
  )
}

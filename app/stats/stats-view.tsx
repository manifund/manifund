'use client'
import clsx from 'clsx'
import { ReactNode, useMemo, useState } from 'react'
import { ACTIVITY_KINDS, ActivityKind, ActivityRow, RetentionCohort } from '@/db/activity-shared'
import { SiteRow, SiteStats } from '@/db/stats-shared'
import { LegendItem } from './charts/chart-tooltip'
import { ProjectSizes } from './charts/project-sizes'
import { RetentionCurves, retentionLines } from './charts/retention-curves'
import { SmallMultiples } from './charts/small-multiples'
import { Moment, Series, Slot, StackedBars } from './charts/stacked-bars'
import { COLORS, Period, fmt, money, periodEnd, periodLabel, periodOf } from './charts/theme'

type Shown = 'week' | 'month' | 'quarter'
const PERIODS: { value: Shown; label: string }[] = [
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
  { value: 'quarter', label: 'Quarterly' },
]

const KIND_LABELS: Record<ActivityKind, string> = {
  comment: 'Commented',
  offer: 'Made an offer',
  donation: 'Donated',
  project: 'Posted a project',
  deposit: 'Added money',
  withdraw: 'Withdrew',
  follow: 'Followed someone',
}

// What caused the spikes, per chart. Most important first: when labels collide, the later one is dropped.
const ROUNDS = {
  eacc: { date: '2024-08-01', label: 'EA Community Choice' },
  cc26: { date: '2026-12-01', label: 'Community Choice 2026' },
  acx: { date: '2024-02-01', label: 'ACX Grants' },
  acxMini: { date: '2023-03-01', label: 'ACX Mini-Grants' },
}
const PEOPLE_MOMENTS: Moment[] = [ROUNDS.eacc, ROUNDS.cc26, ROUNDS.acx, ROUNDS.acxMini]
// The biggest givers, on their biggest month
const MONEY_MOMENTS: Moment[] = [
  { date: '2026-03-01', label: 'AISTOF' },
  { date: '2025-11-01', label: 'ACX Grants 2025' },
  { date: '2024-02-01', label: 'ACX Grants 2024' },
  { date: '2026-08-01', label: 'grantmaking.ai' },
  { date: '2023-08-01', label: 'First regrants' },
]
const PROJECT_MOMENTS: Moment[] = [
  ROUNDS.eacc,
  { date: '2026-11-01', label: 'Community Choice 2026' },
  ROUNDS.acx,
]

// Every period from the first activity to now, with no gaps, so all charts share one axis
function buildSlots(first: string, period: Period): Slot[] {
  const now = Date.now()
  const slots: Slot[] = []
  let key = periodOf(first, period)
  while (Date.parse(`${key}T00:00:00Z`) <= now) {
    slots.push({ period: key, partial: periodEnd(key, period) > now })
    key = new Date(periodEnd(key, period)).toISOString().slice(0, 10)
  }
  return slots
}

export function StatsView(props: {
  activity: Record<Shown, ActivityRow[]>
  retention: RetentionCohort[]
  site: SiteStats
}) {
  const [period, setPeriod] = useState<Shown>('month')
  const [hover, setHover] = useState<number | null>(null)

  const { slots, people, site } = useMemo(() => {
    const activity = props.activity[period]
    const siteRows = props.site[period]
    const first = [activity[0]?.period, siteRows[0]?.period].filter(Boolean).sort()[0]
    const slots = first ? buildSlots(first, period) : []
    const a = new Map(activity.map((r) => [r.period, r]))
    const s = new Map(siteRows.map((r) => [r.period, r]))
    return {
      slots,
      people: slots.map(
        (p) => a.get(p.period) ?? { period: p.period, writers: 0, newWriters: 0, byKind: {} }
      ),
      site: slots.map((p) => s.get(p.period) ?? emptySite(p.period)),
    }
  }, [props.activity, props.site, period])
  const lines = useMemo(() => retentionLines(props.retention), [props.retention])

  const lastFull = slots.findLastIndex((p) => !p.partial)
  if (lastFull < 0) return null
  const shown = hover ?? lastFull
  const col = (f: (r: SiteRow) => number) => site.map(f)
  const shared = { slots, period, hover, setHover }
  // Busiest kinds first, by everyone who ever did them
  const kindTotal = (k: ActivityKind) => people.reduce((s, r) => s + (r.byKind[k] ?? 0), 0)
  const kinds = [...ACTIVITY_KINDS].sort((a, b) => kindTotal(b) - kindTotal(a))

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className="text-[34px] font-medium leading-tight tracking-tight text-gray-900">
          Stats
        </h1>
        <Toggle
          options={PERIODS}
          value={period}
          onChange={(p) => {
            setHover(null)
            setPeriod(p)
          }}
        />
      </div>
      <Totals people={props.activity.month} site={props.site} />

      <Section title={`Money to projects each ${period}`}>
        <Legend
          items={[
            [COLORS.moneyDark, 'From regrantors'],
            [COLORS.moneyLight, 'From other donors'],
          ]}
        />
        <StackedBars
          {...shared}
          label={`Dollars given to projects each ${period}, from regrantors and other donors`}
          series={[
            {
              key: 'regrantors',
              label: 'From regrantors',
              color: COLORS.moneyDark,
              values: col((r) => r.fromRegrantors),
            },
            {
              key: 'donors',
              label: 'From other donors',
              color: COLORS.moneyLight,
              values: col((r) => r.fromDonors),
            },
          ]}
          total={{ label: 'Total', value: (i) => site[i].fromRegrantors + site[i].fromDonors }}
          format={money}
          moments={MONEY_MOMENTS}
        />
        <Note>
          Dated when the money reached the project. An offer on a proposal counts once the project
          is funded.
        </Note>
      </Section>

      <Section title={`Money in and out each ${period}`}>
        <Legend
          items={[
            [COLORS.moneyDark, 'Added'],
            [COLORS.moneyLight, 'Withdrawn'],
          ]}
        />
        <StackedBars
          {...shared}
          label={`Dollars added to and withdrawn from Manifund each ${period}`}
          series={[
            {
              key: 'in',
              label: 'Added',
              color: COLORS.moneyDark,
              values: col((r) => r.deposits),
            },
            {
              key: 'out',
              label: 'Withdrawn',
              color: COLORS.moneyLight,
              values: col((r) => r.withdrawals),
              below: true,
            },
          ]}
          total={{ label: 'Net', value: (i) => site[i].deposits - site[i].withdrawals }}
          format={money}
          height={280}
        />
        <Note>Donors add money before they give it; projects withdraw what they raise.</Note>
      </Section>

      <Section title="What funded projects raised">
        <ProjectSizes raised={props.site.projectRaised} />
      </Section>

      <Section title={`Projects posted each ${period}`}>
        <Legend
          items={[
            [COLORS.returning, 'Funded'],
            [COLORS.first, 'Still open'],
            [COLORS.muted, 'Not funded'],
            [SLOP_GRAY, 'Likely AI-generated'],
          ]}
        />
        <StackedBars
          {...shared}
          label={`Projects posted each ${period}, by whether they were funded`}
          series={[
            {
              key: 'funded',
              label: 'Funded',
              color: COLORS.returning,
              values: col((r) => r.funded),
            },
            { key: 'open', label: 'Still open', color: COLORS.first, values: col((r) => r.open) },
            {
              key: 'not',
              label: 'Not funded',
              color: COLORS.muted,
              values: col((r) => r.notFunded),
            },
            {
              key: 'slop',
              label: 'Likely AI-generated',
              color: SLOP_GRAY,
              values: col((r) => r.slop),
            },
          ]}
          total={{
            label: 'Posted',
            value: (i) => site[i].funded + site[i].open + site[i].notFunded + site[i].slop,
          }}
          format={fmt}
          unit=" projects"
          moments={PROJECT_MOMENTS}
        />
      </Section>

      <Section title={`Comments each ${period}`}>
        <StackedBars
          {...shared}
          label={`Comments posted each ${period}`}
          series={[
            {
              key: 'comments',
              label: 'Comments',
              color: COLORS.highlight,
              values: col((r) => r.comments),
            },
          ]}
          format={fmt}
          unit=" comments"
          moments={PEOPLE_MOMENTS}
          height={240}
        />
      </Section>

      <Section title={`People active each ${period}`}>
        <Legend
          items={[
            [COLORS.returning, 'Returning'],
            [COLORS.first, 'First time'],
          ]}
        />
        <StackedBars
          {...shared}
          label={`People active each ${period}, split into returning and first-time`}
          series={[
            {
              key: 'returning',
              label: 'Returning',
              color: COLORS.returning,
              values: people.map((r) => r.writers - r.newWriters),
            },
            {
              key: 'first',
              label: 'First time',
              color: COLORS.first,
              values: people.map((r) => r.newWriters),
            },
          ]}
          total={{ label: 'Active', value: (i) => people[i].writers }}
          format={fmt}
          unit=" people"
          moments={PEOPLE_MOMENTS}
        />
        <Note>
          Active means they commented, posted a project, made an offer or donation, added or
          withdrew money, or followed someone.
        </Note>
      </Section>

      <Section
        title="What they did"
        aside={
          <span className="text-sm tabular-nums text-gray-500">
            {periodLabel(slots[shown].period, period)}
            {slots[shown].partial && ' so far'}
          </span>
        }
      >
        <SmallMultiples
          periods={slots}
          series={kinds.map((k) => ({
            key: k,
            label: KIND_LABELS[k],
            values: people.map((r) => r.byKind[k] ?? 0),
          }))}
          shown={shown}
          setHover={setHover}
        />
      </Section>

      {lines.length > 0 && (
        <Section title="Who comes back">
          <p className="-mt-2 mb-4 max-w-[60ch] text-[15px] text-gray-600">
            Share of each year’s newcomers who were active again, by months since their first time.
          </p>
          <RetentionCurves lines={lines} />
        </Section>
      )}

      <details className="mt-14 text-sm">
        <summary className="cursor-pointer text-gray-500 hover:text-gray-900">
          Show the numbers
        </summary>
        <DataTable slots={slots} people={people} site={site} period={period} />
      </details>
    </>
  )
}

const SLOP_GRAY = '#e5e7eb' // gray-200: lighter than not funded, so it reads as noise

const emptySite = (period: string): SiteRow => ({
  period,
  fromRegrantors: 0,
  fromDonors: 0,
  deposits: 0,
  withdrawals: 0,
  funded: 0,
  notFunded: 0,
  open: 0,
  slop: 0,
  comments: 0,
})

// The page's opening: all-time totals as a row of figures
function Totals(props: { people: ActivityRow[]; site: SiteStats }) {
  const given = props.site.month.reduce((s, r) => s + r.fromRegrantors + r.fromDonors, 0)
  const people = props.people.reduce((s, r) => s + r.newWriters, 0)
  const figures: [string, string][] = [
    ['Given to projects', money(given)],
    ['Projects funded', fmt(props.site.projectRaised.length)],
    ['Donors', fmt(props.site.donors)],
    ['People taking part', fmt(people)],
  ]
  return (
    <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {figures.map(([label, value]) => (
        <div key={label} className="rounded-xl bg-white px-4 py-3.5 shadow-sm">
          <dt className="text-[13px] text-gray-500">{label}</dt>
          <dd className="mt-1 text-[28px] font-normal leading-tight tracking-tight tabular-nums text-gray-900">
            {value}
          </dd>
        </div>
      ))}
      <p className="col-span-full text-[13px] text-gray-500">Since Manifund started in 2023.</p>
    </dl>
  )
}

function Section(props: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-16">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-xl font-normal text-gray-900">{props.title}</h2>
        {props.aside}
      </div>
      {props.children}
    </section>
  )
}

function Legend(props: { items: [string, string][] }) {
  return (
    <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-gray-600">
      {props.items.map(([color, label]) => (
        <LegendItem key={label} color={color} label={label} />
      ))}
    </div>
  )
}

function Note(props: { children: ReactNode }) {
  return <p className="mt-3 max-w-[62ch] text-[13px] text-gray-500">{props.children}</p>
}

export function Toggle<T extends string>(props: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-full bg-gray-100 p-0.5 text-[13px]">
      {props.options.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={props.value === value}
          onClick={() => props.onChange(value)}
          className={clsx(
            'rounded-full px-3 py-1 transition-colors',
            props.value === value
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-800'
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function DataTable(props: {
  slots: Slot[]
  people: ActivityRow[]
  site: SiteRow[]
  period: Period
}) {
  const columns: [string, (i: number) => string][] = [
    ['To projects', (i) => money(props.site[i].fromRegrantors + props.site[i].fromDonors)],
    ['Added', (i) => money(props.site[i].deposits)],
    ['Withdrawn', (i) => money(props.site[i].withdrawals)],
    [
      'Projects posted',
      (i) =>
        fmt(
          props.site[i].funded + props.site[i].open + props.site[i].notFunded + props.site[i].slop
        ),
    ],
    ['Funded', (i) => fmt(props.site[i].funded)],
    ['Comments', (i) => fmt(props.site[i].comments)],
    ['Active', (i) => fmt(props.people[i].writers)],
    ['First time', (i) => fmt(props.people[i].newWriters)],
  ]
  const order = props.slots.map((_, i) => i).reverse()
  return (
    <div className="mt-3 max-h-96 overflow-auto">
      <table className="w-full text-right text-xs tabular-nums">
        <thead className="sticky top-0 bg-gray-50 text-gray-500">
          <tr className="border-b border-gray-200">
            <th className="py-1.5 pr-3 text-left font-normal">Period</th>
            {columns.map(([label]) => (
              <th key={label} className="whitespace-nowrap px-2 py-1.5 font-normal">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-gray-700">
          {order.map((i) => (
            <tr key={props.slots[i].period} className="border-b border-gray-100">
              <td className="whitespace-nowrap py-1 pr-3 text-left">
                {periodLabel(props.slots[i].period, props.period)}
                {props.slots[i].partial && ' (so far)'}
              </td>
              {columns.map(([label, value]) => (
                <td key={label} className="px-2 py-1">
                  {value(i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

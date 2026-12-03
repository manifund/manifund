'use client'
import clsx from 'clsx'
import { ReactNode, useMemo, useState } from 'react'
import { ACTIVITY_KINDS, ActivityKind, ActivityRow, RetentionCohort } from '@/db/activity-shared'
import { ActivePoint, ActiveChart } from './charts/active-chart'
import { LegendItem } from './charts/chart-tooltip'
import { RetentionCurves, retentionLines } from './charts/retention-curves'
import { SmallMultiples } from './charts/small-multiples'
import { COLORS, Period, fmt, periodEnd, periodLabel } from './charts/theme'

type Shown = 'month' | 'week'
const PERIODS: { value: Shown; label: string }[] = [
  { value: 'month', label: 'Monthly' },
  { value: 'week', label: 'Weekly' },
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

function toPoints(rows: ActivityRow[], period: Period): ActivePoint[] {
  const now = Date.now()
  return rows.map((row) => ({
    period: row.period,
    writers: row.writers,
    newWriters: row.newWriters,
    returning: row.writers - row.newWriters,
    partial: periodEnd(row.period, period) > now,
  }))
}

export function PeopleSection(props: {
  activity: Record<Shown, ActivityRow[]>
  retention: RetentionCohort[]
}) {
  const [period, setPeriod] = useState<Shown>('month')
  const [hover, setHover] = useState<number | null>(null)
  const rows = props.activity[period]
  const points = useMemo(() => toPoints(rows, period), [rows, period])
  const lines = useMemo(() => retentionLines(props.retention), [props.retention])
  const lastFull = points.findLastIndex((p) => !p.partial)
  if (lastFull < 0) return null
  const shown = hover ?? lastFull
  // Busiest kinds first, by everyone who ever did them
  const kinds = [...ACTIVITY_KINDS].sort(
    (a, b) =>
      rows.reduce((s, r) => s + (r.byKind[b] ?? 0), 0) -
      rows.reduce((s, r) => s + (r.byKind[a] ?? 0), 0)
  )

  return (
    <>
      <Lede rows={props.activity.month} />

      <Section
        title={`People active each ${period}`}
        aside={
          <Toggle
            options={PERIODS}
            value={period}
            onChange={(p) => {
              setHover(null)
              setPeriod(p)
            }}
          />
        }
      >
        <div className="mb-2 flex gap-4 text-[13px] text-gray-600">
          <LegendItem color={COLORS.returning} label="Returning" />
          <LegendItem color={COLORS.first} label="First time" />
        </div>
        <ActiveChart points={points} period={period} hover={hover} setHover={setHover} />
        <p className="mt-3 max-w-[60ch] text-[13px] text-gray-500">
          Active means they commented, posted a project, made an offer or donation, added or
          withdrew money, or followed someone.
        </p>
      </Section>

      <Section
        title="What they did"
        aside={
          <span className="text-sm tabular-nums text-gray-500">
            {periodLabel(points[shown].period, period)}
            {points[shown].partial && ' so far'}
          </span>
        }
      >
        <SmallMultiples
          periods={points}
          series={kinds.map((k) => ({
            key: k,
            label: KIND_LABELS[k],
            values: rows.map((r) => r.byKind[k] ?? 0),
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
        <DataTable rows={rows} points={points} period={period} />
      </details>
    </>
  )
}

// The page's one sentence: last full month, against the same month a year before
function Lede(props: { rows: ActivityRow[] }) {
  const now = Date.now()
  const full = props.rows.filter((r) => periodEnd(r.period, 'month') <= now)
  const last = full[full.length - 1]
  const current = props.rows.find((r) => periodEnd(r.period, 'month') > now)
  if (!last) return null
  const [y, m] = last.period.split('-')
  const yearAgo = full.find((r) => r.period === `${parseInt(y) - 1}-${m}-01`)
  const change = yearAgo?.writers ? last.writers / yearAgo.writers - 1 : null
  const month = new Date(`${last.period}T00:00:00Z`).toLocaleString('en-US', {
    month: 'long',
    timeZone: 'UTC',
  })
  const ever = props.rows.reduce((s, r) => s + r.newWriters, 0)
  const trend =
    change === null
      ? ''
      : Math.abs(change) < 0.05
        ? ', about the same as a year before'
        : `, ${change > 0 ? 'up' : 'down'} ${Math.round(Math.abs(change) * 100)}% from a year before`
  const sentence = [
    `${fmt(last.writers)} people were active on Manifund in ${month}${trend}.`,
    current && `${fmt(current.writers)} so far this month.`,
    `${fmt(ever)} people have taken part since 2023.`,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <p className="mt-2.5 max-w-[60ch] text-pretty text-lg leading-normal text-gray-700">
      {sentence}
    </p>
  )
}

function Section(props: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-14">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-xl font-normal text-gray-900">{props.title}</h2>
        {props.aside}
      </div>
      {props.children}
    </section>
  )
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

function DataTable(props: { rows: ActivityRow[]; points: ActivePoint[]; period: Period }) {
  const rows = props.rows.map((r, i) => ({ ...r, partial: props.points[i].partial })).reverse()
  return (
    <div className="mt-3 max-h-96 overflow-auto">
      <table className="w-full text-right text-xs tabular-nums">
        <thead className="sticky top-0 bg-white text-gray-500">
          <tr className="border-b border-gray-200">
            <th className="py-1.5 pr-3 text-left font-normal">Period</th>
            <th className="px-2 py-1.5 font-normal">Active</th>
            <th className="px-2 py-1.5 font-normal">First time</th>
            {ACTIVITY_KINDS.map((k) => (
              <th key={k} className="px-2 py-1.5 font-normal">
                {KIND_LABELS[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-gray-700">
          {rows.map((r) => (
            <tr key={r.period} className="border-b border-gray-100">
              <td className="whitespace-nowrap py-1 pr-3 text-left">
                {periodLabel(r.period, props.period)}
                {r.partial && ' (so far)'}
              </td>
              <td className="px-2 py-1 text-gray-900">{fmt(r.writers)}</td>
              <td className="px-2 py-1">{fmt(r.newWriters)}</td>
              {ACTIVITY_KINDS.map((k) => (
                <td key={k} className="px-2 py-1">
                  {fmt(r.byKind[k] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

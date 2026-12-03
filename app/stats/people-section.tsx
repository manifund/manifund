'use client'
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { ACTIVITY_KINDS, ActivityKind, ActivityRow, RetentionCohort } from '@/db/activity-shared'
import { ActivePoint, ActiveChart } from './charts/active-chart'
import { LegendItem } from './charts/chart-tooltip'
import { RetentionHeatmap, RetentionLegend } from './charts/retention-heatmap'
import { SmallMultiples } from './charts/small-multiples'
import { COLORS, Period, fmt, periodEnd, periodLabel } from './charts/theme'

const PERIODS: {
  value: Period
  label: string
  window: number
  averageLabel: string
  yearAgo: number
}[] = [
  { value: 'month', label: 'Monthly', window: 3, averageLabel: '3-month average', yearAgo: 12 },
  {
    value: 'quarter',
    label: 'Quarterly',
    window: 4,
    averageLabel: '4-quarter average',
    yearAgo: 4,
  },
  { value: 'week', label: 'Weekly', window: 4, averageLabel: '4-week average', yearAgo: 52 },
]

const KIND_LABELS: Record<ActivityKind, string> = {
  comment: 'Comments',
  offer: 'Offers',
  donation: 'Donations',
  project: 'Projects posted',
  deposit: 'Deposits',
  withdraw: 'Withdrawals',
  follow: 'Follows',
}

function toPoints(rows: ActivityRow[], period: Period, window: number): ActivePoint[] {
  const now = Date.now()
  return rows.map((row, i) => {
    const partial = periodEnd(row.period, period) > now
    const span = rows.slice(Math.max(0, i - window + 1), i + 1)
    return {
      period: row.period,
      writers: row.writers,
      newWriters: row.newWriters,
      returning: row.writers - row.newWriters,
      partial,
      average:
        partial || span.length < window ? null : span.reduce((s, r) => s + r.writers, 0) / window,
    }
  })
}

export function PeopleSection(props: {
  activity: Record<Period, ActivityRow[]>
  retention: RetentionCohort[]
}) {
  const [period, setPeriod] = useState<Period>('month')
  const [hover, setHover] = useState<number | null>(null)
  const [allCohorts, setAllCohorts] = useState(false)
  const config = PERIODS.find((p) => p.value === period)!
  const rows = props.activity[period]
  const points = useMemo(() => toPoints(rows, period, config.window), [rows, period, config.window])

  const lastIndex = points.findLastIndex((p) => !p.partial)
  const last = points[lastIndex]
  if (!last) return null
  const yearAgo = points[lastIndex - config.yearAgo]
  const change = yearAgo?.writers ? (last.writers - yearAgo.writers) / yearAgo.writers : null
  const current = points[points.length - 1].partial ? points[points.length - 1] : null
  const everJoined = rows.reduce((s, r) => s + r.newWriters, 0)
  const shown = hover ?? lastIndex

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
          <div>
            <div className="text-sm text-gray-600">
              Active in {periodLabel(last.period, period)}
            </div>
            <div className="text-5xl font-semibold tracking-tight text-gray-900">
              {fmt(last.writers)}
            </div>
            {change !== null && (
              <div className="mt-1 text-sm text-gray-600">
                <span
                  className={clsx(
                    'font-medium',
                    change >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  )}
                >
                  {change >= 0 ? '↑' : '↓'} {Math.abs(Math.round(change * 100))}%
                </span>{' '}
                vs {periodLabel(yearAgo.period, period)}
              </div>
            )}
          </div>
          {current && (
            <Figure
              label={`${periodLabel(current.period, period)} so far`}
              value={fmt(current.writers)}
            />
          )}
          <Figure label="Have ever taken part" value={fmt(everJoined)} />
        </div>
        <Toggle
          options={PERIODS}
          value={period}
          onChange={(p) => {
            setHover(null)
            setPeriod(p)
          }}
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
        <LegendItem color={COLORS.primary} label="Returning" />
        <LegendItem color={COLORS.secondary} label="First time" />
        <LegendItem color={COLORS.ink} label={config.averageLabel} line />
      </div>
      <ActiveChart
        points={points}
        period={period}
        hover={hover}
        setHover={setHover}
        averageLabel={config.averageLabel}
      />

      <h3 className="mt-10 text-base font-semibold text-gray-900">What people did</h3>
      <p className="mb-3 mt-0.5 text-sm text-gray-600">
        People doing each, {periodLabel(points[shown].period, period)}. One scale for all.
      </p>
      <SmallMultiples
        series={ACTIVITY_KINDS.map((k) => ({
          key: k,
          label: KIND_LABELS[k],
          values: rows.map((r) => r.byKind[k] ?? 0),
        }))}
        partial={points.map((p) => p.partial)}
        shown={shown}
        setHover={setHover}
      />

      <h3 className="mt-12 text-base font-semibold text-gray-900">Who comes back</h3>
      <div className="mb-3 mt-0.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">
          People by the month they first took part, and the share active again in each later month.
        </p>
        <RetentionLegend />
      </div>
      <RetentionHeatmap cohorts={props.retention} rows={allCohorts ? undefined : 18} />
      {props.retention.length > 18 && (
        <button
          type="button"
          className="mt-2 text-sm text-gray-600 hover:text-gray-900"
          onClick={() => setAllCohorts(!allCohorts)}
        >
          {allCohorts ? 'Show recent months' : `Show all ${props.retention.length} months`}
        </button>
      )}

      <details className="mt-10 text-sm">
        <summary className="cursor-pointer text-gray-600 hover:text-gray-900">
          Show the numbers
        </summary>
        <DataTable rows={rows} points={points} period={period} />
      </details>
    </section>
  )
}

function Figure(props: { label: string; value: string }) {
  return (
    <div>
      <div className="text-sm text-gray-600">{props.label}</div>
      <div className="text-2xl font-semibold text-gray-900">{props.value}</div>
    </div>
  )
}

export function Toggle<T extends string>(props: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-sm">
      {props.options.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          onClick={() => props.onChange(value)}
          className={clsx(
            'rounded px-3 py-1 transition-colors',
            props.value === value
              ? 'bg-white text-orange-600 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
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
    <div className="mt-3 max-h-96 overflow-auto rounded border border-gray-200">
      <table className="w-full text-right text-xs tabular-nums">
        <thead className="sticky top-0 bg-gray-50 text-gray-600">
          <tr>
            <th className="px-2 py-1.5 text-left font-medium">Period</th>
            <th className="px-2 py-1.5 font-medium">Active</th>
            <th className="px-2 py-1.5 font-medium">First time</th>
            {ACTIVITY_KINDS.map((k) => (
              <th key={k} className="px-2 py-1.5 font-medium">
                {KIND_LABELS[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-gray-800">
          {rows.map((r) => (
            <tr key={r.period} className="border-t border-gray-100">
              <td className="whitespace-nowrap px-2 py-1 text-left">
                {periodLabel(r.period, props.period)}
                {r.partial && ' (so far)'}
              </td>
              <td className="px-2 py-1 font-medium">{fmt(r.writers)}</td>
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

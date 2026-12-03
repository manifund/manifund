'use client'
import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ACTIVITY_KINDS, ActivityKind, ActivityPeriod, ActivityRow } from '@/db/activity'

// Colors: brand orange for people who wrote before, teal for first-timers (checked for colorblind separation and
// 3:1 contrast on white). Text never wears them; the average line is ink.
const RETURNING = '#ea580c'
const NEW = '#0d9488'
const INK = '#1f2937'
const GRID = '#eef0f2'
const AXIS_TEXT = '#6b7280'

const PERIODS: { value: ActivityPeriod; label: string; window: number; windowLabel: string }[] = [
  { value: 'month', label: 'Monthly', window: 3, windowLabel: '3-month average' },
  { value: 'quarter', label: 'Quarterly', window: 4, windowLabel: '4-quarter average' },
  { value: 'week', label: 'Weekly', window: 4, windowLabel: '4-week average' },
]
const YEAR_AGO: Record<ActivityPeriod, number> = { month: 12, quarter: 4, week: 52 }

const KIND_LABELS: Record<ActivityKind, string> = {
  comment: 'Comments',
  offer: 'Offers',
  donation: 'Donations',
  project: 'Projects posted',
  deposit: 'Deposits',
  withdraw: 'Withdrawals',
  follow: 'Follows',
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Period keys are yyyy-mm-dd strings in UTC; read their parts directly so no timezone shifts them
function parts(key: string) {
  const [y, m, d] = key.split('-').map((n) => parseInt(n))
  return { y, m, d }
}

function periodLabel(key: string, period: ActivityPeriod) {
  const { y, m, d } = parts(key)
  if (period === 'quarter') return `Q${Math.floor((m - 1) / 3) + 1} ${y}`
  if (period === 'month') return `${MONTHS[m - 1]} ${y}`
  return `Week of ${MONTHS[m - 1]} ${d}, ${y}`
}

function periodEnd(key: string, period: ActivityPeriod) {
  const { y, m, d } = parts(key)
  if (period === 'week') return Date.UTC(y, m - 1, d + 7)
  return Date.UTC(y, m - 1 + (period === 'quarter' ? 3 : 1), 1)
}

function isNewYear(key: string, period: ActivityPeriod) {
  const { m, d } = parts(key)
  return period === 'week' ? m === 1 && d <= 7 : m === 1
}

const fmt = (n: number) => n.toLocaleString('en-US')

// Round the axis top up to a clean number and pick ~4 ticks
function niceTicks(max: number) {
  const raw = Math.max(max, 1) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? raw
  const top = Math.ceil(Math.max(max, 1) / step) * step
  const ticks: number[] = []
  for (let t = 0; t <= top + step / 2; t += step) ticks.push(Math.round(t))
  return { top, ticks }
}

// A column rising from the baseline: 4px rounded data-end on top, square at the base
function columnPath(x: number, y: number, w: number, h: number, round: boolean) {
  if (h <= 0 || w <= 0) return ''
  const r = round ? Math.min(4, w / 2, h) : 0
  return [
    `M${x},${y + h}`,
    `V${y + r}`,
    r ? `Q${x},${y} ${x + r},${y}` : '',
    `H${x + w - r}`,
    r ? `Q${x + w},${y} ${x + w},${y + r}` : '',
    `V${y + h}`,
    'Z',
  ].join(' ')
}

function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

type Prepared = ActivityRow & { returning: number; partial: boolean; average: number | null }

function prepare(rows: ActivityRow[], period: ActivityPeriod, window: number): Prepared[] {
  const now = Date.now()
  return rows.map((row, i) => {
    const partial = periodEnd(row.period, period) > now
    const span = rows.slice(Math.max(0, i - window + 1), i + 1)
    return {
      ...row,
      returning: row.writers - row.newWriters,
      partial,
      average:
        partial || span.length < window ? null : span.reduce((s, r) => s + r.writers, 0) / window,
    }
  })
}

export function Activity(props: { data: Record<ActivityPeriod, ActivityRow[]> }) {
  const [period, setPeriod] = useState<ActivityPeriod>('month')
  const [hover, setHover] = useState<number | null>(null)
  const config = PERIODS.find((p) => p.value === period)!
  const rows = useMemo(
    () => prepare(props.data[period], period, config.window),
    [props.data, period, config.window]
  )
  const complete = rows.filter((r) => !r.partial)
  const last = complete[complete.length - 1]
  const lastIndex = rows.indexOf(last)
  const yearAgo = rows[lastIndex - YEAR_AGO[period]]
  const current = rows[rows.length - 1]?.partial ? rows[rows.length - 1] : null
  const everWritten = rows.reduce((s, r) => s + r.newWriters, 0)

  if (!last) return null
  const change = yearAgo?.writers ? (last.writers - yearAgo.writers) / yearAgo.writers : null

  return (
    <div className="mt-6">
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
          <SmallStat label="New that period" value={fmt(last.newWriters)} />
          {current && (
            <SmallStat
              label={`${periodLabel(current.period, period)} so far`}
              value={fmt(current.writers)}
            />
          )}
          <SmallStat label="Have ever taken part" value={fmt(everWritten)} />
        </div>
        <PeriodToggle
          period={period}
          setPeriod={(p) => {
            setHover(null)
            setPeriod(p)
          }}
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
        <LegendSwatch color={RETURNING} label="Returning" />
        <LegendSwatch color={NEW} label="First time" />
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded" style={{ background: INK }} />
          {config.windowLabel}
        </span>
      </div>
      <MainChart
        rows={rows}
        period={period}
        hover={hover}
        setHover={setHover}
        labelIndex={lastIndex}
        windowLabel={config.windowLabel}
      />

      <h2 className="mt-10 text-base font-semibold text-gray-900">By action</h2>
      <p className="mt-0.5 text-sm text-gray-600">
        People doing each, on one shared scale.{' '}
        {hover !== null
          ? periodLabel(rows[hover].period, period)
          : periodLabel(last.period, period)}{' '}
        shown.
      </p>
      <SmallMultiples rows={rows} hover={hover} setHover={setHover} lastIndex={lastIndex} />

      <details className="mt-8 text-sm">
        <summary className="cursor-pointer text-gray-600 hover:text-gray-900">
          Show the numbers
        </summary>
        <DataTable rows={rows} period={period} />
      </details>
    </div>
  )
}

function SmallStat(props: { label: string; value: string }) {
  return (
    <div>
      <div className="text-sm text-gray-600">{props.label}</div>
      <div className="text-2xl font-semibold text-gray-900">{props.value}</div>
    </div>
  )
}

function LegendSwatch(props: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: props.color }} />
      {props.label}
    </span>
  )
}

function PeriodToggle(props: { period: ActivityPeriod; setPeriod: (p: ActivityPeriod) => void }) {
  return (
    <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-sm">
      {PERIODS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          onClick={() => props.setPeriod(value)}
          className={clsx(
            'rounded px-3 py-1 transition-colors',
            props.period === value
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

const M = { top: 22, right: 8, bottom: 26, left: 40 }

function MainChart(props: {
  rows: Prepared[]
  period: ActivityPeriod
  hover: number | null
  setHover: (i: number | null) => void
  labelIndex: number
  windowLabel: string
}) {
  const { rows, period, hover, setHover, labelIndex } = props
  const [ref, width] = useWidth<HTMLDivElement>(800)
  const height = width < 500 ? 220 : 300
  const innerW = Math.max(width - M.left - M.right, 10)
  const innerH = height - M.top - M.bottom
  const n = rows.length
  const step = innerW / n
  const barW = Math.max(1, Math.min(24, step * (step > 6 ? 0.7 : 0.8)))
  const gap = barW >= 4 ? 2 : 1
  const { top, ticks } = niceTicks(
    Math.max(...rows.map((r) => Math.max(r.writers, r.average ?? 0)))
  )
  const y = (v: number) => M.top + innerH - (v / top) * innerH
  const x = (i: number) => M.left + i * step + (step - barW) / 2
  const cx = (i: number) => M.left + i * step + step / 2

  const linePoints = rows
    .map((r, i) => (r.average === null ? null : `${cx(i)},${y(r.average)}`))
    .filter(Boolean)
  const lastAvgIndex = rows.findLastIndex((r) => r.average !== null)

  function onMove(clientX: number) {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const i = Math.floor((clientX - rect.left - M.left) / step)
    setHover(i >= 0 && i < n ? i : null)
  }

  const hovered = hover !== null ? rows[hover] : null
  const tooltipLeft = hover !== null ? Math.min(Math.max(cx(hover) - 90, 0), width - 180) : 0

  return (
    <div
      ref={ref}
      className="relative mt-2 select-none"
      onPointerMove={(e) => onMove(e.clientX)}
      onPointerDown={(e) => onMove(e.clientX)}
      onPointerLeave={() => setHover(null)}
    >
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Active people per ${period}, split into returning and first-time, with a ${props.windowLabel}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text
              x={M.left - 8}
              y={y(t)}
              dy="0.32em"
              textAnchor="end"
              fontSize={11}
              fill={AXIS_TEXT}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmt(t)}
            </text>
          </g>
        ))}
        {hover !== null && (
          <rect x={M.left + hover * step} y={M.top} width={step} height={innerH} fill="#f3f4f6" />
        )}
        {rows.map((r, i) => {
          const hNew = (r.newWriters / top) * innerH
          const hRet = (r.returning / top) * innerH
          const split = hNew > 0 && hRet > 0
          const base = M.top + innerH
          return (
            <g key={r.period} opacity={r.partial ? 0.35 : 1}>
              <path
                d={columnPath(x(i), base - hRet, barW, hRet, !split && hNew <= 0)}
                fill={RETURNING}
              />
              <path
                d={columnPath(
                  x(i),
                  base - hRet - hNew,
                  barW,
                  Math.max(hNew - (split ? gap : 0), 0),
                  true
                )}
                fill={NEW}
              />
            </g>
          )
        })}
        {linePoints.length > 1 && (
          <polyline
            points={linePoints.join(' ')}
            fill="none"
            stroke={INK}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {lastAvgIndex >= 0 && (
          <circle
            cx={cx(lastAvgIndex)}
            cy={y(rows[lastAvgIndex].average!)}
            r={4}
            fill={INK}
            stroke="white"
            strokeWidth={2}
          />
        )}
        {hover === null && rows[labelIndex] && (
          <text
            x={cx(labelIndex)}
            y={y(rows[labelIndex].writers) - 6}
            textAnchor={labelIndex > n - 3 ? 'end' : 'middle'}
            fontSize={12}
            fontWeight={600}
            fill="#111827"
          >
            {fmt(rows[labelIndex].writers)}
          </text>
        )}
        <line
          x1={M.left}
          x2={width - M.right}
          y1={M.top + innerH}
          y2={M.top + innerH}
          stroke="#d1d5db"
        />
        {rows.map((r, i) =>
          isNewYear(r.period, period) ? (
            <text
              key={r.period}
              x={M.left + i * step}
              y={height - 8}
              fontSize={11}
              fill={AXIS_TEXT}
            >
              {r.period.slice(0, 4)}
            </text>
          ) : null
        )}
      </svg>
      {hovered && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-[180px] rounded-md border border-gray-200 bg-white px-3 py-2 text-xs shadow-md"
          style={{ left: tooltipLeft }}
        >
          <div className="font-medium text-gray-900">
            {periodLabel(hovered.period, period)}
            {hovered.partial && <span className="font-normal text-gray-500"> (so far)</span>}
          </div>
          <TooltipRow label="Active" value={fmt(hovered.writers)} strong />
          <TooltipRow label="Returning" value={fmt(hovered.returning)} color={RETURNING} />
          <TooltipRow label="First time" value={fmt(hovered.newWriters)} color={NEW} />
          {hovered.average !== null && (
            <TooltipRow label="Average" value={fmt(Math.round(hovered.average))} line />
          )}
        </div>
      )}
    </div>
  )
}

function TooltipRow(props: {
  label: string
  value: string
  color?: string
  line?: boolean
  strong?: boolean
}) {
  return (
    <div className="mt-1 flex items-center justify-between gap-3 text-gray-600">
      <span className="inline-flex items-center gap-1.5">
        {props.color && (
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: props.color }} />
        )}
        {props.line && (
          <span className="inline-block h-0.5 w-3 rounded" style={{ background: INK }} />
        )}
        {props.label}
      </span>
      <span
        className={clsx(
          'tabular-nums',
          props.strong ? 'font-semibold text-gray-900' : 'text-gray-900'
        )}
      >
        {props.value}
      </span>
    </div>
  )
}

function SmallMultiples(props: {
  rows: Prepared[]
  hover: number | null
  setHover: (i: number | null) => void
  lastIndex: number
}) {
  const { rows, hover, setHover, lastIndex } = props
  const shown = hover ?? lastIndex
  const max = Math.max(1, ...rows.flatMap((r) => ACTIVITY_KINDS.map((k) => r.byKind[k] ?? 0)))
  return (
    <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
      {ACTIVITY_KINDS.map((kind) => (
        <Multiple
          key={kind}
          label={KIND_LABELS[kind]}
          values={rows.map((r) => r.byKind[kind] ?? 0)}
          partial={rows.map((r) => r.partial)}
          max={max}
          shown={shown}
          setHover={setHover}
        />
      ))}
    </div>
  )
}

function Multiple(props: {
  label: string
  values: number[]
  partial: boolean[]
  max: number
  shown: number
  setHover: (i: number | null) => void
}) {
  const { values, partial, max, shown, setHover } = props
  const [ref, width] = useWidth<HTMLDivElement>(180)
  const height = 56
  const n = values.length
  const step = width / n
  const barW = Math.max(1, Math.min(12, step * 0.75))
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-gray-700">{props.label}</span>
        <span className="text-sm font-semibold tabular-nums text-gray-900">
          {fmt(values[shown] ?? 0)}
        </span>
      </div>
      <div
        ref={ref}
        className="mt-1"
        onPointerMove={(e) => {
          const rect = ref.current?.getBoundingClientRect()
          if (!rect) return
          const i = Math.floor((e.clientX - rect.left) / step)
          setHover(i >= 0 && i < n ? i : null)
        }}
        onPointerLeave={() => setHover(null)}
      >
        <svg width={width} height={height} aria-hidden>
          {values.map((v, i) => {
            const h = (v / max) * (height - 2)
            return (
              <path
                key={i}
                d={columnPath(i * step + (step - barW) / 2, height - 1 - h, barW, h, true)}
                fill={RETURNING}
                opacity={i === shown ? 1 : partial[i] ? 0.2 : 0.45}
              />
            )
          })}
          <line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke="#d1d5db" />
        </svg>
      </div>
    </div>
  )
}

function DataTable(props: { rows: Prepared[]; period: ActivityPeriod }) {
  const rows = [...props.rows].reverse()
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

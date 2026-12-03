'use client'
import { localPoint } from '@visx/event'
import { useParentSize } from '@visx/responsive'
import { scaleBand, scaleQuantize } from '@visx/scale'
import { TooltipWithBounds, useTooltip } from '@visx/tooltip'
import { RetentionCohort } from '@/db/activity-shared'
import { TooltipCard, TooltipRow } from './chart-tooltip'
import { COLORS, ORANGE_RAMP, fmt, pct, periodLabel, shortMonth } from './theme'

const MONTHS_SHOWN = 12
const MIN_COHORT = 10 // smaller cohorts are listed but not colored: a percentage of 4 people says little
const LEFT = 92 // cohort label + size
const TOP = 22
const MAX_SHARE = 0.4

type Cell = { cohort: RetentionCohort; k: number }

export function RetentionHeatmap(props: { cohorts: RetentionCohort[]; rows?: number }) {
  // Newest first: the rows people care about are on top
  const cohorts = [...props.cohorts].reverse().slice(0, props.rows ?? Infinity)
  const { parentRef, width } = useParentSize({ initialSize: { width: 800 }, debounceTime: 50 })
  const cellH = 18
  const height = TOP + cohorts.length * cellH
  const columns = Array.from({ length: MONTHS_SHOWN }, (_, i) => i + 1)
  const x = scaleBand({ domain: columns, range: [LEFT, width], paddingInner: 0.08 })
  const color = scaleQuantize({ domain: [0, MAX_SHARE], range: ORANGE_RAMP.slice(1) })
  const tooltip = useTooltip<Cell>()

  return (
    <div ref={parentRef} className="relative w-full">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Share of each month's new people who were active again in later months"
      >
        <text x={LEFT - 8} y={12} textAnchor="end" fontSize={11} fill={COLORS.axisText}>
          Months later
        </text>
        {columns.map((k) => (
          <text
            key={k}
            x={(x(k) ?? 0) + x.bandwidth() / 2}
            y={12}
            textAnchor="middle"
            fontSize={11}
            fill={COLORS.axisText}
          >
            {k}
          </text>
        ))}
        {cohorts.map((c, row) => {
          const size = c.people[0] ?? 0
          const top = TOP + row * cellH
          return (
            <g key={c.cohort}>
              <text x={0} y={top + cellH / 2} dy="0.35em" fontSize={11} fill="#374151">
                {shortMonth(c.cohort)}
              </text>
              <text
                x={LEFT - 8}
                y={top + cellH / 2}
                dy="0.35em"
                textAnchor="end"
                fontSize={11}
                fill={COLORS.axisText}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {fmt(size)}
              </text>
              {columns.map((k) => {
                if (k >= c.people.length && !observed(c.cohort, k)) return null
                const share = size ? (c.people[k] ?? 0) / size : 0
                const small = size < MIN_COHORT
                const thisMonth = !observed(c.cohort, k + 1) // the month in progress: counts so far
                const isHover = tooltip.tooltipData?.cohort === c && tooltip.tooltipData?.k === k
                return (
                  <rect
                    key={k}
                    x={x(k)}
                    y={top + 1}
                    width={x.bandwidth()}
                    height={cellH - 2}
                    rx={3}
                    fill={small ? '#f9fafb' : share === 0 ? ORANGE_RAMP[0] : color(share)}
                    opacity={thisMonth ? 0.5 : 1}
                    stroke={isHover ? COLORS.ink : 'none'}
                    strokeWidth={1.5}
                    onPointerEnter={(e) => {
                      const p = localPoint(e)
                      tooltip.showTooltip({
                        tooltipLeft: p?.x,
                        tooltipTop: p?.y,
                        tooltipData: { cohort: c, k },
                      })
                    }}
                    onPointerLeave={() => tooltip.hideTooltip()}
                  />
                )
              })}
            </g>
          )
        })}
      </svg>
      {tooltip.tooltipOpen && tooltip.tooltipData && (
        <TooltipWithBounds
          left={tooltip.tooltipLeft}
          top={tooltip.tooltipTop}
          unstyled
          applyPositionStyle
          className="pointer-events-none z-10"
        >
          <RetentionTooltip cell={tooltip.tooltipData} />
        </TooltipWithBounds>
      )}
    </div>
  )
}

// A cohort month plus k months is in the past, so a missing value means nobody came back (not "not yet")
function observed(cohort: string, k: number) {
  const [y, m] = cohort.split('-').map((n) => parseInt(n))
  const now = new Date()
  return Date.UTC(y, m - 1 + k, 1) <= Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
}

function RetentionTooltip(props: { cell: Cell }) {
  const { cohort, k } = props.cell
  const size = cohort.people[0] ?? 0
  const back = cohort.people[k] ?? 0
  return (
    <TooltipCard title={`Started ${periodLabel(cohort.cohort, 'month')}`}>
      <TooltipRow label="First-time people" value={fmt(size)} />
      <TooltipRow label={`Active ${k} month${k === 1 ? '' : 's'} later`} value={fmt(back)} strong />
      <TooltipRow label="Share" value={size ? pct(back / size) : '–'} />
      {size < MIN_COHORT && <div className="mt-1 text-gray-500">Too few people to color</div>}
    </TooltipCard>
  )
}

export function RetentionLegend() {
  const steps = ORANGE_RAMP.slice(1)
  return (
    <div className="flex items-center gap-2 text-xs text-gray-600">
      <span>0%</span>
      <div className="flex">
        {steps.map((c) => (
          <span
            key={c}
            className="h-2.5 w-5 first:rounded-l-sm last:rounded-r-sm"
            style={{ background: c }}
          />
        ))}
      </div>
      <span>{pct(MAX_SHARE)}+ came back</span>
    </div>
  )
}

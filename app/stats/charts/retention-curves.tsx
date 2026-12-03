'use client'
import { localPoint } from '@visx/event'
import { useParentSize } from '@visx/responsive'
import { scaleLinear } from '@visx/scale'
import { LinePath } from '@visx/shape'
import { TooltipWithBounds, useTooltip } from '@visx/tooltip'
import { PointerEvent } from 'react'
import { RetentionCohort } from '@/db/activity-shared'
import { TooltipCard, TooltipRow } from './chart-tooltip'
import { COLORS, FONT, pct } from './theme'

const MONTHS = 12
const MIN_PEOPLE = 100 // a point needs this many newcomers behind it to be drawn
const MARGIN = { top: 12, right: 44, bottom: 30, left: 36 }

export type RetentionLine = { year: number; shares: (number | null)[] } // shares[k-1]: active k months later

// Newcomers grouped by the year of their first action: of everyone whose k-th month has finished, the share who
// were active in it. A month still in progress is left out, so the newest year's line is short, not low.
export function retentionLines(cohorts: RetentionCohort[], now = new Date()): RetentionLine[] {
  const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth()
  const years = new Map<number, { back: number[]; size: number[] }>()
  for (const c of cohorts) {
    const [y, m] = c.cohort.split('-').map((n) => parseInt(n))
    const start = y * 12 + m - 1
    const year = years.get(y) ?? { back: Array(MONTHS).fill(0), size: Array(MONTHS).fill(0) }
    for (let k = 1; k <= MONTHS; k++) {
      if (start + k >= thisMonth) break
      year.back[k - 1] += c.people[k] ?? 0
      year.size[k - 1] += c.people[0] ?? 0
    }
    years.set(y, year)
  }
  return [...years.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, { back, size }]) => ({
      year,
      shares: back.map((b, i) => (size[i] >= MIN_PEOPLE ? b / size[i] : null)),
    }))
    .filter((l) => l.shares.some((s) => s !== null))
}

export function RetentionCurves(props: { lines: RetentionLine[] }) {
  const { lines } = props
  const { parentRef, width } = useParentSize({ initialSize: { width: 800 }, debounceTime: 50 })
  const height = width < 520 ? 240 : 280
  const innerW = Math.max(width - MARGIN.left - MARGIN.right, 10)
  const innerH = height - MARGIN.top - MARGIN.bottom
  const tooltip = useTooltip<number>()
  const latest = lines[lines.length - 1]?.year

  const x = scaleLinear({ domain: [1, MONTHS], range: [0, innerW] })
  const top = Math.max(0.05, ...lines.flatMap((l) => l.shares.map((s) => s ?? 0)))
  const y = scaleLinear({ domain: [0, top], range: [innerH, 0], nice: 4 })
  const ticks = y.ticks(4).filter((t) => t > 0)

  // End labels, nudged apart so none overlap
  const ends = lines
    .map((l) => {
      const k = l.shares.findLastIndex((s) => s !== null)
      return { year: l.year, k: k + 1, y: y(l.shares[k]!) }
    })
    .sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 12)

  function onPointer(event: PointerEvent<SVGRectElement>) {
    const point = localPoint(event)
    if (!point) return
    const k = Math.round(x.invert(point.x - MARGIN.left))
    if (k < 1 || k > MONTHS) return tooltip.hideTooltip()
    tooltip.showTooltip({ tooltipLeft: x(k) + MARGIN.left, tooltipTop: point.y, tooltipData: k })
  }
  const hoverK = tooltip.tooltipOpen ? tooltip.tooltipData : undefined

  return (
    <div ref={parentRef} className="relative w-full">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Share of each year's newcomers who were active again, by months since their first time"
        style={{ fontFamily: FONT }}
      >
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {ticks.map((t) => (
            <line key={t} x1={0} x2={innerW} y1={y(t)} y2={y(t)} stroke={COLORS.grid} />
          ))}
          <line x1={0} x2={innerW} y1={innerH + 0.5} y2={innerH + 0.5} stroke="#9ca3af" />
          {ticks.map((t) => (
            <text
              key={t}
              x={-MARGIN.left}
              y={y(t)}
              dy="0.35em"
              fontSize={11}
              fill={COLORS.axisText}
            >
              {pct(t)}
            </text>
          ))}
          {hoverK && <line x1={x(hoverK)} x2={x(hoverK)} y1={0} y2={innerH} stroke={COLORS.axis} />}
          {(width < 520 ? [1, 6, 12] : [1, 3, 6, 9, 12]).map((k) => (
            <text
              key={k}
              x={x(k)}
              y={innerH + 17}
              fontSize={11}
              fill={COLORS.axisText}
              textAnchor={k === 12 ? 'end' : 'middle'}
              dx={k === 12 ? 4 : 0}
            >
              {k === 12 ? '12 months later' : k}
            </text>
          ))}
          {lines.map((l) => {
            const pts = l.shares.map((s, i) => ({ k: i + 1, s })).filter((p) => p.s !== null)
            const isLatest = l.year === latest
            return (
              <g key={l.year}>
                <LinePath
                  data={pts}
                  x={(p) => x(p.k)}
                  y={(p) => y(p.s!)}
                  stroke={isLatest ? COLORS.highlight : '#9ca3af'}
                  strokeWidth={isLatest ? 2.5 : 1.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {pts.length > 0 && (
                  <circle
                    cx={x(pts[pts.length - 1].k)}
                    cy={y(pts[pts.length - 1].s!)}
                    r={isLatest ? 4 : 3}
                    fill={isLatest ? COLORS.highlight : '#9ca3af'}
                    stroke={COLORS.surface}
                    strokeWidth={1.5}
                  />
                )}
              </g>
            )
          })}
          {ends.map((e) => (
            <text
              key={e.year}
              x={x(e.k) + 8}
              y={e.y}
              dy="0.35em"
              fontSize={12}
              fill={e.year === latest ? COLORS.ink : COLORS.label}
            >
              {e.year}
            </text>
          ))}
          <rect
            width={innerW}
            height={innerH}
            fill="transparent"
            style={{ touchAction: 'pan-y' }}
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={() => tooltip.hideTooltip()}
          />
        </g>
      </svg>
      {hoverK && (
        <TooltipWithBounds
          left={tooltip.tooltipLeft}
          top={tooltip.tooltipTop}
          unstyled
          applyPositionStyle
          className="pointer-events-none z-10"
        >
          <TooltipCard title={`${hoverK} month${hoverK === 1 ? '' : 's'} after their first time`}>
            {[...lines].reverse().map((l) => (
              <TooltipRow
                key={l.year}
                label={`Started in ${l.year}`}
                value={l.shares[hoverK - 1] === null ? '–' : pct(l.shares[hoverK - 1]!)}
                line={l.year === latest ? COLORS.highlight : '#9ca3af'}
              />
            ))}
          </TooltipCard>
        </TooltipWithBounds>
      )}
    </div>
  )
}

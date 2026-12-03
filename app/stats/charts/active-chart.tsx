'use client'
import { localPoint } from '@visx/event'
import { useParentSize } from '@visx/responsive'
import { scaleBand, scaleLinear } from '@visx/scale'
import { TooltipWithBounds, useTooltip } from '@visx/tooltip'
import { PointerEvent } from 'react'
import { TooltipCard, TooltipRow } from './chart-tooltip'
import { COLORS, FONT, Period, fmt, isYearStart, periodLabel, periodOf } from './theme'

export type ActivePoint = {
  period: string
  writers: number
  newWriters: number
  returning: number
  partial: boolean
}

// Rounds that brought a wave of new people, named on the bar they landed in. Most important first: when labels
// collide, the later one is dropped.
const MOMENTS = [
  { date: '2024-08-01', label: 'EA Community Choice' },
  { date: '2026-12-01', label: 'Community Choice 2026' },
  { date: '2024-02-01', label: 'ACX Grants' },
  { date: '2023-03-01', label: 'ACX Mini-Grants' },
]

export const CHART_MARGIN = { top: 24, right: 0, bottom: 24, left: 0 }

// The time axis every chart on the page shares, so a period sits at the same x in each
export function timeScale(points: { period: string }[], width: number) {
  return scaleBand({
    domain: points.map((p) => p.period),
    range: [0, Math.max(width, 10)],
    paddingInner: points.length > 60 ? 0.2 : 0.25,
    paddingOuter: 0.05,
  })
}

export function ActiveChart(props: {
  points: ActivePoint[]
  period: Period
  hover: number | null
  setHover: (i: number | null) => void
}) {
  const { points, period, hover, setHover } = props
  const { parentRef, width } = useParentSize({ initialSize: { width: 800 }, debounceTime: 50 })
  const height = width < 520 ? 260 : 340
  const innerW = width
  const innerH = height - CHART_MARGIN.top - CHART_MARGIN.bottom
  const tooltip = useTooltip<number>()

  const x = timeScale(points, innerW)
  const top = Math.max(...points.map((p) => p.writers), 1)
  const y = scaleLinear({ domain: [0, top], range: [innerH, 0], nice: 4 })
  const ticks = y.ticks(4).filter((t) => t > 0)
  const barW = x.bandwidth()
  const center = (key: string) => (x(key) ?? 0) + barW / 2
  const radius = Math.min(2, barW / 2)

  // A label sits just above its bar; one that would run into an earlier label is dropped
  // A label sits just above the tallest bar it spans, and is dropped if it would hit a placed label or tick label
  type Box = { left: number; right: number; top: number; bottom: number }
  const hits = (a: Box, b: Box) =>
    a.left < b.right + 6 && b.left < a.right + 6 && a.top < b.bottom && b.top < a.bottom
  const taken: Box[] = ticks.map((t, i) => ({
    left: 0,
    right: (fmt(t).length + (i === ticks.length - 1 ? 7 : 0)) * 6.5,
    top: y(t) - 16,
    bottom: y(t) - 2,
  }))
  const labels: {
    key: string
    label: string
    x: number
    y: number
    anchor: 'start' | 'middle' | 'end'
  }[] = []
  for (const m of MOMENTS) {
    const key = periodOf(m.date, period)
    const p = points.find((p) => p.period === key)
    if (!p) continue
    const w = m.label.length * 5.6
    const c = center(key)
    const anchor = c + w / 2 > innerW ? 'end' : c - w / 2 < 0 ? 'start' : 'middle'
    const left = anchor === 'end' ? c - w : anchor === 'start' ? c : c - w / 2
    const under = points.filter((q) => {
      const qx = x(q.period) ?? 0
      return qx + barW > left && qx < left + w
    })
    const ly = y(Math.max(p.writers, ...under.map((q) => q.writers))) - 7
    const box = { left, right: left + w, top: ly - 11, bottom: ly + 2 }
    if (ly < -CHART_MARGIN.top + 12 || taken.some((t) => hits(t, box))) continue
    taken.push(box)
    labels.push({ key, label: m.label, x: c, y: ly, anchor })
  }

  function onPointer(event: PointerEvent<SVGRectElement>) {
    const point = localPoint(event)
    if (!point) return
    const i = Math.floor((point.x / innerW) * points.length)
    if (i < 0 || i >= points.length) return setHover(null)
    setHover(i)
    tooltip.showTooltip({
      tooltipLeft: center(points[i].period),
      tooltipTop: Math.min(point.y, y(points[i].writers) + CHART_MARGIN.top),
      tooltipData: i,
    })
  }

  const hovered = hover !== null ? points[hover] : null

  return (
    <div ref={parentRef} className="relative w-full">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`People active each ${period}, split into returning and first-time`}
        style={{ fontFamily: FONT }}
      >
        <g transform={`translate(0,${CHART_MARGIN.top})`}>
          {ticks.map((t) => (
            <line key={t} x1={0} x2={innerW} y1={y(t)} y2={y(t)} stroke={COLORS.grid} />
          ))}
          {hovered && (
            <rect
              x={(x(hovered.period) ?? 0) - (x.step() - barW) / 2}
              y={0}
              width={x.step()}
              height={innerH}
              fill={COLORS.hoverBand}
            />
          )}
          {points.map((p) => {
            const hRet = innerH - y(p.returning)
            const hNew = innerH - y(p.newWriters)
            const gap = hRet > 0 && hNew > 1 && barW > 3 ? 1 : 0
            const bx = x(p.period) ?? 0
            return (
              <g key={`${period}-${p.period}`} opacity={p.partial ? 0.35 : 1}>
                {hRet > 0 && (
                  <path
                    d={roundedTop(bx, innerH - hRet, barW, hRet, hNew > 0 ? 0 : radius)}
                    fill={COLORS.returning}
                  />
                )}
                {hNew - gap > 0 && (
                  <path
                    d={roundedTop(bx, innerH - hRet - hNew, barW, hNew - gap, radius)}
                    fill={COLORS.first}
                  />
                )}
              </g>
            )
          })}
          <line x1={0} x2={innerW} y1={innerH + 0.5} y2={innerH + 0.5} stroke="#9ca3af" />
          {ticks.map((t, i) => (
            <text
              key={t}
              x={0}
              y={y(t) - 5}
              fontSize={11}
              fill={COLORS.axisText}
              stroke={COLORS.surface}
              strokeWidth={3}
              paintOrder="stroke"
            >
              {fmt(t)}
              {i === ticks.length - 1 && ' people'}
            </text>
          ))}
          {labels.map((l) => (
            <text
              key={l.key}
              x={l.x}
              y={l.y}
              textAnchor={l.anchor}
              fontSize={11}
              fill={COLORS.label}
              stroke={COLORS.surface}
              strokeWidth={3}
              paintOrder="stroke"
            >
              {l.label}
            </text>
          ))}
          {points
            .filter((p) => isYearStart(p.period, period))
            .map((p) => (
              <g key={p.period} transform={`translate(${x(p.period) ?? 0},${innerH})`}>
                <line y1={0} y2={4} stroke="#9ca3af" />
                <text x={0} y={17} fontSize={11} fill={COLORS.axisText}>
                  {p.period.slice(0, 4)}
                </text>
              </g>
            ))}
          <rect
            width={innerW}
            height={innerH}
            fill="transparent"
            style={{ touchAction: 'pan-y' }}
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={() => {
              setHover(null)
              tooltip.hideTooltip()
            }}
          />
        </g>
      </svg>
      {hovered && tooltip.tooltipOpen && (
        <TooltipWithBounds
          left={tooltip.tooltipLeft}
          top={tooltip.tooltipTop}
          unstyled
          applyPositionStyle
          className="pointer-events-none z-10"
        >
          <TooltipCard
            title={
              <>
                {periodLabel(hovered.period, period)}
                {hovered.partial && <span className="text-gray-400"> so far</span>}
              </>
            }
          >
            <TooltipRow
              label="Returning"
              value={fmt(hovered.returning)}
              swatch={COLORS.returning}
            />
            <TooltipRow label="First time" value={fmt(hovered.newWriters)} swatch={COLORS.first} />
            <TooltipRow label="Active" value={fmt(hovered.writers)} strong />
          </TooltipCard>
        </TooltipWithBounds>
      )}
    </div>
  )
}

// A bar with only its top corners rounded, so it sits square on the baseline
export function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h))
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

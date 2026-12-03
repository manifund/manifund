'use client'
import { AxisBottom, AxisLeft } from '@visx/axis'
import { curveMonotoneX } from '@visx/curve'
import { localPoint } from '@visx/event'
import { GridRows } from '@visx/grid'
import { Group } from '@visx/group'
import { useParentSize } from '@visx/responsive'
import { scaleBand, scaleLinear } from '@visx/scale'
import { BarRounded, LinePath } from '@visx/shape'
import { TooltipWithBounds, useTooltip } from '@visx/tooltip'
import { PointerEvent } from 'react'
import { TooltipCard, TooltipRow } from './chart-tooltip'
import { COLORS, Period, fmt, isYearStart, periodLabel, periodOf } from './theme'

export type ActivePoint = {
  period: string
  writers: number
  newWriters: number
  returning: number
  partial: boolean
  average: number | null
}

// Moments worth naming on the chart: rounds that brought a wave of new people (dates from the rounds' projects)
const MOMENTS = [
  { date: '2023-03-01', label: 'ACX Mini-Grants' },
  { date: '2024-02-01', label: 'ACX Grants 2024' },
  { date: '2024-08-01', label: 'EA Community Choice' },
  { date: '2026-12-01', label: 'Community Choice 2026' },
]

const MARGIN = { top: 42, right: 12, bottom: 28, left: 40 }

export function ActiveChart(props: {
  points: ActivePoint[]
  period: Period
  hover: number | null
  setHover: (i: number | null) => void
  averageLabel: string
}) {
  const { points, period, hover, setHover } = props
  const { parentRef, width } = useParentSize({ initialSize: { width: 800 }, debounceTime: 50 })
  const height = width < 520 ? 240 : 320
  const innerW = Math.max(width - MARGIN.left - MARGIN.right, 10)
  const innerH = height - MARGIN.top - MARGIN.bottom
  const tooltip = useTooltip<number>()

  const x = scaleBand({
    domain: points.map((p) => p.period),
    range: [0, innerW],
    paddingInner: points.length > 60 ? 0.15 : 0.3,
    paddingOuter: 0.1,
  })
  const top = Math.max(...points.map((p) => Math.max(p.writers, p.average ?? 0)), 1)
  const y = scaleLinear({ domain: [0, top], range: [innerH, 0], nice: 4 })
  const barW = Math.min(24, x.bandwidth())
  const barX = (key: string) => (x(key) ?? 0) + (x.bandwidth() - barW) / 2
  const center = (key: string) => (x(key) ?? 0) + x.bandwidth() / 2
  const gap = barW >= 4 ? 2 : 1
  const radius = Math.min(4, barW / 2)

  const averaged = points.filter((p) => p.average !== null)
  const lastAvg = averaged[averaged.length - 1]
  const labelled = [...points].reverse().find((p) => !p.partial)
  // Each label takes the first of two lines where it fits; one that fits on neither keeps just its rule
  const labelWidth = (label: string) => label.length * 6 + 8
  const placed: { left: number; right: number; row: number }[] = []
  const moments: { key: string; label: string; row: number | null }[] = []
  for (const m of MOMENTS) {
    const key = periodOf(m.date, period)
    if (!points.some((p) => p.period === key)) continue
    const c = center(key)
    const w = labelWidth(m.label)
    const left = c + w > innerW ? c - w : c < w / 2 ? c : c - w / 2
    const row = [0, 1].find((r) =>
      placed.every((p) => p.row !== r || left > p.right || left + w < p.left)
    )
    if (row !== undefined) placed.push({ left, right: left + w, row })
    moments.push({ key, label: m.label, row: row ?? null })
  }

  function onPointer(event: PointerEvent<SVGRectElement>) {
    const point = localPoint(event)
    if (!point) return
    const i = Math.floor(((point.x - MARGIN.left) / innerW) * points.length)
    if (i < 0 || i >= points.length) return setHover(null)
    setHover(i)
    tooltip.showTooltip({
      tooltipLeft: center(points[i].period) + MARGIN.left,
      tooltipTop: point.y,
      tooltipData: i,
    })
  }

  const hovered = hover !== null ? points[hover] : null

  return (
    <div ref={parentRef} className="relative w-full">
      <style>{`@keyframes stats-grow { from { transform: scaleY(0) } } .stats-bar { transform-box: fill-box; transform-origin: bottom; animation: stats-grow 500ms cubic-bezier(.2,.8,.2,1) both } @media (prefers-reduced-motion: reduce) { .stats-bar { animation: none } }`}</style>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Active people per ${period}, returning and first-time, with a ${props.averageLabel}`}
      >
        <Group left={MARGIN.left} top={MARGIN.top}>
          <GridRows scale={y} width={innerW} numTicks={4} stroke={COLORS.grid} />
          {hovered && (
            <rect
              x={(x(hovered.period) ?? 0) - (x.step() - x.bandwidth()) / 2}
              y={0}
              width={x.step()}
              height={innerH}
              fill={COLORS.hoverBand}
            />
          )}
          {moments.map((m) => (
            <g key={m.key} transform={`translate(${center(m.key)},0)`}>
              <line
                y1={m.row === null ? 0 : m.row ? -4 : -18}
                y2={innerH}
                stroke={COLORS.axis}
                strokeDasharray="0"
                strokeWidth={1}
                opacity={0.6}
              />
              {m.row !== null && (
                <text
                  y={m.row ? -10 : -24}
                  textAnchor={
                    center(m.key) + labelWidth(m.label) > innerW
                      ? 'end'
                      : center(m.key) < labelWidth(m.label) / 2
                        ? 'start'
                        : 'middle'
                  }
                  fontSize={11}
                  fill={COLORS.axisText}
                >
                  {m.label}
                </text>
              )}
            </g>
          ))}
          {points.map((p, i) => {
            const base = innerH
            const hRet = innerH - y(p.returning)
            const hNew = innerH - y(p.newWriters)
            const split = hRet > 0 && hNew > 0
            const delay = `${Math.min(i * (400 / points.length), 400)}ms`
            return (
              <g key={`${period}-${p.period}`} opacity={p.partial ? 0.35 : 1}>
                {hRet > 0 && (
                  <BarRounded
                    className="stats-bar"
                    style={{ animationDelay: delay } as never}
                    x={barX(p.period)}
                    y={base - hRet}
                    width={barW}
                    height={hRet}
                    radius={radius}
                    top={!split}
                    fill={COLORS.primary}
                  />
                )}
                {hNew - (split ? gap : 0) > 0 && (
                  <BarRounded
                    className="stats-bar"
                    style={{ animationDelay: delay } as never}
                    x={barX(p.period)}
                    y={base - hRet - hNew}
                    width={barW}
                    height={hNew - (split ? gap : 0)}
                    radius={radius}
                    top
                    fill={COLORS.secondary}
                  />
                )}
              </g>
            )
          })}
          {averaged.length > 1 && (
            <LinePath
              data={averaged}
              x={(p) => center(p.period)}
              y={(p) => y(p.average!)}
              curve={curveMonotoneX}
              stroke={COLORS.ink}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {lastAvg && (
            <circle
              cx={center(lastAvg.period)}
              cy={y(lastAvg.average!)}
              r={4}
              fill={COLORS.ink}
              stroke="white"
              strokeWidth={2}
            />
          )}
          {!hovered && labelled && (
            <text
              x={center(labelled.period)}
              y={y(labelled.writers) - 6}
              textAnchor="end"
              dx={barW / 2}
              fontSize={12}
              fontWeight={600}
              fill="#111827"
            >
              {fmt(labelled.writers)}
            </text>
          )}
          <AxisLeft
            scale={y}
            numTicks={4}
            hideAxisLine
            hideTicks
            tickFormat={(v) => fmt(Number(v))}
            tickLabelProps={{
              fill: COLORS.axisText,
              fontSize: 11,
              textAnchor: 'end',
              dx: -4,
              dy: 3,
            }}
          />
          <AxisBottom
            top={innerH}
            scale={x}
            stroke={COLORS.axis}
            hideTicks
            tickValues={points.filter((p) => isYearStart(p.period, period)).map((p) => p.period)}
            tickFormat={(v) => String(v).slice(0, 4)}
            tickLabelProps={{ fill: COLORS.axisText, fontSize: 11, textAnchor: 'middle' }}
          />
          <rect
            width={innerW}
            height={innerH}
            fill="transparent"
            style={{ touchAction: 'pan-y' }}
            transform={`translate(0,0)`}
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={() => {
              setHover(null)
              tooltip.hideTooltip()
            }}
          />
        </Group>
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
                {hovered.partial && <span className="font-normal text-gray-500"> (so far)</span>}
              </>
            }
          >
            <TooltipRow label="Active" value={fmt(hovered.writers)} strong />
            <TooltipRow label="Returning" value={fmt(hovered.returning)} swatch={COLORS.primary} />
            <TooltipRow
              label="First time"
              value={fmt(hovered.newWriters)}
              swatch={COLORS.secondary}
            />
            {hovered.average !== null && (
              <TooltipRow label="Average" value={fmt(Math.round(hovered.average))} line />
            )}
          </TooltipCard>
        </TooltipWithBounds>
      )}
    </div>
  )
}

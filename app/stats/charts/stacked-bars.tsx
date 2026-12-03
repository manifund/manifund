'use client'
import { localPoint } from '@visx/event'
import { useParentSize } from '@visx/responsive'
import { scaleBand, scaleLinear } from '@visx/scale'
import { TooltipWithBounds, useTooltip } from '@visx/tooltip'
import clsx from 'clsx'
import { PointerEvent, useState } from 'react'
import { TooltipCard, TooltipRow } from './chart-tooltip'
import { COLORS, FONT, Period, isYearStart, periodLabel, periodOf } from './theme'

export type Slot = { period: string; partial: boolean }
export type Series = {
  key: string
  label: string
  color: string
  values: number[]
  below?: boolean
}
// Something that happened, named on the bar it landed in. Earlier entries win when labels collide.
export type Moment = { date: string; label: string }

const MARGIN = { top: 24, bottom: 24 }

// The time axis every chart on the page shares, so a period sits at the same x in each and one hover moves them all
export function timeScale(slots: Slot[], width: number) {
  return scaleBand({
    domain: slots.map((p) => p.period),
    range: [0, Math.max(width, 10)],
    paddingInner: slots.length > 60 ? 0.2 : 0.25,
    paddingOuter: 0.05,
  })
}

// Columns over time, stacked bottom-up in series order; series marked `below` stack downward from zero instead
export function StackedBars(props: {
  slots: Slot[]
  period: Period
  series: Series[]
  format: (n: number) => string
  unit?: string // after the top tick label, e.g. " people"
  moments?: Moment[]
  total?: { label: string; value: (i: number) => number }
  hover: number | null
  setHover: (i: number | null) => void
  label: string
  height?: number
}) {
  const { slots, period, series, format, hover, setHover } = props
  const { parentRef, width } = useParentSize({ initialSize: { width: 800 }, debounceTime: 50 })
  const height = props.height ?? (width < 520 ? 240 : 320)
  const innerW = width
  const innerH = height - MARGIN.top - MARGIN.bottom
  const tooltip = useTooltip<number>()

  // Legend focus: hovering a name previews it, clicking pins it; pinned names add up. Focused series sit on the
  // baseline in their usual order, so their own trend reads directly; the rest go gray on top.
  const [pinned, setPinned] = useState<Set<string>>(new Set())
  const [peek, setPeek] = useState<string | null>(null)
  const chosen = new Set(pinned)
  if (peek) chosen.add(peek)
  const focus = chosen.size ? chosen : null
  const up = series.filter((s) => !s.below)
  const down = series.filter((s) => s.below)
  // In focus, the chosen series sit on the baseline in their usual order, so their own trend reads directly
  const drawUp = focus
    ? [...up.filter((s) => focus.has(s.key)), ...up.filter((s) => !focus.has(s.key))]
    : up
  const fillOf = (s: Series) => (!focus || focus.has(s.key) ? s.color : COLORS.faded)
  const sum = (ss: Series[], i: number) => ss.reduce((t, s) => t + (s.values[i] ?? 0), 0)
  const x = timeScale(slots, innerW)
  const top = Math.max(1, ...slots.map((_, i) => sum(up, i)))
  const bottom = Math.max(0, ...slots.map((_, i) => sum(down, i)))
  const y = scaleLinear({ domain: [-bottom, top], range: [innerH, 0], nice: down.length ? 6 : 4 })
  const ticks = y.ticks(down.length ? 6 : 4).filter((t) => t !== 0)
  const zero = y(0)
  const barW = x.bandwidth()
  const center = (key: string) => (x(key) ?? 0) + barW / 2
  const radius = Math.min(2, barW / 2)
  const topTick = Math.max(...ticks)

  // A label sits above the tallest bar it spans, and is dropped if it would hit a placed label or a tick label
  type Box = { left: number; right: number; top: number; bottom: number }
  const hits = (a: Box, b: Box) =>
    a.left < b.right + 6 && b.left < a.right + 6 && a.top < b.bottom && b.top < a.bottom
  const taken: Box[] = ticks.map((t) => ({
    left: 0,
    right: (format(Math.abs(t)) + (t === topTick ? (props.unit ?? '') : '')).length * 6.5,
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
  for (const m of props.moments ?? []) {
    const key = periodOf(m.date, period)
    const i = slots.findIndex((p) => p.period === key)
    if (i < 0) continue
    const w = m.label.length * 5.6
    const c = center(key)
    const anchor = c + w / 2 > innerW ? 'end' : c - w / 2 < 0 ? 'start' : 'middle'
    const left = anchor === 'end' ? c - w : anchor === 'start' ? c : c - w / 2
    let tallest = sum(up, i)
    slots.forEach((q, j) => {
      const qx = x(q.period) ?? 0
      if (qx + barW > left && qx < left + w) tallest = Math.max(tallest, sum(up, j))
    })
    const ly = y(tallest) - 7
    const box = { left, right: left + w, top: ly - 11, bottom: ly + 2 }
    if (ly < -MARGIN.top + 12 || taken.some((t) => hits(t, box))) continue
    taken.push(box)
    labels.push({ key, label: m.label, x: c, y: ly, anchor })
  }

  function onPointer(event: PointerEvent<SVGRectElement>) {
    const point = localPoint(event)
    if (!point) return
    const i = Math.floor((point.x / innerW) * slots.length)
    if (i < 0 || i >= slots.length) return setHover(null)
    setHover(i)
    tooltip.showTooltip({
      tooltipLeft: center(slots[i].period),
      tooltipTop: Math.min(point.y, y(sum(up, i)) + MARGIN.top),
      tooltipData: i,
    })
  }

  const hovered = hover !== null ? slots[hover] : null
  const shownTip = hovered && tooltip.tooltipOpen && tooltip.tooltipData === hover

  // One stack: segments from zero outward, a 1px gap between them, the outer end rounded
  const stack = (ss: Series[], i: number, sign: 1 | -1) => {
    let at = zero
    const bx = x(slots[i].period) ?? 0
    const visible = ss.filter((s) => (s.values[i] ?? 0) > 0)
    return visible.map((s, n) => {
      const h = Math.abs(y(0) - y(s.values[i]))
      const gap = n > 0 && h > 1 && barW > 3 ? 1 : 0
      const start = at + (sign === 1 ? -gap : gap)
      at = sign === 1 ? at - h : at + h
      const len = h - gap
      if (len <= 0) return null
      const outer = n === visible.length - 1 ? radius : 0
      return (
        <path
          key={s.key}
          d={
            sign === 1
              ? roundedEnd(bx, start - len, barW, len, outer, 'top')
              : roundedEnd(bx, start, barW, len, outer, 'bottom')
          }
          fill={fillOf(s)}
        />
      )
    })
  }

  return (
    <div ref={parentRef} className="w-full">
      {series.length > 1 && (
        <div className="mb-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-[13px]">
          {series.map((s) => {
            const on = !focus || focus.has(s.key)
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={pinned.has(s.key)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setPeek(s.key)}
                onPointerLeave={() => setPeek(null)}
                onClick={() => {
                  const next = new Set(pinned)
                  if (next.has(s.key)) next.delete(s.key)
                  else next.add(s.key)
                  setPinned(next)
                }}
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 transition-colors',
                  pinned.has(s.key)
                    ? 'bg-white text-gray-900 shadow-sm ring-1 ring-gray-200'
                    : 'hover:bg-gray-100',
                  on ? 'text-gray-700' : 'text-gray-400'
                )}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ background: on ? s.color : COLORS.faded }}
                />
                {s.label}
              </button>
            )
          })}
          {pinned.size > 0 && (
            <button
              type="button"
              onClick={() => setPinned(new Set())}
              className="px-2 py-0.5 text-gray-500 hover:text-gray-900"
            >
              Show all
            </button>
          )}
        </div>
      )}
      <div className="relative">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={props.label}
          style={{ fontFamily: FONT }}
        >
          <g transform={`translate(0,${MARGIN.top})`}>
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
            {slots.map((p, i) => (
              <g key={`${period}-${p.period}`} opacity={p.partial ? 0.35 : 1}>
                {stack(drawUp, i, 1)}
                {stack(down, i, -1)}
              </g>
            ))}
            <line x1={0} x2={innerW} y1={zero + 0.5} y2={zero + 0.5} stroke="#9ca3af" />
            {ticks.map((t) => (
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
                {format(Math.abs(t))}
                {t === topTick && props.unit}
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
            {slots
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
        {shownTip && hover !== null && (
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
              {[...up]
                .reverse()
                .concat(down)
                // With many series, leave out the empty ones; the total still adds up
                .filter((s) => series.length <= 3 || (s.values[hover] ?? 0) > 0)
                .map((s) => (
                  <TooltipRow
                    key={s.key}
                    label={s.label}
                    value={format(s.values[hover] ?? 0)}
                    swatch={series.length > 1 ? s.color : undefined}
                    strong={series.length === 1}
                  />
                ))}
              {props.total && (
                <TooltipRow
                  label={props.total.label}
                  value={format(props.total.value(hover))}
                  strong
                />
              )}
            </TooltipCard>
          </TooltipWithBounds>
        )}
      </div>
    </div>
  )
}

// A bar with only its outer corners rounded, so it sits square on the baseline
export function roundedEnd(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  end: 'top' | 'bottom' = 'top'
) {
  const rr = Math.max(0, Math.min(r, w / 2, h))
  if (end === 'top') {
    return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
  }
  const b = y + h
  return `M${x},${y}V${b - rr}Q${x},${b} ${x + rr},${b}H${x + w - rr}Q${x + w},${b} ${x + w},${b - rr}V${y}Z`
}

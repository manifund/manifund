'use client'
import { useParentSize } from '@visx/responsive'
import { scaleLinear } from '@visx/scale'
import { roundedEnd, timeScale } from './stacked-bars'
import { COLORS, fmt } from './theme'

// One strip per kind of action, on the main chart's time axis and one shared y scale, so the strips line up with the
// chart above and their heights compare honestly. Hovering any strip moves the highlight on all of them.
export function SmallMultiples(props: {
  periods: { period: string; partial: boolean }[]
  series: { key: string; label: string; values: number[] }[]
  shown: number
  setHover: (i: number | null) => void
}) {
  const max = Math.max(1, ...props.series.flatMap((s) => s.values))
  const { parentRef, width } = useParentSize({ initialSize: { width: 800 }, debounceTime: 50 })
  const x = timeScale(props.periods, width)
  const height = 34
  const y = scaleLinear({ domain: [0, max], range: [height, 0] })
  const barW = x.bandwidth()

  return (
    <div
      ref={parentRef}
      className="divide-y divide-gray-100"
      style={{ touchAction: 'pan-y' }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const i = Math.floor(((e.clientX - rect.left) / rect.width) * props.periods.length)
        props.setHover(i >= 0 && i < props.periods.length ? i : null)
      }}
      onPointerLeave={() => props.setHover(null)}
    >
      {props.series.map((s) => (
        <div key={s.key} className="pb-1.5 pt-2.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-gray-700">{s.label}</span>
            <span className="tabular-nums text-gray-900">{fmt(s.values[props.shown] ?? 0)}</span>
          </div>
          <svg width={width} height={height + 1} aria-hidden className="mt-1 block">
            {s.values.map((v, i) => {
              const h = height - y(v)
              if (h <= 0) return null
              const shown = i === props.shown
              return (
                <path
                  key={i}
                  d={roundedEnd(
                    x(props.periods[i].period) ?? 0,
                    y(v),
                    barW,
                    h,
                    Math.min(2, barW / 2)
                  )}
                  fill={shown ? COLORS.highlight : COLORS.muted}
                  opacity={props.periods[i].partial && !shown ? 0.5 : 1}
                />
              )
            })}
            <line x1={0} x2={width} y1={height + 0.5} y2={height + 0.5} stroke={COLORS.axis} />
          </svg>
        </div>
      ))}
    </div>
  )
}

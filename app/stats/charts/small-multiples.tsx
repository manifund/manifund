'use client'
import { useParentSize } from '@visx/responsive'
import { scaleBand, scaleLinear } from '@visx/scale'
import { BarRounded } from '@visx/shape'
import { COLORS, fmt } from './theme'

// One small column chart per series, all on one y scale so their sizes compare honestly. Hovering any of them moves
// the shared highlight (and the main chart's) to that period.
export function SmallMultiples(props: {
  series: { key: string; label: string; values: number[] }[]
  partial: boolean[]
  shown: number
  setHover: (i: number | null) => void
}) {
  const max = Math.max(1, ...props.series.flatMap((s) => s.values))
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
      {props.series.map((s) => (
        <Multiple
          key={s.key}
          label={s.label}
          values={s.values}
          max={max}
          partial={props.partial}
          shown={props.shown}
          setHover={props.setHover}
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
  const { parentRef, width } = useParentSize({ initialSize: { width: 180 }, debounceTime: 50 })
  const height = 56
  const x = scaleBand({
    domain: values.map((_, i) => i),
    range: [0, width],
    paddingInner: values.length > 60 ? 0.1 : 0.25,
  })
  const y = scaleLinear({ domain: [0, max], range: [height - 1, 2] })
  const barW = Math.min(12, x.bandwidth())
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-gray-700">{props.label}</span>
        <span className="text-sm font-semibold tabular-nums text-gray-900">
          {fmt(values[shown] ?? 0)}
        </span>
      </div>
      <div
        ref={parentRef}
        className="mt-1"
        style={{ touchAction: 'pan-y' }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const i = Math.floor(((e.clientX - rect.left) / rect.width) * values.length)
          setHover(i >= 0 && i < values.length ? i : null)
        }}
        onPointerLeave={() => setHover(null)}
      >
        <svg width={width} height={height} aria-hidden>
          {values.map((v, i) => {
            const h = height - 1 - y(v)
            if (h <= 0) return null
            return (
              <BarRounded
                key={i}
                x={(x(i) ?? 0) + (x.bandwidth() - barW) / 2}
                y={y(v)}
                width={barW}
                height={h}
                radius={Math.min(3, barW / 2)}
                top
                fill={COLORS.primary}
                opacity={i === shown ? 1 : partial[i] ? 0.2 : 0.4}
              />
            )
          })}
          <line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={COLORS.axis} />
        </svg>
      </div>
    </div>
  )
}

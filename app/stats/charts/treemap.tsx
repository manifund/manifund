'use client'
import Link from 'next/link'
import { useParentSize } from '@visx/responsive'
import { ArrowsPointingInIcon, ArrowsPointingOutIcon } from '@heroicons/react/24/outline'
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { TreeGroup } from '@/db/stats-shared'
import { COLORS, money } from './theme'

// Every dollar given to projects as area, two levels deep: groups (cause areas or sources), then projects. Click a
// group to zoom into it; click a project to open it. Laid out in one 1000x560 space and placed with percentages, so
// it scales with the page. After the treemap on trace.manifund.org.

const W = 1000
const HEADER_PX = 22 // group name bar, in screen pixels
const INSET = 3

type Rect = { x: number; y: number; w: number; h: number }
const pct = (value: number, extent: number) => `${(value / extent) * 100}%`

// Squarified layout (Bruls et al.): rows of tiles whose aspect ratios stay close to 1
function squarify<T extends { value: number }>(items: T[], rect: Rect): (T & Rect)[] {
  const laid: (T & Rect)[] = []
  const queue = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value)
  const total = queue.reduce((t, i) => t + i.value, 0)
  if (total <= 0 || rect.w <= 0 || rect.h <= 0) return laid
  const scale = (rect.w * rect.h) / total
  const worst = (values: number[], length: number) => {
    const sum = values.reduce((t, v) => t + v, 0) * scale
    const max = Math.max(...values) * scale
    const min = Math.min(...values) * scale
    if (sum <= 0 || min <= 0) return Infinity
    return Math.max((length * length * max) / (sum * sum), (sum * sum) / (length * length * min))
  }
  let free = { ...rect }
  let index = 0
  while (index < queue.length && free.w > 0.5 && free.h > 0.5) {
    const length = Math.min(free.w, free.h)
    const row: T[] = []
    const values: number[] = []
    while (index < queue.length) {
      const next = queue[index].value
      if (row.length > 0 && worst([...values, next], length) > worst(values, length)) break
      row.push(queue[index])
      values.push(next)
      index++
    }
    const thickness = (values.reduce((t, v) => t + v, 0) * scale) / length
    const vertical = free.w >= free.h
    let offset = 0
    row.forEach((item, i) => {
      const extent = (values[i] * scale) / thickness
      laid.push(
        vertical
          ? { ...item, x: free.x, y: free.y + offset, w: thickness, h: extent }
          : { ...item, x: free.x + offset, y: free.y, w: extent, h: thickness }
      )
      offset += extent
    })
    free = vertical
      ? { x: free.x + thickness, y: free.y, w: free.w - thickness, h: free.h }
      : { x: free.x, y: free.y + thickness, w: free.w, h: free.h - thickness }
  }
  return laid
}

// Tiles inside a group fade down the ranking, so the big ones read first without a second hue
const tint = (color: string, rank: number, count: number) => {
  const strength = count <= 1 ? 42 : 46 - (rank / Math.max(count - 1, 1)) * 32
  return `color-mix(in oklab, ${color} ${strength.toFixed(0)}%, white)`
}

type Props = { groups: TreeGroup[]; colorOf: (key: string) => string; toolbar?: ReactNode }

// Keep only the money given in [from, to]; groups and projects with nothing left drop out
function inYears(groups: TreeGroup[], from: number, to: number): TreeGroup[] {
  return groups
    .map((g) => {
      const children = g.children
        .map((c) => {
          let value = 0
          for (const [y, v] of Object.entries(c.byYear)) if (+y >= from && +y <= to) value += v
          return { ...c, value }
        })
        .filter((c) => c.value > 0)
        .sort((a, b) => b.value - a.value)
      return { ...g, children, value: children.reduce((s, c) => s + c.value, 0) }
    })
    .filter((g) => g.value > 0)
    .sort((a, b) => b.value - a.value)
}

// Two thumbs on one track; each input only catches clicks on its own thumb
const THUMB =
  'pointer-events-none absolute inset-0 h-4 w-full appearance-none bg-transparent focus:outline-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-orange-500 [&::-moz-range-thumb]:shadow [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-orange-500 [&::-webkit-slider-thumb]:shadow focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-orange-200'

function YearRange(props: {
  years: number[]
  from: number
  to: number
  onChange: (from: number, to: number) => void
}) {
  const lo = props.years[0]
  const hi = props.years[props.years.length - 1]
  const at = (y: number) => `${((y - lo) / (hi - lo)) * 100}%`
  return (
    <div className="flex items-center gap-2 tabular-nums text-gray-500">
      <span className="w-8 text-right">{props.from}</span>
      <div className="relative h-4 w-28">
        <div className="absolute inset-x-[7px] top-1/2 h-0.5 -translate-y-1/2 rounded bg-gray-200">
          <div
            className="absolute h-full rounded bg-orange-500"
            style={{ left: at(props.from), right: `calc(100% - ${at(props.to)})` }}
          />
        </div>
        <input
          type="range"
          aria-label="From year"
          min={lo}
          max={hi}
          value={props.from}
          onChange={(e) => props.onChange(Math.min(+e.target.value, props.to), props.to)}
          className={THUMB}
          // Both thumbs at the far end: keep this one on top so it can still move left
          style={{ zIndex: props.from === hi ? 1 : undefined }}
        />
        <input
          type="range"
          aria-label="To year"
          min={lo}
          max={hi}
          value={props.to}
          onChange={(e) => props.onChange(props.from, Math.max(+e.target.value, props.from))}
          className={THUMB}
        />
      </div>
      <span className="w-8">{props.to}</span>
    </div>
  )
}

export function Treemap(props: Props) {
  const years = useMemo(() => {
    const all = props.groups.flatMap((g) => g.children.flatMap((c) => Object.keys(c.byYear)))
    const nums = all.map(Number)
    const lo = Math.min(...nums)
    const hi = Math.max(...nums)
    return Number.isFinite(lo) ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) : []
  }, [props.groups])
  const [from, setFrom] = useState(years[0] ?? 0)
  const [to, setTo] = useState(years[years.length - 1] ?? 0)
  const [zoom, setZoom] = useState<string | null>(null)
  // Switching cause/source keeps the years and fullscreen but leaves any zoom
  const [seen, setSeen] = useState(props.groups)
  if (seen !== props.groups) {
    setSeen(props.groups)
    setZoom(null)
  }
  const [full, setFull] = useState(false)
  const groups = useMemo(() => inYears(props.groups, from, to), [props.groups, from, to])
  const total = groups.reduce((s, g) => s + g.value, 0)
  const zoomed = zoom ? groups.find((g) => g.key === zoom) : undefined
  const share = (v: number) => (total ? `${((v / total) * 100).toFixed(1)}%` : '')

  useEffect(() => {
    if (!full) return
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', close)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', close)
    }
  }, [full])

  const controls = (
    <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
      {props.toolbar}
      <div className="flex min-w-0 grow items-baseline gap-1.5">
        {zoomed && (
          <>
            <button
              type="button"
              onClick={() => setZoom(null)}
              className="text-orange-600 hover:underline"
            >
              All
            </button>
            <span className="text-gray-400">›</span>
            <span className="truncate text-gray-900">{zoomed.name}</span>
            <span className="shrink-0 tabular-nums text-gray-500">
              {money(zoomed.value)}, {share(zoomed.value)}
            </span>
          </>
        )}
      </div>
      {years.length > 1 && (
        <YearRange
          years={years}
          from={from}
          to={to}
          onChange={(f, t) => {
            setFrom(f)
            setTo(t)
          }}
        />
      )}
      <button
        type="button"
        onClick={() => setFull(!full)}
        aria-label={full ? 'Exit fullscreen' : 'Expand to fullscreen'}
        title={full ? 'Exit fullscreen (Esc)' : 'Expand to fullscreen'}
        className="-m-1 rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
      >
        {full ? (
          <ArrowsPointingInIcon className="h-4 w-4" />
        ) : (
          <ArrowsPointingOutIcon className="h-4 w-4" />
        )}
      </button>
    </div>
  )
  const note = (
    <p className="mt-2 text-[13px] text-gray-500">
      {zoomed
        ? 'Click a project to open it.'
        : 'Click a block to zoom in; projects are counted in their first tag.'}
    </p>
  )
  const canvas = (fill: boolean) => (
    <Canvas
      groups={groups}
      zoomed={zoomed}
      total={total}
      setZoom={setZoom}
      colorOf={props.colorOf}
      fill={fill}
    />
  )

  return (
    <div>
      {controls}
      {full ? <div className="aspect-[1000/560] w-full rounded-lg bg-white" /> : canvas(false)}
      {note}
      {full && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Where the money went"
          className="fixed inset-0 z-50 flex flex-col bg-gray-50 px-4 py-4 font-light sm:px-8 sm:py-6"
        >
          {controls}
          <div className="min-h-0 grow">{canvas(true)}</div>
          {note}
        </div>
      )}
    </div>
  )
}

// The tiles themselves. fill: take the parent's height too (fullscreen), instead of a fixed aspect ratio.
function Canvas(props: {
  groups: TreeGroup[]
  zoomed: TreeGroup | undefined
  total: number
  setZoom: (key: string | null) => void
  colorOf: (key: string) => string
  fill: boolean
}) {
  const { groups, zoomed, total, setZoom } = props
  const [tip, setTip] = useState<{ x: number; y: number; title: string; detail: string } | null>(
    null
  )
  const wrap = useRef<HTMLDivElement>(null)
  // Taller on a phone, so tiles stay big enough to name; px converts layout units to screen pixels
  const { parentRef, width, height } = useParentSize({
    initialSize: { width: 800, height: 448 },
    debounceTime: 50,
  })
  const H = props.fill && width > 0 && height > 0 ? (W * height) / width : width < 520 ? 1400 : 560
  const px = width / W
  const HEADER = HEADER_PX / px
  const blocks = useMemo(() => squarify(groups, { x: 0, y: 0, w: W, h: H }), [groups, H])
  const share = (v: number) => (total ? `${((v / total) * 100).toFixed(1)}%` : '')

  const point = (e: React.MouseEvent, title: string, detail: string) => {
    const box = wrap.current?.getBoundingClientRect()
    if (box) setTip({ x: e.clientX - box.left, y: e.clientY - box.top, title, detail })
  }

  const tiles = (group: TreeGroup, area: Rect, color: string) =>
    squarify(group.children, area).map((leaf, i) => {
      const wide = leaf.w * px > 46
      const tall = leaf.h * px > 30
      const style = {
        left: pct(leaf.x + INSET / 2, area.w),
        top: pct(leaf.y + INSET / 2, area.h),
        width: pct(Math.max(0, leaf.w - INSET), area.w),
        height: pct(Math.max(0, leaf.h - INSET), area.h),
        background: tint(color, leaf.slug ? i : group.children.length, group.children.length),
      }
      const body = wide && (
        <>
          <div className="truncate text-[11px] leading-tight text-gray-900">{leaf.name}</div>
          {tall && (
            <div className="truncate text-[10px] leading-tight text-gray-600">
              {money(leaf.value)}
            </div>
          )}
        </>
      )
      const hover = (e: React.MouseEvent) => {
        e.stopPropagation()
        point(e, leaf.name, `${money(leaf.value)} · ${group.name}`)
      }
      return leaf.slug ? (
        <Link
          key={leaf.key}
          href={`/projects/${leaf.slug}`}
          className="absolute overflow-hidden rounded-sm px-1 py-0.5 hover:brightness-95"
          style={style}
          onClick={(e) => e.stopPropagation()}
          onMouseMove={hover}
        >
          {body}
        </Link>
      ) : (
        <div
          key={leaf.key}
          className="absolute overflow-hidden rounded-sm px-1 py-0.5"
          style={style}
          onMouseMove={hover}
        >
          {body}
        </div>
      )
    })

  return (
    <div ref={parentRef} className={props.fill ? 'h-full' : undefined}>
      <div
        ref={wrap}
        className="relative w-full overflow-hidden rounded-lg bg-white"
        style={props.fill ? { height: '100%' } : { aspectRatio: `${W} / ${H}` }}
        onMouseLeave={() => setTip(null)}
      >
        {zoomed
          ? tiles(zoomed, { x: 0, y: 0, w: W, h: H }, props.colorOf(zoomed.key))
          : blocks.map((block) => {
              const color = props.colorOf(block.key)
              const boxW = Math.max(0, block.w - INSET)
              const boxH = Math.max(0, block.h - INSET)
              const bodyH = boxH - HEADER
              return (
                <div
                  role="button"
                  tabIndex={0}
                  key={block.key}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setZoom(block.key)
                  }}
                  className="absolute flex cursor-zoom-in flex-col overflow-hidden rounded text-left"
                  style={{
                    left: pct(block.x + INSET / 2, W),
                    top: pct(block.y + INSET / 2, H),
                    width: pct(boxW, W),
                    height: pct(boxH, H),
                    boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 45%, white)`,
                  }}
                  onClick={() => {
                    setTip(null)
                    setZoom(block.key)
                  }}
                  onMouseMove={(e) =>
                    point(
                      e,
                      block.name,
                      `${money(block.value)} · ${share(block.value)} of all money`
                    )
                  }
                >
                  <div
                    className="flex w-full shrink-0 items-center justify-between gap-2 overflow-hidden px-1.5"
                    style={{
                      height: Math.min(HEADER_PX, boxH * px),
                      background: `color-mix(in oklab, ${color} 24%, white)`,
                    }}
                  >
                    <span className="truncate text-[12px] text-gray-900">{block.name}</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-gray-600">
                      {money(block.value)}
                    </span>
                  </div>
                  <div className="relative w-full grow">
                    {bodyH > 16 && tiles(block, { x: 0, y: 0, w: boxW, h: bodyH }, color)}
                  </div>
                </div>
              )
            })}
        {tip && (
          <div
            className="pointer-events-none absolute z-10 max-w-xs rounded-lg bg-white px-3 py-2 text-xs font-light shadow-[0_4px_16px_rgba(17,24,39,0.12)] ring-1 ring-gray-900/5"
            style={{
              left: Math.min(tip.x + 12, (wrap.current?.clientWidth ?? 600) - 200),
              top: tip.y + 12,
            }}
          >
            <div className="text-gray-900">{tip.title}</div>
            <div className="mt-0.5 text-gray-500">{tip.detail}</div>
          </div>
        )}
      </div>
    </div>
  )
}

// Fixed categorical order (the dataviz palette's slots), then gray for the rest
export const CATEGORICAL = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
]
export const OTHER_COLOR = COLORS.label

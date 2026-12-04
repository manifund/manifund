'use client'
import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  drawPath,
  formatOdds,
  lotteryOdds,
  lotteryPool,
  SELF_MIN,
  type Entrant,
} from '@/utils/liquid-lottery'
import { formatMoneyShort } from '@/utils/formatting'

// The interactive figures on /funds/lottery (F51). Each draws people as circles sized by their chance to
// make the final allocation, and delegations as arrows as thick as the tickets flowing along them.

const YOU = '#f97316'
// Rounded so the server's and the browser's math print the same SVG
const n = (x: number) => Math.round(x * 10) / 10
const button =
  'rounded-full px-3.5 py-1.5 text-sm ring-1 ring-inset transition-colors disabled:opacity-40'
const buttonOff = 'bg-white text-gray-700 ring-gray-200 hover:bg-gray-50'
const buttonOn = 'bg-orange-500 text-white ring-orange-500'

function Figure(props: { children: React.ReactNode; caption?: React.ReactNode }) {
  return (
    <figure className="my-2 rounded-2xl bg-white p-4 shadow-sm sm:p-6">
      {props.children}
      {props.caption && (
        <figcaption className="mt-3 text-center text-sm text-gray-500">{props.caption}</figcaption>
      )}
    </figure>
  )
}

// 1. A plain donor lottery: $100k in the pool, a slider for your part of it
export function PoolFigure() {
  const [yours, setYours] = useState(1)
  const [lit, setLit] = useState<number | null>(null)
  const [drawing, setDrawing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const draw = () => {
    setDrawing(true)
    const final = Math.floor(Math.random() * 100)
    let delay = 40
    const tick = (n: number) => {
      if (n === 0) {
        setLit(final)
        setDrawing(false)
        return
      }
      setLit(Math.floor(Math.random() * 100))
      delay *= 1.12
      timer.current = setTimeout(() => tick(n - 1), delay)
    }
    tick(22)
  }
  const won = lit !== null && !drawing && lit < yours

  return (
    <Figure
      caption={
        lit !== null && !drawing ? (
          won ? (
            <span className="font-normal text-orange-600">
              You won. You decide where all {formatMoneyShort(100_000)} goes.
            </span>
          ) : (
            <span>Not you this time.</span>
          )
        ) : (
          'Each square is $1k of a $100k pool'
        )
      }
    >
      <div className="mx-auto grid max-w-[340px] grid-cols-10 gap-1">
        {Array.from({ length: 100 }, (_, i) => (
          <div
            key={i}
            className={clsx(
              'aspect-square rounded-[3px] transition-all duration-150',
              i < yours ? 'bg-orange-400' : 'bg-gray-200',
              lit === i && 'scale-125 ring-2 ring-gray-900',
              lit === i && !drawing && i >= yours && 'bg-gray-400'
            )}
          />
        ))}
      </div>
      <div className="mx-auto mt-5 flex max-w-[340px] flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex flex-1 items-center gap-3 text-sm text-gray-600">
          <span className="whitespace-nowrap">You put in</span>
          <input
            type="range"
            min={1}
            max={50}
            value={yours}
            onChange={(e) => {
              setYours(Number(e.target.value))
              setLit(null)
            }}
            className="min-w-0 flex-1 accent-orange-500"
          />
          <span className="w-12 text-right font-normal tabular-nums text-gray-900">${yours}k</span>
        </label>
        <span className="text-sm text-gray-600">
          <span className="font-normal tabular-nums text-gray-900">{yours}%</span> chance
        </span>
        <button onClick={draw} disabled={drawing} className={clsx(button, buttonOn, 'ml-auto')}>
          Draw
        </button>
      </div>
    </Figure>
  )
}

type Spot = { x: number; y: number }

// People and their delegations, laid out by hand
function Graph(props: {
  entrants: Entrant[]
  spots: Record<string, Spot>
  width: number
  height: number
  // the draw in progress: who the ticket has passed through so far
  path?: string[]
  // where the ticket is between two people, 0–1 along the last hop
  progress?: number
  onPick?: (id: string) => void
  picked?: (id: string) => boolean
}) {
  const { entrants, spots, width, height, path, progress, onPick, picked } = props
  const odds = useMemo(() => lotteryOdds(entrants), [entrants])
  const radius = (id: string) => 9 + 30 * Math.sqrt(odds.decide[id] ?? 0)
  const byId = new Map(entrants.map((e) => [e.id, e]))

  // A delegation bends a little to its right, so two people who delegate to each other get two arrows
  const curve = (from: string, to: string) => {
    const a = spots[from]
    const b = spots[to]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const c = {
      x: (a.x + b.x) / 2 + (dy / len) * len * 0.12,
      y: (a.y + b.y) / 2 - (dx / len) * len * 0.12,
    }
    const toward = (p: Spot, q: Spot, d: number) => {
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1
      return { x: p.x + ((q.x - p.x) / l) * d, y: p.y + ((q.y - p.y) / l) * d }
    }
    const start = toward(a, c, radius(from) + 3)
    const end = toward(b, c, radius(to) + 7)
    return { start, c, end }
  }
  const at = (q: ReturnType<typeof curve>, t: number) => ({
    x: (1 - t) ** 2 * q.start.x + 2 * (1 - t) * t * q.c.x + t ** 2 * q.end.x,
    y: (1 - t) ** 2 * q.start.y + 2 * (1 - t) * t * q.c.y + t ** 2 * q.end.y,
  })

  const edges = entrants.flatMap((e) =>
    e.delegations
      .filter((d) => spots[d.to] && d.to !== e.id && d.share > 0)
      .map((d) => ({ from: e.id, to: d.to, flow: odds.flow[`${e.id}>${d.to}`] ?? 0 }))
  )
  const onPath = (from: string, to: string) => {
    if (!path) return false
    for (let i = 0; i < path.length - 1; i++)
      if (path[i] === from && path[i + 1] === to) return true
    return false
  }

  let token: Spot | null = null
  if (path && path.length > 0) {
    if (path.length === 1 || progress === undefined || progress >= 1) {
      token = spots[path[path.length - 1]]
    } else {
      token = at(curve(path[path.length - 2], path[path.length - 1]), progress)
    }
  }
  const settled = path && path.length > 0 && (progress === undefined || progress >= 1)
  const decider = settled ? path![path!.length - 1] : null

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto h-auto w-full select-none"
      style={{ maxWidth: width }}
    >
      <defs>
        <marker
          id="ll-arrow"
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#fb923c" />
        </marker>
      </defs>
      <style>{`
        @keyframes ll-flow { to { stroke-dashoffset: -16; } }
        .ll-flow { animation: ll-flow 0.9s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .ll-flow { animation: none; } }
      `}</style>
      {edges.map(({ from, to, flow }) => {
        const q = curve(from, to)
        const hot = onPath(from, to)
        return (
          <path
            key={`${from}>${to}`}
            d={`M ${n(q.start.x)} ${n(q.start.y)} Q ${n(q.c.x)} ${n(q.c.y)} ${n(q.end.x)} ${n(q.end.y)}`}
            fill="none"
            stroke={hot ? '#ea580c' : '#fdba74'}
            strokeWidth={n(1.5 + 14 * flow)}
            strokeDasharray="10 6"
            strokeLinecap="round"
            markerEnd="url(#ll-arrow)"
            className="ll-flow"
          />
        )
      })}
      {entrants.map((e) => {
        const spot = spots[e.id]
        if (!spot) return null
        const r = n(radius(e.id))
        const p = odds.decide[e.id] ?? 0
        const you = e.id === 'you'
        const isPicked = picked?.(e.id)
        return (
          <g
            key={e.id}
            transform={`translate(${spot.x} ${spot.y})`}
            onClick={onPick && !you ? () => onPick(e.id) : undefined}
            className={clsx(onPick && !you && 'cursor-pointer')}
          >
            {decider === e.id && (
              <circle r={r + 5} fill="none" stroke="#ea580c" strokeWidth={3}>
                <animate
                  attributeName="r"
                  values={`${r + 3};${r + 7};${r + 3}`}
                  dur="1.2s"
                  repeatCount="indefinite"
                />
              </circle>
            )}
            {isPicked && (
              <circle r={r + 5} fill="none" stroke={YOU} strokeWidth={2} strokeDasharray="3 3" />
            )}
            <circle
              r={r}
              fill={e.color}
              fillOpacity={e.nominee ? 0.25 : 0.9}
              stroke={e.color}
              strokeWidth={e.nominee ? 2 : 0}
              strokeDasharray={e.nominee ? '4 3' : undefined}
              style={{ transition: 'r 300ms ease' }}
            />
            <text y={r + 21} textAnchor="middle" className="fill-gray-900 text-[15px]">
              {e.name}
            </text>
            <text y={r + 38} textAnchor="middle" className="fill-gray-500 text-[13px] tabular-nums">
              {e.nominee ? 'nominated' : e.amount > 0 ? formatMoneyShort(e.amount) : ''}
              {e.nominee || e.amount > 0 ? ' · ' : ''}
              {formatOdds(p)}
            </text>
          </g>
        )
      })}
      {token && (
        <g transform={`translate(${token.x} ${token.y})`} pointerEvents="none">
          <rect x={-11} y={-7} width={22} height={14} rx={3} fill="#111827" />
          <text y={4} textAnchor="middle" className="fill-white text-[10px] font-medium">
            $
          </text>
        </g>
      )}
    </svg>
  )
}

function Legend() {
  return (
    <div className="mt-1 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-gray-500">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-full bg-gray-400" /> size: chance to decide
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-0.5 w-5 bg-orange-300" /> width: tickets passed along
      </span>
    </div>
  )
}

const person = (id: string, name: string, color: string, amount = 1000): Entrant => ({
  id,
  name,
  amount,
  delegations: [],
  color,
})

// 2. You, with someone to hand your tickets to
export function DelegateFigure() {
  const [to, setTo] = useState<string | null>(null)
  const entrants = [
    { ...person('you', 'You', YOU), delegations: to ? [{ to, share: 1 - SELF_MIN }] : [] },
    person('alice', 'Alice', '#0ea5e9'),
    person('bob', 'Bob', '#8b5cf6'),
  ]
  return (
    <Figure>
      <Graph
        entrants={entrants}
        spots={{ you: { x: 260, y: 60 }, alice: { x: 120, y: 190 }, bob: { x: 400, y: 190 } }}
        width={520}
        height={270}
        onPick={(id) => setTo(to === id ? null : id)}
        picked={(id) => id === to}
      />
      <Legend />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button onClick={() => setTo(null)} className={clsx(button, to ? buttonOff : buttonOn)}>
          Keep my tickets
        </button>
        {['alice', 'bob'].map((id) => (
          <button
            key={id}
            onClick={() => setTo(id)}
            className={clsx(button, to === id ? buttonOn : buttonOff)}
          >
            Delegate to {id === 'alice' ? 'Alice' : 'Bob'}
          </button>
        ))}
      </div>
    </Figure>
  )
}

// 3. Alice → Bob → Charlie
export function ChainFigure() {
  const [aliceToBob, setAliceToBob] = useState(true)
  const [bobToCharlie, setBobToCharlie] = useState(true)
  const share = 1 - SELF_MIN
  const entrants = [
    {
      ...person('alice', 'Alice', '#0ea5e9'),
      delegations: aliceToBob ? [{ to: 'bob', share }] : [],
    },
    {
      ...person('bob', 'Bob', '#8b5cf6'),
      delegations: bobToCharlie ? [{ to: 'charlie', share }] : [],
    },
    person('charlie', 'Charlie', '#14b8a6'),
  ]
  return (
    <Figure>
      <Graph
        entrants={entrants}
        spots={{ alice: { x: 80, y: 110 }, bob: { x: 260, y: 110 }, charlie: { x: 440, y: 110 } }}
        width={520}
        height={210}
      />
      <Legend />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button
          onClick={() => setAliceToBob(!aliceToBob)}
          className={clsx(button, aliceToBob ? buttonOn : buttonOff)}
        >
          Alice → Bob
        </button>
        <button
          onClick={() => setBobToCharlie(!bobToCharlie)}
          className={clsx(button, bobToCharlie ? buttonOn : buttonOff)}
        >
          Bob → Charlie
        </button>
      </div>
    </Figure>
  )
}

// 4. Splitting your tickets
export function SplitFigure() {
  const [alice, setAlice] = useState(25)
  const [bob, setBob] = useState(25)
  const max = 100 - SELF_MIN * 100
  const self = 100 - alice - bob
  const entrants = [
    {
      ...person('you', 'You', YOU),
      delegations: [
        { to: 'alice', share: alice / 100 },
        { to: 'bob', share: bob / 100 },
      ],
    },
    person('alice', 'Alice', '#0ea5e9'),
    person('bob', 'Bob', '#8b5cf6'),
  ]
  const slider = (label: string, value: number, set: (n: number) => void, other: number) => (
    <label className="flex items-center gap-3 text-sm text-gray-600">
      <span className="w-12">{label}</span>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => set(Math.min(Number(e.target.value), max - other))}
        className="min-w-0 flex-1 accent-orange-500"
      />
      <span className="w-10 text-right tabular-nums text-gray-900">{value}%</span>
    </label>
  )
  return (
    <Figure>
      <Graph
        entrants={entrants}
        spots={{ you: { x: 260, y: 60 }, alice: { x: 120, y: 190 }, bob: { x: 400, y: 190 } }}
        width={520}
        height={270}
      />
      <Legend />
      <div className="mx-auto mt-4 flex max-w-[360px] flex-col gap-2">
        <div className="flex h-3 overflow-hidden rounded-full">
          <div style={{ width: `${self}%`, background: YOU }} className="transition-all" />
          <div style={{ width: `${alice}%`, background: '#0ea5e9' }} className="transition-all" />
          <div style={{ width: `${bob}%`, background: '#8b5cf6' }} className="transition-all" />
        </div>
        <div className="flex justify-between text-sm text-gray-600">
          <span>
            Myself <span className="tabular-nums text-gray-900">{self}%</span>
          </span>
          {self <= SELF_MIN * 100 && (
            <span className="text-gray-400">5% is the least you keep</span>
          )}
        </div>
        {slider('Alice', alice, setAlice, bob)}
        {slider('Bob', bob, setBob, alice)}
      </div>
    </Figure>
  )
}

// Placed by hand so the example delegations don't cross
const SANDBOX_SPOTS: Record<string, Spot> = {
  comet: { x: 150, y: 120 },
  harry: { x: 380, y: 80 },
  amaryllis: { x: 530, y: 130 },
  jeremy: { x: 280, y: 210 },
  norman: { x: 450, y: 290 },
  vasili: { x: 580, y: 330 },
  you: { x: 150, y: 320 },
}

// 5. Everyone on the page, plus you, and the draw
export function SandboxFigure(props: { entrants: Entrant[] }) {
  const [amount, setAmount] = useState(1000)
  const [to, setTo] = useState<string | null>(null)
  const [path, setPath] = useState<string[] | undefined>()
  const [progress, setProgress] = useState<number | undefined>()
  const frame = useRef<number>(undefined)
  useEffect(() => () => cancelAnimationFrame(frame.current!), [])

  const entrants = useMemo(
    () => [
      ...props.entrants,
      {
        ...person('you', 'You', YOU, amount),
        delegations: to ? [{ to, share: 1 - SELF_MIN }] : [],
      },
    ],
    [props.entrants, amount, to]
  )
  const { pool } = lotteryPool(entrants)
  const byId = new Map(entrants.map((e) => [e.id, e]))

  const reset = () => {
    cancelAnimationFrame(frame.current!)
    setPath(undefined)
    setProgress(undefined)
  }
  const draw = () => {
    reset()
    const full = drawPath(entrants)
    if (full.length === 0) return
    const hop = 650
    const pause = 500
    const start = performance.now()
    const step = (now: number) => {
      const elapsed = now - start - pause
      if (elapsed < 0) {
        setPath([full[0]])
        setProgress(undefined)
      } else {
        const hops = full.length - 1
        const i = Math.min(Math.floor(elapsed / hop), hops)
        if (i >= hops) {
          setPath(full)
          setProgress(undefined)
          return
        }
        setPath(full.slice(0, i + 2))
        setProgress((elapsed - i * hop) / hop)
      }
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }
  const done = path && progress === undefined && path.length > 0
  const decider = done ? byId.get(path![path!.length - 1]) : undefined
  const holder = path?.length ? byId.get(path[0]) : undefined

  return (
    <Figure
      caption={
        decider && holder ? (
          <span>
            {holder.id !== decider.id && (
              <>{holder.id === 'you' ? 'Your' : `${holder.name}’s`} ticket won. </>
            )}
            <span className="font-normal text-orange-600">
              {decider.id === 'you' ? 'You decide' : `${decider.name} decides`} where{' '}
              {formatMoneyShort(pool)} goes.
            </span>
          </span>
        ) : (
          'Click someone to delegate your tickets to them'
        )
      }
    >
      <Graph
        entrants={entrants}
        spots={SANDBOX_SPOTS}
        width={640}
        height={410}
        path={path}
        progress={progress}
        onPick={(id) => {
          reset()
          setTo(to === id ? null : id)
        }}
        picked={(id) => id === to}
      />
      <Legend />
      <div className="mx-auto mt-4 flex max-w-[440px] flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex flex-1 items-center gap-3 text-sm text-gray-600">
          <span className="whitespace-nowrap">You put in</span>
          <input
            type="range"
            min={100}
            max={10_000}
            step={100}
            value={amount}
            onChange={(e) => {
              reset()
              setAmount(Number(e.target.value))
            }}
            className="min-w-0 flex-1 accent-orange-500"
          />
          <span className="w-14 text-right tabular-nums text-gray-900">
            {formatMoneyShort(amount)}
          </span>
        </label>
        <button onClick={draw} className={clsx(button, buttonOn)}>
          Draw
        </button>
      </div>
    </Figure>
  )
}

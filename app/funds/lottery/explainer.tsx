'use client'
import clsx from 'clsx'
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  drawPath,
  EXAMPLE_ENTRANTS,
  formatOdds,
  lotteryOdds,
  lotteryPool,
  selfShare,
  ticketSquares,
  type Delegation,
  type Entrant,
} from '@/utils/liquid-lottery'
import { formatMoneyShort } from '@/utils/formatting'

// The interactive figures on /funds/lottery (F51). By default each shows the tickets as 100 squares colored by
// who would decide, next to each person's split; "Visualize all as flows" swaps in circles sized by chance to
// decide, and arrows as thick as the tickets flowing along them.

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
    tick(18)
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

// Off by default: every figure below as squares; on: as circles and arrows (F51)
const FlowsContext = createContext(false)

export function ExplainerView(props: { children: React.ReactNode }) {
  const [flows, setFlows] = useState(false)
  return (
    <FlowsContext.Provider value={flows}>
      <label className="-mb-3 flex items-center justify-end gap-2 self-end text-[13px] text-gray-500">
        <input
          type="checkbox"
          checked={flows}
          onChange={(e) => setFlows(e.target.checked)}
          className="rounded border-gray-300 text-orange-500 focus:ring-orange-500"
        />
        Visualize all as flows
      </label>
      {props.children}
    </FlowsContext.Provider>
  )
}

const person = (id: string, name: string, color: string, amount = 1000): Entrant => ({
  id,
  name,
  amount,
  delegations: [],
  color,
})

// The three people the small figures use, each with $1k in
const EXAMPLE = Object.fromEntries(EXAMPLE_ENTRANTS.map((e) => [e.id, e]))
const CANDIDATES = ['amaryllis', 'bentham', 'comet'].map((id) => ({
  ...person(id, EXAMPLE[id].name, EXAMPLE[id].color),
  initials: EXAMPLE[id].initials,
}))
const YOURS = `inset 0 0 0 2px ${YOU}, inset 0 0 0 3.5px white`
const you = (delegations: Delegation[], amount = 1000): Entrant => ({
  ...person('you', 'You', YOU, amount),
  delegations,
})

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
}

function Face(props: { entrant: Entrant }) {
  const { entrant: e } = props
  return (
    <span
      className={clsx(
        'inline-flex h-7 w-7 flex-none items-center justify-center rounded-full text-[11px] font-medium',
        e.nominee ? 'border-2 border-dashed' : 'text-white'
      )}
      style={e.nominee ? { borderColor: e.color, color: e.color } : { background: e.color }}
    >
      {e.id === 'you' ? 'You' : (e.initials ?? initials(e.name))}
    </span>
  )
}

// 100 squares, one per 1% of the tickets, colored by who decides if it's drawn and grouped that way; yours
// are outlined
function TicketGrid(props: { entrants: Entrant[]; lit?: number | null; settled?: boolean }) {
  const { entrants, lit, settled } = props
  const squares = useMemo(() => ticketSquares(entrants), [entrants])
  const byId = new Map(entrants.map((e) => [e.id, e]))
  return (
    <div className="grid w-full max-w-[300px] flex-none grid-cols-10 gap-[3px]">
      {squares.map((sq, i) => (
        <div
          key={i}
          title={
            sq.holder === sq.decider
              ? `${byId.get(sq.holder)?.name}’s ticket, kept`
              : `${byId.get(sq.holder)?.name}’s ticket: ${byId.get(sq.decider)?.name} decides`
          }
          className={clsx(
            'aspect-square rounded-[3px] transition-[background-color,transform] duration-300',
            lit === i && 'z-10 scale-125',
            lit === i && settled && 'ring-2 ring-gray-900 ring-offset-1'
          )}
          style={{
            background: byId.get(sq.decider)?.color,
            boxShadow: sq.holder === 'you' ? YOURS : undefined,
          }}
        />
      ))}
    </div>
  )
}

// One block per person, theirs alone, colored by who decides if one of their tickets is drawn. Your block stays
// top left with an orange border whoever you pick (F51).
function QuadrantGrid(props: { entrants: Entrant[] }) {
  const { entrants } = props
  const total = entrants.reduce((sum, e) => sum + e.amount, 0)
  const blocks = useMemo(
    () =>
      entrants.map((holder) => ({
        holder,
        squares: ticketSquares(
          entrants.map((e) => ({ ...e, amount: e.id === holder.id ? e.amount : 0 })),
          Math.round((holder.amount / total) * 100)
        ),
      })),
    [entrants, total]
  )
  const byId = new Map(entrants.map((e) => [e.id, e]))
  return (
    <div className="grid w-full max-w-[300px] flex-none grid-cols-2 gap-3">
      {blocks.map(({ holder, squares }) => {
        const yours = holder.id === 'you'
        return (
          <div key={holder.id} className="flex flex-col gap-1">
            <div
              className={clsx(
                'text-[12px]',
                yours ? 'font-medium text-orange-600' : 'text-gray-500'
              )}
            >
              {yours ? 'Your tickets' : `${holder.name}’s`}
            </div>
            <div
              className={clsx(
                'grid grid-cols-5 gap-[3px] rounded-md p-1',
                yours ? 'ring-2 ring-orange-500' : 'ring-1 ring-gray-100'
              )}
            >
              {squares.map((sq, i) => (
                <div
                  key={i}
                  title={
                    sq.decider === holder.id
                      ? `${holder.name}’s ticket, kept`
                      : `${holder.name}’s ticket: ${byId.get(sq.decider)?.name} decides`
                  }
                  className="aspect-square rounded-[3px] transition-[background-color] duration-300"
                  style={{ background: byId.get(sq.decider)?.color }}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Next to the grid: each person, how they split their tickets, and their chance to decide
function People(props: {
  entrants: Entrant[]
  onPick?: (id: string) => void
  picked?: string | null
}) {
  const { entrants, onPick, picked } = props
  const odds = useMemo(() => lotteryOdds(entrants), [entrants])
  const byId = new Map(entrants.map((e) => [e.id, e]))
  return (
    <div className="flex w-full min-w-0 flex-1 flex-col gap-1">
      {entrants.map((e) => {
        const parts = [
          { id: e.id, share: selfShare(e) },
          ...e.delegations.filter((d) => byId.has(d.to)),
        ].map((p) => ({ color: byId.get('to' in p ? p.to : p.id)!.color, share: p.share }))
        const pickable = onPick && e.id !== 'you'
        const Row = pickable ? 'button' : 'div'
        return (
          <Row
            key={e.id}
            onClick={pickable ? () => onPick(e.id) : undefined}
            className={clsx(
              'flex items-center gap-3 rounded-lg px-2 py-1.5 text-left',
              pickable && 'transition-colors hover:bg-orange-50',
              picked === e.id && 'bg-orange-50 ring-1 ring-inset ring-orange-300'
            )}
          >
            <Face entrant={e} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate text-gray-900">
                  {e.name}
                  <span className="ml-1.5 text-[12px] tabular-nums text-gray-400">
                    {e.nominee ? 'nominated' : formatMoneyShort(e.amount)}
                  </span>
                </span>
                <span className="tabular-nums text-gray-900">{formatOdds(odds.decide[e.id])}</span>
              </div>
              <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-gray-100">
                {e.amount > 0 &&
                  parts.map((p, i) => (
                    <div
                      key={i}
                      className="transition-all duration-300"
                      style={{ width: `${p.share * 100}%`, background: p.color }}
                    />
                  ))}
              </div>
            </div>
          </Row>
        )
      })}
    </div>
  )
}

function GridLegend(props: { quadrants?: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-gray-500">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-[3px] bg-gray-300" /> 1% of tickets, colored
        by who decides if it’s drawn
      </span>
      {!props.quadrants && (
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rounded-[3px] bg-gray-200"
            style={{ boxShadow: YOURS }}
          />{' '}
          yours
        </span>
      )}

      <span className="flex items-center gap-1.5">
        <span className="inline-block h-1.5 w-5 rounded-full bg-gradient-to-r from-sky-500 to-violet-500" />{' '}
        how each person splits theirs
      </span>
    </div>
  )
}

function Squares(props: {
  entrants: Entrant[]
  quadrants?: boolean
  onPick?: (id: string) => void
  picked?: string | null
  lit?: number | null
  settled?: boolean
}) {
  return (
    <>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        {props.quadrants ? (
          <QuadrantGrid entrants={props.entrants} />
        ) : (
          <TicketGrid entrants={props.entrants} lit={props.lit} settled={props.settled} />
        )}
        <People entrants={props.entrants} onPick={props.onPick} picked={props.picked} />
      </div>
      <GridLegend quadrants={props.quadrants} />
    </>
  )
}

// Either view of the same people
function View(props: {
  entrants: Entrant[]
  quadrants?: boolean
  spots: Record<string, Spot>
  width: number
  height: number
  onPick?: (id: string) => void
  picked?: string | null
}) {
  const flows = useContext(FlowsContext)
  const { entrants, spots, width, height, onPick, picked } = props
  return flows ? (
    <>
      <Graph
        entrants={entrants}
        spots={spots}
        width={width}
        height={height}
        onPick={onPick}
        picked={(id) => id === picked}
      />
      <Legend />
    </>
  ) : (
    <Squares entrants={entrants} onPick={onPick} picked={picked} quadrants={props.quadrants} />
  )
}

const FOUR_SPOTS = {
  you: { x: 260, y: 60 },
  amaryllis: { x: 90, y: 190 },
  bentham: { x: 260, y: 200 },
  comet: { x: 430, y: 190 },
}

// 2. You and three others, with someone to hand your tickets to
export function DelegateFigure() {
  const [to, setTo] = useState<string | null>(null)
  const entrants = [you(to ? [{ to, share: 1 }] : []), ...CANDIDATES]
  return (
    <Figure>
      <View
        entrants={entrants}
        spots={FOUR_SPOTS}
        width={520}
        height={290}
        quadrants
        onPick={(id) => setTo(to === id ? null : id)}
        picked={to}
      />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button onClick={() => setTo(null)} className={clsx(button, to ? buttonOff : buttonOn)}>
          Keep my tickets
        </button>
        {CANDIDATES.map((c) => (
          <button
            key={c.id}
            onClick={() => setTo(c.id)}
            className={clsx(button, to === c.id ? buttonOn : buttonOff)}
          >
            Delegate to {c.name}
          </button>
        ))}
      </div>
    </Figure>
  )
}

// 3. Amaryllis → Bentham → Comet, and you
export function ChainFigure() {
  const [links, setLinks] = useState([false, true, true])
  const chain = ['you', 'amaryllis', 'bentham', 'comet']
  const share = 1
  const base = [you([]), ...CANDIDATES]
  const entrants = base.map((e) => {
    const i = chain.indexOf(e.id)
    return i < chain.length - 1 && links[i]
      ? { ...e, delegations: [{ to: chain[i + 1], share }] }
      : e
  })
  const name = (id: string) => base.find((e) => e.id === id)!.name
  return (
    <Figure>
      <View
        entrants={entrants}
        spots={{
          you: { x: 70, y: 110 },
          amaryllis: { x: 200, y: 110 },
          bentham: { x: 330, y: 110 },
          comet: { x: 460, y: 110 },
        }}
        width={530}
        height={210}
      />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {links.map((on, i) => (
          <button
            key={i}
            onClick={() => setLinks(links.map((l, j) => (j === i ? !l : l)))}
            className={clsx(button, on ? buttonOn : buttonOff)}
          >
            {name(chain[i])} → {name(chain[i + 1])}
          </button>
        ))}
      </div>
    </Figure>
  )
}

// 4. Splitting your tickets
export function SplitFigure() {
  const [shares, setShares] = useState<Record<string, number>>({
    amaryllis: 25,
    bentham: 25,
    comet: 0,
  })
  const max = 100
  const given = Object.values(shares).reduce((a, b) => a + b, 0)
  const self = 100 - given
  const entrants = [
    you(CANDIDATES.map((c) => ({ to: c.id, share: shares[c.id] / 100 }))),
    ...CANDIDATES,
  ]
  return (
    <Figure>
      <View entrants={entrants} spots={FOUR_SPOTS} width={520} height={290} />
      <div className="mx-auto mt-4 flex max-w-[380px] flex-col gap-2">
        <div className="text-sm text-gray-600">
          Myself <span className="tabular-nums text-gray-900">{self}%</span>
        </div>
        {CANDIDATES.map((c) => (
          <label key={c.id} className="flex items-center gap-3 text-sm text-gray-600">
            <span className="w-24">{c.name}</span>
            <input
              type="range"
              min={0}
              max={max}
              value={shares[c.id]}
              onChange={(e) =>
                setShares({
                  ...shares,
                  [c.id]: Math.min(Number(e.target.value), max - (given - shares[c.id])),
                })
              }
              className="min-w-0 flex-1 accent-orange-500"
            />
            <span className="w-10 text-right tabular-nums text-gray-900">{shares[c.id]}%</span>
          </label>
        ))}
      </div>
    </Figure>
  )
}

// Placed by hand so the example delegations don't cross
const SANDBOX_SPOTS: Record<string, Spot> = {
  comet: { x: 150, y: 120 },
  harry: { x: 380, y: 80 },
  amaryllis: { x: 530, y: 130 },
  bentham: { x: 280, y: 210 },
  norman: { x: 450, y: 290 },
  vasili: { x: 580, y: 330 },
  you: { x: 150, y: 320 },
}

// 5. Everyone on the page, plus you, and the draw
export function SandboxFigure(props: { entrants: Entrant[] }) {
  const flows = useContext(FlowsContext)
  const [amount, setAmount] = useState(1000)
  const [to, setTo] = useState<string | null>(null)
  // flows: the ticket's path and where it is along the last hop
  const [path, setPath] = useState<string[] | undefined>()
  const [progress, setProgress] = useState<number | undefined>()
  // squares: the square lit, and whether it has stopped
  const [lit, setLit] = useState<number | null>(null)
  const [drawing, setDrawing] = useState(false)
  const frame = useRef<number>(undefined)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current!)
      clearTimeout(timer.current)
    },
    []
  )

  const entrants = useMemo(
    () => [you(to ? [{ to, share: 1 }] : [], amount), ...props.entrants],
    [props.entrants, amount, to]
  )
  const squares = useMemo(() => ticketSquares(entrants), [entrants])
  const { pool } = lotteryPool(entrants)
  const byId = new Map(entrants.map((e) => [e.id, e]))

  const reset = () => {
    cancelAnimationFrame(frame.current!)
    clearTimeout(timer.current)
    setPath(undefined)
    setProgress(undefined)
    setLit(null)
    setDrawing(false)
  }
  const drawFlows = () => {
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
  const drawSquares = () => {
    setDrawing(true)
    const final = Math.floor(Math.random() * squares.length)
    let delay = 40
    const tick = (left: number) => {
      if (left === 0) {
        setLit(final)
        setDrawing(false)
        return
      }
      setLit(Math.floor(Math.random() * squares.length))
      delay *= 1.12
      timer.current = setTimeout(() => tick(left - 1), delay)
    }
    tick(18)
  }
  const draw = () => {
    reset()
    if (flows) drawFlows()
    else drawSquares()
  }

  let holder: Entrant | undefined
  let decider: Entrant | undefined
  if (flows && path?.length && progress === undefined) {
    holder = byId.get(path[0])
    decider = byId.get(path[path.length - 1])
  } else if (!flows && lit !== null && !drawing && squares[lit]) {
    holder = byId.get(squares[lit].holder)
    decider = byId.get(squares[lit].decider)
  }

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
      {flows ? (
        <>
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
        </>
      ) : (
        <Squares
          entrants={entrants}
          onPick={(id) => {
            reset()
            setTo(to === id ? null : id)
          }}
          picked={to}
          lit={lit}
          settled={!drawing}
        />
      )}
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
        <button onClick={draw} disabled={drawing} className={clsx(button, buttonOn)}>
          Draw
        </button>
      </div>
    </Figure>
  )
}

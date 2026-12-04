// The 2026 Liquid Lottery (F50–F55): a donor lottery where entrants can hand their tickets to someone else.
// This file is the math, shared by the page and its explainer; it knows nothing about the database.

export const MATCH_CAP = 10_000
export const MAX_ENTRY = 50_000
export const CC_MAX_ENTRY = 100
export const LOTTERY_DRAW = new Date('2026-12-16T20:00:00Z')
export const WRITEUP_DUE = new Date('2026-12-31T20:00:00Z')

export type Delegation = { to: string; share: number }

export type Entrant = {
  id: string
  name: string
  // dollars entered; a nominee who hasn't joined yet has 0
  amount: number
  // shares of their own tickets given away; what's left over they keep
  delegations: Delegation[]
  // named by someone in the pool, not in it yet (F53)
  nominee?: boolean
  // why to back them, for candidates
  campaign?: string
  // why they delegated as they did
  reason?: string
  // for their picture, when the name shown is shorter than the person's (first names only)
  initials?: string
  color: string
}

export function selfShare(entrant: Pick<Entrant, 'delegations'>) {
  return 1 - entrant.delegations.reduce((sum, d) => sum + d.share, 0)
}

export type LotteryOdds = {
  // chance each person makes the final allocation; sums to 1 over everyone
  decide: Record<string, number>
  // share of all tickets that passes along each delegation, keyed `${from}>${to}`
  flow: Record<string, number>
  // share of all tickets that reaches each person, their own included
  backing: Record<string, number>
}

// A ticket that wins goes to its holder, who keeps it with their self share and passes the rest along their
// delegations, and so on (F52). A ticket never goes back to someone it already passed through: a delegation
// that would close a loop is ignored, and that share stays where it is. So every chain ends.
export function lotteryOdds(entrants: Entrant[]): LotteryOdds {
  const byId = new Map(entrants.map((e) => [e.id, e]))
  const total = entrants.reduce((sum, e) => sum + e.amount, 0)
  const decide: Record<string, number> = {}
  const flow: Record<string, number> = {}
  const backing: Record<string, number> = {}
  for (const e of entrants) {
    decide[e.id] = 0
    backing[e.id] = 0
  }
  const follow = (id: string, mass: number, passed: string[]) => {
    backing[id] = (backing[id] ?? 0) + mass
    const onward = onwardDelegations(byId, id, passed)
    const kept = 1 - onward.reduce((sum, d) => sum + d.share, 0)
    decide[id] = (decide[id] ?? 0) + mass * kept
    for (const d of onward) {
      const share = mass * d.share
      if (share < 1e-12) continue
      flow[`${id}>${d.to}`] = (flow[`${id}>${d.to}`] ?? 0) + share
      follow(d.to, share, [...passed, d.to])
    }
  }
  if (total > 0) for (const e of entrants) if (e.amount > 0) follow(e.id, e.amount / total, [e.id])
  return { decide, flow, backing }
}

// Where a ticket at `id` can go next: delegations to people in the pool it hasn't passed through yet.
// Someone named who isn't in the list keeps whatever reaches them.
function onwardDelegations(byId: Map<string, Entrant>, id: string, passed: string[]) {
  return (byId.get(id)?.delegations ?? []).filter(
    (d) => d.share > 0 && byId.has(d.to) && !passed.includes(d.to)
  )
}

// The draw (F54): a dollar picked at random, then followed along delegations to whoever keeps it.
// Returns everyone it passed through, holder first and decider last.
export function drawPath(entrants: Entrant[], random: () => number = Math.random): string[] {
  const total = entrants.reduce((sum, e) => sum + e.amount, 0)
  if (total === 0) return []
  let r = random() * total
  let holder = entrants.find((e) => e.amount > 0)!
  for (const e of entrants) {
    if (r < e.amount) {
      holder = e
      break
    }
    r -= e.amount
  }
  const byId = new Map(entrants.map((e) => [e.id, e]))
  const path = [holder.id]
  let current: Entrant | undefined = holder
  while (current && path.length < 50) {
    let roll = random()
    const delegations = onwardDelegations(byId, current.id, path)
    const kept = 1 - delegations.reduce((sum, d) => sum + d.share, 0)
    if (roll < kept) break
    roll -= kept
    const pick: Delegation =
      delegations.find((d) => {
        if (roll < d.share) return true
        roll -= d.share
        return false
      }) ?? delegations[delegations.length - 1]
    path.push(pick.to)
    current = byId.get(pick.to)
  }
  return path
}

export type TicketSquare = { holder: string; decider: string }

// The tickets as `count` equal squares (F51), each marked with whose ticket it is and who would decide if it
// were drawn; grouped by decider, in entrant order, so each person's block is their chance to decide. Rounded
// by largest remainder so there are exactly `count`.
export function ticketSquares(entrants: Entrant[], count = 100): TicketSquare[] {
  const total = entrants.reduce((sum, e) => sum + e.amount, 0)
  if (total === 0) return []
  const cells: (TicketSquare & { exact: number; whole: number })[] = []
  for (const holder of entrants) {
    if (holder.amount <= 0) continue
    const alone = entrants.map((e) => ({ ...e, amount: e.id === holder.id ? 1 : 0 }))
    const { decide } = lotteryOdds(alone)
    // Their own squares first, then the people they reach in entrant order
    const order = [holder.id, ...entrants.map((e) => e.id).filter((id) => id !== holder.id)]
    for (const id of order) {
      const exact = (holder.amount / total) * (decide[id] ?? 0) * count
      if (exact > 1e-9)
        cells.push({ holder: holder.id, decider: id, exact, whole: Math.floor(exact) })
    }
  }
  let left = count - cells.reduce((sum, c) => sum + c.whole, 0)
  for (const c of [...cells].sort((a, b) => b.exact - b.whole - (a.exact - a.whole))) {
    if (left <= 0) break
    c.whole++
    left--
  }
  const rank = new Map(entrants.map((e, i) => [e.id, i]))
  const place = (c: TicketSquare) =>
    rank.get(c.decider)! * 1000 + (c.holder === c.decider ? 0 : 1 + rank.get(c.holder)!)
  cells.sort((a, b) => place(a) - place(b))
  return cells.flatMap((c) =>
    Array.from({ length: c.whole }, () => ({ holder: c.holder, decider: c.decider }))
  )
}

export function lotteryPool(entrants: Entrant[]) {
  const entered = entrants.reduce((sum, e) => sum + e.amount, 0)
  const match = Math.min(entered, MATCH_CAP)
  return { entered, match, pool: entered + match }
}

export function formatOdds(p: number) {
  if (p === 0) return '0%'
  if (p < 0.001) return '<0.1%'
  if (p < 0.1) return `${(p * 100).toFixed(1)}%`
  return `${Math.round(p * 100)}%`
}

// Made-up entrants to show how the lottery works before real entries come in (F55)
export const EXAMPLE_ENTRANTS: Entrant[] = [
  {
    id: 'amaryllis',
    name: 'Amaryllis',
    initials: 'AP',
    amount: 5_000,
    delegations: [],
    campaign:
      'I have a spreadsheet for everything, this campaign included. Back me and I’ll fund the three best marginal dollars I can find, then publish the spreadsheet.',
    color: '#0ea5e9',
  },
  {
    id: 'bentham',
    name: 'Bentham',
    initials: 'JB',
    amount: 3_000,
    delegations: [
      { to: 'comet', share: 0.6 },
      { to: 'harry', share: 0.4 },
    ],
    reason: 'The greatest good for the greatest number: Comet to aim big, Harry to check the math.',
    color: '#14b8a6',
  },
  {
    id: 'comet',
    name: 'Comet',
    initials: 'CK',
    amount: 10_000,
    delegations: [],
    campaign:
      'Somebody has to and no one else will. Every dollar goes to whatever most lowers the odds that everything ends.',
    color: '#8b5cf6',
  },
  {
    id: 'harry',
    name: 'Harry',
    initials: 'HJ',
    amount: 2_000,
    delegations: [{ to: 'amaryllis', share: 0.45 }],
    campaign:
      'I’ll write down a prediction for every project before I fund it, and post my calibration a year later.',
    reason: 'Amaryllis out-optimizes me. I kept enough to stay honest.',
    color: '#e11d48',
  },
  {
    id: 'vasili',
    name: 'Vasili',
    initials: 'VA',
    amount: 1_000,
    delegations: [{ to: 'norman', share: 1 }],
    reason:
      'I’m good at saying no to one big decision. Norman is good at saying yes to a billion small ones.',
    color: '#64748b',
  },
  {
    id: 'norman',
    name: 'Norman',
    initials: 'NB',
    amount: 0,
    delegations: [],
    nominee: true,
    color: '#65a30d',
  },
]

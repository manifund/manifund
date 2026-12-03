// Types for the /stats money, project and comment series, safe to import from client components

// Who money to projects came from. The three biggest givers besides regrantors get their own series, matched by
// username; everyone else is "Other donors". A named giver counts under its name even if it is also a regrantor.
export const MONEY_SOURCES = [
  { key: 'regrantors', label: 'Regrantors' },
  { key: 'acx', label: 'ACX Grants', username: 'acx-grants' },
  { key: 'grantmakingAi', label: 'grantmaking.ai', username: 'grantmaking-ai' },
  { key: 'aistof', label: 'AISTOF', username: 'JueYan' },
  { key: 'donors', label: 'Other donors' },
] as const
export type MoneySource = (typeof MONEY_SOURCES)[number]['key']

export const totalGiven = (r: SiteRow) => Object.values(r.given).reduce((s, v) => s + v, 0)

// One row per period (yyyy-mm-dd, the period's first day in UTC). Money is in dollars.
export type SiteRow = {
  period: string
  given: Record<MoneySource, number> // dollars given to projects, by who gave them
  deposits: number
  withdrawals: number
  funded: number // projects posted this period that went on to be funded (active or complete)
  notFunded: number
  open: number // still taking offers
  slop: number // likely AI-written and never funded: open or not funded
  comments: number
}

// Money given to projects as a two-level tree for the treemap: groups (a cause area or a source), then projects
export type TreeLeaf = {
  key: string
  name: string
  slug: string | null
  value: number
  byYear: Record<number, number> // the same dollars by the year they were given, for the year filter
}
export type TreeGroup = { key: string; name: string; value: number; children: TreeLeaf[] }

export type SiteStats = {
  month: SiteRow[]
  quarter: SiteRow[]
  week: SiteRow[]
  projectRaised: number[] // dollars each funded project has received
  donors: number // people and funds who have given to a project
  byCause: TreeGroup[]
  bySource: TreeGroup[]
}

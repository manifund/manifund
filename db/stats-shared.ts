// Types for the /stats money, project and comment series, safe to import from client components

// One row per period (yyyy-mm-dd, the period's first day in UTC). Money is in dollars.
export type SiteRow = {
  period: string
  fromRegrantors: number // project donations by people who are regrantors
  fromDonors: number // all other project donations
  deposits: number
  withdrawals: number
  funded: number // projects posted this period that went on to be funded (active or complete)
  notFunded: number
  open: number // still taking offers
  slop: number // likely AI-written and never funded: open or not funded
  comments: number
}

export type SiteStats = {
  month: SiteRow[]
  quarter: SiteRow[]
  week: SiteRow[]
  projectRaised: number[] // dollars each funded project has received
  donors: number // people and funds who have given to a project
}

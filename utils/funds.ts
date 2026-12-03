// A fund's page is at /funds/<username> (F1).
export function fundPath(username: string) {
  return `/funds/${username}`
}

// Projects a fund raised through before it had a fund page, keyed by project slug: their funding card sends
// donors to the fund instead (Falcon Fund raised through /projects/falcon-fund until December 2026).
export const FUND_LEGACY_PROJECTS: Record<string, { username: string; name: string }> = {
  'falcon-fund': { username: 'falcon', name: 'Falcon Fund' },
}

// Funds that hold only what donors gave them: unlike team-run funds, which may go negative until they're
// topped up, their offers must be covered by their balance when a proposal activates.
export const BALANCE_CHECKED_FUNDS = ['falcon']

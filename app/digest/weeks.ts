// The weekly digest goes out Mondays at 17:00 UTC (vercel.json). Each past digest in the archive is
// rebuilt as of that moment.
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
export const ARCHIVE_WEEKS = 26

export type DigestWeek = { key: string; sentAt: Date }

function lastSendAtOrBefore(now: Date) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 17))
  const daysSinceMonday = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - daysSinceMonday)
  if (d.getTime() > now.getTime()) d.setUTCDate(d.getUTCDate() - 7)
  return d
}

export function digestWeeks(now = new Date()): { nextSend: Date; past: DigestWeek[] } {
  const last = lastSendAtOrBefore(now)
  const past = Array.from({ length: ARCHIVE_WEEKS }, (_, i) => {
    const sentAt = new Date(last.getTime() - i * WEEK_MS)
    return { key: sentAt.toISOString().slice(0, 10), sentAt }
  })
  return { nextSend: new Date(last.getTime() + WEEK_MS), past }
}

const pt = (d: Date, options: Intl.DateTimeFormatOptions) =>
  d.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', ...options })

export const formatDay = (d: Date) => pt(d, { weekday: 'short', month: 'short', day: 'numeric' })
export const formatSendTime = (d: Date) =>
  `${pt(d, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })} at ${pt(d, {
    hour: 'numeric',
    minute: '2-digit',
  })} PT`
export const formatMonth = (d: Date) => pt(d, { month: 'long', year: 'numeric' })
export const formatShortDay = (d: Date) => pt(d, { month: 'short', day: 'numeric' })

// Chart colors and shared helpers for /stats. One hue, two steps: dark orange for people coming back, light orange
// for first-timers (validated together for colorblind separation; the light step is under 3:1 on white, so it always
// has a label, a tooltip and the table). Everything else is gray. Text never wears series colors.

export const COLORS = {
  returning: '#c2410c', // orange-700
  first: '#fb923c', // orange-400
  highlight: '#ea580c', // orange-600: the one line or bar a chart is about
  muted: '#d1d5db', // gray-300: the context marks around it
  surface: '#f9fafb', // gray-50, the page behind every chart: text halos and gaps use it
  hoverBand: '#eef0f3',
  grid: '#e8eaed',
  axis: '#d1d5db',
  axisText: '#9ca3af', // gray-400
  label: '#6b7280', // gray-500
  ink: '#111827',
}

export const FONT = 'var(--font-readex-pro), system-ui, sans-serif'

export const fmt = (n: number) => n.toLocaleString('en-US')
export const pct = (x: number) => `${Math.round(x * 100)}%`

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Period keys are yyyy-mm-dd strings in UTC; read their parts directly so no timezone shifts them
export function dateParts(key: string) {
  const [y, m, d] = key.split('-').map((n) => parseInt(n))
  return { y, m, d }
}

export type Period = 'month' | 'quarter' | 'week'

export function periodLabel(key: string, period: Period) {
  const { y, m, d } = dateParts(key)
  if (period === 'quarter') return `Q${Math.floor((m - 1) / 3) + 1} ${y}`
  if (period === 'month') return `${MONTHS[m - 1]} ${y}`
  return `Week of ${MONTHS[m - 1]} ${d}, ${y}`
}

export function periodEnd(key: string, period: Period) {
  const { y, m, d } = dateParts(key)
  if (period === 'week') return Date.UTC(y, m - 1, d + 7)
  return Date.UTC(y, m - 1 + (period === 'quarter' ? 3 : 1), 1)
}

// The period a date falls in, as a key
export function periodOf(key: string, period: Period) {
  const { y, m, d } = dateParts(key)
  if (period === 'month') return `${y}-${String(m).padStart(2, '0')}-01`
  if (period === 'quarter')
    return `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0')}-01`
  const date = new Date(Date.UTC(y, m - 1, d))
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

export function isYearStart(key: string, period: Period) {
  const { m, d } = dateParts(key)
  return period === 'week' ? m === 1 && d <= 7 : m === 1
}

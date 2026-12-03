// Chart colors and shared helpers for /stats. Each subject gets one hue in two steps, validated together for colorblind
// separation: orange for people and projects, green for money. The light steps are under 3:1 on the page, so they
// always come with a legend, a tooltip and the table. Gray is context. Text never wears series colors.

export const COLORS = {
  returning: '#c2410c', // orange-700
  first: '#fb923c', // orange-400
  moneyDark: '#047857', // emerald-700
  moneyLight: '#34d399', // emerald-400
  highlight: '#ea580c', // orange-600: the one line or bar a chart is about
  faded: '#e5e7eb', // gray-200: series set aside while others are in focus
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

// $950, $12k, $1.4M, $18M
export function money(n: number) {
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`
  if (a >= 1e3) return `${sign}$${Math.round(a / 1e3)}k`
  return `${sign}$${Math.round(a)}`
}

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

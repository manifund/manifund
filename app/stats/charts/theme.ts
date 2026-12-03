// Chart colors and shared helpers for /stats. Brand orange for the main series, teal as the second categorical
// color (checked together for colorblind separation and 3:1 contrast on white). Text never wears series colors.

export const COLORS = {
  primary: '#ea580c', // orange-600
  secondary: '#0d9488', // teal-600
  ink: '#1f2937', // gray-800: reference lines, end dots
  grid: '#eef0f2',
  axis: '#d1d5db',
  axisText: '#6b7280',
  hoverBand: '#f3f4f6',
}

// Sequential orange ramp (orange-50 to orange-800) for magnitude, light to dark
export const ORANGE_RAMP = [
  '#fff7ed',
  '#ffedd5',
  '#fed7aa',
  '#fdba74',
  '#fb923c',
  '#f97316',
  '#ea580c',
  '#c2410c',
  '#9a3412',
]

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

export function shortMonth(key: string) {
  const { y, m } = dateParts(key)
  return `${MONTHS[m - 1]} ’${String(y).slice(2)}`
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

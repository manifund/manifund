import { COLORS, fmt, money } from './theme'

const BINS: [number, number, string][] = [
  [0, 1e3, 'Under $1k'],
  [1e3, 5e3, '$1k–5k'],
  [5e3, 10e3, '$5k–10k'],
  [10e3, 25e3, '$10k–25k'],
  [25e3, 50e3, '$25k–50k'],
  [50e3, 100e3, '$50k–100k'],
  [100e3, 250e3, '$100k–250k'],
  [250e3, Infinity, '$250k or more'],
]

// How many funded projects raised each amount, as a horizontal histogram. Plain HTML: seven rows need no axis.
export function ProjectSizes(props: { raised: number[] }) {
  const sorted = [...props.raised].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0
  const counts = BINS.map(([lo, hi]) => sorted.filter((v) => v >= lo && v < hi).length)
  const sums = BINS.map(([lo, hi]) =>
    sorted.filter((v) => v >= lo && v < hi).reduce((s, v) => s + v, 0)
  )
  const total = sums.reduce((s, v) => s + v, 0)
  const max = Math.max(1, ...counts)
  const big = sorted.filter((v) => v >= 100e3).length
  const bigSum = sorted.filter((v) => v >= 100e3).reduce((s, v) => s + v, 0)
  return (
    <div>
      <p className="-mt-1 mb-4 max-w-[62ch] text-[15px] text-gray-600">
        The median project raised {money(median)}. The {fmt(big)} that raised $100k or more account
        for {Math.round((bigSum / (total || 1)) * 100)}% of all money given.
      </p>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1.5 text-sm">
        <span className="text-[13px] text-gray-400">Raised</span>
        <span className="text-[13px] text-gray-400">Projects</span>
        <span className="text-right text-[13px] text-gray-400">Share of money</span>
        {BINS.map(([, , label], i) => (
          <div key={label} className="contents">
            <span className="whitespace-nowrap text-gray-700">{label}</span>
            <div className="flex items-center gap-2">
              <div
                className="h-4 rounded-r-sm"
                style={{
                  width: `${(counts[i] / max) * 100}%`,
                  minWidth: counts[i] ? 2 : 0,
                  background: COLORS.moneyDark,
                }}
              />
              <span className="tabular-nums text-gray-900">{fmt(counts[i])}</span>
            </div>
            <span className="text-right tabular-nums text-gray-500">
              {Math.round((sums[i] / (total || 1)) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

import clsx from 'clsx'
import { ReactNode } from 'react'
import { COLORS } from './theme'

// The card every /stats tooltip uses: a title, then rows of key, label, value
export function TooltipCard(props: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-[170px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="font-medium text-gray-900">{props.title}</div>
      {props.children}
    </div>
  )
}

export function TooltipRow(props: {
  label: ReactNode
  value: ReactNode
  swatch?: string
  line?: boolean
  strong?: boolean
}) {
  return (
    <div className="mt-1 flex items-center justify-between gap-4 text-gray-600">
      <span className="inline-flex items-center gap-1.5">
        {props.swatch && (
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: props.swatch }} />
        )}
        {props.line && (
          <span className="inline-block h-0.5 w-3 rounded" style={{ background: COLORS.ink }} />
        )}
        {props.label}
      </span>
      <span className={clsx('tabular-nums text-gray-900', props.strong && 'font-semibold')}>
        {props.value}
      </span>
    </div>
  )
}

export function LegendItem(props: { color: string; label: string; line?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {props.line ? (
        <span className="inline-block h-0.5 w-4 rounded" style={{ background: props.color }} />
      ) : (
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: props.color }} />
      )}
      {props.label}
    </span>
  )
}

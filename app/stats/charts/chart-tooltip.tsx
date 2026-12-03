import clsx from 'clsx'
import { ReactNode } from 'react'

// The card every /stats tooltip uses: a title, then rows of key, label, value
export function TooltipCard(props: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-[160px] rounded-lg bg-white px-3 py-2 text-xs font-light shadow-[0_4px_16px_rgba(17,24,39,0.12)] ring-1 ring-gray-900/5">
      <div className="mb-1.5 text-gray-900">{props.title}</div>
      {props.children}
    </div>
  )
}

export function TooltipRow(props: {
  label: ReactNode
  value: ReactNode
  swatch?: string
  line?: string
  strong?: boolean
}) {
  return (
    <div
      className={clsx(
        'flex items-center justify-between gap-4 py-0.5',
        props.strong ? 'mt-0.5 border-t border-gray-100 pt-1 text-gray-900' : 'text-gray-600'
      )}
    >
      <span className="inline-flex items-center gap-1.5">
        {props.swatch && (
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: props.swatch }} />
        )}
        {props.line && (
          <span className="inline-block h-0.5 w-3 rounded" style={{ background: props.line }} />
        )}
        {props.label}
      </span>
      <span className={clsx('tabular-nums', props.strong ? 'font-normal' : 'text-gray-900')}>
        {props.value}
      </span>
    </div>
  )
}

export function LegendItem(props: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: props.color }} />
      {props.label}
    </span>
  )
}

'use client'
import { Fragment, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { orderBy } from 'es-toolkit'

// F32: the round's project cards, ordered by contributor points (default) or by dollars raised
type Item = { id: string; amount: number; givers: number; points: number; card: ReactNode }

const SORTS = [
  { key: 'points', label: 'By top contributors' },
  { key: 'raised', label: 'By $ raised' },
] as const

export function RoundProjects(props: { items: Item[] }) {
  const [sort, setSort] = useState<(typeof SORTS)[number]['key']>('points')
  const items =
    sort === 'points'
      ? props.items
      : orderBy(props.items, [(i) => i.amount, (i) => i.givers], ['desc', 'desc'])
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {SORTS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={sort === key}
            onClick={() => setSort(key)}
            className={clsx(
              'rounded-full border px-[11px] py-[5px] text-[13px] transition-colors',
              sort === key
                ? 'border-orange-500 bg-orange-50 text-orange-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 font-normal">
        {items.map((item) => (
          <Fragment key={item.id}>{item.card}</Fragment>
        ))}
      </div>
    </div>
  )
}

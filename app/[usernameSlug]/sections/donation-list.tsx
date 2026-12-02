'use client'
import Link from 'next/link'
import { useState } from 'react'
import clsx from 'clsx'
import { RelativeTime } from '@/components/relative-time'
import { formatMoneyPrecise } from '@/utils/formatting'
import { fundColor } from '@/utils/fund-colors'
import { loadMoreDonations, loadMoreTxns } from '../actions'
import { ShowMore, usePaged } from '../show-more'
import type { DonationFilter, DonationRow, Page, TxnRow } from '../profile-data'

const KIND_LABEL: Record<DonationRow['kind'], string> = {
  project: 'Project',
  person: 'Regrantor',
  fund: 'Fund',
  charity: 'Charity',
}

export type DonationView = {
  filter: DonationFilter
  label: string
  fund?: string // the fund's username, for its color
  first: Page<DonationRow>
  total: number
}

// Their donations, with the fund gifts they directed (F16) mixed in and marked by the fund's color. When they
// have directed any, pills above the list filter it: Personal (their own balance) or one fund. Tapping the
// selected pill goes back to all.
export function DonationList(props: { profileId: string; views: DonationView[] }) {
  const { profileId, views } = props
  const [filter, setFilter] = useState<DonationFilter>('all')
  const view = views.find((v) => v.filter === filter) ?? views[0]
  return (
    <>
      {views.length > 1 && (
        <FilterPills
          views={views}
          selected={view.filter}
          onSelect={(next) => setFilter(next === filter ? 'all' : next)}
        />
      )}
      {view.total > 0 ? (
        <PagedDonations
          key={view.filter}
          profileId={profileId}
          filter={view.filter}
          first={view.first}
          total={view.total}
        />
      ) : (
        <p className="text-[15px] text-gray-500">No donations from a personal balance yet.</p>
      )}
    </>
  )
}

function FilterPills(props: {
  views: DonationView[]
  selected: DonationFilter
  onSelect: (filter: DonationFilter) => void
}) {
  const { views, selected, onSelect } = props
  return (
    <div role="radiogroup" aria-label="Filter donations" className="-mt-1 flex flex-wrap gap-2">
      {views.map((view) => {
        const on = view.filter === selected
        const color = view.fund ? fundColor(view.fund) : null
        return (
          <button
            key={view.filter}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(view.filter)}
            className={clsx(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] ring-1 ring-inset transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500',
              color
                ? on
                  ? color.pillOn
                  : color.pill
                : on
                  ? 'bg-gray-900 text-white ring-gray-900'
                  : 'bg-white text-gray-700 ring-gray-200 hover:bg-gray-50'
            )}
          >
            {color && !on && <span className={clsx('h-1.5 w-1.5 rounded-full', color.dot)} />}
            {view.label}
            <span className={clsx('tabular-nums', on ? 'opacity-75' : 'opacity-60')}>
              {view.total}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function PagedDonations(props: {
  profileId: string
  filter: DonationFilter
  first: Page<DonationRow>
  total: number
}) {
  const { profileId, filter, first, total } = props
  const { items, hasMore, more, pending, error } = usePaged(first, (offset) =>
    loadMoreDonations(profileId, offset, filter)
  )
  return (
    <>
      <ul className="divide-y divide-gray-100 overflow-hidden rounded-lg bg-white shadow-sm">
        {items.map((row) => (
          <li key={row.id} className="relative">
            {row.via && (
              <span
                aria-hidden
                className={clsx(
                  'absolute inset-y-0 left-0 w-1',
                  fundColor(row.via.username).stripe
                )}
              />
            )}
            <Link
              href={row.href}
              title={row.via ? `Given via ${row.via.name}` : undefined}
              className="group flex items-center gap-3 px-5 py-3 focus:outline-none focus-visible:bg-orange-50"
            >
              <span className="min-w-0 flex-1 truncate text-[15px] font-normal text-gray-900 group-hover:underline">
                {row.name}
                {row.via && <span className="sr-only">, via {row.via.name}</span>}
              </span>
              {row.kind !== 'project' && (
                <span className="hidden flex-none text-[13px] text-gray-500 sm:inline">
                  {KIND_LABEL[row.kind]}
                </span>
              )}
              {row.date ? (
                <span className="hidden flex-none whitespace-nowrap text-right text-[13px] text-gray-500 sm:inline">
                  <RelativeTime date={row.date} />
                </span>
              ) : (
                <span className="flex-none rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                  Offer pending
                </span>
              )}
              <span className="w-20 flex-none text-right text-[15px] font-normal tabular-nums text-gray-900">
                {formatMoneyPrecise(row.amount)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hasMore && (
        <ShowMore
          shown={items.length}
          total={total}
          onClick={more}
          pending={pending}
          error={error}
        />
      )}
    </>
  )
}

export function TxnTable(props: { profileId: string; first: Page<TxnRow>; total: number }) {
  const { profileId, first, total } = props
  const { items, hasMore, more, pending, error } = usePaged(first, (offset) =>
    loadMoreTxns(profileId, offset)
  )
  return (
    <>
      <div className="overflow-hidden rounded-lg bg-white shadow-sm">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="border-b border-gray-100 text-[13px] text-gray-500">
            <tr>
              <th className="px-5 py-3 font-normal">For</th>
              <th className="hidden w-40 px-3 py-3 font-normal sm:table-cell">Type</th>
              <th className="w-32 px-3 py-3 font-normal">When</th>
              <th className="w-28 px-5 py-3 text-right font-normal">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((txn) => (
              <tr key={txn.id}>
                <td className="truncate px-5 py-2.5 text-gray-900">
                  {txn.href ? (
                    <Link href={txn.href} className="hover:underline">
                      {txn.label}
                    </Link>
                  ) : (
                    txn.label
                  )}
                </td>
                <td className="hidden truncate px-3 py-2.5 text-gray-500 sm:table-cell">
                  {txn.type}
                </td>
                <td className="truncate px-3 py-2.5 text-gray-500">
                  <RelativeTime date={txn.date} />
                </td>
                <td
                  className={clsx(
                    'whitespace-nowrap px-5 py-2.5 text-right tabular-nums',
                    txn.direction === 'in' ? 'text-emerald-700' : 'text-gray-900'
                  )}
                >
                  {txn.direction === 'in' ? '+' : txn.direction === 'out' ? '−' : ''}
                  {formatMoneyPrecise(txn.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <ShowMore
          shown={items.length}
          total={total}
          onClick={more}
          pending={pending}
          error={error}
        />
      )}
    </>
  )
}

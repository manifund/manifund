'use client'
import Link from 'next/link'
import { useState } from 'react'
import clsx from 'clsx'
import { ShortTime } from '@/components/gift-row'
import { RelativeTime } from '@/components/relative-time'
import { formatMoneyPrecise } from '@/utils/formatting'
import { loadMoreDonations, loadMoreTxns } from '../actions'
import { ShowMore, usePaged } from '../show-more'
import type { DonationRow, Page, TxnRow } from '../profile-data'

const KIND_LABEL: Record<DonationRow['kind'], string> = {
  project: 'Project',
  person: 'Regrantor',
  fund: 'Fund',
  charity: 'Charity',
}

type Scope = 'all' | 'personal'

// Their donations, with the fund gifts they directed (F16) mixed in. "Personal" narrows it to their own money;
// the toggle only appears when they have directed any.
export function DonationList(props: {
  profileId: string
  all: { first: Page<DonationRow>; total: number }
  personal: { first: Page<DonationRow>; total: number }
}) {
  const { profileId, all, personal } = props
  const [scope, setScope] = useState<Scope>('all')
  const hasFundGifts = all.total > personal.total
  const list = scope === 'all' ? all : personal
  return (
    <>
      {hasFundGifts && <ScopeToggle scope={scope} onChange={setScope} />}
      {list.total > 0 ? (
        <PagedDonations key={scope} profileId={profileId} scope={scope} {...list} />
      ) : (
        <p className="text-[15px] text-gray-500">
          No donations from a personal balance yet.
        </p>
      )}
    </>
  )
}

function ScopeToggle(props: { scope: Scope; onChange: (scope: Scope) => void }) {
  const { scope, onChange } = props
  const options: { value: Scope; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'personal', label: 'Personal' },
  ]
  return (
    <div
      role="radiogroup"
      aria-label="Which donations"
      className="-mt-1 inline-flex self-start rounded-lg bg-gray-100 p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={scope === option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            'rounded-md px-3 py-1 text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500',
            scope === option.value
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-800'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function PagedDonations(props: {
  profileId: string
  scope: Scope
  first: Page<DonationRow>
  total: number
}) {
  const { profileId, scope, first, total } = props
  const { items, hasMore, more, pending, error } = usePaged(first, (offset) =>
    loadMoreDonations(profileId, offset, scope === 'personal')
  )
  return (
    <>
      <ul className="divide-y divide-gray-100 rounded-lg bg-white shadow-sm">
        {items.map((row) => (
          <li key={row.id}>
            <Link
              href={row.href}
              className="group flex items-center gap-3 px-5 py-3 focus:outline-none focus-visible:bg-orange-50"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] text-gray-900 group-hover:underline">
                  {row.name}
                </div>
                <Subtitle row={row} />
              </div>
              <div className="flex-none text-right">
                <div className="text-[15px] tabular-nums text-gray-900">
                  {formatMoneyPrecise(row.amount)}
                </div>
                {row.date ? (
                  <div className="text-xs tabular-nums text-gray-500">
                    <ShortTime date={row.date} />
                  </div>
                ) : (
                  <div className="mt-0.5 inline-block rounded-full bg-amber-100 px-2 py-px text-xs text-amber-900">
                    Offer pending
                  </div>
                )}
              </div>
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

// "Regrantor", "via Community Choice", or both; nothing for a project from their own balance
function Subtitle(props: { row: DonationRow }) {
  const { row } = props
  const kind = row.kind !== 'project' ? KIND_LABEL[row.kind] : null
  if (!kind && !row.via) return null
  return (
    <div className="truncate text-xs text-gray-500">
      {kind}
      {kind && row.via && ', '}
      {row.via && (
        <>
          via <span className="text-gray-700">{row.via.name}</span>
        </>
      )}
    </div>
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

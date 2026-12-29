'use client'
import { useState } from 'react'
import { format, isAfter, parseISO } from 'date-fns'
import { SiteLink } from '@/components/site-link'
import type { Profile } from '@/db/profile'
import type { Txn } from '@/db/txn'
import { addHttpToUrl } from '@/utils/formatting'
import { Table, Td, Th, Tr } from './ui'
import { dollars } from './utils'

// Money given to each organization outside any project, since a date (today at first).
export function Donations(props: {
  charities: Pick<Profile, 'id' | 'full_name' | 'website'>[]
  txns: Pick<Txn, 'to_id' | 'amount' | 'project' | 'created_at'>[]
}) {
  const { charities, txns } = props
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  // Midnight in the admin's time zone; with the date cleared, everything counts.
  const start = startDate ? parseISO(startDate) : new Date(0)
  const raised = (charityId: string) =>
    txns
      .filter(
        (txn) =>
          txn.to_id === charityId &&
          txn.project === null &&
          isAfter(new Date(txn.created_at), start)
      )
      .reduce((sum, txn) => sum + txn.amount, 0)

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Donations to organizations</h2>
          <p className="mt-1 text-sm text-gray-500">Given to each one outside any project.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-500">
          Since
          <input
            type="date"
            suppressHydrationWarning
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="h-9 rounded-md border-gray-300 text-sm text-gray-900 focus:border-orange-500 focus:ring-orange-500"
          />
        </label>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Organization</Th>
            <Th right>Raised</Th>
          </tr>
        </thead>
        <tbody>
          {charities.map((charity) => (
            <Tr key={charity.id}>
              <Td>
                <SiteLink followsLinkClass href={addHttpToUrl(charity.website ?? '')}>
                  {charity.full_name}
                </SiteLink>
              </Td>
              <Td right>{dollars(raised(charity.id))}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </section>
  )
}

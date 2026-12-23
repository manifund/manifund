import Link from 'next/link'
import { createAdminClient } from '@/db/supabase-admin'
import type { Database } from '@/db/database.types'
import { requireAdmin } from '@/lib/require-admin'
import { CreateTxn } from '../create-txn'
import { FilterSelect, SearchBox } from '../filters'
import { Day, Empty, PageHeader, Pager, PersonLink, Table, Td, Th, Tr } from '../ui'
import { dollars, likeTerm, pageParam } from '../utils'

export const metadata = { title: 'Transactions' }

const PER_PAGE = 100
type TxnType = Database['public']['Enums']['txn_type']
// The types USD txns have; shares and mana aren't listed here.
const TYPES: TxnType[] = [
  'deposit',
  'withdraw',
  'project donation',
  'profile donation',
  'fee',
  'user to user trade',
  'user to amm trade',
  'inject amm liquidity',
  'tip',
  'cash to charity transfer',
  'return bank funds',
]
const sentence = (type: string) => type[0].toUpperCase() + type.slice(1)

// Every USD txn, newest first (M8), under the form that makes one by hand (L15).
export default async function TransactionsPage(props: {
  searchParams: Promise<{ q?: string; type?: string; page?: string }>
}) {
  await requireAdmin() // before any admin-client read: the layout's check alone doesn't stop the page
  const params = await props.searchParams
  const search = params.q?.trim() ?? ''
  const type = TYPES.find((t) => t === params.type)
  const page = pageParam(params.page)
  const admin = createAdminClient()

  let query = admin
    .from('txns')
    .select(
      'id, amount, type, created_at, from:profiles!txns_from_id_fkey(username, full_name), to:profiles!txns_to_id_fkey(username, full_name), project:projects(title, slug)',
      { count: 'exact' }
    )
    .eq('token', 'USD')
  if (type) query = query.eq('type', type)
  if (search) {
    const term = likeTerm(search)
    // The people and projects that match; if hundreds do, the ones with the most karma.
    const [{ data: people }, { data: projects }] = await Promise.all([
      admin
        .from('profiles')
        .select('id')
        .or(`username.ilike.${term},full_name.ilike.${term}`)
        .order('karma', { ascending: false, nullsFirst: false })
        .limit(100)
        .throwOnError(),
      admin
        .from('projects')
        .select('id')
        .or(`title.ilike.${term},slug.ilike.${term}`)
        .order('karma', { ascending: false, nullsFirst: false })
        .limit(100)
        .throwOnError(),
    ])
    const personIds = (people ?? []).map((p) => p.id).join(',')
    const projectIds = (projects ?? []).map((p) => p.id).join(',')
    query = query.or(`from_id.in.(${personIds}),to_id.in.(${personIds}),project.in.(${projectIds})`)
  }
  const { data: txns, count } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1)
    .throwOnError()

  return (
    <>
      <PageHeader title="Transactions" count={count} description="All in USD." />
      <CreateTxn />
      <div className="mb-3 mt-6 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Search person or project" />
        <FilterSelect
          name="type"
          label="Type"
          options={[
            { value: '', label: 'All types' },
            ...TYPES.map((t) => ({ value: t, label: sentence(t) })),
          ]}
        />
      </div>
      {txns?.length ? (
        <Table>
          <thead>
            <tr>
              <Th>Date</Th>
              <Th>From</Th>
              <Th>To</Th>
              <Th right>Amount</Th>
              <Th>Type</Th>
              <Th>Project</Th>
            </tr>
          </thead>
          <tbody>
            {txns.map((txn) => (
              <Tr key={txn.id}>
                <Td className="text-gray-500">
                  <Day date={txn.created_at} />
                </Td>
                <Td className="max-w-[14rem] truncate">
                  <PersonLink username={txn.from?.username} name={txn.from?.full_name} />
                </Td>
                <Td className="max-w-[14rem] truncate">
                  <PersonLink username={txn.to?.username} name={txn.to?.full_name} />
                </Td>
                <Td right className="font-medium text-gray-900">
                  {dollars(txn.amount)}
                </Td>
                <Td className="whitespace-nowrap text-gray-500">
                  {txn.type && sentence(txn.type)}
                </Td>
                <Td className="max-w-[18rem] truncate" title={txn.project?.title}>
                  {txn.project && (
                    <Link
                      prefetch={false}
                      href={`/projects/${txn.project.slug}`}
                      className="hover:text-orange-600 hover:underline"
                    >
                      {txn.project.title}
                    </Link>
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty>No transaction matches. Try part of a name, a username or a project title.</Empty>
      )}
      <Pager
        path="/admin/transactions"
        params={{ q: search, type }}
        page={page}
        perPage={PER_PAGE}
        total={count ?? 0}
      />
    </>
  )
}

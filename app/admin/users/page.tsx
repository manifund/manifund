import { ArrowDownTrayIcon } from '@heroicons/react/20/solid'
import { requireAdmin } from '@/lib/require-admin'
import { listUsers, USERS_PER_PAGE } from '../data'
import { FilterSelect, SearchBox } from '../filters'
import { Empty, PageHeader, Pager } from '../ui'
import { pageParam } from '../utils'
import { UserTable } from './user-table'

export const metadata = { title: 'Users' }

export default async function UsersPage(props: {
  searchParams: Promise<{ q?: string; sort?: string; page?: string }>
}) {
  await requireAdmin() // before any admin-client read: the layout's check alone doesn't stop the page
  const { q, sort, page: pageText } = await props.searchParams
  const search = q?.trim() ?? ''
  const page = pageParam(pageText)
  const { rows, total, capped } = await listUsers({
    search,
    sort: sort === 'balance' ? 'balance' : 'newest',
    page,
  })

  return (
    <>
      <PageHeader
        title="Users"
        count={total}
        description="Enter a positive amount to record a deposit, or a negative one to record a payout. Click a balance to fill in a payout of all of it."
      >
        <a
          href="/admin/users/export"
          download
          className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <ArrowDownTrayIcon className="h-4 w-4 text-gray-400" />
          Export users.csv
        </a>
      </PageHeader>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Search email, username or name" />
        {!search && (
          <FilterSelect
            name="sort"
            label="Order"
            options={[
              { value: '', label: 'Newest first' },
              { value: 'balance', label: 'Highest balance' },
            ]}
          />
        )}
        {capped && (
          <span className="text-sm text-gray-500">
            Showing the first {rows.length}. Type more to narrow it down.
          </span>
        )}
      </div>
      {rows.length ? (
        <UserTable users={rows} />
      ) : (
        <Empty>No account matches “{search}”. Try part of the email or username.</Empty>
      )}
      <Pager
        path="/admin/users"
        params={{ sort }}
        page={page}
        perPage={USERS_PER_PAGE}
        total={total ?? 0}
      />
    </>
  )
}

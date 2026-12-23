import { createAdminClient } from '@/db/supabase-admin'
import { requireAdmin } from '@/lib/require-admin'
import { fetchAll, fetchUsdTxns } from '../../data'
import { csvValue, userBalances } from '../../utils'

// Every account with a login, as a CSV: built when it's downloaded, not on each visit to the page.
export async function GET() {
  await requireAdmin()
  const admin = createAdminClient()
  const [users, profiles, txns] = await Promise.all([
    fetchAll((from, to) =>
      admin
        .from('users')
        .select('id, email', { count: 'exact' })
        .order('id')
        .range(from, to)
        .throwOnError()
    ),
    fetchAll((from, to) =>
      admin
        .from('profiles')
        .select('id, username, full_name', { count: 'exact' })
        .order('id')
        .range(from, to)
        .throwOnError()
    ),
    fetchUsdTxns(),
  ])
  const profileOf = new Map(profiles.map((p) => [p.id, p]))
  const balances = userBalances(txns)
  const lines = users.map((user) => {
    const profile = profileOf.get(user.id ?? '')
    return [
      user.email,
      profile?.full_name,
      profile?.username,
      user.id,
      balances.get(user.id ?? '') ?? 0,
    ]
      .map(csvValue)
      .join(',')
  })
  return new Response(['email,name,username,id,balance', ...lines].join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="users.csv"',
      'Cache-Control': 'no-store',
    },
  })
}

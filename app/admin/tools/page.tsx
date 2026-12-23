import { createAdminClient } from '@/db/supabase-admin'
import { requireAdmin } from '@/lib/require-admin'
import { fetchAll } from '../data'
import { Donations } from '../donations'
import { RoundBidAmounts } from '../round-bid-amounts'
import { PageHeader } from '../ui'

export const metadata = { title: 'Tools' }

export default async function ToolsPage() {
  await requireAdmin() // before any admin-client read: the layout's check alone doesn't stop the page
  const admin = createAdminClient()
  const { data: charities } = await admin
    .from('profiles')
    .select('id, full_name, website')
    .eq('type', 'org')
    .order('full_name')
    .throwOnError()
  const ids = (charities ?? []).map((c) => c.id)
  // Only money given to these organizations outside any project (M13).
  const txns = await fetchAll((from, to) =>
    admin
      .from('txns')
      .select('to_id, amount, project, created_at', { count: 'exact' })
      .eq('token', 'USD')
      .in('to_id', ids)
      .is('project', null)
      .order('id')
      .range(from, to)
      .throwOnError()
  )

  return (
    <>
      <PageHeader title="Tools" />
      <div className="flex max-w-2xl flex-col gap-10">
        <Donations charities={charities ?? []} txns={txns} />
        <RoundBidAmounts />
      </div>
    </>
  )
}

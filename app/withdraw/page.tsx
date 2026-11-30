import { createServerSupabaseClient } from '@/db/supabase-server'
import { WithdrawalSteps } from './withdrawal-steps'
import { getProfileById, getUser } from '@/db/profile'
import { calculateCashBalance } from '@/utils/math'
import { stripe } from '@/utils/stripe'
import { getFullTxnsByUser } from '@/db/txn'
import { getBidsByUser } from '@/db/bid'
import AuthModal from '@/components/auth/AuthModal'
import { ReportOverdueNotice } from '@/components/report-overdue-notice'

export const revalidate = 60

export default async function WithdrawPage() {
  const supabase = await createServerSupabaseClient()
  const user = await getUser(supabase)
  if (!user) {
    return <AuthModal isOpen={true} />
  }
  const [profile, txns, bids] = await Promise.all([
    getProfileById(supabase, user.id),
    getFullTxnsByUser(supabase, user.id),
    getBidsByUser(supabase, user.id),
  ])
  if (!profile) {
    return null
  }
  const overdueNotice = await ReportOverdueNotice({ userId: user.id, action: 'withdraw funds' })
  if (overdueNotice) return overdueNotice
  const withdrawBalance = calculateCashBalance(txns, bids, user.id, profile.accreditation_status)
  const account = profile.stripe_connect_id
    ? await stripe.accounts.retrieve(profile.stripe_connect_id)
    : null

  const loginLink = account
    ? account.payouts_enabled && account.charges_enabled
      ? await stripe.accounts.createLoginLink(account.id)
      : await stripe.accountLinks.create({
          account: account.id,
          refresh_url: 'https://manifund.org',
          return_url: 'https://manifund.org',
          type: 'account_onboarding',
        })
    : null
  return (
    <div className="absolute left-0 top-0 z-30 h-screen w-full bg-gray-50">
      <WithdrawalSteps
        accountStatus={
          account
            ? account.charges_enabled && account.payouts_enabled
              ? 'complete'
              : 'incomplete'
            : 'nonexistent'
        }
        withdrawalMethod={account?.external_accounts?.data[0]}
        userId={user.id}
        withdrawBalance={withdrawBalance}
        loginUrl={loginLink?.url}
      />
    </div>
  )
}

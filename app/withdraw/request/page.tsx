import { createServerSupabaseClient } from '@/db/supabase-server'
import { getProfileById, getUser } from '@/db/profile'
import { getFullTxnsByUser } from '@/db/txn'
import { getBidsByUser } from '@/db/bid'
import { calculateCashBalance } from '@/utils/math'
import { getKnownPaymentMethod, getOpenWithdrawalRequest } from '@/db/withdrawal-request'
import AuthModal from '@/components/auth/AuthModal'
import { ReportOverdueNotice } from '@/components/report-overdue-notice'
import {
  type BankAccountSummary,
  getRecipient,
  hasMercuryKeys,
  type PaymentMethod,
  summarizeBankAccount,
} from '@/utils/mercury'
import { WithdrawRequestForm } from './withdraw-request-form'

export const dynamic = 'force-dynamic'

export default async function WithdrawRequestPage() {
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
  const openRequest = await getOpenWithdrawalRequest(supabase, user.id)
  const knownPaymentMethod = profile.mercury_recipient_id
    ? await getKnownPaymentMethod(supabase, user.id, profile.mercury_recipient_id)
    : null
  const saved =
    profile.mercury_recipient_id && !openRequest && withdrawBalance > 0
      ? await loadSavedAccount(profile.mercury_recipient_id, knownPaymentMethod)
      : null

  return (
    <WithdrawRequestForm
      withdrawBalance={withdrawBalance}
      openRequest={openRequest}
      hasRecipient={!!profile.mercury_recipient_id && !saved?.deleted}
      savedAccount={saved?.account ?? null}
      knownPaymentMethod={knownPaymentMethod}
    />
  )
}

// Never blocks withdrawing: if Mercury can't be reached, the form says it couldn't
// show the account and still offers a different one.
async function loadSavedAccount(
  recipientId: string,
  paymentMethod: PaymentMethod | null
): Promise<{ account: BankAccountSummary | null; deleted: boolean }> {
  if (!hasMercuryKeys()) return { account: null, deleted: false }
  try {
    const recipient = await getRecipient(recipientId, { signal: AbortSignal.timeout(5000) })
    return {
      account: summarizeBankAccount(recipient, paymentMethod),
      deleted: recipient.status === 'deleted',
    }
  } catch (e) {
    console.error('withdraw page: could not load recipient', recipientId, e)
    return { account: null, deleted: false }
  }
}

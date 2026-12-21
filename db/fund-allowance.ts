import { SupabaseClient } from '@supabase/supabase-js'
import { Database, Json } from '@/db/database.types'
import { Profile } from '@/db/profile'
import { getFundBalance, getGivingFunds, GivingFund, isFundAdmin } from '@/db/fund'
import { CC_CAP, CC_END, CC_FUND_USERNAME, isRoundOpen } from '@/utils/community-choice'

export { isRoundOpen }

// What a participant may give from a fund, and why (F13).
export type FundAllowance = Database['public']['Tables']['fund_allowances']['Row']
export type AllowanceReason = 'roles' | 'reviewer'

export async function getCommunityChoiceFund(supabase: SupabaseClient) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', CC_FUND_USERNAME)
    .eq('type', 'fund')
    .maybeSingle()
    .throwOnError()
  return data as Profile | null
}

export async function getAllowances(
  supabase: SupabaseClient,
  fundId: string,
  userId?: string
): Promise<FundAllowance[]> {
  let query = supabase.from('fund_allowances').select('*').eq('fund_id', fundId)
  if (userId) {
    query = query.eq('user_id', userId)
  }
  const { data } = await query.order('created_at').throwOnError()
  return (data ?? []) as FundAllowance[]
}

export type AllowanceSummary = {
  // unrevoked allowances
  total: number
  // the fund's donations this person directed
  given: number
  // the fund's pending offers this person directed
  pending: number
  remaining: number
}

// F14: remaining = unrevoked allowances − the fund's donations with your actor_id − its pending offers with your
// actor_id. A declined or withdrawn offer stops counting, so its money is yours to give again while the round is open.
export async function getRemainingAllowance(
  supabase: SupabaseClient,
  fundId: string,
  userId: string
): Promise<AllowanceSummary> {
  const [allowances, txns, bids] = await Promise.all([
    getAllowances(supabase, fundId, userId),
    supabase
      .from('txns')
      .select('amount')
      .eq('from_id', fundId)
      .eq('actor_id', userId)
      .eq('token', 'USD')
      .throwOnError(),
    supabase
      .from('bids')
      .select('amount')
      .eq('bidder', fundId)
      .eq('actor_id', userId)
      .eq('status', 'pending')
      .throwOnError(),
  ])
  const total = sum(allowances.filter((a) => !a.revoked_at).map((a) => a.amount))
  const given = sum((txns.data ?? []).map((t) => t.amount))
  const pending = sum((bids.data ?? []).map((b) => b.amount))
  return { total, given, pending, remaining: Math.max(0, total - given - pending) }
}

// The Community Choice fund, if this person holds an allowance in it, with what they and it have left.
export type AllowanceFund = {
  fund: Profile
  allowance: AllowanceSummary
  fundBalance: number
  open: boolean
}

export async function getAllowanceFund(
  supabase: SupabaseClient,
  userId: string
): Promise<AllowanceFund | null> {
  const fund = await getCommunityChoiceFund(supabase)
  if (!fund) {
    return null
  }
  const allowance = await getRemainingAllowance(supabase, fund.id, userId)
  if (allowance.total <= 0) {
    return null
  }
  return {
    fund,
    allowance,
    fundBalance: await getFundBalance(supabase, fund),
    open: isRoundOpen(),
  }
}

export type ClaimResult =
  { ok: true; allowance: FundAllowance } | { ok: false; error: 'already_claimed' | 'cap_reached' }

// Inserts an allowance if it fits under the round's cap (F15); the check and insert are one transaction
// (claim_fund_allowance), so simultaneous claims can't overshoot. Needs the service-role client.
export async function claimAllowance(
  admin: SupabaseClient<Database>,
  args: {
    fundId: string
    userId: string
    amount: number
    reason: AllowanceReason
    details: Json
  }
): Promise<ClaimResult> {
  const { data, error } = await admin.rpc('claim_fund_allowance', {
    p_fund_id: args.fundId,
    p_user_id: args.userId,
    p_amount: args.amount,
    p_reason: args.reason,
    p_details: args.details,
    p_cap: CC_CAP,
  })
  if (error) {
    if (error.message.includes('already claimed')) {
      return { ok: false, error: 'already_claimed' }
    }
    if (error.message.includes('cap reached')) {
      return { ok: false, error: 'cap_reached' }
    }
    throw error
  }
  return { ok: true, allowance: data as FundAllowance }
}

export type UpdateResult =
  | { ok: true; allowance: FundAllowance }
  | { ok: false; error: 'not_claimed' | 'revoked' | 'cap_reached' }

// Changes an unrevoked allowance's amount and details (F26). A raise is checked against the round's cap under the
// same lock as claims (update_fund_allowance), and the previous amount and details go into details.edits.
export async function updateAllowance(
  admin: SupabaseClient<Database>,
  args: {
    fundId: string
    userId: string
    amount: number
    reason: AllowanceReason
    details: Json
  }
): Promise<UpdateResult> {
  const { data, error } = await admin.rpc('update_fund_allowance', {
    p_fund_id: args.fundId,
    p_user_id: args.userId,
    p_reason: args.reason,
    p_amount: args.amount,
    p_details: args.details,
    p_cap: CC_CAP,
  })
  if (error) {
    if (error.message.includes('not claimed')) return { ok: false, error: 'not_claimed' }
    if (error.message.includes('revoked')) return { ok: false, error: 'revoked' }
    if (error.message.includes('cap reached')) return { ok: false, error: 'cap_reached' }
    throw error
  }
  return { ok: true, allowance: data as FundAllowance }
}

// Total of unrevoked allowances in the fund, for the round page and the cap.
export async function getClaimedTotal(supabase: SupabaseClient, fundId: string) {
  const allowances = await getAllowances(supabase, fundId)
  return sum(allowances.filter((a) => !a.revoked_at).map((a) => a.amount))
}

// Who may give as a fund (F2, F14): its admins without a limit, and Community Choice allowance holders up to what
// they have left, only to projects, only while the round is open.
export type FundGiver =
  { kind: 'admin' } | { kind: 'allowance'; allowance: AllowanceSummary; open: boolean } | null

export async function getFundGiver(
  supabase: SupabaseClient,
  fundId: string,
  userId: string
): Promise<FundGiver> {
  if (await isFundAdmin(supabase, fundId, userId)) {
    return { kind: 'admin' }
  }
  const allowance = await getRemainingAllowance(supabase, fundId, userId)
  if (allowance.total <= 0) {
    return null
  }
  return { kind: 'allowance', allowance, open: isRoundOpen() }
}

// The refusal for an allowance holder's gift as the fund, or null when it's allowed (F14).
export function allowanceGiftError(
  giver: Extract<FundGiver, { kind: 'allowance' }>,
  amount: number,
  toProject: boolean
) {
  if (!toProject) {
    return 'Community Choice money can only go to a project.'
  }
  if (!giver.open) {
    return 'Community Choice giving has closed.'
  }
  if (amount > giver.allowance.remaining + 0.005) {
    return `You have $${giver.allowance.remaining.toLocaleString('en-US')} of Community Choice money left to give.`
  }
  return null
}

// Funds the viewer can give as in the donate box: those they administer (F2), plus Community Choice when they hold
// an allowance there (F14), listed first so the box starts on it. Once the round closes, nobody is offered
// Community Choice, its admins included (F18).
export async function getDonateBoxFunds(
  supabase: SupabaseClient,
  userId: string
): Promise<GivingFund[]> {
  if (!isRoundOpen()) {
    const funds = await getGivingFunds(supabase, userId)
    return funds.filter((g) => g.fund.username !== CC_FUND_USERNAME)
  }
  const [adminFunds, cc] = await Promise.all([
    getGivingFunds(supabase, userId),
    getAllowanceFund(supabase, userId),
  ])
  if (!cc || adminFunds.some((g) => g.fund.id === cc.fund.id)) {
    return adminFunds
  }
  const ccFund: GivingFund = {
    fund: cc.fund,
    balance: cc.open ? Math.min(cc.allowance.remaining, cc.fundBalance) : 0,
    allowance: {
      remaining: cc.allowance.remaining,
      total: cc.allowance.total,
      open: cc.open,
      closesAt: CC_END.toISOString(),
    },
  }
  return [ccFund, ...adminFunds]
}

function sum(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0)
}

// F42: the reason an admin gave when revoking an allowance, shown to its holder ('' when none was given).
export function revokeReason(allowance: Pick<FundAllowance, 'details'>) {
  const details = allowance.details as { revoke_reason?: unknown } | null
  return typeof details?.revoke_reason === 'string' ? details.revoke_reason : ''
}

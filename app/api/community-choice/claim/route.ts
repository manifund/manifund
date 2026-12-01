import { NextResponse } from 'next/server'
import { getSignedInProfile } from '@/lib/comments/auth'
import { createAdminClient } from '@/db/supabase-admin'
import { claimAllowance, getCommunityChoiceFund } from '@/db/fund-allowance'
import { firstDay, lastDay } from '@/app/edit-profile/roles/round-dates'
import {
  CC_START,
  CC_WAITLIST_URL,
  CcClaim,
  claimAmount,
  claimedRoleKeys,
  isRoundOpen,
} from '@/utils/community-choice'

export const runtime = 'nodejs'

// The roles that ask for a line about them.
const DETAIL_KEYS = ['organizer', 'scholar', 'volunteer', 'worker', 'senior'] as const
const MAX_DETAIL_LENGTH = 500

export type ClaimErrorCode =
  | 'signed_out'
  | 'invalid'
  | 'round_closed'
  | 'already_claimed'
  | 'cap_reached'
  | 'no_fund'

function fail(status: number, code: ClaimErrorCode, error: string, extra?: object) {
  return NextResponse.json({ error, code, ...extra }, { status })
}

// Reads { donor: boolean, organizer..senior: string | null }. A detail role is ticked when it's a string, which must
// say something (F21).
function parseClaim(body: unknown): { claim: CcClaim } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Send your answers as JSON.' }
  const raw = body as Record<string, unknown>
  if (raw.donor !== undefined && typeof raw.donor !== 'boolean') {
    return { error: 'donor must be true or false.' }
  }
  const claim: CcClaim = { donor: raw.donor === true }
  for (const key of DETAIL_KEYS) {
    const value = raw[key]
    if (value === undefined || value === null) {
      claim[key] = null
      continue
    }
    if (typeof value !== 'string') return { error: `${key} must be text.` }
    const trimmed = value.trim()
    if (!trimmed) return { error: `Say a line about ${key}, or untick it.` }
    if (trimmed.length > MAX_DETAIL_LENGTH) {
      return { error: `Keep ${key} under ${MAX_DETAIL_LENGTH} characters.` }
    }
    claim[key] = trimmed
  }
  return { claim }
}

// POST /api/community-choice/claim: claim your Community Choice allowance for your roles (F20–F24).
export async function POST(request: Request) {
  const me = await getSignedInProfile()
  if (!me) return fail(401, 'signed_out', 'Sign in to claim.')

  const parsed = parseClaim(await request.json().catch(() => undefined))
  if ('error' in parsed) return fail(400, 'invalid', parsed.error)
  const { claim } = parsed

  // F22: claims only while the round is open.
  if (!isRoundOpen()) {
    const message =
      new Date() < CC_START
        ? `Community Choice opens on ${firstDay()}.`
        : `Community Choice closed at the end of ${lastDay()}, anywhere on Earth.`
    return fail(403, 'round_closed', message)
  }

  const admin = createAdminClient()
  const fund = await getCommunityChoiceFund(admin)
  if (!fund) {
    return fail(
      503,
      'no_fund',
      "Community Choice isn't set up yet. Try again later, or email hi@manifund.org."
    )
  }

  // F21: the amount comes from the roles and the account's age, worked out here; the client's total is display only.
  const accountCreatedAt = new Date(me.created_at)
  const keys = claimedRoleKeys(claim, accountCreatedAt)
  const amount = claimAmount(keys)
  const insider = keys.includes('insider')

  // F20 (one claim per person) and F23 (the cap) are checked inside claim_fund_allowance.
  const result = await claimAllowance(admin, {
    fundId: fund.id,
    userId: me.id,
    amount,
    reason: 'roles',
    details: { roles: keys, answers: { ...claim, insider } },
  })
  if (!result.ok) {
    if (result.error === 'already_claimed') {
      return fail(409, 'already_claimed', "You've already claimed your allowance.")
    }
    return fail(409, 'cap_reached', 'The round is full.', { waitlistUrl: CC_WAITLIST_URL })
  }

  // F24: profile_roles stays the person's record of their roles, overwriting any 2024 answers (kept in
  // profile_roles_2024).
  const { error } = await admin.from('profile_roles').upsert({
    id: me.id,
    donor: !!claim.donor,
    organizer: claim.organizer ?? null,
    scholar: claim.scholar ?? null,
    volunteer: claim.volunteer ?? null,
    worker: claim.worker ?? null,
    senior: claim.senior ?? null,
    insider,
  })
  if (error) {
    // The allowance is what counts for giving; don't fail the claim over the profile record.
    console.error('community-choice claim: profile_roles upsert failed', me.id, error)
  }

  return NextResponse.json({ ok: true, amount, roles: keys })
}

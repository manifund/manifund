import { createAdminClient, getUserAndClient } from '@/db/edge'
import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/utils/stripe'

async function handler(req: NextRequest) {
  const { user } = await getUserAndClient(req)
  if (!user) {
    return new Response(null, { status: 500 })
  }
  const account = await stripe.accounts.create({
    type: 'express',
    email: user.email,
  })
  // Payout accounts are set by the server only
  await createAdminClient()
    .from('profiles')
    .update({ stripe_connect_id: account.id })
    .eq('id', user.id)
    .throwOnError()
  const accountLink = await stripe.accountLinks.create({
    account: account.id,
    refresh_url: 'https://manifund.org/withdraw',
    return_url: 'https://manifund.org/withdraw',
    type: 'account_onboarding',
  })
  if (!accountLink) {
    console.log('no account link')
    return new Response(null, { status: 500 })
  }
  return NextResponse.json({ url: accountLink.url })
}

export { handler as POST }

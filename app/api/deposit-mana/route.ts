import { createAdminClient, getUserAndClient } from '@/db/edge'
import { NextRequest, NextResponse } from 'next/server'

// Manifold user ID for hi@manifund.org
const MANAGRAM_DEST_ID = 'pyBueUg9y3hrDIUtrus5uAkPHCr1'

export type DepositManaProps = {
  manifoldApiKey: string
  manaToDeposit: number
}
async function handler(req: NextRequest) {
  const { manifoldApiKey, manaToDeposit } = (await req.json()) as DepositManaProps
  const { supabase, user } = await getUserAndClient(req)
  if (!user) {
    return NextResponse.json({ error: 'no user' }, { status: 400 })
  }
  // 1. Make the managram
  const response = await fetch('https://manifold.markets/api/v0/managram', {
    method: 'POST',
    headers: {
      Authorization: `Key ${manifoldApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      toIds: [MANAGRAM_DEST_ID], // This expects an array of IDs
      amount: manaToDeposit,
      message: `mana => Manifund for user id ${user.id}`,
    }),
  })
  // If the managram fails, return an error
  if (!response.ok) {
    const errorJson = await response.json()
    return NextResponse.json(
      { error: `Mana transfer failed: ${errorJson.message}` },
      { status: 400 }
    )
  }

  // 2. If successful, create a txn adding that much money to the user's account
  const supabaseAdmin = createAdminClient()
  await supabaseAdmin
    .from('txns')
    .insert({
      from_id: process.env.NEXT_PUBLIC_PROD_BANK_ID ?? '',
      to_id: user.id,
      amount: manaToDeposit / 1000,
      token: 'USD',
      project: null,
      type: 'mana deposit',
    })
    .throwOnError()

  return NextResponse.json({ message: 'Mana deposited' })
}

export { handler as POST }

import { VerifyInvestorProps } from '@/app/admin/verify-investor'
import { isAdmin } from '@/db/profile'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, getUserAndClient } from '@/db/edge'

async function handler(req: NextRequest) {
  const { supabase: supabaseEdge, user } = await getUserAndClient(req)
  if (!user || !isAdmin(user)) return new Response(null, { status: 500 })

  const { userId, accredited } = (await req.json()) as VerifyInvestorProps

  const supabaseAdmin = createAdminClient()
  // Create a new txn paying this user
  const { data: txn, error } = await supabaseAdmin
    .from('profiles')
    .update({ accreditation_status: accredited })
    .eq('id', userId)
  if (error) {
    console.log(error)
  }

  return NextResponse.json({ txn, error })
}

export { handler as POST }

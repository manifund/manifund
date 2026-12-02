import { NextRequest, NextResponse } from 'next/server'
import { getUserAndClient } from '@/db/edge'

async function handler(req: NextRequest) {
  const { projectId } = (await req.json()) as { projectId: string }
  const { supabase, user } = await getUserAndClient(req)
  if (!user) return new Response(null, { status: 500 })
  const { error } = await supabase.rpc('toggle_follow', {
    project_id: projectId,
    follower_id: user.id,
  })
  if (error) {
    console.error(error)
    return new Response(null, { status: 500 })
  }
  return NextResponse.json('success')
}

export { handler as POST }

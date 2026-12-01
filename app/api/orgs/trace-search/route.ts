import { NextResponse } from 'next/server'
import { createAdminClient } from '@/db/supabase-admin'
import { searchTraceOrgs } from '@/lib/org-requests'

export const runtime = 'nodejs'

// GET /api/orgs/trace-search?q=: orgs in Trace matching a directory search that found nothing (O21). Trace's data
// is public, so anyone can search.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q') ?? ''
  const suggestions = await searchTraceOrgs(createAdminClient(), q.slice(0, 100))
  return NextResponse.json({ suggestions })
}

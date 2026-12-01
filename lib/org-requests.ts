import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

// O21: orgs Trace knows that aren't on /orgs yet, offered when a search finds nothing in the directory.
export type TraceSuggestion = {
  slug: string
  name: string
  website: string | null
  received: number // all-time USD Trace has for it as a recipient
}

const SUGGESTION_TYPES = ['organization', 'fund']
const MAX_SUGGESTIONS = 6

// Trace orgs (not individuals) whose name contains `q`, most funded first, leaving out any that already has an
// org page here (hidden ones too: they're left out on purpose).
export async function searchTraceOrgs(
  admin: SupabaseClient,
  q: string
): Promise<TraceSuggestion[]> {
  const term = q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)
  if (term.length < 2) return []
  const trace = admin.schema('trace' as never) as unknown as SupabaseClient
  const [{ data: matches }, { data: listed }] = await Promise.all([
    trace
      .from('orgs')
      .select('id, slug, name, website')
      .in('org_type', SUGGESTION_TYPES)
      .ilike('name', `%${term}%`)
      .limit(50)
      .throwOnError(),
    admin.from('orgs').select('trace_slug').not('trace_slug', 'is', null).throwOnError(),
  ])
  const listedSlugs = new Set((listed ?? []).map((org) => org.trace_slug as string))
  const candidates = (matches ?? []).filter((org) => !listedSlugs.has(org.slug as string))
  if (candidates.length === 0) return []
  const { data: grants } = await trace
    .from('grants')
    .select('recipient_org_id, amount_usd')
    .in(
      'recipient_org_id',
      candidates.map((org) => org.id as string)
    )
    .throwOnError()
  const received = new Map<string, number>()
  for (const grant of grants ?? []) {
    const id = grant.recipient_org_id as string
    received.set(id, (received.get(id) ?? 0) + Number(grant.amount_usd ?? 0))
  }
  return candidates
    .map((org) => ({
      slug: org.slug as string,
      name: org.name as string,
      website: (org.website as string | null) ?? null,
      received: received.get(org.id as string) ?? 0,
    }))
    .sort((a, b) => b.received - a.received || a.name.localeCompare(b.name))
    .slice(0, MAX_SUGGESTIONS)
}

export async function getTraceOrg(admin: SupabaseClient, slug: string) {
  const trace = admin.schema('trace' as never) as unknown as SupabaseClient
  const { data } = await trace
    .from('orgs')
    .select('slug, name, website, org_type')
    .eq('slug', slug)
    .maybeSingle()
    .throwOnError()
  return data as { slug: string; name: string; website: string | null; org_type: string } | null
}

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, format } from 'date-fns'
import type { Org } from '@/db/org'
import { TOTAL_SHARES } from '@/db/project'
import { invalidateProjectsCache } from '@/db/project-cached'
import { addHttpToUrl } from '@/utils/formatting'
import { giveCreatorShares } from '@/utils/upsert-project'
import {
  PLACEHOLDER_FUNDING_GOAL,
  PLACEHOLDER_MIN_FUNDING,
  PLACEHOLDER_OPEN_DAYS,
  UNCLAIMED_AVATAR,
  UNCLAIMED_NAME,
  UNCLAIMED_USERNAME,
  placeholderSlug,
} from '@/utils/org-pledge'

// The shared profile that owns every unclaimed placeholder project. Nobody signs in as it: it has no auth user,
// like a project's AMM profile. Created the first time it's needed.
async function getUnclaimedProfileId(admin: SupabaseClient) {
  const find = () =>
    admin
      .from('profiles')
      .select('id')
      .eq('username', UNCLAIMED_USERNAME)
      .maybeSingle()
      .throwOnError()
  const { data: existing } = await find()
  if (existing) return existing.id as string
  // Two first pledges at once: the loser's insert hits the unique username and reads the winner's row.
  await admin.from('profiles').insert({
    username: UNCLAIMED_USERNAME,
    full_name: UNCLAIMED_NAME,
    avatar_url: UNCLAIMED_AVATAR,
    type: 'org',
  })
  const { data } = await find()
  if (!data) throw new Error('could not create the unclaimed-orgs profile')
  return data.id as string
}

// A link to the org's website, then its own "about" from its org page, or its summary. The project page puts a
// notice before it saying what the page is (O19).
function placeholderDescription(org: Org) {
  const about = (org.about as { content?: unknown[] } | null)?.content ?? []
  const summary = org.summary
    ? [{ type: 'paragraph', content: [{ type: 'text', text: org.summary }] }]
    : []
  const website = org.website
    ? [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Website: ' },
            {
              type: 'text',
              text: org.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
              marks: [{ type: 'link', attrs: { href: addHttpToUrl(org.website) } }],
            },
          ],
        },
      ]
    : []
  return { type: 'doc', content: [...website, ...(about.length > 0 ? about : summary)] }
}

// O18: the org's open placeholder project, created on the first pledge. One per org: its slug is fixed, so a
// second pledge racing the first finds the first's project instead of making another.
export async function getOrCreatePlaceholderProject(admin: SupabaseClient, org: Org) {
  const slug = placeholderSlug(org.slug)
  const find = () =>
    admin.from('projects').select('id, slug, stage').eq('slug', slug).maybeSingle().throwOnError()
  const { data: existing } = await find()
  if (existing) return existing
  const creator = await getUnclaimedProfileId(admin)
  const { error } = await admin.from('projects').insert({
    title: org.name,
    blurb: org.summary,
    description: placeholderDescription(org),
    min_funding: PLACEHOLDER_MIN_FUNDING,
    funding_goal: PLACEHOLDER_FUNDING_GOAL,
    founder_shares: TOTAL_SHARES,
    creator,
    slug,
    round: 'Independent',
    auction_close: format(addDays(new Date(), PLACEHOLDER_OPEN_DAYS), 'yyyy-MM-dd'),
    stage: 'proposal',
    type: 'grant',
    location_description: org.city,
    approved: null,
    signed_agreement: false,
    lobbying: false,
  })
  // 23505: someone else's pledge created it first
  if (error && error.code !== '23505') throw error
  const { data: project } = await find()
  if (!project) throw new Error(`could not create the placeholder for ${org.slug}`)
  if (!error) {
    // As for any new project: the creator holds its shares (moved to whoever claims it, O20).
    await giveCreatorShares(admin, project.id, creator)
    invalidateProjectsCache()
  }
  await admin
    .from('org_projects')
    .upsert({ project_id: project.id, org_id: org.id }, { onConflict: 'project_id' })
    .throwOnError()
  return project
}

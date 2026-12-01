import { NextResponse } from 'next/server'
import { getSignedInProfile } from '@/lib/comments/auth'
import { createAdminClient } from '@/db/supabase-admin'
import { getOrgBySlug, getOrgProjects } from '@/db/org'
import { isHeld, HELD_MESSAGE } from '@/lib/account-holds'
import { getOrCreatePlaceholderProject } from '@/lib/org-pledge'
import { canPledge, isPlaceholder, NO_PLEDGES } from '@/utils/org-pledge'

export const runtime = 'nodejs'

// POST /api/orgs/<slug>/placeholder: the project a pledge to this org goes to, created on the first pledge
// (O18). The pledge itself is then an ordinary offer through /api/place-bid, with all its checks.
export async function POST(_request: Request, props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const me = await getSignedInProfile()
  if (!me) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  if (await isHeld(me.id)) return NextResponse.json({ error: HELD_MESSAGE }, { status: 403 })
  const admin = createAdminClient()
  const org = await getOrgBySlug(admin, slug)
  if (!org) return NextResponse.json({ error: 'no such org' }, { status: 404 })
  if (!canPledge(org)) {
    return NextResponse.json(
      { error: NO_PLEDGES[org.slug] ?? `${org.name} isn't taking pledges on Manifund.` },
      { status: 403 }
    )
  }
  // O17: only for an org with no fundraiser of its own open; donations go there instead (O2).
  const projects = await getOrgProjects(admin, org.id)
  const ownOpen = projects.find(
    (project) =>
      (project.stage === 'proposal' || project.stage === 'active') && !isPlaceholder(project)
  )
  if (ownOpen) {
    return NextResponse.json(
      { error: `${org.name} has its own fundraiser on Manifund; give there.` },
      { status: 409 }
    )
  }
  const project = await getOrCreatePlaceholderProject(admin, org)
  if (project.stage !== 'proposal') {
    return NextResponse.json(
      { error: `${org.name}'s pledge page isn't taking pledges right now.` },
      { status: 409 }
    )
  }
  return NextResponse.json({ projectId: project.id })
}

import { HELD_MESSAGE, isHeld } from '@/lib/account-hold-status'
import { onProjectPublished } from '@/lib/follows'
import { updateProject, getProjectById } from '@/db/project'
import { invalidateProjectsCache } from '@/db/project-cached'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, getUserAndClient } from '@/db/edge'
import { createUpdateFromParams, ProjectParams } from '@/utils/upsert-project'
import { getOpenPrize } from '@/db/cause'
import { getProposalValuation, getMinIncludingAmm } from '@/utils/math'
import { programStartsActive, seedAmm } from '@/utils/activate-project'
import { insertBid } from '@/db/bid'
import { triggerProjectScoring } from '@/app/utils/trigger-scoring'
import { hasOverdueReport, REPORT_OVERDUE_MESSAGE } from '@/lib/update-accountability'

export const config = {
  runtime: 'edge',
  regions: ['sfo1'],
}

export default async function handler(req: NextRequest) {
  const { projectParams, projectId } = (await req.json()) as {
    projectParams: ProjectParams
    projectId: string
  }
  const { supabase, user } = await getUserAndClient(req)
  if (!user) return NextResponse.error()
  if (await isHeld(user.id)) return NextResponse.json({ error: HELD_MESSAGE }, { status: 403 })
  // P30: no new projects while one of theirs has an overdue progress report.
  if (await hasOverdueReport(user.id)) {
    return NextResponse.json({ error: REPORT_OVERDUE_MESSAGE }, { status: 403 })
  }
  const existingProject = await getProjectById(supabase, projectId)
  if (existingProject.creator !== user.id) {
    return NextResponse.json({ error: 'Not your project' }, { status: 403 })
  }
  if (existingProject.stage !== 'draft') {
    return NextResponse.json({ error: 'Only draft projects can be published' }, { status: 400 })
  }
  const requestedPrize = projectParams.selectedPrize
  const selectedPrize = requestedPrize ? await getOpenPrize(supabase, requestedPrize.slug) : null
  if (requestedPrize && !selectedPrize) {
    return NextResponse.json({ error: 'This program is not open' }, { status: 400 })
  }
  projectParams.selectedPrize = selectedPrize ?? null
  const type = !!selectedPrize ? 'cert' : 'grant'
  // Like create-project: a project starts active only in an open certificate program without a proposal
  // phase, as stored in the database. Only the server moves a project to active.
  const startingStage = programStartsActive(selectedPrize ?? undefined) ? 'active' : 'proposal'
  const projectUpdate = createUpdateFromParams(projectParams)
  await updateProject(supabase, projectId, {
    ...projectUpdate,
    stage: 'proposal',
  })
  if (startingStage === 'active') {
    await createAdminClient()
      .from('projects')
      .update({ stage: 'active' })
      .eq('id', projectId)
      .throwOnError()
  }
  const updatedProject = await getProjectById(supabase, projectId)
  if (type === 'cert' && selectedPrize) {
    const certParams = selectedPrize.cert_params
    if (certParams?.proposalPhase) {
      await insertBid(supabase, {
        project: projectId,
        bidder: user.id,
        amount: getMinIncludingAmm(updatedProject),
        valuation: getProposalValuation(updatedProject),
        type: startingStage === 'proposal' ? 'assurance sell' : 'sell',
      })
    } else if (certParams?.ammDollars && updatedProject.amm_shares) {
      const supabaseAdmin = createAdminClient()
      const { error } = await supabaseAdmin.from('txns').insert({
        from_id: process.env.NEXT_PUBLIC_PROD_BANK_ID,
        to_id: user.id,
        amount: certParams.ammDollars,
        token: 'USD',
        project: projectId,
        type: 'project donation',
      })
      if (error) {
        console.error(error)
        throw error
      }
      await seedAmm(updatedProject, supabaseAdmin, certParams.ammDollars)
    }
  }

  invalidateProjectsCache()
  await triggerProjectScoring(projectId)
  // followers of the creator and matching saved searches (F3, F6; never throws)
  await onProjectPublished(projectId)

  return NextResponse.json('success')
}

import { NextRequest, NextResponse } from 'next/server'
import { getUserAndClient } from '@/db/edge'
import { ConfidenceMap, TierObj, TrustObj } from '@/app/evals-form/evals-form'

type EvalsProps = {
  tiers: TierObj[]
  confidenceMap: ConfidenceMap
  trustList: TrustObj[]
}
async function handler(req: NextRequest) {
  const { tiers, confidenceMap, trustList } = (await req.json()) as EvalsProps
  const { supabase, user } = await getUserAndClient(req)
  if (!user) {
    return new Response(null, { status: 500 })
  }
  const evalsToUpsert = tiers
    .filter((tier) => tier.id !== 'unsorted')
    .flatMap((tier) => {
      return tier.projects.map((project) => {
        return {
          project_id: project.id,
          evaluator_id: user.id,
          score: parseInt(tier.id),
          confidence: confidenceMap[project.id],
        }
      })
    })
  const { error: evalsUpsertError } = await supabase
    .from('project_evals')
    .upsert(evalsToUpsert, {
      onConflict: 'project_id, evaluator_id',
      ignoreDuplicates: false,
    })
    .select()
  if (evalsUpsertError) {
    console.error(evalsUpsertError)
    return new Response(null, { status: 500 })
  }
  const projectIdsToDelete =
    tiers.find((tier) => tier.id === 'unsorted')?.projects.map((project) => project.id) ?? []
  const { error: evalsDeleteError } = await supabase
    .from('project_evals')
    .delete()
    .in('project_id', projectIdsToDelete)
    .throwOnError()
  if (evalsDeleteError) {
    console.error(evalsDeleteError)
    return new Response(null, { status: 500 })
  }
  const trustToUpsert = trustList
    .filter((trust) => trust.profileId !== null)
    .map((trust) => {
      return {
        truster_id: user.id,
        trusted_id: trust.profileId as string,
        weight: trust.trust,
      }
    })
  const { error: trustUpsertError } = await supabase
    .from('profile_trust')
    .upsert(trustToUpsert, {
      onConflict: 'trusted_id, truster_id',
      ignoreDuplicates: false,
    })
    .select()
  if (trustUpsertError) {
    console.error(trustUpsertError)
    return new Response(null, { status: 500 })
  }
  const { error: trustDeleteError } = await supabase
    .from('profile_trust')
    .delete()
    .not('trusted_id', 'in', `(${trustList.map((trust) => trust.profileId).toString()})`)
    .eq('truster_id', user.id)
  if (trustDeleteError) {
    console.error(trustDeleteError)
    return new Response(null, { status: 500 })
  }
  return NextResponse.json('success')
}

export { handler as POST }

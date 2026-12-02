import { getProjectAndBidsById, getProjectById } from '@/db/project'
import { onDonation } from '@/lib/follows'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, getUserAndClient } from '@/db/edge'
import { getProfileById } from '@/db/profile'
import { getTxnAndProjectsByUser, getTxnsByProject } from '@/db/txn'
import { getPendingBidsByUser } from '@/db/bid'
import { calculateCharityBalance, getAmountRaised } from '@/utils/math'
import { donationLimitError, fundingLeft } from '@/utils/donation-limits'
import { TEMPLATE_IDS } from '@/utils/email'
import { notify, templateEmail } from '@/lib/notifications/notify'
import { getURL } from '@/utils/constants'
import { isAdmin } from '@/db/profile'
import { allowanceGiftError, getFundGiver } from '@/db/fund-allowance'
import { notifyFundAdmins } from '@/lib/notifications/fund-donation'

// May add optional project field for regrantors later
type MoneyTransferProps = {
  fromId: string
  toId: string
  amount: number
  projectId?: string
}

async function handler(req: NextRequest) {
  const { fromId, toId, amount, projectId } = (await req.json()) as MoneyTransferProps
  const { supabase, user } = await getUserAndClient(req)
  if (!user) {
    return new Response(null, { status: 500 })
  }
  // Yourself, a fund you administer (F2) or hold a Community Choice allowance in (F14), or anyone for site admins.
  const giver = user.id === fromId ? null : await getFundGiver(supabase, fromId, user.id)
  if (user.id !== fromId && !isAdmin(user) && !giver) {
    return new Response(null, { status: 500 })
  }
  // F14: allowance holders give only to projects, only while the round is open, only what they have left.
  // A site admin who also holds an allowance is held to it too when giving as the fund.
  if (giver?.kind === 'allowance') {
    const allowanceError = allowanceGiftError(giver, amount, !!projectId)
    if (allowanceError) {
      return new Response(allowanceError, { status: 400 })
    }
  }
  const profile = await getProfileById(supabase, fromId)
  if (!profile) {
    return new Response(null, { status: 500 })
  }
  const donor = await getProfileById(supabase, fromId)
  if (!donor) {
    return new Response(null, { status: 500 })
  }
  const txns = await getTxnAndProjectsByUser(supabase, fromId)
  const bids = await getPendingBidsByUser(supabase, fromId)
  const userSpendableFunds = calculateCharityBalance(
    txns,
    bids,
    fromId,
    profile?.accreditation_status
  )
  if (!Number.isFinite(amount) || amount <= 0 || userSpendableFunds < amount) {
    console.error('not enough funds')
    return new Response(null, { status: 500 })
  }
  // A person's donation to a grant project: the donate box's limits ($10 minimum, nothing past the funding goal).
  // Admins' manual transfers (admin page, "Create txn") are corrections and skip them.
  if (projectId && (!isAdmin(user) || giver?.kind === 'allowance')) {
    const [project, projectTxns] = await Promise.all([
      getProjectAndBidsById(supabase, projectId),
      getTxnsByProject(supabase, projectId),
    ])
    // A person's project donation goes to the project's creator
    if (!project || project.creator !== toId) {
      return new Response('Recipient must be the project creator', { status: 400 })
    }
    // Donations go to active projects; offers on a proposal go through place-bid.
    if (project.stage !== 'active') {
      return new Response('This project is not accepting donations right now', { status: 400 })
    }
    // P30: no donations while the project's progress report is overdue.
    if (project.report_overdue_at) {
      return new Response(
        'This project has an overdue progress update, so it is not accepting donations right now.',
        { status: 403 }
      )
    }
    if (project?.type === 'grant') {
      const raised = getAmountRaised(project, project.bids, projectTxns)
      const limitError = donationLimitError(amount, fundingLeft(project.funding_goal, raised))
      if (limitError) {
        return new Response(limitError, { status: 400 })
      }
    }
  }
  const supabaseAdmin = createAdminClient()
  const { data: txn, error } = await supabaseAdmin
    .from('txns')
    .insert({
      from_id: fromId,
      to_id: toId,
      amount: amount,
      token: 'USD',
      project: projectId ?? null,
      type: projectId ? 'project donation' : 'profile donation',
      // who directed a fund's gift (F16)
      actor_id: donor.type === 'fund' ? user.id : null,
    })
    .select('id')
    .single()
  if (error) {
    console.error(error)
    return new Response(null, { status: 500 })
  }
  // F16: a fund's gift names the person who directed it, e.g. "Alice via Community Choice"
  const actor = donor.type === 'fund' ? await getProfileById(supabaseAdmin, user.id) : null
  const donorName = actor
    ? `${actor.full_name || actor.username} via ${donor.full_name}`
    : donor.full_name
  if (projectId) {
    const project = await getProjectById(supabaseAdmin, projectId)
    const postmarkVars = {
      amount: amount,
      donorName,
      projectTitle: project.title,
      projectUrl: `https://manifund.org/projects/${project.slug}`,
    }
    await notify({
      to: toId,
      reason: 'donation_to_your_project',
      actorId: donor.id,
      projectId,
      txnId: txn?.id,
      amount,
      email: templateEmail(TEMPLATE_IDS.PROJECT_DONATION, postmarkVars, toId),
    })
    // people who follow the donor (F4; never throws)
    // A fund's gift reaches the followers of the person who directed it
    await onDonation({
      donorId: actor?.id ?? donor.id,
      projectId,
      amount,
      txnId: txn?.id,
      via: actor ? donor.full_name : undefined,
    })
    const { error } = await supabase.rpc('follow_project', {
      project_id: projectId,
      // A fund can't follow under RLS; the admin giving from it does.
      follower_id: donor.type === 'fund' ? user.id : donor.id,
    })
    if (error) {
      console.error(error)
      return new Response(null, { status: 500 })
    }
  } else {
    const regranterProfile = await getProfileById(supabaseAdmin, toId)
    if (!regranterProfile) {
      return new Response(null, { status: 500 })
    } else if (regranterProfile.type === 'individual') {
      const postmarkVars = {
        amount: amount,
        donorName: donor.full_name,
        profileUrl: `${getURL()}/${regranterProfile.username}`,
      }
      await notify({
        to: toId,
        reason: 'donation_to_your_budget',
        actorId: donor.id,
        txnId: txn?.id,
        amount,
        email: templateEmail(TEMPLATE_IDS.REGRANTER_DONATION, postmarkVars, toId),
      })
    } else if (regranterProfile.type === 'fund') {
      // Nobody signs in as a fund; its admins hear about it (F9)
      await notifyFundAdmins(
        supabaseAdmin,
        regranterProfile,
        donor.full_name || donor.username,
        amount,
        txn?.id
      )
    } else {
      // An organization's profile: no email today, but the donation still shows in-app (N1).
      await notify({
        to: toId,
        reason: 'donation_to_your_budget',
        actorId: donor.id,
        txnId: txn?.id,
        amount,
      })
    }
  }

  if (error) {
    return new Response(null, { status: 500 })
  } else {
    return NextResponse.json('success')
  }
}

export { handler as POST }

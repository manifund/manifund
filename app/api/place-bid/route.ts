import { Bid, getBidsByUser } from '@/db/bid'
import { NextRequest } from 'next/server'
import uuid from 'react-uuid'
import { createAdminClient, getUserAndClient } from '@/db/edge'
import { getProjectAndBidsById } from '@/db/project'
import { getProfileAndBidsById } from '@/db/profile'
import { allowanceGiftError, getFundGiver } from '@/db/fund-allowance'
import { getTxnAndProjectsByUser } from '@/db/txn'
import { calculateCashBalance, calculateCharityBalance } from '@/utils/math'
import { calcFundingNeeded, calcTotalOffered } from '@/utils/activate-project'
import { donationLimitError, fundingLeft } from '@/utils/donation-limits'

type BidProps = {
  projectId: string
  valuation: number
  amount: number
  type: Bid['type']
  // Give as a fund instead of as yourself: one you administer (F2), or Community Choice with an allowance (F14).
  asFundId?: string
}

async function handler(req: NextRequest) {
  const { projectId, valuation, amount, type, asFundId } = (await req.json()) as BidProps
  const { supabase, user } = await getUserAndClient(req)
  if (!user) {
    return new Response('Unauthorized', { status: 401 })
  }
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(valuation) || valuation < 0) {
    return new Response('Invalid amount', { status: 400 })
  }
  const giver = asFundId ? await getFundGiver(supabase, asFundId, user.id) : null
  if (asFundId && (type !== 'donate' || !giver)) {
    return new Response('Unauthorized', { status: 401 })
  }
  if (giver?.kind === 'allowance') {
    const allowanceError = allowanceGiftError(giver, amount, true)
    if (allowanceError) {
      return new Response(allowanceError, { status: 400 })
    }
  }
  const bidderId = asFundId ?? user.id
  const [bidder, txns, bids, project] = await Promise.all([
    getProfileAndBidsById(supabase, bidderId),
    getTxnAndProjectsByUser(supabase, bidderId),
    getBidsByUser(supabase, bidderId),
    getProjectAndBidsById(supabase, projectId),
  ])
  const bidderBalance =
    bidder.accreditation_status && type === 'buy'
      ? calculateCashBalance(txns, bids, bidder.id, bidder.accreditation_status)
      : calculateCharityBalance(txns, bids, bidder.id, bidder.accreditation_status)
  if (type !== 'sell' && bidderBalance < amount) {
    return new Response('Insufficient funds', { status: 401 })
  }
  if (!project) {
    return new Response('Project not found', { status: 404 })
  }
  // P30: no money into a project whose progress report is overdue.
  if (project.report_overdue_at && type !== 'sell') {
    return new Response(
      'This project has an overdue progress update, so it is not accepting money right now.',
      { status: 403 }
    )
  }
  // Donation offers on a grant proposal: the donate box's limits ($10 minimum, nothing past the funding goal,
  // counting the offers already pending).
  if (type === 'donate' && project.type === 'grant' && project.stage === 'proposal') {
    const left = fundingLeft(project.funding_goal, calcTotalOffered(project))
    const limitError = donationLimitError(amount, left)
    if (limitError) {
      return new Response(limitError, { status: 400 })
    }
  }
  // Round bids up slightly to fully fund projects if close (floating point errors)
  let actualBidAmount = amount
  if (project.stage === 'proposal' && type === 'assurance buy') {
    const totalOffered = calcTotalOffered(project) + amount
    const totalNeeded = calcFundingNeeded(project)
    const difference = totalNeeded - totalOffered
    if (difference < 0 && difference > -1 && amount - difference <= bidderBalance) {
      actualBidAmount = totalNeeded - totalOffered
    }
  }
  const id = uuid()
  const newBid = {
    id,
    project: projectId,
    bidder: bidderId,
    valuation,
    amount: actualBidAmount,
    status: 'pending' as Bid['status'],
    type,
    // who directed a fund's offer; carried onto the donation it becomes (F16)
    actor_id: asFundId ? user.id : null,
  }
  // RLS only lets people insert their own bids; a fund's is written by the server once checked above.
  await (asFundId ? createAdminClient() : supabase).from('bids').insert([newBid]).throwOnError()
  // App Router on Node 500s a handler that returns nothing, after the insert above has already gone through.
  return new Response('OK')
}

export { handler as POST }

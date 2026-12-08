import { Cause } from '@/db/cause'
import { Bid, getBidsByUser } from '@/db/bid'
import { getProfileById } from '@/db/profile'
import { getProjectBidsAndFollowsById, Project, ProjectAndBids, TOTAL_SHARES } from '@/db/project'
import { getTxnAndProjectsByUser, getTxnsByProject } from '@/db/txn'
import { createAdminClient } from '@/db/edge'
import { SupabaseClient } from '@supabase/supabase-js'
import { differenceInDays, isBefore } from 'date-fns'
import { uniq } from 'es-toolkit'
import uuid from 'react-uuid'
import { log } from '@/lib/log'
import { getURL } from './constants'
import { TEMPLATE_IDS } from './email'
import { notify, templateEmail } from '@/lib/notifications/notify'
import { calculateCharityBalance, getProposalValuation } from './math'
import { resolveAuction } from './resolve-auction'
import { BALANCE_CHECKED_FUNDS } from './funds'
import { UNCLAIMED_USERNAME } from './org-pledge'

export async function maybeActivateProject(supabase: SupabaseClient, projectId: string) {
  const project = await getProjectBidsAndFollowsById(supabase, projectId)
  if (!project || !project.bids) {
    console.error('Project not found')
    return
  }
  const activeAuction =
    !!project.causes.find((c) => !!c.cert_params && c.cert_params.auction) &&
    project.type === 'cert'
  // O22: an org's placeholder activates on approval alone: nobody can sign for the unclaimed account, and Manifund
  // pays the org itself.
  const creator = await getProfileById(createAdminClient(), project.creator)
  const placeholder = creator?.username === UNCLAIMED_USERNAME
  if (checkFundingReady(project, placeholder)) {
    const uncovered = await findUncoveredOffers(project)
    if (uncovered.length > 0) {
      await declineOffers(uncovered)
      const declinedIds = new Set(uncovered.map((bid) => bid.id))
      project.bids = project.bids.filter((bid) => !declinedIds.has(bid.id))
      if (!checkFundingReady(project, placeholder)) return
    }
    if (activeAuction) {
      const closeDate = new Date(`${project.auction_close}T23:59:59-07:00`)
      const now = new Date()
      if (isBefore(closeDate, now)) {
        await resolveAuction(project)
      }
    } else {
      await activateProject(
        project,
        project.project_follows.map((f) => f.follower_id)
      )
    }
  }
}

function isFundingBid(project: Project, bid: Bid) {
  return project.type === 'grant' ? bid.type === 'donate' : bid.type === 'assurance buy'
}

// Offers are checked against the offerer's balance when they're placed, but the balance can be
// spent elsewhere afterwards. Before activation turns offers into payments, each offerer must
// still hold enough charity balance to cover all their pending offers on this project.
// `availableByBidder` is each offerer's charity balance counting everything except their
// pending offers on this project.
export function uncoveredOffers(
  project: ProjectAndBids,
  availableByBidder: Map<string, number>
): Bid[] {
  const pending = project.bids.filter(
    (bid) => bid.status === 'pending' && isFundingBid(project, bid)
  )
  const offeredByBidder = new Map<string, number>()
  for (const bid of pending) {
    offeredByBidder.set(bid.bidder, (offeredByBidder.get(bid.bidder) ?? 0) + bid.amount)
  }
  // Half a cent of slack for floating point sums
  const uncoveredBidders = [...offeredByBidder].filter(
    ([bidder, offered]) => offered > (availableByBidder.get(bidder) ?? 0) + 0.005
  )
  const uncovered = new Set(uncoveredBidders.map(([bidder]) => bidder))
  return pending.filter((bid) => uncovered.has(bid.bidder))
}

async function findUncoveredOffers(project: ProjectAndBids) {
  const supabase = createAdminClient()
  const bidders = uniq(
    project.bids
      .filter((bid) => bid.status === 'pending' && isFundingBid(project, bid))
      .map((bid) => bid.bidder)
  )
  const availableByBidder = new Map<string, number>()
  for (const bidder of bidders) {
    const [profile, txns, bids] = await Promise.all([
      getProfileById(supabase, bidder),
      getTxnAndProjectsByUser(supabase, bidder),
      getBidsByUser(supabase, bidder),
    ])
    // Team-run funds may hold a negative balance until they're topped up; donor-only funds may not
    if (profile?.type === 'fund' && !BALANCE_CHECKED_FUNDS.includes(profile.username)) {
      availableByBidder.set(bidder, Infinity)
      continue
    }
    const otherBids = bids.filter(
      (bid) =>
        !(bid.project === project.id && bid.status === 'pending' && isFundingBid(project, bid))
    )
    availableByBidder.set(
      bidder,
      calculateCharityBalance(txns, otherBids, bidder, !!profile?.accreditation_status)
    )
  }
  return uncoveredOffers(project, availableByBidder)
}

async function declineOffers(offers: Bid[]) {
  const supabase = createAdminClient()
  log.warn('project.offers_declined_uncovered', {
    project_id: offers[0]?.project,
    offers: offers.map((bid) => ({ id: bid.id, bidder: bid.bidder, amount: bid.amount })),
  })
  await supabase
    .from('bids')
    .update({ status: 'declined' })
    .in(
      'id',
      offers.map((bid) => bid.id)
    )
    .throwOnError()
}

function checkFundingReady(project: ProjectAndBids, agreementWaived = false) {
  const totalOffered = calcTotalOffered(project)
  const totalNeeded = calcFundingNeeded(project)
  return (
    totalOffered >= totalNeeded &&
    (project.type === 'cert' ||
      (!!project.approved && (project.signed_agreement || agreementWaived)))
  )
}

export function calcFundingNeeded(project: ProjectAndBids) {
  return project.type === 'grant'
    ? project.min_funding
    : (project.bids.find((bid) => bid.type === 'assurance sell' && bid.bidder === project.creator)
        ?.amount ?? 0)
}

export function calcTotalOffered(project: ProjectAndBids) {
  const fundingBids = project.bids.filter((bid) =>
    project.type === 'grant' ? bid.type === 'donate' : bid.type === 'assurance buy'
  )
  return fundingBids
    .filter((bid) => bid.status === 'pending')
    .reduce((acc, bid) => acc + bid.amount, 0)
}

// A certificate program without a proposal phase starts its projects active, skipping the proposal stage.
// Read from the program's row in the database, and only while the program is open.
export function programStartsActive(prize?: Cause) {
  return !!prize?.open && !!prize.cert_params && !prize.cert_params.proposalPhase
}

export function checkReactivateEligible(project: Project, prizeCause?: Cause) {
  return (
    project.stage === 'not funded' &&
    project.type === 'cert' &&
    !!prizeCause &&
    !!prizeCause.cert_params &&
    prizeCause.cert_params.judgeUnfundedProjects
  )
}

async function activateProject(project: ProjectAndBids, followerIds: string[]) {
  const supabase = createAdminClient()
  const creatorProfile = await getProfileById(supabase, project?.creator)
  if (!project || !creatorProfile) {
    console.error('project', project, 'creatorProfile', creatorProfile)
    return Response.error()
  }
  const isGrant = project.type === 'grant'
  const placeholder = creatorProfile.username === UNCLAIMED_USERNAME
  // Activates with exactly the offers checked above: if they changed in the meantime (or the project
  // was activated already), nothing happens and the next attempt checks again.
  const offers = project.bids
    .filter((bid) => bid.status === 'pending' && isFundingBid(project, bid))
    .map((bid) => ({ id: bid.id, amount: bid.amount }))
  const { error } = await supabase.rpc('activate_proposal', {
    project_id: project.id,
    offers,
  })
  if (error) {
    if (error.message.startsWith('activate_proposal:')) {
      log.warn('project.activation_skipped', { project_id: project.id, reason: error.message })
      return
    }
    throw error
  }
  if (!isGrant) {
    await seedAmm(project, supabase)
  }
  const txns = await getTxnsByProject(supabase, project.id)
  const donors = uniq(
    txns
      .filter((txn) => txn.token === 'USD' && txn.from_id !== project.creator)
      .map((txn) => txn.profiles)
  )
  const donorSubject = `"${project.title}" is active!`
  const donorMessage = `The project you ${isGrant ? 'donated' : 'made a buy offer'} to, "${
    project.title
  }", has completed the seed funding process and become active! The funds you offered been sent to the project creator to be used for the project${
    isGrant ? '' : ', and the shares you purchased have been added to your portfolio'
  }.`
  // O22: a placeholder's donations go to Manifund's unclaimed account, which pays the org itself.
  const placeholderDonorMessage = `The pledge you made to ${project.title} on Manifund has been accepted. Manifund will donate the funds to ${project.title} through normal channels.`
  const siteUrl = getURL()
  await Promise.all(
    donors.map(async (donor) => {
      const model = {
        recipientFullName: donor?.full_name ?? 'donor',
        verdictMessage: placeholder ? placeholderDonorMessage : donorMessage,
        projectUrl: `${siteUrl}/projects/${project.slug}`,
        subject: placeholder ? `Your pledge to ${project.title} was accepted` : donorSubject,
        adminName: 'The Manifund team',
      }
      await notify({
        to: donor?.id,
        reason: 'offered_project_active',
        projectId: project.id,
        email: donor?.id ? templateEmail(TEMPLATE_IDS.VERDICT, model, donor.id) : undefined,
      })
    })
  )
  // The unclaimed account has no inbox, and nothing for anyone to withdraw.
  if (!placeholder) {
    const creatorSubject = `Your project, "${project.title}" is active!`
    const creatorMessage = `Your project, "${project.title}", has completed the seed funding process and become active! You can now withdraw the funds you've received for this project anytime you want.`
    await notify({
      to: project.creator,
      reason: 'project_active',
      projectId: project.id,
      email: templateEmail(
        TEMPLATE_IDS.GENERIC_NOTIF,
        {
          notifText: creatorMessage,
          buttonUrl: `${getURL()}/withdraw`,
          buttonText: 'Withdraw funds',
          subject: creatorSubject,
        },
        project.creator
      ),
    })
  }
  const unnotifiedFollowers = followerIds.filter(
    (id) => id !== project.creator && !donors.find((donor) => donor?.id === id)
  )
  for (const followerId of unnotifiedFollowers) {
    await notify({
      to: followerId,
      reason: 'followed_project_active',
      projectId: project.id,
      email: templateEmail(
        TEMPLATE_IDS.GENERIC_NOTIF,
        {
          notifText: `This project has completed the seed funding process and become active!`,
          buttonUrl: `${getURL()}/projects/${project.slug}`,
          buttonText: 'See project',
          subject: `Manifund: ${project.title} is active!`,
        },
        followerId
      ),
    })
  }
}

export async function seedAmm(project: Project, supabase: SupabaseClient, ammDollars?: number) {
  const valuation = getProposalValuation(project)
  const ammProfile = {
    username: `${project.slug}-amm`,
    id: project.id,
    type: 'amm',
  }
  await supabase.from('profiles').insert(ammProfile).throwOnError()
  const bundle = uuid()
  const usdTxn = {
    from_id: project.creator,
    to_id: project.id,
    token: 'USD',
    project: project.id,
    bundle,
    amount: ammDollars ?? (valuation * (project.amm_shares ?? 0)) / TOTAL_SHARES,
    type: 'inject amm liquidity',
  }
  const sharesTxn = {
    from_id: project.creator,
    to_id: project.id,
    token: project.id,
    project: project.id,
    bundle,
    amount: project.amm_shares,
    type: 'inject amm liquidity',
  }
  await supabase.from('txns').insert([usdTxn, sharesTxn]).throwOnError()
}

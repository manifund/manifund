'use client'
import { Button } from '@/components/button'
import { UserBadge } from '@/components/user-link'
import { SiteLink } from '@/components/site-link'
import { fundPath } from '@/utils/funds'
import clsx from 'clsx'
import { BidAndProfile, deleteBid } from '@/db/bid'
import { Project, TOTAL_SHARES } from '@/db/project'
import { formatLargeNumber, formatMoney } from '@/utils/formatting'
import { Dialog } from '@headlessui/react'
import { CircleStackIcon, TrashIcon } from '@heroicons/react/24/outline'
import { useRouter } from 'next/navigation'
import { ReactNode, useState } from 'react'
import { Slider } from '@/components/slider'
import { AmountInput, Checkbox } from '@/components/input'
import { useSupabase } from '@/db/supabase-provider'
import { Modal } from '@/components/modal'
import { Profile } from '@/db/profile'
import { Avatar } from '@/components/avatar'
import { RelativeTime } from '@/components/relative-time'

export function Bids(props: {
  bids: BidAndProfile[]
  project: Project
  userSpendableFunds: number
  userSellableShares: number
  userProfile?: Profile
  activeAuction?: boolean
  adminFundIds?: string[]
}) {
  const {
    bids,
    project,
    userSpendableFunds,
    userSellableShares,
    userProfile,
    activeAuction,
    adminFundIds,
  } = props
  if (bids.length === 0)
    return <p className="text-center italic text-gray-500">There are no bids on this project.</p>
  const buyBids = bids.filter((bid) => bid.type === 'buy' || bid.type === 'assurance buy')
  const sellBids = bids.filter((bid) => bid.type === 'sell')
  const donateBids = bids.filter((bid) => bid.type === 'donate')
  const rowProps = { project, userProfile, userSellableShares, userSpendableFunds }
  return (
    <div className="flex w-full flex-col gap-8">
      <OfferGroup title="Buy offers" bids={buyBids}>
        {buyBids.map((bid) => (
          <Bid key={bid.id} bid={bid} showValuation={!activeAuction} {...rowProps} />
        ))}
      </OfferGroup>
      <OfferGroup title="Sell offers" bids={sellBids}>
        {sellBids.map((bid) => (
          <Bid key={bid.id} bid={bid} showValuation {...rowProps} />
        ))}
      </OfferGroup>
      <OfferGroup title="Donation offers" bids={donateBids}>
        {donateBids.map((bid) => (
          <Bid
            key={bid.id}
            bid={bid}
            showValuation={false}
            adminFundIds={adminFundIds}
            {...rowProps}
          />
        ))}
      </OfferGroup>
    </div>
  )
}

function OfferGroup(props: { title: string; bids: BidAndProfile[]; children: ReactNode }) {
  const { title, bids, children } = props
  if (bids.length === 0) return null
  const total = bids.reduce((sum, bid) => sum + bid.amount, 0)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 border-b border-gray-200 pb-2">
        <h3 className="text-base font-medium text-gray-900">{title}</h3>
        <p className="text-sm text-gray-500">
          <span className="font-medium tabular-nums text-gray-900">{formatMoney(total)}</span>{' '}
          across {bids.length} {bids.length === 1 ? 'offer' : 'offers'}
        </p>
      </div>
      <ul className="divide-y divide-gray-100">{children}</ul>
    </div>
  )
}

export function Bid(props: {
  bid: BidAndProfile
  showValuation: boolean
  project?: Project
  userProfile?: Profile
  userSpendableFunds?: number
  userSellableShares?: number
  adminFundIds?: string[]
}) {
  const {
    bid,
    showValuation,
    project,
    userProfile,
    userSpendableFunds,
    userSellableShares,
    adminFundIds,
  } = props
  // F8, F14: a fund's admins withdraw any of its offers; a Community Choice participant withdraws their own
  const fundOffer =
    !!adminFundIds?.includes(bid.bidder) || (!!userProfile && bid.actor_id === userProfile.id)
  const showTrade =
    userProfile &&
    bid.bidder !== userProfile.id &&
    bid.type !== 'assurance buy' &&
    bid.type !== 'donate'
  const canDelete = !!userProfile && (bid.bidder === userProfile.id || fundOffer)
  // F16: a fund's offer directed by a person reads "Alice via Community Choice"
  const fund = bid.actor && bid.profiles.type === 'fund' ? bid.profiles : null
  const person = fund && bid.actor ? bid.actor : bid.profiles
  return (
    <li className="flex items-center gap-3 py-3">
      <Avatar username={person.username} avatarUrl={person.avatar_url} id={person.id} size={9} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1">
          <SiteLink
            href={`/${person.username}`}
            className="truncate text-sm font-medium text-gray-900 hover:underline"
          >
            {person.full_name}
          </SiteLink>
          <UserBadge username={person.username} />
        </div>
        <div className="flex min-w-0 items-center gap-x-2 text-xs text-gray-500">
          {fund && (
            <span className="truncate">
              via{' '}
              <SiteLink href={fundPath(fund.username)} className="text-gray-600 hover:underline">
                {fund.full_name}
              </SiteLink>
            </span>
          )}
          {fund && project?.creator === person.id && (
            <span className="shrink-0 rounded-full bg-gray-100 px-2 py-px text-gray-600">
              own project
            </span>
          )}
          <RelativeTime
            date={bid.created_at}
            className={clsx('shrink-0 whitespace-nowrap', fund && 'hidden sm:inline')}
          />
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="text-sm font-semibold tabular-nums text-gray-900">
          {formatMoney(bid.amount)}
        </div>
        {showValuation && (
          <div className="text-xs tabular-nums text-gray-500">
            at {formatMoney(bid.valuation)} valuation
          </div>
        )}
      </div>
      {(canDelete || (showTrade && project)) && (
        <div className="flex shrink-0 items-center gap-1">
          {canDelete && <DeleteBid bidId={bid.id} fundOffer={fundOffer} />}
          {showTrade && project && (
            <Trade
              bid={bid}
              project={project}
              userId={userProfile.id}
              userSpendableFunds={userSpendableFunds ?? 0}
              userSellableShares={userSellableShares ?? 0}
            />
          )}
        </div>
      )}
    </li>
  )
}

function Trade(props: {
  bid: BidAndProfile
  project: Project
  userId: string
  userSpendableFunds: number
  userSellableShares: number
}) {
  const { bid, project, userId, userSpendableFunds, userSellableShares } = props
  const [open, setOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const userSellableValue = (userSellableShares / TOTAL_SHARES) * bid.valuation
  const [tradeAmount, setTradeAmount] = useState<number | undefined>(
    Math.min(bid.type === 'buy' ? userSellableValue : userSpendableFunds, bid.amount)
  )
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const enoughMoney = !!tradeAmount && tradeAmount <= (userSpendableFunds ?? 0)
  const enoughShares =
    ((tradeAmount ?? 0) / bid.valuation) * TOTAL_SHARES <= (userSellableShares ?? 0)
  const marks = [
    { value: 0, label: '$0' },
    { value: 25, label: `${formatMoney(bid.amount / 4)}` },
    { value: 50, label: `${formatMoney(bid.amount / 2)}` },
    { value: 75, label: `${formatMoney((bid.amount / 4) * 3)}` },
    { value: 100, label: `${formatMoney(bid.amount)}` },
  ]
  const router = useRouter()

  let errorMessage: string | null = null
  if (bid.type === 'buy' && !enoughShares) {
    errorMessage = `You don't hold enough equity to make this trade. If all of the sell offers you have already placed are accepted, you will only have ${formatLargeNumber(
      (userSellableShares / TOTAL_SHARES) * 100
    )}% left.`
  } else if (bid.type === 'sell' && !enoughMoney) {
    errorMessage = `You don't have enough funds to make this trade. If all of the buy bids you have already placed are accepted, you will only have ${formatMoney(
      userSpendableFunds
    )} left.`
  } else if (!tradeAmount || tradeAmount <= 0) {
    errorMessage = `You must trade over $0.`
  } else if (tradeAmount > bid.amount) {
    errorMessage = `You can only trade up to the amount offered: ${formatLargeNumber(
      (tradeAmount / bid.valuation) * 100
    )}% for ${formatMoney(tradeAmount)}.`
  } else if (!agreedToTerms && project.creator === userId && bid.type === 'buy') {
    errorMessage = `Confirm that you understand the terms of this trade.`
  }
  return (
    <div>
      <Button
        className="w-14 text-xs"
        onClick={() => {
          setOpen(true)
        }}
        disabled={
          (bid.type === 'sell' && userSpendableFunds === 0) ||
          (bid.type === 'buy' && userSellableShares === 0)
        }
      >
        {bid.type === 'buy' ? 'Sell' : 'Buy'}
      </Button>
      <Modal open={open} setOpen={setOpen}>
        <div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange-100">
            <CircleStackIcon className="h-6 w-6 text-orange-600" aria-hidden="true" />
          </div>
          <div className="mt-3 text-center sm:mt-5">
            <Dialog.Title as="h3" className="text-base font-semibold leading-6 text-gray-900">
              Select trade amount
            </Dialog.Title>
            <div className="mt-2">
              <p className="text-sm text-gray-500">Choose what portion of this offer to accept.</p>
            </div>
            <div className="mt-5 flex justify-center">
              <div className="flex w-11/12 justify-center gap-2">
                <p className="relative top-3">$</p>
                <AmountInput
                  className="w-1/3"
                  amount={tradeAmount}
                  onChangeAmount={setTradeAmount}
                />
                <Slider
                  marks={marks}
                  amount={((tradeAmount ?? 0) / bid.amount) * 100}
                  onChange={(value) => setTradeAmount(((value as number) * bid.amount) / 100)}
                  step={5}
                />
              </div>
            </div>
            {project.creator === userId && (
              <div className="mb-3 flex">
                <Checkbox
                  id="terms"
                  aria-describedby="terms-description"
                  name="terms"
                  checked={agreedToTerms}
                  onChange={() => setAgreedToTerms(!agreedToTerms)}
                />
                <div className="ml-3 text-sm leading-6">
                  <label htmlFor="terms" className="font-medium text-gray-900">
                    I understand
                  </label>{' '}
                  <span id="terms-description" className="text-gray-500">
                    <span className="sr-only">I understand </span>that by making this trade, I am
                    agreeing to pay {formatLargeNumber(((tradeAmount ?? 0) / bid.valuation) * 100)}%
                    of any prize money this project wins to Manifund, which will be distributed to
                    the investor who holds these shares.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="text-center text-red-500">{errorMessage}</div>
        <div className="sm:flex-2 mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row">
          <Button
            type="button"
            color={'gray'}
            className="inline-flex w-full justify-center sm:col-start-1"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="sm:flex-2 inline-flex w-full justify-center"
            loading={isSubmitting}
            disabled={errorMessage !== null}
            onClick={async () => {
              setIsSubmitting(true)
              const response = await fetch('/api/trade-with-limit', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  oldBidId: bid.id,
                  numDollarsInTrade: tradeAmount,
                }),
              })
              const res = await response.json()
              setIsSubmitting(false)
              setOpen(false)
              router.refresh()
            }}
          >
            {`${bid.type === 'buy' ? 'Sell' : 'Buy'} ${formatLargeNumber(
              ((tradeAmount ?? 0) / bid.valuation) * 100
            )}% for ${formatMoney(tradeAmount ?? 0)}`}
          </Button>
        </div>
      </Modal>
    </div>
  )
}

function DeleteBid(props: { bidId: string; fundOffer?: boolean }) {
  const { bidId, fundOffer } = props
  const [open, setOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { supabase } = useSupabase()
  const router = useRouter()
  return (
    <div>
      <button
        type="button"
        aria-label="Delete offer"
        title="Delete offer"
        className="rounded-full p-2 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500"
        onClick={() => setOpen(true)}
      >
        <TrashIcon className="h-4 w-4" aria-hidden="true" />
      </button>
      <Modal open={open} setOpen={setOpen}>
        <div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100">
            <TrashIcon className="h-6 w-6 text-rose-600" aria-hidden="true" />
          </div>
          <div className="mt-3 text-center sm:mt-5">
            <Dialog.Title as="h3" className="text-base font-semibold leading-6 text-gray-900">
              Are you sure you want to delete this offer?
            </Dialog.Title>
          </div>
        </div>
        <div className="sm:flex-2 mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row">
          <Button
            type="button"
            color={'gray'}
            className="inline-flex w-full justify-center sm:col-start-1"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="sm:flex-2 inline-flex w-full justify-center bg-rose-500 hover:bg-rose-600"
            loading={isSubmitting}
            onClick={async () => {
              setIsSubmitting(true)
              if (fundOffer) {
                // RLS only lets bidders update their own bids; the server checks fund admins (F8)
                await fetch('/api/withdraw-fund-bid', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ bidId }),
                })
              } else {
                await deleteBid(supabase, bidId)
              }
              setIsSubmitting(false)
              setOpen(false)
              router.refresh()
            }}
          >
            Delete offer
          </Button>
        </div>
      </Modal>
    </div>
  )
}

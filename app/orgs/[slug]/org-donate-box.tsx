'use client'
import clsx from 'clsx'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button, buttonClass } from '@/components/button'
import { AmountInput } from '@/components/input'
import { SignInButton } from '@/components/sign-in-button'
import { AllowanceNote, defaultFundId, GiveAsPicker } from '@/components/donate-box'
import type { GivingFund } from '@/db/fund'
import type { Profile } from '@/db/profile'
import type { Project } from '@/db/project'
import { donationLimitError, usd } from '@/utils/donation-limits'
import { CC_FUND_USERNAME, CC_PRESETS } from '@/utils/community-choice'

const PRESETS = [50, 100, 500, 1000]

// An org with no fundraiser of its own on Manifund: its own donation page, and below it, where we take pledges
// for it (canPledge), a pledge on Manifund (O17) that opens the pledge form.
export function OrgSiteDonateCard(
  props: Omit<Parameters<typeof OrgDonateBox>[0], 'pledgeOrgSlug'> & {
    orgSlug: string
    donationUrl: string
    pledges: boolean
  }
) {
  const { orgSlug, donationUrl, pledges, ...box } = props
  const [open, setOpen] = useState(false)
  const site = donationUrl
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
  return (
    <div className="rounded-lg bg-white p-5 shadow">
      <div className="font-medium text-gray-900">Donate to {box.orgName}</div>
      <p className="mt-1 text-[13px] leading-normal text-gray-500">
        {box.orgName} takes donations on its own site.
      </p>
      <a href={donationUrl} className={`${buttonClass('lg', 'orange')} mt-3.5 w-full`}>
        Donate on their site ↗
      </a>
      <p className="mt-2 truncate text-xs text-gray-400">{site}</p>
      {pledges && (
        <div className="mt-4 border-t border-gray-100 pt-4">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={clsx(buttonClass('lg', 'light-orange'), 'w-full')}
          >
            Pledge funds on Manifund to {box.orgName}
          </button>
          <p className="mt-2 text-[13px] leading-normal text-gray-500">
            {box.project?.stage === 'active'
              ? `${box.orgName} hasn't created a Manifund profile; Manifund donates funds given here to them through normal channels.`
              : `${box.orgName} hasn't created a Manifund profile, but if we're able we'll pass along pledged funds to them.`}
          </p>
          {open && (
            <div className="mt-3.5">
              <OrgDonateBox {...box} pledgeOrgSlug={orgSlug} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Donating to an org is donating to its project on Manifund: an offer while the project is a proposal, a
// donation once it's active (the same two requests as the project page's donate box). Someone who can give as a
// fund (an admin, F2, or a Community Choice participant, F14) can give it from the fund instead.
//
// Pledging (O17–O19) is the same offer, to the org's placeholder project: `pledgeOrgSlug` set, and `project` unset
// until the first pledge creates it. The pledge form sits inside the pledge card, so it has no card of its own.
// Once the placeholder is approved and active (O22), a pledge is a donation like any other to an active project.
export function OrgDonateBox(props: {
  orgName: string
  project?: Project
  pledgeOrgSlug?: string
  profile?: Profile
  maxDonation: number
  // What's left of the project's funding goal (fundingLeft); the server applies the same cap.
  fundingLeft: number
  // Funds the viewer can give as (getDonateBoxFunds).
  givingFunds?: GivingFund[]
}) {
  const { orgName, project, pledgeOrgSlug, profile, fundingLeft, givingFunds = [] } = props
  const isPledge = !!pledgeOrgSlug
  const [asFundId, setAsFundId] = useState<string | undefined>(() => defaultFundId(givingFunds))
  const asFund = givingFunds.find((g) => g.fund.id === asFundId)
  const maxDonation = asFund ? asFund.balance : props.maxDonation
  const [amount, setAmount] = useState<number | undefined>(100)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const router = useRouter()
  const isOffer = project ? project.stage === 'proposal' : isPledge

  let errorMessage: string | null = null
  if (amount && amount > maxDonation) {
    const available = usd(Math.max(0, Math.floor(maxDonation * 100) / 100))
    errorMessage = asFund?.allowance
      ? `You have ${available} of ${asFund.fund.full_name} money left to give.`
      : asFund
        ? `${asFund.fund.full_name} has ${available} to give.`
        : `Your balance covers up to ${available}.`
  } else if (amount) {
    errorMessage = donationLimitError(amount, fundingLeft)
  }

  const choose = (value: number | undefined) => {
    setAmount(value)
    setSent(false)
    setFailed(null)
  }

  const donate = async () => {
    if (!profile || !amount) return
    setIsSubmitting(true)
    setFailed(null)
    // The first pledge to an org creates its placeholder project.
    let projectId = project?.id
    if (!projectId && pledgeOrgSlug) {
      const created = await fetch(`/api/orgs/${pledgeOrgSlug}/placeholder`, { method: 'POST' })
        .then(async (r) => (await r.json()) as { projectId?: string; error?: string })
        .catch(() => ({ projectId: undefined, error: undefined }))
      projectId = created.projectId
      if (!projectId) {
        setIsSubmitting(false)
        setFailed(created.error ?? "That didn't go through. Nothing was charged; try again.")
        return
      }
    }
    // The older money routes answer a refusal with a network error rather than a status.
    const body = isOffer
      ? { projectId, valuation: 0, amount, type: 'donate', asFundId }
      : { fromId: asFundId ?? profile.id, toId: project?.creator, amount, projectId }
    const response = await fetch(isOffer ? '/api/place-bid' : '/api/transfer-money', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => undefined)
    setIsSubmitting(false)
    if (!response?.ok) {
      // A limit refusal (400) carries its own words, e.g. when another offer just reached the goal.
      const text = response && response.status === 400 ? await response.text() : ''
      setFailed(text || "That didn't go through. Nothing was charged; try again.")
      return
    }
    setSent(true)
    router.refresh()
  }

  const source = asFund ? asFund.fund.full_name : 'your Manifund balance'

  return (
    <div className={clsx(!isPledge && 'rounded-lg bg-white p-5 shadow')}>
      {!isPledge && (
        <>
          <div className="font-medium text-gray-900">Donate to {orgName}</div>
          <p className="mt-1 text-[13px] leading-normal text-gray-500">
            {isOffer
              ? `An offer from ${source}, charged only if the fundraiser reaches its minimum.`
              : `From ${source}.`}
            {fundingLeft > 0 && ` ${usd(fundingLeft)} left to reach the funding goal.`}
          </p>
        </>
      )}
      {fundingLeft <= 0 ? (
        <p className="mt-3.5 text-sm italic text-gray-500">
          Fully funded and not currently accepting donations.
        </p>
      ) : profile ? (
        <>
          {givingFunds.length > 0 && (
            <div className="mt-3.5 space-y-2">
              <GiveAsPicker
                givingFunds={givingFunds}
                asFundId={asFundId}
                onChange={(id) => {
                  setAsFundId(id)
                  setSent(false)
                  setFailed(null)
                }}
              />
              {asFund?.allowance && (
                <AllowanceNote name={asFund.fund.full_name} allowance={asFund.allowance} />
              )}
            </div>
          )}
          <div className="mt-3.5 grid grid-cols-4 gap-1.5">
            {(asFund?.fund.username === CC_FUND_USERNAME ? CC_PRESETS : PRESETS).map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={amount === preset}
                onClick={() => choose(preset)}
                className={clsx(
                  'rounded-md border py-2 text-sm font-normal transition-colors',
                  amount === preset
                    ? 'border-orange-500 bg-orange-50 text-orange-700'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                )}
              >
                ${preset.toLocaleString()}
              </button>
            ))}
          </div>
          <AmountInput
            amount={amount}
            onChangeAmount={choose}
            placeholder="Other amount"
            className="mt-2.5 w-full"
            error={errorMessage !== null}
          />
          <Button
            className="mt-3 w-full"
            size="lg"
            onClick={donate}
            disabled={!amount || errorMessage !== null}
            loading={isSubmitting}
          >
            {amount
              ? `${isPledge ? 'Pledge' : isOffer ? 'Offer' : 'Donate'} $${amount.toLocaleString()}`
              : isPledge
                ? 'Pledge'
                : 'Donate'}
          </Button>
          {errorMessage && <p className="mt-2.5 text-[13px] text-rose-600">{errorMessage}</p>}
          {failed && <p className="mt-2.5 text-[13px] text-rose-600">{failed}</p>}
          {sent && (
            <p className="mt-2.5 text-[13px] text-emerald-600">
              {isPledge && isOffer ? 'Pledged.' : isOffer ? 'Offer placed.' : 'Sent.'} Thank you!
            </p>
          )}
        </>
      ) : (
        <SignInButton
          buttonText={isPledge ? 'Sign in to pledge' : 'Sign in to donate'}
          className="mt-4 w-full"
        />
      )}
      {project && isPledge && !isOffer ? (
        <p className="mt-3 text-xs leading-normal text-gray-400">
          {'Goes to '}
          <Link href={`/projects/${project.slug}`} className="text-orange-600 hover:underline">
            its page on Manifund
          </Link>
          {`, and Manifund donates it to ${orgName}.`}
        </p>
      ) : (
        project && (
          <p className="mt-3 text-xs leading-normal text-gray-400">
            {isPledge ? 'Held on ' : 'Goes to '}
            <Link href={`/projects/${project.slug}`} className="text-orange-600 hover:underline">
              {isPledge ? 'its pledge page' : project.title}
            </Link>
            {isPledge ? ` until ${orgName} claims it.` : `, ${orgName}'s fundraiser on Manifund.`}
          </p>
        )
      )}
    </div>
  )
}

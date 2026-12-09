'use client'
import { FullProject } from '@/db/project'
import { GrantVerdict } from '@/app/admin/grant-verdict'
import { BidAndProfile } from '@/db/bid'
import { getAmountRaised, getMinIncludingAmm } from '@/utils/math'
import { TxnAndProfiles } from '@/db/txn'
import { ShieldCheckIcon } from '@heroicons/react/20/solid'
import { LeoGrantButton } from './leo-grant-button'
import { formatMoneyPrecise } from '@/utils/formatting'
import { isPlaceholder, placeholderPayouts } from '@/utils/org-pledge'
import { RecordPayout } from './record-payout'
import { checkSanctionedLocations, sanctionsWarning } from '@/utils/sanctions'

// Admin work this project is waiting on, above the header rather than among the page's own
// buttons: a verdict once a proposal reaches its minimum (as /admin/approvals lists them),
// Leo's offer for his microgrants, and on an approved org placeholder, recording what Manifund
// has paid the org (O22). A proposal awaiting a verdict whose location names a sanctioned country says so (P36).
export function AdminBanner(props: {
  project: FullProject
  projectBids: BidAndProfile[]
  projectTxns: TxnAndProfiles[]
  recipientIs501c3?: boolean
  recipientCountry?: string | null
}) {
  const { project, projectBids, projectTxns } = props
  const amountRaised = getAmountRaised(project, projectBids, projectTxns)
  const needsApproval =
    project.stage === 'proposal' &&
    project.approved === null &&
    amountRaised >= getMinIncludingAmm(project)
  const isLeoMicrogrant = project.causes.some((cause) => cause.slug === 'leo-microgrants')
  const placeholder = isPlaceholder(project)
  const { owed } = placeholderPayouts(project, projectTxns)
  const needsPayout = placeholder && project.stage === 'active' && owed > 0.005
  if (!needsApproval && !isLeoMicrogrant && !needsPayout) return null
  const sanctions = needsApproval
    ? sanctionsWarning(
        checkSanctionedLocations(project.location_description, props.recipientCountry)
      )
    : null

  return (
    <div
      id="admin-actions"
      className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
    >
      <ShieldCheckIcon className="h-4 w-4 flex-none text-amber-600" aria-hidden />
      <span className="min-w-0 flex-1">
        {needsApproval
          ? placeholder
            ? 'This org placeholder reached its minimum. Approving it accepts every pending offer without a grant agreement; Manifund then pays the org itself.'
            : 'This proposal reached its minimum funding and is waiting for an admin verdict.'
          : needsPayout
            ? `Manifund holds ${formatMoneyPrecise(owed)} donated to ${project.title}. Once it's paid through normal channels, record the payment.`
            : 'This is one of Leo’s microgrants.'}
        {sanctions && <span className="mt-0.5 block font-medium text-rose-700">{sanctions}</span>}
      </span>
      <div className="flex items-center gap-2">
        {needsApproval && (
          <GrantVerdict
            projectId={project.id}
            lobbying={project.lobbying}
            buttonContent="Approve or reject"
            suggestUpdatesOptional={props.recipientIs501c3}
          />
        )}
        {isLeoMicrogrant && <LeoGrantButton projectId={project.id} />}
        {needsPayout && <RecordPayout projectId={project.id} owed={owed} />}
      </div>
    </div>
  )
}

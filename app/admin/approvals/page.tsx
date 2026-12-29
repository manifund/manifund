import Link from 'next/link'
import { requireAdmin } from '@/lib/require-admin'
import { checkSanctionedLocations, sanctionsWarning } from '@/utils/sanctions'
import { listProposalsToApprove } from '../data'
import { GrantVerdict } from '../grant-verdict'
import { PauseAlertsButton } from '../pause-alerts-button'
import { Day, Empty, linkClass, PageHeader, PersonLink, Pill, Table, Td, Th, Tr } from '../ui'
import { dollars } from '../utils'

export const metadata = { title: 'Approvals' }

type Proposal = Awaited<ReturnType<typeof listProposalsToApprove>>[number]

export default async function ApprovalsPage() {
  await requireAdmin() // before any admin-client read: the layout's check alone doesn't stop the page
  const proposals = await listProposalsToApprove()
  const waiting = proposals.filter((p) => !p.alerts_paused)
  const paused = proposals.filter((p) => p.alerts_paused)

  return (
    <>
      <PageHeader
        title="Approvals"
        count={waiting.length}
        description="Proposals that reached their minimum funding and have no verdict yet."
      />
      {waiting.length ? (
        <ProposalTable proposals={waiting} />
      ) : (
        <Empty>No proposals are waiting for a verdict.</Empty>
      )}
      {paused.length > 0 && (
        <section className="mt-8">
          <h2 className="text-base font-semibold text-gray-900">
            Alerts paused
            <span className="ml-2 font-normal tabular-nums text-gray-400">{paused.length}</span>
          </h2>
          <p className="mb-3 mt-1 text-sm text-gray-500">
            Also without a verdict, but nobody gets reminders about them.
          </p>
          <ProposalTable proposals={paused} />
        </section>
      )}
    </>
  )
}

function ProposalTable(props: { proposals: Proposal[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Project</Th>
          <Th>Creator</Th>
          <Th right>Offered</Th>
          <Th right>Minimum</Th>
          <Th>Closes</Th>
          <Th>Agreement</Th>
          <Th />
        </tr>
      </thead>
      <tbody>
        {props.proposals.map((project) => {
          const agreement = [project.grant_agreements].flat()[0]
          // P36
          const sanctions = sanctionsWarning(
            checkSanctionedLocations(project.location_description, agreement?.recipient_country)
          )
          return (
            <Tr key={project.id}>
              <Td className="min-w-[16rem]">
                <Link href={`/projects/${project.slug}`} className={linkClass}>
                  {project.title}
                </Link>
                {project.lobbying && <p className="mt-0.5 text-xs text-amber-700">Lobbying</p>}
                {sanctions && (
                  <p className="mt-0.5 text-xs font-medium text-rose-600">{sanctions}</p>
                )}
              </Td>
              <Td className="max-w-[14rem] truncate">
                <PersonLink
                  username={project.profiles?.username}
                  name={project.profiles?.full_name}
                />
              </Td>
              <Td right className="font-medium text-gray-900">
                {dollars(project.offered)}
              </Td>
              <Td right>{dollars(project.min_funding)}</Td>
              <Td className="text-gray-500">
                <Day date={project.auction_close} />
              </Td>
              <Td>
                {project.signed_agreement ? (
                  <Pill color="emerald">Signed</Pill>
                ) : (
                  <Pill color="amber">Not signed</Pill>
                )}
              </Td>
              <Td>
                <div className="flex justify-end gap-2">
                  <PauseAlertsButton projectId={project.id} alertsPaused={project.alerts_paused} />
                  <GrantVerdict
                    projectId={project.id}
                    lobbying={project.lobbying}
                    buttonContent="Approve or reject"
                    suggestUpdatesOptional={agreement?.recipient_entity_class === 'us_501c3'}
                  />
                </div>
              </Td>
            </Tr>
          )
        })}
      </tbody>
    </Table>
  )
}

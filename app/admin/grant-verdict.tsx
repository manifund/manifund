'use client'

import { Button } from '@/components/button'
import { TextEditor } from '@/components/editor'
import { useTextEditor } from '@/hooks/use-text-editor'
import { Row } from '@/components/layout/row'
import { Modal } from '@/components/modal'
import { HorizontalRadioGroup } from '@/components/radio-group'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Input } from '@/components/input'

const REJECT_MESSAGE_INTRO = 'Manifund has declined to fund this project because we believe it'

const DEFAULT_REJECT_MESSAGES = [
  'is outside of our scope in terms of cause area and mission.',
  'is outside of our scope legally.',
  'has downside risks that we believe make it net negative in expectation.',
  'custom',
]

const DEFAULT_PUBLIC_BENEFITS = [
  'AI safety (technical/scientific research)',
  'AI safety (policy research and advocacy)',
  'AI safety (education, outreach, and acceleration)',
  'Biosecurity (technical/scientific research)',
  'Biosecurity (policy research and advocacy)',
  'Animal welfare',
  'Poverty alleviation',
  'Medical research',
  'Public scientific research',
  'Education',
  'Charity education & advocacy',
  'An established 501c3 charity',
  'Other',
]

const choiceClass = 'flex cursor-pointer items-start gap-2 text-sm text-gray-700'
const radioClass = 'mt-0.5 h-4 w-4 flex-none border-gray-300 text-orange-600 focus:ring-orange-600'

export function GrantVerdict(props: {
  projectId: string
  lobbying: boolean
  buttonContent?: React.ReactNode
  // The recipient said on the agreement that they're a 501(c)(3): pre-tick "updates optional".
  suggestUpdatesOptional?: boolean
}) {
  const { projectId, lobbying, buttonContent, suggestUpdatesOptional } = props
  const [updatesOptional, setUpdatesOptional] = useState(!!suggestUpdatesOptional)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [approveGrant, setApproveGrant] = useState(true)
  const [publicBenefitIdx, setPublicBenefitIdx] = useState<number | null>(null)
  const [publicBenefit, setPublicBenefit] = useState<string>('')
  const [defaultMessage, setDefaultMessage] = useState<string | null>('custom')
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const editor = useTextEditor()
  const verdictOptions = {
    approve: 'Approve',
    reject: 'Reject',
  }

  useEffect(() => {
    if (approveGrant) {
      editor?.commands.setContent('')
    }
  }, [approveGrant])
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size={buttonContent ? '2xs' : undefined}
        color={buttonContent ? 'light-orange' : undefined}
        className={buttonContent ? 'flex items-center whitespace-nowrap' : undefined}
      >
        {buttonContent ?? '🔔'}
      </Button>
      <Modal open={open} setOpen={setOpen}>
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Grant verdict</h1>
          {lobbying && (
            <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              This project involves lobbying.
            </p>
          )}
          <div className="mt-4">
            <HorizontalRadioGroup
              value={approveGrant ? 'approve' : 'reject'}
              onChange={(event) => setApproveGrant(event === 'approve')}
              options={verdictOptions}
            />
          </div>

          {approveGrant && (
            <>
              <fieldset className="mt-6">
                <legend className="text-sm font-medium text-gray-900">
                  This grant benefits the public by funding
                </legend>
                <div className="mt-2 space-y-1.5">
                  {DEFAULT_PUBLIC_BENEFITS.map((benefit, i) => (
                    <label key={benefit} className={choiceClass}>
                      <input
                        type="radio"
                        name="public-benefit"
                        value={benefit}
                        checked={publicBenefitIdx === i}
                        className={radioClass}
                        onChange={() => {
                          setPublicBenefitIdx(i)
                          setPublicBenefit(benefit === 'Other' ? '' : benefit)
                        }}
                      />
                      {benefit}
                    </label>
                  ))}
                </div>
                {publicBenefitIdx !== null &&
                  DEFAULT_PUBLIC_BENEFITS[publicBenefitIdx] === 'Other' && (
                    <Input
                      placeholder="Other public benefit"
                      className="mt-3 w-full"
                      value={publicBenefit}
                      onChange={(event) => setPublicBenefit(event.target.value)}
                    />
                  )}
              </fieldset>
              <label className={`${choiceClass} mt-5`}>
                <input
                  type="checkbox"
                  checked={updatesOptional}
                  onChange={(event) => setUpdatesOptional(event.target.checked)}
                  className={`${radioClass} rounded`}
                />
                The recipient is a 501(c)(3), or a project fiscally sponsored by one
              </label>
            </>
          )}

          {!approveGrant && (
            <fieldset className="mt-6">
              <legend className="text-sm font-medium text-gray-900">
                Manifund has declined to fund this project because we believe it
              </legend>
              <div className="mt-2 space-y-1.5">
                {DEFAULT_REJECT_MESSAGES.map((message) => (
                  <label key={message} className={choiceClass}>
                    <input
                      type="radio"
                      name="reject-message"
                      value={message}
                      checked={message === defaultMessage}
                      className={radioClass}
                      onChange={() => {
                        setDefaultMessage(message)
                        editor?.commands.setContent(
                          `<p>${REJECT_MESSAGE_INTRO} ${message === 'custom' ? '...' : message}</p>`
                        )
                      }}
                    />
                    {message === 'custom' ? '… (write your own below)' : message}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mb-6 mt-6">
            <p className="text-sm font-medium text-gray-900">Reason for the verdict</p>
            <p className="mb-2 mt-0.5 text-sm text-gray-500">
              Posted as an admin comment on the project page. Leave it empty to post nothing.
            </p>
            <TextEditor editor={editor} />
          </div>
          <Row className="justify-between">
            <Button color="gray-outline" loading={isSubmitting} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!publicBenefit && approveGrant}
              loading={isSubmitting}
              onClick={async () => {
                setIsSubmitting(true)
                const response = await fetch('/api/issue-grant-verdict', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    approved: approveGrant,
                    projectId: projectId,
                    adminComment: editor?.getHTML() === '<p></p>' ? null : editor?.getJSON(),
                    publicBenefit: approveGrant ? publicBenefit : null,
                    updatesOptional: approveGrant && updatesOptional,
                  }),
                })
                setIsSubmitting(false)
                if (!response.ok) {
                  const body = await response.json().catch(() => null)
                  toast.error(body?.error ?? 'Failed to issue grant verdict.')
                  return
                }
                const body = await response.json().catch(() => null)
                if (body?.noteError) toast.error(body.noteError, { duration: 15000 })
                setOpen(false)
                router.refresh()
              }}
            >
              {approveGrant ? 'Approve grant' : 'Reject proposal'}
            </Button>
          </Row>
        </div>
      </Modal>
    </>
  )
}

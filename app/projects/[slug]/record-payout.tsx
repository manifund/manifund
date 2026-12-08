'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/button'
import { Modal } from '@/components/modal'
import { Row } from '@/components/layout/row'
import { Col } from '@/components/layout/col'
import { AmountInput } from '@/components/input'
import { formatMoneyPrecise } from '@/utils/formatting'

// O22: once Manifund has paid an org through normal channels, an admin records it against the org's placeholder.
export function RecordPayout(props: { projectId: string; owed: number }) {
  const { projectId, owed } = props
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState<number | undefined>(owed)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const router = useRouter()

  const record = async () => {
    setIsSubmitting(true)
    setErrorMessage(null)
    try {
      const res = await fetch('/api/record-placeholder-payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, amount }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setErrorMessage(body?.error ?? 'Something went wrong.')
        return
      }
      setOpen(false)
      router.refresh()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <Button size="2xs" color="light-orange" onClick={() => setOpen(true)}>
        Record payment
      </Button>
      <Modal open={open} setOpen={setOpen}>
        <Col className="gap-4 p-3">
          <h2 className="text-lg font-semibold text-gray-900">Record a payment to the org</h2>
          <p className="text-gray-600">
            Only once the money has actually been sent, outside Manifund. This deducts it from what
            Manifund holds for this org ({formatMoneyPrecise(owed)}).
          </p>
          <AmountInput amount={amount} onChangeAmount={setAmount} allowFloat />
          {errorMessage && <p className="text-sm text-rose-600">{errorMessage}</p>}
          <Row className="justify-between">
            <Button color="gray-outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              onClick={record}
              loading={isSubmitting}
              disabled={!amount || amount > owed + 0.005}
            >
              Record {amount ? formatMoneyPrecise(amount) : 'payment'}
            </Button>
          </Row>
        </Col>
      </Modal>
    </>
  )
}

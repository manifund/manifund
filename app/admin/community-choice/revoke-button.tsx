'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/button'

// Revoke an allowance (it stops counting toward the person's remaining allowance and the cap), with a reason shown to
// the person, or undo that. On a revoked allowance, "Reason" changes the reason without unrevoking.
export function RevokeAllowanceButton(props: { id: string; revoked: boolean; reason?: string }) {
  const { id, revoked, reason } = props
  return (
    <div className="flex gap-1">
      {revoked && <AllowanceAction id={id} action="revoke" label="Reason" reason={reason} />}
      <AllowanceAction
        id={id}
        action={revoked ? 'unrevoke' : 'revoke'}
        label={revoked ? 'Unrevoke' : 'Revoke'}
      />
    </div>
  )
}

function AllowanceAction(props: {
  id: string
  action: 'revoke' | 'unrevoke'
  label: string
  reason?: string
}) {
  const { id, action, label, reason } = props
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  return (
    <Button
      size="2xs"
      color={action === 'revoke' ? 'rose-outline' : 'gray'}
      loading={busy}
      onClick={async () => {
        let newReason: string | undefined
        if (action === 'revoke') {
          const input = window.prompt(
            'Reason, shown to the person on their claim page (optional):',
            reason ?? ''
          )
          if (input === null) return
          newReason = input
        }
        setBusy(true)
        const res = await fetch(`/api/fund-allowances/${id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, reason: newReason }),
        })
        setBusy(false)
        if (!res.ok) {
          toast.error((await res.json().catch(() => ({}))).error ?? 'Failed')
          return
        }
        toast.success(
          action === 'unrevoke'
            ? 'Allowance restored'
            : label === 'Reason'
              ? 'Reason saved'
              : 'Allowance revoked'
        )
        router.refresh()
      }}
    >
      {label}
    </Button>
  )
}

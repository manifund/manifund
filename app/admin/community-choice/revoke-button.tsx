'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/button'

// Revoke an allowance (it stops counting toward the person's remaining allowance and the cap), or undo that.
export function RevokeAllowanceButton(props: { id: string; revoked: boolean }) {
  const { id, revoked } = props
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  const action = revoked ? 'unrevoke' : 'revoke'
  return (
    <Button
      size="2xs"
      color={revoked ? 'gray' : 'rose-outline'}
      loading={busy}
      onClick={async () => {
        setBusy(true)
        const res = await fetch(`/api/fund-allowances/${id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        })
        setBusy(false)
        if (!res.ok) {
          toast.error((await res.json().catch(() => ({}))).error ?? 'Failed')
          return
        }
        toast.success(revoked ? 'Allowance restored' : 'Allowance revoked')
        router.refresh()
      }}
    >
      {revoked ? 'Unrevoke' : 'Revoke'}
    </Button>
  )
}

'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/button'

// One admin action on progress-update accountability (app/api/update-accountability).
export function UpdateActionButton(props: {
  action: 'followed_up' | 'mark_overdue' | 'clear' | 'updates_optional' | 'mark_seen'
  projectId?: string
  commentId?: string
  label: string
  color?: 'gray' | 'rose' | 'light-orange' | 'gray-outline'
  confirm?: string
}) {
  const { action, projectId, commentId, label, color = 'gray', confirm } = props
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  return (
    <Button
      size="2xs"
      color={color}
      loading={busy}
      onClick={async () => {
        if (confirm && !window.confirm(confirm)) return
        setBusy(true)
        const res = await fetch('/api/update-accountability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, projectId, commentId }),
        })
        setBusy(false)
        const body = await res.json().catch(() => ({}))
        if (!res.ok) {
          toast.error(body.error ?? 'Failed')
          return
        }
        if (body.noteError) toast.error(`Marked, but the admin note failed: ${body.noteError}`)
        router.refresh()
      }}
    >
      {label}
    </Button>
  )
}

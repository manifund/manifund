'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/button'
import { Modal } from '@/components/modal'

// Marks a project's report overdue (P30). The admin writes the note posted publicly on the
// project, which says why.
export function MarkOverdueButton(props: { projectId: string; title: string }) {
  const { projectId, title } = props
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()

  const submit = async () => {
    setBusy(true)
    const res = await fetch('/api/update-accountability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_overdue', projectId, note }),
    })
    setBusy(false)
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast.error(body.error ?? 'Failed')
      return
    }
    if (body.noteError) toast.error(`Marked, but the admin note failed: ${body.noteError}`)
    setOpen(false)
    setNote('')
    router.refresh()
  }

  return (
    <>
      <Button
        size="2xs"
        color="override"
        className="bg-rose-50 text-rose-700 hover:bg-rose-100"
        onClick={() => setOpen(true)}
      >
        Mark report overdue
      </Button>
      <Modal open={open} setOpen={setOpen}>
        <h3 className="text-base font-semibold text-gray-900">
          Mark &ldquo;{title}&rdquo; overdue
        </h3>
        <p className="mt-1 text-sm text-gray-600">
          This is public: the project gets a &ldquo;Report overdue&rdquo; pill and can&apos;t take
          donations, and its creator can&apos;t withdraw or create projects until they post an
          update. Your note is posted on the project as an admin note.
        </p>
        <textarea
          autoFocus
          rows={6}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Admin note, posted publicly on the project"
          className="mt-3 w-full rounded-md border-gray-300 text-sm shadow-sm focus:border-orange-500 focus:ring-orange-500"
        />
        <div className="mt-3 flex justify-end gap-2">
          <Button size="sm" color="gray-outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button size="sm" color="rose" loading={busy} disabled={!note.trim()} onClick={submit}>
            Mark overdue and post note
          </Button>
        </div>
      </Modal>
    </>
  )
}

'use client'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/button'
import { useSupabase } from '@/db/supabase-provider'
import { dollars } from './utils'

const field =
  'h-9 w-full rounded-md border-gray-300 text-sm placeholder-gray-400 focus:border-orange-500 focus:ring-orange-500'

// Moves money from one account to another by hand (L15). Every name is looked up first: a typo in
// the project would otherwise turn a project donation into a gift to the person.
export function CreateTxn() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [slug, setSlug] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()
  const { supabase } = useSupabase()
  const dollarsToSend = Number(amount)
  const ready = !!from.trim() && !!to.trim() && dollarsToSend > 0

  const profileId = async (username: string) =>
    (await supabase.from('profiles').select('id').eq('username', username).maybeSingle()).data?.id
  const projectIdOf = async (projectSlug: string) =>
    (await supabase.from('projects').select('id').eq('slug', projectSlug).maybeSingle()).data?.id

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ready || isSubmitting) return
    setIsSubmitting(true)
    try {
      const [fromId, toId, projectId] = await Promise.all([
        profileId(from.trim()),
        profileId(to.trim()),
        slug.trim() ? projectIdOf(slug.trim()) : undefined,
      ])
      const missing = !fromId
        ? `No account with the username “${from.trim()}”`
        : !toId
          ? `No account with the username “${to.trim()}”`
          : slug.trim() && !projectId
            ? `No project with the slug “${slug.trim()}”`
            : null
      if (missing) {
        toast.error(missing)
        return
      }
      const res = await fetch('/api/transfer-money', {
        method: 'POST',
        body: JSON.stringify({ fromId, toId, amount: dollarsToSend, projectId }),
      })
      if (!res.ok) {
        // Late failures (an email, say) come after the txn is saved, so point at the list.
        toast.error(
          (await res.text()) ||
            'Something failed. Check that the sender has the balance, and the list below before trying again.'
        )
        router.refresh()
        return
      }
      toast.success(`Sent ${dollars(dollarsToSend)} from @${from.trim()} to @${to.trim()}`)
      setFrom('')
      setTo('')
      setAmount('')
      setSlug('')
      router.refresh()
    } catch {
      toast.error('The request failed. Check the list below before trying again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-medium text-gray-900">Create a transaction</h2>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_8rem_1.4fr_auto]">
        <Field label="From (username)">
          <input value={from} onChange={(e) => setFrom(e.target.value)} className={field} />
        </Field>
        <Field label="To (username)">
          <input value={to} onChange={(e) => setTo(e.target.value)} className={field} />
        </Field>
        <Field label="Amount in USD">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
            className={field}
          />
        </Field>
        <Field label="Project slug (optional)">
          <input value={slug} onChange={(e) => setSlug(e.target.value)} className={field} />
        </Field>
        <Button type="submit" size="sm" disabled={!ready} loading={isSubmitting}>
          {isSubmitting ? 'Creating…' : 'Create txn'}
        </Button>
      </div>
    </form>
  )
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs text-gray-500">
      <span className="mb-1 block">{props.label}</span>
      {props.children}
    </label>
  )
}

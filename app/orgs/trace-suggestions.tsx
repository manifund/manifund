'use client'
import { useEffect, useState } from 'react'
import { SignInButton } from '@/components/sign-in-button'
import { formatCompactMoney } from '@/utils/org-funding'
import { OrgLogo } from './org-logo'

type Suggestion = { slug: string; name: string; website: string | null; received: number }
type RequestState = 'sending' | 'sent' | 'signin' | 'failed'

const hostname = (url: string) =>
  url
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')

// O21: when a search finds no org on the page, orgs Trace knows by that name, each with a request to add it.
export function TraceSuggestions(props: { q: string }) {
  const q = props.q.trim()
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null)
  const [requests, setRequests] = useState<Record<string, RequestState>>({})

  useEffect(() => {
    setSuggestions(null)
    if (q.length < 2) return
    let stale = false
    // Wait for typing to pause before searching.
    const timer = setTimeout(() => {
      fetch(`/api/orgs/trace-search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json() as Promise<{ suggestions: Suggestion[] }>)
        .then((body) => {
          if (!stale) setSuggestions(body.suggestions)
        })
        .catch(() => {
          if (!stale) setSuggestions([])
        })
    }, 300)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [q])

  const request = async (slug: string) => {
    setRequests((r) => ({ ...r, [slug]: 'sending' }))
    const response = await fetch('/api/orgs/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ traceSlug: slug }),
    }).catch(() => undefined)
    const state: RequestState = response?.ok
      ? 'sent'
      : response?.status === 401
        ? 'signin'
        : 'failed'
    setRequests((r) => ({ ...r, [slug]: state }))
  }

  if (!suggestions || suggestions.length === 0) return null
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <div className="mb-2 text-[13px] text-gray-500">
        Not on this page yet, but in{' '}
        <a href="https://trace.manifund.org" className="text-orange-600 hover:underline">
          Trace
        </a>
        :
      </div>
      <ul className="divide-y divide-gray-100 rounded-lg bg-white shadow-sm">
        {suggestions.map((org) => {
          const state = requests[org.slug]
          return (
            <li key={org.slug} className="flex items-center gap-3 px-4 py-3">
              <OrgLogo
                org={{ name: org.name, logo_url: null, trace_slug: org.slug }}
                className="h-9 w-9 rounded-md text-[10px]"
              />
              <div className="min-w-0 flex-1">
                <a
                  href={`https://trace.manifund.org/orgs/${org.slug}`}
                  className="block truncate text-sm font-normal text-gray-900 hover:underline"
                >
                  {org.name}
                </a>
                <div className="truncate text-xs text-gray-500">
                  {[
                    org.website && hostname(org.website),
                    org.received > 0 && `${formatCompactMoney(org.received)} in tracked funding`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              {state === 'sent' ? (
                <span className="flex-none text-[13px] text-emerald-600">Requested</span>
              ) : state === 'signin' ? (
                <SignInButton buttonText="Sign in to request" className="flex-none" />
              ) : (
                <button
                  type="button"
                  onClick={() => void request(org.slug)}
                  disabled={state === 'sending'}
                  className="flex-none rounded-md bg-orange-100 px-3 py-1.5 text-[13px] text-orange-600 hover:bg-orange-200 disabled:opacity-50"
                >
                  {state === 'failed' ? 'Try again' : 'Request to add'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

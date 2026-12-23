'use client'

import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

// Search and filters live in the URL (?q=, ?stage=...), so a filtered list can be bookmarked or
// sent to someone, and the server only reads the rows it shows.

function useSetParam() {
  const router = useRouter()
  const pathname = usePathname() ?? ''
  const searchParams = useSearchParams()
  const [pending, startTransition] = useTransition()
  const setParam = (name: string, value: string) => {
    const params = new URLSearchParams(searchParams?.toString() ?? '')
    if (value) params.set(name, value)
    else params.delete(name)
    params.delete('page') // a different list: back to its first page
    const query = params.toString()
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname))
  }
  return { value: (name: string) => searchParams?.get(name) ?? '', setParam, pending }
}

export function SearchBox(props: { placeholder: string }) {
  const { value, setParam, pending } = useSetParam()
  const [text, setText] = useState(value('q'))
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const search = (next: string, wait: number) => {
    setText(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setParam('q', next.trim()), wait)
  }
  return (
    <div className="relative w-full sm:w-80">
      <MagnifyingGlassIcon
        aria-hidden
        className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400"
      />
      <input
        type="text"
        value={text}
        aria-label={props.placeholder}
        placeholder={props.placeholder}
        onChange={(e) => search(e.target.value, 250)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') search(text, 0)
          if (e.key === 'Escape') search('', 0)
        }}
        className="h-9 w-full rounded-md border-gray-300 bg-white pl-8 pr-8 text-sm placeholder-gray-400 focus:border-orange-500 focus:ring-orange-500"
      />
      {pending ? (
        <span
          role="status"
          aria-label="Searching"
          className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin rounded-full border-2 border-gray-200 border-t-orange-500"
        />
      ) : (
        text && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => search('', 0)}
            className="absolute right-2 top-2 rounded p-0.5 text-gray-400 hover:text-gray-700"
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        )
      )}
    </div>
  )
}

export function FilterSelect(props: {
  name: string
  label: string // for screen readers: the options say what they are
  options: { value: string; label: string }[] // '' is the default
}) {
  const { value, setParam, pending } = useSetParam()
  return (
    <select
      aria-label={props.label}
      value={value(props.name)}
      disabled={pending}
      onChange={(e) => setParam(props.name, e.target.value)}
      className="h-9 rounded-md border-gray-300 bg-white py-0 pl-3 pr-8 text-sm text-gray-700 focus:border-orange-500 focus:ring-orange-500"
    >
      {props.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

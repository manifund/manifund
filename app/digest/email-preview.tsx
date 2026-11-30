'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import { useRouter } from 'next/navigation'

type View = 'web' | 'mobile' | 'text'
const VIEWS: { id: View; label: string }[] = [
  { id: 'web', label: 'Web' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'text', label: 'Plain text' },
]
const VIEW_KEY = 'digest-preview-view'

// Postmark fills the unsubscribe link at send time; links open outside the preview
const prepareHtml = (html: string) =>
  html
    .replace(/\{\{\{\s*pm:unsubscribe\s*\}\}\}/g, '#')
    .replace('<head>', '<head><base target="_blank">')

export function EmailPreview(props: {
  from: string
  subject: string
  when: string
  html: string
  text: string
  note: string | null
}) {
  const { from, subject, when, html, text, note } = props
  const [view, setView] = useState<View>('web')
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY) as View | null
      if (saved && VIEWS.some((v) => v.id === saved)) setView(saved)
    } catch {}
  }, [])
  const choose = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {}
  }

  return (
    <section aria-label="Email preview" className="min-w-0">
      <header className="rounded-t-lg border border-b-0 border-gray-200 bg-white px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-medium leading-snug text-gray-900">{subject}</p>
            <p className="mt-0.5 truncate text-sm font-light text-gray-600">{from}</p>
          </div>
          <div
            role="radiogroup"
            aria-label="Preview as"
            className="flex shrink-0 rounded-md bg-gray-100 p-0.5"
          >
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="radio"
                aria-checked={view === v.id}
                onClick={() => choose(v.id)}
                className={clsx(
                  'rounded px-3 py-1 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-500',
                  view === v.id
                    ? 'bg-white font-medium text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs font-light text-gray-500">{when}</p>
        {note && <p className="mt-1 text-xs font-light text-gray-500">{note}</p>}
      </header>

      <div className="overflow-hidden rounded-b-lg border border-gray-200 bg-stone-200 px-2 py-6 sm:px-6">
        {view === 'web' && <AutoHeightFrame html={html} />}
        {view === 'mobile' && <Phone html={html} />}
        {view === 'text' && (
          <pre className="mx-auto max-w-[600px] whitespace-pre-wrap break-words rounded-lg bg-white p-5 font-mono text-[13px] leading-relaxed text-gray-800">
            {text}
          </pre>
        )}
      </div>
    </section>
  )
}

// Web: the email at full width, as tall as its content
function AutoHeightFrame(props: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const [height, setHeight] = useState(900)
  const fit = useCallback(() => {
    const doc = ref.current?.contentDocument
    if (!doc?.body) return
    setHeight(doc.documentElement.scrollHeight)
    // Images arriving late change the height
    observer.current?.disconnect()
    observer.current = new ResizeObserver(() => setHeight(doc.documentElement.scrollHeight))
    observer.current.observe(doc.body)
  }, [])
  useEffect(() => () => observer.current?.disconnect(), [])
  return (
    <iframe
      ref={ref}
      title="Weekly digest email"
      srcDoc={prepareHtml(props.html)}
      onLoad={fit}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      style={{ height }}
      className="mx-auto block w-full max-w-[680px] rounded-lg bg-[#f9f9f9]"
    />
  )
}

// Mobile: a 375pt-wide phone screen that scrolls inside, as a mail app would show it
function Phone(props: { html: string }) {
  return (
    <div className="mx-auto w-fit rounded-[2.75rem] bg-gray-900 p-3 shadow-xl">
      <div className="relative overflow-hidden rounded-[2.1rem] bg-white">
        <div aria-hidden className="flex h-8 items-center justify-center bg-white">
          <span className="h-[18px] w-24 rounded-full bg-gray-900" />
        </div>
        <iframe
          title="Weekly digest email on a phone"
          srcDoc={prepareHtml(props.html)}
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          className="block h-[min(720px,75vh)] w-[min(375px,calc(100vw-4.5rem))] bg-[#f9f9f9]"
        />
      </div>
    </div>
  )
}

// Left and right arrow keys step through the weeks; the chosen week scrolls into view
export function WeekKeys(props: { older: string | null; newer: string | null }) {
  const router = useRouter()
  const { older, newer } = props
  useEffect(() => {
    document
      .querySelector('nav[aria-label="Digest weeks"] [aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        target?.closest('input, textarea, select, [contenteditable]')
      )
        return
      const href = e.key === 'ArrowLeft' ? older : e.key === 'ArrowRight' ? newer : null
      if (!href) return
      e.preventDefault()
      router.push(href, { scroll: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [older, newer, router])
  return null
}

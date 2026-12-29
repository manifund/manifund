import clsx from 'clsx'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { CircleStackIcon } from '@heroicons/react/20/solid'

// The building blocks every admin page shares: a heading, a table, pills, page links.

export function PageHeader(props: {
  title: string
  count?: number | null
  description?: ReactNode
  children?: ReactNode // the page's own actions, on the right
}) {
  const { title, count, description, children } = props
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-gray-900">
          {title}
          {count != null && (
            <span className="ml-2 font-normal tabular-nums text-gray-400">
              {count.toLocaleString('en-US')}
            </span>
          )}
        </h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-gray-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

export function Table(props: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className={clsx('w-full text-left text-sm text-gray-700', props.className)}>
        {props.children}
      </table>
    </div>
  )
}

export function Th(props: { children?: ReactNode; right?: boolean; className?: string }) {
  return (
    <th
      scope="col"
      className={clsx(
        'whitespace-nowrap border-b border-gray-200 px-3 py-2 text-xs font-medium text-gray-500 first:pl-4 last:pr-4',
        props.right && 'text-right',
        props.className
      )}
    >
      {props.children}
    </th>
  )
}

export function Tr(props: { children: ReactNode; className?: string }) {
  return (
    <tr
      className={clsx('border-b border-gray-100 last:border-0 hover:bg-gray-50', props.className)}
    >
      {props.children}
    </tr>
  )
}

export function Td(props: {
  children?: ReactNode
  right?: boolean // numbers
  className?: string
  title?: string
}) {
  return (
    <td
      title={props.title}
      className={clsx(
        'px-3 py-2 first:pl-4 last:pr-4',
        props.right && 'whitespace-nowrap text-right tabular-nums',
        props.className
      )}
    >
      {props.children}
    </td>
  )
}

const PILL_COLORS = {
  gray: 'bg-gray-100 text-gray-600',
  amber: 'bg-amber-100 text-amber-800',
  rose: 'bg-rose-100 text-rose-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  blue: 'bg-sky-50 text-sky-700',
}
export type PillColor = keyof typeof PILL_COLORS
export function Pill(props: { children: ReactNode; color?: PillColor }) {
  return (
    <span
      className={clsx(
        'inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs',
        PILL_COLORS[props.color ?? 'gray']
      )}
    >
      {props.children}
    </span>
  )
}

// An empty queue or search.
export function Empty(props: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-gray-300 px-4 py-10 text-center text-sm text-gray-500">
      {props.children}
    </p>
  )
}

export const linkClass = 'font-medium text-gray-900 hover:text-orange-600 hover:underline'

// A person, as their name with the username beside it.
export function PersonLink(props: { username?: string | null; name?: string | null }) {
  const { username, name } = props
  if (!username) return <span className="text-gray-400">—</span>
  return (
    <Link prefetch={false} href={`/${username}`} className="group" title={`@${username}`}>
      <span className="text-gray-900 group-hover:text-orange-600 group-hover:underline">
        {name || username}
      </span>
      {name && name !== username && <span className="ml-1.5 text-gray-400">@{username}</span>}
    </Link>
  )
}

// A row's own page in Supabase's table editor.
export function DatabaseLink(props: { href: string }) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      title="Open this row in Supabase"
      aria-label="Open this row in Supabase"
      className="inline-block align-middle text-gray-300 hover:text-orange-600"
    >
      <CircleStackIcon className="h-4 w-4" />
    </a>
  )
}

// The day, with the exact UTC time on hover.
export function Day(props: { date: string | null }) {
  if (!props.date) return null
  const date = new Date(props.date)
  return (
    <time dateTime={props.date} title={date.toUTCString()} className="whitespace-nowrap">
      {date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })}
    </time>
  )
}

type Params = Record<string, string | undefined>
export function hrefWith(path: string, params: Params) {
  const query = new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => !!entry[1])
  ).toString()
  return query ? `${path}?${query}` : path
}

export function Pager(props: {
  path: string
  params: Params // the current search and filters, kept on every page
  page: number
  perPage: number
  total: number
}) {
  const { path, params, page, perPage, total } = props
  if (total <= perPage) return null
  const last = Math.ceil(total / perPage)
  const step = (label: string, to: number) =>
    to >= 1 && to <= last ? (
      <Link
        href={hrefWith(path, { ...params, page: to > 1 ? String(to) : undefined })}
        className="rounded-md border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50"
      >
        {label}
      </Link>
    ) : (
      <span className="rounded-md border border-gray-200 px-3 py-1.5 text-gray-300">{label}</span>
    )
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
      <span className="tabular-nums text-gray-500">
        {((page - 1) * perPage + 1).toLocaleString('en-US')} to{' '}
        {Math.min(page * perPage, total).toLocaleString('en-US')} of {total.toLocaleString('en-US')}
      </span>
      <div className="flex gap-2">
        {step('Previous', page - 1)}
        {step('Next', page + 1)}
      </div>
    </nav>
  )
}

// Two or more views of one page, as links.
export function ViewTabs(props: {
  tabs: { label: string; href: string; count?: number }[]
  current: string
}) {
  return (
    <div className="mb-4 flex gap-5 border-b border-gray-200 text-sm">
      {props.tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === props.current ? 'page' : undefined}
          className={clsx(
            '-mb-px border-b-2 pb-2 font-medium',
            tab.href === props.current
              ? 'border-orange-500 text-gray-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          )}
        >
          {tab.label}
          {tab.count != null && (
            <span className="ml-1.5 font-normal tabular-nums text-gray-400">{tab.count}</span>
          )}
        </Link>
      ))}
    </div>
  )
}

'use client'
import { ReactNode } from 'react'
import { MiniProfile } from '@/db/profile'
import { formatMoney } from '@/utils/formatting'
import { fundPath } from '@/utils/funds'
import { differenceInDays, format, formatDistanceToNowStrict } from 'date-fns'
import { Avatar } from './avatar'
import { SiteLink } from './site-link'
import { UserBadge } from './user-link'

// One offer or donation as a compact row: who gave on top, "via <fund>" under it (F16), the amount and when on the
// right, then any actions (delete, trade, reply). Fits on a phone without wrapping.
export function GiftRow(props: {
  profile: MiniProfile
  actor?: MiniProfile | null
  projectCreatorId?: string
  amount: number
  detail?: ReactNode
  date: string
  actions?: ReactNode
  children?: ReactNode
}) {
  const { profile, actor, projectCreatorId, amount, detail, date, actions, children } = props
  const fund = actor && profile.type === 'fund' ? profile : null
  const person = fund && actor ? actor : profile
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <Avatar username={person.username} avatarUrl={person.avatar_url} id={person.id} size={9} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1">
            <SiteLink
              href={`/${person.username}`}
              className="truncate text-sm font-medium text-gray-900 hover:underline"
            >
              {person.full_name}
            </SiteLink>
            <UserBadge username={person.username} />
          </div>
          {fund && (
            <div className="flex min-w-0 items-center gap-2 text-xs text-gray-500">
              <span className="truncate">
                via{' '}
                <SiteLink href={fundPath(fund.username)} className="text-gray-600 hover:underline">
                  {fund.full_name}
                </SiteLink>
              </span>
              {projectCreatorId === person.id && (
                <span className="shrink-0 rounded-full bg-gray-100 px-2 py-px text-gray-600">
                  own project
                </span>
              )}
            </div>
          )}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-semibold tabular-nums text-gray-900">
            {formatMoney(amount)}
          </div>
          {detail && <div className="text-xs tabular-nums text-gray-500">{detail}</div>}
          <div className="text-xs tabular-nums text-gray-500">
            <ShortTime date={date} />
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </li>
  )
}

// "5m ago", "3h ago", "12d ago"; past a month, the date ("Mar 4", or "Mar 2025" in another year).
export function ShortTime(props: { date: string }) {
  const date = new Date(props.date)
  const now = new Date()
  let text: string
  if (differenceInDays(now, date) >= 30) {
    text = format(date, date.getFullYear() === now.getFullYear() ? 'MMM d' : 'MMM yyyy')
  } else {
    const [n, unit] = formatDistanceToNowStrict(date).split(' ')
    text = unit.startsWith('second') ? 'just now' : `${n}${unit[0]} ago`
  }
  // Relative times drift between server render and hydration; keep the server's text
  return (
    <span suppressHydrationWarning title={date.toLocaleString()}>
      {text}
    </span>
  )
}

import { Suspense } from 'react'
import Link from 'next/link'
import { unstable_cache } from 'next/cache'
import clsx from 'clsx'
import { createAdminClient } from '@/db/edge'
import { buildWeeklyDigest, BuiltDigest, DIGEST_FROM } from '@/utils/weekly-digest'
import {
  digestWeeks,
  formatDay,
  formatMonth,
  formatShortDay,
  formatSendTime,
  DigestWeek,
} from './weeks'
import { EmailPreview, WeekKeys } from './email-preview'

export const metadata = {
  title: 'Weekly digest',
  description: "Manifund's weekly email: this week's preview and past issues.",
}

// Past weeks are cached per deploy, so they always reflect the current digest code
const buildPastDigest = unstable_cache(
  async (key: string, sentAtIso: string): Promise<BuiltDigest> =>
    buildWeeklyDigest(createAdminClient(), new Date(sentAtIso)),
  ['weekly-digest-archive', process.env.VERCEL_GIT_COMMIT_SHA ?? 'local'],
  { revalidate: 60 * 60 * 24 }
)

export default async function DigestPage(props: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await props.searchParams
  const { nextSend, past } = digestWeeks()
  const selected = past.find((w) => w.key === week) ?? null

  return (
    <div className="px-4 pb-16 pt-6 lg:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Weekly digest</h1>
      <p className="mt-1 max-w-xl text-sm font-light text-gray-600">
        The email that goes out every Monday to regrantors, donors and active members. Past weeks
        are rebuilt with today&apos;s digest code, so you can see how changes would have played out.
      </p>

      <div className="mt-6 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-6">
        <WeekList past={past} selected={selected} nextSend={nextSend} />
        <Suspense key={selected?.key ?? 'now'} fallback={<PreviewSkeleton />}>
          <Preview selected={selected} nextSend={nextSend} />
        </Suspense>
      </div>
    </div>
  )
}

async function Preview(props: { selected: DigestWeek | null; nextSend: Date }) {
  const { selected, nextSend } = props
  const digest = selected
    ? await buildPastDigest(selected.key, selected.sentAt.toISOString())
    : await buildWeeklyDigest(createAdminClient())
  return (
    <EmailPreview
      from={DIGEST_FROM}
      subject={digest.subject}
      when={
        selected
          ? `Rebuilt as of ${formatSendTime(selected.sentAt)}`
          : `Next send ${formatSendTime(nextSend)}. Showing the past 7 days as of right now.`
      }
      html={digest.htmlBody}
      text={digest.textBody}
      note={
        selected
          ? 'Projects, comments, grants, AI ratings and amounts raised are as of that Monday. Karma, votes, reactions and names are today’s.'
          : null
      }
    />
  )
}

function WeekList(props: { past: DigestWeek[]; selected: DigestWeek | null; nextSend: Date }) {
  const { past, selected, nextSend } = props
  const index = selected ? past.indexOf(selected) : -1
  const newer = index === 0 ? '/digest' : index > 0 ? `/digest?week=${past[index - 1].key}` : null
  const older = index < past.length - 1 ? `/digest?week=${past[index + 1].key}` : null

  const row = (href: string, active: boolean, title: string, sub: string | null, key: string) => (
    <li key={key} className="shrink-0 lg:shrink">
      <Link
        href={href}
        scroll={false}
        aria-current={active ? 'page' : undefined}
        className={clsx(
          'block rounded-md border-l-2 px-3 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-500',
          active ? 'border-orange-600 bg-white shadow-sm' : 'border-transparent hover:bg-white/70'
        )}
      >
        <span
          className={clsx(
            'block whitespace-nowrap text-sm',
            active ? 'font-medium text-gray-900' : 'text-gray-700'
          )}
        >
          {title}
        </span>
        {sub && (
          <span className="block whitespace-nowrap text-xs font-light text-gray-500">{sub}</span>
        )}
      </Link>
    </li>
  )

  return (
    <nav aria-label="Digest weeks" className="mb-5 lg:mb-0">
      <div className="mb-2 flex items-center justify-between lg:hidden">
        <span className="text-sm text-gray-500">
          {selected ? formatDay(selected.sentAt) : 'Upcoming'}
        </span>
        <div className="flex gap-1">
          <StepLink href={older} label="Older" />
          <StepLink href={newer} label="Newer" />
        </div>
      </div>
      <ol className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:sticky lg:top-4 lg:mx-0 lg:max-h-[calc(100vh-2rem)] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:px-0">
        {row('/digest', !selected, 'Upcoming', `Sends ${formatDay(nextSend)}`, 'now')}
        {past.map((w, i) => {
          const month = formatMonth(w.sentAt)
          const header = (i === 0 || formatMonth(past[i - 1].sentAt) !== month) && (
            <li
              key={`m-${w.key}`}
              aria-hidden
              className="hidden px-3 pb-1 pt-4 text-xs text-gray-400 lg:block"
            >
              {month}
            </li>
          )
          return [
            header,
            row(
              `/digest?week=${w.key}`,
              selected?.key === w.key,
              formatShortDay(w.sentAt),
              null,
              w.key
            ),
          ]
        })}
      </ol>
      <WeekKeys older={older} newer={newer} />
    </nav>
  )
}

function StepLink(props: { href: string | null; label: string }) {
  const cls = 'rounded-md border px-3 py-1 text-sm'
  return props.href ? (
    <Link
      href={props.href}
      scroll={false}
      className={clsx(cls, 'border-gray-300 bg-white text-gray-700 hover:border-gray-400')}
    >
      {props.label}
    </Link>
  ) : (
    <span className={clsx(cls, 'border-gray-200 text-gray-300')}>{props.label}</span>
  )
}

function PreviewSkeleton() {
  return (
    <div aria-busy className="min-w-0">
      <div className="h-[72px] animate-pulse rounded-t-lg bg-white" />
      <div className="rounded-b-lg bg-stone-200 p-6">
        <div className="mx-auto h-[900px] max-w-[600px] animate-pulse rounded-lg bg-white/70" />
      </div>
      <p className="mt-3 text-center text-sm text-gray-500">
        Building this week&apos;s digest. This runs the same queries as the real send, so it takes a
        few seconds.
      </p>
    </div>
  )
}

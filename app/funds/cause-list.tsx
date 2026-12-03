import Image from 'next/image'
import { canOptimizeImage } from '@/utils/images'
import Link from 'next/link'
import { orderBy } from 'es-toolkit'
import { countVisibleProjects, FullCause } from '@/db/cause'
import type { FundSummary } from '@/db/fund'
import { fundPath } from '@/utils/funds'
import { FUND_PAGES } from './fund-pages'

// F10: the causes under the funds on /funds (formerly /causes): open calls, topics, then past programs,
// which also hold the funds marked `past` in fund-pages.ts
export function CauseList(props: { causes: FullCause[]; pastFunds: FundSummary[] }) {
  const { causes, pastFunds } = props
  const withProjects = causes.filter((c) => !c.prize || countVisibleProjects(c) > 0)
  const openCalls = withProjects.filter((c) => c.prize && c.open)
  const topics = withProjects.filter((c) => !c.prize)
  // No close date is stored, so the newest project stands in for when a program closed
  const past = orderBy(
    withProjects.filter((c) => c.prize && !c.open),
    [(c) => c.projects.reduce((latest, p) => (p.created_at > latest ? p.created_at : latest), '')],
    ['desc']
  )
  return (
    <div id="causes" className="mt-16 scroll-mt-6 space-y-12">
      {openCalls.length > 0 && (
        <CauseGroup title="Open calls">
          {openCalls.map((cause) => (
            <CauseTile key={cause.slug} cause={cause} open />
          ))}
        </CauseGroup>
      )}
      <CauseGroup title="Causes">
        {topics.map((cause) => (
          <CauseTile key={cause.slug} cause={cause} />
        ))}
      </CauseGroup>
      {past.length + pastFunds.length > 0 && (
        <CauseGroup title="Past programs">
          {pastFunds.map(({ fund, grantCount }) => (
            <Tile
              key={fund.id}
              href={fundPath(fund.username)}
              image={FUND_PAGES[fund.username]?.cover ?? fund.avatar_url}
              title={fund.full_name}
              meta={`${grantCount.toLocaleString('en-US')} ${grantCount === 1 ? 'grant' : 'grants'}`}
            />
          ))}
          {past.map((cause) => (
            <CauseTile key={cause.slug} cause={cause} />
          ))}
        </CauseGroup>
      )}
    </div>
  )
}

function CauseGroup(props: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-normal tracking-tight text-gray-900">{props.title}</h2>
      <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-3">
        {props.children}
      </div>
    </section>
  )
}

function CauseTile(props: { cause: FullCause; open?: boolean }) {
  const { cause, open } = props
  const count = countVisibleProjects(cause)
  return (
    <Tile
      href={`/causes/${cause.slug}`}
      image={cause.header_image_url}
      title={cause.title}
      open={open}
      meta={`${count.toLocaleString('en-US')} ${count === 1 ? 'project' : 'projects'}`}
    />
  )
}

function Tile(props: {
  href: string
  image?: string | null
  title: string
  meta: string
  open?: boolean
}) {
  const { href, image, title, meta, open } = props
  return (
    <Link
      href={href}
      className="group flex items-center gap-3.5 rounded-xl bg-white p-2.5 pr-4 font-light shadow-sm transition-shadow duration-150 hover:shadow-[0_4px_12px_rgba(17,24,39,0.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500"
    >
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-amber-200 via-orange-300 to-rose-400">
        {image && (
          <Image
            src={image}
            alt=""
            fill
            sizes="56px"
            unoptimized={!canOptimizeImage(image)}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <div className="min-w-0">
        <div className="truncate font-normal leading-snug text-gray-900">{title}</div>
        <div className="mt-0.5 flex gap-2.5 text-[13px] text-gray-500">
          {open && <span className="text-emerald-700">Taking applications</span>}
          <span>{meta}</span>
        </div>
      </div>
    </Link>
  )
}

import Image from 'next/image'
import Link from 'next/link'
import { orderBy } from 'es-toolkit'
import { countVisibleProjects, FullCause } from '@/db/cause'

// F10: the causes under the funds on /funds (formerly /causes): open calls, topics, then past programs
export function CauseList(props: { causes: FullCause[] }) {
  const { causes } = props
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
      {past.length > 0 && (
        <CauseGroup title="Past programs">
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
    <Link
      href={`/causes/${cause.slug}`}
      className="group flex items-center gap-3.5 rounded-xl bg-white p-2.5 pr-4 font-light shadow-sm transition-shadow duration-150 hover:shadow-[0_4px_12px_rgba(17,24,39,0.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500"
    >
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-amber-200 via-orange-300 to-rose-400">
        {cause.header_image_url && (
          <Image
            src={cause.header_image_url}
            alt=""
            fill
            sizes="56px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <div className="min-w-0">
        <div className="truncate font-normal leading-snug text-gray-900">{cause.title}</div>
        <div className="mt-0.5 flex gap-2.5 text-[13px] text-gray-500">
          {open && <span className="text-emerald-700">Taking applications</span>}
          <span>
            {count.toLocaleString('en-US')} {count === 1 ? 'project' : 'projects'}
          </span>
        </div>
      </div>
    </Link>
  )
}

import { createAdminClient } from '@/db/supabase-admin'
import { requireAdmin } from '@/lib/require-admin'
import { FilterSelect, SearchBox } from '../filters'
import { Empty, PageHeader, Pager } from '../ui'
import { likeTerm, pageParam } from '../utils'
import { ProjectTable, type ProjectRow } from './project-table'

export const metadata = { title: 'Projects' }

const PER_PAGE = 100
const STAGES = ['proposal', 'active', 'complete', 'not funded'] as const

// Every project except hidden ones and drafts (M9).
export default async function ProjectsPage(props: {
  searchParams: Promise<{ q?: string; stage?: string; page?: string }>
}) {
  await requireAdmin() // before any admin-client read: the layout's check alone doesn't stop the page
  const params = await props.searchParams
  const search = params.q?.trim() ?? ''
  const stage = STAGES.find((s) => s === params.stage)
  const page = pageParam(params.page)
  const admin = createAdminClient()

  let query = admin
    .from('projects')
    .select(
      'id, slug, title, stage, min_funding, created_at, profiles!projects_creator_fkey(username, full_name)',
      { count: 'exact' }
    )
    .neq('stage', 'hidden')
    .neq('stage', 'draft')
  if (stage) query = query.eq('stage', stage)
  if (search) {
    const term = likeTerm(search)
    // Creators by name: the ones with the most karma, if hundreds match.
    const { data: creators } = await admin
      .from('profiles')
      .select('id')
      .or(`username.ilike.${term},full_name.ilike.${term}`)
      .order('karma', { ascending: false, nullsFirst: false })
      .limit(150)
      .throwOnError()
    const ids = (creators ?? []).map((c) => c.id)
    query = query.or(
      [`title.ilike.${term}`, ...(ids.length ? [`creator.in.(${ids.join(',')})`] : [])].join(',')
    )
  }
  const { data, count } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1)
    .throwOnError()

  const rows: ProjectRow[] = (data ?? []).map((project) => ({
    id: project.id,
    slug: project.slug,
    title: project.title,
    username: project.profiles?.username ?? null,
    creatorName: project.profiles?.full_name ?? null,
    minFunding: project.min_funding,
    stage: project.stage,
    createdAt: project.created_at,
  }))

  return (
    <>
      <PageHeader title="Projects" count={count} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Search title or creator" />
        <FilterSelect
          name="stage"
          label="Stage"
          options={[
            { value: '', label: 'All stages' },
            { value: 'proposal', label: 'Proposal' },
            { value: 'active', label: 'Active' },
            { value: 'complete', label: 'Complete' },
            { value: 'not funded', label: 'Not funded' },
          ]}
        />
      </div>
      {rows.length ? (
        <ProjectTable projects={rows} />
      ) : (
        <Empty>No project matches. Hidden projects and drafts aren’t listed here.</Empty>
      )}
      <Pager
        path="/admin/projects"
        params={{ q: search, stage }}
        page={page}
        perPage={PER_PAGE}
        total={count ?? 0}
      />
    </>
  )
}

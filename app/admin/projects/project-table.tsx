import Link from 'next/link'
import { supabaseProjectRowUrl } from '@/utils/supabase-admin-url'
import { RestoreProject } from '../restore-project'
import {
  DatabaseLink,
  Day,
  linkClass,
  PersonLink,
  Pill,
  type PillColor,
  Table,
  Td,
  Th,
  Tr,
} from '../ui'
import { dollars } from '../utils'

export type ProjectRow = {
  id: string
  slug: string
  title: string
  username: string | null
  creatorName: string | null
  minFunding: number
  stage: string
  createdAt: string
}

const STAGE_COLORS: Record<string, PillColor> = {
  proposal: 'blue',
  active: 'emerald',
}

export function ProjectTable(props: { projects: ProjectRow[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Project</Th>
          <Th>Creator</Th>
          <Th>Stage</Th>
          <Th right>Minimum</Th>
          <Th>Created</Th>
          <Th />
          <Th />
        </tr>
      </thead>
      <tbody>
        {props.projects.map((project) => (
          <Tr key={project.id}>
            <Td className="max-w-[26rem] truncate" title={project.title}>
              <Link prefetch={false} href={`/projects/${project.slug}`} className={linkClass}>
                {project.title}
              </Link>
            </Td>
            <Td className="max-w-[15rem] truncate">
              <PersonLink username={project.username} name={project.creatorName} />
            </Td>
            <Td>
              <Pill color={STAGE_COLORS[project.stage]}>{project.stage}</Pill>
            </Td>
            <Td right>{dollars(project.minFunding)}</Td>
            <Td className="text-gray-500">
              <Day date={project.createdAt} />
            </Td>
            <Td>
              <RestoreProject projectId={project.id} stage={project.stage} />
            </Td>
            <Td right>
              <DatabaseLink href={supabaseProjectRowUrl(project.id)} />
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  )
}

import type { Metadata } from 'next'
import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline'
import { SectionNav } from '@/components/section-nav'
import { ProjectOutline } from '@/app/projects/[slug]/project-outline'
import { CodeBlock } from './code-block'

export const metadata: Metadata = {
  title: 'MCP & API',
  description: 'Manifund makes all of our data public, for developers and LLMs alike.',
  alternates: { canonical: '/docs' },
}

const MCP_TOOLS = [
  {
    name: 'search_projects',
    desc: 'Semantic or keyword search over projects, with quality signals (score, votes, comments, funding)',
  },
  {
    name: 'recommend_projects',
    desc: "Fundable projects ranked against a donor's interests, quality, and urgency",
  },
  {
    name: 'get_project',
    desc: 'Full project details: funding, score, donations, recent comments, similar projects',
  },
  { name: 'get_comments', desc: 'Full comment thread on a project, as markdown' },
  { name: 'search_users', desc: 'Find user profiles by name or username' },
  { name: 'get_user', desc: 'Profile with balance, projects, and recent transactions' },
  { name: 'get_user_balances', desc: 'Current USD balances for a set of users' },
  { name: 'get_txns', desc: 'Money transactions by user, project, type, or date range' },
  { name: 'list_causes', desc: 'Cause areas for filtering' },
]

const apis = [
  {
    name: 'List projects',
    id: 'projects',
    path: '/api/v0/projects',
    description:
      'Return the 100 most recent projects. \n\n' +
      'To get older projects, paginate with the `before` parameter, eg from the `created_at` of the 100th project:\n' +
      '`https://manifund.org/api/v0/projects?before=2025-01-24T19:16:45.757Z`',
    method: 'GET',
    params: [
      {
        name: 'before',
        type: 'ISO 8601 timestamp',
        required: false,
        desc: 'Fetch projects before this time',
      },
    ],
    response: `[
  {
    title: string,
    id: string,
    created_at: string,
    creator: string,
    // URL of the project is https://manifund.org/projects/{slug}
    slug: string,
    blurb: string,
    // Markdown description of the project
    description: string,
    stage: string,
    funding_goal: number,
    min_funding: number,
    type: string,
    profiles: {
      username: string,
      full_name: string
    },
    txns: [],
    bids: [],
    causes: [
      {
        title: string,
        slug: string
      }
    ]
  }
]`,
    curl: `curl https://manifund.org/api/v0/projects`,
  },
  {
    name: 'List comments',
    id: 'comments',
    path: '/api/v0/comments',
    description:
      'Return the 100 most recent comments. \n\n' +
      'To get older comments, paginate with the `before` parameter, eg from the `created_at` of the 100th comment:\n' +
      '`https://manifund.org/api/v0/comments?before=2025-01-24T19:16:45.757Z`',
    method: 'GET',
    params: [
      {
        name: 'before',
        type: 'ISO 8601 timestamp',
        required: false,
        desc: 'Fetch comments before this time',
      },
    ],
    response: `[
  {
    id: string,
    created_at: string,
    // Markdown; null when the comment was removed
    content: string | null,
    commenter: string,
    // Exactly one of project, profile_id, org_id is set: what the comment is about
    project: string | null,
    profile_id: string | null,
    org_id: string | null,
    profiles: {
      username: string,
      full_name: string
    },
    projects: { title: string, slug: string } | null,
    target_profile: { username: string, full_name: string } | null,
    target_org: { slug: string, name: string } | null,
    replying_to: string,
    // "progress update" | "final report" | "grant rationale" | "admin note" | null
    special_type: string,
    edited_at: string | null,
    // Removed comments keep a placeholder: deleted_at is set, removed_reason is the admin's
    // public reason (null when the author deleted it)
    deleted_at: string | null,
    removed_reason: string | null
  }
]`,
    curl: `curl https://manifund.org/api/v0/comments`,
  },
  {
    name: 'List users',
    id: 'users',
    path: '/api/v0/users',
    description:
      'Return the 100 most recently created user profiles. \n\n' +
      'To get older users, paginate with the `before` parameter, eg from the `created_at` of the 100th user:\n' +
      '`https://manifund.org/api/v0/users?before=2025-01-24T19:16:45.757Z`\n\n' +
      'The `id`, `username`, and `name` parameters filter by case-insensitive substring, eg ' +
      '`https://manifund.org/api/v0/users?name=austin`. Combining them narrows the results: every ' +
      'filter given must match.',
    method: 'GET',
    params: [
      {
        name: 'before',
        type: 'ISO 8601 timestamp',
        required: false,
        desc: 'Fetch users created before this time',
      },
      {
        name: 'id',
        type: 'string',
        required: false,
        desc: 'Only users whose id contains this string',
      },
      {
        name: 'username',
        type: 'string',
        required: false,
        desc: 'Only users whose username contains this string',
      },
      {
        name: 'name',
        type: 'string',
        required: false,
        desc: 'Only users whose display name contains this string',
      },
    ],
    response: `[
  {
    id: string,
    created_at: string,
    // URL of the profile is https://manifund.org/{username}
    username: string,
    full_name: string,
    bio: string,
    website: string,
    avatar_url: string,
    // Can be "individual" | "org"
    type: string,
    regranter_status: boolean,
    // Balances in USD. Cash and charity exclude money locked in pending
    // offers, so they can add up to less than total_balance.
    cash_balance: number,
    charity_balance: number,
    total_balance: number,
    // The user's USD transactions, newest first
    txns: [
      {
        id: string,
        created_at: string,
        amount: number,
        type: string,
        from_id: string,
        to_id: string,
        project: string
      }
    ]
  }
]`,
    curl: `curl https://manifund.org/api/v0/users`,
  },
]

// Phones and tablets get the sticky section bar; from xl the outline in the rail takes over.
const SECTIONS = [
  { id: 'mcp', label: 'MCP server' },
  ...apis.map((api) => ({ id: api.id, label: api.name })),
]

const H2 = 'text-2xl font-medium tracking-tight text-gray-900'
const H3 = 'text-xl font-medium tracking-tight text-gray-900'
const H4 = 'text-base font-medium text-gray-900'
// Room for the section bar where there is one. Important, because the outline adds its own scroll-mt-6.
const ANCHOR = '!scroll-mt-16 xl:!scroll-mt-6'
const PROSE = 'text-pretty text-[15px] leading-7 text-gray-800 sm:text-base sm:leading-[1.75]'

// Laid out like a project page: header and body in one column, the outline in a sticky rail beside them.
// The outline lists the body's h2s and h3s, so labels inside a section are h4s.
export default function ApiDocsPage() {
  return (
    <div className="p-4">
      <div className="grid grid-cols-1 pb-16 pt-2 font-light xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-x-12">
        <div className="min-w-0">
          <header className="xl:border-b xl:border-gray-200 xl:pb-6">
            <h1 className="text-2xl font-medium leading-tight tracking-tight text-gray-900 sm:text-[32px] sm:leading-[1.15]">
              MCP &amp; API
            </h1>
            <p className="mt-2 max-w-[640px] text-pretty text-base leading-normal text-gray-600 sm:text-lg">
              Manifund makes all of our data public, for developers and LLMs alike. Our endpoints
              are open and require no authentication.
            </p>
            <p className="mt-4 text-sm text-gray-600">
              Need help, or want to show off something cool? Find us on{' '}
              <a
                href="https://discord.gg/ZGsDMWSA5Q"
                className="text-orange-600 underline decoration-orange-300 hover:decoration-orange-600"
              >
                Discord
              </a>
              !
            </p>
          </header>
          <SectionNav className="mt-4 xl:hidden" sections={SECTIONS} />

          <div id="docs-content" className="flex max-w-[680px] flex-col gap-16 pt-8">
            <section className="flex flex-col gap-5">
              <h2 id="mcp" className={`${H2} ${ANCHOR}`}>
                MCP server
              </h2>
              <CodeBlock code="https://manifund.org/api/mcp" />
              <p className={PROSE}>
                Allow agents and LLMs to interact with Manifund&apos;s data. The server exposes
                tools for searching projects semantically (&quot;AI safety video projects&quot;),
                recommending projects to donors based on their interests, reading comment threads,
                looking up users, and querying donations and balances, so an AI assistant can answer
                questions like &quot;which projects about forecasting got funded this year?&quot; or
                &quot;recommend 10 projects I&apos;d like&quot; on its own.
              </p>
              <h3 id="mcp-connect" className={`${H3} ${ANCHOR} mt-3`}>
                Connecting
              </h3>
              <p className={PROSE}>
                On claude.ai or Claude Cowork: Settings → Connectors → Add custom connector, with
                the URL above.
              </p>
              <p className={PROSE}>From Claude Code:</p>
              <CodeBlock code="claude mcp add --transport http manifund https://manifund.org/api/mcp" />
              <p className={PROSE}>
                For clients that only support stdio servers, use <Code>mcp-remote</Code>:
              </p>
              <CodeBlock
                code={`{
  "mcpServers": {
    "manifund": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://manifund.org/api/mcp"]
    }
  }
}`}
              />
              <h3 id="mcp-tools" className={`${H3} ${ANCHOR} mt-3`}>
                Tools
              </h3>
              <DefinitionList items={MCP_TOOLS} />
            </section>

            <section className="flex flex-col gap-8">
              <h2 id="rest" className={`${H2} ${ANCHOR}`}>
                REST API
              </h2>
              <div className="flex flex-col gap-16">
                {apis.map((api) => (
                  <Endpoint key={api.id} api={api} />
                ))}
              </div>
            </section>
          </div>
        </div>

        <aside className="hidden xl:block">
          <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto">
            <ProjectOutline containerId="docs-content" />
          </div>
        </aside>
      </div>
    </div>
  )
}

function Endpoint(props: { api: (typeof apis)[number] }) {
  const { api } = props
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h3 id={api.id} className={`${H3} ${ANCHOR}`}>
          {api.name}
        </h3>
        <a
          href={api.path}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-2 font-mono text-sm text-gray-600 hover:text-gray-900"
        >
          <span className="rounded-full bg-orange-100 px-2 font-sans text-xs font-normal leading-5 text-orange-700">
            {api.method}
          </span>
          {api.path}
          <ArrowTopRightOnSquareIcon className="h-4 w-4 text-gray-400" aria-hidden />
        </a>
      </div>
      {api.description.split('\n\n').map((paragraph) => (
        <p key={paragraph} className={PROSE}>
          <WithCode text={paragraph} />
        </p>
      ))}
      <CodeBlock code={api.curl} />
      <h4 className={H4}>Query parameters</h4>
      <DefinitionList
        items={api.params.map((param) => ({
          name: param.name,
          note: `${param.type}, ${param.required ? 'required' : 'optional'}`,
          desc: param.desc,
        }))}
      />
      <h4 className={H4}>Response</h4>
      <CodeBlock code={api.response} />
    </section>
  )
}

function DefinitionList(props: { items: { name: string; note?: string; desc: string }[] }) {
  return (
    <dl className="divide-y divide-gray-200 border-y border-gray-200 text-sm">
      {props.items.map((item) => (
        <div key={item.name} className="gap-4 py-3 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)]">
          <dt className="font-mono text-[13px] leading-5 text-gray-900">{item.name}</dt>
          <dd className="mt-1 text-gray-600 sm:mt-0">
            {item.desc}
            {item.note && <span className="block text-[13px] text-gray-500">{item.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Code(props: { children: React.ReactNode }) {
  return (
    <code className="break-words rounded bg-gray-100 px-1 py-0.5 font-mono text-[0.85em] text-gray-900">
      {props.children}
    </code>
  )
}

// Text with `code` in backticks
function WithCode(props: { text: string }) {
  return props.text
    .split('`')
    .map((part, i) => (i % 2 ? <Code key={i}>{part}</Code> : <span key={i}>{part}</span>))
}

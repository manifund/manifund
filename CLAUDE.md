# Manifund

Funding platform built with Next.js 16, TypeScript, Supabase, and Stripe.

## Quick Commands

```bash
bun run dev          # Dev server (turbo, production Supabase) - the normal one
bun run dev:dev      # Dev server (dev Supabase)
bun run dev:local    # Dev server (local Supabase via Docker) - rarely used, see below
bun run build        # Production build, then `bun check` (warm cache: ~10s)
bun check            # Type check only (~1s; Bun 1.4 pinned as a dev dependency)
bun run format       # bun fmt (config in bunfig.toml [fmt])
bun run gen-types    # Regenerate Supabase TypeScript types
```

## Tech Stack

- **Framework:** Next.js 16.5 (App Router + legacy Pages Router API routes)
- **Language:** TypeScript 5.1.3 (strict mode)
- **Database:** Supabase (PostgreSQL), no ORM - direct Supabase JS client
- **Auth:** Supabase Auth with Google OAuth
- **Payments:** Stripe
- **Styling:** Tailwind CSS with clsx for conditional classes
- **Package Manager:** Bun
- **Editor:** Tiptap (rich text / markdown)
- **Deployment:** Vercel

## Project Structure

```
app/              # Next.js App Router pages and API routes
  api/v0/         # Versioned API routes (App Router)
pages/api/        # Legacy API routes (Pages Router, Node): webhooks and Stripe checkout. New routes go in app/api/
components/       # Reusable React components
db/               # Database layer: Supabase clients, queries, generated types
  database.types.ts  # Auto-generated from Supabase (do not edit manually)
  supabase-server.ts # Server-side client (with cookies)
  supabase-browser.ts # Browser-side client
lib/              # Server actions (auth-actions.ts)
utils/            # Shared utilities (formatting, math, AMM calculations)
hooks/            # React hooks
supabase/         # Supabase config and SQL migrations
docs/             # Product docs (start at docs/README.md): intent, one folder per area with its rules; plans
proxy.ts          # Next.js 16 middleware (session refresh, JWT validation)
```

## Product docs

Before changing how an area behaves, read its doc in `docs/product/<area>/README.md` (rules have ids like `C12`;
tests name them) and update it in the same branch. How we work and write docs: `docs/README.md`.

`docs/ai-reference/<area>/` describes areas that have no product doc yet. Agents wrote it from the code (October 2026) and the team hasn't reviewed it. Ignore it unless asked: then use it or its tests (`bun run test:ai-reference`),
and update it. When an area gets a real product doc, move what's still true into `docs/product/<area>/`.

## Shipping changes

Small, low-risk, or easily-reversible changes go straight to `main`: commit and push, no PR.
This covers UI/copy/styling tweaks, small bug fixes, and docs, usually
under ~150 lines and limited to presentation.
Before pushing: `bun run build` (or at least `bun check`) passes, and any
touched product doc is updated.

Open a PR instead for anything involving:

- DB schema, migrations, RLS, or `db/database.types.ts`
- Money movement (txns, bids, Mercury, withdrawals, grants logic)
- Auth, permissions, admin powers, or API/MCP contracts
- Large refactors, new dependencies, or anything you're unsure about

## Code Style

- **bun fmt:** 2-space indent, no semicolons, single quotes, trailing commas, 100 columns
- **Files:** kebab-case (`profile-card.tsx`)
- **Components:** PascalCase (`ProfileHeader`)
- **Functions:** camelCase (`getProjectBySlug`)
- **Constants:** UPPER_SNAKE_CASE (`CENTS_PER_DOLLAR`)
- **Types:** PascalCase, often with compound/variant names (`FullProject`, `ProjectAndProfile`)
- **Imports:** Use `@/` path alias (maps to project root)
- **Lint rules** (bunfig.toml `[lint]`): `@typescript-eslint/no-floating-promises: error`, `require-await: error`.
  `bun lint` is only in Bun canary for now: `bunx bun@canary lint`

## Key Patterns

### Server vs Client Components

Default to server components. Only use `'use client'` when interactivity is needed.

```typescript
// Server component (default)
import 'server-only'
export default async function Page(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params  // Next.js 16: params are async
  const supabase = await createServerSupabaseClient()
  // ...
}

// Client component
'use client'
export function InteractiveWidget() { ... }
```

### Next.js 16 Async Conventions

`params` and `searchParams` are Promises in Next.js 16 - always `await` them:

```typescript
const { slug } = await props.params
const { tab } = await props.searchParams
```

### Database Queries

Direct Supabase queries, no ORM. Types auto-generated from schema:

```typescript
const supabase = await createServerSupabaseClient()
const { data } = await supabase
  .from('projects')
  .select('*, bids(*), profiles(*)')
  .eq('slug', slug)
  .throwOnError()
```

### Styling

Tailwind utility classes with clsx for conditionals:

```typescript
className={clsx('px-4 py-2 rounded', color === 'emerald' && 'bg-emerald-500 text-white')}
```

## Environment Variables

Key variables are configured in `db/env.ts`. Uses multi-environment setup:

- `NEXT_PUBLIC_SUPABASE_ENV` switches between `'PROD'` and `'dev'`
- Separate Supabase URL/key pairs for prod and dev
- Stripe has live and test key pairs
- Local dev uses `.env.development.local`

## Database Migrations

**We push schema changes straight to the production database.** The local
Docker/Supabase path is not a well-supported route here - don't assume it works
or plan around it, and don't ask the user to start Docker.

```bash
# Write the migration SQL by hand into supabase/migrations/<timestamp>_name.sql,
# apply it to prod, then regenerate types from prod:
bun run gen-types    # reads the prod project (fkousziwzbnkdkldjper)
```

Because `gen-types` reads prod, `db/database.types.ts` cannot be regenerated
until the migration is actually applied. Applying DDL to prod is a real
production change - confirm with the user before doing it.

Note that RLS policies live only in the production project: there are **zero**
`CREATE POLICY` statements in `supabase/migrations/`, and the root `seed.sql`
that appears to define them is never loaded (`supabase/config.toml` points at
`supabase/seed.sql`, which doesn't exist). To see real policies, query
`pg_policies` on prod rather than trusting `seed.sql`.

```bash
# Legacy/local flow, kept for reference only:
npx supabase db diff --schema public --file migration_name
npx supabase migration up         # Apply locally
bun run gen-types:local           # Regenerate types from local
```

## Tests

Local only for now (not in CI): unit and database tests (`bun run test`, needs the local Supabase), route tests
against a running dev server (`bun run test:routes`), a few browser flows (`bun run test:e2e`, Playwright). Tests
name the product rules they check (`C12`…); `bun run test:rules` lists rules without a test. Details:
`tests/README.md`. Also verify changes with `bun run build`.

## Cron Jobs (Vercel)

- `close-grants` - daily 7 AM UTC
- `request-updates` - daily 3 PM UTC (progress-update reminders, `utils/update-schedule.ts`)
- `embeddings/sync` - daily 8 AM UTC
- `weekly-digest` - Mondays 5 PM UTC
- `karma/sync` - hourly at :30 (recomputes karma; formula in `utils/karma.ts`)

## Sibling Repo: Trace

[trace.manifund.org](https://trace.manifund.org) is a database of AI safety
grants aggregated from public sources. Its code lives in a separate repo,
[manifund/trace](https://github.com/manifund/trace) (public), normally checked
out next to this one at `../trace`. If it is missing (cloud sessions, fresh
machines), clone it: `git clone https://github.com/manifund/trace ../trace`.

- **Read `../trace/CLAUDE.md` first** for anything Trace-related. It is not
  loaded automatically.
- **Treat `../trace` as read-only from here.** If a change is needed on the
  Trace side, describe it and let the user make it from a session in that repo.
- **Trace's production data lives in this Supabase project**, in a `trace`
  schema next to Manifund's `public` (cut over 2026-08-26). No second set of
  credentials is needed: the Supabase MCP can query `trace.grants`,
  `trace.orgs`, etc. directly, and app code can use
  `supabase.schema('trace').from('grants')`. The tables have RLS and are
  readable by `anon`.
- `bun run gen-types` only covers `public`, so `db/database.types.ts` has no
  Trace types. The schema is defined in `../trace/supabase/` (migrations plus
  `trace-schema.sql`, the same DDL replayed into `trace`); Trace's own
  `db/database.types.ts` is generated from a separate project
  (`ylckglpbctcxdohxwsnv`) that keeps the same tables in `public`.
- Both schemas have an `orgs` table. They are unrelated; always qualify which
  one you mean.
- Unlike this repo, Trace checks its RLS policies into its migrations.

To skip permission prompts when reading it, add the checkout to your own
`.claude/settings.local.json` (`.claude/` is gitignored, so this is per person):

```json
{ "permissions": { "additionalDirectories": ["/absolute/path/to/trace"] } }
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

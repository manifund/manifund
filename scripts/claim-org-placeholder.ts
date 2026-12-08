// O20: hand an org's placeholder project (O18) to the person claiming it for the org. They become its creator
// and get its shares; pledges stay as they are. From there it's an ordinary proposal: they sign the grant
// agreement, an admin approves it, and once its minimum is pledged it activates and pays them.
//   bun scripts/claim-org-placeholder.ts <project-slug> <username>            (prints what it would do)
//   bun scripts/claim-org-placeholder.ts <project-slug> <username> --execute  (writes to the database in .env)
import { createAdminClient } from '@/db/supabase-admin'
import { UNCLAIMED_USERNAME } from '@/utils/org-pledge'

async function main() {
  const [projectSlug, username] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
  const execute = process.argv.includes('--execute')
  if (!projectSlug || !username) {
    console.error(
      'usage: bun scripts/claim-org-placeholder.ts <project-slug> <username> [--execute]'
    )
    process.exit(1)
  }
  const supabase = createAdminClient()
  const { data: project } = await supabase
    .from('projects')
    .select('id, title, creator, approved, profiles!projects_creator_fkey(username)')
    .eq('slug', projectSlug)
    .single()
    .throwOnError()
  const owner = (project.profiles as unknown as { username: string } | null)?.username
  if (owner !== UNCLAIMED_USERNAME) {
    console.error(`${projectSlug} isn't an unclaimed placeholder (its creator is ${owner})`)
    process.exit(1)
  }
  // O22: once approved, its donations are Manifund's to pass on to the org, not the claimant's to withdraw.
  if (project.approved) {
    console.error(
      `${projectSlug} is approved, so Manifund pays the org itself; it can't be claimed`
    )
    process.exit(1)
  }
  const { data: claimant } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('username', username)
    .single()
    .throwOnError()
  console.log(`${project.title}: creator ${owner} -> ${username} (${claimant.full_name})`)
  if (!execute) {
    console.log('dry run; add --execute to write')
    return
  }
  await supabase
    .from('projects')
    .update({ creator: claimant.id })
    .eq('id', project.id)
    .throwOnError()
  await supabase
    .from('txns')
    .update({ to_id: claimant.id })
    .eq('project', project.id)
    .eq('type', 'mint cert')
    .eq('to_id', project.creator)
    .throwOnError()
  console.log('done')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

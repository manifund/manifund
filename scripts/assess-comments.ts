// Claude's vote and Pangram's check (C46, C48) on comments posted before they existed: people's
// plain comments and progress updates from the last N days that haven't been assessed. Nobody is
// notified. Safe to run again (it skips comments with a Claude vote). Ends with a karma recompute.
// bun --conditions react-server scripts/assess-comments.ts [--days 7] [--dry-run] [--limit N]
import { createAdminClient } from '@/db/supabase-admin'
import { recomputeKarma } from '@/db/karma'
import { applyAssessment, assess } from '@/lib/comments/quality'
import { rulesFor, targetOf } from '@/lib/comments/targets'

const args = process.argv.slice(2)
const arg = (name: string) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const dryRun = args.includes('--dry-run')
const days = Number(arg('--days') ?? 7)
const limit = Number(arg('--limit') ?? Infinity)
const CONCURRENCY = 4

const supabase = createAdminClient()
const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
const { data, error } = await supabase
  .from('comments')
  .select('*, profiles!comments_commenter_fkey(username, full_name)')
  .gte('created_at', since)
  .is('deleted_at', null)
  .is('held_at', null)
  .is('ai_vote', null)
  .not('content', 'is', null)
  .or('special_type.is.null,special_type.eq.progress update')
  .order('created_at')
if (error) throw error
const todo = data.slice(0, limit)
console.log(`${todo.length} comments from the last ${days} days to assess`)
if (dryRun) process.exit(0)

let done = 0
const tally = { up: 0, down: 0, none: 0, failed: 0, aiWritten: 0, collapsed: 0 }
const queue = [...todo]
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const { profiles: author, ...comment } = c
      const target = targetOf(comment)
      const ctx = await rulesFor(target).load(target)
      const title = ctx ? rulesFor(target).label(ctx).title : ''
      const a = await assess(comment, author!, title)
      const collapsed = await applyAssessment(comment, a)
      if (!a.aiVote) tally.failed++
      else if (a.aiVote.vote > 0) tally.up++
      else if (a.aiVote.vote < 0) tally.down++
      else tally.none++
      if (a.aiFraction != null && a.aiFraction >= 0.5) tally.aiWritten++
      if (collapsed) tally.collapsed++
      done++
      const vote = a.aiVote ? ['down', 'none', 'up'][a.aiVote.vote + 1] : 'failed'
      console.log(
        `[${done}/${todo.length}] ${comment.id} ${vote}` +
          (a.aiFraction != null ? ` pangram=${a.aiFraction.toFixed(2)}` : '') +
          (a.aiVote?.reason ? ` — ${a.aiVote.reason}` : '')
      )
    }
  })
)
console.log(tally)
console.log(await recomputeKarma(supabase))

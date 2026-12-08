// Translates every comment not checked yet (C44): the one-time backfill, and safe to run again (it only
// picks comments whose `lang` is still null). Costs about a dollar for all ~6,000 comments.
// bun --conditions react-server scripts/translate-comments.ts [--dry-run] [--limit N]
// --dry-run: counts how many would go to the model (the rest are plainly English) and calls nothing.
import type { JSONContent } from '@tiptap/core'
import { createAdminClient } from '@/db/supabase-admin'
import { translateComment } from '@/lib/comments/translate'
import { looksEnglish, toSegments } from '@/lib/comments/translate-format'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const limitArg = args.indexOf('--limit')
const limit = limitArg >= 0 ? Number(args[limitArg + 1]) : Infinity
const CONCURRENCY = 8

const supabase = createAdminClient()
const rows: { id: string; content: any; edited_at: string | null }[] = []
for (let page = 0; rows.length < limit; page++) {
  let query = supabase
    .from('comments')
    .select('id, content, edited_at')
    .not('content', 'is', null)
    .is('deleted_at', null)
    .order('created_at')
    .range(page * 1000, page * 1000 + 999)
  if (!dryRun) query = query.is('lang', null)
  const { data, error } = await query
  if (error) throw error
  rows.push(...data)
  if (data.length < 1000) break
}
const todo = rows.slice(0, limit)
const toModel = todo.filter((r) => {
  const { segments } = toSegments(r.content as JSONContent)
  return segments.length > 0 && !looksEnglish(segments)
})
console.log(`${todo.length} comments to check, ${toModel.length} go to the model`)
if (dryRun) process.exit(0)

const counts = new Map<string, number>()
let failed = 0
let next = 0
async function worker() {
  while (next < todo.length) {
    const row = todo[next++]
    const result = await translateComment(row)
    if (!result) failed++
    else counts.set(result.lang, (counts.get(result.lang) ?? 0) + 1)
    const done = [...counts.values()].reduce((a, b) => a + b, 0) + failed
    if (done % 100 === 0) console.log(`${done}/${todo.length}`)
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))
console.log('By language:', Object.fromEntries([...counts].sort((a, b) => b[1] - a[1])))
console.log(`Failed: ${failed} (run again to retry them)`)

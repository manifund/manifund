import { writeFileSync } from 'fs'
import { createAdminClient } from '@/db/edge'
import { buildWeeklyDigest } from '../utils/weekly-digest'

// Usage: bun scripts/preview-weekly-digest.ts [ISO date to build as of]. Also at manifund.org/digest
async function previewWeeklyDigest() {
  const supabase = createAdminClient()
  const now = process.argv[2] ? new Date(process.argv[2]) : new Date()
  const { htmlBody, counts } = await buildWeeklyDigest(supabase, now)
  console.log(
    `Found ${counts.featured} highly rated, ${counts.projects} new projects, ${counts.comments} comments, ${counts.grants} grants`
  )
  const outPath = '/tmp/digest-preview.html'
  writeFileSync(outPath, htmlBody)
  console.log(`Wrote preview to ${outPath}`)
}

void previewWeeklyDigest()

import 'server-only'
import { createAdminClient } from '@/db/supabase-admin'
import type { Profile } from '@/db/profile'
import { log } from '@/lib/log'
import { karmaWeight } from '@/utils/karma'
import { denied, type Result } from './types'

// Up and down votes on comments (C47). One vote per person per comment; voting the same way again
// takes it back. Votes are public. The comment and its author move by the voter's weight at once;
// the hourly recompute (utils/karma.ts) rewrites both, correcting any drift.
export async function vote(
  voter: Profile,
  commentId: string,
  magnitude: number
): Promise<Result<{ magnitude: number; delta: number }>> {
  if (![-1, 0, 1].includes(magnitude)) return denied(400, 'a vote is 1, -1 or 0')
  const admin = createAdminClient()
  const { data: comment } = await admin
    .from('comments')
    .select('id, commenter, deleted_at, held_at')
    .eq('id', commentId)
    .maybeSingle()
    .throwOnError()
  if (!comment || comment.deleted_at) return denied(404, 'comment not found')
  if (comment.held_at) return denied(409, 'this comment is waiting for review')
  if (comment.commenter === voter.id) return denied(400, "You can't vote on your own comment.")

  const key = { comment_id: commentId, voter_id: voter.id }
  const { data: old } = await admin
    .from('comment_votes')
    .select('magnitude')
    .match(key)
    .maybeSingle()
    .throwOnError()
  const oldMagnitude = old?.magnitude ?? 0
  if (magnitude === oldMagnitude) return { ok: true, magnitude, delta: 0 }
  if (magnitude === 0) {
    await admin.from('comment_votes').delete().match(key).throwOnError()
  } else {
    await admin
      .from('comment_votes')
      .upsert({ ...key, magnitude, created_at: new Date().toISOString() })
      .throwOnError()
  }
  const delta = (magnitude - oldMagnitude) * karmaWeight(voter.karma ?? 0)
  if (delta !== 0) {
    const { error } = await admin.rpc('adjust_comment_karma', {
      p_comment_id: commentId,
      p_comment_delta: delta,
      p_profile_id: comment.commenter,
      p_profile_delta: delta,
    })
    // The vote stands; the hourly recompute catches the karma up.
    if (error) log.error('comment.vote_karma_failed', { comment_id: commentId, error })
  }
  log.info('comment.voted', { comment_id: commentId, voter: voter.id, magnitude })
  return { ok: true, magnitude, delta }
}

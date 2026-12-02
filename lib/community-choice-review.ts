import 'server-only'
import type { JSONContent } from '@tiptap/core'
import { createAdminClient } from '@/db/supabase-admin'
import { claimAllowance, getAllowances, getCommunityChoiceFund } from '@/db/fund-allowance'
import { log } from '@/lib/log'
import { scorePangram } from '@/app/utils/project-scores'
import {
  CC_REVIEWER_AMOUNT,
  CC_REVIEW_MIN_WORDS,
  countWords,
  isAiWrittenReview,
  isRoundOpen,
} from '@/utils/community-choice'
import { toPlaintext } from '@/utils/tiptap-parsing'

// Community Choice Reviewer bonus (F40): a participant's first review of CC_REVIEW_MIN_WORDS+ words, posted as a
// top-level plain comment on a project or an org page while the round is open, earns CC_REVIEWER_AMOUNT more to give.
// Runs after a comment is saved or edited by its author (lib/comments); never throws, so the comment always stands.
// Reads the comment fresh, so a held or removed comment doesn't count. A review Pangram reads as AI-written earns
// nothing; nor does one Pangram can't score (it fails closed), though an edit by the author checks it again.
export async function creditReviewIfEligible(commentId: string) {
  try {
    await credit(commentId)
  } catch (e) {
    log.error('community_choice.review_bonus_failed', { comment_id: commentId, error: e })
  }
}

async function credit(commentId: string) {
  if (!isRoundOpen()) return
  const admin = createAdminClient()
  const { data: comment } = await admin
    .from('comments')
    .select(
      'id, commenter, content, project, org_id, replying_to, special_type, held_at, deleted_at'
    )
    .eq('id', commentId)
    .maybeSingle()
    .throwOnError()
  if (!comment || comment.deleted_at || comment.held_at) return
  if (comment.replying_to || comment.special_type) return
  if (!comment.project && !comment.org_id) return
  if (!comment.content) return
  const text = toPlaintext(comment.content as JSONContent)
  if (countWords(text) < CC_REVIEW_MIN_WORDS) return

  const fund = await getCommunityChoiceFund(admin)
  if (!fund) return
  const allowances = await getAllowances(admin, fund.id, comment.commenter)
  // Only participants (an unrevoked roles allowance), and only once (a revoked bonus isn't earned again).
  if (!allowances.some((a) => a.reason === 'roles' && !a.revoked_at)) return
  if (allowances.some((a) => a.reason === 'reviewer')) return

  // Not a review of your own project. Org pages have no owner yet, so any org review counts.
  if (comment.project) {
    const { data: project } = await admin
      .from('projects')
      .select('creator')
      .eq('id', comment.project)
      .maybeSingle()
      .throwOnError()
    if (!project || project.creator === comment.commenter) return
  }

  // Checked last: each Pangram call is billed, so only a review that would otherwise earn the bonus is sent.
  let score
  try {
    score = await scorePangram(text)
  } catch (e) {
    log.error('community_choice.review_bonus_unscored', {
      comment_id: comment.id,
      user_id: comment.commenter,
      error: e,
    })
    return
  }
  const pangram = {
    fraction_ai: score.fraction_ai,
    fraction_ai_assisted: score.fraction_ai_assisted,
  }
  if (isAiWrittenReview(score)) {
    log.info('community_choice.review_bonus_skipped', {
      comment_id: comment.id,
      user_id: comment.commenter,
      why: 'ai_written',
      ...pangram,
    })
    return
  }

  const details = comment.project
    ? { comment_id: comment.id, project_id: comment.project, pangram }
    : { comment_id: comment.id, org_id: comment.org_id, pangram }
  const result = await claimAllowance(admin, {
    fundId: fund.id,
    userId: comment.commenter,
    amount: CC_REVIEWER_AMOUNT,
    reason: 'reviewer',
    details,
  })
  if (!result.ok) {
    // cap_reached: the round is full; already_claimed: a concurrent post or edit got there first.
    log.info('community_choice.review_bonus_skipped', {
      comment_id: comment.id,
      user_id: comment.commenter,
      why: result.error,
    })
    return
  }
  log.info('community_choice.review_bonus_credited', {
    comment_id: comment.id,
    user_id: comment.commenter,
    allowance_id: result.allowance.id,
  })
}

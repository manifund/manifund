import 'server-only'
import type { JSONContent } from '@tiptap/core'
import { createAdminClient } from '@/db/supabase-admin'
import type { Profile } from '@/db/profile'
import { log } from '@/lib/log'
import { toMarkdown } from '@/utils/tiptap-parsing'
import { classifyJson, hasModerationKeys } from '@/app/utils/ai-moderation'
import { scorePangram } from '@/app/utils/project-scores'
import { isLikelyAiWritten } from '@/utils/slop'
import { isCollapsedComment, KARMA_CONFIG } from '@/utils/karma'
import { AI_VOTE_SYSTEM_PROMPT } from './ai-vote-prompt'
import type { CommentRow } from './types'

// Comment quality (C46, C48): Claude's first vote, and Pangram's AI-text check on comments of at
// least COMMENT_PANGRAM_MIN_WORDS words. Runs after a person's comment is saved, alongside the
// moderation check (C38), and again after an author's edit. Either check failing leaves the
// comment as it was (fails open).

export const COMMENT_PANGRAM_MIN_WORDS = 100

export type AiVote = { vote: -1 | 0 | 1; reason: string; model: string }
export type Assessment = { aiVote: AiVote | null; aiFraction: number | null }

export function wordCount(text: string) {
  return text.split(/\s+/).filter(Boolean).length
}

type AssessedComment = Pick<CommentRow, 'id' | 'content' | 'commenter' | 'project' | 'replying_to'>

export async function assess(
  comment: AssessedComment,
  author: Pick<Profile, 'username' | 'full_name'>,
  targetTitle: string
): Promise<Assessment> {
  const content = comment.content as JSONContent | null
  const text = content ? toMarkdown(content).trim() : ''
  if (!text) return { aiVote: null, aiFraction: null }
  const [aiVote, aiFraction] = await Promise.all([
    claudeVote(comment, text, author, targetTitle).catch((e) => {
      log.error('comment.ai_vote_failed', { comment_id: comment.id, error: e })
      return null
    }),
    pangram(text).catch((e) => {
      log.error('comment.pangram_failed', { comment_id: comment.id, error: e })
      return null
    }),
  ])
  return { aiVote, aiFraction }
}

async function claudeVote(
  comment: AssessedComment,
  text: string,
  author: Pick<Profile, 'username' | 'full_name'>,
  targetTitle: string
): Promise<AiVote | null> {
  if (!hasModerationKeys()) return null
  const { creator, parent } = await voteContext(comment)
  const input = [
    `Commenter: ${author.full_name ?? ''} (@${author.username})`,
    `Posted on: ${targetTitle}`,
    ...(creator
      ? [
          `Project created by: ${creator.full_name ?? ''} (@${creator.username})` +
            (creator.isCommenter ? ' (the commenter)' : ''),
        ]
      : []),
    ...(parent
      ? [
          '',
          `In reply to ${parent.name} (@${parent.username}):`,
          parent.text.slice(0, PARENT_CHARS) + (parent.text.length > PARENT_CHARS ? ' […]' : ''),
        ]
      : []),
    '',
    'Comment:',
    text.slice(0, 6000),
  ].join('\n')
  return classifyJson(AI_VOTE_SYSTEM_PROMPT, input, (parsed: any) => {
    const vote = { up: 1, down: -1, none: 0 }[String(parsed?.vote) as 'up' | 'down' | 'none']
    if (vote === undefined) return null
    return { vote: vote as -1 | 0 | 1, reason: String(parsed.reason ?? '').slice(0, 500) }
  })
}

const PARENT_CHARS = 2000

// What Claude needs to judge whether a plea has to do with the project or the thread (C46): the project's creator, and for a
// reply, the comment it answers. Either missing just leaves it out.
async function voteContext(comment: AssessedComment) {
  const admin = createAdminClient()
  const [project, parentRow] = await Promise.all([
    comment.project
      ? admin
          .from('projects')
          .select('creator, profiles!projects_creator_fkey(username, full_name)')
          .eq('id', comment.project)
          .maybeSingle()
          .then((r) => r.data)
      : null,
    comment.replying_to
      ? admin
          .from('comments')
          .select('content, profiles!comments_commenter_fkey(username, full_name)')
          .eq('id', comment.replying_to)
          .maybeSingle()
          .then((r) => r.data)
      : null,
  ])
  const creator = project?.profiles
    ? { ...project.profiles, isCommenter: project.creator === comment.commenter }
    : null
  const parentText = parentRow?.content ? toMarkdown(parentRow.content as JSONContent).trim() : ''
  const parent =
    parentRow?.profiles && parentText
      ? {
          name: parentRow.profiles.full_name ?? '',
          username: parentRow.profiles.username,
          text: parentText,
        }
      : null
  return { creator, parent }
}

async function pangram(text: string): Promise<number | null> {
  if (!process.env.PANGRAM_API_KEY) return null
  if (wordCount(text) < COMMENT_PANGRAM_MIN_WORDS) return null
  const score = await scorePangram(text)
  return score.fraction_ai
}

// Store the assessment and move karma by the change in Claude's vote: the comment, and its author
// (C47). A check that failed keeps what was stored before. Returns whether the comment is now
// collapsed (C48), so the caller can keep its notifications back.
export async function applyAssessment(comment: CommentRow, a: Assessment): Promise<boolean> {
  const admin = createAdminClient()
  const { data: current } = await admin
    .from('comments')
    .select('karma, ai_vote, ai_written')
    .eq('id', comment.id)
    .maybeSingle()
  if (!current) return false
  const update: {
    ai_vote?: number
    ai_vote_reason?: string
    ai_fraction?: number
    ai_written?: boolean
  } = {}
  if (a.aiVote) {
    update.ai_vote = a.aiVote.vote
    update.ai_vote_reason = a.aiVote.reason
  }
  if (a.aiFraction != null) {
    update.ai_fraction = a.aiFraction
    update.ai_written = isLikelyAiWritten(a.aiFraction)
  }
  if (Object.keys(update).length) {
    const { error } = await admin.from('comments').update(update).eq('id', comment.id)
    if (error) {
      log.error('comment.assessment_save_failed', { comment_id: comment.id, error })
      return isCollapsedComment(current)
    }
  }
  let karma = current.karma
  if (a.aiVote) {
    const delta = (a.aiVote.vote - (current.ai_vote ?? 0)) * KARMA_CONFIG.aiCommentVoteWeight
    if (delta !== 0) {
      const { error } = await admin.rpc('adjust_comment_karma', {
        p_comment_id: comment.id,
        p_comment_delta: delta,
        p_profile_id: comment.commenter,
        p_profile_delta: delta,
      })
      if (error) log.error('comment.ai_vote_karma_failed', { comment_id: comment.id, error })
      else karma += delta
    }
  }
  const aiWritten = update.ai_written ?? current.ai_written
  log.info('comment.assessed', {
    comment_id: comment.id,
    ai_vote: a.aiVote?.vote ?? null,
    ai_fraction: a.aiFraction,
    collapsed: isCollapsedComment({ karma, ai_written: aiWritten }),
  })
  return isCollapsedComment({ karma, ai_written: aiWritten })
}

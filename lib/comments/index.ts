import 'server-only'
import { after } from 'next/server'
import { createAdminClient } from '@/db/supabase-admin'
import type { Profile } from '@/db/profile'
import { log } from '@/lib/log'
import { checkContent, mentionIds } from './content'
import { bucketFor, checkRate } from './limits'
import { recordCommentNotifications } from '@/lib/notifications/record'
import { sendPendingEmails } from '@/lib/notifications/send'
import { commentFollowers } from '@/lib/follows'
import { rulesFor, targetOf } from './targets'
import { hold, moderate, release } from './moderation'
import { applyAssessment, assess } from './quality'
import { newCommentKarma } from '@/utils/karma'
import { translateComment } from './translate'
import { assertNotHeld } from '@/lib/account-holds'
import { markUpdateSeen } from '@/lib/update-accountability'
import { creditReviewIfEligible } from '@/lib/community-choice-review'
import { COMMENT_MODERATION_ENABLED } from '@/utils/constants'
import { DIRECT_REASONS, dailyDirectCap, limitRecipients, MENTION_KARMA } from './notify-limits'
import {
  denied,
  USER_TYPES,
  type CommentRow,
  type PostInput,
  type Recipient,
  type Result,
} from './types'

export * from './types'

// The only code that writes comments. Routes and server code paths call these; the database
// refuses direct writes from browsers (in production; locally the old open policy remains).
//
// source 'user': a person through the public route; only USER_TYPES are allowed.
// source 'server': a server flow (final report, grant rationale, admin note) that has already
// checked who the caller is.
//
// A person's comment is checked after it's saved (C38): notifications wait for the verdict, so a
// held comment notifies nobody until an admin approves it. Admins and server flows skip the check.
export async function post(
  author: Profile,
  input: PostInput,
  source: 'user' | 'server' = 'user',
  authorIsAdmin = false
): Promise<Result<{ comment: CommentRow; notNotified?: string[] }>> {
  const type = input.type ?? null
  if (source === 'user' && !USER_TYPES.includes(type)) {
    return denied(400, `comments of type "${type}" can't be posted directly`)
  }
  const checked = checkContent(input.content)
  if (!checked.ok) {
    if (checked.tooLong) {
      log.warn('comment.too_long', {
        author: author.id,
        target: input.target,
        type,
        ...checked.tooLong,
      })
    }
    return denied(400, checked.message)
  }

  const rules = rulesFor(input.target)
  const ctx = await rules.load(input.target)
  if (!ctx) return denied(404, 'nothing to comment on')

  // Replying to a reply answers its thread: the reply goes under the top-level comment
  // (the composer already starts it with an @mention of the person being answered).
  let parent: CommentRow | undefined
  if (input.replyingTo) {
    parent = (await getComment(input.replyingTo)) ?? undefined
    if (parent?.replying_to) parent = (await getComment(parent.replying_to)) ?? undefined
    if (!parent) return denied(404, 'the comment you are replying to is gone')
    if (parent.deleted_at) return denied(409, 'this thread was deleted')
  }

  // A held account can't post (U4); a rename since the last check is checked here.
  if (source === 'user') {
    const held = await assertNotHeld(author, authorIsAdmin)
    if (held) return held
  }

  const verdict = await rules.canPost(ctx, author, { type, parent })
  if (!verdict.ok) return verdict
  // Server flows (grant rationale, admin note, final report) aren't rate limited.
  if (source === 'user') {
    const limited = await checkRate(author.id, bucketFor(input.target))
    if (limited) return limited
  }

  const checkFirst = source === 'user' && !authorIsAdmin && COMMENT_MODERATION_ENABLED
  const { data: comment, error } = await createAdminClient()
    .from('comments')
    .insert({
      ...input.target,
      commenter: author.id,
      content: checked.content,
      special_type: type,
      replying_to: parent?.id ?? null,
      // The author's own upvote (C45); the hourly recompute keeps it current.
      karma: newCommentKarma(author.karma ?? 0),
      moderated_at: checkFirst ? null : new Date().toISOString(),
    })
    .select()
    .single()
  if (error || !comment) {
    // The database rules (threading trigger, foreign keys) are the backstop for the checks above.
    log.error('comment.insert_failed', { target: input.target, author: author.id, error })
    return denied(400, error?.message ?? 'could not save the comment')
  }
  log.info('comment.posted', { comment_id: comment.id, target: input.target, type, source })

  try {
    await rules.afterPost?.(ctx, comment)
  } catch (e) {
    log.warn('comment.after_post_failed', { comment_id: comment.id, error: e })
  }
  // An admin replying to a progress update has read it (P32).
  if (authorIsAdmin && parent?.special_type) {
    await markUpdateSeen(parent.id, author.id).catch((e) =>
      log.warn('comment.mark_update_seen_failed', { comment_id: parent.id, error: e })
    )
  }
  // Translated after the response (C44); a comment that isn't English gets its English version.
  deferOrRun(async () => {
    await translateComment(comment)
  })
  // Admins and server flows aren't limited in whom they notify (C49).
  const exempt = source === 'server' || authorIsAdmin
  if (checkFirst) {
    deferOrRun(() => checkThenNotify(comment, author))
  } else {
    await notify(rules, ctx, comment, parent, exempt)
    // Community Choice Reviewer bonus (F40); a held comment earns it once approved.
    deferOrRun(() => creditReviewIfEligible(comment.id))
  }
  // Tell the author who won't hear about it (C49). Notifications for a checked comment go out
  // after the response, so this is the same rule applied now; a preview, never a failure.
  let notNotified: string[] | undefined
  if (!exempt) {
    try {
      notNotified = await heldBackUsernames(rules, ctx, comment, parent)
    } catch (e) {
      log.warn('comment.notify_preview_failed', { comment_id: comment.id, error: e })
    }
  }
  return { ok: true, comment, notNotified }
}

async function heldBackUsernames(
  rules: ReturnType<typeof rulesFor>,
  ctx: unknown,
  comment: CommentRow,
  parent?: CommentRow
) {
  const recipients = await rules.recipients(
    ctx,
    comment,
    mentionIds(comment.content as any),
    parent
  )
  const { heldBack } = await limitedRecipients(recipients, comment, false)
  if (!heldBack.length) return []
  const { data } = await createAdminClient()
    .from('profiles')
    .select('username')
    .in('id', heldBack)
    .throwOnError()
  return (data ?? []).map((p) => p.username)
}

// C49: drops the notifications a low-karma author may not send. exempt: admins, server flows.
async function limitedRecipients(
  recipients: Recipient[],
  comment: CommentRow,
  exempt: boolean
): Promise<{ recipients: Recipient[]; heldBack: string[] }> {
  if (exempt) return { recipients, heldBack: [] }
  const admin = createAdminClient()
  const { data: author } = await admin
    .from('profiles')
    .select('karma')
    .eq('id', comment.commenter)
    .maybeSingle()
    .throwOnError()
  const karma = author?.karma ?? 0
  if (karma >= MENTION_KARMA && dailyDirectCap(karma) === Infinity) {
    return { recipients, heldBack: [] }
  }
  const { data: earlier } = await admin
    .from('notifications')
    .select('recipient_id')
    .eq('actor_id', comment.commenter)
    .in('reason', DIRECT_REASONS)
    .neq('comment_id', comment.id)
    .gte('created_at', new Date(Date.now() - 24 * 3600_000).toISOString())
    .throwOnError()
  const alreadyNotified = new Set((earlier ?? []).map((n) => n.recipient_id))
  return limitRecipients(recipients, { actorId: comment.commenter, karma, alreadyNotified })
}

// The check, then notifications if it passes (C38). Claude's vote and Pangram run alongside it
// (C46, C48); a comment they collapse notifies nobody. Also run by the notifications sweep for a
// comment whose after-response check never finished. The moderated_at claim makes a second run a
// no-op.
export async function checkThenNotify(
  comment: CommentRow,
  author: Pick<Profile, 'username' | 'full_name'>
) {
  const target = targetOf(comment)
  const rules = rulesFor(target)
  const ctx = await rules.load(target)
  if (!ctx) return
  const { title, href } = rules.label(ctx)
  const [verdict, assessment] = await Promise.all([
    moderateSafely(comment, author, title),
    assess(comment, author, title),
  ])
  const { data: claimed } = await createAdminClient()
    .from('comments')
    .update({ moderated_at: new Date().toISOString() })
    .eq('id', comment.id)
    .is('moderated_at', null)
    .select('id')
  if (!claimed?.length) return
  const collapsed = await applyAssessment(comment, assessment)
  if (verdict) {
    await hold(comment, verdict, href)
    return
  }
  if (collapsed) {
    log.info('comment.collapsed_quietly', { comment_id: comment.id })
    return
  }
  const parent = comment.replying_to
    ? ((await getComment(comment.replying_to)) ?? undefined)
    : undefined
  await notify(rules, ctx, comment, parent)
  await creditReviewIfEligible(comment.id)
}

async function moderateSafely(...args: Parameters<typeof moderate>) {
  try {
    return await moderate(...args)
  } catch (e) {
    // Fail open: the comment stands and notifies as usual.
    log.error('comment.moderation_failed', { comment_id: args[0].id, error: e })
    return null
  }
}

// After the response inside a request; inline outside one (a script, a test).
function deferOrRun(task: () => Promise<void>) {
  const run = () => task().catch((e) => log.error('comment.background_failed', { error: e }))
  try {
    after(run)
  } catch {
    void run()
  }
}

// Record who hears about the comment, then email them after the response is sent (the backup
// sweep sends whatever this misses). Failures are logged, never returned: the comment stands.
async function notify(
  rules: ReturnType<typeof rulesFor>,
  ctx: unknown,
  comment: CommentRow,
  parent?: CommentRow,
  exempt = false
) {
  try {
    const all = [
      ...(await rules.recipients(ctx, comment, mentionIds(comment.content as any), parent)),
      // people who follow the commenter (F4); the strongest reason wins per person (C21)
      ...(await commentFollowers(comment.commenter)),
    ]
    // A low-karma author's mentions and daily direct notifications are limited (C49).
    const { recipients, heldBack } = await limitedRecipients(all, comment, exempt)
    if (heldBack.length) {
      log.info('comment.notify_limited', { comment_id: comment.id, held_back: heldBack.length })
    }
    await recordCommentNotifications(comment, recipients)
  } catch (e) {
    log.error('comment.notify_failed', { comment_id: comment.id, error: e })
    return
  }
  try {
    after(() => sendPendingEmails({ commentId: comment.id }))
  } catch (e) {
    // Outside a request (a script): the sweep sends them.
    log.warn('comment.send_deferred', { comment_id: comment.id, error: e })
  }
}

async function getComment(id: string) {
  const { data } = await createAdminClient()
    .from('comments')
    .select('*')
    .eq('id', id)
    .maybeSingle()
    .throwOnError()
  return data
}

type Actor = { profile: Profile; admin: boolean }

// Edit: the author (their own words; strikethrough etc. for retractions), or a moderator with a
// note (decided with the team 2026-09-30). Every version stays public in the history, with who
// wrote it and the moderator's note. The author is told about a moderator's edit.
export async function edit(
  actor: Actor,
  commentId: string,
  content: unknown,
  note?: string | null
): Promise<Result<{ comment: CommentRow }>> {
  const existing = await getComment(commentId)
  if (!existing) return denied(404, 'comment not found')
  if (existing.deleted_at) return denied(409, 'this comment was removed')
  // Editing could slip new words past a hold (or past a doxxing hold's moved words): wait for review.
  if (existing.held_at && !actor.admin)
    return denied(409, 'this comment is waiting for review and can’t be edited yet')
  const checked = checkContent(content)
  if (!checked.ok) {
    if (checked.tooLong) {
      log.warn('comment.too_long', {
        author: actor.profile.id,
        comment_id: commentId,
        ...checked.tooLong,
      })
    }
    return denied(400, checked.message)
  }
  const byAuthor = existing.commenter === actor.profile.id
  if (!byAuthor && !actor.admin) return denied(403, 'only the author or a moderator can edit')
  const modNote = note?.trim().slice(0, 500) || null
  if (!byAuthor && !modNote) return denied(400, "a moderator's edit needs a note")
  const { data: comment, error } = await createAdminClient()
    .from('comments')
    .update({
      content: checked.content,
      edited_by: actor.profile.id,
      edit_note: byAuthor ? null : modNote,
    })
    .eq('id', commentId)
    .select()
    .single()
  if (error || !comment) {
    log.error('comment.edit_failed', { comment_id: commentId, error })
    return denied(500, 'could not save the edit')
  }
  log.info('comment.edited', { comment_id: commentId, by_moderator: !byAuthor })
  // New words, new translation (C44): the database dropped the old one.
  deferOrRun(async () => {
    await translateComment(comment)
  })
  if (!byAuthor) await tellAuthor(comment, actor.profile.id)
  // An author's edit is checked again (C42); an edit can't clear a hold, only an admin can.
  if (byAuthor && !actor.admin && COMMENT_MODERATION_ENABLED && !comment.held_at) {
    deferOrRun(async () => {
      const rules = rulesFor(targetOf(comment))
      const ctx = await rules.load(targetOf(comment))
      if (!ctx) return
      const title = rules.label(ctx).title
      const [verdict, assessment] = await Promise.all([
        moderateSafely(comment, actor.profile, title),
        assess(comment, actor.profile, title),
      ])
      // An edit is assessed again (C46, C48): Claude's vote and Pangram's check follow the words.
      await applyAssessment(comment, assessment)
      if (verdict) await hold(comment, verdict, rules.label(ctx).href)
      // An edit that brings a review up to length earns the Reviewer bonus (F40), once it passes the check.
      else await creditReviewIfEligible(comment.id)
    })
  } else if (byAuthor) {
    deferOrRun(() => creditReviewIfEligible(comment.id))
  }
  return { ok: true, comment }
}

// Remove: moderators only, with a public reason (mostly private information). A placeholder with
// the reason stays; the text leaves public view (its history is admin-only); replies stay.
// Authors can't delete (decided with the team 2026-09-30): they edit instead.
export async function remove(
  actor: Actor,
  commentId: string,
  reason?: string | null
): Promise<Result> {
  if (!actor.admin)
    return denied(403, 'only moderators can remove a comment; you can edit it instead')
  const modNote = reason?.trim().slice(0, 500)
  if (!modNote) return denied(400, 'a removal needs a reason, shown in place of the comment')
  const existing = await getComment(commentId)
  if (!existing) return denied(404, 'comment not found')
  if (existing.deleted_at) return { ok: true } // already removed: idempotent
  const { data: comment, error } = await createAdminClient()
    .from('comments')
    .update({
      content: null,
      deleted_at: new Date().toISOString(),
      deleted_by: actor.profile.id,
      removed_reason: modNote,
    })
    .eq('id', commentId)
    .select()
    .single()
  if (error || !comment) {
    log.error('comment.remove_failed', { comment_id: commentId, error })
    return denied(500, 'could not remove the comment')
  }
  // Words moved aside for a doxxing hold go too (C41).
  await createAdminClient().from('held_comment_content').delete().eq('comment_id', commentId)
  // Nobody needs an email about a comment that is gone, except its author.
  await createAdminClient()
    .from('notifications')
    .update({ email_status: 'skipped', last_error: 'comment removed' })
    .eq('comment_id', commentId)
    .in('email_status', ['pending'])
  log.info('comment.removed', { comment_id: commentId })
  await tellAuthor(comment, actor.profile.id)
  return { ok: true }
}

async function tellAuthor(comment: CommentRow, moderatorId: string) {
  await recordCommentNotifications(
    comment,
    [{ id: comment.commenter, reason: 'moderated_your_comment' }],
    moderatorId
  )
  try {
    after(() => sendPendingEmails({ commentId: comment.id }))
  } catch (e) {
    log.warn('comment.send_deferred', { comment_id: comment.id, error: e })
  }
}

// Report to the admins: once per person per comment, not your own, optional note, spam toggle.
export async function report(
  reporter: Profile,
  commentId: string,
  input: { isSpam?: boolean; note?: string | null }
): Promise<Result> {
  const existing = await getComment(commentId)
  if (!existing || existing.deleted_at) return denied(404, 'comment not found')
  if (existing.commenter === reporter.id) return denied(400, "you can't report your own comment")
  const limited = await checkRate(reporter.id, 'report')
  if (limited) return limited
  const note = input.note?.trim().slice(0, 2000) || null
  const { error } = await createAdminClient().from('comment_reports').insert({
    comment_id: commentId,
    reporter_id: reporter.id,
    is_spam: !!input.isSpam,
    note,
  })
  if (error?.code === '23505') return denied(409, 'you already reported this comment')
  if (error) {
    log.error('comment.report_failed', { comment_id: commentId, error })
    return denied(500, 'could not send the report')
  }
  log.warn('comment.reported', { comment_id: commentId, is_spam: !!input.isSpam })
  return { ok: true }
}

// From the reports queue (C20): dismiss (the comment stays), or remove the comment with a reason.
// On a held comment (C41), dismissing is approving: the hold lifts and the notifications that
// waited for the verdict go out. Either way every open report on the comment is closed.
export async function resolveReports(
  admin: Actor,
  commentId: string,
  resolution: 'dismissed' | 'removed' | 'approved',
  reason?: string | null
): Promise<Result> {
  if (!admin.admin) return denied(403, 'admins only')
  if (resolution === 'removed') {
    const removed = await remove(admin, commentId, reason)
    if (!removed.ok) return removed
  } else {
    const existing = await getComment(commentId)
    if (existing?.held_at && !existing.deleted_at) {
      resolution = 'approved'
      const released = await release(commentId)
      if (!released) return denied(500, 'could not approve the comment')
      const rules = rulesFor(targetOf(released))
      const ctx = await rules.load(targetOf(released))
      const parent = released.replying_to
        ? ((await getComment(released.replying_to)) ?? undefined)
        : undefined
      if (ctx) await notify(rules, ctx, released, parent)
      // Words moved back from a doxxing hold are translated again (C44).
      if (released.lang === null) await translateComment(released)
      // An approved review can earn the Reviewer bonus it waited for (F40).
      await creditReviewIfEligible(commentId)
      log.info('comment.approved', { comment_id: commentId })
    }
  }
  const { error } = await createAdminClient()
    .from('comment_reports')
    .update({
      resolved_at: new Date().toISOString(),
      resolved_by: admin.profile.id,
      resolution,
    })
    .eq('comment_id', commentId)
    .is('resolved_at', null)
  if (error) return denied(500, 'could not close the reports')
  log.info('comment.reports_resolved', { comment_id: commentId, resolution })
  return { ok: true }
}

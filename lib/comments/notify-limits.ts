// Pure (no server-only imports), so unit tests can import it.
import { pickRecipients } from '@/lib/notifications/pick'
import { REASONS, type Reason, type Recipient } from './types'

// C49: new accounts can't use comments to ping people who didn't ask to hear from them (decided
// 2026-12-21 after a new account tagged funders on its own proposals). Below MENTION_KARMA a
// mention notifies nobody who wouldn't hear about the comment anyway; below each cap the author
// can notify that many distinct people a day directly. Followers opted in, so they don't count.
export const MENTION_KARMA = 20
export const DAILY_DIRECT_CAPS = [
  { below: 20, people: 1 },
  { below: 50, people: 3 },
] as const

// Reasons that reach someone who didn't choose to follow the project or the author.
export const DIRECT_REASONS: Reason[] = [
  'reply_to_you',
  'mention',
  'comment_on_your_project',
  'comment_on_your_profile',
]
const isDirect = (r: Recipient) => DIRECT_REASONS.includes(r.reason)

export function dailyDirectCap(karma: number) {
  return DAILY_DIRECT_CAPS.find((c) => karma < c.below)?.people ?? Infinity
}

// Takes the raw recipient list (before pickRecipients) and returns it with the limited entries
// dropped, plus who was held back: people the comment would have notified directly and now
// doesn't notify at all. Someone held back who also follows the project or the author still hears
// about it for that reason. alreadyNotified: people this author notified directly in the last 24
// hours; they don't use a new slot.
export function limitRecipients(
  recipients: Recipient[],
  opts: { actorId: string; karma: number; alreadyNotified: Set<string> }
): { recipients: Recipient[]; heldBack: string[] } {
  const cap = dailyDirectCap(opts.karma)
  let list =
    opts.karma < MENTION_KARMA ? recipients.filter((r) => r.reason !== 'mention') : recipients

  if (cap !== Infinity) {
    const direct = pickRecipients(list, opts.actorId)
      .filter(isDirect)
      .sort((a, b) => REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason))
    let slots = Math.max(0, cap - opts.alreadyNotified.size)
    const blocked = new Set<string>()
    for (const r of direct) {
      if (opts.alreadyNotified.has(r.id)) continue
      if (slots > 0) slots--
      else blocked.add(r.id)
    }
    list = list.filter((r) => !(blocked.has(r.id) && isDirect(r)))
  }

  const kept = new Set(list.map((r) => r.id))
  const heldBack = [
    ...new Set(
      recipients
        .filter((r) => isDirect(r) && r.id !== opts.actorId && !kept.has(r.id))
        .map((r) => r.id)
    ),
  ]
  return { recipients: list, heldBack }
}

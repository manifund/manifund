const DAY_MS = 24 * 60 * 60 * 1000

type MatchableComment = {
  commenter: string
  created_at: string
  replying_to: string | null
  deleted_at: string | null
  held_at: string | null
}

// F11: nothing links a comment to a fund's grant, so the fund's comment on a project is the top-level comment by one
// of its admins, from a day before the fund's first offer or donation there, that is nearest in time to that gift.
// Nearest, not first: an admin who commented the night before and again alongside the offer meant the second.
export function findFundComment<C extends MatchableComment>(
  comments: C[],
  adminIds: string[],
  firstGiftAt: string
) {
  const giftAt = new Date(firstGiftAt).getTime()
  const from = giftAt - DAY_MS
  const distance = (comment: C) => Math.abs(new Date(comment.created_at).getTime() - giftAt)
  return comments
    .filter(
      (comment) =>
        adminIds.includes(comment.commenter) &&
        !comment.replying_to &&
        !comment.deleted_at &&
        !comment.held_at &&
        new Date(comment.created_at).getTime() >= from
    )
    .sort((a, b) => distance(a) - distance(b) || a.created_at.localeCompare(b.created_at))[0]
}

// Which projects lead the weekly digest (P23). A project scores the week's money given to it and the
// week's notable comments on it; the top few become highlights, each shown with its grants and best
// comment. Everything else is listed more briefly below.
export const DIGEST_HIGHLIGHT_RULES = {
  limit: 4,
  minScore: 4,
  // Each donor's week of giving to a project adds log2(1 + amount / dollarUnit): $250 adds 1,
  // $1,000 about 2.3, $10,000 about 5.4, so one large grant doesn't drown everything else
  dollarUnit: 250,
  regrantorBonus: 1,
  // Comments add their notable score (C36), the best one in full and each next one at half the last
  commentDecay: 0.5,
  moreGrantsLimit: 10,
  moreCommentsLimit: 5,
}

export type ScorableGrant = { projectId: string; amount: number; isRegrantor: boolean }
export type ScoredComment = { projectId: string; totalScore: number }

export const grantScore = (g: ScorableGrant) =>
  Math.log2(1 + Math.max(g.amount, 0) / DIGEST_HIGHLIGHT_RULES.dollarUnit) +
  (g.isRegrantor ? DIGEST_HIGHLIGHT_RULES.regrantorBonus : 0)

export function highlightScores(grants: ScorableGrant[], comments: ScoredComment[]) {
  const scores = new Map<string, number>()
  const add = (id: string, n: number) => scores.set(id, (scores.get(id) ?? 0) + n)
  for (const g of grants) add(g.projectId, grantScore(g))
  const byProject = new Map<string, number[]>()
  for (const c of comments)
    byProject.set(c.projectId, [...(byProject.get(c.projectId) ?? []), c.totalScore])
  byProject.forEach((list, id) =>
    list
      .sort((a, b) => b - a)
      .forEach((s, i) => add(id, s * DIGEST_HIGHLIGHT_RULES.commentDecay ** i))
  )
  return scores
}

export function selectHighlights(grants: ScorableGrant[], comments: ScoredComment[]): string[] {
  return Array.from(highlightScores(grants, comments).entries())
    .filter(([, s]) => s >= DIGEST_HIGHLIGHT_RULES.minScore)
    .sort((a, b) => b[1] - a[1])
    .slice(0, DIGEST_HIGHLIGHT_RULES.limit)
    .map(([id]) => id)
}

// At most one item per project, in the order given
export function onePerProject<T>(items: T[], projectOf: (item: T) => string, limit: number) {
  const seen = new Set<string>()
  return items
    .filter((item) => {
      const id = projectOf(item)
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
    .slice(0, limit)
}

// Which projects lead the weekly digest (P23). A project scores the week's money given to it, how many
// gave, and the week's notable comments on it; the top few become highlights, each shown with its grants and best
// comment. Everything else is listed more briefly below.
export const DIGEST_HIGHLIGHT_RULES = {
  limit: 4,
  minScore: 4,
  // The week's money to a project adds log2(1 + total / dollarUnit): $250 adds 1, $1,000 about 2.3,
  // $10,000 about 5.4, $20,000 about 6.3; each donor after the first adds a little more
  dollarUnit: 250,
  perExtraDonor: 0.25,
  regrantorBonus: 1,
  // Comments add their notable score (C36), the best one in full and each next one at half the last
  commentDecay: 0.5,
  moreGrantsLimit: 10,
  // Comments shorter than this aren't quoted or listed
  minQuoteLength: 40,
  moreCommentsLimit: 5,
}

const R = DIGEST_HIGHLIGHT_RULES

export type ScorableGrant = { projectId: string; amount: number; isRegrantor: boolean }
export type ScoredComment = { projectId: string; totalScore: number }

export function highlightScores(grants: ScorableGrant[], comments: ScoredComment[]) {
  const scores = new Map<string, number>()
  const add = (id: string, n: number) => scores.set(id, (scores.get(id) ?? 0) + n)
  const byProjectGrants = new Map<string, ScorableGrant[]>()
  for (const g of grants)
    byProjectGrants.set(g.projectId, [...(byProjectGrants.get(g.projectId) ?? []), g])
  byProjectGrants.forEach((list, id) => {
    const total = list.reduce((sum, g) => sum + Math.max(g.amount, 0), 0)
    add(id, Math.log2(1 + total / R.dollarUnit))
    add(id, (list.length - 1) * R.perExtraDonor)
    add(id, list.filter((g) => g.isRegrantor).length * R.regrantorBonus)
  })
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

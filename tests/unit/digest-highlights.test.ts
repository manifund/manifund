import { describe, expect, test } from 'bun:test'
import { highlightScores, onePerProject, selectHighlights } from '@/utils/digest-highlights'

const grant = (projectId: string, amount: number, isRegrantor = false) => ({
  projectId,
  amount,
  isRegrantor,
})
const comment = (projectId: string, totalScore: number) => ({ projectId, totalScore })

describe('P23 highlights in the weekly digest', () => {
  test('money counts by log2(1 + week total / 250), plus 1 per regrantor', () => {
    expect(highlightScores([grant('a', 250)], []).get('a')).toBeCloseTo(1)
    expect(highlightScores([grant('a', 750, true)], []).get('a')).toBeCloseTo(3)
  })
  test('each donor after the first adds 0.25', () => {
    expect(highlightScores([grant('a', 100), grant('a', 150)], []).get('a')).toBeCloseTo(1.25)
  })
  test('one $10k grant outweighs ten $100 ones', () => {
    const small = Array.from({ length: 10 }, () => grant('small', 100))
    expect(selectHighlights([grant('big', 10000), ...small], [])).toEqual(['big', 'small'])
  })
  test('comments count in full for the best, then half as much each', () => {
    const s = highlightScores([], [comment('a', 1), comment('a', 4), comment('a', 2)])
    expect(s.get('a')).toBeCloseTo(4 + 1 + 0.25)
  })
  test('two $10k grants beat a pile of cheerleading comments', () => {
    const cheers = Array.from({ length: 9 }, () => comment('cheer', 3))
    const ids = selectHighlights([grant('big', 10000), grant('big', 10000)], cheers)
    expect(ids).toEqual(['big', 'cheer'])
  })
  test('a project can lead on comments alone, but needs a score of 4', () => {
    expect(selectHighlights([], [comment('a', 4)])).toEqual(['a'])
    expect(selectHighlights([grant('b', 500)], [comment('a', 3.9)])).toEqual([])
  })
  test('at most 4', () => {
    const grants = ['a', 'b', 'c', 'd', 'e'].map((id) => grant(id, 10000))
    expect(selectHighlights(grants, [])).toHaveLength(4)
  })
  test('the lists below keep one item per project', () => {
    const items = [comment('a', 5), comment('a', 4), comment('b', 3)]
    expect(onePerProject(items, (c) => c.projectId, 5)).toEqual([comment('a', 5), comment('b', 3)])
  })
})

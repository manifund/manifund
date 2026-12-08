// A fund's comment on a grant (F11): the admin's top-level comment nearest the gift, from a day before it.
import { describe, expect, test } from 'bun:test'
import { findFundComment } from '@/utils/fund-comments'

const comment = (
  id: string,
  created_at: string,
  over: Partial<{ commenter: string; replying_to: string }> = {}
) => ({
  id,
  commenter: 'admin',
  created_at,
  replying_to: null as string | null,
  deleted_at: null,
  held_at: null,
  ...over,
})
const GIFT = '2026-12-08T15:15:00Z'

describe('F11', () => {
  test('the comment posted with the gift beats one from the night before', () => {
    const night = comment('night', '2026-12-07T22:15:52Z')
    const withGift = comment('with', '2026-12-08T15:15:06Z')
    expect(findFundComment([night, withGift], ['admin'], GIFT)?.id).toBe('with')
  })
  test('a comment the night before still matches when it is the only one', () => {
    expect(findFundComment([comment('night', '2026-12-07T22:15:52Z')], ['admin'], GIFT)?.id).toBe(
      'night'
    )
  })
  test('ignores comments more than a day before, replies and other people', () => {
    const comments = [
      comment('old', '2026-12-06T15:00:00Z'),
      comment('reply', '2026-12-08T15:16:00Z', { replying_to: 'x' }),
      comment('other', '2026-12-08T15:15:01Z', { commenter: 'someone' }),
    ]
    expect(findFundComment(comments, ['admin'], GIFT)).toBeUndefined()
  })
})

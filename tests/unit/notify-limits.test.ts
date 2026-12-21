import { describe, expect, test } from 'bun:test'
import { limitRecipients } from '@/lib/comments/notify-limits'
import { pickRecipients } from '@/lib/notifications/pick'
import type { Recipient } from '@/lib/comments/types'

const run = (recipients: Recipient[], karma: number, already: string[] = []) => {
  const out = limitRecipients(recipients, {
    actorId: 'author',
    karma,
    alreadyNotified: new Set(already),
  })
  const picked = Object.fromEntries(
    pickRecipients(out.recipients, 'author').map((r) => [r.id, r.reason])
  )
  return { picked, heldBack: out.heldBack.sort() }
}

describe('C49 new accounts notify few people directly', () => {
  test('below 20 karma a mention alone notifies nobody', () => {
    const { picked, heldBack } = run([{ id: 'funder', reason: 'mention' }], 5)
    expect(picked).toEqual({})
    expect(heldBack).toEqual(['funder'])
  })
  test('below 20 karma a mentioned person who would hear anyway still does, for that reason', () => {
    const { picked } = run(
      [
        { id: 'creator', reason: 'comment_on_your_project' },
        { id: 'creator', reason: 'mention' },
        { id: 'fan', reason: 'mention' },
        { id: 'fan', reason: 'followed_project_comment' },
      ],
      5
    )
    expect(picked).toEqual({ creator: 'comment_on_your_project', fan: 'followed_project_comment' })
  })
  test('below 20 karma: one person a day, the person replied to first', () => {
    const { picked, heldBack } = run(
      [
        { id: 'creator', reason: 'comment_on_your_project' },
        { id: 'asker', reason: 'reply_to_you' },
      ],
      5
    )
    expect(picked).toEqual({ asker: 'reply_to_you' })
    expect(heldBack).toEqual(['creator'])
  })
  test('someone already notified today uses no new slot; a new person past the cap is held back', () => {
    expect(run([{ id: 'asker', reason: 'reply_to_you' }], 5, ['asker']).picked).toEqual({
      asker: 'reply_to_you',
    })
    expect(run([{ id: 'other', reason: 'reply_to_you' }], 5, ['asker']).heldBack).toEqual(['other'])
  })
  test('followers are never limited', () => {
    const { picked } = run(
      [
        { id: 'f1', reason: 'followed_project_comment' },
        { id: 'f2', reason: 'followed_person_comment' },
      ],
      0,
      ['someone']
    )
    expect(picked).toEqual({ f1: 'followed_project_comment', f2: 'followed_person_comment' })
  })
  test('20 to 50 karma: mentions notify, up to 3 people a day', () => {
    const { picked, heldBack } = run(
      [
        { id: 'creator', reason: 'comment_on_your_project' },
        { id: 'a', reason: 'mention' },
        { id: 'b', reason: 'mention' },
      ],
      30,
      ['x', 'y']
    )
    expect(Object.keys(picked)).toEqual(['a'])
    expect(heldBack).toEqual(['b', 'creator'])
  })
  test('50 karma and up: no limit', () => {
    const mentions = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, reason: 'mention' as const }))
    expect(run(mentions, 50, ['x', 'y', 'z']).heldBack).toEqual([])
  })
})

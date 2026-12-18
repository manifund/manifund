// Comment karma (docs/product/comments C45-C48): pure logic in utils/karma.ts, no database.
import { describe, expect, test } from 'bun:test'
import {
  computeKarma,
  isCollapsedComment,
  karmaWeight,
  KARMA_CONFIG,
  newCommentKarma,
  type KarmaCommentRow,
  type KarmaInputs,
} from '@/utils/karma'

const BANK = 'bank'
const profile = (id: string) => ({ id, username: id, full_name: id })
const deposit = (to: string) => ({
  from_id: BANK,
  to_id: to,
  amount: 100,
  type: 'deposit',
  token: 'USD',
  project: null,
})
const comment = (id: string, commenter: string, fields: Partial<KarmaCommentRow> = {}) => ({
  id,
  commenter,
  project: null,
  karma: 0,
  ai_vote: null,
  ai_written: false,
  ...fields,
})
const inputs = (fields: Partial<KarmaInputs>): KarmaInputs => ({
  profiles: [],
  projects: [],
  votes: [],
  comments: [],
  commentRxns: [],
  commentVotes: [],
  bids: [],
  txns: [],
  bankId: BANK,
  ...fields,
})
const W = KARMA_CONFIG.aiCommentVoteWeight

describe('C45 a comment starts with its author’s own upvote', () => {
  test('a new comment is worth the author’s vote weight', () => {
    expect(newCommentKarma(100)).toBeCloseTo(2, 9)
    expect(newCommentKarma(0)).toBe(0)
  })
  test('the recompute gives the same, and the author gains nothing from it', () => {
    const r = computeKarma(
      inputs({ profiles: [profile('a')], txns: [deposit('a')], comments: [comment('c', 'a')] })
    )
    expect(r.comments.get('c')!.karma).toBeCloseTo(karmaWeight(10), 9)
    expect(r.profiles.get('a')!.karma).toBeCloseTo(KARMA_CONFIG.startingKarma, 9)
  })
})

describe('C46 Claude’s first vote', () => {
  test('counts ±aiCommentVoteWeight on the comment and its author', () => {
    const r = computeKarma(
      inputs({
        profiles: [profile('a'), profile('b')],
        comments: [comment('up', 'a', { ai_vote: 1 }), comment('down', 'b', { ai_vote: -1 })],
      })
    )
    expect(r.comments.get('up')!.karma).toBeCloseTo(W, 9)
    expect(r.comments.get('down')!.karma).toBeCloseTo(-W, 9)
    expect(r.profiles.get('a')!.karma).toBeCloseTo(W, 9)
    expect(r.profiles.get('b')!.karma).toBeCloseTo(-W, 9)
  })
})

describe('C47 people’s votes on comments', () => {
  test('weighted by the voter’s karma, and added to the author’s karma', () => {
    const r = computeKarma(
      inputs({
        profiles: [profile('author'), profile('fan'), profile('critic')],
        txns: [deposit('fan'), deposit('critic')],
        comments: [comment('c', 'author')],
        commentVotes: [
          { comment_id: 'c', voter_id: 'fan', magnitude: 1 },
          { comment_id: 'c', voter_id: 'fan2', magnitude: 1 }, // no karma: weight 0
        ],
      })
    )
    expect(r.comments.get('c')!.breakdown.votes).toBeCloseTo(1, 9)
    expect(r.comments.get('c')!.breakdown.voteCount).toBe(2)
    expect(r.profiles.get('author')!.karma).toBeCloseTo(1, 9)
    expect(r.profiles.get('author')!.breakdown.commentVotes).toBeCloseTo(1, 9)
  })
  test('a vote on your own comment doesn’t count', () => {
    const r = computeKarma(
      inputs({
        profiles: [profile('a')],
        txns: [deposit('a')],
        comments: [comment('c', 'a')],
        commentVotes: [{ comment_id: 'c', voter_id: 'a', magnitude: 1 }],
      })
    )
    expect(r.comments.get('c')!.breakdown.votes).toBe(0)
    expect(r.profiles.get('a')!.karma).toBeCloseTo(KARMA_CONFIG.startingKarma, 9)
  })
  test('positive reactions count on the comment as on the author', () => {
    const r = computeKarma(
      inputs({
        profiles: [profile('a'), profile('fan')],
        txns: [deposit('fan')],
        comments: [comment('c', 'a')],
        commentRxns: [{ comment_id: 'c', reactor_id: 'fan', reaction: '💡', txn_id: null }],
      })
    )
    expect(r.comments.get('c')!.breakdown.reacts).toBeCloseTo(KARMA_CONFIG.reactMultiplier, 9)
    expect(r.profiles.get('a')!.breakdown.reacts).toBeCloseTo(KARMA_CONFIG.reactMultiplier, 9)
  })
})

describe('C48 collapsed comments', () => {
  test('below zero karma, or likely AI-written with no karma above zero', () => {
    expect(isCollapsedComment({ karma: -0.5, ai_written: false })).toBe(true)
    expect(isCollapsedComment({ karma: 0, ai_written: false })).toBe(false)
    expect(isCollapsedComment({ karma: 0, ai_written: true })).toBe(true)
    // An upvote (Claude's, a person's, or the author's own) keeps an AI-written comment visible
    expect(isCollapsedComment({ karma: 1, ai_written: true })).toBe(false)
  })
  test('a new account’s comment Claude downvotes is collapsed; one human upvote brings it back', () => {
    const base = {
      profiles: [profile('new'), profile('fan')],
      txns: [deposit('fan')],
      comments: [comment('c', 'new', { ai_vote: -1 })],
    }
    const alone = computeKarma(inputs(base)).comments.get('c')!
    expect(isCollapsedComment({ karma: alone.karma, ai_written: false })).toBe(true)
    const rescued = computeKarma(
      inputs({ ...base, commentVotes: [{ comment_id: 'c', voter_id: 'fan', magnitude: 1 }] })
    ).comments.get('c')!
    expect(isCollapsedComment({ karma: rescued.karma, ai_written: false })).toBe(false)
  })
  test('collapsed comments don’t lift their project', () => {
    const project = {
      id: 'p',
      creator: 'owner',
      created_at: '2026-12-01T00:00:00Z',
      stage: 'active',
      type: 'grant',
      funding_goal: 1000,
      title: 'p',
      slug: 'p',
    }
    const r = computeKarma(
      inputs({
        profiles: [profile('owner'), profile('a'), profile('b')],
        projects: [project],
        // b has no karma, so nothing keeps their AI-written comment up
        txns: [deposit('a')],
        comments: [
          comment('kept', 'a', { project: 'p' }),
          comment('slop', 'b', { project: 'p', ai_written: true }),
        ],
      })
    )
    expect(r.projects.get('p')!.breakdown.commentCount).toBe(1)
  })
})

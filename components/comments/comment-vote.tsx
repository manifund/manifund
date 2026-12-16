'use client'
import { Popover } from '@headlessui/react'
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/20/solid'
import clsx from 'clsx'
import Link from 'next/link'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Avatar } from '@/components/avatar'
import { Tooltip } from '@/components/tooltip'
import type { Comment, CommentVoteWithProfile } from '@/db/comment'
import type { Profile } from '@/db/profile'
import { KARMA_CONFIG, karmaWeight } from '@/utils/karma'

const fmt = (n: number) => (Math.round(n) || 0).toLocaleString()

// ▲ karma ▼ under a comment (C47). Votes are public: the number opens who voted which way,
// Claude's first vote (C46) with its reason, and the author's own upvote (C45).
export function CommentVote(props: {
  comment: Pick<Comment, 'id' | 'commenter' | 'karma' | 'ai_vote' | 'ai_vote_reason'>
  votes: CommentVoteWithProfile[]
  viewer?: Profile
  viewerId?: string // when only the id is known (feeds): the weight comes back from the first vote
}) {
  const { comment, viewer } = props
  const viewerId = viewer?.id ?? props.viewerId
  const isAuthor = !!viewerId && viewerId === comment.commenter
  const initial = props.votes.find((v) => v.voter_id === viewerId)?.magnitude ?? 0
  const [magnitude, setMagnitude] = useState(initial)
  // Feeds don't pass the viewer's profile, so their weight is learned from the server's reply.
  const [learnedWeight, setLearnedWeight] = useState<number | null>(null)
  const weight = viewer ? karmaWeight(viewer.karma ?? 0) : (learnedWeight ?? 0)
  // The stored karma already counts the viewer's vote as loaded; move it by the difference.
  const karma = (comment.karma ?? 0) + (magnitude - initial) * weight
  const votes = [
    ...props.votes.filter((v) => v.voter_id !== viewer?.id || !viewer),
    ...(viewer && magnitude
      ? [
          {
            voter_id: viewer.id,
            magnitude,
            profiles: {
              id: viewer.id,
              username: viewer.username,
              full_name: viewer.full_name,
              avatar_url: viewer.avatar_url,
            },
          },
        ]
      : []),
  ]

  const vote = async (clicked: 1 | -1) => {
    if (!viewerId || isAuthor) return
    const previous = magnitude
    const next = magnitude === clicked ? 0 : clicked
    setMagnitude(next)
    const res = await fetch(`/api/comments/${comment.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ magnitude: next }),
    })
    if (!res.ok) {
      setMagnitude(previous)
      const { error } = await res.json().catch(() => ({ error: null }))
      toast.error(error ?? 'Could not save your vote')
      return
    }
    const { delta } = (await res.json().catch(() => ({}))) as { delta?: number }
    if (typeof delta === 'number' && next !== previous) {
      setLearnedWeight(Math.abs(delta / (next - previous)))
    }
  }

  const hint = (direction: 1 | -1) => {
    const word = direction > 0 ? 'Upvote' : 'Downvote'
    if (!viewerId) return `Sign in to ${word.toLowerCase()}`
    if (isAuthor) return 'You can’t vote on your own comment'
    if (magnitude === direction) return 'Undo your vote'
    if (!viewer && learnedWeight == null) return `${word} (public)`
    const worth = Math.round(weight * 10) / 10
    return `${word} (public): ${direction > 0 ? '+' : '−'}${worth} karma`
  }

  return (
    <div className="flex items-center gap-0.5 text-gray-500">
      <Arrow
        direction={1}
        active={magnitude > 0}
        disabled={!viewerId || isAuthor}
        hint={hint(1)}
        onClick={() => vote(1)}
      />
      <Popover className="relative">
        <Popover.Button
          className={clsx(
            'min-w-[1.25rem] text-center text-xs font-medium tabular-nums hover:underline focus:outline-none',
            karma < 0 ? 'text-gray-400' : 'text-orange-600'
          )}
          aria-label="Who voted"
        >
          {fmt(karma)}
        </Popover.Button>
        <Popover.Panel className="absolute bottom-6 left-0 z-20 w-72 rounded-md border border-gray-200 bg-white p-3 text-xs text-gray-700 shadow-lg">
          <VoteList comment={comment} votes={votes} />
        </Popover.Panel>
      </Popover>
      <Arrow
        direction={-1}
        active={magnitude < 0}
        disabled={!viewerId || isAuthor}
        hint={hint(-1)}
        onClick={() => vote(-1)}
      />
    </div>
  )
}

function VoteList(props: {
  comment: Pick<Comment, 'ai_vote' | 'ai_vote_reason'>
  votes: CommentVoteWithProfile[]
}) {
  const { comment, votes } = props
  const sorted = [...votes].sort((a, b) => b.magnitude - a.magnitude)
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-gray-500">Votes are public.</p>
      {comment.ai_vote ? (
        <div className="flex items-start gap-2">
          <Mark magnitude={comment.ai_vote} />
          <span>
            <span className="font-medium">Claude</span>{' '}
            <span className="text-gray-500">
              (worth {KARMA_CONFIG.aiCommentVoteWeight})
              {comment.ai_vote_reason ? `: ${comment.ai_vote_reason}` : ''}
            </span>
          </span>
        </div>
      ) : null}
      {sorted.map((v) => (
        <div key={v.voter_id} className="flex items-center gap-2">
          <Mark magnitude={v.magnitude} />
          {v.profiles && (
            <Link
              href={`/${v.profiles.username}`}
              className="flex items-center gap-1.5 hover:underline"
            >
              <Avatar
                username={v.profiles.username}
                avatarUrl={v.profiles.avatar_url}
                id={v.profiles.id}
                size="xxs"
                noLink
              />
              {v.profiles.full_name || v.profiles.username}
            </Link>
          )}
        </div>
      ))}
      {!comment.ai_vote && sorted.length === 0 && <p>No votes yet.</p>}
      <p className="mt-1 border-t border-gray-100 pt-1.5 text-gray-500">
        Starts with the author&apos;s own upvote. Each vote counts log
        <sub>{KARMA_CONFIG.weightLogBase}</sub>(voter karma). Below zero, the comment is hidden.{' '}
        <Link href="/about/karma" className="text-orange-600 hover:underline">
          More
        </Link>
      </p>
    </div>
  )
}

function Mark(props: { magnitude: number }) {
  return props.magnitude > 0 ? (
    <ChevronUpIcon className="h-4 w-4 flex-none text-orange-600" />
  ) : (
    <ChevronDownIcon className="h-4 w-4 flex-none text-gray-500" />
  )
}

function Arrow(props: {
  direction: 1 | -1
  active: boolean
  disabled: boolean
  hint: string
  onClick: () => void
}) {
  const { direction, active, disabled, hint, onClick } = props
  const Icon = direction > 0 ? ChevronUpIcon : ChevronDownIcon
  return (
    <Tooltip text={hint} noTap>
      <button
        aria-label={hint}
        aria-pressed={active}
        disabled={disabled}
        onClick={onClick}
        className={clsx(
          'flex h-6 w-6 items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400',
          active
            ? 'bg-orange-100 text-orange-600'
            : 'text-gray-400 enabled:hover:bg-gray-100 enabled:hover:text-gray-700',
          disabled && 'cursor-default'
        )}
      >
        <Icon className="h-5 w-5" />
      </button>
    </Tooltip>
  )
}

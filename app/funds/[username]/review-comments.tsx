'use client'
import Link from 'next/link'
import { Comment } from '@/components/comment'
import { commentHref, targetTitle } from '@/lib/comments/links'
import type { Profile } from '@/db/profile'
import type { RoundReview } from '@/db/community-choice'

// F37: the round's bonus-earning reviews, drawn like a fund's grant comments (F11), each tagged with what it reviews.
export function ReviewComments(props: {
  reviews: RoundReview[]
  userId?: string
  userProfile?: Profile
  userCharityBalance?: number
}) {
  const { reviews, userId, userProfile, userCharityBalance } = props
  return (
    <div className="flex flex-col gap-8 font-normal">
      {reviews.map((review) => {
        const href = commentHref(review)
        return (
          <Comment
            key={review.id}
            comment={review}
            commenter={review.profiles}
            rxns={review.comment_rxns}
            commentHref={href}
            targetLabel={targetTitle(review)}
            userId={userId}
            userProfile={userProfile}
            userCharityBalance={userCharityBalance}
          >
            <Link href={href} className="text-xs text-gray-500 hover:text-gray-700 hover:underline">
              {review.target_org ? 'View on org' : 'View on project'}
            </Link>
          </Comment>
        )
      })}
    </div>
  )
}

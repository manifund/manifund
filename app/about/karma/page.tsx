import { KARMA_CONFIG } from '@/utils/karma'

export const metadata = {
  title: 'Karma',
  description: 'How Manifund karma is calculated and how it orders the homepage.',
}

// Every number on this page comes from KARMA_CONFIG so it can't drift from the formula.
export default function KarmaPage() {
  const c = KARMA_CONFIG
  const tipList = Object.entries(c.tippedReactMultipliers)
    .map(([emoji, mult]) => `${emoji} ×${mult}`)
    .join(', ')
  return (
    <div className="p-5">
      <div className="prose mx-auto font-light">
        <h1>Karma</h1>
        <p>
          Karma is intended as a rough signal of whether you&apos;ve made valuable contributions to
          Manifund and its community, or are trusted by people who have. It is shown on profiles and
          projects, and it decides the default order of the homepage. It is recomputed about once an
          hour.
        </p>

        <h2>Your karma</h2>
        <p>Your karma is the sum of:</p>
        <ul>
          <li>
            <strong>Base karma. </strong>If you&apos;ve ever deposited money on the platform, you
            get {c.startingKarma} karma.
          </li>
          <li>
            <strong>Donations you&apos;ve made.</strong> For each project you donate to,{' '}
            {c.donationScale} × (total given)<sup>{c.donationExponent}</sup>, so $100 is worth about{' '}
            {Math.round(c.donationScale * 100 ** c.donationExponent)} and $10,000 about{' '}
            {Math.round(c.donationScale * 10000 ** c.donationExponent)}. Money committed to a
            proposal before it reached its minimum funding is worth {c.earlyDonationMultiplier}× as
            much.
          </li>
          <li>
            <strong>Donations your projects received. </strong>The same formula, applied to each
            donor&apos;s total to one of your projects.
          </li>
          <li>
            <strong>Votes on your projects.</strong> Each upvote is worth log
            <sub>{c.weightLogBase}</sub>
            (voter&apos;s karma): 1 point from someone with {c.weightLogBase} karma, 2 from someone
            with {c.weightLogBase ** 2}, 3 from someone with {c.weightLogBase ** 3}. Downvotes
            subtract the same amount.
          </li>
          <li>
            <strong>Reactions to your comments.</strong> Positive reactions (
            {c.positiveReacts.join(' ')}) are weighted by the reactor&apos;s karma in the same way,
            then multiplied by {c.reactMultiplier}. Tipped reactions are worth more: {tipList}.
          </li>
          <li>
            <strong>Votes on your comments.</strong> Upvotes and downvotes on your comments,
            weighted the same way. Claude casts the first vote on each new comment: an upvote for a
            particularly helpful or insightful comment, a downvote for an incoherent one that adds
            nothing, and usually no vote. Claude&apos;s vote is worth {c.aiCommentVoteWeight}, like
            a voter with {c.weightLogBase ** c.aiCommentVoteWeight} karma.
          </li>
        </ul>
        <p>
          Because vote weight depends on the voter&apos;s karma, which depends on votes on their own
          projects, we compute everyone&apos;s karma together and iterate until it settles.
        </p>

        <h2>Project karma</h2>
        <p>A project&apos;s karma is the sum of:</p>
        <ul>
          <li>
            A starting value of {c.projectBaseKarma}, so new projects get a chance to be near the
            top.
          </li>
          <li>
            A prior based on the creator&apos;s karma: {c.creatorKarmaCoefficient} × log
            <sub>10</sub>(1 + karma).
          </li>
          <li>Votes, weighted by each voter&apos;s karma as above.</li>
          <li>
            Comments, weighted by the commenter&apos;s karma (hidden comments don&apos;t count).
          </li>
          <li>Donations: the same dollar formula, applied to each donor&apos;s total.</li>
        </ul>

        <h2>Comment karma</h2>
        <p>
          A comment&apos;s karma is its author&apos;s own upvote (log
          <sub>{c.weightLogBase}</sub> of the author&apos;s karma), plus Claude&apos;s vote, votes
          from other people and positive reactions, all weighted as above. Everything but the
          author&apos;s own upvote adds to the author&apos;s karma. Votes on comments are public:
          click a comment&apos;s karma to see who voted.
        </p>
        <p>
          A comment below zero karma is hidden: collapsed in its thread (anyone can open it), left
          out of the comments feed and the weekly digest, and nobody is notified about it. So is a
          comment of 100 words or more that Pangram finds is likely AI-written, unless its karma is
          above zero (an upvote keeps it visible).
        </p>

        <h2>Homepage order</h2>
        <p>
          The homepage sorts projects by karma divided by (age in days + 1)
          <sup>{c.hotAgeExponent}</sup>, so projects will move down over time unless they get more
          votes, comments, or donations. Projects that are no longer accepting donations are
          multiplied by {c.closedProjectMultiplier} in this sort only; their karma is unchanged.
        </p>

        <h2>What doesn&apos;t count</h2>
        <ul>
          <li>
            Votes and comments on your own projects, or voting or reacting on your own comments.
          </li>
          <li>Hidden and draft projects.</li>
        </ul>
      </div>
    </div>
  )
}

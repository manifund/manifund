'use client'
import { type Comment } from '@/db/comment'

// The placeholder for a collapsed comment (C48): likely AI-written, or below zero karma. Anyone
// can open it.
export function CollapsedNotice(props: {
  comment: Pick<Comment, 'ai_written' | 'karma'>
  onReveal: () => void
}) {
  const { comment, onReveal } = props
  const why = comment.ai_written ? 'likely AI-written' : 'voted below zero'
  return (
    <div className="ml-10 w-full rounded-xl rounded-tl-sm border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-500">
      <span className="italic">Comment hidden: {why}.</span>
      <button className="ml-2 text-xs text-gray-500 underline" onClick={onReveal}>
        Show comment
      </button>
    </div>
  )
}

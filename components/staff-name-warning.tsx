import { STAFF_NAME } from '@/utils/staff-name'

// Inline note under a name or email field whose value would get the account held for review (U2).
// Client-side only: the server decides, this just sets expectations. `subject` starts the sentence,
// e.g. "A username".
export function StaffNameWarning(props: { value: string | null | undefined; subject: string }) {
  const { value, subject } = props
  const match = value?.match(STAFF_NAME)?.[0]
  if (!match) return null
  return (
    <p className="text-sm text-amber-700">
      {subject} with &ldquo;{match}&rdquo; in it may be flagged for review, and you won&apos;t be
      able to post until our team clears it.
    </p>
  )
}

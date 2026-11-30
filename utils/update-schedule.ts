import { addDays, addMonths, format } from 'date-fns'

// When progress updates are due, and which reminder a project is at (P25-P27).
// Pure functions: the reminder cron, the admin pages and the project page share them.

// The new reminder schedule only covers deadlines from this date on. Projects that were
// already overdue before it went live get the one-off backfill email, not an automatic
// flood of reminders and admin follow-ups (P26).
export const UPDATE_ESCALATION_START = new Date('2026-12-01T00:00:00Z')

// Reminders go out on the due date, a week later and two weeks later (P26).
export const REMINDER_OFFSETS_DAYS = [0, 7, 14] as const
export type ReminderStep = 0 | 1 | 2

export type UpdateScheduleInput = {
  intervalMonths: number
  // The latest progress update, if any.
  lastUpdateAt: string | null
  // When an admin approved the grant (grant_agreements.approved_at), if known.
  approvedAt: string | null
  // Fallback for old projects with no recorded approval.
  createdAt: string
}

// Deadlines roll: the next update is due one interval after the latest one, or after
// approval if there hasn't been one yet (P25).
export function nextUpdateDue(input: UpdateScheduleInput): Date {
  const anchor = input.lastUpdateAt ?? input.approvedAt ?? input.createdAt
  return addMonths(new Date(anchor), input.intervalMonths)
}

// The latest reminder step that has come due, or null if the deadline hasn't arrived.
export function reminderStep(due: Date, now: Date): ReminderStep | null {
  let step: ReminderStep | null = null
  REMINDER_OFFSETS_DAYS.forEach((days, i) => {
    if (now >= addDays(due, days)) step = i as ReminderStep
  })
  return step
}

// Deadlines from before the schedule went live are left alone (P26).
export function isTracked(due: Date) {
  return due >= UPDATE_ESCALATION_START
}

// A project whose updates are required goes to the admins' follow-up queue after its last
// reminder (P27). Deadlines from before the schedule went live got no reminders, so those
// projects are in the queue straight away. Updates from a 501(c)(3) are optional: they never
// are (P28).
export function needsAdminFollowUp(props: { due: Date; now: Date; updatesOptional: boolean }) {
  const { due, now, updatesOptional } = props
  if (updatesOptional) return false
  return isTracked(due) ? reminderStep(due, now) === 2 : now >= due
}

// update_reminders.due_on is a date column.
export function dueOn(due: Date) {
  return format(due, 'yyyy-MM-dd')
}

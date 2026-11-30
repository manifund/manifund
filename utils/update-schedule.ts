// Day arithmetic in UTC, so the dates don't depend on the server's time zone.
const DAY_MS = 86_400_000
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * DAY_MS)
// Like date-fns addMonths, in UTC: Jan 31 + 1 month = Feb 28.
function addMonths(d: Date, months: number) {
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth() + months
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last)))
}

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
// Whole days (UTC midnight): the daily run then sends "due today" on the due date itself,
// whatever time of day the last update was posted.
export function updateAnchor(input: UpdateScheduleInput): Date {
  const at = new Date(input.lastUpdateAt ?? input.approvedAt ?? input.createdAt)
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()))
}
export function nextUpdateDue(input: UpdateScheduleInput): Date {
  return addMonths(updateAnchor(input), input.intervalMonths)
}

// The required interval under the current agreements (P24). Projects on it also get an optional
// monthly reminder in the months between required updates (P34).
export const REQUIRED_INTERVAL_MONTHS = 3

// update_reminders.step for the optional monthly reminder; 0-2 are the required ones.
export const MONTHLY_STEP = -1 as const

// P34: the optional monthly reminder that has come due, if any: one month, two months... after the
// latest update (or approval), before the required one is due. Only the latest is returned, so a
// missed run doesn't send a backlog. None for projects on the older 6-month agreements, and none
// dated before the schedule went live.
export function monthlyReminderDate(input: UpdateScheduleInput, now: Date): Date | null {
  if (input.intervalMonths !== REQUIRED_INTERVAL_MONTHS) return null
  const anchor = updateAnchor(input)
  let latest: Date | null = null
  for (let k = 1; k < input.intervalMonths; k++) {
    const date = addMonths(anchor, k)
    if (now >= date) latest = date
  }
  return latest && isTracked(latest) ? latest : null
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

// update_reminders.due_on is a date column (UTC, like the due dates).
export function dueOn(due: Date) {
  return due.toISOString().slice(0, 10)
}

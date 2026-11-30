// When progress updates are due and which reminder a project is at (utils/update-schedule.ts).
// Local, no services needed.
import { describe, expect, test } from 'bun:test'
import {
  isTracked,
  needsAdminFollowUp,
  monthlyReminderDate,
  nextUpdateDue,
  reminderStep,
  dueOn,
} from '@/utils/update-schedule'
import { updateIntervalForAgreement } from '@/utils/grant-agreement-write'

const day = (iso: string) => new Date(`${iso}T12:00:00Z`)

describe('P24 the update interval comes from the agreement signed', () => {
  test('3 months from individual v4 and org v2, 6 before that', () => {
    expect(updateIntervalForAgreement({ version: 4 })).toBe(3)
    expect(updateIntervalForAgreement({ version: 3 })).toBe(6)
    expect(updateIntervalForAgreement({ version: null, org_agreement_version: 2 })).toBe(3)
    expect(updateIntervalForAgreement({ version: null, org_agreement_version: 1 })).toBe(6)
  })
})

describe('P25 deadlines roll from the latest update, else approval', () => {
  const base = { intervalMonths: 3, createdAt: '2026-10-01T00:00:00Z' }
  test('from the latest update', () => {
    const due = nextUpdateDue({
      ...base,
      lastUpdateAt: '2027-01-10T00:00:00Z',
      approvedAt: '2026-11-01T00:00:00Z',
    })
    expect(dueOn(due)).toBe('2027-04-10')
  })
  test('from approval when there is no update yet', () => {
    const due = nextUpdateDue({ ...base, lastUpdateAt: null, approvedAt: '2026-12-15T00:00:00Z' })
    expect(dueOn(due)).toBe('2027-03-15')
  })
  test('from creation for old projects with no recorded approval', () => {
    const due = nextUpdateDue({ ...base, intervalMonths: 6, lastUpdateAt: null, approvedAt: null })
    expect(dueOn(due)).toBe('2027-04-01')
  })
})

describe('P26 reminders on the due date, a week later and two weeks later', () => {
  const due = day('2027-02-15')
  test('the step reached so far', () => {
    expect(reminderStep(due, day('2027-02-14'))).toBeNull()
    expect(reminderStep(due, day('2027-02-15'))).toBe(0)
    expect(reminderStep(due, day('2027-02-21'))).toBe(0)
    expect(reminderStep(due, day('2027-02-22'))).toBe(1)
    expect(reminderStep(due, day('2027-03-01'))).toBe(2)
    expect(reminderStep(due, day('2027-06-01'))).toBe(2)
  })
  test('"due today" goes out on the due date, whatever time the last update was posted', () => {
    const due = nextUpdateDue({
      intervalMonths: 3,
      lastUpdateAt: '2027-01-10T23:30:00Z',
      approvedAt: null,
      createdAt: '2026-12-01T00:00:00Z',
    })
    expect(dueOn(due)).toBe('2027-04-10')
    // The daily run is at 15:00 UTC.
    expect(reminderStep(due, new Date('2027-04-10T15:00:00Z'))).toBe(0)
    expect(reminderStep(due, new Date('2027-04-09T15:00:00Z'))).toBeNull()
  })
  test('deadlines from before the schedule went live are not tracked', () => {
    expect(isTracked(day('2026-11-15'))).toBe(false)
    expect(isTracked(day('2026-12-01'))).toBe(true)
  })
})

describe('P27 P28 after the last reminder, required updates go to the admins', () => {
  const due = day('2027-02-15')
  test('required updates are followed up two weeks after the deadline', () => {
    expect(needsAdminFollowUp({ due, now: day('2027-02-28'), updatesOptional: false })).toBe(false)
    expect(needsAdminFollowUp({ due, now: day('2027-03-01'), updatesOptional: false })).toBe(true)
  })
  test('optional updates (501(c)(3)s) never are', () => {
    expect(needsAdminFollowUp({ due, now: day('2027-06-01'), updatesOptional: true })).toBe(false)
  })
  test('deadlines from before the schedule went live are followed up straight away', () => {
    const old = day('2026-06-01')
    expect(needsAdminFollowUp({ due: old, now: day('2026-12-01'), updatesOptional: false })).toBe(
      true
    )
    expect(needsAdminFollowUp({ due: old, now: day('2026-12-01'), updatesOptional: true })).toBe(
      false
    )
  })
})

describe('P34 optional monthly reminders between required updates', () => {
  const input = {
    intervalMonths: 3,
    lastUpdateAt: '2027-01-10T00:00:00Z',
    approvedAt: null,
    createdAt: '2026-12-01T00:00:00Z',
  }
  test('one and two months after the latest update, never on the due date', () => {
    expect(monthlyReminderDate(input, day('2027-02-09'))).toBeNull()
    expect(dueOn(monthlyReminderDate(input, day('2027-02-10'))!)).toBe('2027-02-10')
    expect(dueOn(monthlyReminderDate(input, day('2027-03-20'))!)).toBe('2027-03-10')
    // From the due date on, the required reminders take over; this stays at month 2.
    expect(dueOn(monthlyReminderDate(input, day('2027-04-15'))!)).toBe('2027-03-10')
  })
  test('none for projects on the older 6-month agreements', () => {
    expect(monthlyReminderDate({ ...input, intervalMonths: 6 }, day('2027-03-20'))).toBeNull()
  })
  test('none dated before the schedule went live', () => {
    const early = { ...input, lastUpdateAt: '2026-10-15T00:00:00Z' }
    expect(monthlyReminderDate(early, day('2026-11-20'))).toBeNull()
  })
})

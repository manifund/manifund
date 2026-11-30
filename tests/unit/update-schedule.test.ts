// When progress updates are due and which reminder a project is at (utils/update-schedule.ts).
// Local, no services needed.
import { describe, expect, test } from 'bun:test'
import {
  isTracked,
  needsAdminFollowUp,
  nextUpdateDue,
  reminderStep,
  dueOn,
} from '@/utils/update-schedule'
import { updateIntervalForAgreement } from '@/utils/grant-agreement-write'

const day = (iso: string) => new Date(`${iso}T12:00:00Z`)

describe('P24 the update interval comes from the agreement signed', () => {
  test('2 months from individual v4 and org v2, 6 before that', () => {
    expect(updateIntervalForAgreement({ version: 4 })).toBe(2)
    expect(updateIntervalForAgreement({ version: 3 })).toBe(6)
    expect(updateIntervalForAgreement({ version: null, org_agreement_version: 2 })).toBe(2)
    expect(updateIntervalForAgreement({ version: null, org_agreement_version: 1 })).toBe(6)
  })
})

describe('P25 deadlines roll from the latest update, else approval', () => {
  const base = { intervalMonths: 2, createdAt: '2026-10-01T00:00:00Z' }
  test('from the latest update', () => {
    const due = nextUpdateDue({
      ...base,
      lastUpdateAt: '2027-01-10T00:00:00Z',
      approvedAt: '2026-11-01T00:00:00Z',
    })
    expect(dueOn(due)).toBe('2027-03-10')
  })
  test('from approval when there is no update yet', () => {
    const due = nextUpdateDue({ ...base, lastUpdateAt: null, approvedAt: '2026-12-15T00:00:00Z' })
    expect(dueOn(due)).toBe('2027-02-15')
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

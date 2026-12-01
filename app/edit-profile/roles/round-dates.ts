import {
  CC_END,
  CC_REVIEWER_AMOUNT,
  CC_ROLE_AMOUNT,
  CC_ROLES,
  CC_START,
} from '@/utils/community-choice'
import { formatDateUtc } from '@/utils/formatting'

// CC_END is the moment the last day ends in UTC-12 ("anywhere on Earth"), so the last day is the UTC-12 date
// just before it.
const AOE_OFFSET_MS = 12 * 60 * 60 * 1000

// "December 8"
export function lastDay() {
  return formatDateUtc(new Date(CC_END.getTime() - AOE_OFFSET_MS - 1), {
    month: 'long',
    day: 'numeric',
  })
}

// "December 1"
export function firstDay() {
  return formatDateUtc(CC_START, { month: 'long', day: 'numeric' })
}

// Everything one person could claim: each role, plus the reviewer bonus.
export const CC_MAX_ALLOWANCE = CC_ROLES.length * CC_ROLE_AMOUNT + CC_REVIEWER_AMOUNT

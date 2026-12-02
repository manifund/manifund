// The Reviewer bonus's AI check (F40): which Pangram scores count a review as AI-written. Local, no services needed.
import { describe, expect, test } from 'bun:test'
import { isAiWrittenReview } from '@/utils/community-choice'

describe('F40 a review Pangram reads as AI-written earns no Reviewer bonus', () => {
  test('human-written reviews earn it', () => {
    expect(isAiWrittenReview({ fraction_ai: 0, fraction_ai_assisted: 0 })).toBe(false)
    expect(isAiWrittenReview({ fraction_ai: 0.2, fraction_ai_assisted: 0.2 })).toBe(false)
  })
  test('fully AI-written reviews do not', () => {
    expect(isAiWrittenReview({ fraction_ai: 1, fraction_ai_assisted: 0 })).toBe(true)
  })
  test('AI-assisted text counts with AI-written text', () => {
    // Scores seen in the 2026 round: 35% AI + 38% assisted, and 69% AI + 31% assisted
    expect(isAiWrittenReview({ fraction_ai: 0.35, fraction_ai_assisted: 0.38 })).toBe(true)
    expect(isAiWrittenReview({ fraction_ai: 0.69, fraction_ai_assisted: 0.31 })).toBe(true)
  })
  test('half is the line', () => {
    expect(isAiWrittenReview({ fraction_ai: 0.25, fraction_ai_assisted: 0.25 })).toBe(true)
    expect(isAiWrittenReview({ fraction_ai: 0.25, fraction_ai_assisted: 0.24 })).toBe(false)
  })
})

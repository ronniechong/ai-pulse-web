import { describe, expect, it } from 'vitest'
import { computeDayOfWeekVolume } from './seasonality'
import type { RankingsDailyTotalRow } from './types'

function row(date: string, total_tokens: number): RankingsDailyTotalRow {
  return { date, total_tokens, source: 'pipeline' }
}

describe('computeDayOfWeekVolume', () => {
  it('groups by UTC day-of-week and averages within each group', () => {
    // 2026-08-03 is a Monday (dow=1), 2026-08-04 a Tuesday (dow=2)
    const rows = [row('2026-08-03', 100), row('2026-08-10', 200), row('2026-08-04', 50)]
    const result = computeDayOfWeekVolume(rows)

    const monday = result.find((r) => r.dow === 1)!
    expect(monday.avgTotalTokens).toBe(150)
    expect(monday.days).toBe(2)

    const tuesday = result.find((r) => r.dow === 2)!
    expect(tuesday.avgTotalTokens).toBe(50)
    expect(tuesday.days).toBe(1)
  })

  it('computes deltaVsOverall relative to the mean across all rows', () => {
    const rows = [row('2026-08-03', 100), row('2026-08-04', 300)]
    const result = computeDayOfWeekVolume(rows)
    // overall avg = 200; Monday avg = 100 -> -50%, Tuesday avg = 300 -> +50%
    expect(result.find((r) => r.dow === 1)!.deltaVsOverall).toBeCloseTo(-0.5)
    expect(result.find((r) => r.dow === 2)!.deltaVsOverall).toBeCloseTo(0.5)
  })

  it('omits weekdays with no observations', () => {
    const rows = [row('2026-08-03', 100)] // only Monday
    const result = computeDayOfWeekVolume(rows)
    expect(result).toHaveLength(1)
    expect(result[0].dow).toBe(1)
  })

  it('returns an empty array for no rows, without dividing by zero', () => {
    expect(computeDayOfWeekVolume([])).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { computeRankVolatility } from './volatility'
import type { RankingsHistoryRow } from './types'

function ranks(model: string, values: number[]): RankingsHistoryRow[] {
  return values.map((rank, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    model,
    rank,
    token_share: 0.01,
    source: 'pipeline' as const,
  }))
}

describe('computeRankVolatility', () => {
  it('excludes the "other" aggregate row entirely', () => {
    const rows = ranks('other', Array(30).fill(1))
    expect(computeRankVolatility(rows)).toEqual([])
  })

  it('requires at least 30 days of history before a model is included', () => {
    const rows = ranks('a', Array(29).fill(1))
    expect(computeRankVolatility(rows)).toEqual([])
  })

  it('computes population stdev, min, and max rank once the 30-day floor is met', () => {
    const values = Array(30).fill(5)
    values[0] = 1
    values[1] = 10
    const rows = ranks('a', values)
    const [result] = computeRankVolatility(rows)

    expect(result.model).toBe('a')
    expect(result.days).toBe(30)
    expect(result.minRank).toBe(1)
    expect(result.maxRank).toBe(10)
    expect(result.stdev).toBeGreaterThan(0)
  })

  it('a perfectly stable rank has zero stdev', () => {
    const rows = ranks('a', Array(30).fill(7))
    const [result] = computeRankVolatility(rows)
    expect(result.stdev).toBe(0)
    expect(result.minRank).toBe(7)
    expect(result.maxRank).toBe(7)
  })

  it('sorts results by descending stdev (most volatile first)', () => {
    const stable = ranks('stable', Array(30).fill(5))
    const volatile = ranks('volatile', Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? 1 : 50)))
    const result = computeRankVolatility([...stable, ...volatile])
    expect(result.map((r) => r.model)).toEqual(['volatile', 'stable'])
  })
})

import { describe, expect, it } from 'vitest'
import { humanize, ppChange, rankShares } from './usageProfile'

describe('humanize', () => {
  it('turns snake keys into labels, with "or" as a slash', () => {
    expect(humanize('document_or_report')).toBe('Document / report')
    expect(humanize('code_fix_or_debug')).toBe('Code fix / debug')
    expect(humanize('work')).toBe('Work')
  })
})

describe('rankShares', () => {
  it('ranks, converts to fractions, computes pp change and excludes keys', () => {
    const rows = rankShares({ a: 10, b: 30, none: 50 }, { a: 12, none: 40 }, ['none'])
    expect(rows.map((r) => r.key)).toEqual(['b', 'a'])
    expect(rows[0]).toMatchObject({ share: 0.3, delta: null })
    expect(rows[1].delta).toBeCloseTo(-0.02)
  })

  it('applies a limit after ranking', () => {
    expect(rankShares({ a: 1, b: 2, c: 3 }, undefined, [], 2).map((r) => r.key)).toEqual(['c', 'b'])
  })
})

describe('ppChange', () => {
  it('rounds to 0.1pp so a sub-display change is exactly zero', () => {
    expect(ppChange(16.68, 16.66)).toBe(0)
    expect(ppChange(43.36, 45.56)).toBeCloseTo(-0.022)
    expect(ppChange(1, undefined)).toBeNull()
  })
})

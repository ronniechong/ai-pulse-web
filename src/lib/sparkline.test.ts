import { describe, expect, it } from 'vitest'
import { buildSparklines } from './sparkline'
import type { RankingsHistoryRow } from './types'

function row(date: string, model: string, token_share: number): RankingsHistoryRow {
  return { date, model, rank: 1, token_share, source: 'pipeline' }
}

describe('buildSparklines', () => {
  it('omits models with fewer than 2 history points', () => {
    const rows = [row('2026-08-01', 'a', 0.1)]
    expect(buildSparklines(rows).has('a')).toBe(false)
  })

  it('classifies a monotonically increasing series as up', () => {
    const rows = [row('2026-08-01', 'a', 0.1), row('2026-08-02', 'a', 0.15), row('2026-08-03', 'a', 0.2)]
    expect(buildSparklines(rows).get('a')?.direction).toBe('up')
  })

  it('classifies a monotonically decreasing series as down', () => {
    const rows = [row('2026-08-01', 'a', 0.2), row('2026-08-02', 'a', 0.15), row('2026-08-03', 'a', 0.1)]
    expect(buildSparklines(rows).get('a')?.direction).toBe('down')
  })

  it('classifies a series with negligible range as flat', () => {
    const rows = [row('2026-08-01', 'a', 0.1), row('2026-08-02', 'a', 0.1001), row('2026-08-03', 'a', 0.1)]
    expect(buildSparklines(rows).get('a')?.direction).toBe('flat')
  })

  it('classifies a zig-zagging series as volatile', () => {
    const rows = [
      row('2026-08-01', 'a', 0.1),
      row('2026-08-02', 'a', 0.3),
      row('2026-08-03', 'a', 0.1),
      row('2026-08-04', 'a', 0.3),
      row('2026-08-05', 'a', 0.1),
    ]
    expect(buildSparklines(rows).get('a')?.direction).toBe('volatile')
  })

  it('sorts by date before building the path, regardless of input order', () => {
    const outOfOrder = [row('2026-08-03', 'a', 0.3), row('2026-08-01', 'a', 0.1), row('2026-08-02', 'a', 0.2)]
    const inOrder = [row('2026-08-01', 'a', 0.1), row('2026-08-02', 'a', 0.2), row('2026-08-03', 'a', 0.3)]
    expect(buildSparklines(outOfOrder).get('a')).toEqual(buildSparklines(inOrder).get('a'))
  })

  it('keeps only the trailing 8 points per model', () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      row(`2026-08-${String(i + 1).padStart(2, '0')}`, 'a', i / 100),
    )
    const path = buildSparklines(rows).get('a')!.path
    // 8 points -> 8 path commands (1 "M" + 7 "L")
    expect(path.split(' ')).toHaveLength(8)
  })

  it('builds separate sparklines per model', () => {
    const rows = [
      row('2026-08-01', 'a', 0.1),
      row('2026-08-02', 'a', 0.15),
      row('2026-08-03', 'a', 0.2),
      row('2026-08-01', 'b', 0.5),
      row('2026-08-02', 'b', 0.45),
      row('2026-08-03', 'b', 0.4),
    ]
    const result = buildSparklines(rows)
    expect(result.get('a')?.direction).toBe('up')
    expect(result.get('b')?.direction).toBe('down')
  })

  // classify()'s volatility check (signFlips >= floor(len/3)) is vacuously
  // true for an exactly-2-point series (floor(2/3) === 0, signFlips always
  // 0 since the loop needs a 3rd point to detect a flip) — so a clean
  // 2-point up/down move is unconditionally classified "volatile", never
  // "up"/"down". Documenting the actual (surprising) behavior rather than
  // the direction the length-2 case "should" show, since this is app logic,
  // not something to silently correct while adding tests.
  it('always classifies an exactly-2-point series as volatile, even a clean move', () => {
    const rows = [row('2026-08-01', 'a', 0.1), row('2026-08-02', 'a', 0.2)]
    expect(buildSparklines(rows).get('a')?.direction).toBe('volatile')
  })
})

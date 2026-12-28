// Day-indexed access to the packed series files. Every series is re-based to
// one calendar (day 0 = BASE_DAY), so any two can be compared by index.
export interface PackedSeries {
  start: string
  end: string
  series: Record<string, { from: number; values: (number | null)[] }>
}

export interface Series {
  start: number
  values: (number | null)[]
}

const BASE_DAY = '2025-01-01'
const DAY_MS = 864e5

export const dayIndex = (iso: string): number => Math.round((Date.parse(iso) - Date.parse(BASE_DAY)) / DAY_MS)
export const dayIso = (index: number): string => new Date(Date.parse(BASE_DAY) + index * DAY_MS).toISOString().slice(0, 10)

export function unpack(packed: PackedSeries | null): Map<string, Series> {
  if (!packed) return new Map()
  const base = dayIndex(packed.start)
  return new Map(Object.entries(packed.series).map(([id, s]) => [id, { start: base + s.from, values: s.values }]))
}

export const valueAt = (s: Series | undefined, day: number): number | null => s?.values[day - s.start] ?? null

/** Trailing 7-day mean. Null when the day itself is missing or fewer than four
 * of the seven days have data, so a gap stays a gap. */
export function average7(s: Series | undefined, day: number): number | null {
  if (valueAt(s, day) === null) return null
  let total = 0
  let count = 0
  for (let d = day - 6; d <= day; d++) {
    const v = valueAt(s, d)
    if (v !== null) {
      total += v
      count++
    }
  }
  return count >= 4 ? total / count : null
}

/** Change over a week, or null when either end is missing: being outside the
 * top 50 is not the same as having no usage. */
export function weekChange(s: Series | undefined, day: number): number | null {
  const now = valueAt(s, day)
  const then = valueAt(s, day - 7)
  return now === null || then === null ? null : now - then
}

export const peak = (s: Series | undefined): number => Math.max(0, ...(s?.values.map((v) => v ?? 0) ?? []))

export const days = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)

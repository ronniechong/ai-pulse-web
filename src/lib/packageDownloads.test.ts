import { describe, expect, it } from 'vitest'
import { buildPackageSeries, latest, rollingMean } from './packageDownloads'
import type { PackageDownloadRow, PackageMeta } from './types'

const META: PackageMeta[] = [
  { ecosystem: 'npm', package: 'small', label: 'Small', category: 'provider-sdk' },
  { ecosystem: 'npm', package: 'big', label: 'Big', category: 'provider-sdk' },
  { ecosystem: 'npm', package: 'fw', label: 'FW', category: 'framework' },
  { ecosystem: 'pypi', package: 'big', label: 'Big', category: 'provider-sdk' },
]

function rows(pkg: string, values: number[], ecosystem: 'npm' | 'pypi' = 'npm'): PackageDownloadRow[] {
  return values.map((downloads, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    ecosystem,
    package: pkg,
    downloads,
    source: 'pipeline' as const,
  }))
}

describe('rollingMean', () => {
  it('is null until a full window, then averages', () => {
    expect(rollingMean([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5])
  })
  it('stays null across a gap rather than averaging a partial window', () => {
    expect(rollingMean([1, null, 3, 4], 2)).toEqual([null, null, null, 3.5])
  })
})

describe('buildPackageSeries', () => {
  const data = [...rows('small', Array(8).fill(1)), ...rows('big', Array(8).fill(10)), ...rows('fw', Array(8).fill(5)), ...rows('big', Array(8).fill(99), 'pypi')]

  it('filters by ecosystem and category and sorts by latest value', () => {
    const { dates, series } = buildPackageSeries(data, META, 'npm', 'provider-sdk')
    expect(dates).toHaveLength(8)
    expect(series.map((s) => s.meta.package)).toEqual(['big', 'small'])
    expect(latest(series[0].values)).toBe(10)
  })
})

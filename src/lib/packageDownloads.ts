// Shapes package-downloads-history.json into per-package rolling averages.
// Daily installs swing hard by weekday (CI runs, work weeks), so the chart
// plots a trailing 7-day mean rather than raw days.
import type { PackageCategory, PackageDownloadRow, PackageEcosystem, PackageMeta } from './types'

export const ROLLING_DAYS = 7

export interface PackageSeries {
  meta: PackageMeta
  /** Aligned to `dates`; null until a full window exists. */
  values: (number | null)[]
}

export function rollingMean(values: (number | null)[], window = ROLLING_DAYS): (number | null)[] {
  return values.map((_, i) => {
    if (i + 1 < window) return null
    const slice = values.slice(i + 1 - window, i + 1)
    if (slice.some((v) => v == null)) return null
    return (slice as number[]).reduce((a, b) => a + b, 0) / window
  })
}

export function buildPackageSeries(
  rows: PackageDownloadRow[],
  packages: PackageMeta[],
  ecosystem: PackageEcosystem,
  category: PackageCategory,
): { dates: string[]; series: PackageSeries[] } {
  const wanted = packages.filter((p) => p.ecosystem === ecosystem && p.category === category)
  const names = new Set(wanted.map((p) => p.package))
  const scoped = rows.filter((r) => r.ecosystem === ecosystem && names.has(r.package))
  const dates = [...new Set(scoped.map((r) => r.date))].sort()
  const byPkg = new Map<string, Map<string, number>>()
  for (const r of scoped) {
    if (!byPkg.has(r.package)) byPkg.set(r.package, new Map())
    byPkg.get(r.package)!.set(r.date, r.downloads)
  }
  const series = wanted
    .map((meta) => ({
      meta,
      values: rollingMean(dates.map((d) => byPkg.get(meta.package)?.get(d) ?? null)),
    }))
    // Largest latest value first: legend order and colour slots follow usage.
    .sort((a, b) => (latest(b.values) ?? 0) - (latest(a.values) ?? 0))
  return { dates, series }
}

export function latest(values: (number | null)[]): number | null {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] != null) return values[i]
  return null
}

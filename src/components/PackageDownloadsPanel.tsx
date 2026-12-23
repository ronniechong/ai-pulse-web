import { useMemo, useState } from 'react'
import type { EChartsOption } from 'echarts'
import { useDashboardData } from '@/lib/DashboardDataContext'
import { useEcharts } from '@/hooks/useEcharts'
import { useFormatters } from '@/lib/useFormatters'
import { CHART_COL, SERIES_PALETTE } from '@/lib/tokens'
import { Button } from '@/components/ui/button'
import { trackEvent } from '@/lib/analytics'
import { ROLLING_DAYS, buildPackageSeries, latest } from '@/lib/packageDownloads'
import type { PackageCategory, PackageEcosystem } from '@/lib/types'

const ECOSYSTEMS: { key: PackageEcosystem; label: string }[] = [
  { key: 'npm', label: 'npm' },
  { key: 'pypi', label: 'PyPI' },
]

const CATEGORIES: { key: PackageCategory; label: string }[] = [
  { key: 'provider-sdk', label: 'Provider SDKs' },
  { key: 'framework', label: 'Frameworks' },
  { key: 'protocol', label: 'MCP' },
  { key: 'runtime', label: 'Runtimes' },
]

export function PackageDownloadsPanel() {
  const { packageDownloads, packageDownloadsLoading: loading } = useDashboardData()
  const { compact, date } = useFormatters()
  const [ecosystem, setEcosystem] = useState<PackageEcosystem>('npm')
  const [category, setCategory] = useState<PackageCategory>('provider-sdk')
  const [logScale, setLogScale] = useState(false)

  // Only offer categories this ecosystem actually tracks (npm has no runtimes).
  const available = useMemo(
    () =>
      CATEGORIES.filter((c) => packageDownloads?.packages.some((p) => p.ecosystem === ecosystem && p.category === c.key)),
    [packageDownloads, ecosystem],
  )
  const activeCategory = available.some((c) => c.key === category) ? category : (available[0]?.key ?? category)

  const { dates, series } = useMemo(
    () =>
      packageDownloads
        ? buildPackageSeries(packageDownloads.rows, packageDownloads.packages, ecosystem, activeCategory)
        : { dates: [], series: [] },
    [packageDownloads, ecosystem, activeCategory],
  )
  // Drop the leading days with no full 7-day window so the x-axis starts with data.
  const firstFull = Math.max(0, ROLLING_DAYS - 1)
  const shownDates = dates.slice(firstFull)

  const option: EChartsOption = useMemo(
    () => ({
      grid: { left: 52, right: 16, top: 12, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        formatter: (params) => {
          const list = Array.isArray(params) ? params : [params]
          if (list.length === 0) return ''
          const header = date(String((list[0] as { axisValue?: string }).axisValue))
          const body = list
            .filter((p) => p.value != null)
            .sort((a, b) => Number(b.value) - Number(a.value))
            .map((p) => `${p.marker} ${p.seriesName}: ${compact(Number(p.value))}/day`)
            .join('<br/>')
          return `${header} · ${ROLLING_DAYS}-day avg<br/>${body}`
        },
      },
      xAxis: { type: 'category', data: shownDates, axisLabel: { formatter: (d: string) => date(d) } },
      yAxis: {
        type: logScale ? 'log' : 'value',
        axisLabel: { formatter: (v: number) => compact(v) },
        splitLine: { lineStyle: { color: CHART_COL.border } },
      },
      series: series.map((s, i) => ({
        name: s.meta.label,
        type: 'line',
        showSymbol: false,
        lineStyle: { width: 2, color: SERIES_PALETTE[i % SERIES_PALETTE.length] },
        itemStyle: { color: SERIES_PALETTE[i % SERIES_PALETTE.length] },
        data: s.values.slice(firstFull),
      })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shownDates, series, logScale],
  )

  const ref = useEcharts(option, [shownDates, series, logScale], loading && dates.length === 0)

  return (
    <div className="min-w-[380px] flex-1 basis-full rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-sans text-[13px] font-semibold text-[var(--pulse-text)]">Developer adoption · daily downloads</span>
        <div className="flex flex-wrap gap-1">
          {ECOSYSTEMS.map((e) => (
            <Button
              key={e.key}
              size="sm"
              variant={e.key === ecosystem ? 'default' : 'outline'}
              className="h-auto rounded px-2.5 py-1 font-mono text-[11px]"
              onClick={() => {
                setEcosystem(e.key)
                trackEvent(`package-downloads-ecosystem-${e.key}`)
              }}
            >
              {e.label}
            </Button>
          ))}
          <span className="mx-1 w-px bg-[var(--pulse-border)]" aria-hidden />
          {available.map((c) => (
            <Button
              key={c.key}
              size="sm"
              variant={c.key === activeCategory ? 'default' : 'outline'}
              className="h-auto rounded px-2.5 py-1 font-mono text-[11px]"
              onClick={() => {
                setCategory(c.key)
                trackEvent(`package-downloads-category-${c.key}`)
              }}
            >
              {c.label}
            </Button>
          ))}
          <span className="mx-1 w-px bg-[var(--pulse-border)]" aria-hidden />
          <Button
            size="sm"
            variant={logScale ? 'default' : 'outline'}
            aria-pressed={logScale}
            className="h-auto rounded px-2.5 py-1 font-mono text-[11px]"
            onClick={() => {
              setLogScale((v) => !v)
              trackEvent('package-downloads-log-toggle')
            }}
          >
            log
          </Button>
        </div>
      </div>

      <div className="relative h-[240px] w-full">
        <div ref={ref} className="h-full w-full" />
        {!loading && dates.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center font-sans text-[13px] text-[var(--pulse-faint)]">
            No download data yet.
          </div>
        )}
      </div>

      {series.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {series.map((s, i) => (
            <span key={s.meta.package} className="flex items-center gap-1.5 font-mono text-[10.5px] text-[var(--pulse-muted)]">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: SERIES_PALETTE[i % SERIES_PALETTE.length] }}
                aria-hidden
              />
              {s.meta.label}
              <span className="text-[var(--pulse-faint)]">{s.meta.package}</span>
              <span className="text-[var(--pulse-text)]">{compact(latest(s.values) ?? 0)}/day</span>
            </span>
          ))}
        </div>
      )}

      <div className="mt-2 font-mono text-[10.5px] text-[var(--pulse-faint)]">
        Package installs, not usage (CI/CD inflates both) · {ROLLING_DAYS}-day average · npm via api.npmjs.org, PyPI via
        pypistats.org (no mirrors) · npm and PyPI counts aren&apos;t comparable · daily from{' '}
        {shownDates[0] ? date(shownDates[0]) : '—'}
        {ecosystem === 'pypi' && ' (pypistats only serves the last ~180 days)'}
      </div>
    </div>
  )
}

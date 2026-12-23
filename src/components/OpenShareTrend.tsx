import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import { useDashboardData } from '@/lib/DashboardDataContext'
import { useEcharts } from '@/hooks/useEcharts'
import { CHART_COL } from '@/lib/tokens'
import { useFormatters } from '@/lib/useFormatters'
import { buildCatalogIndex, buildOpenWeightRules, computeOpenShare, type OpenClass } from '@/lib/modelJoin'

const SERIES: { key: OpenClass; label: string; color: () => string }[] = [
  { key: 'open', label: 'Open weights', color: () => CHART_COL.up },
  { key: 'closed', label: 'Closed', color: () => CHART_COL.accent },
  { key: 'unknown', label: 'Unclassified', color: () => CHART_COL.faint },
  { key: 'other', label: 'Outside top 50', color: () => CHART_COL.border },
]

export function OpenShareTrend() {
  const { rankingsHistory, models, rankingsHistoryLoading, modelsLoading } = useDashboardData()
  const { pct, date } = useFormatters()
  const loading = rankingsHistoryLoading || modelsLoading

  const points = useMemo(() => {
    if (!rankingsHistory || !models) return []
    return computeOpenShare(rankingsHistory.rows, buildCatalogIndex(models.models), buildOpenWeightRules(models.models))
  }, [rankingsHistory, models])

  const latest = points[points.length - 1]
  const ranked = latest ? latest.open + latest.closed + latest.unknown : 0
  const openOfRanked = latest && ranked > 0 ? latest.open / ranked : null
  const totals = points.reduce(
    (acc, p) => ({ ranked: acc.ranked + p.open + p.closed + p.unknown, inferred: acc.inferred + p.inferred }),
    { ranked: 0, inferred: 0 },
  )
  const inferredShare = totals.ranked > 0 ? totals.inferred / totals.ranked : 0

  const option: EChartsOption = useMemo(
    () => ({
      grid: { left: 44, right: 16, top: 12, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        formatter: (params) => {
          const list = Array.isArray(params) ? params : [params]
          if (list.length === 0) return ''
          const header = date(String((list[0] as { axisValue?: string }).axisValue))
          return `${header}<br/>${list.map((p) => `${p.marker} ${p.seriesName}: ${pct(Number(p.value))}`).join('<br/>')}`
        },
      },
      xAxis: { type: 'category', data: points.map((p) => p.date), axisLabel: { formatter: (d: string) => date(d) } },
      yAxis: { type: 'value', max: 1, axisLabel: { formatter: (v: number) => pct(v, 0) } },
      series: SERIES.map((s) => ({
        name: s.label,
        type: 'line',
        stack: 'share',
        showSymbol: false,
        lineStyle: { width: 0 },
        areaStyle: { color: s.color(), opacity: 0.85 },
        itemStyle: { color: s.color() },
        data: points.map((p) => p[s.key]),
      })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points],
  )

  const ref = useEcharts(option, [points], loading && points.length === 0)

  return (
    <div className="min-w-[380px] flex-1 rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-sans text-[13px] font-semibold text-[var(--pulse-text)]">Open vs closed · token share</span>
        {openOfRanked != null && (
          <span className="font-mono text-[11px] text-[var(--pulse-muted)]">
            open weights: <span className="text-[var(--pulse-text)]">{pct(openOfRanked)}</span> of top-50 tokens
          </span>
        )}
      </div>

      <div className="relative h-[260px] w-full">
        <div ref={ref} className="h-full w-full" />
        {!loading && points.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center font-sans text-[13px] text-[var(--pulse-faint)]">
            No history yet.
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 font-mono text-[10.5px] text-[var(--pulse-muted)]">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color() }} aria-hidden />
            {s.label}
          </span>
        ))}
      </div>
      <div className="mt-2 font-mono text-[10.5px] text-[var(--pulse-faint)]">
        OpenRouter daily rankings, classified by the OpenRouter catalog&apos;s open-weight flag · retired models inferred
        from their model family or provider when every current model there agrees ({pct(inferredShare, 0)} of ranked
        tokens over the period) · daily from {points[0] ? date(points[0].date) : '—'}
      </div>
    </div>
  )
}

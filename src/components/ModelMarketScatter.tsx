import { useMemo, useState } from 'react'
import type { EChartsOption } from 'echarts'
import { useDashboardData } from '@/lib/DashboardDataContext'
import { useEcharts } from '@/hooks/useEcharts'
import { CHART_COL, FONT_MONO } from '@/lib/tokens'
import { useFormatters } from '@/lib/useFormatters'
import { Button } from '@/components/ui/button'
import { trackEvent } from '@/lib/analytics'
import { blendedPrice, buildCatalogIndex, lookupModel } from '@/lib/modelJoin'
import type { CatalogModel } from '@/lib/types'

type Axis = 'price' | 'quality'

interface Point {
  slug: string
  model: CatalogModel
  share: number
  price: number | null
  quality: number | null
}

const AXIS_LABEL: Record<Axis, string> = { price: 'Price', quality: 'Intelligence' }

export function ModelMarketScatter() {
  const { rankings, models, rankingsLoading, modelsLoading } = useDashboardData()
  const { pct, currency } = useFormatters()
  const [axis, setAxis] = useState<Axis>('price')
  const loading = rankingsLoading || modelsLoading

  const { points, unmatched } = useMemo(() => {
    if (!rankings || !models) return { points: [] as Point[], unmatched: 0 }
    const index = buildCatalogIndex(models.models)
    const out: Point[] = []
    let missing = 0
    for (const r of rankings.models) {
      if (r.model === 'other') continue
      const m = lookupModel(index, r.model)
      if (!m) {
        missing += 1
        continue
      }
      out.push({
        slug: r.model,
        model: m,
        share: r.token_share,
        // :free rows bill at $0 even when the paid twin is the catalog match.
        price: r.model.endsWith(':free') ? 0 : blendedPrice(m),
        quality: m.benchmarks?.intelligence_index ?? null,
      })
    }
    return { points: out, unmatched: missing }
  }, [rankings, models])

  // Log axis can't place $0, so free and unpriced models are counted, not plotted.
  const plotted = points.filter((p) => (axis === 'price' ? p.price != null && p.price > 0 : p.quality != null))
  const hidden = points.length - plotted.length

  const option: EChartsOption = useMemo(
    () => ({
      grid: { left: 52, right: 16, top: 12, bottom: 36 },
      tooltip: {
        formatter: (params) => {
          const p = plotted[(params as { dataIndex: number }).dataIndex]
          if (!p) return ''
          const m = p.model
          const prices =
            m.price_prompt_per_m != null && m.price_completion_per_m != null
              ? `${currency(m.price_prompt_per_m)} in · ${currency(m.price_completion_per_m)} out /1M`
              : 'price varies'
          const bench = m.benchmarks?.intelligence_index != null ? `<br/>Intelligence ${m.benchmarks.intelligence_index}` : ''
          return `${m.name}${p.slug.endsWith(':free') ? ' (free)' : ''}<br/>${pct(p.share)} of top-50 tokens<br/>${prices}${bench}<br/>${m.is_open_weight ? 'Open weights' : 'Closed'}`
        },
      },
      xAxis: {
        type: axis === 'price' ? 'log' : 'value',
        name: axis === 'price' ? 'blended $/1M tokens (3:1 in:out)' : 'Artificial Analysis intelligence index',
        nameLocation: 'middle',
        nameGap: 24,
        nameTextStyle: { fontFamily: FONT_MONO, fontSize: 10, color: CHART_COL.faint },
        scale: axis === 'quality',
        axisLabel: { formatter: (v: number) => (axis === 'price' ? currency(v, v < 1 ? 2 : 0) : String(v)) },
        // Log axes don't pick up the theme's split-line colour.
        splitLine: { lineStyle: { color: CHART_COL.border } },
        axisLine: { lineStyle: { color: CHART_COL.border } },
      },
      yAxis: {
        type: 'log',
        axisLabel: { formatter: (v: number) => pct(v, v < 0.01 ? 1 : 0) },
        splitLine: { lineStyle: { color: CHART_COL.border } },
        axisLine: { lineStyle: { color: CHART_COL.border } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 10,
          data: plotted.map((p) => ({
            value: [axis === 'price' ? p.price! : p.quality!, p.share],
            itemStyle: { color: p.model.is_open_weight ? CHART_COL.up : CHART_COL.accent, opacity: 0.85 },
          })),
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plotted, axis],
  )

  const ref = useEcharts(option, [plotted, axis], loading && points.length === 0)

  return (
    <div className="min-w-[380px] flex-1 rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-sans text-[13px] font-semibold text-[var(--pulse-text)]">
          {AXIS_LABEL[axis]} vs usage · top 50 models
        </span>
        <div className="flex gap-1">
          {(['price', 'quality'] as Axis[]).map((a) => (
            <Button
              key={a}
              size="sm"
              variant={a === axis ? 'default' : 'outline'}
              className="h-auto rounded px-2.5 py-1 font-mono text-[11px]"
              onClick={() => {
                setAxis(a)
                trackEvent(`model-market-axis-${a}`)
              }}
            >
              {AXIS_LABEL[a]}
            </Button>
          ))}
        </div>
      </div>

      <div className="relative h-[260px] w-full">
        <div ref={ref} className="h-full w-full" />
        {!loading && plotted.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center font-sans text-[13px] text-[var(--pulse-faint)]">
            No model catalog data yet.
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 font-mono text-[10.5px] text-[var(--pulse-muted)]">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: CHART_COL.up }} aria-hidden />
          Open weights
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: CHART_COL.accent }} aria-hidden />
          Closed
        </span>
      </div>
      <div className="mt-2 font-mono text-[10.5px] text-[var(--pulse-faint)]">
        Token share from OpenRouter rankings · prices from the OpenRouter catalog
        {axis === 'quality' && ' · intelligence index by Artificial Analysis'}
        {hidden > 0 && ` · ${hidden} not plotted (${axis === 'price' ? 'free or variable price' : 'no benchmark score'})`}
        {unmatched > 0 && ` · ${unmatched} not in today's catalog`}
      </div>
    </div>
  )
}

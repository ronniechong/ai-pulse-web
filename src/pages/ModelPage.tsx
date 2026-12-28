import { Link, useParams } from 'react-router-dom'
import type { LineSeriesOption } from 'echarts'
import { INK, accentColor, base, dateTip, timeAxis, useChart, valueAxis } from '@/explore/chart'
import { fmt, fmtDate } from '@/explore/format'
import { MarketChart } from '@/explore/MarketChart'
import { METRICS } from '@/explore/metrics'
import { ModelTable } from '@/explore/ModelTable'
import { dayIso, days } from '@/explore/series'
import { nearest } from '@/explore/state'
import type { Entity, Store } from '@/explore/store'
import { Panel, Stats } from '@/explore/ui'
import { NotFound, useLoadedStore, useTitle } from './DataPage'

function RankPath({ store, model, best }: { store: Store; model: Entity; best: { rank: number; day: number } | null }) {
  const color = accentColor(model.provider)
  const from = Math.max(0, (model.firstDay ?? 0) - 3)
  const { el } = useChart(
    (c) => {
      c.setOption({
        ...base(),
        grid: { left: 42, right: 24, top: 26, bottom: 28 },
        tooltip: dateTip(fmt.rank),
        xAxis: timeAxis(from, store.last),
        yAxis: valueAxis(fmt.rank, { inverse: true, min: 1, max: 50, interval: 7 }),
        series: [
          {
            type: 'line', name: model.name, step: 'middle', symbolSize: 4, showAllSymbol: false, showSymbol: store.last - from < 40,
            data: days(from, store.last).map((d) => [dayIso(d), model.history.rank(d)]) as LineSeriesOption['data'],
            lineStyle: { width: 2, color }, itemStyle: { color },
            markPoint: best
              ? {
                  symbol: 'circle', symbolSize: 10, itemStyle: { color },
                  label: { show: true, formatter: `Best: #${best.rank}`, position: best.rank < 6 ? 'bottom' : 'top', color: INK.text, distance: 9 },
                  data: [{ coord: [dayIso(best.day), best.rank] }],
                }
              : undefined,
          },
        ],
      })
    },
    [store, model],
  )
  return <div ref={el} role="img" aria-label={`${model.name} rank over time`} className="h-[330px] w-full" />
}

export default function ModelPage() {
  const store = useLoadedStore()
  const id = useParams()['*'] ?? ''
  const model = store.find('models', id)
  useTitle(model?.name ?? 'Model')
  if (!model) return <NotFound what="model" />

  const live = store.entities.models.filter((m) => m.ranked)
  const rivals = nearest(model, live)
  const stat = (key: string) => {
    const v = model.now[key]
    return v === null ? null : METRICS.models[key].format(v)
  }
  let best: { rank: number; day: number } | null = null
  for (const day of days(model.firstDay ?? 0, store.last)) {
    const rank = model.history.rank(day)
    if (rank !== null && (!best || rank < best.rank)) best = { rank, day }
  }
  return (
    <>
      <Link to={`/provider/${model.provider}`} className="mb-2.5 inline-block text-[13px] text-[#838993] hover:text-[var(--pulse-text)]">← {store.providerName(model.provider!)}</Link>
      <h1 className="text-3xl font-semibold">{model.name}</h1>
      <Stats
        items={[
          { label: 'of OpenRouter tokens', value: stat('share') ?? 'Not in top 50' },
          { label: 'rank today', value: stat('rank') },
          { label: 'best rank', value: best && fmt.rank(best.rank) },
          { label: 'per 1M tokens', value: stat('price') },
          { label: 'quality score', value: stat('quality') },
          { label: 'coding score', value: stat('coding') },
          { label: 'context window', value: stat('context') },
          { label: 'weights', value: model.open == null ? null : model.open ? 'Open' : 'Closed' },
          { label: 'released', value: model.released ? fmtDate(model.released) : null },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Rank over time" note="OpenRouter’s daily top 50. Gaps are days outside it.">
          <RankPath key={id} store={store} model={model} best={best} />
        </Panel>
        <Panel title="Price and quality, with its nearest rivals" note="Against today’s top 50. Prices are list prices.">
          <MarketChart focus={[model, ...rivals]} pool={model.ranked ? live : [...live, model]} main={model} />
        </Panel>
      </div>
      {rivals.length > 0 && (
        <Panel title="Closest alternatives" note="Nearest by price and quality score." className="mt-4">
          <ModelTable store={store} models={[model, ...rivals]} color={accentColor(model.provider)} showProvider current={id} />
        </Panel>
      )}
    </>
  )
}

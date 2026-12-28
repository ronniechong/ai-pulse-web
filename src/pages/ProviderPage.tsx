import { Link, useParams } from 'react-router-dom'
import type { LineSeriesOption } from 'echarts'
import { INK, accentColor, base, dateTip, providerColor, timeAxis, tooltip, useChart, valueAxis, type TipItem } from '@/explore/chart'
import { ClaudeUse } from '@/explore/ClaudeUse'
import { esc, fmt, fmtDate } from '@/explore/format'
import { MarketChart } from '@/explore/MarketChart'
import { METRICS } from '@/explore/metrics'
import { ModelTable } from '@/explore/ModelTable'
import { dayIndex, dayIso, days } from '@/explore/series'
import { ranked } from '@/explore/state'
import type { Entity, Store } from '@/explore/store'
import { NOTE, Panel, Stats, Swatch } from '@/explore/ui'
import { NotFound, useLoadedStore, useTitle } from './DataPage'

const MARK_SHARE = 0.05

/** Token share and SDK downloads, stacked on one shared crosshair. */
function Timelines({ store, provider, models }: { store: Store; provider: Entity; models: Entity[] }) {
  const last = store.last
  const from = last - 364
  const color = accentColor(provider.id)
  const hasSdk = provider.now.npm !== null
  const { el } = useChart(
    (c) => {
      const line = (id: string, name: string, tint: string, read: (d: number) => number | null, extra: object): LineSeriesOption => ({
        id, name, type: 'line', showSymbol: false,
        data: days(from, last).map((d) => [dayIso(d), read(d)]) as LineSeriesOption['data'],
        lineStyle: { width: 2, color: tint }, itemStyle: { color: tint }, areaStyle: { opacity: 0.1 }, ...extra,
      })
      const marks = models.flatMap((m) => {
        const day = m.released ? Math.max(dayIndex(m.released), m.firstDay ?? 0) : -1
        const v = day >= from && (m.peakShare ?? 0) >= MARK_SHARE ? provider.history.share(day) : null
        return v === null || v === undefined ? [] : [{ coord: [dayIso(day), v], name: m.name, released: m.released }]
      })
      const grid = (top: number) => ({ left: 52, right: 20, top, height: hasSdk ? 135 : 190 })
      c.setOption({
        ...base(),
        axisPointer: { link: [{ xAxisIndex: 'all' }] },
        tooltip: dateTip((v, id) => (id === 'share' ? fmt.pct1(v) : fmt.compact(v))),
        grid: hasSdk ? [grid(20), grid(210)] : [grid(20)],
        xAxis: hasSdk ? [timeAxis(from, last, { axisLabel: { show: false } }), timeAxis(from, last, { gridIndex: 1 })] : [timeAxis(from, last)],
        yAxis: [
          valueAxis(fmt.pct, { splitNumber: 3 }),
          ...(hasSdk ? [valueAxis(fmt.compact, { splitNumber: 3, gridIndex: 1 })] : []),
        ],
        series: [
          line('share', 'Token share', color, provider.history.share, {
            markPoint: {
              symbol: 'triangle', symbolSize: 11, symbolOffset: [0, 8], label: { show: false }, itemStyle: { color: INK.text }, data: marks,
              tooltip: { ...tooltip, trigger: 'item', formatter: (p: unknown) => `<b>${esc((p as TipItem).name)}</b><br>released ${fmtDate(String((p as TipItem).data.released))}` },
            },
          }),
          ...(hasSdk ? [line('npm', 'npm downloads/day', INK.muted, provider.history.npm, { xAxisIndex: 1, yAxisIndex: 1 })] : []),
        ],
      })
    },
    [store, provider],
  )
  return (
    <Panel
      title={hasSdk ? 'Do developers follow usage?' : 'Token share over time'}
      note={
        hasSdk
          ? 'OpenRouter token share above, npm SDK downloads (7-day average) below, over one year. Triangles mark models that reached 5%.'
          : 'One year of daily OpenRouter share. Triangles mark models that reached 5%. We track no SDK for this provider.'
      }
    >
      <div ref={el} role="img" aria-label={`${provider.name} over one year`} className={`w-full ${hasSdk ? 'h-[380px]' : 'h-[250px]'}`} />
    </Panel>
  )
}

export default function ProviderPage() {
  const store = useLoadedStore()
  const { id = '' } = useParams()
  const provider = store.find('providers', id)
  useTitle(provider?.name ?? 'Provider')
  if (!provider) return <NotFound what="provider" />

  const models = store.entities.models.filter((m) => m.provider === id)
  const live = ranked(models.filter((m) => m.ranked), 'share')
  const stat = (key: string) => {
    const v = provider.now[key]
    return v === null ? null : METRICS.providers[key].format(v)
  }
  return (
    <>
      <Link to="/explore?e=providers" className="mb-2.5 inline-block text-[13px] text-[#838993] hover:text-[var(--pulse-text)]">← All providers</Link>
      <h1 className="flex items-center text-3xl font-semibold"><Swatch color={providerColor(id)} />{provider.name}</h1>
      <Stats
        items={[
          { label: 'of OpenRouter tokens', value: stat('share') ?? 'Not in top 50' },
          { label: 'in 7 days', value: stat('change'), tone: provider.now.change },
          { label: 'of spend (Vercel)', value: stat('gatewaySpend') },
          { label: 'of US adults use it', value: stat('people') },
          { label: 'average list price', value: stat('price') },
          { label: 'best quality score', value: stat('quality') },
          { label: 'npm downloads/day', value: stat('npm') },
          { label: 'PyPI downloads/day', value: stat('pypi') },
          { label: 'on open weights', value: stat('open') },
          { label: 'models in top 50', value: stat('count') },
        ]}
      />
      <Timelines key={id} store={store} provider={provider} models={models} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Its models against the market" note="Models ranked today. Up and to the left is better and cheaper.">
          <MarketChart focus={live} pool={store.entities.models.filter((m) => m.ranked)} />
        </Panel>
        <Panel title="Models ranked today">
          {live.length ? <ModelTable store={store} models={live} color={accentColor(id)} /> : <p className={`mt-2 ${NOTE}`}>None in today’s top 50.</p>}
        </Panel>
      </div>
      {id === 'anthropic' && <ClaudeUse />}
    </>
  )
}

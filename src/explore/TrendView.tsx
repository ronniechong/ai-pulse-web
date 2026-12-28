import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LineSeriesOption } from 'echarts'
import { INK, SLOTS, base, dateTip, isTouch, timeAxis, tooltip, useChart, type TipItem } from './chart'
import { esc, fmtDate } from './format'
import { METRICS, type Metric } from './metrics'
import { dayIndex, dayIso, days } from './series'
import { detailPath, type ExploreState } from './state'
import type { Entity, Store } from './store'
import { NOTE } from './ui'

const RELEASE_MIN_SHARE = 0.05
/** Shortens the middle: names of related models differ at the end. */
export const clip = (s: string, max = 24) => (s.length > max ? `${s.slice(0, max - 9)}…${s.slice(-8)}` : s)

/** First day from `from` on which every entity has a value to index against. */
export function indexBase(entities: Entity[], key: string, from: number, last: number): number | null {
  return days(from, last).find((d) => entities.every((e) => e.history[key]?.(d))) ?? null
}

/** Model releases to mark on a line: a model's own, or a provider's biggest. */
function releases(e: Entity, state: ExploreState, store: Store): Entity[] {
  if (state.type === 'models') return [e]
  if (state.type !== 'providers') return []
  return store.entities.models.filter((m) => m.provider === e.id && (m.peakShare ?? 0) >= RELEASE_MIN_SHARE)
}

export function TrendView({
  store,
  state,
  color,
  highlight,
}: {
  store: Store
  state: ExploreState
  color: (e: Entity) => string
  highlight: string | null
}) {
  const navigate = useNavigate()
  const metric: Metric = METRICS[state.type][state.metric]
  const last = store.last
  const from = state.window ? last - state.window : 0
  const read = (e: Entity, d: number) => e.history[state.metric]?.(d) ?? null
  const picked = state.selected.map((id) => store.find(state.type, id)!)
  const shown = picked.filter((e) => days(from, last).some((d) => read(e, d) !== null))
  const missing = picked.filter((e) => !shown.includes(e))
  const baseDay = state.indexed && shown.length ? indexBase(shown, state.metric, from, last) : null
  // Newer metrics start where their data does, not at the edge of the window.
  const first = days(from, last).find((d) => shown.some((e) => read(e, d) !== null)) ?? from
  const start = baseDay ?? first
  const format = baseDay === null ? metric.format : (v: number) => v.toFixed(0)

  const { el, chart } = useChart(
    (c) => {
      if (!shown.length) return
      const narrow = c.getWidth() < 600
      const lines = shown.map((e): LineSeriesOption => {
        const scale = baseDay === null ? 1 : 100 / read(e, baseDay)!
        const at = (d: number) => {
          const v = read(e, d)
          return v === null ? null : v * scale
        }
        const marks = releases(e, state, store).flatMap((m) => {
          if (!m.released) return []
          const day = Math.max(dayIndex(m.released), m.firstDay ?? 0)
          const v = day >= start && day <= last ? at(day) : null
          return v === null ? [] : [{ coord: [dayIso(day), v], name: m.name, released: m.released }]
        })
        return {
          id: e.id,
          name: e.name,
          type: 'line',
          // A lone day between gaps has no line to draw, so show it as a dot.
          data: days(start, last).map((d) => ({ value: [dayIso(d), at(d)], symbol: at(d) !== null && at(d - 1) === null && at(d + 1) === null ? 'circle' : 'none' })) as LineSeriesOption['data'],
          symbolSize: 5,
          step: metric.step ? 'end' : undefined,
          lineStyle: { width: 2, color: color(e) },
          itemStyle: { color: color(e) },
          triggerEvent: true,
          emphasis: { focus: 'series', lineStyle: { width: 3 } },
          blur: { lineStyle: { opacity: 0.15 } },
          endLabel: { show: true, formatter: clip(e.name, narrow ? 14 : 24), color: INK.text, fontSize: 12, distance: 7 },
          labelLayout: { moveOverlap: 'shiftY' },
          markPoint: {
            symbol: 'triangle',
            symbolSize: 11,
            symbolOffset: [0, 9],
            label: { show: false },
            itemStyle: { color: color(e), borderColor: INK.panel, borderWidth: 1 },
            tooltip: {
              ...tooltip,
              trigger: 'item',
              formatter: (p: unknown) => `<b>${esc((p as TipItem).name)}</b><br>released ${fmtDate(String((p as TipItem).data.released))}`,
            },
            data: marks,
          } as LineSeriesOption['markPoint'],
        }
      })
      c.setOption({
        ...base(),
        grid: { left: 60, right: narrow ? 96 : 165, top: 20, bottom: 74 },
        xAxis: timeAxis(start, last),
        yAxis: {
          type: 'value',
          inverse: metric.inverse,
          min: metric.inverse ? 1 : undefined,
          axisLabel: { color: INK.faint, fontSize: 11, formatter: format },
          splitLine: { lineStyle: { color: INK.grid } },
        },
        tooltip: dateTip(format, metric.inverse),
        series: lines,
        dataZoom: [
          // On touch screens dragging must keep scrolling the page.
          ...(isTouch() ? [] : [{ type: 'inside' as const, zoomOnMouseWheel: 'ctrl' as const }]),
          {
            type: 'slider',
            height: 22,
            bottom: 14,
            borderColor: INK.border,
            backgroundColor: 'transparent',
            fillerColor: 'rgba(57,135,229,.15)',
            dataBackground: { lineStyle: { color: INK.faint }, areaStyle: { color: INK.grid } },
            selectedDataBackground: { lineStyle: { color: SLOTS[0] }, areaStyle: { color: SLOTS[0], opacity: 0.15 } },
            textStyle: { color: INK.faint, fontSize: 11 },
          },
        ],
      })
      c.on('click', (p) => {
        const path = p.componentType === 'series' && p.seriesId ? detailPath(state.type, p.seriesId) : null
        if (path) navigate(path)
      })
    },
    [store, state.type, state.metric, state.window, state.indexed, state.selected.join()],
  )
  useEffect(() => {
    chart.current?.dispatchAction({ type: 'downplay' })
    if (highlight) chart.current?.dispatchAction({ type: 'highlight', seriesId: highlight })
  }, [chart, highlight])

  const notes = [
    store.about(state.type, state.metric),
    missing.length > 0 && `No data here for ${missing.map((e) => e.name).join(', ')}.`,
    baseDay !== null && `Indexed: ${fmtDate(dayIso(baseDay))} = 100${baseDay > first ? ', the first day every selected line has data' : ''}.`,
    state.indexed && baseDay === null && shown.length > 0 && 'These lines never share a day with data, so actual values are shown.',
    (state.type === 'models' || state.type === 'providers') && shown.length > 0 && 'Triangles mark model releases. Click a line for details.',
  ].filter(Boolean)
  return (
    <>
      {shown.length === 0 && (
        <p className="p-5 text-[13px] text-[var(--pulse-muted)]">
          {picked.length ? 'Nothing selected has data for this metric and period.' : 'Pick something from the list to plot it.'}
        </p>
      )}
      <div
        ref={el}
        role="img"
        aria-label={`${metric.label} over time for ${shown.map((e) => e.name).join(', ')}. The Table view has the figures.`}
        className={shown.length ? 'h-[440px] w-full lg:h-[520px]' : 'hidden'}
      />
      <p className={`mt-2 ${NOTE}`}>{notes.join(' ')}</p>
    </>
  )
}

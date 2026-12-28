// Shared chart setup for Explore and the detail pages: the chart types they
// need, one colour per provider, and common axis and tooltip styling.
import { useEffect, useRef, type RefObject } from 'react'
import * as echarts from 'echarts/core'
import { LineChart, MapChart, ScatterChart } from 'echarts/charts'
import {
  AxisPointerComponent,
  DataZoomInsideComponent,
  DataZoomSliderComponent,
  GridComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapContinuousComponent,
} from 'echarts/components'
import { LabelLayout } from 'echarts/features'
import { CanvasRenderer } from 'echarts/renderers'
import type { ECharts } from 'echarts'
import { CHART_COL, FONT_SANS } from '@/lib/tokens'
import { esc, fmtDate } from './format'
import { dayIso } from './series'

echarts.use([
  LineChart, MapChart, ScatterChart, AxisPointerComponent, DataZoomInsideComponent, DataZoomSliderComponent,
  GridComponent, MarkPointComponent, TooltipComponent, VisualMapContinuousComponent, LabelLayout, CanvasRenderer,
])

/** Colour-blind-checked against the panel background. Order matters. */
export const SLOTS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767']
export const GREY = '#8b93a0'
export const OPEN_COLOR = SLOTS[0]
export const CLOSED_COLOR = SLOTS[3]
const PROVIDER_SLOT: Record<string, number> = {
  deepseek: 0, anthropic: 1, openai: 2, google: 3, meta: 4, 'z-ai': 5, 'x-ai': 6, tencent: 7,
}
/** Fixed for the providers people look for most; the rest are grey and always
 * labelled. */
export const providerColor = (id: string | undefined): string => SLOTS[PROVIDER_SLOT[id ?? '']] ?? GREY
/** For a page about one provider, where grey would look disabled. */
export const accentColor = (id: string | undefined): string => (providerColor(id) === GREY ? SLOTS[0] : providerColor(id))

export const INK = { ...CHART_COL, faint: '#838993', grid: '#2a3038' }

export const calm = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
export const isTouch = (): boolean => window.matchMedia?.('(pointer: coarse)').matches ?? false

export const base = () => ({
  animation: !calm(),
  animationDuration: 500,
  animationDurationUpdate: 400,
  backgroundColor: 'transparent',
  textStyle: { fontFamily: FONT_SANS, color: INK.muted },
})
export const tooltip = {
  backgroundColor: INK.panel2,
  borderColor: INK.border,
  padding: [8, 11],
  textStyle: { color: INK.text, fontSize: 12 },
  confine: true,
}
const axisLabel = { color: INK.faint, fontSize: 11, hideOverlap: true }
export const valueAxis = (format: (v: number) => string, extra: object = {}) => ({
  type: 'value' as const,
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: { ...axisLabel, formatter: format },
  splitLine: { lineStyle: { color: INK.grid } },
  ...extra,
})
export const timeAxis = (from: number, to: number, extra: object = {}) => ({
  type: 'time' as const,
  min: dayIso(from),
  max: dayIso(to),
  axisLine: { lineStyle: { color: INK.border } },
  axisTick: { show: false },
  axisLabel: { ...axisLabel, formatter: { year: '{yyyy}', month: '{MMM}', day: '{MMM} {d}' } },
  splitLine: { show: false },
  ...extra,
})

export interface TipItem {
  name: string
  seriesId: string
  seriesName: string
  color: string
  value: (number | string | null)[]
  data: Record<string, unknown>
}
export const muted = (text: string): string => `<span style="color:${INK.muted}">${text}</span>`
export const dateTip = (format: (v: number, seriesId: string) => string, ascending = false) => ({
  ...tooltip,
  trigger: 'axis' as const,
  axisPointer: { type: 'line' as const, lineStyle: { color: INK.faint } },
  formatter: (input: unknown) => {
    const rows = (input as TipItem[])
      .filter((p) => p.value?.[1] != null)
      .sort((a, b) => ((b.value[1] as number) - (a.value[1] as number)) * (ascending ? -1 : 1))
    if (!rows.length) return ''
    const lines = rows.map(
      (p) =>
        `<i style="display:inline-block;width:12px;height:3px;border-radius:2px;background:${p.color};margin-right:7px;vertical-align:3px"></i><b>${format(p.value[1] as number, p.seriesId)}</b> ${muted(esc(p.seriesName))}`,
    )
    return `<div style="color:${INK.faint}">${fmtDate(String(rows[0].value[0]), true)}</div>${lines.join('<br>')}`
  },
})

/** Owns one chart. `setup` runs on a fresh instance whenever `deps` change and
 * may return a cleanup. */
export function useChart(
  setup: (chart: ECharts) => void | (() => void),
  deps: unknown[],
): { el: RefObject<HTMLDivElement | null>; chart: RefObject<ECharts | null> } {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<ECharts | null>(null)
  useEffect(() => {
    if (!el.current) return
    const instance = echarts.init(el.current) as unknown as ECharts
    chart.current = instance
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(el.current)
    const cleanup = setup(instance)
    return () => {
      cleanup?.()
      observer.disconnect()
      instance.dispose()
      chart.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { el, chart }
}

let world: Promise<void> | null = null
/** Loads the country shapes once, on the first map shown. */
export function loadWorld(): Promise<void> {
  world ??= fetch(`${import.meta.env.BASE_URL}world.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`world.json ${res.status}`)
      return res.json()
    })
    .then((geo) => echarts.registerMap('world', geo))
    .catch((e) => {
      world = null
      throw e
    })
  return world
}

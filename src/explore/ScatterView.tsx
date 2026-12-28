import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ScatterSeriesOption } from 'echarts'
import { CLOSED_COLOR, GREY, INK, OPEN_COLOR, base, calm, muted, tooltip, useChart, valueAxis, type TipItem } from './chart'
import { esc, fmtDate } from './format'
import { METRICS, type Metric } from './metrics'
import { dayIso } from './series'
import { MAX_SELECTED, detailPath, frontier, toggle, type ExploreState } from './state'
import type { Entity, Store } from './store'
import { NOTE, Swatch } from './ui'

const YEAR = 365
const usable = (m: Metric, v: number | null): v is number => v !== null && (!m.log || v >= (m.floor ?? Number.MIN_VALUE))

type Point = { id: string; name: string; value: [number, number]; size: number | null; symbolSize: number } & Record<string, unknown>

export function ScatterView({
  store,
  state,
  color,
  onSelect,
}: {
  store: Store
  state: ExploreState
  color: (e: Entity) => string
  onSelect: (ids: string[]) => void
}) {
  const navigate = useNavigate()
  const { type, selected } = state
  const known = METRICS[type]
  const [x, y, size] = [known[state.x], known[state.y], known[state.size]]
  const timed = Boolean(x.playable && y.playable)
  const pool = useMemo(
    () => store.entities[type].filter((e) => type !== 'models' || timed || e.ranked || selected.includes(e.id)),
    [store, type, timed, selected],
  )
  // Sources lag by different amounts: end on the latest day both axes have.
  const end = useMemo(() => {
    if (!timed) return store.last
    let d = store.last
    while (d > store.last - 10 && !pool.some((e) => e.history[state.x](d) !== null && e.history[state.y](d) !== null)) d--
    return d
  }, [store, pool, timed, state.x, state.y])

  const [picked, setPicked] = useState<number | null>(null)
  const day = Math.min(picked ?? end, end)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setPicked((d) => Math.min(end, (d ?? end) + 3)), 160)
    return () => clearInterval(timer)
  }, [playing, end])
  if (playing && day >= end) setPlaying(false)

  const read = (key: string, e: Entity) => (timed && known[key].playable ? e.history[key](day) : e.now[key])
  const biggest = Math.max(...pool.map((e) => read(state.size, e) ?? 0)) || 1
  const points = pool
    .flatMap((e): Point[] => {
      const [px, py, z] = [read(state.x, e), read(state.y, e), read(state.size, e)]
      if (!usable(x, px) || !usable(y, py)) return []
      const on = selected.includes(e.id)
      const fill = type === 'models' ? (e.open === null ? GREY : e.open ? OPEN_COLOR : CLOSED_COLOR) : color(e)
      return [
        {
          id: e.id,
          name: e.name,
          value: [px, py],
          size: z,
          symbolSize: 10 + 44 * Math.sqrt(Math.max(0, z ?? 0) / biggest),
          itemStyle: { color: fill, opacity: !selected.length || on ? 0.85 : 0.35, borderColor: on ? INK.text : INK.panel, borderWidth: on ? 1.5 : 1 },
          label: { show: on || type === 'providers', formatter: e.name, position: 'right', color: INK.text, fontSize: 12, textBorderColor: INK.panel, textBorderWidth: 3 },
        },
      ]
    })
    .sort((a, b) => b.symbolSize - a.symbolSize)
  const latest = useRef({ points, selected, onSelect })
  latest.current = { points, selected, onSelect }

  const spendVsVolume = type === 'providers' && state.x === 'gatewayTokens' && state.y === 'gatewaySpend'
  const bestValue = type === 'models' && state.x === 'price' && state.y === 'quality'

  const { el, chart } = useChart(
    (c) => {
      // Hold the axes still while time plays.
      const extent = (key: string) => {
        const m = known[key]
        if (!timed) return { scale: true }
        const seen: number[] = []
        for (let d = Math.max(0, end - YEAR); d <= end; d += 5) for (const e of pool) {
          const v = e.history[key](d)
          if (usable(m, v)) seen.push(v)
        }
        const lo = seen.reduce((a, b) => Math.min(a, b), Infinity)
        const hi = seen.reduce((a, b) => Math.max(a, b), -Infinity)
        if (!seen.length) return { scale: true }
        return m.log ? { min: lo * 0.8, max: hi * 1.3 } : { min: lo >= 0 ? 0 : lo - (hi - lo) * 0.05, max: hi * 1.08 }
      }
      const axis = (key: string) => {
        const m = known[key]
        const axis = valueAxis(m.format, { type: m.log ? 'log' : 'value', name: m.label, inverse: m.inverse, ...extent(key) })
        // Fixed log limits aren't round numbers and crowd the labels beside them.
        return m.log && timed ? { ...axis, axisLabel: { ...axis.axisLabel, showMinLabel: false, showMaxLabel: false } } : axis
      }
      const guide = (data: number[][], text: string, step?: 'end') => ({
        type: 'line' as const, step, silent: true, showSymbol: false, z: 1, data,
        lineStyle: { color: INK.muted, type: 'dashed' as const, width: 1.5 },
        endLabel: { show: true, formatter: text, color: INK.muted, fontSize: 11, offset: [-96, -10] },
      })
      const line = frontier(pool).map((m) => [m.now.price!, m.now.quality!])
      c.setOption({
        ...base(),
        grid: { left: 60, right: 60, top: 40, bottom: 52 },
        xAxis: { ...axis(state.x), nameLocation: 'middle', nameGap: 32, nameTextStyle: { color: INK.muted, fontSize: 12 } },
        yAxis: { ...axis(state.y), nameLocation: 'end', nameTextStyle: { color: INK.muted, fontSize: 12, align: 'left', padding: [0, 0, 0, -46] } },
        tooltip: {
          ...tooltip,
          trigger: 'item',
          formatter: (input: unknown) => {
            const p = input as TipItem
            const rows: [Metric, number | null][] = [[x, p.value[0] as number], [y, p.value[1] as number], [size, p.data.size as number | null]]
            return `<b>${esc(p.name)}</b><br>${rows.map(([m, v]) => `${v === null ? 'no data' : m.format(v)} ${muted(m.label)}`).join('<br>')}`
          },
        },
        series: [
          { id: 'points', type: 'scatter', data: latest.current.points as unknown as ScatterSeriesOption['data'], labelLayout: { hideOverlap: true }, emphasis: { scale: 1.15 } },
          ...(spendVsVolume ? [guide([[0.001, 0.001], [0.9, 0.9]], 'Spend = volume')] : []),
          ...(bestValue && line.length > 1 ? [guide(line, 'Best value line', 'end')] : []),
        ],
      })

      // Drag to select a group; a plain click toggles one point.
      const zr = c.getZr()
      let from: [number, number] | null = null
      let box: HTMLDivElement | null = null
      let dragged = false
      const reset = () => {
        from = null
        box?.remove()
        box = null
      }
      zr.on('mousedown', (e) => {
        from = [e.offsetX, e.offsetY]
        dragged = false
      })
      zr.on('mousemove', (e) => {
        if (!from) return
        const [w, h] = [Math.abs(e.offsetX - from[0]), Math.abs(e.offsetY - from[1])]
        if (!dragged && w + h < 8) return
        dragged = true
        if (!box) {
          box = document.createElement('div')
          box.className = 'pointer-events-none absolute z-10 border border-[var(--pulse-accent)] bg-[var(--pulse-accent-soft)]'
          c.getDom().append(box)
        }
        Object.assign(box.style, { left: `${Math.min(e.offsetX, from[0])}px`, top: `${Math.min(e.offsetY, from[1])}px`, width: `${w}px`, height: `${h}px` })
      })
      zr.on('mouseup', (e) => {
        if (dragged && from) {
          const [left, right] = [from[0], e.offsetX].sort((a, b) => a - b)
          const [top, bottom] = [from[1], e.offsetY].sort((a, b) => a - b)
          const hit = latest.current.points.filter((p) => {
            const [px, py] = c.convertToPixel({ gridIndex: 0 }, p.value)
            return px >= left && px <= right && py >= top && py <= bottom
          })
          if (hit.length) latest.current.onSelect(hit.slice(0, MAX_SELECTED).map((p) => p.id))
        }
        reset()
      })
      zr.on('globalout', reset)
      c.on('click', (p) => {
        if (!dragged && p.seriesId === 'points') latest.current.onSelect(toggle(latest.current.selected, (p.data as Point).id))
      })
      return reset
    },
    [store, type, state.x, state.y, state.size, end],
  )
  useEffect(() => {
    chart.current?.setOption({
      animationDurationUpdate: playing ? 160 : 300,
      animationEasingUpdate: playing ? 'linear' : 'cubicOut',
      series: [{ id: 'points', data: latest.current.points as unknown as ScatterSeriesOption['data'] }],
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, selected.join(), pool])

  const start = Math.max(0, end - YEAR)
  const unplotted = pool.length - points.length
  const links = selected.map((id) => store.find(type, id)!).filter((e) => detailPath(type, e.id))
  return (
    <>
      <div
        ref={el}
        role="img"
        aria-label={`${y.label} against ${x.label}, ${points.length} plotted. The Table view has the figures.`}
        className="relative h-[400px] w-full lg:h-[480px]"
      />
      {timed && (
        <div className="mt-1 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!playing && day >= end) setPicked(start)
              setPlaying(!playing)
            }}
            className="min-w-[70px] cursor-pointer rounded-md bg-[var(--pulse-accent)] px-3 py-1.5 text-[13px] font-semibold text-[#0d1218]"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <input
            type="range"
            aria-label="Date"
            aria-valuetext={fmtDate(dayIso(day))}
            min={start}
            max={end}
            step={calm() ? 7 : 1}
            value={day}
            onChange={(e) => {
              setPlaying(false)
              setPicked(Number(e.target.value))
            }}
            className="min-w-0 flex-1 accent-[var(--pulse-accent)]"
          />
          <span className="w-[96px] text-right font-mono text-xs">{fmtDate(dayIso(day))}</span>
        </div>
      )}
      <p className={`mt-2 ${NOTE}`}>
        {type === 'models' && (
          <span className="mr-3 inline-flex items-center gap-3 text-[var(--pulse-muted)]">
            <span className="inline-flex items-center"><Swatch color={OPEN_COLOR} />Open weight</span>
            <span className="inline-flex items-center"><Swatch color={CLOSED_COLOR} />Closed</span>
          </span>
        )}
        {unplotted > 0 && `${unplotted} of ${pool.length} aren’t plotted: no data${x.log || y.log ? ', or too small or free for a log axis' : ''}. `}
        {spendVsVolume && 'Above the dashed line, a provider earns more than its volume suggests. '}
        Drag to select a group.{' '}
        {[...new Set([state.x, state.y, state.size])].map((k) => `${known[k].label}: ${store.about(type, k)}`).join(' ')}
      </p>
      {links.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {links.map((e) => (
            <button key={e.id} type="button" onClick={() => navigate(detailPath(type, e.id)!)} className="cursor-pointer text-[var(--pulse-accent)] underline">
              {e.name}
            </button>
          ))}
        </p>
      )}
    </>
  )
}

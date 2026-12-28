import { useEffect, useState } from 'react'
import { INK, base, isTouch, loadWorld, muted, tooltip, useChart, type TipItem } from './chart'
import { esc } from './format'
import { METRICS } from './metrics'
import type { Entity } from './store'

const RAMP = ['#123a63', '#1b64be', '#519ced', '#cce3fd']

/** Countries shaded by rank, so a few very high values don't wash out the rest. */
export function WorldMap({
  countries,
  metric: key,
  marked,
  focus,
  onPick,
  className,
}: {
  countries: Entity[]
  metric: string
  marked: string[]
  /** One country to fill in a contrasting colour. */
  focus?: string
  onPick: (id: string) => void
  className: string
}) {
  const metric = METRICS.countries[key]
  const [ready, setReady] = useState<boolean | null>(false)
  useEffect(() => {
    let cancelled = false
    loadWorld().then(() => !cancelled && setReady(true), () => !cancelled && setReady(null))
    return () => {
      cancelled = true
    }
  }, [])
  const listed = countries.filter((e) => e.now[key] !== null).sort((a, b) => a.now[key]! - b.now[key]!)
  const { el } = useChart(
    (c) => {
      if (!ready) return
      c.setOption({
        ...base(),
        tooltip: {
          ...tooltip,
          trigger: 'item',
          formatter: (input: unknown) => {
            const i = listed.findIndex((e) => e.id === (input as TipItem).name)
            if (i < 0) return 'No data'
            return `<b>${esc(listed[i].name)}</b><br>${metric.format(listed[i].now[key]!)} ${muted(metric.label)}<br>${muted(`${listed.length - i} of ${listed.length}`)}`
          },
        },
        visualMap: { show: false, min: 0, max: 1, inRange: { color: RAMP } },
        series: [
          {
            type: 'map',
            map: 'world',
            roam: isTouch() ? false : true,
            scaleLimit: { min: 1, max: 8 },
            left: 8, right: 8, top: 10, bottom: 10,
            selectedMode: false,
            itemStyle: { areaColor: INK.panel2, borderColor: INK.panel, borderWidth: 0.7 },
            emphasis: { label: { show: false }, itemStyle: { areaColor: '#e8935f' } },
            data: listed.map((e, i) => ({
              name: e.id,
              value: i / Math.max(1, listed.length - 1),
              ...(e.id === focus
                ? { itemStyle: { areaColor: '#d95926', color: '#d95926', borderColor: '#fff', borderWidth: 1.5 }, visualMap: false }
                : marked.includes(e.id) && { itemStyle: { borderColor: '#fff', borderWidth: 1.8 } }),
            })),
          },
        ],
      })
      c.on('click', (p) => {
        if (listed.some((e) => e.id === p.name)) onPick(p.name)
      })
    },
    [ready, countries, key, marked.join(), focus],
  )
  return (
    <>
      <div ref={el} role="img" aria-label={`World map of ${metric.label}. The list and table have the figures.`} className={className} />
      {ready === null && <p className="text-[13px] text-[var(--pulse-muted)]">The map couldn’t be loaded. The table has the same figures.</p>}
      {listed.length > 1 && (
        <div className="mt-1 flex items-center gap-2 text-xs text-[var(--pulse-muted)]">
          {metric.format(listed[0].now[key]!)}
          <i className="h-2 w-32 rounded-sm" style={{ background: `linear-gradient(90deg,${RAMP.join()})` }} />
          {metric.format(listed.at(-1)!.now[key]!)}
        </div>
      )}
    </>
  )
}

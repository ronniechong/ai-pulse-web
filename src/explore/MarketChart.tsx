import { useNavigate } from 'react-router-dom'
import { GREY, INK, accentColor, base, tooltip, useChart, valueAxis, type TipItem } from './chart'
import { esc, fmt } from './format'
import type { Entity } from './store'
import { NOTE } from './ui'

/** Price against quality, with some models picked out from the market. */
export function MarketChart({ focus, pool, main }: { focus: Entity[]; pool: Entity[]; main?: Entity }) {
  const navigate = useNavigate()
  const scored = pool.filter((m) => (m.now.price ?? 0) > 0 && m.now.quality !== null)
  const plotted = focus.filter((m) => scored.includes(m))
  const { el } = useChart(
    (c) => {
      if (!plotted.length) return
      c.setOption({
        ...base(),
        grid: { left: 40, right: 24, top: 18, bottom: 44 },
        tooltip: {
          ...tooltip,
          trigger: 'item',
          formatter: (input: unknown) => {
            const p = input as TipItem
            return `<b>${esc(p.name)}</b><br>${fmt.usd(p.value[0] as number)} per 1M · quality ${p.value[1]}`
          },
        },
        xAxis: valueAxis(fmt.usd, { type: 'log', name: 'Price per 1M tokens', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: INK.faint } }),
        yAxis: valueAxis(String, { scale: true }),
        series: [
          {
            type: 'scatter',
            labelLayout: { hideOverlap: true },
            data: scored.map((m) => {
              const on = plotted.includes(m)
              return {
                name: m.name,
                id: m.id,
                value: [m.now.price!, m.now.quality!],
                symbolSize: on ? 14 : 9,
                itemStyle: { color: !on ? GREY : main && m !== main ? '#d5d8dc' : accentColor(m.provider), opacity: on ? 1 : 0.35, borderColor: INK.panel, borderWidth: 1.5 },
                label: { show: on, formatter: m.name, position: m.now.price! > 1.5 ? 'left' : 'right', color: INK.text, fontSize: 11, textBorderColor: INK.panel, textBorderWidth: 3 },
              }
            }),
          },
        ],
      })
      c.on('click', (p) => {
        navigate(`/model/${(p.data as { id: string }).id}`)
      })
    },
    [focus.map((m) => m.id).join(), pool],
  )
  return plotted.length ? (
    <div ref={el} role="img" aria-label={`Price against quality for ${plotted.map((m) => m.name).join(', ')}`} className="h-[330px] w-full" />
  ) : (
    <p className={`mt-2 ${NOTE}`}>Nothing here has both a price and a quality score, so it can’t be placed.</p>
  )
}

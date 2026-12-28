import { INK, base, dateTip, timeAxis, useChart, valueAxis } from '@/explore/chart'
import { dayIso, days } from '@/explore/series'
import type { LineSeriesOption } from 'echarts'
import type { Evidence } from './today'

const short = (name: string) => (name.length > 18 ? `${name.slice(0, 17)}…` : name)

export default function StoryChart({ evidence }: { evidence: Evidence }) {
  const { lines, from, to, format, step } = evidence
  const { el } = useChart(
    (c) => {
      const narrow = c.getWidth() < 480
      c.setOption({
        ...base(),
        grid: { left: 48, right: narrow ? 92 : 128, top: 14, bottom: 26 },
        tooltip: dateTip(format),
        xAxis: timeAxis(from, to),
        yAxis: valueAxis(format, { splitNumber: 4 }),
        series: lines.map((l, i): LineSeriesOption => ({
          id: l.id, name: l.name, type: 'line', showSymbol: false, step: step ? 'end' : undefined,
          data: days(from, to).map((d) => [dayIso(d), l.read(d)]) as LineSeriesOption['data'],
          lineStyle: { width: 2.5, color: l.color }, itemStyle: { color: l.color }, areaStyle: i ? undefined : { opacity: 0.12 },
          endLabel: { show: true, formatter: short(l.name), color: INK.text, fontSize: narrow ? 10 : 12, distance: 8 },
          labelLayout: { moveOverlap: 'shiftY' },
        })),
      })
    },
    [evidence],
  )
  return <div ref={el} role="img" aria-label={`${evidence.title}: ${lines.map((l) => l.name).join(', ')}`} className="h-[260px] w-full sm:h-[300px]" />
}

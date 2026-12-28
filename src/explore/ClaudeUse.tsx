import type { OccupationsData, UsageProfileData } from '@/lib/types'
import { humanize, rankShares } from '@/lib/usageProfile'
import { INK, base, muted, providerColor, tooltip, useChart, valueAxis, type TipItem } from './chart'
import { esc, fmt } from './format'
import { useFile } from './store'
import { Bar, NOTE, Panel } from './ui'

const COLOR = providerColor('anthropic')
const percent = (v: number) => `${v}%`

function Occupations({ data }: { data: OccupationsData }) {
  const rows = data.occupations.filter((o) => o.automation_pct != null && o.usage_pct != null)
  const labelled = new Set([...rows].sort((a, b) => b.usage_pct! - a.usage_pct!).slice(0, 7))
  const { el } = useChart(
    (c) => {
      c.setOption({
        ...base(),
        grid: { left: 42, right: 30, top: 28, bottom: 44 },
        tooltip: {
          ...tooltip,
          trigger: 'item',
          formatter: (input: unknown) => {
            const p = input as TipItem
            return `<b>${esc(p.name)}</b><br>${p.value[1]}% ${muted('of use')}<br>${p.value[0]}% ${muted('automated')}`
          },
        },
        xAxis: valueAxis(percent, { scale: true, name: 'Automated', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: INK.faint } }),
        yAxis: valueAxis(percent, { name: 'Share of use', nameTextStyle: { color: INK.faint, align: 'left', padding: [0, 0, 0, -30] } }),
        series: [
          {
            type: 'scatter',
            symbolSize: 13,
            labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
            data: rows.map((o) => ({
              name: o.name,
              value: [o.automation_pct!, o.usage_pct!],
              itemStyle: { color: COLOR, opacity: 0.85, borderColor: INK.panel, borderWidth: 1.5 },
              label: { show: labelled.has(o), formatter: o.name.length > 26 ? `${o.name.slice(0, 25)}…` : o.name, position: o.automation_pct! > 58 ? 'left' : 'right', color: INK.muted, fontSize: 11 },
            })),
          },
        ],
      })
    },
    [data],
  )
  return <div ref={el} role="img" aria-label="Occupations by share of Claude use and how automated it is" className="h-[340px] w-full" />
}

/** Anthropic publishes how Claude is used; no other provider has an equivalent. */
export function ClaudeUse() {
  const usage = useFile<UsageProfileData>('usage-profile')
  const occupations = useFile<OccupationsData>('occupations')
  const now = usage?.global[0]
  if (!now && !occupations) return null
  const made = now ? rankShares(now.artifacts, undefined, ['none', 'other'], 8) : []
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-semibold">What Claude is used for</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {occupations && (
          <Panel title="Who hands work over, and who works alongside" note="Each dot is an occupation’s tasks. Further right means more fully automated.">
            <Occupations data={occupations} />
          </Panel>
        )}
        {now && (
          <Panel title="What people ask it to make">
            {made.map((r) => <Bar key={r.key} label={r.label} share={r.share / made[0].share} color={COLOR} text={fmt.pct1(r.share)} />)}
            <h3 className="mt-5 text-sm font-semibold">Why they use it</h3>
            {['work', 'personal', 'coursework'].map((k) => <Bar key={k} label={humanize(k)} share={now.use_case[k] / 100} color={COLOR} text={fmt.pct(now.use_case[k] / 100)} />)}
          </Panel>
        )}
      </div>
      <p className={`mt-2 ${NOTE}`}>
        Anthropic Economic Index{now && `, ${now.period.start} to ${now.period.end}`}. This covers Claude only, so it can’t be compared across providers.
      </p>
    </section>
  )
}

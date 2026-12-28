import { Suspense, lazy, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { SectionErrorBoundary } from '@/components/SectionErrorBoundary'
import { GREY, OPEN_COLOR, providerColor } from '@/explore/colors'
import { fmt, fmtDate } from '@/explore/format'
import { METRICS } from '@/explore/metrics'
import { useFile, type Entity, type Store } from '@/explore/store'
import { days, unpack, valueAt, type PackedSeries } from '@/explore/series'
import { MiniLine, NOTE, PANEL, Swatch } from '@/explore/ui'
import { SERIES_BASE } from '@/lib/api'
import type { AiTransparencyData, CommentaryArchiveData, CommentaryData, FactsData } from '@/lib/types'
import { Leaders } from '@/today/Leaders'
import { Race } from '@/today/Race'
import { cards, defaultEvidence, evidenceFor, explore, priceBands, scorecard, withNames, type Card, type Evidence } from '@/today/today'
import { useLoadedStore } from './DataPage'

// The only part of this page that needs the chart library.
const StoryChart = lazy(() => import('@/today/StoryChart'))

const HEADING = 'mb-3 text-lg font-semibold'
const LINK = 'text-[var(--pulse-accent)] hover:underline'

function TodaysStory({ store, facts, commentary }: { store: Store; facts: FactsData | null | undefined; commentary: CommentaryData | null | undefined }) {
  const lead = facts?.stories?.[0]
  const evidence = useMemo(
    () => (facts === undefined ? null : (lead && evidenceFor(store, lead.evidence)) || defaultEvidence(store)),
    [store, facts, lead],
  )
  const headline = commentary?.headline ?? lead?.headline
  const summary = commentary?.summary ?? lead?.text
  return (
    <section className="grid gap-6 lg:grid-cols-[5fr_7fr]">
      <div>
        <p className="mb-1.5 text-xs text-[#838993]">Today’s story</p>
        {headline ? (
          <>
            <h2 className="mb-3 text-[22px] font-semibold leading-tight text-balance sm:text-2xl">{withNames(store, headline)}</h2>
            {summary && <p className="mb-4 text-[15px] leading-relaxed text-[var(--pulse-muted)]">{withNames(store, summary)}</p>}
            <p className={NOTE}>
              {lead?.caveat ?? 'This is OpenRouter traffic, not all AI use.'}
              {commentary?.source === 'llm' && ' Written by AI and checked against the data.'}
            </p>
          </>
        ) : (
          <p className="text-[var(--pulse-muted)]">{commentary === null ? 'Today’s story couldn’t be loaded.' : 'Loading…'}</p>
        )}
      </div>
      <div className={`${PANEL} min-w-0`}>
        {evidence && (
          <>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold">{evidence.title}</h3>
              <Link to={evidence.link} className={`shrink-0 text-xs ${LINK}`}>Open in Explore →</Link>
            </div>
            <Suspense fallback={<div className="h-[260px] sm:h-[300px]" />}>
              <StoryChart evidence={evidence} />
            </Suspense>
          </>
        )}
      </div>
    </section>
  )
}

/** Fills its box, scaled to its own range. Missing days break the line. */
function Spark({ lines, height, zero = false }: { lines: { values: (number | null)[]; color: string }[]; height: number; zero?: boolean }) {
  const all = lines.flatMap((l) => l.values.filter((v) => v !== null))
  const low = zero ? 0 : Math.min(...all)
  const span = Math.max(...all) - low || 1
  const path = (values: (number | null)[]) =>
    values
      .map((v, i) => (v === null ? '' : `${i && values[i - 1] !== null ? 'L' : 'M'}${((i / Math.max(1, values.length - 1)) * 200).toFixed(1)},${(height - 3 - ((v - low) / span) * (height - 6)).toFixed(1)}`))
      .join('')
  return (
    <svg viewBox={`0 0 200 ${height}`} preserveAspectRatio="none" aria-hidden className="block w-full" style={{ height }}>
      {lines.map((l, i) => (
        <path key={i} d={path(l.values)} fill="none" stroke={l.color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

function KeyNumbers({ store }: { store: Store }) {
  const open = useFile<PackedSeries>('market.open_weight_share', SERIES_BASE)
  const { last } = store
  const openSeries = useMemo(() => unpack(open ?? null).get('all'), [open])
  const leader = [...store.entities.providers].sort((a, b) => (b.now.share ?? 0) - (a.now.share ?? 0))[0]
  const bands = priceBands(store)
  const relative = (now: number, then: number) => `${now >= then ? '+' : '−'}${Math.abs((now / then - 1) * 100).toFixed(1)}%`
  const tiles = [
    { label: 'Tokens a day', read: store.totalTokens, format: fmt.compact, change: relative, color: GREY },
    { label: `${leader.name}’s share of tokens`, read: leader.history.share, format: fmt.pct1, change: (a: number, b: number) => fmt.points(a - b), color: providerColor(leader.id) },
    { label: 'On open-weight models', read: (d: number) => valueAt(openSeries, d), format: fmt.pct1, change: (a: number, b: number) => fmt.points(a - b), color: GREY },
  ]
  const tile = 'min-w-0 bg-[var(--pulse-panel)] p-4'
  return (
    <section>
      <h2 className={HEADING}>OpenRouter in four numbers</h2>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-border)] lg:grid-cols-4">
        {tiles.map((t) => {
          const now = t.read(last)
          const then = t.read(last - 7)
          return (
            <div key={t.label} className={tile}>
              <p className="text-xs text-[#838993]">{t.label}</p>
              <p className="text-2xl font-semibold sm:text-[28px]">{now === null ? 'No data' : t.format(now)}</p>
              <p className="mb-2 min-h-4 font-mono text-[11.5px] text-[var(--pulse-muted)]">{now !== null && then !== null && `${t.change(now, then)} in a week`}</p>
              {now !== null && <Spark height={40} lines={[{ values: days(last - 59, last).map(t.read), color: t.color }]} />}
            </div>
          )
        })}
        {store.averagePrice !== null && bands.length > 0 && (
          <div className={tile}>
            <p className="text-xs text-[#838993]">Average list price</p>
            <p className="text-2xl font-semibold sm:text-[28px]">{fmt.usd(store.averagePrice)}</p>
            <p className="mb-2 font-mono text-[11.5px] text-[var(--pulse-muted)]">per 1M tokens, by usage</p>
            <div className="mt-3 flex h-3.5 gap-0.5 overflow-hidden rounded" role="img" aria-label={bands.map((b) => `${fmt.pct(b.share)} ${b.label}`).join(', ')}>
              {bands.map((b) => <i key={b.label} title={`${fmt.pct(b.share)} of tokens: ${b.label}`} style={{ flex: b.share, background: b.color }} />)}
            </div>
            <p className="mt-1.5 text-xs text-[#838993]">{fmt.pct(bands[0].share)} of tokens cost {bands[0].label}</p>
          </div>
        )}
      </div>
      <p className={`mt-2 ${NOTE}`}>Small charts show the last 60 days.</p>
    </section>
  )
}

function ValuePlot({ scored, best }: { scored: Entity[]; best: Entity[] }) {
  const logs = scored.map((m) => Math.log10(m.now.price!))
  const scores = scored.map((m) => m.now.quality!)
  const place = (v: number, all: number[]) => (v - Math.min(...all)) / (Math.max(...all) - Math.min(...all) || 1)
  const x = (m: Entity) => 6 + place(Math.log10(m.now.price!), logs) * 288
  const y = (m: Entity) => 114 - place(m.now.quality!, scores) * 104
  const steps = best.map((m, i) => (i ? `H${x(m)}V${y(m)}` : `M${x(m)},${y(m)}`)).join('')
  return (
    <>
      <svg viewBox="0 0 300 120" aria-hidden className="block h-[120px] w-full">
        {scored.map((m) => <circle key={m.id} cx={x(m)} cy={y(m)} r="3.5" fill={best.includes(m) ? OPEN_COLOR : GREY} opacity={best.includes(m) ? 1 : 0.5} />)}
        <path d={steps} fill="none" stroke={OPEN_COLOR} strokeWidth="1.5" />
      </svg>
      <p className={NOTE}>Right costs more, up scores higher. The line joins the best value.</p>
    </>
  )
}

function CardLines({ evidence }: { evidence: Evidence }) {
  const range = days(evidence.from, evidence.to)
  return (
    <>
      <Spark height={100} zero lines={evidence.lines.map((l) => ({ values: range.map(l.read), color: l.color }))} />
      <p className={NOTE}>{evidence.title}, last {range.length} days</p>
    </>
  )
}

function WorthKnowing({ store, list }: { store: Store; list: Card[] }) {
  if (!list.length) return null
  return (
    <section>
      <h2 className={HEADING}>Worth knowing</h2>
      <div className={`grid gap-4 ${['', 'md:grid-cols-2', 'md:grid-cols-3'][list.length - 1]}`}>
        {list.map((c) => (
          <Link key={c.id} to={c.link} data-goatcounter-click="today-card" className={`${PANEL} flex min-w-0 flex-col hover:border-[var(--pulse-muted)]`}>
            <h3 className="mb-1 text-[15px] font-semibold leading-snug">{withNames(store, c.title)}</h3>
            <p className="mb-3 text-[13px] text-[var(--pulse-muted)]">{c.text}</p>
            <div className="mt-auto">
              {c.chart?.kind === 'lines' && <CardLines evidence={c.chart.evidence} />}
              {c.chart?.kind === 'value' && <ValuePlot scored={c.chart.scored} best={c.chart.best} />}
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

const COLUMNS = [
  { key: 'share', label: 'Tokens' },
  { key: 'change', label: '7 days' },
  { key: 'gatewaySpend', label: 'Spend' },
  { key: 'people', label: 'US adults' },
  { key: 'price', label: 'Avg price' },
  { key: 'quality', label: 'Best quality' },
]

function Scorecard({ store }: { store: Store }) {
  const rows = scorecard(store)
  const { last } = store
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">Provider scorecard</h2>
        <Link to={explore({ e: 'providers', v: 'table' })} className={`text-[13px] ${LINK}`}>All providers and measures →</Link>
      </div>
      <div className={`${PANEL} overflow-x-auto !p-1.5`} tabIndex={0} role="region" aria-label="Provider scorecard">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="text-xs text-[#838993]">
              <th scope="col" className="px-2.5 py-2 text-left font-medium">Provider</th>
              <th scope="col" className="px-2.5 text-right font-medium whitespace-nowrap">90 days</th>
              {COLUMNS.map((c) => <th key={c.key} scope="col" className="px-2.5 text-right font-medium whitespace-nowrap">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-[var(--pulse-border)] hover:bg-[var(--pulse-panel2)]">
                <td className="px-2.5 py-2 whitespace-nowrap">
                  <Link to={`/provider/${p.id}`} className="hover:underline"><Swatch color={providerColor(p.id)} />{p.name}</Link>
                </td>
                <td className="px-2.5 text-right"><MiniLine values={days(last - 89, last).map(p.history.share)} color={providerColor(p.id)} /></td>
                {COLUMNS.map(({ key }) => {
                  const v = p.now[key] ?? null
                  const tone = key === 'change' && v !== null ? (v >= 0.0005 ? 'var(--pulse-up)' : v <= -0.0005 ? 'var(--pulse-down)' : undefined) : undefined
                  return (
                    <td key={key} className={`px-2.5 text-right font-mono text-xs whitespace-nowrap ${v === null ? 'text-[#838993]' : ''}`} style={{ color: tone }}>
                      {v === null ? 'no data' : METRICS.providers[key].format(v)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={`mt-2 ${NOTE}`}>The eight largest by tokens, spend or people. Tokens: OpenRouter. Spend: Vercel, 7-day average. US adults: Epoch AI and Ipsos poll.</p>
    </section>
  )
}

function Behind({ store }: { store: Store }) {
  const archive = useFile<CommentaryArchiveData>('commentary-archive')
  const ai = useFile<AiTransparencyData>('ai-transparency')
  const recent = archive?.entries.slice(0, 5) ?? []
  if (!recent.length && !ai) return null
  const facts = ai && [
    ['of AI calls passed our checks', ai.llm_reliability.success_rate === null ? 'No data' : fmt.pct(ai.llm_reliability.success_rate)],
    ['quality tests passing', `${ai.eval_suite.passed}/${ai.eval_suite.total}`],
    ['spent this month', `$${ai.spend.month_to_date_usd.toFixed(2)}`],
    ['spent in total', `$${ai.spend.lifetime_usd.toFixed(2)}`],
  ]
  return (
    <section>
      <h2 className={HEADING}>Behind the commentary</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {recent.length > 0 && (
          <div className={`${PANEL} min-w-0`}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold">Recent days</h3>
              <Link to="/archive" data-goatcounter-click="today-commentary-archive" className={`text-xs ${LINK}`}>All {archive!.entries.length} days</Link>
            </div>
            {recent.map((e) => (
              <details key={e.date} className="border-t border-[var(--pulse-border)] py-2 first-of-type:border-t-0">
                <summary className="cursor-pointer text-[13px]">
                  <span className="mr-2 font-mono text-xs text-[#838993]">{fmtDate(e.date)}</span>
                  {withNames(store, e.headline)}
                </summary>
                <p className="mt-1.5 text-[13px] text-[var(--pulse-muted)]">{withNames(store, e.summary)}</p>
              </details>
            ))}
          </div>
        )}
        {ai && facts && (
          <div className={`${PANEL} min-w-0`}>
            <h3 className="text-sm font-semibold">How the AI writer is doing</h3>
            <p className={NOTE}>From its call logs over the last {ai.window_days} days.</p>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              {facts.map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-xs text-[#838993]">{label}</dt>
                  <dd className="text-xl font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <p className={`mt-3 ${NOTE}`}>
              {ai.llm_reliability.fallback_count} of {ai.llm_reliability.attempts_checked} calls were rejected. After a second rejection, a plain template is published instead.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}

export default function TodayPage() {
  const store = useLoadedStore()
  const facts = useFile<FactsData>('facts')
  const commentary = useFile<CommentaryData>('commentary')
  const list = useMemo(() => (facts === undefined ? [] : cards(store, facts?.stories ?? [])), [store, facts])
  const sections = [
    ['Who’s ahead', <Leaders store={store} />],
    ['Today’s story', <TodaysStory store={store} facts={facts} commentary={commentary} />],
    ['Key numbers', <KeyNumbers store={store} />],
    ['The race', <Race store={store} />],
    ['Worth knowing', <WorthKnowing store={store} list={list} />],
    ['Provider scorecard', <Scorecard store={store} />],
    ['Behind the commentary', <Behind store={store} />],
  ] as const
  return (
    <div className="space-y-10">
      {sections.map(([label, content]) => <SectionErrorBoundary key={label} label={label}>{content}</SectionErrorBoundary>)}
    </div>
  )
}

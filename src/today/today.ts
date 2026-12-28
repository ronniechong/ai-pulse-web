// What Today shows, worked out from the loaded data. No rendering here.
import { GREY, providerColor } from '@/explore/colors'
import { fmt } from '@/explore/format'
import { METRICS, type EntityType } from '@/explore/metrics'
import { dayIndex, dayIso, days } from '@/explore/series'
import { frontier } from '@/explore/state'
import type { Entity, Store } from '@/explore/store'
import type { Story } from '@/lib/types'

export const explore = (params: Record<string, string | number>): string =>
  `/explore?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`

// --- Who's ahead -----------------------------------------------------------

export type Measure = 'gatewayTokens' | 'openrouter' | 'gatewaySpend' | 'people' | 'atWork'

/** Mean of the last seven days that have data. */
function weekMean(p: Entity, last: number): number | null {
  const values = days(last - 6, last).flatMap((d) => p.history.share(d) ?? [])
  return values.length >= 4 ? values.reduce((a, b) => a + b, 0) / values.length : null
}

export function leaders(store: Store, measure: Measure, count = 5): { provider: Entity; value: number }[] {
  return store.allProviders
    .flatMap((provider) => {
      const value = measure === 'openrouter' ? weekMean(provider, store.last) : provider.now[measure]
      return value ? [{ provider, value }] : []
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, count)
}

/** One sentence naming who leads on volume, money and people. A provider that
 * leads on several is named once, and a measure without data is left out. */
export function leadSentence(names: { volume?: string; money?: string; people?: string }): string {
  const claims: [string | undefined, string][] = [
    [names.volume, 'handles the most tokens'],
    [names.money, 'takes the most money'],
    [names.people, 'reaches the most people'],
  ]
  const byName = new Map<string, string[]>()
  for (const [name, claim] of claims) if (name) byName.set(name, [...(byName.get(name) ?? []), claim])
  const parts = [...byName].map(([name, does]) => `${name} ${list(does)}`)
  return parts.length ? `${parts.length === 2 ? parts.join(', and ') : list(parts)}.` : ''
}
const list = (items: string[]): string =>
  items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`

// --- Today's story ---------------------------------------------------------

export interface Line {
  id: string
  name: string
  color: string
  read: (day: number) => number | null
}
export interface Evidence {
  title: string
  lines: Line[]
  from: number
  to: number
  format: (v: number) => string
  step: boolean
  /** Same view in Explore. */
  link: string
}

const PLOTS: Record<string, { type: EntityType; key: string; title: string }> = {
  'provider.token_share': { type: 'providers', key: 'share', title: 'Share of OpenRouter tokens' },
  'provider.gateway_spend_share': { type: 'providers', key: 'gatewaySpend', title: 'Share of spend on Vercel, 7-day average' },
  'model.token_share': { type: 'models', key: 'share', title: 'Share of OpenRouter tokens' },
  'model.price_input': { type: 'models', key: 'price', title: 'List price per 1M tokens' },
}

/** The chart behind a story, or null if this page can't draw its metric. */
export function evidenceFor(store: Store, evidence: Story['evidence']): Evidence | null {
  const to = Math.min(dayIndex(evidence.to), store.last)
  // A story about a new release may cover only its first days: show a month.
  const from = Math.min(dayIndex(evidence.from), to - 29)
  const w = to - from > 30 ? 90 : 30
  if (evidence.metric === 'market.total_tokens') {
    return {
      title: 'Tokens per day on OpenRouter', from, to, format: fmt.compact, step: false,
      lines: [{ id: 'all', name: 'All models', color: providerColor('deepseek'), read: store.totalTokens }],
      link: explore({ e: 'providers', v: 'trend', m: 'tokens', w }),
    }
  }
  const plot = PLOTS[evidence.metric]
  if (!plot) return null
  const found = evidence.entities.flatMap((id) => store.find(plot.type, id) ?? [])
  if (!found.length) return null
  const used = new Set<string>()
  const lines = found.map((e): Line => {
    // Two models from one maker share its colour: the second goes grey.
    const own = providerColor(plot.type === 'models' ? e.provider : e.id)
    const color = used.has(own) ? GREY : own
    used.add(own)
    return { id: e.id, name: e.name, color, read: e.history[plot.key] }
  })
  const metric = METRICS[plot.type][plot.key]
  return {
    title: plot.title, lines, from, to, format: metric.format, step: Boolean(metric.step),
    link: explore({ e: plot.type, v: 'trend', m: plot.key, w, sel: found.map((e) => e.id).join(',') }),
  }
}

/** Shown when the day has no story to draw. */
export function defaultEvidence(store: Store): Evidence | null {
  const top = [...store.entities.providers].sort((a, b) => (b.now.share ?? 0) - (a.now.share ?? 0)).slice(0, 3)
  return evidenceFor(store, { metric: 'provider.token_share', entities: top.map((p) => p.id), from: dayIso(store.last - 29), to: dayIso(store.last) })
}

/** Older commentary quotes raw model ids; show the names people know. */
export const withNames = (store: Store, text: string): string =>
  text.replace(/[a-z0-9-]+\/[a-z0-9][\w.:-]*\w/gi, (id) => store.find('models', id)?.name ?? id)

// --- Worth knowing ---------------------------------------------------------

export interface Card {
  id: string
  title: string
  text: string
  link: string
  chart: { kind: 'lines'; evidence: Evidence } | { kind: 'value'; scored: Entity[]; best: Entity[] } | null
}

function valueCard(store: Store): Card | null {
  const scored = store.entities.models.filter((m) => m.ranked && (m.now.price ?? 0) > 0 && m.now.quality !== null)
  const best = frontier(scored)
  if (scored.length < 5) return null
  const cheap = best.filter((m) => m.now.price! < 1).at(-1)
  return {
    id: 'value',
    title: `${scored.length - best.length} of ${scored.length} scored models are beaten on value`,
    text: `Another ranked model scores at least as well for the same price or less.${cheap ? ` The best under $1 is ${cheap.name}.` : ''}`,
    link: explore({ e: 'models', v: 'scatter', x: 'price', y: 'quality', z: 'share' }),
    chart: { kind: 'value', scored, best },
  }
}

function monthCard(store: Store, told: Set<string>): Card | null {
  const { last } = store
  const moves = store.entities.providers.flatMap((p) => {
    const now = p.history.share(last)
    const then = p.history.share(last - 30)
    return now === null || then === null || told.has(p.id) ? [] : [{ p, now, move: now - then }]
  })
  const big = moves.sort((a, b) => Math.abs(b.move) - Math.abs(a.move))[0]
  if (!big || Math.abs(big.move) < 0.02) return null
  const peak = Math.max(...days(last - 89, last).map((d) => big.p.history.share(d) ?? 0))
  const evidence = evidenceFor(store, { metric: 'provider.token_share', entities: [big.p.id], from: dayIso(last - 89), to: dayIso(last) })
  return {
    id: 'month',
    title: `${big.p.name} ${big.move < 0 ? 'lost' : 'gained'} ${fmt.points(Math.abs(big.move)).slice(1)} in a month`,
    text: `It’s now at ${fmt.pct1(big.now)} of OpenRouter tokens. Its 90-day high is ${fmt.pct1(peak)}.`,
    link: evidence?.link ?? explore({ e: 'providers' }),
    chart: evidence && { kind: 'lines', evidence },
  }
}

/** Up to three: the day's next stories first, then two standing comparisons. */
export function cards(store: Store, stories: Story[]): Card[] {
  // The comparison at the top of the page already tells this one.
  const others = stories.slice(1).filter((s) => s.type !== 'money_split').slice(0, 2)
  const told = new Set(
    [stories[0], ...others].flatMap((s) => (s?.evidence.metric.startsWith('provider.') ? s.evidence.entities : [])),
  )
  const fromStories = others.map((s): Card => {
    const evidence = evidenceFor(store, s.evidence)
    return {
      id: s.id, title: s.headline, text: s.context ? `${s.text} ${s.context}` : s.text,
      link: evidence?.link ?? explore({ e: 'providers' }),
      chart: evidence && { kind: 'lines', evidence },
    }
  })
  return [...fromStories, valueCard(store), monthCard(store, told)].filter((c) => c !== null).slice(0, 3)
}

// --- Provider scorecard ----------------------------------------------------

/** The providers that matter most by tokens, spend or people, whichever is
 * highest. One we only have a poll figure for would be a row of gaps. */
export function scorecard(store: Store, count = 8): Entity[] {
  const weight = (p: Entity) => Math.max(p.now.share ?? 0, p.now.gatewaySpend ?? 0, p.now.people ?? 0)
  return store.entities.providers
    .filter((p) => p.now.share !== null || p.now.gatewaySpend !== null)
    .sort((a, b) => weight(b) - weight(a))
    .slice(0, count)
    .sort((a, b) => (b.now.share ?? -1) - (a.now.share ?? -1))
}

// --- Price bands -----------------------------------------------------------

const BANDS: { label: string; within: (price: number) => boolean; color: string }[] = [
  { label: 'under $0.10', within: (p) => p < 0.1, color: '#84b9f3' },
  { label: '$0.10 to $1', within: (p) => p >= 0.1 && p < 1, color: '#338ced' },
  { label: '$1 or more', within: (p) => p >= 1, color: '#1b64be' },
]
/** How the tokens of today's ranked models split by list price. */
export function priceBands(store: Store): { label: string; share: number; color: string }[] {
  const priced = store.entities.models.filter((m) => m.ranked && m.now.share && m.now.price !== null)
  const total = priced.reduce((sum, m) => sum + m.now.share!, 0)
  if (!total) return []
  return BANDS.map((b) => ({
    label: b.label,
    color: b.color,
    share: priced.filter((m) => b.within(m.now.price!)).reduce((sum, m) => sum + m.now.share!, 0) / total,
  }))
}

// --- The race --------------------------------------------------------------

export interface Racer {
  id: string
  name: string
  provider: string
  link: string
  read: (day: number) => number | null
}
export interface Race {
  /** Days with data; the clock runs along these. */
  days: number[]
  /** Everyone who makes the top rows at some point. */
  racers: Racer[]
  /** Who was first on each day. */
  first: Racer[]
  /** First time someone new entered the top three. */
  entries: { frame: number; racer: Racer }[]
}

export function buildRace(all: Racer[], from: number, to: number, rows: number): Race {
  const race: Race = { days: [], racers: [], first: [], entries: [] }
  const seen = new Set<Racer>()
  const podium = new Set<Racer>()
  for (const day of days(from, to)) {
    const top = all
      .flatMap((racer) => {
        const value = racer.read(day)
        return value ? [{ racer, value }] : []
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, rows)
      .map((x) => x.racer)
    if (!top.length) continue
    const frame = race.days.push(day) - 1
    race.first.push(top[0])
    for (const r of top) seen.add(r)
    for (const r of top.slice(0, 3)) {
      if (!podium.has(r) && frame > 0) race.entries.push({ frame, racer: r })
      podium.add(r)
    }
  }
  race.racers = [...seen]
  return race
}

/** Order and value at a point between two days, so overtakes glide. */
export function standings(race: Race, time: number): { racer: Racer; value: number }[] {
  const a = Math.floor(time)
  const b = Math.min(a + 1, race.days.length - 1)
  const part = time - a
  return race.racers
    .map((racer) => {
      const [x, y] = [racer.read(race.days[a]) ?? 0, racer.read(race.days[b]) ?? 0]
      return { racer, value: x + (y - x) * part }
    })
    .sort((p, q) => q.value - p.value)
}

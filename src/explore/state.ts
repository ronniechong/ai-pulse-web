// Explore's whole state lives in the URL, so every view can be shared.
import type { Entity, Store } from './store'
import { METRICS, type EntityType } from './metrics'

export type View = 'trend' | 'scatter' | 'table' | 'map'

export const TABS: { type: EntityType; label: string }[] = [
  { type: 'providers', label: 'Providers' },
  { type: 'models', label: 'Models' },
  { type: 'countries', label: 'Countries' },
  { type: 'regions', label: 'Regions' },
  { type: 'apps', label: 'Apps' },
]
export const VIEWS: Record<EntityType, View[]> = {
  providers: ['trend', 'scatter', 'table'],
  models: ['scatter', 'trend', 'table'],
  countries: ['map', 'scatter', 'table'],
  regions: ['trend', 'table'],
  apps: ['table', 'scatter'],
}
const DEFAULTS: Record<EntityType, { metric: string; x: string; y: string; size: string; rank: string }> = {
  providers: { metric: 'share', x: 'gatewayTokens', y: 'gatewaySpend', size: 'gatewayTokens', rank: 'share' },
  models: { metric: 'share', x: 'price', y: 'quality', size: 'share', rank: 'share' },
  countries: { metric: 'index', x: 'index', y: 'work', size: 'use', rank: 'use' },
  regions: { metric: 'downloads', x: 'downloads', y: 'downloads', size: 'downloads', rank: 'downloads' },
  apps: { metric: 'tokens', x: 'requests', y: 'perRequest', size: 'tokens', rank: 'tokens' },
}
export const WINDOWS = [30, 90, 365, 0] // 0 is all of it
export const MAX_SELECTED = 8

export interface ExploreState {
  type: EntityType
  view: View
  metric: string
  x: string
  y: string
  size: string
  window: number
  indexed: boolean
  sort: string
  ascending: boolean
  selected: string[]
}

export const rankKey = (type: EntityType): string => DEFAULTS[type].rank

export const ranked = (list: Entity[], key: string): Entity[] =>
  [...list].sort((a, b) => (b.now[key] ?? -Infinity) - (a.now[key] ?? -Infinity) || 0)

export function parseState(params: URLSearchParams, store: Store): ExploreState {
  const type = TABS.find((t) => t.type === params.get('e'))?.type ?? 'providers'
  const known = METRICS[type]
  const metricOr = (name: string, fallback: string) => {
    const key = params.get(name)
    return key && Object.hasOwn(known, key) ? key : fallback
  }
  const view = VIEWS[type].find((v) => v === params.get('v')) ?? VIEWS[type][0]
  const defaults = DEFAULTS[type]
  let metric = metricOr('m', defaults.metric)
  if (view === 'trend' && !known[metric].history) metric = Object.keys(known).find((k) => known[k].history) ?? metric
  const days = Number(params.get('w') ?? 90)
  const picked = params.get('sel')
  const selected =
    picked === null
      ? type === 'countries'
        ? []
        : ranked(store.entities[type], defaults.rank).slice(0, 5).map((e) => e.id)
      : [...new Set(picked.split(','))].filter((id) => store.find(type, id)).slice(0, MAX_SELECTED)
  return {
    type,
    view,
    metric,
    x: metricOr('x', defaults.x),
    y: metricOr('y', defaults.y),
    size: metricOr('z', defaults.size),
    window: WINDOWS.includes(days) ? days : 90,
    indexed: params.get('ix') === '1',
    sort: metricOr('s', defaults.rank),
    ascending: params.get('d') === 'up',
    selected,
  }
}

export function toParams(s: ExploreState): URLSearchParams {
  const p = new URLSearchParams({ e: s.type, v: s.view })
  if (s.view === 'trend' || s.view === 'map') p.set('m', s.metric)
  if (s.view === 'trend') {
    p.set('w', String(s.window))
    if (s.indexed) p.set('ix', '1')
  }
  if (s.view === 'scatter') {
    p.set('x', s.x)
    p.set('y', s.y)
    p.set('z', s.size)
  }
  if (s.view === 'table') {
    p.set('s', s.sort)
    if (s.ascending) p.set('d', 'up')
  }
  p.set('sel', s.selected.join(','))
  return p
}

/** Adds or removes one id; past the limit, the oldest choice makes room. */
export const toggle = (selected: string[], id: string): string[] =>
  selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id].slice(-MAX_SELECTED)

/** Each selected id keeps its colour slot until it is deselected. */
export function assignSlots(previous: Map<string, number>, selected: string[]): Map<string, number> {
  const next = new Map([...previous].filter(([id]) => selected.includes(id)))
  for (const id of selected) {
    if (next.has(id)) continue
    const used = new Set(next.values())
    next.set(id, Array.from({ length: MAX_SELECTED }, (_, i) => i).find((i) => !used.has(i)) ?? 0)
  }
  return next
}

/** Models no other scored model beats on both price and quality. */
export function frontier(models: Entity[]): Entity[] {
  let best = -Infinity
  return models
    .filter((m) => (m.now.price ?? 0) > 0 && m.now.quality !== null)
    .sort((a, b) => a.now.price! - b.now.price! || b.now.quality! - a.now.quality!)
    .filter((m) => m.now.quality! > best && ((best = m.now.quality!), true))
}

/** Closest models by price (on a log scale) and quality. */
export function nearest(model: Entity, pool: Entity[], count = 4): Entity[] {
  const { price, quality } = model.now
  if (!price || quality === null) return []
  const distance = (m: Entity) => Math.hypot(Math.log10(m.now.price! / price) * 25, m.now.quality! - quality)
  return pool
    .filter((m) => m !== model && (m.now.price ?? 0) > 0 && m.now.quality !== null)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, count)
}

export const DETAIL_PATH: Partial<Record<EntityType, string>> = { providers: 'provider', models: 'model', countries: 'country' }
export const detailPath = (type: EntityType, id: string): string | null =>
  DETAIL_PATH[type] ? `/${DETAIL_PATH[type]}/${id}` : null

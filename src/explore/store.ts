// Loads the published series and builds one list of entities per type. Fetched
// only when Explore or a detail page is opened, then shared between them.
import { useEffect, useState } from 'react'
import { DATA_BASE, SERIES_BASE, fetchJson } from '@/lib/api'
import type { AppsData } from '@/lib/types'
import countryNames from './countries.json'
import { fmtDate } from './format'
import { METRICS, type EntityType } from './metrics'
import { average7, dayIndex, peak, unpack, valueAt, weekChange, type PackedSeries, type Series } from './series'

export interface Entity {
  id: string
  name: string
  /** Current value per metric key; null when not reported. */
  now: Record<string, number | null>
  /** Value on a day, for metrics with history. */
  history: Record<string, (day: number) => number | null>
  provider?: string
  open?: boolean | null
  /** ISO release date. */
  released?: string | null
  /** In today's top 50. */
  ranked?: boolean
  /** Highest daily token share ever reached. */
  peakShare?: number
  /** First day in the rankings. */
  firstDay?: number
}

interface Stat {
  value: number | null
  as_of?: string | null
}
interface CurrentModel {
  id: string
  price_blended: number | null
  intelligence: number | null
  coding: number | null
}
export interface CurrentData {
  market?: Record<string, Stat>
  providers: { id: string; name: string; metrics: Record<string, Stat> }[]
  models: CurrentModel[]
  countries: { id: string; metrics: Record<string, Stat> }[]
}
interface CatalogData {
  models: { id: string; canonical_slug: string | null; name: string; created: string | null; context_length: number | null }[]
}
interface IdentityData {
  models: { model: string; provider_id: string; is_open_weight: boolean | null }[]
}
interface ProvidersData {
  providers: { id: string; name: string }[]
}
type ListingRow = [string, ...(number | null)[]]
export interface ListingData {
  start: string
  end: string
  series: Record<string, ListingRow[]>
}
export interface RegistryData {
  sources: Record<string, { name: string; url: string; credit: string }>
  metrics: { id: string; source: string; caveat: string }[]
}

export interface StoreInput {
  current: CurrentData
  providerShare: PackedSeries
  modelShare: PackedSeries
  registry?: RegistryData | null
  providers?: ProvidersData | null
  gatewayTokens?: PackedSeries | null
  gatewaySpend?: PackedSeries | null
  npm?: PackedSeries | null
  pypi?: PackedSeries | null
  totals?: PackedSeries | null
  modelRank?: PackedSeries | null
  identity?: IdentityData | null
  catalog?: CatalogData | null
  listing?: ListingData | null
  regions?: PackedSeries | null
  apps?: AppsData | null
}

export interface Store {
  /** Index of the latest ranking day. */
  last: number
  entities: Record<EntityType, Entity[]>
  find: (type: EntityType, id: string) => Entity | undefined
  /** Every provider, including the small ones left out of `entities`. */
  allProviders: Entity[]
  /** All tokens on OpenRouter on a day. */
  totalTokens: (day: number) => number | null
  /** Usage-weighted list price per 1M tokens, as published. */
  averagePrice: number | null
  /** Month of the latest usage poll, e.g. "2026-11". */
  pollMonth: string | null
  /** Every provider ever ranked, including those Explore leaves out. */
  providerName: (id: string) => string
  /** "Source. Caveat" for a metric. */
  about: (type: EntityType, key: string) => string
}

const FREE = /:free$/

/** Used when a retired model is no longer in the catalog. */
export function nameFromSlug(slug: string): string {
  const [base, variant] = (slug.split('/').slice(1).join('/') || slug).split(':')
  const name = base
    .replace(/-\d{8}$/, '')
    .split('-')
    .map((w) => (w.length <= 3 && /[a-z]/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
  return variant ? `${name} (${variant.charAt(0).toUpperCase()}${variant.slice(1)})` : name
}

const releaseFromSlug = (slug: string): string | null => {
  const m = slug.match(/-(\d{4})(\d{2})(\d{2})(?::|$)/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

const blend = (row: ListingRow | null): number | null =>
  row?.[1] == null || row[2] == null ? null : (3 * row[1] + row[2]) / 4

/** The listing row in force on a day. Null before tracking began, or while the
 * model was not listed (a row of nulls). */
export function listingOn(listing: ListingData | null | undefined, slug: string, day: number): ListingRow | null {
  if (!listing || day < dayIndex(listing.start) || day > dayIndex(listing.end)) return null
  const row = listing.series[slug]?.findLast((r) => dayIndex(r[0]) <= day)
  return row && row.slice(1).some((v) => v !== null) ? row : null
}

/** Averages lag their source by up to a few days: take the latest one there is. */
function latest(read: (day: number) => number | null, last: number): number | null {
  for (let d = last; d > last - 5; d--) {
    const v = read(d)
    if (v !== null) return v
  }
  return null
}

function buildModels(input: StoreInput, last: number): Entity[] {
  const shares = unpack(input.modelShare)
  const ranks = unpack(input.modelRank ?? null)
  const current = new Map(input.current.models.map((m) => [m.id, m]))
  const identity = new Map(input.identity?.models.map((m) => [m.model, m]))
  // One release can have several listings (standard, batch, free). The standard
  // one, without a suffix, wins.
  const catalog = new Map<string, CatalogData['models'][number]>()
  for (const m of input.catalog?.models ?? []) {
    if (m.id.startsWith('~') || !m.canonical_slug) continue
    if (!catalog.has(m.canonical_slug) || !m.id.includes(':')) catalog.set(m.canonical_slug, m)
  }

  const models = [...shares].map(([id, share]): Entity => {
    const free = FREE.test(id)
    const slug = id.replace(FREE, '')
    const listed = catalog.get(slug)
    const today = current.get(id)
    const row = input.listing ? listingOn(input.listing, slug, dayIndex(input.listing.end)) : null
    const released = releaseFromSlug(id) ?? listed?.created ?? null
    const priceOn = (day: number) => {
      const r = listingOn(input.listing, slug, day)
      return free ? (r ? 0 : null) : blend(r)
    }
    return {
      id,
      name: listed ? `${listed.name.replace(/^[^:]+: /, '').replace(/ \((free|batch|tee)\)$/i, '')}${free ? ' (Free)' : ''}` : nameFromSlug(id),
      provider: identity.get(id)?.provider_id ?? id.split('/')[0],
      open: identity.get(id)?.is_open_weight ?? null,
      released,
      ranked: valueAt(share, last) !== null,
      peakShare: peak(share),
      firstDay: share.start,
      now: {
        share: valueAt(share, last),
        rank: valueAt(ranks.get(id), last),
        change: weekChange(share, last),
        price: today?.price_blended ?? (free ? 0 : blend(row)),
        quality: today?.intelligence ?? row?.[3] ?? null,
        coding: today?.coding ?? row?.[4] ?? null,
        context: listed?.context_length ?? null,
        age: released ? last - dayIndex(released) : null,
      },
      history: {
        share: (d) => valueAt(share, d),
        rank: (d) => valueAt(ranks.get(id), d),
        change: (d) => weekChange(share, d),
        price: priceOn,
        quality: (d) => listingOn(input.listing, slug, d)?.[3] ?? null,
      },
    }
  })
  // Different releases can share a display name: tell them apart by date.
  const uses = new Map<string, number>()
  for (const m of models) uses.set(m.name, (uses.get(m.name) ?? 0) + 1)
  for (const m of models) if (uses.get(m.name)! > 1 && m.released) m.name += ` · ${fmtDate(m.released)}`
  return models
}

function buildProviders(input: StoreInput, last: number): { all: Entity[]; names: Map<string, string> } {
  const names = new Map(input.providers?.providers.map((p) => [p.id, p.name]))
  const stats = new Map(input.current.providers.map((p) => [p.id, p.metrics]))
  for (const p of input.current.providers) names.set(p.id, p.name)
  const share = unpack(input.providerShare)
  const tokens = unpack(input.gatewayTokens ?? null)
  const spend = unpack(input.gatewaySpend ?? null)
  const npm = unpack(input.npm ?? null)
  const pypi = unpack(input.pypi ?? null)
  const total: Series | undefined = unpack(input.totals ?? null).get('all')
  const ids = new Set([...share.keys(), ...tokens.keys(), ...stats.keys()])
  const all = [...ids].map((id): Entity => {
    const s = share.get(id)
    const stat = (key: string) => stats.get(id)?.[key]?.value ?? null
    const averaged = (series: Map<string, Series>) => (d: number) => average7(series.get(id), d)
    const history: Entity['history'] = {
      share: (d) => valueAt(s, d),
      tokens: (d) => {
        const v = valueAt(s, d)
        const t = valueAt(total, d)
        return v === null || t === null ? null : v * t
      },
      change: (d) => weekChange(s, d),
      gatewayTokens: averaged(tokens),
      gatewaySpend: averaged(spend),
      npm: averaged(npm),
      pypi: averaged(pypi),
    }
    return {
      id,
      name: names.get(id) ?? id,
      ranked: valueAt(s, last) !== null,
      peakShare: peak(s),
      history,
      now: {
        share: history.share(last),
        tokens: history.tokens(last),
        change: history.change(last),
        gatewayTokens: latest(history.gatewayTokens, last),
        gatewaySpend: latest(history.gatewaySpend, last),
        npm: latest(history.npm, last),
        pypi: latest(history.pypi, last),
        people: stat('poll_personal'),
        atWork: stat('poll_work'),
        price: stat('avg_list_price'),
        quality: stat('best_intelligence'),
        open: stat('open_weight_share'),
        count: stat('ranked_models'),
      },
    }
  })
  return { all, names }
}

export function buildStore(input: StoreInput): Store {
  const last = dayIndex(input.providerShare.end)
  const { all: providers, names } = buildProviders(input, last)
  const total = unpack(input.totals ?? null).get('all')
  const codes = countryNames as unknown as Record<string, [string, string]>

  const countries = input.current.countries.map((c): Entity => {
    const stat = (key: string) => c.metrics[key]?.value ?? null
    return {
      id: c.id,
      name: codes[c.id]?.[0] ?? c.id,
      history: {},
      now: {
        index: stat('claude_usage_index'),
        use: stat('claude_usage_share'),
        downloads: stat('pypi_downloads_30d'),
        work: stat('claude_work'),
        personal: stat('claude_personal'),
        study: stat('claude_coursework'),
        automation: stat('claude_automation'),
      },
    }
  })
  const regions = [...unpack(input.regions ?? null)].map(([id, s]): Entity => {
    const downloads = (d: number) => average7(s, d)
    return { id, name: id, history: { downloads }, now: { downloads: latest(downloads, last) } }
  })
  const apps = (input.apps?.apps ?? []).map(
    (a): Entity => ({
      id: String(a.app_id),
      name: a.app_name,
      history: {},
      now: {
        tokens: a.total_tokens,
        requests: a.total_requests,
        perRequest: a.total_requests ? a.total_tokens / a.total_requests : null,
      },
    }),
  )

  const entities: Store['entities'] = {
    // Leave out names that never mattered: not ranked now, no spend, never big.
    providers: providers.filter((p) => p.ranked || (p.now.gatewaySpend ?? 0) >= 0.001 || (p.peakShare ?? 0) > 0.1 || p.now.people !== null),
    models: buildModels(input, last),
    countries,
    regions,
    apps,
  }
  const byId = Object.fromEntries(
    Object.entries({ ...entities, providers }).map(([type, list]) => [type, new Map(list.map((e) => [e.id, e]))]),
  ) as Record<EntityType, Map<string, Entity>>
  const registry = new Map(input.registry?.metrics.map((m) => [m.id, m]))

  return {
    last,
    entities,
    allProviders: providers,
    totalTokens: (d) => valueAt(total, d),
    averagePrice: input.current.market?.avg_list_price?.value ?? null,
    pollMonth: input.current.providers.map((p) => p.metrics.poll_personal?.as_of).find(Boolean) ?? null,
    find: (type, id) => byId[type].get(id),
    providerName: (id) => names.get(id) ?? id,
    about: (type, key) => {
      const metric = METRICS[type][key]
      const entry = metric.registry ? registry.get(metric.registry) : undefined
      const source = metric.source ?? (entry && input.registry?.sources[entry.source]?.name)
      return [source && `${source}.`, metric.note, entry?.caveat].filter(Boolean).join(' ')
    },
  }
}

const optional = <T>(url: string): Promise<T | null> => fetchJson<T>(url).catch(() => null)

async function load(): Promise<Store> {
  const latestFile = <T>(name: string) => optional<T>(`${DATA_BASE}/${name}.json`)
  const series = (name: string) => optional<PackedSeries>(`${SERIES_BASE}/${name}.json`)
  // Only the first three are essential; anything else missing empties the
  // metrics that need it.
  const [current, providerShare, modelShare, registry, providers, gatewayTokens, gatewaySpend, npm, pypi, totals, modelRank, identity, catalog, listing, regions, apps] =
    await Promise.all([
      fetchJson<CurrentData>(`${DATA_BASE}/current.json`),
      fetchJson<PackedSeries>(`${SERIES_BASE}/provider.token_share.json`),
      fetchJson<PackedSeries>(`${SERIES_BASE}/model.token_share.json`),
      latestFile<RegistryData>('metrics'),
      latestFile<ProvidersData>('providers'),
      series('provider.gateway_token_share'),
      series('provider.gateway_spend_share'),
      series('provider.npm_downloads'),
      series('provider.pypi_downloads'),
      series('market.total_tokens'),
      series('model.rank'),
      latestFile<IdentityData>('model-identity'),
      latestFile<CatalogData>('models'),
      optional<ListingData>(`${SERIES_BASE}/model.listing.json`),
      series('region.pypi_downloads'),
      latestFile<AppsData>('apps'),
    ])
  return buildStore({ current, providerShare, modelShare, registry, providers, gatewayTokens, gatewaySpend, npm, pypi, totals, modelRank, identity, catalog, listing, regions, apps })
}

let pending: Promise<Store> | null = null
let loadedVersion: string | null = null

/** `version` is the published data version, once known. When it changes, a page
 * left open loads the new day and keeps showing the old one until then. */
export function useStore(version: string | null): { store: Store | null; error: boolean; retry: () => void } {
  const [store, setStore] = useState<Store | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    if (version && loadedVersion && version !== loadedVersion) pending = null
    loadedVersion = version ?? loadedVersion
    pending ??= load()
    pending.then(
      (s) => {
        if (cancelled) return
        setStore(s)
        setError(false)
      },
      () => {
        pending = null // let a retry fetch again
        if (!cancelled) setError(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt, version])
  const retry = () => {
    setError(false)
    setAttempt((n) => n + 1)
  }
  return { store, error, retry }
}

/** Fetches one extra file, by its path under data/latest unless `base` says
 * otherwise. Undefined while loading, null if it could not be loaded. */
export function useFile<T>(name: string | null, base = DATA_BASE): T | null | undefined {
  const [state, setState] = useState<{ name: string; data: T | null } | null>(null)
  useEffect(() => {
    if (!name) return
    let cancelled = false
    void optional<T>(`${base}/${name}.json`).then((data) => !cancelled && setState({ name, data }))
    return () => {
      cancelled = true
    }
  }, [name, base])
  return state && state.name === name ? state.data : undefined
}

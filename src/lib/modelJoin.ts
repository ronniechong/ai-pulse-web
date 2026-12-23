// Joins rankings permaslugs (rankings.json / rankings-history.json `model`)
// to the OpenRouter catalog (models.json). The catalog's canonical_slug is
// the same date-stamped permaslug; `:free` variants rank under their own
// slug but share the paid model's canonical_slug, so the suffix is stripped
// as a fallback. Retired models can still rank on trailing traffic with no
// catalog entry at all: those resolve to null, never a guess.
import type { CatalogModel, RankingsHistoryRow } from './types'

export type CatalogIndex = Map<string, CatalogModel>

export function buildCatalogIndex(models: CatalogModel[]): CatalogIndex {
  const index: CatalogIndex = new Map()
  // canonical_slug first, then id, so an id never shadows a real slug match.
  // Several listings share one canonical_slug, each with its own price: the
  // standard one (no id suffix), :batch, :tee and :free. Prefer the standard
  // listing, then any paid variant, then :free.
  const passes = [(m: CatalogModel) => !m.id.includes(':'), (m: CatalogModel) => !m.free, () => true]
  for (const wanted of passes) {
    for (const m of models) {
      if (m.canonical_slug && wanted(m) && !index.has(m.canonical_slug)) index.set(m.canonical_slug, m)
    }
  }
  for (const m of models) if (!index.has(m.id)) index.set(m.id, m)
  return index
}

export function lookupModel(index: CatalogIndex, rankingSlug: string): CatalogModel | null {
  return index.get(rankingSlug) ?? index.get(rankingSlug.replace(/:free$/, '')) ?? null
}

/** Blended price per 1M tokens at a 3:1 input:output ratio (the common
 * convention for one-number LLM pricing). Null when either side is unknown;
 * 0 for free models. */
export function blendedPrice(m: CatalogModel): number | null {
  if (m.price_prompt_per_m == null || m.price_completion_per_m == null) return null
  return (3 * m.price_prompt_per_m + m.price_completion_per_m) / 4
}

export type OpenClass = 'open' | 'closed' | 'unknown' | 'other'

/** `google/gemini-2.5-flash` -> `google/gemini`; `google/gemma-3` -> `google/gemma`. */
export function modelFamily(slug: string): string {
  const [provider, rest = ''] = slug.split('/', 2)
  return `${provider}/${rest.split(/[-:]/)[0]}`
}

/** Open-weight flags that every current catalog model in a family (or, as a
 * coarser fallback, a provider) agrees on. Lets retired releases, which
 * keep ranking on trailing traffic after leaving the catalog, be classified
 * without guessing: a mixed family/provider (Google's closed Gemini next to
 * open Gemma under `google/`) stays unresolved at that level. */
export interface OpenWeightRules {
  family: Map<string, boolean>
  provider: Map<string, boolean>
}

export function buildOpenWeightRules(models: CatalogModel[]): OpenWeightRules {
  const fam = new Map<string, Set<boolean>>()
  const prov = new Map<string, Set<boolean>>()
  for (const m of models) {
    if (m.is_open_weight == null || m.id.startsWith('~') || m.id.startsWith('openrouter/')) continue
    const f = modelFamily(m.id)
    const p = m.id.split('/')[0]
    if (!fam.has(f)) fam.set(f, new Set())
    if (!prov.has(p)) prov.set(p, new Set())
    fam.get(f)!.add(m.is_open_weight)
    prov.get(p)!.add(m.is_open_weight)
  }
  const uniform = (src: Map<string, Set<boolean>>) =>
    new Map([...src].filter(([, v]) => v.size === 1).map(([k, v]) => [k, [...v][0]]))
  return { family: uniform(fam), provider: uniform(prov) }
}

export interface OpenClassification {
  cls: OpenClass
  /** True when resolved by family/provider rule rather than a catalog match. */
  inferred: boolean
}

export function classifyOpen(index: CatalogIndex, rules: OpenWeightRules, rankingSlug: string): OpenClassification {
  if (rankingSlug === 'other') return { cls: 'other', inferred: false }
  const m = lookupModel(index, rankingSlug)
  if (m && m.is_open_weight != null) return { cls: m.is_open_weight ? 'open' : 'closed', inferred: false }
  const byRule = rules.family.get(modelFamily(rankingSlug)) ?? rules.provider.get(rankingSlug.split('/')[0])
  if (byRule == null) return { cls: 'unknown', inferred: false }
  return { cls: byRule ? 'open' : 'closed', inferred: true }
}

export function openClass(index: CatalogIndex, rankingSlug: string, rules?: OpenWeightRules): OpenClass {
  return classifyOpen(index, rules ?? { family: new Map(), provider: new Map() }, rankingSlug).cls
}

export interface OpenSharePoint {
  date: string
  open: number
  closed: number
  unknown: number
  other: number
  /** Portion of open + closed that came from a family/provider rule. */
  inferred: number
}

/** Daily token share by open-weight class. Classification uses today's
 * catalog for every date (a release's open/closed status is fixed), then
 * family/provider rules for delisted slugs; what neither resolves is
 * `unknown`. */
export function computeOpenShare(
  rows: RankingsHistoryRow[],
  index: CatalogIndex,
  rules: OpenWeightRules = { family: new Map(), provider: new Map() },
): OpenSharePoint[] {
  const byDate = new Map<string, OpenSharePoint>()
  const classCache = new Map<string, OpenClassification>()
  for (const row of rows) {
    let c = classCache.get(row.model)
    if (!c) {
      c = classifyOpen(index, rules, row.model)
      classCache.set(row.model, c)
    }
    let point = byDate.get(row.date)
    if (!point) {
      point = { date: row.date, open: 0, closed: 0, unknown: 0, other: 0, inferred: 0 }
      byDate.set(row.date, point)
    }
    point[c.cls] += row.token_share
    if (c.inferred) point.inferred += row.token_share
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

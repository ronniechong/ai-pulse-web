import { describe, expect, it } from 'vitest'
import {
  blendedPrice,
  buildCatalogIndex,
  buildOpenWeightRules,
  classifyOpen,
  computeOpenShare,
  lookupModel,
  modelFamily,
  openClass,
} from './modelJoin'
import type { CatalogModel, RankingsHistoryRow } from './types'

function model(over: Partial<CatalogModel>): CatalogModel {
  return {
    id: 'p/m',
    canonical_slug: 'p/m-20260101',
    name: 'P: M',
    provider: 'p',
    created: '2026-01-01',
    context_length: 1000,
    is_open_weight: false,
    hugging_face_id: null,
    knowledge_cutoff: null,
    input_modalities: ['text'],
    output_modalities: ['text'],
    price_prompt_per_m: 1,
    price_completion_per_m: 5,
    free: false,
    reasoning: false,
    tools: false,
    benchmarks: null,
    ...over,
  }
}

function row(date: string, m: string, share: number): RankingsHistoryRow {
  return { date, model: m, rank: 1, token_share: share, source: 'pipeline' }
}

describe('lookupModel', () => {
  const paid = model({})
  const free = model({ id: 'p/m:free', free: true, price_prompt_per_m: 0, price_completion_per_m: 0 })
  const index = buildCatalogIndex([free, paid])

  it('matches the canonical slug, preferring the paid variant', () => {
    expect(lookupModel(index, 'p/m-20260101')).toBe(paid)
  })

  it('uses the standard listing over :batch and :tee, whatever the order', () => {
    const batch = model({ id: 'p/m:batch', price_prompt_per_m: 0.5 })
    const tee = model({ id: 'p/m:tee', price_prompt_per_m: 9 })
    for (const order of [[paid, batch, tee], [tee, batch, paid], [batch, free, paid, tee]]) {
      expect(lookupModel(buildCatalogIndex(order), 'p/m-20260101')).toBe(paid)
    }
  })

  it('falls back to a paid variant, then :free, when there is no standard listing', () => {
    const batch = model({ id: 'p/m:batch' })
    expect(lookupModel(buildCatalogIndex([free, batch]), 'p/m-20260101')).toBe(batch)
    expect(lookupModel(buildCatalogIndex([free]), 'p/m-20260101')).toBe(free)
  })

  it('strips a :free suffix as a fallback', () => {
    expect(lookupModel(index, 'p/m-20260101:free')).toBe(paid)
  })

  it('returns null for retired models instead of guessing', () => {
    expect(lookupModel(index, 'p/m-20250101')).toBeNull()
  })
})

describe('blendedPrice', () => {
  it('weights input 3:1 over output', () => {
    expect(blendedPrice(model({ price_prompt_per_m: 1, price_completion_per_m: 5 }))).toBe(2)
  })
  it('is null when either side is unknown', () => {
    expect(blendedPrice(model({ price_prompt_per_m: null }))).toBeNull()
  })
})

describe('computeOpenShare', () => {
  const index = buildCatalogIndex([
    model({ canonical_slug: 'a/open-1', is_open_weight: true }),
    model({ id: 'b/x', canonical_slug: 'b/closed-1', is_open_weight: false }),
  ])

  it('classifies other, unknown, open and closed', () => {
    expect(openClass(index, 'other')).toBe('other')
    expect(openClass(index, 'gone/model')).toBe('unknown')
    expect(openClass(index, 'a/open-1')).toBe('open')
    expect(openClass(index, 'b/closed-1')).toBe('closed')
  })

  it('sums shares per date and sorts by date', () => {
    const out = computeOpenShare(
      [row('2026-01-02', 'a/open-1', 0.3), row('2026-01-01', 'b/closed-1', 0.5), row('2026-01-01', 'a/open-1', 0.2), row('2026-01-01', 'other', 0.3)],
      index,
    )
    expect(out.map((p) => p.date)).toEqual(['2026-01-01', '2026-01-02'])
    expect(out[0]).toEqual({ date: '2026-01-01', open: 0.2, closed: 0.5, unknown: 0, other: 0.3, inferred: 0 })
  })
})

describe('open-weight rules for delisted models', () => {
  const catalog = [
    model({ id: 'google/gemini-3-pro', canonical_slug: 'google/gemini-3-pro-20261101', is_open_weight: false }),
    model({ id: 'google/gemma-4', canonical_slug: 'google/gemma-4-20261001', is_open_weight: true }),
    model({ id: 'anthropic/claude-5', canonical_slug: 'anthropic/claude-5-20261201', is_open_weight: false }),
  ]
  const index = buildCatalogIndex(catalog)
  const rules = buildOpenWeightRules(catalog)

  it('derives the family from the slug', () => {
    expect(modelFamily('google/gemini-2.0-flash-001')).toBe('google/gemini')
    expect(modelFamily('tencent/hy3:free')).toBe('tencent/hy3')
  })

  it('infers from a uniform family even when the provider is mixed', () => {
    expect(classifyOpen(index, rules, 'google/gemini-2.0-flash-001')).toEqual({ cls: 'closed', inferred: true })
    expect(classifyOpen(index, rules, 'google/gemma-2-9b')).toEqual({ cls: 'open', inferred: true })
  })

  it('falls back to a uniform provider for a new family name', () => {
    expect(classifyOpen(index, rules, 'anthropic/sonnet-legacy')).toEqual({ cls: 'closed', inferred: true })
  })

  it('leaves a new family under a mixed provider unknown', () => {
    expect(classifyOpen(index, rules, 'google/bard-1')).toEqual({ cls: 'unknown', inferred: false })
  })

  it('tracks inferred share per day', () => {
    const [p] = computeOpenShare([row('2026-01-01', 'google/gemini-1.5', 0.4)], index, rules)
    expect(p.closed).toBe(0.4)
    expect(p.inferred).toBe(0.4)
  })
})

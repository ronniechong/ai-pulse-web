import { describe, expect, it } from 'vitest'
import { GREY } from '@/explore/colors'
import { dayIso, type PackedSeries } from '@/explore/series'
import { buildStore } from '@/explore/store'
import type { Story } from '@/lib/types'
import { buildRace, cards, defaultEvidence, evidenceFor, leadSentence, leaders, priceBands, scorecard, standings, withNames, type Racer } from './today'

const START = '2026-11-01'
const END = '2026-12-20'
const flat = (v: number, n = 50): (number | null)[] => Array.from({ length: n }, () => v)
const pack = (series: Record<string, (number | null)[]>): PackedSeries => ({
  start: START, end: END, series: Object.fromEntries(Object.entries(series).map(([id, values]) => [id, { from: 0, values }])),
})
const A = 'deepseek/alpha-20261201'
const B = 'deepseek/beta-20260901'
const store = buildStore({
  current: {
    providers: [
      { id: 'deepseek', name: 'DeepSeek', metrics: {} },
      { id: 'openai', name: 'OpenAI', metrics: { poll_personal: { value: 0.35, as_of: '2026-11' } } },
    ],
    models: [{ id: A, price_blended: 0.05, intelligence: 40, coding: null }, { id: B, price_blended: 2, intelligence: 30, coding: null }],
    countries: [],
  },
  providerShare: pack({ deepseek: [...flat(0.2, 30), ...flat(0.6, 20)], openai: flat(0.1) }),
  modelShare: pack({ [A]: flat(0.3), [B]: flat(0.1) }),
  totals: pack({ all: flat(1000) }),
  gatewaySpend: pack({ openai: flat(0.5) }),
})
const story = (over: Partial<Story>): Story => ({
  id: 'x', type: 'launch', headline: 'H', text: 'T', context: null, caveat: 'C',
  evidence: { metric: 'model.token_share', entities: [A], from: '2026-12-18', to: END }, ...over,
})

describe('who is ahead', () => {
  it('ranks by each measure and leaves out providers without data', () => {
    expect(leaders(store, 'openrouter').map((r) => r.provider.id)).toEqual(['deepseek', 'openai'])
    expect(leaders(store, 'gatewaySpend').map((r) => r.provider.id)).toEqual(['openai'])
    expect(leaders(store, 'atWork')).toEqual([])
    expect(store.pollMonth).toBe('2026-11')
  })
  it('names a provider once even if it leads twice', () => {
    expect(leadSentence({ volume: 'A', money: 'B', people: 'C' })).toBe('A handles the most tokens, B takes the most money, and C reaches the most people.')
    expect(leadSentence({ volume: 'A', money: 'B', people: 'B' })).toBe('A handles the most tokens, and B takes the most money and reaches the most people.')
    expect(leadSentence({ volume: 'A' })).toBe('A handles the most tokens.')
    expect(leadSentence({})).toBe('')
  })
})

describe('stories', () => {
  it('draws at least a month, tells two models of one maker apart, and links to the same view', () => {
    const e = evidenceFor(store, { metric: 'model.token_share', entities: [A, B, 'gone/x'], from: '2026-12-18', to: END })!
    expect(e.to - e.from).toBe(29)
    expect(e.lines.map((l) => l.color === GREY)).toEqual([false, true])
    expect(new URLSearchParams(e.link.split('?')[1]).get('sel')).toBe(`${A},${B}`)
  })
  it('returns nothing for a metric or entity it does not know', () => {
    expect(evidenceFor(store, { metric: 'new.metric', entities: [A], from: START, to: END })).toBeNull()
    expect(evidenceFor(store, { metric: 'model.token_share', entities: ['gone/x'], from: START, to: END })).toBeNull()
    expect(defaultEvidence(store)!.lines.map((l) => l.id)).toEqual(['deepseek', 'openai'])
  })
  it('puts the other stories first, skips the lead and the spend comparison, then fills up', () => {
    const list = cards(store, [story({ id: 'lead' }), story({ id: 'split', type: 'money_split' }), story({ id: 'second' })])
    expect(list.map((c) => c.id)).toEqual(['second', 'month'])
    expect(list[1].title).toBe('DeepSeek gained 40.0 pts in a month')
    expect(cards(store, []).map((c) => c.id)).toEqual(['month'])
  })
  it('replaces raw model ids with names, keeping punctuation', () => {
    expect(withNames(store, `${A} leads, then ${B}. And/or x/y.`)).toBe('Alpha leads, then Beta. And/or x/y.')
  })
})

describe('numbers', () => {
  it('splits tokens by price', () => {
    expect(priceBands(store).map((b) => Number(b.share.toFixed(2)))).toEqual([0.75, 0, 0.25])
  })
  it('orders the scorecard by token share', () => {
    expect(scorecard(store, 1).map((p) => p.id)).toEqual(['deepseek'])
    expect(scorecard(store).map((p) => p.id)).toEqual(['deepseek', 'openai'])
  })
})

describe('race', () => {
  const racer = (id: string, values: (number | null)[]): Racer => ({ id, name: id, provider: '', link: '', read: (d) => values[d] ?? null })
  const race = buildRace([racer('a', [3, null, 1, 1]), racer('b', [2, null, 2, 4]), racer('c', [1, null, 1.5, 1]), racer('d', [null, null, 3, 3])], 0, 3, 3)
  it('skips days without data and records leaders and newcomers', () => {
    expect(race.days).toEqual([0, 2, 3])
    expect(race.first.map((r) => r.id)).toEqual(['a', 'd', 'b'])
    expect(race.entries.map((e) => [e.frame, e.racer.id])).toEqual([[1, 'd']])
  })
  it('moves smoothly between days and stops at the last', () => {
    expect(standings(race, 1.5)[0]).toMatchObject({ value: 3 })
    expect(standings(race, 2)[0]).toMatchObject({ racer: { id: 'b' }, value: 4 })
  })
  it('has a day for each frame', () => expect(dayIso(race.days[0])).toBe('2025-01-01'))
})

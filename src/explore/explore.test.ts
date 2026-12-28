import { describe, expect, it } from 'vitest'
import { esc, fmt } from './format'
import { average7, dayIndex, dayIso, unpack, valueAt, weekChange } from './series'
import { MAX_SELECTED, assignSlots, frontier, nearest, parseState, toParams, toggle } from './state'
import { buildStore, listingOn, nameFromSlug, type Entity, type ListingData, type StoreInput } from './store'
import { shade, sortRows } from './TableView'
import { indexBase } from './TrendView'

const pack = (start: string, end: string, series: Record<string, [number, (number | null)[]]>) => ({
  start,
  end,
  series: Object.fromEntries(Object.entries(series).map(([id, [from, values]]) => [id, { from, values }])),
})
const START = '2026-12-10'
const END = '2026-12-19'
const flat = (v: number) => Array.from({ length: 10 }, () => v)

const A = 'lab/alpha-20261201'
const listing: ListingData = {
  start: '2026-12-15',
  end: '2026-12-20',
  series: { [A]: [['2026-12-15', 1, 5, 40, null, null], ['2026-12-18', null, null, null, null, null], ['2026-12-20', 0.5, 2.5, 41, null, null]] },
}
const input: StoreInput = {
  current: {
    providers: [{ id: 'lab', name: 'Lab', metrics: { poll_personal: { value: 0.3 } } }],
    models: [{ id: A, price_blended: 2, intelligence: 40, coding: null }],
    countries: [{ id: 'AUS', metrics: { claude_usage_index: { value: 6.4 } } }],
  },
  providerShare: pack(START, END, { lab: [0, flat(0.5)], tiny: [0, [0.01, null, null, null, null, null, null, null, null, null]] }),
  modelShare: pack(START, END, { [A]: [0, flat(0.4)], [`${A}:free`]: [0, flat(0.1)], 'old/beta-7b': [0, [0.01]] }),
  totals: pack(START, END, { all: [0, flat(1000)] }),
  listing,
  catalog: {
    models: [
      { id: 'lab/alpha:batch', canonical_slug: A, name: 'Lab: Alpha (batch)', created: null, context_length: 5 },
      { id: 'lab/alpha', canonical_slug: A, name: 'Lab: Alpha', created: null, context_length: 9 },
    ],
  },
}
const store = buildStore(input)
const model = (id: string, price: number | null, quality: number | null): Entity => ({ id, name: id, history: {}, now: { price, quality } })

describe('series', () => {
  it('re-bases every series to one calendar and keeps gaps as null', () => {
    const s = unpack(pack('2026-12-10', '2026-12-12', { x: [1, [5, null]] })).get('x')
    expect(dayIso(dayIndex('2026-12-11'))).toBe('2026-12-11')
    expect(valueAt(s, dayIndex('2026-12-10'))).toBeNull()
    expect(valueAt(s, dayIndex('2026-12-11'))).toBe(5)
    expect(valueAt(s, dayIndex('2026-12-12'))).toBeNull()
  })
  it('averages only with enough days, and never over a missing day', () => {
    const s = { start: 100, values: [1, 1, 1, 5, null] }
    expect(average7(s, 102)).toBeNull()
    expect(average7(s, 103)).toBe(2)
    expect(average7(s, 104)).toBeNull()
  })
  it('gives no weekly change when either end is missing', () => {
    const s = { start: 100, values: [0.1, null, 0, 0, 0, 0, 0, 0.3, 0.4] }
    expect(weekChange(s, 107)).toBeCloseTo(0.2)
    expect(weekChange(s, 108)).toBeNull()
  })
})

describe('store', () => {
  it('names models from the standard listing and marks free ones', () => {
    expect(store.find('models', A)).toMatchObject({ name: 'Alpha', now: { context: 9, price: 2 } })
    expect(store.find('models', `${A}:free`)).toMatchObject({ name: 'Alpha (Free)', now: { price: 0 } })
    expect(nameFromSlug('old/beta-7b-20250101:free')).toBe('Beta 7B (Free)')
  })
  it('derives provider tokens and keeps obscure providers off the list but findable', () => {
    expect(store.find('providers', 'lab')!.now).toMatchObject({ share: 0.5, tokens: 500, people: 0.3 })
    expect(store.entities.providers.map((p) => p.id)).toEqual(['lab'])
    expect(store.find('providers', 'tiny')).toBeDefined()
  })
  it('reads prices only on days the model was listed', () => {
    const on = (iso: string) => listingOn(listing, A, dayIndex(iso))?.[1] ?? null
    expect([on('2026-12-14'), on('2026-12-16'), on('2026-12-19'), on('2026-12-20'), on('2026-12-21')]).toEqual([null, 1, null, 0.5, null])
    expect(store.find('models', A)!.history.price(dayIndex('2026-12-16'))).toBe(2)
  })
  it('survives every optional file being missing', () => {
    const { current, providerShare, modelShare } = input
    expect(buildStore({ current, providerShare, modelShare }).find('providers', 'lab')!.now.tokens).toBeNull()
  })
})

describe('url state', () => {
  const parse = (q: string) => parseState(new URLSearchParams(q), store)
  it('round-trips', () => {
    for (const q of ['e=models&v=trend&m=rank&w=0&ix=1', 'e=countries&v=map&m=work&sel=AUS', 'e=models&v=table&s=price&d=up', 'e=apps&v=scatter&x=tokens']) {
      const s = parse(q)
      expect(parseState(toParams(s), store)).toEqual(s)
    }
  })
  it('falls back on anything it does not know', () => {
    expect(parse('e=nope&v=map&m=constructor&w=7&sel=ghost')).toMatchObject({ type: 'providers', view: 'trend', metric: 'share', window: 90, selected: [] })
    expect(parse('v=trend&m=people').metric).toBe('share')
  })
  it('selects the leaders by default, but respects an empty choice', () => {
    expect(parse('e=models').selected[0]).toBe(A)
    expect(parse('e=models&sel=').selected).toEqual([])
  })
  it('drops the oldest choice past the limit and keeps colours stable', () => {
    const full = Array.from({ length: MAX_SELECTED }, (_, i) => String(i))
    expect(toggle(full, 'new')).toEqual([...full.slice(1), 'new'])
    const slots = assignSlots(assignSlots(new Map(), ['a', 'b', 'c']), ['b', 'c', 'd'])
    expect(Object.fromEntries(slots)).toEqual({ b: 1, c: 2, d: 0 })
  })
})

describe('comparisons', () => {
  const pool = [model('cheap', 0.1, 20), model('dominated', 0.5, 15), model('best', 2, 50), model('free', 0, 60), model('unscored', 1, null)]
  it('keeps only models nothing beats on price and quality', () => {
    expect(frontier(pool).map((m) => m.id)).toEqual(['cheap', 'best'])
  })
  it('finds rivals by price and quality', () => {
    expect(nearest(pool[0], pool).map((m) => m.id)).toEqual(['dominated', 'best'])
    expect(nearest(pool[3], pool)).toEqual([])
  })
  it('sorts rows without data last in both directions', () => {
    const rows = [model('none', null, 1), model('a', 1, 1), model('b', 2, 1)]
    expect(sortRows(rows, 'price', true).map((r) => r.id)).toEqual(['a', 'b', 'none'])
    expect(sortRows(rows, 'price', false).map((r) => r.id)).toEqual(['b', 'a', 'none'])
    expect(shade([1, 2, 1000])(2)).toBe(0.5)
  })
  it('indexes from the first day every line has data', () => {
    const e = (from: number): Entity => ({ id: 'e', name: 'e', now: {}, history: { m: (d) => (d >= from ? 1 : null) } })
    expect(indexBase([e(3), e(5)], 'm', 0, 9)).toBe(5)
    expect(indexBase([e(3), e(20)], 'm', 0, 9)).toBeNull()
  })
})

it('formats values and escapes names', () => {
  expect([fmt.usd(0), fmt.usd(0.0412), fmt.usd(1.5), fmt.points(-0.119)]).toEqual(['Free', '$0.041', '$1.50', '−11.9 pts'])
  expect(esc('<img onerror="x">')).not.toMatch(/[<>"]/)
})

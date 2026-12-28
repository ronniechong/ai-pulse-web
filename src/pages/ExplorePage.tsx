import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { GREY, SLOTS, providerColor } from '@/explore/chart'
import { METRICS, type Metric } from '@/explore/metrics'
import { ScatterView } from '@/explore/ScatterView'
import { TABS, VIEWS, WINDOWS, assignSlots, parseState, rankKey, ranked, toParams, toggle, type ExploreState, type View } from '@/explore/state'
import type { Entity } from '@/explore/store'
import { TableView } from '@/explore/TableView'
import { TrendView } from '@/explore/TrendView'
import { NOTE, PANEL, Segmented, Swatch } from '@/explore/ui'
import { WorldMap } from '@/explore/WorldMap'
import { useLoadedStore, useTitle } from './DataPage'

const VIEW_LABEL: Record<View, string> = { trend: 'Trend', scatter: 'Scatter', table: 'Table', map: 'Map' }
const WINDOW_LABEL: Record<number, string> = { 30: '30d', 90: '90d', 365: '1y', 0: 'All' }
const LIST_LIMIT = 80

function MetricSelect({ label, value, metrics, onChange }: { label: string; value: string; metrics: [string, Metric][]; onChange: (key: string) => void }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-[#838993]">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-[200px] rounded-md border border-[var(--pulse-border)] bg-[var(--pulse-panel2)] px-2 py-1.5 text-[13px] text-[var(--pulse-text)]"
      >
        {metrics.map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
      </select>
    </label>
  )
}

export default function ExplorePage() {
  const store = useLoadedStore()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState<string | null>(null)
  useTitle('Explore')

  const state = parseState(params, store)
  const { type, view, selected } = state
  const update = (change: Partial<ExploreState>) => setParams(toParams({ ...state, ...change }), { replace: true })
  const select = (ids: string[]) => update({ selected: ids })

  const slots = useRef<Map<string, number>>(new Map())
  slots.current = assignSlots(slots.current, selected)
  const color = (e: Entity) => (type === 'providers' ? providerColor(e.id) : slots.current.has(e.id) ? SLOTS[slots.current.get(e.id)!] : GREY)

  const metrics = Object.entries(METRICS[type])
  const listKey = view === 'map' ? state.metric : rankKey(type)
  const listMetric = METRICS[type][listKey]
  const needle = query.trim().toLowerCase()
  const matches = ranked(store.entities[type], listKey).filter(
    (e) => !needle || e.name.toLowerCase().includes(needle) || (e.provider && store.providerName(e.provider).toLowerCase().includes(needle)),
  )

  return (
    <>
      <h1 className="mb-2 text-2xl font-semibold">Explore</h1>
      <div role="group" aria-label="What to explore" className="mb-3.5 flex flex-wrap gap-1 border-b border-[var(--pulse-border)]">
        {TABS.map((t) => (
          <button
            key={t.type}
            type="button"
            aria-pressed={t.type === type}
            onClick={() => {
              setQuery('')
              setParams({ e: t.type }, { replace: true })
            }}
            className="-mb-px cursor-pointer border-b-2 border-transparent px-3 py-2 text-[var(--pulse-muted)] aria-pressed:border-[var(--pulse-accent)] aria-pressed:text-[var(--pulse-text)]"
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-3">
        <Segmented label="View" value={view} options={VIEWS[type].map((v) => ({ value: v, label: VIEW_LABEL[v] }))} onChange={(v) => update({ view: v })} />
        <div className="flex flex-wrap items-center gap-3">
          {view === 'trend' && (
            <>
              <MetricSelect label="Metric" value={state.metric} metrics={metrics.filter(([, m]) => m.history)} onChange={(metric) => update({ metric })} />
              <Segmented label="Period" value={state.window} options={WINDOWS.map((w) => ({ value: w, label: WINDOW_LABEL[w] }))} onChange={(window) => update({ window })} />
              <Segmented label="Scale" value={state.indexed ? 1 : 0} options={[{ value: 0, label: 'Actual' }, { value: 1, label: 'Indexed' }]} onChange={(v) => update({ indexed: v === 1 })} />
            </>
          )}
          {view === 'map' && <MetricSelect label="Metric" value={state.metric} metrics={metrics} onChange={(metric) => update({ metric })} />}
          {view === 'scatter' && (
            <>
              <MetricSelect label="Across" value={state.x} metrics={metrics} onChange={(x) => update({ x })} />
              <MetricSelect label="Up" value={state.y} metrics={metrics} onChange={(y) => update({ y })} />
              <MetricSelect label="Size" value={state.size} metrics={metrics.filter(([, m]) => !m.signed && !m.inverse)} onChange={(size) => update({ size })} />
            </>
          )}
          {view === 'table' && <span className={NOTE}>Click a heading to sort, or a square to select.</span>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_250px]">
        <div className={`${PANEL} min-w-0`}>
          {view === 'trend' && <TrendView store={store} state={state} color={color} highlight={highlight} />}
          {view === 'scatter' && <ScatterView key={`${type}:${state.x}:${state.y}`} store={store} state={state} color={color} onSelect={select} />}
          {view === 'table' && (
            <TableView store={store} state={state} color={color} onToggle={(id) => select(toggle(selected, id))} onSort={(sort, ascending) => update({ sort, ascending })} />
          )}
          {view === 'map' && (
            <>
              <WorldMap countries={store.entities.countries} metric={state.metric} marked={selected} onPick={(id) => navigate(`/country/${id}`)} className="h-[300px] w-full sm:h-[460px]" />
              <p className={`mt-2 ${NOTE}`}>
                {store.about('countries', state.metric)} Shaded by rank. Click a country for its page. Very small countries appear only in the list and table.
              </p>
            </>
          )}
        </div>
        <aside aria-label="Selection" className={`${PANEL} flex h-[320px] flex-col lg:h-[600px]`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{selected.length} selected</h2>
            <button type="button" onClick={() => select([])} className="cursor-pointer rounded-md border border-[var(--pulse-border)] px-2.5 py-0.5 text-xs">Clear</button>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find…"
            aria-label={`Find ${type}`}
            className="mt-2 w-full rounded-md border border-[var(--pulse-border)] bg-[var(--pulse-panel2)] px-2.5 py-1.5 text-[13px]"
          />
          <ul className="-mx-1.5 mt-2 flex-1 overflow-auto">
            {matches.slice(0, LIST_LIMIT).map((e) => {
              const on = selected.includes(e.id)
              const v = e.now[listKey] ?? null
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => select(toggle(selected, e.id))}
                    onPointerEnter={() => setHighlight(on ? e.id : null)}
                    onPointerLeave={() => setHighlight(null)}
                    className="flex w-full cursor-pointer items-center rounded px-1.5 py-1 text-left text-[13px] text-[var(--pulse-muted)] hover:bg-[var(--pulse-panel2)] aria-pressed:text-[var(--pulse-text)]"
                  >
                    <Swatch color={on ? color(e) : undefined} />
                    <span className="flex-1 truncate" title={e.name}>{e.name}</span>
                    <span className="ml-1.5 font-mono text-xs text-[#838993]">{v === null ? '' : listMetric.format(v)}</span>
                  </button>
                </li>
              )
            })}
            {matches.length === 0 && <li className={`p-1.5 ${NOTE}`}>Nothing matches.</li>}
            {matches.length > LIST_LIMIT && <li className={`p-1.5 ${NOTE}`}>{matches.length - LIST_LIMIT} more. Search to narrow the list.</li>}
          </ul>
        </aside>
      </div>
    </>
  )
}

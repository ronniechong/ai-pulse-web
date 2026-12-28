import { Link } from 'react-router-dom'
import { GREY } from './colors'
import { METRICS } from './metrics'
import { days } from './series'
import { detailPath, rankKey, type ExploreState } from './state'
import type { Entity, Store } from './store'
import { MiniLine, NOTE, Swatch } from './ui'

/** Position within the column, 0 to 1, so one outlier can't flatten the rest. */
export function shade(values: number[]): (v: number) => number {
  const sorted = [...values].sort((a, b) => a - b)
  return (v) => (sorted.length < 2 ? 0 : sorted.findIndex((x) => x >= v) / (sorted.length - 1))
}

/** Rows without a value always go last, whichever way the column is sorted. */
export function sortRows(rows: Entity[], key: string, ascending: boolean): Entity[] {
  return [...rows].sort((a, b) => {
    const [x, y] = [a.now[key] ?? null, b.now[key] ?? null]
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return ascending ? x - y : y - x
  })
}

export function TableView({
  store,
  state,
  color,
  onToggle,
  onSort,
}: {
  store: Store
  state: ExploreState
  color: (e: Entity) => string
  onToggle: (id: string) => void
  onSort: (key: string, ascending: boolean) => void
}) {
  const { type, selected, sort, ascending } = state
  const known = METRICS[type]
  const keys = Object.keys(known)
  const main = rankKey(type)
  const hasHistory = known[main].history
  const rows = sortRows(store.entities[type].filter((e) => type !== 'models' || e.ranked || selected.includes(e.id)), sort, ascending)
  const shades = Object.fromEntries(keys.map((k) => [k, shade(rows.flatMap((e) => e.now[k] ?? []))]))
  const head = 'sticky top-0 z-[1] bg-[var(--pulse-panel)] text-xs font-medium whitespace-nowrap text-[#838993]'
  return (
    <>
      <div className="h-[440px] overflow-auto lg:h-[520px]" tabIndex={0} role="region" aria-label={`${type} table`}>
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th scope="col" className={`${head} left-0 z-[2] px-2.5 text-left`}>Name</th>
              {hasHistory && <th scope="col" className={`${head} px-2.5 text-right`}>90 days</th>}
              {keys.map((k) => (
                <th key={k} scope="col" aria-sort={k === sort ? (ascending ? 'ascending' : 'descending') : undefined} className={head}>
                  <button
                    type="button"
                    onClick={() => onSort(k, k === sort ? !ascending : Boolean(known[k].inverse || k === 'price'))}
                    className={`w-full cursor-pointer px-2.5 py-2 text-right ${k === sort ? 'text-[var(--pulse-text)]' : ''}`}
                  >
                    {known[k].label}
                    {k === sort && (ascending ? ' ↑' : ' ↓')}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const on = selected.includes(e.id)
              const path = detailPath(type, e.id)
              return (
                <tr key={e.id} className="border-t border-[var(--pulse-border)] hover:bg-[var(--pulse-panel2)]">
                  <td className="sticky left-0 max-w-[190px] truncate bg-[var(--pulse-panel)] px-2.5 py-1.5 sm:max-w-none">
                    <button type="button" aria-pressed={on} aria-label={`Select ${e.name}`} onClick={() => onToggle(e.id)} className="cursor-pointer p-1 pr-0 align-middle leading-none">
                      <Swatch color={on ? color(e) : undefined} />
                    </button>
                    {path ? <Link to={path} className="hover:underline">{e.name}</Link> : e.name}
                  </td>
                  {hasHistory && (
                    <td className="px-2.5 text-right">
                      <MiniLine values={days(store.last - 89, store.last).map((d) => e.history[main](d))} color={on ? color(e) : GREY} />
                    </td>
                  )}
                  {keys.map((k) => {
                    const v = e.now[k] ?? null
                    const m = known[k]
                    if (v === null) return <td key={k} className="px-2.5 text-right font-mono text-xs whitespace-nowrap text-[#838993]">no data</td>
                    return (
                      <td
                        key={k}
                        className="px-2.5 text-right font-mono text-xs whitespace-nowrap"
                        style={
                          m.signed
                            ? { color: v >= 0.0005 ? 'var(--pulse-up)' : v <= -0.0005 ? 'var(--pulse-down)' : undefined }
                            : m.inverse
                              ? undefined
                              : { backgroundColor: `rgba(57,135,229,${(shades[k](v) * 0.34).toFixed(2)})` }
                        }
                      >
                        {m.format(v)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className={`mt-2 ${NOTE}`}>Brighter cells rank higher in their column.{type === 'models' && ' Shows today’s top 50 and anything you selected.'}</p>
      <details className={`mt-1 ${NOTE}`}>
        <summary className="cursor-pointer text-[var(--pulse-muted)]">Sources and caveats</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {keys.map((k) => <li key={k}><b>{known[k].label}:</b> {store.about(type, k)}</li>)}
        </ul>
      </details>
    </>
  )
}

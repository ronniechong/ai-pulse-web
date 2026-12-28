import { Link } from 'react-router-dom'
import { fmt } from './format'
import { days } from './series'
import type { Entity, Store } from './store'
import { MiniLine } from './ui'

export function ModelTable({ store, models, color, showProvider, current }: { store: Store; models: Entity[]; color: string; showProvider?: boolean; current?: string }) {
  const cell = 'px-2.5 py-1.5 text-right font-mono text-xs whitespace-nowrap'
  const show = (v: number | null, format: (v: number) => string) => (v === null ? <span className="text-[#838993]">no data</span> : format(v))
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead className="text-xs text-[#838993]">
          <tr>
            <th scope="col" className="px-2.5 py-1.5 text-left font-medium">Model</th>
            {(showProvider ? ['Provider'] : []).concat('90 days', 'Token share', 'Price', 'Quality').map((h) => (
              <th key={h} scope="col" className="px-2.5 py-1.5 text-right font-medium whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id} className="border-t border-[var(--pulse-border)]">
              <td className="px-2.5 py-1.5"><Link to={`/model/${m.id}`} className={`hover:underline ${m.id === current ? 'font-bold' : ''}`}>{m.name}</Link></td>
              {showProvider && <td className={cell}>{store.providerName(m.provider!)}</td>}
              <td className={cell}><MiniLine values={days(store.last - 89, store.last).map(m.history.share)} color={color} width={70} /></td>
              <td className={cell}>{m.now.share === null ? <span className="text-[#838993]">outside top 50</span> : fmt.pct1(m.now.share)}</td>
              <td className={cell}>{show(m.now.price, fmt.usd)}</td>
              <td className={cell}>{show(m.now.quality, fmt.whole)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

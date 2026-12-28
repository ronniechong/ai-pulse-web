import { useState } from 'react'
import { Link } from 'react-router-dom'
import { calm, providerColor } from '@/explore/colors'
import { fmt, fmtDate } from '@/explore/format'
import { dayIso } from '@/explore/series'
import type { Store } from '@/explore/store'
import { NOTE, PANEL, Segmented } from '@/explore/ui'
import { explore, leadSentence, leaders, type Measure } from './today'

function Ranking({ store, measure }: { store: Store; measure: Measure }) {
  const rows = leaders(store, measure)
  if (!rows.length) return <p className={`my-3 ${NOTE}`}>No data for this yet.</p>
  return (
    <ol className="my-3">
      {rows.map(({ provider, value }) => (
        <li key={provider.id}>
          <Link
            to={`/provider/${provider.id}`}
            className="grid grid-cols-[96px_1fr_44px] items-center gap-2.5 rounded py-1.5 text-[13px] hover:bg-[var(--pulse-panel2)]"
          >
            <span className="truncate">{provider.name}</span>
            <i
              className="h-4 rounded-r"
              style={{ width: `${(value / rows[0].value) * 100}%`, background: providerColor(provider.id), transition: calm() ? undefined : 'width .4s' }}
            />
            <b className="text-right font-mono text-xs">{fmt.pct(value)}</b>
          </Link>
        </li>
      ))}
    </ol>
  )
}

const month = (iso: string) => new Date(`${iso}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** One market, measured three ways. */
export function Leaders({ store }: { store: Store }) {
  const [volume, setVolume] = useState<Measure>('gatewayTokens')
  const [people, setPeople] = useState<Measure>('people')
  const first = (m: Measure) => leaders(store, m, 1)[0]?.provider.name
  const names = { volume: first(volume), money: first('gatewaySpend'), people: first(people) }
  const agree = new Set(Object.values(names).filter(Boolean)).size === 1
  const poll = store.pollMonth ? `, ${month(store.pollMonth)}` : ''
  const columns = [
    {
      title: 'Volume', what: 'Share of tokens processed', measure: volume,
      control: (
        <Segmented label="Volume source" value={volume} onChange={setVolume}
          options={[{ value: 'gatewayTokens' as Measure, label: 'Vercel' }, { value: 'openrouter' as Measure, label: 'OpenRouter' }]} />
      ),
      source: `${volume === 'openrouter' ? 'OpenRouter' : 'Vercel AI Gateway'}, 7-day average.`,
      link: explore(volume === 'openrouter' ? { e: 'providers', v: 'trend', m: 'share' } : { e: 'providers', v: 'trend', m: 'gatewayTokens' }),
    },
    {
      title: 'Money', what: 'Share of spend on models', measure: 'gatewaySpend' as Measure, control: null,
      source: 'Vercel AI Gateway, 7-day average, at list prices.',
      link: explore({ e: 'providers', v: 'trend', m: 'gatewaySpend' }),
    },
    {
      title: 'People', what: 'Used it in the past week', measure: people,
      control: (
        <Segmented label="Kind of use" value={people} onChange={setPeople}
          options={[{ value: 'people' as Measure, label: 'Personal' }, { value: 'atWork' as Measure, label: 'At work' }]} />
      ),
      source: `Epoch AI and Ipsos poll of ${people === 'atWork' ? 'US workers' : 'US adults'}${poll}. DeepSeek wasn’t an option.`,
      link: explore({ e: 'providers', v: 'table', s: people }),
    },
  ]
  return (
    <section>
      <p className="font-mono text-xs text-[#838993]">Rankings to {fmtDate(dayIso(store.last), true)}</p>
      <h1 className="mt-1.5 text-[26px] font-semibold leading-tight sm:text-3xl">
        {agree ? `${names.volume ?? names.money ?? names.people} leads on every measure` : 'Who’s ahead depends on what you count'}
      </h1>
      {!agree && <p className="mt-2 mb-4 max-w-[70ch] text-base text-[var(--pulse-muted)]">{leadSentence(names)}</p>}
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {columns.map((c) => (
          <div key={c.title} className={`${PANEL} flex min-w-0 flex-col`}>
            <div className="flex min-h-8 items-center justify-between gap-2">
              <h2 className="text-base font-semibold">{c.title}</h2>
              {c.control}
            </div>
            <p className="text-[13px] text-[var(--pulse-muted)]">{c.what}</p>
            <Ranking store={store} measure={c.measure} />
            <p className={`mt-auto ${NOTE}`}>
              {c.source} <Link to={c.link} className="text-[var(--pulse-accent)] hover:underline">Explore</Link>
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

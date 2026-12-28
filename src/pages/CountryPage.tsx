import { Link, useNavigate, useParams } from 'react-router-dom'
import { providerColor } from '@/explore/chart'
import countryNames from '@/explore/countries.json'
import { fmt } from '@/explore/format'
import { METRICS } from '@/explore/metrics'
import { ranked } from '@/explore/state'
import { useFile, type Entity } from '@/explore/store'
import { Bar, NOTE, Panel, Stats } from '@/explore/ui'
import { WorldMap } from '@/explore/WorldMap'
import type { SdkGeoData, UsageProfileData } from '@/lib/types'
import { NotFound, useLoadedStore, useTitle } from './DataPage'

const REASONS = [
  { key: 'work', label: 'Work', global: 'work' },
  { key: 'personal', label: 'Personal', global: 'personal' },
  { key: 'study', label: 'Study', global: 'coursework' },
]
const SDK: Record<string, { label: string; provider: string }> = {
  openai: { label: 'OpenAI', provider: 'openai' },
  anthropic: { label: 'Anthropic', provider: 'anthropic' },
  'google-generativeai': { label: 'Google (older SDK)', provider: 'google' },
  mistralai: { label: 'Mistral AI', provider: 'mistralai' },
}

/** Countries with a similar level of use and share of work use. */
function similar(country: Entity, all: Entity[]): Entity[] {
  const { index, work } = country.now
  if (!index || work === null) return []
  const distance = (e: Entity) => Math.hypot(Math.log(e.now.index! / index) * 12, (e.now.work! - work) * 100)
  return all
    .filter((e) => e !== country && e.now.index && e.now.work !== null)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 5)
}

export default function CountryPage() {
  const store = useLoadedStore()
  const navigate = useNavigate()
  const { id = '' } = useParams()
  const country = store.find('countries', id)
  const usage = useFile<UsageProfileData>('usage-profile')
  const sdk = useFile<SdkGeoData>('sdk-geo')
  useTitle(country?.name ?? 'Country')
  if (!country) return <NotFound what="country" />

  const all = store.entities.countries
  const stat = (key: string) => {
    const v = country.now[key]
    return v === null ? null : METRICS.countries[key].format(v)
  }
  const measured = ranked(all.filter((e) => e.now.index !== null), 'index')
  const position = measured.indexOf(country)
  const code = (countryNames as unknown as Record<string, [string, string]>)[id]?.[1]
  const downloads = Object.entries(SDK)
    .map(([key, info]) => ({ ...info, count: sdk?.packages[key]?.countries.find((c) => c.country_code === code)?.downloads ?? 0 }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count)
  const world = usage?.global[0].use_case
  const alike = similar(country, all)

  return (
    <>
      <Link to="/explore?e=countries" className="mb-2.5 inline-block text-[13px] text-[#838993] hover:text-[var(--pulse-text)]">← All countries</Link>
      <h1 className="text-3xl font-semibold">{country.name}</h1>
      <Stats
        items={[
          { label: 'Claude use per person', value: stat('index') },
          { label: 'per-person rank', value: position < 0 ? null : `#${position + 1} of ${measured.length}` },
          { label: 'of all Claude use', value: stat('use') },
          { label: 'Python SDK downloads, 30d', value: stat('downloads') },
          { label: 'tasks fully handed over', value: stat('automation') },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Where it sits" note="Claude use per person, shaded by rank. 1× means use in line with working-age population.">
          <WorldMap countries={all} metric="index" marked={[]} focus={id} onPick={(next) => navigate(`/country/${next}`)} className="h-[260px] w-full sm:h-[320px]" />
        </Panel>
        <Panel title="Why people use Claude here" note={country.now.work === null ? 'No breakdown for this country.' : world && 'The white line is the global figure.'}>
          {country.now.work !== null &&
            REASONS.map((r) => {
              const v = country.now[r.key]
              return v === null ? null : <Bar key={r.key} label={r.label} share={v} color={providerColor('anthropic')} text={fmt.pct(v)} mark={world && world[r.global] / 100} />
            })}
          <h3 className="mt-6 text-sm font-semibold">Python SDK downloads, 30 days</h3>
          {downloads.map((d) => <Bar key={d.label} label={d.label} share={d.count / downloads[0].count} color={providerColor(d.provider)} text={fmt.compact(d.count)} />)}
          {downloads.length === 0 && <p className={`mt-1 ${NOTE}`}>{sdk === undefined ? 'Loading…' : 'No downloads recorded.'}</p>}
        </Panel>
      </div>
      {alike.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2.5 text-lg font-semibold">Countries with a similar pattern</h2>
          <div className="flex flex-wrap gap-2.5">
            {alike.map((e) => (
              <Link key={e.id} to={`/country/${e.id}`} className="rounded-md border border-[var(--pulse-border)] bg-[var(--pulse-panel2)] px-3 py-1.5 text-[13px] hover:border-[#838993]">
                {e.name} <span className={NOTE}>{fmt.times(e.now.index!)}, {fmt.pct(e.now.work!)} work</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <p className={`mt-4 ${NOTE}`}>
        Claude figures: Anthropic Economic Index{usage && `, ${usage.countries.period.start} to ${usage.countries.period.end}`}, Claude only. Downloads: ClickPy; data centres inflate some countries, such as the US and Singapore.
      </p>
    </>
  )
}

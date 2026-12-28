import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { calm, providerColor } from '@/explore/colors'
import { fmt, fmtDate } from '@/explore/format'
import { dayIso, unpack, valueAt, type PackedSeries } from '@/explore/series'
import { useFile, type Store } from '@/explore/store'
import { NOTE, PANEL, Segmented } from '@/explore/ui'
import { SERIES_BASE } from '@/lib/api'
import { buildRace, standings, type Racer } from './today'

const ROWS = 10
const ROW_HEIGHT = 34
type Who = 'models' | 'providers'
type By = 'tokens' | 'spend'

interface GatewayModels {
  models: { name: string; provider_id: string }[]
}

/** Vercel publishes spend per model under its own names. Loaded on request. */
function useSpendModels(store: Store, wanted: boolean): Racer[] | null | undefined {
  const spend = useFile<PackedSeries>(wanted ? 'gateway_model.spend_share' : null, SERIES_BASE)
  const makers = useFile<GatewayModels>(wanted ? 'gateway-models-history' : null)
  return useMemo(() => {
    if (spend === undefined || makers === undefined) return undefined
    if (!spend || !makers) return null
    const maker = new Map(makers.models.map((m) => [m.name, m.provider_id]))
    return [...unpack(spend)].map(([name, s]): Racer => {
      const provider = maker.get(name) ?? ''
      const known = store.find('providers', provider)
      return { id: name, name, provider, link: known ? `/provider/${provider}` : '/explore?e=providers', read: (d) => valueAt(s, d) }
    })
  }, [spend, makers, store])
}

/** Shortened in the middle: releases often differ only in the last word. */
function Name({ text }: { text: string }) {
  const cut = text.lastIndexOf(' ')
  return (
    <span className="flex min-w-0 text-[13px] whitespace-pre">
      <span className="truncate">{cut > 0 ? text.slice(0, cut) : text}</span>
      {cut > 0 && <span className="shrink-0">{text.slice(cut)}</span>}
    </span>
  )
}

export function Race({ store }: { store: Store }) {
  const [by, setBy] = useState<By>('tokens')
  const [who, setWho] = useState<Who>('models')
  const [length, setLength] = useState(180)
  const [playing, setPlaying] = useState(false)
  const spendModels = useSpendModels(store, by === 'spend' && who === 'models')

  const racers = useMemo((): Racer[] | null | undefined => {
    if (by === 'spend' && who === 'models') return spendModels
    if (who === 'models') {
      return store.entities.models.map((m) => ({ id: m.id, name: m.name, provider: m.provider ?? '', link: `/model/${m.id}`, read: m.history.share }))
    }
    const key = by === 'spend' ? 'gatewaySpend' : 'share'
    return store.allProviders.map((p) => ({ id: p.id, name: p.name, provider: p.id, link: `/provider/${p.id}`, read: p.history[key] }))
  }, [store, by, who, spendModels])
  const race = useMemo(
    () => (racers ? buildRace(racers, length ? store.last - length + 1 : 0, store.last, ROWS) : null),
    [racers, length, store],
  )

  const bars = useRef(new Map<string, HTMLAnchorElement>())
  const slider = useRef<HTMLInputElement>(null)
  const date = useRef<HTMLElement>(null)
  const total = useRef<HTMLElement>(null)
  // The clock, moved many times a second, so it bypasses React.
  const clock = useRef({ time: 0, playing: false, start: () => {} })

  useEffect(() => {
    if (!race?.days.length) return
    const end = race.days.length - 1
    const position = new Map<string, number>()
    const state = clock.current
    state.time = end
    state.playing = false
    setPlaying(false)
    let frame = 0
    let previous = 0

    const paint = (ease: number): boolean => {
      const order = standings(race, state.time)
      const max = order[0].value || 1
      const room = window.innerWidth < 640 ? 66 : 84 // leaves space for the figure
      let moving = false
      order.forEach(({ racer, value }, rank) => {
        const bar = bars.current.get(racer.id)
        if (!bar) return
        const goal = value > 0 ? Math.min(rank, ROWS) : ROWS
        let y = position.get(racer.id) ?? ROWS
        y += (goal - y) * ease
        if (Math.abs(goal - y) > 0.01) moving = true
        else y = goal
        position.set(racer.id, y)
        const visible = y < ROWS - 0.4
        bar.style.visibility = visible ? 'visible' : 'hidden'
        if (!visible) return
        bar.style.transform = `translateY(${y * ROW_HEIGHT + 2}px)`
        const [place, , track] = bar.children
        const [fill, figure] = track.children as unknown as HTMLElement[]
        const width = (value / max) * room
        place.textContent = String(goal + 1)
        fill.style.width = `${width}%`
        figure.style.left = `calc(${width}% + 7px)`
        figure.textContent = fmt.pct1(value)
      })
      const day = race.days[Math.round(state.time)]
      const label = fmtDate(dayIso(day))
      if (date.current) date.current.textContent = label
      const tokens = store.totalTokens(day)
      if (total.current) total.current.textContent = by === 'spend' ? 'share of spend' : tokens ? `${fmt.compact(tokens)} tokens` : ''
      if (slider.current) {
        slider.current.value = String(state.time)
        slider.current.setAttribute('aria-valuetext', label)
      }
      return moving
    }
    const tick = (now: number) => {
      const elapsed = Math.min(60, now - previous)
      previous = now
      if (state.playing) {
        state.time = Math.min(end, state.time + (elapsed / 1000) * Math.max(3, end / 22))
        if (state.time >= end) {
          state.playing = false
          setPlaying(false)
        }
      }
      const moving = paint(calm() ? 1 : 1 - Math.exp(-elapsed / 90))
      frame = state.playing || moving ? requestAnimationFrame(tick) : 0
    }
    state.start = () => {
      if (frame) return
      previous = performance.now()
      frame = requestAnimationFrame(tick)
    }
    paint(1)
    return () => cancelAnimationFrame(frame)
  }, [race, store, by])

  const end = race ? race.days.length - 1 : 0
  const seek = (time: number) => {
    clock.current.time = time
    clock.current.playing = false
    setPlaying(false)
    clock.current.start()
  }
  const toggle = () => {
    const c = clock.current
    if (!c.playing && c.time >= end) c.time = 0
    c.playing = !c.playing
    setPlaying(c.playing)
    c.start()
  }
  // Colour of whoever was first, day by day.
  const strip = race?.first
    .map((r, i) => `${providerColor(r.provider)} ${(i / race.first.length) * 100}% ${((i + 1) / race.first.length) * 100}%`)
    .join(',')
  let lastMark = -9
  const marks = (race?.entries ?? []).filter(({ frame }) => {
    const x = (frame / Math.max(1, end)) * 100
    if (x - lastMark < 1.8) return false // too close to tell apart
    lastMark = x
    return true
  })

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-lg font-semibold">The race</h2>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Measure" value={by} onChange={setBy} options={[{ value: 'tokens', label: 'Tokens' }, { value: 'spend', label: 'Spend' }]} />
          <Segmented label="Who" value={who} onChange={setWho} options={[{ value: 'models', label: 'Models' }, { value: 'providers', label: 'Providers' }]} />
          <Segmented label="Period" value={length} onChange={setLength}
            options={[{ value: 30, label: '30d' }, { value: 90, label: '90d' }, { value: 180, label: '6m' }, { value: 0, label: 'All' }]} />
        </div>
      </div>
      <div className={PANEL}>
        {race?.days.length ? (
          <>
            <div className="relative overflow-hidden" style={{ height: ROWS * ROW_HEIGHT }}>
              {race.racers.map((r) => (
                <Link
                  key={`${by} ${who} ${r.id}`}
                  ref={(el) => {
                    if (el) bars.current.set(r.id, el)
                    else bars.current.delete(r.id)
                  }}
                  to={r.link}
                  className="invisible absolute inset-x-0 top-0 grid h-[30px] grid-cols-[18px_132px_1fr] items-center gap-2 will-change-transform hover:brightness-125 sm:grid-cols-[24px_190px_1fr]"
                >
                  <span className="text-right font-mono text-xs text-[#838993]" />
                  <Name text={r.name} />
                  <span className="relative h-5">
                    <i className="absolute inset-y-0 left-0 rounded-r" style={{ background: providerColor(r.provider) }} />
                    <span className="absolute top-0 whitespace-nowrap font-mono text-xs leading-5 text-[var(--pulse-muted)]" />
                  </span>
                </Link>
              ))}
              <div className="pointer-events-none absolute right-1 bottom-1 text-right">
                <b ref={date} className="block text-lg font-semibold text-[var(--pulse-muted)] sm:text-[32px] sm:leading-tight" />
                <span ref={total} className="font-mono text-xs text-[#838993]" />
              </div>
            </div>
            <div className="mt-4 flex items-start gap-4">
              <button
                type="button"
                onClick={toggle}
                data-goatcounter-click="race-play"
                className="w-[72px] cursor-pointer rounded-md bg-[var(--pulse-accent)] py-1.5 text-[13px] font-semibold text-[var(--pulse-bg)]"
              >
                {playing ? 'Pause' : 'Play'}
              </button>
              <div className="min-w-0 flex-1">
                <input ref={slider} key={end} type="range" aria-label="Race date" min={0} max={end} step={0.01} defaultValue={end}
                  onInput={(e) => seek(Number(e.currentTarget.value))} className="m-0 block w-full accent-[var(--pulse-accent)]" />
                <div className="mx-2 mt-1 h-2 rounded" style={{ background: `linear-gradient(90deg,${strip})` }} />
                <div className="relative mx-2 h-5">
                  {marks.map(({ frame, racer }) => {
                    const text = `${racer.name} enters the top three, ${fmtDate(dayIso(race.days[frame]))}`
                    return (
                      <button key={`${frame} ${racer.id}`} type="button" title={text} aria-label={text} onClick={() => seek(frame)}
                        className="absolute top-0.5 -ml-2 size-4 cursor-pointer text-[9px] leading-4 text-[var(--pulse-muted)] hover:text-[var(--pulse-text)]"
                        style={{ left: `${(frame / Math.max(1, end)) * 100}%` }}>
                        ▲
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </>
        ) : (
          <p className={NOTE} style={{ height: ROWS * ROW_HEIGHT + 60 }}>{racers === undefined ? 'Loading…' : 'This couldn’t be loaded.'}</p>
        )}
        <p className={NOTE}>
          The colour strip shows who was first. Triangles mark a newcomer to the top three.{' '}
          {by === 'spend' ? 'Vercel AI Gateway, estimated from list prices, since October 2025.' : 'OpenRouter, since January 2025.'}
        </p>
      </div>
    </section>
  )
}

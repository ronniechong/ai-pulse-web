// Plain formatters for chart callbacks, which run outside React and so can't
// use the useFormatters hook. Same locale as the IntlProvider in main.tsx.
const locale = typeof navigator === 'undefined' ? 'en' : navigator.language || 'en'
const compactFormat = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })
const percent = (digits: number) =>
  new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits })
const percent0 = percent(0)
const percent1 = percent(1)

export const fmt = {
  pct: (v: number) => (v < 0.0995 ? percent1 : percent0).format(v),
  pct1: (v: number) => percent1.format(v),
  points: (v: number) => {
    const r = Math.round(v * 1000) / 10
    return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(1)} pts`
  },
  compact: (v: number) => compactFormat.format(v),
  whole: (v: number) => String(Math.round(v)),
  rank: (v: number) => `#${Math.round(v)}`,
  usd: (v: number) => (v === 0 ? 'Free' : v < 0.1 ? `$${Number(v.toPrecision(2))}` : `$${v.toFixed(2)}`),
  times: (v: number) => `${v.toFixed(2)}×`,
  days: (v: number) => `${Math.round(v)}d`,
}

export const fmtDate = (iso: string, weekday = false): string =>
  new Date(iso).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
    ...(weekday && { weekday: 'short' }),
  })

/** Names come from upstream feeds and ECharts tooltips are raw HTML. */
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

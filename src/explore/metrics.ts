// How each metric is shown. Labels and formats live here; sources and caveats
// come from the published metrics.json (`registry`), so they stay in one place.
import { fmt } from './format'

export type EntityType = 'providers' | 'models' | 'countries' | 'regions' | 'apps'

export interface Metric {
  label: string
  format: (v: number) => string
  /** Entry in metrics.json that supplies the source and caveat. */
  registry?: string
  source?: string
  note?: string
  /** Log axis in the scatter. */
  log?: boolean
  /** Smallest value worth plotting on a log axis. */
  floor?: number
  /** Can be negative: coloured up/down rather than shaded. */
  signed?: boolean
  /** Lower is better. */
  inverse?: boolean
  /** Has daily history, so it can be a trend line. */
  history?: boolean
  /** Holds its value until it changes, so it is drawn as steps. */
  step?: boolean
  /** Enough history to play through time in the scatter. */
  playable?: boolean
}

const daily = { history: true, playable: true }
const AVERAGED = '7-day average.'

export const METRICS: Record<EntityType, Record<string, Metric>> = {
  providers: {
    share: { label: 'Token share', format: fmt.pct1, registry: 'provider.token_share', ...daily },
    tokens: { label: 'Tokens per day', format: fmt.compact, registry: 'market.total_tokens', note: 'Token share × total tokens.', log: true, ...daily },
    change: { label: 'Share, 7-day change', format: fmt.points, registry: 'provider.token_share', signed: true, ...daily },
    gatewayTokens: { label: 'Token share, Vercel', format: fmt.pct1, registry: 'provider.gateway_token_share', note: `${AVERAGED} From October 2025.`, log: true, floor: 0.001, ...daily },
    gatewaySpend: { label: 'Spend share, Vercel', format: fmt.pct1, registry: 'provider.gateway_spend_share', note: `${AVERAGED} From October 2025.`, log: true, floor: 0.001, ...daily },
    npm: { label: 'npm SDK downloads/day', format: fmt.compact, registry: 'provider.npm_downloads', note: AVERAGED, log: true, ...daily },
    pypi: { label: 'PyPI SDK downloads/day', format: fmt.compact, registry: 'provider.pypi_downloads', note: `${AVERAGED} From June 2026. Not comparable with npm counts.`, log: true, ...daily },
    people: { label: 'US adults, personal', format: fmt.pct, registry: 'provider.poll_personal' },
    atWork: { label: 'US workers, at work', format: fmt.pct, registry: 'provider.poll_work' },
    price: { label: 'Average list price', format: fmt.usd, registry: 'provider.avg_list_price', log: true },
    quality: { label: 'Best quality score', format: fmt.whole, registry: 'provider.best_intelligence' },
    open: { label: 'Open-weight share', format: fmt.pct, registry: 'provider.open_weight_share' },
    count: { label: 'Models in top 50', format: fmt.whole, registry: 'provider.ranked_models' },
  },
  models: {
    share: { label: 'Token share', format: fmt.pct1, registry: 'model.token_share', log: true, ...daily },
    rank: { label: 'Rank', format: fmt.rank, registry: 'model.rank', inverse: true, ...daily },
    change: { label: 'Share, 7-day change', format: fmt.points, registry: 'model.token_share', signed: true, ...daily },
    price: { label: 'Price per 1M tokens', format: fmt.usd, registry: 'model.price_input', note: 'Blended at 3 input tokens to 1 output token.', log: true, history: true, step: true },
    quality: { label: 'Quality score', format: fmt.whole, registry: 'model.intelligence', history: true, step: true },
    coding: { label: 'Coding score', format: fmt.whole, registry: 'model.coding' },
    context: { label: 'Context window', format: fmt.compact, registry: 'model.context_length', log: true },
    age: { label: 'Days since release', format: fmt.days, source: 'Release date in the model id or catalog' },
  },
  countries: {
    index: { label: 'Claude use per person', format: fmt.times, registry: 'country.claude_usage_index', log: true },
    use: { label: 'Share of Claude use', format: fmt.pct1, registry: 'country.claude_usage_share', log: true },
    downloads: { label: 'Python SDK downloads, 30d', format: fmt.compact, registry: 'country.pypi_downloads_30d', log: true },
    work: { label: 'Claude use for work', format: fmt.pct, registry: 'country.claude_work' },
    personal: { label: 'Claude use, personal', format: fmt.pct, registry: 'country.claude_personal' },
    study: { label: 'Claude use for study', format: fmt.pct, registry: 'country.claude_coursework' },
    automation: { label: 'Tasks fully handed over', format: fmt.pct, registry: 'country.claude_automation' },
  },
  regions: {
    downloads: { label: 'Python SDK downloads/day', format: fmt.compact, registry: 'region.pypi_downloads', note: AVERAGED, log: true, ...daily },
  },
  apps: {
    tokens: { label: 'Tokens', format: fmt.compact, source: 'OpenRouter app rankings', note: 'Rolling total as OpenRouter reports it.', log: true },
    requests: { label: 'Requests', format: fmt.compact, source: 'OpenRouter app rankings', log: true },
    perRequest: { label: 'Tokens per request', format: fmt.compact, source: 'OpenRouter app rankings', note: 'Tokens ÷ requests.', log: true },
  },
}

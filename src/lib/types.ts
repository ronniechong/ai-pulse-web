// Mirrors the real JSON shapes published by ai-pulse-data (data/latest/*.json).
// Keep in sync with src/aipulse/{transform,facts,commentary,geo_regions}.py
// and scripts/ingest_occupations.py in that repo — the repo is the data
// contract, this file just types it for the client.

export interface RankingModel {
  rank: number
  model: string
  total_tokens: number
  token_share: number
}

export interface RankingsData {
  generated_at: string
  date: string
  source: string
  models: RankingModel[]
}

export interface AppRow {
  rank: number
  app_id: number
  app_name: string
  total_tokens: number
  total_requests: number
  categories: string[]
}

export interface AppsData {
  generated_at: string
  source: string
  apps: AppRow[]
}

export interface HFModel {
  rank: number
  id: string
  author: string | null
  downloads: number
  downloads_all_time: number | null
  likes: number
  trending_score: number
  pipeline_tag: string | null
  library_name: string | null
}

export interface HFTrendingData {
  generated_at: string
  source: string
  models: HFModel[]
}

export interface SdkGeoCountry {
  country_code: string
  downloads: number
}

export interface SdkGeoData {
  generated_at: string
  source: string
  window_days: number
  packages: Record<string, { provider: string; countries: SdkGeoCountry[] }>
}

export interface GeoAdoptionCountry {
  country_code: string
  usage_pct: number
  usage_per_capita_index: number
}

export interface GeoAdoptionData {
  generated_at: string
  source: string
  release: string
  period: { start: string; end: string }
  countries: GeoAdoptionCountry[]
}

export interface GeoRegionValue {
  region: string
  value: number
}

export interface GeoRegionsData {
  generated_at: string
  source: string
  regions: {
    adoption: GeoRegionValue[]
    downloads: GeoRegionValue[]
  }
}

export interface SdkGeoTrendPoint {
  date: string
  region: string
  package: string
  provider: string
  downloads: number
}

export interface SdkGeoTrendData {
  generated_at: string
  source: string
  regions: string[]
  packages: string[]
  series: SdkGeoTrendPoint[]
}

export interface Occupation {
  name: string
  soc_code: string
  usage_pct?: number
  automation_pct?: number
  augmentation_pct?: number
}

export interface OccupationsData {
  generated_at: string
  source: string
  release: string
  period: { start: string; end: string }
  occupations: Occupation[]
}

export interface Mover {
  model: string
  provider: string
  rank_today: number
  token_share_today: number
  rank_delta_1d: number | null
  token_share_delta_1d: number | null
  rank_delta_7d: number | null
  token_share_delta_7d: number | null
  rank_delta_30d: number | null
  token_share_delta_30d: number | null
}

export interface NewEntrant {
  model: string
  provider: string
  rank: number
  token_share: number
}

export interface Dropout {
  model: string
  provider: string
  last_rank: number
  last_token_share: number
}

export interface RecordFact {
  type: 'all_time_token_share' | 'first_time_rank1'
  model: string
  provider: string
  value: number
}

export interface ProviderShare {
  provider: string
  token_share_today: number
  delta_1d: number | null
  delta_7d: number | null
  delta_30d: number | null
}

export interface Concentration {
  hhi_today: number | null
  hhi_delta_30d: number | null
}

export interface FactsData {
  date: string
  generated_at: string
  rankings: {
    movers: Mover[]
    new_entrants: NewEntrant[]
    dropouts: Dropout[]
    records: RecordFact[]
    provider_share: ProviderShare[]
    concentration: Concentration
  }
}

export interface CommentaryData {
  headline: string
  summary: string
  highlights: string[]
  tone: 'quiet' | 'notable' | 'big_day'
  // Absent on days written before this field existed.
  source?: 'llm' | 'template'
}

export interface CommentaryArchiveEntry {
  date: string
  headline: string
  summary: string
  highlights: string[]
  tone: 'quiet' | 'notable' | 'big_day'
  source: 'llm' | 'template' | null
}

export interface CommentaryArchiveData {
  generated_at: string
  entries: CommentaryArchiveEntry[]
}

export interface RankingsHistoryRow {
  date: string
  model: string
  rank: number
  token_share: number
  source: 'backfill' | 'pipeline'
}

export interface RankingsHistoryData {
  generated_at: string
  rows: RankingsHistoryRow[]
}

export interface RankingsDailyTotalRow {
  date: string
  total_tokens: number
  source: 'backfill' | 'pipeline'
}

export interface RankingsDailyTotalsData {
  generated_at: string
  rows: RankingsDailyTotalRow[]
}

export interface LlmReliability {
  attempts_checked: number
  success_count: number
  fallback_count: number
  success_rate: number | null
  avg_latency_ms: number | null
}

export interface ToneDistribution {
  quiet: number
  notable: number
  big_day: number
  days_checked: number
}

export interface AiTransparencySpend {
  month_to_date_usd: number
  lifetime_usd: number
  lifetime_calls: number
  cost_per_generation_usd: number | null
}

export interface EvalSuiteHealth {
  total: number
  passed: number
  failed: number
}

export interface AiTransparencyData {
  generated_at: string
  window_days: number
  source: string
  llm_reliability: LlmReliability
  tone_distribution: ToneDistribution
  spend: AiTransparencySpend
  eval_suite: EvalSuiteHealth
}

export type SourceStatus = 'ok' | 'degraded' | 'skipped'

export interface ManifestSource {
  status: SourceStatus
  last_success: string | null
  path: string
  error?: string
}

export interface ManifestData {
  generated_at: string
  data_version: string
  schema_version: number
  sources: Record<string, ManifestSource>
}

export interface ModelBenchmarks {
  intelligence_index: number | null
  coding_index: number | null
  agentic_index: number | null
}

export interface CatalogModel {
  id: string
  /** Equals the rankings `model` permaslug (date-stamped release). */
  canonical_slug: string | null
  name: string
  provider: string
  created: string
  context_length: number | null
  is_open_weight: boolean | null
  hugging_face_id: string | null
  knowledge_cutoff: string | null
  input_modalities: string[]
  output_modalities: string[]
  /** USD per 1M tokens; null for router models priced by the routed model. */
  price_prompt_per_m: number | null
  price_completion_per_m: number | null
  free: boolean
  reasoning: boolean
  tools: boolean
  /** Artificial Analysis indices, credited where shown. */
  benchmarks: ModelBenchmarks | null
}

export interface ModelsData {
  generated_at: string
  source: string
  models: CatalogModel[]
}

export type PackageEcosystem = 'npm' | 'pypi'
export type PackageCategory = 'provider-sdk' | 'framework' | 'protocol' | 'runtime'

export interface PackageMeta {
  ecosystem: PackageEcosystem
  package: string
  label: string
  category: PackageCategory
}

export interface PackageDownloadRow {
  date: string
  ecosystem: PackageEcosystem
  package: string
  downloads: number
  source: 'pipeline' | 'backfill'
}

export interface PackageDownloadsData {
  generated_at: string
  packages: PackageMeta[]
  rows: PackageDownloadRow[]
}

export interface UsageProfilePeriod {
  period: { start: string; end: string }
  /** Percent of conversations (0-100) by what they produced. */
  artifacts: Record<string, number>
  /** Interaction modes plus bucket_automation / bucket_augmentation, 0-100. */
  collaboration: Record<string, number>
  /** work / personal / coursework, 0-100. */
  use_case: Record<string, number>
  /** Raw Economic Index means and remaining percentages, as published. */
  other_metrics: Record<string, number>
}

export interface UsageProfileData {
  generated_at: string
  source: string
  release: string
  country_code_set: string
  /** Latest period first, then the previous one (for change). */
  global: UsageProfilePeriod[]
  countries: { period: { start: string; end: string }; rows: ({ country_code: string } & Record<string, number | string>)[] }
}

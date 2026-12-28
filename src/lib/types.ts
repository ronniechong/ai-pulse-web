// Mirrors the real JSON shapes published by ai-pulse-data (data/latest/*.json).
// Keep in sync with src/aipulse/{transform,facts,commentary,geo_regions}.py
// and scripts/ingest_occupations.py in that repo — the repo is the data
// contract, this file just types it for the client.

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

/** One of the day's ranked stories, picked by fixed rules in the pipeline. */
export interface Story {
  id: string
  type: string
  headline: string
  text: string
  context: string | null
  caveat: string
  evidence: { metric: string; entities: string[]; from: string; to: string }
}

export interface FactsData {
  date: string
  /** Absent on days published before stories existed. */
  stories?: Story[]
}

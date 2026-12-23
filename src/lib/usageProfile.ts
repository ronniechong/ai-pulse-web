// Ranked share rows with change vs the previous Economic Index period.
// Values arrive as 0-100 percentages; output is 0-1 fractions for the
// shared formatters, with the change in percentage points (also 0-1).

export interface ShareRow {
  key: string
  label: string
  share: number
  /** Percentage-point change vs previous period; null when absent there. */
  delta: number | null
}

const LABEL_OVERRIDES: Record<string, string> = {
  code_fix_or_debug: 'Code fix / debug',
  ml_or_ai_system: 'ML / AI system',
  sql_or_database_query: 'SQL / database query',
  ui_or_design_mockup: 'UI / design mockup',
  task_iteration: 'Task iteration',
  feedback_loop: 'Feedback loop',
}

/** pp change as a 0-1 fraction, rounded to the 0.1pp the UI shows, so a
 * change that displays as 0.0pp is exactly 0 (neutral, not up/down). */
export function ppChange(latest: number, previous: number | undefined): number | null {
  if (previous == null) return null
  return Math.round((latest - previous) * 10) / 1000
}

export function humanize(key: string): string {
  if (LABEL_OVERRIDES[key]) return LABEL_OVERRIDES[key]
  const words = key.split('_').map((w) => (w === 'or' ? '/' : w))
  const text = words.join(' ').replace(/ \/ /g, ' / ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function rankShares(
  latest: Record<string, number>,
  previous: Record<string, number> | undefined,
  exclude: string[] = [],
  limit?: number,
): ShareRow[] {
  const rows = Object.entries(latest)
    .filter(([key]) => !exclude.includes(key))
    .map(([key, value]) => ({
      key,
      label: humanize(key),
      share: value / 100,
      delta: ppChange(value, previous?.[key]),
    }))
    .sort((a, b) => b.share - a.share)
  return limit ? rows.slice(0, limit) : rows
}

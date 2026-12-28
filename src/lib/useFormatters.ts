import { useIntl } from 'react-intl'

/** All locale-sensitive formatting (numbers, percents, dates, relative
 * time) goes through FormatJS via this hook — no hand-rolled Intl calls or
 * manual "X hours ago" string-building elsewhere in the app. */
export function useFormatters() {
  const intl = useIntl()

  function date(iso: string): string {
    return intl.formatDate(iso, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
  }

  /** Absolute date + time in the viewer's own local timezone (no forced
   * timeZone override) — for tooltips that need the precise moment behind
   * a relative-time label like "3 hours ago". */
  function dateTime(iso: string): string {
    return intl.formatDate(iso, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    })
  }

  function relativeTime(iso: string): string {
    const diffMs = Date.now() - new Date(iso).getTime()
    const diffHours = Math.round(diffMs / 3_600_000)
    if (diffHours < 1) return intl.formatRelativeTime(0, 'second', { numeric: 'auto' })
    if (diffHours < 24) return intl.formatRelativeTime(-diffHours, 'hour', { numeric: 'auto' })
    return intl.formatRelativeTime(-Math.round(diffHours / 24), 'day', { numeric: 'auto' })
  }

  return { date, dateTime, relativeTime }
}

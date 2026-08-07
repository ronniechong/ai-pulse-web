import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DATA_BASE, fetchJson } from '@/lib/api'
import { useFormatters } from '@/lib/useFormatters'
import { SectionLabel } from '@/components/SectionLabel'
import { PanelSkeleton } from '@/components/PanelSkeleton'
import type { CommentaryArchiveData, CommentaryArchiveEntry } from '@/lib/types'

const TONE_LABEL: Record<string, string> = { big_day: 'BIG DAY', notable: 'NOTABLE', quiet: 'QUIET' }
const SOURCE_LABEL: Record<string, string> = { llm: 'LLM-narrated', template: 'Template fallback' }
const PAGE_SIZE = 10

export function ArchivePage() {
  const [data, setData] = useState<CommentaryArchiveData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const { date: fmtDate } = useFormatters()

  useEffect(() => {
    let cancelled = false
    fetchJson<CommentaryArchiveData>(`${DATA_BASE}/commentary-archive.json`)
      .then((d) => {
        if (!cancelled) setData(d)
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const entries = data?.entries ?? []
  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE))
  const pageEntries = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  return (
    <div className="min-h-screen bg-[var(--pulse-bg)] font-sans text-[var(--pulse-text)]">
      <div className="mx-auto max-w-[1200px] border-b border-[var(--pulse-border)] px-6 py-8">
        <Link
          to="/"
          className="mb-3.5 inline-block font-mono text-[11px] font-semibold tracking-[.06em] text-[var(--pulse-accent)] underline"
        >
          ← BACK TO DASHBOARD
        </Link>
        <div className="mb-1 font-sans text-[23px] font-semibold leading-[1.3] text-[var(--pulse-text)]">
          Commentary archive
        </div>
        <div className="max-w-[720px] font-sans text-[13px] leading-[1.55] text-[var(--pulse-muted)]">
          Every day's AI Pulse headline since the commentary layer went live, newest first.
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-6 py-8">
        <SectionLabel>ARCHIVE</SectionLabel>

        {error && (
          <div className="rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4 font-sans text-[13px] text-[var(--pulse-muted)]">
            Couldn't load the archive: {error}
          </div>
        )}

        {!data && !error && (
          <div className="space-y-3.5">
            <PanelSkeleton height={100} />
            <PanelSkeleton height={100} />
            <PanelSkeleton height={100} />
          </div>
        )}

        {data && entries.length === 0 && (
          <div className="font-sans text-[13px] italic text-[var(--pulse-faint)]">No archived days yet.</div>
        )}

        {pageEntries.length > 0 && (
          <div className="space-y-3.5">
            {pageEntries.map((entry) => (
              <ArchiveEntryCard key={entry.date} entry={entry} formatDate={fmtDate} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => {
                  setPage(p)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="min-w-[30px] rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold"
                style={{
                  borderColor: p === page ? 'var(--pulse-accent)' : 'var(--pulse-border)',
                  color: p === page ? 'var(--pulse-accent)' : 'var(--pulse-muted)',
                  background: p === page ? 'var(--pulse-panel2)' : 'transparent',
                }}
                aria-current={p === page ? 'page' : undefined}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ArchiveEntryCard({
  entry,
  formatDate,
}: {
  entry: CommentaryArchiveEntry
  formatDate: (iso: string) => string
}) {
  return (
    <div className="rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] text-[var(--pulse-faint)]">{formatDate(entry.date)}</span>
        <span
          className="rounded font-mono text-[10px] font-semibold tracking-[.03em]"
          style={{
            padding: '2px 6px',
            border: `1px solid ${entry.tone === 'quiet' ? 'var(--pulse-border)' : 'var(--pulse-accent)'}`,
            color: entry.tone === 'quiet' ? 'var(--pulse-muted)' : 'var(--pulse-accent)',
          }}
        >
          {TONE_LABEL[entry.tone] ?? entry.tone.toUpperCase()}
        </span>
        {entry.source && (
          <span className="rounded border border-[var(--pulse-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--pulse-faint)]">
            {SOURCE_LABEL[entry.source] ?? entry.source}
          </span>
        )}
      </div>
      <div className="mb-1.5 font-sans text-[15px] font-semibold leading-[1.3] text-[var(--pulse-text)]">
        {entry.headline}
      </div>
      <div className="mb-2 max-w-[760px] font-sans text-[13px] leading-[1.55] text-[var(--pulse-muted)]">
        {entry.summary}
      </div>
      {entry.highlights.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 font-sans text-[12px] leading-[1.5] text-[var(--pulse-muted)]">
          {entry.highlights.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

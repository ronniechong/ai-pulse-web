import { useDashboardData } from '@/lib/DashboardDataContext'
import { useFormatters } from '@/lib/useFormatters'
import { PanelSkeleton } from '@/components/PanelSkeleton'
import { deltaColor } from '@/lib/tokens'
import { ppChange, rankShares, type ShareRow } from '@/lib/usageProfile'

const ARTIFACT_COUNT = 8
const USE_CASE_ORDER = ['work', 'personal', 'coursework']
const USE_CASE_COLOR: Record<string, string> = {
  work: 'var(--pulse-accent)',
  personal: 'var(--pulse-amber)',
  coursework: 'var(--pulse-up)',
}

function BarRows({ rows, max }: { rows: ShareRow[]; max: number }) {
  const { pct, deltaPct } = useFormatters()
  return (
    <>
      {rows.map((r) => (
        <div key={r.key} className="mb-1.5 grid grid-cols-[140px_1fr_44px_56px] items-center gap-2">
          <span className="overflow-hidden text-ellipsis whitespace-nowrap font-sans text-xs text-[var(--pulse-text)]">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded bg-[var(--pulse-border)]">
            <span className="block h-full bg-[var(--pulse-accent)]" style={{ width: `${(r.share / max) * 100}%` }} />
          </span>
          <span className="text-right font-mono text-[11px] text-[var(--pulse-muted)]">{pct(r.share, 1)}</span>
          <span className="text-right font-mono text-[10.5px]" style={{ color: deltaColor(r.delta) }}>
            {deltaPct(r.delta)}
          </span>
        </div>
      ))}
    </>
  )
}

export function UsageProfilePanel() {
  const { usageProfile, usageProfileLoading: loading } = useDashboardData()
  const { pct, date, deltaPct } = useFormatters()
  const [latest, previous] = usageProfile?.global ?? []

  if (loading && !latest) return <PanelSkeleton height={160} />

  const useCases = latest
    ? USE_CASE_ORDER.filter((k) => latest.use_case[k] != null).map((k) => ({
        key: k,
        share: latest.use_case[k] / 100,
        delta: ppChange(latest.use_case[k], previous?.use_case[k]),
      }))
    : []
  // "none"/"other" aren't things people make; leave them out of the ranking.
  const artifacts = latest ? rankShares(latest.artifacts, previous?.artifacts, ['none', 'other'], ARTIFACT_COUNT) : []
  const modes = latest
    ? rankShares(latest.collaboration, previous?.collaboration, ['bucket_automation', 'bucket_augmentation', 'none'])
    : []
  const maxArtifact = Math.max(1e-9, ...artifacts.map((r) => r.share))
  const maxMode = Math.max(1e-9, ...modes.map((r) => r.share))

  return (
    <div className="min-w-[380px] flex-1 rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4">
      <div className="mb-1 font-sans text-[13px] font-semibold text-[var(--pulse-text)]">What Claude is used for</div>
      {latest && (
        <div className="mb-3 font-mono text-[10.5px] text-[var(--pulse-faint)]">
          Claude.ai usage only, not AI adoption broadly · Economic Index {date(latest.period.start)}..
          {date(latest.period.end)} · change vs previous month · static between quarterly releases
        </div>
      )}

      {!latest ? (
        <div className="flex h-[160px] items-center justify-center font-sans text-[13px] text-[var(--pulse-faint)]">
          No usage profile yet.
        </div>
      ) : (
        <>
          <div className="mb-1 flex h-4 overflow-hidden rounded">
            {useCases.map((u) => (
              <span key={u.key} style={{ width: `${u.share * 100}%`, background: USE_CASE_COLOR[u.key] }} />
            ))}
          </div>
          <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1">
            {useCases.map((u) => (
              <span key={u.key} className="flex items-center gap-1.5 font-mono text-[10.5px] text-[var(--pulse-muted)]">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: USE_CASE_COLOR[u.key] }} aria-hidden />
                {u.key} <span className="text-[var(--pulse-text)]">{pct(u.share, 1)}</span>
                <span style={{ color: deltaColor(u.delta) }}>{deltaPct(u.delta)}</span>
              </span>
            ))}
          </div>

          <div className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wide text-[var(--pulse-faint)]">What it produces</div>
          <BarRows rows={artifacts} max={maxArtifact} />

          <div className="mb-1.5 mt-4 font-mono text-[10.5px] uppercase tracking-wide text-[var(--pulse-faint)]">How people work with it</div>
          <BarRows rows={modes} max={maxMode} />
        </>
      )}
    </div>
  )
}

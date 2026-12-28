import type { ReactNode } from 'react'
import { calm } from './colors'

export const PANEL = 'rounded-lg border border-[var(--pulse-border)] bg-[var(--pulse-panel)] p-4'
export const NOTE = 'text-xs leading-relaxed text-[#838993]'

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md bg-[var(--pulse-panel2)] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="cursor-pointer rounded px-3 py-1 text-[13px] text-[var(--pulse-muted)] aria-pressed:bg-[var(--pulse-bg)] aria-pressed:text-[var(--pulse-text)]"
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Swatch({ color }: { color?: string }) {
  return (
    <i
      aria-hidden
      className="mr-2 inline-block size-2.5 shrink-0 rounded-[3px] border"
      style={{ background: color ?? 'transparent', borderColor: color ?? '#838993' }}
    />
  )
}

/** Ninety days at a glance. Missing days break the line. */
export function MiniLine({ values, color, width = 90 }: { values: (number | null)[]; color: string; width?: number }) {
  const height = 22
  const max = Math.max(...values.map((v) => v ?? 0)) || 1
  let pen = 'M'
  const path = values
    .map((v, i) => {
      if (v === null) {
        pen = 'M'
        return ''
      }
      const point = `${pen}${((i / Math.max(1, values.length - 1)) * width).toFixed(1)},${(height - 2 - (Math.max(0, v) / max) * (height - 4)).toFixed(1)}`
      pen = 'L'
      return point
    })
    .join('')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="inline-block">
      <path d={path} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function Bar({ label, share, color, text, mark }: { label: string; share: number; color: string; text: string; mark?: number }) {
  return (
    <div className="my-2 grid grid-cols-[minmax(90px,150px)_1fr_64px] items-center gap-2.5 text-[13px]">
      <span>{label}</span>
      <div className="relative h-3.5">
        <i
          className="absolute inset-y-0 left-0 rounded-r"
          style={{ width: `${share * 100}%`, background: color, transition: calm() ? undefined : 'width .4s' }}
        />
        {mark !== undefined && <i className="absolute -inset-y-[3px] w-0.5 bg-[var(--pulse-text)]" style={{ left: `${mark * 100}%` }} />}
      </div>
      <span className="text-right font-mono text-xs">{text}</span>
    </div>
  )
}

export function Stats({ items }: { items: { label: string; value: string | null; tone?: number | null }[] }) {
  return (
    <dl className="mt-3.5 mb-6 flex flex-wrap gap-x-9 gap-y-3">
      {items
        .filter((i) => i.value !== null)
        .map((i) => (
          <div key={i.label} className="flex flex-col-reverse">
            <dt className="text-xs text-[#838993]">{i.label}</dt>
            <dd
              className="text-[22px] font-semibold leading-tight"
              style={{ color: i.tone ? (i.tone > 0 ? 'var(--pulse-up)' : 'var(--pulse-down)') : undefined }}
            >
              {i.value}
            </dd>
          </div>
        ))}
    </dl>
  )
}

export function Panel({ title, note, children, className = '' }: { title: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${PANEL} min-w-0 ${className}`}>
      <h2 className="text-sm font-semibold">{title}</h2>
      {note && <p className={`mt-0.5 ${NOTE}`}>{note}</p>}
      {children}
    </section>
  )
}

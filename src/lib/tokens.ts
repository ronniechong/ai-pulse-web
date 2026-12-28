// Design tokens ported verbatim from the chosen Claude Design canvas
// (AI Pulse Dashboard.dc.html, Component.COL) — single source of truth for
// both the Tailwind theme (src/index.css) and the charts
// (src/explore/chart.ts). The design is dark-only, no light variant was
// authored, so this app renders dark-only by design, not by omission.
const COL = {
  bg: 'oklch(16% 0.012 255)',
  panel: 'oklch(20% 0.013 255)',
  panel2: 'oklch(25% 0.014 255)',
  border: 'oklch(32% 0.015 255)',
  text: 'oklch(94% 0.004 255)',
  muted: 'oklch(68% 0.01 255)',
  faint: 'oklch(50% 0.012 255)',
  accent: 'oklch(68% 0.16 248)',
  accentSoft: 'oklch(68% 0.16 248 / 0.16)',
  up: 'oklch(70% 0.16 148)',
  down: 'oklch(64% 0.20 25)',
  amber: 'oklch(76% 0.14 80)',
  amberSoft: 'oklch(76% 0.14 80 / 0.14)',
} as const

export const FONT_SANS = "'Space Grotesk Variable', -apple-system, Helvetica, Arial, sans-serif"

/** Resolves any CSS color (including oklch()) to a plain rgb()/rgba()
 * string via a canvas pixel readback. Needed because zrender (ECharts'
 * renderer) has its own color parser that doesn't understand oklch() —
 * passing it directly works for a flat fill (the string reaches canvas as
 * a raw fillStyle, which browsers do parse) but breaks anything that needs
 * zrender to *compute* a variant of the color, e.g. the default hover/
 * emphasis highlight, which comes out black or invisible. getComputedStyle
 * isn't reliable for this: modern Chrome echoes wide-gamut colors back in
 * their original notation (still oklch(), just re-serialized) instead of
 * converting to rgb() — a canvas 2D context always resolves fillStyle to
 * concrete 8-bit sRGB bytes on readback, which is what we actually need.
 * Chart option colors should always go through this; DOM/Tailwind styles
 * shouldn't, since the browser already parses oklch() natively there. */
function toRgb(cssColor: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = cssColor
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`
}

/** COL, pre-resolved to rgb()/rgba() — use this (never COL directly) inside
 * ECharts option objects. See toRgb() for why. */
export const CHART_COL = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, toRgb(v)])) as typeof COL

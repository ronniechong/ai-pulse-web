// Colours and motion preferences. Kept apart from chart.ts so pages that only
// draw bars and small lines don't load the chart library.
/** Colour-blind-checked against the panel background. Order matters. */
export const SLOTS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767']
export const GREY = '#8b93a0'
export const OPEN_COLOR = SLOTS[0]
export const CLOSED_COLOR = SLOTS[3]
const PROVIDER_SLOT: Record<string, number> = {
  deepseek: 0, anthropic: 1, openai: 2, google: 3, meta: 4, 'z-ai': 5, 'x-ai': 6, tencent: 7,
}
/** Fixed for the providers people look for most; the rest are grey and always
 * labelled. */
export const providerColor = (id: string | undefined): string => SLOTS[PROVIDER_SLOT[id ?? '']] ?? GREY
/** For a page about one provider, where grey would look disabled. */
export const accentColor = (id: string | undefined): string => (providerColor(id) === GREY ? SLOTS[0] : providerColor(id))

export const calm = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
export const isTouch = (): boolean => window.matchMedia?.('(pointer: coarse)').matches ?? false

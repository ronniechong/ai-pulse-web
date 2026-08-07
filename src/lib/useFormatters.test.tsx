import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { IntlProvider } from 'react-intl'
import { useFormatters } from './useFormatters'

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <IntlProvider locale="en-US" defaultLocale="en">
      {children}
    </IntlProvider>
  )
}

function setup() {
  return renderHook(() => useFormatters(), { wrapper }).result.current
}

describe('useFormatters', () => {
  it('pct formats a fraction as a percentage with the given digit count', () => {
    expect(setup().pct(0.117, 1)).toBe('11.7%')
    expect(setup().pct(0.117, 0)).toBe('12%')
  })

  it('deltaPct shows a signed percentage-point figure, or an em dash for null/zero', () => {
    const { deltaPct } = setup()
    expect(deltaPct(0.084)).toBe('+8.4%pp')
    expect(deltaPct(-0.084)).toBe('-8.4%pp')
    expect(deltaPct(0)).toBe('—')
    expect(deltaPct(null)).toBe('—')
    expect(deltaPct(undefined)).toBe('—')
  })

  it('relativePct signs the value but omits the "pp" suffix', () => {
    expect(setup().relativePct(0.05)).toBe('+5.0%')
    expect(setup().relativePct(null)).toBe('—')
  })

  it('deltaRank shows a signed integer, or an em dash for null/zero', () => {
    const { deltaRank } = setup()
    expect(deltaRank(5)).toBe('+5')
    expect(deltaRank(-5)).toBe('-5')
    expect(deltaRank(0)).toBe('—')
    expect(deltaRank(null)).toBe('—')
  })

  it('compact abbreviates large numbers', () => {
    expect(setup().compact(1_500_000)).toMatch(/1\.5M/)
  })

  it('wholeNumber applies locale grouping with no decimals', () => {
    expect(setup().wholeNumber(1234567)).toBe('1,234,567')
  })

  it('currency formats as USD with 2 decimal digits by default', () => {
    expect(setup().currency(0.07)).toBe('$0.07')
  })

  it('seconds converts milliseconds to a seconds-suffixed string', () => {
    expect(setup().seconds(4300)).toBe('4.3s')
  })

  it('decimalDelta signs the value, or an em dash for null/zero', () => {
    const { decimalDelta } = setup()
    expect(decimalDelta(2.2)).toBe('+2.20')
    expect(decimalDelta(0)).toBe('—')
    expect(decimalDelta(undefined)).toBe('—')
  })

  it('date formats an ISO string in UTC', () => {
    expect(setup().date('2026-08-06T23:00:00Z')).toBe('Aug 6, 2026')
  })
})

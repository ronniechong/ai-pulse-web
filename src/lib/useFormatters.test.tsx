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
  it('date formats an ISO string in UTC', () => {
    expect(setup().date('2026-08-06T23:00:00Z')).toBe('Aug 6, 2026')
  })
})

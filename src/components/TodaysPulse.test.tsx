import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { IntlProvider } from 'react-intl'
import { TodaysPulse } from './TodaysPulse'
import * as DashboardDataContext from '@/lib/DashboardDataContext'
import type { CommentaryData, FactsData, RankingsData } from '@/lib/types'

vi.mock('@/lib/DashboardDataContext', async () => {
  const actual = await vi.importActual<typeof DashboardDataContext>('@/lib/DashboardDataContext')
  return { ...actual, useDashboardData: vi.fn() }
})

const mockUseDashboardData = vi.mocked(DashboardDataContext.useDashboardData)

function renderWithIntl() {
  return render(
    <IntlProvider locale="en-US" defaultLocale="en">
      <TodaysPulse />
    </IntlProvider>,
  )
}

function baseState(overrides: Partial<ReturnType<typeof DashboardDataContext.useDashboardData>> = {}) {
  return {
    manifest: null,
    rankings: null,
    rankingsLoading: false,
    rankingsHistory: null,
    rankingsHistoryLoading: false,
    rankingsDailyTotals: null,
    rankingsDailyTotalsLoading: false,
    apps: null,
    appsLoading: false,
    hfTrending: null,
    hfTrendingLoading: false,
    models: null,
    modelsLoading: false,
    packageDownloads: null,
    packageDownloadsLoading: false,
    usageProfile: null,
    usageProfileLoading: false,
    sdkGeo: null,
    sdkGeoLoading: false,
    sdkGeoTrend: null,
    sdkGeoTrendLoading: false,
    geoAdoption: null,
    geoAdoptionLoading: false,
    geoRegions: null,
    geoRegionsLoading: false,
    occupations: null,
    occupationsLoading: false,
    facts: null,
    factsLoading: false,
    commentary: null,
    commentaryLoading: false,
    aiTransparency: null,
    aiTransparencyLoading: false,
    error: null,
    ...overrides,
  }
}

const rankings: RankingsData = {
  generated_at: '2026-08-06T00:00:00Z',
  date: '2026-08-06',
  source: 'openrouter',
  models: [
    { rank: 1, model: 'deepseek/deepseek-v4-flash-20260731', total_tokens: 100, token_share: 0.117 },
    { rank: 2, model: 'other', total_tokens: 50, token_share: 0.05 },
  ],
}

const commentary: CommentaryData = {
  headline: 'DeepSeek hits 11.7%',
  summary: "DeepSeek's newest flash model just claimed an all-time record.",
  highlights: ['deepseek hits 11.7%'],
  tone: 'big_day',
}

const facts: FactsData = {
  date: '2026-08-06',
  generated_at: '2026-08-06T00:00:00Z',
  rankings: {
    movers: [],
    new_entrants: [],
    dropouts: [],
    records: [],
    provider_share: [],
    concentration: { hhi_today: 0.1, hhi_delta_30d: 0 },
  },
}

describe('TodaysPulse', () => {
  it('renders a loading skeleton when commentary or rankings are not yet available', () => {
    mockUseDashboardData.mockReturnValue(baseState())
    const { container } = renderWithIntl()
    expect(container.querySelector('.animate-pulse')).not.toBeNull()
  })

  it('renders the BIG DAY tone badge, headline, and summary once commentary and rankings load', () => {
    mockUseDashboardData.mockReturnValue(baseState({ rankings, commentary, facts }))
    renderWithIntl()
    expect(screen.getByText('BIG DAY')).toBeInTheDocument()
    expect(screen.getByText('DeepSeek hits 11.7%')).toBeInTheDocument()
    expect(screen.getByText(/all-time record/)).toBeInTheDocument()
  })

  it('renders the QUIET tone badge for a quiet day', () => {
    mockUseDashboardData.mockReturnValue(baseState({ rankings, commentary: { ...commentary, tone: 'quiet' }, facts }))
    renderWithIntl()
    expect(screen.getByText('QUIET')).toBeInTheDocument()
  })

  it('shows the "no standout signals" message when facts has no mover, entrant, or record', () => {
    mockUseDashboardData.mockReturnValue(baseState({ rankings, commentary, facts }))
    renderWithIntl()
    expect(screen.getByText(/No standout signals today/)).toBeInTheDocument()
  })

  it('excludes the "other" aggregate row from the hero strip', () => {
    mockUseDashboardData.mockReturnValue(baseState({ rankings, commentary, facts }))
    renderWithIntl()
    expect(screen.queryByText('Other')).not.toBeInTheDocument()
  })
})

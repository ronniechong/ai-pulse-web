import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IntlProvider } from 'react-intl'
import { MemoryRouter } from 'react-router-dom'
import { ArchivePage } from './ArchivePage'
import type { CommentaryArchiveData, CommentaryArchiveEntry } from '@/lib/types'

function entry(date: string, overrides: Partial<CommentaryArchiveEntry> = {}): CommentaryArchiveEntry {
  return {
    date,
    headline: `Headline for ${date}`,
    summary: `Summary for ${date}`,
    highlights: [`Highlight for ${date}`],
    tone: 'notable',
    source: null,
    ...overrides,
  }
}

function mockFetchOnce(data: CommentaryArchiveData) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(data) } as Response),
  )
}

function renderPage() {
  return render(
    <IntlProvider locale="en-US" defaultLocale="en">
      <MemoryRouter>
        <ArchivePage />
      </MemoryRouter>
    </IntlProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ArchivePage', () => {
  it('renders an error state when the fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 } as Response))
    renderPage()
    expect(await screen.findByText(/Couldn't load the archive/)).toBeInTheDocument()
  })

  it('renders an empty state when there are no archived days', async () => {
    mockFetchOnce({ generated_at: '2026-08-07T00:00:00Z', entries: [] })
    renderPage()
    expect(await screen.findByText('No archived days yet.')).toBeInTheDocument()
  })

  it('renders each entry\'s headline, summary, and highlights', async () => {
    mockFetchOnce({
      generated_at: '2026-08-07T00:00:00Z',
      entries: [entry('2026-08-06'), entry('2026-08-05')],
    })
    renderPage()
    expect(await screen.findByText('Headline for 2026-08-06')).toBeInTheDocument()
    expect(screen.getByText('Summary for 2026-08-06')).toBeInTheDocument()
    expect(screen.getByText('Highlight for 2026-08-06')).toBeInTheDocument()
    expect(screen.getByText('Headline for 2026-08-05')).toBeInTheDocument()
  })

  it('shows a tone badge for every entry, and a source badge only when source is known', async () => {
    mockFetchOnce({
      generated_at: '2026-08-07T00:00:00Z',
      entries: [
        entry('2026-08-06', { tone: 'big_day', source: 'llm' }),
        entry('2026-08-05', { tone: 'quiet', source: null }),
      ],
    })
    renderPage()
    await screen.findByText('Headline for 2026-08-06')

    expect(screen.getByText('BIG DAY')).toBeInTheDocument()
    expect(screen.getByText('QUIET')).toBeInTheDocument()
    expect(screen.getByText('LLM-narrated')).toBeInTheDocument()
    // The quiet/no-source entry must not render any source badge at all.
    expect(screen.queryByText('Template fallback')).not.toBeInTheDocument()
  })

  it('paginates 10 entries per page and lets you navigate between pages', async () => {
    const entries = Array.from({ length: 23 }, (_, i) =>
      entry(`2026-08-${String(23 - i).padStart(2, '0')}`),
    )
    mockFetchOnce({ generated_at: '2026-08-23T00:00:00Z', entries })
    renderPage()

    await screen.findByText('Headline for 2026-08-23')
    expect(screen.getAllByText(/^Headline for /)).toHaveLength(10)
    expect(screen.queryByText('Headline for 2026-08-13')).not.toBeInTheDocument()

    const user = userEvent.setup()
    const pageNav = screen.getByRole('button', { name: '2' })
    await user.click(pageNav)

    await waitFor(() => expect(screen.getByText('Headline for 2026-08-13')).toBeInTheDocument())
    expect(screen.getAllByText(/^Headline for /)).toHaveLength(10)
    expect(screen.queryByText('Headline for 2026-08-23')).not.toBeInTheDocument()

    // Third (partial) page has the remaining 3 entries.
    await user.click(screen.getByRole('button', { name: '3' }))
    await waitFor(() => expect(screen.getAllByText(/^Headline for /)).toHaveLength(3))
  })

  it('does not render pagination controls when everything fits on one page', async () => {
    mockFetchOnce({ generated_at: '2026-08-07T00:00:00Z', entries: [entry('2026-08-06')] })
    renderPage()
    await screen.findByText('Headline for 2026-08-06')
    expect(screen.queryByRole('button', { name: '1' })).not.toBeInTheDocument()
  })

  it('links back to the dashboard', async () => {
    mockFetchOnce({ generated_at: '2026-08-07T00:00:00Z', entries: [] })
    renderPage()
    await screen.findByText('No archived days yet.')
    const backLink = screen.getByRole('link', { name: /BACK TO DASHBOARD/ })
    expect(backLink).toHaveAttribute('href', '/')
  })
})

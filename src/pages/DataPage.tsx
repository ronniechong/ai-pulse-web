// Frame for Explore and the detail pages: header, loaded data, footer.
import { Suspense, useEffect } from 'react'
import { Link, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { PanelSkeleton } from '@/components/PanelSkeleton'
import { SectionErrorBoundary } from '@/components/SectionErrorBoundary'
import { SiteNav } from '@/components/SiteNav'
import { fmtDate } from '@/explore/format'
import { dayIso } from '@/explore/series'
import { useStore, type Store } from '@/explore/store'
import { DataFooter } from './DataFooter'

const Loading = () => <PanelSkeleton height={520} />

export function DataPage() {
  const { store, error, retry } = useStore()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col bg-[var(--pulse-bg)] font-sans text-sm text-[var(--pulse-text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--pulse-border)] bg-[var(--pulse-bg)]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-base font-bold">
            <i className="size-2 rounded-full bg-[var(--pulse-accent)]" />
            AI Pulse
          </Link>
          <SiteNav />
          <span className="hidden font-mono text-[11.5px] text-[var(--pulse-muted)] sm:inline">
            {store && `Rankings to ${fmtDate(dayIso(store.last))}`}
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6">
        {error ? (
          <p role="alert" className="text-[var(--pulse-muted)]">
            The data couldn’t be loaded.{' '}
            <button type="button" onClick={retry} className="cursor-pointer text-[var(--pulse-accent)] underline">Try again</button>
          </p>
        ) : store ? (
          <SectionErrorBoundary key={pathname} label="This page">
            <Suspense fallback={<Loading />}>
              <Outlet context={store} />
            </Suspense>
          </SectionErrorBoundary>
        ) : (
          <Loading />
        )}
      </main>
      <DataFooter />
    </div>
  )
}

export const useLoadedStore = (): Store => useOutletContext<Store>()

export function useTitle(title: string) {
  useEffect(() => {
    const before = document.title
    document.title = `${title} · AI Pulse`
    return () => {
      document.title = before
    }
  }, [title])
}

export function NotFound({ what }: { what: string }) {
  return (
    <p className="text-[var(--pulse-muted)]">
      There’s no {what} with that name here. <Link to="/explore" className="text-[var(--pulse-accent)] underline">Go to Explore</Link>
    </p>
  )
}

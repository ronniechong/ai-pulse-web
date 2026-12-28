// Loads the shared data for Today, Explore and the detail pages.
import { Suspense, useEffect } from 'react'
import { Link, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { PanelSkeleton } from '@/components/PanelSkeleton'
import { SectionErrorBoundary } from '@/components/SectionErrorBoundary'
import { useStore, type Store } from '@/explore/store'

const Loading = () => <PanelSkeleton height={520} />

export function DataPage() {
  const { store, error, retry } = useStore(useOutletContext<string | null>())
  const { pathname } = useLocation()
  if (store) {
    // The day is in the key so a page left open overnight starts afresh.
    return (
      <SectionErrorBoundary key={`${pathname} ${store.last}`} label="This page">
        <Suspense fallback={<Loading />}>
          <Outlet context={store} />
        </Suspense>
      </SectionErrorBoundary>
    )
  }
  if (!error) return <Loading />
  return (
    <p role="alert" className="text-[var(--pulse-muted)]">
      The data couldn’t be loaded.{' '}
      <button type="button" onClick={retry} className="cursor-pointer text-[var(--pulse-accent)] underline">Try again</button>
    </p>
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

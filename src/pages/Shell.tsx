// Frame shared by every page: one header, one footer.
import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Header } from '@/components/Header'
import { PanelSkeleton } from '@/components/PanelSkeleton'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useManifest } from '@/lib/useManifest'
import { DataFooter } from './DataFooter'

export function Shell() {
  const manifest = useManifest()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-screen flex-col bg-[var(--pulse-bg)] font-sans text-sm text-[var(--pulse-text)]">
        <Header manifest={manifest} />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6">
          <Suspense fallback={<PanelSkeleton height={520} />}>
            <Outlet context={manifest?.data_version ?? null} />
          </Suspense>
        </main>
        <DataFooter />
      </div>
    </TooltipProvider>
  )
}

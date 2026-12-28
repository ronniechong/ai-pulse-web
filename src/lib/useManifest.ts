import { useEffect, useState } from 'react'
import { MANIFEST_URL, POLL_INTERVAL_MS, fetchJson } from './api'
import type { ManifestData } from './types'

/** The published manifest, rechecked while the page is open and whenever the
 * tab comes back into view. Undefined while loading, null if it never loaded. */
export function useManifest(): ManifestData | null | undefined {
  const [manifest, setManifest] = useState<ManifestData | null>()
  useEffect(() => {
    let cancelled = false
    const refresh = () =>
      fetchJson<ManifestData>(MANIFEST_URL).then(
        (next) => !cancelled && setManifest((now) => (now?.data_version === next.data_version && now.generated_at === next.generated_at ? now : next)),
        () => !cancelled && setManifest((now) => now ?? null),
      )
    void refresh()
    const interval = setInterval(refresh, POLL_INTERVAL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return manifest
}

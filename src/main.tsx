import { StrictMode, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import { Shell } from './pages/Shell.tsx'

// Each page loads its own code when first opened.
const TodayPage = lazy(() => import('./pages/TodayPage.tsx'))
const ArchivePage = lazy(() => import('./pages/ArchivePage.tsx').then((m) => ({ default: m.ArchivePage })))
const DataPage = lazy(() => import('./pages/DataPage.tsx').then((m) => ({ default: m.DataPage })))
const ExplorePage = lazy(() => import('./pages/ExplorePage.tsx'))
const ProviderPage = lazy(() => import('./pages/ProviderPage.tsx'))
const ModelPage = lazy(() => import('./pages/ModelPage.tsx'))
const CountryPage = lazy(() => import('./pages/CountryPage.tsx'))

const locale = navigator.language || 'en'

// HashRouter, not BrowserRouter: this is a static SPA on GitHub Pages with
// no server-side rewrite rule, so a deep-link refresh on a browser-history
// route (e.g. /ai-pulse-web/archive) would 404. Hash-based routes
// (/ai-pulse-web/#/archive) always resolve to index.html since the hash
// never reaches the server.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <IntlProvider locale={locale} defaultLocale="en">
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/archive" element={<ArchivePage />} />
            <Route element={<DataPage />}>
              <Route path="/" element={<TodayPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/provider/:id" element={<ProviderPage />} />
              {/* Model ids contain a slash. */}
              <Route path="/model/*" element={<ModelPage />} />
              <Route path="/country/:id" element={<CountryPage />} />
            </Route>
          </Route>
        </Routes>
      </HashRouter>
    </IntlProvider>
  </StrictMode>,
)

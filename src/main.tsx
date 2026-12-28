import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ArchivePage } from './pages/ArchivePage.tsx'

// Kept out of the main bundle: these carry their own charts and data.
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
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/archive" element={<ArchivePage />} />
            <Route element={<DataPage />}>
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/provider/:id" element={<ProviderPage />} />
              {/* Model ids contain a slash. */}
              <Route path="/model/*" element={<ModelPage />} />
              <Route path="/country/:id" element={<CountryPage />} />
            </Route>
          </Routes>
        </Suspense>
      </HashRouter>
    </IntlProvider>
  </StrictMode>,
)

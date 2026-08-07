import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ArchivePage } from './pages/ArchivePage.tsx'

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
          <Route path="/" element={<App />} />
          <Route path="/archive" element={<ArchivePage />} />
        </Routes>
      </HashRouter>
    </IntlProvider>
  </StrictMode>,
)

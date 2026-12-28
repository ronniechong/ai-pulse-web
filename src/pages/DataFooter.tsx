import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} className="text-[var(--pulse-accent)] underline underline-offset-2">{children}</a>
)
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/'

/** Credits required by the data licences, and what the numbers can't show. */
export function DataFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1200px] border-t border-[var(--pulse-border)] px-4 pt-6 pb-10 text-[13px] text-[var(--pulse-muted)] sm:px-6">
      <p className="mb-5 rounded-lg border border-[var(--pulse-amber)]/35 bg-[var(--pulse-amber-soft)] px-4 py-3">
        <b className="text-[var(--pulse-text)]">Experimental portfolio project, not a source of truth.</b> Please don’t cite it for
        research, investment or reporting decisions.
      </p>
      <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        <div>
          <h2 className="mb-1.5 font-semibold text-[var(--pulse-text)]">Sources and licences</h2>
          <ul className="list-disc space-y-1 pl-4">
            <li><A href="https://openrouter.ai/rankings">OpenRouter</A>: model and app rankings, model catalog, prices</li>
            <li><A href="https://vercel.com/ai-gateway/leaderboards">Vercel</A>: AI Gateway Leaderboard Data, share of tokens and spend. © 2026 Vercel, <A href={CC_BY}>CC BY 4.0</A></li>
            <li><A href="https://epoch.ai/data/polling">Epoch AI, in collaboration with Ipsos</A>: polling on AI usage. <A href={CC_BY}>CC BY 4.0</A></li>
            <li><A href="https://artificialanalysis.ai">Artificial Analysis</A>: quality and coding scores, via the OpenRouter catalog</li>
            <li><A href="https://www.anthropic.com/economic-index">Anthropic Economic Index</A>: Claude use by country, occupation and purpose. © Anthropic, CC BY</li>
            <li><A href="https://www.npmjs.com">npm</A> and <A href="https://pypistats.org">PyPI Stats</A>: daily SDK downloads</li>
            <li><A href="https://clickpy.clickhouse.com">ClickPy</A>: Python SDK downloads by country and region</li>
            <li><A href="https://www.naturalearthdata.com">Natural Earth</A>: map boundaries</li>
          </ul>
        </div>
        <div>
          <h2 className="mb-1.5 font-semibold text-[var(--pulse-text)]">How to read the numbers</h2>
          <ul className="list-disc space-y-1 pl-4">
            <li>OpenRouter and Vercel are two platforms, not the whole AI market. Both lean towards developers using APIs, and miss people using ChatGPT, Gemini or Claude directly.</li>
            <li>Tokens measure volume. Cheap models can process huge volumes while earning little, so compare tokens with spend. Providers also count tokens differently.</li>
            <li>We only see the daily top 50 models. A gap means outside the top 50, not zero use.</li>
            <li>Prices are list prices, blended at three input tokens to one output token. Vercel estimates spend from list prices too.</li>
            <li>The poll covers US adults, who could pick several services. DeepSeek wasn’t an answer option.</li>
            <li>Claude figures describe Claude only, not AI use in general.</li>
            <li>Downloads count installs, including automated ones, not use.</li>
          </ul>
          <details className="mt-3" id="how-its-written">
            <summary className="cursor-pointer font-semibold text-[var(--pulse-text)]">How the daily story is written</summary>
            <p className="mt-1.5">
              Fixed rules compare each day’s numbers and pick the stories. An AI model (Claude Haiku) puts them into words. Every name
              and number it writes is checked against the data before publishing. If a check fails it tries once more, then a plain
              template is used instead.
            </p>
          </details>
        </div>
      </div>
      <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1">
        <Link to="/archive" data-goatcounter-click="footer-commentary-archive" className="text-[var(--pulse-accent)] underline underline-offset-2">Commentary archive</Link>
        <A href="https://github.com/ronniechong/ai-pulse-data">GitHub: ai-pulse-data</A>
      </p>
    </footer>
  )
}

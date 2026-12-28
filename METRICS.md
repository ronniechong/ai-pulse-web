# Metrics

Every panel on the dashboard, what it's actually measuring, where the number
comes from, and what it does and doesn't tell you. Field names refer to
`src/lib/types.ts`, which mirrors the real JSON published by `ai-pulse-data`
(the repo is the data contract — this file documents it, it doesn't redefine
it).

## Rankings leaderboard + sparklines

**Definition:** OpenRouter's top-50 models by total token volume routed
through the platform, plus an aggregate `"other"` row for everything outside
the top 50. Sparklines plot each model's token-share trend over its recent
history.

**Source:** `rankings.json` (`RankingsData.models[]`, fields `rank`,
`model`, `total_tokens`, `token_share`) for the current day; sparklines read
`rankings-history.json` (`RankingsHistoryData.rows[]`).

**Grain:** One row per model per day. No visibility below rank 50.

**Caveats:** Token counts come from each provider's own tokenizer — not
directly comparable model-to-model. OpenRouter is one (large) routing
platform, not the whole AI market — selection bias toward API developers,
not end consumers.

## Provider share (treemap) + concentration (HHI)

**Definition:** Same day's token volume grouped by provider (`anthropic`,
`openai`, etc.) instead of by model. The HHI chip is the
Herfindahl-Hirschman Index — `Σ(provider_share²)` — a standard market
concentration measure; higher means fewer providers dominate.

**Source:** `facts.json` → `FactsData.rankings.provider_share[]` (treemap)
and `FactsData.rankings.concentration` → `{hhi_today, hhi_delta_30d}`.

**Grain:** One row per provider per day; HHI is a single daily scalar plus a
30-day-ago comparison.

**Caveats:** The `"other"` aggregate bucket (~40+ small/unmapped providers)
is excluded from both the treemap's leaderboard framing and the HHI
calculation — including it as a single entity would misrepresent it as one
concentrated actor when it's actually the long tail. Provider identity comes
from a hand-maintained mapping table (`providers.py` in `ai-pulse-data`);
unmapped prefixes fail open (raw prefix shown, logged for manual curation),
so a brand-new provider may briefly appear under its raw slug.

**Momentum:** a Δ1d/Δ7d/Δ30d toggle switches which of
`provider_share[].delta_1d/7d/30d` (already computed, previously unused)
appears in the tooltip, color-coded (green positive, red negative). Not a
tile-level encoding — tiles are already tight on room for name + share%,
and small tiles hide their label entirely, so both the delta figure and
its color live only in the tooltip regardless of tile size.

## Rankings over time (racing bar)

**Definition:** Top 8 models by token share, animated across every day of
available history.

**Source:** `rankings-history.json` (`RankingsHistoryData.rows[]`, fields
`date`, `model`, `rank`, `token_share`, `source`).

**Grain:** One row per model per day. History before the pipeline's live
start date (2026-07-15) is backfilled from OpenRouter's historical dataset
API back to its earliest available date (2025-01-01) — each row's `source`
field (`"backfill"` or `"pipeline"`) records which. No retro-generated
commentary exists for backfilled days.

**Caveats:** "New entrant" framing elsewhere on the dashboard means
"newly in the top 50," not "newly released" — OpenRouter's API has no
visibility below rank 50, so an older model re-entering the top 50 looks
identical to a genuinely new one.

## Most volatile rankings

**Definition:** Population standard deviation of a model's daily rank
across its full available history — how much it bounces around the
leaderboard over time, not just a recent 1d/7d/30d move. Top 8 by
stdev, each row also shows the actual min–max rank range it has spanned.

**Source:** Computed entirely client-side from `rankings-history.json`
(same file `RacingBar` already fetches in full — no new backend data or
pipeline step needed for this panel).

**Grain:** One score per model, computed over its entire history in the
rollup (2025-01-01 onward where backfilled).

**Caveats:** Requires 30+ tracked days of history to appear, so a
brand-new entrant swinging from #51 to #12 on day 2 doesn't dominate the
list on a couple of noisy data points — this intentionally favors
established models with a real track record of movement over noisy new
ones. The `"other"` aggregate row is excluded (not a real model).

## Usage by day of week

**Definition:** Average total daily token volume (summed across every
tracked model, including `"other"`) by day of week — is usage actually
lower on weekends, higher on weekdays?

**Source:** `rankings-totals-history.json` (`RankingsDailyTotalsData.rows[]`,
fields `date`, `total_tokens`, `source`). A new small rollup, not the same
file `rankings-history.json`/`RacingBar` use — that file only stores each
model's normalized `token_share` (relative within each day), which
mathematically cancels out any real change in the day's absolute volume
(weekday/weekend on token_share alone was flat, ~17-18% every day, no
real signal — confirming the normalized field genuinely can't answer
this question). `rankings-totals-history.json` instead sums the same raw
`total_tokens` the pipeline already fetches per-model each day (before it
gets divided down into `token_share`) — no new API calls, just kept
instead of discarded. Backfilled to 2025-01-01 the same way
`rankings-history.json` was, then extended daily from the same window
fetch `run_rankings_history_rollup` already makes.

**Grain:** One row per day (not per model) — stays tiny (~560 rows, tens
of KB) even over 18 months of history.

**Caveats:** This is a naive day-of-week average, **not detrended**
against the platform's own growth over the tracked window (total daily
volume grew roughly 180x from 2025-01-01 to today). Each weekday gets
~80 samples spread evenly across that whole window, which limits how much
growth alone can bias the result, but this is a documented simplification,
not a seasonally-adjusted figure. Checked against real data: weekdays
run +2% to +8% above the overall average, weekends run -13% to -16%
below — directionally consistent with this dashboard's existing
"OpenRouter selection bias toward API developers, not end consumers"
caveat.

## Price and quality vs usage (scatter)

**Definition:** One point per top-50 model today. Y = token share
(log scale). X = blended price per 1M tokens, `(3 × input + output) / 4`
(log scale), or the Artificial Analysis intelligence index. Colour =
open-weight flag.

**Source:** `rankings.json` joined to `models.json` on `canonical_slug`
(`:free` suffix stripped as fallback; see `lib/modelJoin.ts`).

**Grain:** Today's top 50. Daily.

**Caveats:** Prices are the model's standard OpenRouter listing; `:batch` and
`:tee` listings of the same model cost different amounts and aren't used.
Free (`:free`, $0) and variable-price router models can't sit
on a log axis and are counted in the note instead. Models without an
intelligence score are left out of the quality view and counted the same
way. Retired models still ranking on trailing traffic may have no catalog
entry and are counted as "not in today's catalog". Intelligence index ©
Artificial Analysis, shown with credit.

## Open vs closed share over time

**Definition:** Daily share of tokens by open-weight class: open, closed,
unclassified, and the "other" bucket outside the top 50.

**Source:** `rankings-history.json` classified with `models.json`'s
`is_open_weight`. Delisted releases are classified by their model family
(`google/gemini`) or, failing that, provider, only when every current
catalog model there agrees; mixed families stay unclassified.

**Grain:** Daily from 2025-01-01.

**Caveats:** Classification uses today's catalog for every date. The
inferred share over the whole period is shown in the panel note. The header
figure is open share of ranked (top-50, non-"other") tokens on the latest
day.

## Where & who — adoption / SDK-downloads toggle

**Definition:** Two different signals bucketed into the same 8 world
regions: Anthropic Economic Index usage-adoption index, or PyPI SDK download
counts (installs of `anthropic`/`openai`/`google-generativeai`/`ollama`/
`mistralai`).

**Source:** `geo-regions.json` (`GeoRegionsData.regions.adoption[]` /
`.regions.downloads[]`). Underlying per-country data: `geo-adoption.json`
(Economic Index, ISO alpha-3 codes) and `sdk-geo.json` (ClickPy/PyPI, ISO
alpha-2 codes) — cross-referenced through a hand-authored country→region
crosswalk (`regions.py` in `ai-pulse-data`).

**Grain:** 8 regions (North America, Europe, East Asia, South Asia, SE Asia,
Middle East, Latin America, Africa). Economic Index refreshes quarterly;
SDK downloads refresh daily (trailing window).

**Caveats:** PyPI install counts measure package installs, not inference
usage — CI/CD pipelines inflate this. Economic Index measures self-reported
Claude usage specifically, not AI usage generally. No Oceania/Pacific bucket
exists in this regional grouping — genuinely unclassifiable country codes
(e.g. `AUS`, `NZL`, regional aggregates like `EU`) are logged and skipped,
not force-mapped into a neighboring region.

## SDK downloads by region (trend chart)

**Definition:** Daily PyPI install counts per SDK package, summed into the
same 8 world regions as the adoption/SDK-downloads toggle above, plotted as
a line per region for one selected package at a time.

**Source:** `sdk-geo-trend.json` (`SdkGeoTrendData.series[]`). Derived from
the sdk-geo history rollup (monthly files under `data/history/sdk-geo/`,
not served to the client directly) via the same country→region crosswalk
(`regions.py`) used by `geo-regions.json`. The rollup was
backfilled once (2025-01-01 onward) and extended daily thereafter — days
before the backfill cutover reflect the one-time backfill, not a gap in
daily collection.

**Grain:** 8 regions × 5 packages × 1 row/day. Daily.

**Caveats:** Same "installs, not usage" caveat as the toggle above. The
package selector shows one package's 8 region-lines at a time (not all 40
at once) to stay readable — region colors are a validated categorical
palette (see `tokens.ts` `REGION_COL`) whose worst adjacent pair sits in
the CVD "floor" band, which is why the panel always pairs color with the
legend + tooltip, never color alone.

## Occupations split

**Definition:** Top 20 occupations by AI usage share, each split into
"automation" (AI doing the task) vs. "augmentation" (AI assisting a human
doing the task).

**Source:** `occupations.json` (`OccupationsData.occupations[]`, fields
`name`, `soc_code`, `usage_pct`, `automation_pct`, `augmentation_pct`).

**Grain:** One row per occupation (detailed SOC title, not coarse major
group), refreshed on the same quarterly cadence as the Economic Index
release it's drawn from.

**Caveats:** Same Claude-specific-usage caveat as the geo-adoption panel —
this is Anthropic Economic Index data, not a market-wide occupation study.

## Developer adoption (package downloads)

**Definition:** Trailing 7-day mean of daily downloads per package, one
line per package for a chosen ecosystem (npm or PyPI) and category
(provider SDKs, frameworks, MCP, runtimes).

**Source:** `package-downloads-history.json` (`rows[]` + `packages[]`
metadata). npm from api.npmjs.org (from 2025-01-01), PyPI from
pypistats.org without mirrors (last ~180 days only).

**Grain:** Package × day. Daily.

**Caveats:** Installs, not usage; CI/CD reinstalls inflate both
ecosystems. npm and PyPI counts aren't comparable (different clients and
caching), which is why the panel shows one ecosystem at a time. Categories
cap each view at ≤8 lines so the validated 8-slot palette never repeats.
Legend order and colour slot follow the latest value. Step changes can
reflect packaging changes upstream (e.g. a dependency dropping a package)
rather than adoption.

## What Claude is used for (usage profile)

**Definition:** Share of Claude.ai conversations by use case (work /
personal / coursework), by what the conversation produced (top 8 artifact
types, excluding "none" and "other"), and by interaction mode (directive,
task iteration, learning, feedback loop, validation). Each shows its change
vs the previous month in percentage points, rounded to 0.1pp (a change
that rounds to zero is shown neutral).

**Source:** `usage-profile.json` (`global[0]` latest, `global[1]`
previous), from the Anthropic Economic Index `category_name=overall`
metrics. Quarterly-manual ingest.

**Grain:** Monthly period, global.

**Caveats:** Claude.ai usage only, not AI adoption broadly. Artifact
shares are of all conversations, so the excluded "none" share means the
shown rows don't sum to 100%. Per-country splits are in the file but not
shown yet.

## Apps leaderboard + category tabs

**Definition:** Top apps by token volume or request count routed through
OpenRouter, taggable by category (`coding`, `creative`, `productivity`,
`entertainment`) and the `cli-agent` subcategory.

**Source:** `apps.json` (`AppsData.apps[]`, fields `rank`, `app_id`,
`app_name`, `total_tokens`, `total_requests`, `categories[]`).

**Grain:** One row per app per day, top 50.

**Caveats:** `categories` is empty for most apps (only ~35/50 on a typical
day) — untagged apps only ever appear under "All," which is expected
behavior, not missing data. App-level and model-level rankings can't be
cross-tabbed — OpenRouter's public API has no "which model does this app
route to" endpoint. `rank` in the raw data is
always OpenRouter's own tokens-based rank, shown in the tooltip as "Tokens
rank" regardless of which metric the Tokens/Requests toggle is currently
sorting by.

**Tokens-vs-requests divergence:** a Tokens/Requests
toggle re-sorts the list client-side by the selected metric (not
`apps.json`'s own tokens-based `rank`) — switching can meaningfully
reorder the leaderboard, since a high-request/low-token app is many small
interactions (a chat UI) and a low-request/high-token app is few huge jobs
(a batch or agent integration). The tooltip always shows an approximate
avg tokens/request figure (`total_tokens ÷ total_requests`) as the
concrete "intensity" number behind that distinction.

## Hugging Face trending

**Definition:** Currently-trending open-weight models on the Hugging Face
Hub.

**Source:** `hf-trending.json` (`HFTrendingData.models[]`, fields `rank`,
`id`, `author`, `downloads`, `downloads_all_time`, `likes`,
`trending_score`, `pipeline_tag`, `library_name`).

**Grain:** Snapshot of HF's own rolling trending window — not backfillable
(HF's API only exposes the current trending state, no historical trending
snapshots), so this panel's history starts from the pipeline's real day one.

**Caveats:** Downloads measure open-weights pulls, not inference usage — a
heavily-downloaded model may be rarely run, and a model served entirely via
API (never downloaded) won't appear here at all.

**Task/library filter:** a filter row (All + up to 4
task types) built dynamically from whichever `pipeline_tag` values
actually appear in today's top 50, most-frequent first — not a hardcoded
list, since HF's task taxonomy is open-ended (dozens of possible values)
unlike `apps.json`'s fixed OpenRouter category set. Each visible row also
shows its `pipeline_tag`/`library_name` (where HF reports them) as a small
caption under the model name. Complements the OpenRouter-centric panels
elsewhere on the dashboard, which are entirely chat/agent-model framed —
this surfaces the image/video/audio/embedding side of what's trending in
open weights.

## AI commentary (Today's Pulse)

**Definition:** A daily headline + summary narrating what changed, written
by an LLM from a pre-computed facts payload — never from raw data directly.

**Source:** `commentary.json` (`CommentaryData`: `headline`, `summary`,
`highlights[]`, `tone`). Generated from `facts.json`'s movers/entrants/
dropouts/records/provider-share numbers (`ai-pulse-data`'s `commentary.py`).

**Grain:** One commentary object per day.

**Caveats:** Every entity and number the LLM writes is validated against the
same facts payload before publishing; a mismatch triggers one retry, then a
deterministic template — so commentary is either LLM-written-and-verified or
template-only, never unverified. The `tone` badge (quiet / notable / big
day) is always rule-based on fact counts/magnitude, never the LLM's own
judgment.

## AI-engineering transparency (About page)

**Definition:** How the commentary pipeline actually behaved over a
trailing 30-day window — how often the LLM call produced usable output
vs. fell back to the deterministic template, how long a call takes, tone
distribution, spend (month-to-date and lifetime), and whether the repo's
own eval suite currently passes.

**Source:** `ai-transparency.json` (`AiTransparencyData`: `llm_reliability`
= `{attempts_checked, success_count, fallback_count, success_rate,
avg_latency_ms}`, `tone_distribution` = `{quiet, notable, big_day,
days_checked}`, `spend` = `{month_to_date_usd, lifetime_usd,
lifetime_calls, cost_per_generation_usd}`, `eval_suite` = `{total, passed,
failed}`). `llm_reliability` is computed from real Langfuse
`ai-pulse-commentary` traces (`ai-pulse-data`'s `ai_transparency.py`);
`tone_distribution` is tallied from local `commentary.json` history, not
Langfuse; `spend` extends `spend-ledger.json`'s existing per-month figures
with a lifetime sum and a derived cost-per-generation; `eval_suite` is a
live re-run of the repo's own `evals/fixtures` suite (`eval_runner.py`),
not a stored CI badge — it reflects whether *this exact running code*
still passes its own fixtures, not the state of the last GitHub Actions run.

**Grain:** One rolling snapshot, recomputed every pipeline run. `llm_reliability`
and `tone_distribution` cover the trailing `window_days` (30); `spend.lifetime_*`
and `eval_suite` are as-of-right-now figures, not windowed.

**Caveats:**
- `success_rate` is per **call attempt**, not per day — with
  `COMMENTARY_MAX_RETRIES = 1`, a single day can contribute up to two traces
  (an initial rejected attempt plus a retry), so this is "share of attempts
  that produced usable output," not "share of days the LLM was actually
  used." A day where the first attempt fails but the retry succeeds counts
  one fallback attempt and one success attempt, not one success day.
- `cost_per_generation_usd` divides lifetime spend by `lifetime_calls`,
  which (like the ledger it's built from) only counts **successful**
  generations — a day that fell back to the template contributed $0 and
  no call, so it doesn't dilute the average.
- `eval_suite` runs the same deterministic, mocked fixture suite CI runs
  (no LLM call) — a failure here would mean a real regression reached
  `main` despite CI, not a flaky/networked check.

## Explore and detail pages

**Definition:** `/explore` plots any metric for providers, models, countries,
regions or apps as a trend, scatter, table or map. `/provider/:id`,
`/model/:id` and `/country/:id` gather every metric for one of them.

**Source:** the compact files in `data/series/`, `current.json` and
`metrics.json`. Each metric's source and caveat on the page come from
`metrics.json`; labels, formats and axis types are in `src/explore/metrics.ts`.

**Grain:** Daily, ending on the latest ranking day. Vercel shares and SDK
downloads are trailing 7-day averages and need at least four days of data.

**Caveats:**
- A day outside the top 50 is a gap, not zero. The 7-day change is blank when
  either day is missing.
- Price is the list price at 3 input tokens to 1 output token. Price and
  quality history starts on 2026-12-23 and is drawn as steps.
- The scatter's date stops at the latest day both axes have data.
- Indexed trends start from the first day every selected line has data.
- "Best value line" joins the models no other scored model beats on both price
  and quality. "Closest alternatives" uses distance in price (log) and quality.
- Table shading and map colours show rank within the column, not size.
- App rankings have no published history, so apps have no trend view.

# Metrics

What each part of the site measures, where the number comes from, and what it
does and doesn't tell you. The JSON published by `ai-pulse-data` is the data
contract; per-metric sources and caveats come from its `metrics.json`.

## Who's ahead (Today)

**Definition:** The five largest providers by volume (share of tokens), money
(share of spend) and people (share of US adults who used them in the past week).

**Source:** `provider.gateway_token_share`, `provider.gateway_spend_share` and
`provider.token_share` in `data/series/`; poll figures from `current.json`.

**Grain:** Trailing 7-day averages; the poll is monthly at best.

**Caveats:** Volume and money both default to Vercel so they compare like with
like. Spend is estimated from list prices. The poll let people pick several
services, and DeepSeek wasn't an option.

## Today's story

**Definition:** A headline and short summary of the day's top story, with the
chart behind it.

**Source:** `commentary.json`, and `facts.json` → `stories[]`. Fixed rules rank
the stories; each names its metric, entities and dates (`evidence`), which is
what the chart draws. Without a story, it shows the three largest providers.

**Grain:** One per day.

**Caveats:** Every name and number an LLM writes is validated against the brief
it was given; a mismatch triggers one retry, then a template. The chart always
covers at least 30 days, even for a story about a new release.

## Four numbers (Today)

**Definition:** Tokens a day, the largest provider's share, the share on
open-weight models, and the average list price weighted by usage.

**Source:** `market.total_tokens`, `provider.token_share` and
`market.open_weight_share` series; `current.json` → `market.avg_list_price`.

**Grain:** Daily. Changes compare with the same weekday a week earlier.

**Caveats:** OpenRouter only. The price split covers ranked models with a known
price.

## The race (Today)

**Definition:** The top ten models or providers on each day, by share of tokens
or spend.

**Source:** `model.token_share`, `provider.token_share`,
`provider.gateway_spend_share` and `gateway_model.spend_share` series.

**Grain:** Daily. Movement between two days is interpolated. Provider spend is
a 7-day average; the rest are daily values.

**Caveats:** Tokens are OpenRouter since January 2025, spend is Vercel since
October 2025. Triangles mark the first time someone reaches the top three
within the chosen period.

## Worth knowing (Today)

**Definition:** Up to three cards: the day's next two stories, then how many
scored models are beaten on both price and quality, then the largest provider
move over 30 days.

**Source:** `facts.json` → `stories[]`, and the same series as Explore.

**Caveats:** The monthly move needs data on both days, so a provider outside
the top 50 on either is left out. Moves under 2 points are not shown.

## Provider scorecard (Today)

**Definition:** The eight providers with the highest share of tokens, spend or
people, ordered by tokens.

**Source:** As in Explore's provider table.

**Caveats:** Providers with only a poll figure are left out.

## How the AI writer is doing (Today)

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

## Occupations (Anthropic page)

**Definition:** Top 20 occupations by AI usage share, each split into
"automation" (AI doing the task) vs. "augmentation" (AI assisting a human
doing the task).

**Source:** `occupations.json` (`OccupationsData.occupations[]`, fields
`name`, `soc_code`, `usage_pct`, `automation_pct`, `augmentation_pct`).

**Grain:** One row per occupation (detailed SOC title, not coarse major
group), refreshed on the same quarterly cadence as the Economic Index
release it's drawn from.

**Caveats:** Claude use only: this is Anthropic Economic Index data, not a market-wide occupation study.

## What Claude is used for (Anthropic page)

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
shown rows don't sum to 100%. Per-country splits are on the
country pages.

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

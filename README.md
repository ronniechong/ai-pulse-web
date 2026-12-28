# ai-pulse-web

React + ECharts dashboard for [AI Pulse](https://github.com/ronniechong/ai-pulse-data),
deployed via GitHub Actions + GitHub Pages at
[ronniechong.com/ai-pulse-web/](https://ronniechong.com/ai-pulse-web/).
Fetches versioned JSON snapshots at runtime from the `ai-pulse-data` repo —
no rebuild needed when the data updates.

## Pages

- **Today** (`/`): a short summary. Who's ahead by volume, money and people, the
  day's story, four key numbers, an animated race, and a provider scorecard.
- **Explore** (`/explore`): any metric for providers, models, countries, regions
  or apps, as a trend, scatter, table or map. The whole view is in the URL, so
  it can be shared.
- **Details** (`/provider/:id`, `/model/:id`, `/country/:id`): everything about
  one thing.
- **Commentary archive** (`/archive`): every day's story, linked from the footer.

[METRICS.md](METRICS.md) explains what each number measures and its limits.

## Code

React, TypeScript, Vite (rolldown-vite), Tailwind v4 and ECharts.

| Folder | What's in it |
|---|---|
| `src/pages` | One file per page, plus the shared header and footer frame |
| `src/today` | Today's sections and the rules that choose what they show |
| `src/explore` | Data loading, metric definitions, charts and Explore's views |
| `src/lib` | Fetching, types, formatting and colours |
| `scripts/build-world.mjs` | Rebuilds the country shapes in `public/world.json` |

```sh
npm install
npm run dev      # local copy, using the live published data
npm test
npm run lint
npm run build
```

Pushing to `main` deploys the site.

Planning, architecture, and decision log are tracked outside this repo.

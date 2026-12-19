# Plan: committed weather data, prefilled twice a year

**Status:** proposal, not started. Builds on the Open-Meteo request queue (`src/lib/meteoQueue.js`) and the `batch()` loader in `src/lib/live.js`, both from PR #1, now merged. PR #8 (open) moves live loading into a layer registry (`LIVE_LAYERS` in `src/hooks/useLiveData.js`). If it lands first, the client changes below go into that registry.

## Problem

Every visitor's browser downloads a country's historical weather data from Open-Meteo using its own IP's quota (600 calls/min, 5,000/hour, 10,000/day), and caches it only in its own `localStorage`. Nothing is shared between visitors:

- **Cost of a load:** an uncached Argentina load costs about **2,860 calls**, and each city report another ≈ 140:

  | Layer | Calls |
  |---|--:|
  | Climate | ≈ 1,240 |
  | UV | ≈ 250 |
  | Heat and cold stress | ≈ 580 |
  | Air quality | ≈ 580 |
  | River flow | ≈ 210 |

- **Most of it is fixed past data:** climate, UV, and heat and cold stress are ≈ 72% of that load (≈ 73% across all 16 countries). They describe a past year and don't change once it's final.
- **Load time:** paced to the minute limit (PR #1), a large country takes minutes to fill on a first visit.

Letting any visitor upload results to a shared cache was rejected: Open-Meteo responses aren't signed, so anyone could plant fake data.

## Proposal

Maintainers download the historical data once and commit it as data files, through the existing prefill process ([`docs/architecture.md`](../architecture.md), section 6). Visitors read the committed files and fetch from Open-Meteo only what they don't cover.

- **What's committed:**
  - **Yearly weather summaries:** climate, UV, and heat and cold stress for every place.
  - **City normals:** each city's 10-year series for reports.
- **Where it lives:** two data files per country and year, in the country's own folder.
- **How it's produced:** two prefill providers, run per country. Each maintainer runs their countries and opens a PR.
- **When:** twice a year. A provisional run in January, and a final run from April once Open-Meteo's data is final. That's two deploys a year.
- **History:** the repo keeps every year. If it grows too large, older years can be deprecated later.

This needs no new infrastructure: no Netlify Functions, Blobs, admin tokens or admin page. Data is reviewed in a PR like every other dataset, and `prefill:due` with the data-refresh issue already sends the yearly reminder.

## Scope

| Data | Committed? | Why |
|---|---|---|
| Climate, last full year (ERA5: temperature, rain, snow, sunshine, elevation, comfort) | **Yes** | Final once the year closes; ≈ 43% of a country load |
| UV, last full year (archived forecasts) | **Yes** | Final once the year closes |
| Heat and cold stress, last full year (hourly ERA5) | **Yes** | Final once the year closes; ≈ 20% of a country load |
| 10-year climate normals per city (reports) | **Yes** | ≈ 130 calls per city report; final for the period |
| Air quality (mean of the last 365 days) | No | A rolling year, changes daily |
| River flow (GloFAS, 30-day forecast) | No | Changes every 12 h |
| Earthquakes | No | Live |
| Places found through search (outside the city list) | No | Not on any list; visitors fetch them |

**Terms:**
- **"Data file"** for the files themselves.
- **Yearly weather summaries** and **city normals** for what they hold, since "data file" alone would also cover every other dataset in `countries/*/data/`.

## Cost and size

**Billing rule.** Open-Meteo bills each location of a request as `max(1, variables/10 × max(1, days/14))` calls, verified against their server source and implemented as `callWeight` in `src/lib/meteoQueue.js`. Per place, with the requests in `src/lib/live.js`:

| Layer | Request | Calls per place | Places |
|---|---|--:|---|
| Climate | 5 daily vars, 365 days | 13.04 | Points + grid |
| UV | 1 daily var, 365 days | 2.61 | Points + grid |
| Heat and cold stress | 3 hourly vars, 365 days | 7.82 | Points |
| City normals | 5 daily vars, 10 years | 130.46 | Cities |
| Air quality (not committed) | 3 hourly vars, 366 days | 7.84 | Points |
| River flow (not committed) | 1 daily var, 396 days | 2.83 | Points |

"Points" means `livePoints()` (`src/lib/scoring.js`), the cities plus provinces without a listed city. "Grid" means `gapGrid()` (`src/lib/geo.js`), the extra points that fill the climate and UV surfaces.

**Calls per country for a full run**, measured with each country's place list from `loadCountry` (`tools/cli/context.mjs`):

| Country | Places | Points | Cities | Climate + UV | Heat and cold stress | **Weather summaries** | City normals |
|---|--:|--:|--:|--:|--:|--:|--:|
| ARG | 95 | 74 | 74 | 1,486 | 579 | **2,065** | 9,654 |
| BOL | 25 | 10 | 9 | 391 | 78 | **469** | 1,174 |
| BRA | 230 | 120 | 120 | 3,598 | 939 | **4,536** | 15,656 |
| CHL | 30 | 25 | 24 | 469 | 196 | **665** | 3,131 |
| COL | 54 | 45 | 34 | 845 | 352 | **1,197** | 4,436 |
| ECU | 27 | 27 | 13 | 422 | 211 | **634** | 1,696 |
| FRA | 103 | 103 | 40 | 1,611 | 806 | **2,417** | 5,219 |
| DEU | 49 | 49 | 49 | 767 | 383 | **1,150** | 6,393 |
| ITA | 110 | 110 | 40 | 1,721 | 860 | **2,581** | 5,219 |
| MEX | 92 | 84 | 83 | 1,439 | 657 | **2,096** | 10,829 |
| PRY | 18 | 18 | 5 | 282 | 141 | **422** | 652 |
| PER | 34 | 28 | 22 | 532 | 219 | **751** | 2,870 |
| PRT | 20 | 20 | 6 | 313 | 156 | **469** | 783 |
| ESP | 57 | 57 | 41 | 892 | 446 | **1,337** | 5,349 |
| USA | 268 | 133 | 120 | 4,192 | 1,040 | **5,233** | 15,656 |
| URY | 19 | 19 | 4 | 297 | 149 | **446** | 522 |
| **Total** | **1,231** | **922** | **684** | **~19,300** | **~7,200** | **~26,500** | **~89,200** |

At 10,000 calls a day per person, a full run takes ~3 person-days for the weather summaries and ~9 for city normals.

**Size**, in compact JSON (pretty-printed files are ~1.5–2× larger in the repo, and the difference disappears once gzipped):

| Data | Per place | Per year (all 16 countries) |
|---|--:|--:|
| Climate / UV / heat and cold stress | ~157 B / ~45 B / ~95 B | ~330 KB (~55 KB gzip) |
| City normals | ~1.7 KB per city | ~1.15 MB (~220 KB gzip) |
| Largest files: USA | | weather ~66 KB (~11 KB gzip), normals ~204 KB (~38 KB gzip) |

About 1.5 MB a year, or ~15 MB a decade. The heat and cold stress size was measured with `summariseThermal` on a synthetic year. Re-measure every size after the first run.

**Netlify (free plan, 300 credits a month):**
- **Storage and functions:** nothing to pay; the data ships as static assets.
- **Deploys:** two a year at 15 credits each.
- **Bandwidth (20 credits/GB):**
  - A country load downloads ~5–11 KB gzip of weather summaries, plus ~1–40 KB of city normals in the background.
  - That's ~10–50 KB per country load, against ~750 KB of app code on a first visit.
  - 1 GB covers roughly 20,000–100,000 country loads.

**Why this reduces load on Open-Meteo.** Today every visitor fetches the same past data again: ~2,065 calls per Argentina first visit for the weather summaries, and ~130 per city report. With committed files, each place is fetched twice a year in total. Visitors only fetch air quality and river flow, ~790 calls for Argentina. Open-Meteo's data is CC BY 4.0, so serving it from our files is fine with attribution, and MapStats already credits them in the Data sources view.

## Design

### Data files

Two data files per country and year, in the country's own `data/` folder, named with the country and year first:

```
countries/{ISO3}/data/{ISO3}-{year}-weather.json   yearly weather summaries: climate, UV, heat and cold stress, every place
countries/{ISO3}/data/{ISO3}-{end}-normals.json    city normals: every city's 10-year series; {end} = last year of the period
```

For example `countries/ARG/data/ARG-2025-weather.json` and `countries/ARG/data/ARG-2025-normals.json`.

**Yearly weather summaries.** The standard dataset envelope (`schema`, `provider`, `country`, `generatedAt`, `period`, `origin`), plus:

```json
{ "year": 2025,
  "period": { "status": "provisional" },
  "places": { "ARG-buenos-aires": { "at": [-34.603, -58.381], "climate": { … }, "uv": { … }, "thermal": { … } },
              "grid:-40.0,-68.0":  { "at": [-40, -68], "climate": { … }, "uv": { … } } } }
```

- **Keys:** places are keyed by the ids the app already uses. `at` holds the coordinates rounded to 3 decimals, as in today's requests. A city whose coordinates change later then counts as missing rather than getting another place's values.
- **Values:** each layer's value has the shape `live.js` already keeps per place, so the map code reads it unchanged.
- **Status:** `period.status` is `"provisional"` or `"final"`.

**City normals.** The same envelope, plus `{ end, period: { status }, cities: { cityId: { at, normals } } }`. That's one file per country rather than one per city: ~16 files a year instead of ~684, and no map from city ids to files in the bundle.

**Raw downloads** stay in each provider's `raw/` folder, gitignored except for `manifest.json`, as with the other prefills. Only the summaries are committed.

### Prefill providers

Two global providers in `src/providers/`, run per country like GEM and UTCI:

```bash
npm run prefill -- ARG --provider open-meteo [--year 2025] [--final]
npm run prefill -- ARG --provider open-meteo-normals [--year 2025] [--final]
```

- **Same summaries as the app:** reuse `summariseDaily`, the UV summary and `summariseThermal` from `src/lib/live.js`, so the committed values match what the browser computes. Each provider gets the expected places from `loadCountry` plus `livePoints()` and `gapGrid()`, the same code the browser runs.
- **Resuming:** download each request with `rawStore`, so a run stopped by Open-Meteo's hourly or daily limit continues from where it stopped. When Open-Meteo answers 429 for an hourly or daily limit, the provider stops, says when to run it again, and exits.
- **Checks:** before writing, check that every expected place is present, that values are within plausible ranges, and that each place's shape matches its layer. The PR review is the second check.
- **Re-running:** if a summary function in `live.js` changes, re-run the prefill. It costs no calls while `raw/` still holds the downloads.
- **Reminders:** set `refresh: 'year'` so `prefill:due` and the monthly data-refresh issue list each country when it's due. From April, `prefill:due` also lists any file whose `status` is still `"provisional"`.

### Two runs a year

| Run | When | What | Cost |
|---|---|---|---|
| Provisional | From ~January 10 (ERA5 lags ~5 days) | The full last year | Full: ~26,500 + ~89,200 calls |
| Final | From April | Download October–December again and recompute with January–September from `raw/` | ~¼ of a full run for the weather summaries, ~3 calls per city for normals |

- **Why two runs:** Open-Meteo's most recent historical data is preliminary and gets slightly revised over the following 2–3 months. The January run gets the map onto the new year straight away. The April run replaces the provisional values with final ones.
- **Raw downloads:** the April run's discount relies on January's downloads still being in `raw/` on the same machine. If they're gone, it downloads the full year again.
- **History:** git history keeps the provisional version.

### Who runs what

| Country | Maintainer | Calls a year (provisional run) | Time |
|---|---|--:|---|
| ARG | codealchemist | ~11,700 | ~1.2 days |
| FRA | gasp | ~7,600 | < 1 day |
| The other 14 | To be decided | ~96,000 | ~10 person-days |

Each maintainer runs the CLI for their countries and opens a PR. The data-refresh issue lists the countries that are due, with their maintainers, and acts as the work list. A country without data files keeps working: visitors fetch from Open-Meteo, as today.

### Visitor flow (changes to `src/lib/live.js` and the country entries)

1. **Yearly weather summaries:**
   - Each country's `country.data.js` loads only its newest weather file. For example, `import.meta.glob('./data/*-weather.json')` gives one loader per year without loading any of them, and the app imports only the newest.
   - `batch()` for climate, UV and heat and cold stress starts from that file. It fetches only places that are missing or whose coordinates moved, and fetches the whole layer if the country has no file yet.
   - **Places fetched to fill gaps use the file's year.** `fetchClimateBatch()`, `fetchUvBatch()` and `fetchThermalBatch()` take the year as a parameter instead of always calling `lastFullYear()`. The year sets both the request dates and the `localStorage` key (`clim3:<year>`, `thermal:<year>`, …), so one map never mixes years under one label. Without a file, the year is `lastFullYear()`, as today. This matters from January to the first run, when the newest file is two years back.
2. **City normals:**
   - Load the country's newest normals file in the background once the map has finished loading. It isn't needed for the map, so it shouldn't compete with it.
   - A report that opens before the file arrives waits for that same download instead of fetching from Open-Meteo.
   - A report fetches the 10-year series live only when the country has no normals file or the city isn't in it. That live series ends at the normals file's year, the same way `fetchClimateDetail()` takes the end year as a parameter, so it matches the other cities. Without a file, it ends at `lastFullYear()`.
3. **Year label:** show the year of the data, and "provisional" until the April run ("Climate 2025, provisional"). From January to the first run, the newest committed year is two years back. That's expected: visitors spend no quota on it.
4. **Browser cache:** `localStorage` keeps working for the live layers and for places fetched live. Committed data ships with the site and doesn't need it.

## Phases

1. **Yearly weather summaries:**
   - the `open-meteo` provider, provisional and final runs, and its tests
   - the visitor flow for the map, with tests, including the year parameter on the batch fetches
   - the year and status label
   - a first run for Argentina
2. **City normals:**
   - the `open-meteo-normals` provider
   - loading in the background after the map finishes
   - reports that wait for that download instead of fetching live
   - a first run for Argentina and France
3. **Fill and docs:**
   - run the remaining countries
   - `prefill:due` lists provisional files from April
   - add both providers and the two-run calendar to [`docs/architecture.md`](../architecture.md)

## Testing

- **Provider tests** (`provider.test.mjs` with fixtures, the pattern of GEM and UTCI):
  - summaries match `live.js` for a fixture response
  - every expected place is present
  - out-of-range values and wrong shapes are rejected
  - the final run merges October–December into January–September from `raw/` correctly
  - status is `"provisional"` or `"final"`
- **Client tests** (the pattern of `src/lib/test/live.mjs`):
  - places in the file aren't fetched
  - missing places and places whose coordinates moved are fetched
  - a country without a file fetches everything, for `lastFullYear()`
  - after the new year, before the first run (the newest file is two years back): places that are missing or have moved are fetched for the file's year, and cached under that year's key, not `lastFullYear()`'s
  - a city missing from an older normals file gets a live 10-year series ending at the file's year
  - a report opened before the normals file arrives waits for it rather than fetching live
- **Manual:**
  - run the prefill for one country
  - load that country with the network panel open: no Open-Meteo calls for climate, UV or heat and cold stress
  - open a city report: no normals calls

## Open questions

1. **Who runs the other 14 countries?** About 10 person-days a year; codealchemist and gasp may split them if needed.
2. **When should old years be deprecated?** Once the repo gets too large. Nothing is needed now.

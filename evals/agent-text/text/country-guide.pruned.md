# Country data: choosing and reading sources

What `npm test` and `npm run country:check` can't judge for you. For the mechanics, copy
[`countries/_template/`](../countries/_template/): a complete fictional country with one provider, its fixture, test
and README. Start a new country with `npm run country:new`.

## Choosing a source

Prefer, in this order (the `kind` you give the provider sets its base reliability):

1. Official registers and statistics offices: crime registers, census, health registries, regulators (`register`).
2. Official sample surveys with published methodology (`official-survey`).
3. International harmonised subnational datasets (Global Data Lab, Eurostat NUTS, World Bank subnational).
4. Crowd-sourced surveys, only if their terms allow republishing. Numbeo's don't: link to it only.
5. Estimates and hand-entered figures, only to fill a gap (`estimate`, `manual`).

Record in the provider's `README.md`, as the template does:

- **Licence or terms**, with the URL. It must allow showing the values publicly with attribution.
- **Definition vs the catalogue's.** Say how it differs (incidents vs victims, urban only, another age band). If it is
  not comparable, don't map it to that indicator.
- **Finest geography** published (city > subregion > region). The core weighs closeness, so finer is better.
- **Period and cadence:** latest year, how far back (5+ years gives trend charts), next release.
- **Access:** a bulk file beats scraping. If robots or terms forbid automated download, download by hand into `raw/`
  and register the file with `rawStore(…).add(name, { note })`.

When two sources cover the same indicator, add both as separate providers. The app compares them and shows where they
disagree. Don't average them in a prefill.

## Reading the data

- **Codes, not names.** Map the publisher's region codes to our ids (`REGION_CODES` in `places.js`). Names change
  spelling between releases.
- **Rows that aren't places** (national totals, "not specified", code 99) are skipped or go to `values.national`, never to
  a region.
- **Blank, "..", "-" or "s/d" means not published.** It stays `null`.
- **Use published rates as published.** Converting counts, use the population the publisher used in the same release
  (`stats.per100k`), and say which in the README.
- **Small areas with noisy rates:** publish the multi-year mean (`stats.meanOfLast`) as the value and the yearly values as
  `series`, when the indicator's definition says so.
- **Subregion data:** put both levels in the dataset. Cities linked by `codes.subregion` use their subregion's values.
- **PDF and odd spreadsheets:** check what you read against a total the publication prints.

## When the data or the boundaries don't fit

- **Statistics published for other regions than Natural Earth's** (merged or split, an old division): keep our region
  ids and aggregate or split with documented weights in the prefill. If that isn't sound, raise it with the core team.
- **A crime source per police district:** use `subregion` with the district codes, and link cities with
  `featureAt` from `#sdk`. Explain it in the README.
- **A live source** must be free, keyless and CORS-enabled, and it runs in every visitor's browser: ask the core team
  first.

## Pull request

Touch only `countries/<ISO3>/` (and the files the checks regenerate). Add a screenshot of the map on one Safety,
Services or Economy indicator, and one place report. Update the country README: tier, sources, coverage, gaps, next
releases.

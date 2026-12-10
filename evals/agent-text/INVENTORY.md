# Inventory of agent-facing text (before this branch)

There was no AGENTS.md, CLAUDE.md, skill or editor rule file. The text an agent would read is the human
documentation: 67.6 KB in 7 files.

| File | Bytes | Restates code | Enforceable (now enforced) | Judgment | Other |
|---|---|---|---|---|---|
| docs/architecture.md | 30,644 | ~70 % | ~15 % | ~5 % | ~10 % history, roadmap, open decisions |
| docs/country-guide.md | 19,174 | ~45 % | ~20 % | ~30 % | ~5 % human process (screenshots) |
| README.md | 8,306 | ~35 % | — | — | ~65 % product description for people |
| countries/ARG/providers/provincial-stats/README.md | 5,293 | ~10 % | ~5 % | ~85 % runbook and source quirks | |
| countries/_template/README.md | 2,112 | — | — | — | the README shape the template demonstrates |
| countries/_template/providers/example-stats/README.md | 1,670 | — | — | — | the provider README the template demonstrates |
| docs/base-structure.md | 392 | — | — | — | outline superseded by the architecture doc |

## Claims by class

**Restates code or types (delete).** Folder layout, path aliases, the config/data split, the indicator object, the
country and provider fields table (`src/core/define.js` JSDoc), the base reliability table (`KINDS`), levels and ids,
the dataset example (`docs/schemas/dataset.schema.json`, `countries/_template/data/`), the resolver rules
(`src/core/resolve.js`), the report/compare table, news fields, runtime flow, SDK and CLI tables (the modules' own
headers and `package.json`), the checks table, the tier table (`tools/cli/country-check.mjs`), the "what you get"
table, the standards and heat-stress narrative (`src/data/standards.js`, `src/components/Methodology.jsx`).

**Mechanically enforceable, now enforced (prose deleted).**

| Claim | Now |
|---|---|
| A country imports only its folder, `#core/define.js` and `#sdk`; never another country | lint `mapstats/country-imports` |
| `src/` never imports a country; browser code never imports `tools/` or a `.mjs` prefill | lint `mapstats/browser-imports` |
| `countries/index.js` imports manifests only; manifests carry no data | lint `mapstats/country-imports`, `mapstats/manifest-imports` |
| Report and compare show real values, never score ranges | lint `no-restricted-imports` on `scoreRange`, `standardScore` |
| No secrets or keys in the browser | lint `mapstats/no-browser-env` |
| Fetch only through `rawStore().fetchOnce` | lint `mapstats/prefill-raw` |
| Every id in a dataset exists; schema, units (domain warnings) | `checkDataset` now runs in CI for every country (`tests/integrity.mjs`); before, only `country:check` ran it |
| City ids are `ISO3-slug` | `tests/integrity.mjs` |
| Ids are permanent | `tests/ids.mjs` + `tests/ids.json` |
| Every provider has a test and a README with its licence | `tests/integrity.mjs` (two Argentine providers grandfathered) |
| Raw files never committed; manifests committed | `.gitignore` + `tests/integrity.mjs` |
| Numbeo: links only | `tests/integrity.mjs` |
| Run `npm run anchors` / `golden -- --update` when data changes | the tests' failure messages |
| The docs name commands, links and paths that exist | `tests/docs.mjs` |

**Irreducible judgment (candidates to keep, concise).** Never invent, interpolate or borrow inside a dataset; match by
codes, not names; don't redefine an indicator, note definition differences; licence decides whether to use or link;
source preference order; counts vs rates; multi-year means for small areas; two sources stay two providers; boundary
mismatches; live sources need core review; country work stays in its folder. The first four are in AGENTS.md; the
rest are the pruned country guide (`text/country-guide.pruned.md`), which the ablation tests.

**History and roadmap.** Migration steps, open decisions. Not instructions: git history and issues.

## Drift the prose had already accumulated

- The template README named a `geo:build` script that doesn't exist (the script is `geo`).
- The architecture doc's rule "report and compare components never import `normalise`" names a function that no
  longer exists; the rule now guards `scoreRange` and `standardScore`.
- Its base reliability table lacks the `model` kind that `KINDS` has (GEM uses it).
- Every doc section cited from code comments (7) pointed at the wrong section.
- The README says Node 20; the dev image runs Node 24 (fixed separately on `chore/devcontainer-node24`).
- The country guide's central workflow (a country adds its own provider for Safety, Services, Economy indicators)
  can't run for a second country: the provider registry throws when two countries provide the same indicator, and
  Argentina provides all of them. The architecture doc lists this pilot as "Next"; the guide doesn't say so.
- `USA-washington-d-c-` is a published city id with a trailing hyphen (kept: ids are permanent).

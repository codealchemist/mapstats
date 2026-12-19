# MapStats

`npm run lint`, `npm test` and `npm run build` must pass (CI runs all three). For one country: `npm run country:check -- <ISO3>`.

The checks are the spec for structure: import boundaries, the dataset format and ids, score anchors, the golden
scoring snapshot, permanent ids, each provider's test and README. When one fails, its message says what to run or
change. Fix the cause. Never loosen a check, or edit data, to make it pass.

What no check can see:

- **Country work stays in `countries/<ISO3>/`.** Regenerated files (`src/data/anchors.json`, `tests/golden/`,
  `tests/ids.json`) and `countries/index.js` may change with it. A change to the indicator catalogue, scoring or UI is a
  separate core change.
- **Values are published figures, nothing else.** Missing stays `null`: never invent, interpolate, or copy a value from
  a neighbouring area or another source inside a dataset. Match places by the publisher's codes, not names, and report
  what doesn't match.
- **A catalogue indicator means what its definition says** (`src/data/metrics.js`, `src/data/about.js`). If a source
  measures something else, don't map it there: say how it differs in the provider README, or leave it out.
- **Only use data whose licence allows showing it publicly.** Record the licence in the provider README. If it doesn't
  allow it, link to the source instead (as Numbeo is).

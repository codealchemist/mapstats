// npm test — the rules a country folder must keep that the code would otherwise accept silently: every dataset
// passes the same check as `npm run prefill` and `country:check`, city ids have their permanent shape, each
// country provider ships its test and README, raw downloads stay out of git, and no Numbeo data is stored.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { check, section, done } from '../tools/sdk/test.mjs'
import { COUNTRIES } from '../src/core/countries.js'
import { PROVIDERS } from '../src/core/providers.js'
import { checkDataset } from '../tools/sdk/dataset.mjs'
import { loadCountry, ROOT } from '../tools/cli/context.mjs'

// Published ids that predate the id shape (ids are permanent, tests/ids.mjs): never add to this list.
const ODD_IDS = new Set(['USA-washington-d-c-'])
// Providers that predate a rule. Shrink this list; never grow it.
const KNOWN_GAPS = {
  'ARG/snic': ['README.md'],
  'ARG/provincial-stats': ['licence'],
}

section('Datasets and places')
for (const country of COUNTRIES) {
  const { regionIds, places, datasets } = await loadCountry(country)
  for (const ds of datasets) {
    const r = checkDataset(ds, { country, regionIds, places })
    check(`${country.iso3} ${ds.provider || 'compilation'}: dataset passes checkDataset`, !r.errors.length, r.errors.slice(0, 3).join('; '))
  }
  const bad = places.filter((p) => !ODD_IDS.has(p.id) && !new RegExp(`^${country.iso3}-[a-z0-9]+(-[a-z0-9]+)*$`).test(p.id)).map((p) => p.id)
  check(`${country.iso3}: city ids are ${country.iso3}-<lowercase-slug>`, !bad.length, bad.slice(0, 5).join(', '))
}

section('Country providers')
const countryDirs = fs.readdirSync(path.join(ROOT, 'countries'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
for (const c of countryDirs) {
  const dir = path.join(ROOT, 'countries', c, 'providers')
  if (!fs.existsSync(dir)) continue
  for (const id of fs.readdirSync(dir)) {
    const p = path.join(dir, id)
    if (!fs.existsSync(path.join(p, 'prefill.mjs'))) continue
    const gaps = KNOWN_GAPS[`${c}/${id}`] || []
    const readme = path.join(p, 'README.md')
    check(`${c}/${id}: has provider.test.mjs`, fs.existsSync(path.join(p, 'provider.test.mjs')))
    if (!gaps.includes('README.md')) {
      check(`${c}/${id}: has README.md`, fs.existsSync(readme))
      const text = fs.existsSync(readme) ? fs.readFileSync(readme, 'utf8') : ''
      if (!gaps.includes('licence')) {
        check(`${c}/${id}: README records the source's licence or terms, with a link`, /licen[cs]e|terms/i.test(text) && /https?:\/\//.test(text))
      }
    }
  }
}

section('Raw downloads')
const tracked = execFileSync('git', ['ls-files', '--', 'countries/*/providers/*/raw/*', 'src/providers/*/raw/*'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
const rawFiles = tracked.filter((f) => path.basename(f) !== 'manifest.json')
check('only raw/manifest.json is committed, never the downloaded files', !rawFiles.length, rawFiles.slice(0, 5).join(', '))

section('Numbeo: links only (its terms forbid storing or republishing its data)')
const numbeo = PROVIDERS.filter((p) => /numbeo/i.test(`${p.id} ${p.name} ${p.url}`))
check('every Numbeo provider has access: link and provides no indicator', numbeo.every((p) => p.access === 'link' && !p.provides.length), numbeo.map((p) => p.id).join(', '))
const numbeoData = []
for (const country of COUNTRIES) {
  for (const ds of (await loadCountry(country)).datasets) {
    if (/numbeo/i.test(JSON.stringify({ p: ds.provider, ps: ds.providers, o: ds.origin }))) numbeoData.push(`${country.iso3} ${ds.provider || 'compilation'}`)
  }
}
check('no dataset comes from Numbeo', !numbeoData.length, numbeoData.join(', '))
done()

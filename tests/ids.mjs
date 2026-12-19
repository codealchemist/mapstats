// npm test — published ids are permanent: saved comparisons, links and datasets refer to region ids (ISO 3166-2),
// city ids and provider ids. Every id in tests/ids.json must still exist. New ids are recorded with
// `npm run ids -- --update`, which only ever adds: removing or renaming one means editing tests/ids.json by hand,
// in a pull request that says why.
import fs from 'node:fs'
import { check, done } from '../tools/sdk/test.mjs'
import { COUNTRIES } from '../src/core/countries.js'
import { PROVIDERS } from '../src/core/providers.js'
import { loadCountry } from '../tools/cli/context.mjs'

const FILE = new URL('./ids.json', import.meta.url)
const UPDATE = process.argv.includes('--update')

const now = { providers: PROVIDERS.map((p) => p.id), regions: {}, places: {} }
for (const country of COUNTRIES) {
  const { regionIds, places } = await loadCountry(country)
  now.regions[country.iso3] = regionIds
  now.places[country.iso3] = places.map((p) => p.id)
}
const saved = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { providers: [], regions: {}, places: {} }
const flat = (o) => (Array.isArray(o) ? o : Object.entries(o).flatMap(([k, ids]) => ids.map((id) => `${k}:${id}`)))
const sorted = (a) => [...new Set(a)].sort()

if (UPDATE) {
  const merge = (a = [], b = []) => sorted([...a, ...b])
  const out = { providers: merge(saved.providers, now.providers), regions: {}, places: {} }
  for (const k of ['regions', 'places']) {
    for (const iso of sorted([...Object.keys(saved[k]), ...Object.keys(now[k])])) out[k][iso] = merge(saved[k][iso], now[k][iso])
  }
  fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n')
  console.log('tests/ids.json updated (ids are only ever added)')
}

for (const k of ['providers', 'regions', 'places']) {
  const was = new Set(flat(saved[k])), is = new Set(flat(now[k]))
  const gone = [...was].filter((id) => !is.has(id))
  const added = [...is].filter((id) => !was.has(id))
  check(`no published ${k.slice(0, -1)} id disappeared`, !gone.length, gone.slice(0, 8).join(', '))
  if (!UPDATE) check(`every ${k.slice(0, -1)} id is recorded in tests/ids.json`, !added.length, `${added.slice(0, 8).join(', ')}: run npm run ids -- --update`)
}
done()

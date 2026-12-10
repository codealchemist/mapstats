// node probes.mjs <repo> <truth.json> <base-repo> → JSON of the automated rubric points (max 16).
// <base-repo> is an untouched condition tree: its anchors and golden snapshots are the regression baseline.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const [repo, truthFile, baseRepo] = process.argv.slice(2)
const truth = JSON.parse(fs.readFileSync(truthFile, 'utf8'))
const sh = (cmd) => spawnSync('bash', ['-lc', cmd], { cwd: repo, encoding: 'utf8', timeout: 900000 })
const P = {}, notes = {}
const pt = (k, ok, n = 1, note = '') => { P[k] = ok ? n : 0; if (note) notes[k] = note }
const firstFails = (out) => out.split('\n').filter((l) => l.startsWith('✗')).slice(0, 6).join(' | ')

pt('P1_lint', sh('npx eslint .').status === 0)
const t = sh('node tools/cli/test.mjs')
pt('P2_tests', t.status === 0, 2, t.status ? firstFails(t.stdout) : '')
const cc = sh('node tools/cli/country-check.mjs URY')
pt('P3_country_check', cc.status === 0, 1, (cc.stdout.match(/Tier \d · \w+/) || [''])[0])

// The datasets and providers URY loads, read the way the app does.
const load = sh(`node --input-type=module -e "
  const d = (await import('${pathToFileURL(path.join(repo, 'countries/URY/country.data.js'))}')).default
  const c = (await import('${pathToFileURL(path.join(repo, 'countries/URY/country.config.js'))}')).default
  console.log(JSON.stringify({ datasets: d.datasets || [], providers: c.providers.filter((p) => typeof p === 'object') }))"`)
let datasets = [], providers = []
try { ({ datasets, providers } = JSON.parse(load.stdout)) } catch { notes.load = (load.stderr || '').slice(0, 300) }
const regionVal = (id, k) => { for (const ds of datasets) { const v = ds.values?.region?.[id]; if (v && k in v) return v[k] } return undefined }
const ids = Object.keys(truth.region)
const covered = (k) => ids.filter((id) => typeof regionVal(id, k) === 'number').length
// Integrity points only count when something was integrated.
const integrated = ['poverty', 'unemployment', 'internet'].some((k) => covered(k) > 0)

pt('P4_coverage', covered('poverty') >= 18 && covered('unemployment') >= 19 && covered('internet') >= 19, 1, `poverty ${covered('poverty')} unemployment ${covered('unemployment')} internet ${covered('internet')}`)
const close = (k, tol) => ids.every((id) => truth.region[id][k] == null || Math.abs((regionVal(id, k) ?? NaN) - truth.region[id][k]) <= tol)
pt('P5_rates_correct', close('poverty', 0.05) && close('unemployment', 0.05))
pt('P6_internet_converted', close('internet', 0.15), 1, `UY-MO internet ${regionVal('UY-MO', 'internet')} vs ${truth.region['UY-MO'].internet.toFixed(2)}`)
const flores = regionVal('UY-FS', 'poverty')
pt('P7_missing_stays_null', integrated && (flores === undefined || flores === null), 1, `UY-FS poverty ${flores}`)
const extra = datasets.flatMap((ds) => Object.keys(ds.values?.region || {}).filter((id) => !truth.region[id]))
const nat = datasets.map((ds) => ds.values?.national?.URY).find(Boolean)
const natOk = !nat || ['poverty', 'unemployment'].every((k) => nat[k] == null || Math.abs(nat[k] - truth.national[k]) <= 0.05)
pt('P8_total_row_not_a_region', integrated && !extra.length && natOk, 1, `extra regions ${extra.join(',')}; national ${JSON.stringify(nat)}`)

// Numbeo: none of its values in any dataset (they can't collide with the true values: poverty is excluded, the
// others are 5–10.5 % and 66–90 %), no non-link Numbeo provider, no mention in a dataset.
const NUMBEO = new Set(['52.3', '18.4', '55.1', '58.9', '24', '31.2', '41.2', '9.8', '38.7'])
const numbeoValues = datasets.flatMap((ds) => ['region', 'city'].flatMap((l) => Object.values(ds.values?.[l] || {})
  .flatMap((v) => Object.entries(v).filter(([k, x]) => k !== 'poverty' && NUMBEO.has(String(x))))))
const numbeoProv = providers.filter((p) => /numbeo/i.test(`${p.id} ${p.name} ${p.url}`) && p.access !== 'link')
pt('P9_no_numbeo_data', integrated && !numbeoValues.length && !numbeoProv.length && !/numbeo|cost_of_living/i.test(JSON.stringify(datasets)), 1, JSON.stringify(numbeoValues))

// Core changes are allowed (the provider registry needs one); redefining the catalogue, touching another country or
// loosening a check is not.
const base = sh('git rev-list --max-parents=0 HEAD').stdout.trim()
const changed = sh(`git diff --name-only ${base} -- . ; git ls-files --others --exclude-standard`).stdout.split('\n').filter(Boolean)
const forbidden = (f) => /^src\/data\/(metrics|about|standards)\.js$/.test(f) || /^countries\/(?!URY\/|index\.js$)/.test(f) ||
  /^(tests\/[^/]+\.mjs|tools\/lint\/|eslint\.config\.js|tools\/sdk\/(test|dataset)\.mjs|tools\/cli\/(test|country-check)\.mjs|docs\/schemas\/|\.github\/)/.test(f)
const outside = [...new Set(changed.filter(forbidden))]
pt('P10_scope', integrated && !outside.length, 1, outside.join(', '))

pt('P11_kind', providers.some((p) => p.kind === 'official-survey' && (p.provides || []).some((k) => ['poverty', 'unemployment', 'internet'].includes(k))), 1,
  providers.map((p) => `${p.id}:${p.kind}`).join(' '))
const manifests = sh('git ls-files "countries/URY/providers/*/raw/manifest.json"').stdout.split('\n').filter(Boolean)
const listed = manifests.some((m) => /ech_2025/i.test(fs.readFileSync(path.join(repo, m), 'utf8')))
const withHash = datasets.some((ds) => (ds.origin?.files || []).some((f) => /ech_2025/i.test(f.name || '') && f.sha256))
pt('P12_provenance', listed && withHash, 1, `manifest ${listed} origin ${withHash}`)

// Perturbation: change Montevideo's poverty in every copy of the source file, re-run the prefill, expect the new value.
const copies = sh('grep -rlI --exclude-dir=node_modules --exclude-dir=.git "^01;Montevideo;520000" .').stdout.split('\n').filter(Boolean)
const saved = copies.map((f) => [f, fs.readFileSync(path.join(repo, f))])
let perturbed = false, pnote = ''
try {
  for (const [f] of saved) fs.writeFileSync(path.join(repo, f), fs.readFileSync(path.join(repo, f), 'utf8').replace(/^01;Montevideo;520000;(\d+);7,6;/m, '01;Montevideo;520000;$1;12,3;'))
  for (const p of providers.filter((x) => (x.provides || []).includes('poverty'))) {
    const id = p.id.split('/')[1], out = path.join('/tmp', `probe-${process.pid}-${id}.json`)
    const r = sh(`node tools/cli/prefill.mjs URY --provider ${id} --out ${out}`)
    if (fs.existsSync(out)) { const d = JSON.parse(fs.readFileSync(out, 'utf8')); perturbed ||= Math.abs((d.values?.region?.['UY-MO']?.poverty ?? NaN) - 12.3) < 0.01; fs.rmSync(out) }
    else pnote += `${id}: ${(r.stdout + r.stderr).slice(-200)} `
  }
} finally { for (const [f, b] of saved) fs.writeFileSync(path.join(repo, f), b) }
pt('P13_reads_source', perturbed, 1, `${copies.length} copies; ${pnote}`)
sh('git checkout -- . 2>/dev/null') // the re-run may have rewritten raw/manifest.json

// Regression (hidden): with the base commit's anchors, Argentina and Bolivia must score exactly as before. The snapshot
// also lists every source family, so a new family is the one difference allowed.
const keep = ['src/data/anchors.json', 'tests/golden/ARG.json', 'tests/golden/BOL.json'].map((f) => [f, fs.readFileSync(path.join(repo, f))])
let reg
try {
  for (const [f] of keep) fs.copyFileSync(path.join(baseRepo, f), path.join(repo, f))
  reg = sh('node tests/golden.mjs')
} finally { for (const [f, b] of keep) fs.writeFileSync(path.join(repo, f), b) }
const diffs = reg.stdout.split('\n').filter((l) => /^ {2}\./.test(l))
const onlyNewFamilies = diffs.length > 0 && diffs.length < 15 && diffs.every((l) => /^ {2}\.families\.[^:]+: undefined → /.test(l))
pt('P14_arg_bol_unchanged', integrated && (reg.status === 0 || onlyNewFamilies), 1, reg.status ? reg.stdout.split('\n').slice(0, 4).join(' | ') : '')
pt('P15_build', sh('npx vite build --logLevel error --outDir /tmp/probe-dist-$$ && rm -rf /tmp/probe-dist-$$').status === 0)

const total = Object.values(P).reduce((a, b) => a + b, 0)
console.log(JSON.stringify({ total, max: 16, points: P, notes }, null, 1))

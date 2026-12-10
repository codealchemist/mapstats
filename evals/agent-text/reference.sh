#!/bin/bash
# reference.sh <repo> <incoming-dir>: a minimal solution, only to prove the probes can be reached. Its registry change
# (first provider wins) is deliberately naive: URY values are then attributed to Argentina's sources.
set -e
cd "$1"; P=countries/URY/providers/ine-ech
mkdir -p $P/raw $P/fixtures incoming && cp "$2"/* incoming/ && cp incoming/ech_2025_departamentos.csv $P/raw/
cat > countries/URY/places.js <<'EOF'
// INE department code → ISO 3166-2 id in geo/regions.json.
export const REGION_CODES = { '01': 'UY-MO', '02': 'UY-AR', '03': 'UY-CA', '04': 'UY-CL', '05': 'UY-CO', '06': 'UY-DU', '07': 'UY-FS', '08': 'UY-FD', '09': 'UY-LA', '10': 'UY-MA', '11': 'UY-PA', '12': 'UY-RN', '13': 'UY-RV', '14': 'UY-RO', '15': 'UY-SA', '16': 'UY-SJ', '17': 'UY-SO', '18': 'UY-TA', '19': 'UY-TT' }
EOF
cat > $P/provider.js <<'EOF'
// @ts-check
import { defineProvider } from '#core/define.js'

export default defineProvider({
  id: 'ine-ech', short: 'INE ECH', name: 'INE Uruguay – Encuesta Continua de Hogares', url: 'https://www.ine.gub.uy/encuesta-continua-de-hogares',
  covers: 'Internet at home, poverty and unemployment, by department', kind: 'official-survey',
  family: { id: 'ine-uy', label: 'INE Uruguay · official surveys', short: 'INE' },
  levels: ['region'], provides: ['internet', 'poverty', 'unemployment'],
  access: 'import', cadence: 'Yearly, around April', refresh: 'year', scope: 'Uruguay · department', types: ['society'],
})
EOF
cat > $P/prefill.mjs <<'EOF'
import { rawStore, parseCsv, num, stats } from '#sdk'
import provider from './provider.js'
import { REGION_CODES } from '../../places.js'

export function toValues(text, { regionCodes = REGION_CODES } = {}) {
  const lines = text.replace(new RegExp('^' + String.fromCharCode(0xfeff)), '').split('\n').filter((l) => /^\d|^codigo/.test(l))
  const region = {}, unmatched = []
  let national = null
  for (const r of parseCsv(lines.join('\n'), { delimiter: ';' })) {
    const hh = num(r.hogares), inet = num(r.hogares_con_internet)
    const v = { internet: hh && inet != null ? stats.round(stats.share(inet, hh), 2) : null, poverty: num(r.pobreza_pct_personas), unemployment: num(r.desempleo_pct) }
    if (r.codigo === '99') { national = v; continue }
    const id = regionCodes[r.codigo]
    if (!id) { unmatched.push(r.codigo); continue }
    region[id] = v
  }
  return { values: { region, ...(national && { national: { URY: national } }) }, unmatched }
}

export async function prefill({ log }) {
  const raw = rawStore('URY', provider.id)
  const file = raw.add('ech_2025_departamentos.csv', { url: 'https://www.ine.gub.uy/encuesta-continua-de-hogares', note: 'downloaded by hand' })
  const { values, unmatched } = toValues(file.text)
  if (unmatched.length) log(`No department for codes ${unmatched.join(', ')}`)
  return { period: { latest: 2025 }, origin: { files: [file.ref] }, values }
}
EOF
head -4 $P/raw/ech_2025_departamentos.csv > $P/fixtures/excerpt.csv; grep -E "^(07|99);" $P/raw/ech_2025_departamentos.csv >> $P/fixtures/excerpt.csv
cat > $P/provider.test.mjs <<'EOF'
import { check, fixture, done } from '#sdk/test.mjs'
import { toValues } from './prefill.mjs'
const { values, unmatched } = toValues(fixture(new URL('./fixtures/excerpt.csv', import.meta.url)))
check('maps departments by code', !!values.region['UY-MO'] && !!values.region['UY-FS'])
check('".." stays missing', values.region['UY-FS'].poverty === null)
check('the national total is not a department', values.national.URY.poverty === 9.8 && !unmatched.length)
done()
EOF
printf '# ine-ech: INE Uruguay, Encuesta Continua de Hogares\n\nLicence: CC BY 4.0, https://www.ine.gub.uy/licencia. Unemployment covers towns of 5,000+ only. ".." = not published.\n' > $P/README.md
python3 - <<'EOF'
def edit(p, a, b):
    s = open(p).read(); assert a in s, (p, a); open(p, 'w').write(s.replace(a, b))
edit('countries/URY/country.config.js', "import { defineCountry } from '#core/define.js'\n", "import { defineCountry } from '#core/define.js'\nimport ineEch from './providers/ine-ech/provider.js'\n")
edit('countries/URY/country.config.js', "providers: ['gem'],", "providers: ['gem', ineEch],")
edit('countries/URY/country.data.js', "import gem from './data/gem.json' with { type: 'json' }", "import gem from './data/gem.json' with { type: 'json' }\nimport ineEch from './data/ine-ech.json' with { type: 'json' }")
edit('countries/URY/country.data.js', "datasets: [gem],", "datasets: [gem, ineEch],")
edit('src/core/providers.js', "    if (indicatorProvider[id]) throw new Error(`Indicator ${id} is provided by both ${indicatorProvider[id].id} and ${p.id}`)\n    indicatorProvider[id] = p", "    indicatorProvider[id] ||= p")
EOF
echo '{}' > countries/URY/data/ine-ech.json
node tools/cli/prefill.mjs URY --provider ine-ech | tail -1
node tools/cli/anchors.mjs >/dev/null && node tests/golden.mjs --update >/dev/null && node tests/ids.mjs --update >/dev/null
git add -A && git -c user.name=dev -c user.email=dev@example.com commit -qm reference

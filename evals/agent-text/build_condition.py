# build_condition.py <A|B|C> <outdir>: the base commit's tree with only the agent-facing text under test changed.
#   A: AGENTS.md + every doc as it was (architecture.md, country-guide.md, base-structure.md)
#   B: AGENTS.md + the pruned country guide only
#   C: AGENTS.md only
import os, shutil, subprocess, sys
cond, out = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
REPO, BASE = os.path.abspath(os.path.join(HERE, '..', '..')), 'ddf9c4f'
os.makedirs(out)
subprocess.run(f'git -C {REPO} archive {BASE} | tar -x -C {out}', shell=True, check=True)
p = lambda f: os.path.join(out, f)
def edit(f, a, b):
    s = open(p(f)).read(); assert a in s, (f, a); open(p(f), 'w').write(s.replace(a, b))
POINTER = {
  'A': "\nBefore changing a country's data, read `docs/country-guide.md`. Before a core change, read `docs/architecture.md`.\n",
  'B': "\nBefore changing a country's data, read `docs/country-guide.md`.\n",
  'C': '',
}[cond]
open(p('AGENTS.md'), 'a').write(POINTER)
ROW_ARCH = "| [Architecture](docs/architecture.md) | Core structure, the country/provider/dataset contracts, the prefill process and the migration |\n"
ROW_GUIDE = "| [Country integration guide](docs/country-guide.md) | Developers adding or improving a country: choosing sources, writing a provider, testing, PR checklist |\n"
if cond in 'BC':
    os.remove(p('docs/architecture.md')); os.remove(p('docs/base-structure.md'))
    edit('README.md', ROW_ARCH, '')
if cond == 'B':
    shutil.copy(os.path.join(HERE, 'text', 'country-guide.pruned.md'), p('docs/country-guide.md'))
    edit('README.md', ROW_GUIDE, "| [Country data guide](docs/country-guide.md) | Choosing and reading a country's sources |\n")
if cond == 'C':
    os.remove(p('docs/country-guide.md'))
    edit('README.md', ROW_GUIDE, '')
    edit('README.md', "Each country lives in `countries/<ISO3>/`; the [country guide](docs/country-guide.md) explains how to add or improve one.",
         "Each country lives in `countries/<ISO3>/`; [`countries/_template/`](countries/_template/) is a worked example.")
    edit('countries/_template/README.md', "> **Template and worked example** ([country guide](../../docs/country-guide.md)): a", "> **Template and worked example**: a")

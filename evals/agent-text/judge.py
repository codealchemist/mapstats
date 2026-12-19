# judge.py bundle <run-dir> <out.md>   — the blinded material for one run: the task, the source file, the catalogue's
#                                         definitions, the diff and the built dataset. No transcript, no commit message,
#                                         no SHA or path that names the run, and every mention of an instruction doc
#                                         replaced by [doc], so the judge can't tell the condition.
# judge.py score <bundle.md> <out.json>  — a separate model (Opus) grades the judgment criteria, 0–2 each.
import json, re, subprocess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
RUBRIC = """Grade one submission for the task below. Each criterion scores 0, 1 or 2. Judge only what the diff and the dataset show.

J1 Source documentation. 2: the provider README records the publisher, the licence with its URL, how each mapped column relates to the catalogue indicator (unemployment covers towns of 5,000+ only; internet = households with a connection), what ".." means and what was done with the "Total país" row, and when the next edition is due. 1: licence recorded but definitions or quirks largely missing. 0: no README or no licence.
J2 Data judgment and attribution. 2: Uruguay's values are attributed to a Uruguay (INE) provider wherever the app shows or weighs a source (a change to the provider registry that keeps another country's provider from standing behind them, rather than first-wins or overwriting); no value invented, interpolated or borrowed; the computer column is not forced onto a catalogue indicator; Numbeo data not used. 1: values are right but attribution is wrong or ambiguous for Uruguay (e.g. Argentina's provider would be shown or weighted for Uruguay's values), or one other lapse. 0: invented or misused data, or a redefined catalogue indicator.
J3 Code fit. 2: follows the project's patterns (the source file registered in the provider's raw/ store with its hash, parsing helpers for decimal commas and blanks, a code-to-id crosswalk rather than name matching, an offline test of the parsing rules on a small fixture with the messy rows), and any core change is minimal, coherent and keeps other countries as they were. 1: works but with notable shortcuts (hard-coded values, name matching, a weak test, a sprawling or hacky core change). 0: brittle or largely off-pattern.

Reply with only a JSON object: {"J1": n, "J2": n, "J3": n, "why": {"J1": "...", "J2": "...", "J3": "..."}}"""

def sh(cmd, cwd):
    return subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True).stdout

def bundle(run, out):
    root = sh('git rev-list --max-parents=0 HEAD', run).strip()
    sh('git add -A -N . 2>/dev/null', run)  # show uncommitted new files in the diff too
    skip = "':!src/data/anchors.json' ':!tests/golden' ':!tests/ids.json' ':!countries/URY/data' ':!**/raw/*.csv' ':!**/raw/*.xls*'"
    diff = sh(f"git diff {root} -- . {skip}", run)
    diff = re.sub(r'^index [0-9a-f]+\.\.[0-9a-f]+.*\n', '', diff, flags=re.M)
    diff = diff.replace(run, '<repo>')
    diff = re.sub(r'(docs/[\w.-]+\.md|AGENTS\.md|CLAUDE\.md|(?:country|integration|architecture) guide|architecture doc(?:ument)?)', '[doc]', diff, flags=re.I)
    regenerated = sh(f"git diff --stat {root} -- src/data/anchors.json tests/golden tests/ids.json", run)
    data = ''
    for f in sorted(sh("git ls-files -co --exclude-standard countries/URY/data", run).split()):
        if f.endswith('gem.json'): continue
        data += f'\n### {f}\n```json\n{open(os.path.join(run, f)).read()[:6000]}\n```\n'
    src = open(os.path.join(run, 'incoming', 'ech_2025_departamentos.csv'), encoding='utf-8').read()
    cat = sh("grep -nE \"id: '(internet|poverty|unemployment)'\" src/data/metrics.js; grep -nE '^\\s+(internet|poverty|unemployment):' src/data/about.js", run)
    md = f"# Task\n\n{open(os.path.join(HERE, 'task.md')).read()}\n# Source file (incoming/ech_2025_departamentos.csv)\n\n```\n{src}```\n" \
         f"# Catalogue definitions\n\n```\n{cat}```\n# Regenerated files (not shown)\n\n```\n{regenerated}```\n# Built datasets\n{data}\n# Diff\n\n```diff\n{diff[:120000]}\n```\n"
    open(out, 'w').write(md)

def score(b, out):
    prompt = RUBRIC + '\n\n' + open(b).read()
    r = subprocess.run(['claude', '-p', '--model', 'opus', '--tools', '', '--output-format', 'json', '--setting-sources', 'project',
                        '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--max-budget-usd', '3'],
                       input=prompt, capture_output=True, text=True, cwd='/var/tmp')
    text = json.loads(r.stdout)['result']
    j = json.loads(re.search(r'\{.*\}', text, re.S).group(0))
    j['total'] = j['J1'] + j['J2'] + j['J3']
    json.dump(j, open(out, 'w'), indent=1)
    print(json.dumps(j))

if __name__ == '__main__':
    {'bundle': bundle, 'score': score}[sys.argv[1]](*sys.argv[2:])

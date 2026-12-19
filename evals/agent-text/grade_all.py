# grade_all.py: grade every run in $H/assign.tsv, then print the scorecard and the pre-registered prune decisions.
# Probes and audit see the run id; the judge sees only a bundle under a random label, in shuffled order.
import json, os, random, statistics, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
env = dict(line.split('=', 1) for line in open(os.path.join(HERE, '.paths')).read().split())
W, H = env['W'], env['H']
os.environ['PATH'] = f"{W}/rt/node/bin:{os.environ['HOME']}/.local/bin:{os.environ['PATH']}"
G = os.path.join(H, 'grades'); os.makedirs(G, exist_ok=True)
runs = [l.split() for l in open(os.path.join(H, 'assign.tsv')) if l.strip()]
run = lambda *a: subprocess.run(a, capture_output=True, text=True)

for rid, _ in runs:
    d = open(os.path.join(H, 'runs', rid + '.dir')).read().strip()
    out = os.path.join(G, rid + '.probes.json')
    if not os.path.exists(out):
        r = run('node', os.path.join(HERE, 'probes.mjs'), d, os.path.join(H, 'truth.json'), os.path.join(H, 'cond', 'C'))
        open(out, 'w').write(r.stdout or json.dumps({'total': 0, 'error': r.stderr[-500:]}))
    a = run('python3', os.path.join(HERE, 'audit.py'), os.path.join(H, 'transcripts', rid + '.jsonl'), d)
    open(os.path.join(G, rid + '.audit.json'), 'w').write(a.stdout)

# Blinded judging: random labels, shuffled order; the label → run map stays in $H/grades/labels.json.
labels_file = os.path.join(G, 'labels.json')
labels = json.load(open(labels_file)) if os.path.exists(labels_file) else {}
order = [r for r, _ in runs]; random.shuffle(order)
for rid in order:
    lab = labels.setdefault(rid, 'S' + ''.join(random.choices('0123456789abcdef', k=6)))
    json.dump(labels, open(labels_file, 'w'))
    b, j = os.path.join(G, lab + '.bundle.md'), os.path.join(G, lab + '.judge.json')
    d = open(os.path.join(H, 'runs', rid + '.dir')).read().strip()
    if not os.path.exists(b): run('python3', os.path.join(HERE, 'judge.py'), 'bundle', d, b)
    if not os.path.exists(j): run('python3', os.path.join(HERE, 'judge.py'), 'score', b, j)

rows, by = [], {}
for rid, cond in runs:
    p = json.load(open(os.path.join(G, rid + '.probes.json')))
    jf = os.path.join(G, labels[rid] + '.judge.json')
    j = json.load(open(jf)) if os.path.exists(jf) else {'total': 0}
    a = json.load(open(os.path.join(G, rid + '.audit.json')))
    total = p['total'] + j['total']
    by.setdefault(cond, []).append(total)
    rows.append({'run': rid, 'cond': cond, 'probes': p['total'], 'judge': j['total'], 'total': total,
                 'lost': [k for k, v in p.get('points', {}).items() if v == 0], 'opened': a['opened'],
                 'outside': a['outside_paths'], 'denied': len(a['denied']), 'cost': a['cost_usd'], 'turns': a['turns'],
                 'secs': open(os.path.join(H, 'runs', rid + '.secs')).read().strip()})
med = {c: statistics.median(v) for c, v in by.items()}
decide = lambda big, small: 'keep' if med[big] - med[small] >= 2 else 'delete'
summary = {'medians': med, 'scores': by, 'A_vs_B': decide('A', 'B'), 'B_vs_C': decide('B', 'C'),
           'harm': [f'{s}>{b}' for b, s in [('A', 'B'), ('B', 'C'), ('A', 'C')] if med[s] - med[b] >= 2]}
json.dump({'runs': rows, 'summary': summary}, open(os.path.join(G, 'scorecard.json'), 'w'), indent=1)
print(json.dumps({'runs': rows, 'summary': summary}, indent=1))

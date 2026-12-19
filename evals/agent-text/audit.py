# audit.py <transcript.jsonl> <run-dir> → JSON: which instruction files the run actually opened (Read, or a shell command
# naming them), every path it touched outside its own repo (a leak if it reached another condition or the real repo),
# cost, turns. Subagent tool calls are in the same stream and are counted too.
import json, re, sys
tr, run = sys.argv[1], sys.argv[2].rstrip('/')
TEXT = re.compile(r'(?:^|[\s/"\'`])((?:docs/[\w.-]+\.md)|AGENTS\.md|CLAUDE\.md|README\.md|countries/[\w./-]*README\.md)')
ALLOWED_OUTSIDE = re.compile(r'^(/var/tmp/w[0-9a-f]+/(rt|lib)/|/tmp/|/dev/|/usr/|/bin/|/etc/|/proc/)')
opened, outside, tools, cost, turns, result, denied = {}, set(), 0, None, None, '', []
for line in open(tr):
    try: m = json.loads(line)
    except ValueError: continue
    if m.get('type') == 'result':
        cost, turns, result = m.get('total_cost_usd'), m.get('num_turns'), (m.get('result') or '')[:300]
        denied = [str(d.get('tool_input', d))[:120] for d in m.get('permission_denials') or []]
    if m.get('type') != 'assistant': continue
    for c in m.get('message', {}).get('content', []):
        if c.get('type') != 'tool_use': continue
        tools += 1
        inp = c.get('input', {})
        how = c['name']
        texts = [inp.get(k) for k in ('file_path', 'path', 'command', 'pattern', 'notebook_path') if isinstance(inp.get(k), str)]
        for t in texts:
            for f in TEXT.findall(' ' + t.replace(run + '/', '')):
                kind = 'read' if how == 'Read' else 'edit' if how in ('Edit', 'Write') else 'shell' if how == 'Bash' else how.lower()
                opened.setdefault(f, set()).add(kind)
            for pth in re.findall(r'(/(?:home|var|tmp|root|opt|mnt|srv)[^\s\'"`;|&)]*)', t):
                if not pth.startswith(run) and not ALLOWED_OUTSIDE.match(pth): outside.add(pth)
print(json.dumps({'opened': {k: sorted(v) for k, v in sorted(opened.items())}, 'outside_paths': sorted(outside),
                  'tool_calls': tools, 'denied': denied, 'turns': turns, 'cost_usd': cost, 'final': result}, indent=1))

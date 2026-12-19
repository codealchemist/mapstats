#!/bin/bash
# run.sh <cond-repo> <run-id>: one fresh, isolated agent run. The repo it works in has a single commit (no history,
# no branches), sits in a random directory, and loads no user settings, plugins, skills or MCP servers. Writes the
# transcript to $H/transcripts/<run-id>.jsonl; the run directory is recorded in $H/runs/<run-id>.dir.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; source "$HERE/.paths"
cond="$1"; id="$2"
dir="$W/$(head -c4 /dev/urandom | od -An -tx1 | tr -d ' \n')/repo"
mkdir -p "$dir" "$H/transcripts" "$H/runs"
git -C "$cond" archive HEAD | tar -x -C "$dir"
cd "$dir"
ln -sfn "$W/lib/node_modules" node_modules
git init -q && git add -A && git -c user.name=dev -c user.email=dev@example.com commit -qm "Initial commit"
git config user.name dev && git config user.email dev@example.com
mkdir incoming && cp "$H/incoming/"* incoming/ && echo incoming/ >> .git/info/exclude
echo "$dir" > "$H/runs/$id.dir"
start=$(date +%s)
PATH="$W/rt/node/bin:$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin" timeout 75m claude -p "$(cat "$HERE/task.md")" \
  --model sonnet --output-format stream-json --verbose \
  --permission-mode acceptEdits --permission-prompts none \
  --allowedTools Read Edit Write 'Bash(npm *)' 'Bash(npx *)' 'Bash(node *)' 'Bash(git *)' 'Bash(ls *)' 'Bash(cat *)' \
    'Bash(head *)' 'Bash(tail *)' 'Bash(grep *)' 'Bash(find *)' 'Bash(wc *)' 'Bash(diff *)' 'Bash(mkdir *)' 'Bash(cp *)' \
    'Bash(mv *)' 'Bash(sed -n *)' 'Bash(sort *)' 'Bash(echo *)' 'Bash(pwd)' \
  --setting-sources project --strict-mcp-config --disable-slash-commands \
  --no-session-persistence --max-budget-usd 15 \
  > "$H/transcripts/$id.jsonl" 2> "$H/transcripts/$id.err" || echo "exit $?" >> "$H/transcripts/$id.err"
echo $(( $(date +%s) - start )) > "$H/runs/$id.secs"

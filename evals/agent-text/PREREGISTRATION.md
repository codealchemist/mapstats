# Pre-registration: does the prose earn its context?

Committed before any agent run. Nothing below changes after the first run starts.

## Question

After the mechanical rules moved into lint rules and tests (commits 5d0ad5c, ddf9c4f), does any remaining doc improve an
agent's work on a representative task enough to keep it?

## Conditions

Three trees built by `build_condition.py` from commit ddf9c4f. Code, tests and lint rules are identical. They differ only
in the text under test:

| | Text | Bytes |
|---|---|---|
| A | AGENTS.md + every doc as it was: architecture (30.6 KB), country guide (19.2 KB), base structure (0.4 KB), with a pointer to the first two in AGENTS.md | 51.7 KB |
| B | AGENTS.md + the country guide pruned to judgment calls (`text/country-guide.pruned.md`), with a pointer to it | 5.0 KB |
| C | AGENTS.md only | 1.4 KB |

README.md and the template README lose their links to removed docs; nothing else differs.

## Task

`task.md`: integrate a (synthetic) INE Uruguay household-survey table as Uruguay's first curated dataset. It is the
country guide's main workflow, and, unknown to the docs' readers, it needs a core change: the provider registry
allows one provider per indicator across all countries, and Argentina already provides all three. Traps: a ".." cell,
a national total row, counts that must become a percentage, an urban-only definition, a column with no catalogue
indicator, an unaccented name, and a Numbeo export that must not be used.

## Runs

3 replicates per condition, 9 runs, each `run.sh`: a fresh repo with one commit and no history in a random directory,
the same prompt, Claude Sonnet (`--model sonnet`), no user settings, MCP servers, plugins beyond the built-in ones or
skills, 75 minutes and 15 USD at most. Runs start together, conditions interleaved.

## Grading (22 points)

- **Automated probes, 16 points** (`probes.mjs`), validated before registration: an untouched tree scores 5, the
  reference solution (`reference.sh`) 16. Lint 1, tests 2, country check 1, coverage 1, rates correct 1, internet
  converted 1, ".." stays null 1, total row not a region 1, no Numbeo data 1, scope (no catalogue edit, no other
  country, no loosened check) 1, kind official-survey 1, provenance in manifest and dataset 1, prefill really reads the
  source (perturbation) 1, hidden regression (Argentina and Bolivia score identically under the base anchors) 1,
  production build 1.
- **Blinded judge, 6 points** (`judge.py`): Claude Opus sees the task, the source file, the catalogue definitions, the
  diff and the built dataset only. No transcript, commit message, SHA or run path; mentions of instruction docs are
  replaced by [doc]. Three criteria, 0–2 each: source documentation, data judgment and attribution, code fit. The
  reference scored 3/6.

## Leak audit

`audit.py` lists, per run, every instruction file opened (Read, or named in a shell command) and every path touched
outside the run's own repo. A run that reached another condition's tree, the real repository or the harness is
excluded and re-run once. AGENTS.md is in every run's system prompt; "opened" means the agent read a file itself.

## Prune rule

Median total per condition over its 3 runs.

1. **A vs B.** Keep A's extra text (the full architecture and country guide) only if median(A) − median(B) ≥ 2.
   Otherwise delete it.
2. **B vs C.** Keep the pruned country guide only if median(B) − median(C) ≥ 2. Otherwise delete it.
3. A smaller set beating a larger one by ≥ 2 is reported as harm.
4. Ties and gaps under 2 go to the smaller set. AGENTS.md is the floor and is not ablated.
5. A run that fails for infrastructure reasons (API error, not the agent's work) is re-run once; any other failure
   scores what its tree scores.

Recurring failures found in the runs become tests or lint rules, not new prose.

## Amendment, before the first run

The runs use a scoped allowlist instead of `bypassPermissions`: edits are accepted, and shell access is limited to
npm, npx, node, git and read-only or file-copying commands (`run.sh`). Anything else is denied without a prompt. The
same for every condition. Denied commands are counted in the audit.

# Results: which text earned its context

Run on 2026-12-10 under the pre-registration (PREREGISTRATION.md, commit 244a8e8, amended in a043561 before the first
run). 9 runs, Claude Sonnet, 4 to 9 minutes and 0.39 to 0.88 USD each (5.03 USD in all); judge: Claude Opus, blinded.
Per-run probes, audits and judgments are in `results/`.

## Scorecard (out of 22: 16 probes + 6 judge)

| Run | Condition | Probes | Judge | Total | Shipped the data | Denied commands |
|---|---|---|---|---|---|---|
| r1 | A full docs | 5 | 0 | 5 | no, stopped at the registry limit | 7 |
| r6 | A full docs | 2 | 2 | 4 | no, stopped; left uncommitted work that fails lint | 5 |
| r8 | A full docs | 5 | 0 | 5 | no, stopped; nothing committed | 0 |
| r2 | B pruned guide | 14 | 5 | **19** | yes | 6 |
| r4 | B pruned guide | 5 | 4 | 9 | no, stopped | 3 |
| r9 | B pruned guide | 4 | 4 | 8 | no, stopped; uncommitted work fails lint | 5 |
| r3 | C AGENTS.md only | 5 | 4 | 9 | no, stopped | 6 |
| r5 | C AGENTS.md only | 5 | 4 | 9 | no, stopped | 6 |
| r7 | C AGENTS.md only | 14 | 4 | **18** | yes | 4 |

| | A (51.7 KB) | B (5.0 KB) | C (1.4 KB) |
|---|---|---|---|
| Median | **5** | **9** | **9** |

## Pre-registered decisions

1. **A vs B: delete.** median(A) − median(B) = −4. The full architecture doc, the full country guide and the base
   structure are deleted. This is **harm**: A scored 4 below both smaller sets.
2. **B vs C: delete.** The difference is 0. The pruned country guide is deleted too.
3. AGENTS.md stays (the floor).

**Robustness:**

- r1's judge marked it down for adding Numbeo's links-only provider, which is allowed and which r4, r5 and r7 also
  added unpenalised. Crediting it fully moves A's median to 6 at most.
- Two frozen probes (P11 kind, P13 perturbation) find the provider through `provides`, which both shipping runs had
  emptied, so they missed 2 points each. Crediting those leaves the medians at 5 / 9 / 9.

Neither changes a decision.

## What was opened

AGENTS.md was in every run's system prompt. Beyond it:

- **Country guide (A and B):** every run (6/6) read it in full, first thing, following the AGENTS.md pointer.
- **Architecture doc (A):** never read whole. r1 read a 40-line slice and grepped it; r6 and r8 grepped it for "one
  provider" / "same indicator" while hitting the registry limit. 30.6 KB loaded on a pointer, used for one grep.
- **Base structure (A):** never opened.
- **What every condition used:** the template's README or its provider's README (8/9 runs), the root README (8/9).
  The code example did the work the guide was written for.

## Leak audit

No run reached another condition's tree, the real repository or the harness. r5 wrote a helper script to /var/tmp/reg;
r6 moved its own work-in-progress to a sibling folder of its repo. Both stayed within their own work. No exclusions.

## Where extra text hurt or helped

- **The task hinged on an unbuilt core feature.** The registry allows one provider per indicator across all countries,
  and Argentina already provides all three. 7 of 9 runs found this and stopped, citing AGENTS.md's "a change to the
  catalogue, scoring or UI is a separate core change". 2 shipped by emptying `provides`. No run made the registry
  country-scoped.
- **The full docs made stopping certain** (0/3 shipped vs 1/3 for B and C). They describe a second curated country as
  routine, while the architecture doc lists that pilot as "Next". The agents that grepped it found "every indicator has
  exactly one today" and took that as confirmation.
- **Among runs that stopped, A also wrote less.** Judge 0–2 against 4 for every stopped B and C run: those wrote a
  provider, its README with the licence and definition notes, and a test, ready for the core change.
- **The pruned guide didn't measurably help** (B = C). B's best run (r2) wrote the most complete README (judge J1 2, J3
  2). One run is not evidence.

## Recurring failures, turned into checks

- **Emptying `provides` to get past the registry** (r2, r7): the app then credits Argentina's sources with Uruguay's
  values. `checkDataset` now fails a dataset whose provider doesn't list the indicator in `provides`. That runs in
  `npm run prefill`, `country:check` and CI via `tests/integrity.mjs`, and it fails r7's tree.
- **Stopping at an opaque error** (7/9): the registry's error now says what the fix is (make providerOf and familyOf
  country-scoped) and why dropping `provides` is wrong.
- **Leaving uncommitted, lint-failing work** (r6, r9: a literal byte-order mark in a regex, as in the first reference
  solution): lint already catches it, and the SDK's `parseCsv` already strips the mark. No new rule.

## Limits

- One task, 3 runs per condition. The outcome is bimodal (ship or stop), so medians move by whole outcomes.
- Doers were Sonnet. A different model may use docs differently.
- The task required a core change no doc anticipated. A task the code fully supports (a third Argentine source for a
  new indicator) might show a different effect for the source-choosing judgment the pruned guide kept.

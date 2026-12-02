# Row table: <product> battery, run <run-id>

Pinned build id: <full id> (short <8 chars>), read from <header / version file / footer> at <time, owner time zone>.
Environment: <test URL> only. Never production.
Owner of this table: <spec writer seat>. Last edited: <date>. Table version: <n>.

This table has seven parts. Parts 1 to 3 are the rows. Parts 4 to 7 enforce coverage and real data. A table with a blank in parts 4 to 7 is not ready for a walk, and not ready for the gate.

Key. Surface: <e.g. G = guided, C = chat, API>. "G+C" means two walks and two spec runs.
States: `new`, `pre-proof`, `proved`, `pre-incomplete` (edit this list per product, from the state machine plate).
Row type: `main`, `edge`, `negative`.
Derived by: `P` (primary method: plates, options, pairings), `S` (cross-check: decomposed from existing specs), `P+S`.
Reads: numbers from KIT.md section 6. Every edit row lists 3, 4, 8 and 9.
Real data: `real` only. A row whose input is synthetic, seeded, mocked or invented is not allowed in this table (KIT.md section 5.6). Write `gap` when the real file does not exist yet.

## Part 1. Samples (the real sample set)

Every runnable row takes its input from this table. The folder is the real sample set on the box (named in the product profile). Never committed.

| Alias | Real file(s) (names in the profile or the private notes, not here if they hold names) | Exists on the box (checked, date) | In the sample set | What it is, by structure | Input type | Rows that use it |
|---|---|---|---|---|---|---|
| S1 | <real file> | yes <date> | yes | <one page, one address block, list of N rows> | sample file | |
| S2 | gap: needs <real file the owner must add> | no | no | | | gap rows |

Unwired files (in the set, used by no row): <list or "none">. Each one gets a row or a reason.

## Part 2. Rows

One line per row. All cells filled before the first walk, except Status.

| Row id | Surface | State | Input type | Sample alias | Real data | Path (one line) | Edit / kind | Row type | Expected end state | Reads | Derived by | Source ids (plate, option, pairing, path, table row) | Chain | Notes / holds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B0-01 | | new | sample file | S1 | real | | create | main | | 3,4,6,8 | P+S | | B0 chain 1 | |

Phase order: B0 baseline, B1 no-op edits, B2 and later single-field, compound, replace, reload and lifecycle, heavy last. Ids are stable and never renumbered.

### Row rules this table enforces

1. `Real data` is `real` and `Sample alias` exists in Part 1 with "Exists on the box: yes". Otherwise the row is a named gap in Part 3.
2. `Expected end state` is written before the walk and is never edited to fit the screen.
3. `Reads` is not empty. Edit rows include read 8 (server read-back) and read 9 (mark count).
4. `Derived by` and `Source ids` are not empty, and each source id exists in the options inventory, the pairings file, the path matrix or the plates list.
5. Every phase has at least one `edge` and one `negative` row, or a one-line note on why not.

## Part 3. Named gaps and exclusions

| Row id | What is missing | Real file it needs, or "no real file" | Spec state (`test.skip` message) | Owner accepted? (date, who) |
|---|---|---|---|---|
| | | | | |

Exclusions (a combination that cannot occur, with the product rule and its source):

| Combination | Why it cannot occur | Source (plate, option line, code cite) |
|---|---|---|
| | | |

## Part 4. Derivation record

Fill the primary method first. The cross-check second. Then the diff log.

### Primary method (`P`): plates, options, pairings

| Plate id | Plate type | Front or back end | Options pulled (ids from OPTIONS-INVENTORY.md) | Pairings made (ids from PAIRINGS.md) | Rows made |
|---|---|---|---|---|---|

### Cross-check (`S`): decompose the existing specs

| Test file / test name | Real files it drops | Flow | Phase reached | Helpers called | Real or `not real` (synthetic, seeded, mocked) | Rows it became |
|---|---|---|---|---|---|---|

Path matrix (real drop path by phase). Score FULL, PARTIAL, SHORT or GAP with spec file and line as evidence:

| Path id | Drop (sample aliases) | Split / mail shape | A create to proof | B edit before proof | C edit after proof | Rows |
|---|---|---|---|---|---|---|

### Diff log (rows found by only one method)

| Row | Found by (`P` or `S`) | Why the other one missed it | Action (added, dropped with reason, merged) |
|---|---|---|---|

## Part 5. Coverage check (KIT.md section 5.5). Run after the diff and again before the gate.

| # | Check | Checked | Missing | List of missing (ids) | Resolved by (row id or exclusion) |
|---|---|---|---|---|---|
| 1 | Flows with at least one row on each surface | | | | |
| 2 | Option values with at least one row per allowed state | | | | |
| 3 | Pairings (retained) with at least one row per allowed state; excluded ones have a reason | | | | |
| 4 | Input type by path by state cells have a row, an exclusion or a named gap | | | | |
| 5 | States and transitions each reached by a row | | | | |
| 6 | Rows with reads listed (edit rows include 8 and 9) | | | | |
| 7 | Rows with a real sample that exists and is in the set | | | | |
| 8 | Shared helpers used by at least one row per path they serve | | | | |
| 9 | Phases with at least one edge and one negative row | | | | |
| 10 | Rows and source ids trace both ways (every row has a source, every source has a row or an exclusion) | | | | |

Input type by path matrix (fill every cell with a row id, `excl: <reason>` or `gap: <file>`):

| Path or flow | sample file | CSV | manual entry | chat message | multi-file | heavy file | empty or missing input |
|---|---|---|---|---|---|---|---|

Option by row matrix (one line per option value, then the row ids that exercise it, per state):

| Option id | Value | Before / pre-proof rows | After / proved rows | Excluded because |
|---|---|---|---|---|

## Part 6. Real data audit

| Check | Result | Evidence |
|---|---|---|
| Every runnable row names a real sample alias | | grep of the table |
| Every alias resolves to a file in the sample set on the box | | `ls` count only, no names pasted |
| No seeded, mocked or synthetic input in any spec for these rows | | spec grep |
| No sample or private copy is tracked by git | | `git status` / `git ls-files` count |
| Missing files skip with a message | | spec grep |

## Part 7. Status per row (fill during the run)

| Row id | STEPS file | Walk log | Build id | Walk result | Spec head sha | Spec result | Class if red | Verdict |
|---|---|---|---|---|---|---|---|---|

Counts and aliases only: no customer data.

Source: KIT.md sections 5 and 6 (primary method 5.2, cross-check 5.3, diff 5.4, coverage 5.5). Built from /workspace/packets/controller-walk-plan-2026-11-12/PLAN.md section 2 (row tables, key, samples, From column), /workspace/packets/pos-edit-matrix-2026-11-09/SAMPLE-COVERAGE.md (path matrix with FULL, PARTIAL, SHORT, GAP and spec lines) and MATRIX.md (option by phase), and /workspace/wt-ade24918-battery/e2e/chain-coverage/SKILL.md section 1 (coverage matrix, named gaps).

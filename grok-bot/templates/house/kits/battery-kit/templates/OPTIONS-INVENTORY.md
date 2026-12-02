# Options inventory: <product>, run <run-id>

Every configurable thing in the product, pulled from the plates (KIT.md section 5.2, step 2). Front end: every screen, control, toggle, option and default. Back end: API parameters, job fields, state machine states and transitions, flags, limits and defaults. One line per option. One option per line means one decision.

Build id read for this inventory: <id>. Plates used: <ids from PLATES.md>.

| Opt id | Option (plain name) | Side | Plate id and cite | Where it lives in the front end (screen, control, test id or label) | Where it lives in the back end (API param, job field, state, flag) | Values (include empty, min, max, unset, default) | Depends on (option ids) | Overrides or resets (option ids) | Excludes (option ids, with the product rule) | Writes server state? (yes / no / server-only) | Allowed states (new, pre-proof, proved, ...) | Real input needed | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| O1 | | front | | | | | | | | | | | |
| O2 | | back | | | | | | | | server-only | | | |

## Lifecycle and state machine

| Id | State or transition | From | To | Trigger (control or event) | Plate id | Rows (filled by coverage check) |
|---|---|---|---|---|---|---|
| T1 | | | | | | |

## Flags, limits and defaults

| Id | Name | Default | Who flips it | Effect | Plate id | Rows |
|---|---|---|---|---|---|---|

## Input types the product accepts

| Id | Input type (sample file, CSV, manual entry, chat message, multi-file, heavy file, empty or missing) | Paths that accept it | Paths that refuse it (rule) | Real sample alias |
|---|---|---|---|---|

## Checks before this file is used

1. Every control on every front end plate has an option line, or a note that it is display only.
2. Every field on the job record plate has an option line. A field no screen writes is marked `server-only`.
3. Every exclusion names the rule and where it was read.
4. Every value list has its empty, minimum, maximum, unset and default value, or says why not.
5. No customer data. Values are named by role, not copied from a sample.

Source: KIT.md section 5.2. The first version of this idea is the option inventory O1 to O18 in /workspace/packets/pos-edit-matrix-2026-11-09/MATRIX.md section 2 (stored fields, writers, derived state). This template adds the front end side, the back end side, plates, values, exclusions and states.

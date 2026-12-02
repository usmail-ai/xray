# Pairings: <product>, run <run-id>

Built from OPTIONS-INVENTORY.md by crossing the options along each plate's path (KIT.md section 5.2, steps 3 to 6). Pairwise is the minimum: every value of each option appears with every value of every other option on the path at least once, except pairs the exclusions rule out. Known risky triples get all their value combinations.

## Part 1. Pairwise pairings

One block per plate path.

### Plate <id>: <pipeline name>. Options on the path, in order: <O?, O?, O?>

| Pair id | Option A = value | Option B = value | State(s) it can occur in | Status (retained / excluded) | If excluded: the rule and its source | Rows (ids) |
|---|---|---|---|---|---|---|
| PW-001 | O1 = <v> | O2 = <v> | pre-proof, proved | retained | | |

Pair count check: options on path <n>, values per option <list>, pairs expected <n>, pairs listed <n> (retained <n>, excluded <n>). The numbers must match.

## Part 2. Pairings across plates (joins)

Options on different plates that share a job field, a state or a flag are crossed at the join.

| Pair id | Join (shared field, state or flag) | Plate A option = value | Plate B option = value | States | Status | Rows |
|---|---|---|---|---|---|---|

## Part 3. Risky triples

A triple is listed when three options interact on a path or have failed before. List all value combinations of the triple.

| Triple id | Options | Why it is listed (failure link, plate cite, product rule) | Value combinations (count) | States | Rows |
|---|---|---|---|---|---|
| TR-001 | O?, O?, O? | | | | |

## Part 4. Edge and negative pairings

| Id | Kind (edge / negative) | Options and values | Expected behavior | States | Real input (alias) | Rows |
|---|---|---|---|---|---|---|

Edge: empty, minimum, maximum, boundary, heaviest real file. Negative: a blocked or invalid choice refused with a plain message, a double click, a reload mid-action, sign-out with an edit pending, a lost network (only if the owner allows it).

## Part 5. Hand walk record

Each retained pairing in each state is hand walked into a STEPS file. The walk can add, split or remove a pairing. Log the change.

| Pair or triple id | State | Row id | STEPS file | Build id | Walk result | Change to pairings or plate (and why) |
|---|---|---|---|---|---|---|

## Rules

1. Exclusions are listed with their reason. Nothing is dropped silently.
2. Each row in the row table cites its pairing id in `Source ids`. Each retained pairing has a row per allowed state.
3. Real input for every pairing, from the real sample set. Pairings with no real file are named gaps.
4. Pairings are regenerated when a plate or the options inventory changes.

Source: KIT.md sections 5.2 to 5.5. Pairing idea from the pairings table in the product's setup-controller issue (read through /workspace/packets/controller-walk-plan-2026-11-12/PLAN.md section 1, table T1) and the option by phase matrix in /workspace/packets/pos-edit-matrix-2026-11-09/MATRIX.md section 3. The pairwise and triple rules are new in this kit.

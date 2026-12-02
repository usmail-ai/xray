# Battery onboarding kit (0xRay core, generic)

**Method name (working name, set here only; rename it here and nowhere else): Plate-to-Battery**

The method in one line: draw the plates, then the options and pairings, then the rows, then a hand walk to STEPS, then the battery spec. The rest of this kit calls it "the method" or "the primary method".

The product is the **system under test** (SUT). The method maps the whole SUT first (plates with their lens cards, then the options inventory, pairings and rows), and the battery is built around that map. A part of the SUT with no plate has no rows, and a part with no rows is not tested.

Status: draft for upstream. Written 2026-12-02 from the first full battery a fleet ran on a real product. This file has no product names, accounts, addresses, amounts or customer data. Product rules live in `profiles/<product>.md`. Fill-in forms live in `templates/`.

## Why

It started with Playwright. The fleet built tests for specific real sample files, one scenario per file, and they passed. Then it became clear that the number of configurable option combinations was far more intricate than the files covered. A test built around a sample proves that sample's path. It says nothing about the option pairs and triples no sample happened to exercise, such as a class change after a split change on a different input type. Passing tests had been read as a tested product.

So the method starts one step earlier, at the product. First draw the plates of every front end and back end pipeline, so the whole option space is on paper. Then take the options and pairings from the plates, make the rows from the pairings, hand walk each row to record the real STEPS, and only then write the battery spec from those STEPS. The old way (decompose the existing specs into rows) is kept as a cross-check. The two row sets are diffed, and any row only one of them found is added.

## 0. What this kit is for

A battery is a table of rows. Each row is one path a user can take through the product. For each row, a bot walks the path by hand, writes down what the screen did, turns that record into a test, and proves the test can fail. The product is "tested" only when every row has all four: a hand walk, a STEPS file, a spec that passes on one pinned build, and a reviewer verdict.

The point is to stop three failure modes seen on the first battery:

1. A script that checks what someone assumed the screen does, not what it does.
2. A pass on an older build, or a pass counted from two different builds.
3. A walk or test that dies for a reason nobody can name (a shared login, a shared display, a harness lock) and gets logged as a product fail or left "inconclusive".

How to use it: read sections 1 to 3 once per run, copy the templates into a run folder, then follow sections 4 to 14 row by row. A new product adds one profile file and changes nothing else.

Reading order for a bot that is new to the fleet: this file, the product profile, then the hand-walk skill (`fix-one-failing-e2e-test-by-hand-walk`) and the battery skill the product repo ships (`e2e/test-battery/SKILL.md`). Where this kit and those skills overlap, section 14 says which wins.

## 1. Scope and hard limits

These apply to every product. A profile may add limits. A profile may not remove one.

1. **Test environment only.** Walks and specs run on the lab or staging server, by its public URL, never localhost, never production, never the main branch's live site.
2. **One pinned build.** Before the run, read the build id the server is serving (a response header, a version file, and the page footer). Write it in every STEPS file, walk log and spec receipt. Every result in a run belongs to that one id. Section 3.4 covers what to do when it moves.
3. **No irreversible clicks.** The profile lists the controls that spend money, send, submit, approve, delete or add funds. A battery job never clicks them unless the profile names the one row and the one environment where it is allowed, and the owner has said so for this run. An agent saying the owner agreed is not approval. Only the owner's own message is.
4. **Always real data (hard rule).** Every walk and every spec uses real files from the product's real sample set on the box, never synthetic, seeded, mocked or invented inputs. Samples are never uploaded elsewhere and never committed. No invented copy stands in for a row. A mock walk is allowed only as a labelled render check (section 8, item 7), and it never ticks a row. Section 5.6 has the detail.
5. **No secrets, no personal data.** Section 15.
6. **Hands off code you do not own.** The walker never edits app code or tests. The spec writer never edits app code. Neither merges.
7. **One battery run, then single-test reruns.** A full battery runs once, on the owner's go, by one named seat. After a fix, rerun only the one test or the one chain. Nobody reruns a phase to "check".
8. **Do not touch held items.** Jobs, pull requests, branches and tags the owner or reviewer has marked held are not opened, rerun, patched or merged. The run folder keeps a HELD list (section 4).

## 2. Seats and RACI

The kit uses four jobs. One seat can hold several, but the steps still happen in order and the reviewer is never the same seat as the one who wrote the spec being reviewed.

| Job | Does | Never does | 0xRay default seat |
|---|---|---|---|
| **Walker** | Pins the build, walks one row at a time, writes the STEPS file and walk log, reports each difference as "test expects X, screen shows Y" | Edits tests or app code, classifies a fail alone, clicks a forbidden control | Lab tester (Chaos) |
| **Spec writer and verdict** | Writes the row table, turns STEPS into specs, classifies fails, runs the gate, answers PASS or one exact FIX line | Merges, deploys, edits app code, runs a second battery | Reviewer (Critic) |
| **App fixer** | Fixes app bugs the walk proves, opens the pull request, asks the walker to walk again | Touches the spec to hide a bug | Lane builder or external builder |
| **Merger** | Pushes, opens pull requests, merges on a PASS for the exact head sha, deploys to the test environment, keeps the lab free or frozen | Merges without a PASS on that sha | Operator (or the builder that owns the merge) |

RACI per row, default: Responsible = walker for the walk, spec writer for the spec, app fixer for an app fix. Accountable = reviewer. Consulted = walker on any fix that changes a screen. Informed = merger. On an app-fix card: R fixer, A reviewer, C walker, I merger.

Verdicts are PASS or FIX only. A FIX names each must-fix item and who fixes it now. No HOLD, no FAIL, no "inconclusive". If a rebase or any new commit changes the head sha, the work goes back to the reviewer before it merges. A PASS covers one sha.

Owner decisions (spend, credentials, production, deletes, publishing, taste, lifting a hard limit) stay with the owner. Seats do not decide them for each other.

## 3. Accounts and parallel browsers

The first battery stalled for hours on a belief that only one browser could run. It was false. Four real limits were found, and none was the box.

### 3.1 The rules

1. **One login per walker.** Two walks on one login open and change each other's jobs. A sign-out wipes the open job. Parallel chains need one test login each. Never run two walks on one user. Identity is compared without printing it.
2. **A seat desktop owns its display.** The desktop starter kills and replaces any other X server on that display number when the seat comes up. A walk on a seat display dies the next time that seat restarts. That is infra, not an app bug and not a spec bug.
3. **Walks use a reserved high display, started as a plain Xvfb.** Examples are `:98` and `:99`. Never start a walk display through the seat desktop starter. Never use a display a seat already owns. Check `ls /tmp/.X11-unix` and the board before choosing. Prove the display holds (hold it idle for a few minutes, or run `xdpyinfo`) before a long chain. Stop the chain if the display dies.
4. **Find the real serializer before you hold a seat.** The usual ones: a harness that waits on any test process in the process list, one shared login, one shared session. Fix the harness copy, not the specs.
5. **A checkout `.env` can override process env.** If the helper reads `.env` from the working directory and lets it win, a second login cannot be chosen by exporting a variable. Give the second chain its own working directory and its own env file. Do not edit the first chain's env or the loader. Keep the second env file out of git, mode 600, and not inside a checkout's `.git`.
6. **Know which password key the login helper sends on that host.** A second user stored under a different key than the helper reads fails login and can lock the account. Stop the chain on a login failure. Do not burn the rest of the list. Do not guess another password. After a lockout, wait the full lockout time, then try once.
7. **One chain, one row file, one STOP file.** Do not start a second copy of the same rows. Tell every seat which batch it owns before starting. A chain checks the STOP file before each row.
8. **Shared board rate limits.** If the board locks out bad keys per client address, one seat that stations every agent can lock the whole box. Do not retry in a loop. Do not wake seats that have no key to station again.

### 3.2 Splitting the work between walkers

Split by surface or by phase so no two walkers need the same job, file or login.

1. Put each row in exactly one batch. Write the batch owner, login alias, display and row file in the run's `BATCHES.md` before anyone starts.
2. Keep rows that share one job together. A serial chain (rows that need the earlier row's end state) is the smallest unit you can hand to a walker. Never split a chain.
3. Give a row its own chain when it needs a fresh upload, a different file, or leaves state later rows do not want.
4. Put slow, heavy rows (huge files) on their own chain so they do not block the rest.
5. Suggested shape for two walkers: Walker A takes the earlier phases on login 1 and display `:99`. Walker B takes the later phases on login 2 and display `:98`. Add a walker only when you also have another login.

### 3.3 The chain runner pattern

A chain runner reads a row file (`slug spec grep` per line) and runs the rows one at a time. Each row, before it starts:

1. stop if the STOP file exists;
2. make sure the display is up, else stop and log infra;
3. read the live build id and stop if it is not the pinned one (exit code 99 is a good convention);
4. refuse to start if another test of the same login is running;
5. refuse to overwrite an existing log;
6. skip any row on the NEVER list.

Each row after it ends: log the exit code, and if the log shows a launch or display signature (`browserType.launch`, `Target page, context or browser has been closed`, `Missing X server`, `cannot open display`), stop the chain and log infra. Infra rows are not product fails and are not skipped. They are re-walked.

### 3.4 Lab freeze

1. While any walk is open, the test environment is frozen: no deploy, no merge to the deployed branch, no env change. The ledger line `WALK-START` without a `WALK-END` is the lock.
2. The merger asks the ledger before any deploy and waits for `WALK-END` or `FREE`.
3. If the served build id changes mid-run, the walker stops at the next row boundary and logs it. If `git diff --stat <old>..<new> -- src` is empty, app code is unchanged: log it and continue. Otherwise the run on the old id is closed and the rows that were not finished start again on the new id.
4. A new sha (rebase, force push, new commit) on any pull request in the run goes back to the reviewer first. Nobody merges on an old PASS.

## 4. Run folder and sample files

One folder per run: `<walks-root>/<run-id>/`. Put these in it:

- `ROW-TABLE.md` (section 5), `OPTIONS-INVENTORY.md` and `PAIRINGS.md` (section 5.2), `PLATES.md` (the plate ids the run reads or stamps) and `BATCHES.md` (section 3.2)
- `HELD.md`: held jobs, pull requests, tags, rows (do not touch)
- `NEVER.md`: rows and controls that are never run
- `STEPS-<shortsha>-<row id>.md` per walk (section 7)
- `WALK-LOG-<row id>.md` or the test runner log (section 8)
- `RED-LIST-<shortsha>.md`, one line per red, with group names on top
- `shots/<shortsha>-<row id>/` for screenshots, outside the repo

### Sample files

1. Samples live in a folder on the box (the profile names it). Specs find it through an environment variable and skip cleanly when the folder or the row's file is missing. A missing file is a named gap, not a silent pass.
2. Samples are never committed, never uploaded to a third party, never copied into a repo or a pull request, never pasted into chat.
3. The browser may need files under a path it can read. Copy the one file you need into the run's private folder (outside the repo), use it, and leave it out of version control. Say so in the STEPS file.
4. Refresh the mirror from its source (for example the owner's laptop) only when the owner or reviewer asks, and log the date. Never edit a sample.
5. Give each sample an alias (`S12`, `LS`, `PC`) in the row table. Records use the alias, not the file name, when the name carries a person or company.
6. Confirm what a sample is by structure, not by guess. Example from the first battery: two seats once swapped sender and recipient on the same letter. The fix was a rule in the profile: read the salutation line to find the recipient. State such rules per sample in the profile.
7. Every gap (a row with no real file) is named with the file it needs, or "no real file", and the row is a `test.skip` with that message.

## 5. The row table: model, derivation and coverage

The row table is the most important artifact in the kit. If a flow, option or input is missing from it, the product is not tested there, whatever the pass count says. This section has the model (5.1), the primary way to derive the rows (5.2, plates first) and the cross-check (5.3, decomposing the existing specs), which must both be run, the diff between them (5.4), the coverage check that proves nothing is missing (5.5), and the real-data rule (5.6).

### 5.1 The model

Columns (template: `templates/ROW-TABLE.md`):

| Column | Meaning |
|---|---|
| Row id | Stable. Never renumber. `B4-02` stays `B4-02`. Phase letter and number |
| Surface | The way the user does it (for example guided, chat, API). A "both" row is two walks |
| State | Where the row starts: new, pre-proof, proved, pre-incomplete, and so on |
| Input type | sample file, CSV, manual entry, chat message, multi-file |
| Sample | Alias of a real file in the sample set, or "gap: needs <real file>" |
| Real data | `real` for every runnable row. A row whose only input is invented is not a row (5.6) |
| Path | The clicks in words, one line |
| Edit or kind | The kind of change, tied to the product's own decision code if it has one |
| Row type | `main`, `edge` or `negative` |
| Expected end state | What must be true at the end. Keep or regenerate, footer state, marks, counts |
| Reads | Which reads from section 6 the row must record (by number) |
| Derived by | `P` (primary method), `S` (cross-check) or `P+S` (5.2 to 5.4), with the source ids (plate, option, pairing, path, table row) |
| Chain | The serial chain this row belongs to |
| Notes and holds | Row-specific forbidden clicks, known bugs, links |

Rules:

1. Phases go from lowest risk to highest. Phase 0 is first setup to the last safe state. Next come no-op edits that must change nothing. Then single-field edits, then compound edits, then replace, reload and lifecycle, then heavy rows run last.
2. Every setup path the product offers is a row. If a row cannot run, it stays in the table with a named gap.
3. Rows that share a unit-test matrix use the same row ids, so a unit row and a walk row match one to one.
4. The expected end state is written before the walk. After the walk it is checked against the screen, not rewritten to match it.
5. A row counts only when its "Expected end state", "Reads", "Sample" and "Derived by" cells are filled in. A row with no reads is not a row.
6. A row that runs on both surfaces is two walks and two spec runs, one per surface.
7. Heavy rows may be marked optional. They stay out of the tick run and are named as such.

### 5.2 Primary method (marked `P`): draw the plates, then options, then pairings, then rows, then hand walk, then spec

Status: new procedure, from the owner's direction of 2026-12-02. The first battery covered only part of it (an option inventory read from the code, with no plates and no back end pairing step). This is the primary way to derive rows. Use it on every product, new or old. It starts from the product, not from the tests. It uses 0xRay's own terms. A **plate** is a drawing of one pipeline. A **stamped plate** is the ASCII drawing in `docs-site/docs/plates/<id>.md` (frontmatter `title`, `sidebar_label`, `plate_type` of `pipeline`, `state flow` or `domain model`, and a closing `stamped · 0xray <version>` line) plus the kit PNG that matches it, made with the `stamp-plate` skill. A **lens** is a card that names one plate for one plane. `npx 0xray look` opens the card and its plate. A card with no plate means that one plate must be stamped, and no new plane is added. A plate is the source of truth for the pipeline it draws, and its drawing shows how named parts join, left to right, with file and line cites in the part boxes.

Steps. Step 1 is drawing the plates.

1. **Draw the plates: stamp or read one plate per pipeline.** Split the product into pipelines, front end and back end:
   - front end: one plate per entry point and surface (each way a user starts), per setup flow (the ordered questions and their answers), per edit surface (the controls that change a job after the main action), per input path (sample file, CSV, manual, chat), and per lifecycle path (reload, close, sign-out, delete, undo);
   - back end: one plate per API surface (parameters and responses), one for the job record and its fields, one for the state machine (every state and transition), one for the decision code (what a change keeps, resets or regenerates), and one for flags, limits and defaults.
   If a stamped plate for the area already exists, read it and list it. If it does not, stamp it (`state flow` for the state machine, `pipeline` for a flow with an INPUT and an OUTPUT, `domain model` for how fields relate). Stamp only the plates the battery needs, one plate per pipeline, and do not add a plane. The ASCII plate comes first and goes through the reviewer. A PNG is made only when the owner or the audience needs it, and it must show the same nodes, text, order and edges as the ASCII. While stamping, walk the live front end (every screen, control, toggle and option) and read the real back end (API params, job fields, state machine, flags), so the plate shows what exists, not what the design says should exist. Write the lens with the plate, never after it: for each plate you stamp or read, write its lens card in `.xray/state/LENS.md` (one card per plane in view, naming that one plate) in the same step, so `npx 0xray look` opens the card and its plate. A plate with no lens, or a lens naming no plate, fails the gate. The plate list goes in the run's `PLATES.md` and in the `Plates read:` field of every pull request and handoff that touches the area.
2. **Pull the options inventory from the plates.** Each box and each join on a plate that holds a choice, a value, a default, a toggle, an input, a field or a flag becomes a line in `OPTIONS-INVENTORY.md`, with the plate id and the cite. Each line gets its allowed values (including empty, minimum, maximum and unset), dependencies, overrides and exclusions. A field that a back end plate shows and no front end plate writes is marked `server-only`. An option that a front end plate shows and no back end plate stores is a question for the product team, not a skipped line.
3. **Record exclusions once.** Rules such as "a list input never asks for a zone" are written as an exclusion on the option line and become excluded pairings. They are not re-argued per row.
4. **Cross the options along each plate's path to get the pairings** in `PAIRINGS.md`. For each plate, take the options that sit on its path, in path order. Pairwise is the minimum: every value of each option appears with every value of every other option on that path at least once, except the pairs the exclusions rule out (listed as excluded, with the reason, not dropped). Then add the triples: any three options that interact on that path or have failed before (for example class with envelope with an edit after proof) get all their value combinations, and each triple states why it is listed. Options on different plates that share a field or a state (the job record, a flag) are crossed too, at the join between the plates. A pairing is one line, with its plate id, its option ids and its value pair.
5. **Cross the pairings with state.** Each pairing is run in each state it can occur in: before the main action and after it, and pre-proof and proved where the product has that distinction.
6. **Turn pairings into rows.** Each retained pairing, in each state, with a real input, is a row in the row table, derived by `P`, with its plate, option ids and pairing id. Add edge rows (empty, minimum, maximum, boundary, the heaviest real file) and negative rows (the invalid or blocked choice that must be refused with a plain message, the double click, the reload mid-action, the sign-out with an edit pending, the lost network if the owner allows it).
7. **Hand walk each pairing into STEPS, then write the battery spec.** The walk records the actual STEPS file (section 7) for each row. The walk is the last step of derivation: it can add a row, split a row or remove a row that cannot happen, and the table, the plate and the options inventory are edited with the reason logged. When a walk shows that a plate is wrong (a join that does not exist, a state that is missing), the plate is re-stamped through the reviewer and the pairings that came from it are regenerated.

Note on the `stamp-plate` skill: its registration steps (plate id lists, cues, tests, sidebar) belong to the 0xRay repo and apply when a plate is stamped into it. For a product repo, keep the same drawing grammar (left to right, boxed parts, labelled joins, cites) and the same frontmatter and closing stamp line, and put the plates where the product repo keeps its docs.

The chain, in short: plates, options inventory, pairings, rows, hand walk to STEPS, battery spec (sections 7 and 10).

### 5.3 Cross-check method (marked `S`): decompose the existing specs into rows

Status: reconstructed as a numbered procedure. The first battery's tables are the evidence for it (see Provenance and gaps). It is how the first battery was started, from tests built for specific real sample files. It stays in the kit as the cross-check on the primary method. Use it whenever the product already has tests, specs, helpers or a samples catalog. Steps:

1. **Inventory the existing tests.** List every spec file, every `test()` and every serial describe. For each, write: the sample files it drops, the flow it drives (setup path), the phase it reaches (create to proof, edit before proof, edit after proof), the helpers it calls, and the lines of its assertions. Note tests that use seeded state, synthetic files or mocks: they are inventoried but marked `not real`.
2. **Inventory the sample set.** List every real file and file combination a user can drop (one file, file plus CSV, multi-file, list, heavy). Give each an alias. Mark each file that no test references as `unwired`.
3. **Build the path matrix.** One row per real drop path. Columns: the three phases (A create to proof, B edits before proof, C edits after proof). Score each cell FULL, PARTIAL, SHORT or GAP from what the tests actually assert, with the spec file and line as evidence. Never score from the test name alone.
4. **Decompose each test into its steps.** Each distinct step with its own assertion (a click, a state, a read) becomes a candidate row or a read on a row.
5. **Turn every GAP and SHORT cell into a row.** A FULL cell becomes a row too, because the walk re-proves it on the pinned build. Each row gets the state it starts from.
6. **Inventory the helpers.** Every shared helper that a test calls (for example prove-to-pay or replace-file) is a risk point. Each helper must be exercised by at least one row on each path it serves.
7. **Diff against the primary method's rows** in the diff step (5.4).

This method finds what the product already does that someone thought to test. It cannot find an option nobody wrote a test for. That is why it is the cross-check and not the primary method. Row ids made here carry `S`.

### 5.4 Run both, then diff

1. Both run for every product and every release of the table. The primary method is slower and finds what nobody tested. The cross-check is quick and tied to what exists. Do not skip either because the other one "looks complete".
2. Write the two row sets side by side. Match rows by (surface, state, input, edit). Use the `Derived by` column. A `S` row that sits on no plate is a sign that a plate is missing. A `P` row that no existing test reaches is a new test to write.
3. **A row found by only one method is added** to the table, marked `P` or `S`, and reviewed: if one method produced it by mistake (the option cannot occur, the test is synthetic), record the reason and drop it with a line in the diff log. If it is real, it stays.
4. Keep the diff in the table's "Diff log" section: row, found by, why the other method missed it, action.
5. Where the two methods give the same row with different expected end states, the hand walk decides (section 12), and the reviewer logs the call.

### 5.5 The coverage check

Run it after the diff and again before the gate. It is a set of mechanical matrices that fail loudly. A blank cell is a gap that must be filled with a row or a named, owner-accepted exclusion.

1. **Flow check.** List every flow (setup path, surface, lifecycle action) from the options inventory. Each flow has at least one row on each surface it exists on. Output: flows with zero rows.
2. **Option check.** Each option value in `OPTIONS-INVENTORY.md` (and each box on each plate in `PLATES.md`) appears in at least one row, in each state it is allowed in. Output: option values with no row.
3. **Pairing check.** Each retained pairing in `PAIRINGS.md` maps to at least one row per allowed state. Each excluded pairing has a reason. Output: pairings with no row.
4. **Input check.** Cross each input type (sample file, CSV, manual entry, chat message, multi-file, heavy file, empty or missing input) with each path and each state. Each cell has a row, or an excluded reason, or a named gap that says which real file is missing. Output: input by path cells with no row.
5. **State check.** Every state in the product's state machine is reached by at least one row, and every transition has at least one row that takes it. Output: states and transitions with no row.
6. **Read check.** Every row lists reads. Every edit row includes a server read-back (section 6.8) and a mark count (6.9). Output: rows with a missing read.
7. **Real data check.** Every runnable row names a real file alias that exists on the box and is in the sample set. Output: rows whose sample is missing, invented or not in the set (5.6).
8. **Helper check.** Every shared helper is used by at least one row per path it serves (5.3 step 6).
9. **Edge and negative check.** Each phase has at least one edge and one negative row, or a note saying why none applies.
10. **Trace check.** Every row has `Derived by` with source ids that exist. Every source id (option, pairing, path, table row) has a row or an exclusion.

Write the result of each check in the table's "Coverage check" section: count checked, count missing, and the list. The reviewer does not give a Strict PASS on a table with an unexplained missing item. The count line is part of the gate (section 11).

### 5.6 Hard rule: always real data

1. Every walk and every spec runs on real sample files from the product's real sample set on the box (the profile names the folder). Never synthetic, generated, seeded, mocked or invented inputs. That covers files, lists, recipient names, addresses, job states and server responses.
2. No seeding a job into the store or the server. No route mocks. No mocked proof. No direct URL jump past a step the user would have to take.
3. If a row needs a file the set does not have, the row stays in the table as a named gap with the file it needs, runs as `test.skip` with that message, and the owner is asked to add a real file. It is never filled in with an invented file.
4. A mock render check (section 8, item 7) is not a row and never ticks one.
5. Real data stays private. The real file is used, but its contents never go into a record, a log summary, a ledger line or a comment (section 15). Use aliases and counts.
6. Existing tests that use synthetic or seeded input are marked `not real` in the cross-check inventory. Their rows are rewritten against real files before the row can be ticked.

## 6. The reads checklist

A click that is followed by text on the page does not prove the control was selected. Every step records these reads. A missing read is a FAIL for the row, not "probably fine".

1. **Action:** the control clicked (role and accessible name, or test id), the value typed, the file chosen.
2. **Screenshot** after the click, saved as a file (section 8).
3. **Selected state** of the control just used: `aria-checked`, `aria-pressed`, `aria-selected` or `data-state`, plus the visible label. A click with no selected state counts as a fail even when the next text shows up.
4. **Footer read:** which primary action is present (generate, regenerate, pay or approve, complete steps) and that the others are absent. Also the footer's build text.
5. **Counts:** pieces, recipients, pages, marks, mark writes since the last read, flagged rows, and any totals the screen shows. Record counts, not names.
6. **Class and settings:** the product's own class, option and mode values for the job (mail class, sides, envelope, split, zone, document type and the like).
7. **Recipients:** the number and the source (list, zone, manual), and whether each recipient is the right role per the profile.
8. **Server read-back, not the client store.** After each edit and after each proof, read the same facts from the server's own job record through the API the product exposes, for example the changed-flag, class, split target, zone, piece count, recipient count and price. The page's client store can be stale or wrong. A pass built only on the client store is not a pass. No `page.evaluate` store writes, no route mocks, no direct URL jumps, no mocked proof.
9. **Mark count:** the number of "needs re-proof" writes seen on the network since the last read. Expected 0 for a keep and exactly 1 for a regenerate.
10. **What was already open on arrival:** a dialog may already be open when a page appears, not pop up after it. A leftover prior job may restore at sign-in. Record it.
11. **Anything that appears or resets on its own, with timing in seconds:** panels, notices, checkboxes that clear after a regenerate, a name that flips back.
12. **Flashing UI or a button that needs more than one click:** record it. That is a product bug.
13. **Ids and time:** job id (no customer data), build id, surface, sample alias, and the time in the owner's time zone.

Pass criteria for a row: every item in the row's Expected end state and Reads cells was seen, the selected state was confirmed, and the mark count was exact. After any regenerate, the new proof matches the edit and the primary action returns.

Pass criteria for a batch: every runnable row passes on one build id. A fix merged mid-batch means re-walking the whole batch on the new build id.

## 7. The STEPS format

One file per walk, written while walking, not after. Template: `templates/STEPS-TEMPLATE.md`. File name: `STEPS-<shortsha>-<row id>.md`. A second attempt gets a `-2` suffix. Never overwrite a record.

Header (first lines):

1. Row id, surface, login alias, display, environment URL, walker.
2. **Build id** (full and short) read from the server and the footer.
3. Start and end time in the owner's time zone.
4. Job alias (an alias plus the numeric job id, no customer data).
5. Data mode: `real job` or `mock render check` (section 8, item 7).
6. The forbidden controls, restated, and the count of each clicked (all must be 0).
7. Sample alias and the private copy path, if one was made.

Body: numbered steps. For each:

1. What was done: exact button label and test id if visible.
2. What the screen showed after: exact notice text, header status, whether boxes are enabled and checked, footer text, totals.
3. The reads from section 6 that apply.
4. For each assertion the spec will make: `test expects X, screen shows Y -> MATCH` or `DIFFERS`.
5. Timing for anything that arrived on its own.

Rules:

1. Click a dialog's Done at most once. If the dialog comes back, that is a product bug and the record says so.
2. Walk one row at a time. One browser tab. Do not click ahead.
3. Write what the screen shows, not what you expected. If the order differs from the brief, say so.
4. A walk that stops early says where, and lists the steps not walked.
5. The file holds counts and aliases only. No addresses, names of people, emails, balances or amounts.
6. The file ends with `Pay/forbidden clicks: 0` (or the real count) and the path of the screenshot folder.

## 8. Walk log and proof

The STEPS file says what a human-style walk saw. The walk log says what the machine run did.

1. **Walk log:** the full runner output of the spec or walker, saved as `<row id>-<shortsha>.log` in the run folder. It must show, in order, sign-in, each state the script saw, each click, each wait, and the final line. Template: `templates/WALK-LOG.md` (the header block that goes in front of the raw log, plus the receipt line).
2. **Receipt line** for each row: row id, build id, job id, spec head sha, duration, exit code, log path, STEPS path, whether the final state (the safe stopping control) is enabled.
3. **Open the proof.** When the product makes a proof document (a PDF or preview), the walker opens it and checks it against the row: page count, recipient position, the thing the edit changed. A "proof ready" label is not the proof. Note what was checked in counts and words. Do not paste the contents.
4. **Screenshots are files.** Save them under the run's `shots/` folder, outside the repo. Never paste them into chat, comments, tickets or the ledger. They can show an account or customer data. Do not open screenshot or error-context files for their content when you only need the text: use the log and the DOM reads.
5. **Failure artifacts** (screenshot, error context, trace) stay on the box. Never paste error context anywhere.
6. **Time limit:** a single test running past 5 minutes is suspect. Heavy rows set their own named limit. Stop the test, check job and page state, and mark it red with a reason.
7. **Mock render checks** are a different thing from walks. They can show that a screen renders. They cannot show that an action works on a real job. Say so in the header and in any status. Do not use words like "walked" or "passed" for them without that label.

## 9. Fail classification

Every red gets one class and one piece of evidence the same day. "Inconclusive" is not a class. If the evidence is missing, the next step is another hand walk, not a shrug.

| Class | Meaning | Evidence | Next step |
|---|---|---|---|
| **App bug** | The hand walk fails the same way the test did | The STEPS file shows "test expects X, screen shows Y, DIFFERS" on the pinned build | File to the app fixer. Wait for the deploy. Walk again. Then rerun the one test |
| **Script bug** | The hand walk passes and nothing changed in the app's source for that step | The STEPS file shows MATCH. `git log <last green sha>..<current sha> -- src` for the files behind the step is empty | Rewrite the test from the walk |
| **Invalid test** | The test checks something the product is not meant to do, or the app changed on purpose and the test is stale | A cited rule or merged PR that changed the behavior. Or a spec check that cannot be true by design | Update or remove the check. File no app bug. Cite the PR or rule |

Two more labels exist for housekeeping only. They never hide a real class:

- **Infra:** display death, login lockout, server 502, missing sample, job state error. Fix the env once, with no walk, then rerun the one test. Infra is not a row result. The row is still owed a walk.
- **Cascade:** a later row in a serial chain that never ran because an earlier row failed. Count cascade rows separately and list each as `cascade of <first red>`. They are in the work queue and are not passes.

A known product bug that blocks only part of a test: mark only that part as an expected failure (`test.fail`), linked to the issue, and assert the rest.

Group the reds before fixing: same error text, same helper, or same screen means one group. Fix the lead test of each group, then rerun each member alone. A member still red after its lead is green has its own cause.

## 10. Spec-writing rules

1. **STEPS to Playwright.** The spec is written from a hand walk that passed, in the same order, with the same labels (prefer role plus accessible name from the walk over guessed test ids), with the same waits for things that appear on their own. Do not write a test from a guess.
2. **One spec file per batch, one `test()` per row** named with the row id. Rows in a serial chain share one serial describe and one page and job. The row table is one shared fixture with the same ids.
3. **Put fixes in the shared helper.** If the fault sits in a helper other tests call, fix it there, so every caller gets it. Keep per-row code as thin callers. After a helper change, run each other test that uses it once, one at a time.
4. **Locators match every layout the walk saw** (for example two possible containers). Do not pin to one test id that varies.
5. **Optional dialogs use one bounded loop:** each pass, if the dialog is open, answer it (Done at most once); if the target control is ready and no dialog is open, stop. Log each pass (state seen, action taken). Cap it by ticks and elapsed time so it fails fast.
6. **Never** wrap a required action in `.catch(() => false)` or `.catch(() => {})` that silently skips it. Never retry to hide a flake. A flake is a red.
7. **No tautology checks.** Every assertion must be able to fail. Do not assert a value you just set from the same source you read it from. Do not assert that an element exists after the step that created it with no other state. Do not assert a client store value that your own code wrote. Read the result from the server (section 6.8). Review each assertion with one question: what screen or server state would make this line fail?
8. **Cite the walk** (build, job alias, STEPS path) in a comment above each helper or chain it came from.
9. **One mutation row per batch (at least).** Show the spec fails when the thing it guards is wrong. Either revert the app fix on a branch, or change the one assertion's input (for example expect a mark count of 2 where the walk saw 1) and run only that row. Save the red log, then restore. The receipt cites the log. A batch with no red-on-purpose log is not ready to tick.
10. **Files:** real samples only, found through the environment variable, skipped with a message when absent. Nothing from the sample set is checked in.
11. **Typecheck clean** (`tsc` exit 0) before running.
12. **Hooks and authorship:** run the repo's hooks, keep the configured author, do not change git config.

## 11. Gate to tick a battery box

A box is the unit the reviewer ticks on the tracking issue (one per batch). Template: `templates/GATE-CHECKLIST.md`. All of these are true, with a link or path for each:

1. Every row in the batch is covered: passed, or a named gap the owner accepted. No row is "not run" without a reason. The row table's coverage check (section 5.5) has run, with no unexplained missing item, and the diff of the primary method and the cross-check (5.4) is logged.
1a. Every runnable row uses real data from the real sample set (section 5.6). No synthetic, seeded or mocked input.
2. Every read in the row table was recorded for every row.
3. All reads and all results are on **one build id**. The spec run and the walks were on that id.
4. A STEPS file and a walk log exist for each row (or each chain).
5. `tsc` exits 0 on the spec head. Unit tests that cover the same rows are green.
6. The spec run is green: single worker, no retries, headed against the test server, output attached.
7. The mutation row ran red on purpose, and the log is attached.
8. No forbidden control was clicked (count 0 in every STEPS file).
9. No privacy leak in the files, the log or the comment (section 15 check run).
10. **Strict PASS** from the reviewer on the exact spec head sha. The merger merges that sha.
11. The count line is honest: passed N, red N, skipped N, cascade N. A tally with open reds is "not a pass".

The whole battery is done when every box is ticked on one build id, or every unticked box is a named gap the owner accepted. A "full pass" claim is made only then.

## 12. The rerun loop

Goal: one failing test goes green on the current build, with a hand-walk receipt. Never rerun the whole battery.

1. A test that fails twice is never retried by script again. Stop. Hand walk it.
2. Read the failure first (error line, log). Do not rerun to see if it was a fluke.
3. Walk by hand, recording a STEPS file, doing exactly what the test does. List every assertion and every wait the test makes, and check each against the screen.
4. Classify (section 9).
   - App bug: fix in the app, deploy to the test environment, walk again until it passes. Do not touch the test.
   - Script bug or invalid test: rewrite from the walk (section 10).
5. **Fix, then rerun only that test** (`-g "<row id>"` or the chain's describe title, one worker, no retries) on the pinned or the new build, in the background, logging to `<row id>-rN.log`.
6. If it still fails, read the new log and compare with the STEPS file. At most 3 runs. If it fails twice after the rewrite, go back to step 3 for a fresh walk. Do not keep patching.
7. On a pass, record: build id, job id, duration, log path.
8. Hand off with one message: the build, the job, the STEPS path, the sha, the pass log path, whether the safe final control is enabled, which shared helpers changed and which callers were rerun. Flag totals with deltas you cannot explain. Do not pass them.
9. The reviewer answers PASS or one exact FIX line. No open-ended review rounds.
10. A green test is not rerun, even after other fixes merge, unless that merge touched its code path.

## 13. Board and ledger logging

All work and activity goes on the board. If it is not logged, it did not happen.

1. **On every wake:** run the board's inbox command at the start of the turn and again at the end of the turn. Log each prompt with who sent it. Owner messages are logged as from the owner.
2. **Board notes are short plain lines.** ASCII only. No `=`, `;`, arrows, `&`, or long dashes. Write names without accents. Say what happened and what is next, in one line.
3. **Ledger:** one append-only file per run (`LEDGER.md`). Append one line per event, newest at the bottom, never edit an old line. Format: `YYYY-MM-DD HH:MM TZ | seat | kind | ref | note`. Kinds: LAB-SHA, WALK-START, WALK-END, VERDICT, REWALK-ASK, HOLD, FREE, CLASSIFY, SPEC, HANDOFF, NOTE. Times are in the owner's time zone.
4. **Routing:** the merger posts the lab sha. The walker posts WALK-START and WALK-END and tells the reviewer on the end. The reviewer posts the verdict and tells the merger (merge) or the fixer (fix). FYIs go to the ledger only.
5. **Handoff comment format:** build id, job alias, STEPS path, spec head sha, log path, `Plates read:` (the plate ids for the area), verdict asked, one next owner. No customer data. A comment is posted by a seat through its own app identity, never another seat's.
6. **Keep the working line current:** each seat keeps its station file's "Working" line true, and prepends its notes file at the end of a turn.
7. **Status words:** use "walked", "passed", "red", "blocked", "owed". Do not write "probably", "should be". Say "not a battery pass" when it is not one.

## 14. Reconciling with the older skills

This kit was built from them. Where wording differs, use this order: the owner's message, the product profile, this kit, the repo skills.

| Topic | Older source says | This kit uses |
|---|---|---|
| Fail kinds | Battery skill: five kinds (bad script, app changed on purpose, app bug, env or server, cascade) | Three row classes plus the housekeeping labels infra and cascade. "App changed on purpose, test stale" is "invalid test". "Bad test script" is "script bug" |
| Rerun count | Hand-walk skill: fail twice then walk, at most 3 runs. Battery skill: the count was left pending | Fail twice, then hand walk. At most 3 runs per walk loop |
| Verdicts | Older plans used a gate of "Critic ticks" | PASS or FIX only, on one sha |
| Walk files | Hand-walk skill allows records beside the repo specs. Some walks keep records in a run folder | Run folder for the run's own records. A repo copy only when the spec writer commits a STEPS file next to the spec |
| Pay on test environment | Early plan allowed walks to go through Pay on dev | The profile decides. Default is never |

## 15. Privacy

1. No emails, passwords, tokens, API keys, balances, amounts in currency, street addresses, names of people or companies from samples, recipient strings, or credit-bureau data in any STEPS file, log summary, ledger line, comment, board note, memory or JSON.
2. Use aliases (`S12`, `LQA-X-A1`), counts and structure ("one block, ZIP line present") instead.
3. Never print an env file or a token. A token is read into a shell variable and never echoed.
4. Do not open screenshot or error-context files for content. They stay on the box.
5. Never write the exact byte sequence a profile bans from comments (a profile may name one). Before posting any text, assert that it does not contain it.
6. Run the privacy check before each ledger line, comment or handoff: search the text for `@`, a currency symbol, a street suffix, a 5-digit ZIP and the owner's banned strings. Fix the text, not the check.
7. Sample files, private copies, screenshots and walk folders are never committed and never pasted.

## 16. Quick start

1. Copy `templates/` into a new run folder.
2. Pin the build id. Write it at the top of the table and the ledger.
3. Step 1 of the method: draw the plates. Read or stamp the plates for each front end and back end pipeline. List them in `PLATES.md`.
4. Primary method: fill `OPTIONS-INVENTORY.md` from the plates, then `PAIRINGS.md` along each plate's path (pairwise at least, risky triples named), then make the rows.
5. Cross-check: inventory the existing tests, the helpers and the real sample set. Score the path matrix.
6. Write `ROW-TABLE.md` from both. Diff the two row sets. Add the rows only one of them found. Run the coverage check and fix every gap.
7. Assign batches. Give each walker its own login, display and row file. Start the ledger with `WALK-START`.
8. Walk row by row on real files. Write the STEPS file as you go. Update the plates, options and table when a walk proves them wrong.
9. Spec writer turns each passed walk into a spec, runs `tsc`, runs the one chain.
10. Classify every red. Fix one at a time. Run the mutation row.
11. Fill `GATE-CHECKLIST.md`. Ask the reviewer for PASS on the exact head.
12. The merger merges that sha. The reviewer ticks the box. Append `WALK-END` and `FREE`.

## Provenance and gaps

Written from sources listed below. Items with no source are marked here so the upstream reviewer can supply them:

- The cross-check (5.3) is documented from the first battery's tables and commits. No file states it as a numbered procedure, so it is reconstructed best practice, not a recovered original. The first battery's rows were built by crossing three tables (see Sources): a pairings table, an option-by-phase edit matrix read from the code, and a path matrix read from the existing specs and sample catalog.
- No mechanical coverage check was found in the first battery. Section 5.5 is new. A quick scan of the first plan found six edit-matrix ids never cited by id in any row and no row citing the two lifecycle ids. That shows why the check is needed. It does not prove those areas are untested.
- The first battery did not stamp plates. The primary method's plate step is new and applies 0xRay's own plate and lens terms to the row-derivation job.
- The `Plates read:` PR field comes from the 0xRay implementer and critic runbooks. The kit uses it in handoffs.
- "No tautology checks" has no written source in the fleet files. It is the owner's direction relayed in chat plus the reviewer's practice of requiring a revert-red log. Section 10 rule 7 is new text.
- Section 6 reads 8 and 9 come from the plan's per-step evidence list and the chain-coverage skill's `readJobApi` and mark helpers. The wording "server read-back over the client store" is drawn from ledger rulings where a client-side field was wrong and the server field decided the row. No single rule file states it.
- The exact count of rerun attempts after which a walk restarts is two in the hand-walk skill. The battery skill says the number is pending the owner.
- Whether a board has a rate limit on bad keys depends on the board. Section 3.1 rule 8 describes the one that locked the first battery.

## Sources

- /home/box/agent-data/workflows/fix-one-failing-e2e-test-by-hand-walk/SKILL.md (rerun loop, walker and scriptwriter roles, STEPS rules, bounded dialog loop, hand-off message)
- /workspace/wt-ade24918-battery/e2e/test-battery/SKILL.md (one battery run, red list, grouping, five kinds, revert proof)
- /workspace/wt-ade24918-battery/e2e/chain-coverage/SKILL.md (row matrix, serial chains, reads per row, done means, mutation per row)
- /workspace/wt-ade24918-battery/e2e/hand-walk/SKILL.md (walker file layout, STEPS naming, screenshots outside the repo)
- /workspace/packets/controller-walk-plan-2026-11-12/PLAN.md sections 2 to 4 (row tables, evidence every step captures, pass criteria, spec per batch, gate with mutation check)
- /workspace/packets/fleet-multi-browser-2026-12-01/PACKET.md and UPSTREAM-ISSUE.md (display death, one login per chain, env override, password key, STOP file, board lockout)
- /workspace/walks/battery-ade24918/xvfb99-trap.log (display trap record)
- /workspace/walks/battery-ade24918/chain.sh, /workspace/walks/battery-e2aee492/run_spec.sh, /workspace/walks/battery-retest-backend-user2/ (chain runner and per-row guard pattern, second-user chain)
- /workspace/walks/b5/STEPS-ade24918-B5-03.md, /workspace/walks/b7/STEPS-ade24918-B7-03.md, /workspace/walks/b7/STEPS-bc4de705-B7-02.md, /workspace/walks/address-am/records/*.md (STEPS shape, "test expects X, screen shows Y", mock render checks)
- /workspace/walks/b9/LEDGER.md (read only: ledger format, WALK-START and WALK-END lock, verdict flow, classify lines)
- /workspace/packets/controller-walk-plan-2026-11-12/PLAN.md sections 1 and 2 (the three source tables and the From column that traces each row to them)
- /workspace/packets/pos-edit-matrix-2026-11-09/MATRIX.md (option inventory O1 to O18 read from the code, the option by phase matrix, the dependency graph) and SAMPLE-COVERAGE.md (the path matrix read from the existing specs and sample catalog: drop path by create, edit before, edit after, scored FULL, PARTIAL, SHORT or GAP with spec and line)
- Pull request 499 in the product repo and its first commit 49868579 ("cover the twelve B0 create-to-proof walks": replaced one existing spec with one test per row, with the row catalog in a fixtures file); tracking issue 407 and issue 399 (the pairings table). Read with gh, read only
- /workspace/packets/bifrost-upgrade-eval/pk/0xray-4.2.4/package/docs-site/docs/plates/stamp-plate.md and /tmp/upstream/xray/.agents/skills/stamp-plate/SKILL.md (plate, stamped plate, lens, plate types, one plate per pipeline)
- /workspace/0xray-fleet/grok-bot-kit/runbooks/IMPLEMENTER.md and CRITIC.md (the `Plates read:` field)
- /workspace/0xray-fleet/house/HOUSE.md (seats, RACI, PASS or FIX only, board logging, station rule)

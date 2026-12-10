---
name: fix-one-failing-e2e-test-by-hand-walk
description: >-
  use this when an end-to-end (Playwright) walk row fails on a staging or test
  web app, or when you must gate a fix with walk rows: prep scripts against the
  current UI, probe core first, first real failure goes to a text-recorded hand
  walk (no screenshots, no cloud agents), decide app vs test, rerun only
  affected rows, merge pinned, one smoke on the deploy
---
# Fix failing e2e rows by hand walk, and gate fixes lean

Goal: every row a fix touches goes green on the real build, with a receipt: job id, proof, and an item count. The goal is a green row and a merged fix, not more runs. Compute is the scarce resource. Every rerun must earn its place.

## Why this shape (the lessons behind it)
These came from long battery sessions that burned budget:
- **Running scripts blind against a changed UI** produced failures that were the script's, not the app's. Each one cost a full row of time, then a retry, then a hand walk anyway.
  - Fix: prep the scripts first (step 1).
- **"Retry once more"** doubled the cost of every real failure.
  - Fix: the first real failure goes straight to a hand walk. Only a clear transient gets a retry.
- **Rerunning a whole battery to prove three direct fixes** would have taken hours, when the three affected rows plus a small passed sample took about 15 minutes.
  - Fix: run only the rows the change touches (step 7).
- **Rows marked pass without a proof**, or with the screen and the API disagreeing on the item count, hid real bugs. One was a final action acting on a stale proof after a change earlier in the flow.
  - Fix: a row passes only with the proof back and the item count read from both the screen and the API (step 3).
- **Treating intended behavior as a bug** filed issues that were later closed as not planned, and failed rows that were fine.
  - Fix: keep an intended-behavior list (step 1) and ask the owner before filing anything that changes the product.
- **Screenshots and desktop or computer-use browsing** were slow and expensive, and cloud agents duplicated work.
  - Fix: walks run headless through a scripted step driver. The receipt is text: labels, test ids, counts and job ids.
- **Interrupted workers** re-ran rows they had already finished.
  - Fix: write each row's result the moment it finishes (step 3), and on resume read that file before doing anything.

## Hard rules
- **No screenshots** as the record of a walk. Record text: exact labels, notices, data-testids, header status, footer, counts and job id. Use no screenshots unless the owner explicitly asks for a visual check.
- **No cloud agents** for walks or test fixes, and no desktop or computer-use browser. Run headless Playwright from a shell, on the worker machine or the owner's machine.
- **No personal data** in logs, reports or commits: no names, addresses, amounts, logins, keys or tokens. Counts and ids only.
  - Never list environment variables. Filter cost or total lines out of log reads.
  - Never commit or upload real sample files.
- **Never take an irreversible action on a shared test environment**: no payment, no adding funds, no final submit, and never delete.
- **First real failure gets a hand walk, with no scripted rerun.** A clear transient (a login 429, a network blip, a session drop on the backend) gets exactly one retry after back-off.
- **Under a compute crunch** the owner may say "mark FAIL and move on". Then record a one-line reason and continue the segment. Handle the FAIL rows one at a time afterwards.

## 0. Core first
1. Probe the backend directly, before any browser walk: a login plus one small tool or API call.
   - If it fails, report core and stop.
2. When a row fails, check the server and backend logs for 4xx/5xx or outages before touching app code.
   - If the cause is core, report it and stop. Don't chase it with app changes.

## 1. Prep the scripts against the current UI (before running anything)
- If the UI changed since the scripts were written, read each row's script against the current screens first. Fix stale labels, waits and expectations now, not after a failure.
- Keep an **intended-behavior list** for the product (for example: a review panel opens on its own after a generate step when an input needs fixing).
  - Scripts must expect these, and handle them the way a user would.
  - Ask the owner when unsure. Don't file a bug for intended behavior.
- Each scenario names its own inputs explicitly. Helpers fail loudly on ambiguity instead of guessing.
- Typecheck the scripts.

## 2. Pin the build
- Confirm which commit the server under test is running: the build string on the page and the deploy status, which must be success.
- A pass on an older build doesn't count.
- For a fix still in review, build and serve its exact head locally and walk that.

## 3. Run rows one at a time, with a row receipt
- `-g "<row id>" --workers=1 --retries=0`, in the background, logging to `<walk-dir>/<row>-rN.log`.
- A shared close-out helper appends one line per row to a TSV the moment the row ends: row, job, proof or no-proof, screen count, API count, title.
  - It throws if the proof is up but no item count was read.
- **Pass** means proof back plus an item count checked.
  - If the screen and API counts differ, explain why (for example, a planned count shown after an edit while the proof is old) or it's a finding.
- Rows that end before a proof by design are listed as such, not counted as failed.

## 4. Hand walk (on the first real failure)
- Drive the same flow with a scripted step driver (Playwright from a shell, headless or in a throwaway browser profile). No desktop clicking, no screenshots.
  - If the owner's own browser is needed and it has no debug port, launch the installed browser with a fresh throwaway profile rather than restarting theirs. Leave their profile and tabs untouched.
- The driver refuses uploads or replacements while a job is open, so a walk can't overwrite a document.
- Record `STEPS-<shortsha>-<row>.md`, one numbered line per action. Each line holds the labels, test ids, what was already open on arrival, what appeared on its own (with seconds), what reset, and for every script assertion: "test expects X, screen shows Y".
- Click any Done at most once. A dialog that comes back is a product bug.

## 5. Decide app vs test
- **Hand walk fails the same way:** it's an app bug. Fix it in the app (smallest change matching the existing pattern, one fix per commit, a unit test that fails without it), serve that build, and walk again.
- **Hand walk passes:** the script is stale. Rewrite it from the STEPS file: same order, same labels, bounded loops for dialogs that may or may not appear, and no `.catch(() => false)` around required actions.
  - Fix the shared helper, not a per-test copy.
- **Intended behavior:** update the script's expectation and close any bug filed for it, with a comment.
- Every finding comes with a corrective action, and gets filed or fixed. A finding that isn't in scope is filed as an issue with its fix plan. Don't fix it in this change.

## 6. Rerun only that row
- At most 3 runs after a rewrite. If it fails twice after the rewrite, walk again. Don't keep patching blind.

## 7. Gate a fix lean (targeted retest)
- When the change is a direct fix for known rows, rerun **only the rows it touches**, plus a small sample of rows that already passed on that build. Don't rerun the whole battery to prove what's already known.
- The gate is:
  - the reviewer's strict PASS at the exact head;
  - typecheck 0;
  - unit tests with 0 failures;
  - the affected rows green with receipts.
- No CI configured counts as no CI. Say so in the report; don't wait for checks that will never run.
- Bundle ready fixes into one PR and one strict review where possible.

## 8. Merge pinned, then one smoke
- Merge only at the reviewed head: `--match-head-commit <sha>`.
- Wait for the deploy, then confirm the build string on the live test environment.
- Run **one smoke row** on the deployed build, unless the reviewer names specific rows that local walks can't cover (for example, reopening an old job after a fresh sign-in). Then walk only those.

## 9. Report and record
- One report with:
  - the build;
  - each row's job and item counts;
  - pass or FAIL with a one-line reason;
  - the merge commit;
  - findings, each with its corrective action and issue link;
  - what was deliberately not run, and why.
- Post the results on the PR and the team board. Clean up local servers and browsers, but leave other workers' ports alone.
- Move to the next failing row with the same loop.

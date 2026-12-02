# Gate checklist: tick the box for batch <name> (<row ids>)

Tracking issue: <repo#n>. Build id for this gate: <full id>. Spec head sha: <sha>. Reviewer: <seat>. Date: <owner time zone>.

Every line needs a path or link. A line without one is not ticked.

| # | Check | Evidence (path or link) | Ticked |
|---|---|---|---|
| 1 | Every row in the batch is passed or is a named gap the owner accepted | ROW-TABLE.md status section | [ ] |
| 1a | Row table coverage check (KIT.md 5.5) ran with no unexplained missing item. primary (`P`) and cross-check (`S`) row sets diffed, diff log filled | ROW-TABLE.md parts 4 and 5 | [ ] |
| 1b | Plates read or stamped for the area, listed as `Plates read:`. Options inventory and pairings match them | PLATES.md, OPTIONS-INVENTORY.md, PAIRINGS.md | [ ] |
| 2 | Every read in the row table was recorded for every row | STEPS files | [ ] |
| 3 | All walks and the spec run are on the one build id above | STEPS headers, walk log headers | [ ] |
| 4 | A STEPS file and a walk log exist for each row or chain | folder listing | [ ] |
| 5 | `tsc` exits 0 on the spec head. Matching unit tests green | command output path | [ ] |
| 6 | Spec run green: one worker, no retries, headed, test server only. Output attached | log path | [ ] |
| 7 | Mutation row ran red on purpose, then restored. Red log attached | log path | [ ] |
| 8 | Forbidden controls clicked: 0 in every STEPS file | grep result | [ ] |
| 9 | Always real data: every row uses a real sample from the real set, no synthetic, seeded or mocked input. None committed. Missing files are `test.skip` with a message. Real data audit (ROW-TABLE.md part 6) filled | git status, spec grep, audit table | [ ] |
| 10 | Privacy check run on files, logs and the comment text (no emails, currency amounts, street lines, banned strings) | check output | [ ] |
| 11 | Shared helpers changed: each other caller rerun once, one at a time | log paths | [ ] |
| 12 | Count line is honest: passed N, red N, skipped N, cascade N, open reds 0 | RED-LIST file | [ ] |
| 13 | Lab was frozen during walks (WALK-START and WALK-END in the ledger, no deploy between) | ledger lines | [ ] |
| 14 | Strict PASS from the reviewer on the exact head sha above | review link | [ ] |
| 15 | The merger merged that sha head-pinned. Any sha change went back to the reviewer first | merge link | [ ] |

## Result

- PASS: every numbered line ticked (1, 1a, 1b, 2 to 15). The reviewer ticks the box on the tracking issue.
- FIX: list each unticked line, who fixes it now, and what the one exact fix is.

Never PASS with an open red, a tally that mixes builds, or a mutation row that was not run.

## Signature block

Reviewer: <seat> . Sha: <sha> . Verdict: PASS / FIX . Time: <owner time zone>

Source: KIT.md section 11. Gate steps from /workspace/packets/controller-walk-plan-2026-11-12/PLAN.md section 4 (per-batch gate, mutation check, Strict PASS, tick), /workspace/wt-ade24918-battery/e2e/chain-coverage/SKILL.md section 7 (done means) and /workspace/0xray-fleet/house/HOUSE.md section 3 (PASS or FIX only, PASS on the exact head).

- [ ] Every plate in PLATES.md has its lens card in `.xray/state/LENS.md`, written with the plate, and `npx 0xray look` opens each one.

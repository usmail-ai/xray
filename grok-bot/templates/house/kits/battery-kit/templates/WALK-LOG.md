# Walk log header: <row id> on <shortsha>

Put this block at the top of `<row id>-<shortsha>.log` (or beside it). The raw runner output follows it unedited.

- Row id / chain: <id> / <chain describe title>
- Run kind: hand walk / spec run / walker script
- Seat and login alias: <seat>, <login 1 or 2> . Display: <:99 / :98>
- Pinned build id: <full id> . Live build id at start: <full id> . Same: yes / no (if no, stop: exit 99)
- Spec head sha: <sha> . Worktree: <path> . Porcelain clean: yes / no
- Command: `npx playwright test <file> -g "<row or chain>" --workers=1 --retries=0 --headed` (no secrets in it)
- Start / end / duration: <time>, <time>, <minutes> (owner time zone)
- Exit code: <n>
- Result line: <passed N, failed N, skipped N>
- Job id(s) created: <numbers>
- Screenshots folder: <path, outside the repo>
- Proof document opened and checked: yes / no (what, in words)
- Final-state control present and enabled: <e.g. Pay shown, not clicked> / <regenerate shown>
- Forbidden clicks: <0 each>
- Infra signature in the log: none / <which>
- Marks seen, recipients and pieces read back from the server: <counts>

## Receipt line (copy to the ledger and the handoff)

`<row id> | build <short> | job <id> | spec <short sha> | <duration> | exit <n> | log <path> | STEPS <path> | final control <state>`

## Reading the raw log

The runner prints one line per state the script saw (sign-in steps, each setup state, each click, each wait, the final line). Check these before calling a run good:

1. Sign-in line appears once. No second login.
2. The state names appear in the order of the STEPS file.
3. Every wait that the STEPS file says appears on its own is in the log.
4. The last line is the result line, not a timeout.
5. No retry. No `.catch` skip. No "skipped" for a row that should have run.

If any of those is false, the run is red even when the exit code is 0.

Source: KIT.md section 8. Run log shape from /workspace/walks/battery-e2aee492/B4-03-e2aee492.log and /workspace/walks/battery-e2aee492/run_spec.sh. Receipt fields from /home/box/agent-data/workflows/fix-one-failing-e2e-test-by-hand-walk/SKILL.md section 6 and the ledger lines in /workspace/walks/b9/LEDGER.md.

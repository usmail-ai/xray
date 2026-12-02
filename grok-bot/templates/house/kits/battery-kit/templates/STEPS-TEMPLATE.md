# STEPS <shortsha>-<row id>: <one-line name>

File name: STEPS-<shortsha>-<row id>.md . A second attempt is -2. Never overwrite a record.

- Row id and surface: <B?-??, surface>
- Environment: <test URL>
- **Build id:** <full id> (short <8>). Read from: <header>, <version file>, <footer text>. All three agree: yes / no
- Walker seat: <seat> . Login alias: <login 1 or login 2> (no value printed) . Display: <:99 or :98, never a seat display>
- Start and end: <time> to <time> <owner time zone>
- Job alias: <alias> . Job id: <number> (no customer data)
- Data mode: real job / mock render check (a mock never ticks a row)
- Sample alias: <S?> . Private copy path (outside the repo): <path or none>
- Forbidden controls clicked (all must be 0): <list each from the profile and its count>
- Held items not opened: <ids>
- Walk reference: <test id and the spec line the walk mirrors, if any>

## On arrival (what was already open)

<dialogs open, restored prior job, signed-in state, overlay count. Write "none" if none.>

## Steps

1. <Action: exact button label, test id if visible.>
   - Screen after: <exact notice text; header status; boxes enabled and checked; footer text; totals; job number>
   - Reads: selected state <aria-checked / pressed / selected / data-state + label> ; footer <primary action present, others absent> ; counts <pieces, recipients, marks> ; server read-back <class, split, zone, flag, counts, from the API> ; mark writes since last read <n>
   - Appeared or reset on its own: <what, after how many seconds> (or "nothing")
   - Test expects <X>. Screen shows <Y>. MATCH / DIFFERS
   - Screenshot file: <path under shots/, not pasted>
2. <Next action.>
   - ...

(One numbered block per action. Click a dialog's Done at most once. Walk one row at a time.)

## Proof check (when the row makes a proof)

- Proof opened: yes / no. Page count: <n>. What the edit should have changed: <thing>. What the proof shows: <thing, in words, no contents>. MATCH / DIFFERS

## Differences summary

| # | Test or brief expects | Screen shows | Class guess for the reviewer (not final) |
|---|---|---|---|

## Stop line

<Where the walk ended and why. List steps not walked, if it stopped early. State the safe control left unclicked.>

Forbidden clicks: <0>. Mutation requests sent: <n>. Screenshots: <folder path>.

Rules: counts and aliases only (no emails, addresses, names, balances or amounts). No token or env values. The walker does not classify the fail alone and does not edit tests.

Source: KIT.md section 7. Shape taken from /workspace/walks/b5/STEPS-ade24918-B5-03.md, /workspace/walks/b7/STEPS-ade24918-B7-03.md and /workspace/walks/address-am/records/*.md, and the step rules in /home/box/agent-data/workflows/fix-one-failing-e2e-test-by-hand-walk/SKILL.md section 2.

# Fleet lexicon (plain)

Stamp products: `ops/dist/brand/STAMPS.md`. The pack [OP-PROC](OP-PROC.md) and [runbooks](runbooks/) use these words; if they disagree, this lexicon wins. This file = **words we use**, grouped so product ≠ workstream ≠ practice.

**One line:** beats clock the wave → cards on the board → seats in a suit on the mill → CoS steers from station → close with a receipt.

---

## 1. Products (the stack you ship)

Things with a stamp / npm / live URL. Dist talks about these.

| Term | Plain gloss |
|------|-------------|
| **⚡ 0xRay** | Power plant / OS for agents — factory layer |
| **🦾 suit** | Work kit an agent wears (hooks, mill plant, bounds) |
| **🏭 mill** | Build · test · deploy plant *inside* the suit |
| **↗ hangar** | Paid shop front beside the mill |
| **🧾 Clearing** | x402 USDC receipts on Base |
| **🪪 Groover** | Agent identity / DID |
| **〰 ZigZag** | Marketplace / discovery |
| **⚖ Dynamo** | Solar governance — PASS / REJECT |
| **📦 kit** | Setup pack (`@0xray/grok-bot`) |
| **pin** | Hangar shop (+ pay-to-list gate on the board) |
| **OWS** | Local wallet for hangar pay (USDC on Base) |
| **repertoire** | Optional **organ** — compact/memory heat on CLI/cloud suits. Not required for every seat. Heat ≠ fastened |

---

## 2. Workstream (how the fleet runs)

Ops nouns — clocks, tickets, roles, decks. Not products.

| Term | Plain gloss |
|------|-------------|
| **beat** | One real event on a card: pull request opened or pushed, review verdict, merge, merge-queue tick, owner message, blocker, or a finished deploy (deploy, deploy_fail). CI stays on the card and is not board traffic. A watcher run whose start and end fall in the same second is not a beat |
| **wave** | Stretch of beats toward one outcome (ship, dist week, proof) |
| **eng wave** | The engineering wave and its beat cut. Forge owns it. Blinky does not cut an eng beat. Distinct from a generic wave |
| **board** | `house/WAVEBOARD.md` when `LIVE_URL` is unset. Bifrost (https://bifrost.0xray.dev) when `LIVE_URL` is set. GitHub cards grouped by stage, plus one cloud-agent row per `bcId` (owning seat, linked card, state `running` / `finished` / `failed`, last update). burst-live is the Bifrost board, never a node on it |
| **card** | One GitHub issue or pull request (`repo#number`): title, url, owner seat, stage (`open` > `review` > `fix` > `merge` > `retest` > `done`), state (`live`, `held`, `parked`, or `closed`). A packet post creates it, a cloud agent does not run without its id, the cloud agent pushes, the seat App opens the pull request, and the server attaches both |
| **OP cycle** | digest · card · do · loop · ship, in that order. The stanza is [OP cycle](OP-PROC.md#op-cycle) |
| **seat** | Named bot role (CoS, forge, critic, herald, magnet…) |
| **station boot** | Light on every turn: `live-inbox <seat> --turn start` and `live-inbox <seat> --prompt --from <owner\|peer\|routine\|self>`, then `.xray/state/STATION.md`. A peer message, a routine or webhook wake, a background-task completion, and the seat's own follow-up use that same path. Full after a summary, a wake, or a gate also reads the `OP-PROC:` file, the newest two NOTES entries, TRACKS, open cards, and `Skills:` |
| **station** | "The station card is the one-line ticket at .xray/state/STATION.md." "The station module writes this card." Intent (≤240 chars) and the next cut; heat stamps `Cascade:` and `Sleeve:`. Never hand-edited; read after a compact, and on every wake. "The long body belongs in notes." No secrets, only env var names. (plates: `docs-site/docs/plates/station-card.md`, guide `docs-site/docs/guides/station-vs-repertoire.md`) |
| **notes** | "Notes are the body the station card cannot hold." `.xray/state/NOTES.md` is the working page: the seat writes the body after every beat, with evidence; there is no pre-compact signal. A compaction is a wake: read station, then notes. Where a PreCompact hook exists, `stampNotesPickup` "updates only that line and leaves the body alone." "Do not commit this file." No secrets, only env var names. (plate: `docs-site/docs/plates/notes-page.md`) |
| **receipt** | Proof a card closed (critic PASS, `npm view`, Dist URL). Chat LGTM ≠ receipt |
| **cloud** | Deep-work agent (`bc-…`) shown on the board: owning seat, linked card or PR, state `running`, `finished`, or `failed`, and last update. Fed by the Cursor webhook and seat activity `kind: cloud_agent`. One per card, resumed; wears the suit first. Blaze's 09:35 CT ruling, 2026-10-21: "A small hotfix of a few lines can be deployed directly by forge once tests are green; anything bigger is deployed by a cloud agent." Seats never build or test from their own computer. All code and tests run in a cloud agent. |
| **dist** | public distribution **lane** (@0xRayAI) — a workstream, not a product SKU |
| **group / room** | Shared chat bus (ops / eng / dist). Not Station, not memory |
| **capital** | Blaze-only gate: spend, credentials, destructive |

---

## 3. Practices (verbs / bars)

How we act — not a product, not a ticket type.

| Term | Plain gloss |
|------|-------------|
| **plant** | Fasten a suit / hangar / shops **onto** a project (verb). Also “the plant” = mill floor (noun) |
| **foundry / gate** | Ordered ship stops (`foundry gate`). A failed check stops the run |
| **friend-test** | Plain-English bar before Dist or public docs ship |
| **dogfood** | Cold-prove on ourselves before we claim it |
| **organ** | Optional module inside the suit/plant (mill, inspect, repertoire…). Not the whole 0xRay OS. Fasten to use; don’t call it live from heat alone |
| **wear** | Run with a suit fastened (verb). “Wear check” = `foundry inspect`. Costume ≠ wear |

---

## Don’t confuse

| Pair | Diff |
|------|------|
| suit ≠ 0xRay | kit ≠ whole power plant |
| mill ≠ plant (verb) | mill = product organ; plant = fasten act (or colloquial floor) |
| dist ≠ product | lane/workstream for announcing products |
| beat ≠ card | a real event on a card ≠ the card |
| station ≠ board | CoS deck ≠ the Bifrost board |
| card ≠ receipt | assign ≠ proof |
| group ≠ Station | chat bus ≠ durable deck |
| pin (shop) ≠ pin (verb on-chain) | shop name vs Groover pin step — say which |
| organ ≠ product SKU | repertoire is an organ of 0xRay; Clearing is a product |
| heat ≠ fastened | Station “Repertoire: on” ≠ live `node_modules` organ |
| wear ≠ plant (verb) | wear = run suited; plant = fasten the suit/organs onto a project |
| wear ≠ costume | files on disk without live hooks/inspect = theater |
| chime ≠ reflexive ack | speaking up off the line ≠ a receipt — house refuses a reflexive chime |
| packet ≠ ack | seven fields on a card ≠ a reflexive chime |
| EXECUTE ≠ draft | armed ship ≠ proposed copy |
| EXECUTE ≠ packet | armed Dist/action ≠ the handoff object |
| tip ≠ head | retired comms word ≠ a git sha |
| tip ≠ packet | retired comms word ≠ the handoff object |
| tip ≠ role | doing another seat's work is a role miss |
| hotpack ≠ kit | a short-lived pack from a tip ≠ a product kit |
| hotpack ≠ suit | the interim pack ≠ the worn suit |
| soft FU ≠ FIX | a later linked issue ≠ a review that blocks the pull |

Locked 2026-09-14 with Blaze — categorized.

## Workstream adds (2026-09-14)
| Term | Bucket | Plain |
|------|--------|-------|
| **op proc** | Workstream | Operating procedures — how the fleet runs (docs in `grok-bot/ops/`) |
| **Lane H** | Practices | Human/public plain English + friend-test |
| **Lane B** | Practices | Bot-internal compressed synaptical (token-save) |
| **synaptical** | Practices | Meaningful Compression house style — dense Done/Verify/Next beats |

## Lexicon add (2026-09-15)
| Term | Bucket | Plain |
|------|--------|-------|
| **organ** | Practices | Optional module in the suit/plant |
| **repertoire** | Products (organ) | Optional compact/memory organ — fasten to claim |
| **wear** | Practices | Run with a fastened suit; inspect = wear check |

## Lexicon add (2026-10-05 — chime)
| Term | Bucket | Plain |
|------|--------|-------|
| **chime** | Practices | A seat speaking up when it is not the one on the line. Stay quiet unless directly involved. The old soft-override / needed-interrupt sense is retired. House refuses a reflexive ack, ping, or chime when nothing changed. Rule: [Board words](OP-PROC.md#board-words). |

## Lexicon add (2026-10-05 — inter-bot)
| Term | Bucket | Plain |
|------|--------|-------|
| **packet** | Workstream | A card's fields: goal, constraints, path, acceptance, gates, evidence, next owner, escalate, raci. From a `## Packet` block or one line. `raci` names who does the work (R) and who answers (A). A live card missing R or A is amber on its own mark. The `needs a brief` badge is a packet PR whose PACKET.md is missing. Evidence fills from the latest beat. Cap 200 characters. |
| **EXECUTE** | Practices | Armed Dist/action order with exact copy + gates; herald/seat ships only on EXECUTE (not draft/FYI). Distinct from a packet (the packet may *carry* an EXECUTE). |
| **handoff** | Workstream | The channel or file that *carries* a packet (`ops/handoffs/…` or a seat message). The packet is the content; the handoff is the pipe. |
| **inbox watcher** | Workstream | One inbox-watch.sh per seat, run in the local TUI. Suit boot enables that monitor. inbox-watch-station.sh writes the one Watcher line on the station card. |

## Lexicon add (2026-10-14 — work track)

| Term | Bucket | Plain |
|------|--------|-------|
| **working** | Workstream | A seat is working while one of three writers says so: an open turn or a prompt pulse (`applyStoredActivity`; a turn expires after `LIVE_TURN_OPEN_MIN`; a prompt pulse lasts 10 minutes), a woken unacked packet or a running agent (`applyTrackWorking`, chip `working_on`), or a GitHub comment, review, PR open/push, or issue event whose actor maps to that seat (`applyGithubWorking`, same expiry, `working_on` is `repo#number`). A turn `end` or an ack clears the turn. A prompt pulse still inside its 10 minutes survives a turn end. The turn end still clears after `TURN_OPEN_MS`. The drop clears a mark at or before the end. A mark newer than the end stays only while it is inside `TURN_OPEN_MS` (20 minutes, `LIVE_TURN_OPEN_MIN`), then it expires. Newer GitHub marks expire at 20 minutes. A running cloud agent stays. A mark with no time stays. A close or a merge of that item clears `working_on` on the seat and in `fleet.working`. The seat can stay working. The card clock ignores CI and `pr_commit` on both sides it compares. A card-worthy event on a closed card is not a stall. A `pr_open` the board has not carded still is. |
| **packet phase** | Workstream | `sent`, then `delivered`, then `woken`, then `acked`. Unacked past `NUDGE_L1_S` is `overdue`. Only kinds `dispatch`, `ready`, `packet`, `critic_fail`, `needs_human`, or a human-lane blocker, are packets. |
| **seat mismatch** | Workstream | `POST /activity` with another seat's name. `403` `{"error":"seat mismatch"}`. The key in `SEAT_KEYS` is the seat. |

## Lexicon add (2026-10-05 — watchers)
| Term | Bucket | Plain |
|------|--------|-------|
| **watcher** | Workstream | Signal→ticket queue: watches git/X activity and opens or bumps a board card. Does not ship or merge. |
| **workstream** | Workstream | Card/seat lane on the board (how work runs). ≠ product SKU. ≠ planes. |

Don't confuse: watcher ≠ Dist; workstream ≠ product; workstream ≠ planes.

## Lexicon add (2026-10-09 — waveboard)
| Term | Bucket | Plain |
|------|--------|-------|
| **card** | Workstream | One GitHub issue or pull request (`repo#number`). Title, url, owner seat, stage (`open` > `review` > `fix` > `merge` > `retest` > `done`), state (`live`, `held`, `parked`, or `closed`). |
| **packet** | Workstream | That card's fields, including raci. Cap 200 characters. Allowlisted links. A live card missing R or A is amber on its own mark. The `needs a brief` badge is a packet PR whose PACKET.md is missing. |
| **beat** | Workstream | One real event: opened or pushed, review verdict, merge, merge-queue tick, owner message, blocker, or a finished deploy (deploy, deploy_fail). CI stays on the card and is not board traffic. A watcher whose start and end fall in the same second is never a beat. |
| **deploy stages** | Workstream | The board's phases for one Railway deploy: BUILDING, DEPLOYING, then a terminal status. Stamps are in order (BUILDING <= DEPLOYING <= terminal). Only SUCCESS backfills missed phases; FAILED, SKIPPED and CRASHED show only what was seen. |

## Lexicon add (2026-10-14 — bifrost)
| Term | Bucket | Plain |
|------|--------|-------|
| **Bifrost** | Workstream | The fleet's live board and router (burst-live). burst-live is the board, never a node on it. Turns every issue, PR and comment into a card and an inbox line, then wakes the seat. |
| **tripwire** | Workstream | Fires when nothing has moved for a window: a stalled board wakes each seat that has open work, with a deadline. An empty board wakes blinky (`seats.coord`) to pull the next issue, unless weekly burn is at or above 75% (`BIFROST_WEEKLY_BURN` of `0.75` or `75`), which keeps that empty-board wake quiet and wakes no seat. Below 75% the empty board still wakes blinky. `POST /clock` stays on that seat. At most once per window. A due plan card does not replace that stall wake. A closed real wave raises one plan next wave card for the coordinator; the tripwire flags that card when nothing is carded in the Chicago cron window. Weekly burn at 75% keeps that plan card quiet. |
| **nudge** | Workstream | A live card with no beat: L1 goes to the next owner, or else the card owner. L3 repeats to that seat. CoS is not woken to reassign. An unacked inbox line steps L1, L2, and L3 on that same seat. A line the seat already acked, or whose handled key is already in the cursor folder (`OP-PROC.md#cursor-folder`), gets no L1, L2, or L3. A missing handoff stays on the owing seat through L3. A stranger's `Start after:` comment is ignored. A time more than 30 days out is ignored. `merged_by` is the merger, never the author. |
| **station nudge** | Workstream | One weekday inbox line per seat. The id is `nudge:station:<seat>:<hour>` and the sentence is run station and re-read OP-PROC. The board tick posts it on the half hour, weekdays 7:30 through 17:30 America/Chicago. The plist template is not loaded. Boot on every turn stays the rule. The poll is only the reminder after a summary. A memory note is not that re-read. |
| **routing** | Workstream | Which seat gets which line. The routing map lists each seat once with its real GitHub login and nicknames; served read-only at `/routing`. Look a login up there before any @-mention. |
| **two loops** | Workstream | Outer loop: GitHub issues, PRs and @-comments (the record). Inner loop: seat DMs, each pointing at one of them (the wake). |
| **volley** | Workstream | Packet ping-pong between seats inside a wave: ask, answer, fix, re-check. |
| **tandem** | Workstream | Several tracks move at once, on both loops, and no seat waits for a nod. The card names who does the work and who answers. |

## Lexicon add (2026-10-14 — OP-PROC terms)
Every bolded term in the pack OP-PROC and runbooks is defined here (`bifrost check --only lexicon`).
| Term | Bucket | Plain |
|------|--------|-------|
| **ack** | Workstream | The receipt a seat sends after it handles an inbox line (`live-inbox <seat> --ack <id>`). `--ack stale` lists lines with a close or merge event, or a closed or done card, and does not ack until `--apply`. A missing card stays, and so does an old handoff on a live card. `--upto <id>` acks the stored prefix through that id, including live lines. `--ack all` acks every open line. Plain seat-key call, never an approval card. |
| **cursor folder** | Workstream | The handled-key file for a seat. A read does not write it. Only `--remember` does. The rule is [Cursor folder](OP-PROC.md#cursor-folder). |
| **coordinator** | Workstream | The CoS role (blinky): plans the next wave at each close, paces burn, friend-tests Lane H and writes Dist packets, and onboards seats. Bifrost keeps the board. |
| **coordinator never** | Workstream | What the coordinator never does: deploy, publish, change production, launch cloud agents, post in public, spend, merge. |
| **done** | Workstream | A live receipt (URL, registry view, Release URL, or reviewer PASS). Green CI alone is not done. |
| **handoff = packet + wake** | Workstream | The seat that owes the handoff runs `live-inbox <seat> --handoff <to> --pr <owner/repo#n> --kind <ready|critic_fail|live_pass|merge|ci_fail> --sha <head>`. `--sha` is required (7 to 64 hex digits). That posts the inbox packet. The seat sends the printed line as a 1:1 to the next seat. The cos-forge 1:1 carries that line for CoS↔forge. Handoff kinds are `ready`, `critic_fail`, `live_pass`, `merge`, and `ci_fail`. A room post does not count. If the packet is missing for `NUDGE_L1_S`, the card is flagged `handoff missing` and the owing seat is nudged L1 through L3. |
| **room post** | Workstream | A message in a group room. Seats may not ack there (they might or might not), so the receipt cannot be relied on. A room post is never a handoff and never a wake, even when it names the next seat, and even from the CoS role. |
| **implementer** | Workstream | The cloud agent forge launches. It writes the code and pushes the branch. Forge opens the PR through its App and merges. |
| **publisher** | Workstream | The ship seat: keeps continuity and gates, merges and deploys after review (ours: forge). |
| **reviewer** | Workstream | Writes PASS or FIX (never HOLD/FAIL), never merges; runs `bifrost check` after deploy (ours: critic). |
| **review** | Workstream | The reviewer's pass tier: Light / Normal / Strict, chosen by scope. |
| **specialists** | Workstream | Optional seats for public posts, listings and audio. |
| **human owner** | Workstream | The person who owns money, credentials, deletes, publishing and taste. |
| **owner** | Workstream | In `house/`: who the human owner is. On a card: the seat that fixes it. |
| **roles** | Workstream | The seat field is a role (implementer, publisher, reviewer, coordinator, specialists), not a personal name. |
| **seat** | Workstream | Named bot role on the board; `house/` lists the fleet's seats. |
| **new seat before any ship work** | Workstream | The hire gate: role description, fastened suit with inspect receipt, orientation, ack, then the first card. |
| **runbooks** | Workstream | Each seat's how-to in the pack (`grok-bot/runbooks/`), not in a seat's memory. |
| **names** | Workstream | Docs and plates carry current seat, login and tool names; `bifrost check` greps for stale ones. |
| **floor** | Workstream | Gates A and C on every merge. Doc-only updates: see [Review](OP-PROC.md#review). B and D are set per PR by scope. |
| **gate b runs on the owner's machine** | Workstream | Gate B (packed tarball + per-environment checklist) runs locally on the human owner's machine, never in the cloud. |
| **disk, not chat** | Workstream | After a compact, and on every wake, read the station, then the board, then memory, and resume the same role. |
| **you first** | Workstream | The human's direct message beats bot pings; an open inbox line is the job, not a ping. |
| **public voice** | Workstream | The fleet's public account, spacing and reply style, set in `house/`. |
| **quiet** | Workstream | Say nothing when someone only repeats CLOSED, MERGED or LIVE. |
| **money and ship** | Workstream | Ask first before publish, production change, pay, secrets or delete, unless `house/` names an exception. |
| **house** | Workstream | The team's own rules folder (`house/`): owner, seats, public voice, allowed, ask first, board. |
| **allowed** | Workstream | In `house/`: actions a seat may take without asking. |
| **ask first** | Workstream | In `house/`: actions that need the human owner's yes first. |
| **all three** | Workstream | New cloud agent only when every one of the three conditions holds: the context agent has 2+ jobs queued, the job touches different files, and it can be briefed from docs alone. |
| **hotfix**, **hotfix bypass** | Workstream | The hotfix bypass. Blaze's owner ruling, 2026-10-21 08:37 CT, is the authority: "hotfix: merge and deploy on green, critic reviews after." No merge before CI is green. A broken production change ships on its own PR with a regression test that fails without the fix and passes with it. Forge writes the fix and tests in a cloud agent, merges as forge0x1 when CI is green. Fix forward, no rollback. Blaze's 09:35 CT ruling, 2026-10-21: "A small hotfix of a few lines can be deployed directly by forge once tests are green; anything bigger is deployed by a cloud agent." A failed critic pass is another hotfix. Blaze's 09:35 CT ruling, 2026-10-21: board (Bifrost) fixes are a hotfix class. [Steps](runbooks/SHIP.md#hotfix). |
| **two hats** | Workstream | Every seat does the work and makes it repeatable: it writes the rule into the lexicon, OP-PROC or a runbook. A rule that only exists in chat counts as missing. |
| **boil-up** | Workstream | A periodic correlate-and-sync pass over OP-PROC (a rules engine for bots): similar, compounding rules merge into one broader rule. CoS triggers it every few waves or past 120 of 125 lines. |
| **activity key** | Workstream | The per-seat `SEAT_KEYS` hash on `POST /activity`. The seat posts only as itself. A cross-seat `seat` is `403` seat mismatch. |
| **button up** | Practices | When weekly burn hits the hold line, every seat stops new work, runs no local builds, tests, or deploys on its own computer, pauses its Bifrost inbox wake until the reset, leaves only cloud agents for anything essential, and reports and acks in the room. |

## Lexicon add (2026-10-19 — wave schedule)
| Term | Bucket | Plain |
|------|--------|-------|
| **plan next wave** | Workstream | The card Bifrost raises for the coordinator when a real wave's last card is closed or merged. It names the next open wave. The window is a Chicago cron. The due time stays on the card. Weekly burn at 75% keeps that plan card quiet, and the same burn keeps an empty-board wake quiet. A plan card older than 7 days closes as expired and is not raised again for that same wave. The tripwire flags it `nothing carded` when the window passes and no new card was added. |

## Lexicon add (2026-10-18 — seek)
| Term | Bucket | Plain |
|------|--------|-------|
| **seek** | Workstream | A cheap-first choice. A branch, then a table, then a score. The skills seek reads the ranked list on the held card, then plate recall, and declines when both miss. It does not call a model. Confer on the result is only a feat or a refactor, and the quorum stays off. |

## Lexicon add (2026-10-19 — cloud routing)
| Term | Bucket | Plain |
|------|--------|-------|
| **green sign-off** | Workstream | The cloud agent's bar before it reports or hands off. Tests written, the suite run, the head pushed, and every required GitHub check green on that head. Doc-only updates: see [Review](OP-PROC.md#review). The required job is `npm run test:comprehensive`. A full suite may ignore only the seven #397 names: `postinstall-config-e2e` (two), `infrastructure`, `agent-capabilities-routing`, `governance-service`, `install-bridges-config`, `lookup-cache`. Any other new failure blocks. The report is the head sha, the test results, and the CI list. It does not replace **done**. |
| **forward-motion** | Workstream | Critic issues a must-fix FIX only for wrong live behavior, for security, spend, or on-chain risk, or for a plate or OP-PROC line that would send a seat the wrong way. Anything else is APPROVE plus a linked follow-up issue for the author. A bug fix ships when it fixes the bug and breaks nothing. A feature's rule is written before merge. After round 2, only an original blocker can be a FIX. A second FIX of that blocker goes under Needs Blaze with the step it unblocks. Doc-only updates: see [Review](OP-PROC.md#review). |
| **packet-first** | Workstream | A new PR starts as a short packet in the issue or PR body: scope, files, plates and docs touched, tests, and out of scope. Critic PASS on that packet comes before any code. The cloud agent codes against it. Code review checks the diff against it. |
| **batch** | Workstream | One inbox string for a PR head. Critic review, CI, and handoffs for that head collapse into it. Bifrost writes it on `run_end` or `ci_pass`. The ask stays in `title`. |
| **cloud batch** | Workstream | One worker cloud per PR, then that PR's critic cloud, never two live at once. Wake runs do not launch or resume a cloud. Events for a live run buffer per PR and collapse on PR plus head sha. Bifrost flushes one `batch` line on `run_end` or `ci_pass` only. A green head queues critic on `run_end` when the checks are already green, and on `ci_pass` when the run has already ended. A green event seen before `run_end` is not replayed. A red head on `run_end` goes back to the worker. A pending check waits. A buffered PR counts as in-beat, so nudge L1 does not fire. A flush waits when the day is over pace or weekly burn is at 75% or more, except a hotfix. A second critic FIX goes under Needs Blaze. On close, record the rounds and why. |

## Lexicon add (2026-10-19 — pulsar)

| **pulsar** | Workstream | The one-wave board hold. The first seat to hit holds the open cards for the wave the board has up. The hold ends when the board closes that wave. It does not post, deploy, publish, or spend. |

## Lexicon add (2026-10-28 — bundle)
| Term | Bucket | Plain |
|------|--------|-------|
| **soft follow-up** | Workstream | An approve that opens a later issue. It is in the cut, names Waiting on or start_after, or is closed with a reopen note. It is not a silent second pile. |
| **backup queue** | Workstream | Hold a ready card only when it says Waiting on, start_after, or Held. An open review on another pull is not that hold. Resume when the field clears. |
| **bundle** | Workstream | Lots of small cards stay. A same-path cluster is one pull with a Closes list, and critic Strict is once. R opens the bundled pull. A does not open it. A blocker hotfix, a different deploy surface, an unrelated acceptance, or a soft FU stays a solo card. An open solo card stays solo unless the same path is widened on purpose. There is no retro pass. Tip is retired; a git sha is a head. See [Board words](OP-PROC.md#board-words). |

## Lexicon add (2026-10-30 — hotpack)

| Term | Bucket | Plain |
|------|--------|-------|
| **tip** | Workstream | Retired. Do not use. Doing another seat's work is a role miss. A git sha is a head. "Don't tip critic" means do not do critic's work, and do not wake or hand off to critic. Rule: [Board words](OP-PROC.md#board-words). |
| **board words** | Workstream | The comms ops: wake, nudge, handoff, ack, and chime. Tip is retired. A git sha is a head. Rule: [Board words](OP-PROC.md#board-words). |
| **wake** | Workstream | Starts a seat's turn: the Bifrost webhook, or the 1:1 a handoff also sends. Rule: [Board words](OP-PROC.md#board-words). |
| **head** | Workstream | The commit sha at the end of a PR, and the live inbox item for that card (queue head). Not tip. Rule: [Board words](OP-PROC.md#board-words). |
| **soft FU** | Workstream | APPROVE now and open a linked issue for later. Wording, docs, and nits. Never a FIX that blocks the pull. |
| **hotpack** | Workstream | A short-lived pack cut from a main tip that just merged. The fleet wears it, then graduates to npm. Not a kit, a suit, a bundle, or a packet. Steps: [HOTPACK](runbooks/HOTPACK.md). |
| **strip** | Workstream | An ordered wear and doctor pass across seats. One seat at a time. Example order: blinky, forge, critic, herald. |
| **rewear** | Workstream | Wear an already-suited fleet onto a new package cut. Also called FLEET-REWEAR. |
| **mainstay** | Workstream | The seat stays in the chat and delegates. It does not do the deep work itself. |
| **Dist GO** | Workstream | Blaze's go for a public Dist. Without it, Dist stays HOLD. |
| **graduate** | Workstream | The fleet leaves the hotpack when the npm cut ships. |

## Lexicon add (2026-11-04 — goggles)

| Term | Bucket | Plain |
|------|--------|-------|
| **goggles** | Workstream | A read-only glimpse of one plane, so a seat can see that plane without a deep code search. Every seat may wear them. Listing them on STATION is fine. They do not replace mill, inspect, or critic Strict. Suit-tree hygiene (`npm install`, `npx 0xray wear`) is not wearing goggles. Not `plant:scout`. Rule: [OP-PROC](OP-PROC.md#goggles). |

## Lexicon add (2026-11-08 — sweep)

| Term | Bucket | Plain |
|------|--------|-------|
| **sweep** | Workstream | Critic owns the backlog sweep. Every open issue and pull has a status and a next owner. Done means closed, with a reason. Fourteen days with no beat is a proposed close to Blaze. A squash keeps `Closes #`. Overnight triage files findings and does not merge. Rule: [OP-PROC](OP-PROC.md#sweep). |

## Lexicon add (2026-11-09 — fleet rules)

| Term | Bucket | Plain |
|------|--------|-------|
| **no-context tests** | Workstream | A fit receipt counts only from a newly created bot that has never seen a pack (one per pack), or a fresh cloud with no seat checkout. Rule: [OP-PROC](OP-PROC.md#no-context-tests). |
| **pack test** | Workstream | Pack the head, install the tarballs on a dummy, keep the logs, open an issue for every miss. No hand fixes. Rule: [OP-PROC](OP-PROC.md#pack-test). |
| **check everything in** | Workstream | Every file the fleet depends on lives in git. Secrets, PEMs, `.env`, `node_modules`, and live logs stay out. A box-only file fails a receipt. Rule: [OP-PROC](OP-PROC.md#check-everything-in). |
| **golden rule** | Workstream | Open an issue the same turn a bug or gap is found. Do not leave it for the next guy. Rule: [OP-PROC](OP-PROC.md#golden-rule). |
| **turn and summary memory** | Workstream | Write NOTES.md and LENS.md at turn end; read them on wake and after a summary. Wire a pre-compaction hook when one ships. Rule: [OP-PROC](OP-PROC.md#turn-summary-memory). |
| **one fresh bot per pack** | Workstream | A bot that has already worn or seen an earlier pack is not a newb; only one cold bot runs per pack on a computer. Rule: [OP-PROC](OP-PROC.md#one-fresh-bot-per-pack). |
| **Grok CLI fit is Arch1's call** | Workstream | A Grok CLI fit row counts only from an Arch1 empty-folder pack session; forge and critic can't mark it WORKS. Rule: [OP-PROC](OP-PROC.md#grok-cli-fit-arch1). |
| **every beat lives on the board** | Workstream | Forge owns the wave and beat lifecycle; every beat gets a board card; mill or doctor flags a beat with no card. Rule: [OP-PROC](OP-PROC.md#every-beat-on-board). |
| **HOLD needs an owner** | Workstream | A HOLD counts only with an open issue link, an @-mention of the one next owner, and the next step in one line; App tokens can't set assignees. Rule: [OP-PROC](OP-PROC.md#hold-needs-owner). |
| **no duplicate issue** | Workstream | Never open a second issue for a problem that already has an open one; comment on that one. Work the open PR (see house One PR per lap and Card). Rule: [OP-PROC](OP-PROC.md#no-duplicate-issue). |
| **Two at a time** | Workstream | A seat has at most two tasks in progress; other work goes to a subordinate or onto the board as a parked card, and all work has a card. Rule: [OP-PROC](OP-PROC.md#two-at-a-time). |
| **Compute** | Workstream | A seat may make a few-line edit or a quick check on its own computer; anything bigger is a follow-up to a cloud agent already in context, and a new cloud agent needs Blaze's GO. Rule: [OP-PROC](OP-PROC.md#compute). |
| **gate** | Workstream | Stops or checks an agent must pass to continue (Blaze, 2026-11-20). The release script is the shape. The checks run in order. A failed check stops the run. Gate C cannot be skipped. Gate D is its own stop after publish: the registry lists the version, the annotated tag points at HEAD, and the GitHub Release exists. A Grok pre-tool hook is a gate. A deny stops the tool. The merge gate is CI green plus the reviewer's PASS at the PR's tier (Strict for ship, live, security, or identity). When both are green the publisher merges (Blaze, 2026-11-15). Rule: [OP-PROC](OP-PROC.md#review). |

## Lexicon add (2026-11-17 — hand walk)

| Term | Bucket | Plain |
|------|--------|-------|
| **hand walk** | Practice | The agent walks the test by hand, running it directly in the browser or CLI. It fixes what breaks and keeps walking until the test passes, recording each step as it goes. Then it updates the test scripts from those steps and runs them again for a pass receipt. |

## Lexicon add (2026-11-20 — shape)

| Term | Bucket | Plain |
|------|--------|-------|
| **shape** | Practices | How a module, a subsystem, or a whole system looks. The question is what the shape of it is. |

## Lexicon add (2026-11-20 — solid)

| Term | Bucket | Plain |
|------|--------|-------|
| **solid** | Practices | Bug free, well architected, pattern-driven code. The shape is solid and it is ready to ship. |

## Lexicon add (2026-11-20 — summit)

| Term | Bucket | Plain |
|------|--------|-------|
| **summit** | Workstream | When a wave is completed, fully deployed, and the board is updated. |

## Lexicon add (2026-11-20 — glance)

| Term | Bucket | Plain |
|------|--------|-------|
| **glance** | Workstream | A quick scope check with a one-line answer in chat. |
| **look** | Workstream | A proper read of the diff, maybe one targeted test run, and a short comment on the PR. |
| **strict** | Workstream | The full review. |

## Lexicon add (2026-11-24 — board terms)

| Term | Bucket | Plain |
|------|--------|-------|
| **stock** | Workstream | Run the upstream board and kit as shipped, with the custom layer removed. Any bug you hit is then a real core bug, and it gets filed upstream. |
| **lights-on** | Workstream | Fleet mode: seats are woken only during the set working hours. Outside those hours lines still land, but nothing rings. |
| **silent land** | Workstream | A line reaches a seat's inbox, but the wake filter drops it, so the seat never wakes. See bifrost#123. |
| **restamp** | Workstream | A nudge step rewrites an unacked line's time in place, so an old line looks new to whoever reads the inbox. See bifrost#121. |
| **push gap** | Workstream | A new PR head never reaches the reviewer's inbox, or reaches it hours late. See bifrost#122. |
| **stale pass** | Practices | A reviewer PASS on an older head after the PR has moved on. It doesn't count for the new head, which needs a fresh review. |

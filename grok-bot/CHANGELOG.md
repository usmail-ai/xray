# Changelog

## [Unreleased]

- Goggles: every seat may wear them. They are a read-only glimpse of one plane. Listing them on STATION is fine. They do not replace mill, inspect, or critic Strict.
- House init copies `CADENCE.md` and `OP-PROC.md` into `house/`. The house template's card definition requires R and A (C and I when known); the coordinator refuses a card missing either. Doctor warns when either file is missing; `house init --migrate` copies a missing file and does not overwrite one that already exists.
- Docs: README has an Upgrade section for `house init --migrate` (adds missing `house/CADENCE.md` and `house/OP-PROC.md`, never overwrites; `0xray wear` does not). The same command is in the STATION-BOOT migration notes. Pack OP-PROC describes the house overlay that init now copies.

## [0.1.20] - 2026-11-23

Not published. The release script was not run.

- `near-pay`, `near-cap`, and `near-escrow` stay on testnet. `--network mainnet` is refused unless `NEAR_SPEND_GO=1`. That mode uses Circle mainnet USDC, the mainnet RPC, and the signature domain `escrow-v1|mainnet|...`. Open attaches 0.05 NEAR for storage. Withdraw attaches 1 yoctoNEAR. The mill records the NEAR testnet USDC choice and the Base mainnet USDC choice apart. `foundry-create` does not deploy a contract. #1220
- Docs no longer call `near-1click` testnet. The command is ledger init and does not spend. The helper asks for a Base USDC to NEAR USDC quote on mainnet, capped at 1 USDC, and does not send the transfer. #1241
- `GET /healthz` lists this fleet's seat ids. It has no keys and no webhook URLs. `LIVE_SEAT_IDS` replaces the roster. Unset, the server uses `collector/fleet-roster.json`. #1245
- The station boot follows `inbox-watch`. The skill ships in the package. One monitor task whose command contains `inbox-watch.sh`. A detached process does not count. #1252

### 🔄 Changes

- `stand-up-fleet` and `setup-house` are the kit names. Marketplace names `fleet-stand-up` and `fleet-getting-started` are not files in this package. #1245
- Owner page [github-app-setup.md](skills/stand-up-fleet/github-app-setup.md) is linked from `stand-up-fleet` and `seat-github-key`. Lines the source does not settle stay marked unconfirmed. No PEM, token, or seat key is printed. #1245
- House setup asks for the six `(example)` lines, or offers the safe defaults, before the first doctor run. `house init` does not copy `EXAMPLE.md`. Doctor still fails if `house/EXAMPLE.md` is present. #1245
- Before `railway init`, show `railway whoami` and `railway project list`, and wait for the owner. Set `LIVE_SEAT_IDS`, `LIVE_OWNER`, and `STATION_NUDGE` explicitly. `MESH_PASSWORD` is owner-set and is never written into chat, a tool command, a log, or a file. #1245
- Create the seat bots before the per-seat suit steps. #1245
- `foundry-create` / `near-seat` seal every file under `~/.near-credentials` at mode 0600 and every directory there at mode 0700. #1245
- `foundry-create` and `near-status` print an owner NEAR summary (account, foundry, seat, transaction ids with explorer links, amounts, keys by permission, verified, pending) and store it at `.xray/state/seats/<seat>/near/summary.json` mode 0600. No private key and no seed phrase. #1245
- Every `npx @0xray/grok-bot` line in the kit docs pins `@0.1.20`.

## [0.1.19] - 2026-11-23

### 🔄 Changes

- `foundry-create`, `near-status`, `near-pay`, `near-cap`, `near-escrow`, `near-mailbox`, and `hangar-list` ship in this kit. They stay on NEAR testnet. `near-1click` ships too. Its command only runs `init --ledger` and does not spend. The helper asks for a Base USDC to NEAR USDC quote on mainnet, capped at 1 USDC, and does not send the transfer. `foundry-create` creates the testnet account, seals the full-access key at mode 0600, and writes the foundry record. `near-status` prints the account, the foundry id, the listing, and Pay, Cap, and Escrow. An absent value is `pending`.
- The Grok Bot one-click runs `foundry-create` and `near-status`. It names pay, cap, and escrow and does not run them. It does not pass amounts, and it does not list a shop.
- Skills in the pack for that path: `near-seat`, `foundry-create`, `near-mill`, `ai-agent-on-near`, and `near-audit`.
- `stand-up-fleet` shows that path. The stop before pay is gone. Republish of the 0xRay Fleet Setup marketplace template waits for a separate publish. #1146
- The wake exit gate takes `--git`. A dirty tree, an unpushed commit, or a branch with no upstream fails the turn. Suit files under `.xray` stay out of that count. The kit copies `work-freshness.mjs` beside `exit-gate.mjs` so the check runs from the packed tool.
- The wake routine template's flags hint uses `npx --no-install grok-bot live-inbox --help`, so it runs the installed kit. #1172
- The packed operating procedure records the inbox session stamp, the pattern line, the cite rule, and the leave check. The watcher program stays in the suit checkout, not in this package.
- Every `npx @0xray/grok-bot` line in the kit docs pins `@0.1.19`.

---

## [0.1.18] - 2026-11-15

HOUSE.md holds house values only (#1066).

- The house template keeps the six `(example)` value lines and drops the restated process rules: verdicts, review plate, merge gate, watcher duties, stall sweep, live mesh, station boot, station nudge, the owner-chat line and the live-inbox steps. Its `## Cadence` section now holds only values (watcher owners, stall thresholds, watcher files, merge target, cloud cap, wake routine) and links OP-PROC and CADENCE. `house init --migrate` appends that shorter block.
- The process rules that were only in the template moved, in the same wording, to a new `## Seat loop` section in `CADENCE.md`. Station boot, the station nudge, the owner-chat line, the board rule and the kanban and history notes were already in OP-PROC.
- OP-PROC Review: the green gates sentence now says it covers every tier, Strict included.
- README and llms.txt link the cadence defaults at `CADENCE.md#seat-loop` instead of the missing `docs/opproc-cadence.md`.
- Every `npx @0xray/grok-bot` line in the kit docs pins `@0.1.18`.

## [0.1.17] - 2026-11-15

Fixes from the 0.1.16 cold test.

- The suit proof is `npx 0xray validate` (`✅ plant: mill + inspect fastened`). `0xray inspect` is not in 0xray 4.2.1, which npm installs on Node below 24.22.3. README, AGENTS, llms, the fasten and stand-up-fleet skills, and doctor's Next line now name `validate`. #1068
- The shipped `templates/house/fleet/WAKE-ROUTINE.md` is generic: no default board (`LIVE_URL` and `SEAT_KEYS_DIR` are required and the wake stops when either is unset), no fleet seat names or paths, and no xray checkout. It runs `npx --no-install grok-bot live-inbox` and `grok-bot exit-gate`. The 0xRay fleet's own routine moved to `house/fleet/WAKE-ROUTINE.md`. #1055
- `grok-bot live-inbox <seat> ...` and `grok-bot exit-gate <NOTES.md>` ship in the kit. prepack copies `house/live/tools/live-inbox` (as `lib/live-inbox.py`, needs `python3`) and `exit-gate.mjs` into `lib/`. The docs say how to run them. #1071
- Every `npx @0xray/grok-bot` line in the kit docs pins `@0.1.17`.

## [0.1.16] - 2026-11-15

- OP-PROC: a seat has at most two tasks in progress and all work is on the board (Two at a time). A seat makes only few-line edits on its own computer, and a new cloud agent needs Blaze's GO (Compute). #1063 #1062

## [0.1.15] - 2026-11-15

Fixes from the 0xRay Fleet Setup v7 cold test.

- `grok-bot bifrost init [--check]` ships seat-route setup in the kit. It runs `house/live/tools/bifrost-init` (packed as `lib/bifrost-init.py`, needs `python3`) against `./collector` (a bifrost clone; `BIFROST_FEED` overrides). `--check` fails when there is no routing file. #1050
- `stand-up-fleet` gives a fresh install a full own-board path: clone the public bifrost repo, reset its fleet files, `grok-bot bifrost init`, then `railway up` into a NEW project and service the owner names. It never offers a shared or public board. #1047 #1046
- `house/live/app/deploy.sh` requires `LIVE_RAILWAY_PROJECT` and `LIVE_RAILWAY_SERVICE` (no `burst-live` default) and refuses a deploy dir linked to another project before copying. `seat_keys.sh publish` requires `LIVE_RAILWAY_SERVICE`. #1047
- Every `npx @0xray/grok-bot` line in the kit docs pins `@0.1.15`. #1049
- Doctor passes a house-only folder (`Plant: PASS — house only`) and leaves pay, hangar, Clearing, and Groover out of its Next list there. #1051
- Kit engines are `node >=24`. The `0xray` package keeps the `>=24.22.3` floor. #1052
- `house init` seeds `fleet/activity.jsonl` with one `house-init` line, so a new house has no empty-log warning. #1053
- The wake trap peeks the inbox before turn end. The open head reprints until it is acked.

## [0.1.14] - 2026-11-11

- `stand-up-fleet` is the one pass for a new fleet: house, routes, then one suit per seat. It links the board deploy page and stops before pay and hangar shops.
- Node floor is `>=24.22.3`, the 11 Nov 2026 patched 24 release. README, AGENTS, and llms name that floor. #1015
- Doctor first line is `@0xray/grok-bot@<version> doctor — 0xray@<version> — seat plant check`. A missing 0xray prints `0xray not installed`. The folder line is `Project:`. #998
- House off is `enabled: false` and the detail `house is not enabled here`. The Board line is omitted. #999 #1009
- A bridge that points outside this folder prints `Bridges: WARN`. The same folder prints `Bridges: ok`. #1011
- A packed `node_modules/0xray/vendor/@0xray/repertoire` counts as present. #1005
- OP-PROC records the eight 2026-11-09 fleet rules. #918
- Every wake runs station Full and the wrap-up. #913 #942 #954
- Critic owns the backlog sweep. #900
- A seat bot comment does not wake another seat. #976 #978
- Wake does not clone. It fast-forwards the checkout that is already there. #959 #960
- A closed beat cuts the next eng beat. #895

## [0.1.13] - 2026-11-03

- The owner-message board rule names the cloud tags on the same lines as turn start and turn end. The tag is owner/repo#n or xray#n. `--from owner` stays required. The cloud agent does not post that line.
- Board rule. On every owner message run `live-inbox <seat> --prompt --from owner --note "<gist>"`. Ack a handled line with `live-inbox <seat> --ack <id>`, or `live-inbox <seat> --ack all` once every open line is handled. A cloud agent run uses `live-inbox <seat> --turn start --tag "bc-<first8> <track>"` beside `live-inbox <seat> --cloud launch --agent <bc-id> --tag <card>` on first start or `--cloud reply` on resume, and `live-inbox <seat> --turn end --tag "bc-<first8>"` beside `live-inbox <seat> --cloud finished --agent <bc-id> --tag <card>` (cancel is `--cloud cancel`). The tag is owner/repo#n or xray#n. The cloud agent does not post that line. `--from owner` is required today.
- The pack ships `lib/next-wave.mjs` beside `lib/pulsar-game.mjs`. #749
- The hotpack runbook names tip, soft follow-up, strip, rewear, mainstay, Dist GO, and graduate. #725
- The wave rank lives in this package. It does not import the house tree. A dormant redeploy refuses `git push origin master` and `git reset --hard`. #517 #516
- Goggles in OP-PROC is Nibbler only. The trailing clause is gone. #873 #874 #882 #883

## [0.1.12] - 2026-10-23

- Published Node floor is `>=24.22.1`.

- The cursor folder rule is `OP-PROC.md#cursor-folder`. `LIVE_CURSORS` is not required. A read does not write `<seat>.txt`. Watch scripts run `house/live/tools` from the main checkout.

## 0.1.11 — 2026-10-20

- Seats post owner prompts to the board (#484). Board rule. On every owner message run `live-inbox <seat> --prompt --from owner --note "<gist>"`. Ack a handled line with `live-inbox <seat> --ack <id>`, or `live-inbox <seat> --ack all` once every open line is handled. A cloud agent run uses `live-inbox <seat> --turn start --tag "bc-<first8> <track>"` and `live-inbox <seat> --turn end --tag "bc-<first8>"`. `--from owner` is required today.
- Every activity line goes to history, and the word owner is recognized (#485). History note. Every activity line is archived to history. The word owner is the owner via LIVE_OWNER or the owner-name.
- The live page shows a read-only kanban above Activity (#486). Kanban note. The live page shows a read-only kanban above Activity. Columns are open, review, fix, merge, retest, and done. The deep link is `?card=`.
- A board card for every packet and every cloud agent (#477). A packet post creates the card. The id is `repo#number`, or `packet:<line id>` until a pull request attaches. A cloud agent does not run without that card id. The cloud agent pushes its branch. The seat App opens the pull request. The server attaches both.
- Cards group by status by default, with a by-seat toggle (#457). Default groups are waiting, in review, on hold, parked, and done. By agent restores one group per seat. The choice is kept across a reload.
- Board docs sweep, with migration steps (#487). The seat files share one owner-prompt line. Adoption and migration from 0.1.10 live in `templates/house/STATION-BOOT.md`. `house init` does not overwrite a house file the fleet already has.
- A real owner-chat source is not in this release. The public board serves the kanban and GET /history, /history/cards, and /history/transitions.
- Station boot. Each seat's profile title is `You are <seat>, <role> on the <plane> plane. Run the station skill first (suit <suit path>).` The description opens with the BOOT line. Planes are core, integration, ecosystem, distribution, and live.
- Skills `station`, `seat-label`, and `seat-github-key`. `seat-label` runs in that seat's own chat (`UpdateProfile` title only, then `profile.json`). `~/bin/gh-<seat>` mints a fresh App token every call and never prints the token or the PEM.
- `HOUSE.md` carries `name:` and `OP-PROC:`. The station line template adds `Plane:`, `Skills:`, and `Keys:`. `house/fleet/TRACKS.md` is written when a cloud launches.
- The board posts every pull-request handoff and every review handoff. The coordinator acks only dev lines. A cloud launch needs a card id. The way out writes card title, url, owner seat, stage, and state.
- `grok-bot doctor` warns, and does not fail the plant, when `profile.json` lacks the station hook, when STATION.md is older than NOTES.md, or when `Skills:` or `Keys:` is missing.
- Public board: https://bifrost.0xray.dev. Docs: https://docs.0xray.dev/.

## 0.1.10

- House template `## Cadence` (optional; delete it when the house has no code loop) and starter files: `watchers/merge-queue.md`, `watchers/review-sent.log` and `watchers/stall-sweep.log` (written by `house init`, not shipped as files), `watchers/issue-sweep-last.txt`, `watchers/waveboard-static.md`, `fleet/activity.jsonl`, and `fleet/prompts.jsonl` (a starter file; seats post prompts with `live-inbox <seat> --prompt`). The cadence doc link stays absolute: https://github.com/0xRayAI/xray/blob/main/docs/opproc-cadence.md
- `house init` copies template subfolders. It still refuses when a target file already exists. The copy writes a file only when that file is missing.
- `house init --migrate` appends the template Cadence block when `HOUSE.md` has no `## Cadence` heading, starts missing `watchers/` and `fleet/` files, and never overwrites an existing ledger.
- `grok-bot doctor` warns, and does not fail the plant, when a Cadence section is present and `review-sent.log` or `stall-sweep.log` is missing or older than 2 hours, when the activity log's last line is not JSON with `t_ct`, `kind`, `action`, and `seat`, or when the suit `.xray/codex.json` term count or `lastUpdated` differs from `node_modules/0xray`. When `watchers/` exists and Cadence is missing, doctor hints `grok-bot house init --migrate`.
- Live-mesh lines follow the #248 box reader: box lines carry `seat`, and prompt pulses are `{t_ct, seat, kind: "prompt", action: "sent"}`.
- OP-PROC merge tiers: gates A and C on every merge; B and D set per PR in a new packet `gates:` field (raise-only, locked at review). Gate B runs locally on the owner's machine across TUI environments. Adds proof, review-round, App-only identity, release-order, stacked-fix, fold-watch and stuck-tool rules.
- Lexicon and pack notes since the 0.1.9 publish: chime, packet, EXECUTE, handoff (#221), the pack OP-PROC new-seat gate (#224), and watcher and workstream (#225).

- Since the version bump, before the publish: the kit hides a one-wave range game in `lib/pulsar-game.mjs` (#417).
- Bifrost: one batch flushes per pull-request head (#404), a wave schedule template with a 75% empty-board quiet and a hand-kept board (#400), and wake routing by @-mention only (#303, #311).
- Seat wake: turn start and end on every exit (#355), the card goes to the owner's chat and the stall stays (#399), and the template env defaults are named as one fleet's (#408). That release named `LIVE_CURSORS` as the cursors directory (#409). It is not required now. The cursor folder rule is `OP-PROC.md#cursor-folder`. New `templates/house/fleet/WAKE-ROUTINE.md`.
- Live board: cloud agents show as board rows (#367), card dates, `merged_by` from the GitHub merger, push beats and inbox wake (#362, #366), and a seat can ack merged and dropped inbox lines (#375).
- `grok-bot doctor` follows the fastened plant when the seat is worn (#396).
- Pack docs (OP-PROC, LEXICON, runbooks, skills): the hotfix bypass rule (#331, #333), deploy stages stamped in order (#354, #356), and the memory packet, duplicate-agent guard and no local builds (#378). Drawing skills and `ops/` packets stay in the repo and do not ship in the kit.

## 0.1.9

- `grok-bot house init --migrate` moves `ops/WAVEBOARD.md` to `house/WAVEBOARD.md` and starts `ATTENTION_STATE.md` when that file is missing. It leaves a house file you already changed, and refuses when both boards exist and the house board is not the untouched template. A HOUSE.md line that is exactly `wallet off` (or `Scope: wallet off`) skips Open Wallet, Clearing, and hangar pay steps in `grok-bot doctor`.
- House template: every markdown file under `ops/` carries a one-line 0xRay house-example banner. `house init` also copies `AUTO-REVIEW.md` (blank Ask first and Allow; the only house file that enforces them) and optional `ROLE-MAP.md`. The Roster heading in `HOUSE.md` has no `(example)` line, so doctor still checks the six headings.
- Lead cadence: `ops/LEAD-CADENCE.md` — dummy `SKILLS.md` tests, peer boot (four lines, no command novel), fresh and upgrade registry install, CLI auth URL then poll, branch and pull request, loop until the station card is done, live tracks not an idle timer. `npx 0xray validate` is the check, not leftover init.sh. The clock is pull-request events and the same reviewer. Dispatch is four lines. Ship gates stay with the lead. The public-post clock stays in `ops/dist/CADENCE.md`.
- **Clean ticks every cycle** — rewrite the `/loop` prompt at the end of every live tick. `subscribe_timer` name-dedupe does not update the prompt (`created: false`). Unsubscribe then resubscribe. A tick that contradicts the repo is stale: rewrite the prompt, do not act.
- **Idle `/loop` stop** — when the card and the board are idle, unsubscribe and do not resubscribe. Not a heartbeat on parked work.
- **Subject review. Fix n ship.** After PASS, review the subject, close leftovers, then ship. PASS is not ship.
- groover-hangar is live. Outside sellers can deploy a shop on Base, but paid testing and catalog listing aren't open to them yet.
- Kit is not the fleet. Fleet house SSOT is repo-root `house/` in 0xRayAI/xray, not inside this package (#205).
- Pack `OP-PROC.md` stays generic and does not name fleet seats. Your five principles live in your `house/OP-PROC.md` after init.
- Pack check rejects a `grok-bot/house` tree so the fleet OP-PROC cannot ship in the kit.
- Watcher allowlist for issue and PR cadence is `house/WATCHERS.md` in the xray repo (#205).

## 0.1.8

- OP-PROC: Syncopate six rules, Confer cadence, Board rules and RACI moved into CADENCE.md (#144)

## 0.1.7

- `grok-bot house init` copies HOUSE.md, WAVEBOARD.md, and ATTENTION_STATE.md. It does not copy EXAMPLE.md.
- `grok-bot doctor` FAILs while `house/EXAMPLE.md` exists. The message says to delete it.

## 0.1.6

- General operating page, plus a House section that is the same for every team. This team's own house lives in `house/` and is not in the npm package.
- `templates/house/` is the fill-in starter. `grok-bot house init` copies it into `./house` and refuses if a target file already exists. Skill `setup-house` runs that command.
- `grok-bot doctor` uses `GROK_BOT_HOUSE` when that path is set (the house directory or its `HOUSE.md`). A set path that is missing warns and does not walk. Otherwise doctor walks up from the working directory for `house/HOUSE.md`. No house file warns. Unfilled example lines fail.
- Upgrading from 0.1.5: 29 house-internal docs are no longer in the package. That is `ops/*`, `ops/dist/*`, and three skills (`synaptical-comms`, `enterprise-cos-wave-loop`, `dist-0xrayai-publish`). They stay in this git repo under `grok-bot/ops/` and those skill folders. `grok-bot house init` copies `templates/house/` for a new team and does not restore those 29 docs.

## 0.1.5

- Clear “what runs when” map for bot gates (live hooks + mill/git/release only; skip list). Strict review is ship/live/security/identity only. Everyday ops-doc copies: implementer + CI, no extra reviewer.

## 0.1.4

- Fleet ops: Auto Review Ask-first on npm publish, Railway deploy, hangar/USDC pay, secret gists, and A2A spend (`ops/AUTO-REVIEW-POLICY.md` + `OPS-SPEC.md` capital section).
- Wake hygiene: Blaze 1:1 first; CoS answers live, not backlog text.
- Cloud: private SSOT repos must be readable before launch.

## 0.1.3

- Seat CLI: `npx @0xray/grok-bot doctor` (alias `ready`) proves mill+inspect on this project and prints hangar / Clearing next steps (402, Open Wallet, ZigZag, never mill-plant Clearing into 0xRay).

## 0.1.2

- Ops pack: OPS-CATALOG, SYNAPTICAL-LANES, Dist brand + LEXICON (plain vs shorthand catalog).

## 0.1.1

- Prior release.

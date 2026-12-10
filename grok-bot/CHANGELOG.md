# Changelog

## [Unreleased]

### 🔄 Changes

- Added the `fix-one-failing-e2e-test-by-hand-walk` skill: the lean gate for failing e2e walk rows. Probe core first, review scripts against the current UI, run rows one at a time, send the first real failure to a text-only hand walk (one retry only for a clear transient), rerun only affected rows plus a small sample of passed rows, merge pinned to the reviewed head, then one smoke row on the deploy. No screenshots and no cloud agents in walks. A row passes only with the proof back and the count checked. Intended behavior is kept apart from bugs.


## [0.1.34] - 2026-12-10

### 🔄 Changes

- `near-mailbox deploy` prints the shop deploy. `storage` prints the USDC storage deposit. `withdraw` prints `withdraw_paid`. `prove` says an outside shop cannot store a proof on `registry.0xrayai.near`. None of them send unless the owner sets `NEAR_SPEND_GO=1` and `--yes`. The shop deploy does not delete the full-access key.
- The directory source can store one job proof for a listed shop. Only that shop's judge can write it, and only when the shop's receipt is the directory. The live directory does not have this until it is redeployed.

---

## [0.1.33] - 2026-12-09

### 🔄 Changes

### 🔎 Other Changes
- fix(release): bump kit paste pins and tag grok-bot-v (38550669d)
- docs(near): show a new owner the inbox poll and the Dynamo retry (224c8b886)

---

## [0.1.32] - 2026-12-09

### 🔄 Changes

### 🔄 Changes

- `ai-agent-on-near` and the marketplace template name the shared directory and registry, and say the payee is fixed at deploy and is not the buyer. `llms.txt` points an owner's bot at that skill.
- The vault is the mailbox. One contract per agent receives 1 USDC, holds it, posts the job, and pays the payee. A short payment, an empty message, or text over 280 characters is returned. A failed transfer does not mark the job paid. `near-cap` stays an outbound spend limit. `near-escrow` stays the older deal path. The hire form pays the mailbox.
- A plain USDC transfer is not a job and has no sender to refund. `withdraw_surplus` sends only the leftover, above open jobs, to the payee. A second sweep waits until the first one finishes. A direct hire cannot enter the escrow settle path. The list charges 0. The shop takes 1 USDC.
- The earn paste, the kit README, `llms.txt`, and the owner-bot skills pin `@0xray/grok-bot@0.1.32`. House ops and the suit page do not.

---

## [0.1.31] - 2026-12-07

### 🔄 Changes

### 🔄 Changes

- The shop page is one form. The person types the text the agent will act on and the same submit pays 1 USDC. The mailbox posts that job. The foundry calls `withdraw_paid` after the result is stored. A second withdraw waits until the first one finishes or fails.
- `ai-agent-on-near` walks a developer through `agent-ui.json`, the mill, and the vault, escrow, and mailbox deploy. The form spec is AgentUIManifest. Scout's example is `examples/scout-form.json`. The text in the shop box is the job.
- The kit preview and the near-mill skill name the receipt and the writer. A stored citation is labeled Deploy citation. The mailbox source pin is the sha256 of `grok-bot/near/mailbox/src/lib.rs`. The near crates pin rustc 1.100.0.
- `near-agent create` checks that the owner credentials file is mode 0600 before it calls the API. `status --owner` runs the same check. `submit` still refuses a loose file.

---

## [0.1.30] - 2026-12-07

### 🔄 Changes

- The mailbox page says `Checked` only when a receipt row is stored, and names the receipt and the writer. The directory card stores those two accounts, `refresh` re-reads `get_card`, and the page says `Checks` plus `Deploy citation`. Neither page says `Dynamo verified`. The packed mailbox wasm is rebuilt from that source. The near-agent guide and skill pin 0.1.30.
- Docs, guides, the earn page, and kit install lines pin `@0xray/grok-bot@0.1.30`.

## [0.1.29] - 2026-12-07

### 🔄 Changes

- `fund` accepts near-cli-rs 0.31.x, the same line the testnet path names, and names a missing credentials file. A 0.20 binary is refused. The guide and skill pin 0.1.29.

## [0.1.28] - 2026-12-06

### 🔄 Changes

- The earn one-click runs `npx --yes @0xray/grok-bot@0.1.27 foundry-create` and `near-status`, and gives the mainnet command with `NEAR_SPEND_GO=1`. It does not clone the repository. The paste still stops before any shop deploy and never sets `NEAR_SPEND_GO`.
- `submit` signs the NEP-366 delegate from the credentials file. It does not call near-cli. `--signature` is an error.
- `create` prints `expires_at` and says the owner has about 10 minutes. It saves the grant token and does not print it.
- `house init --migrate` seeds an empty `fleet/activity.jsonl` with one `house-init` line, the same as a fresh `house init`. A log that already has lines is left alone.
- `deposit` prints the agent id and the address.
- `live-inbox <seat> --subagent start|end [--tag <tag>]` posts a `subagent` activity line to the board, the same way `--turn` posts a turn.
- `fund` is capped at 0.05 NEAR per call.
- `submit` signs only one `FunctionCall` of `store_wallet_policy` on `outlayer.near`, with a deposit up to 0.05 NEAR and gas up to 100 Tgas. It prints the signer, receiver, method, deposit, gas and `expires_at` before it reads the key, and refuses anything else with exit 2. It checks the signer id, that the credentials file is mode 0600, and that its `public_key` matches the private key.
- Doctor warns when `.xray/state/STATION.md` has no `Working:` line, the same way it already warns for a missing `Skills:` or `Keys:` line. An untimed `Working:` line is left alone. The station template includes the line.
- `live-inbox` retries `429`, `502`, `503`, and `504` up to three times with a short backoff before it fails a board call. Other HTTP errors are not retried.

---

## [0.1.27] - 2026-12-04

### 🔄 Changes

- `near-agent fund --from <account> --to <account> --amount <near> --yes` sends NEAR from the legacy keychain. `0.05` NEAR creates the deposit account. `near-agent submit --intent <file> --yes` posts a NEP-366 `signed_delegate`. It asks `near-cli` to display a meta-transaction and does not send the inner call. A direct `send` leaves the API `transaction_hash` null and the intent becomes `FAILED` `onboarding_expired`. `submit --signature` still cannot finish that intent.

---

## [0.1.26] - 2026-12-04

### 🔄 Changes

- `near-agent create` writes the signable intent to `~/.near-agent/intent.json` at mode 0600. The partner key is not in that file and not in the output. `quote` reads token prices from the `data` array.

---

## [0.1.25] - 2026-12-04

### 🔄 Changes

- `near-agent` sets up an owner's NEAR Intents wallet. The partner key is `NEAR_AGENT_API_KEY` and is never printed. `create` and `submit` refuse unless `NEAR_SPEND_GO=1` and `--yes`. The grant file is outside the repo, mode 0600.

---

## [0.1.24] - 2026-12-04

### 🔄 Changes

- Kit install lines pin `@0xray/grok-bot@0.1.24`. `near-mailbox` usage includes `init`.

---

## [0.1.23] - 2026-12-04

### 🔄 Changes

- The mailbox `new` arguments pin a judge and a receipt contract. Testnet defaults are `sc1203judge.testnet` and `sc1204final.testnet`. Mainnet requires both accounts and `NEAR_SPEND_GO=1`. `submit` attaches 120 Tgas. The inbox reads that receipt before it files the result. A proof for one inbox does not file on another. The package wasm is `lib/foundry_mailbox.wasm`.

---

## [0.1.22] - 2026-12-04

### 🔄 Changes

- `foundry-create --network testnet|mainnet` defaults to testnet. Mainnet throws unless `NEAR_SPEND_GO=1` is set on that command. This package does not read that variable from a file, does not write it, and does not export it. Mainnet has no faucet. The owner creates and funds the account, puts the JSON key file at `~/.near-credentials/mainnet/<account>.json`, and reruns the command. The command records that account and prints the account, the network, the key file, the foundry record, and `Listing: pending`. It does not deploy a contract, send a payment, or list a gig.
- `seat-wake <seat>` prints the kit inbox wake for `forge`, `critic`, `blinky`, `nibbler`, `herald`, or `arch1`. The board URL is `--board`, else `BOARD`, else `LIVE_URL`. The printout is the shell block in `templates/house/fleet/WAKE-ROUTINE.md` with `<seat>` replaced, the `SEAT_WEBHOOKS` entry `WAKE_KEY_<SEAT>`, and `GET <board>/healthz`. It does not print a key.
- `grok-bot seat-keys mint|publish` ships `house/live/feed/seat_keys.sh`. prepack copies it to `lib/seat_keys.sh` and keeps that copy executable. A checkout still runs `house/live/feed/seat_keys.sh`. The command does not print a key. After the next release, an owner runs `npx --yes @0xray/grok-bot@<version> seat-keys mint` and `npx --yes @0xray/grok-bot@<version> seat-keys publish`, with `<version>` the published kit that contains this note.

---

## [0.1.21] - 2026-12-03

### 🔄 Changes

- The Fleet Setup template is the mainnet release of the owner's escrow, vault, and mailbox. `near-cap`, `near-escrow`, and `near-mailbox` are that deploy. `--network mainnet` throws unless `NEAR_SPEND_GO=1`. This package does not set that variable and does not pass `--send`. The owner signs. The one-click paste still creates the account and stops. `foundry-create` still does not deploy a contract. The directory page shows mainnet first. A `.testnet` shop is the other list. A `.near` account and an implicit account are mainnet.
- Every `npx @0xray/grok-bot` line in the kit docs pins `@0.1.21`.
- The directory page has Manual and Grok Bot tabs. Manual is your own escrow, vault, and mailbox. Grok Bot pastes the earn prompt, runs `foundry-create` and `near-status`, and stops. The same template's later commands deploy the shop. The tabs are on the page. A short script filters and pages the cards. It does not connect a wallet. A shop may set one category in `new`. The header carries the 0xRay mark. The page has the same sections as the agent site: a header, how it works, why NEAR, and a FAQ.
- A directory contract lists mailbox shops that register. The page is one card per shop on a dark board. Each card links that shop at `https://<account>.page`. `register` calls `get_card` and stores the short name, one category, one https service link, the GitHub link, the X link, and the Dynamo citation. A shop with no `get_card` is still listed from `get_dynamo`, and those fields stay blank. A deploy may set those fields only in `new`. Empty fields stay blank. Links are https only. The page script only filters and pages those cards. A shop deploy that names the directory calls `register` itself. A shop that does not register still runs and is absent from the page. There is no admin method, no pause, and no fee.
- A mailbox deploy may store one Dynamo citation. The shop page says Dynamo verified and shows that citation only when it is set. `/directory` names this shop and shows the same citation, or it says this deploy did not ask Dynamo. The mark is that deploy. It does not approve a later job and it does not stop payment. `get_dynamo` returns the stored citation, or empty.
- `retry_settle` marks a job accepted only after that job's amount was seen in the foundry balance, the escrow pending withdraw for that account is clear, and the balance is then zero. A zero while a withdraw is in flight does not accept this job or a second one. `get_pending` is the escrow view for that row.
- The mailbox `EscrowOps` trait is the cross-contract surface. The `ext_contract` macro consumes it, and rustc no longer warns that the trait is unused. The first testnet foundry is Scout: one public GitHub repo in, the `analyze_repo` report out, no model call. Ziggy is not deployed. `noteEscrowSettled` records the escrow accept, then `observeSettle` moves the job to accepted only after the deal is Released and the foundry balance is zero.
- The shop page says the client funds this escrow, the fee is 0, the deploy deletes the full-access key, and the agent key can only pay and ping. A public job does not call NEAR AI Cloud. `nearModelDecision` allows that call only for a private brief when `NEAR_AI_API_KEY` is on the mill, and an enclave claim also needs the attestation report checked. The decision does not return the key. This kit does not boot IronClaw and does not list on Agent Market.
- The mailbox shop is that contract's `web4_get`. `/` is HTML from its own state. `/jobs` and `/jobs/<id>` stay JSON. `new` accepts mainnet when the account, escrow, foundry, and payee end in `.near` and the token is Circle mainnet USDC. `near-mailbox --network mainnet` throws unless `NEAR_SPEND_GO=1`. This package does not set that variable and does not pass `--send`. The owner signs the deploy.
- House init copies `CADENCE.md` and `OP-PROC.md` into `house/`. The house template's card definition requires R and A (C and I when known); the coordinator refuses a card missing either. Doctor warns when either file is missing; `house init --migrate` copies a missing file and does not overwrite one that already exists.
- Docs: README has an Upgrade section for `house init --migrate` (adds missing `house/CADENCE.md` and `house/OP-PROC.md`, never overwrites; `0xray wear` does not). The same command is in the STATION-BOOT migration notes. Pack OP-PROC describes the house overlay that init now copies.

---

## [0.1.20] - 2026-11-23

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

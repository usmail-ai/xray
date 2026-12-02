# Plates for run <run-id>

One plate per pipeline (KIT.md section 5.2, step 1: draw the plates). A stamped plate is the ASCII drawing in `docs-site/docs/plates/<id>.md` plus the matching kit PNG, made with the stamp-plate skill. A lens is a card that names one plate. Write each plate's lens card in `.xray/state/LENS.md` in the same step as the plate, and record it in the Lens column. Do not add a plane.

| Plate id | Side (front end / back end) | Pipeline it draws | plate_type (pipeline / state flow / domain model) | Path (file in the docs) | Existing or stamped this run | Reviewer verdict on the ASCII | Walked against the live product (date, build id) | `Plates read:` listed in PR or handoff | Lens card (LENS.md, same step) |
|---|---|---|---|---|---|---|---|---|---|
| <id> | front end | <entry point or flow> | pipeline | | | | | | |
| <id> | back end | <state machine> | state flow | | | | | |

Minimum set to look for: entry points and surfaces, each setup flow, each edit surface, each input path, lifecycle paths, API surface, job record, state machine, decision code, flags and limits.

Rules: draw what the live product and the real back end do, not what the design says. Left to right for joins across parts. Cite file and line in the part boxes. If a hand walk proves a plate wrong, re-stamp it through the reviewer and regenerate the pairings that came from it.

Source: KIT.md section 5.2. Plate terms from /workspace/packets/bifrost-upgrade-eval/pk/0xray-4.2.4/package/docs-site/docs/plates/stamp-plate.md and /tmp/upstream/xray/.agents/skills/stamp-plate/SKILL.md.

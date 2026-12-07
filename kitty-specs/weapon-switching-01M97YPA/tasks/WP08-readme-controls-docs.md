---
work_package_id: WP08
title: README controls, modules and playtest docs
dependencies:
- WP04
- WP05
- WP06
requirement_refs:
- FR-020
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T037
- T038
- T039
- T040
phase: Phase 5 - Docs and re-pin
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: curator-carla
authoritative_surface: README.md
create_intent: []
execution_mode: code_change
model: ''
owned_files:
- README.md
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP08 – README controls, modules and playtest docs

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `curator-carla`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/weapon-switching`
- **Final merge target for completed work**: `feat/weapon-switching`
- **The execution workspace is resolved later**: worktrees are allocated per computed lane from `lanes.json`;
  trust the path printed by `spec-kitty agent action implement WP08 --agent <name>`. This WP depends on WP04,
  WP05 and WP06 (it documents what they shipped); if the lane does not carry all three, follow the implement
  command's instructions.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `README.md` by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/weapon-switching --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

The README describes the shipped feature accurately (SALT-007, FR-020):

1. **Controls** table: a "Switch weapon" row (`1` / `2`, `Q`, mouse wheel | SWAP | LB); the `Q` "does nothing"
   statements removed everywhere; melee text unchanged.
2. **The game source / The modules**: module count and table include the four new modules
   (`weapons/weapon-arsenal.js`, `weapons/weapon-switch-state.js`, `weapons/pistol-viewmodel.js`,
   `weapons/pistol-geometry.js`); **Project layout** lists them; **Where things are** gains rows for weapon
   switching and the pistol, and the Fire/Reload rows mention the arsenal and pistol.
3. **Playtest** checklist: the switch inputs and pistol checks from `quickstart.md`; **Benchmark** section: the
   switching variant command.
4. **Decisions**: a "Weapon switching (2026-12)" note with the owner decisions and where the evidence lives.
5. Every statement is verified against the code in the lane (no aspirational text).

The fidelity section is **not** this WP's: WP01 added the "Exception in force" paragraph and WP09 replaces the
Retirement rule with the Re-pin rule. Leave that section untouched.

Requirements: FR-020 (README part), C-001 (documents the reused idioms), SALT-007.

## Context & Constraints

- Read `README.md` in full first: sections "Verifying a change" (Playtest, Benchmark), "The game source" (The
  modules, The 2,000-line limit), "Where things are", "Playing" (Controls), "Project layout", "Decisions".
- Read `contracts/input-bindings.md` "Documentation", `quickstart.md`, `research.md` R9, R14, and the owner
  decisions listed in `research.md` "Owner decisions taken during planning" and `spec.md` "Intent Summary".
- Facts to verify in the code before writing (record the check in the Activity Log):
  - bindings in `src/game/input/input.js` (`Digit1`, `Digit2`, `KeyQ`, gamepad button 4, `data-a="switch"`, wheel
    notch constants);
  - the Controls panel rows in `src/game/ui/menus.js`;
  - pistol values in `src/game/weapons/pistol-viewmodel.js` / `pistol-geometry.js` (name "P-12 Pistol", 12 + 48,
    damage, rate cap) and draw times in `weapon-switch-state.js`;
  - the bench option (`benchswitch=1` read by the arsenal; `--query` in `scripts/bench-compare.mjs`);
  - the `weapons` Playwright project in `playwright.config.js` and the new unit tests.
- Writing style: match the README's existing voice (plain, short sentences, tables). Do not add marketing text.
  Do not write a `#` directly followed by digits anywhere (it trips the issue-matrix gate in this repo's tooling).

## Subtasks & Detailed Guidance

### Subtask T037 – Controls rows and the `Q` text

**Steps**:

1. "Playing → Controls" table: add after Reload:
   `| Switch weapon | `1` rifle, `2` pistol; `Q` or one mouse-wheel notch switches | SWAP | LB |`.
   Keep the column order (Action | Keyboard and mouse | Touch | Gamepad).
2. Remove the `Q` sentence after the Melee paragraph ("`Q` is in the same state …"); keep the melee paragraph.
3. "Verifying a change → Playtest → Controls" bullet: remove "and `Q`" from "Melee (…) and `Q` do nothing" and
   adjust the sentence so it still reads correctly.
4. "Where things are": change the "Melee (…) and `Q`" row to Melee only (the `Q` binding now switches weapons).
5. Add a sentence under the table: the mouse wheel switches with or without mouse capture; a gamepad without the
   standard mapping does nothing (existing sentence stays).

### Subtask T038 – Modules, layout and where things live

**Steps**:

1. "The game source": update the module count (today "35 hand-maintained ES modules … 34 subsystem modules");
   count the files in `src/game/` in the lane and write the real numbers.
2. "The modules" table: add four rows in the weapons area, each with what it covers:
   - `weapons/weapon-arsenal.js` — `game.weapon` facade: forwards to the drawn weapon, applies switches, draw pose,
     `weapon:switch` event, bench switching variant;
   - `weapons/weapon-switch-state.js` — pure switching rules (drawn weapon, draw timer, auto-switch); unit-tested;
   - `weapons/pistol-viewmodel.js` — the P-12 pistol: semi-automatic fire, ammunition, reload, aim, own seeded RNG;
   - `weapons/pistol-geometry.js` — procedural pistol model.
   Update the `weapons/weapon-viewmodel.js` row to mention `cancelReload`/`setFireBlocked`.
3. "Where things are": add rows "Switch weapon" (`input/input.js` bindings and wheel → `weapons/weapon-arsenal.js`
   → `weapons/weapon-switch-state.js`) and "Pistol" (`weapons/pistol-viewmodel.js`, `weapons/pistol-geometry.js`,
   shot sound in `audio/sound-generators.js` / `audio/audio-engine.js`); update Fire and Reload rows to say the
   drawn weapon's module handles them.
4. "Project layout": add the four modules and the new tests (`tests/unit/weapon-switch-state.test.js`,
   `tests/unit/pistol-shot-sound.test.js` if WP05 created it, `tests/e2e/weapons.spec.js`).
5. "The 2,000-line limit": if any file crossed the limit in this mission (check `wc -l src/game/**/*.js`), list
   it; otherwise leave the section as is. Mention `sound-generators.js` grew if it did (it is already waived).

### Subtask T039 – Playtest checklist and Benchmark

**Steps**:

1. Playtest list: add a **Weapons** bullet: switch with `1`, `2`, `Q`, wheel up/down, LB, SWAP; `1` with the rifle
   drawn does nothing; pistol single shots, own 12 + 48, harder hits, own sound; switching mid-reload loses no
   rounds; emptying the rifle completely then pulling the trigger draws the pistol; Restart refills both and draws
   the rifle; switching does nothing on the title screen or while paused; SWAP fits the safe areas.
2. Benchmark section: add the switching variant:
   `npm run bench -- --baseline <pre-mission dist> --query benchswitch=1` (draws the pistol and switches every 2 s
   in bench mode; developer-only). Keep the existing rifle-only command.
3. "Automated check" section: mention the new `weapons` Playwright project in the list of projects that
   `npm run check` runs, if the section lists projects.

### Subtask T040 – Decision note; verification; handoff

**Steps**:

1. "Decisions": add "### Weapon switching (2026-12)" with: the pistol as backup sidearm (semi-auto, 12 + 48,
   about 34 damage, ≤ 6 shots/s), the switch inputs, draw times 0.45 / 0.75 s, auto-switch only when the rifle is
   fully empty, `Q` repurposed (overrides only the earlier keep-`Q` decision), the arsenal facade design, the
   fidelity exception and end-of-mission re-pin (DM-01M97Z4Y65683JHP7Z9ABQH305, DM-01M97Z8SVBGXVST777S1NF1QFW), and
   where the evidence is (WP Activity Logs, mission review). Cite decision ids as plain text.
2. Verification pass: for every row you added or changed, open the code and confirm it. Record a short table in the
   Activity Log (claim → file:line).
3. `npm run check` green (README-only change; confirms nothing else moved).
4. Owner gate: docs change no game feel; the owner may review the README text or waive. Record "Owner review/waiver:
   OPEN" unless the owner has said otherwise.

## Test Strategy

No automated test for prose; the verification table (T040) is the evidence.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Docs describe intent instead of code | T040 claim → file:line table |
| Touching the fidelity section WP09 owns | Explicitly out of scope here |
| `#` + digits in text | Avoid; use "issue 10" style or rephrase |

## Definition of Done

- [ ] T037–T040 done and marked done.
- [ ] README controls, modules, layout, playtest, bench and decisions updated; `Q` "does nothing" text gone.
- [ ] Verification table recorded; `npm run check` green.

## Reviewer Guidance

- Compare the Controls table with `input.js` and `menus.js`.
- Module count equals `ls src/game/**/*.js | wc -l` in the lane.
- Fidelity section unchanged by this WP.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks

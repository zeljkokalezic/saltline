---
work_package_id: WP08
title: README controls, modules and playtest docs
dependencies:
- WP07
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
agent: claude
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
  trust the path printed by `spec-kitty agent action implement WP08 --agent <name>`. It documents what WP04, WP05
  and WP06 shipped (and the `weapons` tests from WP07); the mission runs in one serial lane, so all of them are
  already in the lane, ordered after WP07.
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

1. **Controls** table: the "Switch weapon" row WP06 added is correct; the `Q` "does nothing" statements are gone
   everywhere; melee text unchanged.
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

> Each of WP02–WP07 already added the README rows for its own change (SALT-007 per WP): module-table rows
> (WP02–WP05), the Controls row and the `Q` text (WP06), the Benchmark variant (WP04) and the Weapons safety-net
> subsection (WP07). This WP **checks and completes** those edits and adds what belongs to no single WP. Do not
> duplicate rows; fix them in place if they are wrong.

### Subtask T037 – Controls rows and the `Q` text (check and complete)

**Steps**:

1. "Playing → Controls" table: confirm WP06's "Switch weapon" row matches the code
   (`| Switch weapon | `1` rifle, `2` pistol; `Q` or one mouse-wheel notch switches | SWAP | LB |`, after Reload,
   column order Action | Keyboard and mouse | Touch | Gamepad).
2. Confirm no README text still says `Q` does nothing (Controls paragraph, Playtest bullet, Where things are); the
   melee text stays.
3. Add a sentence under the table if missing: the mouse wheel switches with or without mouse capture; a gamepad
   without the standard mapping does nothing (the existing sentence stays).

### Subtask T038 – Modules, layout and where things live

**Steps**:

1. "The game source": update the module count (today "35 hand-maintained ES modules … 34 subsystem modules");
   count the files in `src/game/` in the lane and write the real numbers.
2. "The modules" table: confirm the four rows WP02–WP04 added (`weapons/weapon-switch-state.js`,
   `weapons/weapon-arsenal.js`, `weapons/pistol-viewmodel.js`, `weapons/pistol-geometry.js`), the
   `weapons/weapon-viewmodel.js` hook note (WP03) and the audio rows (WP05) against the code; fix wording in place.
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
2. Benchmark section: confirm WP04's switching variant
   (`npm run bench -- --baseline <pre-mission dist> --query benchswitch=1`) and that the rifle-only command stays.
3. "Automated check" / "The safety net": confirm WP07's `weapons` project text.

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
- 2026-12-07T14:58:29Z – claude-strata – shell_pid=1578061 – T037-T040 done. Verification table (claim -> code): Switch weapon bindings (1/2/Q, wheel notch 50px, gamepad btn 4, data-a=switch) -> src/game/input/input.js:15-22,43,319,492; wheel works without pointer lock -> input.js:222; Controls panel rows -> src/game/ui/menus.js:44,59,148; P-12 Pistol, 12+48, damage 34, 1/6 s cap -> weapons/pistol-geometry.js:12, weapons/pistol-viewmodel.js:19-27; draw times 0.45/0.75 s -> weapons/weapon-switch-state.js:11; auto-switch only when rifle fully empty -> weapon-switch-state.js:74-76; benchswitch=1 -> weapons/weapon-arsenal.js:94; --query -> scripts/bench-compare.mjs:58; weapons project -> playwright.config.js:26; module count 39 (1 entry + 38 subsystems, find src/game -name '*.js' | wc -l = 39); sound-generators.js 2113 -> 2169 lines (weapon-switching pistol sound; waiver already covers it); no other file crossed 2,000 lines. Q 'does nothing' text: none remains (the readable-game-modules Decisions entry is a dated historical record, kept; the new Weapon switching decision notes the Q repurpose). Fidelity section untouched (WP01/WP09 own it). npm run check green: build, lint, vitest, all five Playwright projects, 32 tests passed. Owner review/waiver: OPEN (docs-only change, no game feel; owner may review the README text or waive).
- 2026-12-07T14:59:04Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 135 (primary implement): implementation handed to review. WP08 is done and handed to review. Summary: **What changed** (`README.md` only, commit `60ce21d`): - **T037 – Controls**: the "Switch weapon" row (added by WP06) verified against `input.js`/`menus.js`; added the missing sentence that one wheel notch switches with or without mouse capture (the gamepad-mapping sentence was already there). No `Q` "does nothing" text remains outside the dated readable-game-modules decision record, which is kept as history; melee text untouched. - **T038 – Modules/layout**: module count corrected 35→**39** (verified: `find src/game -name '*.js'` = 39, entry + 38 subsystems) in both "The game source" and Project layout; Fire and Reload rows now name the drawn wea…
- 2026-12-07T15:04:30Z – claude – shell_pid=1578061 – Kitty Conductor run 136 (primary review): review: approved. I approved WP08. It only changes `README.md` (commit `60ce21d`), and every statement I checked matches the code in the lane. - **Controls:** the "Switch weapon" row matches the bindings in `input.js` and the Controls panel in `menus.js`: `1`/`2`, `Q`, a 50 px wheel notch, gamepad button 4 and SWAP. The new sentence that the wheel switches with or without mouse capture is true (`input.js:222`). No current text still says `Q` does nothing. The only mention left is the dated readable-game-modules decision, and the new decision note says `Q` was repurposed. The melee text is unchanged. - **Modules:** `src/game/` has 39 `.js` files, the entry plus 38 subsystem modules, matching the README. The n…
- 2026-12-07T16:43:32Z – owner – shell_pid=1578061 – Owner review/waiver: WAIVED by the owner with the reason 'no game feel change' (SALT-002/SALT-008, DM-01M98P225291NM73RPSHGRE6C0).

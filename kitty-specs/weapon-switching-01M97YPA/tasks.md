# Work Packages: Second weapon and weapon switching

**Inputs**: Design documents from `kitty-specs/weapon-switching-01M97YPA/`
**Prerequisites**: plan.md (required), spec.md (user stories), research.md, data-model.md, contracts/, quickstart.md

**Tests**: Requested by the spec (NFR-006) and the plan (research R13): a Vitest suite for the pure switching
rules and a Playwright `weapons` project for the real game. Existing replays, screenshots and the stats
fixture are **never refreshed** in this mission (NFR-003).

**Organization**: Fine-grained subtasks (`Txxx`) roll up into work packages (`WPxx`). Each work package is
independently deliverable and reviewable. Subtask completion is recorded with
`spec-kitty agent tasks mark-status <Txxx> --status done` (event log), not by editing this file.

**Prompt Files**: Each work package references a matching prompt file in `tasks/`.

## Cross-cutting rules (apply to every WP that edits `src/game/**`)

- The game-fidelity exception (WP01) must be merged before any `src/game/**` change (SALT-008).
- Module forms stay inside the README "How to edit the game" rules: named relative imports (imported name
  equals exported name, no `as`), `export function` / `export var|let|const` / `export class`; no default
  exports, export lists, re-exports or dynamic imports.
- Every new **top-level** name is unique across all of `src/game/` (planned for the WP09 re-pin join; kept
  as a naming rule after the replan retired the re-pin). New code uses descriptive names (no new names of two characters or fewer except `i`/`j`/`k`
  loop counters).
- New code never calls `game.rng` or `game.rng.fork()` (research R3).
- No file under `src/game/` grows past 2,000 lines unless it is already on the README waiver list.
- `package.json` and `package-lock.json` never change (C-002), except that WP09 removes the `check:fidelity`
  script (DM-01M98MQ5YWTQBWHP2FG5VVMYYE; scripts only, no dependency change); `src/styles/ui.css`, `index.html`,
  `tests/replays/*.json`, `tests/visual/__screenshots__/*` and `tests/fixtures/render-stats.json` never change.
- `npm run check` is green before handoff (SALT-001, C-006). Until WP09, the real-source fidelity tests show
  as skipped with the `identityEnforced=false` reason; that is the approved exception, not a failure. WP09
  retires them (DM-01M98MQ5YWTQBWHP2FG5VVMYYE).
- Owner playtest (SALT-002, C-003): a WP that changes game feel or rendering is done only after the owner
  playtests it or explicitly waives the playtest. Unattended runs record the playtest as OPEN with exact
  steps; nobody invents a report or a waiver.

## Dependency graph and lane

```
WP01 → WP02 → WP03 → WP04 → WP05 → WP06 → WP07 → WP08 → WP09     (one execution lane: lane-a)
```

Why one serial lane: WP01 pauses the real-source fidelity tests and WP09 retires them, so both must own
`tests/fixtures/fidelity-gates.json` and the two fidelity test files. Spec Kitty puts WPs that share files in the
same lane, and every other WP sits between WP01 and WP09 in the dependency graph, so any split into parallel lanes
forms a lane cycle (finalize-tasks rejects it). Each code WP also owns `README.md` because it documents its own
change there (SALT-007, README current per WP); WP08 checks and completes the docs.

Logical dependencies (what each WP really needs) are narrower: WP05 needs only WP01, WP06 needs WP03, WP08 needs
WP04–WP07. They are serialised (WP05 after WP04, WP06 after WP05, WP08 after WP07) so no two WPs are ever ready at
the same time in the shared lane worktree.

Parallel opportunities: none at execution time (single lane). The order front-loads the risky parts: the
rifle-unchanged proof (WP03) before any new weapon, the pistol (WP04) before its sound and inputs.

---

## Work Package WP01: Fidelity gate exception (Priority: P0)

**Goal**: Pause the real-source game-fidelity tests behind `identityEnforced: false` with a visible,
reasoned skip, so `npm run check` stays the handoff gate while gameplay code diverges (IC-01).
**Independent Test**: `npm run check` is green with exactly the five real-source groups skipped; flipping the
key to `true` on the unchanged source makes those groups pass again.
**Prompt**: `tasks/WP01-fidelity-gate-exception.md`
**Estimated prompt size**: ~330 lines

### Included Subtasks
- T001 Add `identityEnforced: false` to `tests/fixtures/fidelity-gates.json`; missing key means enforced (WP01)
- T002 Gate the identity, rename, hand-rewrite and mutation real-source groups in `tests/unit/game-fidelity.test.js` (WP01)
- T003 Gate the binding-name gate in `tests/unit/binding-names.test.js` (WP01)
- T004 README fidelity section: record the exception in force and its decision (WP01)
- T005 Prove the exception: exact skips, flip-to-true pass, throwaway gameplay edit stays green; SALT-008 commit text (WP01)

### Implementation Notes
- No `src/game/**` change. `scripts/game-fidelity.mjs` is not touched: `readGates()` already returns the whole JSON.
- Skip reason text is fixed by `contracts/fidelity-repin.md` Phase 1.

### Parallel Opportunities
- None inside the WP; it is the root of the graph.

### Dependencies
- None.

### Risks & Mitigations
- Skipping too little leaves the suite red once gameplay changes: T005 proves coverage with a throwaway edit.
- Gameplay riding along (SALT-005): the WP owns no game source.

---

## Work Package WP02: Switching rules (pure state module) (Priority: P1)

**Goal**: One pure, three.js-free module that owns "which weapon is drawn" and the draw timer, with every
rule from `data-model.md` covered by Vitest (IC-02, first half).
**Independent Test**: `npx vitest run tests/unit/weapon-switch-state.test.js` passes, and each test fails when
its rule is broken.
**Prompt**: `tasks/WP02-switching-rules-state-module.md`
**Estimated prompt size**: ~400 lines

### Included Subtasks
- T006 Module skeleton: draw-time constants, `createWeaponSwitchState()`, `resetWeaponSwitchState()`, preallocated step result (WP02)
- T007 Ordered request processing: direct select, same-weapon no-op, toggle, retarget and timer restart, ignore when not playing (WP02)
- T008 Draw timer and fire block: epsilon-safe countdown, `drawing`/`fireBlocked`, switch effect `{ from, to, auto }` (WP02)
- T009 Auto-switch rule: trigger-pull edge, rifle fully empty, pistol has rounds, nothing else (WP02)
- T010 Vitest suite `tests/unit/weapon-switch-state.test.js` covering every rule and the timings (WP02)

### Implementation Notes
- No allocation per step: the module reuses one result object.
- Not imported by the game yet; WP03 wires it.

### Parallel Opportunities
- None (single serial lane).

### Dependencies
- Depends on WP01.

### Risks & Mitigations
- Floating-point draw timer at 1/60 s steps: an epsilon makes 0.45 s complete on frame 27.

---

## Work Package WP03: Arsenal facade, rifle hooks and boot wiring (Priority: P1)

**Goal**: `game.weapon` becomes the arsenal facade, forwarding to the drawn weapon; the rifle gains only
`cancelReload()` and `setFireBlocked()`; with the rifle drawn the game is unchanged (IC-02, second half).
**Independent Test**: `npm run check` is green with the movement replay exact, the firing replay in tolerance,
the four screenshots and the stats fixture unchanged; `__G.weapon.arsenal` reports the rifle drawn.
**Prompt**: `tasks/WP03-arsenal-facade-rifle-hooks.md`
**Estimated prompt size**: ~520 lines

### Included Subtasks
- T011 Rifle `cancelReload()`: clear the reload without moving rounds, restore poses, emit the `cancel` phase (WP03)
- T012 Rifle `setFireBlocked()`, `weapon: 'rifle'` key on rifle events, export the shared viewmodel helpers (WP03)
- T013 `weapon-arsenal.js` facade: forwarded getters and methods, `select`/`toggle`, `arsenal` snapshot, optional pistol slot (WP03)
- T014 Arsenal `update(dt)`: requests, state step, switch effects, draw pose, `weapon:switch` event (WP03)
- T015 Boot wiring in `saltline.js` (rifle created first), reset/visibility semantics, `benchswitch` bench variant (WP03)
- T016 Prove NFR-003 unchanged; owner playtest handoff (WP03)

### Implementation Notes
- The pistol slot stays `null` until WP04; with no pistol every switch request is a no-op.
- Reads `game.input.weaponRequests` defensively (absent until WP06).

### Parallel Opportunities
- None (WP04 and WP06 both build on it).

### Dependencies
- Depends on WP02.

### Risks & Mitigations
- Boot order or an extra RNG draw breaks the exact movement replay: rifle first, no `game.rng` use.

---

## Work Package WP04: Pistol model and viewmodel (Priority: P1)

**Goal**: The pistol itself: procedural model in the gloved hands, semi-automatic fire capped at 6 shots/s,
34 damage, 12 + 48 rounds with its own reload, aim, own RNG, disposed on teardown, wired into the arsenal
(IC-03).
**Independent Test**: With `__G.weapon.select('pistol')` the pistol is drawn, the HUD shows "P-12 Pistol"
with 12 pips, one shot per trigger press, damage 34, reload from its own reserve; stats unchanged with the
rifle drawn.
**Prompt**: `tasks/WP04-pistol-model-viewmodel.md`
**Estimated prompt size**: ~600 lines

### Included Subtasks
- T017 `pistol-geometry.js`: procedural slide, frame, grip, magazine and sights, merged per material, within budget (WP04)
- T018 `pistol-viewmodel.js` scaffold: root, materials, gloved hands, muzzle flash, own seeded RNG, boot log, `dispose()` (WP04)
- T019 Semi-automatic fire: rising edge, 1/6 s minimum interval, damage 34 / range 200, effects and events (WP04)
- T020 Ammunition and reload: 12 + 48, magin transfer, dry fire and auto-reload, `cancelReload`, `setFireBlocked`, `reset` (WP04)
- T021 Aim, hold pose, sway and state reporting; full rifle-shaped API (WP04)
- T022 Wire the pistol into the arsenal (rifle first, rifle-only fallback); HUD label and pips check (WP04)
- T023 Performance evidence: stats, pistol-drawn render stats, `bench-compare --query`, owner bench and playtest handoff (WP04)

### Implementation Notes
- Reuse the rifle's material patch and helpers exported by WP03; no new colours (C-001).
- Triangle budget ≤ 25% of the rifle, meshes ≤ the rifle's.

### Parallel Opportunities
- None (single serial lane); shares no source file with WP06.

### Dependencies
- Depends on WP03.

### Risks & Mitigations
- GPU cost on weak devices: budget, hidden when holstered, owner bench (SALT-003).

---

## Work Package WP05: Pistol shot sound (Priority: P2)

**Goal**: A procedurally generated `pistol_shot`, audibly different from the rifle, played when a
`weapon:fire` event carries `weapon: 'pistol'` (FR-019).
**Independent Test**: A unit check shows the pistol samples differ from the rifle's (length/energy profile);
in the dev build each weapon has its own shot sound.
**Prompt**: `tasks/WP05-pistol-shot-sound.md`
**Estimated prompt size**: ~260 lines

### Included Subtasks
- T024 `pistol_shot` generator in `sound-generators.js` with the 4-variant scheme (WP05)
- T025 Register `pistol_shot` in the audio engine's sample table and route `weapon:fire` by `payload.weapon` (WP05)
- T026 Verify distinctness and no regression; owner listening check handoff (WP05)

### Implementation Notes
- Rifle path byte-for-byte unchanged when `payload.weapon !== 'pistol'`.

### Parallel Opportunities
- None (single serial lane); logically independent of WP02–WP04 and WP06.

### Dependencies
- Depends on WP04 (serialised; logically only WP01). The pistol is drawable when this WP runs.

### Risks & Mitigations
- `sound-generators.js` is already over 2,000 lines (waived): keep the addition small and report its size.

---

## Work Package WP06: Switch inputs on every device and the Controls panel (Priority: P1)

**Goal**: `1`/`2`, `Q`, mouse wheel, gamepad LB and a touch SWAP button produce ordered weapon requests
during play only; the in-game Controls panel lists them (IC-04, FR-020 panel part).
**Independent Test**: In the dev build each input switches weapons during play and does nothing on the title
screen or while paused; the Controls panel lists the switch rows; screenshots unchanged.
**Prompt**: `tasks/WP06-switch-inputs-controls-panel.md`
**Estimated prompt size**: ~470 lines

### Included Subtasks
- T027 Key and pad bindings (`Digit1`, `Digit2`, `KeyQ`, button 4) and the preallocated `weaponRequests` queue (WP06)
- T028 Wheel listener with the notch rule, gameplay-only `preventDefault`, works without pointer lock (WP06)
- T029 Touch SWAP button with inline safe-area position; tap appends one toggle request (WP06)
- T030 Controls panel rows (keyboard, touch, gamepad note) in `menus.js`; title legend unchanged (WP06)
- T031 Verify every input against the real game; `npm run check`; owner playtest handoff (SC-001) (WP06)

### Implementation Notes
- `Q`'s "No effect today" marker is removed; melee markers stay (C-005).

### Parallel Opportunities
- None (single serial lane).

### Dependencies
- Depends on WP05 (serialised; logically only WP03). Pistol and sound are in the lane, so every input switches
  real weapons.

### Risks & Mitigations
- Trackpad wheel bursts: 50 px notches, 200 ms reset; tuned at the owner playtest.

---

## Work Package WP07: Automated coverage in the real game (Priority: P2)

**Goal**: A Playwright `weapons` project that proves pistol fire, per-weapon ammunition, every keyboard and
mouse switch input, draw timing, auto-switch, restart refill and the touch SWAP placement (IC-06, NFR-006).
**Independent Test**: `npx playwright test --project weapons` passes; each case fails when its rule is broken.
**Prompt**: `tasks/WP07-weapons-e2e-coverage.md`
**Estimated prompt size**: ~480 lines

### Included Subtasks
- T032 Driver `wheel` input type and the `weapons` Playwright project (WP07)
- T033 Pistol cases: draw with `2`, hold fire 2 s gives one shot, taps and the 6/s cap, damage 34, own reload (WP07)
- T034 Switch cases: `1`/`2`/`Q`/wheel up/wheel down, same-key no-op, draw timing, fire blocked, reload cancel, paused and title ignored (WP07)
- T035 Ammunition and backup cases: per-weapon counts, auto-switch rules, restart refill, 20 rapid switches (SC-003) (WP07)
- T036 Touch SWAP placement and tap; pistol-drawn render stats logged; full `npm run check` (WP07)

### Implementation Notes
- Fire with `Enter`; read state through `window.__G.weapon.arsenal`; never change the snapshot shape.

### Parallel Opportunities
- None (needs WP04 and WP06).

### Dependencies
- Depends on WP04, WP06.

### Risks & Mitigations
- The firing replay can flake under 3-worker load: rerun it alone, then the full suite, before calling a regression.

---

## Work Package WP08: README controls, modules and playtest docs (Priority: P2)

**Goal**: The README describes the shipped weapon switching: controls table, `Q` text, where things live,
module table and layout, playtest checklist, bench variant and the decision notes (FR-020, SALT-007).
**Independent Test**: Every README claim about the new inputs, modules and commands matches the code.
**Prompt**: `tasks/WP08-readme-controls-docs.md`
**Estimated prompt size**: ~300 lines

### Included Subtasks
- T037 Controls table "Switch weapon" row; remove the `Q` "does nothing" text in Controls, Playtest and Where things are (WP08)
- T038 Module table, module count, "Where things are" rows and project layout for the four new modules (WP08)
- T039 Playtest checklist and Benchmark section: switch inputs, pistol checks, the `benchswitch` variant command (WP08)
- T040 "Weapon switching (2026-12)" decision note; verify every claim against the code; owner review handoff (WP08)

### Implementation Notes
- WP02–WP07 each add their own README rows; WP08 checks them against the code and completes the rest.
- The fidelity "Retirement rule" paragraph is WP09's (replaced by its retirement note); WP08 leaves the fidelity section as WP01 left it.

### Parallel Opportunities
- None (single serial lane).

### Dependencies
- Depends on WP07 (serialised; documents WP02–WP07).

### Risks & Mitigations
- Drift between docs and code: T040 checks each row against the code.

---

## Work Package WP09: Fidelity retirement and lint bug checks (Priority: P0, last)

**Goal**: End the SALT-008 exception by **retiring** the real-source fidelity comparison
(DM-01M98MQ5YWTQBWHP2FG5VVMYYE, which supersedes DM-01M97Z4Y65683JHP7Z9ABQH305 "re-base at the end"). Its
bug checks are replaced by four Biome rules, the binding-name gate is rewritten so it needs no reference, and the
README fidelity section becomes a record (IC-07).
**Independent Test**: `npm run check` green with 0 skipped in the two fidelity test files; `npm run lint` 0/0 with
the four rules on; `tests/unit/lint-rules.test.js` shows each rule catching its bug; no `identityEnforced`, no
`check:fidelity`.
**Prompt**: `tasks/WP09-fidelity-repin.md` (filename kept from the first plan)
**Estimated prompt size**: ~330 lines

### Included Subtasks
- T041 Turn on `noImportAssign`, `noUndeclaredVariables`, `noUnresolvedImports`, `noConstAssign` in `biome.json` for every linted file (WP09)
- T042 `tests/unit/lint-rules.test.js`: config pin plus one temp-project behaviour case per rule (WP09)
- T043 Delete the real-source groups (identity, rename, hand rewrites, mutations) and WP01's gating from `game-fidelity.test.js`; keep the capture, normaliser and synthetic tests (WP09)
- T044 Binding-name gate without a reference: a short name (two characters or fewer) must be on the conventional list; two synthetic cases (WP09)
- T045 Remove `identityEnforced` and the `check:fidelity` script; README retirement note and "Bug checks"; proofs; owner waiver handoff (WP09)

### Implementation Notes
- Replanned after the first claim: no re-pin script, no `joined-source` reference, no kept-names re-keying.
- Measured while replanning (post-mission lane source): the four rules report 0 findings across all 74 linted files;
  all 215 short bindings in `src/game/` are on the conventional list.
- Biome stdin mode does not name rules in 2.6.9; the rule tests use a temp project built from the project's own
  rule settings.
- Removing the `check:fidelity` script is the one `package.json` change in this mission. It touches scripts
  only, and no dependency changes (C-002 holds).

### Parallel Opportunities
- None; it is last.

### Dependencies
- Depends on WP07, WP08.

### Risks & Mitigations
- A kept synthetic test loses a helper it needs: delete a helper only after confirming nothing else calls it; the kept tests must still pass.
- Rule tests pass vacuously: assert the exact (file, rule) pairs and that the clean file has none.

---

## Subtask Index (Reference)

| Subtask ID | Summary | Work Package | Parallel |
|------------|---------|--------------|----------|
| T001 | `identityEnforced` key | WP01 | No |
| T002 | Gate game-fidelity real-source groups | WP01 | [P] |
| T003 | Gate binding-name gate | WP01 | [P] |
| T004 | README exception note | WP01 | [P] |
| T005 | Prove the exception | WP01 | No |
| T006 | State module skeleton | WP02 | No |
| T007 | Request processing | WP02 | No |
| T008 | Draw timer and fire block | WP02 | No |
| T009 | Auto-switch rule | WP02 | No |
| T010 | Vitest suite | WP02 | No |
| T011 | Rifle `cancelReload` | WP03 | [P] |
| T012 | Rifle `setFireBlocked`, event key, helper exports | WP03 | [P] |
| T013 | Arsenal facade | WP03 | No |
| T014 | Arsenal per-frame update | WP03 | No |
| T015 | Boot wiring, reset, bench variant | WP03 | No |
| T016 | NFR-003 proof, playtest handoff | WP03 | No |
| T017 | Pistol geometry | WP04 | [P] |
| T018 | Pistol viewmodel scaffold | WP04 | No |
| T019 | Semi-automatic fire | WP04 | No |
| T020 | Pistol ammunition and reload | WP04 | No |
| T021 | Pistol aim, pose, API | WP04 | No |
| T022 | Wire pistol into arsenal | WP04 | No |
| T023 | Performance evidence, bench query | WP04 | No |
| T024 | `pistol_shot` generator | WP05 | No |
| T025 | Audio routing | WP05 | No |
| T026 | Sound verification | WP05 | No |
| T027 | Key/pad bindings, request queue | WP06 | No |
| T028 | Wheel notch rule | WP06 | No |
| T029 | Touch SWAP button | WP06 | No |
| T030 | Controls panel rows | WP06 | [P] |
| T031 | Input verification, playtest | WP06 | No |
| T032 | Driver wheel, `weapons` project | WP07 | No |
| T033 | Pistol e2e cases | WP07 | No |
| T034 | Switch e2e cases | WP07 | No |
| T035 | Ammunition/backup e2e cases | WP07 | No |
| T036 | Touch SWAP e2e, stats, full check | WP07 | No |
| T037 | README controls rows | WP08 | [P] |
| T038 | README modules and layout | WP08 | [P] |
| T039 | README playtest and bench | WP08 | [P] |
| T040 | README decision note, verification | WP08 | No |
| T041 | Four Biome bug rules | WP09 | No |
| T042 | Lint-rule tests | WP09 | No |
| T043 | Retire real-source fidelity groups | WP09 | No |
| T044 | Reference-free name gate | WP09 | No |
| T045 | Fixture, script, README retirement, handoff | WP09 | No |

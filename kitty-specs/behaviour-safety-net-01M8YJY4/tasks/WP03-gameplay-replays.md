---
work_package_id: WP03
title: Gameplay replays and comparison
dependencies:
- WP01
requirement_refs:
- C-003
- FR-005
- FR-006
- FR-007
- NFR-002
- NFR-003
planning_base_branch: feat/behaviour-safety-net
merge_target_branch: feat/behaviour-safety-net
branch_strategy: Planning artifacts for this mission were generated on feat/behaviour-safety-net. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/behaviour-safety-net unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-behaviour-safety-net-01M8YJY4
base_commit: 475724f62f7e60b457451fe471084b0ff956e64e
created_at: '2026-12-04T19:35:49.227661+00:00'
subtasks:
- T012
- T013
- T014
- T015
- T016
- T017
phase: Phase 2 - Safety net tests
history:
- at: '2026-12-03T19:33:19Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tests/e2e/support/
create_intent:
- tests/e2e/support/compare.js
- tests/e2e/replay.spec.js
- tests/replays/movement.json
- tests/replays/firing.json
- tests/unit/compare.test.js
execution_mode: code_change
model: ''
owned_files:
- tests/e2e/support/compare.js
- tests/e2e/replay.spec.js
- tests/replays/**
- tests/unit/compare.test.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP03 – Gameplay replays and comparison

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `implementer-ivan`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and select the best match for this work package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/behaviour-safety-net`
- **Final merge target for completed work**: `feat/behaviour-safety-net`
- **Actual execution workspace is resolved later**: `/spec-kitty.implement` decides the lane workspace path from `lanes.json` and records the lane branch in `base_branch`. Sequential WPs in the same lane reuse the same worktree.
- **If the resolved workspace differs from your expectation**: trust the path printed by `spec-kitty agent action implement`; do not manually create a different worktree.
- **If human instructions contradict these fields**: stop and resolve the intended landing branch before working.
- **Never commit `kitty-specs/` files on the lane branch.** Commit only your owned code files there (`git add <owned files>`, not `git add -A`). Record Activity Log entries and status only through `spec-kitty` commands, which write to the planning branch; if `kitty-specs/` shows as changed in the lane worktree, leave it uncommitted. (WP01's approval was refused by the lane guard for this reason.)

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) or the Activity Log below. If this WP was returned from review, every feedback item is your TODO list; log what you changed for each.

---

## Objectives & Success Criteria

Make "the game plays the same" checkable (SALT-001, FR-005–FR-007):

1. `tests/e2e/support/compare.js` compares a snapshot against a recorded
   expectation and returns a list of mismatches — exact for the movement
   replay (C-003), tolerance for the firing replay, `missing` for absent
   paths, and an error mismatch when `errors` is non-zero.
2. Two replay files under `tests/replays/` hold frame-keyed scripts and
   expectations: **movement** (exact) and **firing** (tolerance).
3. `tests/e2e/replay.spec.js` plays both through the WP01 driver, reports every
   mismatch one per line (`path: expected X, got Y (rule)`), and refreshes
   expectations only when an explicit environment flag is set.
4. Comparison logic is unit-tested in `tests/unit/compare.test.js`.

**Done when**:

- `npx playwright test tests/e2e/replay.spec.js` passes on the unchanged build,
  10/10 consecutive runs including ≥ 3 while the machine is under unrelated
  CPU load (NFR-002).
- A deliberate movement-speed change in a scratch `dist/` fails the movement
  replay on the final position; a deliberate enemy-damage change fails the
  firing replay on its combat outcome (FR-008 partial evidence, NFR-003).
- Refresh mode rewrites `expect.values`, keeps tolerance widths, updates
  `recordedWith` and prints old → new; normal runs never write the JSON.
- `npm test` (Vitest) runs the fidelity tests **and** the new compare unit
  tests and exits 0.
- No game/page source changes (C-001).

---

## Context & Constraints

Read first:

- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/replay-format.md` —
  replays, modes, refresh rules, determinism evidence.
- `kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md` — ReplayFile,
  InputEvent, Expectation, StateSnapshot, Mismatch.
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md` — the
  driver API (WP01 deliverable).
- `kitty-specs/behaviour-safety-net-01M8YJY4/research.md` — R5–R7: 450 frames
  in ~1.5 s, the exposed state list, and the unseeded `Math.random` sites
  (weapon spread ~1,159,985; audio ~1,196,509; `rng.fork` fallback ~1,282,736).

Verified game facts to rely on:

- Canonical URL: `?seed=4207&shot=1&noaudio=1&autostart=1&dt=0.016666666666666666`
  (`noaudio=1` also keeps the unseeded audio randomness out).
- Exposed state (R6): `__G.player` (`pos`, `vel`, `yaw`, `pitch`, `health`,
  `alive`, `onGround`, `sprinting`, `crouching`), `__G.game.state`,
  `__G.game.run` (`time`, `retries`, `relays[3]` with `cut`, `cut`, `allCut`,
  `queue`, `waveHot`), `__G.enemies` (`list[]`, `aliveCount()`),
  `__G.weapon` (`ammo`, `reserve`, `state`), `__G.level.objectives[3]`,
  `__G.level.playerStart`, `__G.level.extraction`, `__G.time`.
- Keyboard events dispatched between steps on `window` **and** `document`
  move the player (R5); the driver's `input()` does this.
- Movement/interaction does not touch the weapon path; firing does (R7).
  The movement replay must never press fire (`mousedown` button 0, `Enter`).

Constraints:

- Owned files: `tests/e2e/support/compare.js`, `tests/e2e/replay.spec.js`,
  `tests/replays/**`, `tests/unit/compare.test.js`. Do **not** edit
  `tests/e2e/support/frame-driver.js`/`driver.js` (WP01), `playwright.config.js`
  (WP02), `package.json` (WP04), or the game/page.
- No new dependency; Vitest 5.1.2 and Playwright 1.65.1 only.
- nvm per shell: `. ~/.nvm/nvm.sh && nvm use >/dev/null && <command>`.
- `vite build` before running the spec (`dist/` must exist); WP04 adds the npm
  script wrapper later, so use `npx playwright test tests/e2e/replay.spec.js`.

---

## Subtasks & Detailed Guidance

### Subtask T012 – `compare.js`

**Purpose**: One comparison engine for exact and tolerance modes with
structured mismatches (contracts/replay-format.md).

**Steps**:

1. Export `compare(expectation, snapshot)` returning `Mismatch[]`
   (`{ path, expected, actual, rule }`). Rules: `exact`, `abs`, `range`,
   `missing`.
2. Resolve every path in `expectation.values` with dotted access into the
   snapshot; a missing/undefined path yields `{ rule: 'missing' }`. A
   type mismatch (e.g. string vs number) is a mismatch under `exact`.
3. For `mode: 'exact'`: round both sides to 1e-6
   (`Math.round(v * 1e6) / 1e6`) and require equality. Integers, booleans,
   strings and null compare strictly; arrays compare by index (mismatch paths
   use `list[2].alive` style), objects recurse per key present in `values`.
4. For `mode: 'tolerance'`: every path must have a rule in
   `expectation.tolerances`:
   - `{ abs: n }` → `|expected − actual| <= n`
   - `{ min: a, max: b }` → `a <= actual <= b`
   A value without a tolerance entry is a configuration error: return a
   mismatch with `rule: 'missing'` and a clear path so it cannot silently pass.
5. Always append the error rule: if `snapshot.errors` totals > 0 (page +
   console + game), return one mismatch `{ path: 'errors', expected: 0,
   actual: <count>, rule: 'exact' }`.
6. Export `formatMismatches(list)` producing one line per mismatch:
   `path: expected X, got Y (rule)`. It is used by the spec's assertion message
   so every differing value is visible (FR-007).
7. Export a helper `toleranceBounds(value, record)` used by refresh to keep
   configured widths around a new value (see T016).

**Files**: `tests/e2e/support/compare.js` (new).

**Validation**: covered by T013 unit tests.

### Subtask T013 – Unit tests for `compare.js`

**Purpose**: Prove comparison semantics independently of the browser
(DIRECTIVE_041).

**Steps**:

1. Create `tests/unit/compare.test.js` (Vitest, node environment; it is picked
   up by `vitest.config.js`'s `tests/unit/**/*.test.js` include).
2. Cases at minimum:
   - exact: equal numbers pass; a difference at 1e-6 fails; a difference of
     2e-6 fails; rounding boundary (e.g. 1.0000004 vs 1.0 passes).
   - types: number vs string fails exactly; boolean vs 0 fails.
   - missing path: expectation references `player.pos.y` absent from snapshot →
     one `missing` mismatch.
   - tolerance abs: within and outside the bound; tolerance range: min/max
     inclusive and out-of-range.
   - tolerance path without a tolerance entry → mismatch, never pass.
   - errors: `{ errors: { page: 0, console: 1, game: 0 } }` → one errors
     mismatch; all zero → none.
   - formatting: `formatMismatches` output matches
     `path: expected X, got Y (rule)` exactly, one line per item.
3. Run `npm test` and record the count of tests and result in the Activity Log.
   The fidelity tests in the same run must still pass.

**Files**: `tests/unit/compare.test.js` (new).

**Validation**: all cases pass under Vitest.

### Subtask T014 – Author the movement-and-interaction replay script

**Purpose**: Exact-compare replay covering idle, walk, sprint, jump, crouch,
keyboard turn, relay approach and interaction (FR-005, contracts/replay-format.md).

**Use keyboard input only (WP01 review finding).** Synthetic mouse events have no
effect under the driver: the game reads the mouse only under pointer lock, and a
click's lock request falls back to drag mode after a 1200 ms real-time timeout,
which is not repeatable under frame stepping. The game's own key bindings cover
the same actions: `ArrowLeft`/`ArrowRight` or `KeyJ`/`KeyL` turn, `ArrowUp`/
`ArrowDown` or `KeyI`/`KeyK` look up/down, `Enter` fires. Replays must contain no
`mousemove`, `mousedown` or `mouseup` events.

**Steps**:

1. Build `tests/replays/movement.json` with the ReplayFile shape:
   `name: "movement"`, `description`, `url` (canonical query with
   `autostart=1`, `noaudio=1`, `dt=1/60`, `seed=4207`, `shot=1`), `frames`,
   `inputs` (sorted, non-decreasing frames), `expect: { mode: 'exact',
   values: {...}, recordedWith: {...} }`.
2. Required coverage, in this order, with frame numbers recorded in the
   description:
   - 30 idle frames,
   - walk with `KeyW` held for ~240 frames (keydown, keyup on `window` and
     `document`; the driver's `input()` handles that),
   - sprint (`ShiftLeft` held) during part of the walk,
   - strafe with `KeyA`/`KeyD`,
   - jump (`Space`) and crouch (`KeyC` or `ControlLeft`, released),
   - turn by holding `ArrowLeft`/`ArrowRight` (keydown, then keyup some frames
     later); record the resulting `player.yaw` change,
   - approach the nearest relay: read `__G.level.objectives` and the player's
     start (`__G.level.playerStart`) during authoring, compute the heading,
     then bake frame-keyed key inputs that walk to it,
   - hold `KeyE` until the relay is cut (assert `run.relays[i].cut` becomes
     true and `run.cut` increments; release `E` before the end).
3. Invariants (data-model.md): frames non-decreasing; every `keydown` has a
   later `keyup` for the same code; **no** `mousedown` button 0 and no `Enter`
   anywhere; no code path touching weapon spread or audio (R7).
   **No enemy contact (analysis U1):** the walk to the relay must not engage
   enemies, because enemy attacks and combat effects may use unseeded
   randomness. During authoring, log every enemy's `mode` and the player's
   `health` each 30 frames. In the final replay, `player.health` must stay at
   its starting value and no enemy may reach an attacking mode (anything other
   than its starting patrol/idle mode — confirm the mode names in the probe and
   record them). Add both as exact expectations: `player.health` and a
   per-enemy `enemies.list[i].mode` (or an `enemies.engaged` count of 0 if the
   snapshot provides it). If contact cannot be avoided on the way to the
   nearest relay, try another relay or path; if every route engages enemies,
   end the replay before contact (keep the relay approach but drop the cut)
   and record that in the Activity Log and the replay `description`, rather
   than accepting a non-deterministic exact replay.
4. `expect.values` must list at least: `time.frame`, `time.t`, `game.state`,
   `run.cut`, `run.allCut`, `run.retries`, each `run.relays[i].cut`,
   `player.pos.{x,y,z}`, `player.vel.{x,y,z}`, `player.yaw`,
   `player.pitch`, `player.health`, `player.alive`, `player.onGround`,
   `player.crouching`, `player.sprinting`, and the alive enemy count.
   Confirm exact relay field names at authoring time via a probe and log them.
5. Author with probes, not by guessing: run the driver, read intermediate
   states, adjust inputs, repeat until the relay is cut and the path is stable;
   record the tuning steps briefly in the Activity Log. Keep the final script
   static in JSON — no logic inside the replay file.

**Files**: `tests/replays/movement.json` (new).

**Validation**: a probe run of the final inputs reaches the relay cut (or the
documented pre-contact end point) and a `playing` state; player health is
unchanged and no enemy reached an attacking mode; 3/3 identical snapshots
(`JSON.stringify`), and the JSON's inputs contain no fire events.

### Subtask T015 – Author the firing replay script

**Purpose**: Tolerance-compare replay covering aim, fire, hit and reload
(FR-006).

**Steps**:

1. Build `tests/replays/firing.json`: canonical URL (autostart, noaudio, shot,
   seed, dt), `frames` sufficient to engage at least one enemy (measure),
   `inputs` including arrow keys (or `KeyJ`/`KeyL`, `KeyI`/`KeyK`) to aim and
   `Enter` keydown/keyup to fire, and `KeyR` to reload; release every key and button before the end.
2. `expect.mode: 'tolerance'`; choose fields and bounds from 10 measured runs:
   - `enemies.alive` → `{ min: measured − 1, max: measured + 1 }` (or `abs: 1`)
   - `enemies.totalHp` → `abs` of a measured small range (weapon randomness)
   - `player.health` → `{ min, max }` covering measured values
   - `weapon.ammo`/`reserve` → `abs` or range; require ammo used > 0 (e.g.
     `weapon.reserve` below start or `weapon.ammo` min/max)
   - `run.cut` / `run.allCut` → exact-ish within `abs: 0` only if measured
     stable; otherwise a range with a documented reason
   - `game.state` → `exact` value even in tolerance mode (include it in
     `values`; tolerance rules may be `{ abs: 0 }`).
3. Never require exact equality for weapon-affected numbers; that is the point
   of the mode (C-003). Keep `recordedWith` in the file (provenance only).
4. Ensure at least one enemy is hit (health reduced / alive decreased relative
   to start) — otherwise the replay does not exercise combat. Prove it by
   comparing start and end snapshots in the probe.

**Files**: `tests/replays/firing.json` (new).

**Validation**: 10 probe runs land inside the configured tolerances; the
combat outcome shows damage dealt (enemy HP or alive count changed).

### Subtask T016 – `tests/e2e/replay.spec.js`

**Purpose**: Drive both replays, compare, report per-value mismatches, and gate
refresh behind an explicit flag.

**Steps**:

1. Import `{ test, expect }` from `@playwright/test`,
   `{ openGame, play, errors }` from `./support/driver.js` (WP01), and
   `{ compare, formatMismatches }` from `./support/compare.js`.
2. Load each JSON file (`movement`, `firing`) once, then one test per replay:
   - `openGame(page, replay.url with autostart)`;
   - `play(page, replay)`;
   - collect `errors(page)` and merge into the snapshot's `errors`;
   - `compare(replay.expect, snapshot)`;
   - assert `mismatches` is empty with the formatted list as the failure
     message.
3. Refresh mode: enabled only when `process.env.REPLAY_REFRESH === '1'`
   (WP04's `test:refresh` will set it). When enabled:
   - rewrite `expect.values` from the snapshot (exact mode) and, for tolerance
     mode, keep each configured width around the new measured value
     (`toleranceBounds`); print old → new per changed field;
   - update `recordedWith` (Chromium revision, Playwright version, ISO date);
   - write the JSON file with stable formatting (2-space indent, trailing
     newline).
   When disabled: the spec must never open the JSON files for writing; verify
   with `git status --porcelain tests/replays` before/after a normal run.
4. The spec must fail on non-zero errors even if values match (contract:
   `errors` is 0 in every mode).
5. Keep failure output readable: one mismatch per line, no truncation of the
   list; include `path: expected X, got Y (rule)`.

**Files**: `tests/e2e/replay.spec.js` (new).

**Validation**: both tests pass on the unchanged build; refresh mode writes and
prints a diff; a normal run writes nothing.

### Subtask T017 – Expectations, refresh run and stability evidence

**Purpose**: Create the JSON expectations through the explicit refresh path and
prove stability (NFR-002, NFR-003).

**Steps**:

1. Run the spec with `REPLAY_REFRESH=1 npx playwright test tests/e2e/replay.spec.js`
   on the unchanged build to fill `movement.json` and `firing.json` values and
   `recordedWith`; record the command as the creation event.
2. Review the written JSON: movement mode `exact`, firing mode `tolerance` with
   every value having a tolerance entry; no fire events in movement inputs;
   keys balanced.
3. Stability: run the replay spec 10 consecutive times on the unchanged build;
   all 10 pass; at least 3 of those runs while unrelated CPU load is active
   (e.g. `npx vite build --outDir /tmp/saltline-load` in parallel — it must not
   touch `dist/`). Record pass counts and the load method in the Activity Log.
4. Change-detection proof in a scratch copy of `dist/` only:
   - backup `dist/` (`cp -a dist /tmp/saltline-dist-good`);
   - patch a movement constant (e.g. player speed) in `dist/game/saltline.js`;
     run the spec without rebuilding; movement replay must fail on the final
     position values;
   - restore, patch enemy damage/count; firing replay must fail on the combat
     outcome;
   - restore, rerun; both pass. Record 3/3 failure counts per change. Never edit
     `public/` or commit anything; confirm `git status` shows no source changes.
5. Record the final stability and change-detection numbers for WP05's evidence
   table (NFR-002, NFR-003).

**Files**: `tests/replays/movement.json`, `tests/replays/firing.json` (written
by refresh).

**Validation**: 10/10 stable (≥ 3 under load); deliberate movement change fails
movement replay 3/3; deliberate enemy change fails firing replay 3/3; undo
restores passes; normal runs write nothing.

---

## Test Strategy

```bash
. ~/.nvm/nvm.sh && nvm use >/dev/null
npm run build
npx playwright test tests/e2e/replay.spec.js
REPLAY_REFRESH=1 npx playwright test tests/e2e/replay.spec.js   # create/update only
npm test                                                        # fidelity + compare unit tests
```

Record every run count, snapshot value and timing in the Activity Log. Do not
add npm scripts; WP04 owns `package.json`.

---

## Risks & Mitigations

- **Unseeded weapon randomness in the movement replay** → no fire events, no
  audio (`noaudio=1`), assert inputs contain no `mousedown` button 0 or `Enter`
  (R7).
- **Reaching the relay is fragile** → author inputs from probe measurements of
  `level.objectives`/`playerStart`, then freeze them in JSON; prove
  `run.relays[i].cut` is true before recording expectations.
- **Exact float drift** → round to 1e-6 in both snapshot and compare; an
  engine upgrade that shifts values is an explicit, reviewed refresh (A3).
- **Refresh running during normal tests** → env flag only, plus a `git status`
  check after a normal run.
- **A tolerance so wide it hides changes** → bounds derived from measured runs
  and documented; a deliberate enemy change must still fail (T017).
- **Errors silently passing** → compare adds an `errors` mismatch in both modes.
- **Scratch `dist/` patch leaking** → backup/restore, never edit sources,
  confirm `git status` clean.

---

## Definition of Done

- `compare.js` with exact/tolerance/missing/errors rules and formatting helper.
- `tests/unit/compare.test.js` covering every rule; `npm test` exits 0.
- `movement.json` (exact, relay cut, no firing) and `firing.json` (tolerance,
  combat outcome) written only by the recorded refresh run.
- `replay.spec.js` gated refresh and per-value failure output.
- Recorded evidence: 10/10 stability (≥ 3 under load); movement and firing
  deliberate-change failures 3/3 each, undone; sources untouched (C-001).
- No edits outside owned files; `git status` clean apart from intended new files.

## Reviewer Guidance

- Verify comparison semantics against data-model.md: exact means 1e-6-rounded
  equality; tolerance paths must have rules; missing paths mismatch; errors
  always compared.
- Verify `movement.json` contains no fire events and no path touching weapon or
  audio randomness (R7), and that it actually cuts a relay.
- Verify `firing.json` expectations use tolerance bounds derived from measured
  runs, not arbitrary numbers, and that at least one enemy is hit.
- Verify refresh is impossible without the env flag (grep the spec) and that a
  normal run leaves `git status --porcelain tests/replays` empty.
- Verify recorded stability numbers are 10/10 with ≥ 3 loaded runs, and that
  deliberate-change proofs were scratch-`dist/`-only and reverted.
- Verify `npm test` includes the new unit tests (fidelity still passes).

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T19:33:19Z – system – Prompt created.
- 2026-12-04T22:49:26Z – claude – shell_pid=168274 – Firing-replay determinism archaeology (probes, deleted before commit): hound patrol goals come from nav.randomPoint -> unseeded Math.random, so the hound diverges within ~90 frames of ANY run (bisect probe: zero-input runs diverge on hound at f92; both gulls identical over 2800 frames) - the hound is never targeted and never appears in expect values. Gull patrol orbits are pure seeded integration; gull flipT=3+o()*4s is consumed at spawn (boot, before the hound desyncs the shared parent rng) and o() is re-read only at expiry >=180f later, so EARLY ENGAGE (~first 180f after detection) is deterministic; detection needs seeT>0.4s (~24 frames of LOS+cone+45m range). Weapon spread consumes the rng.fork seeded at boot. Authoring iterations: hound-target script invalid (unseeded); gull1 cell (20,20) burst-at-arrival failed (gull detected during nav, player killed); grace-burst failed (46-frame aim turn > 24-frame grace); face-lock approach failed (player stuck on wall, gull closest approach wall-blocked); fixed-lead bursts failed (engage accelerates 0.04->0.13 m/frame, 9 shots 0 hits). Final: tracking bursts - every iteration re-measures gull velocity over 3f and aims at pos+v*6 (shot delay); trigger = first raycast-hittable frame (f1019, gull at 41.9m, patrol). Result: 3 tracking bursts (Enter 10f = 3 shots each, f1086/f1114/f1137), 9 shots, 2 hits, gull1 KILLED (kills=1, alive 3->2, totalHp 230->185), KeyR reload (reserve 150->141). Baked 132 events / 1338 frames; authoring probe reproduced the identical kill across 3 consecutive runs.
- 2026-12-04T22:51:37Z – claude – shell_pid=168274 – 10-run static verification of the baked firing script (probe-verify-firing via the WP01 play() driver, fresh build, server on 4173): 10/10 runs identical except player.health in {100, 93} - hits=2, shots=9, kills=1, alive=2, totalHp=185, enemyHp=[45,140], ammo=30, reserve=141, cut=0, allCut=false, retries=0, errors=0 on every run. The health variance is the dying gull's single 7-damage bolt (bolt spread reads the shared parent rng; at most one bolt fits the ~110-frame early-engage window given the 1.9-3.3 s cooldown), exactly the field T015 bounds with {min,max}. Final tolerances from measurement: game.state/run.cut/run.allCut/enemies.totalHp/weapon.ammo/weapon.reserve {abs:0}; enemies.alive {min:2,max:2}; player.health {min:93,max:100}. Tight bounds are deliberate for T017 change detection: a gull-HP patch (Zv 45->90) flips alive/totalHp, a boltDamage patch (7->14) drops health to 86 < 93. Combat outcome proves damage dealt: gull1 45 hp killed, enemies.alive 3->2, totalHp 230->185 (T015 step 4, start-vs-end snapshot comparison in the authoring probe: gull hp 45 -> -7, kills 0 -> 1).
- 2026-12-04T22:55:50Z – claude – shell_pid=168274 – Expectation creation (T017 step 1): REPLAY_REFRESH=1 npx playwright test tests/e2e/replay.spec.js on the unchanged build (fresh npm run build; dist/game/saltline.js identical to public/) filled both JSONs and recordedWith (chromium 159.0.8154.6, playwright 1.65.1). First refresh run exposed a refresh hazard: player.health fluctuates {93,100} (dying gull's bolt), and T016's toleranceBounds re-centres a {min,max} width around the single newly sampled value - configured {min:93,max:100} (width 7) re-centred on 100 became [96.5,103.5], excluding the 93 mode and failing ~2/10 future runs. Fixed by configuring the health range wider than 2x the fluctuation ({min:86,max:107}, half-width 10.5): after re-running refresh (final creation event, both tests passed 37.4s/15.7s) the recorded bounds are [89.5,110.5], interior-covering both modes for either sample. Recorded firing values: game.state playing, run.cut 0, run.allCut false, enemies.alive 2, totalHp 185, health 100, ammo 30, reserve 141. Recorded movement values: time.frame 1091, t 18.183333, state playing, cut 1 with relays[0].cut true (Relay A, nearest at 33.5 m), player (0.106633, 0, 7.189032) at rest, health 100, all three enemies patrol. Review checks (T017 step 2): movement mode exact with no Enter events and balanced keys; firing mode tolerance with a rule for every value.
- 2026-12-04T23:01:47Z – claude – shell_pid=168274 – T017 step 3 stability evidence: 10 consecutive normal runs of 'npx playwright test tests/e2e/replay.spec.js' on the unchanged build (fresh npm run build; dist/game/saltline.js identical to public/): 10/10 passed, 34-37 s each. Runs 4-6 overlapped 3 parallel 'npx vite build --outDir /tmp/saltline-load-{1,2,3}' (unrelated CPU load, never touching dist/) - all passed; durations unaffected because the fixed-dt frame-stepped simulation is wall-clock independent. T016 'normal runs never write' verified: tests/replays/*.json mtimes remained at the refresh-run timestamps (23:54:50 / 23:55:24) through all 10 normal runs. The recorded health range [89.5,110.5] covers the measured {93,100} fluctuation in both modes across all 10 runs, confirming the refresh-stability fix.
- 2026-12-04T23:06:40Z – claude – shell_pid=168274 – T017 step 4-5 change-detection evidence (scratch dist/ only, never public/ or sources; each phase ran 'npx playwright test tests/e2e/replay.spec.js' without rebuilding - vite preview serves the patched dist): Phase 1 patch Mt walk 3.8->4.4 -> movement replay FAILED 3/3 on the final position values (player.pos.x expected 0.106633, player.pos.z expected 7.189032, plus an enemies.list[1].mode patrol->engage side effect of the faster route timing). Phase 2 patch gull tuning Zv hp 45->90 (shared by both gulls) -> firing replay FAILED 3/3 on the combat outcome: enemies.alive actual 3 vs expected 2 (range rule) and enemies.totalHp actual 268 vs expected 185 (abs rule) - the burst (2 hits x 26) no longer kills, gull1 survives at 38 hp (38+90+140=268 confirms both-seagull tuning). Phase 3 restored -> movement 3/3 PASS, firing 3/3 PASS. dist/game/saltline.js verified byte-identical to public/game/saltline.js after restore (cmp) and git status shows no source changes (only the WP03 owned test files). FINAL NUMBERS for WP05 evidence table (NFR-002/FR-006/FR-007/NFR-003): firing 10-run verification identical except player.health {93,100}; stability 10/10 consecutive passes (runs 4-6 under 3 parallel vite builds); change detection movement 3/3 fail + firing 3/3 fail + restore 3/3+3/3 pass; expectations created via REPLAY_REFRESH=1 (chromium 159.0.8154.6, playwright 1.65.1).

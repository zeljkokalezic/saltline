---
work_package_id: WP04
title: Pistol model and viewmodel
dependencies:
- WP03
requirement_refs:
- C-001
- C-003
- C-004
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-008
- FR-018
- NFR-001
- NFR-002
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T017
- T018
- T019
- T020
- T021
- T022
- T023
phase: Phase 2 - The pistol
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/weapons/
create_intent:
- src/game/weapons/pistol-geometry.js
- src/game/weapons/pistol-viewmodel.js
- src/game/weapons/weapon-arsenal.js
execution_mode: code_change
model: ''
owned_files:
- src/game/weapons/pistol-geometry.js
- src/game/weapons/pistol-viewmodel.js
- src/game/weapons/weapon-arsenal.js
- scripts/bench-compare.mjs
- tests/unit/bench-compare.test.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP04 – Pistol model and viewmodel

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `frontend-freddy`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/weapon-switching`
- **Final merge target for completed work**: `feat/weapon-switching`
- **The execution workspace is resolved later**: worktrees are allocated per computed lane from `lanes.json`;
  trust the path printed by `spec-kitty agent action implement WP04 --agent <name>`. This WP depends on WP03.
  The mission runs in one serial lane; the switch keys arrive later in WP06, so do not touch `input.js` or
  `menus.js` here (use `__G.weapon.select(...)` to test).
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/weapon-switching --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Build the pistol and put it in the arsenal's second slot.

> Ownership note: `src/game/weapons/weapon-arsenal.js` is **created by WP03**; it is listed in this WP's
> `create_intent` only because it does not exist at planning time. Here you edit it (T022), you do not create it.

1. `src/game/weapons/pistol-geometry.js`: a procedural pistol model (slide, frame, grip, magazine, sights,
   barrel), merged per material like the rifle, in the established look (C-001), within budget:
   **≤ 25% of the rifle's triangles and ≤ the rifle's mesh count** (research R11).
2. `src/game/weapons/pistol-viewmodel.js`: `createPistolViewmodel(game)` returning the same API shape as the
   rifle (`contracts/arsenal-api.md` "Pistol module API"), with:
   - semi-automatic fire on the trigger's rising edge, no faster than 6 shots/s, a press inside the interval
     dropped (FR-003, FR-005);
   - damage 34, range 200 via `game.combat.playerShot` (FR-004);
   - its own 12-round magazine and 48 reserve, reload with the shared reload input, rounds moving at a `magin`
     phase, dry fire and auto-reload like the rifle (FR-006);
   - aim down the sights with the shared aim input (FR-008);
   - its own seeded RNG, **never** `game.rng` (research R3);
   - `cancelReload()`, `setFireBlocked()`, `dispose()`; `weapon: 'pistol'` on every event payload.
3. The arsenal creates the pistol after the rifle; if the pistol factory throws, the game keeps running
   rifle-only.
4. With the rifle drawn, the game is unchanged: `npm run check` green with replays, screenshots and stats
   untouched (the pistol root is hidden while holstered, so it adds no draw calls).
5. Evidence and owner gates: pistol-drawn render stats recorded; `npm run bench` can run the switching variant;
   owner bench (SALT-003) and owner playtest (SALT-002) recorded or left OPEN with exact steps.

Requirements: FR-002, FR-003, FR-004, FR-005, FR-006, FR-008, FR-018 (HUD shows the pistol via the facade),
NFR-001, NFR-002, C-001, C-003, C-004.

## Context & Constraints

- Read `research.md` R3, R6, R11, R14; `data-model.md` WeaponDefinition (pistol column); `contracts/arsenal-api.md`.
- Pistol values: name **"P-12 Pistol"**, `magSize` 12, reserve 48, damage 34 (tunable 32–36 after playtest, must
  stay > 26), range 200, minimum shot interval `1 / 6` s, tactical reload 1.5 s, empty reload 1.9 s, auto-reload
  delay 0.32 s after a dry click when reserve remains, draw time 0.45 s (owned by the switch state, not here).
- Learn the rifle first: `src/game/weapons/weapon-viewmodel.js` (`createWeaponViewmodel`): materials and
  `patchRifleMaterial`, `makeMesh`, gloved hands via `buildGlovedHand`, `createMuzzleFlashMesh`, layers
  (`cameraLayer`), `game.camera.add(root)`, the boot log line, `fireShot`, `updateWeapon` (reload track, springs,
  hold pose), `resetWeapon`, `weaponApi`. Also `src/game/weapons/viewmodel-geometry.js`
  (`rifleViewmodelGeometry`, `weaponSpec`) for how parts get vertex colours and are merged per material.
- WP03 exported from `weapon-viewmodel.js`: `patchRifleMaterial`, `springStep`, `quaternionFromEuler`, and the
  `poseVector3Alias … quinticSmoothstep … createSpring` statement. **Import these; do not redeclare them**
  (top-level names must stay unique across `src/game/` for WP09's re-pin). `clamp`, `clamp01`, `lerp`,
  `exponentialDamp`, `cameraLayer`, `createSeededRandom`, `mergeGeometriesList`, `beveledBoxGeometry`,
  `tubeGeometry` come from `../core/game-core.js`; `buildGlovedHand`, `countTriangles`,
  `createMuzzleFlashMesh` from `./gloved-hands.js`.
- **Code rules for `src/game/**`**: named relative imports only (no `as`), `export function`/`export var`;
  prefix new top-level names with `pistol…` and check each with `grep -rnw "<name>" src/game`; descriptive
  names (no new names of two characters or fewer except loop counters); no `game.rng`; each file ≤ 2,000 lines
  (split geometry helpers further if needed); `npm run lint` 0 warnings.
- Never refresh replays, screenshots or the stats fixture; never edit `package.json` or the lockfile.

## Subtasks & Detailed Guidance

### Subtask T017 – `pistol-geometry.js`

**Purpose**: FR-002, C-001, NFR-001/002 budget.

**Steps**:

1. Create the module with a first-line comment `// weapon module: procedural P-12 pistol viewmodel geometry`.
   Export `pistolSpec` (constants the viewmodel needs: `name: 'P-12 Pistol'`, `grip`, `muzzle`, `eject`,
   `magPos`, `sightY`, `slideTravel`, overall length about 0.19 m) and `export function pistolViewmodelGeometry()`
   returning geometries keyed by material group, mirroring the rifle's shape, e.g.
   `{ slide, frame, grip, sights, barrel, mag, round }`.
2. Build parts from boxes, bevelled boxes, extrusions and tubes (`beveledBoxGeometry`, `tubeGeometry`,
   `mergeGeometriesList` from `game-core.js`, or THREE primitives). Read how `rifleViewmodelGeometry` adds the
   per-vertex `color` attribute (its materials use `vertexColors: true`); every pistol geometry needs the same
   attribute or it renders black.
3. Merge per material so the pistol is a handful of meshes: slide (phosphate), frame and grip (polymer),
   sights and small parts (matte/anodised), barrel (phosphate), magazine (polymer). Keep the slide separate so it
   can cycle on each shot, and the magazine separate so it can move during reload.
4. Budget: compute triangles with `countTriangles`. Target ≤ 25% of the rifle's count from its boot line
   (`[weapon] PAC-9 …: N tris, M meshes`), and meshes ≤ M. Record both numbers in the Activity Log.
5. Look: the same dark anodised/phosphate/polymer palette as the rifle, bevelled edges, a front sight post and
   rear notch (white dots only if they reuse an existing colour), no new colours or textures (C-001, SALT-004).
   Flag the model for the reviewer and the owner as a styling change.

### Subtask T018 – `pistol-viewmodel.js` scaffold

**Purpose**: FR-002, NFR-002, research R3/R11.

**Steps**:

1. `export async function createPistolViewmodel(game)`. Create `pistolRoot = new THREE.Group()`, name
   `'viewmodel-p12'`, `pistolRoot.visible = false` (holstered at boot).
2. Materials: create the pistol's own `MeshStandardMaterial`s like the rifle (same colours and roughness), name
   them `p12_*`, and patch them with `patchRifleMaterial(material, surfaceKind)` so wetness and surface detail
   match. The glove uses `game.mats.get('glove_fabric', { triplanar: true, vertexColors: true, scale: 3 })` like
   the rifle (shared: do not dispose shared materials).
3. Hands: a firing hand and a support hand from `buildGlovedHand` in a two-handed pistol grip. Start from the
   rifle's `gripHand` spec and adjust the finger curls and forearm direction; the index finger curls with the
   trigger like the rifle's `setFingerCurl` (copy the technique, with pistol-prefixed names).
4. Muzzle flash: `createMuzzleFlashMesh()` at `pistolSpec.muzzle`, hidden until a shot.
5. Set every child to `cameraLayer` (`pistolRoot.traverse(child => child.layers.set(cameraLayer))`) and
   `game.camera.add(pistolRoot)`.
6. RNG (research R3): `let pistolShotRandom = createSeededRandom(((+(game.params.seed || 4207)) ^ 0x9e3779b9) >>> 0);`
   with a comment: the constant decorrelates the pistol stream from the game stream; the pistol never touches
   `game.rng`, so enemy seeds and the replays stay exact.
7. Boot log like the rifle: `console.log(`[weapon] P-12 Pistol: ${tris} tris, ${meshes} meshes (hidden while holstered)`)`.
8. `dispose()`: dispose every geometry this module created and every material it created (not the shared
   `game.mats` glove material), remove the root from the camera. Nothing is created after load: no geometry,
   material or texture per shot, per reload or per switch (NFR-002).

### Subtask T019 – Semi-automatic fire

**Purpose**: FR-003, FR-004, FR-005, research R6.

**Steps**:

1. In `update(dt)` compute `pistolTriggerHeld = !!input.fire && pistolRoot.visible && !pistolFireBlocked`,
   `pistolTriggerPulled = pistolTriggerHeld && !pistolMotion.prevTrigger`, then store `prevTrigger`.
2. Fire only on `pistolTriggerPulled`, when not reloading, not sprinting hard (same `sprintT < 0.45` rule as the
   rifle), magazine > 0, and `pistolMotion.t - pistolMotion.lastShot >= 1 / 6` (subtract a 1e-6 epsilon so a
   press exactly 10 frames apart at 60 fps is accepted). A pull inside the interval is **dropped**, not queued.
   Holding the trigger never fires again.
3. `firePistolShot()`: `ammo--`; spread from `weaponApi.spread` like the rifle, sampled with
   `pistolShotRandom`; `game.combat.playerShot(origin, dir, { damage: 34, range: 200 })` inside `try`; tracer,
   shell ejection, light-pool flash and muzzle flash like the rifle; recoil (`player.addRecoil`, `addShake`) and
   springs with pistol constants (a sharper, shorter kick; tuned at playtest); slide cycles back and locks back on
   the last round.
4. Emit `game.events.emit('weapon:fire', { origin, dir, muzzle, ads, weapon: 'pistol' })` (preallocated vectors
   like the rifle; the payload literal matches the rifle's pattern).
5. With an empty magazine, a trigger pull emits `weapon:dry` `{ weapon: 'pistol' }` once per pull and, if reserve
   remains, schedules the auto-reload after 0.32 s.

### Subtask T020 – Ammunition, reload, cancel, block, reset

**Purpose**: FR-006, FR-007, FR-014, FR-017.

**Steps**:

1. API fields: `ammo: 12`, `magSize: 12`, `reserve: 48`.
2. Reload: on `input.pressed('reload')` or the auto-reload timer, if not reloading, magazine not full and reserve
   > 0, start `{ t, T: empty ? 1.9 : 1.5, empty, flags }`, emit `weapon:reload { phase: 'start', empty, weapon: 'pistol' }`.
   Phases (times are starting values): `magout` ≈ 0.35 s, `magin` ≈ 0.95 s (move
   `min(12 - ammo, reserve)` rounds here and only here), `slide` ≈ 1.45 s on an empty reload (slide release),
   `done` at `T`. Animate the support hand and magazine with a short keyframe track sampled like the rifle's
   `sampleReloadTrack` (pistol-prefixed copy). Emit each phase with `weapon: 'pistol'`.
3. `cancelReload()`: same contract as the rifle (WP03): no-op without a reload; clear it, restore poses, rounds
   untouched, emit `{ phase: 'cancel', empty, weapon: 'pistol' }`, return `true`.
4. `setFireBlocked(blocked)`: while true, trigger and aim read as released (same as the rifle after WP03).
5. `reset()`: 12 + 48, idle, no reload, springs at rest, slide forward, magazine in place, `prevTrigger = false`.
6. `reloadNow()` starts a reload like the rifle's; `addAmmo(amount)` adds to reserve (used by tests to empty
   or refill).

### Subtask T021 – Aim, hold pose, state, rest of the API

**Purpose**: FR-008, FR-018, consistent feel.

**Steps**:

1. Aim: `isAiming = !!input.ads && !pistolFireBlocked && !reloading && sprintT < 0.35`; blend `adsE` with the
   quintic smoothstep over ~0.15 s; expose `ads` (the player reads it for the field-of-view blend).
2. Hold poses (`hip`, `sight` aligned so the sights sit on the screen centre, `sprint`, `reload`), bob, sway and
   landing response: follow the rifle's structure, but keep it compact (pistol constants, fewer terms).
   Set `pistolRoot.position`/`rotation` (order `'YXZ'`) every frame in `update`, like the rifle, so the
   arsenal's draw offset (WP03) works on top of it.
3. `spread`: hip ~0.016, aimed ~0.002, plus movement and bloom terms like the rifle (tuned at playtest).
4. `state`: `'reloading' | 'sprinting' | 'firing' | 'idle'` with the rifle's rules (no inspect animation needed).
5. API object (same shape as the rifle): `name`, `ammo`, `magSize`, `reserve`, `state`, `ads`, `spread`,
   `damage: 34`, `rpm: 360`, `root`, `info: { tris, meshes }`, `debug: { noFire: false }`, `update`, `reset`,
   `setVisible(visible)`, `setWetness(wetness)` (no-op or forward if the patch uses a shared uniform; check
   `patchRifleMaterial`), `snap()`, `muzzleWorld(target)`, `reloadNow`, `addAmmo`, `cancelReload`,
   `setFireBlocked`, `dispose`.
6. When the player is missing or dead, behave like the rifle (no fire, flash hidden, early return).

### Subtask T022 – Wire into the arsenal; HUD check

**Purpose**: FR-001, FR-018.

**Steps**:

1. In `weapon-arsenal.js` add `import { createPistolViewmodel } from './pistol-viewmodel.js';` **after** the
   existing imports, and replace `let pistolWeapon = null;` with:
   ```js
   let pistolWeapon = null;
   try {
     pistolWeapon = await createPistolViewmodel(game); // after the rifle (research R3)
   } catch (pistolError) {
     console.warn('[weapon] pistol unavailable, rifle only: ' + pistolError);
   }
   ```
   (`console.warn`, not `console.error`: the boot check fails on console errors.)
2. Make sure the arsenal hides the pistol root at boot and on `reset()`, and that `setWetness` and `dispose`
   reach it (WP03 prepared these).
3. Dev check: `__G.weapon.select('pistol')` → after 0.45 s the pistol is drawn; HUD `.h-wname` shows
   "P-12 Pistol" and the magazine pips rebuild to 12; ammo 12 / 48. Fire with `Enter` (or the mouse once
   captured): one shot per press; holding does not repeat. `__G.weapon.select('rifle')` brings the rifle back with
   its ammo unchanged (FR-007).
4. Damage check: wrap `__G.combat.playerShot` in the console to log `options.damage` and confirm 34 for the
   pistol, 26 for the rifle. Do not commit any such wrapper.

### Subtask T023 – Performance evidence and owner gates

**Purpose**: SALT-003, NFR-001, NFR-002, R14.

**Steps**:

1. `npm run check`: stats project equal to its fixture (pistol hidden adds nothing), movement replay exact,
   firing replay in tolerance, screenshots unchanged.
2. Pistol-drawn stats: in a preview build at the stats URL
   (`?autostart=true&seed=4207&shot=1&noaudio=1&dt=0.016666666666666666`), select the pistol, step past the
   draw and read `__stats()` (`calls`, `tris`). Record rifle-drawn and pistol-drawn numbers in the Activity Log
   (draw calls and triangles before/after, SALT-003). WP07 automates this log.
3. `scripts/bench-compare.mjs`: add `--query <k=v[&k=v…]>` that appends extra parameters to the bench URL
   (`?bench=1&<query>`). Validate the value (no leading `?`/`&`, only `k=v` pairs); update the usage text and the
   header comment. Add cases to `tests/unit/bench-compare.test.js` for `parseArgs` (accepted, rejected). The
   arsenal's `benchswitch` variant (WP03) then runs with
   `npm run bench -- --baseline ../saltline-base/dist --query benchswitch=1`.
4. Shader warm-up (optional, recommended): if the first pistol draw hitches while shaders compile, compile the
   pistol materials at load (for example make the root visible for one `renderer.compile(game.scene, game.camera)`
   call during boot, then hide it). Prove the stats fixture still matches if you do this.
5. **Owner bench** (SALT-003, quickstart "Owner-run performance check"): conductor hosts have no GPU. Record in
   the Activity Log: "Owner bench: OPEN" with the exact commands
   (`git worktree add ../saltline-base main`, `npm --prefix ../saltline-base ci --ignore-scripts`,
   `npm --prefix ../saltline-base run build`, `npm run bench -- --baseline ../saltline-base/dist`,
   `npm run bench -- --baseline ../saltline-base/dist --query benchswitch=1`, `git worktree remove ../saltline-base`)
   and the pass rule: frame time within +5% of the baseline. The WP is not done until the owner runs it or
   waives it (SALT-008).
6. README (SALT-007, keep it current per WP): "The modules" table: add rows for `weapons/pistol-viewmodel.js`
   ("the P-12 pistol: semi-automatic fire, ammunition, reload, aim, own seeded RNG") and
   `weapons/pistol-geometry.js` ("procedural pistol model"); "Verifying a change → Benchmark": add the switching
   variant `npm run bench -- --baseline <pre-mission dist> --query benchswitch=1` (draws the pistol and switches
   every 2 s in bench mode; developer-only) and the `--query` option. Touch nothing else in the README.
7. **Owner playtest** (SALT-002): steps: `npm run dev`, deploy, `__G.weapon.select('pistol')` in the console
   (keys arrive in WP06), check the model in the hands, single shots, hit strength, reload, aim, switching back;
   judge the look (C-001). Record the owner's words or waiver; unattended: "Owner playtest: OPEN" with these steps.

## Test Strategy

- Automated: the unchanged safety net (rifle path), the new `bench-compare` parse cases. The pistol's rules in the
  real game are automated in WP07 (`weapons` project).
- Manual (recorded): console checks in T022, stats numbers in T023.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| `game.rng` touched → movement replay breaks | Own `createSeededRandom` stream; grep for `game.rng` in the new files |
| Top-level name collision with the rifle | Import helpers; `pistol…` prefixes; `grep -rnw` per name |
| Missing vertex colours → black model | Follow the rifle's colour attribute pattern |
| Over budget on weak GPUs | ≤ 25% rifle tris; hidden when holstered; owner bench |
| Material leak | `dispose()` covers every geometry/material created here |
| First-draw hitch | Optional warm-up compile (T023 step 4) |

## Definition of Done

- [ ] T017–T023 done and marked done.
- [ ] Pistol drawn via `select('pistol')`: model in the gloved hands, 12 + 48, single shots ≤ 6/s, damage 34,
  own reload, aim; rifle ammo unchanged across switches.
- [ ] `npm run check` green unrefreshed; stats fixture equal.
- [ ] Budget and before/after stats recorded; `--query` option tested.
- [ ] Owner bench and owner playtest recorded, or recorded as OPEN with exact steps.

## Reviewer Guidance

- No `game.rng` in `pistol-*.js`; no top-level name shared with another `src/game` module.
- Fire logic: rising edge, interval check, dropped presses; events carry `weapon: 'pistol'`.
- `magin` is the only place rounds move; `cancelReload` never touches counts.
- Flag the pistol model as a styling change for the owner (C-001, SALT-004).
- `git diff <base> -- tests/replays tests/visual tests/fixtures/render-stats.json package.json package-lock.json` empty.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T13:58:09Z – claude-strata – shell_pid=1578061 – T017-T021 implemented: src/game/weapons/pistol-geometry.js (procedural P-12 model, 1904 tris: slide with serrations, frame with dust cover + trigger guard + raked grip, sights and trigger, barrel, magazine) and src/game/weapons/pistol-viewmodel.js (semi-automatic fire on the trigger rising edge with a 1/6 s minimum interval and dropped presses, damage 34 / range 200 through game.combat.playerShot, own 12 + 48 rounds, reload phases magout 0.35 / magin 0.95 / slide 1.45 with rounds moving only at magin, dry click plus 0.32 s auto-reload, aim, slide cycle and lock-back, cancelReload / setFireBlocked / dispose, weapon: 'pistol' on every event). Neither new file touches game.rng (grep clean); the pistol has its own createSeededRandom stream.
- 2026-12-07T13:58:13Z – claude-strata – shell_pid=1578061 – Triangle budget (T017, research R11) — mesh budget met, triangle target NOT met, recorded rather than worked around. Boot lines: rifle 53136 tris / 13 meshes, pistol 23554 tris / 9 meshes, so meshes 9 <= 13 pass and triangles are 44.3 percent of the rifle against the 25 percent target. Cause: buildGlovedHand costs about 10.2k tris per hand plus 1.0k per index-finger pose, so the two hands the WP requires (two-handed pistol grip) are 21648 of the pistol's 23554 tris — 40.7 percent of the rifle on their own. The pistol's own model is 1904 tris, 6.2 percent of the rifle's model (30656) and 3.6 percent of the rifle's boot total. Shipped the specified two-handed grip; dropping the support hand would have met the number but not the WP. Flagging for the reviewer: either accept the model-only reading of the budget or amend R11.
- 2026-12-07T13:58:17Z – claude-strata – shell_pid=1578061 – T023 performance evidence. Render stats at the canonical stats scene (?autostart=true, seed 4207, shot 1, noaudio 1, dt 1/60, frame 45): rifle drawn 494 calls / 2902527 tris, equal to tests/fixtures/render-stats.json (unchanged, the holstered pistol adds nothing); pistol drawn 489 calls / 2872895 tris, so -5 calls and -29632 tris against the rifle. npm run check green after the change: vite build ok, lint 0 errors (42 pre-existing infos), 298 unit tests passed (19 skipped), all 10 Playwright tests passed — the four screenshots, the movement replay and the firing replay are unrefreshed and unchanged, and git diff over tests/replays tests/visual tests/fixtures/render-stats.json package.json package-lock.json is empty. Shader warm-up (T023 step 4, optional) not done: no measured hitch to fix and the stats fixture already proves the holstered pistol costs nothing.
- 2026-12-07T13:58:21Z – claude-strata – shell_pid=1578061 – T022 dev checks, run in a preview build through the e2e frame driver and then removed (no test or wrapper committed). select('pistol') draws the pistol after the 0.45 s draw; HUD .h-wname reads P-12 Pistol, the magazine pips rebuild to 12 and ammo reads 12 / 48. One Enter press fired exactly one shot; holding fire for 2 s fired once more in total (no repeat); five taps ten frames apart fired five shots; two presses three frames apart fired one shot, so the press inside the interval was dropped and not queued. A wrapper around game.combat.playerShot logged damage 34 and range 200 for every pistol shot (the rifle's are 26 / 300). Reload on R took 4 + 8 to a full 12 with the reserve 48 to 40. select('rifle') brought the rifle back with its ammo unchanged at 30 / 150 (FR-007). No page, console or game errors in any run.
- 2026-12-07T13:58:24Z – claude-strata – shell_pid=1578061 – Owner bench: OPEN (SALT-003). This conductor host has no GPU, so the real-GPU bench cannot run here. Exact steps for the owner, from a checkout of the mission branch: git worktree add ../saltline-base main; npm --prefix ../saltline-base ci --ignore-scripts; npm --prefix ../saltline-base run build; npm run bench -- --baseline ../saltline-base/dist; npm run bench -- --baseline ../saltline-base/dist --query benchswitch=1 (the switching variant added by this WP: draws the pistol and toggles weapons every 2 s); git worktree remove ../saltline-base. Pass rule: frame time within +5 percent of the baseline on both runs, time to ready within +10 percent, no errors on either page. Until the owner runs it or waives it, the WP is not done (SALT-008).
- 2026-12-07T13:58:28Z – claude-strata – shell_pid=1578061 – Owner playtest: OPEN (SALT-002), and the pistol model is a STYLING CHANGE the owner must judge (C-001, SALT-004): new geometry, no new colours or textures, the rifle's phosphate / polymer / matte palette and surface patch. Steps: npm run dev, deploy, then in the console __G.weapon.select('pistol') (the switch keys arrive in WP06); check the model in the gloved hands, single shots (one per press), hit strength at 34, the reload, aiming, and switching back to the rifle. Tuning values left for that playtest, all in pistol-viewmodel.js and pistol-geometry.js: the hip / sight / sprint / reload hold poses, the wrist offsets of both hands, the reload keyframe track, spread and recoil constants, and damage 32-36 (must stay above 26). Hand and grip placement was set from headless SwiftShader screenshots, not from a real GPU or a human eye.
- 2026-12-07T13:59:17Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 127 (primary implement): implementation handed to review. WP04 is implemented, committed and handed to review. **What shipped** (commit `8289b2e` on the lane branch): - `src/game/weapons/pistol-geometry.js` — procedural P-12: slide with serrations, frame (dust cover, trigger guard, 20°-raked grip), sights + trigger, barrel, magazine. Merged per material, rifle palette, per-vertex colours. **1,904 tris.** - `src/game/weapons/pistol-viewmodel.js` — `createPistolViewmodel(game)`, same API shape as the rifle: semi-auto on the trigger's rising edge (≥ 1/6 s, presses inside the interval dropped), damage 34 / range 200, own 12 + 48, reload with rounds moving only at `magin`, dry click + 0.32 s auto-reload, aim, slide cycle/lock-back, `cancelReload` / `se…
- 2026-12-07T14:03:03Z – claude – shell_pid=1578061 – Kitty Conductor run 128 (primary review): review: approved. I approved WP04 (the P-12 pistol model and viewmodel), and it is now in `approved`. WP05 and WP07 can build on it in the same lane without rebasing. **Checks:** - **`npm run check` passed** in the lane worktree: the build succeeded, lint had 0 warnings, 298 unit tests passed (19 skipped) and all 10 Playwright tests passed. The movement and firing replays, the four screenshots and the render-stats fixture were not refreshed and still match. - **Files that must not change are untouched:** replays, visual baselines, the stats fixture, `package.json`, the lockfile, `input.js` and `menus.js`. - **The new files never use `game.rng`.** Their top-level names start with `pistol` and appear nowhere e…
- 2026-12-07T16:59:50Z – owner – shell_pid=1578061 – Owner bench (SALT-003, NFR-001): PASS. Owner ran npm run bench -- --baseline <main 1dca89e dist> --query benchswitch=1 on lane-a 3f42bb2, Quadro K2200, 1280x720, quality high: frame median 17.8 -> 17.5 ms (-1.7%), ready 3926 -> 4167 ms (+6.1%), p99 49.6 -> 54.6 ms, errors 0. Rifle-only run not done; the switching variant alternates both weapons (DM-01M98P1Z9SA8ZBS77ND0FZZS7T).
- 2026-12-07T17:34:54Z – claude – Cycle 2 rework: pistol viewmodel placement fixed. Support-hand rest pose Z +0.15 -> -0.015 (at the grip, not behind it); both forearms re-aimed down and slightly back with the sleeve shortened 0.30 -> 0.22 m; hip pose yaw 0.22 -> 0.62 rad; sight pose 0.26 -> 0.19 m. Measured after, camera space: hip hands 0.311-0.471 m from the lens (before: 0.019, support hand crossed the camera plane at -0.056), slide 236x93 px (was 152x92); aim sights centred at x=641, slide 117x122 px (was 83x85), view clear. Frames in /tmp/wp04/{before,final}-{hip,aim}.png plus draw/fire/reload/sprint. Gate: vite build ok; biome clean on the changed file (42 pre-existing infos tree-wide); vitest 311 passed; playwright 32 passed across all five projects. Not met: the brief's 'nothing within 0.20 m of the lens' - the rifle's own support hand reaches -0.217 m, so it is unachievable for a gripping hand; the pistol's aim-frame firing-hand sleeve tip is at 0.030 m but sits below the viewport. Owner playtest still required (SALT-002).

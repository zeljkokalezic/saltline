---
work_package_id: WP03
title: Arsenal facade, rifle hooks and boot wiring
dependencies:
- WP02
requirement_refs:
- FR-001
- FR-007
- FR-013
- FR-014
- FR-015
- FR-016
- FR-017
- FR-018
- NFR-002
- NFR-003
- NFR-005
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T011
- T012
- T013
- T014
- T015
- T016
phase: Phase 1 - Switching core
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/weapons/weapon-arsenal.js
create_intent:
- src/game/weapons/weapon-arsenal.js
execution_mode: code_change
model: ''
owned_files:
- src/game/weapons/weapon-arsenal.js
- src/game/weapons/weapon-viewmodel.js
- src/game/saltline.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP03 – Arsenal facade, rifle hooks and boot wiring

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
  trust the path printed by `spec-kitty agent action implement WP03 --agent <name>`. This WP depends on WP02
  (and WP01 through it).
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

`game.weapon` becomes an **arsenal facade** (`createWeaponArsenal(game)`) that owns "which weapon is drawn",
applies the switching rules from WP02, and forwards every field and method to the drawn weapon, so the HUD,
player, loop and test hooks keep working unchanged. The rifle module gains only two hooks. The pistol arrives in
WP04: until then the arsenal's pistol slot is `null` and every request that targets the pistol is a no-op.

Success:

1. `weapon-viewmodel.js` gains `cancelReload()` and `setFireBlocked()`, a `weapon: 'rifle'` key on its event
   payloads, and `export` on the helpers WP04 reuses. Tuning, maths and update order are unchanged.
2. `src/game/weapons/weapon-arsenal.js` implements `contracts/arsenal-api.md`: forwarded getters, `update`,
   `reset`, `setVisible`, `setWetness`, `snap`, `muzzleWorld`, `reloadNow`, `addAmmo`, `select`, `toggle`,
   `dispose`, and the read-only `arsenal` snapshot getter.
3. `saltline.js` loads `createWeaponArsenal` in place of `createWeaponViewmodel` (same subsystem key `weapon`,
   same boot label, same position); the rifle is still created at exactly the same point in boot order.
4. With the rifle drawn and no switch input, the game is **unchanged** (NFR-003): `npm run check` green with the
   movement replay exact, the firing replay within its existing tolerances, the four screenshots and the stats
   fixture unchanged, and nothing refreshed.
5. Owner playtest handoff recorded (rifle feels exactly as before).

Requirements: FR-001, FR-007, FR-013, FR-014, FR-015, FR-016, FR-017, FR-018 (facade forwards `name`/`magSize`),
NFR-002, NFR-003, NFR-005.

## Context & Constraints

- Read `contracts/arsenal-api.md`, `data-model.md` ("Effects the arsenal applies", Events), `research.md` R3,
  R4, R5, R7, R14, and `plan.md` "Architecture" (per-frame order).
- WP02 delivered `src/game/weapons/weapon-switch-state.js`: `createWeaponSwitchState`,
  `resetWeaponSwitchState`, `stepWeaponSwitchState(switchState, frame)` returning a reused result
  `{ switched, from, to, auto, drawing, fireBlocked }`, `weaponSwitchDrawSeconds`, `weaponSwitchOther`,
  `isWeaponSwitchDrawing`. Read its JSDoc first; do not change it (it is WP02's file).
- Facts from the code (verify line numbers in your lane):
  - `src/game/saltline.js` imports `createWeaponViewmodel` (around line 19) and loads it with
    `await loadSubsystem('weapon', 'weapon', () => createWeaponViewmodel(game));` (around line 255) after
    `game.player`/`game.combat` and before `createEnemies`. Enemies are created **after** the weapon and draw
    from the same `game.rng` stream, so boot order matters (research R3).
  - The loop calls `updateSubsystem('weapon', dt)` only when the game state is neither `title` nor `paused`
    (states: `title`, `intro`, `playing`, `paused`, `dead`, `complete`). `game.input.endFrame()` runs at the end
    of every frame.
  - `core/game.js` `resetRun()` calls `callSafely(game.weapon, 'reset')`; `setVisible(true)` on start and
    `setVisible(false)` later (around line 779). `saltline.js` calls `game.weapon.setVisible(false)` for the
    developer-only `noweapon` URL setting and `game.weapon.setWetness(w)` every frame.
  - The rifle (`createWeaponViewmodel`) is `async`, builds `viewmodelRoot`, adds it to `game.camera`, forks
    `shotRandom = game.rng.fork()` once, and returns `weaponApi`. Its `updateWeapon` reads
    `fireHeld = !!input.fire && viewmodelRoot.visible && !debugFlags.noFire` and sets the root's position and
    rotation (order `'YXZ'`) every frame, **except** when it returns early (player missing/dead, or
    `debugFlags.freeze`).
  - Readers of `game.weapon`: `ui/hud.js` (`ammo`, `reserve`, `magSize`, `name`, `state`, `spread`),
    `player/player.js` (`ads`, `stub`), the frame-driver snapshot (`ammo`, `reserve`, `state`), the bench.
  - `showcaseWeapon` (`?show=weapon`) builds the rifle directly and assigns `game.weapon`; it stays as is.
- **Code rules for `src/game/**`**: allowed module forms only (named relative imports, no `as`, no default
  export); every new top-level name unique across `src/game/` (prefix `weaponArsenal…`/`arsenal…`; check each
  with `grep -rnw "<name>" src/game`); descriptive names (no new names of two characters or fewer except loop
  counters); **no `game.rng` use**; `npm run lint` 0 warnings; files stay under 2,000 lines.
- Never run `npm run test:refresh`; never edit `tests/replays/*`, `tests/visual/__screenshots__/*` or
  `tests/fixtures/render-stats.json`.

## Subtasks & Detailed Guidance

### Subtask T011 – Rifle `cancelReload()`

**Purpose**: FR-014: switching mid-reload cancels it without losing rounds (research R5).

**Steps**:

1. Inside `createWeaponViewmodel`, add a function `cancelRifleReload()` and expose it as
   `weaponApi.cancelReload`. Behaviour:
   - If `!motionState.reload` → return `false` (no-op).
   - Rounds move only at the `magin` phase; before it nothing moved, after it the transfer is complete. So
     **never touch `weaponApi.ammo` / `weaponApi.reserve`**.
   - Clear: `motionState.reload = null`, `motionState.reloadW = 0`, `motionState.rackW = 0`,
     `motionState.autoReload = -1`.
   - Restore rest poses: `supportHandGroup.position.copy(restHandPose.p)`,
     `supportHandGroup.quaternion.copy(restHandPose.q)`, `magazineGroup.position.copy(magazinePosition)`,
     `magazineGroup.quaternion.identity()`.
   - Keep visuals coherent with the ammo state: `cartridgeMesh.visible = weaponApi.ammo > 0`,
     `motionState.boltLocked = weaponApi.ammo <= 0`.
   - Emit `game.events.emit('weapon:reload', { phase: 'cancel', empty: <the cancelled reload's empty flag>, weapon: 'rifle' })`.
   - Return `true`.
2. If `debugFlags.reloadT != null` (developer showcase pose), leave the debug reload alone and return `false`;
   comment why.

**Validation**: switching back after a cancel lets the player reload again (`startReload` sees no reload).

### Subtask T012 – `setFireBlocked()`, event key, helper exports

**Purpose**: FR-013 (no shots during a draw), spec edge case (aim released for the draw), events for audio
(FR-019), reusable helpers for WP04.

**Steps**:

1. Add `let rifleFireBlocked = false;` beside `debugFlags`, and `weaponApi.setFireBlocked(blocked) { rifleFireBlocked = !!blocked; }`.
2. In `updateWeapon`:
   - `fireHeld = !!input.fire && viewmodelRoot.visible && !debugFlags.noFire && !rifleFireBlocked`
     (same mechanism as `debug.noFire`, research R5);
   - `isAiming = !!input.ads && !rifleFireBlocked && !motionState.reload && motionState.sprintT < 0.35`
     — the "weapon not ready" state also releases aim; if aim is still held when the draw completes, the weapon
     aims again because it reads `input.ads` as today. Record this one-line extension of the contract's
     wording ("trigger reads as released") in the Activity Log for the reviewer.
   - When `rifleFireBlocked` is `false` both expressions evaluate exactly as today (NFR-003).
3. Add `weapon: 'rifle'` to every rifle event payload: `weapon:fire` (`{ origin, dir, muzzle, ads, weapon: 'rifle' }`),
   `weapon:dry` (`{ weapon: 'rifle' }`), every `weapon:reload` emit (`start`, the phase emits, `done`). Existing
   listeners (audio, enemy hearing in `actors/create-enemies.js`) ignore unknown keys.
4. Export helpers WP04 reuses (add the `export` keyword only; no other change):
   `function patchRifleMaterial`, `function springStep`, `var quaternionFromEuler`, and the
   `var poseVector3Alias = …, quinticSmoothstep = …, createSpring = …;` statement (this exports every
   declarator of that statement; that is fine). Note in the Activity Log which names are now exported. The
   pistol module must import these instead of declaring its own copies (top-level names must stay unique).

### Subtask T013 – `weapon-arsenal.js` facade

**Purpose**: `contracts/arsenal-api.md`, research R4.

**Steps**:

1. Create `src/game/weapons/weapon-arsenal.js`, first-line comment
   `// weapon module: the arsenal facade installed as game.weapon (rifle + pistol, switching, draw pose)`.
   Imports in this order (evaluation order): `import { createWeaponViewmodel } from './weapon-viewmodel.js';`
   then the WP02 names from `./weapon-switch-state.js`. Import three only if you need it.
2. `export async function createWeaponArsenal(game)`:
   - `let rifleWeapon = await createWeaponViewmodel(game);` **first** (unchanged call; same RNG fork point).
   - `let pistolWeapon = null;` — WP04 replaces this with the pistol factory call. Comment:
     `// WP04 creates the pistol here, after the rifle (research R3).`
   - `let arsenalSwitchState = createWeaponSwitchState();`, `let arsenalVisible = true;`.
   - Preallocated: a combined request buffer (16 entries) and count, a programmatic pending queue (8 entries)
     and count, one `weapon:switch` payload object `{ from, to, auto }` reused per emit, and the draw-pose
     bookkeeping (see T014).
3. Build the facade object with getters that forward to the drawn weapon
   (`drawnWeapon()` = `arsenalSwitchState.drawn === 'pistol' && pistolWeapon ? pistolWeapon : rifleWeapon`):
   `name`, `ammo`, `reserve`, `magSize`, `ads`, `spread`, `damage`, `rpm`, `info`, `root`.
   - `state`: `'switching'` while `isWeaponSwitchDrawing(arsenalSwitchState)`, else the drawn weapon's `state`.
   - `debug`: always `rifleWeapon.debug`. `stub`: `undefined`.
   - With the rifle drawn and no draw in progress, every getter returns exactly the rifle's value.
4. Methods:
   - `setWetness(wetness)`: forward to both weapons (pistol when present).
   - `snap()`, `muzzleWorld(target)`, `reloadNow()`, `addAmmo(amount)`: forward to the drawn weapon (return its value).
   - `select(kind)` / `toggle()`: append `'rifle'|'pistol'` / `'toggle'` to the pending queue (dropped beyond 8);
     consumed by the next `update` under the same rules as input requests (so they are ignored while not playing).
   - `setVisible(visible)`: `arsenalVisible = !!visible`; the drawn weapon's root follows it; the holstered root
     stays hidden.
   - `reset()`: T015.
   - `dispose()`: calls `pistolWeapon.dispose()` when present (NFR-002); the rifle has no dispose today, so leave
     it alone. Document that the game has no teardown path calling it today (if that is what you find), so it
     exists for tests and future teardown.
   - `update(dt)`: T014.
5. Read-only `arsenal` getter returning a **fresh** plain object (tests only):
   `{ drawn, drawing, drawRemaining, rifle: { ammo, reserve, state }, pistol: pistolWeapon ? { … } : null }`.
   Nothing in the game loop reads it.

### Subtask T014 – Arsenal `update(dt)` and draw pose

**Purpose**: Per-frame order from plan.md "Architecture"; FR-013/014/015/016; NFR-005.

**Steps**:

1. Gather the frame (no allocation; reuse one frame object):
   - Requests: copy `game.input.weaponRequests[0 .. weaponRequestCount-1]` (both may be absent until WP06:
     treat as none) into the combined buffer, then the pending programmatic queue; clear the pending queue.
   - `playing = !!game.game && game.game.state === 'playing'`.
   - `fireHeld = !!(game.input && game.input.fire)`.
   - `rifleFullyEmpty = rifleWeapon.ammo === 0 && rifleWeapon.reserve === 0`.
   - `pistolHasRounds = !!pistolWeapon && (pistolWeapon.ammo > 0 || pistolWeapon.reserve > 0)`;
     `pistolAvailable = !!pistolWeapon`.
2. `let switchResult = stepWeaponSwitchState(arsenalSwitchState, frame);`
3. If `switchResult.switched`:
   - outgoing = weapon `switchResult.from`: `cancelReload()`, `setFireBlocked(true)`, and if
     `from !== to` hide its root (`setVisible(false)`).
   - incoming = weapon `switchResult.to`: `setVisible(arsenalVisible)`; start the draw pose (duration
     `weaponSwitchDrawSeconds[to]`).
   - Emit `weapon:switch` with the reused payload `{ from, to, auto }`.
4. Draw-pose bookkeeping without drift: the weapons set their root transform inside their own `update`, but
   return early in some frames (dead player, freeze). So:
   - **Before** calling the drawn weapon's `update`, if an offset was applied last frame, subtract it again
     (restore the base pose) and clear the "applied" flag.
   - Call `drawn.setFireBlocked(switchResult.fireBlocked)` then `drawn.update(dt)`. Do **not** update the
     holstered weapon (its ammo and reload state are frozen while holstered).
   - **After** the update, if `switchResult.drawing`: progress `p = 1 - drawRemaining / drawSeconds`,
     `eased = quinticSmoothstep(p)` (import it from `weapon-viewmodel.js`), offset
     `down = (1 - eased) * 0.14` m and `pitch = (1 - eased) * 0.55` rad; apply
     `root.position.y -= down; root.rotation.x -= pitch;` and remember the values.
   - When not drawing, never touch the root transform (so the rifle-only path is byte-identical).
   - The numbers are starting values for the owner playtest; name them as constants.
5. When `switchResult.fireBlocked` turns false, call `setFireBlocked(false)` on the drawn weapon (covered by
   step 4 since it is called every frame).
6. Bench variant (research R14): if `game.params.bench` and `game.params.benchswitch` are truthy, accumulate
   `dt` and append one `'toggle'` to the pending queue every 2.0 s of game time. With no pistol it is a no-op.

### Subtask T015 – Boot wiring, reset and visibility

**Purpose**: FR-001, FR-017, contract "rifle first".

**Steps**:

1. `saltline.js`: replace the `createWeaponViewmodel` import line with
   `import { createWeaponArsenal } from './weapons/weapon-arsenal.js';` **at the same position** in the import
   list (import order is evaluation order), and the loader with
   `await loadSubsystem('weapon', 'weapon', () => createWeaponArsenal(game));`. Keep the boot label
   `'Checking the rifle'`. If the arsenal factory throws, the existing `stubSubsystems.weapon()` fallback applies.
   Confirm nothing else in `saltline.js` references `createWeaponViewmodel`.
2. `reset()`: `rifleWeapon.reset()`, `pistolWeapon && pistolWeapon.reset()`,
   `resetWeaponSwitchState(arsenalSwitchState)`, clear the pending queue and draw-pose bookkeeping (restore the
   base pose if an offset is applied), `rifleWeapon.setFireBlocked(false)`, `pistolWeapon &&
   pistolWeapon.setFireBlocked(false)`, show the rifle root per `arsenalVisible`, hide the pistol root.
   Player death or mission end mid-switch must not throw; the next run starts with the rifle drawn.
3. `noweapon` (`setVisible(false)` at boot): both roots hidden; a later switch keeps them hidden.

### Subtask T016 – Prove NFR-003; owner playtest handoff

**Steps**:

1. `npm run check` (lane worktree). Expected: build, lint 0 warnings, Vitest green (WP01's five skips only),
   Playwright: boot, **visual 4/4 against the existing PNGs**, **replay movement exact**, **replay firing within
   existing tolerances**, **stats equal to the fixture**. If the firing replay misses its tolerance once under
   the 3-worker run, rerun it alone (`npx playwright test --project replay`), then the full suite, before
   calling it a regression.
2. `git diff <base> -- tests/replays tests/visual tests/fixtures/render-stats.json package.json package-lock.json`
   is empty.
3. Dev check (`npm run dev`, or `npx vite preview` after a build): in the console, `__G.weapon.arsenal` shows
   `drawn: 'rifle', pistol: null`; `__G.weapon.select('pistol')` does nothing; HUD unchanged; reload, aim and
   fire behave as before. Record the boot console `[weapon]` line (unchanged).
4. Allocation (NFR-002): confirm by reading the code that `update` allocates nothing per frame except the
   `arsenal` getter (tests only).
4b. README (SALT-007, keep it current per WP): "The modules" table: add a `weapons/weapon-arsenal.js` row
   ("`game.weapon` facade: forwards to the drawn weapon, applies switches, draw pose, `weapon:switch` event,
   `benchswitch` bench variant") and extend the `weapons/weapon-viewmodel.js` row with "`cancelReload` /
   `setFireBlocked` hooks used by the arsenal". Touch nothing else in the README.
5. Owner playtest (SALT-002): hand the owner quickstart "Run it" plus: play a full round with the rifle; it must
   feel exactly as before (fire, aim, reload, sprint, HUD). Record the report verbatim, or the owner's waiver
   with its reason. Unattended runs: record "Owner playtest: OPEN" with these steps and the commit to test.

## Test Strategy

- The unchanged safety net (replays, screenshots, stats) is the proof for NFR-003. Switching behaviour itself is
  proven once the pistol (WP04) and inputs (WP06) exist, by WP07.
- Optional but recommended: a quick scratch Playwright/console script that calls `__G.weapon.select('rifle')`
  and `toggle()` and confirms `arsenal` stays rifle-drawn with no draw (pistol absent). Do not commit it.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Movement replay breaks (RNG or boot order) | Rifle created first by the same call; no `game.rng` use; import at the same position |
| Draw offset accumulates when the weapon skips its pose update | Restore-before-update bookkeeping (T014 step 4) |
| Facade value differs from the rifle's | Getters read the rifle directly when drawn; no caching |
| Event payload change breaks a listener | Keys only added; audio and enemy hearing ignore unknown keys |

## Definition of Done

- [ ] T011–T016 done and marked done.
- [ ] Rifle diff limited to: two hooks, the `rifleFireBlocked` reads, `weapon: 'rifle'` keys, `export` keywords.
- [ ] `npm run check` green unrefreshed; replays/screens/stats untouched.
- [ ] Owner playtest report or waiver recorded verbatim, or recorded as OPEN with steps.

## Reviewer Guidance

- `git diff <base> -- src/game/weapons/weapon-viewmodel.js`: nothing beyond the list above.
- `saltline.js`: one import line and one loader line changed, same positions.
- Read `update(dt)` for the order: requests → step → effects → restore pose → drawn update → draw offset.
- Confirm no `game.rng` in `weapon-arsenal.js`; `grep -rnw` its top-level names across `src/game`.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T13:30:19Z – claude-strata – shell_pid=1578061 – Implemented. Rifle diff limited to: cancelReload(), setFireBlocked() + the rifleFireBlocked reads in updateWeapon (fireHeld and isAiming), weapon key on weapon:fire/weapon:dry/weapon:reload, and export keywords. Contract extension for the reviewer: isAiming also reads !rifleFireBlocked, i.e. the draw releases aim (research R7 wording: trigger reads as released); with rifleFireBlocked false both expressions evaluate exactly as before. Newly exported from weapon-viewmodel.js for WP04: patchRifleMaterial, springStep, quaternionFromEuler, and the declarators of the poseVector3Alias statement (poseVector3Alias, poseQuaternionAlias, magazineCapacity, reserveAmmo, rpmFireRate, shotDamage, shotRange, hipHoldPose, sightHoldPose, sprintHoldPose, reloadHoldPose, tacticalReloadSeconds, emptyReloadSeconds, quinticSmoothstep, createSpring). The pistol module must import these instead of redeclaring them.
- 2026-12-07T13:30:24Z – claude-strata – shell_pid=1578061 – Evidence (NFR-003, T016). npm run check green in the lane worktree, unrefreshed: vite build ok, biome 0 warnings, Vitest 293 passed / 19 skipped (WP01 identityEnforced pauses only), Playwright 10 passed in 1.3m — boot x3, visual 4/4 against the existing PNGs, movement replay exact, firing replay within its existing tolerances, stats equal to the fixture. git diff over tests/replays, tests/visual, tests/fixtures/render-stats.json, package.json, package-lock.json is empty. Scratch dev check (not committed, Playwright against vite preview of the build): arsenal shows drawn rifle / pistol null / drawing false; select('pistol') and toggle() are no-ops (still rifle, drawRemaining 0, root visible); arsenal returns a fresh object per read; addAmmo(5) raises the forwarded reserve by 5; muzzleWorld returns finite values; reloadNow() is false on a full magazine; debug is the rifle's own flags (debug.reloadT = 0.6 puts the forwarded state at reloading); reset() leaves the rifle drawn with ammo 30 and the root visible. Boot console weapon line unchanged: '[weapon] PAC-9 Longshore: 53136 tris, 13 meshes (flash only while firing)'. Allocation (NFR-005): update() reuses one frame object, a 16-entry request buffer, an 8-entry pending queue, one weapon:switch payload and scalar draw bookkeeping; the only allocation is the arsenal snapshot getter, which nothing in the loop reads. No game.rng use in weapon-arsenal.js; the rifle is still created by the same call at the same import and loader position.
- 2026-12-07T13:30:27Z – claude-strata – shell_pid=1578061 – Owner playtest (SALT-002): OPEN — unattended conductor run, no owner present. Commit to test: 1028f23 on kitty/mission-weapon-switching-01M97YPA-lane-a. Steps for the owner: pull the lane branch, npm ci, npm run dev, then play one full round with the rifle. It must feel exactly as before — fire, aim, reload, sprint, HUD ammo/name/cue, and the boot should show the same weapon line. Nothing about the rifle-only path is supposed to change: the facade forwards every value and touches no root transform while no draw is in progress. Record the report verbatim or the waiver with its reason before merging.
- 2026-12-07T13:30:57Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 125 (primary implement): implementation handed to review. WP03 is implemented, committed and moved to `for_review`. **What landed** (commit `1028f23`, lane branch `kitty/mission-weapon-switching-01M97YPA-lane-a`): - **`src/game/weapons/weapon-arsenal.js`** (new, 260 lines) — `createWeaponArsenal(game)`: forwarded getters (`name`/`ammo`/`reserve`/`magSize`/`ads`/`spread`/`damage`/`rpm`/`info`/`root`, plus `state` which reports `'switching'` during a draw), `debug` pinned to the rifle, `stub: undefined`; methods `update`, `reset`, `setVisible`, `setWetness`, `snap`, `muzzleWorld`, `reloadNow`, `addAmmo`, `select`, `toggle`, `dispose`; read-only `arsenal` snapshot getter. Per frame: gather requests (16-entry buffer, input then the 8-entry programmati…
- 2026-12-07T13:37:53Z – claude – shell_pid=1578061 – Kitty Conductor run 126 (primary review): review: approved. That was the last of the old watches timing out, so none are left. WP03 is approved, and the owner playtest on commit `1028f23` is the only open item before merge.

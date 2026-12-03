---
work_package_id: WP01
title: Deterministic frame driver
dependencies: []
requirement_refs:
- C-001
- C-002
- FR-001
- FR-005
- FR-006
- NFR-001
- NFR-002
planning_base_branch: feat/behaviour-safety-net
merge_target_branch: feat/behaviour-safety-net
branch_strategy: Planning artifacts for this mission were generated on feat/behaviour-safety-net. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/behaviour-safety-net unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-behaviour-safety-net-01M8YJY4
base_commit: 475724f62f7e60b457451fe471084b0ff956e64e
created_at: '2026-12-03T20:23:24.525917+00:00'
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - Foundational
history:
- at: '2026-12-03T19:33:19Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: tests/e2e/support/
create_intent:
- tests/e2e/support/frame-driver.js
- tests/e2e/support/driver.js
execution_mode: code_change
model: ''
owned_files:
- tests/e2e/support/frame-driver.js
- tests/e2e/support/driver.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 – Deterministic frame driver

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `frontend-freddy`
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

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) or the Activity Log below. If this WP was returned from review, every feedback item is your TODO list; log what you changed for each.

---

## Objectives & Success Criteria

Build the shared test-side machinery that makes deterministic screenshots and
replays possible **without editing the game** (C-001, C-002):

1. A page-side init script (`tests/e2e/support/frame-driver.js`) that traps
   `window.__G`, captures the animation-loop callback instead of starting it,
   and exposes `window.__driver.ready`, `step(n, { render })` and `snapshot()`.
2. A node-side helper module (`tests/e2e/support/driver.js`) that opens the
   game, blocks fonts, installs the driver, steps frames, dispatches input
   between steps, and reads snapshots/errors.

**Done when**:

- A scratch probe steps 450 frame-keyed frames through the driver with drawing
  off and obtains identical snapshots in 3 out of 3 runs (research R5 target:
  ~1.5 s for 450 frames).
- The unmodified build still reaches `window.__ready === true` through the
  driver's own stepping (the driver must not break boot progress).
- `window.__driver.ready` appears only after the game installs its loop
  callback; no frame runs before the test steps it.
- `npm test` (Vitest fidelity) passes with unchanged hashes — no file under
  `public/game/`, `src/styles/`, or `index.html` was touched.
- The driver is imported only by the visual/replay specs; nothing installs it
  on the boot-check pages.

---

## Context & Constraints

Read first, in this order:

- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md` — the
  API and guarantees you implement.
- `kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md` — StateSnapshot,
  ReplayFile, InputEvent, Expectation.
- `kitty-specs/behaviour-safety-net-01M8YJY4/research.md` — R1–R8 and D1/D2.
  R3 (the `__G`/`renderer` assignment order) and R5 (450 frames in ~1.5 s) were
  probe-verified; do not "simplify" the two-step trap.
- `tests/e2e/boot-check.js` — read it to see the conventions used here
  (font blocking, page/console error collection, `evaluate` wrappers) and to
  make sure boot-page behaviour stays untouched.
- `playwright.config.js` — current single-project config; WP02 owns the config
  changes, so **do not edit it in this WP**.

Verified game facts (from the probe, character offsets in
`public/game/saltline.js`):

- `window.__G = t` is assigned at ~1,385,313 **before** `t.renderer` exists;
  during boot the game does `t.renderer = t.render.renderer` (~1,385,6xx).
  A naive `__G` trap that waits for `renderer` immediately times out (R3).
- The game installs its loop with `t.renderer.setAnimationLoop(() => { … })`
  (~1,388,496). The callback body is one function; its last statements are
  `t.input.endFrame?.()`, `window.__frames++` and
  `window.__ready = true` when `__frames === 2`.
- Per-frame time: `let p = Math.min((now - last) / 1e3, 0.05); if (params.dt) p = +params.dt`.
  So `?dt=0.016666666666666666` makes every stepped frame exactly 1/60 s.
- Drawing happens inside the callback at `t.render.frame(p)`; replacing it with
  a no-op is safe and fast (R5).
- Boot readiness: `window.__ready`, `__frames`, `__fatal`, `__errors`, and
  `console.error` is wrapped to push into `__errors`. The driver must not
  fabricate any of these.
- URL settings for all driver use:
  `?seed=4207&shot=1&noaudio=1&dt=0.016666666666666666`, plus `autostart=1`
  except when a scene/replay needs the title screen.

Constraints:

- **Only** `tests/e2e/support/frame-driver.js` and `tests/e2e/support/driver.js`
  are owned by this WP. Do not edit the game, page, stylesheet, configs, or
  specs; other WPs own them.
- The driver runs only on pages opened by the visual/replay specs. Boot specs
  keep using `checkBoot()` unchanged (boot rule 8 observes the real loop).
- No new dependency. Node 26 + existing `@playwright/test` only.
- Node/npm commands need nvm loaded per shell:
  `. ~/.nvm/nvm.sh && nvm use >/dev/null && <command>` from the repo root.
- Probe scripts are scratch files **outside** the repo (session scratchpad) and
  must not be committed.

---

## Subtasks & Detailed Guidance

### Subtask T001 – Page-side driver trap and callback capture

**Purpose**: Capture the game's animation-loop callback before it runs, without
touching the game file (C-001, C-002), working around the `__G`-before-
`renderer` order (R3).

**Steps**:

1. Create `tests/e2e/support/frame-driver.js` as a plain script string (or a
   function serialised by `page.addInitScript`) running in the page context.
   It must define `Object.defineProperty(window, '__G', …)` with a getter/setter
   pair storing the game object in a module-local variable.
2. On the first `__G` assignment, install an accessor for the `renderer`
   property on the game object: when the game later assigns
   `t.renderer = …`, wrap the instance method:

   ```js
   const renderer = <assigned value>;
   const original = renderer.setAnimationLoop.bind(renderer);
   renderer.setAnimationLoop = (cb) => {
     state.cb = cb;                 // stored, NOT started
     window.__driver.ready = true;
   };
   ```

   Do **not** call the original `setAnimationLoop` with the callback (that
   starts a real loop). Keep a reference to it only if you need the renderer's
   own setup; the contract requires the callback be captured, not started.
3. Also capture `t.render` if available at that moment; if not, read
   `window.__G.render` lazily inside `step`.
4. Initialise `window.__driver = { ready: false, step, snapshot, state }` early
   so `__driver` exists before navigation; `ready` flips only when the loop
   callback arrives. Never let `ready` be true when no callback is stored.
5. Handle the case where `renderer.setAnimationLoop` is installed on the
   prototype rather than the instance: wrapping the instance own-property is
   sufficient because the game calls the method through `t.renderer`. Verify by
   probe.

**Files**: `tests/e2e/support/frame-driver.js` (new).

**Validation**:

- Load the build with the init script installed; `window.__driver.ready`
  becomes true while `window.__frames` is still 0 (no frame ran).
- `window.__G.renderer` exists and its `setAnimationLoop` is the wrapper.
- Boot completes: `window.__ready === true` after the driver's own 2 drawn
  frames (T002/T004).

**Edge cases**:

- `renderer` assigned more than once (should not happen; log a console note if
  it does, never throw).
- The game may read `renderer.setAnimationLoop` for identity checks; the
  wrapper must remain callable with a callback argument and return nothing
  meaningful.

### Subtask T002 – `step(n, { render })`

**Purpose**: Deterministic stepping with drawing off by default and drawing on
only for the captured frame (D2).

**Steps**:

1. `window.__driver.step(n, options)`:
   - Read `options.render` default `false`.
   - If `render === false`: save `const game = window.__G; const saved = game.render.frame;`
     set `game.render.frame = () => {}`; call `state.cb()` `n` times
     synchronously; restore `game.render.frame = saved` in a `finally` block.
   - If `render === true`: call `state.cb()` `n` times without replacement.
2. Return the number of frames stepped (or the new `window.__G.time.frame`) for
   assertions. Do not return a Promise unless needed; the contract says
   synchronous.
3. Guard rails: throw a clear error if `state.cb` is missing (`driver not
   ready`), and if `n < 0` or not an integer.
4. Never dispatch input inside `step`; input is sent by the node-side helper
   between calls (T004). Document this in the module comment.
5. The first stepped frame must be frame 1: assert (in a probe) that
   `__G.time.frame` is 0 before the first `step(1)` and 1 after.

**Files**: `tests/e2e/support/frame-driver.js` (edit).

**Validation**:

- `step(30, { render: false })` with `?dt=1/60` makes `__G.time.t` exactly
  0.5 (30 × 1/60); `time.frame` is 30.
- `step(1, { render: true })` executes `render.frame` exactly once; a probe
  counter around it proves the restore/no-op behaviour.
- After stepping with `render: false`, `typeof __G.render.frame === 'function'`
  and it is the original function object.

### Subtask T003 – `snapshot()` StateSnapshot builder

**Purpose**: One stable, rounded read of everything comparisons depend on
(data-model.md), plus collected errors.

**Steps**:

1. Implement `window.__driver.snapshot()` returning an object with the paths
   listed in data-model.md:
   - `time: { frame, t }` from `__G.time`
   - `game.state` from `__G.game.state`
   - `run: { cut, allCut, retries, relays }` from `__G.game.run`; map
     `run.relays` to `{ id, short, cut }` only (ignore mutable internals).
     Confirm exact relay field names at implementation time; record them in the
     Activity Log for WP03.
   - `player: { pos: {x,y,z}, vel: {x,y,z}, yaw, pitch, health, alive, onGround,
     crouching, sprinting }` from `__G.player`
   - `enemies: { alive, totalHp, list: [{ alive, hp, mode }] }` from
     `__G.enemies` (use `enemies.aliveCount?.()` if present, else count)
   - `weapon: { ammo, reserve, state }` from `__G.weapon`
   - `errors: { page: number, console: number, game: number, messages: string[] }`
     — page errors and console errors are collected by the **node** side
     (T004); the page-side snapshot may read only `window.__errors`.
2. Round every number to 1e-6 (`Math.round(v * 1e6) / 1e6`) recursively;
   keep integers, booleans, strings and nulls as-is. Rounding must happen in
   the snapshot, not in the comparison, so stored expectations and actual values
   are the same shape.
3. Return `null` fields rather than throwing when a path is missing: a missing
   path must be comparable later (`rule: "missing"` is WP03's concern), and
   snapshots must never crash the page.
4. Keep the snapshot read-only: never mutate game objects.

**Files**: `tests/e2e/support/frame-driver.js` (edit).

**Validation** (probe):

- After `autostart=1` and 60 idle frames at `?dt=1/60`, snapshot shows
  `time.frame === 60`, `time.t === 1`, `game.state === "playing"`,
  `player.health === 100`, `player.alive === true`, three enemies alive.
- Numbers are already rounded: no value with > 6 decimal places.

### Subtask T004 – Node-side helpers (`driver.js`)

**Purpose**: The reusable node API specs will import (contract
`frame-driver.md`).

**Steps**:

1. `openGame(page, url, { autostart = true } = {})`:
   - Block Google Fonts on this page with the same regex as `boot-check.js`
     (`/^https:\/\/fonts\.(googleapis|gstatic)\.com\//`).
   - `await page.addInitScript(frameDriverScript)`.
   - Collect page errors (`page.on('pageerror')`) and console errors
     (`page.on('console', msg.type() === 'error')`), filtering only the aborted
     font-resource noise the same way `boot-check.js` does (import or copy the
     predicate; do not duplicate silently divergent logic).
   - `page.goto(url, { waitUntil: 'load', timeout: 60_000 })`, then wait for
     `window.__driver?.ready === true` with a 60 s cap.
   - Step **2 frames with drawing on** so the game sets `__ready === true`
     (loop increments `__frames` and flips `__ready` at frame 2). Fail with the
     collected reason if `window.__fatal` is set or `__ready` never appears.
   - Return a small handle `{ ready, url }` or just resolve; keep it simple.
2. `step(page, n, { render })` → `page.evaluate(([n, o]) => window.__driver.step(n, o), [n, o])`.
3. `input(page, event)`:
   - Keys: dispatch `keydown`/`keyup` on **both** `window` and `document` (R5
     verified this is enough to move the player).
   - Mouse buttons/movement: dispatch on the game canvas (`document.querySelector('canvas')`)
     with the coordinates and `button`/`movementX/movementY` fields from
     `InputEvent` (data-model.md). Use `new KeyboardEvent(type, { code, key, bubbles: true })`
     and `new MouseEvent(type, { button, bubbles: true, movementX: dx, movementY: dy })`.
   - Wait for one animation frame or a microtask after dispatch only if needed;
     do not step frames inside `input`.
4. `play(page, replayFile)`:
   - Sort `replayFile.inputs` by `frame`; for each target frame index, apply all
     inputs whose `frame === current`, step 1 frame, continue; then step the
     remaining frames.
   - Frame semantics: inputs with `frame: 0` apply **before** the first step
     (frame 1). `frames` counts steps after the two boot frames.
   - Return `snapshot(page)`.
5. `snapshot(page)`, `errors(page)`:
   - `errors(page)` returns page errors, console errors (font noise excluded)
     and `window.__errors`, plus a boolean `clean`.
6. Export a tiny helper `urlFor(settings = {})` producing the canonical query
   string (`seed=4207&shot=1&noaudio=1&dt=0.016666666666666666`, plus
   `autostart=1` unless `settings.autostart === false`) so WP02/WP03 do not
   hand-write URLs.

**Files**: `tests/e2e/support/driver.js` (new).

**Validation**:

- `openGame` returns without touching boot-page assumptions: it never calls
  `checkBoot()`, and `boot.spec.js` never imports it.
- A probe opens `?autostart=1`, plays 30 idle frames, and reports snapshot
  fields.
- `input` alone (no stepping) does not advance frames.

### Subtask T005 – Determinism and fidelity probe

**Purpose**: Prove the contract's guarantees before WP02/WP03 build on them.

**Steps**:

1. In the session scratchpad (outside the repo), write `probe-driver.mjs` that
   imports `../tests/e2e/support/driver.js` (from the repo root) and launches
   Chromium with the plan's SwiftShader args.
2. Run the research R5 script through `play`: 30 idle frames, 240 forward
   (`KeyW` held), 120 strafe, 60 idle — 450 frames — with `dt = 1/60`, drawing
   off. Record the snapshot.
3. Repeat 3 times in the same process; compare snapshots with `JSON.stringify`
   equality. Record values (`player.pos.z` etc.) in the Activity Log.
4. Confirm the game still reports `__ready` after `openGame`'s two drawn frames
   and that no console error came from the driver (font noise excluded).
5. Run `npm test` (Vitest fidelity) and record the result: hashes must equal
   `tests/fixtures/capture-hashes.json` (no game/page edit).
6. Optionally capture a crash-path check: inject a broken game script route and
   confirm `openGame` rejects with the fatal reason rather than hanging (do not
   add this to any spec; it is probe-only).

**Files**: none in repo (scratch probe only).

**Validation**:

- 3/3 identical snapshots; frame-count and time exactly 450 frames / 7.5 s.
- Driver's own drawn frames produce `__ready` without stepping beyond 2.
- `npm test` exits 0.

---

## Test Strategy

No product tests are added in this WP. Verification is probe-based and is
recorded in the Activity Log (paths, values, run counts):

```bash
. ~/.nvm/nvm.sh && nvm use >/dev/null
npm run build                      # dist/ must exist for the probe preview
npx vite preview --port 4175 --strictPort &
node <scratchpad>/probe-driver.mjs # 3 runs, compare snapshots
npm test                           # fidelity hashes unchanged
```

The probe must clean up its preview server. Do not add probe scripts to the
repo.

---

## Risks & Mitigations

- **`__G` exists before `renderer`** → trap both (`__G`, then the `renderer`
  property); do not poll for `renderer` alone (R3 timeouts).
- **Capturing the callback changes when the game runs** → the same fixed `dt`
  the game already supports; boot pages keep the real loop, so SALT-001 is
  unaffected.
- **`render.frame` replacement leaks** → always restore in `finally`; assert
  identity after each `step`.
- **Input during stepping** → `play` applies inputs between steps only; a probe
  confirms no frame advances without a step.
- **Console error noise from blocked fonts** → reuse the `boot-check.js`
  filter logic; only the aborted-font resource error is excused.
- **Snapshot shape drift** → round in the driver, keep the field list in one
  function, and log the exact relay field names for WP03.

---

## Definition of Done

- `tests/e2e/support/frame-driver.js` and `tests/e2e/support/driver.js` exist,
  load in Playwright pages, and match `contracts/frame-driver.md`.
- Probe evidence in the Activity Log: 450-frame run 3/3 identical, ~1.5 s,
  `__ready` reached through 2 drawn steps, fidelity hashes unchanged.
- No file outside `tests/e2e/support/` was modified; `git status` shows only
  the two new files (plus Spec Kitty bookkeeping).
- `npm test` exits 0.

## Reviewer Guidance

- Confirm the two-step trap: `window.__G` accessor **and** a `renderer`
  property accessor; a single trap is a defect (R3).
- Confirm the captured callback is **never** started by the driver; `ready`
  means "callback stored", and frame 0 ran no frames.
- Confirm `step` restores `__G.render.frame` exactly (same function object) and
  that `render: true` draws exactly once.
- Confirm snapshots are rounded at the source and include every data-model path;
  no mutation of game objects.
- Confirm `driver.js` exports exactly `openGame`, `step`, `play`, `input`,
  `snapshot`, `errors` (plus optional `urlFor`) and that nothing imports it on
  boot pages.
- Check the Activity Log for the probe numbers, not just "it works".

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T19:33:19Z – system – Prompt created.
- 2026-12-03T21:25:28Z – claude – shell_pid=348834 – T001/T002/T004 verified by probe: __driver.ready=true while __frames=0 and __ready=false; openGame stepped 2 drawn frames -> __ready=true (frame 2); step(30,{render:false}) dT=0.5 dFrame=30 and render.frame restored (identical object); step(1,{render:true}) drew exactly once; input() alone advanced no frames.
- 2026-12-03T21:25:44Z – claude – shell_pid=348834 – T005 probe: 450-frame movement replay (30 idle, KeyW 240, KeyD 120, 60 idle; dt=1/60, drawing off) 3/3 identical snapshots; play() 72-83 ms; frame 452 (2 boot + 450), t 7.533333, player.pos (-16.954599,0,10.873068), yaw -1.570796, health 100, state playing, 3 enemies, errors clean. Snapshot 60 idle frames: frame 93, t 1.55, weapon 30/150 idle, relays relay_a/b/c uncut. Relay fields id/short/cut; enemies.aliveCount() exists, no totalHp field (totalHp=sum hp of alive). Broken-script openGame rejects in 19 ms. npm test 10/10, capture hashes unchanged.

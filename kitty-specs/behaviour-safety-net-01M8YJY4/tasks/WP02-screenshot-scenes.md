---
work_package_id: WP02
title: Screenshot scenes and Playwright projects
dependencies:
- WP01
requirement_refs:
- C-005
- FR-001
- FR-002
- FR-003
- FR-004
- FR-010
- NFR-001
- NFR-003
- NFR-004
- NFR-008
planning_base_branch: feat/behaviour-safety-net
merge_target_branch: feat/behaviour-safety-net
branch_strategy: Planning artifacts for this mission were generated on feat/behaviour-safety-net. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/behaviour-safety-net unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-behaviour-safety-net-01M8YJY4
base_commit: 475724f62f7e60b457451fe471084b0ff956e64e
created_at: '2026-12-03T21:54:55.532720+00:00'
subtasks:
- T006
- T007
- T008
- T009
- T010
- T011
phase: Phase 2 - Safety net tests
history:
- at: '2026-12-03T19:33:19Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: tests/e2e/
create_intent:
- tests/e2e/visual.spec.js
- tests/visual/__screenshots__/title.png
- tests/visual/__screenshots__/in-game.png
- tests/visual/__screenshots__/pause.png
- tests/visual/__screenshots__/settings.png
execution_mode: code_change
model: ''
owned_files:
- tests/e2e/visual.spec.js
- tests/visual/__screenshots__/**
- playwright.config.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP02 – Screenshot scenes and Playwright projects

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
- **Never commit `kitty-specs/` files on the lane branch.** Commit only your owned code files there (`git add <owned files>`, not `git add -A`). Record Activity Log entries and status only through `spec-kitty` commands, which write to the planning branch; if `kitty-specs/` shows as changed in the lane worktree, leave it uncommitted. (WP01's approval was refused by the lane guard for this reason.)

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) or the Activity Log below. If this WP was returned from review, every feedback item is your TODO list; log what you changed for each.

---

## Objectives & Success Criteria

Make "the game looks the same" checkable (SALT-004, FR-001–FR-004):

1. `playwright.config.js` gains three projects — `boot`, `visual`, `replay` —
   sharing the same SwiftShader launch options, 1280×720, DPR 1 and font
   blocking, with `snapshotPathTemplate` pointing at
   `tests/visual/__screenshots__/`, `updateSnapshots: 'none'`, parallel
   workers, and a configurable worker count.
2. `tests/e2e/visual.spec.js` captures **title, in-game, pause and settings**
   at fixed frames through the WP01 driver, with drawing off until the captured
   frame.
3. Tolerances come from measured noise of 10 identical runs, not from a guess;
   a scene that cannot meet the target is **excluded and documented**, never
   given a looser tolerance.
4. Reference PNGs are created only by an explicit update-mode run; a normal
   run passes or fails, never writes references.
5. The boot check still passes with unchanged rules and is measurably faster
   (< 60 s, NFR-004) with parallel workers.

**Done when**:

- `npx playwright test --project visual` passes on the unchanged build (10/10
  consecutive runs recorded).
- `npx playwright test --project boot` passes with the three existing tests and
  rules, measured < 60 s.
- A deliberate stylesheet/rendering change in a scratch copy of `dist/` makes
  the matching scene fail and leaves actual/expected/diff images naming the
  scene — proven, recorded, and undone without any committed change.
- The four references exist under `tests/visual/__screenshots__/` and total
  ≤ 5 MB (NFR-008).
- The game, page and stylesheet source files are untouched (C-001); fidelity
  hashes unchanged.

---

## Context & Constraints

Read first:

- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/visual.md` — scenes,
  capture rules, tolerance policy, refresh policy, mask policy.
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md` — the
  driver API you must use (WP01 deliverable).
- `kitty-specs/behaviour-safety-net-01M8YJY4/research.md` — D2 (drawing off
  for replays, on for the captured frame), D3 (toHaveScreenshot, tolerance
  measured), D5 (parallel boot check).
- `playwright.config.js` — you own it. Preserve its existing intent:
  `--strictPort` servers on 4173 (root) and 4174 (`/saltline/` sub-path),
  90 s timeout, retries 0, viewport 1280×720, SwiftShader args.
- `tests/e2e/boot.spec.js` — it has its own browser-per-test fixture and the
  three boot tests; **do not change its rules or fixture**. Config projects
  must keep those tests running unchanged.

Verified facts to rely on:

- `?shot=1` forces the `test` quality preset and disables dynamic resolution;
  `?autostart=1` starts play; without it the title screen shows.
- Canonical query: `?seed=4207&shot=1&noaudio=1&dt=0.016666666666666666`
  (plus `autostart=1` except title). Use WP01's `urlFor` helper rather than
  hand-writing URLs.
- The pause screen is reached with `Escape` (or `P`); the settings panel is
  opened from the pause menu. Inspect the rendered DOM once to find stable
  locators and record the exact selectors in the Activity Log.
- Drawing is slow in software rendering (~1.4 fps at 1280×720, R4): step with
  drawing off, then draw exactly one frame for the capture.

Constraints:

- Owned files: `tests/e2e/visual.spec.js`, `tests/visual/__screenshots__/**`,
  `playwright.config.js`. Do **not** edit `package.json` (WP04 owns scripts),
  `tests/e2e/replay.spec.js`, `tests/e2e/support/**`, or the game/page.
- The config defines a `replay` project whose spec is WP03's deliverable. In
  this WP's lane the file may be absent; that is expected. Do not create or
  stub `replay.spec.js`.
- No new dependency: use Playwright's built-in `toHaveScreenshot` (D3).
- nvm per shell: `. ~/.nvm/nvm.sh && nvm use >/dev/null && <command>`.
- `vite build` must run before Playwright (server serves `dist/`), but do not
  add npm scripts; WP04 wraps commands later.

---

## Subtasks & Detailed Guidance

### Subtask T006 – Extend `playwright.config.js` with projects and snapshot policy

**Purpose**: Give each safety-net concern its own project while keeping one
launch configuration (contracts/npm-scripts.md).

**Steps**:

1. Keep `testDir: 'tests/e2e'`, the two `webServer` entries, `timeout: 90_000`,
   `retries: 0`, `reporter: [['list']]`, and the global `use` block (Desktop
   Chrome, 1280×720 viewport, SwiftShader args).
2. Replace the single implicit project with explicit projects sharing `use`:

   ```js
   projects: [
     { name: 'boot', testMatch: 'boot.spec.js' },
     { name: 'visual', testMatch: 'visual.spec.js' },
     { name: 'replay', testMatch: 'replay.spec.js' },
   ],
   ```

   Playwright's default project (`testMatch: '**/*.spec.js'`) would run
   everything in one project; explicit projects make
   `npx playwright test --project visual` possible before `package.json`
   scripts exist.
3. `fullyParallel: true` and a worker count derived from the environment:
   `workers: process.env.PLAYWRIGHT_WORKERS ? Number(process.env.PLAYWRIGHT_WORKERS) : 3`.
   Keep the previous comment about CPU-heavy software WebGL; the env override is
   the escape hatch. Do **not** enable retries.
4. Set snapshot policy globally:
   - `snapshotPathTemplate: 'tests/visual/__screenshots__/{arg}{ext}'`
   - `updateSnapshots: 'none'`
   - Verify that with `updateSnapshots: 'none'` a missing reference fails the
     test (expected), so a normal run can never create or replace references.
5. `snapshotDir` is not needed; the template is enough. `ignoreSnapshots` must
   stay false.
6. Keep the boot fixture's browser-per-test behaviour working: project
   selection must not break the `page` fixture defined in `boot.spec.js`.

**Files**: `playwright.config.js` (edit).

**Validation**:

- `npx playwright test --project boot` runs exactly the three boot tests.
- `npx playwright test --project visual` runs only `visual.spec.js`.
- `npx playwright test --project replay` errors "no tests found" while WP03's
  spec is absent in this lane; that is acceptable and must not be "fixed" by
  adding a stub.

### Subtask T007 – Write the four scenes in `tests/e2e/visual.spec.js`

**Purpose**: Deterministic captures of the four named views (FR-001).

**Steps**:

1. Import `{ test, expect }` from `@playwright/test` and
   `{ openGame, step, input, errors }` from `./support/driver.js` (WP01). Use
   `test.describe('visual scenes')`.
2. For each scene, define one test with an explicit name used as the reference
   file name (`title`, `in-game`, `pause`, `settings`). Capture with
   `expect(page).toHaveScreenshot('<name>.png', { animations: 'disabled', ...tolerance })`.
3. Scene definitions (contracts/visual.md):

   - **title**: URL without `autostart`; step to a fixed frame (choose a frame
     after the intro has settled — measure and record it) with drawing off,
     then draw one frame and capture. The title screen with menu must be
     visible; assert `.menu` has a non-"none" `data-screen` before capture.
   - **in-game**: `autostart=1`; step to a fixed frame (e.g. 30–60 frames with
     `dt=1/60`) with drawing off, then draw one frame; assert
     `.menu`'s `data-screen === 'none'` and `__G.game.state === 'playing'`.
   - **pause**: from in-game, dispatch `Escape`, step enough frames for the
     pause panel to open (1 frame minimum), draw one frame; assert pause UI is
     visible (`.menu` screen/panel state) before capture.
   - **settings**: from pause, open Settings via the pause menu (click a stable
     text locator or dispatch the menu's own event), step 1 frame, draw one
     frame; assert the settings panel is open before capture.
4. Capture only one drawn frame per scene: `step(page, n, { render: false })`
   then `step(page, 1, { render: true })`. Never step a drawn frame repeatedly.
5. Use the driver's error collection: assert `errors(page).clean` (or the
   equivalent) is true before each capture so a scene never passes while the
   game logged errors.
6. Keep the spec free of hard-coded sleeps; timing comes from frame steps, not
   wall-clock waits. Any unavoidable DOM settle uses Playwright locators with
   `expect(...).toBeVisible()`.

**Files**: `tests/e2e/visual.spec.js` (new).

**Validation**: all four tests pass on the unchanged build; each test emits its
own screenshot name; no test writes references (normal run).

### Subtask T008 – Measure noise, set tolerance, exclude if unstable

**Purpose**: Set tolerances from evidence so real changes fail while rendering
noise does not (A4 disposition in research).

**Steps**:

1. Capture each scene 10 consecutive times on the unchanged build, with
   references already present. Use Playwright's diff output/attachments (or
   temporary strict settings) to read per-scene diff pixel ratios/counts.
   Record worst observed values per scene in the Activity Log.
2. Choose `threshold` and `maxDiffPixelRatio` from the worst observed value plus
   a small margin; target ≤ 0.5 % of pixels (`maxDiffPixelRatio: 0.005` or
   tighter if measurement allows). Keep `threshold` (per-pixel colour
   tolerance) small — state both numbers and the measured noise in the README
   (WP05 will paste your numbers; leave them in the Activity Log).
3. Re-run all scenes 10 times with the chosen values: 10/10 must pass
   (NFR-001).
4. If a scene differs beyond the target between identical runs, **remove it
   from the spec** and document: name, reason, measured diff. Do not widen the
   tolerance for that scene. Report the exclusion clearly for WP05's README.
5. If a region is time-driven (CSS transition, DOM animation, HUD timer), use
   `mask` only if unavoidable, keep the mask minimal, and log its rect and
   reason for the README (contracts/visual.md).

**Files**: `tests/e2e/visual.spec.js` (edit).

**Validation**: recorded table (scene → 10 diff ratios → chosen
threshold/maxDiffPixelRatio → pass count) in the Activity Log; 10/10 passes.

### Subtask T009 – Create initial references via the explicit update path

**Purpose**: References exist only because a human ran the dedicated refresh
mechanism (FR-004).

**Steps**:

1. Run the visual project in explicit update mode (before WP04's
   `test:refresh` script exists):
   `npx playwright test --project visual --update-snapshots`.
   Record the exact command in the Activity Log as the creation event.
2. Verify the four files landed at
   `tests/visual/__screenshots__/{title,in-game,pause,settings}.png` via the
   configured template, and that their total size is ≤ 5 MB (NFR-008).
3. Run the visual project normally afterwards: it must pass **without writing
   any file** (compare `git status --porcelain tests/visual` before/after).
4. Confirm that deleting one reference makes the normal run fail (not silently
   recreate). Restore it from the update-mode run.

**Files**: `tests/visual/__screenshots__/title.png`, `in-game.png`,
`pause.png`, `settings.png` (new).

**Validation**: references present, ≤ 5 MB; normal run writes nothing; missing
reference fails.

### Subtask T010 – Prove failure evidence with a deliberate scratch-dist change

**Purpose**: Evidence the screenshot test can fail (DIRECTIVE_041, FR-008
partial evidence).

**Steps**:

1. `cp -a dist /tmp/saltline-dist-good` (scratch copy outside the repo; `dist/`
   is gitignored, never committed).
2. Apply **one deliberate visual change** in `dist/` only — e.g. change one
   colour value in the built stylesheet referenced by `dist/index.html`, or one
   rendering setting in the built game script. Do not touch `public/` or `src/`.
3. Run the visual project **without** rebuilding (`npx playwright test --project visual`);
   confirm it fails, the failure names the affected scene(s), and
   `test-results/` contains actual, expected and diff images (FR-003).
4. Restore the good dist (`cp -a /tmp/saltline-dist-good/. dist/`), rerun the
   visual project, confirm pass.
5. Repeat once more (3/3 failures total) and record the scene, the change and
   the failure output in the Activity Log. Never commit scratch changes; confirm
   `git status` shows nothing under `dist/` or sources.

**Files**: none in repo (scratch copy only).

**Validation**: 3/3 failures naming the scene, 3 images in `test-results/`,
pass restored after undo.

### Subtask T011 – Measure the boot check with parallel workers

**Purpose**: NFR-004 (< 60 s) with unchanged boot rules (D5, FR-010).

**Steps**:

1. Baseline: record the current serial boot time (`npx playwright test --project boot`,
   ~80–88 s expected from the README).
2. Run with `fullyParallel: true` and the default 3 workers; measure total wall
   time from the Playwright reporter. Boot rules and the browser-per-test
   fixture must be unchanged.
3. If under 60 s with margin, keep 3; if not, try worker counts (via
   `PLAYWRIGHT_WORKERS`) and pick the count that fits with margin, documenting
   the trade-off for the owner's 64-core machine. Record baseline, chosen count
   and final time.
4. Confirm 3/3 boot tests pass and rule 8 still observes the real loop (the
   driver must not appear on boot pages).

**Files**: `playwright.config.js` (edit, if the worker count needs changing),
Activity Log evidence.

**Validation**: recorded baseline and final timing, 3/3 boot tests pass.

---

## Test Strategy

```bash
. ~/.nvm/nvm.sh && nvm use >/dev/null
npm run build
npx playwright test --project boot                  # 3 tests, timed <60 s
npx playwright test --project visual                # 4 scenes, 10/10
npx playwright test --project visual --update-snapshots   # explicit creation only
npm test                                            # fidelity hashes unchanged
```

Record every timing and diff measurement in the Activity Log. The full
`npm run check` gate is wired by WP04; do not edit `package.json`.

---

## Risks & Mitigations

- **Software-rendering noise between identical runs** → measure first
  (T008); exclude unrepeatable scenes rather than loosen tolerance.
- **Title scene timing** → step to a fixed frame with drawing off and assert
  the menu state before draw; never rely on wall-clock waits.
- **Snapshot template applied after references exist** → set it in T006 before
  creating references (T009).
- **Boot specs broken by projects/parallelism** → keep their fixture and
  rules untouched; measure, don't retry.
- **A scene passing while the game logs errors** → assert driver error
  collection clean before capture.
- **Mask hiding a real change** → masks minimal, justified, and listed for the
  README; prefer settling the frame instead.
- **`dist/` scratch change leaking** → backup/restore `/tmp/saltline-dist-good`,
  never edit sources, confirm `git status` clean afterwards.

---

## Definition of Done

- `playwright.config.js`: three projects, shared launch settings, snapshot
  template, `updateSnapshots: 'none'`, fullyParallel + env-overridable workers.
- Four scenes in `tests/e2e/visual.spec.js`; four reference PNGs, ≤ 5 MB,
  created only by the recorded update-mode command.
- Recorded noise measurements and final tolerance values; 10/10 passes.
- Boot check 3/3 passes, measured < 60 s with the chosen worker count.
- Deliberate scratch-dist change caught 3/3, evidence in `test-results/`,
  undone, sources untouched.
- `npm test` exits 0; fidelity hashes unchanged.
- Activity Log complete with commands, numbers and any exclusions/masks.

## Reviewer Guidance

- Verify the config's projects don't change boot rules or the boot fixture;
  `npx playwright test --project boot` must run exactly three tests.
- Verify `updateSnapshots: 'none'` and the snapshot template;
  normal runs must produce no file writes (check `git status`).
- Verify tolerance is justified by measured noise — not a default copied value;
  per-scene numbers must be in the Activity Log.
- Verify excluded scenes are documented and not silently skipped.
- Verify the deliberate change was made in `dist/` only and reverted; `git
  status` clean.
- Verify references ≤ 5 MB and the capture used exactly one drawn frame per
  scene.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T19:33:19Z – system – Prompt created.
- 2026-12-03T23:39:39Z – claude – shell_pid=15521 – T006/T007 config+scenes: projects boot/visual/replay; snapshotPathTemplate tests/visual/__screenshots__/{arg}{ext}; updateSnapshots none; fullyParallel true; workers default 3 (PLAYWRIGHT_WORKERS override); deviceScaleFactor 1. Locators: .menu[data-screen], .m-screen[data-s=title|paused], .panel.panel-open, .panel-b[data-pane=settings], paused section button[data-act=settings]. Title query deviation: shot=1 suppresses the title menu (game shows menu only when !shot && !autostart), so title uses q=test & dynres=0 (same preset/dynres as shot). Driver errors asserted clean before every capture. First screenshot after a drawn frame takes ~5565 ms under SwiftShader, so screenshot timeout set to 30000 ms.
- 2026-12-03T23:39:40Z – claude – shell_pid=15521 – T008 noise (strict threshold 0, 10 identical runs): in-game/pause/settings 0 differing pixels in 10/10; title 7-35 differing pixels in 6/10 runs, every pixel an 8-bit channel delta of exactly 1/255 in the fallback-font text area. Chosen: threshold 0.1 (pixelmatch delta ~0.004 filters the 1/255 jitter), maxDiffPixelRatio 0.0005 (461 of 921600 px, 0.05%); measured worst after threshold = 0 differing pixels; 10/10 runs with these values passed. Deliberate dist change still failed (title 10295 px, in-game 519 px).
- 2026-12-03T23:39:42Z – claude – shell_pid=15521 – T009 references: created by 'npx playwright test --project visual --update-snapshots'; four files title/in-game/pause/settings.png at tests/visual/__screenshots__/, total 4.0 MB <= 5 MB. Normal runs write nothing (sha256 stable across 10 runs; git status clean after commit). Deleting title.png makes a normal run fail 'A snapshot doesn't exist' and does not recreate it; restored from update-mode output.
- 2026-12-03T23:40:30Z – claude – shell_pid=15521 – T010 failure evidence (3/3): backed up dist to /tmp/saltline-dist-good; changed --signal #ffb347 to #ff2f00 in dist/assets CSS only (no rebuild, no source edits). All three iterations failed all four scenes with actual/expected/diff images under test-results/ (title 10295 px ratio 0.02, in-game 519 px, pause/settings similarly). Restored dist from backup; visual passed 4/4; git status shows no dist/source changes (dist is gitignored).
- 2026-12-03T23:40:31Z – claude – shell_pid=15521 – T011 boot timing: serial baseline (old config, 1 worker) 3/3 passed in 85 s wall (37.5 + 37.8 + 8.1). New config fullyParallel with 3 workers: 3/3 passed in 38.2 s Playwright / 39 s wall - under 60 s with margin. boot.spec.js and its browser-per-test fixture untouched; rules unchanged. --project replay reports 'No tests found' while WP03's spec is absent (expected). --project visual runs only visual.spec.js; npm test fidelity 10/10 passes.
- 2026-12-04T00:38:23Z – claude – Fix cycle 1: threshold from measured noise. Measured 1/255 channel jitter = pixelmatch delta 0.004-0.005; threshold now 0.02 (~4x margin, was 0.1 = 20-25x too loose). Per-scene caps: title maxDiffPixelRatio 0.0005 (461 px, measured 7-35 noisy px); in-game/pause/settings 0.00005 (46 px, measured 0 noisy px). NFR-001: unchanged build 10/10 consecutive passes (37.0-38.1 s per run). Deliberate subtle change in scratch dist (no rebuild, no source edits): --signal #ffb347 -> #f2a63a; all 4 scenes fail: title 10265 px (ratio 0.02), in-game 465 px, pause 19501 px (ratio 0.03), settings 20413 px (ratio 0.03). Undo: clean dist restored, 4/4 pass. Boot: 3/3 pass, 35.5 s (< 60 s). Fidelity: 10/10, hashes unchanged. References untouched (git status tests/visual clean) and total ~4.0 MB. playwright.config.js comment now cites measured ~38 s (was ~45 s).

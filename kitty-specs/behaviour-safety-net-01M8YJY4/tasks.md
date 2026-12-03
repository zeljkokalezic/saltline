# Tasks: Behaviour safety net for Saltline

**Mission**: `behaviour-safety-net-01M8YJY4` · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)
**Planning branch**: `feat/behaviour-safety-net` · **Merge target**: `feat/behaviour-safety-net`
**Generated**: 2026-12-03T19:33:19Z

Subtask rows below are reference rows. Completion is event-sourced: record it
with `spec-kitty agent tasks mark-status T001 --status done` (single or batch),
never by editing a markdown row.

The mission changes **no game or page bytes** (C-001, SALT-005). Everything
here is test-side, script-side, config-side or documentation. Existing fidelity
hashes must stay identical throughout.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Implement page-side frame driver in `tests/e2e/support/frame-driver.js`: trap `window.__G` and the `renderer` property, capture `setAnimationLoop`'s callback, expose `__driver.ready` (WP01) | WP01 | |
| T002 | Implement `__driver.step(n, { render })` with a temporary no-op for `__G.render.frame` when drawing is off, restored afterwards, and input sent only between steps (WP01) | WP01 | |
| T003 | Implement `__driver.snapshot()` returning the StateSnapshot from `__G.time/game/player/enemies/weapon/run`, numbers rounded to 1e-6, plus collected errors (WP01) | WP01 | |
| T004 | Implement node-side helpers `openGame`, `step`, `play`, `input`, `errors` in `tests/e2e/support/driver.js` per `contracts/frame-driver.md` (WP01) | WP01 | |
| T005 | Prove driver determinism with a scratch probe: 450 frames, 3/3 identical snapshots, boot readiness unaffected, fidelity hashes unchanged (WP01) | WP01 | |
| T006 | Extend `playwright.config.js`: projects `boot`/`visual`/`replay` sharing SwiftShader, `snapshotPathTemplate` to `tests/visual/__screenshots__/`, `updateSnapshots: 'none'`, `fullyParallel` and env-overridable workers (WP02) | WP02 | [P] |
| T007 | Write `tests/e2e/visual.spec.js`: title, in-game, pause, settings scenes at fixed frames with drawing off until the captured frame (WP02) | WP02 | |
| T008 | Measure per-scene noise across 10 identical runs; set `maxDiffPixelRatio`/`threshold` from the worst diff plus margin (target ≤ 0.5 %); exclude and document unrepeatable scenes (WP02) | WP02 | |
| T009 | Create initial reference PNGs only via an explicit update-mode run; verify a normal run passes them and the total is ≤ 5 MB (WP02) | WP02 | |
| T010 | Prove failure evidence: a deliberate change in a scratch copy of `dist/` makes the scene fail with actual, expected and diff images naming the scene (WP02) | WP02 | |
| T011 | Measure the boot check with parallel workers; record < 60 s and the chosen worker count (WP02) | WP02 | |
| T012 | Implement `tests/e2e/support/compare.js`: mismatch list `{path, expected, actual, rule}` for exact (1e-6 rounding), absolute/range tolerance, missing path and non-zero `errors` (WP03) | WP03 | |
| T013 | Unit-test `compare.js` in `tests/unit/compare.test.js`: exact pass/fail, abs and range tolerance, missing path, errors rule (WP03) | WP03 | |
| T014 | Author the movement-and-interaction replay script: idle, walk W/A/S/D, sprint, jump, crouch, mouse turn, walk to the nearest relay in `level.objectives` and hold E until it is cut; no firing, no unseeded randomness (WP03) | WP03 | |
| T015 | Author the firing replay script: aim and fire at enemies until at least one is hit, then reload; expectation within tolerances (WP03) | WP03 | |
| T016 | Write `tests/e2e/replay.spec.js`: play both replays through the driver, compare against JSON expectations, print every mismatch as `path: expected X, got Y (rule)`, and run refresh only when explicitly enabled by env (WP03) | WP03 | |
| T017 | Write `tests/replays/movement.json` and `firing.json` (inputs + expectations + `recordedWith`) via the explicit refresh path; verify 10/10 stability including 3 runs under load (WP03) | WP03 | |
| T018 | Update `package.json` scripts to `contracts/npm-scripts.md`: `lint`, `format`, `check:boot`, `check:visual`, `check:replay`, `check`, `test:refresh`, `hooks:install` (WP04) | WP04 | |
| T019 | Add `@biomejs/biome` 2.6.9 as an exact devDependency with `--ignore-scripts`; verify signature audit, install-script inventory, version, and lockfile (WP04) | WP04 | |
| T020 | Write `biome.json`: include `tests/`, `scripts/`, root config files; exclude game/page verbatim, governance and build output per research D6 (WP04) | WP04 | |
| T021 | Write `.githooks/pre-commit` (POSIX `sh`, executable) per `contracts/commit-hook.md`; exercise every branch: skip, missing-deps notice, lint failure, test failure, success (WP04) | WP04 | |
| T022 | Write `scripts/hooks-install.mjs` (`git config core.hooksPath .githooks`); verify it is idempotent and prints the active path (WP04) | WP04 | |
| T023 | One-time reformat of owned code with `npm run format`; then prove fidelity hashes unchanged (`npm test`) and `npm run lint` exits 0, with excluded paths untouched (WP04) | WP04 | |
| T024 | Measure the commit hook: < 10 s for a commit touching owned code, < 1 s for a Spec Kitty-only commit; sanity-check `npm run check` under 3 min (WP04) | WP04 | |
| T025 | Update `README.md`: new commands, how to read screenshot/replay failures, refresh workflow and review gate, recorded tolerances/masks, commit-hook install and emergency bypass (WP05) | WP05 | |
| T026 | Record reliability evidence: screenshots 10/10 consecutive passes; replays 10/10 including ≥ 3 runs under load (WP05) | WP05 | |
| T027 | Record change-detection evidence: ≥ 4 deliberate changes (2 visual, 2 gameplay) in a scratch copy of `dist/` only — each caught 3/3 and passing again after undo; never committed (WP05) | WP05 | |
| T028 | Record timing evidence from a clean build: boot check < 60 s, full check < 3 min; reconcile with SC-002 and NFR-004/NFR-005 (WP05) | WP05 | |
| T029 | Hand over the owner playtest checklist (or recorded waiver), re-check README consistency and run the full gate once more (WP05) | WP05 | |

## Phase 1 — Foundational

### WP01 — Deterministic frame driver

**Prompt**: [tasks/WP01-deterministic-frame-driver.md](./tasks/WP01-deterministic-frame-driver.md) · **Priority**: P1 · **Est. prompt size**: ~430 lines
**Goal**: A test-side driver that captures the game's animation-loop callback, steps frames from frame 1 with the game's own fixed `dt`, sends input between steps, captures one drawn frame when asked, and reads a rounded state snapshot — without touching the game.
**Independent test**: A scratch probe runs 450 frame-keyed frames 3/3 times with identical snapshots; the untouched build still reaches `__ready`; `npm test` fidelity hashes unchanged.

T001 Implement page-side frame driver trap and callback capture (`tests/e2e/support/frame-driver.js`) (WP01)
T002 Implement `step(n, { render })` and input-safe stepping (WP01)
T003 Implement `snapshot()` StateSnapshot builder with rounding and error collection (WP01)
T004 Implement node-side helpers `openGame`, `step`, `play`, `input`, `errors` (`tests/e2e/support/driver.js`) (WP01)
T005 Probe determinism, boot readiness and fidelity hashes (WP01)

**Dependencies**: none
**Risks**: `window.__G` exists before `renderer` (needs the property trap, research R3); drawing off must be restored; the driver must never touch boot pages.

## Phase 2 — Safety net tests (parallel)

### WP02 — Screenshot scenes and Playwright projects

**Prompt**: [tasks/WP02-screenshot-scenes.md](./tasks/WP02-screenshot-scenes.md) · **Priority**: P1 · **Est. prompt size**: ~520 lines
**Goal**: Four fixed scenes captured with a fixed seed and test quality, compared with reviewed reference images at a measured tolerance, refreshed only by an explicit command, and wired into Playwright projects — while the boot check's rules stay unchanged and get faster.
**Independent test**: `npx playwright test --project visual` passes on an unchanged build; a deliberate stylesheet or rendering change in a scratch `dist/` fails naming the scene and leaves actual/expected/diff images; boot check measured < 60 s.

T006 Extend `playwright.config.js` with projects, snapshot paths, no auto-refresh, parallel workers (WP02)
T007 Write the four scenes in `tests/e2e/visual.spec.js` (WP02)
T008 Measure noise and set tolerance or exclude a scene (WP02)
T009 Create initial references via the explicit update path; verify size ≤ 5 MB (WP02)
T010 Prove failure evidence with a deliberate scratch-dist change (WP02)
T011 Measure the boot check with parallel workers (WP02)

**Dependencies**: Depends on WP01 (driver)
**Parallel**: can run alongside WP03 (disjoint files: visual spec, references, config; replay owns compare/replay specs/data)
**Risks**: software-rendering noise; time-based HUD/CSS animations needing masks; the title scene needs no `autostart`; snapshot path template must be set before references are created.

### WP03 — Gameplay replays and comparison

**Prompt**: [tasks/WP03-gameplay-replays.md](./tasks/WP03-gameplay-replays.md) · **Priority**: P1 · **Est. prompt size**: ~560 lines
**Goal**: A movement-and-interaction replay compared exactly and a firing replay compared within tolerances, with expectations as reviewable JSON, mismatch reporting per value, unit-tested comparison, and explicit refresh.
**Independent test**: `npx playwright test tests/e2e/replay.spec.js` passes 10/10 on an unchanged build (3 under load); changing movement speed or enemy damage in a scratch `dist/` fails the matching replay with expected/actual values.

T012 Implement `compare.js` (exact/tolerance/missing/errors) (WP03)
T013 Unit-test `compare.js` (WP03)
T014 Author the movement-and-interaction replay script (WP03)
T015 Author the firing replay script (WP03)
T016 Write `tests/e2e/replay.spec.js` with mismatch output and gated refresh (WP03)
T017 Write replay JSON expectations and prove stability (WP03)

**Dependencies**: Depends on WP01 (driver)
**Parallel**: can run alongside WP02
**Risks**: unseeded `Math.random` (weapon/audio) must stay out of the movement replay (research R7); exact float compare needs 1e-6 rounding; reaching a relay depends on `level.objectives`; refresh must never run during a normal test run.

## Phase 3 — Check wiring and tooling

### WP04 — Full check wiring, Biome and commit hook

**Prompt**: [tasks/WP04-check-wiring-biome-hook.md](./tasks/WP04-check-wiring-biome-hook.md) · **Priority**: P2 · **Est. prompt size**: ~560 lines
**Goal**: One `npm run check` covering build, lint, unit tests, boot, screenshots and replays; Biome formatting/linting for owned code with the verbatim game excluded; a dependency-free pre-commit hook that runs the quick checks and skips Spec Kitty-only commits.
**Independent test**: `npm run check` exits 0; a badly formatted owned file is refused on commit with the problems listed; a Spec Kitty-only commit adds < 1 s; formatting leaves fidelity hashes unchanged.

T018 Update `package.json` scripts (WP04)
T019 Install and audit `@biomejs/biome` 2.6.9 (WP04)
T020 Write `biome.json` includes/excludes (WP04)
T021 Write and exercise `.githooks/pre-commit` (WP04)
T022 Write `scripts/hooks-install.mjs` (WP04)
T023 One-time reformat with fidelity and lint proof (WP04)
T024 Measure hook and full-check timings (WP04)

**Dependencies**: Depends on WP02, WP03 (their specs and data must exist to wire and time them); transitively on WP01
**Risks**: Biome touching `src/styles/ui.css`, `public/game/`, `index.html` would break fidelity; `core.hooksPath` applies to lane worktrees lacking `node_modules`; a repo-wide reformat could rewrite files owned by earlier WPs (they land before this WP — expected, not an ownership conflict).

## Phase 4 — Evidence and handoff

### WP05 — Evidence, README and handoff

**Prompt**: [tasks/WP05-evidence-readme-handoff.md](./tasks/WP05-evidence-readme-handoff.md) · **Priority**: P2 · **Est. prompt size**: ~450 lines
**Goal**: Recorded evidence that the safety net catches deliberate changes 3/3 and does not flake 10/10, final timing numbers, an accurate README, and the owner's playtest handoff — closing the mission without touching the game.
**Independent test**: Evidence table in the Activity Log meets NFR-001–NFR-006 and SC-001/SC-002; README lets a developer reproduce every command; `npm run check` exits 0 and fidelity hashes equal the capture.

T025 Update `README.md` (WP05)
T026 Record reliability evidence (WP05)
T027 Record change-detection evidence in scratch dist only (WP05)
T028 Record timing evidence from a clean build (WP05)
T029 Owner playtest handoff, README consistency and final gate (WP05)

**Dependencies**: Depends on WP01, WP02, WP03, WP04
**Risks**: deliberate changes leaking into committed files or `dist/`; evidence claimed without recorded runs; README drifting from the script contract.

## Dependency graph

```mermaid
flowchart LR
  WP01 --> WP02
  WP01 --> WP03
  WP02 --> WP04
  WP03 --> WP04
  WP01 --> WP05
  WP02 --> WP05
  WP03 --> WP05
  WP04 --> WP05
```

## MVP

WP01 + WP02 give the visual half of the safety net (look is guarded), and WP03
gives the gameplay half (play is guarded). WP04 makes one command verify both
and adds commit-time feedback; WP05 proves the net actually catches changes
before the three.js-from-npm mission starts. The mission does not close until
WP05's evidence and the owner's playtest (or recorded waiver) are in place
(C-006, SALT-002).

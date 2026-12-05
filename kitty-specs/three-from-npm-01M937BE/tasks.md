# Tasks: three.js from npm

**Mission**: `three-from-npm-01M937BE` · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)
**Planning branch**: `feat/three-from-npm` · **Merge target**: `feat/three-from-npm`
**Generated**: 2026-12-05T14:15:37Z

Subtask rows below are reference rows. Completion is event-sourced: record it with
`spec-kitty agent tasks mark-status T001 --status done` (single or batch). Never record it by editing a
markdown row.

Players must notice no difference (C-001, SALT-005). Until WP04 wires the generated module into the page,
**no work package changes what players receive**. WP01–WP03 add checks, tooling, an unused dependency and an
unused generated file. Two rules from `contracts/refresh-protocol.md` apply to every work package:

- `tests/replays/movement.json` never changes in this mission.
- No commit contains both a swap change and a refresh.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | `npm ci`, then the baseline `npm run check` on `main` at `6cc35fd` in a detached temporary worktree; record the result, the time and the commit (WP01) | WP01 | |
| T002 | Write `tests/e2e/stats.spec.js`: the in-game scene's `__G.render.stats()` `{calls, tris}` compared exactly with `tests/fixtures/render-stats.json`; `STATS_REFRESH=1` writes the fixture (WP01) | WP01 | |
| T003 | Add the `stats` project to `playwright.config.js` (WP01) | WP01 | |
| T004 | Record `tests/fixtures/render-stats.json` from the pre-swap build; prove 10/10 identical stats runs (WP01) | WP01 | |
| T005 | Full check green with the new project; full check still < 3 min (WP01) | WP01 | |
| T006 | `npm ci`; run Biome and record the exact warning inventory (rule, file, line) (WP02) | WP02 | [P] |
| T007 | Clear the `useOptionalChain` warnings by hand-reviewed edits (truthiness-preserving) (WP02) | WP02 | |
| T008 | Clear the unused catch binding in `tests/e2e/support/frame-driver.js` (WP02) | WP02 | |
| T009 | Make lint fail on warnings (`biome check --error-on-warnings`); prove it with a scratch warning that is never committed (WP02) | WP02 | |
| T010 | Add `three` exactly `0.180.0` to `dependencies` with install scripts disabled; verify the supply-chain record and that the build output is unchanged (WP02) | WP02 | |
| T011 | Generator skeleton: CLI options, capture read via `extract-capture.mjs`, `parseAst`, shape check, helper and namespace detection (WP03) | WP03 | |
| T012 | Library-region and add-on detection, structural and fail-closed (WP03) | WP03 | |
| T013 | Scope resolver and reference classification: `THREE.<Name>`, `lt` → `THREE`, add-on → `mergeGeometries`; anything else fails (WP03) | WP03 | |
| T014 | Splice, header, imports, self-checks (module parse, no leftover references, no library markers) and `--check` mode (WP03) | WP03 | |
| T015 | Generate and commit `src/game/saltline.js`; record the counts (89 exports, 797 references, 20 namespace reads, 5 add-on calls) (WP03) | WP03 | |
| T016 | `tests/unit/derive-game-module.test.js`: regeneration byte equality, rename table against installed `three` exports, fail-closed synthetic inputs (WP03) | WP03 | |
| T017 | `index.html` loads `./src/game/saltline.js` as a module; remove `public/game/saltline.js` (WP04) | WP04 | |
| T018 | Update `tests/unit/fidelity.test.js`: retire the game-script byte checks (source and `dist/`), expect the module script tag, keep the CSS checks (WP04) | WP04 | [P] |
| T019 | Write `tests/unit/build-output.test.js`: one three.js copy, no `dist/game/saltline.js`, size ≤ 1,531,183 bytes, exact `three` pin (WP04) | WP04 | [P] |
| T020 | Point the boot test's failure injection at the bundled module asset (WP04) | WP04 | [P] |
| T021 | Full check green **unrefreshed** (movement replay exact, screenshots, firing replay, stats); dev server boots; stop and ask on any difference (WP04) | WP04 | |
| T022 | Owner playtest handoff (quickstart §5) and record the owner's report or waiver (WP04) | WP04 | |
| T023 | Stability evidence: visual, replay and stats projects 10/10 consecutive passes (WP05) | WP05 | |
| T024 | Timing evidence: full check < 3 min, boot check < 60 s; built JS size against the NFR-004 budget (WP05) | WP05 | |
| T025 | Benchmark handoff to the owner (`npm run bench`) and record the verdict, median and p99 (WP05) | WP05 | |
| T026 | Refresh audit: `movement.json` unchanged, no refresh in swap commits, every refresh with inspection and verbatim sign-off (WP05) | WP05 | |
| T027 | README: install (`three`), build and dev (module script), the generated module and how to regenerate it (WP05) | WP05 | |
| T028 | README: replaced fidelity check, stats check, lint rule, refresh rules; decision note on three.js from npm (WP05) | WP05 | |
| T029 | README consistency pass and final full gate (WP05) | WP05 | |
| T030 | Add the mouse-events note to `kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md` (WP06) | WP06 | [P] |
| T031 | Add the mouse-events note to `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md` (WP06) | WP06 | [P] |
| T032 | Commit both notes on `feat/three-from-npm` (planning branch), never on a lane (WP06) | WP06 | |

## Phase 1: Groundwork before the swap

### WP01: Baseline and render-stats fixture

**Prompt**: [tasks/WP01-baseline-render-stats.md](./tasks/WP01-baseline-render-stats.md) · **Priority**: P1 · **Est. prompt size**: ~330 lines
**Goal**: Prove `main` passes the full check on this machine (RISK-5). Record the draw-call and triangle
baseline of the fixed in-game scene from the pre-swap build, so the swap can be compared with it exactly
(NFR-003).
**Independent test**: A recorded green baseline run exists for `6cc35fd`. `npx playwright test --project stats`
passes 10/10 against the committed fixture, and the full check is green.

T001 Baseline `npm ci` + `npm run check` on `6cc35fd` (detached worktree), recorded (WP01)
T002 `tests/e2e/stats.spec.js` with exact compare and `STATS_REFRESH=1` record mode (WP01)
T003 `stats` project in `playwright.config.js` (WP01)
T004 Record the fixture from the pre-swap build; 10/10 stability (WP01)
T005 Full check green with stats; timing still < 3 min (WP01)

**Dependencies**: none.
**Parallel**: can run alongside WP02 and WP06 (different files).
**Risks**: the fixture must come from the pre-swap build. Render stats are read only on a rendered frame
(`step(page, 1, { render: true })`).

### WP02: Strict lint and the three.js dependency

**Prompt**: [tasks/WP02-strict-lint-three-dependency.md](./tasks/WP02-strict-lint-three-dependency.md) · **Priority**: P2 · **Est. prompt size**: ~320 lines
**Goal**: Zero lint warnings, with lint failing on any new warning (RISK-4). Add `three@0.180.0` as an exact
runtime dependency with its supply-chain check recorded (NFR-006). Nothing imports it yet, so the shipped game
is unchanged.
**Independent test**: `npm run lint` reports 0 warnings and exits 0. A scratch warning makes it exit non-zero.
`npm ls three` shows `three@0.180.0`. `dist/` content is unchanged apart from Vite's own build metadata, and
the full check is green.

T006 Install and inventory the Biome warnings (WP02)
T007 Clear the `useOptionalChain` warnings (WP02)
T008 Clear the unused catch binding (WP02)
T009 `--error-on-warnings` in the `lint` script, proven by a scratch warning (WP02)
T010 Add `three` 0.180.0 exactly; supply-chain verification; build unchanged (WP02)

**Dependencies**: none.
**Parallel**: with WP01 and WP06.
**Risks**: Biome marks the `useOptionalChain` fixes unsafe, so each edit is checked for falsy non-nullish left
sides. `package.json` and the lockfile are owned here, so no other work package edits them.

### WP03: Game module generator

**Prompt**: [tasks/WP03-game-module-generator.md](./tasks/WP03-game-module-generator.md) · **Priority**: P1 · **Est. prompt size**: ~520 lines
**Goal**: Write `scripts/derive-game-module.mjs`, which derives `src/game/saltline.js` from the capture
(`contracts/game-module.md`): three.js and the add-on removed, `THREE.*` names, everything else byte-identical,
and fail-closed on anything unexpected (FR-011). Generate and commit the module, and add the regeneration and
invariant tests.
**Independent test**: `node scripts/derive-game-module.mjs --check` exits 0, and
`npx vitest run tests/unit/derive-game-module.test.js` passes, including the fail-closed cases.

T011 Generator skeleton, CLI, capture read, parse, shape/helper/namespace detection (WP03)
T012 Library-region and add-on detection (WP03)
T013 Scope resolver and reference classification (WP03)
T014 Splice, header, imports, self-checks, `--check` (WP03)
T015 Generate and commit the module; record the counts (WP03)
T016 Unit tests: regeneration, rename table, fail-closed inputs (WP03)

**Dependencies**: WP02 (the test reads `three`'s export list from the installed package).
**Risks**: any fail-closed trigger on the real capture is a **stop-and-ask** event (FR-011). Do not work around
it. The module stays unused until WP04.

## Phase 2: The swap

### WP04: Wire the swap and prove it

**Prompt**: [tasks/WP04-wire-the-swap.md](./tasks/WP04-wire-the-swap.md) · **Priority**: P1 · **Est. prompt size**: ~450 lines
**Goal**: The page loads the generated module, Vite bundles it with npm `three`, and the embedded copy is
gone. The tests follow the new shape. The full check passes **without any refresh**, and the owner playtests.
**Independent test**: `npm run check` exits 0, and `git diff main -- tests/replays tests/visual tests/fixtures/render-stats.json`
is empty except for the fixture WP01 added. `dist/` holds one three.js copy and no `game/saltline.js`. The owner
reports no difference.

T017 Module script in `index.html`; remove `public/game/saltline.js` (WP04)
T018 Update `fidelity.test.js` (WP04)
T019 `build-output.test.js` (WP04)
T020 Boot test failure injection on the bundled asset (WP04)
T021 Full check unrefreshed and dev smoke check; stop and ask on any difference (WP04)
T022 Owner playtest handoff and record (WP04)

**Dependencies**: WP01 (stats fixture), WP02, WP03.
**Risks**: a failing screenshot or replay tempts a refresh. Follow `contracts/refresh-protocol.md`: stop,
inspect, owner sign-off, and a separate commit. Never refresh the movement replay.

## Phase 3: Evidence and docs

### WP05: Evidence, benchmark and README

**Prompt**: [tasks/WP05-evidence-benchmark-readme.md](./tasks/WP05-evidence-benchmark-readme.md) · **Priority**: P2 · **Est. prompt size**: ~420 lines
**Goal**: Record stability, timing, size and benchmark evidence for the swapped build, and audit the refresh
rules. Bring the README up to date (SALT-007), including a short decision note.
**Independent test**: The Activity Log holds 10/10 passes, the timings, the size and the owner's bench verdict
`PASS`. The refresh audit commands come back clean. The README matches the shipped commands.

T023 Stability 10/10 (WP05)
T024 Timing and size (WP05)
T025 Benchmark handoff and record (WP05)
T026 Refresh audit (WP05)
T027 README install, build, dev and regeneration (WP05)
T028 README checks, lint and refresh rules; decision note (WP05)
T029 README consistency and final full gate (WP05)

**Dependencies**: WP04.
**Risks**: the benchmark needs the owner's GPU, so the agent hands off and waits.

### WP06: Frame-driver mouse note (planning branch)

**Prompt**: [tasks/WP06-frame-driver-mouse-note.md](./tasks/WP06-frame-driver-mouse-note.md) · **Priority**: P3 · **Est. prompt size**: ~170 lines
**Goal**: Close DRIFT-1. The previous mission's data model and frame-driver contract say that synthetic mouse
events have no effect under the frame driver, and why (FR-014).
**Independent test**: Both files contain the note, and it is consistent with the README "Replays" section. The
commit is on `feat/three-from-npm` and touches only those two files.

T030 Note in `data-model.md` (WP06)
T031 Note in `contracts/frame-driver.md` (WP06)
T032 Commit on the planning branch (WP06)

**Dependencies**: none.
**Risks**: these are `kitty-specs/` files and must never be committed on a lane branch. The WP is deliberately
small because of that constraint.

## Dependency graph

```mermaid
flowchart LR
  WP01[WP01 baseline + stats] --> WP04
  WP02[WP02 lint + three dep] --> WP03[WP03 generator] --> WP04[WP04 wire the swap] --> WP05[WP05 evidence + README]
  WP06[WP06 mouse note]
```

**MVP**: WP01 → WP02 → WP03 → WP04 delivers the swap. WP05 and WP06 complete the mission's evidence and docs.

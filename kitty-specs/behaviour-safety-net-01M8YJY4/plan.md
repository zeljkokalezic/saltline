# Implementation Plan: Behaviour safety net for Saltline

**Branch**: `feat/behaviour-safety-net` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `kitty-specs/behaviour-safety-net-01M8YJY4/spec.md`

## Summary

Add tests that fail when Saltline looks or plays differently, without touching
the game. A small test-side **frame driver** captures the game's animation
loop and steps it frame by frame from frame 1 with a fixed time step, fixed
seed and fixed quality. **Replays** use it with drawing off (fast and exact);
**screenshot scenes** use it with drawing on only for the captured frame. The
boot check runs its tests in parallel to get well under its budget. Biome
formats and lints the project's own code. There is no commit hook: commits stay
fast, and the README suggests running the comparison checks after committing.

```mermaid
flowchart TB
  subgraph page["Browser page (game file untouched)"]
    D["Frame driver (init script)<br/>captures renderer.setAnimationLoop"]
    L["Game loop callback<br/>input → game → player/weapon/enemies → … → render"]
    D -->|"step(n), render on/off"| L
  end
  R["Replay specs<br/>scripted input by frame"] --> D
  V["Screenshot specs<br/>step to scene, draw one frame"] --> D
  R --> S["State snapshot → compare with expected JSON"]
  V --> I["Image → compare with reference PNG (tolerance)"]
  B["Boot check (unchanged rules, real-time loop)"]
```

## Planning Decisions (confirmed)

| Decision | Choice | Record |
|---|---|---|
| Replay comparison | Movement/interaction replay exact; firing replay within tolerances | DM-01M8YJZ4NMPB67FVNV55BJN3KW |
| Screenshot strictness | Small tolerance; references refreshed only by explicit command | DM-01M8YMKHQY4RDZR4TN76C8MB09 |
| Automation | Local commands only: no CI, no commit hook; checks suggested after committing (amended 2026-12-04) | DM-01M8YMM2X8CZTJJPJ7XTQKCPHW |
| Frame driving | Test-driven frame stepping from frame 1, fixed dt; drawing off for replays, on for screenshot frames | DM-01M8YNHNMXR0M9RQ7B915Y4HJ1 |
| Formatter/linter | Biome | DM-01M8YNPAZ421JXKNC9ETZQA089 |

## Technical Context

**Language/Version**: JavaScript (ES2022 modules for tests, scripts and config; the game script stays a classic script and is not edited). Node.js 26 (Active LTS) via nvm, `.nvmrc`.
**Primary Dependencies**: Existing dev deps `vite` 8.3.8, `vitest` 5.1.2, `@playwright/test` 1.65.1 (Chromium rev 1255, SwiftShader). New: `@biomejs/biome` 2.6.9 (exact pin; newest release ≥ 7 days old). Image comparison uses Playwright's built-in `toHaveScreenshot` (no new package). No commit hook and no hook-manager package.
**Storage**: Files only: reference PNGs under `tests/visual/__screenshots__/`, replay scripts and expectations as JSON under `tests/replays/`.
**Testing**: Playwright specs for screenshots and replays on the production build, sharing the frame driver; existing Vitest fidelity tests and Playwright boot check stay; deliberate-change evidence runs against a scratch copy of `dist/` only.
**Target Platform**: Linux, headless Chromium (default headless shell) with `--use-angle=swiftshader --enable-unsafe-swiftshader`, 1280×720, DPR 1, Google Fonts blocked — identical to the boot check.
**Project Type**: single (static front-end project, no backend)
**Performance Goals**: Boot check < 60 s (NFR-004); full `npm run check` < 3 min (NFR-005); the suggested post-commit comparison run < 3 min (NFR-006). Commits run no checks. Measured basis: driver steps 450 frames in ~1.5 s with drawing off.
**Constraints**: Game script and page byte-identical (C-001, fidelity hashes unchanged); tests use only what the game exposes — URL settings, `window.__G`, hooks, DOM input events (C-002); exact compare for the movement replay (C-003); no CI and no commit hook (C-004); ≤ 3 new dev deps, 0 runtime (NFR-007); references ≤ 5 MB (NFR-008); `src/styles/ui.css`, `public/game/`, `index.html`, `kitty-specs/`, `.kittify/`, lockfile excluded from Biome.
**Scale/Scope**: 4 screenshot scenes, 2 replays, ~6 new test/support files, 1 config file, edits to `playwright.config.js`, `package.json`, README. No hook script.

## Charter Check

| Rule | Status | How |
|---|---|---|
| SALT-001 boot/playable | Pass | Boot check rules unchanged; new tests add to `npm run check`; check must pass before handoff. |
| SALT-002 owner playtest | Pass | Game unchanged; mission closes on playtest or waiver (C-006). |
| SALT-003 frame rate | Pass (n/a) | No render-path change; `npm run bench` untouched. |
| SALT-004 look & feel | Pass | Screenshot tests directly guard it from now on. |
| SALT-005 behaviour-preserving | Pass | No game or page edits; fidelity hashes unchanged (C-001). |
| SALT-006 minimal deps | Pass | One new dev dep (Biome) with reason and supply-chain check; no hook dependency. |
| SALT-007 README current | Pass | README section for the new tests, refresh and suggested post-commit run (FR-013). |
| SALT-008 gate exceptions | Pass | Commits run no checks (no hook); checks are a suggested post-commit step and the full check remains the gate. |
| SALT-009 lane topology | Pass | Mission created on `feat/behaviour-safety-net` with `--topology lanes`. |
| DIRECTIVE_041 tests prove behaviour | Pass | Each new test must fail on a deliberate change (FR-008, NFR-003). |
| DIRECTIVE_051 supply chain | Pass | Biome: official `biomejs/biome` repo, exact pin, ≥ 7 days old, `--ignore-scripts`, `npm audit signatures` (research.md). |

No violations; no complexity exceptions.

## Project Structure

### Documentation (this mission)

```
kitty-specs/behaviour-safety-net-01M8YJY4/
├── spec.md
├── plan.md               # this file
├── research.md           # probes, decisions, supply chain, challenges
├── data-model.md         # replay script, snapshot, expectation, scene
├── quickstart.md
├── contracts/
│   ├── frame-driver.md   # page-side driver API and guarantees
│   ├── replay-format.md  # replay JSON and comparison rules
│   ├── visual.md         # scenes, tolerance, refresh
│   ├── post-commit-check.md  # suggested checks after commit (no hook)
│   └── npm-scripts.md    # updated script contract
├── decisions/
├── checklists/
└── tasks/                # /spec-kitty.tasks
```

### Source Code (repository root)

```
tests/
├── e2e/
│   ├── boot-check.js          # existing, unchanged rules
│   ├── boot.spec.js           # existing
│   ├── visual.spec.js         # NEW screenshot scenes
│   ├── replay.spec.js         # NEW replays
│   └── support/
│       ├── frame-driver.js    # NEW init script (page side)
│       ├── driver.js          # NEW node-side helpers: open, step, input, snapshot
│       └── compare.js         # NEW expectation comparison (exact / tolerance)
├── replays/
│   ├── movement.json          # NEW script + exact expectation
│   └── firing.json            # NEW script + tolerance expectation
├── visual/__screenshots__/    # NEW reference PNGs
├── unit/
│   ├── fidelity.test.js       # existing
│   └── compare.test.js        # NEW unit tests for compare.js
└── fixtures/                  # existing
biome.json                     # NEW (no hook files)
playwright.config.js           # EDIT: workers, projects, snapshot paths
package.json                   # EDIT: biome devDep, scripts
README.md                      # EDIT
```

**Structure Decision**: Keep the single static project; new tests sit beside the boot check under `tests/e2e/`, sharing one Playwright config and the same preview servers.

## Complexity Tracking

None.

## Implementation Concern Map

> Implementation concerns are NOT work packages. `/spec-kitty.tasks` translates
> these into executable WPs.

### IC-01 — Frame driver

- **Purpose**: A page-side init script plus node-side helpers that capture the game loop, step frames deterministically from frame 1, send input by frame, toggle drawing, and read a state snapshot — the shared base for replays and screenshots.
- **Relevant requirements**: FR-001, FR-005, FR-006, C-002, NFR-001, NFR-002
- **Affected surfaces**: `tests/e2e/support/frame-driver.js`, `tests/e2e/support/driver.js`
- **Sequencing/depends-on**: none
- **Risks**: `window.__G` is assigned before `renderer` exists — the driver must trap the `renderer` property, then wrap `setAnimationLoop` (probe-verified). Boot progress must not depend on the captured loop (verified: `__harness.cb` appears before any frame). Drawing off must be restored for screenshot frames. Input must be sent between steps, never during.

### IC-02 — Screenshot scenes

- **Purpose**: Capture title, in-game, pause and settings scenes at fixed frames and compare with reference PNGs within a measured tolerance; references change only via the refresh command.
- **Relevant requirements**: FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-003, NFR-008
- **Affected surfaces**: `tests/e2e/visual.spec.js`, `tests/visual/__screenshots__/`
- **Sequencing/depends-on**: IC-01
- **Risks**: Software rendering may differ between repeated captures (measure first; exclude unrepeatable scenes rather than loosen). Title scene needs a no-autostart page. HUD or DOM animations driven by real time (CSS transitions, `setTimeout`) must be settled or masked; document any mask.

### IC-03 — Gameplay replays

- **Purpose**: A movement-and-interaction replay compared exactly and a firing replay compared within tolerances, with expected values stored as JSON and refreshed only on request.
- **Relevant requirements**: FR-005, FR-006, FR-007, C-003, NFR-002, NFR-003
- **Affected surfaces**: `tests/e2e/replay.spec.js`, `tests/e2e/support/compare.js`, `tests/replays/*.json`, `tests/unit/compare.test.js`
- **Sequencing/depends-on**: IC-01
- **Risks**: The movement replay must avoid anything using unseeded `Math.random` (weapon, audio); confirm by 10 identical runs. Exact float compare can shift with a Chromium/V8 upgrade — rounding to 1e-6 plus explicit, reviewed refresh. Interaction (hold E on a relay) depends on reaching the relay; script paths from `level.objectives` positions.

### IC-04 — Check wiring and speed

- **Purpose**: Run the boot check's tests in parallel, add the new specs and the refresh command to the script contract, and keep the boot check < 60 s and the full check < 3 min.
- **Relevant requirements**: FR-009, FR-010, NFR-004, NFR-005
- **Affected surfaces**: `playwright.config.js`, `package.json` (scripts)
- **Sequencing/depends-on**: IC-02, IC-03 (to wire and time them)
- **Risks**: Parallel software-WebGL tests compete for CPU; choose worker count by measurement. Boot rule 8 observes the real-time loop — the frame driver must never be installed on boot-check pages. `package.json` and `playwright.config.js` have a single owner to avoid conflicts.

### IC-05 — Formatting, linting and post-commit suggestion

- **Purpose**: Biome for owned code with the verbatim and Spec Kitty files excluded. No commit hook (owner amendment 2026-12-04): commits run nothing, and the README suggests running the comparison checks after committing.
- **Relevant requirements**: FR-011, FR-012, NFR-006, NFR-007
- **Affected surfaces**: `biome.json`, `package.json` (devDependency + lockfile), existing owned code (one-time formatting)
- **Sequencing/depends-on**: none for the tool; the one-time reformat of existing files should land after IC-01–IC-04 or exclude their files to avoid conflicts
- **Risks**: Biome must never touch `src/styles/ui.css` or `public/game/` (fidelity hashes) — enforced in config and verified by `npm test` after formatting. Without a hook, none of the checks run on commit: the README must state the suggested post-commit run plainly so a green commit is not mistaken for a green check.

### IC-06 — Evidence and documentation

- **Purpose**: Prove each new test catches a deliberate change (scratch copy only), record reliability and timing numbers, and update the README.
- **Relevant requirements**: FR-008, FR-013, NFR-001–NFR-006, SC-001–SC-004
- **Affected surfaces**: `README.md`; evidence in WP activity logs
- **Sequencing/depends-on**: IC-01–IC-05
- **Risks**: Deliberate changes must be made in a scratch copy of `dist/` (or a scratch build), never committed.

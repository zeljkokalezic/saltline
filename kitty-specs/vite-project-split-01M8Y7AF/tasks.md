# Tasks: Split Saltline into a Vite project

**Mission**: `vite-project-split-01M8Y7AF` · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)
**Planning branch**: `feat/vite-project-split` · **Merge target**: `feat/vite-project-split`
**Generated**: 2026-12-03T15:22:11Z

Subtask rows below are reference rows. Completion is event-sourced: record it
with `spec-kitty agent tasks mark-status T001 --status done`.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Install nvm (tagged release) and Node Active LTS; write `.nvmrc` | WP01 | |
| T002 | Select dev-dependency versions under the supply-chain policy; write `package.json` with exact pins and the full script contract | WP01 | |
| T003 | Install with lifecycle scripts disabled; commit lockfile; audit signatures and install scripts | WP01 | |
| T004 | Install Playwright Chromium; probe headless WebGL/WebGL2 under SwiftShader | WP01 | |
| T005 | Write `vite.config.js`, `vitest.config.js`; extend `.gitignore` | WP01 | [P] |
| T006 | Write `scripts/extract-capture.mjs` (parts, full page, hashes) | WP02 | |
| T007 | Generate `src/styles/ui.css`, `public/game/saltline.js`, `tests/fixtures/capture-hashes.json` from `c27501f` | WP02 | |
| T008 | Write the new `index.html` shell (banner and artifact meta removed, title in head) | WP02 | |
| T009 | Write `tests/unit/fidelity.test.js` (source + dist hashes, script position) | WP02 | |
| T010 | Build and verify dev, build and preview by hand-run headless probe | WP02 | |
| T011 | Write `playwright.config.js` (SwiftShader, two preview servers, timeouts) | WP03 | |
| T012 | Write `tests/e2e/boot-check.js` (`checkBoot` verdict per contract) | WP03 | |
| T013 | Write `tests/e2e/boot.spec.js` (root, `/saltline/`, negative test) | WP03 | |
| T014 | Reliability and timing runs (10/10 pass, 3/3 negative fail, < 90 s) | WP03 | |
| T015 | Run the full `npm run check` gate end to end | WP03 | |
| T016 | Bench harness: servers for capture and build, headed Chromium launch | WP04 | [P] |
| T017 | Bench run loop: alternate targets, readyMs, 35 s wait, overlay parse | WP04 | |
| T018 | Bench report, validity checks, verdict and exit codes | WP04 | |
| T019 | `--smoke` mode to verify the harness without a GPU | WP04 | |
| T020 | Extract controls and URL settings from the game script | WP05 | |
| T021 | Rewrite `README.md` for the Vite project | WP05 | |
| T022 | Final gate run, size check (NFR-006) and owner playtest checklist | WP05 | |

## Phase 1 — Setup

### WP01 — Toolchain and project scaffold

**Prompt**: [tasks/WP01-toolchain-and-scaffold.md](./tasks/WP01-toolchain-and-scaffold.md) · **Priority**: P1 · **Est. prompt size**: ~300 lines
**Goal**: Node via nvm plus a pinned, safely installed Vite/Vitest/Playwright project skeleton with the full npm script contract.
**Independent test**: `node --version` matches `.nvmrc`; `npx vite --version`, `npx vitest --version`, `npx playwright --version` succeed; WebGL probe result recorded.

T001 Install nvm (tagged release) and Node Active LTS; write `.nvmrc` (WP01)
T002 Select dev-dependency versions; write `package.json` with exact pins and script contract (WP01)
T003 Install with `--ignore-scripts`; commit lockfile; audit (WP01)
T004 Install Playwright Chromium; probe headless WebGL (WP01)
T005 Write `vite.config.js`, `vitest.config.js`; extend `.gitignore` (WP01)

**Dependencies**: none
**Risks**: nvm edits the shell profile; WebGL may be unavailable headless (record, do not paper over).

## Phase 2 — Foundational

### WP02 — Page split with byte fidelity

**Prompt**: [tasks/WP02-page-split-with-fidelity.md](./tasks/WP02-page-split-with-fidelity.md) · **Priority**: P1 · **Est. prompt size**: ~340 lines
**Goal**: The page is split into shell, stylesheet and verbatim game script, mechanically extracted from `c27501f`, with a Vitest fidelity test.
**Independent test**: `npm run build && npm test` pass; `dist/game/saltline.js` hash equals the capture; game boots in `npm run dev`.

T006 Write `scripts/extract-capture.mjs` (WP02)
T007 Generate `src/styles/ui.css`, `public/game/saltline.js`, hash fixture (WP02)
T008 Write the new `index.html` shell (WP02)
T009 Write `tests/unit/fidelity.test.js` (WP02)
T010 Build and verify dev/build/preview (WP02)

**Dependencies**: Depends on WP01
**Risks**: hand-copying instead of scripted extraction; script tag turned into a module; Vite transforming CSS.

## Phase 3 — Verification tooling (parallel)

### WP03 — Automated boot check

**Prompt**: [tasks/WP03-automated-boot-check.md](./tasks/WP03-automated-boot-check.md) · **Priority**: P1 · **Est. prompt size**: ~330 lines
**Goal**: `npm run check:boot` proves the built game boots, enters play and keeps running with zero errors, from `/` and `/saltline/`, and fails on a broken script.
**Independent test**: `npm run check` exits 0; negative test proves FAIL detection; reliability numbers recorded.

T011 Write `playwright.config.js` (WP03)
T012 Write `tests/e2e/boot-check.js` (WP03)
T013 Write `tests/e2e/boot.spec.js` (WP03)
T014 Reliability and timing runs (WP03)
T015 Full `npm run check` gate (WP03)

**Dependencies**: Depends on WP02
**Parallel**: can run alongside WP04 (disjoint files)
**Risks**: SwiftShader limits; flaky timing; over-broad console-error filtering.

### WP04 — Benchmark comparison

**Prompt**: [tasks/WP04-benchmark-comparison.md](./tasks/WP04-benchmark-comparison.md) · **Priority**: P2 · **Est. prompt size**: ~280 lines
**Goal**: `npm run bench` compares `?bench` frame times and time-to-ready between the `c27501f` capture and the build on the owner's GPU.
**Independent test**: `node scripts/bench-compare.mjs --smoke` completes headless and prints a well-formed report marked SMOKE.

T016 Bench harness: servers and headed launch (WP04)
T017 Bench run loop and overlay parsing (WP04)
T018 Report, validity checks, verdict, exit codes (WP04)
T019 `--smoke` mode (WP04)

**Dependencies**: Depends on WP02
**Parallel**: can run alongside WP03
**Risks**: mismatched conditions between targets; reading the overlay before a full loop.

## Phase 4 — Polish and handoff

### WP05 — README and owner handoff

**Prompt**: [tasks/WP05-readme-and-handoff.md](./tasks/WP05-readme-and-handoff.md) · **Priority**: P2 · **Est. prompt size**: ~230 lines
**Goal**: README documents install, run, build, test, check, bench, controls and URL settings accurately; final gate run; owner playtest checklist handed over.
**Independent test**: A fresh reader can go from clone to playing in ≤ 3 commands following the README; `npm run check` passes.

T020 Extract controls and URL settings from the game script (WP05)
T021 Rewrite `README.md` (WP05)
T022 Final gate run, size check, playtest checklist (WP05)

**Dependencies**: Depends on WP03, WP04
**Risks**: documenting controls from memory instead of from the script.

## Dependency graph

```mermaid
flowchart LR
  WP01 --> WP02
  WP02 --> WP03
  WP02 --> WP04
  WP03 --> WP05
  WP04 --> WP05
```

## MVP

WP01 + WP02 give a working Vite project that plays identically; WP03 adds the
charter's mandatory boot gate and should land before any gameplay work.

# Implementation Plan: Split Saltline into a Vite project

**Branch**: `feat/vite-project-split` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `kitty-specs/vite-project-split-01M8Y7AF/spec.md`

## Summary

Turn the captured single-file `index.html` (commit `c27501f`) into a Vite
project without changing what players see or feel. The page is split into a
small HTML shell, the `game/ui.css` stylesheet (byte-identical) and the
minified game script (three.js r180 + game code, byte-identical). The script
is served verbatim as a classic script from Vite's `public/` folder so it is
never transformed and keeps its original execution timing. A Vitest fidelity
test proves the split is byte-exact, a Playwright boot check proves the built
game boots and runs (and fails on a broken build), and a benchmark script lets
the owner compare frame times against the original on their own GPU. The
artifact "Version 8" banner is removed.

## Planning Decisions (confirmed)

| Decision | Answer | Record |
|----------|--------|--------|
| Mission scope | Restructure as-is; three.js separation and de-minification are later missions | DM-01M8Y7BF3EE41Z58GYG86MB6MF |
| Artifact version banner | Drop it | DM-01M8Y7F3W2PFYR499KGN1SD1XP |
| Node.js provisioning | nvm (per-user), current Node Active LTS, pinned in `.nvmrc` | DM-01M8Y7MX44TZKDBE9WBQ7YFHXN |
| Engineering alignment | Confirmed by owner 2026-12-03 (see design decisions D1–D8 in research.md) | chat |

## Technical Context

**Language/Version**: JavaScript (ES2022, ES modules for tooling and tests; the game script stays a classic non-module script), HTML5, CSS3. Node.js current Active LTS via nvm, pinned in `.nvmrc`.
**Primary Dependencies**: Dev-only: `vite` (dev server + bundler), `vitest` (unit tests), `@playwright/test` (boot check + bench driver). All pinned to exact versions with a committed `package-lock.json`. No runtime dependencies; three.js r180 remains embedded in the game script.
**Storage**: N/A (the game's own `localStorage` settings are untouched; same-origin storage carries over).
**Testing**: Vitest fidelity test (SHA-256 of CSS and game script vs. the `c27501f` capture, source and build output); Playwright boot check on the production build (root path and `/saltline/` sub-path) plus a negative test with a deliberately broken script; owner-run `npm run bench` for frame-time comparison; owner playtest (SALT-002).
**Target Platform**: Evergreen desktop and mobile browsers with WebGL2; static hosting. Boot check runs on Linux headless Chromium with SwiftShader software WebGL.
**Project Type**: single (static front-end project, no backend)
**Performance Goals**: Median benchmark frame time within 5% of the captured page; time-to-ready no more than 10% slower (NFR-001, NFR-002); boot check under 90 s (NFR-004).
**Constraints**: Game script byte-identical and untransformed (C-002); no player-visible change except the banner removal (C-003); static output, fonts service the only network dependency, works offline (C-004, NFR-005); ≤4 dev dependencies, 0 runtime (NFR-007); built game files ≤ 5% larger than the 1.42 MB capture (NFR-006).
**Scale/Scope**: One HTML shell (~25 lines), one 30.8 KB stylesheet, one 1.39 MB script; ~6 new config/test/script files; 3 dev dependencies.

## Charter Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Charter item | How the plan complies | Status |
|---|---|---|
| SALT-001 boot + playable | Playwright boot check (FR-007) on the production build; build + Vitest + boot check are the handoff gate; handoff includes playtest steps | Pass |
| SALT-002 owner playtest | Final step of the mission; C-005 | Pass |
| SALT-003 no frame-rate regression | `npm run bench` compares `?bench` medians vs. captured page (FR-010, NFR-001) | Pass |
| SALT-004 look and feel | CSS byte-identical, fidelity-tested; no new UI | Pass |
| SALT-005 behaviour-preserving restructure | Script byte-identical, classic script at the same document position; only banner/meta/title changes, all non-gameplay | Pass |
| SALT-006 static, offline, minimal deps | `base: './'` static build; fonts blocked in boot check; 3 dev deps, 0 runtime | Pass |
| SALT-007 README current | README rewritten (FR-011) | Pass |
| SALT-008 gate exceptions | No exceptions planned | Pass |
| DIRECTIVE_001 / 024 | Clear file boundaries (shell / style / script / tests / scripts); changes confined to the page split and tooling | Pass |
| DIRECTIVE_003 decisions | Decisions recorded in research.md and DM records | Pass |
| DIRECTIVE_030 / 041 | Tests guard real contracts (byte fidelity, boot health) and the boot check is proven to fail on breakage | Pass |
| DIRECTIVE_033 | Commits stage named files only | Pass |
| DIRECTIVE_051 supply chain | Exact pins, lockfile, `npm ci --ignore-scripts`, explicit browser install, release-age check (research.md §Supply chain) | Pass |
| brownfield-onboarding | Captured page studied before restructuring (structure, hooks, bench mode documented in research.md); original kept in git history as reference | Pass |

Post-design re-check (after Phase 1): unchanged, all Pass. No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this mission)

```
kitty-specs/vite-project-split-01M8Y7AF/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0: decisions D1–D8, supply chain, adversarial pass
├── data-model.md        # Phase 1: game test hooks, boot verdict, bench result
├── quickstart.md        # Phase 1: commands for owner and agents
├── contracts/
│   ├── npm-scripts.md         # script names and exit-code contract
│   ├── boot-check.md          # what the boot check asserts
│   └── bench-compare.md       # bench procedure and report format
└── decisions/           # DM records from specify/plan
```

### Source Code (repository root)

```
index.html                    # Vite entry: page shell only (head + #app markup + classic game script tag)
src/
└── styles/
    └── ui.css                # captured game/ui.css block, byte-identical
public/
└── game/
    └── saltline.js           # captured minified game script, byte-identical, served verbatim
tests/
├── unit/
│   └── fidelity.test.js      # SHA-256 of ui.css + saltline.js (source and dist) vs. c27501f capture
├── e2e/
│   ├── boot-check.js         # reusable checkBoot(page) -> verdict
│   └── boot.spec.js          # root path, /saltline/ sub-path, broken-script negative test
└── fixtures/
    └── capture-hashes.json   # recorded SHA-256 + byte lengths extracted from c27501f
scripts/
├── extract-capture.mjs       # writes the c27501f page to a temp dir (used by bench + hash recording)
└── bench-compare.mjs         # owner-run benchmark comparison
vite.config.js
vitest.config.js
playwright.config.js
package.json
package-lock.json
.nvmrc
README.md                     # rewritten
```

**Structure Decision**: Single static front-end project at the repo root.
`index.html` stays at the root because Vite uses it as the entry point; the
captured original is retrievable with `git show c27501f:index.html` and via
`scripts/extract-capture.mjs`. The game script lives under `public/` so Vite
copies it unmodified; the stylesheet lives under `src/` so Vite serves it with
hot reload during development.

```mermaid
flowchart TB
  subgraph Browser
    H[index.html shell] -->|link rel=stylesheet| C[src/styles/ui.css → dist/assets/*.css]
    H -->|"classic script, end of body"| S[public/game/saltline.js → dist/game/saltline.js]
    S -->|exposes| K["window.__ready / __fatal / __errors / __frames<br/>.menu[data-screen]"]
  end
  V[vitest fidelity.test.js] -->|SHA-256| C
  V -->|SHA-256| S
  P[playwright boot.spec.js] -->|vite preview of dist| H
  P -->|reads| K
  B[bench-compare.mjs] -->|"?bench, headed, real GPU"| H
  B -->|"?bench"| O["c27501f capture (temp dir)"]
```

## Complexity Tracking

No charter violations.

## Implementation Concern Map

> Implementation concerns are NOT work packages. `/spec-kitty.tasks` translates
> these into executable WPs.

### IC-01 — Toolchain and project scaffold

- **Purpose**: Provide Node (nvm, Active LTS) and a minimal Vite/Vitest/Playwright project with safe, pinned dependencies so every later concern can build and test.
- **Relevant requirements**: FR-001, FR-002, FR-009, NFR-007, C-001
- **Affected surfaces**: `.nvmrc`, `package.json`, `package-lock.json`, `vite.config.js`, `vitest.config.js`, `playwright.config.js`, `.gitignore`
- **Sequencing/depends-on**: none
- **Risks**: nvm install touches the owner's shell profile (per-user, no sudo). Playwright's Node package must match an installed Chromium revision; install it explicitly. Dependency installs must run with lifecycle scripts disabled.

### IC-02 — Page split with byte fidelity

- **Purpose**: Extract the shell, stylesheet and game script from the capture, remove the artifact banner/meta, and prove the CSS and script are byte-identical.
- **Relevant requirements**: FR-003, FR-004, FR-005, FR-006, FR-012, C-002, C-003
- **Affected surfaces**: `index.html`, `src/styles/ui.css`, `public/game/saltline.js`, `scripts/extract-capture.mjs`, `tests/fixtures/capture-hashes.json`, `tests/unit/fidelity.test.js`
- **Sequencing/depends-on**: IC-01
- **Risks**: Extraction must be done by script from `c27501f`, not by hand-copying. The script must stay a classic `<script>` after the markup (not `type="module"`, not `defer`), or execution order and strict-mode semantics change. Vite's CSS pipeline must not alter rules (CSS minify off; fidelity test compares the built CSS too).

### IC-03 — Automated boot check

- **Purpose**: One command that serves the production build and proves the game boots, renders, enters play and keeps running with zero errors, and that is proven to fail on a broken build.
- **Relevant requirements**: FR-007, FR-008, NFR-003, NFR-004, NFR-005, edge cases (sub-path, offline, headless WebGL)
- **Affected surfaces**: `tests/e2e/boot-check.js`, `tests/e2e/boot.spec.js`, `playwright.config.js`
- **Sequencing/depends-on**: IC-02
- **Risks**: Headless Chromium needs SwiftShader flags for WebGL; if WebGL is missing the check must fail, not pass. Font requests are blocked deliberately and must be the only filtered errors. Timeouts must be generous enough for software rendering but stay under 90 s total.

### IC-04 — Benchmark comparison

- **Purpose**: Let the owner compare `?bench` frame times and time-to-ready between the captured page and the new build on their real GPU.
- **Relevant requirements**: FR-010, NFR-001, NFR-002, NFR-006
- **Affected surfaces**: `scripts/bench-compare.mjs`, `scripts/extract-capture.mjs`
- **Sequencing/depends-on**: IC-02 (IC-03 helpful but not required)
- **Risks**: Must run headed on the real GPU; headless/software numbers are meaningless. Both pages must run with identical URL settings, window size and DPR. Each run needs at least one full 30 s cinematic loop before reading the overlay.

### IC-05 — Documentation and owner handoff

- **Purpose**: Rewrite the README for the new project and hand the owner a precise playtest + benchmark checklist.
- **Relevant requirements**: FR-011, FR-012, C-005, SC-001, SC-004
- **Affected surfaces**: `README.md`
- **Sequencing/depends-on**: IC-02, IC-03, IC-04
- **Risks**: README must document controls and URL settings accurately; they are read from the game script, not invented.

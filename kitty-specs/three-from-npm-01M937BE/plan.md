# Implementation Plan: three.js from npm

**Branch**: `feat/three-from-npm` (planning base and merge target) | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `kitty-specs/three-from-npm-01M937BE/spec.md`

## Summary

The game script `public/game/saltline.js` is one esbuild IIFE bundle. The first 332 statements inside the
IIFE (bytes 0–701,818) are three.js r180 plus esbuild's two export helpers. The rest is the game code, with
two tree-shaken add-on functions (`mergeGeometries`, `mergeAttributes`) inlined among it. Research
([research.md](research.md)) found that:

- the game code uses only public three.js exports: 89 of them, in 797 places, plus 20 uses of the namespace
  `lt` (18 `lt.X` reads, and 2 `{THREE:lt}` property values that expose it as `window.__G.THREE`);
- it never writes to a three.js binding, and three.js never refers to game code;
- the embedded library matches official r180 (exports and literals), and the inlined add-on matches the npm
  add-on.

Approach (decisions DM-01M9381K910KFWE3T5ANN9JFN1, DM-01M9384FQ236GZ2C2YD9F9N5Z8, DM-01M938750TWRTFHRFTGSXQJ5PG):

1. **Generate, don't hand-edit.** A committed generator, `scripts/derive-game-module.mjs`, reads the capture
   (`c27501f:index.html`) through the existing `scripts/extract-capture.mjs` and writes the ES module
   `src/game/saltline.js`. It:
   - drops the embedded three.js and the inlined add-on;
   - renames every three.js reference to `THREE.<ExportName>` and the add-on calls to `mergeGeometries(…)`;
   - prepends the two imports;
   - leaves every other byte as captured.

   A Vitest test reruns the generator in memory and requires the committed file to match byte for byte.
2. **Bundle with Vite.** `index.html` loads `./src/game/saltline.js` as `type="module"`, and Vite bundles it
   with `three@0.180.0` (exact pin) into `dist/assets/`.
3. **Prove "nothing changed" with the existing safety net**, with no refresh in the swap commit:
   - the four screenshots and the firing replay pass under their existing tolerances;
   - the movement replay passes exactly, without a refresh;
   - draw calls and triangles match a baseline recorded before the swap;
   - the owner benchmarks and playtests.
4. **Housekeeping before the swap** (RISK-5, RISK-4) and **docs after** (README, decision note, DRIFT-1 note).

```mermaid
flowchart LR
  C["c27501f:index.html<br/>(capture, git)"] -->|extract-capture.mjs| S["captured game script<br/>(IIFE: three.js + game)"]
  S -->|"derive-game-module.mjs<br/>drop three.js + add-on,<br/>rename → THREE.X / mergeGeometries,<br/>prepend imports"| M["src/game/saltline.js<br/>(committed, generated)"]
  N["npm three@0.180.0<br/>three + addons/utils/BufferGeometryUtils"] --> V
  M --> V["vite build"]
  H["index.html<br/>&lt;script type=module&gt;"] --> V
  V --> D["dist/index.html + dist/assets/*.js<br/>(one three.js copy)"]
  T["fidelity test:<br/>regenerate == committed"] -.checks.-> M
  K["npm run check:<br/>boot · visual · replay · stats"] -.checks.-> D
```

## Technical Context

**Language/Version**: JavaScript (ES2022 modules) run in the browser. Node.js 26.14.0 for tooling; Node 26 is the
current Active LTS line ("Lithium", nodejs.org release index, checked 2026-12-05), matching `engines: >=26`. No skew.
**Primary Dependencies**: `three` 0.180.0 (new, exact pin, runtime: bundled into the build). Existing dev tools: Vite
8.3.8 (bundler; its `parseAst` export is the generator's parser, so no new parser dependency), Vitest 5.1.2, Playwright
1.65.1, Biome 2.6.9.
**Storage**: N/A (the game's own `localStorage` settings keys are unchanged).
**Testing**:
- Vitest: generator regeneration equality, generator invariants, build-output single-copy check and
  stylesheet fidelity.
- Playwright: the `boot`, `visual` and `replay` projects (unchanged expectations), plus a render-stats
  comparison against the baseline.
- `npm run bench` and the owner playtest.
**Target Platform**: Static site in evergreen desktop and mobile browsers (WebGL2). Headless Chromium with SwiftShader for checks.
**Project Type**: single (static web game, no backend).
**Performance Goals**:
- Frame time: the bench verdict holds, with median frame time at most +5% and p99 reported, build against
  capture on the owner's GPU (NFR-003).
- Draw calls and triangles are identical in the fixed in-game test scene.
- The built game JS is at most 1,531,183 bytes (+10%, NFR-004).
**Constraints**:
- No player-visible change (C-001); three.js stays at r180 (C-002).
- Only the three.js references are renamed (C-003).
- Static and offline, with fonts the only network dependency (C-004).
- No CI, no commit hook, no new tools (C-005); bench method unchanged (C-006).
- `three` is the only new dependency (NFR-006).
**Scale/Scope**:
- One 690 KB minified game-code region. The 89 three.js exports are referenced 797 times, plus 20 namespace
  reads and 5 add-on calls.
- About 6 test or config files change, plus 1 new script, 1 generated module and docs.

## Charter Check

*Pre-research and post-design evaluation (both PASS).*

| Rule | Gate | Plan |
|---|---|---|
| SALT-001 (error) Boot and stay playable | `npm run check` green before handoff; handoff says how to playtest | Baseline run first (IC-01); the swap ends with a full green check (IC-04); `quickstart.md` gives exact playtest steps. Boot test's failure-injection route moves to the bundled asset. |
| SALT-002 (error) Owner playtest closes a WP | Recorded playtest or waiver | Every WP that changes player-facing output ends with a playtest request; housekeeping-only WPs (lint, docs) ask the owner for an explicit waiver with reason. |
| SALT-003 (error) No frame-rate regression | Before/after frame time and draw calls/triangles | `npm run bench` (capture = pre-swap game, build = post-swap) recorded; draw calls/triangles compared automatically against a baseline recorded before the swap (IC-01, IC-04). Hot paths untouched (renames only). |
| SALT-004 (warn) Look and feel | No styling change | Stylesheet untouched and still byte-checked against the capture; screenshots unchanged. |
| SALT-005 (error) Behaviour-preserving, r180 | No gameplay change, no upgrade | Generated module = capture minus library + renames (byte-checked); exact pin `0.180.0`; movement replay unrefreshed; refresh protocol (contracts/refresh-protocol.md). |
| SALT-006 (warn) Static, offline, deps justified | Reason + supply-chain check | One dependency, `three`, with reason (it *is* the mission) and the DIRECTIVE_051 record in research.md. Output stays static; no new network use. |
| SALT-007 (warn) README and decision notes | Docs current | IC-06: README (install now pulls `three`, build, the regenerate command, refresh rules, lint rule) and a decision note. Controls unchanged. |
| SALT-008 (info) Gate exceptions | Owner approval recorded | No gate is planned to be skipped. |
| SALT-009 (warn) Lanes topology | `meta.json` topology lanes | `"topology": "lanes"`, verified after create; re-check before first implement claim. |
| DIRECTIVE_024 Locality | Small blast radius | Only the game code's references change; generated output is reviewed via the generator, not a 690 KB diff. |
| DIRECTIVE_030 / 041 Tests | Gates pass; tests fail only on contract violation | Byte-equality regeneration test fails exactly when the module drifts from capture+transform; byte check of the game script is retired because the contract changed, not weakened. |
| DIRECTIVE_033 Targeted staging | Stage only deliverables | WPs list exact files; generated module committed only together with its generator change. |
| DIRECTIVE_051 Supply chain | Five threat-class controls | research.md §R5. |

No violations, so Complexity Tracking is not needed.

## Project Structure

### Documentation (this mission)

```
kitty-specs/three-from-npm-01M937BE/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0: bundle analysis, r180 evidence, supply chain, challenge pass
├── data-model.md        # Phase 1: entities, invariants, generator transform
├── quickstart.md        # Phase 1: how to run, verify, benchmark and playtest
├── contracts/
│   ├── game-module.md       # generator input/output contract and regeneration test
│   ├── build-output.md      # what dist/ must contain; single-copy and stats checks
│   └── refresh-protocol.md  # RISK-1 rules: when and how a refresh may happen
├── checklists/requirements.md
├── decisions/
└── tasks.md             # /spec-kitty.tasks output (not created here)
```

### Source Code (repository root)

```
index.html                       # CHANGED: <script type="module" src="./src/game/saltline.js">
package.json / package-lock.json  # CHANGED: dependencies.three = "0.180.0"; lint fails on warnings
playwright.config.js             # CHANGED: adds the `stats` project
src/
├── styles/ui.css                # unchanged (still byte-checked against the capture)
└── game/saltline.js             # NEW, GENERATED: game code as an ES module using THREE.* (do not hand-edit)
public/game/saltline.js          # REMOVED (the capture stays the source of truth in git history)
scripts/
├── extract-capture.mjs          # unchanged (reused by the generator)
├── derive-game-module.mjs       # NEW: capture → src/game/saltline.js; --check mode exits 1 on drift
└── bench-compare.mjs            # unchanged method (C-006)
tests/
├── fixtures/
│   ├── capture-hashes.json      # unchanged (css + original script hashes still describe the capture)
│   └── render-stats.json        # NEW: baseline draw calls / triangles of the fixed in-game scene
├── unit/
│   ├── fidelity.test.js         # CHANGED: game-script byte checks retired; shell expects a module script; CSS checks kept
│   ├── derive-game-module.test.js # NEW: regeneration byte equality + generator invariants and fail-closed cases
│   └── build-output.test.js     # NEW: one three.js copy, no game/saltline.js, size budget
└── e2e/
    ├── boot.spec.js             # CHANGED: failure injection targets the bundled module asset
    ├── stats.spec.js            # NEW: render stats == baseline (own Playwright project `stats`)
    └── support/frame-driver.js  # CHANGED only for the unused-catch-binding lint fix
biome.json                       # unchanged includes (src/ not linted; the generated module is excluded)
```

**Structure Decision**: single static web project. The generated module lives in `src/game/`, next to
`src/styles/`, because later de-minifying missions will split it there. `public/` no longer holds game code.

## Implementation Concern Map

> Concerns are not work packages. `/spec-kitty.tasks` decides the WP cut.

### IC-01: Baseline before any change

- **Purpose**: Prove the current `main` passes the full check on this machine, and record the render-stats
  baseline the swap is compared against (RISK-5, SALT-003).
- **Relevant requirements**: FR-001, FR-015 (before half), NFR-003.
- **Affected surfaces**: none in the product. Records go in the WP Activity Log. A new fixture
  `tests/fixtures/render-stats.json` and its recorder (a script, or a refresh mode of the stats test) are
  created from the pre-swap build.
- **Sequencing/depends-on**: none. It must land before IC-03.
- **Risks**:
  - The local `node_modules` lacks Biome, so `npm ci` must come first.
  - The baseline must be taken from `main` at `6cc35fd` (product files identical on `feat/three-from-npm`).
  - The stats fixture must be recorded from the pre-swap build, never from the swapped build.

### IC-02: Lint clean and strict

- **Purpose**: Clear the 22 `useOptionalChain` warnings and the 1 unused catch binding, and make lint fail on
  warnings (RISK-4).
- **Relevant requirements**: FR-013, NFR-007.
- **Affected surfaces**:
  - `package.json`: the `lint` script becomes `biome check --error-on-warnings`, which `check` inherits.
  - The files Biome reports, under `tests/e2e/**`, `tests/unit/**` and `scripts/**`.
  - **Work-package cut**: the `three@0.180.0` dependency is added in the same work package, because both changes
    live in `package.json`. The dependency is unused until the swap, so the build doesn't change.
- **Sequencing/depends-on**: IC-01 (needs `npm ci`). It lands before IC-03, so the swap diff contains no lint
  noise.
- **Risks**:
  - Biome marks the `useOptionalChain` fixes unsafe, so each one is reviewed by hand. Truthiness differs from
    `?.` only when the left side can be a falsy non-nullish value.
  - The full check must stay green after the cleanup.

### IC-03: The swap (dependency, generator, module, build wiring)

- **Purpose**: Supply three.js from npm r180 and replace the embedded copy with the generated `THREE.*` module.
- **Relevant requirements**: FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-011, FR-012, NFR-004, NFR-006.
- **Affected surfaces**:
  - `package.json` and `package-lock.json`;
  - `scripts/derive-game-module.mjs` and the generated `src/game/saltline.js`;
  - `index.html`; removal of `public/game/saltline.js`;
  - `tests/unit/fidelity.test.js`, `tests/unit/derive-game-module.test.js` and
    `tests/unit/build-output.test.js`;
  - `tests/e2e/boot.spec.js`.
- **Sequencing/depends-on**: IC-01, IC-02.
- **Risks**:
  - Any unexpected binding (non-export, write, unknown add-on) must make the generator fail loudly. That
    triggers FR-011 stop-and-ask. It must never be silently handled.
  - Classic script → module (strict mode, deferred execution) was researched as safe (R3). The boot,
    screenshot and replay checks are the proof.
  - Dev-server pre-bundling must not duplicate `three`. The single-copy check covers the build, and a dev
    smoke check (`npm run dev` boots) covers dev.
  - **No reference or expectation files change in this concern** (FR-010).

### IC-04: Verification and refresh control

- **Purpose**: Show the swapped build is unchanged for players, and handle any difference under the RISK-1
  rules.
- **Relevant requirements**: FR-008, FR-009, FR-010, FR-011, FR-012, FR-015, FR-016, NFR-001, NFR-002,
  NFR-003, NFR-005.
- **Affected surfaces**: none by default. Evidence goes in the Activity Log: 10 runs each of the visual and
  replay projects, the full-check timing, the bench report and the stats comparison. A refresh happens only
  per `contracts/refresh-protocol.md`, in its own commit.
- **Sequencing/depends-on**: IC-03.
- **Risks**:
  - A failing screenshot invites a quick refresh. The protocol forbids that without diff inspection and owner
    sign-off.
  - A failing movement replay is never refreshed in this mission. It is a stop-and-ask defect.

### IC-05: Frame-driver mouse note (planning branch only)

- **Purpose**: Close DRIFT-1 so future replay authors don't write mouse steps that do nothing.
- **Relevant requirements**: FR-014.
- **Affected surfaces**: `kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md` and
  `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md`.
- **Sequencing/depends-on**: none.
- **Risks**: these are `kitty-specs/` files, so they **must be committed on `feat/three-from-npm`, never on a
  lane branch** (project rule). Do it as a planning-branch commit, not inside a lane WP.

### IC-06: README and decision note

- **Purpose**: Keep the docs true to the new build (SALT-007) and record the decision (DIRECTIVE_003).
- **Relevant requirements**: FR-017.
- **Affected surfaces**: `README.md`. The note covers:
  - where three.js comes from, and that `npm ci` installs it;
  - the module script, and that the Vite "can't be bundled" warning has gone;
  - the regeneration command and the do-not-hand-edit rule for `src/game/saltline.js`;
  - the replaced fidelity check, the new stats check, the lint rule, and the refresh rules from
    `contracts/refresh-protocol.md`;
  - a short decision note, in a README "Decisions" section or under `docs/` if one exists by then. The
    current convention is README sections.
- **Sequencing/depends-on**: IC-03 (it describes the shipped shape). IC-04 if a refresh happened.
- **Risks**: none beyond keeping the text in step with the shipped commands.

## Post-design Charter re-check

Re-evaluated after the Phase 1 artifacts: all gates still pass, and no new dependency, tool or styling change
was introduced. One spec wording was aligned with the unchanged bench (C-006). NFR-003 and SC-005 now name the
bench's median and p99 frame times, not the average, because the bench's verdict uses the median.

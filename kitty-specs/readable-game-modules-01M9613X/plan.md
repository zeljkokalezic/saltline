# Implementation Plan: Readable game modules

**Branch**: `feat/readable-game-modules` (planning base and merge target) | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `kitty-specs/readable-game-modules-01M9613X/spec.md`

## Summary

`src/game/saltline.js` is a generated module: 2 imports and one arrow IIFE whose body holds 544 top-level
statements. There are 360 function declarations, 122 `var` statements and 62 executable statements. Inside
them are about 1,600 functions, 3,100 parameters, 7,400 declarators and 868 top-level names, almost all
minified. Research ([research.md](research.md)) found:

- the code uses no `eval`, `with`, `arguments` or `Function`;
- the 30 `.name` reads all read data names, not function names;
- there are only 3 shorthand properties;
- 122 KB is GLSL shader text in template literals;
- the bundle still shows the original source-module order (esbuild emitted modules contiguously, with 9
  namespace objects such as the props registry and the weapons `TUNE`).

Approach. The owner confirmed the alignment (DM-01M962X7TA3MW8QXNJJQJY18Z6, DM-01M9630Q3ASKJKFQFJ466Q8HAF):

1. **Build the proof first.** A fidelity check compares the game source with the reference.
   - **Reference**: the generated module, re-derived in memory from the capture, with its SHA-256 pinned.
   - **How it compares**: it links the source modules in ES-module evaluation order and requires the
     result to be alpha-equivalent to the reference. Binding names may differ through a consistent
     one-to-one map. Formatting, comments and parentheses are ignored. The listed syntax rewrites are
     normalised on both sides. Top-level function declarations may move; everything else keeps its order.
   - **Name check**: it also reports every binding that still carries its minified name.
   - **Mutation tests**: they prove the check fails, with a location, on behaviour changes.
2. **Transform by script, in small verified steps.** Each step ends with the fidelity check and
   `npm run check` green, and nothing refreshed:
   1. format;
   2. apply the listed syntax rewrites (FR-015);
   3. name the top-level bindings while the game is still one file;
   4. split it into modules along the original source boundaries;
   5. name the local bindings, module group by module group (one WP per group; `/spec-kitty.tasks` runs them in
      sequence in one lane, see IC-08).

   Renames use a committed, scope-safe rename script built on the generator's existing scope analyser.
   Agents propose the names. No naming tool is involved, and nothing is sent to any other service.
3. **Finish.**
   - Mark code with no effect.
   - Add unit tests for a few pure helpers.
   - Bring the game source under Biome, with documented exceptions.
   - Add a `--baseline <dir>` option to the benchmark.
   - Update the README and add a decision note.
   - Final evidence: 10 runs of the visual and replay projects, the owner's benchmark and the owner's playtest.

```mermaid
flowchart LR
  C["c27501f capture"] -->|"derive-game-module.mjs<br/>(in memory)"| R["Reference module<br/>(SHA-256 pinned)"]
  subgraph Pipeline["Game source, one verified step at a time"]
    direction LR
    G0["generated<br/>saltline.js"] --> G1["formatted"] --> G2["listed rewrites"] --> G3["top-level names"] --> G4["split into modules"] --> G5["local names<br/>(per module group)"]
  end
  R -.->|"fidelity check:<br/>alpha-equivalence after linking<br/>+ rewrite normalisation"| Pipeline
  G5 --> B["vite build → dist/"]
  B -.-> K["npm run check:<br/>boot · visual · replay · stats<br/>(nothing refreshed)"]
  B -.-> O["owner: bench --baseline<br/>+ playtest"]
```

## Technical Context

**Language/Version**: JavaScript (ES2022 modules) in the browser. Node.js 26 for tooling (`.nvmrc` 26; Node 26 is
the Active LTS line, as checked by the three-from-npm mission on 2026-12-05; this mission changes no runtime or tool
version, so no skew is introduced).
**Primary Dependencies**:
- No new dependency (NFR-009).
- Existing: `three` 0.180.0 (runtime, unchanged, C-006), Vite 8.3.8, Vitest 5.1.2, Playwright 1.65.1,
  Biome 2.6.9.
- Vite's `parseAst` remains the only parser, as in the generator.
- The scope analyser `analyze()` already in `scripts/derive-game-module.mjs` is exported for reuse. Its only
  change is strictly additive: bindings gain a link to their declaring identifier, which the fidelity walk and the
  rename script need. The generator's output stays byte-identical, proven by `--check` and the reference-chain
  test (WP01; analysis I2).
**Storage**: N/A. The game's `localStorage` key `saltline.settings.v1` and every other key are unchanged.
**Testing**:
- Vitest:
  - the new fidelity check (`tests/unit/game-fidelity.test.js`), including mutation cases;
  - the binding-name check, including the `kept-conventional` rule (analysis C1);
  - the reference-chain test (generator output equals the pinned reference SHA-256);
  - unit tests for the restructure scripts;
  - unit tests for pure game helpers;
  - the existing stylesheet fidelity, build-output and `compare.js` tests.
- Playwright: the `boot`, `visual`, `replay` and `stats` projects, with nothing refreshed.
- `npm run bench -- --baseline <pre-mission dist>` and the owner's playtest.

**Target Platform**: Static site in evergreen desktop and mobile browsers with WebGL2. The checks run in headless Chromium with SwiftShader.
**Project Type**: single (static web game, no backend).
**Performance Goals**:
- Median frame time within +5% of the pre-mission build, with p99 recorded for both (NFR-003).
- 494 draw calls and 2,902,527 triangles, exactly.
- `dist` game files within 1,531,183 bytes (NFR-004). Vite minifies the bundle, so name length does not reach
  players.
- `npm run check` under 3 minutes, and boot under 60 seconds (NFR-005).

**Constraints**:
- No player-visible change, and no refresh of references (C-001, C-002).
- Nothing is removed (C-003), and code is not restructured for testability (C-004).
- Names come from agents only (C-005).
- three.js stays at r180 (C-006). The build stays static and offline (C-007).
- Same toolchain: no TypeScript, no CI, no commit hook (C-008).
- `src/game/saltline.js` stays the entry file (C-010).
- Only the FR-015 syntax rewrites are allowed; `var` stays `var`.

**Scale/Scope**:
- About 30k lines once formatted. Estimated from 10,445 statements; measured in IC-04.
- 868 top-level and about 11,000 local bindings to name.
- Probably 20–35 modules, with NFR-007 limiting each to 2,000 lines.
- Rewrites:
  - 1,086 `!0`/`!1`;
  - 26 `void`;
  - 1,472 comma-chained statements;
  - 278 logical statements (`&&` ones only);
  - 60 conditional statements.
- New scripts: the fidelity checker, plus three restructure scripts (rewrite, rename, split) and the module
  they share (`scripts/restructure/shared.mjs`).

## Charter Check

*Pre-research and post-design evaluation (both PASS).*

| Rule | Gate | Plan |
|---|---|---|
| SALT-001 (error) Boot and stay playable | `npm run check` green before handoff; handoff says how to playtest | Every transformation step ends with the fidelity check and the full check green; `quickstart.md` gives exact playtest steps for keyboard, mouse, touch and gamepad. |
| SALT-002 (error) Owner playtest closes a WP | Playtest or waiver recorded | Every WP that changes `src/game/**` ends with a playtest request; tooling and docs WPs ask for an explicit waiver with its reason. Unattended runs park the WP for the owner, and nothing is recorded that the owner did not report. |
| SALT-003 (error) No frame-rate regression | Before/after frame time, draw calls and triangles | The stats project pins draw calls and triangles exactly. The owner runs `npm run bench -- --baseline <pre-mission dist>`, and the median and p99 for both builds are recorded (IC-10, IC-12). No hot-path logic changes: names, formatting and equivalent statement forms only. |
| SALT-004 (warn) Look and feel | No styling change | `ui.css` and `index.html` are untouched; the screenshots are unchanged. |
| SALT-005 (error) Behaviour-preserving, r180 | No gameplay change; no upgrade | The fidelity check proves equivalence at the code level; the safety net passes unrefreshed; `three` stays at 0.180.0. No gameplay change is mixed into any WP. |
| SALT-006 (warn) Static, offline, deps justified | No new deps | Zero new dependencies (NFR-009); the output stays static; the offline-fonts playtest step is kept. |
| SALT-007 (warn) README and decision notes | Docs current | IC-11: layout, module list, editing rules, fidelity check, the generator's new role, lint exceptions, conventional names, files exempt from NFR-007, and a decision note. Controls are unchanged. |
| SALT-008 (info) Gate exceptions | Owner approval recorded | No gate is planned to be skipped. |
| SALT-009 (warn) Lanes topology | `meta.json` topology `lanes` | Verified `"topology": "lanes"` at plan time; re-check before the first implement claim. |
| DIRECTIVE_001 Architectural integrity | Clear module boundaries | Modules follow the original source-module boundaries recovered from the bundle; the README documents what each module covers. |
| DIRECTIVE_003 Decision documentation | Material decisions recorded | Four specify DMs, two plan DMs, research.md and a README decision note. |
| DIRECTIVE_024 Locality | Small blast radius | One transformation per step; local-naming WPs own disjoint game files; `biome.json` and the README each change in one place only, and the fixtures only in their named WPs (each naming WP writes only its own `tests/fixtures/kept-names/<scope>.json`). |
| DIRECTIVE_030 / 041 Tests | Gates pass; tests fail only on a contract violation | The fidelity check fails exactly on non-equivalence (mutation set, SC-006) and is indifferent to names, formatting and the listed rewrites. Helper tests check real results. The regeneration-equality test is retired because the contract changed, and the reference chain stays tested. |
| DIRECTIVE_033 Targeted staging | Stage only deliverables | WPs list exact files; name maps and scratch output are never committed. |
| DIRECTIVE_051 Supply chain | Five threat-class controls | No dependency is added, upgraded or removed; research.md R10 records this. No security-impacting dependency decision is made, so no adversarial pass is required. |

No violations, so Complexity Tracking is not needed.

## Project Structure

### Documentation (this mission)

```
kitty-specs/readable-game-modules-01M9613X/
├── spec.md                 # amended for FR-015 (commit e033610)
├── plan.md                 # this file
├── research.md             # Phase 0: bundle survey, equivalence proofs, ESM semantics, method choices
├── data-model.md           # Phase 1: entities, invariants, pipeline stages
├── quickstart.md           # Phase 1: commands, verification, bench baseline, playtest
├── contracts/
│   ├── fidelity-check.md       # reference, linking, normalisation, comparison, report, mutation set
│   ├── syntax-rewrites.md      # the five FR-015 rewrites: exact input forms and canonical output
│   ├── restructure-scripts.md  # rewrite-syntax, rename-bindings, split-modules: CLI and fail-closed rules
│   ├── game-source.md          # module rules, allowed import/export forms, comments, names, lint policy
│   └── bench-baseline.md       # npm run bench --baseline <dir>
├── checklists/requirements.md
├── decisions/
└── tasks.md                # /spec-kitty.tasks output (not created here)
```

### Source Code (repository root)

```
src/game/
├── saltline.js                  # CHANGED → hand-maintained entry: imports, then the boot sequence (C-010)
└── <subsystem>/*.js             # NEW: modules split along the original source boundaries (provisional names below)
scripts/
├── derive-game-module.mjs       # CHANGED only by `export` on analyze() and its additive declaring-identifier links; kept as the record (FR-007), still produces the reference
├── game-fidelity.mjs            # NEW: fidelity check library + CLI (exit 0 pass, 1 difference, 2 usage/setup error)
└── restructure/
    ├── shared.mjs               # NEW: CLI conventions, atomic write, format and fidelity steps shared by the three scripts
    ├── rewrite-syntax.mjs       # NEW: applies the FR-015 rewrites
    ├── rename-bindings.mjs      # NEW: scope-safe rename from a name map
    ├── split-modules.mjs        # NEW: splits the single file by a layout map, writes imports/exports
    └── layout.json              # NEW: the split's layout (record of the split)
scripts/bench-compare.mjs        # CHANGED: --baseline <dir> option (default behaviour unchanged)
tests/
├── fixtures/
│   ├── game-reference.json      # NEW: reference SHA-256 b9d0e929…92e9, bytes 698,388, source commit c27501f
│   ├── conventional-names.json  # NEW: ≤20 conventional short names (NFR-006)
│   ├── fidelity-gates.json      # NEW: the two switches listedFormsBlocking (WP05) and namesEnforced (WP16)
│   └── kept-names/<scope>.json  # NEW: minified names kept because idiomatic, each with its role; one file per naming scope (analysis C1)
└── unit/
    ├── game-fidelity.test.js    # NEW: check passes on src/game; mutation set fails with locations; reference chain
    ├── binding-names.test.js    # NEW: no minified or non-descriptive binding outside the conventional list
    ├── restructure-*.test.js    # NEW: script behaviour on small fixtures (fail-closed cases)
    ├── game-helpers.test.js     # NEW: pure helpers (seeded RNG with seed 4207, clamp-style maths, URL/settings parsing)
    ├── derive-game-module.test.js # CHANGED: regeneration-equality test removed; generator fail-closed cases kept
    └── fidelity.test.js         # unchanged (stylesheet and page shell)
biome.json                       # CHANGED: includes src/game/**; override for src/game with documented rule exceptions
package.json                     # CHANGED: adds "check:fidelity"; no dependency change
README.md                        # CHANGED: layout, modules, editing, fidelity check, generator role, lint exceptions
```

Provisional module areas. The final names are chosen in IC-07 from the bundle evidence and listed in the
README:

- `core/`: maths helpers, seeded RNG, URL parameters, settings;
- `render/`: renderer, post-processing, materials, with the surface shader text kept as data;
- `world/`: port layout, sea, sky;
- `props/`: the registry and prop builders;
- `actors/` or `enemies/`;
- `player/`;
- `weapons/`, including `TUNE`;
- `ui/`: HUD and menus;
- `audio/`;
- `input/`;
- the boot sequence in the entry file.

**Structure Decision**: single static web project. The game source lives under `src/game/`, and the entry
path is unchanged. Restructure tooling lives under `scripts/restructure/` as the record of the derivation,
like the generator. Name maps are transient WP inputs and are not committed: the diff and the fidelity
check are the record.

## Implementation Concern Map

> Concerns are not work packages. `/spec-kitty.tasks` decides the WP cut.

### IC-01 — Baseline

- **Purpose**: Show that the base (`e033610`, product files identical to `main`) passes `npm run check` on
  this machine, and pin the reference.
- **Relevant requirements**: FR-008, NFR-005.
- **Affected surfaces**: `tests/fixtures/game-reference.json`, plus WP Activity Log evidence (the timings and
  the reference SHA-256 `b9d0e929380f029c9667f2e279045e2fee7f329eb5496010a19b8b56da9d92e9`).
- **Sequencing/depends-on**: none.
- **Risks**: run `npm ci --ignore-scripts` first. Record the pre-mission commit the owner's bench baseline is
  built from.

### IC-02 — Fidelity check and name check

- **Purpose**: Build the proof before any transformation. The check must pass on today's module
  (reference vs itself) and fail with a location on the mutation set.
- **Relevant requirements**: FR-006, FR-004, FR-005, NFR-006, SC-004, SC-006; US3.
- **Affected surfaces**:
  - `scripts/game-fidelity.mjs`, and `export` on `analyze()` in `scripts/derive-game-module.mjs`;
  - `tests/unit/game-fidelity.test.js` and `tests/unit/binding-names.test.js`;
  - `tests/fixtures/conventional-names.json` and `tests/fixtures/fidelity-gates.json`; the check reads
    `tests/fixtures/kept-names/*.json`, which the naming WPs write;
  - `package.json` (`check:fidelity`).
- **Sequencing/depends-on**: IC-01.
- **Risks**:
  - Function-declaration matching must not let two different functions swap. Match by alpha-normalised
    fingerprint first, then by order within equal fingerprints (contracts/fidelity-check.md).
  - The rewrite normalisation must accept exactly the five forms. Each rejection case has a test.
  - The binding-name test must not run before naming is complete. It is `todo`/skipped until IC-08's last
    WP, then enforced, and the WP that enables it is explicit. Until then the CLI prints the count of
    unrenamed bindings as progress.
  - A minified name that is also on the conventional list (21% of declared bindings) must not pass unreviewed.
    It is reported as `kept-conventional` until it is renamed or accepted (an `i`/`j`/`k` `for` loop counter,
    or a record with its role in `tests/fixtures/kept-names/<scope>.json`). See contracts/fidelity-check.md "The name report"
    (analysis C1).

### IC-03 — Restructure scripts

- **Purpose**: Mechanical, fail-closed scripts for the rewrites, renames and split, so no step is done by hand.
- **Relevant requirements**: FR-004, FR-005, FR-015, C-005.
- **Affected surfaces**: `scripts/restructure/{rewrite-syntax,rename-bindings,split-modules}.mjs` and
  `tests/unit/restructure-*.test.js`.
- **Sequencing/depends-on**: IC-02 (each script's tests also run the fidelity check on their fixtures).
- **Risks**:
  - Shorthand properties must be expanded on rename (`{a}` → `{a: newName}`).
  - A new name must never capture or be captured by another binding, an import or a free global used in
    the binding's scope.
  - The split must refuse any top-level binding written outside its own module, because imports are
    read-only.

### IC-04 — Format and bring the game under Biome

- **Purpose**: Formatted game source checked by Biome, with the regeneration-equality test retired.
- **Relevant requirements**: FR-001, FR-011, NFR-008, FR-006 (the swap), FR-007.
- **Affected surfaces**:
  - `src/game/saltline.js`: formatted; the generated header is replaced by a hand-maintained header;
  - `biome.json`: `src/game/**` included, with an override listing the rules that are off for the game
    source, each with its reason;
  - `tests/unit/derive-game-module.test.js`: the equality test is removed.
- **Sequencing/depends-on**: IC-02.
- **Risks**:
  - The lint volume has not been measured yet (planning could not run Biome outside the repo). Measure it
    first.
  - Turn off, for `src/game/**` only, every rule whose fix the fidelity check rejects or whose fix would
    change behaviour (for example `useOptionalChain`, `noAssignInExpressions`, `noCommaOperator`, `useConst`,
    `noVar`).
  - `npm run format` must leave the fidelity check green, because safe fixes run too.

### IC-05 — Listed syntax rewrites

- **Purpose**: Apply the five FR-015 rewrites throughout the game source.
- **Relevant requirements**: FR-015, US1 scenario 5.
- **Affected surfaces**: `src/game/saltline.js`.
- **Sequencing/depends-on**: IC-03, IC-04.
- **Risks**:
  - Expansion in single-statement positions (`if`/loop bodies) needs braces.
  - `else if` chains come from nested `?:`.
  - `void 0` may be rewritten only where `undefined` is the global.
  - `||` statements stay as they are.

### IC-06 — Top-level names

- **Purpose**: Meaningful names for the 868 top-level bindings while the game is one file, so the split
  produces readable imports and no rename ever crosses files.
- **Relevant requirements**: FR-003, FR-004, FR-005, FR-009 (the Melee and `Q` bindings and unused top-level
  code are marked here).
- **Affected surfaces**: `src/game/saltline.js`.
- **Sequencing/depends-on**: IC-05.
- **Risks**:
  - All the work is in one file, so WPs here are sequential (the same lane).
  - Names must be consistent with what the split will expose. Agents record the subsystem of each
    top-level statement as a by-product, which seeds `layout.json`.

### IC-07 — Split into modules

- **Purpose**: Split the game along the original source-module boundaries into files of at most 2,000 lines,
  with the entry importing them in evaluation order.
- **Relevant requirements**: FR-002, NFR-007, C-010, US1 scenarios 1 and 4.
- **Affected surfaces**: `src/game/**` and `scripts/restructure/layout.json`.
- **Sequencing/depends-on**: IC-06.
- **Risks**:
  - Evaluation order: the ESM depth-first post-order must reproduce the reference order. Imports that
    would pull a later module earlier are refused by the fidelity check.
  - Cycles are allowed only between function-only modules.
  - Shader and data files may exceed 2,000 lines; each one is listed.

### IC-08 — Local names, per module group

- **Purpose**: Meaningful names for about 11,000 local bindings, and comments marking unused locals,
  developer-only URL settings and no-effect code.
- **Relevant requirements**: FR-003, FR-004, FR-005, FR-009, NFR-006, SC-002.
- **Affected surfaces**: disjoint sets of files under `src/game/**`, one set per WP, plus that WP's own
  `tests/fixtures/kept-names/<scope>.json` files.
- **Sequencing/depends-on**: IC-07. The WPs depend only on IC-07, but `/spec-kitty.tasks` runs them in sequence in
  the one game lane, because the tooling and the game steps overlap in owned files (tasks.md "Lanes"; analysis
  I1). Naming the top level first still means no rename crosses files.
- **Risks**:
  - A WP must not touch files outside its set, nor `biome.json`, the README or the other fixtures.
  - `conventional-names.json` is fixed in IC-02. A change to it is a separate, explicit step.
  - The binding-name test is enabled only after the last naming WP.

### IC-09 — Pure-helper unit tests

- **Purpose**: A few real-result tests for helpers that are pure after the split, without changing them.
- **Relevant requirements**: FR-010, C-004, US5.
- **Affected surfaces**: `tests/unit/game-helpers.test.js`.
- **Sequencing/depends-on**: IC-07. It can run alongside IC-08 if it names the helpers by their final names
  after those WPs land; otherwise it follows IC-08 (tasks.md: WP17 follows WP16).
- **Risks**:
  - Only helpers whose module loads in Node without touching the DOM qualify. Others are skipped, not
    refactored.
  - Expected values (for example the RNG with seed 4207) are computed once from the reference's minified
    function, and the method is recorded in the test.

### IC-10 — Benchmark baseline option

- **Purpose**: Let the owner compare the pre-mission build against the restructured build (FR-012).
- **Relevant requirements**: FR-012, NFR-003.
- **Affected surfaces**: `scripts/bench-compare.mjs` and its tests, if any exist.
- **Sequencing/depends-on**: none (it can run in parallel from the start).
- **Risks**:
  - The default behaviour (capture vs build) must not change.
  - Both targets keep the same validity checks (GPU, buffer size, quality, DPR).

### IC-11 — README and decision note

- **Purpose**: Keep the docs true to the hand-maintained source (SALT-007, DIRECTIVE_003).
- **Relevant requirements**: FR-014, FR-007, FR-011, NFR-006, NFR-007, SC-003.
- **Affected surfaces**: `README.md`:
  - layout and module list;
  - how to edit the game now;
  - the fidelity check, and that the first deliberate gameplay change must retire or re-base it;
  - the generator's role;
  - lint exceptions;
  - conventional names;
  - files exempt from NFR-007;
  - the commands table;
  - a decision note.
- **Sequencing/depends-on**: IC-07 and IC-08 (it describes the final shape), and IC-10.
- **Risks**: none beyond keeping the text in step with the shipped commands.

### IC-12 — Final verification and owner gates

- **Purpose**: Evidence that nothing changed for players, and the human gates.
- **Relevant requirements**: FR-008, FR-012, FR-013, NFR-001 to NFR-005, NFR-008, SC-001, SC-004, SC-005.
- **Affected surfaces**: none. The evidence goes in the Activity Log:
  - 10 runs each of the visual and replay projects;
  - check timings and dist size;
  - fidelity output;
  - `git diff` showing the references, expectations and fixture unchanged since the base;
  - the owner's bench report and playtest result, or a waiver.
- **Sequencing/depends-on**: all others.
- **Risks**:
  - A failing comparison is a defect to fix in the code, never a refresh (C-002).
  - Unattended runs cannot do the bench or the playtest; they park with the exact unblock action.

```mermaid
flowchart LR
  IC01[IC-01 baseline] --> IC02[IC-02 fidelity + names check]
  IC02 --> IC03[IC-03 scripts]
  IC02 --> IC04[IC-04 format + Biome]
  IC03 --> IC05[IC-05 rewrites]
  IC04 --> IC05
  IC05 --> IC06[IC-06 top-level names]
  IC06 --> IC07[IC-07 split]
  IC07 --> IC08[IC-08 local names, per module group]
  IC07 --> IC09[IC-09 helper tests]
  IC10[IC-10 bench --baseline] --> IC11
  IC08 --> IC11[IC-11 README]
  IC09 --> IC12
  IC11 --> IC12[IC-12 final evidence + owner gates]
```

## Post-design Charter re-check

Re-evaluated after the Phase 1 artifacts: all gates still pass. The design adds no dependency, tool, styling
or gameplay change. Two consequences are recorded for the owner. They are not violations:

1. The fidelity check pins the game to the reference. The first mission that changes gameplay on purpose
   must retire or re-base it (README, IC-11).
2. SALT-002 asks for a playtest or waiver on every game-source WP. With roughly 10–15 such WPs, the owner
   may choose per WP whether to playtest or waive in favour of the final playtest (IC-12). Agents record
   only what the owner states.

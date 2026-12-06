# Tasks: Readable game modules

**Mission**: `readable-game-modules-01M9613X` · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)
**Planning branch**: `feat/readable-game-modules` · **Merge target**: `feat/readable-game-modules`
**Generated**: 2026-12-06T16:38:17Z

Subtask rows below are reference rows. Completion is event-sourced: record it with
`spec-kitty agent tasks mark-status T001 --status done` (single or batch). Never record it by editing a
markdown row.

## Rules for every work package

- **Nothing a player can see, hear, do or have saved changes** (C-001, SALT-005). Only binding names,
  formatting, comments, module layout and the five listed rewrites (FR-015) may change.
- **No refresh, ever** (C-002). `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json`
  must print nothing at the end of every WP. `e033610` is the pinned mission base (product files identical to
  `main` at planning time); diffing against it stays correct even if `main` moves during the mission. A failing screenshot, replay or stats comparison is a defect in
  the restructure: fix the code.
- **Every WP that touches `src/game/**` ends with three gates green**: `npm run check:fidelity` (from WP02
  on), `npm run check`, and the empty `git diff` above.
- **Nothing is removed** (C-003) and **nothing is restructured for testability** (C-004).
- **Names come from the implementing agent only** (C-005): no naming or de-minifying tool, no code sent to any
  other service. Renames go through `scripts/restructure/rename-bindings.mjs`, never by hand or by
  search-and-replace.
- **No new dependency** (NFR-009): `package-lock.json` never changes.
- **Owner gate** (SALT-002, C-009): a WP is done only after the owner playtests it or explicitly waives the
  playtest, with the reason recorded. Unattended runs cannot get this: park the WP with the exact unblock
  action and record only what the owner actually says.
- **Never write a hash sign directly followed by a number** in any `tasks/*.md` note (the issue-matrix gate
  reads it as a GitHub issue). Write "run 10", not the hash form.

## Lanes

`src/game/**` is transformed one step at a time: format, rewrite, top-level names, split, local names. These
steps edit the same files in sequence, so their WPs (WP05–WP16) declare overlapping `owned_files` on
purpose. WP01 and WP02 share the fidelity script, WP05 and WP16 flip the switches in WP02's fixture, and WP03
owns `scripts/restructure/**`, which overlaps WP04's split script and WP08's layout. `finalize-tasks` therefore
puts **WP01–WP16 in one sequential lane**. This is intended: the tooling and the game steps depend on each other
in both directions (WP03 needs WP02's check, WP05 needs WP03's script, WP08 needs WP04's script), so separate
lanes would form a lane cycle. One lane also means one worktree, one preview-server port pair, and no merge
conflicts between naming steps. Each naming WP also owns its own record files under `tests/fixtures/kept-names/`
(analysis C1). WP17, WP18 and WP19 own disjoint files and get their own lanes.

This replaces the plan's "local names in parallel lanes" (plan IC-08, research R6,
DM-01M9630Q3ASKJKFQFJ466Q8HAF; analysis I1). The decision still holds for its main reason: top-level names are
chosen before the split, so no rename crosses files. Only the parallelism is given up: **every WP in lane-a runs
in sequence**, including WP04 and WP09–WP15, even where the dependency graph below would allow them side by side.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Baseline: `npm ci --ignore-scripts`, `npm run check` on the base, timings, base commit, module SHA-256 | WP01 | |
| T002 | Export `analyze()` from the generator; additive declaring-identifier links; generator output unchanged | WP01 | |
| T003 | Reference loader, `tests/fixtures/game-reference.json`, reference-chain test | WP01 | |
| T004 | AST normaliser: R1–R5 canonical form and shorthand reading | WP01 | |
| T005 | `listedFormsLeft()` and the normaliser tests (each rewrite, idempotence, exclusions, bound `undefined`) | WP01 | |
| T006 | Linker: entry shapes, depth-first post-order, allowed module forms, `module-form` findings | WP02 | |
| T007 | Import resolution to exporting bindings and `cross-module-write` findings | WP02 | |
| T008 | Top-level comparison: statement split, function fingerprints and pairing, `order`/`missing`/`extra` | WP02 | |
| T009 | Parallel node walk, one-to-one binding map, free names, located findings | WP02 | |
| T010 | Name report: `conventional-names.json`, `unrenamed`, `kept-conventional` and the `kept-names/` records, string-literal early warning, `.name` re-check, skipped `binding-names.test.js` | WP02 | |
| T011 | CLI (`--json`, `--max-findings`, `--unrenamed`, `--unused`), exit codes, `check:fidelity` script, timing | WP02 | |
| T012 | Fidelity tests: identity, renamed-only, rewrite-only and the 14-case mutation set | WP02 | |
| T013 | `scripts/restructure/shared.mjs`: CLI conventions, atomic write, format step, fidelity step, refusals | WP03 | |
| T014 | `rewrite-syntax.mjs`: R1 and R2 expression edits, with the scope check for `undefined` | WP03 | |
| T015 | `rewrite-syntax.mjs`: R3–R5 statement expansion, block wrapping, `else if`, statement-start hazards, comment refusal | WP03 | |
| T016 | `rename-bindings.mjs`: map validation, SHA check, declaring identifier, references, shorthand expansion | WP03 | |
| T017 | `rename-bindings.mjs`: capture and shadow refusals, reserved names, conflicts, `--also` for exports | WP03 | |
| T018 | `restructure-rewrite.test.js` and `restructure-rename.test.js` | WP03 | |
| T019 | `split-modules.mjs`: layout schema and validation | WP04 | [P] |
| T020 | `split-modules.mjs`: module emission, imports, exports, entry composition | WP04 | |
| T021 | `split-modules.mjs`: refusals (cross-module writes, order-changing cycles, collisions, line limit), dry run | WP04 | |
| T022 | `restructure-split.test.js` on synthetic single-file games | WP04 | |
| T023 | Include `src/game/**` in Biome, format the game, replace the header, retire the regeneration test | WP05 | |
| T024 | Apply the listed rewrites with `rewrite-syntax.mjs`; no listed form left | WP05 | |
| T025 | Measure lint per rule on the rewritten game; safe-fix trial against the fidelity check | WP05 | |
| T026 | `biome.json` override for `src/game/**` with a reason per rule; lint 0/0; format leaves fidelity green | WP05 | |
| T027 | WP05 gates and owner handoff | WP05 | |
| T028 | Top-level worklist for statements 0–292 and reading plan | WP06 | |
| T029 | Names for the top-level functions and classes in statements 0–292 | WP06 | |
| T030 | Names for the top-level `var`/`let`/`const` bindings in statements 0–292 | WP06 | |
| T031 | No-effect markers for statements 0–292 and the subsystem seed table | WP06 | |
| T032 | WP06 gates and owner handoff | WP06 | |
| T033 | Top-level worklist for statements 293–543 and consistency with WP06 | WP07 | |
| T034 | Names for the top-level functions and classes in statements 293–543 | WP07 | |
| T035 | Names for the top-level `var`/`let`/`const` bindings in statements 293–543, including the boot block | WP07 | |
| T036 | No-effect markers for statements 293–543 and the subsystem seed table | WP07 | |
| T037 | WP07 gates and owner handoff; zero top-level `unrenamed` | WP07 | |
| T038 | Recover the module boundaries and draft the layout (areas, files, ranges) | WP08 | |
| T039 | Cross-module write analysis and function placement | WP08 | |
| T040 | Write `scripts/restructure/layout.json`; dry run; split | WP08 | |
| T041 | Entry file shape, header, NFR-007 line counts and data files | WP08 | |
| T042 | WP08 gates and owner handoff | WP08 | |
| T043 | Local-name inventory: entry, `core/`, `input/`, `audio/` | WP09 | |
| T044 | Name the locals in the entry boot code and `core/` | WP09 | |
| T045 | Name the locals in `input/` and `audio/` | WP09 | |
| T046 | Markers: Melee and `Q` bindings, developer-only URL settings, unused locals | WP09 | |
| T047 | WP09 gates and owner handoff | WP09 | |
| T048 | Local-name inventory: `render/` | WP10 | |
| T049 | Name the functions, classes and parameters in `render/` | WP10 | |
| T050 | Name the remaining locals in `render/`; shader text untouched | WP10 | |
| T051 | `render/` markers, gates and owner handoff | WP10 | |
| T052 | Local-name inventory: `world/` | WP11 | |
| T053 | Name the functions, classes and parameters in `world/` | WP11 | |
| T054 | Name the remaining locals in `world/` | WP11 | |
| T055 | `world/` markers, gates and owner handoff | WP11 | |
| T056 | Local-name inventory: `props/` | WP12 | |
| T057 | Name the functions, classes and parameters in `props/` | WP12 | |
| T058 | Name the remaining locals in `props/` | WP12 | |
| T059 | `props/` markers, gates and owner handoff | WP12 | |
| T060 | Local-name inventory: `actors/` and `player/` | WP13 | |
| T061 | Name the locals in `actors/` | WP13 | |
| T062 | Name the locals in `player/` | WP13 | |
| T063 | `actors/` and `player/` markers, gates and owner handoff | WP13 | |
| T064 | Local-name inventory: `weapons/` | WP14 | |
| T065 | Name the functions, classes and parameters in `weapons/` | WP14 | |
| T066 | Name the remaining locals in `weapons/` | WP14 | |
| T067 | `weapons/` markers, gates and owner handoff | WP14 | |
| T068 | Local-name inventory: `ui/` | WP15 | |
| T069 | Name the functions, classes and parameters in `ui/` | WP15 | |
| T070 | Name the remaining locals in `ui/` | WP15 | |
| T071 | `ui/` markers, gates and owner handoff | WP15 | |
| T072 | Turn on name enforcement (fixture switch); binding-name test enforced | WP16 | |
| T073 | Sweep: zero `unrenamed`, zero unaccepted `kept-conventional`, zero non-conventional short names in every file; review the `kept-names/` records | WP16 | |
| T074 | Cross-module consistency review of names | WP16 | |
| T075 | FR-009 audit across the game source | WP16 | |
| T076 | NFR-007 and lint final check; WP16 gates and owner handoff | WP16 | |
| T077 | Select the pure helpers that load in Node; record the selection and the skipped ones | WP17 | [P] |
| T078 | Seeded random generator test with seed 4207 against values from the reference function | WP17 | |
| T079 | Maths helper tests with edge cases | WP17 | |
| T080 | URL and settings parsing tests | WP17 | |
| T081 | `--baseline <dir>` parsing and validation in `bench-compare.mjs` | WP18 | [P] |
| T082 | Serve the baseline directory as a target, alternating with `build` | WP18 | |
| T083 | Report: labels, header with directory and commit, deltas | WP18 | |
| T084 | Default behaviour unchanged; agent-side smoke run | WP18 | |
| T085 | README: layout, module list, how to edit the game, the generator's new role | WP19 | |
| T086 | README: fidelity check, lint exceptions, conventional names, NFR-007 exemptions, commands, project layout | WP19 | |
| T087 | README decision note and consistency pass | WP19 | |
| T088 | Stability 10/10 (visual, replay), timings, dist size | WP19 | |
| T089 | No-refresh audit, fidelity output, lint and dependency audit | WP19 | |
| T090 | Owner benchmark handoff and record | WP19 | |
| T091 | Owner playtest handoff and record | WP19 | |

## Phase 1: The proof first

### WP01: Baseline, reference and rewrite normaliser

**Prompt**: [tasks/WP01-baseline-reference-normaliser.md](./tasks/WP01-baseline-reference-normaliser.md) · **Priority**: P1 · **Est. prompt size**: ~400 lines
**Goal**: Show the base passes `npm run check` here. Pin the reference module (SHA-256, bytes, statements) and
keep the capture → generator → reference chain tested. Export the generator's scope analyser. Build the AST
normaliser for the five listed rewrites, which both the fidelity check and the tests rely on.
**Independent test**: `npx vitest run tests/unit/game-fidelity.test.js` passes: the reference re-derives to the
pinned SHA-256, the normaliser turns every listed form into its canonical form, is idempotent and leaves every
excluded form alone. `node scripts/derive-game-module.mjs --check` still exits 0.

T001 Baseline `npm ci --ignore-scripts` + `npm run check`; record timings, base commit and module SHA-256 (WP01)
T002 Export `analyze()`; additive declaring-identifier links; generator output byte-identical (WP01)
T003 Reference loader, `tests/fixtures/game-reference.json`, reference-chain test (WP01)
T004 AST normaliser for R1–R5 and shorthand (WP01)
T005 `listedFormsLeft()` and normaliser tests (WP01)

**Dependencies**: none.
**Parallel**: WP18 can run alongside.
**Risks**: the plan says `analyze()` is exported unchanged. Bindings do not carry their declaring identifier
today, and the fidelity walk and the rename script need that link. The WP allows a strictly additive change,
proven harmless by `--check` and the reference-chain test, and recorded.

### WP02: Fidelity comparison, name report and mutation tests

**Prompt**: [tasks/WP02-fidelity-comparison.md](./tasks/WP02-fidelity-comparison.md) · **Priority**: P1 · **Est. prompt size**: ~560 lines
**Goal**: `scripts/game-fidelity.mjs` links the game source, normalises both sides and proves alpha-equivalence
with the reference, with located findings (FR-006). It reports unrenamed bindings, and `npm run check:fidelity`
runs it. The mutation set proves it fails on behaviour changes (SC-006).
**Independent test**: `npm run check:fidelity` exits 0 on today's module with 0 blocking findings. Each of the 14
mutations fails with the expected kind at the changed line. `npm run check` is green.

T006 Linker and module forms (WP02)
T007 Import resolution and `cross-module-write` (WP02)
T008 Top-level comparison and function pairing (WP02)
T009 Parallel node walk and binding map (WP02)
T010 Name report, conventional names, kept-conventional rule, skipped binding-name test (WP02)
T011 CLI, exit codes, `check:fidelity`, timing (WP02)
T012 Identity, renamed-only, rewrite-only and mutation tests (WP02)

**Dependencies**: WP01.
**Risks**: two different functions must never pair just because they look alike (fingerprint first, then
relative order). The test file must stay fast enough for NFR-005: cache the reference per process.

## Phase 2: Restructure tooling

### WP03: Rewrite and rename scripts

**Prompt**: [tasks/WP03-rewrite-rename-scripts.md](./tasks/WP03-rewrite-rename-scripts.md) · **Priority**: P1 · **Est. prompt size**: ~470 lines
**Goal**: Mechanical, fail-closed scripts for the listed rewrites and for scope-safe renames
(contracts/restructure-scripts.md, contracts/syntax-rewrites.md). They never choose names.
**Independent test**: `npx vitest run tests/unit/restructure-rewrite.test.js tests/unit/restructure-rename.test.js`
passes, including every refusal case. `npx biome check scripts/` is clean.

T013 Shared script conventions (WP03)
T014 R1 and R2 (WP03)
T015 R3–R5 (WP03)
T016 Rename: map, SHA, references, shorthand (WP03)
T017 Rename: refusals and `--also` (WP03)
T018 Script tests (WP03)

**Dependencies**: WP02 (each script ends with the fidelity check; the rewrite script uses `listedFormsLeft`).
**Risks**: dangling `else` and statement-start hazards when expanding statements; shorthand properties on
rename; a new name capturing or being captured.

### WP04: Split script

**Prompt**: [tasks/WP04-split-script.md](./tasks/WP04-split-script.md) · **Priority**: P1 · **Est. prompt size**: ~360 lines
**Goal**: `split-modules.mjs` splits the single game file into modules from a layout, writes the imports and
exports, and refuses anything that would change evaluation order or write an import.
**Independent test**: `npx vitest run tests/unit/restructure-split.test.js` passes on synthetic games, including
every refusal; the split output passes the fidelity check against its synthetic reference.

T019 Layout schema and validation (WP04)
T020 Module emission, imports, exports, entry (WP04)
T021 Refusals and dry run (WP04)
T022 Split tests (WP04)

**Dependencies**: WP02, WP03 (the linker and fidelity check; the shared script conventions in
`scripts/restructure/shared.mjs`).
**Ordering**: it is only used in WP08, so by dependencies it could run beside WP05–WP07; in practice it runs in
sequence with them in lane-a (see "Lanes").
**Risks**: ES-module evaluation order differs from the layout when imports pull a later module earlier; the
linked-order comparison is the guard.

### WP18: Benchmark `--baseline` option

**Prompt**: [tasks/WP18-bench-baseline.md](./tasks/WP18-bench-baseline.md) · **Priority**: P2 · **Est. prompt size**: ~260 lines
**Goal**: `npm run bench -- --baseline <dir>` compares a built directory (the pre-mission `dist/`) against
`dist/` with the same runs, thresholds and validity checks (contracts/bench-baseline.md).
**Independent test**: `node scripts/bench-compare.mjs --smoke --runs 1 --baseline <dir>` runs both targets and
prints the baseline header. `npx vitest run tests/unit/bench-compare.test.js` passes, including a pinned report
text proving the output without `--baseline` is unchanged.

T081 Option parsing and validation (WP18)
T082 Serve the baseline as a target (WP18)
T083 Report labels, header, deltas (WP18)
T084 Default unchanged; smoke run (WP18)

**Dependencies**: none.
**Parallel**: with everything.

## Phase 3: One file, step by step

### WP05: Format, Biome and the listed rewrites

**Prompt**: [tasks/WP05-format-biome-rewrites.md](./tasks/WP05-format-biome-rewrites.md) · **Priority**: P1 · **Est. prompt size**: ~420 lines
**Goal**: The game file is formatted, carries the hand-maintained header, has none of the listed minifier forms
left, and is under Biome with documented rule exceptions. The regeneration-equality test is retired; the
generator stays as the record (FR-007).
**Independent test**: `npm run check:fidelity` exits 0 with zero `listed-form-left`; `npm run lint` is 0/0 with
`src/game/**` included; `npm run format` changes nothing; `npm run check` is green; nothing refreshed.

T023 Include `src/game/**`, format, header, retire the regeneration test (WP05)
T024 Apply the listed rewrites (WP05)
T025 Measure lint and trial the safe fixes (WP05)
T026 Override with reasons; lint 0/0 (WP05)
T027 Gates and owner handoff (WP05)

**Dependencies**: WP02, WP03.
**Risks**: `npm run format` applies safe lint fixes, and any fix changes the AST. Every rule that reports on the
game must be off for `src/game/**` unless a rename or a comment resolves it.

### WP06: Top-level names, statements 0–292

**Prompt**: [tasks/WP06-top-level-names-part-1.md](./tasks/WP06-top-level-names-part-1.md) · **Priority**: P1 · **Est. prompt size**: ~330 lines
**Goal**: Meaningful names for every top-level binding declared in IIFE statements 0–292 (the esbuild helpers,
the first five namespace objects, the props registry and its registrations), marked no-effect code, and a
subsystem seed table for the split.
**Independent test**: `node scripts/game-fidelity.mjs --unrenamed` lists no top-level binding declared in
statements 0–292; the gates are green.

T028 Worklist and reading plan (WP06)
T029 Functions and classes (WP06)
T030 `var`/`let`/`const` bindings (WP06)
T031 Markers and seed table (WP06)
T032 Gates and owner handoff (WP06)

**Dependencies**: WP05.

### WP07: Top-level names, statements 293–543

**Prompt**: [tasks/WP07-top-level-names-part-2.md](./tasks/WP07-top-level-names-part-2.md) · **Priority**: P1 · **Est. prompt size**: ~320 lines
**Goal**: The same for statements 293–543, including the weapons `TUNE` namespace and the boot and test-hook
block. At the end, no top-level binding is unrenamed.
**Independent test**: `--unrenamed` lists no top-level binding at all; the gates are green.

T033 Worklist and consistency with WP06 (WP07)
T034 Functions and classes (WP07)
T035 `var`/`let`/`const` bindings, boot block (WP07)
T036 Markers and seed table (WP07)
T037 Gates, zero top-level `unrenamed`, owner handoff (WP07)

**Dependencies**: WP06.

## Phase 4: The split

### WP08: Split into subsystem modules

**Prompt**: [tasks/WP08-split-into-modules.md](./tasks/WP08-split-into-modules.md) · **Priority**: P1 · **Est. prompt size**: ~400 lines
**Goal**: The game is split along the original source-module boundaries into files under ten area directories
(`core`, `render`, `world`, `props`, `actors`, `player`, `weapons`, `ui`, `audio`, `input`), at most 2,000 lines
each except listed data/shader files. The entry imports them in evaluation order, then runs the boot code.
**Independent test**: the gates are green; `layout.json` assigns every statement once; `wc -l` shows no
non-data file above 2,000 lines.

T038 Recover boundaries, draft the layout (WP08)
T039 Cross-module writes and function placement (WP08)
T040 `layout.json`, dry run, split (WP08)
T041 Entry shape, header, line counts, data files (WP08)
T042 Gates and owner handoff (WP08)

**Dependencies**: WP04, WP07.
**Risks**: cross-module writes force writers into the declaring module; cycles may only close on function
declarations. If the recovered boundaries cannot satisfy both the order and NFR-007, stop and ask.

## Phase 5: Local names, area by area

Each naming WP renames only the locals (and any parameters) declared in its own area's files. They depend only on
WP08, but they run in sequence in the one game lane (see "Lanes"); the graph's fan-out shows dependencies, not
parallel execution. The area list is fixed by WP08. Each also renames, or records with its role in
its own `tests/fixtures/kept-names/<scope>.json`, every `kept-conventional` binding in its files (analysis C1).

### WP09: Local names: entry, core, input and audio

**Prompt**: [tasks/WP09-local-names-core-input-audio.md](./tasks/WP09-local-names-core-input-audio.md) · **Priority**: P1 · **Est. prompt size**: ~330 lines
**Goal**: Every local binding in the entry, `core/`, `input/` and `audio/` has a meaningful name. The Melee and
`Q` bindings and the developer-only URL settings carry their comments.
**Independent test**: `--unrenamed src/game/saltline.js`, `--unrenamed src/game/core/`, `--unrenamed src/game/input/`
and `--unrenamed src/game/audio/` print nothing; the gates are green.

T043 Inventory (WP09)
T044 Entry boot code and `core/` (WP09)
T045 `input/` and `audio/` (WP09)
T046 Markers: Melee, `Q`, developer-only URL settings, unused locals (WP09)
T047 Gates and owner handoff (WP09)

**Dependencies**: WP08.

### WP10: Local names: render

**Prompt**: [tasks/WP10-local-names-render.md](./tasks/WP10-local-names-render.md) · **Priority**: P1 · **Est. prompt size**: ~270 lines
**Goal**: Every local binding in `render/` is named; shader text is untouched.
**Independent test**: `--unrenamed src/game/render/` prints nothing; no template literal changed; gates green.

T048 Inventory (WP10)
T049 Functions, classes, parameters (WP10)
T050 Remaining locals (WP10)
T051 Markers, gates, owner handoff (WP10)

**Dependencies**: WP08.

### WP11: Local names: world

**Prompt**: [tasks/WP11-local-names-world.md](./tasks/WP11-local-names-world.md) · **Priority**: P1 · **Est. prompt size**: ~260 lines
**Goal**: Every local binding in `world/` (port layout, sea, sky) is named.
**Independent test**: `--unrenamed src/game/world/` prints nothing; gates green.

T052 Inventory (WP11)
T053 Functions, classes, parameters (WP11)
T054 Remaining locals (WP11)
T055 Markers, gates, owner handoff (WP11)

**Dependencies**: WP08.

### WP12: Local names: props

**Prompt**: [tasks/WP12-local-names-props.md](./tasks/WP12-local-names-props.md) · **Priority**: P1 · **Est. prompt size**: ~260 lines
**Goal**: Every local binding in `props/` (the registry and the prop builders) is named.
**Independent test**: `--unrenamed src/game/props/` prints nothing; gates green.

T056 Inventory (WP12)
T057 Functions, classes, parameters (WP12)
T058 Remaining locals (WP12)
T059 Markers, gates, owner handoff (WP12)

**Dependencies**: WP08.

### WP13: Local names: actors and player

**Prompt**: [tasks/WP13-local-names-actors-player.md](./tasks/WP13-local-names-actors-player.md) · **Priority**: P1 · **Est. prompt size**: ~270 lines
**Goal**: Every local binding in `actors/` (enemies) and `player/` is named.
**Independent test**: `--unrenamed src/game/actors/` and `--unrenamed src/game/player/` print nothing; gates green.

T060 Inventory (WP13)
T061 `actors/` (WP13)
T062 `player/` (WP13)
T063 Markers, gates, owner handoff (WP13)

**Dependencies**: WP08.

### WP14: Local names: weapons

**Prompt**: [tasks/WP14-local-names-weapons.md](./tasks/WP14-local-names-weapons.md) · **Priority**: P1 · **Est. prompt size**: ~260 lines
**Goal**: Every local binding in `weapons/` (including the `TUNE` tables) is named.
**Independent test**: `--unrenamed src/game/weapons/` prints nothing; gates green.

T064 Inventory (WP14)
T065 Functions, classes, parameters (WP14)
T066 Remaining locals (WP14)
T067 Markers, gates, owner handoff (WP14)

**Dependencies**: WP08.

### WP15: Local names: ui

**Prompt**: [tasks/WP15-local-names-ui.md](./tasks/WP15-local-names-ui.md) · **Priority**: P1 · **Est. prompt size**: ~260 lines
**Goal**: Every local binding in `ui/` (HUD and menus) is named; element ids, classes and text stay.
**Independent test**: `--unrenamed src/game/ui/` prints nothing; gates green.

T068 Inventory (WP15)
T069 Functions, classes, parameters (WP15)
T070 Remaining locals (WP15)
T071 Markers, gates, owner handoff (WP15)

**Dependencies**: WP08.

### WP16: Name coverage gate

**Prompt**: [tasks/WP16-name-coverage-gate.md](./tasks/WP16-name-coverage-gate.md) · **Priority**: P1 · **Est. prompt size**: ~300 lines
**Goal**: Name enforcement is switched on: the binding-name test and the fidelity CLI fail on any unrenamed or
non-conventional short name (NFR-006, SC-002). Names are consistent across modules, FR-009 markers are complete,
NFR-007 and lint hold.
**Independent test**: `npm run check:fidelity` and `npx vitest run tests/unit/binding-names.test.js` pass with
enforcement on; `npm run check` is green.

T072 Turn on enforcement (WP16)
T073 Sweep the remainder (WP16)
T074 Cross-module consistency (WP16)
T075 FR-009 audit (WP16)
T076 NFR-007, lint, gates, owner handoff (WP16)

**Dependencies**: WP09, WP10, WP11, WP12, WP13, WP14, WP15.

## Phase 6: Tests, docs and evidence

### WP17: Pure-helper unit tests

**Prompt**: [tasks/WP17-pure-helper-tests.md](./tasks/WP17-pure-helper-tests.md) · **Priority**: P3 · **Est. prompt size**: ~280 lines
**Goal**: A few real-result tests for helpers that are pure after the split and load in Node (FR-010, US5),
with no game code changed (C-004).
**Independent test**: `npx vitest run tests/unit/game-helpers.test.js` passes; the RNG test pins the values the
reference's minified function produces for seed 4207.

T077 Select helpers (WP17)
T078 Seeded RNG with seed 4207 (WP17)
T079 Maths helpers (WP17)
T080 URL and settings parsing (WP17)

**Dependencies**: WP16 (final names).

### WP19: README, evidence and owner gates

**Prompt**: [tasks/WP19-readme-evidence-owner-gates.md](./tasks/WP19-readme-evidence-owner-gates.md) · **Priority**: P1 · **Est. prompt size**: ~430 lines
**Goal**: The README describes the hand-maintained game (SALT-007, FR-014) with a decision note. The final
evidence is recorded: 10/10 visual and replay runs, timings, size, the no-refresh audit, the owner's benchmark
and the owner's playtest.
**Independent test**: the README matches the shipped commands and files; the Activity Log holds the evidence and
the owner's verdicts (or a recorded waiver with its reason).

T085 README layout, modules, editing, generator role (WP19)
T086 README checks, lint, names, exemptions, commands, project layout (WP19)
T087 Decision note and consistency pass (WP19)
T088 Stability, timings, size (WP19)
T089 No-refresh, fidelity, lint and dependency audit (WP19)
T090 Owner benchmark (WP19)
T091 Owner playtest (WP19)

**Dependencies**: WP16, WP17, WP18.
**Risks**: the benchmark and the playtest need the owner; an unattended run parks the WP with the exact unblock
action.

## Dependency graph

Arrows are dependencies. WP01–WP16 all execute in sequence in lane-a; only WP17, WP18 and WP19 run in their own
lanes (see "Lanes").

```mermaid
flowchart LR
  WP01[WP01 baseline + reference + normaliser] --> WP02[WP02 fidelity check]
  WP02 --> WP03[WP03 rewrite + rename scripts]
  WP03 --> WP04[WP04 split script]
  WP02 --> WP05[WP05 format + Biome + rewrites]
  WP03 --> WP05
  WP05 --> WP06[WP06 top-level names 0-292] --> WP07[WP07 top-level names 293-543]
  WP07 --> WP08[WP08 split]
  WP04 --> WP08
  WP08 --> WP09[WP09 core/input/audio] & WP10[WP10 render] & WP11[WP11 world] & WP12[WP12 props] & WP13[WP13 actors/player] & WP14[WP14 weapons] & WP15[WP15 ui]
  WP09 & WP10 & WP11 & WP12 & WP13 & WP14 & WP15 --> WP16[WP16 name coverage gate]
  WP16 --> WP17[WP17 helper tests]
  WP16 & WP17 & WP18[WP18 bench --baseline] --> WP19[WP19 README + evidence + owner gates]
```

**MVP**: WP01 → WP02 → WP03 → WP05 gives a formatted, rewritten, linted game under a fidelity check that
covers all of it. WP06–WP16 deliver the readable names and modules; WP17–WP19 finish the tests, docs and the
owner's gates.

# Mission Specification: Readable game modules

**Mission Branch**: `feat/readable-game-modules`
**Created**: 2026-12-06
**Status**: Draft
**Input**: User description: "We should go to the next planned item, please check what it is". The next planned item, named as later work in the vite-project-split, behaviour-safety-net and three-from-npm specs and in the README: de-minify the game code and split it into readable modules.

## Intent Summary (confirmed 2026-12-06)

The project owner and the agents working on Saltline need to read and change
the game code before the game can be modified and expanded. Today the game is a
single generated, minified file (`src/game/saltline.js`, 698 KB on 2,017
lines). Only its three.js references have readable names.

This mission does a **full de-minify in one go**: the whole game is formatted,
split into hand-written modules by subsystem (for example world, player,
enemies, weapons, HUD and menus, audio, input, and whatever else the code
shows), every binding gets a meaningful name, and a fixed list of minifier
syntax forms is rewritten into plain JavaScript by script (`!0`/`!1` to
`true`/`false`, `void 0` to `undefined`, comma-chained statements to separate
statements, and `&&` and `?:` used as statements to `if` and if/else;
DM-01M962X7TA3MW8QXNJJQJY18Z6). The mission's agents read
the code and propose the names. The names are applied by a rename that
understands the code's scopes. No naming tool is added and the code is not
sent to any other service. From then on the game is edited by hand. The
generator stays only as the record of how the module was first derived, and
its regeneration test is replaced by a new fidelity check.

**Invariant**: nothing a player can see, hear, do or have saved changes
(SALT-005). The screenshots, the exact movement replay, the firing replay and
the render stats all pass **without any refresh**. A failure is a defect to
fix, never something to re-record. Only binding names change, plus the listed
syntax rewrites, each of which is proven to behave identically. Property names,
URL settings, saved-settings keys, element ids and classes, the test hooks and
shader text stay exactly as they are.

Decisions: scope DM-01M9614ENT7NJSPK6GQTC96D29 (full de-minify: format, split,
meaningful names for everything); naming source DM-01M961XNJYZNW627KVGSAQZ0KC
(agents only, scope-safe rename, no new tool, nothing sent elsewhere); code
with no effect DM-01M961YTJ7TJ050C6307VR302Z (keep it, unchanged in behaviour,
marked with a short comment; removal is a later decision); logic unit tests
DM-01M962042V7HZAPGG8ZDDPMCHS (a few, for pure helpers that come out cleanly;
no restructuring to make code testable); Intent Summary confirmed
DM-01M9621PG9NJ10F08MJY9XB3ME; minifier syntax DM-01M962X7TA3MW8QXNJJQJY18Z6
(planning, 2026-12-06: a fixed list of proven-equivalent rewrites, applied by
script and accepted by the fidelity check; `var` stays `var`).

```mermaid
flowchart LR
  G["Generated minified module"] --> F["Formatted"]
  F --> W["Listed minifier syntax rewritten"]
  W --> T["Top-level names, scope-safe"]
  T --> S["Split into subsystem modules"]
  S --> R["Local names, scope-safe"]
  R --> K{"Fidelity check + full check<br/>(no refresh)"}
  K -->|"all pass"| P["Owner benchmark + playtest"]
  K -->|"a difference appears"| X["Defect: fix the code"]
  X --> K
  P --> D["Hand-maintained game source"]
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The game reads as normal source code (Priority: P1)

The owner, or an agent asked to change the game, opens the game source and
finds it formatted, split into modules named after the game's subsystems, and
using meaningful names throughout. They can find where, for example, enemy
spawning, weapon reloading or the pause menu lives, and read it without
decoding minified names.

**Why this priority**: This is the mission's purpose. Every later change to the
game depends on readable source.

**Independent Test**: Open the game source and confirm that it is split into
subsystem modules listed in the README, that every module is formatted, and
that a scan of binding names finds no minified name outside the documented
list of conventional short names.

**Acceptance Scenarios**:

1. **Given** the game source after the mission, **When** its files are listed, **Then** the game is split into modules, each covering one subsystem, and the README names each module and what it covers.
2. **Given** the game source after the mission, **When** every binding name (variables, functions, classes, parameters) is scanned, **Then** each is a descriptive name or is on the documented list of conventional short names (for example `i`, `j`, `x`, `y`, `z`, `dt`).
3. **Given** the game source after the mission, **When** the formatter checks it, **Then** it reports no formatting changes to make.
4. **Given** a reader looking for a specific behaviour (for example cutting a relay), **When** they follow the README's module list, **Then** they reach the module that implements it.
5. **Given** the game source after the mission, **When** it is scanned for the listed minifier forms (`!0`, `!1`, `void 0`, comma-chained expression statements, `&&` or `?:` used as a statement), **Then** none remains.

---

### User Story 2 - Nothing changes for players (Priority: P1)

The owner builds and plays Saltline after the mission. The game loads, looks,
sounds and plays exactly as before. Every automated comparison passes against
the references and expectations recorded before this mission, with none of
them refreshed.

**Why this priority**: The restructure must be behaviour-preserving (SALT-005).
A readable game that plays differently is a failed mission.

**Independent Test**: Run the full check and confirm it passes with the
screenshot references, replay expectations and render-stats fixture unchanged
since before the mission.

**Acceptance Scenarios**:

1. **Given** the restructured build, **When** the full check runs, **Then** it passes: build, lint, unit tests, boot check, all four screenshot scenes, both replays and the render stats.
2. **Given** the mission's history, **When** the screenshot references, replay expectations and render-stats fixture are compared with their state before the mission, **Then** none of them has changed.
3. **Given** the restructured build, **When** the owner plays it with keyboard, mouse, touch and gamepad, **Then** the owner reports no difference from the current game, or records a waiver with its reason.
4. **Given** the restructured build, **When** the owner runs the benchmark, **Then** the verdict is PASS and the median and 99th-percentile frame times are recorded alongside those of the current build.

---

### User Story 3 - Each step is shown to change only form, not behaviour (Priority: P1)

Formatting, the syntax rewrites, splitting and renaming are each checked by a
repeatable comparison that shows the result differs from the code before that
step only in formatting, the listed syntax rewrites, module layout or names. The
comparison replaces the current
regeneration test and keeps running in the full check, so a later edit that
accidentally changes behaviour during the restructure is caught even where the
screenshots and replays do not reach.

**Why this priority**: The screenshots and replays cover only part of the
game: a few scenes, two play-throughs, keyboard input. A full rename of 698 KB
of code needs evidence that covers all of it.

**Independent Test**: Run the fidelity check on the final game source and
confirm it passes. Introduce a small behaviour change in a scratch copy (for
example, change a constant) and confirm the check fails and names the place.

**Acceptance Scenarios**:

1. **Given** the final game source, **When** the fidelity check runs, **Then** it passes and reports that the source matches the generated module apart from formatting, the listed syntax rewrites, module layout and names.
2. **Given** a scratch change that alters behaviour (a constant, an operator, a string, a property name), **When** the fidelity check runs, **Then** it fails and identifies where.
3. **Given** the regeneration test from the previous mission, **When** the mission ends, **Then** it has been replaced by the fidelity check, and the generator script remains in the repository as the record of how the module was first derived.
4. **Given** a scratch change that is a syntax rewrite not on the list, or a listed rewrite done wrongly (for example `var` to `let`, or `a&&b()` turned into `if (!a) b()`), **When** the fidelity check runs, **Then** it fails and identifies where.

---

### User Story 4 - Code with no effect stays, and is marked (Priority: P2)

A reader who finds the Melee or `Q` bindings, a function nothing calls, or a
developer-only URL setting sees a short comment saying it has no effect today
(or is for development only). The code itself is kept and behaves as before.

**Why this priority**: The owner chose to keep this code and decide on removal
later (DM-01M961YTJ7TJ050C6307VR302Z). Marking it saves the next reader from
rediscovering that it does nothing.

**Independent Test**: Check that the Melee and `Q` bindings, and every function
identified as unused, are present and carry a short comment saying they have
no effect.

**Acceptance Scenarios**:

1. **Given** the Melee and `Q` input bindings, **When** a reader finds them, **Then** they are present and a comment says nothing acts on them.
2. **Given** a function or value that nothing in the game uses, **When** a reader finds it, **Then** it is present and a comment says it is unused.
3. **Given** the developer-only URL settings, **When** a reader finds them, **Then** they work as before and a comment says they are for development.

---

### User Story 5 - First unit tests for game logic (Priority: P3)

A few pure helpers that come out of the split cleanly get unit tests, for
example maths helpers, the seeded random generator and the URL/settings
parsing. These are the charter's first tests of extracted game logic.

**Why this priority**: The tests are useful but secondary. The owner chose a
small set without changing code to make it testable
(DM-01M962042V7HZAPGG8ZDDPMCHS).

**Independent Test**: Run the unit tests and confirm the new tests pass and
exercise the helpers' real behaviour, not mocks.

**Acceptance Scenarios**:

1. **Given** a helper that is pure in the split code (its result depends only on its inputs), **When** it is chosen for testing, **Then** it gets unit tests that check its real results, including at least one edge case.
2. **Given** the seeded random generator, **When** it is tested with seed 4207, **Then** the first values it produces equal the values the game produces today.
3. **Given** code that is not pure, **When** tests are considered, **Then** it is not changed to make it testable in this mission.

### Edge Cases

- **Names that are observable**: renaming a function or class changes its built-in `name`, which the game or the checks could read (for example in messages or in the test hooks). Every such use must keep the observable value or be shown to be unaffected.
- **Property names**: object property names are part of the game's behaviour and of the test hooks (for example `player.pos.x` in the replays). Only bindings are renamed; property names are never renamed.
- **Names inside strings and shaders**: names that appear in strings, in shader text or in computed lookups are not bindings. They stay exactly as they are.
- **Shared mutable state across modules**: the game today is one function whose variables are visible everywhere. After the split, state that several subsystems change must still be shared exactly as before, with the same order of updates within a frame.
- **Order of start-up work**: splitting into modules can change the order in which top-level work runs. The game must start up in the same order as before, and the boot check and the title screenshot confirm it.
- **Name collisions and shadowing**: a new name must not capture or hide another binding. Every rename is checked against the scopes it touches.
- **Firing replay variation**: the firing replay already varies within its recorded tolerances. A result inside them is not a difference. A result outside them is.
- **Frame time**: the build combines and minifies the modules, so frame time should not move. Any regression the benchmark shows is a defect (SALT-003), and the earlier p99 note (about 7% higher on the swapped build, within run noise) is compared against both earlier numbers.
- **Offline play**: the built game must still run with the font service blocked and no other network access (SALT-006).

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status |
|----|-------|------------|----------|--------|
| FR-001 | Formatted game source | As a reader of the game code, I want the whole game formatted by the project's formatter, so that its structure is visible. | High | Open |
| FR-002 | Split into subsystem modules | As a reader of the game code, I want the game split into modules, each covering one subsystem the code shows (for example world, player, enemies, weapons, HUD and menus, audio, input), so that I can find and change one part without reading all of it. | High | Open |
| FR-003 | Meaningful names for every binding | As a reader of the game code, I want every variable, function, class and parameter to have a meaningful name, apart from a short documented list of conventional short names, so that the code can be understood without decoding (DM-01M9614ENT7NJSPK6GQTC96D29). | High | Open |
| FR-004 | Names proposed by agents, applied scope-safely | As the owner, I want the names proposed by the mission's agents and applied by a rename that resolves each binding's scope, with no new naming tool and no code sent to another service, so that renaming cannot change which binding a name refers to (DM-01M961XNJYZNW627KVGSAQZ0KC). | High | Open |
| FR-005 | Only bindings renamed | As the owner, I want property names, strings, shader text, URL settings, saved-settings keys, element ids and classes, and the test hooks left exactly as they are, so that the game's observable behaviour and the checks do not change. | High | Open |
| FR-006 | Fidelity check replaces the regeneration test | As the owner, I want a repeatable automated check, run inside the full check, showing that the game source matches the generated module apart from formatting, the syntax rewrites listed in FR-015, module layout and names, and failing with a location on any other difference. It replaces the regeneration test. | High | Open |
| FR-007 | Generator kept as a record | As the owner, I want the generator script kept in the repository as the record of how the module was first derived, no longer used to produce the game source, so that the derivation stays auditable. | Low | Open |
| FR-008 | Safety net passes unrefreshed | As the owner, I want all four screenshot scenes, both replays and the render stats to pass against the references, expectations and fixture recorded before this mission, with none of them changed, so that the restructure is shown not to change the game. | High | Open |
| FR-009 | Code with no effect kept and marked | As a reader, I want code that has no effect today (the Melee and `Q` bindings, unused functions and values) and the developer-only URL settings kept, unchanged in behaviour, and marked with a short comment, so that removal can be decided later (DM-01M961YTJ7TJ050C6307VR302Z). | Medium | Open |
| FR-010 | Unit tests for clean pure helpers | As the owner, I want unit tests for a few pure helpers that come out of the split cleanly (for example maths, the seeded random generator, URL/settings parsing), testing their real results, with no code changed to make it testable (DM-01M962042V7HZAPGG8ZDDPMCHS). | Low | Open |
| FR-011 | Game source linted | As the owner, I want the game source included in lint and formatting checks, with any lint rule whose fix would change behaviour turned off for the game source and each such exception documented, so that new game code is held to the project's style. | Medium | Open |
| FR-012 | Owner benchmark | As the owner, I want to run the benchmark comparing the current build and the restructured build on my machine, with median and 99th-percentile frame times recorded for both, so that frame rate is shown not to regress (SALT-003). | High | Open |
| FR-013 | Owner playtest | As the owner, I want handoff notes telling me exactly how to playtest each work package, covering keyboard, mouse, touch and gamepad, and my reported result or waiver recorded, so that the work closes on a human check (SALT-001, SALT-002). | High | Open |
| FR-014 | README and decision note current | As the owner, I want the README to describe the new game source layout and each module, how to edit the game now that it is hand-maintained, the fidelity check, the generator's new role and the lint exceptions, plus a short decision note recording the de-minify (SALT-007). | Medium | Open |
| FR-015 | Minifier syntax rewritten | As a reader of the game code, I want a fixed list of minifier syntax forms rewritten into plain JavaScript by script, and nothing else: `!0`/`!1` to `true`/`false`, `void 0` to `undefined`, comma-chained expression statements to one statement each, and `a&&b()` and `a?b():c()` used as statements to `if` and if/else, so that the code reads as normal source; `var` stays `var`, and any other form (for example `a\|\|b()` as a statement) stays as it is (DM-01M962X7TA3MW8QXNJJQJY18Z6). | Medium | Open |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Unchanged look | All four screenshot scenes pass against the pre-mission references, under the existing tolerances, in 10 out of 10 consecutive runs of the final build. | Reliability | High | Open |
| NFR-002 | Unchanged play | The movement replay matches its pre-mission expectation exactly, and the firing replay stays within its pre-mission tolerances, in 10 out of 10 runs each of the final build. | Reliability | High | Open |
| NFR-003 | No frame-rate regression | In the owner's benchmark the restructured build's median frame time is within +5% of the current build's (the benchmark's PASS verdict), and both builds' 99th-percentile frame times are recorded. Draw calls (494) and triangles (2,902,527) in the fixed in-game scene equal the recorded fixture exactly. | Performance | High | Open |
| NFR-004 | Download size | The built game's files stay within the existing 1,531,183-byte budget enforced by the build-output test. | Performance | Medium | Open |
| NFR-005 | Check speed | The full check finishes in under 3 minutes, and the boot check alone in under 60 seconds, on the owner's machine. | Performance | Medium | Open |
| NFR-006 | Name coverage | 100% of binding names in the game source are descriptive or on the documented list of conventional short names, and that list has at most 20 entries. | Maintainability | High | Open |
| NFR-007 | Module size | No game source file exceeds 2,000 lines, except files that hold only data or shader text, each listed in the README with its reason. | Maintainability | Medium | Open |
| NFR-008 | Lint cleanliness | Lint and the formatter report 0 warnings and 0 errors across all checked code, including the game source, at the end of the mission. | Maintainability | Medium | Open |
| NFR-009 | No new dependencies | Zero new npm dependencies, runtime or development. | Security | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | No player-visible change | No gameplay, visual, audio, control, settings, URL-setting or saved-data change (SALT-005). | Business | High | Open |
| C-002 | No refresh | Screenshot references, replay expectations and the render-stats fixture are not refreshed in this mission. A failing comparison is a defect in the restructure, to be fixed in the code. | Technical | High | Open |
| C-003 | Nothing removed | Code with no effect is kept, not removed (DM-01M961YTJ7TJ050C6307VR302Z). | Business | High | Open |
| C-004 | No restructuring for testability | Code is not changed to make it testable. Only helpers that are already pure after the split get unit tests (DM-01M962042V7HZAPGG8ZDDPMCHS). | Technical | Medium | Open |
| C-005 | Names from agents only | No naming or de-minifying tool is added, and the game code is not sent to any service other than the mission's own agents (DM-01M961XNJYZNW627KVGSAQZ0KC). | Business | High | Open |
| C-006 | three.js stays at r180 | three.js stays pinned at r180, from npm. Upgrading is a separate decision (SALT-005). | Technical | High | Open |
| C-007 | Static and offline | The build stays a static site. Fonts remain the only runtime network dependency, and the game works offline with fallback fonts (SALT-006). | Technical | High | Open |
| C-008 | Existing toolchain | Vite, Vitest, Playwright, Biome and npm stay the tools. No TypeScript, no CI and no commit hook are added. | Technical | Medium | Open |
| C-009 | Owner playtest closes work | A work package is done only after the owner playtests it or explicitly waives the playtest, with any waiver and its reason recorded (SALT-002). | Business | High | Open |
| C-010 | Same entry file | `src/game/saltline.js` stays the game's entry file, so the page shell, the checks and the README keep pointing at the same path. | Technical | Medium | Open |

### Key Entities

- **Generated module**: today's `src/game/saltline.js`, derived from the capture at `c27501f` by the generator. It is the reference that the fidelity check compares against.
- **Game source**: the hand-maintained modules after the mission, with the entry file importing them.
- **Subsystem module**: one file (or a small group) covering one part of the game, such as the player, enemies or menus.
- **Binding**: a name the code declares (a variable, function, class or parameter). Bindings are what this mission renames. Properties, strings and shader text are not bindings.
- **Conventional short name**: a short name kept on purpose because it is idiomatic (for example a loop counter or a coordinate). Listed in the README. A minified name that happens to be on the list counts as conventional only once it has been reviewed and accepted as idiomatic for what it holds; otherwise it is renamed (analyze 2026-12-06, DM-01M966963WCFHJX3JM026HD4TY).
- **No-effect code**: code that nothing acts on today, kept and marked with a comment.
- **Listed syntax rewrite**: one of the FR-015 rewrites of a minifier form into plain JavaScript, each proven to behave identically and accepted by the fidelity check. Nothing outside the list is accepted.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner plays the restructured build and reports no difference from the current game across keyboard, mouse, touch and gamepad.
- **SC-002**: 100% of binding names in the game source are descriptive or on the documented conventional list.
- **SC-003**: A reader can find the module that implements any behaviour named in the README's controls table by following the README's module list.
- **SC-004**: The full check, including the new fidelity check, passes with zero refreshed references, expectations or fixtures.
- **SC-005**: Median frame time stays within 5% of the current build, and draw calls and triangles are identical.
- **SC-006**: The fidelity check fails on 100% of a set of deliberately introduced behaviour changes (at least one each for a constant, an operator, a string and a property name).

## Assumptions

- The minified code renamed only bindings and left property names intact, so renaming bindings alone restores readability without touching behaviour. Planning confirms this.
- The fidelity check can be built from the parser and the scope analysis already used by the generator, with no new dependency. Planning chooses the method and confirms that it covers formatting, splitting and renaming.
- Some of the 698 KB is likely data or shader text rather than logic. Planning measures this, and such content may stay in its own files (NFR-007).
- This is not a bulk edit in the cross-file sense. Renames apply to bindings of the one game module, and the entry path stays the same (C-010), so no existing string changes across many files.
- The owner's machine is the reference for benchmark and timing figures, as in the previous missions.
- The open follow-ups from the three-from-npm mission review (items 3 to 9) are not part of this mission.

## Out of Scope

- Gameplay, visual, audio or control changes.
- Removing code that has no effect, including the Melee and `Q` bindings.
- Changing code to make it testable, or broad unit tests per subsystem.
- Upgrading three.js beyond r180, adopting TypeScript, or adding any dependency.
- Refreshing screenshot references, replay expectations or the render-stats fixture.
- Making shader text readable (it stays exactly as it is).
- Syntax rewrites beyond the FR-015 list, including `var` to `let`/`const`.
- Automated tests for mouse, pointer lock, touch or gamepad input (still covered by the owner's playtest).

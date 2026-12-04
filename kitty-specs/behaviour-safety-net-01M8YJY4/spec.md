# Mission Specification: Behaviour safety net for Saltline

**Mission Branch**: `feat/behaviour-safety-net`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "behaviour safety net for Saltline: deterministic visual snapshot tests (shot mode, fixed seed) and a gameplay replay test (fixed dt, scripted input, compare game state), faster boot check (parallel tests, NFR-004 headroom), and automated checks (formatter/linter for new code, CI if a remote exists) — so later missions can extract three.js to npm and modularize the game code safely"

## Intent Summary (confirmed 2026-12-03)

The developer (the project owner) and the agents working on Saltline are about
to change the game script itself: the next mission replaces the embedded
three.js r180 with the npm package, and later missions split the minified game
code into readable modules. Today's checks prove only that the game boots and
keeps rendering; they would not notice the game looking or playing
differently. This mission adds that safety net **before** any game code
changes.

Before handing off any change, the developer runs the project's full check.
It fails when the game looks or plays differently from the current `main`, and
passes when nothing a player would notice has changed.

**Invariant**: this mission changes nothing players receive. The game script
and page stay byte-identical to the current `main` (proved by the existing
fidelity tests; charter SALT-005).

Decisions: replay comparison DM-01M8YJZ4NMPB67FVNV55BJN3KW (movement replay
exact, firing replay within tolerances); screenshot strictness
DM-01M8YMKHQY4RDZR4TN76C8MB09 (small tolerance, explicit refresh only);
automation DM-01M8YMM2X8CZTJJPJ7XTQKCPHW (amended 2026-12-04: local commands
only — no CI and no commit hook; checks are suggested after committing).

```mermaid
flowchart LR
  C["Change to the game<br/>(e.g. three.js from npm)"] --> K[Full check]
  K --> F[Fidelity: files unchanged where they must be]
  K --> B[Boot: starts, renders, no errors]
  K --> V["Look: fixed scenes vs. reference images"]
  K --> R["Play: scripted replays vs. expected end state"]
  V & R & B & F --> D{"Same for players?"}
  D -->|yes| P[Pass]
  D -->|no| X["Fail with what differs"]
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Catch a visual change (Priority: P1)

The developer changes something that alters how the game looks (a colour, a
material, lighting, the HUD) and runs the full check. It fails and shows which
scene changed and where.

**Why this priority**: Look-and-feel drift is one of the owner's top three
risks (charter SALT-004), and replacing three.js is most likely to show up as
a rendering difference.

**Independent Test**: In a scratch copy, change one stylesheet colour and,
separately, one rendering setting; run the screenshot tests; both fail and
name the affected scenes. Undo; they pass.

**Acceptance Scenarios**:

1. **Given** an unchanged build, **When** the screenshot tests run, **Then** every fixed scene matches its reference image within the agreed tolerance.
2. **Given** a build whose title screen, HUD, pause menu, settings panel or in-game view differs visibly, **When** the screenshot tests run, **Then** the test for that scene fails and produces the actual image, the reference image and a difference image.
3. **Given** an intended visual change, **When** the developer runs the dedicated refresh command, **Then** the reference images are replaced; a normal test run never replaces or creates reference images silently.

---

### User Story 2 - Catch a gameplay change (Priority: P1)

The developer changes something that alters how the game plays (movement
speed, collision, interaction timing, enemy behaviour) and runs the full
check. A scripted replay ends in a different state and the check fails,
naming the values that differ.

**Why this priority**: "Game won't play" is the owner's first risk; the
restructure missions must prove gameplay is unchanged, not only that the game
starts.

**Independent Test**: In a scratch copy, change player movement speed; the
movement replay fails on the final position. Change enemy damage or count; the
firing replay fails on the combat outcome. Undo; both pass.

**Acceptance Scenarios**:

1. **Given** an unchanged build, **When** the movement-and-interaction replay runs (fixed seed, fixed time step, scripted input), **Then** its end state (player position and facing, relays cut, game phase, health) matches the recorded expectation exactly, on every run.
2. **Given** an unchanged build, **When** the firing replay runs, **Then** its outcome (enemies remaining, damage dealt and taken, relays cut, game phase) falls within the recorded tolerances, on every run.
3. **Given** a build whose movement, interaction, combat or game flow behaves differently, **When** the replays run, **Then** at least one replay fails and reports the expected and actual values.

---

### User Story 3 - A full check that stays fast (Priority: P2)

The developer runs the full check before every handoff, including the new
tests, without it becoming slow enough to skip.

**Why this priority**: The current boot check already uses 80–88 s of its
90 s budget; adding tests in sequence would break the budget and invite
skipping (charter SALT-001, SALT-008).

**Independent Test**: Time the boot check and the full check on the
developer's machine from a clean build.

**Acceptance Scenarios**:

1. **Given** the developer's machine, **When** the boot check runs, **Then** it finishes in under 60 seconds.
2. **Given** the developer's machine, **When** the full check runs (build, unit tests, boot, screenshots, replays), **Then** it finishes in under 3 minutes.

---

### User Story 4 - Consistent code and suggested checks after commit (Priority: P3)

Code the project owns (tests, scripts, configuration) has one formatting style
and is linted. Commits stay fast: no hook runs on commit, and the README
suggests running the comparison checks after committing.

**Why this priority**: Later missions add a lot of new code; a shared style
and early feedback keep it reviewable. Less urgent than the safety net itself.

**Independent Test**: Commit a badly formatted test file — the commit succeeds
(no hook) and a subsequent `npm run lint` reports the problems. Commit only
Spec Kitty bookkeeping files; commits are never slowed down or blocked.

**Acceptance Scenarios**:

1. **Given** owned code with formatting or lint errors, **When** the developer runs the suggested checks after committing, **Then** lint/comparisons report the problems in the output.
2. **Given** a commit that touches only Spec Kitty files (`kitty-specs/`, `.kittify/`), **When** it is committed, **Then** no checks run (there is no hook) and the commit is not slowed.
3. **Given** the verbatim game script, **When** formatting or linting runs, **Then** the game script is excluded and never rewritten.

### Edge Cases

- **Non-repeatable scene**: a scene that does not render the same twice in a row under software rendering is left out of the screenshot set and documented, rather than covered by a looser tolerance.
- **Browser update**: a new browser build that shifts rendering slightly stays within tolerance; a larger shift fails and is resolved by an explicit, reviewed refresh of the reference images.
- **Timing**: replay results must not depend on machine speed or load; a replay that passes on an idle machine must also pass on a busy one.
- **Unseeded randomness**: weapon effects use unseeded randomness; only the firing replay is affected and it is compared within tolerances, never exactly.
- **Fonts blocked**: the checks run with the font service blocked, as the boot check does; reference images are made under the same condition.
- **Commit not guarded**: commits never run checks (no hook); the checks are a suggested step after committing, and the full check remains the handoff gate.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status |
|----|-------|------------|----------|--------|
| FR-001 | Fixed-scene screenshots | As the developer, I want the title screen, an in-game view, the pause menu and the settings panel captured with a fixed seed and the fixed test quality, so that the look of the game can be compared between builds. | High | Open |
| FR-002 | Reference comparison with tolerance | As the developer, I want each captured scene compared with a stored reference image within an agreed small tolerance, so that real visual changes fail while rendering noise does not. | High | Open |
| FR-003 | Failure evidence for screenshots | As the developer, I want a failed screenshot comparison to produce the actual, reference and difference images, so that I can see what changed. | High | Open |
| FR-004 | Explicit reference refresh | As the developer, I want reference images created or replaced only by a dedicated command, never by a normal test run, so that an unnoticed change cannot become the new reference. | High | Open |
| FR-005 | Movement-and-interaction replay | As the developer, I want a replay with fixed seed, fixed time step and scripted movement and interaction input whose end state is compared exactly with a recorded expectation, so that changes to movement, collision, interaction or game flow are caught. | High | Open |
| FR-006 | Firing replay | As the developer, I want a replay with scripted firing whose combat outcome is compared within recorded tolerances, so that changes to combat are caught despite unseeded weapon randomness. | High | Open |
| FR-007 | Replay failure detail | As the developer, I want a failed replay to report each expected and actual value that differs, so that I can see what changed. | High | Open |
| FR-008 | Safety net proven to catch changes | As the developer, I want recorded evidence that each new test fails on a deliberate change (made only in a scratch copy) and passes again once it is undone, so that a passing check is meaningful. | High | Open |
| FR-009 | Part of the full check | As the developer, I want the screenshot and replay tests included in the project's full check, so that one command verifies boot, fidelity, look and play. | High | Open |
| FR-010 | Faster boot check | As the developer, I want the boot check's independent tests to run in parallel, so that it fits comfortably inside its time budget. | Medium | Open |
| FR-011 | Formatting and linting for owned code | As the developer, I want one formatter and one linter applied to the project's own tests, scripts and configuration, with the verbatim game script excluded. | Medium | Open |
| FR-012 | Post-commit comparison suggestion | As the developer, I want the README to suggest running the comparison checks after committing (no hook, so commits stay fast), so checks still happen before handoff. | Medium | Open |
| FR-013 | README updated | As the developer, I want the README to explain the new tests, how to read their failures, how to refresh references, and the suggested post-commit comparison run (SALT-007). | Medium | Open |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Screenshot stability | On an unchanged build, the screenshot tests pass 10 out of 10 consecutive runs. | Reliability | High | Open |
| NFR-002 | Replay stability | On an unchanged build, both replays pass 10 out of 10 consecutive runs, including at least 3 runs while the machine is under other load. | Reliability | High | Open |
| NFR-003 | Change detection | Each new test fails in 3 out of 3 runs against its deliberate change (at least one visual and one gameplay change per test). | Reliability | High | Open |
| NFR-004 | Boot check speed | The boot check completes in under 60 seconds on the developer's machine. | Performance | Medium | Open |
| NFR-005 | Full check speed | The full check, from a clean build, completes in under 3 minutes on the developer's machine. | Performance | Medium | Open |
| NFR-006 | Post-commit check speed | The suggested post-commit comparison run (`npm run check`) completes in under 3 minutes on the developer's machine; commits themselves run no checks. | Performance | Medium | Open |
| NFR-007 | Dependency footprint | No more than 3 additional direct development dependencies and no runtime dependencies; each has a stated reason and passes the supply-chain checks (SALT-006, DIRECTIVE_051). | Security | Medium | Open |
| NFR-008 | Reference size | Stored reference images total no more than 5 MB. | Performance | Low | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Game untouched | The game script and page are not changed; the existing fidelity tests still pass with the same recorded hashes (SALT-005). | Technical | High | Open |
| C-002 | Use the game's own hooks | Tests drive and observe the game only through what it already exposes (URL settings, test hooks, game state object, input events); no test-only code is added to the game. | Technical | High | Open |
| C-003 | Exact where possible | The movement-and-interaction replay is compared exactly; tolerances are used only for screenshots and for the firing replay. | Technical | High | Open |
| C-004 | No CI | No CI service or workflow is added; automation is local commands only — no CI and no commit hook (decision DM-01M8YMM2X8CZTJJPJ7XTQKCPHW, amended 2026-12-04). | Business | Medium | Open |
| C-005 | Existing toolchain | Build with the project's existing tools (Vite, Vitest, Playwright, npm); new tools only for formatting and linting. | Technical | Medium | Open |
| C-006 | Owner playtest | The mission closes after the owner's playtest of the unchanged game or an explicit waiver (SALT-002). | Business | Medium | Open |

### Key Entities

- **Scene**: a fixed, named view of the game (title, in-game, pause, settings) reached by URL settings and scripted input, captured as an image.
- **Reference image**: the stored, reviewed image a scene is compared with.
- **Replay**: a named script of timed inputs played with a fixed seed and fixed time step.
- **Expected end state**: the recorded values a replay must end with, exact (movement replay) or with tolerances (firing replay).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every deliberate visual or gameplay change used as evidence (at least 4) is caught by the full check; zero false failures in 10 runs of an unchanged build.
- **SC-002**: The full check, including the new tests, finishes in under 3 minutes; the boot check alone in under 60 seconds.
- **SC-003**: The next mission (three.js from npm) can rely on this check alone, plus the owner's playtest and benchmark, to show nothing changed for players.
- **SC-004**: A developer can find out what changed from a failure report without rerunning anything: images for look, values for play.

## Assumptions

- The game's `dt` URL setting fixes the time step per frame, and the game state object exposed for testing gives access to player, level and enemy state; verified in planning against the script.
- Software rendering in the headless browser produces repeatable images for most scenes at the fixed test quality; any scene that does not is excluded (edge case above).
- The owner's machine is the reference environment for timings; reference images are made in the same pinned browser the boot check uses.
- Deliberate changes used as evidence are made only in a scratch copy of the build output or game script and never committed.

## Out of Scope

- Replacing three.js with the npm package (next mission).
- De-minifying or splitting the game code.
- Any gameplay, visual or audio change, including the unused melee and Q bindings.
- CI services and remote hosting.
- Performance benchmarking changes (`npm run bench` stays as is).

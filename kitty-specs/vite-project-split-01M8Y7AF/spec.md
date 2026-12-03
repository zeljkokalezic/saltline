# Mission Specification: Split Saltline into a Vite project

**Mission Branch**: `feat/vite-project-split`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "split index.html into a Vite project"

## Intent Summary (confirmed 2026-12-03)

The developer (the project owner) wants to stop editing one 1.4 MB captured
HTML file with no safety net. This mission turns Saltline into a standard
project with a dev server, a production build, a test runner, and an automated
boot check, by splitting the page into its HTML shell, stylesheet and game
script. The game script is a minified bundle in which three.js and the game
code are already merged; it is carried over **unchanged**. Untangling it is
explicitly deferred to later missions (decision DM-01M8Y7BF3EE41Z58GYG86MB6MF).

**Invariant**: players notice no difference. Gameplay, visuals, controls,
saved settings, URL settings and frame rate are unchanged (charter SALT-005).
The one intended difference is removal of the artifact "Version 8 · the
one-shotted build" banner (decision DM-01M8Y7F3W2PFYR499KGN1SD1XP).

```mermaid
flowchart LR
  A["index.html (captured, c27501f)<br/>HTML shell + inline CSS + inline minified script + artifact banner"]
  A -->|split| B[Page shell]
  A -->|split| C[Stylesheet]
  A -->|"split, unchanged"| D[Game script]
  A -.->|removed| E[Artifact version banner]
  B & C & D --> F["Project: dev server · production build · tests · boot check"]
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Develop and build the game as a project (Priority: P1)

The developer clones the repo, installs dependencies, starts a local dev
server and plays the game, then produces a production build that plays the
same when served statically.

**Why this priority**: Every later gameplay mission depends on a working
project layout with a dev loop and a deployable build.

**Independent Test**: From a clean checkout, run install, dev and build; open
both the dev URL and the served build and play a round.

**Acceptance Scenarios**:

1. **Given** a clean checkout, **When** the developer installs dependencies and starts the dev server, **Then** the game boots to its title screen and is playable in the browser.
2. **Given** a clean checkout, **When** the developer runs the production build, **Then** a self-contained static output folder is produced and, when served by any static file server, the game boots and plays identically to the captured page.
3. **Given** the built output is served from a sub-path (e.g. `/saltline/`), **When** the page is opened, **Then** all game files load and the game boots.

---

### User Story 2 - Automatically prove the game still boots (Priority: P1)

The developer (or an agent) runs one command that opens the game in a
headless browser and reports pass/fail on whether it boots, renders and keeps
running without errors.

**Why this priority**: Charter SALT-001 requires this check before any change
is handed off; without it, later missions have no safety net.

**Independent Test**: Run the boot-check command against the build; then
deliberately break the game script and confirm the check fails.

**Acceptance Scenarios**:

1. **Given** a working build, **When** the boot check runs, **Then** it passes only if the game signals ready, reports no fatal error, logs no console errors or uncaught exceptions, and keeps advancing frames for a sustained period.
2. **Given** a build where the game throws during boot, **When** the boot check runs, **Then** it fails and reports the error text.
3. **Given** the boot check runs, **When** the game is started in its non-interactive autostart mode with a fixed seed and audio off, **Then** the check reaches the in-game state without manual input.

---

### User Story 3 - A ready place for game-logic tests (Priority: P2)

The developer can run a unit-test command that already works, so the first
mission that extracts readable game logic can add tests immediately.

**Why this priority**: Required by the charter's testing policy but not
exercised until code is untangled.

**Independent Test**: Run the unit-test command on a clean checkout; it
passes with at least one example test.

**Acceptance Scenarios**:

1. **Given** a clean checkout, **When** the developer runs the unit-test command, **Then** it executes and passes.

---

### User Story 4 - Verify nothing changed for players (Priority: P1)

The owner compares the new project against the captured page and confirms the
game looks, plays and performs the same.

**Why this priority**: SALT-005 makes behaviour preservation the non-negotiable
rule of this mission; SALT-002 requires the owner's playtest.

**Independent Test**: Run the built-in benchmark mode on the captured page and
the new build on the same machine; playtest both side by side.

**Acceptance Scenarios**:

1. **Given** the captured page (commit `c27501f`) and the new build on the same machine, browser and settings, **When** both run the built-in benchmark mode, **Then** frame times are within the threshold in NFR-001.
2. **Given** the owner playtests the new build, **When** they compare title screen, menus, HUD, controls, settings and a full round with the captured page, **Then** they observe no differences other than the removed artifact banner.
3. **Given** settings were saved in the browser while playing the captured page from the same origin, **When** the new build is opened from that origin, **Then** those settings still apply.

### Edge Cases

- **Offline / fonts blocked**: with the font service unreachable, the game still boots and plays using fallback fonts.
- **Sub-path hosting**: the build works when served from a folder other than the site root (User Story 1, scenario 3).
- **URL settings**: `?autostart`, `?seed`, `?q`, `?noaudio`, `?shot`, `?bench` and `#bench` behave exactly as on the captured page.
- **Touch / small screens**: touch controls, safe-area insets and small-screen layouts are unchanged.
- **Headless WebGL**: the boot check must work in a headless browser that renders WebGL in software; if WebGL is unavailable the check fails clearly rather than passing vacuously.
- **Boot failure display**: the game's existing on-screen boot/fatal error display still appears when the game fails to start.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status |
|----|-------|------------|----------|--------|
| FR-001 | Project dev server | As the developer, I want a single command that serves the game locally with live reload of the page shell and stylesheet so that I can iterate on the game. | High | Open |
| FR-002 | Production build | As the developer, I want a single command that produces a static output folder containing everything needed to play, so that the game can be hosted on any static host. | High | Open |
| FR-003 | Separate page shell | As the developer, I want the page markup in its own file, free of inline styles and scripts from the capture, so that structure changes are reviewable. | High | Open |
| FR-004 | Separate stylesheet | As the developer, I want the game's CSS (the captured `game/ui.css` block) in its own file, unchanged in content, so that UI styling changes are reviewable. | High | Open |
| FR-005 | Game script carried over unchanged | As the developer, I want the minified game script (three.js + game code) stored as its own file with content byte-identical to the captured inline script, so that behaviour is provably preserved. | High | Open |
| FR-006 | Artifact banner removed | As the player, I want the "Version 8 · the one-shotted build / Back to the updated version" banner and its script removed, because it belongs to the artifact viewer, not the game. | High | Open |
| FR-007 | Automated boot check | As the developer, I want one command that loads the built game in a headless browser (autostart, fixed seed, audio off) and fails on any console error, uncaught exception, fatal game error, missing ready signal, or stalled frames, so that every change is verified (SALT-001). | High | Open |
| FR-008 | Boot check catches breakage | As the developer, I want evidence that the boot check fails when the game is broken, so that a passing check is meaningful. | High | Open |
| FR-009 | Unit-test runner ready | As the developer, I want a working unit-test command with one example test, so that future extracted game logic can be tested at once. | Medium | Open |
| FR-010 | Performance comparison procedure | As the owner, I want a documented, repeatable way to compare built-in benchmark frame times between the captured page and the new build, so that I can confirm no frame-rate regression (SALT-003). | High | Open |
| FR-011 | README updated | As the developer, I want the README to explain how to install, run, build, run tests and the boot check, run the benchmark comparison, play (including controls and URL settings), and where the original capture lives in history (SALT-007). | Medium | Open |
| FR-012 | Original capture recoverable | As the owner, I want the original single-file page to remain retrievable from git history (commit `c27501f`) and referenced in the README, so that behaviour can always be compared against it. | Medium | Open |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | No frame-rate regression | Median frame time in built-in benchmark mode for the new build is within 5% of the captured page on the same machine, browser, quality setting and seed (3 runs each, median of medians). | Performance | High | Open |
| NFR-002 | Startup time not worse | Time from navigation to the game's ready signal for the built game is no more than 10% slower than the captured page under the same conditions (median of 3 runs). | Performance | High | Open |
| NFR-003 | Boot check reliability | The boot check passes 10 out of 10 consecutive runs on an unchanged build, and fails 3 out of 3 runs on a build with a deliberately injected boot error. | Reliability | High | Open |
| NFR-004 | Boot check speed | The boot check completes in under 90 seconds on the developer's machine, including browser start-up. | Performance | Medium | Open |
| NFR-005 | Offline capable | With all network access except the local server blocked, the built game reaches ready with zero console errors attributable to game files (font fallback only). | Reliability | High | Open |
| NFR-006 | Download size | Total size of the built output's game files (excluding fonts) is no more than 5% larger than the captured `index.html` (≈1.42 MB). | Performance | Medium | Open |
| NFR-007 | Dependency footprint | No more than 4 direct development dependencies are added, and no runtime dependencies; each has a stated reason in the README or plan (SALT-006, DIRECTIVE_051). | Security | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Tooling fixed by charter | Use Vite as dev server and bundler, Vitest for unit tests, Playwright for the boot check, and npm as package manager. | Technical | High | Open |
| C-002 | No game-code changes | The game script's content is not edited, re-minified, transpiled or reordered in any way that alters its behaviour; three.js stays inside it at r180. Separating three.js or de-minifying is out of scope. | Technical | High | Open |
| C-003 | No gameplay or visual changes | No gameplay, visual, audio, control or settings changes, other than removing the artifact banner (SALT-005). | Business | High | Open |
| C-004 | Static, no backend | The built output is a static site; the font service remains the only runtime network dependency (SALT-006). | Technical | High | Open |
| C-005 | Owner playtest closes the mission | The mission is not done until the owner has playtested the new build against the captured page or explicitly waived it (SALT-002). | Business | High | Open |

### Key Entities

- **Captured page**: the original single-file `index.html` at commit `c27501f`; the reference for all "unchanged" comparisons.
- **Game script**: the minified bundle containing three.js r180 and the game code; carried over byte-identical.
- **Game test hooks**: signals the game already exposes for automation: a ready flag, a fatal-error value, an error list, a frame counter, and URL settings (autostart, seed, quality, noaudio, shot, bench).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From a clean checkout, the developer goes from clone to playing the game locally with 3 documented commands or fewer.
- **SC-002**: The automated boot check gives a correct pass/fail verdict in 100% of the reliability runs in NFR-003.
- **SC-003**: Benchmark frame times and startup time of the new build are within 5% and 10% respectively of the captured page (NFR-001, NFR-002).
- **SC-004**: In the owner's side-by-side playtest, zero player-visible differences are found other than the removed artifact banner.
- **SC-005**: A later change to the page shell or stylesheet shows up as a diff of only the lines changed, instead of a change to a 1.4 MB file.

## Assumptions

- The root `index.html` can be replaced by the project's entry page because the original stays in git history (`c27501f`) and is referenced from the README.
- Moving the misplaced `<title>` element into the document head is a markup correction with no player-visible effect, and is allowed under C-003.
- The `claude:viewport-fit-sides` meta tag is artifact-viewer metadata; keeping or dropping it has no effect outside the viewer. The plan decides, and records the choice.
- Headless Chromium with software WebGL is available on the developer's machine for the boot check.
- Benchmark comparisons are run by the owner on their own machine; absolute frame times are not compared across machines.

## Out of Scope

- Separating three.js from the game code, or using the npm `three` package (later mission).
- De-minifying or reconstructing the game code into readable modules (later mission).
- Unit tests of actual game logic (no readable logic exists yet).
- Any gameplay, content or visual change.
- Deployment to a specific host.

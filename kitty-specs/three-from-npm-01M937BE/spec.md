# Mission Specification: three.js from npm

**Mission Branch**: `feat/three-from-npm`
**Created**: 2026-12-05
**Status**: Draft
**Input**: User description: "Replace the three.js r180 embedded in the minified game script with the npm `three` package, with no player-visible change (SALT-005). Fold in the behaviour-safety-net mission review recommendations (kitty-specs/behaviour-safety-net-01M8YJY4/mission-review.md RISK-1 and open items): movement replay must pass unrefreshed; any screenshot refresh needs recorded diff inspection and owner sign-off; no replay/screenshot refresh in the same commit as the library swap. Mission branch: feat/three-from-npm."

## Intent Summary (confirmed 2026-12-05)

The project owner and the agents working on Saltline want three.js to come
from the official npm package instead of the copy baked into the minified game
script. This is the first step towards readable game code. Players must notice
no difference (charter SALT-005).

Before anything changes, the current `main` is checked once more to set a
baseline. The embedded three.js is then removed from the game script, and the
game code takes three.js, including the one bundled add-on, from the npm
package pinned to r180. The build bundles them together. In the same mission,
the game code's references to three.js get three.js's own readable names. The
rest of the game code stays minified and is otherwise unchanged. The full
check passes, and the movement replay passes **without** being refreshed. The
owner then benchmarks and playtests the result, including mouse, touch and
gamepad input, which the automated checks do not cover.

**Invariant**: nothing a player can see, hear, do or have saved changes, and
the three.js version stays r180.

Decisions: game script shape DM-01M937D7WP3C00DK6Y8X8XRE45 (swap plus readable
three.js names; everything else stays minified); embedded copy differs from
official r180 DM-01M937E0MA27ZEPQ299G4AQ0MF (stop and ask the owner); open
items from the previous mission's review folded in DM-01M937GZ73MH59F4R7VG7AK42H
(baseline check on `main`, Biome warnings, frame-driver note).

```mermaid
flowchart LR
  B["Baseline: full check on main"] --> S["Swap: game code takes three.js r180 from npm"]
  S --> N["Readable three.js names in game code"]
  N --> K{"Full check"}
  K -->|"movement replay passes unrefreshed,<br/>screenshots and firing replay pass"| P["Owner benchmark + playtest"]
  K -->|"a difference appears"| X["Stop: report to owner"]
  X -->|"owner signs off a reviewed refresh<br/>(separate commit)"| K
  P --> D[Done]
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Game runs on three.js from npm, unchanged for players (Priority: P1)

The owner builds and plays Saltline after the swap. The game loads, looks,
sounds and plays exactly as before, but the three.js code in the built game
now comes from the official npm package at r180. The game script no longer
carries its own copy.

**Why this priority**: This is the mission's purpose. Every later restructuring
step depends on three.js being an ordinary, versioned dependency.

**Independent Test**: Build the game, run the full check, and confirm the
built output holds exactly one copy of three.js, identified as the npm package
r180, and no leftover embedded copy.

**Acceptance Scenarios**:

1. **Given** the swapped build, **When** the full check runs, **Then** it exits successfully: the build, lint, unit tests, boot check, screenshot tests and both replays pass.
2. **Given** the swapped build, **When** the built output is inspected, **Then** it contains exactly one copy of three.js, and that copy is the npm package pinned to r180.
3. **Given** the game source after the swap, **When** it is inspected, **Then** the embedded copy of three.js has been removed and the game code reaches three.js (and the add-on) only through the npm package.
4. **Given** the swapped build, **When** the owner plays it with keyboard, mouse, touch and gamepad, **Then** the owner reports no difference from the current `main`.

---

### User Story 2 - Readable three.js names in the game code (Priority: P1)

An agent or the owner reading the game code sees three.js used under its own
public names (for example `Color` rather than `Ve`). This is the first small
step towards readable game code. Everything else in the game code stays as it
was.

**Why this priority**: The owner chose to take this step in the same mission
(DM-01M937D7WP3C00DK6Y8X8XRE45). It makes the next de-minifying missions
cheaper and makes the swap reviewable.

**Independent Test**: List every three.js item the game code uses and confirm
each is referred to by its three.js public name. Confirm that the game code is
otherwise unchanged from the captured script, apart from what the swap itself
requires.

**Acceptance Scenarios**:

1. **Given** the game code after the mission, **When** its uses of three.js are listed, **Then** every one uses three.js's public name, and none uses a minified alias.
2. **Given** the game code after the mission, **When** a repeatable check compares it with the captured game code, **Then** the only differences are the removed embedded copy of three.js, the renamed three.js references, and the changes the swap needs to load three.js from the package.
3. **Given** the game code's own runtime adjustments to three.js (for example its changes to built-in shader code), **When** the game runs on the npm package, **Then** those adjustments still take effect, as the unchanged screenshots and replays show.

---

### User Story 3 - Differences are caught and handled under owner control (Priority: P1)

When something differs after the swap, whether a pixel shift in a screenshot,
a different replay value, or an embedded three.js that turns out not to be the
official r180, the work stops and the owner decides. Reference images and
replay expectations are never refreshed quietly to make the check pass.

**Why this priority**: The previous mission's review (RISK-1) found that a
refresh accepts every difference at once, wanted or not. This mission is the
change most likely to tempt one.

**Independent Test**: Read the mission's history and confirm that no refresh
of references or expectations happened without recorded inspection and owner
sign-off. Confirm that the movement replay expectation is unchanged, and that
no refresh shares a commit with the library swap.

**Acceptance Scenarios**:

1. **Given** the swapped build, **When** the movement replay runs, **Then** it passes against the expectation recorded before this mission, without any refresh.
2. **Given** a screenshot that differs after the swap, **When** a refresh is considered, **Then** the actual, reference and difference images are inspected, the findings and the owner's sign-off are recorded in the mission, and only then is the refresh committed.
3. **Given** any refresh of reference images or replay expectations, **When** the commit history is inspected, **Then** the refresh is in its own commit, separate from every commit that changes how three.js is supplied.
4. **Given** that research or implementation finds the embedded three.js differs from the official r180 release, **When** that difference is found, **Then** work stops and the difference and its effect are reported to the owner, who decides before work continues.

---

### User Story 4 - A trustworthy baseline and a cleaner check (Priority: P2)

Before the swap, the owner can see that the full check passes on the current
`main` on this machine. By the end of the mission, lint has no warnings and
fails on any new one. The previous mission's documentation also says plainly
that mouse events have no effect under the frame driver.

**Why this priority**: These are the open items from the previous mission's
review (RISK-5, RISK-4, DRIFT-1), which the owner chose to fold in
(DM-01M937GZ73MH59F4R7VG7AK42H). The baseline must exist before the swap so
that any later failure is clearly caused by the swap.

**Independent Test**: The recorded baseline run of the full check on `main`
exists and passed. Linting reports zero warnings, and a deliberately added
warning makes lint fail. Both documents contain the mouse-events note.

**Acceptance Scenarios**:

1. **Given** a fresh install of the locked dependencies on `main`, **When** the full check runs before any swap work, **Then** it passes, and the run is recorded with its commit and result.
2. **Given** the mission's final state, **When** lint runs, **Then** it reports zero warnings.
3. **Given** a change that introduces a lint warning, **When** lint or the full check runs, **Then** it fails.
4. **Given** the previous mission's data model and frame-driver contract, **When** they are read, **Then** each says that mouse events have no effect under the frame driver, and why.

### Edge Cases

- **Embedded copy is not official r180**: the embedded library may carry local patches, a different build, or only part of three.js. Any such difference stops the work and goes to the owner (DM-01M937E0MA27ZEPQ299G4AQ0MF). It is never silently reproduced or silently dropped.
- **Two copies of three.js**: the add-on or the game code could end up with its own separate copy of three.js. The built output must contain exactly one, or the game's runtime adjustments may apply to one copy while rendering uses the other.
- **Runtime adjustments to three.js**: the game changes some three.js built-in shader code while it runs. These changes must reach the copy that renders.
- **Rendering differences from minification**: the npm package is minified by the project's build rather than by the original bundler. Results could differ by floating-point detail. Any such difference shows up in the screenshots or replays and is treated as a difference for the owner to decide on (User Story 3).
- **Firing replay variation**: the firing replay already varies within recorded tolerances because of unseeded randomness. A result inside its tolerances is not a difference. A result outside them is.
- **Test hooks and settings**: the URL settings, the test hooks and game state the checks rely on, and the saved-settings keys must behave exactly as before.
- **Offline play**: the built game must still run with the font service blocked, and with no network access besides fonts (SALT-006).
- **Stale local install**: on this machine, `node_modules` lacks the linter that `npm run check` needs. The baseline is taken only after a clean install of the locked dependencies.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status |
|----|-------|------------|----------|--------|
| FR-001 | Baseline check on main | As the owner, I want the full check run on the current `main`, after a clean install of the locked dependencies and before any swap work, with its commit and result recorded in the mission, so that later failures can be attributed to this mission (RISK-5). | High | Open |
| FR-002 | three.js from the npm package | As the owner, I want the game to take three.js from the official npm package pinned exactly to r180, so that three.js is an ordinary, versioned dependency. | High | Open |
| FR-003 | Embedded copy removed | As the owner, I want the copy of three.js embedded in the game script removed, so that the game code reaches three.js only through the npm package. | High | Open |
| FR-004 | Add-on from the same package | As the owner, I want the three.js add-on the game uses (geometry merging) taken from the same npm package, so that no three.js code stays embedded. | High | Open |
| FR-005 | Exactly one copy of three.js | As the owner, I want the built game to contain exactly one copy of three.js, with an automated check that fails otherwise, so that the game's runtime adjustments and rendering use the same library. | High | Open |
| FR-006 | Readable three.js names | As a reader of the game code, I want every three.js item the game code uses referred to by three.js's public name instead of a minified alias, so that the game code starts to become readable (DM-01M937D7WP3C00DK6Y8X8XRE45). | High | Open |
| FR-007 | Rest of the game code unchanged | As the owner, I want a repeatable automated check showing that the game code matches the captured game code except for the removed embedded copy, the renamed three.js references, and the changes needed to load three.js from the package. This check replaces the current byte-for-byte check of the game script. | High | Open |
| FR-008 | Movement replay passes unrefreshed | As the owner, I want the movement replay to pass against the expectation recorded before this mission, with its expectation file unchanged, so that gameplay is shown to be identical independently of rendering (RISK-1a). | High | Open |
| FR-009 | Screenshot refresh only with inspection and sign-off | As the owner, I want any refresh of the reference images to happen only after the actual, reference and difference images have been inspected and my sign-off recorded in the mission, so that no unwanted visual change is accepted (RISK-1b). | High | Open |
| FR-010 | Refresh separate from the swap | As the owner, I want any refresh of reference images or replay expectations committed on its own, never in a commit that changes how three.js is supplied, so that each can be reviewed and reverted alone (RISK-1c). | High | Open |
| FR-011 | Stop on non-official three.js | As the owner, I want any difference found between the embedded three.js and the official r180 release reported to me with its effect, and work stopped until I decide, so that no library change slips in unnoticed (DM-01M937E0MA27ZEPQ299G4AQ0MF). | High | Open |
| FR-012 | Runtime adjustments preserved | As the owner, I want the game's own runtime adjustments to three.js (for example to built-in shader code) to keep taking effect on the npm package, so that shadows and other adjusted effects look unchanged. | High | Open |
| FR-013 | Lint warnings cleared and enforced | As the owner, I want the existing lint warnings cleared and lint made to fail on any warning, including inside the full check, so that new warnings cannot accumulate (RISK-4). | Medium | Open |
| FR-014 | Frame-driver mouse note | As a future replay author, I want the previous mission's data model and frame-driver contract to state that mouse events have no effect under the frame driver, and why, so that I do not write replay steps that silently do nothing (DRIFT-1). | Low | Open |
| FR-015 | Owner benchmark | As the owner, I want to run the benchmark comparing the build before and after the swap on my machine, with the results recorded, so that frame rate is shown not to regress (SALT-003). | High | Open |
| FR-016 | Owner playtest | As the owner, I want handoff notes telling me exactly how to playtest the swapped build, including mouse, touch and gamepad, and my reported result or waiver recorded, so that the mission closes on a human check (SALT-001, SALT-002). | High | Open |
| FR-017 | README and decision notes current | As the owner, I want the README to describe where three.js now comes from, how the build treats the game script, the replaced fidelity check, the lint rule and the refresh rules, and a short decision note recording the move to npm three.js (SALT-007). | Medium | Open |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Unchanged look | On the swapped build, all four screenshot scenes pass against the reference images recorded before this mission, under the existing tolerance, in 10 out of 10 consecutive runs. Any refresh that is needed instead follows FR-009 and FR-010. | Reliability | High | Open |
| NFR-002 | Unchanged play | On the swapped build, the movement replay matches its pre-mission expectation exactly in 10 out of 10 runs, and the firing replay stays within its pre-mission tolerances in 10 out of 10 runs. | Reliability | High | Open |
| NFR-003 | No frame-rate regression | In the owner's benchmark, the swapped build's median frame time is within +5% of the pre-swap game's (the benchmark's own verdict), and the 99th-percentile frame time is recorded for both. Draw calls and triangles in the fixed in-game test scene are identical to the pre-swap baseline. | Performance | High | Open |
| NFR-004 | Download size | The built game's script, after the swap, is no more than 10% larger than the current game script (1,391,985 bytes). | Performance | Medium | Open |
| NFR-005 | Check speed | The full check still finishes in under 3 minutes, and the boot check alone in under 60 seconds, on the owner's machine. | Performance | Medium | Open |
| NFR-006 | Dependency footprint | Exactly one new dependency, `three`, at exact version 0.180.0 from the official npm registry. It has no install-time scripts, its publish dates are recorded, and the supply-chain check is recorded in the mission (SALT-006, DIRECTIVE_051). No other new dependencies. | Security | High | Open |
| NFR-007 | Lint cleanliness | Lint reports 0 warnings and 0 errors at the end of the mission. | Maintainability | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | No player-visible change | No gameplay, visual, audio, control, settings, URL-setting or saved-data change (SALT-005). | Business | High | Open |
| C-002 | three.js stays at r180 | The npm package is pinned exactly to r180. Upgrading is a separate, explicit decision (SALT-005). | Technical | High | Open |
| C-003 | Minimal de-minifying | Only the game code's references to three.js are renamed. All other game code stays as it was. Further de-minifying or splitting into modules belongs to later missions. | Technical | High | Open |
| C-004 | Static and offline | The build stays a static site. Fonts remain the only runtime network dependency, and the game works offline with fallback fonts (SALT-006). | Technical | High | Open |
| C-005 | Existing toolchain | Vite, Vitest, Playwright, Biome and npm stay the tools. No CI and no commit hook are added. | Technical | Medium | Open |
| C-006 | Benchmark unchanged | The benchmark's method is not changed. Only its results are recorded. | Technical | Low | Open |
| C-007 | Owner playtest closes work | A work package is done only after the owner playtests it or explicitly waives the playtest, with any waiver and its reason recorded (SALT-002). | Business | High | Open |

### Key Entities

- **Game script**: today, the single minified file that holds both three.js r180 and the game code. After the mission, it holds the game code only, and the build combines it with the npm package.
- **Captured game code**: the game code as captured at `c27501f`. It is the reference for "unchanged apart from three.js references".
- **three.js reference**: a place in the game code that uses something from three.js (a class, a constant, the add-on, or a built-in shader chunk).
- **Baseline run**: the recorded full-check run on `main` before any swap work.
- **Refresh**: replacing reference images or replay expectations with newly measured ones. It is allowed only with inspection and owner sign-off, and only in its own commit.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner plays the swapped build and reports no difference from the current game across keyboard, mouse, touch and gamepad.
- **SC-002**: Zero three.js code remains embedded in the game code, and the built game contains exactly one copy of three.js, at r180.
- **SC-003**: 100% of the game code's uses of three.js carry three.js's public names.
- **SC-004**: The movement replay passes unrefreshed, and every refresh made, if any, has recorded inspection and owner sign-off in its own commit.
- **SC-005**: Median frame time stays within 5% of the pre-swap game, and the built game is at most 10% larger.
- **SC-006**: The full check passes with zero lint warnings, both on `main` before the swap (baseline) and at mission end.

## Assumptions

- The embedded library is official three.js r180 as bundled by esbuild (422 public exports, revision marker "180"). Planning verifies this against the npm package, and FR-011 applies if it is not.
- The game code uses only three.js's public exports, the shared built-in shader chunks, and one add-on (geometry merging). Planning confirms the complete list.
- Bundling the npm package through the project's build gives behaviour identical to the embedded copy. The screenshots, replays and playtest are the evidence.
- The owner's machine is the reference for benchmark and timing figures, as in the previous missions.
- The mouse-events note is a documentation change to the previous mission's artifacts. It is made on the planning branch, not on a lane branch.

## Out of Scope

- De-minifying or splitting any game code beyond the three.js references.
- Upgrading three.js beyond r180.
- Any gameplay, visual, audio or control change.
- CI services, commit hooks and remote hosting.
- Changes to how the benchmark measures.
- Automated tests for mouse, pointer lock, touch or gamepad input (still covered by the owner's playtest).

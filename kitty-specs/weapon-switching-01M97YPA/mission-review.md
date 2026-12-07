# Mission Review Report: weapon-switching-01M97YPA

**Reviewer**: claude (orchestrator; note the independence caveat in RISK-1)
**Date**: 2026-12-07
**Mission**: `weapon-switching-01M97YPA`, "Second weapon and weapon switching"
**Baseline commit**: `d4494cdd8b6b787d281d55b6773f1e76aacda914`
**HEAD at review**: `5c4cd9a` on `feat/weapon-switching` (mission merge `d279677`)
**WPs reviewed**: WP01..WP09, all `done`

---

## Gate Results

`npm run check` was run on the merged branch twice: after the merge (exit 0) and at `9b59f04` (exit 0, 83 s). Each
run covers the build, biome, 311 vitest tests and 32 Playwright tests. The `9b59f04` run rendered every project on the GPU.

### Gate 1: Contract tests
- Command: `tests/contract/`
- Result: **N/A**. Saltline has no `tests/contract/` suite; that gate belongs to the Spec Kitty repository.
  The mission's contracts (`contracts/arsenal-api.md`, `input-bindings.md`, `fidelity-repin.md`) are exercised by
  `tests/e2e/weapons.spec.js`, `tests/unit/weapon-switch-state.test.js` and `tests/unit/binding-names.test.js`, all green.

### Gate 2: Architectural tests
- Command: `tests/architectural/`
- Result: **N/A**. There is no such suite here (`move-task` reports `tests.architectural` as not importable). The
  closest equivalents, biome with `--error-on-warnings` and the four lint bug-check rules pinned by
  `tests/unit/lint-rules.test.js`, pass.

### Gate 3: Cross-repo E2E
- Result: **N/A**. This is a single-repository static game with no cross-repo or SaaS behaviour.

### Gate 4: Issue matrix
- File: none. `spec.md` references no GitHub issues (0 `#N` hits), and the merge reported
  "No issue references discovered, nothing to enforce".
- Result: **PASS** (vacuous).

---

## FR Coverage Matrix

| FR ID | Description (brief) | WP | Test(s) | Adequacy | Finding |
|-------|---------------------|----|---------|----------|---------|
| FR-001 | Carry both, rifle drawn at start | WP02/WP03 | unit `starts with the rifle drawn`; e2e `title screen … Deploy draws the rifle` | ADEQUATE | — |
| FR-002 | Pistol model in the gloved hands | WP04 | none on shape; e2e draws it and counts render stats | PARTIAL | RISK-2; owner playtest |
| FR-003 | One shot per press | WP03/WP04 | e2e `holding the trigger fires exactly one pistol shot` | ADEQUATE | — |
| FR-004 | ~34 damage | WP04 | e2e `a pistol shot requests 34 damage and a rifle shot 26` | ADEQUATE | DRIFT-1 (labelled FR-006) |
| FR-005 | ≤ 6 shots/s | WP04 | e2e `fast taps are capped`; `five taps 12 frames apart fire five shots` | ADEQUATE | DRIFT-1 (second labelled FR-004) |
| FR-006 | 12 + 48, shared reload input | WP04 | e2e `2 draws the pistol … 12 / 48`; `reloading uses the pistol reserve` | ADEQUATE | — |
| FR-007 | Ammo kept per weapon | WP03 | e2e `each weapon keeps its own counts`; `20 switches … lose no rounds` | ADEQUATE | — |
| FR-008 | Aim down the pistol sights | WP04 | none in the suite; ADS centring measured by probes in review cycles 3–5 | PARTIAL | owner playtest |
| FR-009 | `1` / `2` direct, own key no-op | WP02/WP06 | e2e `1, 2, Q and the wheel …`; `1 with the rifle drawn changes nothing`; unit Rule 2 | ADEQUATE | DRIFT-1 (labelled FR-013) |
| FR-010 | `Q` and wheel toggle | WP06 | e2e `1, 2, Q and the wheel each draw the expected weapon` | ADEQUATE | — |
| FR-011 | Gamepad LB toggle | WP06 | **none** | MISSING | DRIFT-2; owner playtest |
| FR-012 | Touch SWAP button | WP06 | e2e `SWAP lies inside the viewport, overlaps no other button and switches weapons` | ADEQUATE | — |
| FR-013 | Draw times, no fire mid-draw | WP02 | unit `fire-ready on the 27th/45th frame`; e2e `ready within 0.5 s … 0.8 s`; `no shot during a draw` | ADEQUATE | — |
| FR-014 | Switch cancels reload safely | WP03 | e2e `switching mid-reload cancels it with no rounds lost` | ADEQUATE | — |
| FR-015 | Only during play | WP02 | e2e `while paused`, `on the title screen`; unit `not playing` | ADEQUATE | — |
| FR-016 | Auto-switch on fully empty rifle | WP02/WP03 | e2e ×3 and unit ×8 (positive and each negative condition) | ADEQUATE | — |
| FR-017 | Restart refills both | WP03 | e2e `restarting the mission refills both weapons and draws the rifle` | ADEQUATE | — |
| FR-018 | HUD names weapon and counts | WP03 | e2e `2 draws the pistol, the HUD names it and its counts are 12 / 48` | ADEQUATE | — |
| FR-019 | Distinct pistol shot sound | WP05 | unit `variant N generates a valid, shorter, distinct report` | ADEQUATE (signal level) | owner playtest for audibility |
| FR-020 | Controls documented | WP06/WP08 | none automated; WP08 review checked README against `input.js` and the panel | PARTIAL (docs) | — |

Every FR is recorded `pass` in `acceptance-matrix.json` (overall `pass`). FR-002, FR-008, FR-011 and FR-019 rest on
the owner's playtest of 2026-12-07.

**NFRs.** NFR-002: the unit test `step returns the same result object every call` and the pistol's per-frame scratch
vectors, allocated once (`pistol-viewmodel.js:440-445`), cover it, and `disposePistol` releases geometries and materials.
NFR-003: on the merged code the `replay` and `stats` projects passed, and the `visual` project passed against the
**pre-mission SwiftShader references** before they were re-recorded. NFR-004: the gate. NFR-005: unit "last request
wins" and the e2e switch tests. NFR-006: met for every listed behaviour (gamepad is not in its list). NFR-001: see
RISK-3.

---

## Drift Findings

### DRIFT-1: Test titles cite the wrong FR numbers

**Type**: PUNTED-FR (traceability only)
**Severity**: LOW
**Spec reference**: FR-004, FR-005, FR-006, FR-009
**Evidence**: `tests/e2e/weapons.spec.js:252`, `five taps 12 frames apart fire five shots (FR-004)`, tests fire rate
(FR-005); `:281`, `a pistol shot requests 34 damage … (FR-006)`, tests damage (FR-004); `:346`,
`1 with the rifle drawn changes nothing (FR-013)`, tests the FR-009 no-op.
**Analysis**: the assertions are right and constrain the behaviour; only the labels are off, apparently from an
earlier FR numbering. Anyone grepping `FR-004` lands on the wrong test. Relabel in a follow-up.

### DRIFT-2: FR-011 (gamepad LB) has no automated test

**Type**: PUNTED-FR
**Severity**: LOW
**Spec reference**: FR-011 (High), NFR-006
**Evidence**: `grep -i "gamepad\|LB\|buttons\[4\]"` over `tests/` returns nothing. The implementation is
`src/game/input/input.js`: `gamepadButtonActions[4] = 'switch'`, fed through the per-device press edge at `:130`.
**Analysis**: NFR-006 lists keyboard and mouse only, so the coverage contract is met. Even so, a High FR is protected
by nothing but the owner's playtest. The first acceptance verdict for FR-011 cited "WP07 e2e gamepad-switch
coverage", which does not exist. It was corrected in `5c4cd9a` to cite the playtest alone. A stubbed
`navigator.getGamepads` e2e test would close this.

---

## Risk Findings

### RISK-1: The last three WP04 commits had no independent code review

**Type**: CROSS-WP-INTEGRATION (process)
**Severity**: MEDIUM
**Location**: `bbd1076` (frame retraced, hip yaw), `1d8d3c1` (sleeves, `sleeveRingStep` in the shared
`gloved-hands.js`), `cb660db` (forearm directions)
**Trigger condition**: WP04 went through 8 review cycles and 6 returns to `planned` (several forced). Cycles 5 and 7
were implemented by the orchestrator. Cycle 5 had an independent reviewer approve it; cycle 7 was approved on the
owner's playtest alone (`review-cycle-8.md`, `reviewer_agent: user`).
**Analysis**: each of the three commits passed `npm run check` and was verified with captures. The one change outside
the pistol, `sleeveRingStep`, defaults to the rifle's 0.0052, and the `stats` project still matches the rifle's draw
calls and triangles exactly. No defect is known; the risk is the missing second pair of eyes on the code.

### RISK-2: The pistol's geometry has no automated coverage

**Type**: BOUNDARY-CONDITION
**Severity**: MEDIUM
**Location**: `src/game/weapons/pistol-geometry.js`, `pistol-viewmodel.js` (hold poses and hand placement)
**Trigger condition**: any later edit to the outline, the grip anchor, the hold poses or `buildGlovedHand`.
**Analysis**: no unit test imports `pistol-geometry.js`. None of the four screenshot scenes shows the pistol. The e2e
specs assert behaviour, not shape. Every shape defect in this mission's history (a void above the grip, a buried
trigger, a 35° idle yaw, forearms cut short at 0.55 scale, 90° wrists) was caught by eye, and only by the owner.
A pistol-drawn hip scene in the `visual` project would catch silhouette and pose regressions. The method is now
written down in `docs/visual-debugging.md`.

### RISK-3: The NFR-001 frame-time evidence predates the final model

**Type**: NFR-MISS (stale evidence)
**Severity**: LOW
**Location**: WP04 Activity Log, 2026-12-07T16:59:50Z
**Trigger condition**: the owner's bench (median frame time 17.8 → 17.5 ms, −1.7%, within the +5% rule) ran on
lane commit `3f42bb2`, before review cycles 2–7 changed the geometry.
**Analysis**: since then the pistol-drawn scene went from 2,872,107 to 2,875,131 triangles (+0.1%), with draw calls
unchanged at 489, so no material change in frame time is expected. Strictly, though, the bench was not re-run on the
final model. The bench recorded no rifle-only run; it used the switching variant
(DM-01M98P1Z9SA8ZBS77ND0FZZS7T).

### RISK-4: The visual references are now tied to this host's GPU

**Type**: BOUNDARY-CONDITION
**Severity**: LOW
**Location**: `playwright.config.js`, `tests/visual/__screenshots__/` (`9b59f04`, after the merge, owner decision)
**Trigger condition**: running `npm run check` on another GPU or driver, or with `PLAYWRIGHT_GPU=0`.
**Analysis**: the four references were re-recorded on the Quadro K2200 through ANGLE/EGL. The refresh changed the
renderer only: the merged build had just passed the SwiftShader references. 40 of 40 repeated GPU comparisons passed
the existing tolerances. On a different card the `visual` project will likely fail until references are recorded on
that card. The config and README say so.

---

## Silent Failure Candidates

| Location | Condition | Silent result | Spec impact |
|----------|-----------|---------------|-------------|
| `src/game/weapons/pistol-viewmodel.js:491-496` | `game.combat.playerShot` throws | `shotHit = null`: the shot shows its tracer and impact at full range and deals no damage, with no error | FR-004 would silently do nothing on an exception. This mirrors the rifle's existing `weapon-viewmodel.js:624-626` idiom, so it is consistent, not new |

The other new `catch {}` blocks in `input.js` wrap pointer-lock and focus calls, both pre-existing patterns, with
no gameplay effect.

---

## Security Notes

| Finding | Location | Risk class | Recommendation |
|---------|----------|------------|----------------|
| `--query` appends user text to the bench URL | `scripts/bench-compare.mjs` (`QUERY_PAIR_PATTERN = /^[A-Za-z0-9_.-]+=[A-Za-z0-9_.-]*$/`) | none: each pair is validated, and a leading `?`/`&` is rejected | — |

No subprocess, shell, network, credential or file-path changes in `src/`. The game remains a static offline site
(C-002: the only `package.json` change is WP09 dropping the retired `check:fidelity` script; no dependency added).

---

## Final Verdict

**PASS WITH NOTES**

### Verdict rationale

All 20 FRs are delivered and recorded as passed. 16 have automated tests that constrain the real behaviour through
the running game or the pure switch-state module; FR-002, FR-008, FR-011 and FR-019 add, or rest on, the owner's
playtest, as C-003 requires. No locked decision or scope boundary (C-004: no pickups, third weapon, melee change,
pre-deploy choice or enemy change) is breached, and C-005 holds: only `Q` changed meaning. NFR-003 was proven on the
merged code against the pre-mission references. There are no security findings and no HIGH or CRITICAL findings.
The two MEDIUM items are process and coverage risks, not defects.

### Open items (non-blocking)

1. Add a pistol-drawn hip scene to the `visual` project (RISK-2).
2. Add a stubbed-gamepad e2e test for LB (DRIFT-2).
3. Relabel the three mis-numbered e2e test titles (DRIFT-1).
4. Re-run the owner bench on the final model when convenient (RISK-3).
5. Pending owner decision (C-001): lighter pistol materials; the model reads very dark at hip.

## Retrospective Reminder

The retrospective was captured at merge: `kitty-specs/weapon-switching-01M97YPA/retrospective.yaml` (commit
`93580fa`; in this repo it lives beside the mission, not under `.kittify/missions/`). Next:

- `spec-kitty retrospect summary` for the cross-mission view (read-only)
- `spec-kitty agent retrospect synthesize --mission weapon-switching-01M97YPA` to inspect proposals (dry-run;
  `--apply` mutates)

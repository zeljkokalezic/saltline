# Mission Review Report: behaviour-safety-net-01M8YJY4

**Reviewer**: claude (post-merge mission review, spec-kitty-mission-review)
**Date**: 2026-12-05
**Mission**: `behaviour-safety-net-01M8YJY4`, Behaviour safety net for Saltline
**Baseline commit**: `2bb30b5` (meta.json `baseline_merge_commit`)
**HEAD at review**: `79440d6` (`main` == `feat/behaviour-safety-net`)
**WPs reviewed**: WP01..WP05 (all `done`)

**Method note**: this is a static review. At the owner's request, no test suite was
re-run during the WP05 review, the acceptance or this review. Every runtime claim below
cites the run recorded in a WP Activity Log or review cycle, not a fresh run.

---

## Gate Results

### Gate 1: Contract tests
- Command: n/a
- Result: **N/A**. This gate runs the spec-kitty repository's own `tests/contract/` suite.
  Saltline has no such suite; its contracts (`contracts/*.md`) are verified through the
  FR trace below.

### Gate 2: Architectural tests
- Command: n/a
- Result: **N/A**. This repo has no `tests/architectural/` suite, for the same reason as
  Gate 1.

### Gate 3: Cross-repo E2E
- Command: n/a
- Result: **N/A**. This is a single-repo mission with no cross-repo behaviour, and no
  `mission-exception.md` is needed.

### Gate 4: Issue matrix
- File: none. `spec.md` references no tracker issues, and the merge gate reported
  "No issue references discovered — nothing to enforce".
- Rows: 0. Empty/`unknown` verdicts: 0. Deferred rows without follow-up: 0.
- Result: **PASS** (nothing to enforce)

---

## Event history

- 99 events. One rejection cycle: WP02 cycle 1 (`threshold: 0.1` hid a 13/255 accent
  change), fixed in `7783dd6` and approved in cycle 2. The single `force` event is the
  standard `in_review → planned` rewind for that rejection, not an override.
- No arbiter approvals, no `ReviewerSelfApproval`, and no WP with 3 or more cycles.
- Retrospective record present: `kitty-specs/behaviour-safety-net-01M8YJY4/retrospective.yaml`
  (runtime post-completion, 2026-12-05T00:25:04Z). `retrospect synthesize` (dry-run):
  0 proposals.

---

## Coverage map (code diff `2bb30b5..HEAD`, outside kitty-specs)

21 files, +3031/−61. Every WP's `owned_files` show a diff. **No diff** in `public/`,
`src/` or `index.html` (C-001 / SALT-005 invariant holds by construction).
`scripts/bench-compare.mjs`, `tests/e2e/boot-check.js`, `tests/e2e/boot.spec.js` and
`tests/unit/fidelity.test.js` changed **only** by the WP04 one-time Biome format
(line wrapping, import order); no logic change.

---

## FR Coverage Matrix

| FR ID | Description (brief) | WP | Test / evidence | Adequacy | Finding |
|---|---|---|---|---|---|
| FR-001 | Four fixed-scene screenshots | WP02 | `tests/e2e/visual.spec.js` (title/in-game/pause/settings; state + DOM asserted before capture) | ADEQUATE | DRIFT-1 (fixed) |
| FR-002 | Reference compare within small tolerance | WP02 | `toHaveScreenshot` vs `tests/visual/__screenshots__/*.png`, threshold 0.02, caps 0.0005 / 0.00005; subtle accent change fails all 4 (WP02 c2, WP05 T027) | ADEQUATE | — |
| FR-003 | Actual/expected/diff images on failure | WP02 | Playwright `toHaveScreenshot` behaviour; reviewer probe saw the three images (WP02 c2) | ADEQUATE (framework-guaranteed; no own assertion) | — |
| FR-004 | Refresh only via dedicated command | WP02/03/04 | `updateSnapshots: 'none'`; replay writes only under `REPLAY_REFRESH=1`; `npm run test:refresh` is the only setter; normal runs wrote nothing (WP02 c1, WP03, WP04 reviews) | ADEQUATE (config-enforced; no automated "no-write" test) | — |
| FR-005 | Movement replay, exact | WP03 | `tests/replays/movement.json` (exact, 26 values) via `replay.spec.js`; walk-speed change fails `player.pos.x/z` (WP03 review, WP05 T027) | ADEQUATE | DRIFT-1 (fixed) |
| FR-006 | Firing replay, tolerance | WP03 | `tests/replays/firing.json` (tolerance, rule for each of 8 values); enemy-hp change fails `enemies.alive/totalHp` (WP05 T027) | ADEQUATE | RISK-1 |
| FR-007 | Replay failure lists every differing value | WP03 | `compare.js` + `tests/unit/compare.test.js` (`formatMismatches` one line per mismatch, missing/exact/abs/range) | ADEQUATE | RISK-3 |
| FR-008 | Evidence that each test catches a change | WP05 | Activity Log T027: 4 scratch-`dist/` changes × 3/3 fail + undo pass | ADEQUATE (manual evidence, by design) | RISK-5 |
| FR-009 | New tests in the full check | WP04 | `npm run check` = `vite build && npm run lint && vitest run && playwright test` (all 3 projects) | ADEQUATE | — |
| FR-010 | Parallel boot check | WP02 | `fullyParallel: true`, 3 workers, `PLAYWRIGHT_WORKERS` override; 33.2–39.7 s vs ~85 s serial | ADEQUATE | — |
| FR-011 | Format + lint owned code, game excluded | WP04 | `biome.json` allowlist (tests/scripts/config only); fidelity hashes would catch any touch of `public/`/`ui.css` | ADEQUATE | RISK-4 |
| FR-012 | README suggests post-commit run, no hook | WP05 | README "After committing"; no `.githooks/`, no `core.hooksPath`, no `prepare` script, no CI | ADEQUATE | — |
| FR-013 | README explains tests, failures, refresh | WP05 | README "The safety net", "Reading a failure", "Refreshing references…" (cross-checked against `package.json` in WP05 review) | ADEQUATE | — |

### NFRs and constraints

| ID | Threshold | Evidence | Result |
|---|---|---|---|
| NFR-001 | screenshots 10/10 | WP05 T026 10/10 (38.6–41.6 s); WP02 10/10 | MET |
| NFR-002 | replays 10/10, ≥ 3 under load | WP05 T026 10/10, runs 4–6 with parallel `vite build` | MET |
| NFR-003 | each test fails 3/3 on its change | WP05 T027, 4 changes | MET |
| NFR-004 | boot < 60 s | 39.72 s | MET |
| NFR-005 | full check < 3 min clean | 80.27 s (WP04 reviewer 78.5 s) | MET |
| NFR-006 | post-commit run < 3 min; commits run nothing | = `npm run check` 80.27 s; no hook exists | MET |
| NFR-007 | ≤ 3 new dev deps, 0 runtime | 1 added (`@biomejs/biome` 2.6.9 exact + its optional platform binaries); 0 runtime | MET |
| NFR-008 | references ≤ 5 MB | 4,087,133 bytes | MET |
| C-001 | game/page untouched | no diff in `public/`, `src/`, `index.html`; fidelity hashes unchanged (WP05 T029) | MET |
| C-002 | only the game's own hooks | driver injected through Playwright `addInitScript`; no game file changed; boot specs do not import the driver (plan risk "never on boot pages" honoured) | MET |
| C-003 | exact where possible | movement exact; tolerance only for screenshots + firing | MET |
| C-004 | no CI, no hook | none present | MET |
| C-005 | existing toolchain + formatter/linter only | Vite/Vitest/Playwright + Biome | MET |
| C-006 | owner playtest or waiver | owner "all good" 2026-12-05, covering the full checklist incl. offline fonts (owner-confirmed in WP05 review) | MET |

---

## Drift Findings

### DRIFT-1: Contract text lagged the shipped tests (fixed after acceptance)

**Type**: documentation drift
**Severity**: LOW (resolved)
**Spec reference**: `contracts/visual.md`, `contracts/replay-format.md`
**Evidence**: the title scene drops `shot=1` (it suppresses the title menu) and uses
`q=test&dynres=0`; the replays are keyboard-only, while the contract said "turn with
mouse", and the firing tolerance example did not match the shipped rules. Corrected in
`ba6d23a` before the merge.
**Residual**: `data-model.md` (InputEvent `mousedown`/`mouseup`/`mousemove`, `button`,
`dx`/`dy`) and `contracts/frame-driver.md` (`input()` "or the canvas (mouse)") still describe
mouse events as normal inputs without saying they have no effect under the frame driver. A
future replay author could write mouse steps that silently do nothing. Recommend a one-line
note in both files.

### DRIFT-2: `scripts/bench-compare.mjs` touched despite "bench stays as is"

**Type**: NON-GOAL adjacency
**Severity**: LOW
**Spec reference**: Out of Scope: "Performance benchmarking changes (`npm run bench` stays as is)"
**Evidence**: `git diff 2bb30b5..HEAD -- scripts/bench-compare.mjs`: line wrapping and one
import reorder only (`node:http` after `node:fs/promises`), all from WP04's sanctioned
one-time `npm run format`.
**Analysis**: no behaviour change, so the non-goal (no benchmarking *changes*) holds in
substance. Recorded so the next bench edit is not mistaken for a behaviour diff.

---

## Risk Findings

### RISK-1: A reference refresh during the three.js swap can hide a regression

**Type**: BOUNDARY-CONDITION (process)
**Severity**: MEDIUM
**Location**: `npm run test:refresh`, README "Refreshing references and expectations", SC-003
**Trigger condition**: the next mission (three.js from npm) shifts rendering, even slightly.
Screenshots then fail, and the only documented resolution is a reviewed refresh.
**Analysis**: SC-003 promises that the next mission can rely on this check. But that mission
is the very change most likely to need a screenshot refresh, and a refresh accepts *every*
pixel difference at once, wanted or not. Nothing makes the "review" step concrete. For the
firing replay, a refresh also re-centres the `player.health` range on one sample (documented
hazard). **Recommendation for the next mission's spec**: (a) movement replay must pass
**without** refresh (an exact behavioural guard independent of rendering); (b) any screenshot
refresh needs the diff images inspected and the owner's sign-off recorded in the Activity
Log before `test:refresh` is committed; (c) never refresh replays and screenshots in the same
commit as the library swap.

### RISK-2: Mouse, pointer lock, touch and gamepad are outside the automated net

**Type**: coverage gap (carried decision D2)
**Severity**: LOW (accepted and documented)
**Location**: README "Replays" (keyboard-only rule); WP05 T029 carried risk
**Trigger condition**: a change that breaks mouse-look, the pointer-lock fallback, touch
controls or gamepad input.
**Analysis**: synthetic mouse has no effect under frame stepping (pointer lock + 1200 ms
wall-clock fallback), so only the owner playtest covers these paths. The three.js swap is
unlikely to touch input code, but de-minification/modularisation (later missions) will.
Keep the playtest gate mandatory for those missions.

### RISK-3: The replay errors check passes when the error counts are missing

**Type**: ERROR-PATH
**Severity**: LOW
**Location**: `tests/e2e/support/compare.js` `errorTotal()` (`if (!errors || typeof errors !== 'object') return 0;`, and `Number(x) || 0` per field)
**Trigger condition**: a snapshot without `errors`, or with `errors.game: null`. That happens
if a future spec calls the page-side `__driver.snapshot()` directly, or a page not opened
via `openGame`.
**Analysis**: not reachable on the current path: `openGame` always creates the collector,
and the page-side snapshot always sets `game: messages.length`. Raised as a nit in the WP03
review and still open. Hardening: report a `missing` mismatch for absent error counts.

### RISK-4: Lint warnings do not fail the check

**Type**: quality drift
**Severity**: LOW
**Location**: `npm run lint` (`biome check`): exit 0 with 23 warnings + 1 info
**Trigger condition**: new code adds warnings; `npm run check` stays green.
**Analysis**: 22 `useOptionalChain` (Biome marks the fixes unsafe) and 1 unused catch
binding (`tests/e2e/support/frame-driver.js:192`). WP04 left the call to the owner. Either
clear them in a small cleanup and add `--error-on-warnings`, or accept them explicitly so the
count is a known baseline.

### RISK-5: All runtime evidence is recorded, none re-run since the merge

**Type**: verification gap
**Severity**: LOW
**Location**: WP05 Activity Log (T026–T029), this review
**Trigger condition**: a merge-time interaction between lanes that no single lane run saw.
**Analysis**: the lanes were merged sequentially into the mission branch (lane-e already
contained lanes a–d, and WP05's full `npm run check` ran on that combined tree), so the risk is
small. A single `npm run check` on `main` at `79440d6` would close it.

---

## Silent Failure Candidates

| Location | Condition | Silent result | Spec impact |
|---|---|---|---|
| `tests/e2e/support/compare.js` `errorTotal` | `snapshot.errors` absent / counts null | `0` (errors gate passes) | FR-007/errors rule: vacuous pass off the normal path (RISK-3) |
| `tests/e2e/support/frame-driver.js` snapshot (`alive = null` in catch) | `aliveCount()` throws | `null` | none: `null` fails the `enemies.alive` range/exact compare, so it surfaces as a mismatch |
| `tests/e2e/replay.spec.js` `packageVersion` | manifest unreadable | `'unknown'` | provenance field only (`recordedWith.playwright`); no comparison impact |

---

## Security Notes

| Finding | Location | Risk class | Recommendation |
|---|---|---|---|
| No new network surface: preview servers on localhost 4173/4174 with `--strictPort`; Google Fonts requests aborted in tests | `playwright.config.js`, `driver.js` | none | none |
| One new dev dependency, exact-pinned, installed with `npm ci --ignore-scripts`; Biome ships prebuilt optional platform binaries (no install script needed) | `package.json`, `package-lock.json` | supply chain (SALT-006) | keep exact pin; review on upgrade |
| Refresh writes only fixed repo paths (`tests/replays/<name>.json`, snapshot template) | `replay.spec.js`, `playwright.config.js` | none | none |
| npm scripts are static strings, no interpolated input | `package.json` | none | none |

No blocking security findings.

---

## Final Verdict

**PASS WITH NOTES**

### Verdict rationale

All 13 FRs trace from spec to a WP, to a test or recorded probe, to shipped code. The tests
exercise the real build in a browser with real reference images and recorded replays, not
synthetic fixtures. Each new test was shown to fail on a deliberate change and pass again
after the undo. No locked decision is violated: no hook, no CI, game and page
byte-identical, exact movement replay. Every NFR budget is met with margin on the owner's
machine. The only drift was contract text lagging the shipped tests, fixed before merge. The
findings are non-blocking: one MEDIUM process risk for the next mission (RISK-1) and LOW
hygiene items. They should shape the next mission's spec rather than reopen this one.

### Open items (non-blocking)

1. **Next mission spec (three.js from npm)**: adopt RISK-1's refresh rules: movement replay
   must pass unrefreshed; screenshot refreshes need recorded diff inspection and owner
   sign-off; no refresh in the swap commit.
2. Run `npm run check` once on `main` (`79440d6`) to turn recorded evidence into a
   post-merge run (RISK-5).
3. Decide on the 23 Biome warnings: clean up and gate with `--error-on-warnings`, or accept as
   baseline (RISK-4).
4. Add a "mouse events have no effect under the frame driver" note to `data-model.md` and
   `contracts/frame-driver.md` (DRIFT-1 residual).
5. Optional hardening: make `errorTotal` report a `missing` mismatch for absent error counts
   (RISK-3).

## Retrospective Reminder

The canonical post-merge sequence is: **mission review → author or verify the retrospective
→ surface findings**.

- Retrospective record: present at `kitty-specs/behaviour-safety-net-01M8YJY4/retrospective.yaml`
  (generated at merge, 2026-12-05T00:25:04Z).
- `spec-kitty agent retrospect synthesize --mission behaviour-safety-net-01M8YJY4` (dry-run):
  0 planned proposals, nothing to apply.
- `spec-kitty retrospect summary` gives the cross-mission view (read-only).

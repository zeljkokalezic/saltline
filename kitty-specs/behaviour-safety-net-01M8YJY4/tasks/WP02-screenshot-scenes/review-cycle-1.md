---
affected_files: []
cycle_number: 1
mission_slug: behaviour-safety-net-01M8YJY4
reproduction_command:
reviewed_at: '2026-12-04T00:14:35Z'
reviewer_agent: user
wp_id: WP02
---

# WP02 review — cycle 1: changes requested

Reviewer: claude (2026-12-04). Lane `kitty/mission-behaviour-safety-net-01M8YJY4-lane-b` @ 5f3afa9.

## What was verified (passes)

- `npx playwright test --project visual`: 4/4 passed in 37.4 s on a fresh build; `git status --porcelain tests/visual` empty before and after, so a normal run writes nothing.
- `npx playwright test --project boot`: exactly 3 tests, 3/3 passed, 37.7 s (NFR-004 < 60 s). `boot.spec.js`, `boot-check.js`, `public/`, `src/`, `index.html` and `package.json` are untouched.
- `npx playwright test --project replay`: "No tests found" (expected), and no stub was added.
- `npm test`: fidelity 10/10, hashes unchanged (C-001).
- Config: three projects, `snapshotPathTemplate`, `updateSnapshots: 'none'`, `ignoreSnapshots: false`, `fullyParallel`, `PLAYWRIGHT_WORKERS` override, DPR 1, and fonts blocked through the driver.
- The title-scene deviation is real: the game runs `params.shot || params.autostart || show("title")`, so `shot=1` hides the title menu. Using `q=test&dynres=0` instead is documented and acceptable.
- One drawn frame per scene, driver errors asserted clean before every capture, no wall-clock sleeps.
- References total about 4.0 MB (NFR-008 ≤ 5 MB).

## Issue 1 (blocking): `threshold: 0.1` is not "worst measured noise plus a small margin", and it hides real visual changes (FR-002, contracts/visual.md)

The measured noise was every differing pixel off by exactly 1/255 in one channel. That is a pixelmatch-normalised delta of about 0.004–0.005, as your Activity Log says. The chosen `threshold: 0.1` is about 20–25× that. It is also applied to all four scenes, but three of them had 0 differing pixels even at threshold 0.

To reproduce, on a scratch copy of `dist/`, with no rebuild and no source edits:

- Change `--signal: #ffb347` to `--signal: #f2a63a` in `dist/assets/*.css`. That is a shift of about 13/255 in the UI accent colour.
- With the committed `threshold: 0.1`, all 4 scenes **pass**, so the change goes undetected.
- With `threshold: 0.02` and the same change, all 4 scenes **fail**: title 10265 px (ratio 0.02), in-game 465 px, and pause/settings similar.
- With `threshold: 0.02` on the unchanged build, 3/3 runs passed.

The T010 evidence used `#ffb347 → #ff2f00`, which is too large a change to show what the tolerance lets through.

**Fix**:
1. Pick `threshold` from the measured value plus a small margin, e.g. 0.02 or tighter if it holds. Re-run 10/10 on the unchanged build (NFR-001) and record the per-scene results in the Activity Log.
2. Add a **subtle** deliberate change to the T010 evidence, such as the 13/255 `--signal` shift above or smaller, and show that it fails. Record the scene, pixel counts and ratio for WP05's README.
3. Update the comment above `SNAPSHOT` in `visual.spec.js` so it states the measured delta, the chosen threshold and why the margin is small.

## Issue 2 (non-blocking, worth handling now): `maxDiffPixelRatio` margin on small-area changes

With `threshold: 0.02`, the accent change above moved only 465 px in `in-game`, just over the 461 px cap set by `maxDiffPixelRatio: 0.0005`. A change to a slightly smaller HUD element would pass on pixel count alone. Since in-game, pause and settings measured 0 noisy pixels, consider a tighter ratio (or `maxDiffPixels`) for those scenes, based on the re-measured noise. This makes the limit tighter, not looser, so it is consistent with the contract.

## Issue 3 (nit)

`playwright.config.js` says the boot check goes "from ~85 s serial to ~45 s". The measured time is about 38 s (your log says 38.2 s, mine was 37.7 s). Please use the measured figure.

## Process note: kitty-specs on the lane

Commit 5f3afa9 ("chore: remove planning artifacts from lane branch") actually *adds* `kitty-specs/` changes (status.json, status.events.jsonl, WP02–WP05 prompts, review-cycle-1.md) on the lane branch. The prompt's Branch Strategy says never to commit `kitty-specs/` on the lane. The lane's `kitty-specs/` has since drifted from `feat/behaviour-safety-net` (16 files). When you fix Issue 1, commit only owned files (`git add tests/e2e/visual.spec.js playwright.config.js tests/visual/__screenshots__`). If the references need regenerating, do it with `--update-snapshots`, but they should not change, because the threshold does not affect capture. Expect the lane guard to look at this drift when WP02 is next approved.

## Anti-pattern checklist

1. Dead code: N/A (test-only WP; the spec and config are consumed by Playwright projects).
2. Synthetic-fixture test: PASS (real captures against stored references).
3. Silent empty return: PASS (none).
4. FR coverage: **FAIL** for FR-002, because "real visual changes fail" is not met for moderate colour changes (Issue 1). FR-001, FR-003, FR-004, FR-010, NFR-001, NFR-004 and NFR-008 pass.
5. Frozen surface: PASS (game, page, stylesheet source and package.json untouched; fidelity hashes unchanged).
6. Locked decision: PASS.
7. Shared-file ownership: PASS. `playwright.config.js` is owned by WP02, and WP03 and WP04 list it as do-not-edit.
8. Production fragility: N/A.

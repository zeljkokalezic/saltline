---
affected_files: []
cycle_number: 1
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-06T19:58:29Z'
reviewer_agent: user
wp_id: WP05
---

# WP05 review, cycle 1: changes requested

Reviewed lane commits 405f633, 987e295, 0cd0672 and b052ea7 on `kitty/mission-readable-game-modules-01M9613X-lane-a`, with lane HEAD at 0f9e480.

## What passes

- T023: the header matches contracts/game-source.md exactly. The two imports are kept. `src/game/**` is in `files.includes`. In `derive-game-module.test.js` the regeneration block is gone, the "generated module" block now runs on `deriveGameModule(captureScript()).code`, the rename-table and synthetic tests are unchanged, and the header comment is updated.
- T024: `npm run check:fidelity` exits 0: `listed forms left: 0`, source R1–R5 all 0, 360/360 functions matched. `listedFormsBlocking` is `true`. Spot checks: there is no `!0`, `!1` or `void 0` left. The else-if chain at saltline.js:266–272 is in the canonical R5 form.
- T025/T026: the override turns off exactly 14 rules, all for `src/game/**` only, and each has a reason in the Activity Log. The preset and the rules for other paths are unchanged. `files.maxSize` is project-wide, but it is explained and needed.
- `npm run lint`: 0 findings across 31 files. `npm run format` reports "No fixes applied", and `git status` is clean afterwards.
- `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` is empty, so nothing was refreshed (C-002 holds).

## Issue 1 (blocking): `npm run check` is red. T027 step 2 and the DoD require it green.

The implementer could not run it last cycle because WP04's uncommitted file failed lint. That file is committed and lint-clean now, so the gate gets past lint. It then fails in vitest: 4 tests fail in `tests/unit/game-fidelity.test.js` (242 passed, 1 skipped). All four failures come from WP05's change. T027 step 4 says such a failure is a defect of this WP: fix the code, and never refresh anything.

1. **`the current game source equals the reference (identity)`**, line 730: the test asserts `gates.listedFormsBlocking` is `false`. WP05 flipped it to `true`, as the task asked. Update the assertion to the post-WP05 state: the gate is `true`, there are zero `listed-form-left` findings, and `result.ok` is true. The comment at lines 727–728 already expects this update.

2. **`mutation: a + became a -`** and **`mutation: a var became a let`**: the check catches the mutation with the right kind, but it reports the wrong line. Running my own script on the same edits:
   - `var KC` → `let KC` at saltline.js:32085 is reported as `declaration-kind src/game/saltline.js:18875`;
   - the `+` in `D_ = (i) => -0.0975 + …` at :25980 is reported as `operator src/game/saltline.js:15043`.

   The cause is in `scripts/game-fidelity.mjs`. At line 1306, `compareField(ctx, a, b, key, file, a)` anchors the finding on `a`, which by its use is the **reference** node. `report()` (line 1058) then locates that offset with the **source** file's locator. Before WP05 the source text was byte-identical to the reference, so the line was right by accident. After the formatting and the rewrites, reference offsets point at unrelated source lines. Anchor field findings on the source node instead. Check the other `report(...)` calls in `compareNode` and `compareArray` (lines 1160, 1211, 1225) for the same mix-up. Users depend on these lines: the line is how a WP06+ implementer finds a bad rename.

3. **`mutation: an || statement turned into an if`**: the first blocking finding is now `listed-form-left`, but the test expects `node-type`. Likely cause, which I have not confirmed: after the rewrites, the first `||` statement that `findSite` picks has a sequence as its right operand. The mutation's `if (a) { <sequence> }` therefore creates a statement-position sequence, which is an R3 form, and listed forms now block. Pick a site whose right operand is not a `SequenceExpression`, or otherwise make the mutation produce only the intended difference. Do not just add `listed-form-left` to the accepted kinds, because then the test no longer checks what its name says.

**Ownership note:** `tests/unit/game-fidelity.test.js` and `scripts/game-fidelity.mjs` are not in WP05's `owned_files`; WP01, WP02 and WP04 touched them. The fixes are still needed to meet WP05's own DoD, and WP04 has since edited `game-fidelity.mjs` (0f9e480) in this shared lane. Keep the change minimal, and record it in the Activity Log as a cross-WP edit with its reason.

Done when: `npm run check` is fully green (build, lint, vitest, playwright boot, the four screenshots, both replays, render stats), with its wall time recorded in the Activity Log.

## Note (not blocking)

- Commit f9f6e96 `chore(WP05): commit lane deliverables for review` committed `scripts/restructure/split-modules.mjs`, a WP04 file, under WP05's name. This happened because the lane worktree is shared. WP04 has since committed on top of it (0f9e480), so nothing needs undoing. Mention it in the Activity Log so the history makes sense.

## Anti-pattern checklist

1. Dead code: PASS. WP05 adds no new functions.
2. Synthetic-fixture test: PASS. The re-pointed tests run the real generator on the capture.
3. Silent empty return: N/A.
4. FR coverage: FAIL for now. The FR-006 identity and mutation tests are red; see Issue 1.
5. Frozen surface: PASS. Screenshots, replays, render stats and the lockfile are unchanged.
6. Locked decision: PASS. Nothing is refreshed, and no binding is renamed.
7. Shared-file ownership: needs a note. See the ownership note and f9f6e96 above.
8. Production fragility: N/A.

## Owner playtest

The blanket waiver is on file (Activity Log 2026-12-06T17:21:23Z, scope WP01–WP18), so no new request is needed.

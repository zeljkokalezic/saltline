---
work_package_id: WP17
title: Pure-helper unit tests
dependencies:
- WP16
requirement_refs:
- C-004
- FR-010
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-readable-game-modules-01M9613X
base_commit: 8a3882e4bc2bb4aa46fbf3c33ecf52deaa4f7ab6
created_at: '2026-12-07T07:20:55.498866+00:00'
subtasks:
- T077
- T078
- T079
- T080
phase: Phase 6 - Tests, docs and evidence
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tests/unit/game-helpers.test.js
create_intent:
- tests/unit/game-helpers.test.js
execution_mode: code_change
model: ''
owned_files:
- tests/unit/game-helpers.test.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP17 – Pure-helper unit tests

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `implementer-ivan`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/readable-game-modules`
- **Final merge target for completed work**: `feat/readable-game-modules`
- **Execution worktree**: allocated per computed lane from `lanes.json` (this WP owns one test file, so it gets
  its own lane based on WP16's). Trust the path printed by `spec-kitty agent action implement WP17 --agent <name>`.
- **Never commit `kitty-specs/` files on the lane branch.** Stage the test file by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

The charter's first unit tests of extracted game logic (FR-010, US5, DM-01M962042V7HZAPGG8ZDDPMCHS): a **few**
tests for helpers that are **pure** after the split — the seeded random generator, maths helpers, and the URL /
settings parsing — checking **real results**, including at least one edge case each.

**No game code changes** (C-004): a helper that is not pure, or whose module cannot load in Node, is skipped and
recorded, never refactored. No mocks of the helper's own behaviour.

Success: `npx vitest run tests/unit/game-helpers.test.js` passes; the RNG test pins the first values the game
produces today for seed 4207; `npm run check` is green.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/spec.md` US5 (acceptance scenarios 1–3), C-004;
- `kitty-specs/readable-game-modules-01M9613X/plan.md` IC-09;
- WP09's and WP16's Activity Logs (where the helpers live and what they are called now);
- `src/game/core/**` (most candidates live there), `vitest.config.js` (unit tests run in Node);
- README "URL settings" (the documented behaviour: `seed` default 4207; `autostart`, `noaudio`, `shot` and
  `bench` need a non-empty value, any value including `0` turns them on; a bare `?bench` does nothing).

## Subtasks & Detailed Guidance

### Subtask T077 – Select the helpers

1. A helper qualifies when its result depends only on its arguments (no reads of `window`, `document`,
   `location`, `localStorage`, time, module state written elsewhere) **and** it can be exercised in Node.
2. Two ways to exercise it, in this order of preference:
   - **import** its module, if importing it in Node runs no DOM code at module top level (try it; a
     `ReferenceError: window is not defined` on import disqualifies this way);
   - **extract and evaluate**: read the module file, find the function with `parseAst`, and evaluate its source
     text alone with `node:vm` in a fresh context — allowed only when the function references nothing but its
     parameters, its own locals and standard built-ins (`Math`, `Number`, …). This runs the real source code, not
     a copy or a mock. If the function needs other module bindings, skip it.
3. Record in the Activity Log: each chosen helper (file, name, method) and each candidate skipped with its reason
   ("reads location.search at module load", "uses module state", …).
4. Aim for a few: the RNG, two or three maths helpers, the URL/settings parsing if a pure parser exists.

### Subtask T078 – Seeded random generator, seed 4207

1. Find the game's seeded generator (WP09 named it). Determine its contract by reading: a factory
   `createRandom(seed)` returning a function, or a function of a state value.
2. **Expected values** come from the game as it is today, i.e. from the **reference** module's minified
   function, not from the new source: load the reference with `loadReference()` from `scripts/game-fidelity.mjs`,
   locate the same function through the fidelity binding map (or by its fingerprint), evaluate it with `node:vm`
   as in T077, and compute the first 8 values for seed 4207. Hard-code those numbers in the test with a comment
   explaining exactly how they were computed (US5 scenario 2).
3. Test: the source helper produces exactly those 8 values for seed 4207. Edge case: a second seed gives a
   different sequence, and seed 4207 twice gives the same sequence (determinism).
4. Optionally keep a test that recomputes the expected values from the reference at run time, proving the
   hard-coded numbers are still today's.
5. If the generator cannot be exercised either way without changing code, **stop and ask the owner**: US5
   scenario 2 names it explicitly, so skipping it needs the owner's decision.

### Subtask T079 – Maths helpers

For each chosen maths helper, test real results with exact or `toBeCloseTo` comparisons, plus at least one edge
case: a clamp at and beyond both bounds; an interpolation at its ends; an angle wrap with negative and
over-range input; a smoothstep at its edges. Use the helper's current name and import path.

### Subtask T080 – URL and settings parsing

If a pure parser exists (it takes a query string or a params object and returns settings), test the README
behaviour: `?autostart=1&seed=4207` → autostart on, seed 4207; a bare `?bench` → bench off; `?bench=0` → bench on;
an unknown `q` value → the automatic choice path (as far as the pure function decides it); the default seed is
4207. For saved settings, test a pure sanitiser or merger if one exists (unknown keys, out-of-range values). If
parsing reads `location` directly, it is not pure: skip it and record why.

## Test Strategy

The test file is the deliverable. Each test asserts real outputs of real game code. Run
`npx vitest run tests/unit/game-helpers.test.js`, `npx biome check tests/unit/`, then `npm run check`.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Testing a copy instead of the code | Import or evaluate the source file's own function text; never paste function bodies into the test |
| Expected RNG values taken from the new code (circular) | Compute them from the reference module's function |
| Temptation to refactor for testability | Forbidden (C-004); skip and record |

## Definition of Done

- [ ] T077–T080 done and marked done.
- [ ] `tests/unit/game-helpers.test.js` passes; RNG values for seed 4207 pinned with the method recorded.
- [ ] No file under `src/game/` changed; `npm run check` green; lint 0/0.
- [ ] Selection and skips recorded.
- [ ] **SALT-002**: no player-facing change. Record a pointer to a blanket tooling waiver if the owner granted
  one; otherwise ask for an explicit waiver and record it verbatim with its reason. Unattended: park with the
  exact unblock action.

## Reviewer Guidance

- Check the RNG expected values were computed from the reference, and the comment says how.
- `git diff --stat` must show only `tests/unit/game-helpers.test.js`.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:22:36Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T07:26:32Z – claude-strata – shell_pid=871845 – T077 selection: imported and called createSeededRandom, clamp, clamp01, lerp, smoothstep, exponentialDamp (src/game/core/game-core.js) and shortestAngleDifference (src/game/actors/gull-and-hound.js) - both modules load in Node. T078: the eight seed-4207 values come from the reference's own generator (loadReference, fingerprint 1831565813 + =1337 + .fork=, the function the reference boot calls as il(+(i.seed||4207))), evaluated in node:vm; a second test re-derives them at run time. Skipped, recorded in the test file header: saltline.js bootGame URL parsing (reads location.search directly), menus.js loadSavedSettings (reads localStorage, not exported, needs other module bindings), resolveQualityPreset (DOM probe), the createX factories, stepSpringTowards (not exported, steps handed-in state), clampToRange (duplicate of clamp), the geometry builders. T080: no pure settings parser exists, so nothing to test there. No file under src/game changed. npm run check green: lint 0/0, 264 unit tests, 10 playwright tests. SALT-002: no player-facing change (test file only); blanket playtest waiver - see the 2026-12-06T17:22:36Z entry in this WP's Activity Log, scope WP01-WP18, owner to playtest once at the end in WP19.
- 2026-12-07T07:26:55Z – claude-strata – shell_pid=871845 – Kitty Conductor run 98 (primary implement): implementation handed to review. WP17 is done and handed to review. **What landed** — one new file, `tests/unit/game-helpers.test.js` (commit `280b0b3`), 17 tests over helpers that are pure after the split: - **T078 RNG** — `createSeededRandom` (imported from `src/game/core/game-core.js`) is pinned to the first eight values for seed 4207. Those numbers were computed from the **reference**, not the new source: `loadReference()` re-derives the minified module, the generator is the one top-level function whose source carries `1831565813` + `=1337` + `.fork=` (it is `il`, and the reference boot reads `rng: il(+(i.seed || 4207))`), and it runs through `node:vm`. The method is written into the file, and a second test re-derives …
- 2026-12-07T07:29:56Z – claude – shell_pid=871845 – Kitty Conductor run 99 (primary review): review: approved. I approved WP17, and it's now marked `approved` in spec-kitty. **Checks I ran:** - **What changed:** the WP's one commit, `280b0b3`, adds only `tests/unit/game-helpers.test.js`. Nothing under `src/game/` or `kitty-specs/` changed, so the "no game code changes" rule (C-004) held. - **Tests:** `npx vitest run tests/unit/game-helpers.test.js` passed 17/17, and `npx biome check tests/unit/` is clean. - **`npm run check`:** passed in full: build, lint, 264 unit tests and 10/10 browser tests. Lint shows 42 notices (`noUselessRename`) in files under `src/` that this WP didn't touch, with no errors or warnings. **What the tests cover:** - **Seeded random generator:** the tests import and call `crea…

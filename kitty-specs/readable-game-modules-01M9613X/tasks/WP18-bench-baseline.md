---
work_package_id: WP18
title: Benchmark --baseline option
dependencies: []
requirement_refs:
- FR-012
- NFR-003
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-readable-game-modules-01M9613X
base_commit: 8a3882e4bc2bb4aa46fbf3c33ecf52deaa4f7ab6
created_at: '2026-12-06T17:50:25.497109+00:00'
subtasks:
- T081
- T082
- T083
- T084
phase: Phase 2 - Restructure tooling
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: scripts/bench-compare.mjs
create_intent:
- tests/unit/bench-compare.test.js
execution_mode: code_change
model: ''
owned_files:
- scripts/bench-compare.mjs
- tests/unit/bench-compare.test.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP18 – Benchmark `--baseline` option

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `node-norris`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/readable-game-modules`
- **Final merge target for completed work**: `feat/readable-game-modules`
- **Execution worktree**: its own lane from `lanes.json` (no dependencies, no shared files). Trust the path
  printed by `spec-kitty agent action implement WP18 --agent <name>`.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

FR-012 asks the owner to compare **the current build and the restructured build** on their machine. Today
`scripts/bench-compare.mjs` only compares the original capture (`c27501f:index.html`) against `dist/`. Add
`--baseline <dir>` so it compares a built directory (the pre-mission `dist/`, built from `main`) against `dist/`,
with everything else unchanged (contracts/bench-baseline.md, research R9).

Success:

- `node scripts/bench-compare.mjs --smoke --runs 1 --baseline <dir>` runs `baseline` and `build` alternately and
  prints a report whose header names the baseline directory (and its commit when inside a git work tree);
- without `--baseline`, behaviour and output are byte-for-byte as before;
- `npx vitest run tests/unit/bench-compare.test.js` passes; `npm run check` is green.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/contracts/bench-baseline.md` (**authoritative**);
- `kitty-specs/readable-game-modules-01M9613X/quickstart.md` "Owner benchmark" (the owner's procedure);
- `scripts/bench-compare.mjs` (~490 lines). Relevant pieces: `parseArgs` (exported), `UsageError`,
  `TARGETS = ['capture', 'build']`, `runOrder(runs)` (alternating order), `startStaticServer(dir, port)`,
  `benchRun` (fonts blocked identically for both targets), `summarize` (`perTarget.capture`/`.build`,
  `deltaPct(build, capture)`), `formatReport`, and `main` (writes the captured page to a temp dir and serves it on
  `--port-base`, `dist/` on `--port-base + 1`).
- `npm run bench` is `vite build && node scripts/bench-compare.mjs`, so `npm run bench -- --baseline <dir>` passes
  the option through. No `package.json` change is needed.
- Exit codes stay: 0 PASS, 1 FAIL, 2 INVALID (and usage errors).
- `scripts/**` and `tests/unit/**` are linted with warnings fatal. No new dependency.

## Subtasks & Detailed Guidance

### Subtask T081 – Parse and validate `--baseline <dir>`

1. In `parseArgs`, accept `--baseline <dir>` (a missing value is a `UsageError`). Store the resolved absolute path.
2. Validation in `main` (or a small exported helper): the directory exists and contains `index.html`; otherwise a
   usage error, exit 2, with a clear message ("--baseline <dir> must be a built site containing index.html, for
   example the pre-mission dist/").
3. Refuse `--baseline` pointing at this repo's own `dist/` (comparing a build with itself proves nothing).
4. Update the header comment's usage block and `USAGE` with the new option, one line, matching the contract
   wording.

### Subtask T082 – Serve the baseline as a target

1. Make the target pair depend on the option: `['capture', 'build']` without it, `['baseline', 'build']` with it.
   Thread the pair through `runOrder`, `summarize` and `formatReport` instead of the module constant (keep the
   constant as the default so the no-option path is untouched).
2. With `--baseline`, skip writing the captured page; serve `<dir>` on `--port-base` with the same static server
   and `dist/` on `--port-base + 1`. Font blocking, viewport, settle time, `--runs`, `--seconds`, `--smoke`,
   `--keep` behave exactly as for the capture.
3. Validity checks (GPU, buffer size, quality, DPR, page errors) apply to both targets unchanged.

### Subtask T083 – Report

1. Rows for `baseline` and `build`: median frame time, p99 frame time, time to ready; deltas computed as build vs
   baseline with the same thresholds and verdict logic as build vs capture.
2. Header: the baseline directory, and when `git -C <dir> rev-parse HEAD` succeeds (the directory is inside a
   work tree, such as the quickstart's `../saltline-base`), the commit it was built from. If git is unavailable,
   print "commit unknown" — never fail on it.
3. The JSON report (`--keep`) gains `baselineDir` and `baselineCommit` fields only when `--baseline` is used.

### Subtask T084 – Default unchanged; tests; smoke run

1. `tests/unit/bench-compare.test.js` (pure functions only; no browser):
   - `parseArgs` accepts `--baseline <dir>`, rejects a missing value, and leaves defaults unchanged without it;
   - `runOrder` alternates `baseline, build, baseline, …` with the baseline pair and `capture, build, …` without;
   - `summarize`/`formatReport` label the rows `baseline` and `build` and compute the deltas against the
     baseline; without the option the output for a fixed synthetic input is identical to the current code's
     output (pin the text in the test before changing the code, so "byte-for-byte as before" is proven).
2. Agent-side smoke (the contract allows only this on non-owner machines): build a baseline from `main` in a
   scratch worktree as in quickstart.md "Owner benchmark" (or copy the current `dist/` to a scratch directory for
   a harness-only check), then `node scripts/bench-compare.mjs --smoke --runs 1 --baseline <dir>`. Record the
   output. A SwiftShader smoke run prints no PASS/FAIL verdict by design.
3. Run `node scripts/bench-compare.mjs --smoke --runs 1` without the option and confirm the output shape is
   unchanged. Record it.
4. `npm run check` → green.

## Test Strategy

The unit tests above are required; the smoke runs are recorded evidence. The real benchmark is the owner's, in
WP19.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| The default path changes subtly | Pin the current report text in a test before editing; keep the constant as the default |
| Baseline served differently from `dist/` | Same static server, same font blocking, same validity checks |
| Port clash in the smoke run | `--port-base` as today |

## Definition of Done

- [ ] T081–T084 done and marked done.
- [ ] `--baseline` works as the contract says; default output unchanged (proven by test).
- [ ] Smoke outputs recorded; `npm run check` green; lint 0/0; `package-lock.json` unchanged.
- [ ] **SALT-002**: no player-facing change. Record a pointer to a blanket tooling waiver if the owner granted one;
  otherwise ask for an explicit waiver and record it verbatim with its reason. Unattended: park with the exact
  unblock action.

## Reviewer Guidance

- Diff the no-option path carefully: names, order, thresholds and messages must be unchanged.
- Run the smoke command with and without `--baseline` yourself.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:22:38Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T18:01:34Z – claude-strata – shell_pid=218139 – Implemented T081-T084 in commit 9a68c41. Unit tests tests/unit/bench-compare.test.js pin the pre-change report text (default, smoke, INVALID) before the code changed; 17 tests pass. Smoke evidence, headless SwiftShader, no verdict by design: (1) baseline built from main 13e56d5 in a scratch worktree, node scripts/bench-compare.mjs --smoke --runs 1 --baseline <scratch>/saltline-base/dist --port-base 4410 printed the header line 'baseline <dir> (commit 13e56d5ae76edd985dfe4596cecb27f727f48477)' and rows baseline/build with deltas; (2) the same command with --keep wrote bench-report.json containing baselineDir and baselineCommit; (3) node scripts/bench-compare.mjs --smoke --runs 1 without the option printed the unchanged capture/build report; (4) usage errors exit 2 for a missing dir, a dir without index.html, this repo's own dist/, and a missing value. npm run check green (lint 21 files, 81 unit tests, 10 e2e). package-lock.json unchanged.
- 2026-12-06T18:01:37Z – claude-strata – shell_pid=218139 – SALT-002 playtest waiver. Pointer to the blanket tooling waiver already recorded in this WP's activity log 2026-12-06T17:22:38Z (owner, via the Kitty Conductor dashboard, scope WP01-WP18). No player-facing change: this WP touches only scripts/bench-compare.mjs and its unit test, a build-time benchmark harness the player never runs. The owner's real benchmark and playtest stay in WP19.
- 2026-12-06T18:01:57Z – claude-strata – shell_pid=218139 – Kitty Conductor run 47 (primary implement): implementation handed to review. WP18 is done and handed to review. **What changed** (commit `9a68c41` on `kitty/mission-readable-game-modules-01M9613X-lane-c`): - `scripts/bench-compare.mjs` - `parseArgs` accepts `--baseline <dir>` (missing value → usage error) and stores the resolved absolute path; new exported `resolveBaseline` rejects a directory without `index.html` and this repo's own `dist/`, both exiting 2 with the contract's wording. - The target pair is now threaded through `runOrder` / `summarize` / `formatReport`, with `TARGETS = ['capture','build']` kept as the default — the no-option path is untouched. With the option the baseline dir is served by the same static server as `dist/` (same font blocking, viewpor…
- 2026-12-06T18:08:49Z – claude – shell_pid=253081 – Kitty Conductor run 49 (primary review): review: approved. I approved WP18, and the conductor moved it from `in_review` to `approved`. **What I checked:** - **Unit tests:** all 17 in `tests/unit/bench-compare.test.js` pass. - **Old output unchanged without `--baseline`:** I loaded the pre-change script from the base commit next to the new one and fed both the same 10 synthetic inputs, with and without smoke mode. The report text, summaries, parsed arguments and run order were identical every time. The console padding also stays at 7 characters, as before. - **Smoke run with `--baseline`** (using a copy of `dist/` in scratch): the header names the directory and its commit. Rows are `baseline` and `build`, with deltas. With `--keep`, the JSON report …

---
work_package_id: WP01
title: Baseline and render-stats fixture
dependencies: []
requirement_refs:
- FR-001
- FR-015
- NFR-003
- NFR-005
planning_base_branch: feat/three-from-npm
merge_target_branch: feat/three-from-npm
branch_strategy: Planning artifacts for this mission were generated on feat/three-from-npm. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/three-from-npm unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-three-from-npm-01M937BE
base_commit: 9130066f6a1e32c2b9db8d3977be5492bdea58ae
created_at: '2026-12-05T14:27:06.335972+00:00'
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - Groundwork before the swap
history:
- !!omap
  - at: '2026-12-05T14:15:37Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tests/e2e/stats.spec.js
create_intent:
- tests/e2e/stats.spec.js
- tests/fixtures/render-stats.json
execution_mode: code_change
model: ''
owned_files:
- tests/e2e/stats.spec.js
- tests/fixtures/render-stats.json
- playwright.config.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 – Baseline and render-stats fixture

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

- **Planning/base branch at prompt creation**: `feat/three-from-npm`
- **Final merge target for completed work**: `feat/three-from-npm`
- **The execution workspace is resolved later**: `/spec-kitty.implement` picks the lane workspace from
  `lanes.json`. Trust the path printed by `spec-kitty agent action implement`, and don't create a worktree
  yourself.
- **Never commit `kitty-specs/` files on the lane branch.** Stage only your owned files by name
  (`git add tests/e2e/stats.spec.js tests/fixtures/render-stats.json playwright.config.js`), never with
  `git add -A`. Activity Log entries and status go through `spec-kitty` commands.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry `move-task`:
  `git restore --source feat/three-from-npm --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.
  Check that the commit touches only `kitty-specs/`.

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP
came back from review, every feedback item is on your to-do list. Log what you changed for each one.

---

## Objectives & Success Criteria

This WP lays the ground for the swap. It changes **nothing players receive**.

1. **Baseline (FR-001, RISK-5)**: a fresh `npm ci` and `npm run check` on `main` at `6cc35fd` exits 0. The
   result, wall-clock time and commit are recorded in the Activity Log. Later failures can then be blamed on the
   swap, not on the machine or the install.
2. **Render-stats baseline (NFR-003, SALT-003)**: a new Playwright project, `stats`, reads
   `window.__G.render.stats()` (`{ calls, tris }`) in the fixed in-game scene and compares it **exactly** with
   `tests/fixtures/render-stats.json`. The fixture is recorded from the **pre-swap** build, the current game
   script.
3. **Stability**: the stats test passes 10/10 consecutive runs against the committed fixture.
4. **Full check**: `npm run check` (which now includes `stats`) is green and still under 3 minutes (NFR-005).

## Context & Constraints

- Read `kitty-specs/three-from-npm-01M937BE/spec.md` (NFR-003, FR-001),
  `kitty-specs/three-from-npm-01M937BE/plan.md` (IC-01),
  `kitty-specs/three-from-npm-01M937BE/contracts/build-output.md` (Render stats check) and
  `kitty-specs/three-from-npm-01M937BE/contracts/refresh-protocol.md`.
- The previous mission built the frame driver in `tests/e2e/support/driver.js` (`openGame`, `step`, `input`,
  `errors`, `urlFor`) and `tests/e2e/support/frame-driver.js`. Reuse them. **Do not edit them**, because WP02
  owns those files for lint fixes.
- The game updates its render stats inside the render pass:
  `U={calls:n.info.render.calls,tris:n.info.render.triangles}`. `__G.render.stats()` returns
  `{calls:U.calls,tris:U.tris,geos:…}`. The stats therefore reflect the **last drawn frame**. The driver skips
  drawing when `render: false`, so read the stats right after a `step(page, 1, { render: true })`.
- The in-game scene in `tests/e2e/visual.spec.js` is the reference setup:
  `openGame(page, ORIGIN + urlFor({ autostart: true }))`, `step(page, 45, { render: false })`, a clean-errors
  check, then `step(page, 1, { render: true })`. Mirror it exactly, so the stats describe the same view the
  `in-game.png` reference shows.
- Charter: SALT-001 (full check before handoff), SALT-003 (draw calls and triangles before and after),
  DIRECTIVE_041 (the test fails exactly when the contract is violated), DIRECTIVE_033 (targeted staging).
- The local `node_modules` is stale (Biome missing). `npm ci` is required before anything runs.

## Subtasks & Detailed Guidance

### Subtask T001 – Baseline full check on `main` (`6cc35fd`)

**Purpose**: Establish that the unchanged project passes on this machine with a clean install (FR-001).

**Steps**:

1. From the primary checkout, create a **detached** temporary worktree. Use a detached one so that `main`
   stays free for the mission's final fast-forward:
   ```bash
   git worktree add --detach ../saltline-baseline 6cc35fd
   cd ../saltline-baseline
   npm ci
   time npm run check
   ```
2. It must exit 0. Record in the Activity Log:
   - the commit (`git rev-parse HEAD`);
   - the Node and npm versions;
   - the `npm ci` summary line;
   - the Playwright summary (tests passed per project);
   - the `time` real value.
3. Remove the worktree: `cd - && git worktree remove ../saltline-baseline`.
4. **If the baseline fails**: stop. Don't fix anything in this WP. Report the failure to the owner with the
   output. A red baseline means the safety net itself needs attention before any swap work (SALT-008 applies to
   skipping).

**Files**: none committed.

**Validation**:
- [ ] Exit code 0 is recorded, with the commit hash `6cc35fd…`.
- [ ] The worktree is removed (`git worktree list` shows only the primary checkout and the lane worktrees).

### Subtask T002 – `tests/e2e/stats.spec.js`

**Purpose**: An exact, automated draw-call and triangle comparison (NFR-003).

**Steps**:

1. Create `tests/e2e/stats.spec.js`:
   ```js
   import { existsSync, readFileSync, writeFileSync } from 'node:fs';
   import { expect, test } from '@playwright/test';
   import { errors, openGame, step, urlFor } from './support/driver.js';

   // Render-stats baseline (three-from-npm NFR-003, contracts/build-output.md).
   // Normal runs compare exactly with tests/fixtures/render-stats.json; only STATS_REFRESH=1 writes it,
   // and only per contracts/refresh-protocol.md.
   const ORIGIN = 'http://localhost:4173/';
   const IN_GAME_FRAME = 45; // same as visual.spec.js in-game scene
   const FIXTURE = new URL('../fixtures/render-stats.json', import.meta.url);
   const REFRESH = process.env.STATS_REFRESH === '1';
   ```
2. Single test, `'in-game render stats match the pre-swap baseline'`:
   - `openGame(page, ORIGIN + urlFor({ autostart: true }))`;
   - `step(page, IN_GAME_FRAME, { render: false })`;
   - assert `__G.game.state === 'playing'` and no collected errors (page, console or game), the same as the
     visual spec's `expectClean`;
   - `step(page, 1, { render: true })`;
   - `const { calls, tris } = await page.evaluate(() => window.__G.render.stats());`;
   - assert both are positive integers. A zero means the stats weren't read on a drawn frame, which is a test
     bug and must not be recorded.
3. **Refresh mode**: when `REFRESH` is set, write the fixture
   ```json
   {
     "scene": "in-game",
     "url": "<the exact query string used>",
     "frame": 45,
     "recordedFrom": { "commit": "<git rev-parse --short HEAD>", "build": "pre-swap" },
     "calls": 0,
     "tris": 0
   }
   ```
   with a trailing newline, then `test.info().annotations.push(...)` and print the old and new values. In
   refresh mode, `build` must be passed in through `STATS_BUILD=pre-swap|post-swap` (required, and the test
   fails if it's missing), so the fixture always says which build it came from. Get the commit with
   `execFileSync('git', ['rev-parse', '--short', 'HEAD'])`.
4. **Normal mode**: if the fixture is missing, fail with "run STATS_REFRESH=1 per refresh-protocol.md". Otherwise
   compare `calls` and `tris` exactly, and print each mismatch as `calls: expected X, got Y`, matching the
   replay mismatch style.
5. Keep the code style consistent with `replay.spec.js` (single quotes, 2-space indent). Biome lints
   `tests/e2e/**`, so the file must pass `npx biome check tests/e2e/stats.spec.js` with **0 warnings**, because
   WP02 makes warnings fatal.

**Files**: `tests/e2e/stats.spec.js` (new, ~70 lines).

**Validation**:
- [ ] Without a fixture, the test fails with the refresh hint.
- [ ] With the fixture, the test passes, and a hand-edited `calls` value (scratch, never committed) makes it fail
  with the expected/actual line.

### Subtask T003 – `stats` project in `playwright.config.js`

**Steps**:

1. Add `{ name: 'stats', testMatch: 'stats.spec.js' }` to `projects`, after `replay`.
2. Update the comment above `projects` to mention the stats project and its refresh variable.
3. Don't change workers, timeouts, `webServer` or `use`. `npm run check` runs `playwright test` without
   `--project`, so the new project is included automatically. **Do not touch `package.json`** (WP02 owns it).
   `npm run test:refresh` intentionally does **not** refresh stats (refresh-protocol rule 3).

**Files**: `playwright.config.js` (≈3 lines).

**Validation**:
- [ ] `npx playwright test --list --project stats` lists exactly one test.

### Subtask T004 – Record the fixture from the pre-swap build; 10/10 stability

**Purpose**: The baseline the swap is compared against. It must come from the **pre-swap** game script.

**Steps**:

1. In the lane worktree (product files identical to `main`): `npm ci`, then `npm run build`.
2. `STATS_REFRESH=1 STATS_BUILD=pre-swap npx playwright test --project stats`. The fixture is written.
3. Check that `recordedFrom.build` is `"pre-swap"`, and that the commit is a lane commit whose product files
   (`index.html`, `public/`, `src/`) equal `main`. Confirm with
   `git diff --stat 6cc35fd -- index.html public src` (it must be empty).
4. Stability: `for i in $(seq 10); do npx playwright test --project stats || break; done`. All 10 must pass.
   Record the counts in the Activity Log.
5. Commit the fixture and the spec together with the config change, in one commit:
   `test(stats): exact render-stats baseline of the in-game scene (pre-swap)`.

**Files**: `tests/fixtures/render-stats.json` (new).

**Validation**:
- [ ] Fixture values are positive integers, and `build` is `pre-swap`.
- [ ] 10/10 passes are recorded.

### Subtask T005 – Full check green, timing

**Steps**:

1. `time npm run check`. It must exit 0 with the `boot`, `visual`, `replay` and `stats` projects all passing.
2. Record the real time. It must stay under 3 minutes (NFR-005). If it doesn't, record the breakdown per
   project and tell the owner. Don't drop tests.
3. Record in the Activity Log that no reference or expectation files changed:
   `git diff --stat main -- tests/visual tests/replays` must be empty.

**Validation**:
- [ ] Full check green and under 3 minutes.
- [ ] No reference or expectation drift.

## Test Strategy

The new stats test is itself the deliverable. Its proof: it fails on a missing fixture and on a scratch
mismatch, and passes 10/10 on the real fixture. No other tests change.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Stats read on a non-drawn frame give 0 or stale values | Read immediately after `step(page, 1, { render: true })`, and assert positive integers |
| Fixture accidentally recorded from a swapped build later | `STATS_BUILD` is required in refresh mode and stored in the fixture; refresh-protocol rule 2 |
| Stats nondeterministic under SwiftShader | 10/10 stability gate. If it fails, stop and report; don't add tolerance (C-003 spirit: exact where possible) |
| Editing driver files that WP02 owns | Only import from `support/driver.js` |

## Definition of Done

- [ ] T001–T005 done and marked with `spec-kitty agent tasks mark-status`.
- [ ] Baseline run recorded (FR-001).
- [ ] `tests/e2e/stats.spec.js`, the `stats` project and the pre-swap fixture committed. Only owned files are in
  the commit.
- [ ] 10/10 stats stability and a green full check under 3 minutes recorded.
- [ ] **SALT-002**: this WP doesn't change the game, so ask the owner for an explicit playtest **waiver** and
  record it with its reason ("WP01 adds checks only; no player-facing change").

## Reviewer Guidance

- The baseline evidence names `6cc35fd`, a clean `npm ci` and exit 0.
- The fixture says `"build": "pre-swap"`, and the commit it names has product files equal to `main`.
- The stats test mirrors the visual in-game scene exactly (frame 45, same URL settings).
- Normal runs never write the fixture (read the code path).
- `npx biome check tests/e2e/stats.spec.js` reports 0 diagnostics.

## Activity Log

- 2026-12-05T14:15:37Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-05T14:26:18Z – claude – SALT-002 playtest waiver (blanket, granted by the owner 2026-12-05 before implementation; owner's message verbatim: "givr yjr blanket waiver", meaning "give the blanket waiver"). Scope: WP01, WP02, WP03, WP05, WP06. Reason: these WPs change nothing players receive (checks, tooling, an unused dependency, the unwired generated module, evidence and docs). WP04, the swap, keeps its owner playtest. The waiver lapses for this WP if its implementation ends up changing player-facing output; then ask the owner again.
- 2026-12-05T14:41:19Z – claude – shell_pid=102766 – T001 baseline on main 6cc35fd (detached worktree, fresh npm ci): node v26.14.0, npm 11.21.3; npm ci 'added 40 packages, audited 41, 0 vulnerabilities'; npm run check exit 0 in 79.8s (vite build ok, biome 23 pre-existing warnings exit 0, vitest 37/37, playwright 9/9: boot 3, visual 4, replay 2). Worktree removed after.
- 2026-12-05T14:41:48Z – claude – shell_pid=102766 – T004 fixture recorded from the pre-swap build: STATS_REFRESH=1 STATS_BUILD=pre-swap -> tests/fixtures/render-stats.json {calls:494, tris:2902527, frame:45, recordedFrom.commit 9130066, build pre-swap}. Product files (index.html, public/, src/) identical to main 6cc35fd (git diff --stat empty). Stability: 10/10 consecutive 'npx playwright test --project stats' runs passed. Committed with the spec and config as 767236b.
- 2026-12-05T14:41:51Z – claude – shell_pid=102766 – T005 full check green: npm run check exit 0 in 78.9s (under the 3-minute NFR-005 limit), 10/10 tests across all four projects (boot 3, visual 4, replay 2, stats 1); vitest 37/37; biome 23 pre-existing warnings, exit 0. No reference or expectation drift: git diff --stat main -- tests/visual tests/replays is empty.

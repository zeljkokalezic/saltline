---
work_package_id: WP05
title: Evidence, benchmark and README
dependencies:
- WP04
requirement_refs:
- C-006
- C-007
- FR-008
- FR-009
- FR-010
- FR-015
- FR-017
- NFR-001
- NFR-002
- NFR-003
- NFR-004
- NFR-005
planning_base_branch: feat/three-from-npm
merge_target_branch: feat/three-from-npm
branch_strategy: Planning artifacts for this mission were generated on feat/three-from-npm. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/three-from-npm unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-three-from-npm-01M937BE
base_commit: 9130066f6a1e32c2b9db8d3977be5492bdea58ae
created_at: '2026-12-06T11:22:59.724336+00:00'
subtasks:
- T023
- T024
- T025
- T026
- T027
- T028
- T029
phase: Phase 3 - Evidence and docs
history:
- !!omap
  - at: '2026-12-05T14:15:37Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: README.md
create_intent: []
execution_mode: code_change
model: ''
owned_files:
- README.md
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP05 – Evidence, benchmark and README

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
- **The execution workspace is resolved later**: trust the path printed by
  `spec-kitty agent action implement`. This WP depends on WP04.
- **Never commit `kitty-specs/` files on the lane branch.** Evidence goes in the Activity Log through
  `spec-kitty` commands, not in committed files. Commit only `README.md`.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/three-from-npm --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

1. **Stability (NFR-001, NFR-002)**: the `visual`, `replay` and `stats` projects pass 10/10 consecutive runs on
   the swapped build. The movement replay is exact every time.
2. **Timing and size (NFR-005, NFR-004)**: the full check is under 3 minutes and the boot check under 60
   seconds. The built JS total is within ≤ 1,531,183 bytes.
3. **Benchmark (FR-015, NFR-003, C-006)**: the owner runs `npm run bench` on their GPU, and the verdict is
   `PASS` (median frame time ≤ +5%, ready time ≤ +10%, 0 errors). The median and p99 for both targets are
   recorded.
4. **Refresh audit (FR-008/009/010)**:
   - `tests/replays/movement.json` is unchanged from `main`;
   - no commit mixes a swap path with a refresh path;
   - each refresh (if any) has its inspection and the owner's verbatim sign-off.
5. **README (FR-017, SALT-007)** describes the shipped shape:
   - where three.js comes from;
   - the module script and the gone Vite warning;
   - the generated game module and how to regenerate it;
   - the replaced fidelity guard, the stats check, the lint rule and the refresh rules;
   - a short decision note.

## Context & Constraints

- Read `kitty-specs/three-from-npm-01M937BE/quickstart.md` (commands),
  `kitty-specs/three-from-npm-01M937BE/contracts/refresh-protocol.md`,
  `kitty-specs/three-from-npm-01M937BE/contracts/build-output.md` and
  `kitty-specs/three-from-npm-01M937BE/research.md` (decisions to summarise).
- README sections that are affected today (check headings with `grep -n '^#' README.md`):
  - "Install / run / build" (the build warning paragraph: "During `npm run build`, Vite prints …can't be
    bundled… This is expected: the game script is a classic script that Vite copies, not bundles");
  - the commands table (`npm run check`, `test:refresh`, `bench`);
  - "Verifying a change";
  - fidelity and byte-check descriptions;
  - "Refreshing references and expectations";
  - "Replays";
  - project layout (`public/game/saltline.js`);
  - "Mission workflow" (leave it unchanged).
- **The controls don't change**, so leave the "Controls" section unchanged (SALT-007 asks for control docs only
  when controls change).
- The project has no `docs/` folder, and decisions are recorded in the README (charter: documentation path
  convention is `kitty-specs/`). Add a "Decisions" subsection, or extend an existing one if `grep -n -i decision`
  finds it.

## Subtasks & Detailed Guidance

### Subtask T023 – Stability 10/10

```bash
npm ci && npm run build
for i in $(seq 10); do npx playwright test --project visual --project replay --project stats || { echo "FAILED run $i"; break; }; done
```

Record per run: pass counts per project. On any failure, stop and follow the refresh protocol (inspect, report
to the owner). **Do not** refresh to make it stable. Run at least 3 of the 10 while the machine is under other
load (for example a parallel `npm run build` loop), and say which ones.

### Subtask T024 – Timing and size

- `time npm run check` from a clean `dist/` (`rm -rf dist`). It must be under 3 minutes.
- `time npm run check:boot`. The boot project alone must be under 60 seconds. Note that `check:boot` includes a
  build; record both the total and the Playwright part.
- `ls -l dist/assets/*.js` total against 1,531,183. Also record `gzip -c dist/assets/<entry>.js | wc -c` and the
  same for the old game script from the capture
  (`node scripts/extract-capture.mjs --parts /tmp/cap && gzip -c /tmp/cap/saltline.js | wc -c`) for
  information. Gzip has no requirement.

### Subtask T025 – Benchmark (owner)

1. Ask the owner to run, on their machine with a real GPU:
   ```bash
   npm run bench            # capture (pre-swap game) vs build (swapped), 3 runs each, alternating
   ```
2. Record the full text report verbatim: GPU line, ready ms, median frame ms, p99 for both targets, deltas and
   verdict.
3. The verdict must be `PASS`. If it is `FAIL` or `INVALID`, record it and stop. A frame-rate regression is a
   SALT-003 defect for the owner to decide on. Never re-run until it passes without recording every run.
4. SALT-003 also asks for draw calls and triangles: cite the `stats` project's exact match from T023
   (pre-swap fixture vs swapped build).

### Subtask T026 – Refresh audit

Run and record the output of:

```bash
git diff main -- tests/replays/movement.json                      # must be empty
git log --format='%h %s' main..HEAD -- tests/visual/__screenshots__ tests/replays tests/fixtures/render-stats.json
```

- The second command lists **only** WP01's stats-fixture commit, plus any `test(refresh): …` commits.
- For every `test(refresh): …` commit, verify that `git show --stat` contains no swap path:
  `package.json`, `package-lock.json`, `scripts/derive-game-module.mjs`, `src/game/`, `index.html` or
  `public/game/`.
- For every `test(refresh): …` commit, check that WP04's Activity Log has the inspection and the owner's
  verbatim sign-off.
- Record "no refresh happened" or the list with links.

### Subtask T027 – README: install, build, dev, generated module

Update `README.md`:

1. **Install**: `npm ci` now also installs `three@0.180.0`, the game's only runtime dependency (bundled at
   build). Exact pin; upgrading is a separate decision (SALT-005).
2. **Build**: remove the paragraph about Vite's "can't be bundled without type=module" warning, which no longer
   appears. Say instead that the game is an ES module (`src/game/saltline.js`) that Vite bundles with three.js
   into `dist/assets/`.
3. **Dev**: `npm run dev` serves the module with three.js from `node_modules`.
4. **Project layout**: `public/game/saltline.js` → `src/game/saltline.js` (generated);
   `scripts/derive-game-module.mjs` (generator).
5. **Generated module**: a short section, "The game module is generated":
   - what it is: the captured game code with three.js removed and `THREE.*` names;
   - **do not edit it by hand**;
   - regenerate with `node scripts/derive-game-module.mjs`, and check with `--check`;
   - the regeneration unit test fails on any drift;
   - later de-minifying missions will retire this.

### Subtask T028 – README: checks, lint, refresh rules, decision note

1. **Fidelity**: the game-script byte check is replaced by the regeneration test (FR-007); the CSS byte checks
   remain.
2. **New checks**: `build-output.test.js` (one three.js copy, size budget, exact pin) and the `stats` project
   (exact draw calls and triangles against `tests/fixtures/render-stats.json`). Explain `STATS_REFRESH=1`
   (with `STATS_BUILD=`) as part of the refresh rules.
3. **Lint**: `npm run lint` fails on warnings (`--error-on-warnings`).
4. **Refreshing references and expectations**: add the rules from `contracts/refresh-protocol.md` in plain
   words:
   - inspect the diffs;
   - get owner sign-off recorded;
   - commit separately from code changes;
   - screenshots and replays in separate commits;
   - `npm run test:refresh` refreshes both, so use per-project commands when only one should change;
   - never refresh to make a library or tooling change pass without inspection.

   The previous mission's README already has a refresh section; extend it, don't duplicate it.
5. **Decision note**, "three.js from npm (2026-12)": 3–6 lines covering:
   - what: `three@0.180.0` from npm, with the game module generated from the capture;
   - why: the first step towards readable game code;
   - how it was verified: the export and literal comparison, the unchanged screenshots and exact replays,
     identical draw calls, the benchmark and the playtest;
   - a pointer to `kitty-specs/three-from-npm-01M937BE/`.

### Subtask T029 – Consistency pass and final gate

1. Every command named in the README exists in `package.json` or as a script file. Check with
   `grep -o 'npm run [a-z:]*' README.md | sort -u` against `npm run`.
2. No stale mention of `public/game/saltline.js` or `game/saltline.js`:
   `grep -n 'game/saltline' README.md` should match only `src/game/saltline.js`.
3. `npm run check` green once more. Commit `README.md` only:
   `docs(readme): three.js from npm, generated game module, new checks and refresh rules`.
4. **SALT-002**: this WP adds no player-facing change (evidence and docs). Ask the owner for an explicit
   playtest waiver, citing WP04's playtest, and record it.

## Test Strategy

There are no new tests. Evidence runs use the existing projects.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| A flaky run is "fixed" by a refresh | Forbidden. Stop and ask (refresh protocol) |
| Benchmark run on a headless or software GPU | It must be the owner's real-GPU run. Smoke numbers are not evidence |
| README drifts from the shipped commands | T029 command cross-check |

## Definition of Done

- [ ] T023–T029 done and marked done.
- [ ] Activity Log: 10/10 stability (including ≥ 3 under load), timings, size, the owner's bench report
  (`PASS`), and the refresh audit output.
- [ ] README updated and consistent; `npm run check` green.
- [ ] Owner waiver recorded for this WP.

## Reviewer Guidance

- The bench report is the owner's real-GPU run with verdict `PASS`, pasted verbatim.
- The refresh audit commands were run and their outputs pasted, with movement replay unchanged.
- README: no stale classic-script text, the generated-module rule is stated, and the refresh rules match the
  contract.

## Activity Log

- 2026-12-05T14:15:37Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-05T14:26:22Z – claude – SALT-002 playtest waiver (blanket, granted by the owner 2026-12-05 before implementation; owner's message verbatim: "givr yjr blanket waiver", meaning "give the blanket waiver"). Scope: WP01, WP02, WP03, WP05, WP06. Reason: these WPs change nothing players receive (checks, tooling, an unused dependency, the unwired generated module, evidence and docs). WP04, the swap, keeps its owner playtest. The waiver lapses for this WP if its implementation ends up changing player-facing output; then ask the owner again.

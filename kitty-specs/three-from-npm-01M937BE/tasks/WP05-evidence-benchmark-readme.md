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
- 2026-12-06T11:25:47Z – claude-strata – shell_pid=33725 – T026 refresh audit (agent claude, Kitty Conductor): git diff main -- tests/replays/movement.json is EMPTY (exit 0) — movement replay byte-identical to main (FR-008). git log --format='%h %s' main..HEAD over tests/visual/__screenshots__ tests/replays tests/fixtures/render-stats.json lists exactly ONE commit: 767236b 'test(stats): exact render-stats baseline of the in-game scene (pre-swap)' — WP01's baseline record (stats.spec.js + fixture + playwright project, 3 files, additions only), made on the pre-swap build as contracts/build-output.md requires; it is the baseline addition itself, not a refresh. There are NO test(refresh): commits, so no inspection or owner sign-off is owed and none is claimed. The swap commit b56e022 touches only index.html, deleted public/game/saltline.js and the three test files — no refresh path in it (refresh-protocol rule 2). RESULT: no refresh happened in this mission.
- 2026-12-06T11:36:32Z – claude-strata – shell_pid=33725 – T023 stability 10/10 (agent claude, Kitty Conductor, 64-core machine, node v26.14.0, after npm ci + npm run build): 10 consecutive runs of 'npx playwright test --project visual --project replay --project stats' on the swapped build, each 7/7 passed (visual 4 scenes, replay movement EXACT + firing within tolerance, stats equals pre-swap fixture), zero failures, no refresh and no tolerance change. Per-run wall time 1.1-1.2 min. Runs 4, 6 and 8 ran while 16 detached node busy-CPU loops ran in parallel (the under-load requirement). Movement replay exact in every run (NFR-002). Stats draw calls 494 and triangles 2902527 in every run — this is also the SALT-003 draw-call/triangle evidence the benchmark section asks to cite.
- 2026-12-06T11:38:55Z – claude-strata – shell_pid=33725 – T024 timing and size (agent claude, Kitty Conductor, owner's 64-core machine, node v26.14.0): (1) npm run check from a clean dist (rm -rf dist test-results playwright-report): exit 0, 83.6 s wall — under the 3-minute NFR-005 budget (WP04 measured 89.5 s, main's baseline 79.8 s). Breakdown: vite build ~0.6 s, biome 0 warnings, vitest 4 files / 64 tests passed, playwright 10/10 (boot 3, visual 4, replay 2, stats 1) in 1.3 min with 3 workers. (2) npm run check:boot: total 36.5 s, of which the Playwright boot project is 35.2 s (build 0.55 s) — under the 60-second NFR-004 budget; 3/3 passed. (3) Size (NFR-004): dist/assets/*.js total = 1,378,335 bytes, a single entry (index-BEtxG69O.js), vs budget 1,531,183 — under by 152,848; enforced by tests/unit/build-output.test.js inside the check above. gzip of the entry: 423,952 bytes. For information only (no requirement): the old captured game script is 1,391,985 bytes raw and 439,912 gzipped, so the shipped bundle is 13,650 raw / 15,960 gzip bytes smaller than the classic script it replaced. README timing table updated with these numbers.
- 2026-12-06T11:39:12Z – claude-strata – shell_pid=33725 – T027+T028 README updated (agent claude, Kitty Conductor): only README.md changed. T027 — intro now says the game is a generated ES module importing three from npm; npm ci comment notes it installs three@0.180.0; the stale Vite classic-script warning paragraph is replaced by the module-script/bundling description plus the dev-server sentence; project layout lists src/game/saltline.js (generated) and scripts/derive-game-module.mjs; new section 'The game module is generated' (what it is, do not edit by hand, regenerate with node scripts/derive-game-module.mjs and --check, the regeneration unit test fails on drift, later de-minifying missions retire it). T028 — npm test row now describes fidelity/regeneration/build-output/compare tests; lint row states --error-on-warnings; check rows say four projects; new 'Stats' subsection under The safety net (exact draw calls 494 and triangles 2902527 vs the pre-swap fixture, STATS_REFRESH=1 with STATS_BUILD, never refreshed by test:refresh); refresh section extended with the contract rules (inspect and record, owner sign-off verbatim, separate test(refresh): commits, never swap+refresh in one commit, screenshots and replays separately with per-project commands, never refresh a library/tooling change without inspection, movement replay never refreshed in this mission); dependencies table gains three@0.180.0 as the only runtime dependency with the exact-pin/SALT-005 note; built-size paragraph updated to 1,410,008 total bytes and the 1,531,183 budget; new 'Decisions' section with the 'three.js from npm (2026-12)' note pointing at kitty-specs/three-from-npm-01M937BE/.
- 2026-12-06T11:40:33Z – claude-strata – shell_pid=33725 – T025 benchmark — OPEN, owner gate, not completable in this run (agent claude, Kitty Conductor): the benchmark must be the owner's run of npm run bench on their machine with a real GPU (visible Chromium window), and the WP's own risk table rules out headless or software-GPU smoke numbers as evidence. The conductor environment this WP ran in has no owner session, and the execution host exposes no GPU: /dev/dri does not exist and /sys/class/drm lists no card, so npm run bench cannot produce a valid report here (it would be INVALID on GPU grounds at best, and unrunnable headed at worst). No owner bench report exists anywhere in the mission records (searched status.events.jsonl and the mission folder). Nothing is invented and nothing is re-run. To close T025: the owner runs npm run bench on their real-GPU machine, pastes the full report verbatim (GPU line, ready ms, median frame ms, p99 for capture and build, deltas, verdict) into this Activity Log; the verdict must be PASS. Supporting evidence for SALT-003 that does not need the owner is already recorded: the stats project shows identical draw calls (494) and triangles (2,902,527) against the pre-swap fixture in all 10 stability runs and in both full checks of this run.
- 2026-12-06T11:42:00Z – claude-strata – shell_pid=33725 – T029 consistency pass and final gate (agent claude, Kitty Conductor): (1) command cross-check — grep -o 'npm run [a-z:]*' README.md | sort -u lists bench, build, check, check:boot, check:replay, check:visual, dev, format, lint, preview, test:refresh; every one is a package.json script (plus npm test, also in the table); the other named commands exist as files (node scripts/derive-game-module.mjs, npx playwright test, npx vite preview). (2) No stale mentions: grep -n 'game/saltline' README.md matches only src/game/saltline.js lines (7 of them); no public/ or classic-script text remains; no 'three projects' text remains (now four). (3) npm run check green with the final README: exit 0 in 84.0 s (plus 83.6 s from a clean dist and 85.3 s a run earlier — three consecutive greens this session, 64 unit tests and 10 Playwright tests each). (4) Commit carries README.md only. (5) SALT-002: this WP changes no player-facing output (evidence and docs only), so the owner's blanket playtest waiver of 2026-12-05 (first Activity Log entry, scope includes WP05) applies and its lapse condition is not triggered; no new waiver was requested or invented. Remaining open item: T025, the owner's real-GPU benchmark run (see its entry).
- 2026-12-06T11:43:18Z – claude-strata – shell_pid=33725 – Kitty Conductor run 18 (primary implement): moved to blocked. Wrap-up was already complete when this fallback tick fired; nothing further to do: - **Committed**: `abba1a2` on `kitty/mission-three-from-npm-01M937BE-lane-e` — `docs(readme): three.js from npm, generated game module, new checks and refresh rules` (README.md only). Working tree is clean. - **Subtasks**: T023, T024, T026, T027, T028, T029 marked done; T025 left open. - **WP moved**: `blocked` with a note explaining the single open item — the owner must run `npm run bench` on their real-GPU machine and paste the `PASS` report verbatim into the Activity Log (this host has no GPU and no owner session); after that, WP05 moves to `for_review`. - All evidence (10/10 stability with 3 under load, t…
- 2026-12-06T15:03:29Z – owner – shell_pid=33725 – Owner to claude-strata via the Kitty Conductor dashboard (run 19): start the dev server so I can playtest
- 2026-12-06T15:06:45Z – owner – shell_pid=33725 – Owner to claude-strata via the Kitty Conductor dashboard (run 20): playtest done all good
- 2026-12-06T15:06:53Z – claude-strata – shell_pid=33725 – SALT-002 owner playtest recorded (2026-12-06, via the Kitty Conductor dashboard). The owner typed, verbatim: 'playtest done all good'. Context: the owner playtested the dev server (npm run dev, http://localhost:5173/) serving this lane's working tree — the swapped build, swap commit b56e022 (three.js from npm, generated game module) plus the WP05 docs commit abba1a2, which changes nothing the player receives. The report covers the swap; WP05 itself remains blocked on T025 only (the owner's real-GPU npm run bench report, verdict PASS).
- 2026-12-06T15:12:35Z – owner – shell_pid=33725 – Owner to claude-strata via the Kitty Conductor dashboard (run 21): zeljko@ThinkStation-P620:~/Desktop/Data/experiments/saltline$ npm run bench > saltline@0.0.0 bench > vite build && node scripts/bench-compare.mjs vite v8.3.8 building client environment for production... <script src="game/saltline.js"> in "/index.html" can't be bundled without type="module" attribute ✓ 3 modules transformed. computing gzip size... dist/index.html 0.85 kB │ gzip: 0.48 kB dist/assets/index-CdWcIrP5.css 30.77 kB │ gzip: 7.09 kB ✓ built in 47ms bench-compare: headed, 3 run(s) per target, 35 s each, capture c27501f vs dist/ capture run 1: ready 15392 ms, frame median 18.3 ms, p99 …
- 2026-12-06T15:12:57Z – claude-strata – shell_pid=33725 – T025 bench attempt 1 (2026-12-06, owner, pasted verbatim via the dashboard) — REJECTED as evidence, recorded per the never-hide-a-run rule. The owner ran npm run bench from ~/Desktop/Data/experiments/saltline (primary checkout, branch feat/three-from-npm, which does not carry the swap yet; the swap is on the lane branches until mission merge). Proof from the pasted log: the build printed the retired classic-script warning '<script src="game/saltline.js"> in "/index.html" can't be bundled without type="module" attribute', transformed only 3 modules, and emitted no JS bundle (dist/index.html 0.85 kB, one CSS asset, no dist/assets entry) — the swapped build emits one 1,378,335-byte dist/assets entry and no warning. So the run compared capture c27501f against the PRE-SWAP build; the verdict below says nothing about the swap. Full report as pasted — GPU: ANGLE (NVIDIA Corporation, Quadro K2200/PCIe/SSE2, OpenGL ES 3.2), buffer 1280x720, quality high, dpr 1. capture: ready median 4076 ms, frame median 18.4 ms, p99 54.3 ms. build: ready median 3960 ms, frame median 18.5 ms, p99 51.8 ms. delta: ready -2.8%, frame +0.5%. verdict: PASS (frame within +5%, ready within +10%, errors 0 on both). Six runs recorded, 3 per target, 35 s each, 0 errors throughout. Owner asked to re-run against the swapped build (lane-e worktree); that run's report will be recorded when it arrives.
- 2026-12-06T15:17:53Z – owner – shell_pid=33725 – Owner to claude-strata via the Kitty Conductor dashboard (run 22): zeljko@ThinkStation-P620:~/Desktop/Data/experiments/saltline$ cd ~/Desktop/Data/experiments/saltline/.worktrees/three-from-npm-01M937BE-lane-e npm run bench > saltline@0.0.0 bench > vite build && node scripts/bench-compare.mjs vite v8.3.8 building client environment for production... ✓ 8 modules transformed. computing gzip size... dist/index.html 0.89 kB │ gzip: 0.49 kB dist/assets/index-CdWcIrP5.css 30.77 kB │ gzip: 7.09 kB dist/assets/index-BEtxG69O.js 1,378.33 kB │ gzip: 427.85 kB [plugin builtin:vite-reporter] (!) Some chunks are larger than 500 kB after minification. Consider: - Using dy…
- 2026-12-06T15:17:59Z – claude-strata – shell_pid=33725 – T025 benchmark — owner run 2, verdict PASS, ACCEPTED (2026-12-06, owner, pasted verbatim via the dashboard). Correct target this time: run from the lane-e worktree on the swapped build; the pasted log proves it — 8 modules transformed, dist/assets/index-BEtxG69O.js 1,378.33 kB emitted, no classic-script warning. FULL REPORT VERBATIM — SALTLINE BENCH COMPARE   GPU: ANGLE (NVIDIA Corporation, Quadro K2000 class line as printed: 'Quadro K2200/PCIe/SSE2', OpenGL ES 3.2)   buffer 1280x720  quality high  dpr 1. Per-run: capture run 1 ready 5305 ms, frame median 18.3 ms, p99 49.1 ms; build run 1 ready 4143 ms, frame median 18.3 ms, p99 52.7 ms; capture run 2 ready 4079 ms, frame median 18.9 ms, p99 57.1 ms; build run 2 ready 4075 ms, frame median 18.4 ms, p99 57 ms; capture run 3 ready 4064 ms, frame median 18.2 ms, p99 48.2 ms; build run 3 ready 4022 ms, frame median 18.4 ms, p99 49.7 ms. Summary table as printed — capture: ready median 4079 ms, frame median 18.3 ms, p99 49.1; build: ready median 4075 ms, frame median 18.4 ms, p99 52.7; delta: ready -0.1%, frame +0.5%; verdict PASS (frame within +5%, ready within +10%, errors 0 on both). 3 runs per target, alternating, 35 s each, 0 errors on every run. NFR-003/C-006 met: median frame +0.5%, ready -0.1%. SALT-003 draw calls and triangles: the stats project's exact match to the pre-swap fixture (calls 494, tris 2902527) in all 10 stability runs and both full checks. With this, every DoD item is closed: T023-T029 done, owner playtest recorded ('playtest done all good'), owner bench PASS recorded, no refresh.
- 2026-12-06T15:18:21Z – claude-strata – shell_pid=33725 – Kitty Conductor run 22 (chat implement): implementation handed to review. WP05 is done and moved to **for_review**. What went in: - **T025 bench (PASS)**: your run on the swapped build is recorded verbatim — Quadro K2200, frame median +0.5%, ready −0.1%, 0 errors, p99 for both targets. The first attempt (pre-swap build) is also on the log with its rejection rationale, so every run is accounted for. - **All subtasks T023–T029 done**: 10/10 stability (3 under load), check 83.6 s / boot 36.5 s / 1,378,335-byte bundle, clean refresh audit (movement replay untouched, zero refresh commits), README rewritten and committed (`abba1a2`), final `npm run check` green. - **SALT-002**: your playtest ("playtest done all good") is recorded in WP05's and WP04's Activity Logs. The…
- 2026-12-06T15:21:17Z – claude – shell_pid=137680 – Kitty Conductor run 23 (primary review): review: approved. I approved WP05, and it's now in `approved`. **What I checked myself:** - **Handoff gate:** `npm run check` passed: 64 unit tests and 10/10 Playwright tests, including the new `stats` project. - **Refresh audit:** - `git diff main -- tests/replays/movement.json` is empty, so the movement replay is unchanged. - The only commit on the reference and expectation paths is WP01's stats baseline (`767236b`), and there are no `test(refresh):` commits. - **README (commit `abba1a2`, README.md only):** - It covers everything the WP asks for: the npm `three@0.180.0` pin, the module script (the old Vite classic-script warning paragraph is gone), the "game module is generated" rules, and the new checks, …

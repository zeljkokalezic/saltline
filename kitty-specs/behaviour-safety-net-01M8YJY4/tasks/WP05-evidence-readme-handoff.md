---
work_package_id: WP05
title: Evidence, README and handoff
dependencies:
- WP01
- WP02
- WP03
- WP04
requirement_refs:
- C-001
- C-006
- FR-008
- FR-013
- NFR-001
- NFR-002
- NFR-003
- NFR-004
- NFR-005
- NFR-006
planning_base_branch: feat/behaviour-safety-net
merge_target_branch: feat/behaviour-safety-net
branch_strategy: Planning artifacts for this mission were generated on feat/behaviour-safety-net. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/behaviour-safety-net unless the human explicitly redirects the landing branch.
subtasks:
- T025
- T026
- T027
- T028
- T029
phase: Phase 4 - Evidence and handoff
history:
- at: '2026-12-03T19:33:19Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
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

# Work Package Prompt: WP05 – Evidence, README and handoff

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `implementer-ivan`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and select the best match for this work package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/behaviour-safety-net`
- **Final merge target for completed work**: `feat/behaviour-safety-net`
- **Actual execution workspace is resolved later**: `/spec-kitty.implement` decides the lane workspace path from `lanes.json` and records the lane branch in `base_branch`. Sequential WPs in the same lane reuse the same worktree.
- **If the resolved workspace differs from your expectation**: trust the path printed by `spec-kitty agent action implement`; do not manually create a different worktree.
- **If human instructions contradict these fields**: stop and resolve the intended landing branch before working.
- **Never commit `kitty-specs/` files on the lane branch.** Commit only your owned code files there (`git add <owned files>`, not `git add -A`). Record Activity Log entries and status only through `spec-kitty` commands, which write to the planning branch; if `kitty-specs/` shows as changed in the lane worktree, leave it uncommitted. (WP01's approval was refused by the lane guard for this reason.)

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) or the Activity Log below. If this WP was returned from review, every feedback item is your TODO list; log what you changed for each.

---

## Objectives & Success Criteria

Close the mission with evidence and documentation, without touching the game
(SALT-002, SALT-007, C-001, C-006):

1. `README.md` explains the new safety net: what each test catches, how to read
   failures, how references/expectations are refreshed, the recorded
   tolerances/exclusions/masks, and the suggested post-commit comparison run
   (there is no commit hook).
2. A recorded evidence table proves the net works: every new test fails 3/3 on
   a deliberate scratch change and passes again after undo; no false failures
   in 10 runs of an unchanged build.
3. Final timing numbers from a clean build: boot < 60 s, full check < 3 min,
   suggested post-commit run < 3 min (contracts/visual.md, NFR-004/005/006).
   Commits run no checks.
4. The owner's playtest of the unchanged game is handed over (or a recorded
   waiver) before the mission closes (C-006, SALT-002).

**Done when**:

- The Activity Log contains a table: change → test → failures 3/3 → pass after
  undo, plus reliability (10/10) and timing numbers, all measured on this
  machine.
- `npm run check` exits 0 on a clean build; `npm test` fidelity hashes equal
  `tests/fixtures/capture-hashes.json`; `git status` shows no game/page changes.
- README commands match `contracts/npm-scripts.md` exactly; no stale
  "80–90 seconds" boot-check claim; dependency table lists Biome with its
  reason.
- The playtest checklist is in the Activity Log with the owner's outcome (done
  or explicitly waived).

---

## Context & Constraints

Read first:

- `kitty-specs/behaviour-safety-net-01M8YJY4/spec.md` — SC-001–SC-004, edge
  cases (commits not guarded, browser update, fonts blocked).
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/npm-scripts.md` — the
  commands the README must document.
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/visual.md` — recorded
  tolerances/masks/refresh policy to document.
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/post-commit-check.md` —
  suggested post-commit comparison run (no hook; commits never run checks).
- The Activity Logs of WP01–WP04 — they carry the measurements (tolerances,
  worker count, full-check timings, run counts). Use them; do not re-invent numbers.
- Existing `README.md` — keep its structure and voice; update, don't rewrite
  the game description.

Constraints:

- Only `README.md` is owned by this WP. Do not edit specs, tests, configs, or
  the game/page; if a README claim and the code disagree, the code wins —
  report the discrepancy in the Activity Log.
- Deliberate changes live **only** in a scratch copy of `dist/` (backup under
  `/tmp`), never in `public/`, `src/`, `index.html`, or any committed file. `dist/`
  is gitignored; still restore it before finishing (`npm run build` after any
  scratch run).
- Owner playtest is a human gate. Do not fabricate it: either the owner confirms
  (`SALT-002`) or an explicit recorded waiver is obtained; if neither, report
  the mission as blocked at handoff and do not claim closure.
- nvm per shell: `. ~/.nvm/nvm.sh && nvm use >/dev/null && <command>`.
- No CI, no new dependency.

---

## Subtasks & Detailed Guidance

### Subtask T025 – Update `README.md`

**Purpose**: Make the safety net usable and reviewable by a developer who did
not build it (FR-013, SALT-007).

**Steps**:

1. **Commands table**: replace/extend the existing table with the exact
   contract rows from `contracts/npm-scripts.md`: `lint`, `format`,
   `check:boot`, `check:visual`, `check:replay`, `check`, `test:refresh`,
   plus unchanged `dev`/`build`/`preview`/`test`/`bench`.
   State that `npm run check` is the handoff gate.
2. **Get started**: keep `npm ci --ignore-scripts` and
   `npx playwright install chromium`; state that there is no commit hook to
   install.
3. **Verifying a change**: update the automated-check section:
   - `npm run check` now includes lint, boot, screenshots and replays;
   - update the boot-check time from "about 80–90 seconds" to the measured
     value (WP02's Activity Log; target < 60 s) and note the worker-count env
     override (`PLAYWRIGHT_WORKERS`);
   - note ports 4173/4174 and the fonts-blocked condition still apply.
4. **New section: the safety net** (short, concrete):
   - what screenshots cover (title, in-game, pause, settings) and how they are
     captured (fixed seed, `shot` quality, fixed frame, drawing off until the
     captured frame);
   - what replays cover (movement/interaction exact; firing tolerance) and the
     fixed `dt` / frame-keyed input model;
   - **recorded tolerance numbers** and any excluded scene or mask with its
     reason (from WP02's Activity Log; contracts/visual.md requires this);
   - **how to read failures**: screenshot failures leave actual/expected/diff
     images under `test-results/`; replay failures list
     `path: expected X, got Y (rule)`.
5. **Refresh workflow** (highlighted as reviewed-before-commit):
   ```bash
   npm run test:refresh
   git diff tests/replays tests/visual   # review before committing
   ```
   State plainly: references and expectations change **only** through this
   command; a normal run never writes them; a browser update that shifts images
   must be resolved by a reviewed refresh, not a loosened tolerance.
6. **Post-commit checks section**: state plainly that **no commit hook exists**
   and commits run no checks. Recommend running the comparisons after
   committing — `npm run check` before handoff (target < 3 min), or the shorter
   `npm run check:visual` / `npm run check:replay`. Make clear that a green
   commit is not a green check (per `contracts/post-commit-check.md`).
7. **Dependencies table**: add `@biomejs/biome` 2.6.9 with its reason
   (format + lint owned code) and note four exact dev dependencies, zero
   runtime.
8. **Project layout**: add the new files (`tests/e2e/visual.spec.js`,
   `tests/e2e/replay.spec.js`, `tests/e2e/support/*`, `tests/replays/`,
   `tests/visual/__screenshots__/`, `tests/unit/compare.test.js`, `biome.json`).
9. Keep the controls/URL-settings sections accurate — the game is unchanged;
   do not alter behaviour claims.
10. Cross-check every README command against `package.json` and every file
    path against the tree; no command or path may be stale.

**Files**: `README.md` (edit).

**Validation**: a reader can go from clone to running the full check using only
the README; commands and paths exist; numbers match WP02/WP04 logs.

### Subtask T026 – Record reliability evidence

**Purpose**: NFR-001/NFR-002 evidence, not assumptions.

**Steps**:

1. Screenshots: run `npm run check:visual` (or `npx playwright test --project visual`)
   10 consecutive times on the unchanged build; every run passes, with the
   configured tolerance. Record 10/10.
2. Replays: run `npm run check:replay` 10 consecutive times; all pass. Run at
   least 3 of them while unrelated CPU load is active (e.g.
   `npx vite build --outDir /tmp/saltline-load` in parallel — must not touch
   `dist/`). Record the load method and pass counts (NFR-002 requires ≥ 3 under
   load).
3. Record the table in the Activity Log:
   `test | mode | runs | passes | tolerance/notes`.
4. If any run fails on an unchanged build, stop: that is a finding (flaky test),
   not something to retry away. Report it with the failing values for WP02/WP03
   owners; do not loosen tolerances to hide it.

**Files**: none (evidence in Activity Log).

**Validation**: 10/10 screenshots, 10/10 replays (≥ 3 loaded), all recorded.

### Subtask T027 – Record change-detection evidence

**Purpose**: FR-008/NFR-003/SC-001 — the passing check is meaningful.

**Steps**:

1. Build once (`npm run build`), back up `dist/` (`cp -a dist /tmp/saltline-dist-good`).
2. For each change, patch **`dist/` only**, run the concerned project **without**
   rebuilding (a rebuild would overwrite the patch), and record:
   | Change | Test that must fail |
   |---|---|
   | stylesheet colour change in built CSS | visual (`title` or another named scene) |
   | rendering setting change (e.g. exposure/lighting constant in built script) | visual (`in-game`) |
   | player movement speed constant | replay (`movement`, final position) |
   | enemy damage or count | replay (`firing`, combat outcome) |
3. Each change must fail 3 out of 3 runs, naming the scene or listing the
   differing values. Record the failure lines.
4. Restore from the backup, rerun the concerned project: pass. Repeat for all
   four; then rebuild `dist/` to leave a clean tree.
5. Confirm `git status` shows no source modifications and nothing under `dist/`
   (gitignored) was committed; the deliberate changes never entered `public/`,
   `src/`, or `index.html`.
6. Record the evidence table in the Activity Log:
   `change | test | 3/3 fails | pass after undo | failure evidence location`.
   These are the numbers SC-001/WP05's report will cite.

**Files**: none committed (scratch `dist/` only).

**Validation**: ≥ 4 changes, each caught 3/3, each undone and passing, no
source changes, clean tree after rebuild.

### Subtask T028 – Record timing evidence from a clean build

**Purpose**: SC-002/NFR-004/NFR-005 final numbers on the owner's machine.

**Steps**:

1. `rm -rf dist test-results playwright-report && npm run build` then run
   `npm run check:boot` timed; must be < 60 s; record the figure and the
   worker count used.
2. From another clean state (`rm -rf dist test-results`), run `npm run check`
   timed end to end; must be < 3 min and exit 0; record wall time.
3. Record the suggested post-commit comparison timing from WP04 (or re-measure
   quickly): the recommended `npm run check` after committing is the full-check
   number from step 2. There is no hook timing; commits run nothing.
4. Compare the numbers with SC-002 and NFR-004/NFR-005; if any budget is missed,
   report it explicitly with the bottleneck rather than claiming success.

**Files**: none (evidence in Activity Log).

**Validation**: all three budgets met and recorded, or failures reported.

### Subtask T029 – Owner playtest handoff, README consistency and final gate

**Purpose**: Close the mission per SALT-002/C-006 and prove the tree is green.

**Steps**:

1. Re-read the README's playtest checklist (Look/Menus/Controls/Settings/A full
   round/Offline fonts) and hand it to the owner as the closure gate. Record
   the owner's outcome in the Activity Log: `playtest done` with date/notes, or
   `waived` with the owner's reason. **Do not** record a playtest that did not
   happen.
2. Cross-check README against the tree one last time (commands, paths,
   dependency table, tolerances/masks). Fix wording only — no test/config edits.
3. Final gate: `npm test` (fidelity + compare unit tests), `npm run lint`,
   and `npm run check` from a clean build; all exit 0. Confirm fidelity hashes
   equal `tests/fixtures/capture-hashes.json` (C-001) and `git status` shows no
   game/page changes.
4. Summarise for the mission report: WP coverage (FR/NFR), evidence table,
   timings, exclusions/masks, owner outcome, and the one risk carried forward
   (interactive play covered by screenshots + playtest, not by replays — D2).
5. If anything is red, report precisely what failed and do not claim closure.

**Files**: `README.md` (final corrections only).

**Validation**: gate green; evidence summarised; owner outcome recorded or
waiver explicit.

---

## Test Strategy

```bash
. ~/.nvm/nvm.sh && nvm use >/dev/null
npm ci --ignore-scripts && npx playwright install chromium
npm run check              # timed, clean build, exit 0
npm test                   # fidelity + compare unit tests
npm run lint
npm run check:visual       # 10 consecutive runs
npm run check:replay       # 10 consecutive runs, 3 under load
```

Scratch evidence runs patch `dist/` only; back up and restore, rebuild at the
end. Record every number.

---

## Risks & Mitigations

- **Claiming evidence without runs** → every row in the table must cite a run
  count and a failure output; reviewers check the citations.
- **Deliberate change leaking into committed files** → scratch `dist/` only,
  backup/restore, `git status` proof at the end.
- **Flaky unchanged build** → stop and report; do not loosen tolerance or skip
  (spec edge case: exclude and document only unrepeatable scenes).
- **README drifting from the script contract** → copy commands from
  `contracts/npm-scripts.md`/`package.json`, not from memory.
- **Owner playtest assumed** → only record what happened; a waiver must be
  explicit (SALT-002, C-006).
- **Numbers copied from planning rather than measured** → use WP01–WP04 logs
  and fresh runs; the README's timing must match this machine.

---

## Definition of Done

- README accurate on commands, failures, refresh workflow, tolerances/masks,
  the suggested post-commit run and dependencies; no stale timing.
- Evidence table recorded: 4 deliberate changes × 3/3 fails + undo pass;
  screenshots 10/10; replays 10/10 (≥ 3 loaded); boot < 60 s; full check < 3 min;
  suggested post-commit run < 3 min; commits never run checks.
- Owner playtest outcome recorded (or explicit waiver) — no fabricated closure.
- Final `npm run check` exits 0; fidelity hashes unchanged; no game/page
  edits in `git status`.

## Reviewer Guidance

- Verify every evidence row cites actual runs and output, not estimates.
- Verify the deliberate changes were made in `dist/` only and reverted; the
  tree is green afterwards.
- Verify README commands match `package.json` exactly and paths exist; timing
  numbers match the Activity Logs.
- Verify the owner playtest/waiver is explicit and attributable.
- Verify no CI file, no new dependency beyond Biome, and no game/page diff.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T19:33:19Z – system – Prompt created.

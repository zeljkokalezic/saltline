---
work_package_id: WP19
title: README, evidence and owner gates
dependencies:
- WP16
- WP17
- WP18
requirement_refs:
- C-009
- FR-008
- FR-012
- FR-013
- FR-014
- NFR-001
- NFR-002
- NFR-003
- NFR-004
- NFR-005
- NFR-009
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-readable-game-modules-01M9613X
base_commit: 8a3882e4bc2bb4aa46fbf3c33ecf52deaa4f7ab6
created_at: '2026-12-07T07:30:01.902987+00:00'
subtasks:
- T085
- T086
- T087
- T088
- T089
- T090
- T091
phase: Phase 6 - Tests, docs and evidence
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: scribe-sally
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

# Work Package Prompt: WP19 – README, evidence and owner gates

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `scribe-sally`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/readable-game-modules`
- **Final merge target for completed work**: `feat/readable-game-modules`
- **Execution worktree**: its own lane from `lanes.json`, based on WP16, WP17 and WP18 (the implement command
  merges those lanes in). Trust the path it prints. Everything this WP measures must be measured in that
  worktree, which holds the whole restructured game.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `README.md` by name. The evidence goes in this
  file's Activity Log through spec-kitty commands, never by committing `kitty-specs/` on the lane.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

1. **README** (FR-014, SALT-007, SC-003): it describes the hand-maintained game source — layout and every module,
   how to edit the game now, the fidelity check, the generator's new role, the lint exceptions, the conventional
   names, the files exempt from the 2,000-line limit, the commands — plus a short decision note. A reader can go
   from any row of the controls table to the module that implements it.
2. **Final evidence** (FR-008, NFR-001–NFR-005, NFR-009, SC-004, SC-005): 10/10 visual and replay runs, check
   timings, bundle size, the no-refresh audit, the fidelity output, lint, and the dependency audit.
3. **Owner gates** (FR-012, FR-013, SALT-002, SALT-003, C-009): the owner's benchmark against the pre-mission build
   and the owner's final playtest, recorded exactly as reported.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/spec.md` (FR-008, FR-012–FR-014, NFR-001–NFR-005, SC-001–SC-006);
- `kitty-specs/readable-game-modules-01M9613X/quickstart.md` (all of it: gates, owner benchmark, owner playtest,
  final evidence);
- `kitty-specs/readable-game-modules-01M9613X/contracts/game-source.md` ("Editing after the mission");
- the Activity Logs of WP05 (lint table with reasons), WP08 (module list, data files), WP16 (vocabulary, marker
  list, lint re-enables), WP17 (helpers tested), WP18 (smoke runs);
- `README.md` as it is now. Sections that describe the old generated module: the intro (around line 10),
  "Commands", the ES-module paragraph (around line 70), "Verifying a change" → "Benchmark", "The game module is
  generated" (around line 279), "URL settings" (the developer-only paragraph), "Project layout", the size
  paragraph, "Dependencies" (the Biome row and the allowlist paragraph), the timing table, "Decisions".
- Bash in unattended runs rejects `for` loops and `bash -c`: run repeated commands one by one.

## Subtasks & Detailed Guidance

Run **T088 first**: its timings and size feed the README in T086.

### Subtask T085 – README: layout, modules, editing, the generator's role

1. Replace "The game module is generated" with a section such as "The game source":
   - the entry `src/game/saltline.js` (imports in evaluation order, then the boot code; C-010);
   - a **module list**: every file under `src/game/`, one line each with what it covers (WP08's `covers`
     strings, updated to the final names), grouped by area;
   - **how to edit the game now**: by hand; keep module forms to those in contracts/game-source.md; a top-level
     binding is written only in its own module; import order is evaluation order;
   - **the generator's new role**: `scripts/derive-game-module.mjs` is kept as the record of how the module was
     first derived from the capture and still produces the fidelity check's reference; it no longer produces game
     source; `scripts/restructure/` (rewrite, rename, split, `layout.json`) is the record of the de-minify.
2. Add a **"Where things are"** table: each row of the Controls table (Move, Look, Fire, Aim, Reload, Cut relay,
   Jump, Sprint, Crouch, Melee, Pause), plus enemy spawning, the pause menu and settings persistence → the module
   that implements it (SC-003, US1 scenario 4). Verify each row by opening the module.
3. Update the intro, the ES-module paragraph and the Controls note on Melee and `Q` (point to where they are
   marked). In "URL settings", replace "Read the script before relying on them" with where the developer-only
   settings are read and marked.

### Subtask T086 – README: checks, lint, names, exemptions, commands, layout

1. **The fidelity check**: what `npm run check:fidelity` proves (alpha-equivalence with the reference apart from
   names, formatting, comments, module layout and the five listed rewrites), how to read a finding
   (`file:line:column  kind  …`), that it runs inside `npm run check`, and that **the first mission that changes
   gameplay on purpose must retire or re-base it** as an explicit decision (plan "Post-design Charter re-check").
2. **Lint exceptions**: the `biome.json` override for `src/game/**`, one line per rule with its reason (WP05's
   table, minus any rule WP16 turned back on). Update the Dependencies section's Biome row and allowlist
   paragraph: the game source is now formatted and linted.
3. **Conventional names**: the list from `tests/fixtures/conventional-names.json` (at most 20) and the rule the
   binding-name test enforces, including `tests/fixtures/kept-names/` (minified names kept because they are
   idiomatic, each with its role; analysis C1) and what a later edit must do when it renames or removes one.
4. **NFR-007 exemptions**: each data or shader file over 2,000 lines with its reason.
5. **Commands table**: add `npm run check:fidelity` and `npm run bench -- --baseline <dir>`; in "Verifying a
   change" → "Benchmark", describe the baseline comparison (quickstart "Owner benchmark").
6. **Project layout** tree: the new modules (by area), `scripts/game-fidelity.mjs`, `scripts/restructure/`, the new
   tests (`game-fidelity`, `binding-names`, `restructure-*`, `game-helpers`, `bench-compare`) and fixtures
   (`game-reference.json`, `conventional-names.json`, `fidelity-gates.json`, `kept-names/`); drop the "never
   edit by hand" and
   "future work" lines.
7. **Numbers**: the timing table and the size paragraph with T088's measurements.

### Subtask T087 – Decision note and consistency pass

1. Under "Decisions", add "Readable game modules (2026-12)": the game is now hand-maintained modules de-minified
   from the generated module; only binding names, formatting, comments, module layout and five listed syntax
   rewrites changed; proven by the fidelity check over all of the code and by the unchanged safety net
   (screenshots, the exact movement replay, the firing replay within tolerance, identical draw calls and
   triangles), and gated on the owner's benchmark and playtest; code with no effect was kept and marked;
   the full record is in `kitty-specs/readable-game-modules-01M9613X/`. Mention the decision ids
   DM-01M9614ENT7NJSPK6GQTC96D29, DM-01M961XNJYZNW627KVGSAQZ0KC, DM-01M961YTJ7TJ050C6307VR302Z,
   DM-01M962042V7HZAPGG8ZDDPMCHS, DM-01M962X7TA3MW8QXNJJQJY18Z6 and DM-01M9630Q3ASKJKFQFJ466Q8HAF.
2. Consistency pass: every command named in the README exists in `package.json` or `scripts/`; every path exists;
   no sentence still calls the game generated or minified; the "Mission workflow" section is untouched (it
   mirrors `.claude/CLAUDE.md`).
3. Never write a hash sign followed by a number in any notes you add to this WP file (the issue-matrix gate reads
   it as a GitHub issue).

### Subtask T088 – Stability, timings and size

1. `npm run build`.
2. Run `npx playwright test --project visual` ten times, one command at a time; record each result. Then
   `npx playwright test --project replay` ten times. Both must pass 10/10 (NFR-001, NFR-002). Also run
   `npx playwright test --project stats` once more (494 draw calls, 2,902,527 triangles, exactly; NFR-003).
3. Clean timing: remove `dist`, `test-results` and `playwright-report`, then time `npm run check` (under 3 minutes)
   and `npm run check:boot` (under 60 seconds) (NFR-005). Record wall times and compare with WP01's baseline.
4. Size: the built game files (page, stylesheet, bundled script) and their total, within 1,531,183 bytes
   (NFR-004); `tests/unit/build-output.test.js` enforces it. Record the breakdown.
5. A failure is a defect in the restructure: stop, record it, and hand it back (it belongs to the WP that changed
   that code); never refresh (C-002).

### Subtask T089 – No-refresh, fidelity, lint and dependency audit

1. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json` → empty, and
   `git log --oneline e033610..HEAD -- tests/visual tests/replays tests/fixtures/render-stats.json` → empty: no commit
   in the mission touched a reference (FR-008, SC-004).
2. `npm run check:fidelity` → record the summary (statements compared, functions matched, bindings mapped,
   normalised rewrites per kind, unrenamed 0, listed forms left 0).
3. `npm run lint` → 0 warnings, 0 errors (NFR-008). `npm run format` changes nothing.
4. `git diff e033610 -- package-lock.json` → empty; `git diff e033610 -- package.json` → only the `check:fidelity`
   script; `npm ls three` → `three@0.180.0` (NFR-009, C-006).
5. Offline: the built game must still boot with the font service blocked (the boot check does this; record it).

### Subtask T090 – Owner benchmark (FR-012, SALT-003)

1. Hand the owner the exact procedure from quickstart.md "Owner benchmark": a worktree of `main` built as the
   baseline, then `npm run bench -- --baseline ../saltline-base/dist` on their machine with a real GPU.
2. Record exactly what the owner reports: the verdict (PASS / FAIL / INVALID), the median and p99 frame times for
   both builds, the time to ready, and the comparison with the three-from-npm note (p99 about 7% higher on the
   swapped build, within run noise).
3. PASS requires the median within +5% (NFR-003). A FAIL is a defect to investigate (SALT-003), not something to
   explain away.
4. Unattended runs cannot do this (no GPU, no owner): park the WP with the unblock action "owner: run
   `npm run bench -- --baseline <pre-mission dist>` per quickstart.md and report the verdict, medians and p99s".

### Subtask T091 – Owner playtest (FR-013, SALT-002, SC-001)

1. Hand the owner quickstart.md "Owner playtest" in full: look, menus, keyboard and mouse (every controls row,
   mouse capture and the fallback, Melee and `Q` still doing nothing), gamepad, touch, settings persistence, a
   full round (three relays, the boat, the debrief, a death and Retry), and offline.
2. If earlier WPs waived their playtest in favour of this one, list them so the owner knows this playtest covers
   them.
3. Record exactly what the owner reports: "no difference", or each difference (each is a defect to fix), or a
   waiver with its reason. Never record anything the owner did not say.
4. Unattended: park with "owner: run the final playtest (quickstart.md, Owner playtest) and report no difference,
   the differences, or a waiver with its reason".

## Definition of Done

- [ ] T085–T091 done and marked done.
- [ ] README current; "Where things are" verified; decision note added; consistency pass clean.
- [ ] Evidence recorded: 10/10 visual, 10/10 replay, stats exact, timings within budget, size within budget,
  no-refresh audit empty, fidelity summary, lint 0/0, dependencies unchanged.
- [ ] Owner benchmark verdict PASS with medians and p99s recorded.
- [ ] Owner playtest "no difference" (or a recorded waiver with its reason) recorded verbatim.

## Reviewer Guidance

- Pick three controls rows and follow the README to the module; the behaviour must be there.
- Re-run one `--project replay` and `npm run check:fidelity` yourself.
- Confirm the owner's words in the Activity Log are quoted, not paraphrased into something stronger.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:22:40Z – claude – The owner's blanket SALT-002 waiver (2026-12-06, verbatim: "give playtest waiver to all tasks I will playtest at the end") covers WP01-WP18. WP19's final playtest (T091) is the owner's playtest and stays required.
- 2026-12-07T07:45:59Z – claude-strata – shell_pid=871845 – T088-T089 evidence, all on the committed tree (commit 5e0fc9a for the README; code untouched). T088: npm run build ok. npx playwright test --project visual run 10 times, one command at a time: 10/10 pass (39.5-45.9 s each). --project replay run 10 times: 10/10 pass (21.3-22.8 s each). NFR-001 and NFR-002 met. --project stats run once: pass, draw calls 494 and triangles 2,902,527 exactly (fixture equality; NFR-003 render half). Clean timing (dist, test-results, playwright-report removed, 3 workers): npm run check 105.0 s (under 3 min, NFR-005; mission baseline at WP01 was 1 m 25 s; growth is the extra unit tests, 281 vs 95), npm run check:boot 35.2 s (under 60 s, NFR-005). Size: page 896 + stylesheet 30,777 + bundled script 1,378,467 = 1,410,140 bytes, within the 1,531,183 budget (NFR-004; bundle 13,518 bytes under the 1,391,985-byte captured script). T089: git diff e033610 over tests/visual, tests/replays, tests/fixtures/render-stats.json empty and git log e033610..HEAD over the same paths empty (FR-008, SC-004, nothing refreshed). npm run check:fidelity exit 0: ok, 184 statements compared, 360/360 functions matched, 11630 bindings mapped, normalised rewrites source R1-R5 all 0 (reference R1 1086, R2 26, R3 1782, R4 607, R5 135), listed forms left 0, unrenamed 0, kept-conventional 0, stale kept-names 0, 35 modules, 4.7 s. npm run lint: 0 warnings, 0 errors (NFR-008) with 42 infos, all lint/complexity/noUselessRename in src/game. npm run format FINDING: it is not a no-op — biome check --write applies the 42 noUselessRename safe fixes and rewrote 9 game files (shorthand patterns like damage: damage = 28 to damage = 28). Reverted; the tree is clean. The rewrite is fidelity-neutral (the check reads k: k and k as the same property) but touches game source, so applying it is its own recorded cleanup; the README documents this under Lint exceptions. git diff e033610 -- package-lock.json empty; git diff e033610 -- package.json shows only the check:fidelity script line (NFR-009, C-006). npm ls three: the lane worktree has no node_modules of its own and resolves dependencies from the parent checkout; npm --prefix /mnt/data/experiments/saltline ls three prints three@0.180.0. Offline: the boot check blocks Google Fonts and its 3 tests pass, so the built game boots with the font service blocked (NFR-008/offline step).
- 2026-12-07T07:46:04Z – claude-strata – shell_pid=871845 – T085-T087 README rewrite, commit 5e0fc9a (README.md only). New/updated sections: intro; Commands (check:fidelity row, bench --baseline); the ES-module paragraph; Verifying a change Benchmark (baseline comparison per quickstart Owner benchmark); The game source (entry, 34-module list with covers strings grouped by area from scripts/restructure/layout.json, how to edit with the allowed module forms, the generator's record role and scripts/restructure); The fidelity check (what it proves, finding format, runs inside npm run check, retirement rule for the first mission that changes gameplay on purpose); Lint exceptions (all 14 override rules with WP05's reasons, none re-enabled by WP16, plus the noUselessRename infos finding); Binding names (the 14 conventional names, the kept-names records and what a later edit must do); The 2,000-line limit (material-shaders.js data file plus the six files under owner waiver DM-01M97NM1PC1DR6WJQYPT7X11B0); Where things are (every controls row plus enemy spawning, pause menu, settings persistence, verified by opening each module); Melee/Q and developer-only URL settings pointers to their markers; Project layout tree; timing table and size paragraph with the T088 numbers; Dependencies Biome row and allowlist paragraph; Decisions: Readable game modules (2026-12) with the six decision ids. Consistency pass: every npm command named exists in package.json, every referenced path exists, no sentence calls the game generated or minified in the present tense, Mission workflow section untouched.
- 2026-12-07T07:46:11Z – claude-strata – shell_pid=871845 – T090 and T091 are owner gates (FR-012, FR-013, SALT-002, SALT-003) and cannot run in this unattended environment: no owner, no real GPU. Everything else in WP19 is done and committed. Parking blocked with the two unblock actions: (1) owner: run npm run bench -- --baseline <pre-mission dist> per quickstart.md Owner benchmark (build main in a worktree first) and report the verdict, median and p99 frame times for both builds, and time to ready; PASS requires the median within +5 percent. (2) owner: run the final playtest (quickstart.md, Owner playtest) and report no difference, the differences, or a waiver with its reason. This playtest covers the blanket SALT-002 waiver of 2026-12-06 that waived WP01-WP18 playtests.
- 2026-12-07T07:47:04Z – claude-strata – shell_pid=871845 – Kitty Conductor run 100 (primary implement): moved to blocked. Everything is in place and verified. WP19 is complete except for the two owner gates, which are parked as blocked per SALT-002/SALT-003. ## Summary **What I did in the lane worktree** (commit `5e0fc9a`, `README.md` only — WP19's owned surface): - **T085** — Replaced "The game module is generated" with **The game source**: the entry's shape, the 34-module list grouped by area with `covers` strings, how to edit by hand (allowed module forms, own-module writes, import order = evaluation order), the generator's new role (reference producer + record) and `scripts/restructure/`. Added the **Where things are** table — every controls row plus enemy spawning, pause menu and settings persistence, eac…
- 2026-12-07T07:47:49Z – owner – shell_pid=871845 – Owner to claude-strata via the Kitty Conductor dashboard (run 101): Tell me the commands that I need to run next end what do you need back
- 2026-12-07T07:49:35Z – owner – shell_pid=871845 – Owner to claude-strata via the Kitty Conductor dashboard (run 102): eljko@ThinkStation-P620:~/Desktop/Data/experiments/saltline$ git worktree add ../saltline-base main npm --prefix ../saltline-base ci --ignore-scripts npm --prefix ../saltline-base run build npm run bench -- --baseline ../saltline-base/dist git worktree remove ../saltline-base Preparing worktree (checking out 'main') HEAD is now at 13e56d5 docs(three-from-npm-01M937BE): record owner settlement of DRIFT-1 and DRIFT-2 added 41 packages, and audited 42 packages in 1s 13 packages are looking for funding run `npm fund` for details found 0 vulnerabilities > saltline@0.0.0 build > vite build vite v8.…
- 2026-12-07T07:50:11Z – claude-strata – shell_pid=871845 – Owner benchmark attempt (2026-12-07, dashboard): the owner ran the quickstart procedure from the primary checkout, but that checkout was on pre-mission code (main-era scripts/bench-compare.mjs), which prints 'bench-compare: unknown argument --baseline' — the --baseline support (WP18) lives on the mission lanes and has not been merged into feat/readable-game-modules yet (merge happens after WP19 approval). The baseline worktree ../saltline-base was built fine from main (bundle 1,378.33 kB) and was then removed. Re-issued the procedure with explicit paths: baseline from main, benchmark and playtest from the lane-d worktree (kitty/mission-readable-game-modules-01M9613X-lane-d, commit 5e0fc9a), which carries every WP. No verdict reported yet.
- 2026-12-07T07:58:36Z – owner – shell_pid=871845 – Owner to claude-strata via the Kitty Conductor dashboard (run 103): Playtest okay zeljko@ThinkStation-P620:~/Desktop/Data/experiments/saltline$ cd ~/Desktop/Data/experiments/saltline git worktree add ~/saltline-base main npm --prefix ~/saltline-base ci --ignore-scripts npm --prefix ~/saltline-base run build cd ~/Desktop/Data/experiments/saltline/.worktrees/readable-game-modules-01M9613X-lane-d npm run bench -- --baseline ~/saltline-base/dist Preparing worktree (checking out 'main') HEAD is now at 13e56d5 docs(three-from-npm-01M937BE): record owner settlement of DRIFT-1 and DRIFT-2 added 41 packages, and audited 42 packages in 1s 13 packages are looking for fu…
- 2026-12-07T07:58:43Z – claude-strata – shell_pid=871845 – Owner gates reported on the Kitty Conductor dashboard (2026-12-07), verbatim. T090 owner benchmark (FR-012, SALT-003): the owner built the pre-mission baseline from main (13e56d5) and ran npm run bench -- --baseline from the lane-d worktree on a Quadro K2200, 3 runs per target, 35 s each. Report: baseline ready median 3984 ms, frame median 17.8 ms, p99 53.7; build ready median 4136 ms, frame median 17.6 ms, p99 48.7; delta +3.8% ready, -1.1% frame; verdict PASS (frame within +5%, ready within +10%, errors 0 on both). Against the three-from-npm note (p99 about 7% higher on the swapped build): this run's build p99 is lower than the baseline's, inside run noise. T091 owner playtest (FR-013, SALT-002, SC-001): the owner built and previewed the final build from the lane-d worktree and answered, verbatim: 'Playtest okay'. Recorded as the owner's playtest approval after the quickstart checklist (look, menus, keyboard and mouse incl. capture and fallback, Melee and Q inert, gamepad, touch, settings persistence, a full round with death and Retry, offline); this playtest stands in for the blanket waiver of 2026-12-06 that covered WP01-WP18. Both gates satisfied; T090 and T091 marked done; WP19 handed to review.
- 2026-12-07T07:58:53Z – claude-strata – shell_pid=871845 – Clarification of the previous entry: the owner's playtest answer, verbatim, is only 'Playtest okay'; it lists no differences. The quickstart checklist items (look, menus, keyboard and mouse incl. capture and fallback, Melee and Q inert, gamepad, touch, settings persistence, a full round with death and Retry, offline) were the procedure handed to the owner for this playtest, not something the owner enumerated back. The benchmark numbers in the previous entry are quoted from the owner's pasted report.
- 2026-12-07T07:59:14Z – claude-strata – shell_pid=871845 – Kitty Conductor run 103 (chat implement): implementation handed to review. Both gates are recorded and WP19 is handed off: - **Benchmark**: PASS — frame median −1.1% (17.6 vs 17.8 ms), ready +3.8% (4136 vs 3984 ms), p99 48.7 vs 53.7 ms, 0 errors on both builds. Quoted verbatim in the WP19 Activity Log, including the comparison with the three-from-npm p99 note. - **Playtest**: your "Playtest okay" recorded verbatim (listed as an approval with no differences enumerated — not paraphrased into anything stronger). It stands in for the waived WP01–WP18 playtests. - T090 and T091 marked done — all seven subtasks complete — and **WP19 moved to `for_review`**, with the full evidence (10/10 visual, 10/10 replay, stats exact, check 105 s, boot 35.2 s, size within budget, no-…
- 2026-12-07T08:01:22Z – claude – shell_pid=871845 – Kitty Conductor run 104 (primary review): review: approved. I approved WP19 and moved it to `approved`. **What I checked** - **README** (commit `5e0fc9a`, which only changes `README.md`): - The module table matches the 35 files under `src/game/` exactly. - All 14 lint rules turned off in `biome.json` for the game source are listed, each with its reason. - The conventional-names and kept-names lists match their fixture files. - Every npm command it names exists in `package.json`, and every path exists. - The "Mission workflow" section is unchanged. - **"Where things are" table:** I followed the Reload, Cut relay and Enemy spawning rows into the modules, and the behaviour is there. The Melee and `Q` bindings in `src/game/input/input.js` carry the `// …

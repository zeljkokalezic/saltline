---
work_package_id: WP16
title: Name coverage gate
dependencies:
- WP09
- WP10
- WP11
- WP12
- WP13
- WP14
- WP15
requirement_refs:
- FR-003
- FR-009
- FR-011
- FR-013
- NFR-006
- NFR-007
- NFR-008
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
subtasks:
- T072
- T073
- T074
- T075
- T076
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: lexical-larry
authoritative_surface: src/game/
create_intent:
- tests/fixtures/fidelity-gates.json
execution_mode: code_change
model: ''
owned_files:
- src/game/**
- tests/fixtures/fidelity-gates.json
- tests/fixtures/kept-names/**
- biome.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP16 – Name coverage gate

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `lexical-larry`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/readable-game-modules`
- **Final merge target for completed work**: `feat/readable-game-modules`
- **Execution worktree**: the mission's game lane. Trust the path printed by
  `spec-kitty agent action implement WP16 --agent <name>`. This WP depends on WP09–WP15.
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

Close the naming work and make it permanent:

1. **Turn name enforcement on**: `"namesEnforced": true` in `tests/fixtures/fidelity-gates.json`. From now on
   `tests/unit/binding-names.test.js` runs and the fidelity CLI treats `unrenamed`, `kept-conventional` and stale
   kept-names entries as blocking (NFR-006, SC-002, contracts/fidelity-check.md "The name report").
2. **Zero** unrenamed bindings, zero unaccepted `kept-conventional` bindings (minified names that happen to be on
   the conventional list; analysis C1), zero stale entries in `tests/fixtures/kept-names/*.json` and zero
   non-conventional short names anywhere in `src/game/**`.
3. **Consistent names across modules**: one concept, one word (DIRECTIVE_001; the review judgement R7 leaves to
   naming reviews, applied once across the whole game).
4. **FR-009 complete**: the Melee and `Q` bindings, every unused function and value, and every developer-only URL
   setting carry their comments (US4).
5. **NFR-007 and NFR-008 hold**: no non-data file over 2,000 lines; lint 0/0.

Success: `npm run check:fidelity` and `npx vitest run tests/unit/binding-names.test.js` pass with enforcement on;
`npm run check` is green; nothing refreshed.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/contracts/game-source.md` ("Names", "Comments");
- `kitty-specs/readable-game-modules-01M9613X/contracts/fidelity-check.md` ("The name report");
- `kitty-specs/readable-game-modules-01M9613X/research.md` R7, R8;
- the Activity Logs of WP05–WP15 (the lint decisions, the seed tables, the module list, every marker recorded, any
  export renamed with `--also`);
- the naming rules and rename procedure in WP09's prompt (they apply unchanged: names only through
  `scripts/restructure/rename-bindings.mjs`, maps outside the repository, `--also` for exports).

`tests/fixtures/conventional-names.json` is fixed (at most 20 entries). Do not add to it to make the test pass; a
change to it is a separate decision for the owner.

## Subtasks & Detailed Guidance

### Subtask T072 – Turn on enforcement

1. Set `"namesEnforced": true` in `tests/fixtures/fidelity-gates.json`.
2. Run `npx vitest run tests/unit/binding-names.test.js` and `node scripts/game-fidelity.mjs --unrenamed src/game/`.
   Record the counts. Anything listed is T073's work.
3. Commit the switch together with T073's fixes, or after them, so the lane is never left with a failing check at a
   commit you hand off.

### Subtask T073 – Sweep the remainder

1. Fix every remaining unrenamed, short or `kept-conventional` binding, wherever it is (files outside the ten
   areas, stragglers the area WPs missed, bindings an export rename re-exposed). Use the rename script as in WP09.
   Keep a listed short name only where it is idiomatic, with its `role` recorded in the matching
   `tests/fixtures/kept-names/<scope>.json`; remove any stale entry.
2. Re-run until `--unrenamed src/game/` prints nothing and the binding-name test passes.
3. Review the `tests/fixtures/kept-names/*.json` records once across the whole game: every `role` must match what the binding
   actually holds (spot-check at least 20 entries across areas, more if any is wrong). Record the entry count per
   name and per area in the Activity Log.
4. Record each file touched and why the binding was missed (helps the retrospective).

### Subtask T074 – Cross-module consistency

1. List every export: for each module, its `export function|class|var|let|const` names (read the files or use the
   fidelity `--json` binding data).
2. Look for synonym drift: the same concept under different words (`relay`/`node`/`switch`, `deltaSeconds`/
   `elapsed`/`frameTime`, `enemy`/`guard`/`hostile`, `create`/`build`/`make` for the same kind of factory) and
   for one word used for different concepts.
3. Pick the canonical word per concept (prefer the game's own words in the README) and rename the outliers —
   exports with `--also` and every importer. Do not churn names that are already clear; only fix real drift.
4. Record the short vocabulary you settled on (concept → word) in the Activity Log; WP19 may include it in the
   README.

### Subtask T075 – FR-009 audit

1. `node scripts/game-fidelity.mjs --unused src/game/`: every listed binding must have, directly above its
   declaration, `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   or WP05's `biome-ignore` marker form. Add any missing one.
2. The Melee bindings (`F`, `V`, middle button, `RB`, `R3`) and `Q`: present, unchanged, and marked (US4
   scenario 1).
3. Every developer-only URL setting read (`show`, `cam`, `exposure`, `dt`, `noweapon`, `dynres` and the others the
   code reads; README "URL settings"): marked `// Developer-only URL setting: <what it does>.` (US4 scenario 3).
4. Record the final marker list (file, line, what) in the Activity Log for WP19 and the reviewer.

### Subtask T076 – NFR-007, lint, gates and owner handoff

1. `wc -l` over `src/game/**/*.js`: no non-data file over 2,000 lines (renames make lines longer and the formatter
   wraps them, so re-check). If one now exceeds the limit, stop and ask: the fix is a layout change.
2. Lint: `npm run lint` → 0/0. Optionally, for rules WP05 turned off with the reason "fires on minified names",
   try turning each back on: keep it on only if it now reports nothing; record each decision. Do not turn off any
   new rule without a reason recorded.
3. `npm run check:fidelity` → exit 0 with enforcement on. `npm run check` → green.
4. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
5. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest") or to waive it
   in favour of the final playtest in WP19. Record exactly what the owner says. Unattended: park with "owner:
   playtest WP16 or waive it with a reason".

## Definition of Done

- [ ] T072–T076 done and marked done.
- [ ] `namesEnforced` is `true`; the binding-name test and the fidelity CLI pass.
- [ ] Vocabulary recorded; drift fixed; FR-009 marker list complete.
- [ ] NFR-007 and lint hold; gates green; no-refresh diff empty.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Run `npx vitest run tests/unit/binding-names.test.js` yourself with enforcement on.
- Spot-check ten `tests/fixtures/kept-names/*.json` entries: the binding at each `ref` really is the idiom its `role`
  claims.
- Spot-check five concepts across modules for consistent words.
- Run `--unused src/game/` and confirm every line has its marker.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:22:35Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T04:09:19Z – claude-strata – shell_pid=871845 – T072-T075 complete and committed. T072: namesEnforced=true in tests/fixtures/fidelity-gates.json (c0f390a); binding-names.test.js runs the gate, 7 tests pass; --unrenamed reports 0 unrenamed, 0 kept-conventional, 0 stale kept-names. Flipping the switch broke two synthetic-source harnesses (restructure-split.test.js, checkSplit in game-fidelity.test.js): a synthetic game is its own reference, so every declared name keeps the reference name by construction, and the real kept-names records go stale against it. Fixed with a gates test seam on checkGameFidelity (the same pattern as the reference and keptNames seams), passing namesEnforced:false in those two harnesses only; the three affected test files pass 81 tests (cbfcd7f). The guard warned these three files are outside WP16 owned_files; the change is a direct consequence of T072 and is flagged for the reviewer. T073: the sweep was already zero at claim time. Verified all 3 kept-names records against the reference source: core.json t at ref 2844 is the interpolation factor in the lerp helper bi(i,e,t); input.json x,y at refs 524069/524074 are the normalized pointer coordinates for edge turning; every role matches what the binding holds. Independent scan for short declarations: every i/j/k is a for-loop counter (auto-accepted), gl and x are conventional-list names whose reference name differs; no stale records; nothing to rename. T074: enumerated the exports of all 35 modules. build* is consistently the physical-mesh/structure factory, create* the subsystem factory; the three seeded-random functions are distinct implementations with clear names; no guard/hostile bindings exist. Fixed the frame-delta drift: deltaSeconds renamed to deltaTime in saltline.js, weapons/weapon-viewmodel.js, world/harbour-skyline.js, world/ground.js, ui/hud.js and render/create-render.js, and elapsedSeconds renamed to elapsedTime in saltline.js and world/ground.js (c0f390a); all through rename-bindings.mjs, one map per file version, maps outside the repo, fidelity check ok per batch, and every binding file-local, so no export was renamed and no --also was needed. Settled vocabulary: frame delta = dt (top-level game.time, conventional) and deltaTime (parameters and locals); accumulated time = elapsedTime; enemy = enemy; relay = relay (relayNode for the node prop); top-level names kept per the WP09 rule unless clearly wrong. T075: --unused lists 264 bindings; audited every entry: 33 carry a DM-01M961YTJ7TJ050C6307VR302Z marker; the other 231 are tool false positives per the WP09/WP10/WP11/WP15 precedent - 151 have 2+ other occurrences in their file (call sites; spot-verified renderPass, addMesh and startMusic by grep) and 80 have a single other occurrence (property-shorthand reads like update: updateHud, call sites, or member writes into HUD paint targets that WP15 recorded as the codes effect); zero genuinely dead unmarked bindings. The Melee bindings at input.js:15,165,450 and Q at input.js:20 are present, unchanged and marked; the menus Melee row is marked (d604ee3). Every developer-only URL-setting read is marked: added the last two, names (registry-and-builders.js:88) and wpose (weapon-viewmodel.js:1121) (35c45d7); the documented settings seed, q, autostart, noaudio, fov, shot and bench carry no marker by design.
- 2026-12-07T04:09:23Z – claude-strata – shell_pid=871845 – T076 partial; WP parked blocked on NFR-007. wc -l over src/game: six files exceed 2,000 lines - world/crane-and-ships.js 3485, props/quayside-props.js 2594, render/create-effects.js 2155, world/level-build-kit.js 2116, audio/sound-generators.js 2113, props/yard-clutter.js 2004. All pre-existing at WP16 claim (identical counts at ea7b0b4; this WPs commits did not touch those files). Introduced by the WP09-WP15 renames plus formatter reflow: crane-and-ships.js was 1,946 lines at the WP08 split (8481291). The WP11 reviewer cited the 3,485-line count and approved it, but T076.1 instructs stop and ask when a file exceeds the limit because the fix is a layout change; unattended, that decision belongs to the owner. Unblock action: owner decides (a) a re-split layout WP for the six files, or (b) revise or waive NFR-007 (for example raise the limit, or list the files in the README with reasons as WP19 does for data files); then re-run T076 and move WP16 to for_review. The rest of T076 is green: npm run lint exit 0 (0 errors, 0 warnings, 42 infos); no biome override re-enabled - each maps to a syntax form the fidelity rewrites preserve (comma operator, assign-in-expression, minified numerals), not to names, so each would fire identically on the named source; no new rule turned off; npm run check:fidelity exit 0; npm run check exit 0 (247 unit tests passed, 10 playwright passed); the no-refresh diff vs e033610 is empty. SALT-002 owner handoff: covered by the blanket playtest waiver of 2026-12-06 (scope WP01-WP18; the owner playtests once at the end in WP19), so no separate ask.
- 2026-12-07T04:09:45Z – claude-strata – shell_pid=871845 – Kitty Conductor run 94 (primary implement): moved to blocked. WP16 is parked. Final state: **Done and committed (3 commits on lane-a):** - `c0f390a` — **T072**: `namesEnforced: true` in `tests/fixtures/fidelity-gates.json`; gate test runs (7 pass), `--unrenamed` reports 0/0/0. **T073**: sweep verified clean; all 3 kept-names records checked against the reference source (lerp `t`, pointer `x`/`y`) — roles all match. **T074**: full export-vocabulary audit; the real drift was the frame delta — `deltaSeconds`→`deltaTime` in 6 files and `elapsedSeconds`→`elapsedTime` in 2, all through `rename-bindings.mjs`, fidelity-verified per batch. - `35c45d7` — **T075**: audited all 264 `--unused` entries (33 marked, 231 verified tool false positives per the WP10 prec…
- 2026-12-07T07:13:30Z – owner – shell_pid=871845 – Owner to claude-strata via the Kitty Conductor dashboard (run 95): Explain in detail what do you need
- 2026-12-07T07:15:26Z – owner – shell_pid=871845 – Owner to claude-strata via the Kitty Conductor dashboard (run 96): Waive NFR-007 and record a followup
- 2026-12-07T07:15:45Z – claude-strata – shell_pid=871845 – NFR-007 resolved by owner waiver. The owner answered the Decision Moment DM-01M97NM1PC1DR6WJQYPT7X11B0 on the Kitty Conductor dashboard 2026-12-07 with the words verbatim: "Waive NFR-007 and record a followup". The decision is resolved in the ledger with the rationale. Waiver scope: the six src/game files over 2,000 lines produced by the WP09-WP15 renames plus formatter reflow (world/crane-and-ships.js 3485, props/quayside-props.js 2594, render/create-effects.js 2155, world/level-build-kit.js 2116, audio/sound-generators.js 2113, props/yard-clutter.js 2004); no other file exceeds the limit. Followup recorded: revisit splitting these six files along content boundaries (the WP08 split tooling applies) or raise the NFR-007 limit in a later mission; WP19 should document the waiver in the README next to the data-file exemptions, citing this decision. T076 is therefore complete under the waiver: lint 0/0, check:fidelity 0, npm run check 0 (247 unit + 10 playwright), no-refresh diff vs e033610 empty, SALT-002 covered by the blanket playtest waiver of 2026-12-06 (owner playtests in WP19). Moving WP16 to for_review.
- 2026-12-07T07:16:19Z – claude-strata – shell_pid=871845 – Kitty Conductor run 96 (chat implement): implementation handed to review. Done. The waiver is recorded and WP16 is handed to review: - **Decision resolved** (`DM-01M97NM1PC1DR6WJQYPT7X11B0`) with your words verbatim — "Waive NFR-007 and record a followup" — scoped to the six files, rationale recorded. - **Followup recorded** twice: in WP16's activity log (for WP19 to document the waiver in the README next to the data-file exemptions) and on the mission's tracer surface (`design-decisions`): revisit re-splitting the six files or raising the limit in a later mission. - **T076 marked done**; T072–T076 all done. - **WP16 moved to `for_review`** — the pre-review regression gate ran, and the move succeeded (one refusal first: the decision files in `kitty-specs/` needed…
- 2026-12-07T07:20:50Z – claude – shell_pid=871845 – Kitty Conductor run 97 (primary review): review: approved. I approved WP16, and the conductor has moved it to `approved`. **Checks I ran myself:** - **Name gate:** `namesEnforced` is `true`. `npx vitest run tests/unit/binding-names.test.js` passes 7 of 7, and the enforced test actually ran rather than being skipped. `npm run check:fidelity` exits 0 with 0 unrenamed names, 0 conventional short names that nothing accepts, and 0 stale kept-names entries. - **Kept names:** there are only three entries. The `t` in `core.json` is the lerp interpolation factor (`game-core.js:173`). The `x` and `y` in `input.json` are the normalized pointer position (`input.js:220`). All three roles are correct, and `conventional-names.json` is unchanged. - **Consistent wo…

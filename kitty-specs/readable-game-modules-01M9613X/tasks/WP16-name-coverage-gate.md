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

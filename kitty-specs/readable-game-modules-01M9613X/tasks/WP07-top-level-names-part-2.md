---
work_package_id: WP07
title: Top-level names, statements 293–543
dependencies:
- WP06
requirement_refs:
- C-003
- C-005
- FR-003
- FR-004
- FR-005
- FR-009
- FR-013
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
subtasks:
- T033
- T034
- T035
- T036
- T037
phase: Phase 3 - One file, step by step
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/
create_intent:
- tests/fixtures/kept-names/top-level.json
execution_mode: code_change
model: ''
owned_files:
- src/game/saltline.js
- tests/fixtures/kept-names/top-level.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP07 – Top-level names, statements 293–543

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `frontend-freddy`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/readable-game-modules`
- **Final merge target for completed work**: `feat/readable-game-modules`
- **Execution worktree**: the mission's game lane. Trust the path printed by
  `spec-kitty agent action implement WP07 --agent <name>`. This WP depends on WP06.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/saltline.js` by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Finish the top-level naming: every top-level binding whose reference binding sits in **reference statements
293–543** gets a meaningful name, consistent with the names WP06 chose. At the end, **no top-level binding in the
game is unrenamed**, so the split (WP08) produces readable imports from the start.

Also mark no-effect top-level code in the range (FR-009) and record the subsystem seed table for 293–543.

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/saltline.js` lists no top-level binding at all
(no line with `ref-stmt`); the gates are green; the seed table is in the Activity Log.

**You choose the names** (C-005): no naming tool, nothing sent elsewhere. Renames only through
`scripts/restructure/rename-bindings.mjs`.

## Context & Constraints

Read first:

- WP06's prompt, sections "Naming rules" and "The rename procedure": they apply here unchanged. In short:
  lowerCamelCase / UpperCamelCase, at least 3 characters unless conventional, unique and import-friendly,
  the game's own vocabulary, no shadowing of well-known browser globals, never touch properties, strings, shader
  text, settings keys, ids, classes or `window.__*` hooks; maps outside the repository, applied with the rename
  script, positions re-listed after each batch; `kept-conventional` lines (minified names that happen to be on
  the conventional list) are renamed, or kept with a recorded role in `tests/fixtures/kept-names/top-level.json`
  (analysis C1);
- WP06's Activity Log: its names, seed table and any refusals;
- `kitty-specs/readable-game-modules-01M9613X/contracts/game-source.md`, `research.md` R1, R5, R6, R7;
- `README.md` "Playing" (controls, URL settings, Melee and `Q`), "The safety net" (the test hooks).

What the reference statements 293–543 contain (research R1):

| Reference statements | What is there |
|---|---|
| 293, 321, 448 | namespace objects (`br(<ns>, {…})`), each exporting `create` and `showcase` |
| 494 | the weapons namespace; it also exports `TUNE`, the weapon tuning table |
| 529–543 | the boot and test-hook block: `window.__frames`, `__ready`, `__fatal`, `__errors`, the `console.error` wrapper, `window.__G` and the final boot call (`QC()` in the minified module) |

The `window.__*` names are **properties** and never change; only the bindings around them do. The final boot call's
function is the game's start-up entry point: name it accordingly (for example `bootGame`), after reading it.

## Subtasks & Detailed Guidance

### Subtask T033 – Worklist and consistency with WP06

1. `node scripts/game-fidelity.mjs --unrenamed src/game/saltline.js` → keep the top-level lines with `ref-stmt`
   293–543; record the count. Also `--unused src/game/saltline.js` for T036.
2. Skim WP06's names: reuse its vocabulary (if WP06 called something `relay`, do not call it `node` here). If you
   find a WP06 name that is wrong or inconsistent, you may rename it again in this WP; record each such change and
   why.

### Subtask T034 – Functions and classes

Name the top-level functions and classes in the range. Read each namespace object first: its getters reveal what
the original module exported (`create`, `showcase`, and for 494 `TUNE`). Expect the player, enemies, weapons, HUD
and menu, audio and input code largely in this half; confirm by reading. Apply in batches; commit per subsystem.

### Subtask T035 – `var`/`let`/`const` bindings, including the boot block

Name the remaining top-level bindings in the range: tuning tables (`TUNE` is a property key on the namespace and
stays; the binding behind it gets a name such as `weaponTuning`), shared game state, the boot block's locals at
top level (frame counters, error lists, the wrapped `console.error`). The test hooks read properties such as
`__G.player.pos.x`; those are properties and stay exactly as they are.

### Subtask T036 – No-effect markers and the seed table

1. Mark each unused top-level binding in the range:
   `// No effect today: <what it is> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or keep WP05's `biome-ignore` marker form where it exists).
2. If the Melee or `Q` bindings, or the developer-only URL settings (`show`, `cam`, `exposure`, `dt`, `noweapon`,
   `dynres` and others, README "URL settings"), are top-level in this range, mark them now; otherwise WP09 does.
3. Seed table for 293–543 in the Activity Log, same format as WP06's. Together the two tables must cover every
   reference statement 0–543 exactly once. Flag the boot block (529–543) as "entry".

### Subtask T037 – Gates, zero top-level unrenamed, owner handoff

1. `--unrenamed src/game/saltline.js` → **no** `ref-stmt` line anywhere.
2. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green.
3. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
4. Any failure is a defect: fix it (revert the batch, rename again); never refresh.
5. Activity Log: counts, WP06 names you changed and why, markers, the seed table.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest") or to waive it
   in favour of the final playtest in WP19, and record exactly what the owner says. Unattended: park with
   "owner: playtest WP07 or waive it with a reason".

## Definition of Done

- [ ] T033–T037 done and marked done.
- [ ] No top-level binding in the game is unrenamed or an unaccepted `kept-conventional`.
- [ ] Markers added; seed tables of WP06 and WP07 together cover 0–543 once.
- [ ] Gates green; no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Sample 20 names from this half and 5 from WP06's: are they consistent in vocabulary?
- `git diff --word-diff` should show only identifier changes, comment lines, shorthand expansions and the
  formatter's line reflow.
- Confirm the `window.__*` hook properties and the boot order are untouched (the boot check and the title
  screenshot prove the start-up order).

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:27Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.

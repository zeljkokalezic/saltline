---
work_package_id: WP12
title: 'Local names: props'
dependencies:
- WP08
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
- T056
- T057
- T058
- T059
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/props/
create_intent:
- tests/fixtures/kept-names/props.json
execution_mode: code_change
model: ''
owned_files:
- src/game/props/**
- tests/fixtures/kept-names/props.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP12 – Local names: props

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
  `spec-kitty agent action implement WP12 --agent <name>`. This WP depends on WP08.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/props/` files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Give a meaningful name to every **local** binding (parameters, `catch` parameters, inner functions and classes,
`var`/`let`/`const` inside functions and blocks) declared in `src/game/props/**`: the props registry (the
original module that exported `PROP_SIZES` and `register`, research R1), the registrations such as
`"container20"`, and the prop builders. Mark unused values (FR-009).

Prop identifiers such as `"container20"` are **strings** and never change; neither do `PROP_SIZES` keys and other
property names.

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/props/` prints nothing; the gates are green.

Exported names were chosen in WP06–WP07: leave them unless one is clearly wrong; an export rename needs `--also`
with every importer and is recorded.

## Naming rules and procedure

**You choose the names** (C-005): no naming tool, no code sent elsewhere. Renames only through
`scripts/restructure/rename-bindings.mjs`.

Rules (contracts/game-source.md "Names"):

- lowerCamelCase; UpperCamelCase for classes and constructor functions; no new SCREAMING_CASE.
- Descriptive: `doorPanel`, `rungSpacing`, `containerLength`, `stackHeight` — not `g`, `m`, `l`, `s`.
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  `tests/fixtures/kept-names/props.json` (create it as `{ "accepted": [] }` if needed; an `i`/`j`/`k` `for` loop
  counter is accepted automatically). Stage that file
  by name together with your renames.
- At least 3 characters unless conventional (`tests/fixtures/conventional-names.json`), and conventional names
  only where idiomatic (coordinates, loop counters).
- Reuse the vocabulary of WP06–WP11.
- Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`, `location`, `history`,
  `name`, `status`, `top`, `parent`, `origin`).
- **Never change** property names, strings (prop ids), shader and template text, URL setting names, saved-settings
  keys, element ids and classes, `window.__*` hooks (FR-005).

Procedure:

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/props/ > <scratch>/props.txt`.
2. Function by function: parameters first, then locals and inner functions.
3. One map per file version, outside the repository (never committed):
   `{ "file": "src/game/props/<file>.js", "sha256": "<sha256sum now>", "renames": [ { "at": "L:C", "from": "g", "to": "frameGeometry" } ] }`.
4. `node scripts/restructure/rename-bindings.mjs --map <map>`; it formats, checks fidelity and rolls back on
   failure. On refusal, choose another name or re-list; retry.
5. Re-list; repeat; commit per file: `refactor(game): name props/<file> locals (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T056 – Inventory

1. List the files in `src/game/props/` with line counts; note any data-only files (WP08's list).
2. `--unrenamed src/game/props/`: record the count per file. `--unused src/game/props/` for T059.
3. Read the registry first (`register`, `PROP_SIZES`, the `create`/`showcase` exports): its parameters set the
   vocabulary for every builder (prop id, size, options, the group being built).

### Subtask T057 – Functions, classes and parameters

Name inner functions, classes and every parameter first. Builders tend to repeat a pattern (create geometry,
materials, meshes, add to a group, return it); use the same parameter and local names across builders so they
read alike.

### Subtask T058 – Remaining locals

Name the remaining locals: geometries, materials, meshes, groups, dimensions, loop indices, offsets. Merged
geometries come from `mergeGeometries` (a `three` add-on import; that name stays).

### Subtask T059 – Markers, gates and owner handoff

1. Mark each value or function `--unused` lists in `props/`:
   `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or WP05's `biome-ignore` marker form, if chosen). A `showcase` export used only by a developer-only setting
   (for example `show`) gets `// Developer-only: <what it does>.` Record each marker.
2. `--unrenamed src/game/props/` → nothing.
3. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green, including the render stats.
4. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
5. Any failure is a defect: revert the batch and rename again; never refresh.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest") or to waive it
   in favour of the final playtest in WP19. Record exactly what the owner says. Unattended: park with "owner:
   playtest WP12 or waive it with a reason".

## Definition of Done

- [ ] T056–T059 done and marked done.
- [ ] No unrenamed, unaccepted `kept-conventional` or non-conventional short binding in `src/game/props/`.
- [ ] Prop id strings and `PROP_SIZES` keys unchanged; markers recorded.
- [ ] Gates green; no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Compare two builders: do they use the same names for the same roles?
- `git diff --word-diff` shows only identifier changes, comments, shorthand expansions and formatter reflow.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:38Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T02:13:49Z – claude-strata – shell_pid=871845 – move-task auto-committed 163ca89 'chore(WP12): commit lane deliverables for review', but that commit contained only another agent's in-progress world files (src/game/world/crane-and-ships.js, level-build-kit.js), which WP12 does not own. Reset it (git reset --mixed HEAD~1); both files are back as uncommitted working-tree changes for their owner. All WP12 deliverables were already committed by name earlier (e44fa23, 0bce802, 2e81117, 7fafd55, 93c1f9f, ddab09d); nothing of WP12 was lost.
- 2026-12-07T02:14:08Z – claude-strata – shell_pid=871845 – Kitty Conductor run 81 (primary implement): implementation handed to review. WP12 is complete and handed off. Final state: **Implementation (6 commits on the lane branch, all by name, props-only):** - `e44fa23` registry-and-builders.js — 553 renames - `0bce802` quayside-props.js — 552 renames - `2e81117` yard-clutter.js — 671 renames - `7fafd55` machinery.js — 307 renames - `93c1f9f` clutter-geometry.js — 363 renames - `ddab09d` T059 markers — 6 markers (quayside `options`/`rightEdgeX`, yard `unusedRandom`/`strapCornerTrig`, machinery `unusedInteriorCheck`/`unusedFarSlopeAngle`); clutter-geometry's two `--unused` flags left unmarked as write-through-alias false positives per the WP10 review precedent, explained in the commit message; `poseMatrixScratch` already carr…
- 2026-12-07T02:48:11Z – claude – shell_pid=871845 – Kitty Conductor run 85 (primary review): review: approved. I approved WP12 (local names in `src/game/props/`) and moved it to `approved`. **What I checked** - **Renames:** six commits, all limited to `src/game/props/`. They rename 2,446 local bindings across five files and add six "No effect today" markers for the unused values. `--unrenamed src/game/props/` prints nothing. - **Unused-value report:** of its nine entries, six have the new markers, and `poseMatrixScratch` already had a marker from the module split. The other two (`colorArray` in `clutter-geometry.js`) are false positives: the code changes them only by writing into them (`x[i] *= v`), which the report counts as a write, not a use. I read both spots to confirm. - **Strings unchanged:**…

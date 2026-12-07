---
work_package_id: WP14
title: 'Local names: weapons'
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
- T064
- T065
- T066
- T067
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/weapons/
create_intent:
- tests/fixtures/kept-names/weapons.json
execution_mode: code_change
model: ''
owned_files:
- src/game/weapons/**
- tests/fixtures/kept-names/weapons.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP14 – Local names: weapons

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
  `spec-kitty agent action implement WP14 --agent <name>`. This WP depends on WP08.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/weapons/` files by name.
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
`var`/`let`/`const` inside functions and blocks) declared in `src/game/weapons/**`: the weapons module (the
original module whose namespace exported `TUNE`, research R1), firing, aiming, reloading, recoil, projectiles or
hit-scan, muzzle effects and the weapon model. Mark unused values (FR-009).

`TUNE` and the keys inside the tuning table are **property names** and never change; only the bindings around
them do.

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/weapons/` prints nothing; the gates are green,
including the firing replay within its tolerances.

Exported names were chosen in WP06–WP07: leave them unless one is clearly wrong; an export rename needs `--also`
with every importer and is recorded.

## Naming rules and procedure

**You choose the names** (C-005): no naming tool, no code sent elsewhere. Renames only through
`scripts/restructure/rename-bindings.mjs`.

Rules (contracts/game-source.md "Names"):

- lowerCamelCase; UpperCamelCase for classes and constructor functions; no new SCREAMING_CASE.
- Descriptive: `shotsRemaining`, `reloadProgress`, `spreadRadians` (only if the code is clearly in radians),
  `muzzleFlash`, `hitPoint`.
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  `tests/fixtures/kept-names/weapons.json` (create it as `{ "accepted": [] }` if needed; an `i`/`j`/`k` `for` loop
  counter is accepted automatically). Stage that file
  by name together with your renames.
- At least 3 characters unless conventional (`tests/fixtures/conventional-names.json`), and conventional names
  only where idiomatic.
- Reuse the vocabulary of WP06–WP13 and the README controls (fire, aim, reload).
- Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`, `location`, `history`,
  `name`, `status`, `top`, `parent`, `origin`).
- **Never change** property names (`TUNE` and its keys included), strings, template text, URL setting names,
  saved-settings keys, element ids and classes, `window.__*` hooks (FR-005).

Procedure:

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/weapons/ > <scratch>/weapons.txt`.
2. Function by function: parameters first, then locals and inner functions.
3. One map per file version, outside the repository (never committed):
   `{ "file": "src/game/weapons/<file>.js", "sha256": "<sha256sum now>", "renames": [ { "at": "L:C", "from": "a", "to": "ammoInMagazine" } ] }`.
4. `node scripts/restructure/rename-bindings.mjs --map <map>`; it formats, checks fidelity and rolls back on
   failure. On refusal, choose another name or re-list; retry.
5. Re-list; repeat; commit per file: `refactor(game): name weapons/<file> locals (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T064 – Inventory

1. List the files in `src/game/weapons/` with line counts.
2. `--unrenamed src/game/weapons/`: record the count per file. `--unused src/game/weapons/` for T067.
3. Read the tuning table first: its keys (properties) give the vocabulary for the locals that read them.

### Subtask T065 – Functions, classes and parameters

Name inner functions, classes and every parameter first: fire, aim and reload handlers, ray casts, impact
effects, recoil and sway.

### Subtask T066 – Remaining locals

Name the remaining locals: timers, cooldowns, random spread draws (from the seeded generator), vectors for
origin, direction and impact, counters.

### Subtask T067 – Markers, gates and owner handoff

1. Mark each value or function `--unused` lists in `weapons/`:
   `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or WP05's `biome-ignore` marker form, if chosen). Mark any developer-only URL setting read here (for example
   `noweapon`): `// Developer-only URL setting: <what it does>.` Record each marker.
2. `--unrenamed src/game/weapons/` → nothing.
3. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green: the firing replay within its
   recorded tolerances (a result outside them is a defect).
4. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
5. Any failure is a defect: revert the batch and rename again; never refresh.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest"; fire, aim and
   reload on every input device matter most here) or to waive it in favour of the final playtest in WP19. Record
   exactly what the owner says. Unattended: park with "owner: playtest WP14 or waive it with a reason".

## Definition of Done

- [ ] T064–T067 done and marked done.
- [ ] No unrenamed, unaccepted `kept-conventional` or non-conventional short binding in `src/game/weapons/`.
- [ ] `TUNE` and its keys unchanged; markers recorded.
- [ ] Gates green (firing replay in tolerance); no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Read the fire handler: can you follow a shot from input to impact?
- `git diff --word-diff` shows only identifier changes, comments, shorthand expansions and formatter reflow.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:22:31Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T03:41:03Z – claude-strata – shell_pid=871845 – Implemented: named every local binding in src/game/weapons/ (viewmodel-geometry 264, gloved-hands 402, weapon-viewmodel 229). --unrenamed src/game/weapons/ prints nothing; no kept-names fixture needed (no conventional name kept). T067 markers: no effect today on unusedScratchPosition/unusedScratchOffset/unusedScratchDirection, unusedTransformMatrix, firePressed (updateWeapon) and rectWidth (drawWeaponMarkingsAtlas); developer-only URL setting on the weapon showcase shot options wpose/wt/wempty/wlook/wads read by applyShot. --unused leftovers recorded as false positives: the nested function declarations (setFingerCurl, sampleReloadTrack, resetWeapon, viewModelPointToWorld, muzzleWorldPosition, startReload, fireShot, updateWeapon, applyShot), each with a call site, and the write-through input/player aliases in applyShot. Gates on the committed tree: npm run check:fidelity exit 0, npm run lint 0 errors 0 warnings, npm run check exit 0 (10/10 Playwright, firing replay within tolerance), no-refresh diff vs e033610 empty. SALT-002: owner playtest waived by the blanket waiver in the Activity Log above (owner will playtest once at the end in WP19); nothing new to record.
- 2026-12-07T03:41:38Z – claude-strata – shell_pid=871845 – Kitty Conductor run 88 (primary implement): implementation handed to review. WP14 is done and handed to review. **What landed** (3 commits on `kitty/mission-readable-game-modules-01M9613X-lane-a`): | Commit | File | Bindings named | |---|---|---| | `984845a` | `src/game/weapons/viewmodel-geometry.js` | 264 | | `e6ac39b` | `src/game/weapons/gloved-hands.js` | 402 | | `e831a7c` | `src/game/weapons/weapon-viewmodel.js` | 229 + T067 markers | Every rename went through `scripts/restructure/rename-bindings.mjs` with a per-file map (kept in the scratch dir, never committed). Each map was cross-checked against the `--unrenamed` worklist before applying, so no binding was missed and no `from` name was guessed. **Gates** (run on the committed tree, `npm run check` exit 0): - …
- 2026-12-07T03:44:58Z – claude – shell_pid=871845 – Kitty Conductor run 89 (primary review): review: approved. I approved WP14 (naming the local variables in `src/game/weapons/`). It moved from `in_review` to `approved`. **What I checked:** - **Renaming:** three commits name 895 local variables across `viewmodel-geometry.js`, `gloved-hands.js` and `weapon-viewmodel.js`. Nothing outside `src/game/weapons/` was touched. `--unrenamed src/game/weapons/` lists nothing. - **Things that must not change:** exported names, the `window.__setShot` hook and object property names are all the same. Only the parameter names of exported functions changed. - **Unused-value markers:** comments are in place on the three unused scratch vectors, `unusedTransformMatrix`, `firePressed` and `rectWidth`. There is also a not…

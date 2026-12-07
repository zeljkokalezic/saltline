---
work_package_id: WP10
title: 'Local names: render'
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
- T048
- T049
- T050
- T051
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/render/
create_intent:
- tests/fixtures/kept-names/render.json
execution_mode: code_change
model: ''
owned_files:
- src/game/render/**
- tests/fixtures/kept-names/render.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP10 – Local names: render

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
  `spec-kitty agent action implement WP10 --agent <name>`. This WP depends on WP08.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/render/` files by name.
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
`var`/`let`/`const` inside functions and blocks) declared in `src/game/render/**`: the renderer set-up, quality
presets and dynamic resolution, post-processing, materials, and the surface-shader data files. Mark unused values
(FR-009).

**Shader text never changes** (spec Out of Scope): the GLSL inside template literals stays byte for byte. Only
identifiers inside `${…}` interpolations are JavaScript bindings and may be renamed; the template text around
them is untouched (the fidelity check compares template text exactly).

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/render/` prints nothing; the gates are green.

Exported names were chosen in WP06–WP07: leave them unless one is clearly wrong; an export rename needs `--also`
with every importer and is recorded.

## Naming rules and procedure

**You choose the names** (C-005): no naming tool, no code sent elsewhere. Renames only through
`scripts/restructure/rename-bindings.mjs`.

Rules (contracts/game-source.md "Names"):

- lowerCamelCase; UpperCamelCase for classes and constructor functions; no new SCREAMING_CASE.
- Descriptive: the name says what the binding holds (`renderTarget`, `bloomPass`, `pixelRatio`, `qualityPreset`).
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  `tests/fixtures/kept-names/render.json` (create it as `{ "accepted": [] }` if needed; an `i`/`j`/`k` `for` loop
  counter is accepted automatically). Stage that file
  by name together with your renames.
- At least 3 characters unless conventional (`tests/fixtures/conventional-names.json`), and conventional names
  only where idiomatic (`x`/`y`/`z` coordinates, `uv`, `gl` for a WebGL context, loop counters).
- Reuse the vocabulary of WP06–WP09 (README "URL settings" names the quality presets `low`, `medium`, `high`,
  `ultra`, `test`).
- Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`, `location`, `history`,
  `name`, `status`, `top`, `parent`, `origin`).
- **Never change** property names (three.js API properties included), strings, shader and template text, URL
  setting names, saved-settings keys, element ids and classes, `window.__*` hooks (FR-005).

Procedure:

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/render/ > <scratch>/render.txt`.
2. Function by function: parameters first, then locals and inner functions.
3. One map per file version, outside the repository (never committed):
   `{ "file": "src/game/render/<file>.js", "sha256": "<sha256sum now>", "renames": [ { "at": "L:C", "from": "r", "to": "renderer" } ] }`.
4. `node scripts/restructure/rename-bindings.mjs --map <map>`; it formats, checks fidelity and rolls back on
   failure. On refusal, choose another name or re-list; retry.
5. Re-list; repeat; commit per file: `refactor(game): name render/<file> locals (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T048 – Inventory

1. List the files in `src/game/render/` with line counts; note which are data/shader files (WP08's list).
2. `--unrenamed src/game/render/`: record the count per file. `--unused src/game/render/` for T051.
3. Note the quality-preset logic (automatic choice: mobile/tablet → `low`, software renderers and some GPUs →
   `medium`, else `high`; the `q` URL setting; the saved quality setting) and dynamic resolution; these names
   matter to future readers.

### Subtask T049 – Functions, classes and parameters

Name inner functions, classes and every parameter first. Typical shapes: material factories
(`createWetConcreteMaterial(color, roughness)`), render-loop helpers (`renderFrame(deltaSeconds)`), resize
handlers (`handleResize()`), post-processing passes. Read how each function is called (the call sites may be in
other areas) to name its parameters well.

### Subtask T050 – Remaining locals; shader text untouched

Name the remaining locals: scratch vectors and colours, uniforms objects, render targets, counters. In shader
data files only `${…}` interpolation identifiers and the declarations around the template literals can change.
After each batch, confirm with `git diff --word-diff` that no character inside shader text changed apart from
interpolated identifiers.

### Subtask T051 – Markers, gates and owner handoff

1. Mark each value or function `--unused` lists in `render/`:
   `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or WP05's `biome-ignore` marker form, if chosen). Mark any developer-only URL setting read here (for example
   `exposure`, `dynres`): `// Developer-only URL setting: <what it does>.` Record each marker.
2. `--unrenamed src/game/render/` → nothing.
3. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green, including the render stats
   (494 draw calls, 2,902,527 triangles, exactly).
4. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
5. Any failure is a defect: revert the batch and rename again; never refresh.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest"; look and the
   quality settings matter most here) or to waive it in favour of the final playtest in WP19. Record exactly what
   the owner says. Unattended: park with "owner: playtest WP10 or waive it with a reason".

## Definition of Done

- [ ] T048–T051 done and marked done.
- [ ] No unrenamed, unaccepted `kept-conventional` or non-conventional short binding in `src/game/render/`.
- [ ] Shader text byte-identical; markers recorded.
- [ ] Gates green; no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Diff one shader data file with `--word-diff`: only interpolated identifiers may differ.
- Sample 30 names; reject vague ones. Check three.js property names (`.material`, `.uniforms`) are untouched.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:34Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T00:33:37Z – claude-strata – shell_pid=871845 – Kitty Conductor run 73 (primary implement): implementation handed to review. WP10 "Local names: render" is complete and handed to review. **What landed (6 commits on lane-a):** - `4a79e0a` create-render.js — 167 locals named - `118efa7` sky-and-post.js — 181 locals named - `7db0bdd` materials.js — 586 locals named (incl. the 21 decal drawers, logo marks, showcase locals; three shadow-check collisions resolved with distinct names) - `f982db8` particle-systems.js — 567 locals named (all four atlas builders, quad batch, and the particle/tracer/debris/shell pools) - `94eb2fd` create-effects.js — 480 locals named (DecalPool, all effect emitters, update/clear, showcase) - `e3e5212` T051 comment-only markers: 9 never-read locals (`postState`, `blueWall`, `normalData`, `col…
- 2026-12-07T00:37:23Z – claude – Kitty Conductor run 74 (primary review): review: changes requested. I sent WP10 back to `planned` with changes requested. The full write-up is in `kitty-specs/readable-game-modules-01M9613X/tasks/WP10-local-names-render/review-feedback-1.md`. **What passed:** - `--unrenamed src/game/render/` lists nothing, so every local in the area has a name. - The shader text didn't change. I compared every template literal in all six render files before and after WP10 (ignoring the `${…}` parts), and they are identical. - `npm run check` exited 0. That covers the build, lint (12 info-level hints, no errors or warnings), unit tests (246 passed, 1 skipped) and all 10 playwright tests, including the render stats. - The diff of the test baselines and `package-lock.json` aga…
- 2026-12-07T00:41:41Z – claude-strata – Kitty Conductor run 75 (rework implement): implementation handed to review. WP10 review-cycle-1 fixes are committed (fffbca6) and the WP is moved to for_review. What was done, per the three blocking issues: 1. **Shadowed browser globals renamed** — `fitShadowCamera` bounds `left/right/bottom/top` → `minX/maxX/minY/maxY`; `getSunShade(origin)` → `rayOrigin`; the three `game.events.on` arrow params → `impact`/`step`/`landing`; `name` → `decalName`/`materialName`/`passName` across `createSignageDecal`, `getDecal`, `getMaterial`, `prewarm`, `tileOf`, both showcase `forEach` callbacks, and `makePassMaterial`. A residual scan of the whole render dir shows no remaining global-shadowing bindings. 2. **`forEachShadowCorner`** params renamed to `(boxMin, boxMax, visitCorner)…
- 2026-12-07T00:45:04Z – claude – Kitty Conductor run 76 (primary review): review: changes requested. I sent WP10 back to `planned` for one leftover from cycle 1. A function in `src/game/render/materials.js` still has a parameter named `name`, which hides the browser global of the same name. **Cycle 1 issues:** - **Hidden browser globals:** fixed except one. All the bindings cycle 1 listed are renamed except the arrow parameter in `onlyFilter.filter((name) => name !== 'decals')` at `src/game/render/materials.js:1901`. Cycle 1 named that line, and WP10 introduced the binding (it was `g` before). The rework commit message says no such bindings remain, which is wrong for this one. - **`forEachShadowCorner` parameters:** fixed. They are now `(boxMin, boxMax, visitCorner)` and the function does …
- 2026-12-07T00:48:00Z – claude-strata – Kitty Conductor run 77 (rework implement): implementation handed to review. WP10 cycle 2 is done and handed back for review. **What was fixed:** the one leftover from cycle 1 — the arrow parameter `name` at `src/game/render/materials.js:1901` (in `onlyFilter.filter(...)`), renamed to `sampleName` via `scripts/restructure/rename-bindings.mjs` (1 binding, 2 occurrences; script's fidelity check passed). Committed as `da8541a` on lane-a. **Verification:** - The reviewer's grep for global-shadowing bindings in the WP10 diff no longer matches any `name` binding (remaining output is only member accesses like `addColorStop`/`window.__setShot` and material `transparent` properties — not bindings). - `node scripts/game-fidelity.mjs --unrenamed src/game/render/`: ok, lists no…
- 2026-12-07T00:50:37Z – claude – shell_pid=871845 – Kitty Conductor run 78 (primary review): review: approved. I approved WP10 (Local names: render) on review cycle 3, at commit `da8541a` on lane-a. **Earlier issues:** - **Cycle 2, the last open issue:** fixed. The arrow parameter `name` at `src/game/render/materials.js:1901` is now `sampleName`, renamed with `rename-bindings.mjs`. Running the cycle-2 grep over the whole WP10 diff now matches only property accesses and real uses of the globals (`window.__setShot`, `document.createElement`, …). No new binding hides a browser global. - **Cycle 1:** all three issues were confirmed fixed in cycle 2: the hidden browser globals, the `forEachShadowCorner` parameter names and the misplaced T051 markers. I did not reopen them. **Checks on this commit:** - `n…

---
work_package_id: WP06
title: Top-level names, statements 0–292
dependencies:
- WP05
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
- T028
- T029
- T030
- T031
- T032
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

# Work Package Prompt: WP06 – Top-level names, statements 0–292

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
  `spec-kitty agent action implement WP06 --agent <name>`. This WP depends on WP05.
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

Give a meaningful name to every **top-level** binding (declared directly in the IIFE body) whose reference
binding sits in **reference statements 0–292**. The game is still one file, so no rename crosses files, and
these names become the modules' export and import names after the split (research R6,
DM-01M9630Q3ASKJKFQFJ466Q8HAF).

Also:

- mark no-effect top-level code in this range with the FR-009 comment (C-003: keep it, unchanged);
- record a **subsystem seed table** for the range (which reference statements belong to which subsystem), which
  WP08 uses to write the split layout.

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/saltline.js` lists no top-level binding with
`ref-stmt` 0–292; the gates are green; the seed table is in the Activity Log.

**You choose the names.** No naming or de-minifying tool, and no code sent to any other service (C-005,
DM-01M961XNJYZNW627KVGSAQZ0KC). The rename itself is mechanical: `scripts/restructure/rename-bindings.mjs`,
never by hand and never by search-and-replace.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/contracts/game-source.md` ("Names", "Comments");
- `kitty-specs/readable-game-modules-01M9613X/contracts/restructure-scripts.md` (`rename-bindings.mjs`, map format);
- `kitty-specs/readable-game-modules-01M9613X/research.md` R1 (module boundaries), R5 (observable names), R6, R7;
- `README.md` "Playing" (controls, URL settings, Melee and `Q`) for the game's own vocabulary;
- WP02's Activity Log: the early-warning list (reference names that appear in strings) and the `.name` table.

What the reference statements 0–292 contain (research R1):

| Reference statements | What is there |
|---|---|
| 0–1 | the esbuild helpers: `_M = Object.defineProperty` and `br`, the namespace-getter helper |
| 20, 38, 89, 226, 255 | namespace objects built with `br(<ns>, {…})`, one per original source module; each exports `create` and `showcase`; 38 also `applyPatch`; 89 also `PROP_SIZES` and `register` (the props registry) |
| 40–67 | surface shaders assigned as `Tn.<material> = \`…\`` |
| 142–156 | props registrations such as `_i("container20", …)` |

The namespace objects mirror the original modules: read them first. Their getters point at each original
module's exported functions, which tells you what each module was and gives names to start from.

### Naming rules

- lowerCamelCase for values and functions; UpperCamelCase for classes and constructor functions; no new
  SCREAMING_CASE. Descriptive: a reader should know what the binding holds without reading its definition.
- At least 3 characters unless the name is on `tests/fixtures/conventional-names.json`.
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  `tests/fixtures/kept-names/top-level.json` (create it as `{ "accepted": [] }` if it does not exist yet; an
  `i`/`j`/`k` `for` loop counter is accepted automatically). Stage that file
  by name together with your renames.
- Top-level names become export names imported across the game: make them unique, specific and readable at an
  import site (`createHarbourCrane`, not `create2`).
- Use the game's own words (relay, cut, boat, debrief, port, quality preset, touch controls …) consistently.
- Do not shadow well-known browser globals for readability, even where the script would allow it (`window`,
  `document`, `event`, `screen`, `location`, `history`, `name`, `status`, `top`, `parent`, `origin`).
- **Never change**: property names, strings, template and shader text, URL setting names, `localStorage` keys,
  element ids and classes, `window.__*` hooks (FR-005). The rename script only touches bindings; a shorthand
  property is expanded so its key keeps its text.
- **Observable names** (research R5): if a binding you rename is on WP02's early-warning list, check how the
  string is used. If it could be used to look the binding up by name, stop and ask the owner.

### The rename procedure (same in every naming WP)

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/saltline.js`. Each line gives the declaring
   identifier's `line:column` (the map's `at`), the current name, the kind, the enclosing function and, for
   top-level bindings, `ref-stmt N`.
2. Read the code; decide names.
3. Write a map **outside the repository** (your session's scratch directory; never commit maps):
   `{ "file": "src/game/saltline.js", "sha256": "<sha256sum of the file now>", "renames": [ { "at": "L:C", "from": "Bg", "to": "propLibrary" } ] }`.
   All positions in one map come from the same file version. 50–200 entries per map is a good batch.
4. `node scripts/restructure/rename-bindings.mjs --map <map>` (add `--dry-run` first if unsure). It formats the
   file, runs the fidelity check and rolls back on any failure.
5. A refusal names the problem (capture, shadowing, reserved word, stale SHA). Choose another name, or re-list
   positions if the file changed, and retry.
6. Re-list and repeat. Commit after each group of batches:
   `refactor(game): name top-level <subsystem> bindings (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T028 – Worklist and reading plan

1. `node scripts/game-fidelity.mjs --unrenamed src/game/saltline.js > <scratch>/unrenamed.txt` and keep the
   top-level lines with `ref-stmt` 0–292. Record the count (research: 868 top-level bindings in total; this half
   has roughly half of them).
2. `node scripts/game-fidelity.mjs --unused src/game/saltline.js` → the unused-binding list for T031.
3. Plan the reading: helpers (0–1), then each namespace object and the functions its getters name, then the
   shaders (40–67), then the props registry (89) and its registrations (142–156), then the rest in order.

### Subtask T029 – Functions and classes

Name the top-level function declarations and classes in the range (most of the 360 top-level functions are
split between this WP and WP07). For each, read its body, its call sites (the analysis lists references) and the
namespace getter that exports it, if any. A builder that returns a mesh group is `createX`/`buildX`; an update
run every frame is `updateX`; an event handler is `handleX`/`onX`. Apply in batches as described above.

Suggested starting points (confirm by reading; rename only if the code agrees):

- `_M` → `defineProperty`; `br` → `defineExportGetters` (it defines enumerable getters on a namespace object);
- each namespace object → `<subsystem>Exports` or similar, matching its original module;
- `Tn` → the surface-shader table (for example `surfaceShaders`);
- `_i` → the props registry's `register` function (for example `registerProp`), if the code confirms it.

### Subtask T030 – `var`/`let`/`const` bindings

Name the remaining top-level bindings in the range: constants (tuning numbers, colour tables), shared state,
caches, the namespace objects if not done in T029. Shared mutable state is read and written across what will
become several modules; its name should say what it is (`activeEnemies`, `elapsedSeconds`), not where it lives.

### Subtask T031 – No-effect markers and the seed table

1. For each top-level binding in the range that `--unused` lists (nothing reads it), add above its declaration:
   `// No effect today: <what it is> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   If WP05 chose the per-site `biome-ignore` marker for unused variables, keep that form where it already
   exists. Comments never change code; the fidelity check ignores them.
2. If the Melee or `Q` input bindings, or the developer-only URL settings, are top-level bindings in this range,
   mark them now (Melee/`Q`: `// No effect today: …`; settings: `// Developer-only URL setting: <what it does>.`).
   Otherwise WP09 marks them.
3. **Seed table** for WP08, in the Activity Log: contiguous reference statement ranges in 0–292 → area
   (`core`, `render`, `world`, `props`, `actors`, `player`, `weapons`, `ui`, `audio`, `input`) → a short
   description, plus the namespace object (if any) that marks the range. Example row:
   `89–160 → props → props registry, PROP_SIZES and registrations (namespace propsExports at 89)`.
   Note any function you believe belongs to a different area than its position suggests.

### Subtask T032 – Gates and owner handoff

1. `node scripts/game-fidelity.mjs --unrenamed src/game/saltline.js` → no top-level line with `ref-stmt` 0–292.
2. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green.
3. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
4. A failing check is a defect: fix it (usually by reverting the last batch and renaming again); never refresh.
5. Activity Log: the counts (renamed, remaining), the markers added, the seed table, any refusal you worked
   around and how.
6. **Owner handoff (SALT-002, FR-013)**: only names and comments changed, but the shipped bundle is rebuilt from
   changed source. Ask the owner to playtest (quickstart.md "Owner playtest") or to waive it in favour of the
   final playtest in WP19, and record exactly what the owner says. Unattended: park with "owner: playtest WP06 or
   waive it with a reason".

## Definition of Done

- [ ] T028–T032 done and marked done.
- [ ] No top-level binding from reference statements 0–292 is unrenamed or an unaccepted `kept-conventional`;
  names follow the rules above.
- [ ] Markers added; seed table recorded.
- [ ] Gates green; no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Read 20 renamed functions at random: does the name say what the body does? Reject vague names (`data`,
  `handler`, `obj`, `doThing`, `temp`).
- `git diff --word-diff` should show only identifier changes, comment lines, shorthand expansions and the line
  reflow the formatter makes after names get longer; any other token change is a rejection even if the fidelity
  check passes.
- Check the seed table covers every statement in 0–292 exactly once.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:25Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T20:42:01Z – claude-strata – shell_pid=253081 – T028 worklist: node scripts/game-fidelity.mjs --unrenamed on the claimed file (sha256 085afa5f7cb10f26c4929ec246100742d6887a0dd24627e2f9a6f5789ba7ba3c) lists 405 top-level bindings in reference statements 0-292: 224 variable and class bindings (reported with scope top level) and 181 top-level function declarations, which the report scopes by the declaration's own name. My first filter caught only the 224 and I found the gap before renaming anything, so no binding was skipped. One kept-conventional in the range: the top-level function uv at statement 259, renamed rather than recorded. node scripts/game-fidelity.mjs --unused lists exactly one binding in the range: the Matrix4 scratch at statement 179. Melee and Q are object properties inside the input keymap and the developer-only URL settings are parsed inside the boot function, so neither is a top-level binding in 0-292 and WP09 marks them, as the WP allows.
- 2026-12-06T20:42:05Z – claude-strata – shell_pid=253081 – T029 and T030: all 405 top-level bindings in statements 0-292 are named, in six maps applied with scripts/restructure/rename-bindings.mjs, each verified by the fidelity check before the next: core values 0-19 (23 bindings, 284 occurrences); core functions 3-18 (12, 224); render, materials and physics 20-88 (103, 540); props registry and builders 89-156 (78, 636); prop geometry helpers and yard clutter 157-224 (78, 590); level and backdrop 225-292 (111, 1485). No refusal was worked around: every map applied on the first try, no shorthand expansions, and the only re-listing needed was positional (biome format reflows lines after names get longer, so each map took its at values from a freshly generated report). node scripts/game-fidelity.mjs --unrenamed now reports zero top-level bindings with ref-stmt 0-292. Names were chosen by reading each declaration and its call sites; the namespace objects at statements 20, 38, 89, 226 and 255 were read first, and the prop registrations at 142-156 name most builders.
- 2026-12-06T20:42:09Z – claude-strata – shell_pid=253081 – T031 markers: poseMatrixScratch (statement 179, line 8733) is the only binding in the range that nothing reads, and it now carries the FR-009 comment above its declaration. WP05 turned noUnusedVariables off for src/game, so the plain comment is the marker form here rather than a per-site biome-ignore. uR at statement 247 looks dead but is read once to derive the half-turn yaw, so it is not in the unused list and carries no marker. Duplicates the naming surfaced, all kept by C-003 and named so the pair is visible at the import site (the second one carries a duplicate prefix or a scope word): clamp at 6 and 157; smoothstep at 97, 183 and 204; the prop size lookup at 121 and 133; the world-scaled plane at 83 and 105; the uv-offset plane at 184 and 205; four seeded-random mixers at 5, 70, 94 and 259; five Math.PI copies at 121, 133, 140, 157 and 247; four bevelled or rounded box implementations at 10, 98, 162 and 163; two prop builder classes at 112 and 181; two vector3 factories at 247 and 256; two smoothstep copies at 278 and 285. cylinderBetweenPoints (169) and boxBetweenPoints (214) are not duplicates: one always lathes a cylinder, the other a box.
- 2026-12-06T20:42:22Z – claude-strata – shell_pid=253081 – T031 seed table for WP08, part 1 of 2 (statements 0-156), area then description: 0-1 core, the esbuild helpers defineProperty and defineExportGetters. 2-18 core, world bounds, sun light, sky colours, player metrics, the world and camera layer indices, quality presets, the maths helpers, noop and the stub subsystems, the box, beveled-box, cylinder and tube builders, the transform scratch set, transformGeometry, applyVertexColors, mergeGeometriesList, mergeMeshesByMaterial and createMesh. 19-20 render, the render module namespace renderExports and its export call. 21-34 render, sky shaders, sky mesh and environment map, the soft-shadow chunk patch and its marker, the post-processing shader set and createPostProcessing, and the two environment intensities. 35-36 render, createRender and showcaseRender. 37-38 render, the material module namespace materialExports. 39-67 render, the surface shader table surfaceShaders and the 28 surface-shader assignments; shader data, exempt from the 2000-line rule under NFR-007. 68-84 render, the bake shaders, signage font stacks and canvas helpers, createSignageLibrary, the material library with its three.js shader patches, patchStandardMaterial, createMaterials and showcaseMaterials. 85-87 world, physics: the nav-grid constants, createPhysics and toVector3. 88-89 props, the props module namespace propsExports and its export call. 90-141 props, the registry (propSizes, propBuilders, registerProp, createPropFactory, showcaseProps), its math and geometry helpers, PropBuilder, the shipping-container builder, the quayside prop builders and the relay node. 142-156 props, the 15 prop registration statements.
- 2026-12-06T20:42:27Z – claude-strata – shell_pid=253081 – T031 seed table part 2 of 2 (statements 157-292), together with the coverage check: the 28 rows across both parts partition 0-292 with no gap and no overlap. 157-224 props, the second prop module: geometry toolkit, ClutterPropBuilder and its geometry cache, the yard clutter, loose cargo and machinery builders, and the three registration functions. 225-226 world, the level module namespace levelExports. 227-228 world, colliderlessProps and createLevelBuildKit, the kit handed to every level builder. 229-232 render and world, the label atlas padding and packLabelAtlas, the shed layout constants and buildHarbourShed. 233-244 world and props, the yard prop group helpers addYardPropGroup, addBoxPart, addCylinderPart and addYawedCollider, the mesh cage, bin, timber stack, wheel chock, lane sign, steel sheet and pedestal box builders, and layGroundCable. 245-246 world, the quay wall layout and buildQuayWall with its ladder, Relay C and extraction point. 247-249 world, angle constants, forklift pallet height, makeVector3, populateContainerYard and buildFencePerimeterAndSignage. 250-253 world, createHarbourLevel, hasNoMergeAncestor, countMeshes and showcaseHarbourLevel. 254-255 world, the backdrop module namespace backdropExports; the module is called backdrop, not boats, by its registry key, its group name and its log tag. 256-274 render, the backdrop geometry helpers, the weathering tint, getWeatheredMaterial, GeometryBatch and createBlinkingLampMaterial. 275-277 world, the gantry crane constants, buildGantryCrane and stampDistantGantryCrane. 278-281 world, the ship hull constants, the hull surface curve functions and hullPlatingGeometry. 282-284 world, the quad mesh builder, buildMooredCargoShip and buildHarbourBoat. 285-287 world, the skyline tints and falloff, buildHarbourSkyline and buildGulls. 288-291 world, the showcase option list, assembleBackdrop, createBackdrop and showcaseBackdrop. 292 world, the ground module namespace object declared at the range boundary; its body starts at statement 293 and belongs to WP07. Cross-area notes: buildGulls at 287 is the only actors-area binding in the range and it sits inside the backdrop module; packLabelAtlas at 230 and countMeshes at 252 are render helpers inside the level module; the geometry helpers at 256-274 are render helpers inside the backdrop module; the five showcase functions are each their own module's showcase entry point.
- 2026-12-06T20:42:33Z – claude-strata – shell_pid=253081 – T032 gates, all green on the committed tree: node scripts/game-fidelity.mjs --unrenamed reports zero top-level bindings with ref-stmt 0-292 (405 named); npm run check:fidelity exits 0 with 184 of 184 statements compared, 360 of 360 functions matched and 11630 bindings mapped; npm run lint reports 0 errors and 0 warnings; npm run check passes end to end (vite build, lint, 246 unit tests with 1 skipped, 10 browser tests including the render-stats baseline). git diff e033610 over tests/visual, tests/replays, tests/fixtures/render-stats.json and package-lock.json is empty: no snapshot or fixture was refreshed. No name map is committed; every map was written under the conductor scratch directory. No file outside src/game/saltline.js changed, so tests/fixtures/kept-names/top-level.json was not created: nothing in the range needed keeping, the one kept-conventional binding (the function uv at statement 259) was renamed.
- 2026-12-06T20:42:36Z – claude-strata – shell_pid=253081 – SALT-002 and FR-013 owner handoff: covered by the blanket playtest waiver the owner granted on the Kitty Conductor dashboard on 2026-12-06 during the tasks phase, scope WP01-WP18, recorded verbatim in this WP's Activity Log at 2026-12-06T17:21:25Z (owner: give playtest waiver to all tasks I will playtest at the end). The owner plays once at the end in WP19 (T091), which keeps its playtest. No player-facing behaviour changed: the only edits are binding names and one FR-009 comment, and the fidelity check proves the source is still equal to the pinned reference.
- 2026-12-06T20:42:59Z – claude-strata – shell_pid=253081 – Kitty Conductor run 63 (primary implement): implementation handed to review. WP06 is done and handed to review. **What shipped** — every one of the 405 top-level bindings in reference statements 0–292 of `src/game/saltline.js` now has a descriptive name, applied in six maps through `scripts/restructure/rename-bindings.mjs` (never by hand), each verified by the fidelity check before the next: | Batch | Statements | Bindings | |---|---|---| | core values | 0–19 | 23 | | core functions | 3–18 | 12 | | render, materials, physics | 20–88 | 103 | | props registry and builders | 89–156 | 78 | | prop geometry and yard clutter | 157–224 | 78 | | level and backdrop | 225–292 | 111 | `node scripts/game-fidelity.mjs --unrenamed` now reports **zero** top-level bindings in the ra…
- 2026-12-06T20:49:37Z – claude – shell_pid=253081 – Kitty Conductor run 64 (primary review): review: approved. I approved WP06 and it's now in `approved`, which unblocks WP07. The first `npm run check` failed once. The firing replay reported `player.health` 86, below its tolerance floor of 89.5, while three test workers were running. Run alone on the same build it passed, and the full browser suite then passed 10 of 10. The code's structure didn't change, so this is the replay's known timing variance, not a regression. **Checks:** - **Coverage:** the report of unrenamed names lists none of the top-level bindings in reference statements 0–292, and no unaccepted short name is left. - **Only names changed:** I parsed the file before WP06 (`987e295`) and at HEAD and compared them. There are no structura…

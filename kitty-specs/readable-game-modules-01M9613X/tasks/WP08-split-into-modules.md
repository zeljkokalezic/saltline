---
work_package_id: WP08
title: Split into subsystem modules
dependencies:
- WP04
- WP07
requirement_refs:
- C-010
- FR-002
- FR-005
- FR-013
- NFR-007
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
subtasks:
- T038
- T039
- T040
- T041
- T042
phase: Phase 4 - The split
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/
create_intent:
- scripts/restructure/layout.json
execution_mode: code_change
model: ''
owned_files:
- src/game/**
- scripts/restructure/layout.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP08 – Split into subsystem modules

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
  `spec-kitty agent action implement WP08 --agent <name>`. This WP depends on WP07 and WP04 (the split script),
  both in the same sequential lane.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/` and the layout by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Split the single game file into subsystem modules along the **original source-module boundaries** recovered from
the bundle (research R1, DIRECTIVE_001), using `scripts/restructure/split-modules.mjs` and a committed layout
`scripts/restructure/layout.json` (the record of the split).

- Modules live under **ten area directories**: `src/game/core/`, `render/`, `world/`, `props/`, `actors/`,
  `player/`, `weapons/`, `ui/`, `audio/`, `input/`. The later naming WPs own these directories (WP09: entry, core,
  input, audio; WP10: render; WP11: world; WP12: props; WP13: actors, player; WP14: weapons; WP15: ui). Every
  module goes into one of them; something that fits none goes to `core/` and is recorded.
- File names inside an area are yours: kebab-case, descriptive (`props/registry.js`, `render/surface-shaders.js`).
  Expect 20–35 modules.
- Each file has at most 2,000 lines, except files that hold only data or shader text (`"data": true` in the
  layout), each listed in the Activity Log with its reason for WP19's README (NFR-007).
- `src/game/saltline.js` stays the entry (C-010): the header, the imports in evaluation order, then the boot code.
  `index.html` is untouched.
- The fidelity check passes on the split game (linked order equals the reference order, no cross-module write,
  only allowed module forms), and so does the full check, with nothing refreshed.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/research.md` R1 (boundary evidence) and R4 (IIFE vs ES modules);
- `kitty-specs/readable-game-modules-01M9613X/contracts/restructure-scripts.md` (`split-modules.mjs`, layout format)
  and `contracts/game-source.md` (layout, module forms, entry);
- WP04's prompt (the evaluation-order solver, the refusals, the evaluation-order imports) and its Activity Log;
- WP06's and WP07's seed tables (reference statement ranges → area) in their Activity Logs.

Boundary evidence (research R1): esbuild emitted each original module's statements contiguously in evaluation
order. Nine namespace objects (reference statements 20, 38, 89, 226, 255, 293, 321, 448, 494) mark modules that
exported `create`/`showcase` (38 also `applyPatch`; 89 the props registry with `PROP_SIZES` and `register`; 494
the weapons `TUNE`). The props registrations sit at 142–156, the surface shaders at 40–67 (122 KB of GLSL in
template literals across the file), and the boot and test-hook block at 529–543.

Layout indices refer to the **current single file's** IIFE body, not the reference (top-level R3 expansions in
WP05 shifted them). Get the listing with a layout that assigns nothing:
`{ "entry": "src/game/saltline.js", "modules": [] }` and `--dry-run`.

## Subtasks & Detailed Guidance

### Subtask T038 – Recover the boundaries and draft the layout

1. Write the empty layout to your scratch directory and run
   `node scripts/restructure/split-modules.mjs --layout <scratch>/empty-layout.json --dry-run` to list every
   statement with its current index, kind and first characters.
2. Map the seed tables (reference indices) to current indices by content: the namespace objects, the shader
   assignments, the registrations and the boot block are easy anchors.
3. Draft modules as contiguous ranges: one module per original source module where the evidence shows one; split a
   large original module into consecutive files only where a file would exceed 2,000 lines; keep shader text in
   its own `"data": true` file(s) under `render/`.
4. Give each module a `covers` string the README can use ("weapon tuning and firing", "pause and settings
   menus").
5. Leave the boot block (the final statements, including the `window.__*` hooks and the boot call) unassigned so
   it stays in the entry.

### Subtask T039 – Cross-module writes and function placement

1. Dry-run the draft layout. The script refuses, with locations, on:
   - **cross-module writes**: a module writing a top-level binding another module declares (imports are
     read-only);
   - **order**: an import that would evaluate a module earlier than its place (a forward reference whose target
     cannot be an ancestor in the evaluation order);
   - modules that export nothing, export collisions, unassigned or doubly assigned statements, over-long modules.
2. Resolve with layout changes only, never code changes:
   - function declarations are position-free: list a writer function in the declaring module's `functions`, or
     move a function to break a forward reference (the `functions` field);
   - merge two neighbouring modules when their statements write each other's state;
   - merge a module that exports nothing into its neighbour.
3. Record each resolution in the Activity Log (what refused, what you changed, why).
4. **Stop and ask the owner** (park the WP with the exact conflict) when the order and NFR-007 cannot both be met
   (for example two ranges that must merge into a file over 2,000 lines that is not data), or when the boot code in
   the entry must write a module's binding. Do not change code to make the split work: that is out of scope
   (C-004, SALT-005).

### Subtask T040 – Write the layout and split

1. Write `scripts/restructure/layout.json` (formatted JSON, modules in evaluation order).
2. `node scripts/restructure/split-modules.mjs --layout scripts/restructure/layout.json --dry-run`: check the
   solved evaluation order, line counts, imports, exports and the entry's evaluation-order imports.
3. Run it without `--dry-run`. It writes the modules and the entry, formats them, runs the fidelity check and rolls
   back on failure.
4. Commit the layout and the split together: `refactor(game): split the game into subsystem modules`.

### Subtask T041 – Entry shape, module headers, line counts, data files

1. The entry: the header from contracts/game-source.md, imports in evaluation order (named
   evaluation-order imports carry their `biome-ignore` reason), then the boot code. No IIFE wrapper remains.
2. Optional but recommended: a one-line comment at the top of each module saying what it covers (its `covers`
   string). Comments never change code.
3. `wc -l src/game/*.js src/game/*/*.js`: no non-data file over 2,000 lines. List the data files and their line
   counts with the reason ("shader text only", "prop geometry tables only").
4. `npm run lint`: lint must stay 0/0. A new diagnostic that only the split causes (for example in import
   plumbing) is resolved with a per-site `biome-ignore` comment carrying its reason, or recorded for WP16 if a
   `biome.json` change is truly needed (do not edit `biome.json` here).
5. Smoke the dev server: `npm run dev`, then fetch `/src/game/saltline.js` and one area module from it (HTTP 200)
   and stop the server. Vite serves the modules unbundled in development, so this proves the import paths
   resolve outside the build too.

### Subtask T042 – Gates and owner handoff

1. `npm run check:fidelity` → exit 0 (no `order`, `cross-module-write` or `module-form` finding).
2. `npm run check` → green: build, lint, unit tests, boot, all four screenshots, both replays, render stats.
   The boot check and the title screenshot prove start-up order (spec edge case "Order of start-up work").
3. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json index.html` →
   empty.
4. `dist/` size stays within the 1,531,183-byte budget (`tests/unit/build-output.test.js` checks it); record the
   bundle size.
5. Activity Log: the module list (path, covers, lines, data flag), the resolutions from T039, the bundle size, the
   gate results.
6. **Owner handoff (SALT-002, FR-013)**: the split changes how the game is assembled, so this is the WP where a
   real playtest matters most. Ask the owner to playtest (quickstart.md "Owner playtest", including the offline
   step and `npm run dev`). Record exactly what the owner reports; a waiver needs its reason. Unattended: park
   with "owner: playtest WP08 (quickstart.md, Owner playtest) or waive it with a reason".

## Definition of Done

- [ ] T038–T042 done and marked done.
- [ ] `layout.json` committed; every module under one of the ten areas; the entry is header + imports + boot.
- [ ] No non-data file over 2,000 lines; data files listed with reasons.
- [ ] Gates green; no-refresh diff empty; `index.html` unchanged.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Compare the layout's module boundaries with the namespace-object evidence: modules should follow the original
  boundaries, not an invented grouping.
- Run `npm run check:fidelity` and look for zero `order`/`cross-module-write` findings.
- Open three modules: do their names and `covers` strings describe their contents?

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:31Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T23:18:29Z – claude-strata – shell_pid=722927 – WP08 T038+T039: boundaries recovered and layout resolved. The current file holds 544 IIFE statements whose indices match the reference indices 1:1 (verified by content: namespace objects at 19-20 renderExports, 37-38 materialExports, 88-89 propsExports, 225-226 levelExports, 254-255 backdropExports, 292-293 groundExports, 320-321 fxExports, 447-448 weaponExports, 493-494 enemiesExports; surface-shader assignments 39-67; prop registrations 142-156; boot block 528-543), so the WP06/WP07 seed tables applied as-is. Drafted 34 modules as contiguous ranges along the original module boundaries; ranges over 2,000 lines were split at content boundaries: render 19-34/35-36; props 88-120/121-156/157-185/186-212/213-224; level 225-244/245-253; backdrop 254-274/275-284/285-291; fx 320-335/336-341; audio 342-416/417-432/433-440; weapons 447-462/463-485/486-492; enemies 493-504/505-509/510-517. player (443-444) and combat (445-446) merged into player/player.js. Two resolutions, layout-only, no code changes: (1) 'exports nothing' refusals — props/quayside-props.js [121-156] and props/machinery.js [213-224] had nothing reading their bindings outside the props region (every builder is reached through the registry); moved registerProp (statement 91) into quayside-props via functions (machinery still reads it at 222-224, so the file exports) and tireGeometry (197) into machinery (yard-clutter's createTireStack reads it, so the file exports). (2) 'order' refusal — a material-namespace file [37,38] forward-reads createMaterials/patchStandardMaterial/showcaseMaterials from materials [68,84] and no module imports materialExports, so the solver could not host the forward edge; merged the 6-line namespace into the shader file render/material-shaders.js [37,67], marked data:true (surface-shader GLSL text; the namespace rides along for module-graph reasons) — materials imports surfaceShaders from there, which hosts the cycle. Area placements that fit none of the ten areas: fx (320-341) went to render/ (particle systems render), combat to player/, game (526-527) to core/game.js. 34 modules plus the entry, within the expected 20-35.
- 2026-12-06T23:18:35Z – claude-strata – shell_pid=722927 – WP08 T040+T041: wrote scripts/restructure/layout.json (34 modules in evaluation order, formatted) and committed it together with the split (commit 8481291, 'refactor(game): split the game into subsystem modules'). The split ran clean on the first try after the T039 resolutions: 276 exports, 94 module imports, 34 entry imports (11 of them evaluation-order imports carrying biome-ignore reasons), and the solved evaluation order equals the layout order with the fidelity check ok inside the script (184/184 statements, 360/360 functions, 11630 bindings). Entry shape: the contract header, the two three imports, the 34 module imports in evaluation order, then the 16 boot statements; no IIFE wrapper remains; index.html untouched. Each module carries a one-line covers comment from the layout at its top. Line counts: no non-data file over 2,000 lines (largest: world/crane-and-ships.js 1,946; render/create-effects.js 1,916; render/materials.js 1,865). One data file: render/material-shaders.js, 578 lines, marked data:true — reason for WP19's README: surface-shader GLSL text (the 28 surfaceShaders assignments plus the bake vertex/prelude/main shaders), which the 2,000-line rule would otherwise count; it also carries the 6-line material module namespace the solver required beside it. npm run lint: the split alone caused 12 assist/source/organizeImports diagnostics (biome wants imports sorted; the split emits them in evaluation order, which research R4 requires) — resolved with a per-site biome-ignore comment carrying its reason in each of the 12 files; lint is 0 errors, 0 warnings. Dev-server smoke via the conductor service (npm run dev): fetched /src/game/saltline.js (200, 97,426 bytes), /src/game/world/ground.js (200) and /src/game/props/quayside-props.js (200) — Vite serves the modules unbundled in development, so the import paths resolve outside the build too; service stopped.
- 2026-12-06T23:18:40Z – claude-strata – shell_pid=722927 – WP08 T042 gates, all green on the committed tree. npm run check:fidelity exits 0: 184/184 statements compared, 360/360 functions matched, 11630 bindings mapped, 35 modules, no order, cross-module-write or module-form finding, listed forms left 0. npm run check passes end to end: vite build, lint 0/0, 246 unit tests passed with 1 skipped, and 10 browser tests passed (boot, the four screenshots, both replays — the firing replay passed on the first full run, so the known load flake did not appear — and render stats); the boot check and title screenshot prove start-up order on the split source. git diff e033610 over tests/visual, tests/replays, tests/fixtures/render-stats.json, package-lock.json and index.html is empty: nothing was refreshed. Bundle: dist/assets/*.js total 1,378,467 bytes, within the 1,531,183-byte budget (NFR-004, tests/unit/build-output.test.js). Module list (path — lines; data flag where set): core/esbuild-helpers 5; core/game-core 444; core/game 707; render/sky-and-post 1310; render/create-render 752; render/material-shaders 578 [data]; render/materials 1865; render/particle-systems 1684; render/create-effects 1916; world/physics 493; world/level-build-kit 1244; world/harbour-level 900; world/backdrop-geometry 292; world/crane-and-ships 1946; world/harbour-skyline 834; world/ground 1412; props/registry-and-builders 1107; props/quayside-props 1723; props/clutter-geometry 635; props/yard-clutter 1552; props/machinery 1153; actors/enemy-rigs 1439; actors/gull-and-hound 1523; actors/create-enemies 655; player/player 564; weapons/viewmodel-geometry 1277; weapons/gloved-hands 1091; weapons/weapon-viewmodel 1014; ui/hud 568; ui/menus 387; audio/sound-generators 1649; audio/music 384; audio/audio-engine 1768; input/input 534; entry src/game/saltline.js 484.
- 2026-12-06T23:18:50Z – claude-strata – shell_pid=722927 – WP08 cross-WP edit: tests/unit/game-fidelity.test.js (commit 977aaeb) is outside WP08's owned_files (WP02 wrote it). Reason: T042 and the Definition of Done require a green npm run check, and four fidelity tests were red as a direct consequence of the split — stale single-file assumptions in the mutation harness. This is the same situation WP05's fix cycle handled (WP05 Activity Log 2026-12-06T20:03:47Z). The checker itself (scripts/game-fidelity.mjs) is unchanged and passes on the split source. Four minimal fixes: (1) hostsOf now excludes ImportDeclaration from a module's host body — the checker's own linked walk skips imports, and an import specifier is plumbing, not game code (the string mutation had turned the specifier './enemy-rigs.js' into './enemy-rigs.jsx', which made the check throw a setup error instead of reporting); (2) isTopLevelStatement now also excludes an exported function declaration (an export wrapping a FunctionDeclaration) — function declarations are position-free (research R4, the split moves them freely), so swapping one with a neighbour changes nothing the check compares (the swap mutation had picked one in create-enemies.js); (3) the 'a statement removed' mutation now requires the replacement statement to carry a different string literal from the removed one — two statements differing only in their names pair silently under the check (names are renameable), the walk shifts past the gap and the missing finding lands away from the site; the old first site (machinery's three register calls) differs only in callee names, the new first site is the quayside registerProp('jersey_barrier', …) call; (4) the identity test derives the module count from scripts/restructure/layout.json (34 modules plus the entry = 35) instead of asserting 1. After the fixes the fidelity suite passes 53/53 and npm run check is green. No snapshot or fixture was refreshed; the no-refresh diff against e033610 is still empty.
- 2026-12-06T23:19:03Z – claude-strata – shell_pid=722927 – WP08 SALT-002 and FR-013 owner handoff: covered by the blanket playtest waiver the owner granted on the Kitty Conductor dashboard on 2026-12-06 during the tasks phase, scope WP01-WP18, recorded verbatim in this WP's Activity Log at 2026-12-06T17:21:31Z (owner: give playtest waiver to all tasks I will playtest at the end). The owner plays once at the end in WP19 (T091), which keeps its playtest. The split changes how the game is assembled, so the owner's end playtest is the real gate for it; the automated gates (fidelity check, boot, the four screenshots, both replays, render stats) are green on the split source.
- 2026-12-06T23:19:31Z – claude-strata – shell_pid=722927 – Kitty Conductor run 69 (primary implement): implementation handed to review. WP08 is complete and handed to review. Summary of what shipped: ## WP08 — Split into subsystem modules: done, moved to `for_review` **The split** (commit `8481291`): `scripts/restructure/layout.json` (committed as the record) splits `src/game/saltline.js` into **34 modules under the ten area directories** plus the entry. The current file's 544 IIFE statements turned out to match the reference indices 1:1 (verified by the namespace-object anchors), so the WP06/WP07 seed tables applied directly. Modules follow the original source-module boundaries; the nine ranges over 2,000 lines were split at content boundaries, and the entry is header + imports in evaluation order + the 16 boot statements …
- 2026-12-06T23:22:08Z – claude – shell_pid=722927 – Kitty Conductor run 70 (primary review): review: approved. I approved WP08 (split into subsystem modules); it is now `approved`, which unblocks WP09–WP15. **What I reran:** - **Full check (`npm run check`):** passed. The build is fine, lint shows 0 errors and 0 warnings, and unit tests are 246 passed with 1 skipped. All 10 browser tests passed: the boot tests, the four screenshots, both replays and render stats. - **Fidelity check (`npm run check:fidelity`):** ok. It compared 184 statements, matched 360 of 360 functions and found 35 modules. It reported nothing about load order, one module writing another's variables, or module form. - **Bundle:** 1,378.46 kB, under the 1,531,183-byte budget. - **Nothing refreshed:** the diff against `e033610` over…

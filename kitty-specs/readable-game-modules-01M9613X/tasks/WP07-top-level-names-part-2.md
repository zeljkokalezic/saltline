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
- 2026-12-06T21:22:30Z – claude-strata – shell_pid=253081 – T033 worklist + T034/T035 renames. node scripts/game-fidelity.mjs --unrenamed on the claimed file lists 463 top-level bindings in reference statements 293-542: 284 reported with scope 'top level' (var/let/const and class-expression bindings) and 179 top-level function declarations, which the report scopes by the declaration's own name; 284+179=463, matching the 868 total (405 named by WP06 + 463 here). One kept-conventional in the range: gl at 27263 (ref-stmt 464), a [20,14,8.4] vertex-colour tint in the weapon module, renamed ribKnitColor rather than kept because a colour palette is not a GL idiom; so tests/fixtures/kept-names/top-level.json was NOT created (nothing in the range needed keeping, as in WP06). All 463 named in six maps applied with scripts/restructure/rename-bindings.mjs, each verified by the fidelity check before the next: ground 293-319 (44, 187 occurrences); fx + early audio 320-341 (112, 1419); audio tail + input + player + combat 342-446 (82, 352); weapon 447-492 (102, 582); enemies + HUD + menu + game 493-527 (112, 982); boot block 528-542 (11, 36). Zero shorthand expansions in any batch; the only re-listing was positional (biome format reflows after names lengthen, so each map took its at values from a freshly generated report). No refusal was worked around; every map applied first try. Names reuse WP06's vocabulary: create/showcase/build/update/handle prefixes, the <subsystem>Exports namespace convention (groundExports/fxExports/weaponExports/enemiesExports), and the game's own words (relay, quay, yard, halyard, foghorn, gull, hound, crate, container). Coordinator corrections inside this WP's own batch (not WP06 names): the two reload-duration constants were named from the wrong branch of the ternary, so W_ (2.1s, used when the magazine is NOT empty) is tacticalReloadSeconds and G_ (2.72s, used when ammo<=0) is emptyReloadSeconds; Kc is a triangle-counting arrow so it takes the verb form countTriangles to match WP06's countMeshes; and the first half's audio sound generators were unified onto the second half's bank-key-mirroring <subject><event>Sound convention (rifleShotSound, impactMetalSound, jumpSound, ...) since both halves feed the same soundBank. No WP06 name was wrong or inconsistent, so none was re-renamed here.
- 2026-12-06T21:23:13Z – claude-strata – shell_pid=253081 – T036 markers + seed table for WP08. FR-009 markers: node scripts/game-fidelity.mjs --unused lists exactly four top-level bindings in the range that nothing reads, all Vector3 scratches in the enemies module, and each now carries the FR-009 comment above its declaration: gullUnusedVector (31391) and gullUnusedAccelerationVector (31394) beside the gull AI's steering vectors; boltUnusedVector (32937) and boltUnusedDownVector (32943) beside the bolt-instance vectors in createEnemies. WP05 turned noUnusedVariables off for src/game, so the plain comment is the marker form here, not a per-site biome-ignore (as in WP06). The Melee/Q bindings are object properties inside the input keymap and the developer-only URL settings (show, cam, exposure, dt, noweapon, dynres) are parsed inside bootGame, so neither is a top-level binding in this range and WP09 marks them, as the WP allows. SEED TABLE for statements 293-543 (contiguous ranges, area, namespace marker); with WP06's two tables the pair partitions 0-543 with no gap and no overlap. 293-319 world/ground: the ground module body (namespace groundExports at 292, WP06) - terrain height field and noise, ground mask/detail/markings textures, wet apron with planar reflection, sea surface, rain and splash; createGround at 318, showcaseGround at 319; statement 309 has no top-level binding. 320-341 fx: the fx module (namespace fxExports at 320, its defineExportGetters call at 321) - noise field, smoke/fire/additive/decal atlases, particle shaders, instanced quad batch, particle/tracer/debris/shell/decal pools, createEffects at 340, showcaseEffects at 341. 342-440 audio: synthesis DSL (noise, biquad, envelopes, mixing, saturation), about forty sound-bank generators mirroring their bank keys, sample-rate constants, the soundBank and default aliases, the render pipeline, createSilentAudio/createAudio (439)/createAudioEngine. 441-442 input: keyboard action bindings, look-sensitivity constants, createInput (442). 443-444 player: playerTuning, jumpLaunchSpeed, createPlayer (444). 445-446 combat: createCombat (445) and its two scratch vectors. 447-492 weapons: the weapon module (namespace weaponExports at 447, its call at 448) - the rifle viewmodel geometry, gloved-hand builders, markings atlas, reflex sight, muzzle flash, rain wetness, rifle surface shaders, weapon stats, hold poses, reload durations, spring utilities, createWeaponViewmodel at 491, showcaseWeapon at 492. 493-517 actors/enemies: the enemies module (namespace enemiesExports at 493, its call at 494, TUNE table enemyTuning at 513) - EnemyRigBuilder, skinned-mesh builder, leg IK, vertex tints, cylinder/sphere/rivet helpers, gull and hound rigs with tuning and creators, raycastSphere/raycastCapsule, createEnemies at 514, squaredDistanceBetweenSegments at 516, showcaseEnemies at 517. 518-520 ui/hud: compass-tape and prompt-ring constants, createHudElement, createHud (520). 521-525 ui: settings storage key/defaults/preset names, loadSavedSettings, saveSettings, keyboard and touch controls markup, createMenuScreens (525). 526-527 game: missionFlowTuning, contactBearingNames, controlRadioLines, createGame (527, the state machine whose update/start drive the frame loop). 528-543 core/ENTRY (the boot block): showcaseModules registry (528), boot DOM elements and reportFatalError (533-534), the console.error wrapper and window error listener (535-536, no top-level bindings), yieldToEventLoop (537), updateBootProgress (538), bootGame (539, the start-up entry point), startBenchOverlay (540), createStubInput (541), createStubPlayer (542), and the final boot call at 543 (no binding); statements 529-532 are the window.__frames/__ready/__fatal/__errors hooks (no bindings). Cross-area notes: the WP prompt's table calls statement 493-494 the weapons namespace, but the code shows ex/enemiesExports is the enemies namespace (boot wires t.enemies = Em) and Xv/weaponExports (447) the weapon one, so the seed table follows the code; createSplashStep (377) is an audio helper that the player and combat modules also call, so it becomes a cross-module import after the split; the gull and hound each declare their own angle-wrap, clamp and lens-colour constants (byte-identical between them) and they are kept as separate names because merging them would change behaviour, matching WP06's duplicate policy.
- 2026-12-06T21:23:18Z – claude-strata – shell_pid=253081 – T037 gates, all green on the committed tree. node scripts/game-fidelity.mjs --unrenamed reports zero top-level bindings with any ref-stmt (all 868 top-level bindings now named: 405 by WP06 + 463 here); the remaining 8129 unrenamed and 2415 kept-conventional are local bindings inside functions, which WP09-WP15 name per module. npm run check:fidelity exits 0 with 184/184 statements compared, 360/360 functions matched and 11630 bindings mapped. npm run lint reports 0 errors and 0 warnings (31 files). npm run check passes end to end: vite build, lint, 246 unit tests with 1 skipped, and 10 browser tests with 3 workers including the render-stats baseline; the firing replay passed on the first full run, so the known load flake did not appear this time. git diff e033610 over tests/visual, tests/replays, tests/fixtures/render-stats.json and package-lock.json is empty: no snapshot or fixture was refreshed. npx biome format leaves src/game/saltline.js unchanged with the four FR-009 comments in place. No name map is committed; every map was written under the conductor scratch directory, and git ls-files shows no map/proposal/scratch file in the repo. Seven commits on the lane branch, each staging src/game/saltline.js by name: ground (44), fx + early audio (112), audio/input/player/combat (82), weapon (102), enemies/HUD/game (112), boot block (11), and the four FR-009 markers (chore). SALT-002 and FR-013 owner handoff: covered by the blanket playtest waiver the owner granted on the Kitty Conductor dashboard on 2026-12-06 during the tasks phase, scope WP01-WP18, recorded verbatim in this WP's Activity Log at 2026-12-06T17:21:27Z (owner: give playtest waiver to all tasks I will playtest at the end). The owner plays once at the end in WP19 (T091), which keeps its playtest. No player-facing behaviour changed: the only edits are binding names and four FR-009 comments, and the fidelity check proves the source still equals the pinned reference.
- 2026-12-06T21:24:27Z – claude-strata – shell_pid=253081 – Kitty Conductor run 65 (primary implement): implementation handed to review. WP07 is complete and handed to review. Here's the summary. ## WP07 — Top-level names, statements 293–543: done **What shipped:** every one of the **463 remaining top-level bindings** in `src/game/saltline.js` now has a descriptive name, so the whole 868-binding top level is named (405 by WP06 + 463 here) and the WP08 split will produce readable imports from the start. Applied in six committed batches, each through `scripts/restructure/rename-bindings.mjs` and each verified by the fidelity check before the next: | Batch | Statements | Bindings | |---|---|---| | ground | 293–319 | 44 | | fx + early audio | 320–341 | 112 | | audio tail + input + player + combat | 342–446 | 82 | | weapon | 447–…
- 2026-12-06T22:39:25Z – claude – shell_pid=722927 – Kitty Conductor run 68 (primary review): review: approved. I approved WP07, and spec-kitty moved it from `in_review` to `approved`. **What I checked:** - **Names:** the renaming report (`--unrenamed`) now lists no top-level binding with a reference statement number, so the whole top level is named: 405 names from WP06 and 463 from WP07. WP07's seven commits change only `src/game/saltline.js`, which this work package owns. - **Gates:** - `npm run check:fidelity` passes: 184/184 statements, 360/360 functions and 11630 bindings match the pinned original. - `npm run check` passes: build, lint with 0 errors and 0 warnings, 246 unit tests (1 skipped) and all 10 browser tests. - The diff against `e033610` over the screenshots, replays, render stats and `p…

---
work_package_id: WP15
title: 'Local names: ui'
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
- T068
- T069
- T070
- T071
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/ui/
create_intent:
- tests/fixtures/kept-names/ui.json
execution_mode: code_change
model: ''
owned_files:
- src/game/ui/**
- tests/fixtures/kept-names/ui.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP15 – Local names: ui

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
  `spec-kitty agent action implement WP15 --agent <name>`. This WP depends on WP08.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/ui/` files by name.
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
`var`/`let`/`const` inside functions and blocks) declared in `src/game/ui/**`: the HUD, the title screen, the
pause menu (Resume, Settings, Controls, Restart mission), the Settings and Controls panels, the debrief, the touch
controls' on-screen elements if WP08 placed them here, and on-screen messages. Mark unused values (FR-009).

Element ids, class names, `innerHTML`/`textContent` strings and every other string are **never changed**; the
screenshots compare them pixel for pixel.

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/ui/` prints nothing; the gates are green,
including all four screenshot scenes.

Exported names were chosen in WP06–WP07: leave them unless one is clearly wrong; an export rename needs `--also`
with every importer and is recorded.

## Naming rules and procedure

**You choose the names** (C-005): no naming tool, no code sent elsewhere. Renames only through
`scripts/restructure/rename-bindings.mjs`.

Rules (contracts/game-source.md "Names"):

- lowerCamelCase; UpperCamelCase for classes and constructor functions; no new SCREAMING_CASE.
- Descriptive: `pauseMenu`, `resumeButton`, `sensitivitySlider`, `healthBarFill`, `objectiveLabel` — name an
  element binding after what it shows, matching its id where that helps.
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  `tests/fixtures/kept-names/ui.json` (create it as `{ "accepted": [] }` if needed; an `i`/`j`/`k` `for` loop
  counter is accepted automatically). Stage that file
  by name together with your renames.
- At least 3 characters unless conventional (`tests/fixtures/conventional-names.json`).
- Reuse the vocabulary of WP06–WP14 and the README (Settings: quality, sensitivity, invert Y, volume, FOV).
- Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`, `location`, `history`,
  `name`, `status`, `top`, `parent`, `origin`) — UI code is where this is most tempting.
- **Never change** property names, strings (ids, classes, labels, HTML), template text, URL setting names,
  saved-settings keys, `window.__*` hooks (FR-005).

Procedure:

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/ui/ > <scratch>/ui.txt`.
2. Function by function: parameters first, then locals and inner functions.
3. One map per file version, outside the repository (never committed):
   `{ "file": "src/game/ui/<file>.js", "sha256": "<sha256sum now>", "renames": [ { "at": "L:C", "from": "b", "to": "resumeButton" } ] }`.
4. `node scripts/restructure/rename-bindings.mjs --map <map>`; it formats, checks fidelity and rolls back on
   failure. On refusal, choose another name or re-list; retry.
5. Re-list; repeat; commit per file: `refactor(game): name ui/<file> locals (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T068 – Inventory

1. List the files in `src/game/ui/` with line counts.
2. `--unrenamed src/game/ui/`: record the count per file. `--unused src/game/ui/` for T071.
3. Note where each screen and panel is built and which saved settings it reads and writes (the key
   `saltline.settings.v1` is a string and stays).

### Subtask T069 – Functions, classes and parameters

Name inner functions, classes and every parameter first: element factories, show/hide functions, event handlers
(`event`, never `e`), formatters for numbers and times.

### Subtask T070 – Remaining locals

Name the remaining locals: element references, listener callbacks, layout numbers, text fragments built for the
HUD. Strings themselves never change.

### Subtask T071 – Markers, gates and owner handoff

1. Mark each value or function `--unused` lists in `ui/`:
   `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or WP05's `biome-ignore` marker form, if chosen). The Controls panel lists `F` as Melee; if the panel code
   builds that row, add a comment that the action has no effect today. Mark any developer-only URL setting read
   here (for example the `bench` frame-time overlay is a documented setting, not developer-only; check README
   "URL settings" before marking). Record each marker.
2. `--unrenamed src/game/ui/` → nothing.
3. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green: title, in-game, pause and
   settings screenshots unchanged.
4. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
5. Any failure is a defect: revert the batch and rename again; never refresh.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest"; menus,
   settings persistence and the touch controls matter most here) or to waive it in favour of the final playtest in
   WP19. Record exactly what the owner says. Unattended: park with "owner: playtest WP15 or waive it with a
   reason".

## Definition of Done

- [ ] T068–T071 done and marked done.
- [ ] No unrenamed, unaccepted `kept-conventional` or non-conventional short binding in `src/game/ui/`.
- [ ] No string, id or class changed; markers recorded.
- [ ] Gates green (four screenshots unchanged); no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Read the pause menu code: can you find where Restart mission is handled?
- `git diff --word-diff` shows only identifier changes, comments, shorthand expansions and formatter reflow.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:22:33Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T03:51:15Z – claude-strata – shell_pid=871845 – T068-T070 done: src/game/ui has 2 files, hud.js 568 lines and menus.js 387 lines before the change; the worklist held 160 unrenamed/kept-conventional bindings in hud.js and 72 in menus.js. All 232 are renamed through rename-bindings (hud: 797 occurrences, menus: 353), one map per file version, no maps committed and no kept-names/ui.json record needed - --unrenamed src/game/ui/ now prints nothing (0 unrenamed, 0 kept-conventional). T071 markers: one comment above keyboardControlsListMarkup in menus.js for the Controls panel's Melee (F) row, which documents a key nothing reads; the row itself is template text and did not change. No developer-only URL setting is read in ui/: applySettings looks at params.shot and params.q, both documented in README 'URL settings'. T071 --unused false positives, all recorded rather than marked: the 11 nested function declarations (relayout, updateHud, updateRadio, applySettings, syncControls, onFullscreenError, toggleFullscreen, openPanel, closePanel, showTab, focusPrimaryButton) each have call sites; the 11 write-only bindings (objectiveText, promptLabel, healthNumber, ammoCount, reserveCount, weaponNameLabel, ammoCue, commsText, fullscreenRow, fullscreenLabel) are the HUD's paint targets, their assignments are the code's effect; the 2 for-of loop variables (marker in relayout, damageArc) mutate the element they iterate. SALT-002 playtest: covered by the blanket waiver recorded in this WP's activity log entry of 2026-12-06T17:22:33Z (owner will playtest once at the end in WP19), so no separate ask. Gates: npm run check:fidelity exit 0, npm run lint exit 0 with no ui diagnostics, npm run check exit 0 (246 unit tests, 10 e2e incl. the title, in-game, pause and settings screenshots), and the no-refresh diff against e033610 is empty.
- 2026-12-07T03:51:35Z – claude-strata – shell_pid=871845 – Kitty Conductor run 90 (primary implement): implementation handed to review. WP15 is implemented and handed to review. **What changed** (two commits on `kitty/mission-readable-game-modules-01M9613X-lane-a`): - `fc5bac7 refactor(game): name ui/hud locals (160)` — `createHudElement(tagName, className, contentHtml)`, the HUD tree (`hudRoot`, `compass`, `tape`, `objectivePanel/objectiveText`, `relayPips`, `crosshair`, `damageArcs`, `interactPrompt`, `killFeed`, `healthSegments`, `ammoCount`/`reserveCount`/`magPips`, `worldMarkers`, `commsBox`), the paint state (`tapeWidthPx`, `viewportWidth/Height`, `painted` cache, typewriter counters, radio queue and timers), and the returned API (`relayout`, `updateHud`, `updateRadio`). - `d604ee3 refactor(game): name ui/menus locals…
- 2026-12-07T03:52:56Z – claude – Kitty Conductor run 91 (primary review): review: changes requested. I sent WP15 back to `planned` with changes requested. Most of the renaming is right, but two of the new names are wrong. 1. **`src/game/ui/menus.js:62`**: in `createMenuScreens(presetName, actions)`, the first parameter is actually the game object. The caller in `src/game/core/game.js:54` passes `game`, and the body uses `presetName.input`, `.audio`, `.player`, `.events` and so on. The name looks like a slip from the `qualityPresetNames.map((presetName) => …)` callback just below it, which now hides the outer name. It should be `game`, as in `createHud(game)`. 2. **`src/game/ui/hud.js:565`**: `arcAngleDegrees` actually holds radians (`Math.atan2(...) + player.yaw`). The line after it conver…
- 2026-12-07T03:56:32Z – claude-strata – Review cycle 1 fixes (changes requested): issue 1, createMenuScreens(presetName, actions) in src/game/ui/menus.js was the game object under a name copied from the qualityPresetNames.map callback below it; renamed the parameter to game (21 occurrences, declaration plus body references) through scripts/restructure/rename-bindings.mjs, matching createHud(game) and the caller in src/game/core/game.js. The inner map callback keeps its own presetName, which no longer shadows anything. Issue 2, src/game/ui/hud.js held the atan2-plus-yaw value in a binding called arcAngleDegrees and the converted value in arcAngle; renamed to arcAngleRadians and arcAngleDegrees (6 occurrences), so the units in the names match the code that feeds rotate(...deg) and damageArc.rot. Optional follow-up taken: radio() now pushes { text, secs: seconds } with the shorthand. No strings, ids, classes, property names or exports changed; committed per file as 890abd3 (menus.js) and ea7b0b4 (hud.js). Gates: node scripts/game-fidelity.mjs --unrenamed src/game/ui/ prints 0 unrenamed and 0 kept-conventional; npm run check:fidelity ok, 184/184 statements, 360/360 functions; biome lint src/game/ui/ clean (repo-wide npm run lint exit 0, 42 infos all outside src/game/ui/); npm run check exit 0 - vitest 246 passed / 1 skipped, Playwright 10/10 including the firing replay and the title, in-game, pause and settings screenshots. SALT-002: still covered by the blanket WP01-WP18 playtest waiver recorded above.
- 2026-12-07T03:56:48Z – claude-strata – Kitty Conductor run 92 (rework implement): implementation handed to review. WP15 is back in review. Both cycle-1 issues are fixed: - **`src/game/ui/menus.js`** — `createMenuScreens(presetName, actions)` renamed to `createMenuScreens(game, actions)` (21 occurrences: the declaration plus body references). The `qualityPresetNames.map((presetName) => …)` callback a few lines below kept its own `presetName` and no longer shadows anything. - **`src/game/ui/hud.js`** — the `atan2(...) + player.yaw` binding is now `arcAngleRadians` and the rounded value `arcAngleDegrees`, so the names match the units that feed `rotate(${…}deg)` and `damageArc.rot`. I also took the optional follow-up: `radio()` now pushes `{ text, secs: seconds }`. Both renames went through `scripts/restruc…
- 2026-12-07T03:59:25Z – claude – shell_pid=871845 – Kitty Conductor run 93 (primary review): review: approved. I approved WP15 ("Local names: ui") in this second review round. **Fixes from the first round:** 1. **Fixed:** In `src/game/ui/menus.js`, the first parameter of `createMenuScreens` is now `game` instead of `presetName` (commit 890abd3). That matches `createHud(game)` and the caller. The inner `qualityPresetNames.map((presetName) => …)` keeps its own name and no longer hides an outer one. 2. **Fixed:** In `src/game/ui/hud.js`, the damage-arc angle names now match their units (commit ea7b0b4). `arcAngleRadians` holds the `atan2 + yaw` value and `arcAngleDegrees` holds the rounded value used for the rotation. The optional `{ text, secs: seconds }` shorthand from the first round was also done. …

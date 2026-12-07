---
work_package_id: WP13
title: 'Local names: actors and player'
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
- T060
- T061
- T062
- T063
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/actors/
create_intent:
- tests/fixtures/kept-names/actors.json
- tests/fixtures/kept-names/player.json
execution_mode: code_change
model: ''
owned_files:
- src/game/actors/**
- src/game/player/**
- tests/fixtures/kept-names/actors.json
- tests/fixtures/kept-names/player.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP13 – Local names: actors and player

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
  `spec-kitty agent action implement WP13 --agent <name>`. This WP depends on WP08.
- **Never commit `kitty-specs/` files on the lane branch.** Stage `src/game/actors/` and `src/game/player/` files
  by name.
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
`var`/`let`/`const` inside functions and blocks) declared in:

- `src/game/actors/**`: enemies, their spawning, behaviour, perception and damage;
- `src/game/player/**`: movement (walk, sprint, crouch, jump), camera and look, health, relay cutting, reaching the
  boat, death and retry.

Mark unused values (FR-009).

The replays read **property paths** such as `__G.player.pos.x`; those properties never change. Only bindings do.

Success: `node scripts/game-fidelity.mjs --unrenamed src/game/actors/` and `--unrenamed src/game/player/` print
nothing; the gates are green, including the exact movement replay.

Exported names were chosen in WP06–WP07: leave them unless one is clearly wrong; an export rename needs `--also`
with every importer and is recorded.

## Naming rules and procedure

**You choose the names** (C-005): no naming tool, no code sent elsewhere. Renames only through
`scripts/restructure/rename-bindings.mjs`.

Rules (contracts/game-source.md "Names"):

- lowerCamelCase; UpperCamelCase for classes and constructor functions; no new SCREAMING_CASE.
- Descriptive: `moveDirection`, `sprintFactor`, `groundHeight`, `sightRange`, `spawnPoint`, `alertTimer`.
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  `tests/fixtures/kept-names/actors.json` or `player.json` (create it as `{ "accepted": [] }` if needed; an
  `i`/`j`/`k` `for` loop counter is accepted automatically). Stage that file
  by name together with your renames.
- At least 3 characters unless conventional (`tests/fixtures/conventional-names.json`), and conventional names
  only where idiomatic (coordinates, `dt` frame delta, loop counters).
- Reuse the vocabulary of WP06–WP12 and the README controls (fire, aim, reload, cut relay, jump, sprint, crouch).
- Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`, `location`, `history`,
  `name`, `status`, `top`, `parent`, `origin`).
- **Never change** property names (`pos`, `vel` and every other), strings, template text, URL setting names,
  saved-settings keys, element ids and classes, `window.__*` hooks (FR-005).

Procedure:

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/actors/ > <scratch>/actors.txt` (and
   `src/game/player/`).
2. Function by function: parameters first, then locals and inner functions.
3. One map per file version, outside the repository (never committed):
   `{ "file": "src/game/player/<file>.js", "sha256": "<sha256sum now>", "renames": [ { "at": "L:C", "from": "v", "to": "velocity" } ] }`.
4. `node scripts/restructure/rename-bindings.mjs --map <map>`; it formats, checks fidelity and rolls back on
   failure. On refusal, choose another name or re-list; retry.
5. Re-list; repeat; commit per file: `refactor(game): name player/<file> locals (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T060 – Inventory

1. List the files in `src/game/actors/` and `src/game/player/` with line counts.
2. `--unrenamed` for both prefixes: record the count per file. `--unused` for both, for T063.
3. Identify the per-frame update functions (named in WP06–WP07) and the state objects they mutate; local names in
   those functions should match the state's property names where that helps (`const health = player.health`).

### Subtask T061 – `actors/`

Name enemy-related locals: perception (distance, line of sight), state machines (states, timers), movement,
targeting, damage and death, spawning (spawn points, waves, counts). Parameters first; then locals.

### Subtask T062 – `player/`

Name player-related locals: input intents (from WP09's input names), movement vectors, collision tests, camera
angles (yaw, pitch), head bob, health and damage, relay cutting progress, the boat trigger, death and retry.

### Subtask T063 – Markers, gates and owner handoff

1. Mark each value or function `--unused` lists in both areas:
   `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or WP05's `biome-ignore` marker form, if chosen). If Melee handling code lives here (WP09 marks the
   bindings), mark it the same way. Mark any developer-only URL setting read here (for example `cam`):
   `// Developer-only URL setting: <what it does>.` Record each marker.
2. `--unrenamed` for both prefixes → nothing.
3. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green: the movement replay must
   match exactly and the firing replay within its tolerances (NFR-002).
4. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
5. Any failure is a defect: revert the batch and rename again; never refresh.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest"; a full round —
   cut all three relays, reach the boat, die once and retry — matters most here) or to waive it in favour of the
   final playtest in WP19. Record exactly what the owner says. Unattended: park with "owner: playtest WP13 or
   waive it with a reason".

## Definition of Done

- [ ] T060–T063 done and marked done.
- [ ] No unrenamed, unaccepted `kept-conventional` or non-conventional short binding in `src/game/actors/` or `src/game/player/`.
- [ ] Markers recorded.
- [ ] Gates green (movement replay exact); no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Read the player's per-frame update: can you follow movement without decoding names?
- `git diff --word-diff` shows only identifier changes, comments, shorthand expansions and formatter reflow.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:40Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-07T03:09:46Z – claude-strata – shell_pid=871845 – Kitty Conductor run 86 (primary implement): implementation handed to review. Stale poller — no action needed. WP13 is complete and in `for_review`.
- 2026-12-07T03:21:48Z – claude – shell_pid=871845 – Kitty Conductor run 87 (primary review): review: approved. The monitor watching `npm run check` has expired. That's expected: the gate had already finished green, so nothing else is needed for WP13.

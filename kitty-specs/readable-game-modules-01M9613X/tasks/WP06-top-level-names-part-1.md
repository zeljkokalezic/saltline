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

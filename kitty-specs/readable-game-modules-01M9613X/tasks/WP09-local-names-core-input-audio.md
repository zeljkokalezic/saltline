---
work_package_id: WP09
title: 'Local names: entry, core, input and audio'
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
- T043
- T044
- T045
- T046
- T047
phase: Phase 5 - Local names, area by area
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/core/
create_intent:
- tests/fixtures/kept-names/entry.json
- tests/fixtures/kept-names/core.json
- tests/fixtures/kept-names/input.json
- tests/fixtures/kept-names/audio.json
execution_mode: code_change
model: ''
owned_files:
- src/game/saltline.js
- src/game/core/**
- src/game/input/**
- src/game/audio/**
- tests/fixtures/kept-names/entry.json
- tests/fixtures/kept-names/core.json
- tests/fixtures/kept-names/input.json
- tests/fixtures/kept-names/audio.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP09 – Local names: entry, core, input and audio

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
  `spec-kitty agent action implement WP09 --agent <name>`. This WP depends on WP08.
- **Never commit `kitty-specs/` files on the lane branch.** Stage your area's files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Give a meaningful name to every **local** binding — parameters, `catch` parameters, inner functions and classes,
and `var`/`let`/`const` inside functions and blocks — declared in:

- the entry `src/game/saltline.js` (the boot code and test hooks);
- `src/game/core/**` (maths helpers, the seeded random generator, URL settings, saved settings, shared helpers);
- `src/game/input/**` (keyboard, mouse and pointer lock with its fallback, touch controls, gamepad);
- `src/game/audio/**`.

Also mark the **Melee and `Q` bindings**, the **developer-only URL settings** and unused values in these files
(FR-009, US4).

Success: `node scripts/game-fidelity.mjs --unrenamed <prefix>` prints no binding for `src/game/saltline.js`,
`src/game/core/`, `src/game/input/` and `src/game/audio/`; the gates are green; the markers are in place.

Top-level (exported) names were chosen in WP06–WP07. Leave them unless one is clearly wrong; renaming an export
needs `--also` with every importer (other areas' files), and each such change is recorded.

## Naming rules and procedure

**You choose the names** (C-005, DM-01M961XNJYZNW627KVGSAQZ0KC): no naming or de-minifying tool, no code sent to
any other service. Renames only through `scripts/restructure/rename-bindings.mjs`; never by hand, never by
search-and-replace.

Rules (contracts/game-source.md "Names"):

- lowerCamelCase; UpperCamelCase for classes and constructor functions; no new SCREAMING_CASE.
- Descriptive: the name says what the binding holds. `e` for an event becomes `event` (or `keyEvent`,
  `pointerEvent`); `e` in a `catch` becomes `error`.
- At least 3 characters unless on `tests/fixtures/conventional-names.json`, and a conventional name only where it
  is idiomatic: `i`/`j`/`k` loop counters, `x`/`y`/`z` coordinates, `t` an interpolation or time parameter, `dt`
  a frame delta. A minified `t` that holds a texture must still be renamed.
- **Kept listed names** (analysis C1; contracts/fidelity-check.md "The name report"): `--unrenamed` also lists
  `kept-conventional` bindings, minified names that happen to be on the conventional list (`t`, `n`, `a`, `i`, …).
  Rename each one unless the short name is idiomatic for what it holds. To keep one, add
  `{ "ref": <its ref offset>, "name": "<name>", "role": "<why it is idiomatic>" }` to
  the record file for the binding's place: `tests/fixtures/kept-names/entry.json`, `core.json`, `input.json` or
  `audio.json` (create it as `{ "accepted": [] }` if needed; an `i`/`j`/`k` `for` loop counter is accepted
  automatically). Stage that file
  by name together with your renames.
- Use the game's own vocabulary (README "Playing") and the names WP06–WP08 chose; one concept, one word.
- Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`, `location`, `history`,
  `name`, `status`, `top`, `parent`, `origin`), even where the script would allow it.
- **Never change**: property names, strings, template and shader text, URL setting names, the `localStorage` key
  `saltline.settings.v1` and other keys, element ids and classes, the `window.__*` hooks (FR-005).

Procedure:

1. Worklist: `node scripts/game-fidelity.mjs --unrenamed src/game/core/ > <scratch>/core.txt` (and the same per
   prefix). Each line: `file:line:column  name  kind  in <function>`.
2. Work function by function: read the function, name its parameters first (they set the vocabulary), then its
   locals and inner functions.
3. One map per file version, **outside the repository** (never commit maps):
   `{ "file": "src/game/core/<file>.js", "sha256": "<sha256sum now>", "renames": [ { "at": "L:C", "from": "n", "to": "elapsedSeconds" } ] }`.
   50–200 entries per batch.
4. `node scripts/restructure/rename-bindings.mjs --map <map>` (`--dry-run` first if unsure). It formats, runs the
   fidelity check and rolls back on failure. On a refusal, pick another name or re-list positions; retry.
5. Re-list; repeat. Commit per file or per group: `refactor(game): name core/<file> locals (<n>)`.

## Subtasks & Detailed Guidance

### Subtask T043 – Inventory

1. List the files in the four places and their sizes (`wc -l`).
2. Run `--unrenamed` for each prefix; record the count per file in the Activity Log (this is the WP's scope).
3. Run `--unused` for each prefix (unused top-level and local values) for T046.
4. Find, by reading, where the Melee and `Q` bindings live (README: `F`, `V`, middle button, `RB`, `R3` and `Q`,
   bound to actions nothing reads) and where the URL settings are parsed (README "URL settings": `seed`, `q`,
   `autostart`, `noaudio`, `fov`, `shot`, `bench`; developer-only: `show`, `cam`, `exposure`, `dt`, `noweapon`,
   `dynres` and others). If either lives in another area's files, note the file; mark it there anyway in T046 (a
   comment-only, recorded out-of-area edit).

### Subtask T044 – Entry boot code and `core/`

- The entry: the boot sequence and test hooks (`window.__frames`, `__ready`, `__fatal`, `__errors`, the
  `console.error` wrapper, `window.__G`). Name the locals; the `__*` property names never change.
- `core/`: maths helpers (`clamp`-style functions, interpolation, vector scratch values), the seeded random
  generator (default seed 4207; the `seed` URL setting), URL parameter parsing, saved settings (quality,
  sensitivity, invert Y, volume, FOV). Pure helpers here are what WP17 will test, so give their parameters
  especially clear names.

### Subtask T045 – `input/` and `audio/`

- `input/`: keyboard state, mouse and pointer lock, the mouse-look fallback (edge turning, click to fire), touch
  controls (FIRE, AIM, RLD, USE, JUMP, II, the left-thumb stick, right-side drag), gamepad polling with the
  "standard" mapping (sticks, triggers, buttons). Name bindings after the action they serve (`aimHeld`,
  `fireButton`), not the device code alone.
- `audio/`: the audio context, buses, gain nodes, sound generators. Keep the `noaudio` setting's behaviour.

### Subtask T046 – Markers

Add these comments (comments never change code; the fidelity check ignores them):

1. Melee bindings (`F`, `V`, middle button, `RB`, `R3`):
   `// No effect today: Melee input (F, V, middle button, RB, R3); nothing reads it (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
2. `Q`: `// No effect today: Q is bound to an action nothing reads (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
3. Each developer-only URL setting where it is read:
   `// Developer-only URL setting: <what it does>.` (for example "`dt=<seconds>` fixes the simulation step; the
   screenshot tests use dt=1/60").
4. Each value or function in your files that `--unused` lists:
   `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
   (or WP05's `biome-ignore` marker form, if that is what it chose).

Record every marker (file, line, what) in the Activity Log; WP16 audits them.

### Subtask T047 – Gates and owner handoff

1. `--unrenamed` for the four prefixes → nothing.
2. `npm run check:fidelity` → exit 0. `npm run lint` → 0/0. `npm run check` → green.
3. `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` → empty.
4. Any failure is a defect: revert the batch and rename again; never refresh.
5. Activity Log: counts per file, markers, any export renamed with `--also` and why.
6. **Owner handoff (SALT-002, FR-013)**: ask the owner to playtest (quickstart.md "Owner playtest"; this WP
   touches input, so keyboard, mouse, touch and gamepad matter most) or to waive it in favour of the final
   playtest in WP19. Record exactly what the owner says. Unattended: park with "owner: playtest WP09 or waive it
   with a reason".

## Definition of Done

- [ ] T043–T047 done and marked done.
- [ ] No unrenamed, unaccepted `kept-conventional` or non-conventional short binding in the entry, `core/`, `input/`, `audio/`.
- [ ] Melee, `Q`, developer-only URL settings and unused values marked.
- [ ] Gates green; no-refresh diff empty; no name map committed.
- [ ] Owner playtest result or waiver (with reason) recorded verbatim.

## Reviewer Guidance

- Read the input code: could a new reader find where Melee is bound and see that it does nothing?
- Sample 30 locals across the files; reject vague names (`data`, `obj`, `tmp`, `val`, `item2`).
- `git diff --word-diff` shows only identifier changes, comments, shorthand expansions and formatter reflow.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:33Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T23:55:13Z – claude-strata – shell_pid=722927 – WP09 activity log (2026-12-07): named every local binding in the entry, core, input and audio scopes - 1725 renames total, all applied via scripts/restructure/rename-bindings.mjs with the fidelity check (maps kept outside the repo, never committed). Counts per file: src/game/saltline.js 81 (a602f25); src/game/core/game-core.js 162 (97199f9); src/game/core/game.js 180 + src/game/core/esbuild-helpers.js 3 (aa3376c); src/game/input/input.js 119 (4e2fa29); src/game/audio/music.js 156 (a0edaea); src/game/audio/sound-generators.js 355 + 263 (746b409, 52e3267); src/game/audio/audio-engine.js 406 (1958fb7). No exported binding was renamed, so no --also entries. T046 markers (comment-only, commit 3454048), 12 total: input.js:15 Melee keyboard bindings (F, V); input.js:20 Q binding (alt action); input.js:48 lockFailureCount (write-only, dead); input.js:50 mouseButtonMask (write-only, dead); input.js:165 Melee middle-button binding; input.js:450 Melee gamepad bindings (RB, R3); game.js:104 unused run-state local (never referenced); saltline.js:131 show, :150 exposure, :274 cam, :284 noweapon, :316 dt - developer-only URL settings. --unused findings: the tool flags inner function declarations as unused even when called (verified by reference count: every flagged function has 2+ references except game.js 'unused' with 1) - not marked; gustTimer and ambientTimers in audio-engine.js are flagged because oxc classifies compound assignment (x -= dt, x++) as a write use, but both are genuinely read (gustTimer in the (gustTimer -= dt) <= 0 comparison; ambientTimers via member access) - not dead, no markers. kept-names records: tests/fixtures/kept-names/core.json (t = interpolation factor in lerp) committed in 97199f9; tests/fixtures/kept-names/input.json (x, y = normalized pointer coordinates) committed in 4e2fa29; entry and audio needed no records (i/j/k for-counters auto-accepted; conventional x/y/z/dt used only where the reference name differs). The rename tool left prop-to-same-name destructuring ({ skipIntro: skipIntro = false }) in 3 spots (game.js startRun and pickSpawnPoint, game-core.js mergeMeshesByMaterial) which biome flags as noUselessRename; collapsed to shorthand with the biome safe fix (3454048) - no binding renamed; the fidelity normaliser reads shorthand as prop-to-prop, check:fidelity exit 0. Gates (T047): --unrenamed lists nothing for src/game/saltline.js, src/game/core, src/game/input, src/game/audio; npm run check:fidelity exit 0; npm run lint 0 errors / 0 warnings / 0 infos; npm run check green (vite build ok, vitest 246 passed / 1 skipped, playwright 10/10 passed including the firing replay, no flake this run); git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json empty. SALT-002 owner handoff: covered by the owner's blanket playtest waiver already recorded in this WP's activity log ('give playtest waiver to all tasks I will playtest at the end', scope WP01-WP18, final owner playtest in WP19; recorded in commit 0e58dcb) - no separate owner gate pending for WP09.
- 2026-12-06T23:59:52Z – claude-strata – shell_pid=722927 – Kitty Conductor run 71 (primary implement): implementation handed to review. Another leftover wait timer — no action needed. WP09 is complete and in `for_review`.
- 2026-12-07T00:05:29Z – claude – shell_pid=871845 – Kitty Conductor run 72 (primary review): review: approved. I approved WP09 (local names for the entry file, `core/`, `input/` and `audio/`). **Gates** - `--unrenamed` lists nothing for `src/game/saltline.js`, `core/`, `input/` or `audio/`. The filter does work: run on `ui/`, it lists bindings. - `check:fidelity` exits 0. Lint shows 0 errors and 0 warnings, and the vite build succeeds. - Vitest: 246 passed, 1 skipped. - Playwright: the first full `npm run check` failed. The firing replay got `player.health` 86 where 100 was expected. That is the known flake when three workers run at once. It passed when run alone and again in a full 3-worker rerun (10/10). - The diff against `e033610` for visual tests, replays, render stats and `package-lock.json` i…

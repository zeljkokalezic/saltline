---
work_package_id: WP05
title: Pistol shot sound
dependencies:
- WP04
requirement_refs:
- C-002
- FR-019
- NFR-002
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T024
- T025
- T026
phase: Phase 2 - The pistol
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/audio/
create_intent:
- tests/unit/pistol-shot-sound.test.js
execution_mode: code_change
model: ''
owned_files:
- src/game/audio/sound-generators.js
- src/game/audio/audio-engine.js
- tests/unit/pistol-shot-sound.test.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP05 – Pistol shot sound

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

- **Planning/base branch at prompt creation**: `feat/weapon-switching`
- **Final merge target for completed work**: `feat/weapon-switching`
- **The execution workspace is resolved later**: worktrees are allocated per computed lane from `lanes.json`;
  trust the path printed by `spec-kitty agent action implement WP05 --agent <name>`. Logically this WP needs
  only WP01, but the whole mission runs in **one serial lane** (WP01 and WP09 share the fidelity files, which
  collapses every WP between them into one lane), so it is ordered after WP04: the pistol is already drawable
  when you implement this. It touches only the audio modules and one new test.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/weapon-switching --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

The pistol has its own shot sound, audibly different from the rifle's (FR-019, research R12).

1. `src/game/audio/sound-generators.js` gains `export function pistolShotSound(sampleRate, random, variant)`:
   shorter, higher, a sharper transient and **no rifle tail**, with the same 4-variant scheme as `rifleShotSound`.
2. `src/game/audio/audio-engine.js` registers `pistol_shot` in `soundBank` (boot-generated like `rifle_shot`)
   and the `weapon:fire` handler plays `pistol_shot` when `payload.weapon === 'pistol'`; every other payload
   (no `weapon` key, or `'rifle'`) takes **today's path unchanged** (variant rotation, rifle tails, music duck,
   combat intensity).
3. A unit test proves the pistol samples are generated, are distinct from the rifle's, and are shorter.
4. `npm run check` green; no new asset files (offline-safe, SALT-006).

Requirements: FR-019, NFR-002 (sounds generated at audio init, not per shot), C-002.

## Context & Constraints

- Facts (verify in your lane):
  - `sound-generators.js` has **no imports**; generators are pure functions of `(sampleRate, random, variant)`.
    `rifleShotSound` is around line 280, `rifleDrySound` around line 489. The file is already over 2,000 lines
    and on the README waiver list (`DM-01M97NM1PC1DR6WJQYPT7X11B0`): keep your addition compact (aim for
    ≤ 80 lines) and report the new line count in the Activity Log.
  - `audio-engine.js` imports the generators in a named list at the top, then builds `soundBank` with entries like
    `rifle_shot: { gen: rifleShotSound, n: 4, sr: highSampleRate, peak: 0.97, bus: 'near', max: 5, pri: 9, boot: 1 }`.
    It also has a `prioritySynthesisOrder` list for non-boot sounds. The `weapon:fire` handler is around line 1274:
    ```js
    onGameEvent('weapon:fire', () => {
      shotVariant = (shotVariant + 1) & 3;
      playSound('rifle_shot', { variant: shotVariant, gain: 1, jitter: 0.012 });
      … playRifleTails(1) … musicDuck … combatIntensity …
    });
    ```
    `onGameEvent` passes `payload || {}` to the handler. `audio-engine.js` is about 1,886 lines: stay under 2,000.
  - The rifle's `weapon:fire` payload carries `weapon: 'rifle'` (WP03); the pistol emits `weapon: 'pistol'` (WP04).
    Route on the key only.
  - Tests and replays run with `noaudio=1`, so the audio engine is a stub there; the automated proof is the unit
    test on the generator.
- **Code rules for `src/game/**`**: named imports only; the new export name `pistolShotSound` and any new
  top-level helper must be unique across `src/game/` (`grep -rnw "<name>" src/game`); descriptive names; no
  `game.rng`; `npm run lint` 0 warnings. Do not change any existing generator or sound entry.

## Subtasks & Detailed Guidance

### Subtask T024 – `pistolShotSound` generator

**Purpose**: A distinct, recognisable sidearm report.

**Steps**:

1. Read `rifleShotSound` end to end: buffer length, the noise/transient/body layers, how `variant` changes it,
   and how `random` is used. Reuse its internal helpers only if they are exported or local to the function;
   otherwise write pistol-prefixed local helpers inside the new function (no new top-level names unless
   prefixed `pistolShot…`).
2. Character (starting values, tuned at the owner playtest):
   - total length about 0.35–0.45 s (the rifle's is longer and has separate tails);
   - a very fast attack (≤ 1 ms) with a bright crack (higher-frequency band than the rifle);
   - a short body (≈ 30–60 ms) pitched higher than the rifle's;
   - a quick decay with little low end; no long reverb tail (the engine's outdoor IR still applies via the bus);
   - `variant` 0–3 nudges pitch (±3–5%) and noise colour so repeated shots do not sound identical.
3. Return the same type the rifle generator returns (check: `Float32Array` or array of channels) so the engine
   can treat it identically.

**Files**: `src/game/audio/sound-generators.js`.

### Subtask T025 – Register and route

**Purpose**: FR-019 without changing the rifle path.

**Steps**:

1. Add `pistolShotSound` to the generator import list in `audio-engine.js` (keep the list's ordering style).
2. Add `pistol_shot: { gen: pistolShotSound, n: 4, sr: highSampleRate, peak: 0.95, bus: 'near', max: 4, pri: 9, boot: 1 }`
   next to `rifle_shot` (boot-generated so the first pistol shot is never silent; adjust `peak` by ear).
3. Change the handler to branch on the payload, keeping the rifle branch's statements **identical and in the
   same order**:
   ```js
   onGameEvent('weapon:fire', (payload) => {
     if (payload.weapon === 'pistol') {
       pistolShotVariant = (pistolShotVariant + 1) & 3;
       playSound('pistol_shot', { variant: pistolShotVariant, gain: 0.95, jitter: 0.015 });
       lastShotTime = context.currentTime;
       musicDuck = Math.min(musicDuck, 0.65);
       if (combatIntensity > 0.3) combatIntensity = Math.min(1, combatIntensity + 0.012);
       return;
     }
     … today's body, unchanged …
   });
   ```
   Declare `pistolShotVariant` next to `shotVariant`. Whether the pistol plays a (shorter) tail is a feel choice:
   the default is **no** rifle tail; note the choice in the Activity Log.
4. `weapon:dry` and `weapon:reload` stay as they are (the pistol reuses the dry click and reload sounds; the new
   `cancel` phase plays nothing).

**Files**: `src/game/audio/audio-engine.js`.

### Subtask T026 – Verify and hand off

**Steps**:

1. Create `tests/unit/pistol-shot-sound.test.js` (Vitest, Node): import `pistolShotSound` and `rifleShotSound`
   from `../../src/game/audio/sound-generators.js`; use a small seeded random (e.g. a mulberry32 written in the
   test with descriptive names). Assert for each variant 0–3:
   - the pistol buffer is non-empty, finite, with peak amplitude > 0;
   - it is **shorter** than the rifle buffer for the same variant;
   - it differs from the rifle buffer (e.g. normalised correlation over the first 20 ms below 0.9, or a
     clearly different zero-crossing rate in the first 20 ms showing the higher pitch). Pick one robust measure,
     explain it in a comment, and check it fails if `pistolShotSound` simply returns `rifleShotSound(...)`
     (temporarily, not committed; record in the Activity Log).
   If the generator module cannot be imported in Node for a reason you find, record the reason and replace the
   test with a documented manual check; do not add a dependency.
2. `npm run check` green (WP01's skips only).
2b. README (SALT-007, keep it current per WP): extend the "The modules" rows of `audio/sound-generators.js` and
   `audio/audio-engine.js` with the `pistol_shot` sound and its routing on `weapon: 'pistol'`; if
   `sound-generators.js` grew, update its line note in "The 2,000-line limit" only if that section states a size.
   Touch nothing else in the README.
3. Dev listening check: `npm run dev`, deploy with audio on, fire the rifle (unchanged sound, tails present), then
   `__G.weapon.select('pistol')` in the console (the keys arrive in WP06) and fire the pistol: the new sound plays.
   `__G.events.emit('weapon:fire', { weapon: 'pistol' })` also exercises the route (needs the real audio engine,
   so no `noaudio`). Record what you heard.
4. Owner playtest (SALT-002): the owner fires each weapon and confirms the pistol sounds different and fits the
   game. Record the owner's words or waiver; unattended: "Owner playtest: OPEN" with these steps.

## Test Strategy

Unit test on the pure generator; routing checked by reading the diff (rifle branch identical) and by ear.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Rifle sound path changes | Rifle branch kept byte-identical; reviewer diffs the handler |
| Growing a waived over-limit file | Compact generator; line count reported |
| Clipping or harshness | `peak` normalisation like the rifle; owner listening check |
| Boot time | One more boot sound (4 variants), measured by the boot check staying green |

## Definition of Done

- [ ] T024–T026 done and marked done.
- [ ] `pistol_shot` generated at boot; routed only for `weapon: 'pistol'`.
- [ ] Unit test green and shown to fail on a non-distinct generator.
- [ ] `npm run check` green.
- [ ] Owner listening check recorded or OPEN with steps.

## Reviewer Guidance

- Diff of the `weapon:fire` handler: the rifle branch is unchanged statement for statement.
- No asset files added; no new dependency; `grep -rnw pistolShotSound src/game` shows only the two modules.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T14:06:45Z – claude-strata – shell_pid=1578061 – Implemented pistolShotSound (sound-generators.js lines 391-440, 50 lines; file 2113 to 2169, +56) registered as boot sound pistol_shot in audio-engine.js (1897 lines, under 2000). weapon:fire branches on payload.weapon === 'pistol' only; rifle branch byte-identical. Feel choice: no rifle tail for the pistol (default per guidance). Buffer 0.26 s: guidance suggested 0.35-0.45 s but that contradicts the required shorter-than-rifle assertion (rifle buffer is 0.32 s); test is authoritative. Unit test tests/unit/pistol-shot-sound.test.js (4 tests) uses normalised correlation over the first 20 ms (measured 0.05-0.12, threshold 0.5) plus length and finiteness; mutation check: pistolShotSound returning rifleShotSound made all 4 tests fail, then reverted. npm run check green (exit 0: vite build, biome lint, vitest, playwright). No asset files, no new dependency. Dev listening check: OPEN (headless conductor host, no audio output) - run npm run dev with audio on, fire rifle (expect unchanged sound with tails), then __G.weapon.select('pistol') and fire (expect the new shorter, brighter report), or __G.events.emit('weapon:fire', { weapon: 'pistol' }). Owner playtest: OPEN - owner fires each weapon and confirms the pistol sounds different and fits the game.
- 2026-12-07T14:07:15Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 129 (primary implement): implementation handed to review. WP05 is complete and handed off to review. Summary: ## WP05 – Pistol shot sound: done → `for_review` **T024 – generator** (`src/game/audio/sound-generators.js:391`): new `pistolShotSound(sampleRate, random, variant)` — 50 lines (file 2113 → 2169). 0.26 s buffer, same 4-variant pitch/brightness scheme as the rifle: bright 3.8 kHz crack, 250→95 Hz body sweep pitched well above the rifle's 160→45 Hz, short ring partials, no tail. Note: the prompt's "0.35–0.45 s" guidance contradicted the required shorter-than-rifle assertion (the rifle buffer is 0.32 s), so the test drove the choice at 0.26 s; recorded in the history. **T025 – register & route** (`src/game/audio/audio-engine.js`): `pistolShotS…
- 2026-12-07T14:10:20Z – claude – shell_pid=1578061 – Kitty Conductor run 130 (primary review): review: approved. I approved WP05 (pistol shot sound) and moved it to `approved`. - **Rifle path unchanged:** the `weapon:fire` handler only adds a block at the top for `payload.weapon === 'pistol'` that returns early. Everything the rifle does after it is the same, statement for statement. The pistol model sends `weapon: 'pistol'` when it fires, so the new branch gets hit. - **Generator:** `pistolShotSound` (`src/game/audio/sound-generators.js:391`, 50 lines) is a separate function and no existing generator changed. The sound is made at boot as `pistol_shot`, the same way as `rifle_shot`. - **Test:** `tests/unit/pistol-shot-sound.test.js` calls both real generators and checks each pistol sound is valid, sho…

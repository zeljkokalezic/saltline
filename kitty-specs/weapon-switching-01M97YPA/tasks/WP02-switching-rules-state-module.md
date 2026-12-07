---
work_package_id: WP02
title: Switching rules (pure state module)
dependencies:
- WP01
requirement_refs:
- FR-009
- FR-013
- FR-015
- FR-016
- FR-017
- NFR-005
- NFR-006
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T006
- T007
- T008
- T009
- T010
phase: Phase 1 - Switching core
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: src/game/weapons/weapon-switch-state.js
create_intent:
- src/game/weapons/weapon-switch-state.js
- tests/unit/weapon-switch-state.test.js
execution_mode: code_change
model: ''
owned_files:
- src/game/weapons/weapon-switch-state.js
- tests/unit/weapon-switch-state.test.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP02 – Switching rules (pure state module)

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `implementer-ivan`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/weapon-switching`
- **Final merge target for completed work**: `feat/weapon-switching`
- **The execution workspace is resolved later**: worktrees are allocated per computed lane from `lanes.json`;
  trust the path printed by `spec-kitty agent action implement WP02 --agent <name>`. This WP depends on WP01
  (the fidelity exception must be in the lane before any `src/game/**` file is added).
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

Create `src/game/weapons/weapon-switch-state.js`: a **pure** module (no three.js, no DOM, no `game` object) that
owns the switching rules from `data-model.md` "SwitchState", and prove each rule with Vitest.

Success:

1. The module exports a small, documented API (below) used by the arsenal in WP03.
2. One `step` call per gameplay frame applies the frame's ordered requests, the auto-switch rule and the draw
   timer, and reports at most one switch effect, without allocating.
3. `tests/unit/weapon-switch-state.test.js` covers: direct selection, same-weapon no-op (also during a draw),
   toggle, last-request-wins with timer restart, pistol fire-ready ≤ 0.5 s and rifle ≤ 0.8 s at 1/60 s steps,
   fire blocked during a draw, auto-switch only when the rifle is fully empty **and** the pistol has rounds,
   no auto-switch otherwise, requests ignored when not playing, reset. Each test fails if its rule is broken.
4. `npm run check` green (with WP01's five skips).

Requirements: FR-009 (no-op rule), FR-013, FR-015, FR-016, FR-017, NFR-005, NFR-006.

## Context & Constraints

- Read `data-model.md` (SwitchState, Transitions, Rules 1–5, WeaponRequest), `research.md` R7 and R13,
  `contracts/arsenal-api.md` (how the arsenal will call you).
- Draw times: **pistol 0.45 s, rifle 0.75 s** (research R7; one frame of margin under the spec's 0.5 / 0.8 s).
- Request values: `'rifle'`, `'pistol'`, `'toggle'`. Requests arrive as an array plus a count
  (`input.weaponRequests`, `input.weaponRequestCount`, up to 8), not as a fresh array per frame.
- Game rules that are **not** this module's job: hiding/showing models, cancelling the reload, emitting events.
  The module only reports *that* a switch happened (`from`, `to`, `auto`); WP03 applies the effects.
- **Code rules for `src/game/**`** (README "How to edit the game", mission cross-cutting rules):
  - `export function …` / `export var|let|const …` only; no default export, no export list, no `as`.
  - Every top-level name must be unique across `src/game/` (WP09's re-pin join refuses collisions). Prefix new
    top-level names with `weaponSwitch…`/`WEAPON_SWITCH_…` style and check each with
    `grep -rnw "<name>" src/game` (only this file, and later its importer, may show it).
  - Descriptive names; no new identifiers of two characters or fewer except `i`/`j`/`k` loop counters.
  - The module imports nothing (pure). It is not imported by the game yet; WP03 wires it.
  - `npm run lint` must report 0 warnings (Biome formats `src/game/**` and the tests).

## Subtasks & Detailed Guidance

### Subtask T006 – Module skeleton and API

**Purpose**: Fix the shape WP03 codes against.

**Steps**:

1. Create `src/game/weapons/weapon-switch-state.js` with a first-line comment like the other modules:
   `// weapon module: pure weapon-switching rules (drawn weapon, draw timer, auto-switch); no three.js`.
2. Export constants:
   ```js
   export var weaponSwitchDrawSeconds = { rifle: 0.75, pistol: 0.45 };
   export var weaponSwitchTimeEpsilon = 1e-6; // a draw this close to 0 counts as complete (float steps)
   ```
3. Export the state factory and reset:
   ```js
   export function createWeaponSwitchState() {
     return {
       drawn: 'rifle',          // 'rifle' | 'pistol': the weapon in the hands or being drawn
       drawRemaining: 0,        // seconds; > 0 while a draw is in progress
       prevFireHeld: false,     // for the trigger-pull edge used by the auto-switch
       result: { switched: false, from: 'rifle', to: 'rifle', auto: false, drawing: false, fireBlocked: false },
     };
   }
   export function resetWeaponSwitchState(switchState) { /* drawn='rifle', drawRemaining=0, prevFireHeld=false, result cleared */ }
   ```
   The `result` object is allocated once and reused by every step (no per-frame allocation).
4. Export the step function signature (implemented in T007–T009):
   ```js
   /**
    * One gameplay frame. Returns switchState.result (reused).
    * frame = { dt, playing, requests, requestCount, fireHeld, rifleFullyEmpty, pistolHasRounds, pistolAvailable }
    */
   export function stepWeaponSwitchState(switchState, frame) { … }
   ```
   `pistolAvailable` lets the arsenal run before the pistol exists (WP03 builds it with no pistol; every
   request that targets the pistol is then a no-op). Treat a missing field as `true` only for
   `pistolAvailable`; everything else defaults falsy.
5. Also export small pure helpers the arsenal and tests use:
   `weaponSwitchOther(kind)` (`'rifle'` ↔ `'pistol'`) and `isWeaponSwitchDrawing(switchState)`
   (`drawRemaining > weaponSwitchTimeEpsilon`).

**Files**: `src/game/weapons/weapon-switch-state.js` (new, ~120–160 lines when done).

### Subtask T007 – Ordered request processing

**Purpose**: Data-model Rules 1 and 2.

**Steps**:

1. At the start of `stepWeaponSwitchState`, clear `result` (`switched=false, auto=false`, `from=to=drawn`).
2. If `!frame.playing`: ignore all requests, do **not** run the auto-switch, still update `prevFireHeld`
   to `false` (a trigger held through a pause must not count as a new pull when play resumes; document this
   choice in a comment), do **not** advance the draw timer (the loop does not update entities while paused),
   set `result.drawing`/`fireBlocked` from the current timer, and return.
3. Otherwise apply `frame.requests[0 .. requestCount-1]` in order:
   - `'rifle'` / `'pistol'`: target = that kind; `'toggle'`: target = `weaponSwitchOther(drawn)`.
   - Ignore unknown values.
   - If `target === 'pistol' && pistolAvailable === false` → no-op.
   - If `target === drawn` → no-op (also during a draw: pressing `2` while the pistol is being drawn does not
     restart the timer; data-model transitions `Drawing_Pistol --> Drawing_Pistol: request pistol (no-op)`).
   - Else: record the first `from` of this frame (only if no switch happened yet this frame), set
     `drawn = target`, `drawRemaining = weaponSwitchDrawSeconds[target]` (restart), `result.switched = true`,
     `result.to = target`.
   - Several effective changes in one frame collapse into one effect: `from` = weapon drawn at the start of the
     frame, `to` = final weapon. If the final weapon equals `from` (e.g. two toggles), still report
     `switched = true` with `from === to`; the timer was restarted, so the arsenal must re-run the draw pose
     for the same weapon. Document this in the JSDoc.
4. Cap processing at `Math.min(requestCount, requests.length)`; never read past the array.

### Subtask T008 – Draw timer and fire block

**Purpose**: Data-model Rule 4, FR-013, SC-002.

**Steps**:

1. After requests and the auto-switch (T009), advance the timer:
   `drawRemaining = Math.max(0, drawRemaining - dt)`; then if `drawRemaining <= weaponSwitchTimeEpsilon` set it
   to exactly `0`.
2. `result.drawing = drawRemaining > 0`; `result.fireBlocked = result.drawing`.
3. Timing consequence (assert in tests): a switch on frame N at `dt = 1/60` sets `0.45` then subtracts on the
   same frame. With the epsilon, the pistol's `drawing` becomes `false` on frame N+26 (27th step, 0.45 s), so
   the pistol may fire at ≤ 0.5 s; the rifle on the 45th step (0.75 s) ≤ 0.8 s. Without the epsilon,
   floating-point residue can add a frame; keep the epsilon.
4. Return `result`.

### Subtask T009 – Auto-switch rule

**Purpose**: FR-016, data-model Rule 3, spec US3 scenarios 2–4 and the "pistol fully empty" edge case.

**Steps**:

1. Compute `triggerPulled = frame.fireHeld && !switchState.prevFireHeld`; then set
   `switchState.prevFireHeld = !!frame.fireHeld` (always, while playing).
2. Auto-switch only when **all** hold:
   - no request changed the weapon this frame (`!result.switched`);
   - `drawn === 'rifle'` and not drawing (`drawRemaining === 0` before this frame's countdown);
   - `triggerPulled`;
   - `frame.rifleFullyEmpty` (magazine **and** reserve zero);
   - `frame.pistolHasRounds` (magazine or reserve > 0) and `pistolAvailable !== false`.
3. Then behave exactly like `request('pistol')` (same draw time) and set `result.auto = true`.
4. No other case auto-switches: not when only the magazine is empty, not from the pistol back to the rifle,
   not toward an empty pistol, not while holding the trigger (only on the pull edge).

### Subtask T010 – Vitest suite

**Purpose**: NFR-006 and DIRECTIVE_041: assertions on outcomes; no mocks of the module under test.

**Steps**:

1. Create `tests/unit/weapon-switch-state.test.js` importing from `../../src/game/weapons/weapon-switch-state.js`.
   (The module is pure, so Vitest can import it in Node without a DOM.)
2. Helper to build frames without allocation concerns in tests:
   ```js
   const DT = 1 / 60;
   const frame = (overrides = {}) => ({ dt: DT, playing: true, requests: [], requestCount: 0, fireHeld: false,
     rifleFullyEmpty: false, pistolHasRounds: true, pistolAvailable: true, ...overrides });
   const req = (...kinds) => ({ requests: kinds, requestCount: kinds.length });
   ```
3. Cases (one `it` each, names describe the rule):
   - starts and resets with the rifle drawn, not drawing;
   - `'pistol'` draws the pistol, `switched`, `from: 'rifle'`, `to: 'pistol'`, `auto: false`;
   - `'rifle'` with the rifle drawn is a no-op (no draw, `switched: false`) — US2 scenario 3;
   - `'pistol'` during a pistol draw does not restart the timer;
   - `'toggle'` alternates; two toggles in one frame end on the start weapon with the timer restarted;
   - last request wins: `'pistol','rifle'` in one frame → rifle with 0.75 s draw; a toggle mid-draw retargets and
     restarts from the latest input;
   - pistol ready: after a switch, `fireBlocked` is true for 26 steps and false on the 27th; total ≤ 0.5 s;
   - rifle ready: false on the 45th step; total ≤ 0.8 s;
   - not playing: requests ignored, timer frozen, no auto-switch (FR-015);
   - auto-switch: rifle fully empty + trigger pull + pistol has rounds → pistol, `auto: true`, 0.45 s draw;
   - no auto-switch when: magazine empty but reserve > 0 (`rifleFullyEmpty: false`); pistol fully empty;
     pistol drawn; trigger held from the previous frame (no new pull); a request already switched this frame;
     `pistolAvailable: false`;
   - `pistolAvailable: false`: `'pistol'` and `'toggle'` are no-ops;
   - request count larger than the array length does not throw and reads only the array;
   - `step` returns the same `result` object every call (no allocation).
4. Mutation sanity (record in the Activity Log, do not commit): temporarily break two rules (e.g. drop the
   `target === drawn` no-op, or remove the `rifleFullyEmpty` check) and confirm the matching tests fail; restore.

**Files**: `tests/unit/weapon-switch-state.test.js` (new, ~200–260 lines).

5. README (SALT-007, keep it current per WP): in "The game source → The modules" table add one row in the weapons
   area: `weapons/weapon-switch-state.js` — "pure weapon-switching rules (drawn weapon, draw timer, auto-switch);
   no three.js; unit-tested by `tests/unit/weapon-switch-state.test.js`". Touch nothing else in the README (the
   module count, controls and decision notes are WP08's; the fidelity section is WP01's/WP09's).

**Validation**:
- [ ] `npx vitest run tests/unit/weapon-switch-state.test.js` green.
- [ ] `npm run check` green; WP01's five skips only.

## Test Strategy

Vitest only (pure logic). In-game behaviour is proven by WP03 (rifle unchanged), WP04/WP06 manual checks and
WP07 Playwright.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Off-by-one frame on draw completion | Epsilon + explicit frame-count tests |
| Pause-resume treated as a trigger pull | `prevFireHeld` reset while not playing (tested) |
| Top-level name collides with another module | `weaponSwitch…` prefix + `grep -rnw` check per name |
| Hidden allocation per frame | Reused `result`; test asserts identity |

## Definition of Done

- [ ] T006–T010 done and marked done.
- [ ] Module is pure (no imports), ≤ ~200 lines, Biome-clean.
- [ ] Test suite green; mutation sanity recorded.
- [ ] `npm run check` green with only WP01's skips.
- [ ] Owner playtest: not applicable (no game change); record "no game change, module not wired yet" and leave any
  waiver to the owner.

## Reviewer Guidance

- Read the module against `data-model.md` Rules 1–5 line by line.
- Check the frame-count tests (27 / 45 steps) and the "no auto-switch" list.
- `grep -rnw` each exported name across `src/game`: only this file.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T11:20:18Z – claude-strata – shell_pid=1578061 – Implemented: src/game/weapons/weapon-switch-state.js (pure, 0 imports, 130 lines) + tests/unit/weapon-switch-state.test.js (31 cases green) + one README module-table row. npm run check green: 293 passed, 19 skipped (WP01's paused fidelity skips), 10 e2e passed. Mutation sanity (scratch probe, module untouched): 12 mutants all killed - same-weapon no-op, rifleFullyEmpty, pistolHasRounds, drawn-is-rifle, not-drawing, pistolAvailable auto gate, no-request-this-frame, trigger-pull edge, requests-while-paused, epsilon snap-to-zero, countdown-before-requests. Naming: all 12 top-level names grep-unique in src/game. Note for review: T007 step 2 says set prevFireHeld=false while paused 'so a trigger held through a pause must not count as a new pull'; those two contradict - with false, resuming with the trigger down reads as a pull. Followed the instruction literally, documented the consequence in the JSDoc, and covered both readings with two tests (stale-held cannot swallow the next pull; resume-with-trigger-down reads as a pull). The loop does not step this module while paused, so the branch is a backstop. Owner playtest: not applicable, no game change, module not wired yet.
- 2026-12-07T11:20:45Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 122 (primary implement): implementation handed to review. WP02 is implemented and moved to `for_review`; the lane worktree is clean. **What landed** (commit `a1241a9`, staged by name — no `kitty-specs/` files): - `src/game/weapons/weapon-switch-state.js` — 130 lines, zero imports. Exports `weaponSwitchDrawSeconds` (`rifle 0.75` / `pistol 0.45`), `weaponSwitchTimeEpsilon`, `createWeaponSwitchState`, `resetWeaponSwitchState`, `stepWeaponSwitchState`, `weaponSwitchOther`, `isWeaponSwitchDrawing`, plus three private helpers. One `step` call applies the ordered requests (with the same-weapon and mid-draw no-ops), the auto-switch and the countdown, and returns a single reused `result` object. All 12 top-level names are `grep`-unique across `src/game`. -…
- 2026-12-07T13:20:55Z – claude – shell_pid=1578061 – Kitty Conductor run 124 (nudge review): review: approved. I approved WP02 and moved it from `in_review` to `approved`. **What I checked:** - **Rules:** I read `src/game/weapons/weapon-switch-state.js` against the five rules in `data-model.md` and found no gaps: - requests apply in order; - asking for the weapon already drawn does nothing, even mid-draw; - toggle works, and the last request in a frame wins and restarts the draw timer; - draw times are 0.45 s for the pistol and 0.75 s for the rifle, with a small tolerance so the draw doesn't run one frame long; - the auto-switch only fires on a fresh trigger pull, with the rifle fully empty and a usable pistol; - requests are ignored while paused, and reset puts the rifle back. - **Tests:** all 31 t…
- 2026-12-07T16:43:29Z – owner – shell_pid=1578061 – Owner playtest/waiver: WAIVED by the owner with the reason 'no game feel change' (SALT-002/SALT-008, DM-01M98P225291NM73RPSHGRE6C0).

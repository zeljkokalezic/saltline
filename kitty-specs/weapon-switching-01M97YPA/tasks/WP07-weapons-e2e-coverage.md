---
work_package_id: WP07
title: Automated coverage in the real game
dependencies:
- WP04
- WP06
requirement_refs:
- FR-003
- FR-007
- FR-012
- FR-016
- FR-017
- NFR-003
- NFR-006
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T032
- T033
- T034
- T035
- T036
phase: Phase 4 - Coverage
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: tests/e2e/
create_intent:
- tests/e2e/weapons.spec.js
execution_mode: code_change
model: ''
owned_files:
- tests/e2e/weapons.spec.js
- tests/e2e/support/driver.js
- playwright.config.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP07 – Automated coverage in the real game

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
  trust the path printed by `spec-kitty agent action implement WP07 --agent <name>`. This WP depends on WP04 and
  WP06; if the lane does not carry both, follow the implement command's instructions (merge the one lane that
  already carries the others).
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

A new Playwright project `weapons` (`tests/e2e/weapons.spec.js`), run by `npm run check`, proves the new rules in
the real game through the frame driver (research R13, NFR-006). Each case fails when its rule is broken.

Coverage required:

1. Pistol: drawn with `2` (HUD names it, 12 / 48); holding fire 2 s fires exactly one shot; spaced taps fire one
   shot each; fast taps are capped at 6 shots/s; a pistol hit requests damage 34 (rifle 26); reload uses the
   pistol's own reserve and leaves the rifle's counts alone (US1, FR-003–FR-006).
2. Switching: `1`, `2`, `Q`, wheel up, wheel down each draw the expected weapon; `1` with the rifle drawn changes
   nothing; the pistol can fire within 0.5 s and the rifle within 0.8 s of the input (game time); no shot during a
   draw; switching mid-reload cancels it with no rounds lost; switching on the title screen and while paused does
   nothing (US2, FR-009, FR-010, FR-013, FR-014, FR-015, SC-002).
3. Ammunition and backup: per-weapon counts (US3 scenario 1); auto-switch only when the rifle is fully empty and
   the pistol has rounds, and not in the other cases; restart refills both and draws the rifle; 20 rapid switches
   with fire held in between gain or lose no rounds apart from shots fired (US3, FR-007, FR-016, FR-017, SC-003).
4. Touch: the SWAP button lies inside the viewport and intersects no other touch button at 1280×720 and 640×360;
   tapping it switches weapons (FR-012).
5. Pistol-drawn `render.stats()` recorded in the test output (SALT-003 evidence).
6. Nothing existing changes: the replay JSON files, screenshots, stats fixture and the frame-driver snapshot shape
   are untouched (NFR-003). `npm run check` green.

Requirements: NFR-006, NFR-003, SC-002, SC-003, FR-003, FR-007, FR-012, FR-016, FR-017.

## Context & Constraints

- Read `research.md` R13, `contracts/arsenal-api.md` (test hook), `contracts/input-bindings.md`,
  `tests/e2e/support/driver.js`, `tests/e2e/support/frame-driver.js`, `tests/e2e/replay.spec.js` (how a spec opens
  the game and steps frames), `playwright.config.js`.
- Driver facts: `openGame(page, url, { autostart })` installs the frame driver and proves boot;
  `urlFor(settings)` builds the canonical query (`seed=4207&shot=1&noaudio=1&dt=1/60`, `autostart=1` unless
  `{ autostart: false }`); `step(page, n, { render })` advances `n` fixed frames (render off by default);
  `input(page, event)` dispatches `keydown`/`keyup` (to window and document), `mousedown`/`mouseup`/`mousemove`
  (to the canvas); `snapshot(page)` returns the StateSnapshot (do not change its shape).
- **Fire with `Enter`** (bound to fire). Synthetic mouse buttons have no effect without pointer lock.
- State is read through `window.__G` (the game object): `__G.weapon.arsenal` →
  `{ drawn, drawing, drawRemaining, rifle: { ammo, reserve, state }, pistol: { ammo, reserve, state } }`;
  `__G.weapon.select(kind)`, `toggle()`, `addAmmo(n)` (forwards to the drawn weapon: a negative value empties the
  reserve), `__G.events.on(name, fn)`, `__G.combat.playerShot`, `__G.game.state`, `window.__stats()`.
- Events: `weapon:fire` (payload has `weapon: 'rifle'|'pistol'`), `weapon:switch` (`{ from, to, auto }`),
  `weapon:reload` (phases include `cancel`).
- The firing replay can miss its `player.health` tolerance once under the 3-worker full run: rerun it alone
  (`npx playwright test --project replay`) and then the full suite before calling it a regression.
- Never run `npm run test:refresh`; never write replay, screenshot or stats files.
- Tests assert outcomes on real game state; no mocks of the game. Small instrumentation installed with
  `page.evaluate` (event logs, a `playerShot` wrapper that records `options.damage` and calls through) is fine.

## Subtasks & Detailed Guidance

### Subtask T032 – Driver `wheel` input and the `weapons` project

**Steps**:

1. `tests/e2e/support/driver.js` `input()`: add a `wheel` type before the final `throw`:
   ```js
   if (type === 'wheel') {
     canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: ev.deltaY ?? 100, deltaMode: ev.deltaMode ?? 1, bubbles: true, cancelable: true }));
     return;
   }
   ```
   (it bubbles to the `window` listener from WP06). Update the JSDoc. Do **not** change `snapshot()` or the
   replay format.
2. `playwright.config.js`: add `{ name: 'weapons', testMatch: 'weapons.spec.js' }` to `projects` and extend the
   header comment with one line naming this mission.
3. Create `tests/e2e/weapons.spec.js` with shared helpers:
   - `press(page, code)` = keydown + one step + keyup;
   - `holdFire(page, frames)`;
   - `arsenal(page)` = `page.evaluate(() => window.__G.weapon.arsenal)`;
   - `installLogs(page)`: push `weapon:fire` weapons, `weapon:switch` payloads and `weapon:reload` phases into
     `window.__weaponLog`; wrap `__G.combat.playerShot` to record `options.damage`, calling the original;
   - `stepUntilReady(page, maxFrames)` that steps one frame at a time until `!arsenal.drawing` and returns the
     frame count.
   Each test opens its own page with `openGame(page, urlFor())` and asserts `errors(page).clean` at the end.

### Subtask T033 – Pistol cases

**Cases** (one `test` each):

1. `2` draws the pistol: after the draw, `arsenal.drawn === 'pistol'`, pistol 12 / 48, `.h-wname` text contains
   "Pistol" (read the DOM; the HUD updates with `hud.update`, so step a frame or two).
2. Hold fire 2 s (120 frames) with the pistol ready → exactly **one** `weapon:fire` with `weapon: 'pistol'` and
   magazine 11.
3. Five taps spaced 12 frames apart → five pistol shots, magazine 7.
4. Rate cap: 15 taps one every 2 frames (30 frames = 0.5 s) → at most 4 shots (6/s over 0.5 s, plus the first);
   assert `shots <= Math.floor(0.5 * 6) + 1` and `shots >= 2`.
5. Damage: the recorded `options.damage` is 34 for pistol shots and 26 for rifle shots.
6. Reload: fire 3 pistol shots, press `R`, step past 1.5 s → pistol 12 / 45; rifle still 30 / 150.

### Subtask T034 – Switch cases

**Cases**:

1. Each input draws the expected weapon: start rifle; `2` → pistol; `1` → rifle; `Q` → pistol; wheel
   (`deltaY: -100`, `deltaMode: 1`) → rifle; wheel (`deltaY: 100`) → pistol. Wait for each draw to complete.
2. `1` with the rifle drawn: `arsenal.drawing === false` on the next frame and no `weapon:switch` logged.
3. Draw timing (SC-002): after `2`, the pistol is ready after ≤ 30 frames (0.5 s); after `1`, the rifle after
   ≤ 48 frames (0.8 s). Use `stepUntilReady` and assert the counts; also assert the pistol fires on the first
   trigger pull after ready.
4. No shot during a draw: press `1` from the pistol and hold fire through the draw → no `weapon:fire` before the
   rifle is ready.
5. Reload cancel: rifle fires 5 rounds (25 / 150), press `R`, step 20 frames (mid-reload, before `magin` at
   1.345 s), press `2` → a `cancel` reload phase logged, rifle still 25 / 150; switch back with `1`, press `R`,
   step past 2.2 s → rifle 30 / 145.
6. Paused: press `Escape` (pause), confirm `__G.game.state === 'paused'`, press `2`, `Q`, wheel, resume with
   `Escape`, step → still rifle, no `weapon:switch` logged.
7. Title screen: open with `urlFor({ autostart: false })`, confirm `__G.game.state === 'title'`, press `2` and `Q`;
   then deploy the same way the visual/replay specs do (read them) and confirm the rifle is drawn.

### Subtask T035 – Ammunition and backup cases

**Cases**:

1. US3 scenario 1: bring the rifle to 7 + 40 (fire 23 rounds, then `addAmmo` to set reserve 40, e.g.
   `addAmmo(40 - reserve)`), pistol 12 + 48; switch to the pistol, fire 3, switch back → rifle 7 / 40, pistol 9 / 48.
2. Auto-switch: rifle reserve to 0 (`addAmmo(-150)`), hold fire until the magazine is 0 (≈ 30 rounds), release;
   one new trigger pull → `weapon:switch` with `{ from: 'rifle', to: 'pistol', auto: true }`, pistol drawn after
   ≤ 30 frames.
3. No auto-switch when only the magazine is empty (reserve > 0): a trigger pull leaves the rifle drawn (the rifle's
   own dry click and auto-reload happen as today).
4. No auto-switch toward an empty pistol: empty the pistol first (select it, `addAmmo(-48)`, fire 12 spaced shots,
   select the rifle), then empty the rifle completely and pull → still rifle, no switch.
5. Restart refill: change both weapons' counts and leave the pistol drawn, then restart the mission through the same
   path a player uses (pause → Restart mission; find the button's selector in `src/game/ui/menus.js`) → rifle drawn,
   30 / 150 and 12 / 48.
6. SC-003: hold fire and alternate `Q` presses every 8 frames for 20 switches, then release; for each weapon,
   rounds lost = count of `weapon:fire` events for that weapon (magazine + reserve before minus after).

### Subtask T036 – Touch SWAP, stats evidence, full check

**Steps**:

1. Touch test (its own `test.describe` with `test.use({ hasTouch: true, viewport: … })` for 1280×720 and 640×360):
   open the game, tap the canvas once (enables touch mode), step a frame, collect the bounding boxes of every
   visible `.touch .t-btn`; assert the `.t-swap` box is inside the viewport and intersects no other visible button
   (compare against FIRE, AIM, RLD, JUMP, pause, and USE when shown). Tap SWAP, step past the draw → pistol drawn.
2. Stats evidence: at the stats URL (`urlFor()` with the stats fixture's settings), select the pistol, step past the
   draw with one rendered frame (`step(page, 1, { render: true })`), read `window.__stats()` and attach
   `{ calls, tris }` with `test.info().annotations.push({ type: 'pistol-drawn-stats', description: … })` and a
   `console.log`. Do not assert against the rifle fixture (the pistol adds its own calls); assert only that the
   numbers are positive. Record the numbers in the Activity Log.
3. Mutation sanity (not committed): temporarily break two rules in a scratch copy of the game build (e.g. make the
   pistol fire on held instead of on the edge; skip the `rifleFullyEmpty` check) and confirm the matching cases
   fail; restore. Record what you broke and which tests failed.
4. `npm run check` green. Record the Playwright summary (projects and counts) and the runtime of the `weapons`
   project. `git diff <base> -- tests/replays tests/visual tests/fixtures src package.json package-lock.json` is empty.
5. README (SALT-007, keep it current per WP): in "The safety net" add a short "Weapons (`tests/e2e/weapons.spec.js`)"
   subsection (what it covers, `npx playwright test --project weapons`, that it reads `window.__G.weapon.arsenal`
   and fires with `Enter`), and mention the `weapons` project wherever "Automated check" lists the Playwright
   projects. Note the driver's new `wheel` input type where the frame driver's input types are documented, if
   they are. Touch nothing else in the README.
6. Owner gate: this WP changes no game feel; its playtest can be waived only by the owner. Record
   "Owner playtest/waiver: OPEN – tests only; the owner may waive with the reason 'no game feel change'."

## Test Strategy

This WP *is* the test strategy for the real game (NFR-006). Keep each test independent (own page), deterministic
(fixed `dt`, seeded), and fast (render off except where stats are read).

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Flaky timing under load | Fixed-step driver; assertions in frames, not wall time |
| Firing replay flake in the full run | Rerun alone, then full suite, before calling it a regression |
| Touch mode not enabled by synthetic input | Use Playwright's `hasTouch` + `page.touchscreen.tap` on the canvas |
| Snapshot shape changed by accident | Only `input()` gains a type; replay JSON untouched |
| Test passes vacuously | Mutation sanity (T036 step 3) |

## Definition of Done

- [ ] T032–T036 done and marked done.
- [ ] `npx playwright test --project weapons` green; every required case present.
- [ ] Mutation sanity recorded; pistol-drawn stats recorded.
- [ ] `npm run check` green; existing references untouched.
- [ ] Owner waiver recorded as OPEN (or the owner's words).

## Reviewer Guidance

- Map each case to its FR/SC; check the frame thresholds (30 and 48 frames).
- `driver.js` diff: only the `wheel` branch and JSDoc.
- Run `npx playwright test --project weapons` locally once.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T14:47:13Z – claude-strata – shell_pid=1578061 – T032-T036 implemented. New Playwright project weapons (tests/e2e/weapons.spec.js) with 22 tests, all passing. driver.js input() gained a wheel type; snapshot() shape and the replay format are untouched. npm run check green - 302 vitest tests and 32 Playwright tests (boot 3, visual 4, replay 2, stats 1, weapons 22), 3.3 m total; the weapons project alone is 2.3 m with 3 workers. git diff of tests/replays, tests/visual, tests/fixtures, src, package.json and package-lock.json is empty.
- 2026-12-07T14:47:15Z – claude-strata – shell_pid=1578061 – SALT-003 evidence, pistol drawn in the in-game scene (same settings as the stats fixture, one rendered frame after the draw): render.stats() calls=489 tris=2872895. The rifle baseline fixture stays 494 calls and 2902527 triangles and is not compared against here. The numbers are printed by the test and attached as the pistol-drawn-stats annotation.
- 2026-12-07T14:47:18Z – claude-strata – shell_pid=1578061 – Mutation sanity (scratch builds, restored and rebuilt afterwards, nothing committed). Mutation 1 made the pistol fire while the trigger is held instead of on the rising edge (pistol-viewmodel.js triggerPulled = triggerHeld) - 'holding the trigger fires exactly one pistol shot (FR-003)' failed, the three other pistol cases in the run passed. Mutation 2 dropped the rifleFullyEmpty check from applyWeaponSwitchAuto (weapon-switch-state.js) - 'the rifle auto-switches only when it is fully empty and the pistol has rounds' and 'an empty magazine with reserve does not auto-switch' both failed. Each broken rule is caught by the case that covers it.
- 2026-12-07T14:47:21Z – claude-strata – shell_pid=1578061 – Owner playtest/waiver OPEN - tests only, this WP changes no game feel; the owner may waive with the reason 'no game feel change'. Observations for a later WP, not acted on here. The location card (.loc-card, opacity 0 outside the intro) still hit-tests over the Deploy and Restart buttons, so a real pointer click on them is intercepted; the specs dispatch the click on the button instead, reaching the same delegated menu listener. Fixing it would mean editing src/game/ui/menus.js, which WP07 does not own.
- 2026-12-07T14:47:53Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 133 (primary implement): implementation handed to review. WP07 is implemented and handed to review. **What landed** (commit `248b582` on `kitty/mission-weapon-switching-01M97YPA-lane-a`): - **`tests/e2e/weapons.spec.js`** — new `weapons` Playwright project, 22 tests, all asserting on real game state (`window.__G.weapon.arsenal` plus a page-side log of `weapon:fire`/`weapon:switch`/`weapon:reload`/`weapon:dry` and a `combat.playerShot` wrapper recording each shot's damage). Coverage: the six pistol cases (FR-003…FR-006), the seven switching cases (FR-009/010/013/014/015, SC-002 draw limits of 30 and 48 frames), the six ammunition/backup cases (FR-007/016/017, SC-003), touch SWAP at 1280×720 and 640×360 (FR-012), and the pistol-drawn stats evidence.…
- 2026-12-07T14:53:21Z – claude – shell_pid=1578061 – Kitty Conductor run 134 (primary review): review: approved. I approved WP07, and spec-kitty moved it from `in_review` to `approved`. **What I checked** - **Full gate:** I ran `npm run check` in the lane worktree and it passed. The build succeeded, lint showed only info messages, Vitest ran 302 passed and 19 skipped, and Playwright passed 32/32 in 3.4 minutes. All 22 tests in the new `weapons` project passed. - **Stats evidence:** My run printed the same pistol-drawn render stats the implementer logged: calls=489, tris=2872895. - **Scope:** In `driver.js` the only change is the new `wheel` input type and its doc comment; `snapshot()` is unchanged. The WP07 commit doesn't touch `src`, the package files, the replay, visual or fixture files, `frame-driv…
- 2026-12-07T16:43:31Z – owner – shell_pid=1578061 – Owner playtest/waiver: WAIVED by the owner with the reason 'no game feel change' (SALT-002/SALT-008, DM-01M98P225291NM73RPSHGRE6C0).

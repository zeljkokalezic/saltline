---
work_package_id: WP06
title: Switch inputs on every device and the Controls panel
dependencies:
- WP05
requirement_refs:
- C-001
- C-005
- FR-009
- FR-010
- FR-011
- FR-012
- FR-015
- FR-020
- NFR-005
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T027
- T028
- T029
- T030
- T031
phase: Phase 3 - Inputs
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: src/game/input/
create_intent: []
execution_mode: code_change
model: ''
owned_files:
- src/game/input/input.js
- src/game/ui/menus.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP06 – Switch inputs on every device and the Controls panel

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
  trust the path printed by `spec-kitty agent action implement WP06 --agent <name>`. Logically this WP needs WP03
  (the arsenal consumes the requests); the mission runs in **one serial lane** (WP01 and WP09 share the fidelity
  files), so it is ordered after WP05 and the pistol (WP04) and its sound (WP05) are already in the lane: every
  input switches real weapons when you test.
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

Turn `1`, `2`, `Q`, the mouse wheel, gamepad LB and a touch SWAP button into ordered weapon requests during play
only, and list them in the Controls panel (`contracts/input-bindings.md`).

1. `input.weaponRequests` (array of 8, allocated once) and `input.weaponRequestCount` are filled in input order
   with `'rifle'` (`Digit1`), `'pistol'` (`Digit2`), `'toggle'` (`KeyQ`, wheel notch, gamepad button 4, SWAP), on
   the **press edge** only, only while gameplay input is enabled, and cleared in `endFrame()` (FR-009–FR-012,
   FR-015, NFR-005).
2. `Q` switches weapons; its "No effect today" marker and the unused `'alt'` action are removed (C-005). Every
   other binding keeps its action; melee bindings and their markers are untouched.
3. The wheel works with and without pointer lock; each notch toggles; trackpad pixel scrolling is debounced by
   the notch rule.
4. The touch SWAP button sits inside the safe areas without overlapping FIRE, AIM, RLD, USE, JUMP or pause,
   positioned by an inline style (no `ui.css` edit).
5. The Controls panel lists the switch inputs for keyboard and mouse, touch and gamepad; the title-screen legend
   is unchanged (keeps the `title` screenshot).
6. `npm run check` green unrefreshed; owner playtest of all seven inputs (SC-001) recorded or OPEN with steps.

Requirements: FR-009, FR-010, FR-011, FR-012, FR-015, FR-020 (panel part), C-001, C-005, NFR-005.

## Context & Constraints

- Read `contracts/input-bindings.md` (authoritative), `research.md` R8, R9, R10, `data-model.md` WeaponRequest.
- Facts from `src/game/input/input.js` (verify in your lane):
  - `keyboardActionBindings` maps codes to actions; `KeyQ: 'alt'` sits under a `// No effect today: Q is bound to
    an action nothing reads …` comment. Melee bindings have their own markers; leave them.
  - `setActionHeld(source, action, held)` adds to `heldActions`/`pressedActions` on the press edge
    (`heldActions.has(action) || (heldActions.add(action), pressedActions.add(action))`); key auto-repeat is
    already filtered (`!keyEvent.repeat`).
  - `gameplayEnabled` is toggled by `setGameplay(enabled)`; disabling calls `clearAllInputs()`.
    `state.pressed(action)` returns true only while gameplay is enabled (except `pause`).
  - `gamepadButtonActions` maps standard-mapping buttons (0 jump … 11 melee); button **4 (LB) is unmapped**.
    Non-standard pads are ignored.
  - `buildTouchControls()` builds the touch buttons from an `innerHTML` string
    (`<button class="t-btn t-fire" data-a="fire" aria-label="Fire"><span>FIRE</span></button>` …) and wires each
    `controls.btn[name]` with touchstart/touchend handlers that call `setActionHeld('touch', name, …)`; `ads` is a
    toggle special case.
  - `endFrame()` clears `pressedActions` and the look deltas.
  - The loop: `input.update` → `game.update` → (playing) player, **weapon** (arsenal reads the requests),
    enemies → … → render → `input.endFrame()`. DOM events arrive between frames, so a request made between
    frames is consumed by the next frame's arsenal update (NFR-005).
- `src/styles/ui.css` is byte-pinned by `tests/unit/fidelity.test.js`: **no CSS edits**, no new stylesheet.
  `.t-btn` gives the look; the existing safe-area custom properties are `--sar` (right) and `--sab` (bottom).
- `src/game/ui/menus.js`: `keyboardControlsListMarkup` and `touchControlsListMarkup` are `<dl class="keys">` lists
  of `<div><dt>Action</dt><dd>…</dd></div>` rows; the Controls pane has a Gamepad `<p class="panel-note">`. The
  title legend (`<aside class="m-legend">`) appears in the `title` screenshot: **do not touch it**. The Controls pane
  is hidden in the `settings` screenshot.
- `tests/fixtures/kept-names/input.json` records the edge-turn pointer coordinates `x` and `y` by reference
  offset; keep those bindings' names (`x`, `y`) as they are.
- **Code rules for `src/game/**`**: allowed module forms; new top-level names unique across `src/game/`
  (`grep -rnw`); descriptive names; no `game.rng`; `npm run lint` 0 warnings; no allocation per frame (the queue
  array is created once).

## Subtasks & Detailed Guidance

### Subtask T027 – Key and pad bindings; the request queue

**Steps**:

1. Bindings: add `Digit1: 'weapon1'`, `Digit2: 'weapon2'` to `keyboardActionBindings`; replace the `KeyQ`
   marker comment and `'alt'` with `KeyQ: 'switch'` (no "No effect today" comment). Add `4: 'switch'` to
   `gamepadButtonActions` (keep the melee marker above `5`).
2. Queue on the state object: `weaponRequests: new Array(8).fill(null)`, `weaponRequestCount: 0`. Add a helper
   `appendWeaponRequest(kind)`: if `!gameplayEnabled` return; if `state.weaponRequestCount >= 8` return (drop);
   else store and increment.
3. In `setActionHeld`, on the **press edge for that device** (the branch where `deviceSet.add(action)` runs),
   map `weapon1 → 'rifle'`, `weapon2 → 'pistol'`, `switch → 'toggle'` and append. Use the per-device edge (not
   only the global `heldActions` edge) so that pressing LB while `Q` is held still counts; document the choice.
4. `endFrame()`: set `weaponRequestCount = 0` (do not reallocate; optionally null the used entries).
   `clearAllInputs()` also resets the count, so a pause or blur drops pending requests (FR-015).
5. Confirm the keydown handler's `preventDefault` rules are unchanged (Digit keys and `Q` need none).

### Subtask T028 – Wheel listener and notch rule

**Steps**:

1. `addEventListener('wheel', onWheel, { passive: false })` on `window`.
2. `onWheel(wheelEvent)`: if `!gameplayEnabled` return **without** `preventDefault` (menus scroll as today).
   Otherwise `wheelEvent.preventDefault()` and:
   - `deltaMode` 1 (lines) or 2 (pages): each event with `deltaY !== 0` is one notch → `appendWeaponRequest('toggle')`;
   - `deltaMode` 0 (pixels): if more than 200 ms passed since the last wheel event (`performance.now()`), reset the
     accumulator; add `Math.abs(deltaY)`; while the accumulator ≥ 50, subtract 50 and append one toggle.
   Direction does not matter. Name the constants (`wheelNotchPixels = 50`, `wheelIdleResetMs = 200`).
3. Works with or without pointer lock: do not check `state.locked` (mouse-capture fallback edge case).
4. Do not touch look sensitivity or any mouse-button handling.

### Subtask T029 – Touch SWAP button

**Steps**:

1. Append to the touch markup:
   `<button class="t-btn t-swap" data-a="switch" aria-label="Switch weapon" style="width:54px;height:54px;right:calc(96px + var(--sar));bottom:calc(196px + var(--sab))"><span>SWAP</span></button>`
   (or set the same inline style from JS after building). Add `switch: findElement('.t-swap')` to `controls.btn`.
2. The generic touchstart handler calls `setActionHeld('touch', 'switch', true)`, which appends one `'toggle'` on
   the press edge (T027 step 3); touchend releases it. No held behaviour beyond that; the `active` class gives
   the press feedback like the other buttons.
3. Check placement in device emulation at 1280×720 and 640×360 (landscape phone): the SWAP rectangle intersects no
   other touch button and lies inside the viewport. If the contract's numbers overlap at 640×360, adjust the inline
   offsets (stay with `--sar`/`--sab`), and record the final values and why in the Activity Log (WP07 automates
   this check).
4. Visual idiom: reuse `.t-btn` only; no new colours or fonts (C-001). Flag the button for the reviewer and owner.

### Subtask T030 – Controls panel rows

**Steps**:

1. `keyboardControlsListMarkup`: add after the Reload row:
   `<div><dt>Switch weapon</dt><dd><kbd>1</kbd> / <kbd>2</kbd>, <kbd>Q</kbd> or mouse wheel</dd></div>`.
2. `touchControlsListMarkup`: add `<div><dt>Switch weapon</dt><dd>SWAP</dd></div>` after its Reload row.
3. Gamepad note: insert `LB switch weapon` in the list (e.g. after `X reload \xB7`), keeping the `\xB7` separators.
4. Do not change the title legend, the panel structure or any other text. Run
   `npx playwright test --project visual`: the four screenshots must match the existing references.
5. README (SALT-007, keep it current per WP; the panel and the README controls table must agree, FR-020): in
   "Playing → Controls" add the row
   `| Switch weapon | `1` rifle, `2` pistol; `Q` or one mouse-wheel notch switches | SWAP | LB |` after Reload;
   remove the "`Q` is in the same state …" sentence (keep the melee paragraph); in "Where things are" change the
   "Melee (…) and `Q`" row to Melee only and extend the `input/input.js` "Look"/bindings wording if needed; in the
   "Playtest → Controls" bullet remove "and `Q`" from the do-nothing list. WP08 completes the rest of the docs.

### Subtask T031 – Verify against the real game; hand off

**Steps**:

1. `npm run check` green: lint, Vitest (WP01 skips only), Playwright boot, visual 4/4 unchanged, replay movement
   exact and firing in tolerance (the replays press none of the new keys; `Enter` stays fire), stats equal.
2. Request-queue check (works with or without WP04 in your lane): in a dev build, deploy, then wrap the frame
   end in the browser console (nothing committed):
   ```js
   const endFrameOriginal = __G.input.endFrame;
   __G.input.endFrame = () => {
     if (__G.input.weaponRequestCount) console.log(__G.input.weaponRequests.slice(0, __G.input.weaponRequestCount));
     endFrameOriginal();
   };
   ```
   (the loop looks up `game.input.endFrame` every frame). Press `1`, `2`, `Q`, scroll one notch each way, and
   check the logged arrays (`['rifle']`, `['pistol']`, `['toggle']` …); hold `Q` (auto-repeat) → one request;
   pause and press keys → nothing logged. Record the output.
3. With WP04 present (or after both merge): every input switches as `quickstart.md` "Try every switch input"
   describes; `1` with the rifle drawn does nothing; switching on the title screen and while paused does nothing;
   the wheel scrolls menus normally outside gameplay.
4. Owner playtest (SALT-002, SC-001): the owner tries all seven inputs (`1`, `2`, `Q`, wheel up, wheel down, LB on a
   standard pad, SWAP on touch) and reports which drew the expected weapon on the first try, plus the SWAP placement.
   Record the owner's words or waiver; unattended: "Owner playtest: OPEN" with the quickstart table and the commit.

## Test Strategy

- Unchanged safety net proves nothing else moved (screens, replays, stats).
- Keyboard and wheel switching in the real game are automated in WP07; LB is covered by the owner playtest
  (headless Chromium has no gamepad); SWAP placement is automated in WP07.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Trackpad flick fires many switches | 50 px notch, 200 ms reset; owner tunes at playtest |
| Wheel `preventDefault` blocks menu scrolling | Only while gameplay is enabled |
| SWAP overlaps another button on small screens | Emulation check at two sizes; WP07 test |
| `title`/`settings` screenshot changes | Legend untouched; panel hidden in `settings`; visual project run |
| Requests during pause leak into play | Recorded only while gameplay is enabled; cleared by `clearAllInputs()` |

## Definition of Done

- [ ] T027–T031 done and marked done.
- [ ] Seven inputs produce requests during play only; `Q` marker removed, melee markers intact.
- [ ] No CSS edit; SWAP placement recorded at both sizes.
- [ ] Controls panel rows added; title legend unchanged; screenshots unchanged.
- [ ] `npm run check` green; owner playtest recorded or OPEN with steps.

## Reviewer Guidance

- `git diff <base> -- src/styles/ui.css index.html` empty.
- Read the per-device press-edge logic and the wheel accumulator.
- Confirm `Digit1`/`Digit2`/`KeyQ`/button 4/`data-a="switch"` map exactly as the contract table says.
- Flag the SWAP button as a styling change (C-001, SALT-004).

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T14:25:49Z – claude-strata – shell_pid=1578061 – T027/T028 verified in a real browser (vite preview build, autostart, wrapped input.endFrame to log each frame's queue): Digit1 -> ['rifle'], Digit2 -> ['pistol'], KeyQ -> ['toggle'], one line-mode event -> one 'toggle', Q held with repeat keydowns -> one 'toggle', pause then 1/Q/wheel -> nothing logged and nothing left after resume; on the title screen no request is recorded and the wheel event is not defaultPrevented (menus still scroll). Pixel mode: 30+30 px logged nothing until the 200 ms reset window, then three 30 px events produced two toggles (90 px / 50). Real arsenal: 2 -> P-12 Pistol, then Q -> toggle back; requests are consumed by the arsenal in the same frame they are logged.
- 2026-12-07T14:25:54Z – claude-strata – shell_pid=1578061 – T029 SWAP placement kept at the contract numbers (width/height 54px, right calc(96px + var(--sar)), bottom calc(196px + var(--sab))), measured in touch emulation against the live page. 1280x720: SWAP rect [1130,470]-[1184,524] vs FIRE [1174,572]-[1260,658], AIM [1100,626]-[1160,686], RLD [1118,540]-[1172,594], JUMP [1200,496]-[1260,556], pause [1226,12]-[1268,54]; USE hidden by default and, when shown, sits at right 186-254 px. 640x360: SWAP [490,110]-[544,164] vs FIRE [534,212]-[620,298], AIM [460,266]-[520,326], RLD [478,180]-[532,234], JUMP [560,136]-[620,196], pause [586,12]-[628,54]. No intersection at either size and every rect inside the viewport, so no offset change was needed. Screenshots: .conductor scratch 131/swap-1280x720.png and swap-640x360.png (not committed). Styling change flagged for review per C-001/SALT-004: the button reuses .t-btn only, inline style, no ui.css edit (git diff of src/styles/ui.css and index.html against the mission base is empty).
- 2026-12-07T14:25:57Z – claude-strata – shell_pid=1578061 – Owner playtest: OPEN (unattended run, no owner present). Steps for the owner, per quickstart.md 'Try every switch input': deploy, then try each of the seven inputs once and note whether the expected weapon drew on the first try: 1 (rifle, no-op if already drawn), 2 (pistol), Q (toggle), mouse wheel up one notch, mouse wheel down one notch, LB on a standard-mapping pad, SWAP on touch. Also check: switching on the title screen and while paused does nothing, the wheel still scrolls menus, and the SWAP button placement feels right and overlaps nothing. Two things to watch: (a) the contract's pixel rule is 50 px per notch, so a browser that reports more than 50 px for one physical notch (Chrome commonly reports 100-120 px in deltaMode 0) yields two toggles in one frame, which cancel out and look like no switch at all - if the wheel does nothing on the owner's mouse, that is the cause and the threshold is a contract change, not an implementation bug; (b) LB could not be exercised here because headless Chromium has no gamepad.
- 2026-12-07T14:26:36Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 131 (primary implement): implementation handed to review. WP06 is done and handed to review. **What landed** (commit `4e06c40`, branch `kitty/mission-weapon-switching-01M97YPA-lane-a`, tree clean): - `src/game/input/input.js` — `Digit1`/`Digit2` bound to `weapon1`/`weapon2`, `KeyQ: 'switch'` replaces the unused `'alt'` action and its "No effect today" marker (melee markers untouched), gamepad button 4 → `switch`, touch SWAP button (`.t-btn.t-swap`, `data-a="switch"`, inline style over `--sar`/`--sab`). `state.weaponRequests` (Array(8), allocated once) + `weaponRequestCount` fill on the **per-device** press edge only while gameplay is enabled, cleared by `endFrame()` and `clearAllInputs()`. Wheel listener on `window` with `{passive:false}`, `preven…
- 2026-12-07T14:30:43Z – claude – shell_pid=1578061 – Kitty Conductor run 132 (primary review): review: approved. I approved WP06, and `npm run check` passes in the lane worktree. There's one thing to check at playtest: the mouse wheel may not switch weapons in some browsers. **What I checked** - **Gate results:** the build and lint pass with 0 warnings. Vitest: 302 tests passed, 19 skipped. Playwright: all 10 tests passed, including the 4 screenshots, both replays and the stats check. - **Bindings:** they match `contracts/input-bindings.md` exactly: - `1` → rifle, `2` → pistol. - `Q` → toggle. The unused `'alt'` action and its "No effect today" comment are gone; the melee comments are untouched. - Gamepad LB (button 4) → toggle. - The touch SWAP button has `data-a="switch"`, uses the existing button s…

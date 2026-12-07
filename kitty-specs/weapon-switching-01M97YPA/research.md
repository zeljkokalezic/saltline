# Research: Second weapon and weapon switching

Phase 0 output for `/spec-kitty.plan`. Each entry: **Decision**, **Rationale**, **Alternatives considered**.
Source facts were read from the code at `feat/weapon-switching` @ `7691936` (2026-12-07).

## Owner decisions taken during planning

| Decision Moment | Question | Answer |
|---|---|---|
| DM-01M97Z4Y65683JHP7Z9ABQH305 | Retire or re-base the game-fidelity check (README "Retirement rule")? | **Re-base at the end**: keep the check; the last WP re-pins the reference to the post-mission game source. Every later gameplay mission must re-pin again. **Superseded by DM-01M98MQ5YWTQBWHP2FG5VVMYYE.** |
| DM-01M97Z8SVBGXVST777S1NF1QFW | How do WPs before the re-pin pass `npm run check`? | **Recorded gate exception (SALT-008)**: the first WP adds `identityEnforced` to `tests/fixtures/fidelity-gates.json`, set `false`; the real-source fidelity tests show as skipped with the reason; the last WP re-pins and sets it back to `true`. |
| DM-01M98MQ5YWTQBWHP2FG5VVMYYE | Replan WP09: re-pin or retire? (taken after WP08, supersedes DM-01M97Z4Y65683JHP7Z9ABQH305) | **Retire**: delete the real-source comparison in WP09; four Biome rules replace its bug checks; the binding-name gate is rewritten so it needs no reference; `game-fidelity.mjs` and its synthetic tests stay as the record. |
| DM-01M97ZBPRPAMN37PXCYV2Q1ZET | Engineering Alignment | **Confirmed as written** (summarised in plan.md "Engineering Alignment"). |

---

## R1 — Which tests the fidelity exception must cover

**Finding.** These tests run `checkGameFidelity()` over the **real** game source against the capture-derived
reference, so any deliberate gameplay change makes them fail:

| Test | File | Why it fails during the mission |
|---|---|---|
| identity case | `tests/unit/game-fidelity.test.js` ("the current game source equals the reference") | extra/missing statements; also hard-codes `functionsMatched === 360` and `modules === layout.modules.length + 1` |
| consistent rename of three bindings | same file | asserts `ok === true` on the real source |
| hand rewrites (`it.each(HAND_REWRITES)`) | same file | asserts `blocking === []` on the real source |
| mutations (`it.each(MUTATIONS)`) | same file | asserts the *first* blocking finding is the mutation's; the mission's own divergence comes first |
| binding-name gate | `tests/unit/binding-names.test.js` ("every binding of the game source is named or accepted") | new bindings have no reference partner; kept-names records may go stale |

Tests over synthetic sources (the `reference` / `keptNames` / `gates` seams, the normaliser, the generator
record, `derive-game-module.test.js`) are unaffected and keep running.

**Decision.** `identityEnforced` (new key, `tests/fixtures/fidelity-gates.json`) gates **all five real-source
groups above** — not only the two named in the Decision Moment — because the other three fail for the same
reason and the exception's intent is "the real-source comparison is paused until the re-pin". Each is
skipped with `it.skip('<name> (paused until the weapon-switching re-pin: identityEnforced=false, DM-01M97Z8SVBGXVST777S1NF1QFW)')`,
mirroring how `namesEnforced` is already handled. The CLI `npm run check:fidelity` stays runnable and is
expected to report findings until the re-pin; the README says so.

**Rationale.** DIRECTIVE_041: a test that fails on a correct, intended change is friction; a visible skip
with its reason is honest. SALT-008: the exception is owner-approved and recorded (DM above, WP and commit
message).

**Alternatives considered.** Skipping only the two named tests (the mutation/rename/hand-rewrite tests would
then fail, so `npm run check` could not pass); deleting tests (loses the checker's own coverage that the
re-pin needs).

## R2 — How to re-pin the reference to the post-mission source

> **Superseded by DM-01M98MQ5YWTQBWHP2FG5VVMYYE (2026-12-07): no re-pin.** The owner retired the real-source
> comparison instead: a reference re-derived from the source can only show that the source equals itself, and it
> would need re-pinning after every gameplay mission. The bug checks move to four Biome rules. See
> contracts/fidelity-repin.md Phase 2 (retirement). This section is kept as history.

**Facts.**
- The reference today is re-derived in memory from the capture (`c27501f:index.html`) by
  `scripts/derive-game-module.mjs` and pinned by SHA-256/bytes in `tests/fixtures/game-reference.json`.
- `referenceSide()` requires the generated shape: exactly the two `three` imports, then one zero-argument
  arrow IIFE whose body holds every statement. The source side may be many modules; the checker links them
  in evaluation order (`linkModuleGraph`) and compares "apart from module layout".
- Every external import in `src/game` is one of those two `three` imports. There are no aliased local
  imports (`import { a as b }`), no `export *`, no `export default`.
- The name report flags a binding as `unrenamed` when it keeps **the reference name** or is ≤2 characters
  and not on the conventional list. Kept-names records are keyed by **reference offset** (`ref`).

**Decision.** Re-pin by **joining** the post-mission modules into the reference shape, so the comparison
engine itself stays untouched:

1. A new script `scripts/repin-reference.mjs` reads every `src/game/**/*.js` at a given commit with
   `git show <commit>:<path>`. It links them with the checker's own evaluation-order linker, then emits one
   module: the two `three` imports, then `(() => { …every statement in evaluation order, local
   `import` declarations dropped, `export` keywords stripped… })();`. It **refuses** (exit 2) on a
   top-level name collision between modules, an unexpected import form, or a parse error.
2. `tests/fixtures/game-reference.json` gains a `kind` field: `"capture"` (today's behaviour, implied when
   absent) or `"joined-source"`, with `source_commit` = the mission's final gameplay commit (the commit
   *before* the re-pin commit, because a commit cannot contain its own hash), plus `sha256`, `bytes`,
   `statements`, `functions` and `modules`. `loadReference()` dispatches on `kind`; the hash still pins the
   reference, so a drifted reference stops the run (exit 2), as today.
3. The identity test reads `functionsMatched` and the module count from the fixture instead of the
   hard-coded `360` and `layout.json` (the restructure record no longer describes the module set once
   new modules exist).
4. **Name gate under a descriptive reference.** With a joined, already-readable reference, "kept the
   reference name" no longer means "unrenamed". For `kind: "joined-source"` the `unrenamed` rule becomes
   "≤2 characters and not on the conventional list" only; `kept-conventional` still requires a loop
   counter or a kept-names record. The re-pin script re-keys every kept-names record's `ref` to the new
   reference offset through the binding map (old reference binding → source binding → new reference
   binding) and refuses if a record cannot be mapped. New code written in this mission must use
   descriptive names (no new short names) so no new records are needed.
5. `identityEnforced` is set back to `true`; the README "Retirement rule" paragraph becomes a
   "Re-pin rule" with the exact command (`node scripts/repin-reference.mjs --commit <sha>`).

**Rationale.** The join keeps the 1,900-line checker's comparison logic, normaliser and mutation suite
valid without a multi-module reference refactor; the join is mechanical because the modules came from a
split of one module and still have unique top-level names. The re-pin becomes a repeatable command that
later gameplay missions run, which is what the owner chose.

**Alternatives considered.** Teaching `referenceSide()` to link a multi-module reference read from git (a
deeper refactor of every place that uses `referenceSide.module`); committing a frozen copy of the joined
reference (a second 700 KB copy in the repo, which the readable-game-modules mission ruled out).

**Risk.** The join must reproduce ES module evaluation order exactly; using the checker's own linker (not a
second implementation) and proving `checkGameFidelity()` is green immediately after the re-pin (identity,
rename, hand-rewrite and mutation tests all pass again) is the acceptance test for the re-pin.

## R3 — Keeping the seeded RNG streams unchanged (NFR-003)

**Facts.** `game.rng = createSeededRandom(seed)`. `rng.fork()` calls `random()` on the parent, so every fork
advances the shared stream. The rifle forks at creation (`shotRandom = game.rng.fork()`), and the enemies
are created **after** the weapon and draw from the same parent. The movement replay compares exactly.

**Decision.** The pistol never touches `game.rng`. It gets its own stream:
`createSeededRandom(((+(game.params.seed || 4207)) ^ 0x9e3779b9) >>> 0)` (constant documented in the
pistol module). The rifle keeps its fork at exactly the same point in boot order, so the arsenal creates
the rifle first, then the pistol.

**Rationale.** Any extra `fork()` or `rng()` call before enemy creation shifts every enemy's seeded state and
breaks the exact movement replay and the firing replay.

**Alternatives.** Forking lazily on the first pistol shot (still shifts the parent stream mid-run); sharing
the rifle's `shotRandom` (changes rifle spread sequences).

## R4 — `game.weapon` as a facade over two weapons

**Facts.** Consumers read `game.weapon` directly: `hud.js` (`ammo`, `reserve`, `magSize`, `name`, `state`,
`spread`), `player.js` (`ads`, `stub`), `game.js` (`reset`, `setVisible`), `saltline.js` (`update` via the
subsystem loop, `setWetness`, `setVisible` for `noweapon`), the frame driver snapshot (`ammo`, `reserve`,
`state`), and the weapon showcase (`show=weapon`), which builds the rifle directly.

**Decision.** `createWeaponArsenal(game)` returns one object installed as `game.weapon`. Its read fields are
getters that forward to the drawn weapon; `update`, `reset`, `setVisible`, `setWetness`, `snap` and
`muzzleWorld` are methods that apply the switch logic and then forward. It adds an `arsenal` read-only
view for tests (contracts/arsenal-api.md). The showcase keeps using `createWeaponViewmodel` directly
(out of scope; no pistol showcase pose is required).

**Rationale.** Zero changes to the HUD's, player's and loop's read paths; existing replays see the rifle's
values while the rifle is drawn (spec assumption); one place owns "which weapon is drawn".

**Alternatives.** Reassigning `game.weapon` on each switch (every consumer that caches the reference, and
`reset`, would have to know about both weapons); generalising the rifle into a parameterised factory (a
large edit of rifle code, high NFR-003 risk).

## R5 — Rifle changes kept to two hooks

**Decision.** `weapon-viewmodel.js` gains two methods on its API object and nothing else:
- `cancelReload()`: if a reload is in progress, clear it without moving rounds (rounds move only at the
  `magin` phase, so cancelling before `magin` loses nothing; after `magin` the transfer has already
  happened, so the counts are still correct), reset the support hand and magazine pose, emit
  `weapon:reload { phase: 'cancel' }`.
- `setFireBlocked(blocked)`: when true, `fireHeld` is treated as false (the same mechanism as the existing
  `debug.noFire`, but not a debug flag).

The rifle's tuning constants, maths, event payloads and update order are unchanged. Its `weapon:fire`
payload gains `weapon: 'rifle'` (an added key; existing listeners ignore it).

**Rationale.** FR-013/FR-014 need exactly these two capabilities; everything else is arsenal-level.

## R6 — Pistol fire model

**Decision.** Semi-automatic on the **rising edge** of `input.fire` (fire held this frame and not last
frame), with a minimum interval of `1/6 s` between shots (FR-005); a press inside the interval is
dropped, not queued. Damage `34` through `game.combat.playerShot(origin, dir, { damage: 34, range: 200 })`.
Magazine `12`, reserve `48`; reload uses the shared `reload` input; tactical reload `1.5 s`, empty reload
`1.9 s` (rounds move at a `magin` phase, like the rifle). Dry-fire with an empty magazine emits
`weapon:dry` and schedules the same auto-reload delay (`0.32 s`) as the rifle when reserve remains.
Spread and recoil use the rifle's pattern with pistol constants tuned at playtest (spec: not specified).
`weapon:fire` carries `weapon: 'pistol'`.

**Rationale.** Spec FR-003..FR-006; the reload timings are not in the spec and are tuning values; the owner's
playtest can change them (spec Assumptions).

## R7 — Switch timing and draw animation

**Decision.** Draw times are **0.45 s (pistol)** and **0.75 s (rifle)** of game time, leaving one frame of
margin under the spec's 0.5 s / 0.8 s (SC-002) at 60 fps. The switch-state module owns the timer; while a
draw is in progress the drawn weapon is updated with `setFireBlocked(true)`. A further switch request
during a draw retargets and **restarts** the timer from that input (spec edge case). Visually the outgoing
weapon is hidden on the switch frame and the incoming weapon's root is offset down and pitched, easing to
its hold pose over the draw time (quintic smoothstep, no allocation). Aim is released for the draw; if aim
is still held when the draw completes, the new weapon aims (it reads `input.ads` as today).

**Rationale.** Simple, readable, cheap; the precise animation is game feel and goes to the owner's playtest.

## R8 — Input: ordered weapon requests and the wheel

**Facts.** `input.pressed(action)` is a per-frame set: two presses of the same action in one frame collapse.
There is no wheel listener today. Gamepad button 4 (LB) has no action. `KeyQ` maps to `'alt'`, which
nothing reads. Synthetic mouse events have no effect in tests (no pointer lock).

**Decision.**
- New actions: `Digit1 → weapon1`, `Digit2 → weapon2`, `KeyQ → switch` (the "no effect today" comment
  removed), gamepad button `4 → switch`, touch button `data-a="switch"` (label SWAP).
- `input` gains `weaponRequests`: a preallocated array of up to 8 entries plus a count, filled in input order
  (`'rifle'`, `'pistol'`, `'toggle'`) by the key/pad/touch press edges and the wheel, cleared in
  `endFrame()`. Requests are recorded only while gameplay is enabled (FR-015), with the same rule as
  `pressed()`.
- Wheel: a `wheel` listener on `window` (`passive: false`, `preventDefault` only while gameplay is
  enabled), active with or without pointer lock (spec edge case). Line/page `deltaMode` counts as one notch
  per event; pixel mode accumulates `|deltaY|` and emits one `toggle` per 50 px, the accumulator resetting
  after 200 ms of no wheel input (so a trackpad flick is not a burst of switches).

**Rationale.** NFR-005 (no dropped inputs) and the "several notches" edge case need ordered requests, not a
set. The thresholds are tuning values checked in the owner's playtest.

## R9 — HUD, controls panel and README

**Facts.** The HUD already has a weapon-name label (`.h-wname`, from `weapon.name`) and rebuilds the
magazine pips when `magSize` changes. The Controls panel has keyboard and touch `<dl>` lists plus a
one-line gamepad note. The title-screen legend is part of the `title` screenshot.

**Decision.** No HUD code change is needed beyond the facade forwarding `name` and `magSize`; the pistol's
name is **"P-12 Pistol"** (working name; contains "pistol" for the spec's acceptance wording). The Controls
panel gets a "Switch weapon" row in both lists (`1` / `2`, `Q`, mouse wheel; SWAP) and "LB switch weapon"
in the gamepad note. The **title legend is not changed** (keeps the `title` screenshot unchanged,
NFR-003). The README controls table gets a "Switch weapon" row and the "`Q` does nothing" text is removed;
the "where things live" table and playtest checklist are updated (SALT-007).

## R10 — Touch SWAP button without touching `ui.css`

**Facts.** `tests/unit/fidelity.test.js` pins `src/styles/ui.css` and the built stylesheet byte for byte to
the capture, and expects exactly one local stylesheet in `dist/index.html`. Touch buttons share `.t-btn`
and are positioned by per-button classes in `ui.css`.

**Decision.** The SWAP button reuses `class="t-btn t-swap"` for its look and gets its **position from an
inline style** set in `input.js` using the existing safe-area tokens:
`width:54px;height:54px;right:calc(96px + var(--sar));bottom:calc(196px + var(--sab))`. That box sits above
RLD (top edge 180 px) and left of JUMP (left edge 80 px) and clear of FIRE, AIM, USE and pause. A Playwright
test in touch emulation checks that its rectangle intersects no other touch button and lies inside the
viewport at 1280×720 and 640×360.

**Rationale.** C-001/SALT-004 (no new idioms, reuse tokens) and the byte-pinned stylesheet both hold; no new
CSS file is added, so the "one local stylesheet" rule holds.

**Alternatives.** Editing `ui.css` (breaks the capture pin and would need a second owner-approved
exception); a second stylesheet (breaks the "one local stylesheet" test).

## R11 — Pistol model, hands and allocation budget (SALT-003, NFR-001/002)

**Decision.** `src/game/weapons/pistol-geometry.js` builds the pistol procedurally at load (slide, frame,
grip, magazine, sights), merged per material like the rifle, using `game.mats.get(...)` materials and the
rifle's surface patch so it matches the established look. Hands come from `buildGlovedHand` in a one-hand
grip plus support-hand pose. Everything is created once at load, parented under one hidden root; nothing
is created per frame or per switch; `dispose()` on the arsenal disposes the pistol's geometries and the
materials it created. Target budget: ≤ 25% of the rifle's triangle count and ≤ the rifle's mesh count
(logged at boot like the rifle's `[weapon]` line). Only the drawn weapon's root is visible, so draw calls
with the rifle drawn are unchanged (the `stats` check holds) and the pistol-drawn count is reported.

## R12 — Pistol shot sound

**Facts.** Audio is procedurally generated (`sound-generators.js`) and keyed by name (`rifle_shot` with 4
variants, `rifle_dry`, `reload_*`); `audio-engine.js` plays `rifle_shot` on every `weapon:fire`.

**Decision.** Add a `pistol_shot` generator (shorter, higher, sharper transient, no rifle tail) with the
same variant scheme; the `weapon:fire` handler picks `pistol_shot` when `payload.weapon === 'pistol'`,
else today's path unchanged. Generated at audio init like the others (no new assets, offline-safe).

## R13 — Test strategy (NFR-003, NFR-006, DIRECTIVE_041)

**Decision.**
- **Vitest, pure logic** (`tests/unit/weapon-switch-state.test.js`): direct selection, "same key is a no-op",
  toggle, last-request-wins with timer restart, draw-complete timing (pistol fire-ready at ≤ 0.5 s, rifle
  ≤ 0.8 s), fire blocked during draw, reload cancel requested on switch, auto-switch only when the rifle
  is fully empty **and** the pistol has rounds, no auto-switch otherwise, requests ignored when not
  playing, restart refill. Each test fails if its rule is broken (assertions on outcomes, no mocks of the
  module under test).
- **Playwright, real game** (`tests/e2e/weapons.spec.js`, a new `weapons` project in
  `playwright.config.js`, run by `npm run check`): uses the frame driver; fires with `Enter` (bound to
  fire; synthetic mouse has no effect without pointer lock). Covers pistol single-shot (hold fire 2 s → 1
  shot), five taps → five shots, ammo kept per weapon (spec US3 scenario 1), `1`/`2`/`Q`/wheel up/wheel
  down switching, auto-switch, restart refill, and switch ignored while paused. Reads state through
  `window.__G.weapon.arsenal`.
- **Driver**: `tests/e2e/support/driver.js` `input()` gains a `wheel` event type (dispatches a `WheelEvent`
  on the canvas with `deltaY`, `deltaMode`); the frame-driver snapshot is **not** changed, so the replay
  JSON files and their expectations stay byte-identical.
- **Touch**: one Playwright test in touch emulation for SWAP placement (R10) and that tapping SWAP draws the
  other weapon.
- **Unchanged**: the `movement` and `firing` replays, the four screenshots and the `stats` fixture are not
  refreshed (`npm run test:refresh` is never run in this mission). Any difference is a regression.
- Gamepad LB is covered by the owner's playtest (SC-001) and a unit test of the button map; headless
  Chromium has no gamepad.

## R14 — Performance evidence (SALT-003, NFR-001)

**Decision.** Two parts. (1) Automated, every WP: the `stats` project keeps its fixture with the rifle drawn
(proves no extra draw calls/triangles while the pistol is holstered), and the weapons spec records
`render.stats()` with the pistol drawn and logs it for the WP handoff note. (2) Owner-run: `npm run bench
-- --baseline <pre-mission dist>` with a `bench` variant that draws the pistol and switches every 2 s
(added as a URL option read by the existing bench mode, documented as developer-only). Unattended
conductor runs have no GPU; the bench is recorded as an owner action in the WP that adds the pistol model,
and the WP cannot close until the owner runs it or waives it (SALT-008).

## R15 — Supply chain (DIRECTIVE_051, SALT-006)

**Decision.** No dependency is added, upgraded or removed (C-002). `package.json` and the lockfile must not
change in any WP (one scripts-only exception: WP09 removes the `check:fidelity` script after the replan,
DM-01M98MQ5YWTQBWHP2FG5VVMYYE; the dependency sections and the lockfile stay unchanged); a reviewer checks `git diff --stat` for both. Node stays at the pinned `>=26`. Because no
dependency decision is made, no adversarial-squad pass is required for this plan; this is recorded here
rather than silently skipped.

---
affected_files: []
cycle_number: 1
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-07T03:52:39Z'
reviewer_agent: user
wp_id: WP15
---

# WP15 review, cycle 1: changes requested

The worklist is empty (`--unrenamed src/game/ui/` reports 0 unrenamed and 0 kept-conventional), the no-refresh
diff against e033610 is empty, and `biome lint src/game/ui/` is clean. The word-diff of menus.js shows only
identifier changes, the Melee marker comment, the shorthand collapse in setDebrief and formatter reflow. Restart
mission is still dispatched through `actions[action](event)` in the click handler.

Two names are wrong, though. The WP's objective and the contract's "Names" rule ("Descriptive") are not met for
them. Both fixes are single re-renames through `scripts/restructure/rename-bindings.mjs`.

**Issue 1 (menus.js): the game context parameter is named `presetName`.**
`export function createMenuScreens(presetName, actions)` at `src/game/ui/menus.js:62`. This parameter is the game
object. Its caller passes `game` (`src/game/core/game.js:54`, `createMenuScreens(game, {...})`), and the body reads
`presetName.input.sensitivity`, `presetName.audio.setVolume`, `presetName.player.setFov`, `presetName.params.shot`,
`presetName.render.setQuality`, `presetName.quality` and `presetName.events.emit`. The name looks like a slip from
the `qualityPresetNames.map((presetName) => ...)` callback a few lines below, and that callback now shadows it.
Fix: rename the parameter to `game`, as `createHud(game)` in hud.js and the caller already do. Keep the inner map
callback's `presetName`; once the outer name is `game`, it no longer shadows anything.

**Issue 2 (hud.js): `arcAngleDegrees` holds radians.**
`src/game/ui/hud.js:565-566`:
```js
let arcAngleDegrees = Math.atan2(...) + player.yaw,
  arcAngle = Math.round((arcAngleDegrees * 180) / Math.PI);
```
`Math.atan2(...) + player.yaw` is in radians, and the next line converts it to degrees, so the two names have the
wrong units. Fix: for example, `arcAngleRadians` for the first and `arcAngleDegrees` for the rounded value. The
rounded value feeds `rotate(${...}deg)` and `damageArc.rot`.

After the renames, re-run `--unrenamed src/game/ui/`, `npm run check:fidelity`, `npm run lint` and `npm run check`,
and commit per file as before.

Non-blocking follow-up (optional): `radio(text, seconds)` in hud.js still builds `{ text: text, secs: seconds }`.
The same biome safe fix that was used in menus.js's setDebrief would collapse `text: text` to shorthand.

Anti-pattern checklist: dead code N/A (no new functions or modules, renames only); synthetic-fixture test N/A;
silent empty return N/A (the `catch {}` blocks are unchanged from before); FR coverage covered by the fidelity check and
the screenshot gates; frozen surface PASS (the no-refresh diff is empty); locked decision PASS (no strings, ids,
classes, property names or exports changed); shared-file ownership PASS (only src/game/ui/** changed, which
WP15 owns); production fragility N/A (no new `raise`/`throw`).

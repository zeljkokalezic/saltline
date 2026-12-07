# Contract: `game.weapon` (the arsenal facade)

`createWeaponArsenal(game)` (`src/game/weapons/weapon-arsenal.js`) is loaded by `saltline.js` in place of
`createWeaponViewmodel(game)` under the same subsystem key `weapon` and boot label. It creates the rifle
(`createWeaponViewmodel`, unchanged call, **first** — research R3) and then the pistol
(`createPistolViewmodel`). If the arsenal factory throws, the existing `stubSubsystems.weapon()` fallback
applies as today.

## Fields consumers read (forwarded to the drawn weapon)

| Member | Reader today | Behaviour |
|---|---|---|
| `name`, `ammo`, `reserve`, `magSize`, `state`, `ads`, `spread`, `damage`, `rpm`, `info`, `root` | HUD, player, frame-driver snapshot, bench | getter → drawn weapon's value. With the rifle drawn every value is identical to today's `game.weapon` value. |
| `debug` | showcase/dev tools | the rifle's `debug` object (unchanged) |
| `stub` | player | `undefined` (as today for the real weapon) |

`state` additionally reports `'switching'` while a draw is in progress (the HUD shows no reload cue for it).

## Methods

| Method | Behaviour |
|---|---|
| `update(dt)` | Read `game.input.weaponRequests`, step SwitchState (data-model.md), apply switch effects, then call the drawn weapon's `update(dt)` with fire blocked during a draw. Not called while title/paused (existing loop rule). |
| `reset()` | Reset both weapons' ammo/state (`rifle.reset()`, `pistol.reset()`), SwitchState → rifle drawn, pistol root hidden, rifle root shown, both fire-unblocked. Called by `game.js` `resetRun()` (FR-017). |
| `setVisible(v)` | Shows/hides the drawn weapon's root; the holstered root stays hidden. |
| `setWetness(w)` | Forwarded to both weapons. |
| `snap()`, `muzzleWorld(target)`, `reloadNow()`, `addAmmo(n)` | Forwarded to the drawn weapon. |
| `select(kind)`, `toggle()` | Programmatic switch requests (same rules as input requests); for tests and dev tools. |
| `dispose()` | Disposes geometries/materials created by the pistol module (NFR-002). |

## Test hook: `game.weapon.arsenal` (read-only snapshot getter)

```js
{
  drawn: 'rifle' | 'pistol',
  drawing: boolean,
  drawRemaining: number,      // seconds
  rifle:  { ammo, reserve, state },
  pistol: { ammo, reserve, state },
}
```

Returns a fresh plain object when read (tests only; nothing in the game loop reads it, so it adds no
per-frame allocation).

## Rifle additions (`weapon-viewmodel.js`)

| Member | Behaviour |
|---|---|
| `cancelReload()` | No-op without a reload. Otherwise clears the reload, rounds untouched, restores the support-hand and magazine rest pose, emits `weapon:reload { phase: 'cancel', weapon: 'rifle' }`. Returns whether a reload was cancelled. |
| `setFireBlocked(b)` | While `true`, the trigger reads as released (no shot, no dry click, no auto-reload trigger). |

Nothing else in the rifle module changes behaviour. With the rifle drawn and no switch input, every value
the replays, screenshots and stats read is unchanged (NFR-003).

## Pistol module (`pistol-viewmodel.js`) API

Same shape as the rifle API (`name`, `ammo`, `magSize`, `reserve`, `state`, `ads`, `spread`, `damage`,
`rpm`, `root`, `info`, `update`, `reset`, `setVisible`, `setWetness`, `snap`, `muzzleWorld`, `reloadNow`,
`addAmmo`, `cancelReload`, `setFireBlocked`, `dispose`), with semi-automatic fire (research R6) and its own
seeded RNG (research R3).

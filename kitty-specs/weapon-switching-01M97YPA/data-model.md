# Data Model: Second weapon and weapon switching

All state is in-memory game state (no storage, no network). Names below are the code-level names the
implementation uses; the spec's canonical terms are in brackets.

## WeaponDefinition (value object, constant per weapon kind)

| Field | Rifle (existing, unchanged) | Pistol (new) | Rule |
|---|---|---|---|
| `kind` | `'rifle'` | `'pistol'` | the only two kinds (C-004) |
| `name` (HUD label) | `'PAC-9 Longshore'` | `'P-12 Pistol'` | shown by the HUD (FR-018) |
| `fireMode` | `'auto'` (720 rpm) | `'semi'`, min interval 1/6 s | FR-003, FR-005 |
| `damage` | 26 | 34 | pistol > rifle; tunable 32–36 (spec Assumptions) |
| `range` | 300 | 200 | tuning |
| `magazineCapacity` | 30 | 12 | FR-006 |
| `startingReserve` | 150 | 48 | FR-006, FR-017 |
| `drawSeconds` | 0.75 | 0.45 | ≤ 0.8 / ≤ 0.5 (FR-013, SC-002) |
| `tacticalReloadSeconds` / `emptyReloadSeconds` | 2.1 / 2.72 | 1.5 / 1.9 | tuning (research R6) |
| `shotSound` | `rifle_shot` | `pistol_shot` | FR-019 |

## WeaponAmmo [magazine / reserve] — one per weapon, owned by that weapon's module

| Field | Type | Invariant |
|---|---|---|
| `ammo` | integer | `0 ≤ ammo ≤ magazineCapacity` |
| `reserve` | integer | `reserve ≥ 0` |

- Changes only by: a shot (`ammo − 1`), a reload's `magin` phase (move `min(capacity − ammo, reserve)` from
  reserve to ammo), and `reset()` (back to `capacity` / `startingReserve`).
- **Switching never changes any WeaponAmmo** (FR-007, SC-003). A cancelled reload moves no rounds (FR-014).
- `fullyEmpty ⇔ ammo === 0 && reserve === 0` [fully empty].

## SwitchState [drawn weapon] — owned by `weapon-switch-state.js` (pure, no three.js)

| Field | Type | Meaning |
|---|---|---|
| `drawn` | `'rifle' \| 'pistol'` | the weapon in the player's hands (or being drawn) |
| `drawRemaining` | seconds, `≥ 0` | `> 0` ⇔ a draw is in progress |
| `prevFireHeld` | boolean | for the trigger-pull edge used by the auto-switch |

Derived: `drawing ⇔ drawRemaining > 0`; `fireBlocked ⇔ drawing`.

### Transitions (one `step(state, frame)` call per gameplay frame)

Input to a step: `dt`, `playing` (game state is `playing`), the ordered `requests` of this frame, `fireHeld`,
and both weapons' `fullyEmpty`/`hasRounds` flags.

```mermaid
stateDiagram-v2
    [*] --> Ready_Rifle: reset (run start / restart)
    Ready_Rifle --> Drawing_Pistol: request pistol / toggle\nor trigger pull with rifle fully empty and pistol has rounds
    Drawing_Pistol --> Ready_Pistol: drawRemaining reaches 0 (0.45 s)
    Ready_Pistol --> Drawing_Rifle: request rifle / toggle
    Drawing_Rifle --> Ready_Rifle: drawRemaining reaches 0 (0.75 s)
    Drawing_Pistol --> Drawing_Rifle: request rifle / toggle (timer restarts)
    Drawing_Rifle --> Drawing_Pistol: request pistol / toggle (timer restarts)
    Drawing_Pistol --> Drawing_Pistol: request pistol (no-op)
    Drawing_Rifle --> Drawing_Rifle: request rifle (no-op)
```

Rules:
1. If `!playing`: requests are ignored, nothing changes (FR-015). (Input already drops them; the state
   module enforces it again.)
2. Requests are applied in order. `request(kind)` with `kind === drawn` is a no-op, including during a
   draw (FR-009, US2 scenario 3). `toggle` targets the other weapon. Every effective change sets
   `drawn` to the target, sets `drawRemaining = drawSeconds[target]` (restart), and emits a `switch`
   effect `{ from, to }`.
3. Auto-switch (FR-016): only when no request changed the weapon this frame, `drawn === 'rifle'`, not
   drawing, `fireHeld && !prevFireHeld`, rifle `fullyEmpty`, and pistol not `fullyEmpty`. Then it behaves
   exactly like `request('pistol')` (same draw time). No other case auto-switches.
4. `drawRemaining = max(0, drawRemaining − dt)` after the requests; the frame on which it reaches 0 is the
   first frame the weapon may fire.
5. `reset()` → `drawn = 'rifle'`, `drawRemaining = 0`, `prevFireHeld = false` (FR-017); the arsenal also
   resets both weapons' ammo.

### Effects the arsenal applies for a `switch { from, to }`

- `from` weapon: `cancelReload()` (rounds kept), `setFireBlocked(true)`, root hidden.
- `to` weapon: root shown, draw pose eased in over `drawSeconds`, `setFireBlocked(true)` until the draw
  completes, then `false`.
- Emit `weapon:switch { from, to, auto }` on `game.events`.
- Only the drawn weapon's `update(dt)` runs each frame; the holstered weapon is frozen (its ammo and reload
  state cannot change while holstered).

## WeaponRequest (input → arsenal, per frame)

| Field | Type | Values |
|---|---|---|
| `weaponRequests[i]` | string | `'rifle'` (key `1`), `'pistol'` (key `2`), `'toggle'` (`Q`, wheel notch, LB, SWAP) |
| `weaponRequestCount` | integer 0–8 | entries valid this frame; extra inputs beyond 8 in one frame are dropped (not reachable by a human at 60 fps) |

Recorded only while gameplay input is enabled; cleared in `input.endFrame()`. The array is allocated once.

## Events (on `game.events`)

| Event | Payload | Change |
|---|---|---|
| `weapon:fire` | existing fields + `weapon: 'rifle' \| 'pistol'` | key added |
| `weapon:dry` | existing (`{}`) + `weapon` | key added |
| `weapon:reload` | existing phases + new `phase: 'cancel'`; + `weapon` | phase and key added |
| `weapon:switch` | `{ from, to, auto }` | new |

Existing listeners (audio, enemy hearing in `create-enemies.js`) keep working: they ignore unknown keys
and the audio switch is the only consumer of `weapon`.

# Data Model: Behaviour safety net for Saltline

## ReplayFile (`tests/replays/<name>.json`)

| Field | Type | Notes |
|---|---|---|
| `name` | string | `movement` or `firing` |
| `description` | string | What the replay exercises |
| `url` | object | URL settings, e.g. `{ "seed": 4207, "shot": 1, "noaudio": 1, "autostart": 1, "dt": 0.016666666666666666 }` |
| `frames` | integer | Total frames to step (after the first 2 boot frames) |
| `inputs` | InputEvent[] | Sorted by `frame`; applied before stepping that frame |
| `expect` | Expectation | What the end state must match |

### InputEvent

| Field | Type | Notes |
|---|---|---|
| `frame` | integer ≥ 0 | Applied before this frame is stepped |
| `type` | `"keydown"` \| `"keyup"` \| `"mousedown"` \| `"mouseup"` \| `"mousemove"` | |
| `code` | string | Keyboard `code` (e.g. `KeyW`), for key events |
| `button` | integer | Mouse button, for mouse button events |
| `dx`, `dy` | number | Mouse movement, for `mousemove` |

Invariants: frames non-decreasing; every `keydown` has a later `keyup` for the same code before the end (no stuck keys); the movement replay contains no fire (`Enter`; `mousedown` has no effect, see note).

> **Mouse events have no effect under the frame driver** (added by three-from-npm-01M937BE, FR-014; DRIFT-1).
> The driver dispatches them, but the game reads the mouse only under pointer lock, and a click's lock
> request falls back to drag mode after a 1200 ms real-time timeout, which frame stepping cannot reproduce.
> Write replays with keyboard input only: `ArrowLeft`/`ArrowRight` or `J`/`L` turn, `ArrowUp`/`ArrowDown` or
> `I`/`K` look, `Enter` fires. See README "Replays".

### Expectation

| Field | Type | Notes |
|---|---|---|
| `mode` | `"exact"` \| `"tolerance"` | `exact` for `movement` (C-003) |
| `values` | object | Dotted paths into StateSnapshot → expected value |
| `tolerances` | object | (tolerance mode) path → `{ "abs": n }` or `{ "min": a, "max": b }` |
| `recordedWith` | object | Chromium revision, Playwright version, date (provenance; not compared) |

## StateSnapshot (read from `window.__G` after the last frame)

| Path | Source |
|---|---|
| `time.frame`, `time.t` | `__G.time` |
| `game.state` | `__G.game.state` |
| `run.cut`, `run.allCut`, `run.retries`, `run.relays[i].cut`* | `__G.game.run` |
| `player.pos.{x,y,z}`, `player.vel.{x,y,z}`, `player.yaw`, `player.pitch`, `player.health`, `player.alive`, `player.onGround`, `player.crouching`, `player.sprinting` | `__G.player` |
| `enemies.alive`, `enemies.totalHp`, `enemies.list[i].{alive,hp,mode}` | `__G.enemies` |
| `weapon.ammo`, `weapon.reserve`, `weapon.state` | `__G.weapon` |
| `errors` | `window.__errors.length`, page errors, console errors |

\* Exact relay field names are confirmed during implementation from `game.run.relays` items. Numbers rounded to 1e-6.

Invariant: `errors` must be 0 in every replay regardless of mode.

## Scene (screenshot)

| Field | Type | Notes |
|---|---|---|
| `name` | string | `title`, `in-game`, `pause`, `settings` |
| `url` | object | As ReplayFile; `title` omits `autostart` |
| `stepsBefore` | integer | Frames stepped with drawing off before the captured frame |
| `actions` | InputEvent[] \| DOM actions | e.g. press `Escape` for pause, click Settings |
| `reference` | path | `tests/visual/__screenshots__/<name>.png` |

## Mismatch (compare result)

| Field | Type |
|---|---|
| `path` | string |
| `expected` | any |
| `actual` | any |
| `rule` | `"exact"` \| `"abs"` \| `"range"` \| `"missing"` |

A replay passes iff the mismatch list is empty and `errors` is 0.

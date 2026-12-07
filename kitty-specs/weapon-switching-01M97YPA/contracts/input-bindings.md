# Contract: weapon-switch input

## Bindings (FR-009..FR-012, C-005)

| Device | Input | Request | Notes |
|---|---|---|---|
| Keyboard | `Digit1` | `rifle` | no-op if the rifle is already drawn |
| Keyboard | `Digit2` | `pistol` | no-op if the pistol is already drawn |
| Keyboard | `KeyQ` | `toggle` | replaces the unused `'alt'` action; its "No effect today" comment is removed |
| Mouse | wheel, one notch up or down | `toggle` | works with and without pointer lock (drag fallback) |
| Gamepad (standard mapping) | button 4 (LB) | `toggle` | non-standard pads stay ignored, as today |
| Touch | SWAP button (`.t-btn.t-swap`, `data-a="switch"`, `aria-label="Switch weapon"`) | `toggle` | tap = one request; no held state |

Every other binding keeps its action. Melee bindings and their markers are untouched.

## `input` additions

```js
input.weaponRequests      // Array(8), allocated once; entries 'rifle' | 'pistol' | 'toggle'
input.weaponRequestCount  // number of valid entries this frame
```

- A request is appended on the **press edge** of a key, pad button or touch button (key auto-repeat
  ignored, as today), and per wheel notch (below).
- Appended only while gameplay input is enabled (`setGameplay(true)`); title, menus and pause record
  nothing (FR-015).
- Cleared by `endFrame()` together with `pressed` actions.
- At most 8 per frame; further requests in the same frame are dropped.

## Wheel notch rule

- Listener: `window` `wheel`, `{ passive: false }`; `preventDefault()` only while gameplay is enabled.
- `deltaMode` 1 (lines) or 2 (pages): each event with `deltaY ≠ 0` is one notch.
- `deltaMode` 0 (pixels): accumulate `|deltaY|`; each full 50 px is one notch; the accumulator resets
  after 200 ms without wheel events.
- Direction does not matter: every notch toggles.

## Touch SWAP placement

Inline style (no `ui.css` change, research R10):
`width:54px;height:54px;right:calc(96px + var(--sar));bottom:calc(196px + var(--sab))`.
Its bounding box must not intersect FIRE, AIM, RLD, JUMP, USE (when shown) or pause, and must lie inside
the viewport, at 1280×720 and 640×360 (checked by Playwright in touch emulation).

## Documentation (FR-020)

- Controls panel (`menus.js`): keyboard list row "Switch weapon — `1` / `2`, `Q` or mouse wheel"; touch list
  row "Switch weapon — SWAP"; gamepad note gains "LB switch weapon".
- README controls table: new row "Switch weapon | `1` / `2`, `Q`, mouse wheel | SWAP | LB"; the `Q` "does
  nothing" notes are removed; the title-screen legend is not changed.

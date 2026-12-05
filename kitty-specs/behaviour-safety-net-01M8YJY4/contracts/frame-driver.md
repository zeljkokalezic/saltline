# Contract: frame driver

Test-side only. The game file is not edited (C-001, C-002).

## Page side (`tests/e2e/support/frame-driver.js`, installed with `page.addInitScript`)

1. Defines an accessor for `window.__G`. When the game assigns it, the driver
   wraps `renderer.setAnimationLoop` — directly if `renderer` is present,
   otherwise through an accessor for the `renderer` property (research R3).
2. The wrapped `setAnimationLoop(cb)` stores `cb` and does **not** start a
   loop. `window.__driver.ready` becomes true.
3. `window.__driver.step(n, { render })` calls `cb` `n` times synchronously.
   With `render: false`, `__G.render.frame` is temporarily replaced by a no-op
   and restored afterwards. Default `render: false`.
4. `window.__driver.snapshot()` returns the StateSnapshot (data-model.md),
   numbers rounded to 1e-6.

Guarantees:
- The first frame stepped is frame 1; no frame runs before the test steps it.
- Given the same URL settings and the same frame-keyed inputs, two runs reach
  identical StateSnapshots (movement replay) — verified 10/10 (NFR-002).
- Never installed on boot-check pages (boot rule 8 observes the real loop).

## Node side (`tests/e2e/support/driver.js`)

| Function | Contract |
|---|---|
| `openGame(page, url, { autostart })` | Blocks fonts, installs the page side, navigates, waits for `__driver.ready` (≤ 60 s), steps 2 frames with drawing on so `__ready` is true; fails with the reason if `__fatal` is set |
| `step(page, n, { render })` | Steps `n` frames |
| `play(page, replayFile)` | Applies `inputs` at their frames (events sent between steps), steps to `frames`, returns the snapshot |
| `input(page, event)` | Dispatches one InputEvent on `window` and `document` (keys) or the canvas (mouse). Mouse events are dispatched but have **no effect** in the game under frame stepping (see note below). |
| `errors(page)` | Collected page errors, console errors and `window.__errors` |

> **Mouse events have no effect under the frame driver** (added by three-from-npm-01M937BE, FR-014; DRIFT-1).
> `input(page, event)` dispatches mouse events on the canvas, but the game reads the mouse only under pointer
> lock, and a click's lock request falls back to drag mode after a 1200 ms real-time timeout, which frame
> stepping cannot reproduce. Write replays with keyboard input only: `ArrowLeft`/`ArrowRight` or `J`/`L` turn,
> `ArrowUp`/`ArrowDown` or `I`/`K` look, `Enter` fires. See README "Replays".

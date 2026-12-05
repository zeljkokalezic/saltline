# Contract: screenshot scenes

| Scene | How it is reached | Captured |
|---|---|---|
| `title` | URL without `autostart` or `shot`, with `q=test&dynres=0`; step to a fixed frame | title screen with menu |
| `in-game` | `autostart`; step to a fixed frame | HUD + world view |
| `pause` | from in-game, `Escape` (or `P`), step 1 | pause menu over the world |
| `settings` | from pause, open Settings, step 1 | settings panel |

Rules:
- 1280×720, DPR 1, SwiftShader, fonts blocked, `?seed=4207&shot=1&noaudio=1&dt=1/60`.
  Exception: `title` drops `shot=1`, because the game shows the title menu only when
  neither `shot` nor `autostart` is set; it sets `q=test&dynres=0` instead, the same
  quality preset and fixed resolution that `shot=1` applies.
- Frames before the captured one run with drawing off; the captured frame is drawn.
- Compared with `toHaveScreenshot` against `tests/visual/__screenshots__/<scene>.png`, `animations: 'disabled'`.
- Tolerance (`maxDiffPixelRatio`, `threshold`) is set from the worst difference across 10 identical runs of an unchanged build, plus a small margin; target ≤ 0.5 % of pixels. The chosen values and the measured noise are recorded in the README.
- A scene whose identical runs differ beyond that target is removed and documented (spec edge case), never given a looser tolerance.
- Any mask over a region (e.g. a time-based HUD element) is listed in the README with its reason.
- On failure Playwright writes actual, expected and diff images to `test-results/`.
- References are created or changed only by `npm run test:refresh`; total ≤ 5 MB (NFR-008).

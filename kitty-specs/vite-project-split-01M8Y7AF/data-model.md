# Data Model: Split Saltline into a Vite project

No persistent data is introduced. These are the observable structures the
tooling reads or produces.

## GameHooks (read-only, exposed by the unchanged game script)

| Field | Type | Meaning |
|---|---|---|
| `window.__frames` | number | Rendered frame count, +1 per frame |
| `window.__ready` | boolean | `true` once frame 2 has rendered |
| `window.__fatal` | string \| null | Fatal boot/runtime error message |
| `window.__errors` | string[] | Non-fatal errors the game captured |
| `document.querySelector('.menu').dataset.screen` | string | Current menu screen; `none` = in play |
| `pre#bench` text | string | Bench overlay (bench mode only); see contracts/bench-compare.md |

## CaptureHashes (`tests/fixtures/capture-hashes.json`)

```json
{
  "source_commit": "c27501f",
  "css":    { "sha256": "<hex>", "bytes": 0 },
  "script": { "sha256": "<hex>", "bytes": 0 }
}
```

Invariant: generated once by `scripts/extract-capture.mjs` from
`git show c27501f:index.html`; never hand-edited.

## BootVerdict (returned by `checkBoot(page)` in `tests/e2e/boot-check.js`)

| Field | Type | Meaning |
|---|---|---|
| `pass` | boolean | All rules in contracts/boot-check.md hold |
| `reasons` | string[] | Each failed rule, human-readable |
| `consoleErrors` | string[] | Console `error` messages (font-block noise excluded) |
| `pageErrors` | string[] | Uncaught exceptions |
| `fatal` | string \| null | `window.__fatal` at the end |
| `gameErrors` | string[] | `window.__errors` at the end |
| `framesAdvanced` | number | Frames rendered during the 15 s observation window (rule 8: must be ≥ 10) |
| `lateFramesAdvanced` | number | Frames rendered in the second half of the observation window (rule 8: must be ≥ 1) |
| `screen` | string \| null | `.menu` `data-screen` at the end |

## BenchRun / BenchReport (`scripts/bench-compare.mjs`)

| Field | Type | Meaning |
|---|---|---|
| `target` | `capture` \| `build` | Which page |
| `run` | 1..3 | Run index |
| `readyMs` | number | Navigation start to `__ready === true` |
| `medianFrameMs` | number | Median from `pre#bench` after ≥ 35 s |
| `avgFrameMs`, `p99FrameMs` | number | From the overlay |
| `gpu`, `buffer`, `quality`, `dpr` | string | From the overlay; must match between targets |

Report: per-target median of `medianFrameMs` and `readyMs`; deltas in %;
verdict PASS if frame delta ≤ +5% and ready delta ≤ +10%.

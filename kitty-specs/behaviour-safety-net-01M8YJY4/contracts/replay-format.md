# Contract: replays

Files: `tests/replays/movement.json`, `tests/replays/firing.json` (schema in
data-model.md).

| Replay | Exercises | Mode | Must not contain |
|---|---|---|---|
| `movement` | idle, walk W/A/S/D, sprint, jump, crouch, turn with mouse, walk to the nearest relay and hold E until it is cut | `exact` (all listed values equal after rounding to 1e-6) | firing (mouse button 0, `Enter`), anything reaching unseeded randomness (research R7) |
| `firing` | aim and fire at enemies until at least one is hit, reload | `tolerance` (counts and ranges, e.g. enemies alive within ±1, player health within a range, ammo used > 0) | — |

Comparison (`tests/e2e/support/compare.js`):
- Returns a list of Mismatch `{path, expected, actual, rule}`; empty list = pass.
- `errors` must be 0 in every mode; a missing path is a mismatch (`rule: "missing"`).
- Failure message lists every mismatch, one per line: `path: expected X, got Y (rule)`.

Refresh (`npm run test:refresh` only): runs each replay, rewrites
`expect.values` (and keeps tolerance widths), updates `recordedWith`, prints a
diff of old → new values. Normal runs never write these files.

Determinism evidence (NFR-002): 10 consecutive runs of an unchanged build
pass; ≥ 3 of them while the machine runs other load (e.g. a parallel build).

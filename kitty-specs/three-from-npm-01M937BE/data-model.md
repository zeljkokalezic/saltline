# Data Model: three.js from npm

There is no runtime data model change: game state, settings keys and URL settings are untouched (C-001).
This file models the **artifacts** the mission produces, and the invariants that tie them to the capture.

## Entities

### Capture

- **Source**: `git show c27501f:index.html`, read with `scripts/extract-capture.mjs` (`readCapture`, `extractParts`).
- **Parts**: the stylesheet (→ `src/styles/ui.css`, unchanged) and the **captured game script**. Their hashes
  are in `tests/fixtures/capture-hashes.json`, which stays unchanged and still describes the capture.
- **Invariant**: the capture is never edited. Everything game-related is derived from it.

### Captured game script (input)

- **Shape**: `(()=>{ S0 … S875 })();` (R1).
- **Regions**:
  | Region | Statements | Fate |
  |---|---|---|
  | esbuild helpers `_M`, `br` | 0–1 | kept |
  | three.js namespace `lt` + getters | 2–3 | removed (replaced by `import * as THREE`) |
  | three.js r180 core | 4–331 | removed |
  | game code | 332–337, 340–875 | kept, with three.js references renamed |
  | inlined add-on `sa` (mergeGeometries), `Ly` (mergeAttributes) | 338–339 | removed (replaced by a named import) |
- Statement indices are descriptive. The generator identifies regions structurally (contracts/game-module.md).

### Rename table (derived, not hand-written)

- **Rows**: `{ minified, exportName, count }`, one per three.js binding the game code references. There are 89
  rows today, plus `lt` → `THREE` (18 namespace reads and 2 `{THREE:lt}` property values) and
  `sa` → `mergeGeometries`.
- **Derivation**: from the `br(lt,{ Name: () => minified, … })` getter table in the capture itself.
- **Invariants**:
  - every referenced three.js binding has a row; otherwise the generator fails (stop-and-ask, FR-011);
  - no row is written to by game code;
  - renamed references keep their position, so the only byte changes are identifier text at those
    positions.

### Generated game module (output)

- **Path**: `src/game/saltline.js` (committed, generated, never hand-edited).
- **Layout** (exact, byte-deterministic):
  1. A header comment saying the file is generated, naming the generator command and the capture commit, and
     warning not to edit it.
  2. `import * as THREE from 'three';`
  3. `import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';`
  4. The captured IIFE text with the removed regions spliced out, including the statement separators they
     owned, and the references renamed.
- **Invariants**:
  - regenerating from the capture gives identical bytes (fidelity test);
  - no identifier from the removed regions remains referenced;
  - it contains no three.js library code: no `REVISION`, no `WebGLRenderer` class body;
  - it parses as an ES module with 0 errors.

### Render-stats baseline

- **Path**: `tests/fixtures/render-stats.json`.
- **Fields**: `{ scene, url, frame, recordedFrom: { commit, build: "pre-swap" }, calls, tris }`, for the fixed in-game
  test scene (seed 4207, `q=test`, the same settings as the visual in-game scene).
- **Lifecycle**: recorded once from the pre-swap build (IC-01) and compared after the swap. Re-recording
  follows the refresh protocol, like any other reference.

### Refresh record

- **Where**: the WP Activity Log entry plus a dedicated commit.
- **Fields**: what was refreshed (screenshots, firing replay or stats), the failing run and its artifacts
  (actual, reference and diff images or values), the inspector's findings, the owner's sign-off quoted
  verbatim with date, and the refresh commit hash.
- **Invariant**: the movement replay expectation (`tests/replays/movement.json`) is never in a refresh in this
  mission (FR-008).

## State flow of a swap attempt

```mermaid
stateDiagram-v2
  [*] --> Baseline: npm ci + npm run check on main (green, recorded)
  Baseline --> Swapped: generator + deps + wiring committed (no reference changes)
  Swapped --> Verified: full check green unrefreshed, 10x stability, stats equal
  Swapped --> Difference: any check fails
  Difference --> StopAndAsk: report to owner with artifacts
  StopAndAsk --> Swapped: owner decides a fix (new commit)
  StopAndAsk --> Refreshed: owner signs off a reviewed refresh (own commit; never movement replay)
  Refreshed --> Verified
  Verified --> Done: bench recorded + owner playtest (or waiver)
  Done --> [*]
```

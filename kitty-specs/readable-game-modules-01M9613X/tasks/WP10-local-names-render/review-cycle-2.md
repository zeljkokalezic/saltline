---
affected_files: []
cycle_number: 2
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-07T00:44:46Z'
reviewer_agent: user
wp_id: WP10
---

# WP10 review, cycle 2: changes requested (one leftover)

Reviewed HEAD fffbca6 on lane-a.

## Cycle 1 issues: status

- **Issue 1 (shadowed browser globals): fixed except for one binding (see below).** `fitShadowCamera` now uses
  `minX/maxX/minY/maxY`. `getSunShade` uses `rayOrigin`. The three `game.events.on` arrows use
  `impact`/`step`/`landing`. `createSignageDecal`, `getDecal`, `getMaterial`, `prewarm`, `tileOf`, both
  showcase `forEach` callbacks and `makePassMaterial` no longer use `name`.
- **Issue 2 (`forEachShadowCorner`): fixed.** It is now `(boxMin, boxMax, visitCorner)`. The ternary
  `cornerIndex & 1 ? boxMax.x : boxMin.x` does the same thing as before: bit set reads the second argument,
  which is `areaMax`/`otherMax` at the call sites.
- **Issue 3 (T051 markers): fixed.** The five false-positive markers (`postState`, `mesh`, the decal buffer
  aliases, `normalData`, `colorArray`) are gone. `blueWall` keeps its marker. `upDirection` and `impactTimer`
  now carry the standard "No effect today" marker, and I confirmed that `impactTimer` is only `+=`'d (line
  2076) and `upDirection` is never read.

## Issue 1 (remaining): `name` arrow parameter at materials.js:1901

```js
materialNames = onlyFilter ? onlyFilter.filter((name) => name !== 'decals') : mats.names,
```

WP10 added this binding (it was `(g) => g !== 'decals'` before). Cycle 1 listed this line ("1901") among the
arrow parameters to rename. The rework commit message says no global-shadowing bindings remain, but this
one does. Rename it, for example to `sampleName` (the entries are material-showcase sample names from the
`only` URL setting), using `scripts/restructure/rename-bindings.mjs`.

To check, the following should print nothing for `src/game/render/` except GLSL text in
`material-shaders.js`:
`git diff 3454048 HEAD -U0 -- src/game/render/ | grep -E '^\+.*[^.\w](window|document|event|screen|location|history|name|status|top|parent|origin)\b[^:]'`

## Gates on fffbca6 (all green)

- `node scripts/game-fidelity.mjs --unrenamed src/game/render/`: ok, and it lists nothing.
- `npm run check`: exit 0. The build passed. Lint had no errors or warnings (12 `noUselessRename` infos,
  which are not blocking). Vitest: 246 passed, 1 skipped. Playwright: 10/10 passed, render stats included.
- `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json`: empty.

Run `npm run check` again after the rename.

## Follow-ups (not blocking, carried from cycle 1)

- `renderer.debug.onShaderError` fourth parameter: `glFragmentShader` would be clearer.
- Biome `noUselessRename` infos (`thunder: thunder`, `taps: taps`, ...).

Coordination: WP16 depends on WP10 and shares lane-a. The fix is a single rename inside
`src/game/render/materials.js`.

---
affected_files: []
cycle_number: 1
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-07T00:37:01Z'
reviewer_agent: user
wp_id: WP10
---

---
affected_files:
  - path: src/game/render/sky-and-post.js
  - path: src/game/render/create-effects.js
  - path: src/game/render/materials.js
  - path: src/game/render/create-render.js
  - path: src/game/render/particle-systems.js
---

# WP10 review, cycle 1: changes requested

What already holds and does not need rework:

- `node scripts/game-fidelity.mjs --unrenamed src/game/render/` lists nothing.
- Shader and template text is unchanged. I compared every template literal in all six render files
  before and after WP10, with the interpolations blanked: the text is identical.
- The no-refresh diff against e033610 is empty, and no name map was committed.
- `npm run check` passed (result below). The SALT-002 waiver is the owner's blanket waiver.
- Most of the names I sampled are good.

Three problems block approval.

## Issue 1: new bindings hide browser globals (WP naming rule)

The WP rules say: "Do not shadow well-known browser globals (`window`, `document`, `event`, `screen`,
`location`, `history`, `name`, `status`, `top`, `parent`, `origin`)." WP10 adds these bindings with those
names. No other area of `src/game` has any.

- `top`: sky-and-post.js:211 (in `fitShadowCamera`). Rename it, for example to `topEdge` or `maxY`. While
  you are there, rename `left`, `right` and `bottom` to match.
- `origin`: create-effects.js:304, the `getSunShade(origin, direction)` parameter. Suggested name:
  `rayOrigin`.
- `event`: create-effects.js:1867, 1877 and 1884 (the arrow parameters of `game.events.on('impact' | 'player:step' | 'player:land')`).
  Suggested names: `impact`, `step`, `landing`.
- `name`: materials.js:189 (`createSignageDecal`), the `getDecal` parameter, 1734 (`getMaterial`),
  1854 (the `for … of`), the `tileOf(name)` method parameter, 1901, 1912 and 1973 (the arrow
  parameters), and sky-and-post.js:759 (`makePassMaterial`). Suggested names: `decalName`,
  `materialName`, `passName`.

To find them all:
`git diff 3454048 HEAD -U0 -- src/game/render/ | grep -E '^\+.*\b(event|name|origin|top)\b'`
(leave out property accesses such as `.name`).

## Issue 2: the `forEachShadowCorner` parameters have wrong names (sky-and-post.js:214)

`forEachShadowCorner = (corner, minCorner, maxCorner) => { … minCorner.x : corner.x … maxCorner(point) }`
is called as `forEachShadowCorner(areaMin, areaMax, (corner) => …)`. So:

- the first parameter is the box's **min** corner,
- the second is the **max** corner,
- the third is a **callback**.

The current names say the opposite, and they call a function `maxCorner`. Rename the three to
`(boxMin, boxMax, visitCorner)` or similar.

## Issue 3: T051 markers are on the wrong bindings (FR-009)

The `--unused` report treats a local used only as `alias.prop = …` or `alias[i] = …` as unused. For
those locals that is a false positive: the writes through the alias are the code's effect. Six of the
nine "No effect today" markers say "no effect" about code that does have one. A future reader acting
on DM-01M961YTJ7TJ050C6307VR302Z ("removal is a later decision") would break the game.

- create-render.js:796 `postState`: `postState.damage`, `.lowHealth`, `.ads`, `.flash` and `.fade`
  drive `game.render.post` in the showcase.
- create-effects.js:89 `mesh`: `mesh.frustumCulled`, `.receiveShadow`, `.renderOrder`, `.visible` and
  the others configure the decal mesh.
- create-effects.js:160 `positions` / `normals` / `uvs` / `colors`: the decal vertices are written
  through these.
- particle-systems.js:763 `normalData`: the normal map pixels are written through it.
- particle-systems.js:1590 `colorArray`: the debris instance colours are written through it.

Remove these markers. Handle them the way you handled the function-declaration false positives:
leave them unmarked and explain why in the commit message. The `blueWall` marker is correct: the
binding's value is never used.

Two locals are dead and have **no** marker, and the commit message wrongly says that every
remaining `--unused` report is a function declaration:

- create-effects.js:2003 `upDirection = vec3(0, 1, 0)` is never referenced again.
- create-effects.js:2013 `impactTimer` is only ever `+= deltaTime` (line 2076) and is never read.

Add the standard "No effect today: …" marker to both. The other showcase counters
(`impactShotIndex`, `muzzleShotIndex`, `explosionSizeCounter`) are read through `x++ % n`, so they need
no marker.

## Gates and follow-ups (not blocking)

- `npm run check` on HEAD e3e5212 exited 0: build, lint with no errors or warnings (12 infos),
  vitest 246 passed and 1 skipped, and all 10 playwright tests passed, render stats included. Run it
  again after the fix.
- Follow-ups you may take on, but they are not required:
  - The `renderer.debug.onShaderError` fourth parameter `glShader` is the fragment shader (three.js
    passes `gl, program, glVertexShader, glFragmentShader`), so `glFragmentShader` would be clearer.
  - Biome reports info-level `noUselessRename` hints such as `thunder: thunder`. They do not fail lint.

Coordination: WP16 depends on WP10 and shares lane-a. These are rename and comment fixes inside
`src/game/render/` only.

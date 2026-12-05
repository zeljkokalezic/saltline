# Research: three.js from npm

**Mission**: three-from-npm-01M937BE | **Date**: 2026-12-05
**Method**: The game script `public/game/saltline.js` (sha256 per `tests/fixtures/capture-hashes.json`,
1,391,985 bytes) was parsed with oxc, the parser Vite 8 exposes as `parseAst`. Scopes were resolved with a
small resolver that handles var/function hoisting, block scopes, catch, class and parameters. The script was
compared with the official `three@0.180.0` tarball, which was fetched with `npm pack` into a scratch
directory and never installed. The research scripts are throwaway and are not committed.

## R1: Bundle layout

- **Finding**: The file is a single esbuild IIFE, `(()=>{ … })();`, with 876 top-level statements in its
  body. Statement indices below are 0-based:
  - **0–1**: esbuild helpers `var _M=Object.defineProperty;` and `var br=(i,e)=>{for(var t in e)_M(i,t,{get:e[t],enumerable:!0})};`.
    The game code calls `br` 9 times for its own module namespaces.
  - **2–3**: `var lt={}; br(lt,{…422 getters…});`, the three.js namespace (`import * as THREE`).
  - **4–331** (to byte 701,818): three.js r180 core. The last statement is `var gf=class{…}` (`WebGLRenderer`).
  - **332–875**: game code. The first statement is `var oi={min:new W(-40,0,-30),…}`.
  - **338–339** (bytes 705,369–709,092): the inlined add-on, `function sa(…)` = `mergeGeometries` and
    `function Ly(…)` = `mergeAttributes`. Tree-shaking kept only these two. `Ly` is called only by `sa`, and
    `sa` is called 5 times by the game.
- **Decision**: The generator removes statements 2–331 and 338–339 and keeps 0–1 and the rest. It locates
  them structurally, never by byte offset: three.js statements are the ones whose declared names are reachable
  only from three.js, and the add-on is identified by its function bodies.
- **Rationale**: Statement-level removal leaves every other byte untouched (C-003).
- **Alternatives considered**: (a) Keep the whole IIFE and shadow three.js names. Rejected: the library would
  still be embedded (FR-003). (b) Cut by byte offset. Rejected: fragile, and it proves nothing.

## R2: How the game code uses three.js

- **Finding** (scope-resolved; references whose binding is the IIFE top-level scope and declared in statements 0–331):
  - **89 distinct three.js bindings, 797 references.** All 89 are public exports in the `lt` getter table.
    The top uses are `W`→`Vector3` ×211, `et`→`BufferAttribute` ×36, `Qe`→`Mesh` ×36,
    `He`→`Float32BufferAttribute` ×31, `Ae`→`Vector2` ×30, `Ye`→`Matrix4` ×28, `wt`→`Group` ×26 and
    `Ve`→`Color` ×21. Also used: `ShaderChunk`, `PMREMGenerator`, `WebGLRenderer`, constants such as
    `PCFSoftShadowMap`, and others.
  - **Non-exported bindings used**: only `lt` and `br` (9 calls, esbuild helper, kept). `lt` has 20 uses: 18
    static reads (`lt.Vector3`, `lt.BufferAttribute`, `lt.PlaneGeometry`, …) and 2 **value** uses in object
    literals, `{G:i,THREE:lt,…}` (a level-builder context) and the game object `{THREE:lt,params:i,…}`. The
    game never reads `.THREE` back, and there is no `.THREE` access or `THREE:` destructuring anywhere in the
    game code, so the property only surfaces as `window.__G.THREE` for debugging.
  - **Shorthand properties** (`{W}`) referring to three.js bindings: **0**. Reference contexts are `new` callee
    ×636, property value ×45, assignment right side ×39, member object ×34, call callee ×9, declarator init ×9,
    call argument ×9, `new` argument ×8, conditional ×6 and binary right side ×2.
  - **Writes** to any three.js binding from game code: **0**. References from three.js into game code: **0**.
  - **Runtime adjustments**: the game assigns to properties of `ShaderChunk`, for example
    `It.shadowmap_pars_fragment=…`. That is property mutation of the shared exported object, which is legal
    on an ES-module import. It reaches the renderer as long as only one three.js copy exists (FR-005, FR-012).
  - **Collisions**: none. The game's own identifiers are minified (1–3 characters). The readable names found in
    game text all occur as `lt.<Name>` property reads, which are exactly the references being renamed.
- **Decision**: Rename every reference to `THREE.<ExportName>` (DM-01M9384FQ236GZ2C2YD9F9N5Z8). Rename
  `lt.X` to `THREE.X`, and the 2 value uses `THREE:lt` to `THREE:THREE` (the ES module namespace object). Rename the 5 `sa(` calls to `mergeGeometries(` through a named import. The generator
  fails on any binding outside the expected set: a non-export, a write, or an unknown helper.
- **Rationale**: The namespace form cannot collide by construction, and it maps the existing `lt.X` uses
  directly.
- **Alternatives considered**: named imports (`Color`, …). They are feasible because no collisions exist, but
  they need a shadowing proof and an 89-name import list. The owner chose the namespace form.

## R3: Classic script → ES module

- **Finding**:
  - The source was ESM: esbuild emits `__export` (`br`) only for ESM namespace objects, so the original code
    was written for strict mode.
  - The game code parses as a strict-mode module with 0 errors. It has 0 `with` statements, 0 assignments to
    undeclared globals and 0 lexically top-level `this`.
  - It does not read `document.readyState`, listen for `DOMContentLoaded` or use `document.currentScript`.
    The only `"load"` listener is inside three.js's `ImageLoader`.
  - The classic script is the last element of `<body>`. A module script is deferred until parsing ends, which
    is effectively the same moment.
- **Decision**: Load the generated module with `<script type="module" src="./src/game/saltline.js">` in the
  same place. Keep the IIFE wrapper.
- **Rationale**: It is the smallest change. The wrapper keeps every non-three.js byte as captured.
- **Alternatives considered**: build the game separately as a classic IIFE with three.js as a global.
  Rejected: three.js would still not be a proper module dependency, and it adds build complexity.

## R4: Is the embedded three.js official r180? (FR-011)

- **Finding**:
  - **Exports**: 422 in the embedded getter table and 422 in `three@0.180.0` `build/three.module.js`. The
    sets are identical, and `REVISION` is `"180"`.
  - **Strings**, including all shader chunks: 1,217 distinct strings in the embedded copy and 1,391 in npm.
    The 6 strings found only in the embedded copy are all explained by minification:
    - joined constant strings (the `AnimationObjectGroup` UUID warning; `" - VALIDATE_STATUS "`;
      `"\n\nMaterial Name: "`, `"\nMaterial Type: "` and `"\n\nProgram Info Log: "`);
    - `"u"`, from `typeof x>"u"`.

    The 180 strings found only in npm are their unjoined halves plus quoted object keys that minification
    unquotes (CSS colour names, shader-chunk keys, `"./three.core.js"`).
  - **Numbers**: 18 values differ in count, again from minification: `0`/`1` (`!0`/`!1`), and folded constants
    such as `1e-20` and `1e-16`.
  - **Add-on**: the 21 string literals of `sa`/`Ly` equal those of npm `examples/jsm/utils/BufferGeometryUtils.js`
    `mergeGeometries`/`mergeAttributes`, in the same order.
- **Decision** (DM-01M938750TWRTFHRFTGSXQJ5PG): accept this evidence. The behaviour net is the final proof:
  unchanged screenshots, the exact movement replay, the firing replay within tolerance, identical draw
  calls/triangles, and the owner's playtest. Any difference it shows triggers FR-011 stop-and-ask.
- **Not done**: rebuilding r180 with esbuild and comparing normalised syntax trees. The sandbox blocked
  running the downloaded esbuild-wasm, and the owner judged the current evidence sufficient.

## R5: Supply-chain record for `three@0.180.0` (DIRECTIVE_051, SALT-006, NFR-006)

| Control | Result |
|---|---|
| Registry authenticity | `https://registry.npmjs.org/three/-/three-0.180.0.tgz`; integrity `sha512-o+qycAMZrh+TsE01GqWUxUIKR1AL0S8pq7zDkYOQw8GqfX8b8VoCKYUoHbhiX5j+7hr8XsuHDVU6+gkQJQKg9w==`, which matches the downloaded tarball; repository `github.com/mrdoob/three.js`; MIT licence. |
| Freshness | Package created 2012-12-07. `0.180.0` was published 2025-09-03 (15 months old, not freshly republished). The latest version is `0.187.0` (2026-10-30), which is not adopted (C-002). |
| Lifecycle scripts | None (`preinstall`/`install`/`postinstall` absent; only dev scripts such as `build` and `lint`). `npm ci` runs nothing for it. |
| Node Active LTS | Node 26.14.0 in use. The nodejs.org release index marks v26 as LTS ("Lithium"), and it is the newest LTS line. `engines: >=26` agrees. No skew. |
| Incident/IoC posture | No `three` version is on a known incident list as of planning. The package has no install-time code, and its runtime code is the same library already shipped embedded (R4). Re-check `npm audit` output when installing in IC-03. |
| Footprint | `dependencies` (not dev), because it is bundled into the shipped game. It has 0 transitive dependencies. Pinned exactly (`"0.180.0"`, no caret) and lockfile committed. |

Research tooling that was **not** added to the project: `esbuild-wasm` (fetched to scratch, never run) and the
throwaway analysis scripts. The generator uses Vite's own `parseAst`, so it needs no new parser dependency.

## R6: Verification inputs available today

- **Bench** (`scripts/bench-compare.mjs`, unchanged, C-006): compares the capture page (`c27501f`, identical
  game) against `dist/`. It reports the median and p99 frame time, with verdict "frame ≤ +5%, ready ≤ +10%,
  errors 0". It does **not** report draw calls or triangles. The spec's NFR-003 and SC-005 were aligned to the
  median, which is what the bench's verdict uses.
- **Render stats**: the game exposes `window.__G`, and `__G.render.stats()` returns `{calls, tris, …}` from
  `renderer.info.render`. Under the fixed test settings (`q=test`, fixed seed and dt), these are deterministic
  in headless Chromium. Plan: record them from the pre-swap build into `tests/fixtures/render-stats.json`
  (IC-01) and compare after the swap (IC-03/IC-04).
- **Paths to update**: `tests/unit/fidelity.test.js` (game-script byte checks and the classic-script shell
  checks) and `tests/e2e/boot.spec.js` (`page.route('**/game/saltline.js', …)` failure injection). Nothing else
  refers to `game/saltline.js`. Replays record only the Playwright version in `recordedWith`.

## Challenge pass (in place of an adversarial squad)

No review squad was deployed, because the owner didn't ask for one. Following the plan prompt's adversarial-evidence
rule, this records a self-challenge of the dependency and design decisions, with each finding's disposition.

| # | Challenge | Disposition |
|---|---|---|
| A1 | "Exports and strings match" doesn't prove logic matches: a patched comparison operator would leave strings intact. | **deferred_with_rationale**: the owner chose the behaviour net as final proof (DM-01M938750TWRTFHRFTGSXQJ5PG). Exact movement replay, screenshots and draw-call equality would catch rendering or simulation drift. |
| A2 | The addon import could pull a second copy of `three` (separate module instance), so the `ShaderChunk` patches would miss the renderer. | **accepted**: `build-output.test.js` asserts exactly one three.js copy (one occurrence of three's "Multiple instances of Three.js" warning text). The add-on imports `three` by package name, so it resolves to the same instance. |
| A3 | Vite's minifier (oxc) re-minifies three.js differently from esbuild, which could change float results. | **accepted**: minifiers don't change IEEE semantics for constant folding of finite literals. The screenshots and exact replay are the check, and any difference goes to the owner (spec edge case). |
| A4 | Tree-shaking through `THREE.X` property reads could drop a three.js module with side effects the game relied on. | **accepted**: three marks only `src/nodes/**` as having side effects (it's in `package.json` `sideEffects`, and the game doesn't use it). The embedded bundle was also built from the same namespace import. The boot, screenshot and replay checks cover the rest. |
| A5 | A generated 690 KB module committed to git is hard to review. | **changed**: review targets the generator plus the regeneration test. The generated file is committed only together with its generator change, and its header names the command that produced it. |
| A6 | A floating `^0.180.0` pin would let `npm install` drift to 0.180.x patches. | **accepted**: exact pin `"0.180.0"` and lockfile integrity. `build-output.test.js` also asserts the installed `three` version is `0.180.0`. |
| A7 | The swap changes the asset URL, so the boot failure-injection test could become vacuous (route matches nothing, test still "fails" for another reason). | **accepted**: the boot test must assert that its injected error text appears, which it already does (`pageErrors` contains "injected boot failure"), and it routes the bundled module asset. |
| A8 | Passing the namespace as a value (`THREE:lt` → `THREE:THREE`) changes it from a plain getter object into a sealed, null-prototype module namespace object, and stops the bundler from tree-shaking three.js. | **accepted**: the game never reads `.THREE` back or enumerates or writes it (R2), so only `window.__G.THREE` in devtools can tell the difference. Tree-shaking is lost, but the bundle then carries the full library, as the embedded copy did, so the NFR-004 budget (+10%) is the guard. |

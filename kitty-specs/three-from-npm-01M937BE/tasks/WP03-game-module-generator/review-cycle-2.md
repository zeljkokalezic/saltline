---
affected_files: []
cycle_number: 2
mission_slug: three-from-npm-01M937BE
reproduction_command:
reviewed_at: '2026-12-05T23:37:55Z'
reviewer_agent: user
wp_id: WP03
---

# WP03 review feedback (cycle 2)

**Verdict: changes requested (one narrow fix).** Cycle 1's Issues 1 and 3 and all nits are fixed correctly.
Issue 2 is fixed everywhere except one statement list: the `catch` body, which still renames a later-shadowed
local to `THREE.*` without any error.

## What passed

- `node scripts/derive-game-module.mjs --check` exits 0. `src/game/saltline.js` is byte-identical to b36fa82
  (698,388 bytes, `git diff b36fa82 HEAD -- src/game/saltline.js` is empty). The real capture raises no
  `DeriveError`.
- The unit test passes 17/17, `npx biome check scripts/` reports 0 diagnostics, and `npm run check` is green:
  build, lint, unit tests and 9/9 Playwright tests (boot, visual, replay).
- WP03 commits b36fa82 and 92f614d touch only the owned files. The `tests/e2e/`, `package.json` and
  `bench-compare.mjs` changes in the lane diff come from WP01 (f104e6a) and WP02 (6c72c01).
  `extract-capture.mjs`, `biome.json`, `public/` and `index.html` are untouched.
- Resolver probe (synthetic IIFEs in the fixture shape):
  - Every write form fails closed as `used as write`: `[W]=[1]`, `({a:W}=o)`, `({W}=o)`, `[...W]=a`,
    `for(W in o)`, `for([W] of o)`, `W++` and `W+=1`.
  - These forms keep the local or fail closed, and none is renamed: `{let h=()=>W;let W=1;}`, the same code in
    a `switch` case, in a function body or in a static block, `var f=()=>{new W;{var W=2}}`, and
    `for(let W of W)`.
  - A default inside a destructuring target (`[a=W]=b`) is correctly treated as a read and renamed.
- Anti-pattern checklist:
  - Dead code: N/A. The generator is a CLI plus tested exports, and the module is unwired by design until WP04.
  - Synthetic fixtures: PASS. Every fixture runs the real `deriveGameModule`.
  - Silent empty returns: PASS.
  - FR coverage: PASS. FR-007 has the regeneration test, FR-003/004 the no-library test, FR-006 the rename
    table and positive case, and FR-011 the fail-closed fixtures.
  - Frozen surface: PASS.
  - Locked decisions: PASS.
  - Shared files: PASS. WP03 shares no files with another WP.
  - Production fragility: PASS. Every new `throw` is a documented fail-closed `DeriveError`.

## Issue 1 (blocking): the `catch` body is walked without `predeclare`

The `CatchClause` branch of `walk` (`scripts/derive-game-module.mjs`, around line 375) walks
`node.body.body` directly in the catch scope. It never calls `predeclare`, and it doesn't go through the
`BlockStatement` branch, which would. So a closure that refers to a later `let`/`const`/`class` in the catch
block resolves outward to the removed top-level binding and is renamed. Neither self-check catches it, the
same failure as cycle-1 Issue 2:

```
game 'try{}catch(e){let h=()=>W;let W=1;}'
  -> no DeriveError, output 'try{}catch(e){let h=()=>THREE.Vector3;let W=1;}'   (wrong: W is the catch block's let)
```

Fix: in the `CatchClause` branch, call `predeclare(node.body.body, inner)` before walking the statements.
Keep the param and the body in one scope so `catch(e){let e}` stays as it is. Add the line above as a case
in the existing "does not rename a reference that a later block-scoped declaration shadows" test (keep `W` or
fail closed, and never `THREE.Vector3`).

## Done when

- Issue 1 is fixed and the fixture is added.
- `node scripts/derive-game-module.mjs --check` still exits 0 with **no change to `src/game/saltline.js`**. If
  the module changes, or the real capture raises a `DeriveError`, stop and ask the owner (FR-011).
- `npm run check` is green and `npx biome check scripts/` shows 0 diagnostics. Record both in the Activity
  Log.

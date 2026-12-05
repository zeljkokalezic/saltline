---
affected_files: []
cycle_number: 1
mission_slug: three-from-npm-01M937BE
reproduction_command:
reviewed_at: '2026-12-05T23:19:16Z'
reviewer_agent: user
wp_id: WP03
---

# WP03 review feedback (cycle 1)

**Verdict: changes requested.** The committed module is correct. The generator, which is a deliverable and the
FR-007 regeneration source, has fail-closed gaps that break contract rule 6 ("any write → fail") and the T013
resolver requirements.

## What passed

- `node scripts/derive-game-module.mjs --check` exits 0 (698,388 bytes). The unit test passes 14/14,
  `npx biome check scripts/` reports 0 diagnostics, and `npm run check` is green (build, lint, unit tests,
  9 Playwright tests).
- Report: 422 getters, library statements 4–331, add-on statements 338–339, 89 distinct exports with 766
  references, `lt` 18 + 2, and 5 `mergeGeometries` calls. 766 is pinned per the recorded owner decision.
- WP03 commit b36fa82 touches only its owned files. `extract-capture.mjs`, `biome.json`, `public/`,
  `index.html` and the expectation files are untouched. No parser dependency was added.
- Independent probe of the real capture: no kept code declares a local (param, var, let, const, class,
  function or catch) under any of the 1,102 removed names. No identifier anywhere in the generated module
  carries a removed name. The issues below therefore do **not** affect `src/game/saltline.js`, and it must stay
  byte-identical after the fix.

## Issue 1 (blocking): destructuring-assignment writes are silently accepted

`walkTarget` (`scripts/derive-game-module.mjs:447`) sends `ObjectPattern` and `ArrayPattern` assignment targets
to `walkPattern`, which **binds** each leaf as a new lexical name instead of recording it as a write reference.
A game write to a three.js binding by destructuring therefore passes through unflagged, and the output assigns
to an undeclared name:

```
game '[W]=[1];'         -> no DeriveError, output '[W]=[1];'
game '({a:W}={a:1});'   -> no DeriveError, output '({a:W}={a:1});'
```

Fix: for assignment targets (`AssignmentExpression.left`, and `for-in`/`for-of` left without a declaration),
walk the pattern and `record` every leaf `Identifier` as a `write` reference against `lookup(scope, name)`.
Do not bind it. Still walk defaults and computed keys as expressions, and treat a `MemberExpression` leaf as a
normal expression. Add fail-closed fixtures for `[W]=[1]` and `({a:W}=o)`.

## Issue 2 (blocking): block-scoped declarations are not hoisted to the start of their scope, so a local can be renamed to `THREE.*`

`let`, `const` and `class` names are bound only when the walk reaches the declaration (`:299` and the
`ClassDeclaration` branch). A closure earlier in the same block that refers to the later-declared local
resolves outward to the removed top-level binding and is **silently renamed**:

```
game '{let h=()=>W;let W=1;}'  -> output '{let h=()=>THREE.Vector3;let W=1;}'   (wrong: W is the block's let)
```

Neither self-check catches this: the identity check undoes renames, and the re-resolve finds no `W` reference.

Fix: before walking the statements of any statement list (the IIFE/program body, `BlockStatement`,
`StaticBlock`, a function body, `switch` cases, the `for` head), pre-declare its lexical names (`let`, `const`,
`class`, and function-in-block). Add a fixture for `{let h=()=>W;let W=1;}` that asserts the output never
contains `THREE.Vector3` inside `h`. Either keep `W` or raise a `DeriveError`.

## Issue 3 (fix while there): `for-in`/`for-of` with a bare identifier left, and arrow `var` hoisting

- `:326` binds a bare `for (X in …)` left as a **new lexical** in the loop scope. T013 lists it as a write
  position. Today the name-based self-check catches it, but with a misleading "still references a removed
  binding" message. Covered by the Issue 1 fix: record it as a `write`.
- `hoist` (`:235–238`) does not stop at `ArrowFunctionExpression`, so a `var` inside a nested arrow is also bound
  in every enclosing function scope, up to the top scope. The comment says arrows "do not own a var scope",
  which is wrong JavaScript: a block-bodied arrow has its own `var` scope, as T013 says. `walk` already hoists
  each arrow's own body, so stop `hoist` at arrows too and correct the comment. Today this only makes valid code
  fail (`var f=()=>{new W;{var W=2}}` raises), but it is a resolver deviation.

## Nits

- `:151–155`: an orphaned duplicate of the `hoist` JSDoc sits above the "Reference collection" banner. Delete it.
- `:781` `void text;` and `:944` `void exportOf;`: unused context fields. Drop them from the destructuring and
  the call sites instead.
- `classifyReferences` builds `renames` through a throwaway first `.map` (`count: 0`, then overwritten). Build it
  in one step.

## Done when

- Issues 1 and 2 fixed, with the new fixtures in `tests/unit/derive-game-module.test.js`. Issue 3 and the nits
  done too.
- `node scripts/derive-game-module.mjs --check` still exits 0 **with no change to `src/game/saltline.js`**. If the
  module changes, or the real capture now raises a `DeriveError`, stop and ask the owner (FR-011).
- `npm run check` green and `npx biome check scripts/` at 0 diagnostics. Record both in the Activity Log.

---
affected_files: []
cycle_number: 3
mission_slug: three-from-npm-01M937BE
reproduction_command:
reviewed_at: '2026-12-06T10:47:26Z'
reviewer_agent: claude
wp_id: WP03
---

## WP03 review (cycle 6): changes requested

### Checks run
- `node scripts/derive-game-module.mjs --check --verbose` exits 0, and `src/game/saltline.js` is up to date (698,388 bytes). The report hasn't changed: 422 getters, library statements 4–331 (ending at byte 701819), add-on statements 338–339, 89 exports / 766 renames, `lt` 18 reads + 2 property values, `mergeGeometries` 5 calls.
- `npx vitest run tests/unit/derive-game-module.test.js`: 23/23 pass. `npx biome check scripts/`: 0 diagnostics. Only the two owned files changed since `2c574bf`, and the worktree is clean. I did not rerun `npm run check`.
- **The cycle-5 nit is fixed.** `@(W) class X{}` and `var X=@(W) class{}` report `class: decorators are not supported…`, and `class X{@(W) m(){}}` reports `class body: …`.
- **No regressions** in earlier cycles' fixes: `W=1`, `[W]=[1]`, `delete lt.Vector3`, `class G{static{var W=2;new W()}}`, `try{}catch(e){let h=()=>W;let W=1;}`, and the positive case `new lt.Vector3();sa(1)`.

### Issue 1 (blocking, still open from cycle 5): the Annex B block-function check never fires
I ran the fixtures through `deriveGameModule` in **plain Node**, outside Vitest, using the test's `bundle()` shape. Every case below derives **with no error** and the later read is still renamed:
- `{function W(){}}new W();` gives `{function W(){}}new THREE.Vector3();`
- `if(1){function W(){}}new W();` gives `if(1){function W(){}}new THREE.Vector3();`
- `switch(1){case 1:function W(){}}` derives
- The same happens for `L:{function W(){}}new W();`, `if(1)function W(){}new W();`, `try{function W(){}}catch(e){}new W();`, `if(1);else{function W(){}}new W();` and `try{}finally{function W(){}}`.

So the explanation in the test comment is wrong. The parse tree is not reaching the generator without its nested nodes under Vitest; the bug is in `checkBlockFunction` (`scripts/derive-game-module.mjs` ~374–444):

1. **`hostOf(node)` starts at the declaration itself.** `host = target` is the `FunctionDeclaration`. That type isn't in `['BlockStatement','LabeledStatement','SwitchCase']`, so the loop never runs and `hostOf` returns the `FunctionDeclaration`. `FunctionDeclaration` is in the exclusion list, so `blockLevel` is **always false** and the function returns on every input.
2. **Fixing the start node alone isn't enough.** Starting from `parents.get(node)`, a block in the IIFE body walks up to `root` and returns `root`. Then the `hostOf(node) !== root` clause makes `{function W(){}}` count as top level again. That clause treats "in a block inside the IIFE body" the same as "directly in the IIFE body".
3. **The binding lookup can't work as written.** `_scope` is set only on function nodes and `StaticBlock`, not on blocks. The loop also `break`s at a function node *before* reading that node's `_scope`. So it always falls back to `top.vars`. Once the check fires, `function f(){{function W(){}}}new W();` would then fail when it should pass.

**Suggested fix** (simplest correct shape):
- **Block-level test:** let `p = parents.get(node)`. The declaration is *not* block-level iff `p === root`, or `p.type === 'StaticBlock'`, or `p` is a `BlockStatement` whose parent is a `FunctionDeclaration`/`FunctionExpression`/`ArrowFunctionExpression` (a function body). Everything else is block-level: a nested `BlockStatement`, `SwitchCase`, `IfStatement` consequent/alternate, `LabeledStatement`, a `try`/`catch`/`finally` block, a loop body.
- **Lookup:** do it in `walk` with the `scope` you already have there, not through `parents`/`_scope`. Start from the scope *above* the block that declares the function, because `predeclare` binds the name lexically in that block. Walk outward:
  - If you find a lexical binding of the name in an intervening block scope, stop: Annex B doesn't apply.
  - At the first `function`-kind scope, take `vars.get(name)`. `hoist` already puts block functions into the enclosing var scope, so `function f(){{function W(){}}}` resolves to `f`'s scope, not the top.
  - If that binding is `topLevel` and the name is removed, throw the `DeriveError` you already wrote ("used as write … sloppy-mode block function, Annex B.3.3").
- **Fallback:** the cycle-5 fallback is still acceptable: fail closed on any block-level function whose name is a removed top-level name. If you choose it, note in the test that the nested `function f(){…}` case would throw too.

### Issue 2 (blocking): the new test passes even when the bug is present
`rejects a sloppy-mode block-level function…` catches either a `DeriveError` or a successful derive that contains the declaration. The successful derive *is* the bug the review asked to fix, so the test passes on broken code. Fix it like this:
- Use `expectDeriveError(bundle({ game }), /used as write .*Annex B/)` for `{function W(){}}new W();`, `if(1){function W(){}}new W();` and `switch(1){case 1:function W(){}}`. Also add `L:{function W(){}}new W();` and `try{function W(){}}catch(e){}new W();`.
- Keep the positive case `function f(){{function W(){}}}new W();` with exact output `…function f(){{function W(){}}}new THREE.Vector3();…`, or document it as throwing if you take the fallback.
- Delete the "LIMITATION … Vitest 5.1.2 … proxy" comment. It's inaccurate: the same inputs behave identically in plain Node.

### After the fix
Rerun `node scripts/derive-game-module.mjs --check`. The capture declares no kept function with a removed name, so the module should stay byte-identical. If the check fires on the real capture, that's an FR-011 stop-and-ask. Then rerun `npx vitest run tests/unit/derive-game-module.test.js`, `npx biome check scripts/` and `npm run check`. Before claiming it works, confirm the three throw-fixtures throw in plain Node too, not only under Vitest.

_Reviewer: claude (Kitty Conductor run #11). Recorded by the conductor operator during the switch to native reviews._

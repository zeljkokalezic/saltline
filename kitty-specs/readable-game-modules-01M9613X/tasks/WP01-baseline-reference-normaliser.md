---
work_package_id: WP01
title: Baseline, reference and rewrite normaliser
dependencies: []
requirement_refs:
- FR-006
- FR-007
- FR-008
- FR-015
- NFR-005
- NFR-009
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-readable-game-modules-01M9613X
base_commit: 8a3882e4bc2bb4aa46fbf3c33ecf52deaa4f7ab6
created_at: '2026-12-06T17:40:57.108269+00:00'
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - The proof first
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: scripts/game-fidelity.mjs
create_intent:
- scripts/game-fidelity.mjs
- tests/fixtures/game-reference.json
- tests/unit/game-fidelity.test.js
execution_mode: code_change
model: ''
owned_files:
- scripts/game-fidelity.mjs
- scripts/derive-game-module.mjs
- tests/fixtures/game-reference.json
- tests/unit/game-fidelity.test.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 – Baseline, reference and rewrite normaliser

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `node-norris`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/readable-game-modules`
- **Final merge target for completed work**: `feat/readable-game-modules`
- **Execution worktree**: allocated per computed lane from `lanes.json`. Trust the path printed by
  `spec-kitty agent action implement WP01 --agent <name>`. This WP has no dependencies.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/readable-game-modules --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

This mission turns the generated, minified `src/game/saltline.js` (698,388 bytes, one arrow IIFE with 544 body
statements) into readable modules **without changing anything a player can see, hear, do or have saved**
(C-001, SALT-005). The proof is a fidelity check that compares the game source with a pinned reference. This WP
lays its foundations:

1. A recorded green baseline on this machine (IC-01).
2. The reference pinned in `tests/fixtures/game-reference.json`, re-derived in memory from the capture by the
   existing generator, with a test that keeps the capture → generator → reference chain honest (FR-007).
3. The generator's scope analyser `analyze()` exported for reuse.
4. An AST normaliser that maps the five listed minifier forms (FR-015) to one canonical form, and a scanner that
   finds any listed form left in source.

Success: `npx vitest run tests/unit/game-fidelity.test.js` passes, `node scripts/derive-game-module.mjs --check`
exits 0, `npm run check` is green, and `npx biome check scripts/ tests/unit/` reports nothing.

**No game file changes in this WP.** `src/game/saltline.js` stays byte-identical.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/spec.md` (Intent Summary, FR-006, FR-007, FR-015, C-002, C-005);
- `kitty-specs/readable-game-modules-01M9613X/plan.md` (IC-01, IC-02);
- `kitty-specs/readable-game-modules-01M9613X/research.md` R1, R2, R3;
- `kitty-specs/readable-game-modules-01M9613X/contracts/fidelity-check.md` (Reference, Normalisation);
- `kitty-specs/readable-game-modules-01M9613X/contracts/syntax-rewrites.md` (the canonical forms);
- `scripts/derive-game-module.mjs` (the generator, ~1,400 lines; `analyze()` at about line 293);
- `scripts/extract-capture.mjs` (`readCapture(commit, root)`, `extractParts(page)`, `DEFAULT_COMMIT`).

Facts you can rely on (research R1):

| Fact | Value |
|---|---|
| Module SHA-256 | `b9d0e929380f029c9667f2e279045e2fee7f329eb5496010a19b8b56da9d92e9` |
| Bytes | 698,388 |
| Program shape | two imports (`three` as `THREE`, `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js`) and one zero-argument arrow IIFE |
| IIFE body statements | 544 (360 function declarations, 122 `var`, 59 expression statements, 2 `for…of`, 1 block) |
| Listed forms | 1,086 `!0`/`!1`; 26 `void`; 1,472 sequence statements; 278 logical statements (`&&` and `\|\|`); 60 conditional statements |
| Absent | `eval`, `with`, `arguments`, `Function`, `constructor.name` |

Tooling rules:

- Parser: `import { parseAst } from 'vite'` only. No new dependency (NFR-009); `package-lock.json` must not change.
- `scripts/**` and `tests/unit/**` are linted with warnings fatal (`npm run lint`).
- Line and column numbers in every message this mission prints are **1-based** (editor convention). Use one
  shared helper for offset → line/column.

## Subtasks & Detailed Guidance

### Subtask T001 – Baseline on this machine

**Purpose**: Prove the base is green here before anything changes, and record the numbers later WPs compare with.

**Steps**:

1. `node --version` (expect v26.x, `.nvmrc` 26). `npm ci --ignore-scripts`. If Playwright's Chromium is missing,
   `npx playwright install chromium`.
2. Run `npm run check`. Record the result and the wall time (note the clock before and after).
3. Run `npm run check:boot` and record its wall time (NFR-005: under 60 s).
4. Record, in the Activity Log:
   - `git rev-parse HEAD` (the lane base) and `git rev-parse main` (the pre-mission build the owner will
     benchmark against in WP19);
   - `sha256sum src/game/saltline.js` and `wc -c src/game/saltline.js` (must equal the table above);
   - `node scripts/derive-game-module.mjs --check` → exit 0.
5. If anything fails here, **stop**: the base must be green before the mission can prove anything. Record the
   failure and park the WP for the owner.

**Validation**: the Activity Log has the green run, both timings, both commits and the SHA-256.

### Subtask T002 – Export `analyze()` with declaring-identifier links

**Purpose**: The fidelity check (WP02) and the rename script (WP03) need the generator's scope analyser, and both
need to go from a *declaring* identifier node to its binding. Today `analyze(root, removedNames)` returns
`{ top, references, bindings }`; references carry `node` and `binding`, but bindings do not carry the node that
declared them.

**Steps**:

1. Add `export` to `function analyze`. This is the plan's change.
2. Add the declaring link, **strictly additively**:
   - give `bind(scope, name, kind)` an optional fourth argument `node` (the declaring `Identifier`);
   - add a helper `patternIdentifiers(pattern)` next to `patternNames` that returns the `Identifier` nodes of a
     binding pattern (same traversal as `patternNames`);
   - pass the node at every bind site that has it: `hoist` (var declarators), `predeclare` (lexical declarators,
     function and class ids), `walkPattern` (parameters, catch parameters), function-expression and
     class-expression own names, `ClassDeclaration` ids, `ImportDeclaration` specifiers (`specifier.local`);
   - keep a `declarations` map `Identifier node → binding` and return it as a fourth field:
     `{ top, references, bindings, declarations }`;
   - **duplicates**: `declare()` keeps the first binding of a name in a scope (`var a; var a;`, or a
     `let` bound by both `predeclare` and the `VariableDeclaration` walk). Map every declaring node to the binding
     the scope actually holds (`target.get(name)` after `declare`), never to the discarded duplicate, so one
     name in one scope is always one binding.
3. Do not change any other behaviour. The generator must produce identical bytes.

**Validation**:

- `node scripts/derive-game-module.mjs --check` exits 0.
- `npx vitest run tests/unit/derive-game-module.test.js` passes unchanged (it still holds the regeneration test
  until WP05 retires it).
- `npx biome check scripts/` is clean.
- Record in the Activity Log: "analyze() exported; additive `declarations` map and `bind(…, node)`; generator
  output byte-identical (--check exit 0)". This goes one step beyond the plan's "export only" wording, and the
  reviewer should see why.

### Subtask T003 – Reference loader, fixture and reference-chain test

**Purpose**: The fidelity check compares against the generated module re-derived in memory, never against a
second committed copy (research R3).

**Steps**:

1. Create `tests/fixtures/game-reference.json`:
   ```json
   {
     "source_commit": "c27501f",
     "sha256": "b9d0e929380f029c9667f2e279045e2fee7f329eb5496010a19b8b56da9d92e9",
     "bytes": 698388,
     "statements": 544
   }
   ```
2. Create `scripts/game-fidelity.mjs` with a header comment in the style of `scripts/derive-game-module.mjs`:
   purpose, usage (`node scripts/game-fidelity.mjs [--entry …] [--json] [--max-findings <n>]`, completed in
   WP02), the contract path, and the rule "never edit the reference fixture to make the check pass".
3. Export `class FidelitySetupError extends Error` (the CLI maps it to exit 2 in WP02).
4. Export `loadReference({ root } = {})`:
   - `const code = deriveGameModule(extractParts(readCapture(DEFAULT_COMMIT, root)).script).code;`
   - SHA-256 with `node:crypto`; compare with the fixture's `sha256` and `bytes`. On mismatch throw
     `FidelitySetupError('reference drifted; the generator or the capture changed')`;
   - parse with `parseAst(code)`; check the shape (two `ImportDeclaration`s, then one `ExpressionStatement`
     whose call has no arguments and whose callee is an `ArrowFunctionExpression` with a block body); the body
     length must equal the fixture's `statements`;
   - return `{ code, program, imports, body }` where `body` is the IIFE body's statement array;
   - memoise per process (a module-level variable): WP02's tests call it many times, and deriving the module
     costs about a second.
5. Create `tests/unit/game-fidelity.test.js` with a `describe('reference chain (FR-007)')` block:
   - the derived module's SHA-256 and byte count equal the fixture;
   - the body has 544 statements, of which 360 are `FunctionDeclaration`s;
   - a tampered fixture value (pass an override into a small internal helper, not by editing the file) raises
     `FidelitySetupError` with the "reference drifted" message.

**Notes**: `readCapture` runs `git show c27501f:index.html`; it works in a lane worktree because the history is
shared. Do not modify `scripts/extract-capture.mjs`.

### Subtask T004 – The AST normaliser (R1–R5 and shorthand)

**Purpose**: Both sides of the comparison are normalised into one canonical form, so the listed rewrites are
accepted and nothing else is (research R2, contracts/syntax-rewrites.md).

**API** (exported from `scripts/game-fidelity.mjs`):

- `normaliseProgram(statements, { analysis }) → counts` mutates a freshly parsed AST in place (callers always
  parse fresh; never normalise a cached reference twice) and returns `{ R1, R2, R3, R4, R5 }` counts.
- `statementExpansion(expression) → Statement[]` is the contract's `S(X)`.

**Canonical forms** (AST terms; implement exactly this, nothing wider):

| ID | Input | Output |
|---|---|---|
| R1-bool | `UnaryExpression` `!` whose argument is a numeric `Literal` with value `0` or `1` | `Literal` `true` / `false` |
| R2-undefined | `UnaryExpression` `void` whose argument is numeric `Literal` `0` | `Identifier` `undefined` |
| R3-sequence | `ExpressionStatement(SequenceExpression [e1..en])` | `S(e1) … S(en)` spliced into the statement list |
| R4-and | `ExpressionStatement(LogicalExpression && (a, E))` | `IfStatement(a, Block[S(E)], null)` |
| R5-conditional | `ExpressionStatement(ConditionalExpression(a, B, C))` | `IfStatement(a, Block[S(B)], alt)`, where `alt` is the single `IfStatement` when `S(C)` is exactly one `IfStatement` (`else if`), else `Block[S(C)]` |

`S(X)`: a `SequenceExpression` becomes the concatenation of `S` of each element; `&&` becomes R4; `?:` becomes
R5; anything else becomes `ExpressionStatement(X)`. R1 and R2 apply inside every expression.

**Positions**:

- In a statement list (`Program.body`, `BlockStatement.body`, `StaticBlock.body`, `SwitchCase.consequent`):
  splice the expansion in place.
- As the **sole body** of `if` (consequent or alternate), `for`, `for-in`, `for-of`, `while` or `do`: wrap the
  expansion in a `BlockStatement` — for R3 **and** for R4/R5, even when the expansion is a single `IfStatement`.
  The plan's IC-05 risk calls for braces in single-statement positions, and the uniform rule avoids the dangling
  `else` hazard: `if (x) a && b(); else c();` must become `if (x) { if (a) { b(); } } else c();`, never
  `if (x) if (a) { b(); } else c();` (which would attach the `else` to the inner `if`). Record this
  clarification in the Activity Log; WP03's rewriter emits the same form.
- As the body of a `LabeledStatement`: leave R3 unchanged (contract). R4/R5 there: apply as in a sole-body
  position (block-wrapped). Note it in a code comment.
- Never: sequences in `for` headers, `return a, b`, arguments, arrow expression bodies; `a || E;`, `a ?? E;`,
  `void <anything but 0>`, `!<anything but numeric 0 or 1>`, `var`, nested assignments.

**R2 precondition**: `undefined` must resolve to no binding. Use the analysis (`analysis.bindings`): if **any**
binding named `undefined` exists in the program, throw `FidelitySetupError('a binding named undefined exists;
R2 normalisation would be unsound — stop and ask')`. Research found none, and WP03's rename script refuses
`undefined` as a new name, so this fails closed without needing per-site scopes.

**Shorthand**: the comparator (WP02) reads `{k}` as `{k: k}` and `{k = d}` as `{k: k = d}`. Implement it here as
part of normalisation: set `shorthand = false` on such properties and make sure the value is its own node
(it already is in ESTree). Count nothing for it.

**Order of work**: post-order (children first), so expressions inside nested functions are normalised before
their enclosing statements are expanded. The result must be **idempotent**: normalising a normalised AST changes
nothing and returns all-zero counts.

### Subtask T005 – `listedFormsLeft()` and the normaliser tests

**Purpose**: US1 scenario 5 says no listed form remains in the game source; WP05 onward enforce it.

**Steps**:

1. Export `listedFormsLeft(files)` where `files` is a `Map<path, sourceText>`. Parse each file, run the analysis,
   and return findings `{ kind: 'listed-form-left', file, line, column, message }` for every input form of the
   table above that the normaliser **would** rewrite (same predicates, same position rules, so labelled R3
   bodies are not reported). Message example: `R4-and: "&&" used as a statement`.
2. Export `locate(source, offset) → { line, column }` (1-based) and use it everywhere.
3. Tests in `tests/unit/game-fidelity.test.js`, `describe('normaliser (FR-015)')`. Use a structural equality
   helper that ignores `start`, `end`, `range`, `loc` and `raw`:
   - each contract example normalises to the parse of its canonical output:
     `n&&(a=1,b());` → `if (n) { a = 1; b(); }`;
     `x?y():z?w():v();` → `if (x) { y(); } else if (z) { w(); } else { v(); }`;
     `for(;;)i++,j--;` → `for (;;) { i++; j--; }`;
     `f(!0,void 0);` → `f(true, undefined);`;
   - dangling else: `if(x)a&&b();else c();` → `if (x) { if (a) { b(); } } else c();`;
   - idempotence on all of the above;
   - exclusions stay byte-for-byte structurally equal: `a||b();`, `a??b();`, `void f();`, `!2;`,
     `for(a=0,b=0;;);`, `function g(){return a,b}`, `h=()=>(a,b);`, `l:a,b;`;
   - `var undefined=1;f(void 0);` throws `FidelitySetupError`;
   - `listedFormsLeft` returns `[]` for every canonical output above and returns located findings for each
     minified input (assert the exact 1-based line and column of one multi-line example).

## Test Strategy

The tests above are required. They are the foundation the whole mission's proof stands on. Run
`npx vitest run tests/unit/game-fidelity.test.js tests/unit/derive-game-module.test.js`, then `npm run check`.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| The normaliser accepts more than the list | Exact predicates; the exclusion tests; WP02's mutation set adds "`\|\|` statement turned into `if`" and "rewrite done wrongly" |
| `analyze()` change alters the generator | Strictly additive; `--check` exit 0 is a hard gate |
| Dangling `else` | Uniform block wrapping in sole-body positions, tested |
| Slow reference derivation in tests | Memoised `loadReference()` |

## Definition of Done

- [ ] T001–T005 done and marked done (`spec-kitty agent tasks mark-status T001 T002 T003 T004 T005 --status done`).
- [ ] `src/game/saltline.js` unchanged; `node scripts/derive-game-module.mjs --check` exits 0.
- [ ] `npx vitest run tests/unit/game-fidelity.test.js` passes; `npm run check` green; `npm run lint` 0/0.
- [ ] `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json` prints nothing.
- [ ] Activity Log: baseline timings, both commits, the SHA-256, the `analyze()` note, the block-wrapping note.
- [ ] **SALT-002**: this WP changes nothing players receive. If the owner has granted a blanket waiver for this
  mission's tooling WPs (check this mission's Activity Logs), record a pointer to it; otherwise ask the owner for
  an explicit playtest waiver and record it verbatim with its reason. Unattended: park the WP with the exact
  unblock action ("owner: grant or refuse the SALT-002 playtest waiver for WP01").

## Reviewer Guidance

- Diff `scripts/derive-game-module.mjs`: only `export`, the optional `node` argument, `patternIdentifiers` and the
  `declarations` map. Run `node scripts/derive-game-module.mjs --check` yourself.
- Compare each normaliser predicate with contracts/syntax-rewrites.md. Anything wider is a rejection.
- Check the dangling-`else` test exists and the exclusions are structurally unchanged.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:14Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T17:49:38Z – claude-strata – shell_pid=218139 – T001 baseline green on this machine (lane-a): node v26.14.0, npm ci --ignore-scripts ok. npm run check green in 1m25s (vite build + biome 0/0 + 64 unit tests + 10 playwright tests). npm run check:boot green in 35.1s (NFR-005 limit 60s). Lane base HEAD 8a3882e4bc2bb4aa46fbf3c33ecf52deaa4f7ab6; main 13e56d5ae76edd985dfe4596cecb27f727f48477 (WP19 benchmark build). src/game/saltline.js sha256 b9d0e929380f029c9667f2e279045e2fee7f329eb5496010a19b8b56da9d92e9, 698388 bytes - both equal the research R1 table. node scripts/derive-game-module.mjs --check exits 0.
- 2026-12-06T17:49:41Z – claude-strata – shell_pid=218139 – T002 analyze() exported, plus the additive declaring-identifier link the fidelity check (WP02) and the rename script (WP03) need: bind(scope, name, kind, node) takes the declaring Identifier, patternIdentifiers(pattern) mirrors patternNames, and analyze() now returns a fourth field, declarations (Identifier node -> the binding its scope holds). Duplicates map to the binding declare() kept, so one name in one scope is always one binding. Strictly additive: node scripts/derive-game-module.mjs --check exits 0, tests/unit/derive-game-module.test.js passes unchanged (23 tests), biome clean. Generator output byte-identical.
- 2026-12-06T17:49:45Z – claude-strata – shell_pid=218139 – T004 clarification, recorded for WP03's rewriter: every expansion in a sole-body position (if consequent/alternate, for, for-in, for-of, while, do) is wrapped in a BlockStatement - for R3 as well as R4/R5, even when the expansion is a single IfStatement. So 'if(x)a&&b();else c();' becomes 'if (x) { if (a) { b(); } } else c();' and never the dangling-else form (plan IC-05). A labelled body keeps an R3 sequence unchanged (contract) but applies R4/R5 block-wrapped. R2 fails closed: any binding named undefined raises FidelitySetupError('a binding named undefined exists; R2 normalisation would be unsound - stop and ask'). Counting note: R3/R4/R5 counts are per rewrite applied, including forms nested inside an S(X) expansion, so they run higher than the statement-level counts in research R1 (reference module: R1 1086, R2 26, R3 1782, R4 607, R5 135; a second pass returns all zeros).
- 2026-12-06T17:49:48Z – claude-strata – shell_pid=218139 – T003/T005 done: tests/fixtures/game-reference.json pins sha256 b9d0e929..., 698388 bytes, 544 statements; loadReference() re-derives the module in memory from c27501f:index.html and refuses a drifted pin (FidelitySetupError -> exit 2 in WP02), memoised per process. listedFormsLeft() runs the same normaliser with a recorder, so its predicates and position rules are the normaliser's by construction; on today's src/game/saltline.js it reports 3636 forms, located 1-based. Gates: npx vitest run tests/unit/game-fidelity.test.js tests/unit/derive-game-module.test.js 54 passed; npm run lint 0/0; npm run check green (1m25s); git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json prints nothing; src/game/saltline.js unchanged.
- 2026-12-06T17:49:51Z – claude-strata – shell_pid=218139 – SALT-002: this WP changes nothing players receive - src/game/saltline.js is byte-identical (sha256 verified before and after) and the new code is tooling only. Waiver pointer: the blanket playtest waiver granted by the owner on the Kitty Conductor dashboard on 2026-12-06, recorded verbatim in this WP's Activity Log above ('give playtest waiver to all tasks I will playtest at the end'), scope WP01-WP18, with the owner's own playtest kept in WP19 (T091).
- 2026-12-06T17:50:13Z – claude-strata – shell_pid=218139 – Kitty Conductor run 45 (primary implement): implementation handed to review. WP01 is implemented, committed and handed to review. **What landed** (commit `39fc0d8`, lane branch `kitty/mission-readable-game-modules-01M9613X-lane-a`): - **`scripts/game-fidelity.mjs`** (new) — `loadReference()` re-derives the module in memory from `c27501f:index.html` and pins it against `tests/fixtures/game-reference.json` (sha256 `b9d0e929…`, 698,388 bytes, 544 statements), memoised per process; `FidelitySetupError`; `locate()` (1-based); `normaliseProgram()` implementing R1–R5 plus shorthand, idempotent; `statementExpansion()` (the contract's S(X)); `listedFormsLeft()`, which runs the same normaliser with a recorder so its predicates and position rules can't drift from the normalise…
- 2026-12-06T17:53:55Z – claude – Kitty Conductor run 46 (primary review): review: changes requested. I sent WP01 back to `planned` with changes requested. The only problem is one required test that checks far less than it claims to. **The problem:** at `tests/unit/game-fidelity.test.js:203`, the test is meant to confirm that `listedFormsLeft` finds no listed forms in each of the 14 already-canonical sources. But it builds its `Map` with the same key, `ok.js`, for every source, so only the last one is kept and scanned. The other 13 are never checked, which falls short of T005 ("returns `[]` for every canonical output above"). The fix is to give each source its own key. I scanned each of the 14 sources separately and all came back empty, so the code itself is correct and should pass the fixe…
- 2026-12-06T18:02:58Z – claude-strata – Kitty Conductor run 48 (rework implement): implementation handed to review. WP01 is back in review. The fix is done and moved through: - **Fix (review Issue 1)**: in `tests/unit/game-fidelity.test.js:203`, the canonical sources all used the map key `ok.js`, so only the last one was ever scanned. Each source now gets its own key (`ok-${index}.js`), and the test also asserts the map has all 14 entries. Committed as `6183b53`. - **Verification**: `game-fidelity.test.js` and `derive-game-module.test.js` pass (54 tests), and biome is clean. I left the production code unchanged, as the review expected. - **Handoff**: `move-task` first refused because subtasks T001–T005 were still unchecked. I marked them done, committed the status change on `feat/readable-game-modules` (…
- 2026-12-06T18:11:04Z – claude – shell_pid=253081 – Kitty Conductor run 50 (primary review): review: approved. I approved WP01 in review cycle 2, and it is now in `approved`. - **Cycle-1 issue is fixed:** In commit `6183b53`, `tests/unit/game-fidelity.test.js:203` now gives each canonical source its own map key (`ok-${index}.js`). The test also checks that the map holds all 14 sources, so `listedFormsLeft` is really run on every one. I left the settled points from cycle 1 alone. - **Checks I ran myself:** - `game-fidelity` and `derive-game-module` tests: 54 passed. - `node scripts/derive-game-module.mjs --check` reports "up to date (698388 bytes)". - `npm run check` is green: build, lint 0/0, 95 unit tests and 10 Playwright tests. - `git diff e033610` on the frozen files (`src/game/saltline.js`, `te…

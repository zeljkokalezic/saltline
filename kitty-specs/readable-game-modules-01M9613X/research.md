# Research: Readable game modules

Phase 0 of `/spec-kitty.plan`, 2026-12-06. The surveys parsed `src/game/saltline.js` with Vite's `parseAst`.
They used read-only scripts in the conductor scratch directory, which are not committed. Each result below
uses the Decision / Rationale / Alternatives format where a choice was made.

## R1 — What the game module contains

Measured on `src/game/saltline.js`: SHA-256 `b9d0e929380f029c9667f2e279045e2fee7f329eb5496010a19b8b56da9d92e9`,
698,388 bytes, 2,018 lines, unchanged since `046af36`.

**Overall shape**

| Item | Count |
|---|---|
| Top-level program statements | 3: two imports (`three`, `mergeGeometries`) and one arrow IIFE |
| IIFE body statements | 544 |
| Of these, `FunctionDeclaration` | 360 |
| Of these, `var` statements | 122 |
| Of these, `ExpressionStatement` | 59 |
| Of these, `for…of` | 2 |
| Of these, block | 1 |
| Top-level names in the IIFE | 868 |

**Bindings**

| Item | Count |
|---|---|
| Functions (all kinds) | 1,588 |
| Parameters | 3,144 |
| Variable declarators | 7,427 |
| Classes | 11 |
| Catch parameters | 31 |
| Statements (all depths) | 10,445 |

Local bindings to name: about 11,000. This is an estimate: some declarators are destructuring patterns
holding several bindings.

**Minifier forms (FR-015)**

| Form | Count |
|---|---|
| `!0` / `!1` | 1,086 |
| `void` expressions | 26 |
| Comma-sequence expression statements | 1,472 |
| Logical-expression statements (`&&` and `\|\|`; only `&&` is rewritten) | 278 |
| Conditional-expression statements | 60 |

**Other forms (stay as they are)**

| Form | Count |
|---|---|
| Assignments nested in expressions | 381 |
| `var` statements (all depths) | 123 |
| `let`/`const` statements | 3,720 |
| Shorthand properties: object literals | 2 |
| Shorthand properties: destructuring patterns | 1 |
| `ParenthesizedExpression` nodes (`parseAst` does not preserve parentheses) | 0 |

**Data**: template literals total 122,385 bytes, mostly GLSL. Statements 40–67 assign surface shaders as
`Tn.<material> = \`…\``. String literals total 39,920 bytes.

**Absent**: no `eval`, `with`, `arguments`, `Function` or `constructor.name`.

**Original module boundaries.** esbuild emitted each source module's statements contiguously, in
evaluation order. Three kinds of evidence survive:

- nine `br(<ns>, {…})` namespace objects, at statements 20, 38, 89, 226, 255, 293, 321, 448 and 494. Each
  exports `create` and `showcase`; 38 also exports `applyPatch`, 89 exports `PROP_SIZES` and `register`
  (the props registry), and 494 exports `TUNE` (weapon tuning);
- the props registration calls `_i("container20", …)` and others, at statements 142–156;
- the boot and test-hook block, at statements 529–543: `window.__frames`, `__ready`, `__fatal`, `__errors`,
  the `console.error` wrapper, `window.__G` and the final `QC()` boot call.

The esbuild helpers `_M = Object.defineProperty` and `br` are still part of the game code; they build those
namespace objects.

**Decision**: split along these recovered boundaries (IC-07).
**Rationale**: the original authors' modules already worked under ES-module semantics, in this order. They
are cohesive by construction, and contiguous ranges keep the evaluation order trivially equal.
**Alternatives considered**:
- free regrouping by subsystem, which risks evaluation-order and write-across-module problems (R4);
- one file per top-level function, which gives hundreds of files and no subsystem view.

## R2 — The five listed rewrites are exact equivalences (FR-015)

Each rewrite is behaviour-identical under ECMAScript semantics, given the stated preconditions:

1. **`!0` → `true`, `!1` → `false`.** `!` applied to a numeric literal is `ToBoolean`, then negation. Both
   are side-effect free and constant, so the values are identical.
2. **`void 0` → `undefined`.** `void` evaluates its operand (`0`, no effect) and yields undefined. The
   identifier `undefined` resolves to the global's non-writable property *only if no binding named
   `undefined` is in scope*. The game source is module code; the rewrite script and the fidelity check both
   verify through scope analysis that the name resolves to nothing local. Only `void 0` is rewritten:
   `void <other expr>` keeps its operand's side effects and stays.
3. **Comma-sequence expression statement `a, b, c;` → `a; b; c;`.** In statement position the completion
   value is discarded. Evaluating `a`, then `b`, then `c` left to right is exactly the sequence's
   evaluation. When the statement is the sole body of `if`/`else`/`for`/`while`/`do`/labelled statements,
   the result is wrapped in a block. A block holding only expression statements creates no bindings, so the
   new scope is empty and harmless.
4. **`a && E;` → `if (a) { E; }`.** As a statement, `a && E` evaluates `a`, converts it with `ToBoolean`,
   and evaluates `E` only if truthy. The result is discarded. That is precisely `if (a) E`. A chain
   `a && b && E` parses as `(a && b) && E`, which gives `if (a && b) { E; }`. If `E` is itself a sequence
   or a listed form, it is expanded recursively inside the block.
5. **`a ? B : C;` → `if (a) { B; } else { C; }`.** As a statement, the same argument applies. Nested
   conditionals in `C` produce `else if`. `B` and `C` are expanded recursively.

`a || E;` is semantically `if (!a) E;` but is not on the owner's list (DM-01M962X7TA3MW8QXNJJQJY18Z6), so it
stays as it is. `var` → `let`/`const` is excluded because it changes hoisting, the temporal dead zone,
block scoping and per-iteration closure capture.

**Decision**: the rewrite script emits one canonical output form (contracts/syntax-rewrites.md). The
fidelity check normalises both sides into that form before comparing, and separately reports any listed
form left in the source.
**Rationale**: with a single canonical form, the normaliser is the same code as the rewriter's
specification, and correctness is a parallel walk. Normalising both sides keeps the check symmetrical.
The separate scan enforces US1 scenario 5.
**Alternatives considered**:
- accepting any equivalent statement form (for example braces optional), which makes the check accept
  more than the list;
- checking rewrites by executing both versions, which proves nothing beyond the inputs tried.

## R3 — How to prove "form only" for the whole game (FR-006)

**Decision**: AST alpha-equivalence of the *linked* game source against the reference IIFE body, after
rewrite normalisation (contracts/fidelity-check.md). In outline:

- **What must match exactly**: node types, operators, literal values (numbers compared by value, strings
  by value, template quasis by raw text, regex by pattern and flags), non-computed property keys and
  `kind` fields (`var`/`let`/`const`, `get`/`set`/`init`).
- **Binding identifiers**: compared through a one-to-one map between reference bindings and source
  bindings, built during the walk. A mismatch is a finding.
- **Free names** (`window`, `Math`, `document`, …): must be equal. Imports of `three` and
  `three/addons/utils/BufferGeometryUtils.js` are identified by source and imported name.
- **Ignored**: comments and whitespace, which are not in the AST.

**Rationale**: it covers 100% of the code, unlike screenshots and replays. It is independent of how a step
was done, so hand edits after the mission are judged the same way. It needs only the parser and the scope
analyser that the repository already has.

**Alternatives considered**:
- *Byte-reproduce the source from committed maps.* This proves the scripts are deterministic, not that
  hand edits are equivalent, and it fails on the first legitimate hand edit.
- *Minify both sides and compare.* Minifier output depends on declaration order and names, so it is
  unstable.
- *Rely on the safety net alone.* The spec rejects this: the screenshots and replays reach only part of
  the game.
- *Tests that execute both versions.* Coverage is limited to the inputs tried.

**Reference source.** **Decision**: re-derive the reference in memory with
`deriveGameModule(extractParts(readCapture('c27501f')).script)`, and require its SHA-256 to equal the
pinned value in `tests/fixtures/game-reference.json`. If it differs, the check fails closed.
**Rationale**: this keeps the capture → generator → reference chain tested. FR-007 keeps the generator as
the record, and the test proves the record still holds. It also avoids committing a second 698 KB copy.
**Alternative considered**: `git show 046af36:src/game/saltline.js`. It is equally git-dependent but tests
nothing about the generator.

## R4 — IIFE to ES modules: what the split must respect

| Aspect | IIFE body today | ES modules after split | Rule for the split |
|---|---|---|---|
| Function declarations | Hoisted and initialised on IIFE entry | Initialised at module instantiation, before any module evaluates | Position-free: may move to any module |
| `var` | Hoisted, `undefined` until its statement runs | Same within the module; importers see `undefined` until the owning module evaluates | Non-function statements keep the reference order across the linked program |
| Writes to a top-level binding | Allowed from anywhere | Imports are read-only; writing raises `TypeError` | Every *write* reference to a top-level binding must be in its declaring module (the split script refuses otherwise). Member writes `x.y = …` are fine |
| Evaluation order | Statement order | Depth-first post-order of imports from the entry, each module once | The linked order must equal the reference order. The fidelity check links exactly like the engine |
| Strict mode, `this` | Module (strict) since three-from-npm; arrow IIFE, so `this` is undefined | Module top-level `this` is undefined | Equal |
| Cycles | n/a | Allowed; a module in progress is skipped | Safe only when the cycle-closing edge reaches function declarations. Checked by the linked-order comparison |

**Decision**: modules are contiguous reference ranges (R1), plus freely placed function declarations. The
entry file imports modules in evaluation order, followed by the boot statements.

## R5 — Names that are observable (spec edge case)

- **`.name` reads.** All 30 non-assignment `.name` member reads were inspected. They read data objects:
  `quality.name`, `material.name`, weapon and bone names, the `X.name`/`ve.name` HUD label, and
  `this.name` used as a table key (`Gi[this.name]`). The surrounding code shows no function or class
  objects at these sites. IC-02 re-checks each of the 30 by resolving the object, and records the
  result. `constructor.name` does not appear.
- **Stack traces.** These carry function names only on error paths, for example
  `console.error(\`[boot] module "${h}" failed: ${x.stack}\`)`. Every check requires zero errors, so no
  passing run can observe them.
- **`Function.prototype.toString`.** Not used. Function arity is unaffected by renames.
- **Test hooks.** `window.__G` and `window.__setShot` are property names, which are never renamed (FR-005).
  The replay paths (`player.pos.x` and others) are property paths.
- **Shorthand.** 3 sites. Renaming a binding used in shorthand would change the property key, so the
  rename script expands `{a}` to `{a: newName}`, and the check treats `{k}` as `{k: k}`, comparing the key
  literally.

**Decision**: renames are accepted for every binding. The fidelity check's report lists any binding whose
reference name appears as a string literal anywhere in the reference. This is an early warning for
reflection; none is expected.

## R6 — Order of naming vs splitting

**Decision** (DM-01M9630Q3ASKJKFQFJ466Q8HAF): name the 868 top-level bindings in the single file, then
split, then name the locals per module group in parallel lanes.
**Rationale**:
- The rename script never has to rename across files.
- The split's import lists are readable from the start.
- Local renames touch only their own file, so lanes do not conflict.
- Naming the top level also surfaces the subsystem of each statement, which seeds the split layout.

**Alternative considered**: split first, then name everything per module, as the spec diagram did before the
analyze amendment. This needs cross-module renames (exports and importers) and produces merge conflicts between
parallel lanes.

**Note (analyze, 2026-12-06; analysis I1)**: `/spec-kitty.tasks` later put every game step, including the local
naming WPs, in one sequential lane, because the tooling and game WPs overlap in owned files (tasks.md "Lanes").
The first rationale still holds: no rename crosses files. The parallelism is given up.

## R7 — Name quality and coverage (NFR-006)

**Decision**: `tests/fixtures/conventional-names.json` is the authority, with at most 20 entries, and the
README mirrors it. Draft list: `i`, `j`, `k`, `n`, `x`, `y`, `z`, `t`, `dt`, `id`, `a`, `b`, `uv`, `gl`.
IC-02 finalises the list and must not exceed 20 entries.

`binding-names.test.js` fails when a binding meets either condition:

- it keeps its reference name and that name is not on the list;
- its name has at most 2 characters and is not on the list.

**Rationale**: the first rule is exact, because the fidelity map knows each binding's reference name. The
second stops renames to other cryptic short names. Descriptiveness beyond that is a review judgement, made
in each naming WP's review.

**Amendment (analyze, 2026-12-06; analysis C1, decision DM-01M966963WCFHJX3JM026HD4TY)**: the two rules
above miss a binding that keeps a minified name which is also on the list. On the generated module that is
2,428 of 11,423 declared bindings (21%): `i` 447, `t` 446, `n` 401, `a` 277, `y` 194, `x` 187, `b` 179,
`z` 126, `j` 87, `k` 76, others 8. A third rule closes the gap: such a binding is reported as
`kept-conventional` and must be renamed, or accepted either automatically (an `i`/`j`/`k` `for` loop
counter) or by a record with its role in `tests/fixtures/kept-names/<scope>.json` (one file per naming
scope, so independent naming WPs never share a file), keyed by the pinned reference offset. contracts/fidelity-check.md "The name report" has the exact rule.

## R8 — Lint for the game source (FR-011, NFR-008)

The lint volume is **not measured**. Planning tried to run Biome on a scratch copy outside the repository,
and the run required an approval that unattended planning cannot get.

**Decision**: IC-04 measures it first (`biome lint` on the formatted file, counted per rule). A rule is
turned off for `src/game/**` only (a Biome `overrides` entry) when either:

- its fix would change behaviour or produce a form the fidelity check rejects;
- it reports code that C-003 or C-004 forbids changing.

Each exception is listed with its reason in `biome.json` and the README. Expected candidates:

- `noVar`, `useConst`;
- `noAssignInExpressions`, `noCommaOperator`, `noParameterAssign`;
- `useOptionalChain` (it is unsafe because it changes truthiness);
- `noUselessUndefinedInitialization`, `useTemplate`, `noUselessElse`.

Unused bindings stay (C-003). For `noUnusedVariables` and `noUnusedFunctionParameters`, choose per rule
between turning the rule off for `src/game/**` and a `biome-ignore` comment per site whose text doubles as
the FR-009 marker. IC-04 records which.

**Rationale**: new game code keeps the project style. The exceptions are documented, never silent.

## R9 — Benchmark baseline (FR-012)

`scripts/bench-compare.mjs` compares only the capture (`c27501f`) against `dist/`.

**Decision**: add `--baseline <dir>`. It serves a built directory, for example the pre-mission `dist`
built from `main`, in place of the capture page. The alternating runs, thresholds, validity checks and
report stay the same. The report labels the target `baseline`. Without the option, behaviour is unchanged.
**Rationale**: FR-012 compares the current build and the restructured build. The pre-mission build is
already known to pass against the capture (three-from-npm), so comparing directly against it is the
tightest test of this mission.
**Alternative considered**: two separate capture-vs-build runs, comparing their deltas. These are noisier
because drift is not shared between runs.

## R10 — Supply chain (DIRECTIVE_051)

- No dependency is added, upgraded or removed (NFR-009). `package-lock.json` must not change.
- Installs stay `npm ci --ignore-scripts`, so no lifecycle scripts run.
- Node: `.nvmrc` 26 and `engines >=26` are unchanged. The three-from-npm mission recorded Node 26 as the
  Active LTS line on 2026-12-05; this mission introduces no skew.
- No security-impacting dependency decision is made, so no adversarial-squad pass is required. This is
  recorded rather than silently skipped.

## R11 — Performance (SALT-003)

- The build minifies and bundles every module into one chunk, so binding names and module count do not
  reach players.
- The rewrites produce statements that minify to the same or equivalent code.
- No rendering logic changes. The stats project pins draw calls (494) and triangles (2,902,527) exactly.
- Frame time is measured by the owner's benchmark against the pre-mission build (R9). The three-from-npm
  note (p99 about 7% higher on the swapped build, within run noise) is compared against both earlier
  numbers in IC-12.

## Open items

None. Both planning questions were answered by the owner (DM-01M962X7TA3MW8QXNJJQJY18Z6,
DM-01M9630Q3ASKJKFQFJ466Q8HAF). R8's measurement is an implementation step with a fixed decision rule; it
is not an open decision.

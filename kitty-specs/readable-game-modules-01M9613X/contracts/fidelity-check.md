# Contract: the game fidelity check

Covers FR-006, FR-004, FR-005, NFR-006, SC-004, SC-006 and US3.

**Implementation**: `scripts/game-fidelity.mjs`, which is both a library and a CLI.
**Tests**: `tests/unit/game-fidelity.test.js` and `tests/unit/binding-names.test.js`.

## Interfaces

```
node scripts/game-fidelity.mjs [--entry src/game/saltline.js] [--json] [--max-findings <n>]
npm run check:fidelity
```

Exit codes:

- `0`: no blocking finding;
- `1`: at least one blocking finding;
- `2`: setup error (the reference hash differs, a parse error, an unknown option).

Library:

- `checkGameFidelity({ files?: Map<path, source>, entry?: string }) → { ok, findings, stats, bindingMap }`.
  `files` overrides disk reads, so the tests can run mutations in memory.
- `listedFormsLeft(files) → findings[]`.

Output: one line per finding, `file:line:column  kind  message (expected X, got Y; reference offset N)`,
then a summary:

- statements compared;
- functions matched;
- bindings mapped;
- normalised rewrites, counted per kind;
- unrenamed bindings.

## Reference

1. Run `deriveGameModule(extractParts(readCapture('c27501f')).script).code`.
2. Its SHA-256 must equal `tests/fixtures/game-reference.json.sha256`. Otherwise exit 2: "reference
   drifted; the generator or the capture changed".
3. Parse it and take the IIFE body's 544 statements, plus the two imports. Run `analyze()`, the scope
   analyser exported from `scripts/derive-game-module.mjs`.

## Linking the game source

1. Start at the entry.
2. Follow relative `import` declarations in source order, depth first, and emit each module after its
   imports. A module that is already emitted, or in progress, is skipped (ES module semantics).
3. Bare specifiers are allowed only for `three` and `three/addons/utils/BufferGeometryUtils.js`. Anything
   else is a `module-form` finding.
4. Allowed forms are listed in contracts/game-source.md. Any other import or export form is a
   `module-form` finding.
5. Drop the import declarations and unwrap `export <declaration>`. The result is the **linked program**.
6. Resolve each module with `analyze()`. An imported local binding resolves to the exporting module's
   top-level binding, matched by name. All imports of the same `three` name resolve to one external
   binding.
7. Every write reference (assignment, update or `for-in`/`for-of` target, destructuring target) to a
   top-level binding in a module other than the declaring one is a `cross-module-write` finding.

## Normalisation (both sides)

- Apply the five rewrites from contracts/syntax-rewrites.md exhaustively, producing the canonical form.
  Normalisation is idempotent.
- A shorthand property `{k}` / `{k = d}` is read as `{k: k}` / `{k: k = d}`. The key is compared as a
  property key and the value as an identifier.
- Not normalised (they must match exactly):
  - `var`/`let`/`const`;
  - `||` statements;
  - optional chaining;
  - template structure;
  - `function` vs arrow;
  - declaration grouping (`var a, b` vs `var a; var b`).

## Comparison

1. **Top-level statements.**
   - Split both sides into function declarations and other statements.
   - Other statements are compared pairwise, in order. A length mismatch gives `missing`/`extra`
     findings at the first unmatched index.
   - Function declarations are matched as a set:
     1. compute an alpha-normalised fingerprint of each function, with bound names replaced by
        de Bruijn-style indices and references to top-level bindings replaced by a placeholder;
     2. pair functions with equal fingerprints by their relative order;
     3. compare each pair fully (step 2).

     An unpaired function is a `missing`/`extra` finding.
2. **Node walk.** Walk each pair in parallel:
   - **Node type**: must be equal (`node-type`).
   - **Operators**: `operator`.
   - **Literals**: numbers by value, strings by value, booleans and null by value, regex by
     pattern+flags, template quasis by `raw` (`literal`).
   - **Property keys**: non-computed `Property`/`MethodDefinition`/`PropertyDefinition`/`MemberExpression`
     keys, by name (`property-key`).
   - **Declaration kind**, `async`, `generator`, `static`, `computed`, `optional`, `prefix` and property
     `kind`: `declaration-kind`.
   - **Identifiers in binding or reference position**: resolve both sides. If both resolve to bindings,
     the pair must be consistent with the one-to-one map; a new pair extends the map, and a conflict is a
     `binding-map` finding. If both are free, the names must be equal (`free-name`). If one is free and
     the other bound, that is a `binding-map` finding.
3. **Order of statements inside functions and blocks**: strict, with no reordering.

## The name report

For every source binding, the map gives its reference binding. A binding is `unrenamed` when its name
equals the reference name and is not on `tests/fixtures/conventional-names.json`. Until the binding-name
test is enabled, which happens at the end of IC-08, `unrenamed` is non-blocking and printed as a count.

`binding-names.test.js` also fails any binding name of at most 2 characters that is not on the list. The
list holds at most 20 entries, and the test asserts that.

`listed-form-left` lists any R1–R5 input form remaining in the source. It is blocking from IC-05 on.

## Required tests (mutation set, SC-006)

Each test applies one change to an in-memory copy of the game source. It expects a non-ok result whose
first finding points at the changed line, with the expected `kind`:

| Mutation | Expected kind |
|---|---|
| A numeric constant changed | `literal` |
| `+` → `-` | `operator` |
| A string changed | `literal` |
| A property name changed (`obj.health` → `obj.hp`) | `property-key` |
| `var` → `let` | `declaration-kind` |
| `if (a) { b(); }` → `if (!a) { b(); }` (a rewrite done wrongly) | `node-type` or `operator` |
| An `\|\|` statement turned into an `if` | `node-type` |
| Two non-function top-level statements swapped | `order` / `literal` / `binding-map` |
| A statement removed | `missing` |
| A rename that captures another binding (two bindings given the same name in one scope) | `binding-map` |
| A free global renamed (`Math` → `Mth`) | `free-name` |
| A top-level binding written from another module | `cross-module-write` |
| A module imported in the wrong order | `order` |
| An unsupported module form (`export default`) | `module-form` |

Plus:

- the identity case: today's module against the reference gives 0 findings;
- a renamed-only case: a consistent rename of a few bindings gives 0 blocking findings;
- a rewrite-only case: each of R1–R5 applied gives 0 blocking findings.

## Performance

A full run (derive, two parses, analysis, walk) must keep `npm run check` under 3 minutes (NFR-005).
Target: under 20 seconds.

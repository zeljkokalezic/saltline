# Contract: restructure scripts

Covers FR-004, FR-005, FR-015 and C-005.

Location: `scripts/restructure/`. These scripts are committed as the record of how the game source was
derived, like the generator. They are mechanical and fail closed. They never choose names: agents supply
the names (DM-01M961XNJYZNW627KVGSAQZ0KC).

All three scripts follow the same rules:

- they use Vite's `parseAst` and `analyze()` from `scripts/derive-game-module.mjs`;
- exit `0` on success; exit `1` on a refusal, printed as `file:line:column reason` and leaving no file
  changed; exit `2` on a usage error;
- writes are atomic (temp file, then rename);
- afterwards they run `biome format --write` on the touched files only;
- each ends by running the fidelity check (`--no-verify` skips this, and exists for the tests only).

## `rewrite-syntax.mjs`

```
node scripts/restructure/rewrite-syntax.mjs <file>... [--dry-run]
```

Applies R1–R5 as described in contracts/syntax-rewrites.md and prints the counts per rewrite.

## `rename-bindings.mjs`

```
node scripts/restructure/rename-bindings.mjs --map <name-map.json> [--dry-run]
```

Name map format:

```json
{ "file": "src/game/saltline.js", "sha256": "<of the file as read>", "renames": [ { "at": "120:15", "from": "Bg", "to": "propLibrary" } ] }
```

Rules:

- `sha256` must match the file, so a map is never applied to a different file version.
- `at` must point at the **declaring** identifier of a binding named `from`. Parameters, `catch`
  parameters, function and class names and pattern elements all count.
- Every reference resolved to that binding is renamed. Nothing else is touched: property keys, member
  names, strings, templates, comments and labels keep their text.
- A shorthand property or pattern that uses the binding is expanded: `{from}` becomes `{from: to}`, and
  `{from = d}` becomes `{from: to = d}`. The key keeps the old text.
- Refused when:
  - `to` is not an identifier name, is a reserved word, or is `undefined`, `NaN`, `Infinity`,
    `arguments` or `eval`;
  - `to` is already bound in the binding's scope, or in any scope between the binding and any of its
    references (capture);
  - any reference to another binding, a free global or an import with the name `to` sits inside the
    binding's scope and would be shadowed;
  - two renames in the map conflict;
  - the binding is an import or an export that other modules rely on. In that case, rename it in its
    declaring module and update its importers in the same run, only when every file involved is listed
    with `--also <file>`.
- The script prints the number of bindings renamed and the number of references changed.

## `split-modules.mjs`

```
node scripts/restructure/split-modules.mjs --layout scripts/restructure/layout.json [--dry-run]
```

Layout format:

```json
{ "entry": "src/game/saltline.js",
  "modules": [ { "path": "src/game/core/math.js", "covers": "maths helpers", "statements": [[150, 162]], "functions": ["clamp"] } ] }
```

Behaviour:

- Every top-level statement of the single file is assigned exactly once.
- A non-function statement may sit only in a contiguous range, and the ranges, taken in module order,
  must reproduce the source order.
- A function declaration may be listed in any module (`functions`).
- Statements not assigned to a module stay in the entry, after its imports. These are normally the boot
  statements.
- The script writes each module with the imports it needs:
  - `import * as THREE from 'three'` and `import { mergeGeometries } …` where used;
  - `import { a, b } from './x.js'` for each top-level binding referenced from another module;
  - `export` added to each declaration referenced elsewhere.
- The entry imports modules in layout order.
- Refused when:
  - any top-level binding is written outside its declaring module;
  - an import cycle would make the evaluation order differ from the layout order;
  - an export name collides;
  - a statement is unassigned or assigned twice;
  - a module exceeds 2,000 lines without being marked `"data": true` (NFR-007).

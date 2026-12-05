# Contract: game module generator

**Covers**: FR-003, FR-004, FR-006, FR-007, FR-011, FR-012; decisions DM-01M9381K910KFWE3T5ANN9JFN1 and DM-01M9384FQ236GZ2C2YD9F9N5Z8.

## Command

```
node scripts/derive-game-module.mjs [--commit <rev>] [--out <file>] [--check]
```

| Option | Default | Meaning |
|---|---|---|
| `--commit` | `c27501f` (`DEFAULT_COMMIT` from `extract-capture.mjs`) | Capture to derive from. |
| `--out` | `src/game/saltline.js` | Where to write the module. |
| `--check` | off | Do not write. Exit 0 if `--out` already equals the derived bytes; otherwise exit 1 and print the first differing offset. |

There is no npm script: `package.json` is owned by a different work package, and the generator runs only when the
generated module must change. It also exports `deriveGameModule(captureScriptText) → { code, renames, removed }`
for the unit tests.

## Input

- The captured game script, from `extractParts(readCapture(commit)).script`.
- The parser is Vite's `parseAst` (oxc), parsing the script as `sourceType: 'script'`. No new dependency.

## Processing rules

1. **Shape check**: the program is exactly one expression statement calling a parenthesised arrow function
   with a block body. Anything else → fail.
2. **Helpers**: find `var _M=Object.defineProperty` and the `br` declaration (the esbuild export helper).
   Keep both.
3. **Namespace**: find `var lt={}` and the single `br(lt,{…})` call. Read the getter table into
   `exportName ← minified`. Remove both statements.
4. **Library region**: find the three.js statements. These are the contiguous statements from the one after
   the `br(lt,…)` call up to and including the last statement that declares a getter-table target. Every
   statement in the region must be referenced only from within the region or through the getter table; a
   reference from outside to a non-exported binding → fail. Remove the region.
5. **Add-on**: find the function declarations whose bodies carry the
   `THREE.BufferGeometryUtils: .mergeGeometries()` and `.mergeAttributes()` messages. Expect exactly one each.
   The `mergeAttributes` function must be referenced only by the `mergeGeometries` function. Remove both.
   Every other reference to the `mergeGeometries` function's name is renamed to `mergeGeometries`.
6. **Scope-resolved renaming**: in the kept statements, every identifier reference that resolves to the IIFE
   top-level binding of a removed declaration is handled as follows:
   - a getter-table target → `THREE.<exportName>`;
   - `lt` → `THREE`, in exactly two forms: a static member read `lt.<Name>` (18 today) and the value of a
     non-shorthand object property, `{THREE:lt}` (2 today);
   - the add-on function → `mergeGeometries`;
   - anything else, any write, any computed `lt[...]` access, or any shorthand/property-key use that would
     change meaning → **fail** with the binding name and offset. This is FR-011 stop-and-ask, and it is never
     auto-handled.
7. **Splice**: build the output by copying the captured text and applying the removals and renames in offset
   order. No other byte changes. No re-printing, formatting or minification.
8. **Prefix**: the header comment, then the two import lines, then the spliced IIFE text. The newline style is
   `\n`. The file ends exactly as the captured script ends.
9. **Self-checks before writing**:
   - the output parses as `sourceType: 'module'` with 0 errors;
   - the output contains none of the removed declarations' names as references (re-resolve);
   - the output contains no `REVISION="180"`-style three.js marker.

   Any failure → exit 1 and write nothing.

## Output guarantees

- Deterministic: the same capture gives the same bytes on every machine and Node version that runs Vite 8.
- The rename table and removed regions are printed with `--verbose` (counts per export) for review.

## Tests (`tests/unit/derive-game-module.test.js`; shell and stylesheet checks in `tests/unit/fidelity.test.js`)

- **Regeneration**: `deriveGameModule(capture).code` equals the committed `src/game/saltline.js` byte for byte.
  It replaces "public/game/saltline.js equals capture bytes".
- **Rename table**: 89 export renames plus `lt` and the add-on. Every name is a real `three@0.180.0` export, read
  from the installed package's namespace keys at test time. The rename count total is 797.
- **Fail-closed fixtures**: small synthetic IIFE inputs that make the generator fail:
  - a game write to a three.js binding;
  - a reference to a non-exported library helper;
  - a computed `lt[x]`;
  - a missing add-on message.
- **Shell**: `index.html` loads exactly one `<script type="module" src="./src/game/saltline.js">` after the
  `#app` markup, and no classic game script.
- **Stylesheet**: the existing CSS byte checks (source and `dist/`) are unchanged.

## Retirement

When a later mission starts hand-editing the game module, it replaces the regeneration test with its own fidelity
strategy. The generator stays as the record of how the module was first derived.

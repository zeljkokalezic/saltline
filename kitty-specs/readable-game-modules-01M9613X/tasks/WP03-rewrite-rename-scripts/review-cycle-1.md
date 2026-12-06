---
affected_files: []
cycle_number: 1
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-06T19:13:25Z'
reviewer_agent: user
wp_id: WP03
---

# WP03 review, cycle 1: changes requested

First review of this WP, so there are no earlier issues to re-check.

What is good: the structure follows contracts/restructure-scripts.md and syntax-rewrites.md closely. `npx vitest run` on the
two test files passes (93 tests) and `npx biome check scripts/ tests/unit/` is clean. `package-lock.json`, `src/game/`
and `kitty-specs/` are unchanged. Running `rewriteSource` in memory on `src/game/saltline.js` gives 0 refusals and
the counts in the commit message (R1 1086, R2 26, R3 1782, R4 607, R5 135). The capture case from the reviewer
guidance is refused: renaming an outer `a` to `count` while an inner function declares `count` and reads `a`. A
name swap (`a`→`b`, `b`→`a`) works, and so does a later hoisted `var` named like `to`.

## Issue 1 (blocking): a local that shares an export's name is treated as the export (rename-bindings.mjs)

`renameInSources` decides that a binding crosses a module boundary by **name**:
`exportedNames(runOf(ctx, label)).has(binding.name)` (rename-bindings.mjs around line 579). Any inner binding with
the same name as an exported top-level binding, such as a parameter or a local, goes through `renameAcrossModule`.
That function then rewrites every importer's `import { name }` even though the exported declaration itself is
never renamed. No refusal is raised, because the per-file resolution check passes in each file on its own.

Reproduction (pure function):

```js
core.js: "export function clamp(v){return v;}\nexport function other(clamp){return clamp;}\n"
game.js: "import { clamp } from './core.js';\nclamp(1);\n"
map: file core.js, rename the PARAMETER `clamp` of `other` (at its declaring identifier) to `limit`, also: ['game.js']
```

Result: no refusals.
`core.js` → `export function clamp(v){return v;}\nexport function other(limit){return limit;}\n` (the export keeps its name)
`game.js` → `import { limit } from './core.js';\nlimit(1);\n`. This is a broken import, because core.js has no `limit` export.

Without `--also`, the same map is refused with "crosses a module boundary", even though renaming the parameter is
purely local. Minified code reuses short names in inner scopes all the time, so this will come up once the game is
split into modules (WP08 onward).

Fix: decide "exported" by binding identity, not by name. Resolve the exported identifier that `exportedNames`
returns to its binding (`analysis.declarations.get(...)`, or the reference's binding for an `export { x }` list
entry), and take the cross-module path only when that binding is the one being renamed. Add a test in
`tests/unit/restructure-rename.test.js` for the case above. Expected: only the parameter and its references change,
`game.js` is untouched, and no `--also` is required.

## Issue 2 (blocking, small): R1/R2 are not applied when the unary is a whole operand of an expansion (rewrite-syntax.mjs)

contracts/syntax-rewrites.md says "R1 and R2 also apply inside every expression produced". `renderRange` drops any
edit whose range equals the rendered range (`edit.start !== start || edit.end !== end` in `inside`). So an R1/R2
site that is the entire `&&` test, a whole `?:` branch or a whole sequence element is left as it was. The
post-rewrite `listedFormsLeft` check then refuses the run. Reproductions (`rewriteSource`):

- `!0&&f();` → `if (!0) { f(); }` plus the refusal "a listed form is left after the rewrite: R1-bool"
- `a&&!0;`, `x?!0:!1;`, `a?void 0:f();` and `a&&(b,!0);` behave the same way

The failure is fail-closed (nothing is written) and the current game has no such site, which is why the in-memory
run on saltline.js is clean. But these are listed forms in listed positions that the script refuses instead of
rewriting, and WP01's normaliser rewrites them. Fix: let an edit whose range equals the rendered range replace the
whole rendering. For example, in `renderRange`, return the unary edit's text when one covers exactly
`[start, end]`, or check `unaryRewrite(expression)` first in `statementsOf` and `ifText`. Add these inputs to
`CASES` in `tests/unit/restructure-rewrite.test.js` so the consistency-with-normaliser test covers them.

## Non-blocking follow-ups (fix if convenient, not required for approval)

- rename-bindings.mjs `main`: labels are relative to `REPO_ROOT`, but `written` uses `resolve(name)`, which resolves
  against the current working directory. Run from a subdirectory, a repo-internal file would be written to the wrong
  path. Use `resolve(REPO_ROOT, name)`.
- rename-bindings.mjs `main`: `wanted` adds the map JSON itself (`mapPath`) to `files`. This is harmless today
  because importer scanning filters `.js`, but it is unexpected. Drop it.
- shared.mjs: `formatFiles` and `assertFormatable` duplicate the skipped-path check and its message. `formatFiles`
  could call `assertFormatable`.

## Anti-pattern checklist

1. Dead code: PASS. The scripts are CLIs by design; `buildParents`/`patternIdentifiers` are used by rename-bindings and reserved for WP04.
2. Synthetic-fixture test: PASS. The tests call `rewriteSource`/`renameInSources` and the CLIs.
3. Silent empty return: PASS. `readMap` returns `[]` only after pushing a refusal; the `gameSources` catch on a missing dir is documented.
4. FR coverage: FAIL for FR-004/FR-005 (Issue 1: wrong output for a shadowing local of an exported name, untested), PASS otherwise.
5. Frozen surface: PASS. No change to src/game, package-lock.json or kitty-specs.
6. Locked decision: PASS. No new dependency; Vite `parseAst` only; no names chosen by the scripts.
7. Shared-file ownership: PASS. Only files under `scripts/restructure/` and the two owned tests; WP04 will add `split-modules.mjs` beside `shared.mjs`.
8. Production fragility: PASS. `applyEdits` throws only on an internal overlap, with a documented fail-loud reason.

Dependency note: WP04 and WP05 depend on WP03. If `shared.mjs` exports change while fixing this, WP04's implementer should rebase.

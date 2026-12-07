---
work_package_id: WP03
title: Rewrite and rename scripts
dependencies:
- WP02
requirement_refs:
- C-005
- FR-004
- FR-005
- FR-015
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
subtasks:
- T013
- T014
- T015
- T016
- T017
- T018
phase: Phase 2 - Restructure tooling
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: scripts/restructure/
create_intent:
- scripts/restructure/shared.mjs
- scripts/restructure/rewrite-syntax.mjs
- scripts/restructure/rename-bindings.mjs
- tests/unit/restructure-rewrite.test.js
- tests/unit/restructure-rename.test.js
execution_mode: code_change
model: ''
owned_files:
- scripts/restructure/**
- tests/unit/restructure-rewrite.test.js
- tests/unit/restructure-rename.test.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP03 – Rewrite and rename scripts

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
- **Execution worktree**: the mission's single sequential lane (see tasks.md "Lanes"). Trust the path printed by
  `spec-kitty agent action implement WP03 --agent <name>`. This WP depends on WP02 (the fidelity check).
- **Ownership note**: `owned_files` lists `scripts/restructure/**` because the directory is the restructure's
  record and the lane needs one owner chain. In practice this WP creates only `shared.mjs`, `rewrite-syntax.mjs`
  and `rename-bindings.mjs`; `split-modules.mjs` is WP04's and `layout.json` is WP08's.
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

Two committed, mechanical scripts that later WPs use on the game. **They never choose names**: agents supply
names in a map (DM-01M961XNJYZNW627KVGSAQZ0KC, C-005). They refuse rather than guess.

- `scripts/restructure/rewrite-syntax.mjs` applies exactly the five listed rewrites (FR-015,
  contracts/syntax-rewrites.md) and emits the canonical form WP01's normaliser defines.
- `scripts/restructure/rename-bindings.mjs` renames bindings from a name map, scope-safely, touching nothing but
  binding identifiers (FR-004, FR-005).
- Both: exit `0` success, `1` refusal (printed as `file:line:column reason`, **no file changed**), `2` usage error;
  atomic writes; format the touched files; end with the fidelity check; `--dry-run`.

**No game file changes in this WP.** The scripts are run on the game in WP05 onward.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/contracts/restructure-scripts.md` (**authoritative**);
- `kitty-specs/readable-game-modules-01M9613X/contracts/syntax-rewrites.md` (**authoritative**);
- `kitty-specs/readable-game-modules-01M9613X/research.md` R2 (proofs), R5 (shorthand);
- `scripts/game-fidelity.mjs`: `checkGameFidelity`, `listedFormsLeft`, `normaliseProgram`, `locate`, and the
  block-wrapping clarification recorded in WP01's Activity Log (sole-body expansions are always block-wrapped);
- `scripts/derive-game-module.mjs`: `analyze()` returning `{ top, references, bindings, declarations }`.

Conventions shared with the rest of the mission:

- `line:column` are **1-based** everywhere (maps, refusals, fidelity output).
- Name maps are transient and never committed. Example:
  `{ "file": "src/game/saltline.js", "sha256": "<of the file as read>", "renames": [ { "at": "120:15", "from": "Bg", "to": "propLibrary" } ] }`.
- Parser: Vite's `parseAst` only; no new dependency.
- `scripts/**` and `tests/unit/**` are linted with warnings fatal.

## Subtasks & Detailed Guidance

### Subtask T013 – `scripts/restructure/shared.mjs`

**Purpose**: One implementation of the conventions all three scripts share (WP04's split script imports it too).

**Provide**:

1. `class Refusal extends Error` with `file`, `line`, `column`, `reason`; `printRefusals(list)` prints
   `file:line:column reason` lines.
2. `parseArgs(argv, spec)`: a tiny parser for `--flag`, `--option value` and repeated options (`--also` may repeat);
   unknown options or a missing value → usage error (exit 2 with the usage text).
3. `writeAtomic(path, text)`: temp file in the same directory, then `rename`.
4. `formatFiles(paths)`: run the project's Biome (`node_modules/.bin/biome format --write <paths>` through
   `execFileSync`, no shell). **Biome ignores files outside `biome.json` `files.includes`.** Before WP05,
   `src/game/**` is not included. So `formatFiles` must first check each path against the `includes` globs of
   `biome.json` and fail with a usage error (exit 2) for a path Biome would skip, unless `--no-format` was given.
   Never let a skipped format pass silently.
5. `verifyFidelity()`: run `checkGameFidelity()` in-process and print its summary.
6. `commitOrRollBack({ originals, written })`: the scripts follow one order — compute everything in memory →
   refusals? exit 1 with nothing written → write atomically → format → fidelity → on any failure after writing,
   restore every touched file from `originals` and exit 1 with the findings. So "no file changed" holds even when
   the fidelity check is what fails.
7. Test seams: `--no-format` and `--no-verify` (documented "for tests only"; WP05+ never pass them).

### Subtask T014 – `rewrite-syntax.mjs`: R1 and R2

**Steps**:

1. CLI: `node scripts/restructure/rewrite-syntax.mjs <file>... [--dry-run] [--no-format] [--no-verify]`. Export a
   pure function `rewriteSource(text, { file }) → { code, counts, refusals }` for the tests; the CLI wraps it.
2. Parse, run `analyze(program)`, and collect expression edits:
   - `UnaryExpression` `!` on a numeric `Literal` `0` → `true`, `1` → `false` (R1);
   - `UnaryExpression` `void` on numeric `Literal` `0` → `undefined` (R2).
3. **R2 precondition**: if any binding named `undefined` exists in the file, refuse every R2 site with a refusal
   naming that binding (stricter than per-site, and fail-closed; WP01's normaliser does the same).
4. **Token safety**: if the character before the replaced range or after it is an identifier character, pad with a
   space (`typeof!0` → `typeof true`). The formatter tidies the spacing afterwards.

### Subtask T015 – `rewrite-syntax.mjs`: R3, R4 and R5

**Purpose**: Statement-level expansions, emitting text whose parse is exactly WP01's canonical AST.

**Design** (avoids overlapping edits):

- Compute all edits on one AST. Build replacement text with a recursive `render(start, end)` that copies the
  source slice and applies every edit nested inside it (inner R1/R2 edits, inner statement expansions inside
  arrow or function bodies). Apply only the outermost edits to the file.
- `S(X)` returns a list of statement texts:
  - `SequenceExpression` → concatenation of `S(e)` for each element;
  - `LogicalExpression &&` → `if (<render(a)>) { <S(E) joined> }`;
  - `ConditionalExpression` → `if (<render(a)>) { <S(B)> } else <alt>`, where `<alt>` is the single `if` text
    when `S(C)` is exactly one statement produced by R4/R5 (giving `else if`), else `{ <S(C)> }`;
  - anything else → `<render(X)>;`.
- **Statement-start hazards**: an expression statement cannot start with `{`, `function`, `class`, `let [` or
  `async function`. When `render(X)` starts with one of those, emit `(<render(X)>);`. Example:
  `a&&({b}=c)` → `if (a) { ({ b } = c); }`.
- **Positions** (identical to WP01):
  - in a statement list: replace the statement with the joined `S` output;
  - as the sole body of `if`/`else`/`for`/`for-in`/`for-of`/`while`/`do`: wrap the output in `{ … }` — for R3
    and also for R4/R5 (dangling `else`: `if(x)a&&b();else c();` → `if (x) { if (a) { b(); } } else c();`);
  - labelled body: R3 left unchanged; R4/R5 block-wrapped;
  - never touch sequences outside statement position, `||`/`??` statements, `void <non-0>`, `!<non-0/1>`, `var`.
- **Comments**: refuse a statement that has a comment inside the range being rewritten. Detect comments without a
  tokenizer: take the statement's text, blank out the ranges of every string, template and regex literal node
  inside it, and look for `//` or `/*` in what remains. Refusal message: "comment inside a rewritten statement;
  rewrite it by hand".
- **After rewriting**: re-parse the output (a parse error is a refusal with the location, nothing written), run
  `listedFormsLeft` on it (any remaining listed form fails the run, except the contract's exceptions), then
  write, format and verify fidelity through `shared.mjs`.
- Print counts per rewrite: `R1-bool 1086, R2-undefined 26, R3-sequence …` (the numbers on the real game are
  WP05's to record).

### Subtask T016 – `rename-bindings.mjs`: map, references and shorthand

**Steps**:

1. CLI: `node scripts/restructure/rename-bindings.mjs --map <name-map.json> [--also <file>]... [--dry-run] [--no-format] [--no-verify]`.
   Export a pure `renameInSources(files: Map, map) → { files, counts, refusals }` for the tests.
2. Validate the map: JSON shape, `file` exists, `sha256` equals the SHA-256 of the file's current bytes (else
   refuse: "the map was made for another version of the file"), every entry has `at` (`line:column`, 1-based),
   `from`, `to`.
3. For each entry, find the **declaring** identifier at `at` with name `from` in `analysis.declarations`
   (parameters, catch parameters, function and class names, pattern elements and imports all count). Missing →
   refusal "no declaring identifier named X at L:C".
4. The binding is `declarations.get(node)`. Its occurrences are every declaring identifier mapped to it (duplicate
   `var` declarations included) and every reference whose `binding` is it.
5. Replace each occurrence's text with `to`. Touch nothing else: property keys, member names, strings, templates,
   comments and labels keep their text.
6. **Shorthand** (research R5): when an occurrence is the value of a shorthand `Property`, rewrite the whole property:
   `{from}` → `{from: to}`; in a pattern `{from = d}` → `{from: to = d}`. The key keeps the old text, so the
   property name, which the game can observe, does not change.
7. Print `renamed N bindings, changed M occurrences (K shorthand expansions)`.

### Subtask T017 – `rename-bindings.mjs`: refusals and `--also`

**Refuse** (exit 1, nothing written) when:

1. `to` is not an ASCII identifier name (`/^[A-Za-z_$][A-Za-z0-9_$]*$/`), is a reserved word (including the
   strict-mode ones: `implements`, `interface`, `let`, `package`, `private`, `protected`, `public`, `static`,
   `yield`, `await`, `enum`), or is `undefined`, `NaN`, `Infinity`, `arguments` or `eval`.
2. Two entries rename the same binding, or one binding's entries disagree on `from`.
3. **Capture or shadowing**, checked by **resolution preservation**, which covers every case in the contract
   (`to` already bound in the scope or an intermediate scope; another binding, a free global or an import named
   `to` referenced inside the binding's scope):
   - analyse the file before and after the in-memory rename;
   - list the binding-relevant identifiers (declarations and references) of both versions in source order. Renaming
     never reorders them, and a shorthand expansion only adds a non-reference key, so the two lists pair up by
     index;
   - each pair must keep its resolution: a binding before maps to one binding after (a bijection across the whole
     file), and a free name stays free with the same text (except the renamed occurrences themselves);
   - any identifier whose resolution changed is a refusal at its location: "renaming X to Y would capture/shadow
     <name> at L:C".
4. The binding is an `import`, or its declaration is `export`ed, and not every file involved is listed with
   `--also`. With `--also`, rename the declaration and, in each importer, the import specifier (`{ old }` →
   `{ new }`; the allowed form has no `as`) and all its references; run the preservation check on every file;
   write all files or none. Find importers by scanning `src/game/**` for imports of the declaring file; an
   importer not listed is a refusal naming it.

### Subtask T018 – Script tests

Create `tests/unit/restructure-rewrite.test.js` and `tests/unit/restructure-rename.test.js`. Test the pure
functions on small synthetic sources; add one CLI test per script (through `child_process` with `--no-format
--no-verify` on a file in a temporary directory) for exit codes and "no file changed".

**Rewrite cases**:

- the four contract examples produce text whose parse is structurally equal to the canonical output;
- **consistency with WP01**: for every input below, `parse(rewriteSource(input).code)` is structurally equal to
  `normaliseProgram(parse(input))`. This is the guarantee that the rewriter and the fidelity check agree;
- dangling `else`; `else if` chains; statement-start hazards (`a&&({b}=c)`, `x?function(){}():0;`);
  `typeof!0`; nested listed forms inside an arrow body inside an `&&` statement;
- untouched: `l:a,b;`, `a||b();`, `a??b();`, `void f();`, `!2;`, `for(a=0,b=0;;);`, `return a,b`;
- refusals: a comment inside a rewritten statement; `var undefined` with `void 0`;
- idempotence: a second run changes nothing and reports zero counts.

**Rename cases**:

- a local, a parameter, a catch parameter, a function name, a class name, a top-level `var` with duplicate
  declarations;
- shorthand in an object literal, in a destructuring declaration, and `{a = 1}` in a pattern;
- untouched: `obj.a`, `{a: 1}` keys, labels (`a: for (…) { break a; }`), `'a'` strings, template text;
- refusals: capture of an outer binding referenced inside the scope; shadowing a free global (`to: 'Math'` where
  `Math` is used inside); a reserved word; `undefined`; SHA mismatch; wrong `at`; conflicting entries; an exported
  binding without `--also`;
- `--also` success: rename an export across two files (declaring module and one importer);
- "nothing written": after a refused CLI run the file bytes are unchanged.

## Test Strategy

The tests above are required. Run `npx vitest run tests/unit/restructure-rewrite.test.js tests/unit/restructure-rename.test.js`,
`npx biome check scripts/ tests/unit/`, then `npm run check`.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Rewriter and normaliser disagree | The consistency test compares them on every case |
| Capture missed by a scope rule | Resolution-preservation check over the whole file, not a list of scope rules |
| Format step silently skipped (file outside Biome's includes) | `formatFiles` refuses such paths unless `--no-format` |
| A failure after writing leaves a half-changed tree | Roll back from in-memory originals before exiting 1 |

## Definition of Done

- [ ] T013–T018 done and marked done.
- [ ] Both scripts follow contracts/restructure-scripts.md; refusals print `file:line:column reason`.
- [ ] Tests pass; `npm run check` green; `npm run lint` 0/0; `package-lock.json` unchanged; no file under
  `src/game/` changed.
- [ ] **SALT-002**: no player-facing change. Record a pointer to a blanket tooling waiver if the owner granted one;
  otherwise ask for an explicit waiver and record it verbatim with its reason. Unattended: park with the exact
  unblock action.

## Reviewer Guidance

- Compare the rewrite predicates with contracts/syntax-rewrites.md; anything wider is a rejection.
- Check the rewriter/normaliser consistency test covers every rewrite and position rule.
- Try one capture case of your own against the rename script (for example a nested function that reads an outer
  `count` while you rename an inner binding to `count`).

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:20Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T19:10:25Z – claude-strata – shell_pid=253081 – Implemented: scripts/restructure/{shared,rewrite-syntax,rename-bindings}.mjs and tests/unit/restructure-{rewrite,rename}.test.js, commit 4a5e27c. npm run check green (216 unit tests, 10 Playwright), npm run lint 0 errors 0 warnings, package-lock.json unchanged, no file under src/game changed. Verified in memory over the whole game source: the rewrite keeps the fidelity check green and its output parses to exactly WP01 normaliser's AST. SALT-002: no player-facing change (tooling only); the blanket playtest waiver recorded above in this Activity Log covers WP01-WP18, the owner playtests once at the end in WP19.
- 2026-12-06T19:10:55Z – claude-strata – shell_pid=253081 – Kitty Conductor run 53 (primary implement): implementation handed to review. WP03 is implemented, committed and moved to `for_review`. **What landed** (commit `4a5e27c`, lane-a, clean tree): - `scripts/restructure/shared.mjs` — `Refusal`/`printRefusals`, `parseArgs` (flags, values, repeatable `--also`), `writeAtomic`, `formatFiles` (checks every path against `biome.json`'s `files.includes` and fails with exit 2 rather than letting Biome skip a file silently), `verifyFidelity`, `commitOrRollBack` (write → format → fidelity → restore from in-memory originals on any failure), plus `buildParents`/`patternIdentifiers` for WP04. - `scripts/restructure/rewrite-syntax.mjs` — the five listed rewrites only, emitting exactly WP01's canonical form: dangling `else`, `else if` ch…
- 2026-12-06T19:13:44Z – claude – Kitty Conductor run 54 (primary review): review: changes requested. I sent WP03 back to `planned` with changes requested. The feedback is in `kitty-specs/readable-game-modules-01M9613X/tasks/WP03-rewrite-rename-scripts/review-feedback-1.md`. **Blocking issues:** 1. **The rename script can break imports without warning** (`scripts/restructure/rename-bindings.mjs:579`). It decides whether a binding is exported by its name, not by which binding it is. So renaming a parameter that happens to share an exported function's name rewrites every importer's `import { clamp }` to `{ limit }`, while the export keeps the old name. The result is a broken import and no refusal. I reproduced this with `renameInSources`. Minified code reuses short names in inner scopes a lot…
- 2026-12-06T19:22:12Z – claude-strata – Kitty Conductor run 55 (rework implement): implementation handed to review. Done — WP03 is fixed and back in review. **Issue 1 (blocking) — export identity in `rename-bindings.mjs`** The cross-module test compared *names*. It now resolves each exported identifier to its binding (from `declarations`, or from `references` for an `export { x }` list entry, whose local is a reference) and takes the cross-module path only when the map entry stands for one of those bindings. The comparison set is the full set of bindings one declaration stands for, because a top-level `function x` exported through a list resolves to the module-scope binding, a *different object* than `declarations.get(decl.id)`. The reviewer's reproduction now renames only the parameter, leaves `game.js`…
- 2026-12-06T19:25:25Z – claude – shell_pid=253081 – Kitty Conductor run 56 (primary review): review: approved. I approved WP03. Both blocking issues from the first review are fixed and have tests. **Issue 1 (fixed):** the rename script now decides whether a rename crosses into other files by which binding it is, not by its name. The first review's reproduction now renames only the parameter. `game.js` is untouched and `--also` is no longer required. New tests cover: - an inner function that has the same name as an export; - an export named in an `export { … }` list, which still needs `--also` and is still renamed across both files. **Issue 2 (fixed):** an R1/R2 site (`!0`, `!1`, `void 0`) that makes up a whole operand is now rewritten instead of being refused. That covers the whole test of an `&&`, …

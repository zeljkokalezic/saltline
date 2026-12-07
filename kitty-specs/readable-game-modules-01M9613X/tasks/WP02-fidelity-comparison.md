---
work_package_id: WP02
title: Fidelity comparison, name report and mutation tests
dependencies:
- WP01
requirement_refs:
- FR-004
- FR-005
- FR-006
- NFR-005
- NFR-006
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
subtasks:
- T006
- T007
- T008
- T009
- T010
- T011
- T012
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
- tests/unit/game-fidelity.test.js
- tests/unit/binding-names.test.js
- tests/fixtures/conventional-names.json
- tests/fixtures/fidelity-gates.json
execution_mode: code_change
model: ''
owned_files:
- scripts/game-fidelity.mjs
- tests/unit/game-fidelity.test.js
- tests/unit/binding-names.test.js
- tests/fixtures/conventional-names.json
- tests/fixtures/fidelity-gates.json
- package.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP02 – Fidelity comparison, name report and mutation tests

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
  `spec-kitty agent action implement WP02 --agent <name>`. This WP depends on WP01 (same lane).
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

Complete `scripts/game-fidelity.mjs` so it proves, for the **whole** game, that the game source equals the
reference apart from formatting, comments, the five listed rewrites, module layout and binding names (FR-006,
US3). It is the guard every later WP runs, and it stays in `npm run check` after the mission.

- `checkGameFidelity({ files?, entry?, reference? }) → { ok, findings, stats, bindingMap }` (library).
- `node scripts/game-fidelity.mjs` and `npm run check:fidelity` (CLI, exit 0/1/2).
- On today's `src/game/saltline.js`: **0 blocking findings**.
- On each case of the mutation set: **not ok**, first finding at the changed line, with the expected kind
  (SC-006).
- A name report: unrenamed and short bindings, with positions usable directly in a rename map.

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/contracts/fidelity-check.md` (**authoritative**);
- `kitty-specs/readable-game-modules-01M9613X/contracts/game-source.md` (allowed module forms);
- `kitty-specs/readable-game-modules-01M9613X/research.md` R3, R4, R5, R7;
- `kitty-specs/readable-game-modules-01M9613X/data-model.md` (Linked program, Binding, Fidelity finding);
- WP01's code in `scripts/game-fidelity.mjs`: `loadReference()`, `normaliseProgram()`, `listedFormsLeft()`,
  `locate()`, `FidelitySetupError`; and `analyze()` exported from `scripts/derive-game-module.mjs`, which now
  returns `{ top, references, bindings, declarations }`.

Key semantics (research R4): function declarations are position-free; every other top-level statement keeps the
reference order in the linked program; imports are read-only, so a top-level binding may be written only in its
declaring module.

Finding kinds (data-model.md): `node-type`, `literal`, `operator`, `property-key`, `declaration-kind`,
`binding-map`, `free-name`, `order`, `missing`, `extra`, `module-form`, `cross-module-write`,
`listed-form-left`, `unrenamed`, `kept-conventional`. A finding has `kind`, `file`, `line`, `column` (1-based, source side),
`referenceOffset`, `expected`, `actual`, `message`.

Two non-blocking kinds have switches in a new fixture, `tests/fixtures/fidelity-gates.json`:

```json
{ "listedFormsBlocking": false, "namesEnforced": false }
```

WP05 flips `listedFormsBlocking` once the rewrites are applied; WP16 flips `namesEnforced` once every binding is
named. Both the CLI and the tests read this one file, so the switch is in one place. Every other kind is always
blocking.

## Subtasks & Detailed Guidance

### Subtask T006 – Linker and module forms

**Purpose**: Build the linked program exactly as the engine evaluates ES modules.

**Steps**:

1. `files` (a `Map<path, source>`, repo-relative paths) overrides disk reads; otherwise read from disk relative
   to the repo root. `entry` defaults to `src/game/saltline.js`.
2. **Entry shape A (until the split in WP08)**: the entry's program is the two allowed `three` imports plus one
   `ExpressionStatement` whose expression is a zero-argument call of an `ArrowFunctionExpression` with a block
   body, and nothing else. The linked program is that IIFE body. Analyse it with `analyze(iifeBody)` exactly as
   the reference is analysed (WP01), so top-level means "IIFE body".
3. **Entry shape B (after the split)**: no IIFE. Visit modules depth first from the entry:
   - a module already emitted or in progress is skipped (ES-module cycle semantics);
   - for each relative `import` in source order, visit the imported module first;
   - then emit the module's statements without its imports, unwrapping `export <declaration>` to the declaration
     (keep the original node for locations);
   - analyse each module separately with `analyze(program)`.
4. **Allowed forms** (contracts/game-source.md); anything else is a `module-form` finding at its location:
   - `import * as THREE from 'three';`
   - `import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';`
   - `import { a, b } from './relative/path.js';` with every imported name equal to its local name;
   - `export function`, `export var/let/const`, `export class`.
   Not allowed: default exports or imports, `export { … }` lists, re-exports, `import()`, other bare specifiers,
   import attributes, a relative path that does not end in `.js` or does not exist.
5. Keep, per linked statement, `{ file, node, module }` so every finding can be located.

### Subtask T007 – Import resolution and cross-module writes

**Purpose**: References across modules must map to the one binding they denote, and writes to imports must be
caught (they throw `TypeError` at run time).

**Steps**:

1. Give every identifier occurrence an **identity**:
   - `{ kind: 'binding', binding }` for a local or top-level binding;
   - `{ kind: 'external', name: 'THREE' | 'mergeGeometries' }` for the two `three` imports. In the reference and
     in shape A these names are free inside the IIFE body: treat a free `THREE`/`mergeGeometries` there as
     external, and check that the program really imports them. In shape B every module's import of them maps to
     the same external identity;
   - `{ kind: 'free', name }` for any other unresolved name (`window`, `Math`, `document`, …).
2. A relative import binding resolves to the exporting module's top-level binding with the same name. If that
   module does not export the name, emit `module-form` ("imports x, which ./y.js does not export").
3. Build `identityOf(node)` from `analysis.declarations` (declaring identifiers) and `analysis.references`
   (every other occurrence). An identifier that is neither (labels, non-computed keys) is not a binding.
4. **Cross-module writes**: every reference whose `use` is `write` (assignment, update, `for-in`/`for-of` target,
   destructuring-assignment target; `analyze()` already classifies these) and that resolves through an import to
   another module's binding is a `cross-module-write` finding at the write.

### Subtask T008 – Top-level comparison and function pairing

**Purpose**: Compare the normalised linked program with the normalised reference body (contract
"Comparison" step 1).

**Steps**:

1. Parse fresh copies and normalise both sides with WP01's `normaliseProgram()` (never mutate the memoised
   reference AST; re-parse or deep-clone it). Record the normalisation counts per side for the summary.
2. Split each side into top-level function declarations and other statements.
3. **Other statements, in order**:
   - compare pairwise with the node walk (T009);
   - if the counts differ, emit `missing` or `extra` at the first unmatched index;
   - emit `order` (instead of a cascade of node findings) when the first mismatching source statement has the
     same fingerprint as a *later* reference statement, naming both positions. This is how "two statements
     swapped" and "a module imported in the wrong order" report.
4. **Functions, as a set**:
   - compute an alpha-normalised **fingerprint** of each function: node types, operators, literal values,
     property keys and kinds; bound names inside the function as indices in order of first declaration; any
     reference to a top-level binding as one placeholder; external and free names by name. Hash the
     serialisation;
   - compare the other statements **first**: that maps most top-level function names through their references;
   - pair functions by (1) a unique fingerprint, then (2) the binding map already established for the
     function's own name, then (3) relative order within the remaining equal-fingerprint group. After each round
     of full comparisons, retry (2) for the remaining groups as the map grows. This prevents two small look-alike
     functions (for example two getters of different top-level values) from pairing by order alone after the
     split moved them;
   - an unpaired function is `missing` (reference side, with its reference name and offset) or `extra` (source
     side, with location).
5. Inside functions and blocks, statement order is strict; there is no reordering anywhere but the top level.

### Subtask T009 – The parallel node walk and the binding map

**Purpose**: The core equivalence test (contract "Comparison" step 2).

**Rules for each node pair**:

- Different `type` → `node-type`; stop descending into this pair.
- `operator` → `operator`.
- Literals: numbers and strings by value, booleans and `null` by value, bigint by its `bigint` text, regex by
  `regex.pattern` and `regex.flags`; template elements by `value.raw` → `literal`. Never compare `raw` of
  numbers and strings (the formatter normalises quotes and numeric spellings).
- Non-computed keys of `Property`, `MethodDefinition`, `PropertyDefinition` and non-computed
  `MemberExpression.property` → compared by name, `property-key`.
- `kind` (`var`/`let`/`const`, `get`/`set`/`init`/`method`/`constructor`), `async`, `generator`, `static`,
  `computed`, `optional`, `prefix`, `delegate`, `await` → `declaration-kind`.
- `shorthand` is not compared (WP01 normalised it away).
- Labels (`LabeledStatement`, `break`, `continue`) and `MetaProperty` names are compared by name (`free-name`,
  with "label" in the message); they are never renamed.
- Identifiers in binding or reference position: compare identities (T007):
  - both bindings: the pair must agree with the **global one-to-one map** (reference binding ↔ source binding).
    A new pair extends the map; a conflict in either direction is `binding-map` (name both bindings and where
    the earlier pairing was made);
  - both external, or both free: names must be equal → else `free-name`;
  - any mix → `binding-map`.
- Arrays (statement lists, params, elements, properties): different lengths → `missing`/`extra` at the first
  unmatched element; then compare element-wise.
- Any other primitive field not listed: compare strictly and report `node-type` with the field name, so an
  unforeseen difference is never silently ignored. Ignore only `start`, `end`, `range`, `loc`, `raw` and
  comment attachments.

**Findings**: source `file:line:column` from the source node via `locate()`, `referenceOffset` = the reference
node's `start`. `--max-findings` (default 50) caps the printed list, not the computation of `ok`.

### Subtask T010 – Name report, conventional names and the binding-name test

**Purpose**: NFR-006 and SC-002 need an exact measure of naming progress (research R7).

**Steps**:

1. Create `tests/fixtures/conventional-names.json` as `{ "names": [...] }`. Start from the research draft:
   `i`, `j`, `k`, `n`, `x`, `y`, `z`, `t`, `dt`, `id`, `a`, `b`, `uv`, `gl`. You may finalise it (at most 20
   entries); record each addition and its reason in the Activity Log. From then on the list changes only as an
   explicit, recorded step.
2. Create `tests/fixtures/fidelity-gates.json` (see Context).
3. **Unrenamed**: for every source binding in the map (skip `import`-kind bindings; the external `three` names
   are not bindings), it is `unrenamed` when its name equals its reference binding's name and is not on the
   list, or when its name has at most 2 characters and is not on the list ("short name not on the conventional
   list"). Report each at its declaring identifier's 1-based `line:column`, with the binding kind and the
   enclosing function's current name (or "top level"). For a top-level binding, also report the **reference
   statement index** (0–543) of its reference binding (`binding.stmt` in the reference analysis), printed as
   `ref-stmt N`. WP06 and WP07 split the top-level naming by that index, which stays stable while the source's
   own statement indices shift after the rewrites.
   **Kept-conventional** (analysis C1; contracts/fidelity-check.md "The name report"): a binding whose name
   equals its reference name *and* is on the list is `kept-conventional`, unless it is accepted:
   - automatically: `i`, `j` or `k` declared in a `for` statement's `init` and updated in its `update` clause;
   - by record: an entry `{ "ref": <reference offset of the declaring identifier>, "name", "role" }` in any
     `tests/fixtures/kept-names/*.json` file (`{ "accepted": [...] }`; one file per naming scope, written by the
     naming WPs). Read every file in that directory; a missing directory means no records. Do not create the
     directory or any file in it here: the naming WPs own them.
   Report each one like an `unrenamed` binding, with kind `kept-conventional` and its `ref` value (the naming WPs
   copy it into the record when they keep the name). Also report **stale** record entries (no reference binding
   declares at `ref`, its reference name is not `name`, or the mapped source binding was renamed). Both follow the
   `namesEnforced` switch exactly like `unrenamed`. Record the identity-run count (the analysis measured 2,428
   declared bindings with a listed minified name; the automatic loop-counter rule removes some of them).
4. **Early warning** (research R5): list every reference binding whose name appears as a string-literal value or
   template text anywhere in the reference. Non-blocking; print the count, include the list in `--json`, and
   record the result in the Activity Log.
5. **The `.name` re-check** (research R5, plan IC-02): find every non-computed `.name` read (not a write target) in
   the reference (research counted 30). For each, record in the Activity Log the object expression and what it
   resolves to (data object, material, bone, quality preset…). If any of them could read a function's or
   class's `name`, **stop and ask the owner**: a rename would then be observable.
6. **Already-descriptive reference names**: on the identity run every binding is "unrenamed". List the reference
   names of 4 or more characters in the Activity Log. If any is already a real descriptive word, stop and ask
   the owner whether the test should accept it unchanged. Do not add it to the conventional list on your own.
7. Create `tests/unit/binding-names.test.js`:
   - always: the list has at most 20 unique entries, each a valid identifier; every `kept-names/*.json` file is valid
     (each `ref` an integer, each `name` on the list, each `role` a non-empty string, no `ref` twice across all
     files);
   - when `namesEnforced` is `false`: one `it.skip` with the title "enforced by WP16 (namesEnforced=false)";
   - when `true`: run `checkGameFidelity()` and expect zero unrenamed, short and `kept-conventional` bindings and
     zero stale kept-names entries, printing the first 50 with their locations on failure.
8. Unit-test the kept-conventional rule on small synthetic references (the `reference` seam of T012): a kept
   listed name is reported; an `i` `for` loop counter is not; a recorded `ref` is not; a record whose binding was
   renamed is reported stale.

### Subtask T011 – CLI, exit codes and the npm script

**Interface**:

```
node scripts/game-fidelity.mjs [--entry <file>] [--json] [--max-findings <n>]
                               [--unrenamed [<path-prefix>]] [--unused [<path-prefix>]]
```

- Default output: one line per finding, `file:line:column  kind  message (expected X, got Y; reference offset N)`,
  then the summary: statements compared, functions matched, bindings mapped, normalised rewrites per kind (each
  side), unrenamed bindings, listed forms left.
- `--unrenamed [<prefix>]`: after the findings, print one line per unrenamed, short or `kept-conventional` binding
  whose file starts with the prefix: `file:line:column  name  kind  in <function>` (plus `ref-stmt N` for a
  top-level binding, and `kept-conventional ref <offset>` for a kept listed name), then any stale kept-names
  entries. The
  `line:column` is the declaring identifier,
  exactly the `at` value a rename map needs (WP03). These lines are the naming WPs' worklist.
- `--unused [<prefix>]`: bindings with no read reference anywhere (counting references from importing modules),
  excluding parameters and catch parameters. FR-009 marking uses this list.
- `--json`: `{ ok, findings, stats, unrenamed, unused, reflectionWarnings }`.
- Exit `0` with no blocking finding, `1` with at least one, `2` on `FidelitySetupError`, a parse error or an
  unknown option (print usage).
- `package.json`: add `"check:fidelity": "node scripts/game-fidelity.mjs"` to `scripts`. Do not change any
  dependency. `npm run check` already runs it through Vitest (`tests/unit/game-fidelity.test.js`).
- **Timing**: record the CLI wall time on today's module (target under 20 s) and the Vitest time of the two test
  files. NFR-005 keeps `npm run check` under 3 minutes; the baseline was about 84 s.

### Subtask T012 – Identity, renamed-only, rewrite-only and the mutation set

**Tests** (`tests/unit/game-fidelity.test.js`, `describe('fidelity check (FR-006, SC-006)')`):

**These tests run against the current game source for the rest of the mission**: after WP05 it is formatted and
rewritten, after WP08 it is many files. Write every helper so it finds its site through the AST in whichever
file of the linked program holds it, and never hard-code a line, a file other than the entry, or a minified
name.

1. **Identity**: the current game source → `ok`, 0 blocking findings; the normalised non-function statement count
   equals the reference's, and 360 functions matched. On today's module, `listed-form-left` is present but
   non-blocking while `listedFormsBlocking` is `false`.
2. **Renamed-only**: consistently rename three bindings (one top-level function, one parameter, one local) to
   fresh names in an in-memory copy, editing at the positions the analysis gives (never by regex) → 0 blocking
   findings.
3. **Rewrite-only**: while listed forms remain, apply each of R1–R5 once in an in-memory copy, by hand at a site
   found through the AST → 0 blocking findings. Once none remain (WP05 on), the case is skipped with that reason;
   WP01's normaliser tests keep covering the rewrites.
4. **Mutation set**: each case is one change to an in-memory copy; expect `ok === false`, the first finding's
   line equal to the changed line, and the kind:

| Mutation | Expected kind |
|---|---|
| A numeric constant changed | `literal` |
| `+` → `-` | `operator` |
| A string changed | `literal` |
| A property name changed (`obj.health` → `obj.hp` style) | `property-key` |
| `var` → `let` | `declaration-kind` |
| A rewrite done wrongly: `a&&b()` written as `if(!a){b()}` (after WP05: an R4 `if (a) { b(); }` negated) | `node-type` or `operator` |
| An `\|\|` statement turned into an `if` | `node-type` |
| Two non-function top-level statements swapped | `order`, `literal` or `binding-map` |
| A statement removed | `missing` |
| A rename that captures another binding (two bindings given the same name in one scope) | `binding-map` |
| A free global renamed (`Math` → `Mth`) | `free-name` |
| A top-level binding written from another module | `cross-module-write` |
| A module imported in the wrong order | `order` |
| An unsupported module form (`export default`) | `module-form` |

The last three need several modules. Use a small synthetic reference through the optional `reference` argument
(`{ code }`, an IIFE in the generated module's shape: the two `three` imports plus a zero-argument arrow IIFE),
split by hand into two or three in-memory modules. Document in the code that `reference` is a test seam; the CLI
never takes it. Also add a passing synthetic split (correct order, correct exports) so the seam is shown to
accept a valid split.

## Test Strategy

All tests above are required. Run `npx vitest run tests/unit/game-fidelity.test.js tests/unit/binding-names.test.js`,
`npm run check:fidelity` and `npm run check`. Keep the fidelity test file's run time recorded; memoise the
reference and avoid re-deriving it per test.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Look-alike functions paired wrongly after the split | Pair by unique fingerprint, then by the established map, then by order; retry as the map grows |
| An unforeseen AST field ignored | Default strict comparison for unknown fields |
| Cascading findings hide the cause | Stop descending on `node-type`; `order` detection; first finding is the one tests assert |
| Check too slow for NFR-005 | Memoised reference; one parse per side per run; measure and record |
| Rename observable through `.name` | The 30 reads re-checked and recorded; stop and ask if any can see a function name |

## Definition of Done

- [ ] T006–T012 done and marked done.
- [ ] `npm run check:fidelity` exits 0 on today's module; timing recorded.
- [ ] All mutation cases fail with the expected kind at the changed line; identity, renamed-only and rewrite-only
  pass.
- [ ] `npm run check` green; `npm run lint` 0/0; `package-lock.json` unchanged.
- [ ] The kept-conventional rule, the `tests/fixtures/kept-names/*.json` reader (missing directory = no records) and
  their tests are in place.
- [ ] Activity Log: conventional list as finalised, early-warning result, the `.name` table, the 4+-character
  reference names check, the identity-run `kept-conventional` count, timings.
- [ ] **SALT-002**: no player-facing change. Record a pointer to a blanket tooling waiver if the owner granted
  one; otherwise ask for an explicit waiver and record it verbatim with its reason. Unattended: park with the
  exact unblock action.

## Reviewer Guidance

- Read contracts/fidelity-check.md side by side with the code; every rule must be there and nothing wider.
- Run the CLI yourself and try two extra mutations of your own (for example a changed regex flag, a moved
  statement inside a function). Both must fail with a location.
- Check that `fidelity-gates.json` is the only switch and that both switches are `false` at the end of this WP.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:18Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T18:42:11Z – claude-strata – shell_pid=253081 – T006-T012 implemented. scripts/game-fidelity.mjs now carries the whole check: linkEntryIife (shape A) and linkModuleGraph (shape B, depth-first like the engine), identities (binding / external / free), the alpha-normalised fingerprint, the statement alignment with order/missing/extra, function pairing (fingerprint, then name map, then order, then leftovers), the name report and the CLI. Tests: tests/unit/game-fidelity.test.js 53 passing (identity, renamed-only, five hand rewrites, 11 mutations, four synthetic split cases) and tests/unit/binding-names.test.js 6 passing plus 1 skipped. Both gates in tests/fixtures/fidelity-gates.json are false.
- 2026-12-06T18:42:15Z – claude-strata – shell_pid=253081 – Conventional list finalised as the research draft, unchanged and under the 20-entry cap: i, j, k, n, x, y, z, t, dt, id, a, b, uv, gl. No additions: every listed name the reference actually carries is already on it (i 447, t 446, n 401, a 277, y 194, x 187, b 179, z 126, j 87, k 76, dt 6, uv 1, gl 1 = 2428 of 11423 declared bindings), and id does not occur. Adding a name nobody uses would only widen the allowance.
- 2026-12-06T18:42:18Z – claude-strata – shell_pid=253081 – Identity run on today's module: ok, 0 blocking findings, 184 non-function statements on both sides, 360 of 360 functions matched, 11630 bindings mapped, 3636 listed forms left (non-blocking while listedFormsBlocking is false). Name report: 11412 declaring identifiers reported, 8995 unrenamed and 2417 kept-conventional; the automatic i/j/k for-loop rule accepted 11 of the 2428 listed-name bindings. 264 unused bindings, no stale kept-names records (the directory does not exist yet, which the reader treats as no records).
- 2026-12-06T18:42:39Z – claude-strata – shell_pid=253081 – Early warning (research R5): 162 of the 999 distinct reference names appear as a whole word in a string literal or template text (most often uv 350, x 298, y 258 — shader and CSS-like text). Non-blocking and reported by the check as reflectionWarnings; a rename never touches string contents, so the risk is only reflection that looks a binding up by name. No site was found that reads a binding through such a string.
- 2026-12-06T18:42:43Z – claude-strata – shell_pid=253081 – The .name re-check (research R5, plan IC-02): 83 non-computed .name member reads in the reference, 53 of them write targets and 30 reads, which is the count research recorded. Every one of the 30 resolves to a data object, none to a function or a class: 12 read the quality preset (d().name and i.quality.name, compared against test/low/ultra/high), 8 read a material or mesh name (m.name, the four z.name sites of the level merge and i.mats.get), 5 read a bone descriptor (p.name from i.bones.map), 4 read HUD state (ve.name, X.name), 3 read a queued record (he.name), 2 read a weapon definition (mi.name), 1 reads this.name as a table key in Gi[this.name], 1 reads a placed container record, 1 reads a timer record (De.name), 1 copies y.name onto another entity and 1 in a benchmark template. constructor.name does not appear, so no rename is observable and there is nothing to ask the owner.
- 2026-12-06T18:42:46Z – claude-strata – shell_pid=253081 – Already-descriptive reference names (T010 step 6): none. The reference declares 999 distinct binding names and not one is 4 characters or more (53 are one character, 946 are two), so there is no descriptive word the test would have to accept unchanged and no stop-and-ask. The automatic loop-counter rule was verified on the identity run: the 11 declared identifiers the report does not list are exactly 9 for(let k=…) and 2 for(let j=…) counters.
- 2026-12-06T18:44:55Z – claude-strata – shell_pid=253081 – Timings (NFR-005, SALT-003). CLI on today's module: 5.2 s wall for node scripts/game-fidelity.mjs, the check itself reporting 4.9 s, the first run including the 2.3 s it takes to derive the reference; a repeat run in one process is 1.4 s. Vitest on the two test files: 34.7 s for 59 passing tests and 1 skipped. npm run check: exit 0, about 2 minutes 15 s in total (build 0.5 s, lint 0.04 s, vitest 37.9 s for 123 tests, Playwright 1.3 min for 10 tests), inside the 3 minute ceiling against an 84 s baseline.
- 2026-12-06T18:44:59Z – claude-strata – shell_pid=253081 – SALT-002: no player-facing change. This WP adds a check script, two test files, two test fixtures and one npm script; no game code, no build output and no dependency changed. The blanket tooling playtest waiver the owner granted on 2026-12-06 during the tasks phase covers WP01-WP18 (the entry above, 2026-12-06T17:21:18Z); the owner will playtest once in WP19, which keeps its playtest.
- 2026-12-06T18:46:37Z – claude-strata – shell_pid=253081 – Kitty Conductor run 51 (primary implement): implementation handed to review. WP02 is in **For Review**. Done. ## What WP02 delivered **`scripts/game-fidelity.mjs`** (library + CLI, 2,098 lines) — completes the proof that the game source equals the pinned reference apart from formatting, comments, the five listed rewrites, module layout and binding names: - **Linker (T006/T007)**: shape A (today's IIFE entry) and shape B (a depth-first module graph, each module once, cycles skipped), the allowed module forms as `module-form` findings, import resolution to the exporting module's top-level binding, and `cross-module-write` for writes through an import. - **Comparison (T008/T009)**: statement alignment that reports `order`/`missing`/`extra` instead of a node cascade; fu…
- 2026-12-06T18:51:21Z – claude – shell_pid=253081 – Kitty Conductor run 52 (primary review): review: approved. I approved WP02, and it is now moved from in review to approved. **What I checked:** - **Tests:** the two WP02 test files pass: 59 passed, 1 skipped. The skipped one is the binding-name gate, which is meant to stay off until WP16. - **Full check:** `npm run check` passed: build, lint with no errors or warnings, 123 unit tests, and all 10 browser tests. - **The check on today's game file:** it exits 0 in 4.8 s, with 184 statements compared and all 360 functions matched. An unknown option exits 2, as specified. - **My own two changes to the game source:** - Removing a regex flag gives a `literal` finding at the changed line. - Swapping two statements inside a function gives a `node-type` find…

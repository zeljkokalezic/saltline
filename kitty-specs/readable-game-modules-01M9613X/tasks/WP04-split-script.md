---
work_package_id: WP04
title: Split script
dependencies:
- WP02
- WP03
requirement_refs:
- C-010
- FR-002
- FR-005
- NFR-007
planning_base_branch: feat/readable-game-modules
merge_target_branch: feat/readable-game-modules
branch_strategy: Planning artifacts for this mission were generated on feat/readable-game-modules. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/readable-game-modules unless the human explicitly redirects the landing branch.
subtasks:
- T019
- T020
- T021
- T022
phase: Phase 2 - Restructure tooling
history:
- !!omap
  - at: '2026-12-06T16:38:17Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: scripts/restructure/split-modules.mjs
create_intent:
- scripts/restructure/split-modules.mjs
- tests/unit/restructure-split.test.js
execution_mode: code_change
model: ''
owned_files:
- scripts/restructure/split-modules.mjs
- tests/unit/restructure-split.test.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP04 – Split script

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
  `spec-kitty agent action implement WP04 --agent <name>`. This WP depends on WP02 (fidelity linker) and WP03
  (`scripts/restructure/shared.mjs`).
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

`scripts/restructure/split-modules.mjs` turns the single-file game (the two `three` imports plus one arrow IIFE)
into ES modules from a layout file, so that **ES-module evaluation reproduces the IIFE's statement order
exactly** and no import is ever written. WP08 runs it on the real game; this WP builds and proves it on
synthetic games.

```
node scripts/restructure/split-modules.mjs --layout scripts/restructure/layout.json [--dry-run] [--no-format] [--no-verify]
```

Success: `npx vitest run tests/unit/restructure-split.test.js` passes, including every refusal; on each passing
case the output passes `checkGameFidelity()` against its synthetic reference.

**No game file changes in this WP.**

## Context & Constraints

Read first:

- `kitty-specs/readable-game-modules-01M9613X/contracts/restructure-scripts.md` (`split-modules.mjs` section,
  **authoritative**);
- `kitty-specs/readable-game-modules-01M9613X/contracts/game-source.md` (allowed module forms, the entry's shape,
  the header);
- `kitty-specs/readable-game-modules-01M9613X/research.md` R1 (recovered module boundaries) and R4 (IIFE vs ES
  modules);
- `scripts/game-fidelity.mjs` (the linker simulates exactly the evaluation order you must produce; the
  `reference` test seam);
- `scripts/restructure/shared.mjs` (refusals, atomic writes, format, fidelity, rollback).

ES-module facts that drive the design (research R4):

- Evaluation is a depth-first post-order from the entry. Each module runs after the modules it imports, in the
  order of its `import` declarations; a module already evaluated **or in progress** is skipped.
- Function declarations are initialised before any module runs, so their placement never affects order.
- Every other top-level statement must run in the single file's order.
- Imported bindings are read-only: writing one throws a `TypeError`.

Allowed module forms (contracts/game-source.md): `import * as THREE from 'three';`,
`import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';`,
`import { a, b } from './x.js';` (no `as`), `export function`, `export var/let/const`, `export class`.
Nothing else: no side-effect-only `import './x.js'`, no `export { … }` lists, no default exports.

## Subtasks & Detailed Guidance

### Subtask T019 – Layout schema and validation

**Layout** (`scripts/restructure/layout.json`, written by WP08):

```json
{
  "entry": "src/game/saltline.js",
  "modules": [
    { "path": "src/game/core/math.js", "covers": "maths helpers", "statements": [[150, 162]], "functions": ["clamp"] },
    { "path": "src/game/render/surface-shaders.js", "covers": "surface shader text", "statements": [[40, 67]], "data": true }
  ]
}
```

- Indices refer to the **current single file's IIFE body** (after WP05's rewrites and WP06–WP07's renames), not
  to the 544-statement reference: top-level R3 expansions may have added statements. `--dry-run` prints the
  index, kind and first 60 characters of every statement, so WP08 can author ranges.
- A function declaration belongs to the module whose `functions` lists it (by its current name); otherwise to the
  module whose range contains it; otherwise to the entry.
- **Validate** (each failure is a refusal naming the module and statement):
  - every statement is assigned exactly once (no overlap between ranges; a function listed in two `functions`
    lists, or listed but not found, is refused);
  - each module's **non-function** statements form one contiguous run of the file's non-function statements;
  - those runs, taken in module order, are increasing; the unassigned non-function statements (the entry's
    boot code) all come after every module's run;
  - paths are under `src/game/`, end in `.js`, are unique, and none equals the entry;
  - the file has the single-file shape (else exit 2: "already split?");
  - a top-level `return` or anything else that cannot be module top level is refused.

### Subtask T020 – Module emission, imports, exports and the entry

**Steps**:

1. **Statement text**: slice each statement from the single file, together with the comments between the previous
   statement and it (leading comments travel with their statement; the IIFE's leading header comment stays in the
   entry). Strip one level of indentation (the IIFE body's).
2. **References**: with `analyze()` on the single file, for each module compute the top-level bindings it
   references that another module declares, and whether it references `THREE` / `mergeGeometries`.
3. **Exports**: prefix `export ` to every declaration statement (`function`, `class`, `var`/`let`/`const`) that
   declares a binding referenced from another module. Exporting a whole multi-declarator `var` is fine.
4. **Imports** per module: the two `three` imports where used; one `import { a, b } from './rel.js';` per
   module it depends on, names sorted, relative path computed from the importing file. The **order** of these
   declarations is decided by the evaluation-order solver below.
5. **The entry**: the header from contracts/game-source.md (replacing whatever header the single file carries),
   then its imports, then the unassigned statements (the boot code), with the IIFE wrapper gone.
6. **Evaluation-order solver** (the heart of this script). Goal: the depth-first post-order from the entry equals
   the layout order. A suggested construction, which the simulator (step 7) must confirm:
   - In a post-order, each module's subtree is a contiguous block ending at that module. A reference from module
     `x` to a **later** module `q` (a forward edge) is only safe if `q` is an ancestor of `x` (in progress when
     `x` is visited), which is how the original esbuild modules handled cycles.
   - Walk the modules from last to first with a stack (bottom = entry). For module `x`, pick as its parent the
     **topmost** stack node `p` that (a) is the entry or references `x`, and (b) sits at or above every module
     `x` references forward. Pop the nodes above `p` (their subtrees are complete), make `x` a child of `p`, push
     `x`. If no `p` satisfies (b) — a forward target was already popped — refuse, naming `x`, `q` and the binding
     that creates the forward edge.
   - Each module's import declarations: its children in ascending layout order first, then every other import
     in ascending order.
   - The entry imports its children in ascending order, then whatever its boot code uses. An entry child whose
     bindings the boot code does not use still needs an import: import one of its exported names and put
     `// biome-ignore lint/correctness/noUnusedImports: evaluation order — <path> must run here` above it.
     A module that exports nothing cannot be imported by name: refuse ("module exports nothing; merge it into a
     neighbour"), so WP08 merges it.
7. **Simulator**: compute the exact ES-module post-order of the emitted files (reuse the fidelity linker's logic
   if it is exported, otherwise implement the same algorithm) and require that the non-function statements come
   out in the single file's order. Any divergence is a refusal printing the first diverging statement, both
   modules, and the import chain that pulled the module early.

### Subtask T021 – Refusals, line limits and the run

**Refuse** (exit 1, nothing written), each with a location:

1. **Cross-module write**: any write reference (assignment, update, `for-in`/`for-of` target, destructuring
   target) to a top-level binding from a module other than its declaring one. Message names the binding, the
   writer's statement and its module, and suggests "place the writing function in <declaring module>, or merge".
2. **Order**: the solver or the simulator cannot reproduce the order (T020).
3. **Export collision**: two modules would export the same name, or a module would import a name it also
   declares.
4. **Assignment errors** from T019.
5. **Line limit**: after formatting, a module longer than 2,000 lines that is not marked `"data": true`
   (NFR-007). Count lines of the formatted text in memory (format through Biome on a temporary copy, or format
   after writing and roll back on refusal through `shared.mjs`).

**The run**: compute everything in memory → refusals? exit 1 → write every module and the entry atomically →
format the touched files → `checkGameFidelity()` → roll back all files on any failure. `--dry-run` prints the
statement listing, each module's line count, imports, exports and the solved evaluation order, and writes
nothing. Print a summary: modules written, exports, imports, evaluation-order imports in the entry.

### Subtask T022 – `tests/unit/restructure-split.test.js`

Use synthetic single-file games and WP02's `reference` seam (`checkGameFidelity({ files, entry, reference })`), with
temporary directories and `--no-format` where Biome would skip the path. Export a pure
`splitSource(text, layout) → { files, report, refusals }` for most cases, plus one CLI test for exit codes and
"nothing written".

Cases:

1. **Happy path**: three modules plus boot code; backward references only; output passes fidelity; the entry
   carries the header and imports in order.
2. **Function placement**: a function listed in an earlier module's `functions` that is declared inside a later
   range; it moves, and fidelity still passes.
3. **Cycle that is safe**: module 2 references a function in module 3, and module 3 references module 2's
   bindings; the solver makes module 2 a descendant of module 3, and the simulated order is the layout order.
4. **Evaluation-order import**: a module whose bindings the boot code never uses gets the named import with the
   `biome-ignore` comment.
5. **Refusals**: a cross-module write; an order that cannot be reproduced (forward reference whose target is
   popped); a statement unassigned; a statement assigned twice; non-contiguous non-function statements in one
   module; a module that exports nothing; a module over 2,000 lines without `data: true` (generate a long
   synthetic module); a top-level `return`.
6. **Nothing written** after a refusal (CLI test).

## Test Strategy

All cases above are required. Run `npx vitest run tests/unit/restructure-split.test.js`,
`npx biome check scripts/ tests/unit/`, then `npm run check`.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Evaluation order silently differs | The simulator is mandatory; the fidelity check links exactly like the engine and reports `order` |
| Writes to imports throw at run time | Cross-module-write refusal before writing; fidelity `cross-module-write` as the second guard |
| Comments lost or misplaced | Leading comments travel with their statement; tested |
| Module order needs imports the contract does not allow | Named evaluation-order imports in the entry only, with a `biome-ignore` reason; modules that export nothing must be merged |

## Definition of Done

- [ ] T019–T022 done and marked done.
- [ ] The script follows contracts/restructure-scripts.md and contracts/game-source.md.
- [ ] Tests pass; `npm run check` green; `npm run lint` 0/0; `package-lock.json` unchanged; no file under
  `src/game/` changed.
- [ ] **SALT-002**: no player-facing change. Record a pointer to a blanket tooling waiver if the owner granted one;
  otherwise ask for an explicit waiver and record it verbatim with its reason. Unattended: park with the exact
  unblock action.

## Reviewer Guidance

- Run the safe-cycle and the refused-order cases and read the refusal messages: they must tell WP08 what to move.
- Confirm the simulator is independent of the solver (it re-derives the order from the emitted files).
- Confirm no module form outside contracts/game-source.md can be emitted.

## Activity Log

- 2026-12-06T16:38:17Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T17:21:21Z – claude – SALT-002 playtest waiver (blanket, granted by the owner on the Kitty Conductor dashboard 2026-12-06 during the tasks phase; owner's words verbatim: "give playtest waiver to all tasks I will playtest at the end"). Scope: WP01-WP18. Reason: the owner will playtest once at the end, in WP19 (T091), which keeps its playtest. Implementers record a pointer to this entry instead of asking again.
- 2026-12-06T19:52:09Z – claude-strata – shell_pid=253081 – Kitty Conductor run 57 (primary implement): implementation handed to review. WP04 is implemented, committed and moved to `for_review`. Working tree is clean. **What landed** (`0f9e480`): - **`scripts/restructure/split-modules.mjs`** — slices the single file into ES modules from a layout. Comments travel with their statement, template text keeps its indentation (reindenting a GLSL template would change the string), only layout-listed function declarations move, and exports/imports are the two `three` forms plus named relative imports. The evaluation order is proved twice: a solver builds the import tree, and a simulator re-derives the ES-module post-order from the emitted text. Refusals (exit 1, nothing written): cross-module write, unreproducible order (naming modul…
- 2026-12-06T19:55:37Z – claude – shell_pid=253081 – Kitty Conductor run 59 (primary review): review: approved. I approved WP04, the module-split script. **What I checked:** - **WP04's own tests:** all 21 tests in `tests/unit/restructure-split.test.js` pass, and lint reports no errors or warnings. WP04 changed no file under `src/game/` and left `package-lock.json` untouched. - **Script behaviour:** it covers everything T019–T022 asks for. The order checker works it out again from the files the script writes, so it does not rely on the part that planned the order. The script only writes the import and export forms `contracts/game-source.md` allows. - **Extra tests of my own:** - These layouts split correctly and passed `checkGameFidelity`: a two-way loop between modules, a chain of 4 modules, `class`/…

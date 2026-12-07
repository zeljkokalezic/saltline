---
work_package_id: WP09
title: Fidelity re-pin
dependencies:
- WP07
- WP08
requirement_refs:
- C-006
- NFR-004
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
subtasks:
- T041
- T042
- T043
- T044
- T045
phase: Phase 5 - Docs and re-pin
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: scripts/
create_intent:
- scripts/repin-reference.mjs
- tests/unit/repin-reference.test.js
execution_mode: code_change
model: ''
owned_files:
- scripts/repin-reference.mjs
- scripts/game-fidelity.mjs
- tests/fixtures/game-reference.json
- tests/fixtures/kept-names/core.json
- tests/fixtures/kept-names/input.json
- tests/fixtures/fidelity-gates.json
- tests/unit/game-fidelity.test.js
- tests/unit/binding-names.test.js
- tests/unit/repin-reference.test.js
- README.md
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP09 – Fidelity re-pin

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

- **Planning/base branch at prompt creation**: `feat/weapon-switching`
- **Final merge target for completed work**: `feat/weapon-switching`
- **The execution workspace is resolved later**: worktrees are allocated per computed lane from `lanes.json`;
  trust the path printed by `spec-kitty agent action implement WP09 --agent <name>`. This WP is **last**: it
  depends on WP07 and WP08 and through them on every WP that changes `src/game/**`. The lane must carry all of
  WP01–WP08 before you start; if it does not, follow the implement command's instructions.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/weapon-switching --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Make the game-fidelity check meaningful again against the **post-mission** game, as a repeatable command for
later gameplay missions (owner decision DM-01M97Z4Y65683JHP7Z9ABQH305), and end the exception
(DM-01M97Z8SVBGXVST777S1NF1QFW). Follow `contracts/fidelity-repin.md` Phase 2 and `research.md` R2, with the
one design change in "Squash-merge safety" below.

Success (contract "Acceptance"):

1. `node scripts/repin-reference.mjs --commit <sha> [--dry-run]` joins the post-mission modules into the
   reference shape and writes the fixtures; it refuses (exit 2, nothing written) on unsafe input.
2. `tests/fixtures/game-reference.json` has `kind: "joined-source"`; `loadReference()` dispatches on `kind`
   (`capture` stays the default when absent) and still verifies the hash.
3. The name report uses the `joined-source` rule; kept-names records are re-keyed to the new reference.
4. `identityEnforced` is back to `true`; `npm run check` is green with **no** fidelity skips;
   `npm run check:fidelity` exits 0; every mutation case fails at its mutation site against the new reference.
5. Running the command twice on the same `<sha>` produces byte-identical fixtures.
6. README: "Retirement rule" and WP01's "Exception in force" paragraph are replaced by a "Re-pin rule".
7. **No gameplay change** in this WP (SALT-005): no `src/game/**` edit.

Requirements: NFR-004, C-006 (SALT-001), SALT-008 (exception closed), SALT-005.

## Squash-merge safety (design change, flag it to the reviewer)

This repository's mission merge is a **squash merge** (main's history shows
`feat(kitty/mission-…): squash merge of mission`). A lane commit hash recorded as `source_commit` is therefore not
an ancestor of `feat/weapon-switching` or `main` after the merge and may disappear when lane branches are deleted
and git collects garbage. If `loadReference()` re-ran the join from that commit, the check would break after merge.

Fix: also record the **tree id of `src/game` at that commit** (`git rev-parse <sha>:src/game`) as
`source_tree` and make the join read files through it (`git show <tree>:<path-inside-src/game>`). Tree and blob
ids are content-addressed: the squash commit (and every later commit until `src/game` changes) contains the
identical `src/game` tree, so the objects stay reachable through history. Keep `source_commit` for humans.
Record this change and its reason in the Activity Log and in the README "Re-pin rule" text.

## Context & Constraints

- Read `contracts/fidelity-repin.md`, `research.md` R1 and R2, and `scripts/game-fidelity.mjs`:
  `loadReference()` / `verifyReference()` / `readReferenceFixture()` (around lines 90–130),
  `referenceSide()` (around 925: requires exactly the two `three` imports then one zero-argument arrow IIFE),
  `linkModuleGraph(entry, { files, root })` (around 776; **not exported today**), `collectTopLevel`,
  `exportedNamesOf`, `checkThreeImports`, `nameReport(ctx)` (around 1629), `readGates()`, `readKeptNames()`,
  `checkGameFidelity({ files, reference, keptNames, gates … })` (around 1838; read its options).
- Current fixture: `{ "source_commit": "c27501f", "sha256": "b9d0…", "bytes": 698388, "statements": 544 }`
  (capture kind, implied).
- Kept-names records today: `core.json` (`t`, lerp factor), `input.json` (`x`, `y`, edge-turn pointer
  coordinates); each is `{ ref, name, role }` keyed by **reference offset**.
- Tests that assume the capture reference (all must keep passing after the re-pin):
  - `describe('reference chain (FR-007)')`: "same SHA-256 and byte count", "two imports and 544 body statements,
    360 of them functions", the refusal tests;
  - the identity case: hard-coded `functionsMatched === 360` and `modules === layout.modules.length + 1`;
  - WP01 gated the identity, rename, hand-rewrite, mutation cases and the binding-name gate on `identityEnforced`.
- New code in this mission was written with unique top-level names and descriptive identifiers so the join is
  mechanical; if the join refuses, **report the collision**: do not rename game code here (SALT-005); a rename is
  a separate, owner-visible fix in the module's owning area.
- `package.json` and the lockfile do not change (research R15: no WP changes them); the command is run with
  `node scripts/repin-reference.mjs`. Node built-ins and the parser the checker already uses only.

## Subtasks & Detailed Guidance

### Subtask T041 – `scripts/repin-reference.mjs`

**Steps**:

1. CLI: `--commit <sha>` (required), `--dry-run` (print the summary and the would-be fixture, write nothing),
   `--json`. Usage errors exit 2 with the usage text.
2. Resolve `<sha>` (`git rev-parse --verify <sha>^{commit}`), then `tree = git rev-parse <sha>:src/game`.
   List files with `git ls-tree -r --name-only <tree>` and read each `*.js` with `git show <tree>:<path>`
   (use `execFileSync('git', [...])`, never a shell string). Build a `files` map keyed the way the checker keys
   source files (`src/game/<path>`).
3. Export the linker from `scripts/game-fidelity.mjs` (add `export` to `linkModuleGraph` and whatever small
   helpers you need; do not change their behaviour) and link from `src/game/saltline.js`. **Do not write a second
   linker**: evaluation order must be the checker's.
4. Emit the joined module text:
   ```
   import * as THREE from 'three';
   import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
   (() => {
   <every linked statement in evaluation order, source text sliced by offsets,
    local import declarations dropped, a leading `export ` keyword stripped>
   })();
   ```
   Use LF line endings, one statement per line group, a final newline; no timestamps (idempotence).
5. Refuse (exit 2, nothing written) on: a top-level name declared by two modules; an import that is neither a local
   relative module nor one of the two `three` imports; `export *`, `export default`, export lists or aliased
   imports; a parse error; the joined text failing `referenceSide()`; or a kept-names record that cannot be re-keyed
   (T043). Each refusal names the file, line and reason.
6. Output summary: modules joined, statements, functions, bytes, sha256.

### Subtask T042 – Reference kinds and `loadReference()`

**Steps**:

1. Fixture for `joined-source`:
   ```json
   { "kind": "joined-source", "source_commit": "<sha>", "source_tree": "<tree id>", "sha256": "…",
     "bytes": 0, "statements": 0, "functions": 0, "modules": 0 }
   ```
   `statements` = body statements inside the IIFE; `functions` = top-level function declarations in the body;
   `modules` = source modules joined (entry included, matching the checker's `stats.modules`).
2. `loadReference()` dispatches: `kind` absent or `"capture"` → today's derivation, unchanged; `"joined-source"` →
   run the join (import the join function from `repin-reference.mjs`, or put the join in `game-fidelity.mjs` and
   have the script call it: one implementation) from `source_tree`, then `verifyReference(code, fixture)` as today
   (hash and bytes; mismatch exits 2). Unknown `kind` → exit 2 with a clear message.
3. `readReferenceFixture()` validates the fields per kind.
4. Write the join so the checker and the script produce the same bytes for the same tree (shared function).

### Subtask T043 – Name rule and kept-names re-keying

**Steps**:

1. Name report for `joined-source` (contract "Checker changes"): `unrenamed` = "two characters or fewer and not on
   the conventional list" only (keeping the reference name is no longer a finding, because the reference is
   readable source). `kept-conventional` is unchanged (loop counter or a kept-names record).
2. Re-key every kept-names record `ref` (old capture offset) to the new reference offset, in three steps, refusing
   on any ambiguity:
   - **Old reference → pre-mission source binding**: read the pre-mission `src/game` (the tree at
     `git merge-base main HEAD`, or the last commit before WP03's first `src/game` change; record which) and run the
     checker against the capture reference in memory (`checkGameFidelity({ files, … })`). The identity held then,
     so the binding pairing is complete. Expose the pairing from the checker if it is not already in the result
     (e.g. a `bindingMap` array of `{ refOffset, file, offset, name }`; additive only).
   - **Pre-mission source binding → post-mission source binding**: same file, same name, same declaration kind and
     the same enclosing-function chain (by function names). Exactly one match, or refuse.
   - **Post-mission source binding → joined reference offset**: through the join's offset table (each copied
     statement's source start/end and its start in the joined text; account for a stripped `export ` prefix).
3. Names and roles stay unchanged; only `ref` changes. Write the records with the same formatting as today.
4. Running the re-pin twice yields identical kept-names files.

### Subtask T044 – Tests

**Steps**:

1. `tests/unit/game-fidelity.test.js`:
   - identity case: read `functionsMatched` and the module count from the fixture (`fixture.functions`,
     `fixture.modules`) when `kind === 'joined-source'`; keep the capture expectations (`360`, `layout.json`) for
     `kind` absent/`capture`. Remove the WP01 gating once `identityEnforced` is `true` **or** keep the gate code
     (it reads `true` now) — prefer removing the paused branch so no dead skip text remains; keep the
     `identityEnforced !== false` read only if the README keeps the exception pattern documented for later
     missions (it does: keep a single helper, no skips at run time).
   - reference chain tests: make "same SHA-256 and byte count" and the shape test kind-aware (statements and
     functions from the fixture for `joined-source`); keep a capture-kind test by deriving the capture reference
     explicitly (call the capture path directly) so the capture derivation stays covered.
2. `tests/unit/binding-names.test.js`: the gate runs (no skip) with `namesEnforced && identityEnforced`.
3. `tests/fixtures/fidelity-gates.json`: `"identityEnforced": true`.
4. New `tests/unit/repin-reference.test.js` (synthetic inputs, no network, temp dirs via `node:os` `tmpdir()`):
   - the join of a small two-module graph produces the expected text and passes `referenceSide()`;
   - refusals: duplicate top-level name, aliased import, `export default`, unknown import; each exits/throws with a
     message naming file and reason and writes nothing;
   - idempotence: two joins of the same input are byte-identical;
   - the re-key maps a binding through a moved statement correctly and refuses an ambiguous one.

### Subtask T045 – Run the re-pin; README; handoff

**Steps**:

1. `<sha>` = `git log -1 --format=%H -- src/game` in the lane (the last commit that changes `src/game/**`; the
   re-pin commit changes only scripts, fixtures, tests and README).
2. `node scripts/repin-reference.mjs --commit <sha> --dry-run` → review the summary; then run without `--dry-run`.
   Run it a second time and confirm `git diff` shows nothing new (idempotent).
3. `npm run check:fidelity` → exit 0. `npm run check` → green with **no** fidelity skips (record the Vitest summary:
   0 skipped in the two fidelity files). Every mutation case must still fail at its site.
4. Prove the check still catches changes: make a throwaway edit (e.g. change the pistol's damage literal), run
   `npm run check:fidelity` → a `literal` finding at that line; revert; never commit it.
5. README "The fidelity check": replace the **Retirement rule** paragraph and WP01's **Exception in force** paragraph
   with a **Re-pin rule**:
   > **Re-pin rule**: every mission that changes gameplay on purpose re-pins the reference in its last work package
   > with `node scripts/repin-reference.mjs --commit <sha>` (`<sha>` = the last commit that changes `src/game/**`),
   > after pausing the real-source tests behind `identityEnforced: false` in its first work package (an
   > owner-approved gate exception, SALT-008). The reference fixture records the commit and the `src/game` tree
   > id; the tree id keeps the reference readable after a squash merge.
   Also update "Fix the code; never change the reference fixture" so it says the fixture changes only through the
   re-pin command. Keep the rest of the section.
6. Commit (owned files by name): subject `test: re-pin the game-fidelity reference to the post-mission source`; body
   names `<sha>`, the tree id and "Gate exception closed (SALT-008): identityEnforced=true."
7. Owner gate: no game feel change; the playtest can be waived only by the owner. Record "Owner waiver: OPEN – no
   gameplay change; the owner may waive with the reason 'no game feel change'". Also record for the merge/mission
   review: after the squash merge, run `npm run check:fidelity` on the merged branch to confirm the tree id is
   reachable.

## Test Strategy

- New `tests/unit/repin-reference.test.js` (synthetic); changed fidelity tests (kind-aware); the full existing
  fidelity suite against the new reference is the acceptance test (identity, rename, hand-rewrite, mutations).

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Join order differs from ES evaluation order | Reuse the checker's `linkModuleGraph`; identity + mutation tests green |
| Top-level name collision between modules | Refuse with file and name; fix outside this WP with the owner informed |
| Squash merge drops `source_commit` | `source_tree` pin (content-addressed); post-merge `check:fidelity` |
| Kept-names cannot be mapped | Three-step map with refusal; no guessing |
| Non-deterministic output | No timestamps, sorted inputs, LF; idempotence test |
| Gameplay change rides along | No `src/game/**` in the diff |

## Definition of Done

- [ ] T041–T045 done and marked done.
- [ ] Fixture `kind: "joined-source"` with `source_commit` and `source_tree`; kept-names re-keyed.
- [ ] `identityEnforced: true`; `npm run check` green with no fidelity skips; `check:fidelity` exit 0.
- [ ] Idempotence proven; throwaway-edit proof recorded.
- [ ] README Re-pin rule; owner waiver recorded as OPEN (or the owner's words).

## Reviewer Guidance

- `git show --stat`: no `src/game/**`, no `package.json`, no lockfile.
- Read the join: uses the checker's linker; refusals cover the contract list.
- Run the re-pin twice yourself; `git status` stays clean after the second run.
- Confirm the squash-merge design change (`source_tree`) is explained in the README and the Activity Log.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks

---
work_package_id: WP01
title: Fidelity gate exception
dependencies: []
requirement_refs:
- C-006
- NFR-004
planning_base_branch: feat/weapon-switching
merge_target_branch: feat/weapon-switching
branch_strategy: Planning artifacts for this mission were generated on feat/weapon-switching. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/weapon-switching unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-weapon-switching-01M97YPA
base_commit: f1362e56fd530f55196d33c6597ba1174653682d
created_at: '2026-12-07T11:09:38.112347+00:00'
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 0 - Gate exception
agent: claude
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tests/unit/
create_intent: []
execution_mode: code_change
model: ''
owned_files:
- tests/fixtures/fidelity-gates.json
- tests/unit/game-fidelity.test.js
- tests/unit/binding-names.test.js
- README.md
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 – Fidelity gate exception

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `implementer-ivan`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/weapon-switching`
- **Final merge target for completed work**: `feat/weapon-switching`
- **The execution workspace is resolved later**: worktrees are allocated per computed lane from `lanes.json`;
  trust the path printed by `spec-kitty agent action implement WP01 --agent <name>`. This WP has no
  dependencies.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name (DIRECTIVE_033).
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/weapon-switching --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

This mission is the first that changes gameplay on purpose. The game-fidelity check compares the game source
with a reference pinned to the pre-mission game, so every gameplay WP would turn `npm run check` red. The owner
chose (DM-01M97Z4Y65683JHP7Z9ABQH305) to re-pin the reference in the **last** WP (WP09) and approved
(DM-01M97Z8SVBGXVST777S1NF1QFW) a **recorded gate exception** until then (SALT-008).

This WP adds that exception and nothing else:

1. `tests/fixtures/fidelity-gates.json` gains `"identityEnforced": false`. A missing key means enforced (fail
   closed for any branch that does not have the key).
2. When `identityEnforced` is `false`, exactly these five real-source groups are skipped with the reason
   `paused until the weapon-switching re-pin: identityEnforced=false (DM-01M97Z8SVBGXVST777S1NF1QFW)`:
   - the identity case (`the current game source equals the reference (identity)`);
   - the consistent-rename case (`a consistent rename of three bindings changes nothing the check sees`);
   - the hand-rewrite cases (`it.each(Object.keys(HAND_REWRITES))`);
   - the mutation cases (`it.each(Object.entries(MUTATIONS))`);
   - the binding-name gate in `tests/unit/binding-names.test.js`.
3. Every other test in those two files keeps running (synthetic-source tests, normaliser, reference seam,
   kept-names rules).
4. **The key alone changes nothing yet**: with the key flipped to `true` on the unchanged source, all five
   groups pass.
5. `npm run check` is green with exactly those skips.
6. No gameplay change rides along (SALT-005): this WP touches no `src/game/**` file and no script.

Requirements: NFR-004, C-006 (SALT-001), SALT-008. See `contracts/fidelity-repin.md` Phase 1 and research R1.

## Context & Constraints

- Read `kitty-specs/weapon-switching-01M97YPA/plan.md` (IC-01, "Owner gates and unattended runs"),
  `research.md` R1, `contracts/fidelity-repin.md` Phase 1.
- `scripts/game-fidelity.mjs` `readGates()` already returns the whole JSON object
  (`{ names, list, gates }`), so the new key is available to tests **without editing the script**. Do not
  edit `scripts/game-fidelity.mjs` in this WP (WP09 owns the checker changes).
- `tests/unit/game-fidelity.test.js` contains bytes that make `grep` treat it as binary; use `grep -a` to
  search it. Edit it with the Edit tool; do not re-encode the file.
- The existing pattern to mirror is in `tests/unit/binding-names.test.js` around the
  `describe('the binding-name gate (NFR-006)', …)` block: it reads `readGates()` at collection time and calls
  either `it(...)` or `it.skip('<name> (enforced by WP16 (namesEnforced=false))', () => {})`.
- Current gates fixture:
  ```json
  {
    "listedFormsBlocking": true,
    "namesEnforced": true
  }
  ```

## Subtasks & Detailed Guidance

### Subtask T001 – Add the `identityEnforced` key

**Purpose**: One switch for "the real-source comparison is paused until the re-pin".

**Steps**:

1. Edit `tests/fixtures/fidelity-gates.json` to:
   ```json
   {
     "listedFormsBlocking": true,
     "namesEnforced": true,
     "identityEnforced": false
   }
   ```
   Keep the existing two-space formatting and key order; append the new key last.
2. Decide the read rule once and use it in both test files: `const identityEnforced = gates.identityEnforced !== false;`
   (missing or `true` → enforced). Put a one-line comment next to each use:
   `// identityEnforced (DM-01M97Z8SVBGXVST777S1NF1QFW): missing means enforced; WP09 sets it back to true.`
3. Do not add a helper to `scripts/game-fidelity.mjs`; the two test files read the key directly.

**Files**: `tests/fixtures/fidelity-gates.json`.

**Validation**:
- [ ] `node -e "console.log(JSON.parse(require('fs').readFileSync('tests/fixtures/fidelity-gates.json','utf8')))"` prints the three keys.
- [ ] `npm run lint` still reports 0 warnings (Biome also formats JSON).

### Subtask T002 – Gate the four real-source groups in `game-fidelity.test.js`

**Purpose**: The identity, rename, hand-rewrite and mutation cases run `checkGameFidelity()` over the real game
source, so any deliberate gameplay change fails them (research R1 table).

**Steps**:

1. Near the top of the `describe('fidelity check (FR-006, SC-006)', …)` block (or at module level next to the
   other helpers), read the gate once at collection time:
   ```js
   // identityEnforced (DM-01M97Z8SVBGXVST777S1NF1QFW): missing means enforced; WP09 sets it back to true.
   const identityEnforced = readGates().gates.identityEnforced !== false;
   const PAUSED = 'paused until the weapon-switching re-pin: identityEnforced=false (DM-01M97Z8SVBGXVST777S1NF1QFW)';
   const realSourceIt = identityEnforced ? it : it.skip;
   ```
   `readGates` is already imported by the identity case; confirm the import at the top of the file.
2. Switch the four groups to the gated form. The skip must be visible in the Vitest output **with the reason in
   the test name**. For a plain `it`:
   ```js
   realSourceIt(
     identityEnforced
       ? 'the current game source equals the reference (identity)'
       : `the current game source equals the reference (identity) (${PAUSED})`,
     () => { /* unchanged body */ },
     TIMEOUT,
   );
   ```
   For `it.each(...)` use `realSourceIt.each(...)` the same way (`it.skip.each` exists in Vitest 5). Keep the
   `%s` placeholder in the name and append the reason when paused.
3. Do **not** change any assertion body. The hard-coded `360` functions and the `layout.json` module count stay
   exactly as they are; WP09 makes them fixture-driven.
4. Leave every other `it` in the file untouched (normaliser, reference chain, the `reference` / `keptNames` /
   `gates` seams, the tests near the end of the file that use synthetic sources). If you find another test that
   runs `checkGameFidelity()` with **no** `files`/`reference` override (that is, over the real source), list it
   in the Activity Log and gate it the same way; research R1 found none beyond the five groups.

**Files**: `tests/unit/game-fidelity.test.js`.

**Validation**:
- [ ] `npx vitest run tests/unit/game-fidelity.test.js` passes; the reporter lists the four groups as skipped
  with the reason text.
- [ ] `git diff --stat` shows only the gating lines changed in this file (no assertion edits).

### Subtask T003 – Gate the binding-name gate

**Purpose**: New gameplay bindings have no reference partner, so the name gate would flag them until the re-pin.

**Steps**:

1. In `tests/unit/binding-names.test.js`, the block today is `if (gates.namesEnforced) { it(...) } else { it.skip(...) }`.
   Make it enforce only when **both** switches are on:
   ```js
   const { gates } = readGates();
   // identityEnforced (DM-01M97Z8SVBGXVST777S1NF1QFW): missing means enforced; WP09 sets it back to true.
   const identityEnforced = gates.identityEnforced !== false;
   if (gates.namesEnforced && identityEnforced) {
     it('every binding of the game source is named or accepted', /* unchanged */);
   } else if (!identityEnforced) {
     it.skip('every binding of the game source is named or accepted (paused until the weapon-switching re-pin: identityEnforced=false (DM-01M97Z8SVBGXVST777S1NF1QFW))', () => {});
   } else {
     it.skip('every binding of the game source is named or accepted (enforced by WP16 (namesEnforced=false))', () => {});
   }
   ```
2. Keep the other `describe` blocks (conventional names, kept-conventional rule) running unchanged.

**Files**: `tests/unit/binding-names.test.js`.

**Validation**:
- [ ] `npx vitest run tests/unit/binding-names.test.js` passes with one skip carrying the re-pin reason.

### Subtask T004 – README: record the exception in force

**Purpose**: SALT-007 (README current) and SALT-008 (exception recorded).

**Steps**:

1. In `README.md`, section "The fidelity check", directly after the **Retirement rule** paragraph, add a short
   paragraph:
   > **Exception in force (weapon-switching mission, 2026-12)**: the real-source comparison is paused while the
   > mission changes gameplay. `tests/fixtures/fidelity-gates.json` sets `identityEnforced: false`, so the
   > identity, rename, hand-rewrite and mutation cases of `tests/unit/game-fidelity.test.js` and the binding-name
   > gate show as skipped with that reason. `npm run check:fidelity` still runs and is expected to report findings
   > until the mission's last WP re-pins the reference and sets the key back to `true`. Approved by the owner in
   > DM-01M97Z8SVBGXVST777S1NF1QFW (SALT-008).
2. Do not touch any other README section (controls, modules, playtest are WP08; the Re-pin rule is WP09).

**Files**: `README.md`.

**Validation**:
- [ ] `git diff README.md` shows one added paragraph in "The fidelity check".

### Subtask T005 – Prove the exception and hand off

**Purpose**: Show the exception covers exactly what it must and nothing changes yet.

**Steps**:

1. `npm run check` from the lane worktree (lane worktrees resolve `node_modules` from the parent checkout).
   Expected: build OK, lint 0 warnings, Vitest green with **exactly** the five skips above (record the Vitest
   summary line: files, passed, skipped), Playwright all green.
2. **Flip-to-true proof**: temporarily set `"identityEnforced": true`, run
   `npx vitest run tests/unit/game-fidelity.test.js tests/unit/binding-names.test.js`; all five groups must
   **pass** on the unchanged source. Record the summary line. Set the key back to `false`.
3. **Coverage proof**: make a throwaway gameplay edit in a game module (for example change one numeric literal
   in `src/game/weapons/weapon-viewmodel.js`, such as `shotDamage = 26` → `27`), run
   `npx vitest run tests/unit/game-fidelity.test.js tests/unit/binding-names.test.js` and confirm it is green
   (only skips). Then revert the edit with `git checkout -- src/game/weapons/weapon-viewmodel.js` and confirm
   `git status` shows no `src/game` change. Never commit the throwaway edit.
4. Commit only the four owned files by name, with this message body line (required by
   `contracts/fidelity-repin.md`):
   `Gate exception (SALT-008): real-source fidelity tests paused until the re-pin, approved by the owner in DM-01M97Z8SVBGXVST777S1NF1QFW.`
   Suggested subject: `test: pause real-source fidelity tests behind identityEnforced until the re-pin`.
5. Activity Log: the same SALT-008 sentence, the three summary lines (full check, flip-to-true, throwaway edit),
   and the commit hash.
6. **Owner gate**: this WP changes no game feel. Per plan "Owner gates and unattended runs", its playtest can be
   waived **only if the owner says so**. Record in the Activity Log: "Owner playtest/waiver: OPEN – this WP changes
   no gameplay; the owner may waive with the reason 'no game feel change'." Never write a waiver yourself.

**Validation**:
- [ ] Full check green with exactly five skips.
- [ ] Flip-to-true run green.
- [ ] Throwaway edit run green and reverted.

## Test Strategy

- No new test file. Changed: two unit test files (gating only).
- Proof runs in T005 are recorded in the Activity Log; they are the evidence reviewers check.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| A real-source test is missed and later WPs go red | T005 step 3 throwaway edit proves coverage now |
| Assertions edited by accident | Reviewer diff check: only the `it`/`it.each` wrappers and names change |
| The key is read with the wrong default | `!== false` rule, documented by a comment in both files |
| Gameplay change rides along | WP owns no `src/game/**` file |

## Definition of Done

- [ ] T001–T005 done and marked done (`spec-kitty agent tasks mark-status T001 T002 T003 T004 T005 --status done`).
- [ ] `npm run check` green with exactly the five skips, each naming DM-01M97Z8SVBGXVST777S1NF1QFW.
- [ ] Flip-to-true and throwaway-edit proofs recorded.
- [ ] Commit contains only the four owned files and the SALT-008 sentence.
- [ ] Owner playtest/waiver recorded as OPEN (or the owner's own words if given).

## Reviewer Guidance

- `git show --stat <commit>`: `tests/fixtures/fidelity-gates.json`, the two test files and `README.md` only.
- Diff of the two test files: wrappers and names only; no assertion changes; `360` and `layout.json` untouched.
- Run `npx vitest run tests/unit/game-fidelity.test.js tests/unit/binding-names.test.js` and read the skip names.
- Flip the key to `true` locally and confirm the five groups pass; flip back.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T11:12:55Z – claude-strata – shell_pid=1578061 – Gate exception (SALT-008): real-source fidelity tests paused until the re-pin, approved by the owner in DM-01M97Z8SVBGXVST777S1NF1QFW. Commit 27c6d1f (README.md, tests/fixtures/fidelity-gates.json, tests/unit/binding-names.test.js, tests/unit/game-fidelity.test.js only). Proof 1, npm run check: build OK, lint 0 errors/0 warnings (42 pre-existing infos in src/game), Vitest 262 passed / 19 skipped of 281 (11 files) - exactly the five real-source groups skipped, each naming DM-01M97Z8SVBGXVST777S1NF1QFW, Playwright 10 passed. Proof 2, flip-to-true: npx vitest run tests/unit/game-fidelity.test.js tests/unit/binding-names.test.js -> 60 passed of 60, 0 skipped; key set back to false. Proof 3, throwaway edit (weapon-viewmodel.js shotDamage 26 -> 27): same run 41 passed / 19 skipped, then reverted; git status shows no src/game change. Owner playtest/waiver: OPEN - this WP changes no gameplay; the owner may waive with the reason 'no game feel change'.
- 2026-12-07T11:13:38Z – claude-strata – shell_pid=1578061 – Kitty Conductor run 120 (primary implement): implementation handed to review. WP01 is done and handed to review. Summary: **What changed** (one commit, `27c6d1f`, four owned files only — no `src/game/**`, no scripts): - `tests/fixtures/fidelity-gates.json` — added `"identityEnforced": false` last. - `tests/unit/game-fidelity.test.js` — read the key once at collection time with `!== false` (missing means enforced); the identity, rename, `HAND_REWRITES` and `MUTATIONS` groups now go through `realSourceIt` / `realSourceIt.each`, carrying the re-pin reason in the test name. No assertion body touched; `360` and `layout.json` untouched. - `tests/unit/binding-names.test.js` — the name gate enforces only when `namesEnforced && identityEnforced`, with a distinct skip name for…
- 2026-12-07T11:16:02Z – claude – shell_pid=1578061 – Kitty Conductor run 121 (primary review): review: approved. I approved WP01 (fidelity gate exception) and moved it to `approved`. WP02 can now start. **Scope:** commit `27c6d1f` changes only the four owned files: the gates fixture, the two unit test files and `README.md`. It touches nothing in `src/game/**` or `scripts/`, and the commit message has the required SALT-008 sentence. **Test diffs:** only the `it`/`it.each` wrappers and the test names changed. No assertion was edited, and the `360` and `layout.json` checks are untouched. Both files read the key as `!== false`, so a missing key still means enforced, with the decision comment next to it. **What I ran:** - **The two gated files:** 41 passed, 19 skipped. The skips are exactly the five groups…
- 2026-12-07T16:43:25Z – owner – shell_pid=1578061 – Owner playtest/waiver: WAIVED by the owner with the reason 'no game feel change' (SALT-002/SALT-008, DM-01M98P225291NM73RPSHGRE6C0).

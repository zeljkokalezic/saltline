---
work_package_id: WP09
title: "Fidelity retirement and lint bug checks"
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
phase: Phase 5 - Docs and fidelity retirement
history:
- !!omap
  - at: '2026-12-07T10:30:34Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
- !!omap
  - at: '2026-12-07T16:30:00Z'
  - actor: claude
  - action: "Replanned by the owner: retire instead of re-pin (DM-01M98MQ5YWTQBWHP2FG5VVMYYE)"
agent_profile: implementer-ivan
authoritative_surface: tests/unit/
create_intent:
- tests/unit/lint-rules.test.js
execution_mode: code_change
model: ''
owned_files:
- biome.json
- package.json
- README.md
- tests/fixtures/fidelity-gates.json
- tests/unit/game-fidelity.test.js
- tests/unit/binding-names.test.js
- tests/unit/lint-rules.test.js
role: implementer
agent: claude
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP09 – Fidelity retirement and lint bug checks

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
  trust the path printed by `spec-kitty agent action implement WP09 --agent <name>`. This WP is **last**: it
  depends on WP07 and WP08 and through them on every WP that changes `src/game/**`. The lane must carry all of
  WP01–WP08 (lane tip `60ce21d` or later) before you start.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/weapon-switching --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Replanned, and Review Feedback

This WP was **replanned** after a first claim. The earlier prompt asked for a re-pin script
(`scripts/repin-reference.mjs`, a `joined-source` reference kind, kept-names re-keying). **That is cancelled. Do
not build any of it.** The failed run's uncommitted re-pin edits were discarded, so the lane starts clean at the
WP08 commit. `review-cycle-1.md` in this WP's folder records the replan; it is not a code review.

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below for anything newer.

---

## Objectives & Success Criteria

The owner retired the real-source fidelity comparison (DM-01M98MQ5YWTQBWHP2FG5VVMYYE, which supersedes
DM-01M97Z4Y65683JHP7Z9ABQH305 "re-base at the end"). Why: once gameplay changes on purpose, the reference can only
be re-derived from the source itself. The comparison then shows only that the source equals the source at the last
re-pin, and it would have to be paused and re-pinned in every gameplay mission, which is exactly when it would
matter. Its genuine bug detectors do not need a reference, and four Biome rules cover them.

This WP ends the SALT-008 exception (DM-01M97Z8SVBGXVST777S1NF1QFW) **by retirement**:

1. Four Biome bug rules are on for every linted file. `npm run lint` stays 0 errors / 0 warnings (42 infos).
2. `tests/unit/lint-rules.test.js` proves the four rules are configured and that each one catches its bug. This
   replaces the mutation suite as the proof that the bug checks bite.
3. The real-source groups in `tests/unit/game-fidelity.test.js` are deleted (identity, consistent rename, hand
   rewrites, mutations). The capture reference-chain, normaliser and synthetic split tests stay as the
   de-minification record.
4. The binding-name gate runs without a reference and is never skipped.
5. `identityEnforced` is gone from the fixture and the tests, and the `check:fidelity` npm script is removed.
6. README: the fidelity section is past tense, has a retirement note and a "Bug checks" paragraph, and no
   Re-pin rule.
7. `npm run check` is green with **0 skipped** in the two fidelity test files.
8. **No gameplay change** (SALT-005): no `src/game/**` edit.

Requirements: NFR-004, C-006 (SALT-001), SALT-008 (exception closed), SALT-005.

## Context & Constraints

- Read `contracts/fidelity-repin.md` (Phase 2 is now "retirement") and the decision
  `decisions/DM-01M98MQ5YWTQBWHP2FG5VVMYYE.md`.
- **Measured during replanning** (2026-12-07, post-mission lane source, all 74 files Biome covers, project config
  plus the four rules): the four rules report **0 findings**. Across all 39 game modules there are 215 bindings of
  two characters or fewer (`i` 94, `x` 31, `y` 26, `z` 25, `dt` 13, `j` 11, `k` 7, `uv` 4, `gl` 3, `t` 1), and
  every one of those names is on `tests/fixtures/conventional-names.json`. If your numbers differ, find out why
  before going further.
- Biome is 2.6.9. **Group names matter**: `noUndeclaredVariables`, `noUnresolvedImports` and `noConstAssign` are
  in `correctness`; `noImportAssign` is in `suspicious`. Any other group fails with "Found an unknown key".
- **Biome stdin mode does not work for these tests**: `biome lint --stdin-file-path=…` echoes the source and only
  says "The contents aren't fixed"; it never names a rule. Use the temp-project approach in T042, which was proven
  during replanning.
- Lane worktrees have no `node_modules`; deps resolve from the parent checkout. Resolve the Biome binary with
  `createRequire(import.meta.url).resolve('@biomejs/biome/bin/biome')`, never `npx`.
- `tests/unit/game-fidelity.test.js` contains bytes that make `grep` treat it as binary. Use `grep -a`, edit with
  the Edit tool, and do not re-encode it.
- Do **not** edit `scripts/game-fidelity.mjs`, `scripts/derive-game-module.mjs`,
  `tests/fixtures/game-reference.json` or `tests/fixtures/kept-names/*`. They stay unchanged as the record.
- Do **not** turn any of the 14 `src/game/**` Biome overrides back on. That is a follow-up mission.

## Subtasks & Detailed Guidance

### Subtask T041 – Turn on the four Biome bug rules

**Steps**:

1. In `biome.json`, top-level `linter.rules` (not the `src/game/**` override, so the rules apply everywhere), add:
   ```json
   "correctness": {
     "usePlaywrightValidDescribeCallback": "off",
     "noUndeclaredVariables": "error",
     "noUnresolvedImports": "error",
     "noConstAssign": "error"
   },
   "suspicious": { "noImportAssign": "error" }
   ```
   (keep the existing `usePlaywrightValidDescribeCallback` entry).
2. `npm run lint` must still give 0 errors and 0 warnings, with the 42 `noUselessRename` infos unchanged.

**What each one replaces**: `noImportAssign` replaces the checker's `cross-module-write` (assigning to an import
throws TypeError at run time). `noUndeclaredVariables` replaces `free-name` (ReferenceError). `noUnresolvedImports`
catches an import of an export that does not exist. `noConstAssign` catches reassignment of a `const`.

### Subtask T042 – `tests/unit/lint-rules.test.js`

**Purpose**: the mutation suite proved that the fidelity checker catches what it claims to. This file does the
same for the rules that replace it.

**Steps**:

1. **Config pin**: read `biome.json` and assert that `linter.rules.correctness.noUndeclaredVariables`,
   `…noUnresolvedImports`, `…noConstAssign` and `linter.rules.suspicious.noImportAssign` are each `"error"`.
2. **Behaviour**: create a temp directory with `mkdtempSync(join(tmpdir(), 'saltline-lint-'))`. Write a
   `biome.json` there with `{ "linter": { "enabled": true, "rules": <the project's linter.rules object, read from
   biome.json> }, "formatter": { "enabled": false } }`. Use the project's rules object itself, not a hand copy, so
   the test exercises the real settings. Write these probe files:
   - `lib.js`: `export const value = 1;\nexport function make() { return value; }\n`
   - `importassign.js`: `import { make } from './lib.js';\nmake = null;\nexport { make };\n`
   - `undeclared.js`: `export function f() { return ghostFunction(); }\n`
   - `unresolved.js`: `import { noSuchExport } from './lib.js';\nexport const g = noSuchExport;\n`
   - `constassign.js`: `const k = 1;\nk = 2;\nexport { k };\n`
   - `clean.js`: `import { make } from './lib.js';\nexport const v = make();\n`
3. Run `execFileSync(biomeBin, ['lint', '--reporter=json', '.'], { cwd: dir })` inside try/catch (it exits 1 on
   findings), and parse the JSON from **stdout**. Do not write the report into the directory being linted. Assert
   that `diagnostics` contains `lint/suspicious/noImportAssign` for `importassign.js`,
   `lint/correctness/noUndeclaredVariables` for `undeclared.js`, `lint/correctness/noUnresolvedImports` for
   `unresolved.js` and `lint/correctness/noConstAssign` for `constassign.js`, and nothing at error severity for
   `clean.js` or `lib.js`. Remove the temp directory in `finally`.
   - Verified during replanning: exactly those four `(file, category)` pairs at `error`, and nothing for
     `clean.js`. A diagnostic's file is at `location.path.file` (it may be a string in some versions; handle both).
4. Use `it.each` over the four `(file, rule)` pairs, so each rule reports on its own line.

**Validation**: `npx vitest run tests/unit/lint-rules.test.js` passes. Delete one rule from the temp config by hand
and confirm that its case fails, then put it back.

### Subtask T043 – Retire the real-source groups in `game-fidelity.test.js`

**Steps**:

1. Delete these, each with every helper, constant and comment that **only** it uses:
   - the identity case (`the current game source equals the reference (identity)`);
   - the consistent-rename case;
   - `HAND_REWRITES` and its `it.each`;
   - `MUTATIONS` and its `it.each`;
   - WP01's gating: the `identityEnforced` read, `PAUSED` and `realSourceIt`.
   Find the shared helpers (for example `gameFiles()` and the site finders) with `grep -a -n`, and delete a helper
   only after confirming no remaining test calls it.
2. **Keep, unchanged**: `describe('reference chain (FR-007)')` (capture), `describe('normaliser (FR-015)')`, and
   every test that passes `files`/`reference` overrides with synthetic sources (`checkSplit`, the cross-module write
   case, and the other synthetic cases near the end of the file). They are the record of the de-minification, and
   none of them reads the real game source.
3. If what remains of `describe('fidelity check (FR-006, SC-006)')` is only synthetic tests, rename it to
   `describe('fidelity check on synthetic sources (FR-006)')`.

**Validation**: `npx vitest run tests/unit/game-fidelity.test.js` passes with **0 skipped**. `grep -a -c
checkGameFidelity()` (with no arguments, i.e. over the real source) finds 0.

### Subtask T044 – Binding-name gate without a reference

**Purpose**: keep "no unexplained short names" as a standing rule for new code, without the reference pairing
that kept-names records needed.

**Rule**: every declared binding in `src/game/**/*.js` whose name has **two characters or fewer** must be on
`tests/fixtures/conventional-names.json`. Nothing else is checked. With no reference, the gate cannot tell a
chosen `x` from one the minifier left, so the kept-names records have no role here. They stay untouched as part of
the retired checker's record.

**Steps**:

1. In `tests/unit/binding-names.test.js`, replace the whole `describe('the binding-name gate (NFR-006)')` block
   (both the `namesEnforced` and the skip branches) with a gate that:
   - walks `src/game` for `*.js` files, sorted;
   - runs `parseAst(source)` (from `vite`, already imported) and then `analyze(program)` (import it from
     `../../scripts/derive-game-module.mjs`);
   - takes each `node` of `analysis.declarations.keys()` whose `node.name.length <= 2` and whose name is not in the
     conventional list, and records `file:line:column  name` (compute the line from `node.start`);
   - asserts the list is empty, using the list itself as the message.
   It needs no `TIMEOUT` (it parses 39 files, not two 698 KB copies) and has no skip branch.
2. Add two synthetic cases that run the same function over an in-memory source, so the rule is pinned without
   touching game files: `var q = 1;` is reported, and `var dt = 1;` is not. Factor the per-source check into a
   small helper that both the gate and these cases call.
3. Leave `describe('conventional names and kept-names records')` and `describe('the kept-conventional rule')`
   unchanged. They exercise the retired checker through synthetic references and do not need re-basing.

**Validation**: `npx vitest run tests/unit/binding-names.test.js` passes with 0 skipped, and the gate reports 0
offenders.

### Subtask T045 – Fixture, script, README, handoff

**Steps**:

1. `tests/fixtures/fidelity-gates.json`: remove `"identityEnforced"`. Keep `listedFormsBlocking` and
   `namesEnforced` (the checker still reads them in the synthetic tests).
2. `package.json`: remove the `"check:fidelity"` script. Checked against the capture it can only fail now, and
   `node scripts/game-fidelity.mjs` stays available as the record. This departs from research R15 ("no WP changes
   package.json"); record the departure and its reason in the Activity Log. Do not touch the lockfile.
3. README (SALT-007):
   - Rename "The fidelity check" to **"The fidelity check (retired)"** and rewrite it in the past tense: it proved
     the de-minification alpha-equivalent to the capture. Keep the description of what it compared and the
     finding kinds, because they are useful history.
   - Replace the **Retirement rule** paragraph and WP01's **Exception in force** paragraph with a **retirement
     note**: retired in the weapon-switching mission by the owner (DM-01M98MQ5YWTQBWHP2FG5VVMYYE). Kept as the
     record: `scripts/game-fidelity.mjs`, `scripts/derive-game-module.mjs`, the reference fixture and the
     synthetic-source tests. Why there is no re-pin: a reference re-derived from the source can only show that the
     source equals itself.
   - Add a **"Bug checks"** paragraph (under the lint section or next to the retirement note) that lists the four
     rules and the run-time error each one prevents.
   - Fix every other mention: the intro paragraph (the `npm run check:fidelity` link), the `npm test` row
     (remove "the game-fidelity mutation suite"; add "the lint-rule tests"), the `npm run check` row ("The fidelity
     check runs inside it" becomes the bug checks via lint), **delete** the `npm run check:fidelity` row, the
     module-guidance bullets about import order and "any change the fidelity check flags" (import order still
     matters; a wrong order now shows up in the boot and replay checks), the test-layout list (add
     `tests/unit/lint-rules.test.js`; describe `game-fidelity.test.js` as the record's synthetic tests) and the
     `scripts/game-fidelity.mjs` line ("the retired fidelity check, kept as the record").
   - "Lint exceptions for the game source": add one sentence saying the overrides exist because of the retired
     check, and that turning them back on (one rule at a time, each with a recorded reason) is a planned follow-up.
   - Run `grep -n -i "fidelity\|re-pin\|identityEnforced" README.md` and check every hit still reads correctly.
4. Commit only the owned files, by name. Subject: `test: retire the real-source fidelity check; add lint bug
   checks`. Body line (required): `Gate exception closed (SALT-008): real-source fidelity tests retired,
   identityEnforced removed (DM-01M98MQ5YWTQBWHP2FG5VVMYYE).`
5. **Owner gate**: there is no game feel change. Record "Owner playtest/waiver: OPEN – this WP changes no
   gameplay; the owner may waive with the reason 'no game feel change'." Never write a waiver yourself.

## Test Strategy

- New: `tests/unit/lint-rules.test.js` (config pin plus one behaviour case per rule, temp dir, no network).
- Changed: `game-fidelity.test.js` (real-source groups deleted) and `binding-names.test.js` (reference-free gate
  plus two synthetic cases).
- The evidence reviewers check is the proof runs below, recorded in the Activity Log.

## Proof runs (record each summary line in the Activity Log)

1. `npm run check` from the lane worktree: build OK; lint 0 errors / 0 warnings (42 infos); Vitest with **0
   skipped** in the two fidelity files (record files / passed / skipped); Playwright all green. If the firing replay
   misses its `player.health` tolerance under load, rerun it alone and then the full suite before calling it a
   regression.
2. **Bug-check proof**: in a game module, add a write to an imported binding and add an unlisted two-character
   binding (for example `let qq = 0;`). Then `npm run lint` must fail at the write, and
   `npx vitest run tests/unit/binding-names.test.js` must fail naming `qq`. Revert with
   `git checkout -- src/game` and confirm `git status` shows no `src/game` change. Never commit the throwaway edit.
3. `git grep -n identityEnforced -- ':!kitty-specs'` finds nothing. `git grep -n "check:fidelity"` finds nothing
   outside `kitty-specs/`.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| A rule set in the wrong group, so Biome refuses the config | Group names are listed above, and `npm run lint` fails fast on an unknown key |
| A deleted helper was still used by a kept synthetic test | Delete a helper only after `grep -a` shows no remaining caller; the kept tests must still pass |
| The rule tests pass vacuously (no diagnostics parsed) | Assert the exact `(file, rule)` pairs, and assert that `clean.js` has none; T042's manual "remove a rule" check |
| README still points to `check:fidelity` or the Re-pin rule | The final grep in T045 step 3 |
| Gameplay change rides along | The WP owns no `src/game/**` file; proof run 2 is reverted and checked |

## Definition of Done

- [ ] T041–T045 done and marked done (`spec-kitty agent tasks mark-status T041 T042 T043 T044 T045 --status done`).
- [ ] Four rules on; `npm run lint` 0/0; `lint-rules.test.js` green.
- [ ] Real-source groups deleted; name gate reference-free; 0 fidelity skips; `identityEnforced` and
  `check:fidelity` gone.
- [ ] README retirement note and Bug checks paragraph; no Re-pin rule.
- [ ] Proof runs recorded; commit contains only owned files and the SALT-008 sentence.
- [ ] Owner playtest/waiver recorded as OPEN (or the owner's own words if given).

## Reviewer Guidance

- `git show --stat`: only the owned files. No `src/game/**`, no `scripts/**`, no lockfile.
- `game-fidelity.test.js` diff: only deletions (plus a possible `describe` rename); the kept synthetic and
  capture tests are byte-identical.
- Run `npx vitest run tests/unit/lint-rules.test.js tests/unit/binding-names.test.js tests/unit/game-fidelity.test.js`
  and confirm 0 skipped.
- Repeat proof run 2 yourself (and revert it).
- Read the README fidelity section: past tense, retirement note citing DM-01M98MQ5YWTQBWHP2FG5VVMYYE, no Re-pin rule.

## Out of scope (follow-ups)

- Turning the 14 `src/game/**` Biome overrides back on, one at a time with a recorded reason each. This touches
  game source, so it needs its own mission.
- `baseline-tests.json` in this WP's folder captured `pytest` with 0 tests. If the claim recaptures it, check that
  it used the Vitest runner.

## Activity Log

- 2026-12-07T10:30:34Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-07T16:30:00Z – claude – Replanned at the owner's request (DM-01M98MQ5YWTQBWHP2FG5VVMYYE, which supersedes DM-01M97Z4Y65683JHP7Z9ABQH305): retire the real-source fidelity comparison instead of re-pinning it. The first claim's Conductor run failed; its uncommitted re-pin edits (scripts/game-fidelity.mjs, tests/unit/game-helpers.test.js) were discarded without saving, at the owner's request, and the lane is clean at 60ce21d. Name gate: reference-free, as the owner chose. The kept-names records are not re-keyed, because the reference-free rule has no use for them (215 short bindings, all on the conventional list).
- 2026-12-07T16:36:57Z – unknown – Proof run 1 (npm run check, lane worktree): build OK; lint 0 errors / 0 warnings (42 infos); Vitest 14 files / 311 passed / 0 skipped, the three fidelity-family files 3 files / 50 passed / 0 skipped; Playwright 32 passed (3.4m). Firing replay passed first run, no rerun needed.
- 2026-12-07T16:37:00Z – unknown – Proof run 2 (bug-check proof): throwaway 'weaponSwitchDrawSeconds = qq;' plus 'let qq = 0;' appended to src/game/weapons/weapon-arsenal.js; npm run lint exited 1 at lint/suspicious/noImportAssign (weapon-arsenal.js:272:1); vitest binding-names.test.js failed naming 'src/game/weapons/weapon-arsenal.js:271:5  qq'. Reverted with git checkout -- src/game; git status shows no src/game change. Throwaway edit never committed.
- 2026-12-07T16:37:03Z – unknown – Proof run 3: git grep identityEnforced (outside kitty-specs) finds nothing. git grep check:fidelity finds three comment-only mentions in files this WP does not own: scripts/restructure/split-modules.mjs (a header string it stamps into the game source), src/game/saltline.js (SALT-005 freezes src/game), tests/unit/derive-game-module.test.js (record test, not owned here). No executable reference to the removed npm script remains. The commit contains only the seven owned files (biome.json, package.json, README.md, tests/fixtures/fidelity-gates.json, the two changed unit tests and the new tests/unit/lint-rules.test.js).
- 2026-12-07T16:37:05Z – unknown – Departure from research R15 (no WP changes package.json): the check:fidelity npm script was removed because, checked against the capture, it can only fail now that the real-source comparison is retired; node scripts/game-fidelity.mjs stays available as the record. The lockfile is untouched.
- 2026-12-07T16:37:07Z – unknown – Owner playtest/waiver: OPEN - this WP changes no gameplay; the owner may waive with the reason 'no game feel change'.
- 2026-12-07T16:37:40Z – claude-strata – Kitty Conductor run 138 (primary implement): implementation handed to review. WP09 is done and moved to `for_review`. Summary of the replanned work: **What changed** (commit `3f42bb2`, only the seven owned files): - **T041** — `biome.json`: the four bug rules on top-level `linter.rules` (`noUndeclaredVariables`, `noUnresolvedImports`, `noConstAssign` in `correctness`; `noImportAssign` in `suspicious`). Lint stays 0 errors / 0 warnings / 42 infos. - **T042** — new `tests/unit/lint-rules.test.js`: config pin plus one `it.each` probe per rule in a temp project built from the project's own rules object. One fix during development: Biome 2.6 puts the diagnostic file at `location.path` as a plain string, not `location.path.file`, so the matcher handles both. The manual che…
- 2026-12-07T16:39:38Z – claude – shell_pid=1578061 – Kitty Conductor run 139 (primary review): review: approved. I approved WP09 and moved it to `approved`. **Earlier cycle:** cycle 1 was the owner's replan (retire the fidelity check instead of re-pinning it), not a code review. It raised no issues to check. The replanned scope is delivered. **What I checked:** - **Files changed:** commit `3f42bb2` changes only the 7 files WP09 owns. It does not touch `src/game/**`, `scripts/**`, the lockfile, `tests/fixtures/game-reference.json` or `tests/fixtures/kept-names/*`. - **T041:** the four Biome rules are in top-level `linter.rules`, in the right groups. `npm run lint` gives 0 errors, 0 warnings and the same 42 infos. - **T042:** `tests/unit/lint-rules.test.js` checks the four settings in `biome.json`. It t…
- 2026-12-07T16:43:34Z – owner – shell_pid=1578061 – Owner playtest/waiver: WAIVED by the owner with the reason 'no game feel change' (SALT-002/SALT-008, DM-01M98P225291NM73RPSHGRE6C0).

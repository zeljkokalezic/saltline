---
work_package_id: WP02
title: Strict lint and the three.js dependency
dependencies: []
requirement_refs:
- C-005
- FR-002
- FR-013
- NFR-006
- NFR-007
planning_base_branch: feat/three-from-npm
merge_target_branch: feat/three-from-npm
branch_strategy: Planning artifacts for this mission were generated on feat/three-from-npm. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/three-from-npm unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-three-from-npm-01M937BE
base_commit: 9130066f6a1e32c2b9db8d3977be5492bdea58ae
created_at: '2026-12-05T22:44:08.253922+00:00'
subtasks:
- T006
- T007
- T008
- T009
- T010
phase: Phase 1 - Groundwork before the swap
history:
- !!omap
  - at: '2026-12-05T14:15:37Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: package.json
create_intent: []
execution_mode: code_change
model: ''
owned_files:
- package.json
- package-lock.json
- tests/e2e/support/frame-driver.js
- tests/e2e/support/compare.js
- tests/e2e/support/driver.js
- tests/e2e/boot-check.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP02 – Strict lint and the three.js dependency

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

- **Planning/base branch at prompt creation**: `feat/three-from-npm`
- **Final merge target for completed work**: `feat/three-from-npm`
- **The execution workspace is resolved later**: trust the path printed by
  `spec-kitty agent action implement`, and don't create a worktree yourself.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name, never with
  `git add -A`.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/three-from-npm --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

1. **Zero lint warnings (RISK-4, NFR-007)**: `npm run lint` reports 0 warnings and 0 errors.
2. **Warnings are fatal (FR-013)**: the `lint` script is `biome check --error-on-warnings`, so `npm run check`
   fails on any future warning. This is proven with a scratch warning that is never committed.
3. **Dependency (FR-002 groundwork, NFR-006)**: `three` is in `dependencies` at exactly `"0.180.0"` (no range),
   and the lockfile records the registry integrity `sha512-o+qy…KQg9w==`. It was installed with no lifecycle
   scripts run, and the supply-chain checks are recorded. **Nothing imports it yet**, so the built game is
   unchanged.
4. `npm run check` is green.

## Context & Constraints

- Mission review RISK-4 (`kitty-specs/behaviour-safety-net-01M8YJY4/mission-review.md`): "22 `useOptionalChain`
  (Biome marks the fixes unsafe) and 1 unused catch binding (`tests/e2e/support/frame-driver.js:192`)". The
  counts may have shifted, so T006 takes the real inventory.
- A pre-planning grep found the `a && a.b` patterns in `tests/e2e/support/frame-driver.js` (~17),
  `tests/e2e/support/compare.js` (~4), `tests/e2e/support/driver.js` (~4) and `tests/e2e/boot-check.js` (~3).
  These four files are owned here. If Biome reports a file outside this list, fix it as a recorded out-of-map
  edit with a one-line rationale. Never touch `tests/e2e/stats.spec.js` (WP01), `src/**` or `public/**`.
- `biome.json` `files.includes` covers `tests/e2e/**`, `tests/unit/**`, `scripts/**` and root configs. Do not
  widen or narrow it.
- Supply chain (DIRECTIVE_051, research R5): `three@0.180.0` was published 2025-09-03, has no
  `preinstall`/`install`/`postinstall`, has 0 dependencies and uses the MIT licence. Node 26.14 is Active LTS.
- **SALT-005**: a lint fix must not change test behaviour. Test files are tooling, but a changed truthiness test
  in the frame driver could change what the replays read.

## Subtasks & Detailed Guidance

### Subtask T006 – Install and inventory the warnings

**Steps**:

1. `npm ci` in the lane worktree. Biome 2.6.9 is in the lockfile. Then `npx biome --version` must print
   `2.6.9`.
2. `npx biome check --max-diagnostics=200 2>&1 | tee /tmp/biome-before.txt`. Record in the Activity Log a table
   of rule, file:line and count. The expected total is about 23 warnings plus 1 info. Record what you actually
   find.
3. If any diagnostic is an **error** (not a warning), stop and report it. The baseline (WP01 T001) said lint
   exits 0.

### Subtask T007 – Clear the `useOptionalChain` warnings

**Purpose**: Replace `a && a.b` with `a?.b` **only where it means the same thing**.

**Rule**: `a && a.b` and `a?.b` differ when `a` is a falsy non-nullish value (`0`, `''`, `false`, `NaN`). The
first yields `a`; the second evaluates `a.b` (for example `(0).b` → `undefined`). They also differ when the
expression's *value* is used, not just its truthiness. Example: `x = a && a.b` gives `false` when `a` is
`false`, but `a?.b` gives `undefined`.

**Steps** for each warning:

1. Read the context. Classify the left side: an object/function or null/undefined (safe), or possibly a falsy
   primitive (unsafe).
2. If it's safe, apply the fix by hand or with `npx biome check --write --unsafe <file>`, then **re-read the
   diff line by line**.
3. If it's unsafe, or the result value is consumed in a way that would change, rewrite it explicitly so the
   linter is satisfied and the meaning is kept (for example `a != null && a.b` is not equivalent either; prefer
   an explicit `typeof a === 'object' && a !== null ? a.b : a`). Alternatively, add a targeted
   `// biome-ignore lint/complexity/useOptionalChain: <reason>` with a concrete reason. Record every ignore.
4. Common safe cases in this code: `err && err.stack` where `err` is an Error or undefined;
   `obj && obj.renderer` where `obj` is the game object; `msg.location() && msg.location().url`.

**Validation**:
- [ ] `npx biome check` shows 0 `useOptionalChain`.
- [ ] Every replaced site is listed in the Activity Log as `file:line safe (reason)`, or as ignore/rewrite with
  its reason.

### Subtask T008 – Unused catch binding

**Steps**: In `tests/e2e/support/frame-driver.js`, find each `catch (err)` whose `err` is unused (around line 192:
`} catch (err) { alive = null; }`). Change it to `} catch {`. Leave the catch at ~line 91 alone, because it uses
`err` in `console.warn`. Re-run Biome.

### Subtask T009 – Make warnings fatal

**Steps**:

1. In `package.json`, change `"lint": "biome check"` to `"lint": "biome check --error-on-warnings"`. `check` runs
   `npm run lint`, so it inherits the change. Leave `format` unchanged.
2. Prove it, and don't commit the proof:
   - add a scratch file `tests/unit/__lint_probe.test.js` containing `const a = {}; export const b = a && a.c;`;
   - run `npm run lint`. It must exit non-zero and name `useOptionalChain` (or another warning);
   - delete the file, then run `npm run lint`. It must exit 0.
   - Record both exit codes.
3. Commit T006–T009 together: `chore(lint): clear Biome warnings and fail on warnings (RISK-4)`.

### Subtask T010 – Add `three` exactly 0.180.0

**Purpose**: The dependency exists and is verified before any code uses it. This keeps the supply-chain review
separate from the swap diff.

**Steps**:

1. Before installing, re-check `npm view three@0.180.0 scripts dist.integrity --json`. There must be no
   `preinstall`/`install`/`postinstall`, and the integrity must be
   `sha512-o+qycAMZrh+TsE01GqWUxUIKR1AL0S8pq7zDkYOQw8GqfX8b8VoCKYUoHbhiX5j+7hr8XsuHDVU6+gkQJQKg9w==`.
2. `npm install three@0.180.0 --save-exact --ignore-scripts`.
3. Verify:
   - `package.json` has `"dependencies": { "three": "0.180.0" }`, with no caret and a new top-level
     `dependencies` block;
   - `package-lock.json` has `node_modules/three` with version `0.180.0`, the same integrity and
     `"license": "MIT"`, and no `hasInstallScript`;
   - `npm ls three` prints `three@0.180.0`;
   - `npm audit --omit=dev` output is recorded (expected: 0 vulnerabilities). Record whatever it says.
4. **Build unchanged**: run `npm run build` before and after the install, and compare `dist/` with
   `diff -r` (copy the pre-install `dist/` to a scratch dir first). Nothing imports `three`, so the files must be
   identical. If they differ, stop and report.
5. `npm run check` must be green.
6. Commit `package.json` and `package-lock.json` only:
   `build(deps): add three 0.180.0 (exact) for the npm swap; no lifecycle scripts`. Put the supply-chain record
   in the commit body (integrity, publish date 2025-09-03, scripts none, audit result).

**Validation**:
- [ ] Exact pin, lockfile integrity matching the record, no install scripts.
- [ ] `dist/` byte-identical before and after.

## Test Strategy

There are no new tests. The proofs are lint exit codes (0 normally, non-zero on a probe), the existing suite
staying green (replays and visual unchanged after the frame-driver edits), and a byte-identical `dist/`.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Optional-chain rewrite changes a value the replay snapshot reads | Per-site classification; the full check (replay exact) must stay green; record every site |
| `npm install` runs a script | `--ignore-scripts`, plus the verified absence of scripts |
| Accidental range pin (`^0.180.0`) | `--save-exact`, verified in `package.json` |
| Lint probe file committed | Delete before staging; stage by name |

## Definition of Done

- [ ] T006–T010 done and marked done.
- [ ] `npm run lint` shows 0 diagnostics and exits 0; the probe exit code is recorded.
- [ ] `three@0.180.0` pinned exactly, supply-chain record in the commit body and Activity Log, `dist/`
  unchanged.
- [ ] `npm run check` green.
- [ ] **SALT-002**: no player-facing change (test tooling and an unused dependency). Ask the owner for an
  explicit playtest waiver and record it with its reason.

## Reviewer Guidance

- Read every optional-chain diff hunk against its recorded classification.
- `git diff main -- package.json` shows only the `lint` flag and the `dependencies` block.
- Lockfile `node_modules/three` integrity equals the research record.
- No changes outside owned files without a recorded rationale.

## Activity Log

- 2026-12-05T14:15:37Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-05T14:26:19Z – claude – SALT-002 playtest waiver (blanket, granted by the owner 2026-12-05 before implementation; owner's message verbatim: "givr yjr blanket waiver", meaning "give the blanket waiver"). Scope: WP01, WP02, WP03, WP05, WP06. Reason: these WPs change nothing players receive (checks, tooling, an unused dependency, the unwired generated module, evidence and docs). WP04, the swap, keeps its owner playtest. The waiver lapses for this WP if its implementation ends up changing player-facing output; then ask the owner again.
- 2026-12-05T22:49:02Z – claude – shell_pid=366394 – T006 inventory (npm ci, biome 2.6.9 confirmed): found 23 warnings + 1 info, 0 errors — matches the expected ~23+1. useOptionalChain x21: frame-driver.js 65,121,122,141,143,159,174,190,199,205,221; driver.js 80,101,115; compare.js 186,200,201; boot-check.js 56,62,73; replay.spec.js 74 (out-of-map); scripts/bench-compare.mjs 163 (out-of-map). noUnusedVariables x1: frame-driver.js:192. useTemplate (info) x1: frame-driver.js:117.
- 2026-12-05T22:49:06Z – claude – shell_pid=366394 – T007 per-site classification — all 21 useOptionalChain sites safe, fixed by hand, no biome-ignore and no rewrite needed: frame-driver.js:65 conditional-only (game is game-object-or-null); :121 gameObj=closure game, renderModule only used in truthiness checks and replaceFrame-guarded assignment; :122 originalFrame only in typeof-function check and guarded restore; :141,:143,:159,:174,:205,:221 conditional-only ternaries (g object-or-null); :190 filter predicate keeps identical elements and length; :199 conditional-only. driver.js:80 and boot-check.js:56 String((err&&err.stack)||err) — the ||err fallback makes both forms identical for every err value; driver.js:101, boot-check.js:62,:73 same pattern with err.message; driver.js:115 conditional-only (bootState object-or-null). compare.js:186 errors only truthy/typeof-checked before property reads, falsy primitives return 0 either way; :200,:201 the ||{} fallback yields {} for every falsy expectation in both forms. Out-of-map (rationale: zero-warning criterion RISK-4; neither is a forbidden file): replay.spec.js:74 (tolerances||{})[path] === tolerances?.[path] for every value; bench-compare.mjs:163 conditional-only, text string-or-null. Also frame-driver.js:117 info: concat -> template literal, message identical.
- 2026-12-05T22:49:09Z – claude – shell_pid=366394 – T008: frame-driver.js:192 unused catch binding -> bare catch; the catch at :91 untouched (err used in console.warn). T009: lint script now 'biome check --error-on-warnings' (check inherits it; format unchanged). Probe proof (file deleted, never committed): tests/unit/__lint_probe.test.js with 'const a={}; export const b=a&&a.c;' -> npm run lint exit 1 naming useOptionalChain; after deletion -> exit 0. Commits: f104e6a (lint, T006-T009), 6c72c01 (deps, T010).
- 2026-12-05T22:49:13Z – claude – shell_pid=366394 – T010 supply-chain record (re-checked at install via npm view three@0.180.0): no preinstall/install/postinstall; installed with --save-exact --ignore-scripts; dist.integrity sha512-o+qycAMZrh+TsE01GqWUxUIKR1AL0S8pq7zDkYOQw8GqfX8b8VoCKYUoHbhiX5j+7hr8XsuHDVU6+gkQJQKg9w== matches the research record and the lockfile node_modules/three entry; license MIT; 0 dependencies; published 2025-09-03; Node 26.14 Active LTS; npm audit --omit=dev: 0 vulnerabilities; npm ls three: three@0.180.0; package.json pins "0.180.0" (no caret) in a new top-level dependencies block. Build unchanged: dist/ byte-identical before vs after install (diff -r clean). Full npm run check green: vite build ok, lint 0 diagnostics, vitest 37/37, playwright 9/9 incl. both replays exact (SALT-005 holds). SALT-002: blanket owner waiver (2026-12-05, recorded in this WP's Activity Log) covers WP02 — no player-facing change (test tooling + unused dependency); waiver stands.

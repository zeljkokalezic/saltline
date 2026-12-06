# Mission Review Report: three-from-npm-01M937BE

**Reviewer**: claude (Opus 5.5), Kitty Conductor mission-review phase, unattended
**Date**: 2026-12-06
**Mission**: `three-from-npm-01M937BE`, "three.js from npm"
**Baseline commit**: `e6aa0499968ef0823ab353078dd41110a0be09cd` (`meta.json` `baseline_merge_commit`, last acceptance commit before the squash merge). Pre-mission `main` is `6cc35fd`.
**HEAD at review**: `a50eb12f438d65b52e283067453218ec60486f30` (`feat/three-from-npm`)
**WPs reviewed**: WP01..WP06 (all `done`, 6/6)

## How this review was run

- `spec-kitty review --mission three-from-npm-01M937BE` (and `--mode lightweight`) **did not run**. Both exited 1
  with `MISSION_REVIEW_TEST_EXTRA_MISSING: pytest is not importable from the active Python interpreter`. The
  CLI's interpreter is the pipx venv `spec-kitty-cli`. Installing pytest into it would change the user's tool
  install outside this repo, so I did not. As a result **`mission-review-report.md` (the CLI's machine-readable
  verdict) was not produced**. This report follows the `spec-kitty-mission-review` skill by hand and is written to
  `mission-review.md`, as the project CLAUDE.md requires.
- I ran the project's own handoff gate myself (SALT-001). The first `npm run check` failed at `vite build` with
  `Rolldown failed to resolve import "three"`: the primary checkout's `node_modules` predated the dependency (the
  lane worktrees had it). After `npm ci` from the committed lockfile (41 packages added, 0 vulnerabilities),
  **`npm run check` exited 0**:
  - build: one entry `dist/assets/index-BEtxG69O.js`, 1,378.33 kB, the same hash WP04's review recorded;
  - `biome check --error-on-warnings`: clean;
  - Vitest: 4 files, 64 tests;
  - Playwright: 10/10. That is 3 boot tests, 4 visual scenes against the existing PNGs, the movement and firing
    replays, and the stats test.
- `node scripts/derive-game-module.mjs --check`: `src/game/saltline.js is up to date (698388 bytes)`.
- `git diff --stat 6cc35fd HEAD -- tests/replays tests/visual vite.config.js biome.json`: empty. No reference
  image or replay expectation changed during the mission.
- Not checked: the conductor-side review files for WP03 cycles 3 to 5
  (`/mnt/data/experiments/kitty-conductor/.conductor/reviews/...`) are outside this session's readable
  directories. Their content is known only from the excerpts in the WP03 Activity Log.

---

## Gate Results

### Gate 1: Contract tests
- Command: `SPEC_KITTY_ENABLE_SAAS_SYNC=1 <runner> tests/contract/ -v`
- Result: **N/A**. Saltline is a static JS game with no `tests/contract/` (it has `tests/{e2e,fixtures,replays,unit,visual}`).
  This gate targets the spec-kitty repository itself. The project's equivalent gate, `npm run check`, passed (above).

### Gate 2: Architectural tests
- Command: `<runner> tests/architectural/ -v`
- Result: **N/A**. No `tests/architectural/` exists in this repo.

### Gate 3: Cross-repo E2E
- Result: **N/A**. The mission claims no cross-repo behaviour, and there is no e2e scenarios repo for Saltline.
  No `mission-exception.md` is needed.

### Gate 4: Issue Matrix
- File: none (`issue-matrix.json` / `issue-matrix.md` absent).
- `spec.md` and `tasks/*.md` contain no `#<number>` or GitHub issue references (grep: 0 hits), so finalize-tasks
  correctly scaffolded no matrix.
- Rows: 0. Empty or `unknown` verdicts: 0. `deferred-with-followup` rows without a handle: 0.
- Result: **PASS (vacuous)**

---

## FR Coverage Matrix

| FR ID | Description (brief) | WP Owner | Evidence / Test | Test Adequacy | Finding |
|---|---|---|---|---|---|
| FR-001 | Baseline full check on `main` | WP01 | WP01 Activity Log T001: fresh `npm ci`, `npm run check` on `6cc35fd` exit 0, 79.8 s | ADEQUATE (recorded run) | — |
| FR-002 | three.js from npm, exact r180 | WP02, WP04 | `package.json` `"three": "0.180.0"`; lockfile integrity matches research R5; `build-output.test.js` pin + installed-version test | ADEQUATE | — |
| FR-003 | Embedded copy removed | WP03, WP04 | `public/game/saltline.js` deleted; `derive-game-module.test.js` "carries no three.js library code"; generator `checkOutput` removed-statement markers; `fidelity.test.js` "no longer references the embedded copy" | ADEQUATE | — |
| FR-004 | Add-on from the same package | WP03 | Module imports `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js`; test asserts one import and no inlined add-on messages | ADEQUATE | — |
| FR-005 | Exactly one three.js copy, automated | WP04 | `build-output.test.js` counts the r180 instance-guard warning text across `dist/assets/*.js` (=1); mutation-checked in WP04 T019 | ADEQUATE | — |
| FR-006 | Readable three.js names | WP03 | Rename table: every rename is a real `three@0.180.0` export; counts pinned (89 / 766, `lt` 18+2, `mergeGeometries` 5); output re-resolution self-check | ADEQUATE | — (766 vs research 797 reconciled exactly; owner decision recorded) |
| FR-007 | Rest of the game code unchanged, repeatable check | WP03, WP04 | Regeneration byte-equality test; generator identity self-check (undoing renames must reproduce the spliced capture) | ADEQUATE | — |
| FR-008 | Movement replay passes unrefreshed | WP04, WP05 | Replay test passes; `movement.json` unchanged since `6cc35fd` (verified here) | PARTIAL: no automated guard against a future refresh; mission-time property verified by audit | — |
| FR-009 | Screenshot refresh only with inspection and sign-off | WP05 | Refresh audit: no screenshot refresh happened (verified: `tests/visual` unchanged) | ADEQUATE (vacuous: no refresh) | — |
| FR-010 | Refresh separate from the swap | WP04, WP05 | Lane commits kept them separate; **landed history does not** | PARTIAL | [DRIFT-1] |
| FR-011 | Stop on non-official three.js | WP03 | Research R4 (exports, strings, add-on literals); fail-closed generator with 20+ synthetic `DeriveError` fixtures; no `DeriveError` on the real capture | ADEQUATE | — |
| FR-012 | Runtime adjustments preserved | WP04 | Indirect but strong: single-copy test + 4/4 screenshots + exact draw calls/triangles (494 / 2,902,527) | ADEQUATE | — |
| FR-013 | Lint warnings cleared and enforced | WP02 | `lint` = `biome check --error-on-warnings` (inherited by `check`); reviewer probe showed exit 1 on an injected warning; clean here | ADEQUATE | — |
| FR-014 | Frame-driver mouse note | WP06 | Commit `70aff19` on `feat/three-from-npm` (reachable); both files carry the note | ADEQUATE (doc) | — |
| FR-015 | Owner benchmark | WP05 | Owner run on the swapped build: verdict PASS, frame median +0.5 %, ready −0.1 %, p99 recorded for both | ADEQUATE (owner report) | [RISK-3] note |
| FR-016 | Owner playtest incl. mouse, touch, gamepad | WP04, WP05 | Owner, verbatim: "playtest done all good" | PARTIAL | [DRIFT-2] |
| FR-017 | README and decision note current | WP05 | README commit (`abba1a2`, squashed): npm `three`, module script, generator and `--check`, replaced fidelity check, stats, lint, refresh rules, Decisions note | PARTIAL | [DRIFT-3] |

**NFRs**

| NFR | Threshold | Evidence | Status |
|---|---|---|---|
| NFR-001 | 4 scenes, 10/10 | WP05 T023 10/10 (runs 4, 6 and 8 under load); 4/4 here | MET |
| NFR-002 | Movement exact, firing in tolerance, 10/10 | WP05 T023 10/10; pass here | MET |
| NFR-003 | Median ≤ +5 %, p99 recorded, calls/tris identical | +0.5 %; p99 52.7 vs 49.1 ms recorded; 494 / 2,902,527 exact (automated) | MET |
| NFR-004 | ≤ 1,531,183 bytes | 1,378,335 bytes (smaller than the 1,391,985-byte capture); automated | MET |
| NFR-005 | Check < 3 min, boot < 60 s | 83.6 s / 36.5 s (WP05); about 1.5 min here | MET |
| NFR-006 | One new dependency, exact pin, no install scripts, supply-chain record | `three@0.180.0` only, 0 transitive dependencies, no lifecycle scripts, record in research R5 | MET |
| NFR-007 | 0 warnings, 0 errors | Clean here | MET |

**Constraints**: C-001 (owner playtest and the behaviour net show no change), C-002 (exact pin), C-003 (identity
self-check), C-004 (no new network use; fonts only), C-005 (no CI or hook added; `.github`/`.githooks` absent from
the diff) and C-006 (`bench-compare.mjs` changed only by one truthiness-preserving optional-chain lint edit) are met.
C-007 is met with the qualification in DRIFT-2.

---

## Drift Findings

### DRIFT-1: The squash merge folded the pre-swap stats baseline into the swap commit; the per-WP commits behind the acceptance evidence are unreachable

**Type**: LOCKED-DECISION VIOLATION (contract rule, landed history only)
**Severity**: MEDIUM
**Spec reference**: FR-010; `contracts/refresh-protocol.md` rule 2 and "Reviewer checks"; README "A commit that changes how the game is built or supplied never contains a refresh."
**Evidence**:
- `git show --stat 046af36` ("squash merge of mission") contains both swap paths (`package.json`, `package-lock.json`,
  `index.html`, `public/game/saltline.js` deleted, `scripts/derive-game-module.mjs`, `src/game/saltline.js`) and a
  refresh path as the contract defines it (`tests/fixtures/render-stats.json`, +11).
- The lane commits that kept them apart (`767236b` stats baseline, `b56e022` swap) still exist as objects
  (`git cat-file -t` → `commit`), but **no branch contains them**. `git branch -a --contains b56e022` returns
  nothing, and only `feat/three-from-npm` and `main` (plus older branches) exist. Once reflogs expire, `git gc`
  will prune them.
- The acceptance matrix (FR-002/003/005/009/010/012/016/017) cites `b56e022`, `767236b` and `abba1a2` as evidence.

**Analysis**: FR-010's literal text concerns "reference images or replay expectations", and none changed, so no
player-facing or reference risk shipped. But the mission's own contract extends "refresh" to the stats fixture
and requires that "no commit touches both a swap path and a refresh path". On the durable history the reviewer
check now fails, and the stated purpose ("each can be reviewed and reverted alone") is lost: reverting the swap
on `main` would also delete the baseline fixture. Per-WP traceability is lost too. The squash strategy of
`spec-kitty merge` conflicts with a commit-separation requirement, and neither the plan nor the merge step
accounted for that.

### DRIFT-2: The owner playtest ran on the dev server, not the production build, and the report does not name the input methods

**Type**: PUNTED-FR (partial)
**Severity**: MEDIUM
**Spec reference**: FR-016, User Story 1 scenario 4, SC-001, C-007; `quickstart.md` §5
**Evidence**:
- `quickstart.md:56` tells the owner to playtest `npm run build && npx vite preview --port 4173`.
- WP05 Activity Log (15:06:53Z): "the owner playtested the dev server (npm run dev, http://localhost:5173/)".
  The owner's verbatim report is "playtest done all good".

**Analysis**: The dev server serves the unbundled module with Vite's esbuild-prebundled `three`. Players receive
the Rolldown-minified single bundle in `dist/`, which research challenge A3 named as the place where minification
could differ. The production bundle was exercised by automation (boot, screenshots, replays, stats) and by the
owner's `npm run bench` (performance only). The human input check on mouse, pointer lock, touch and gamepad, which
the spec gives only to the owner, therefore covered a different artifact from the one shipped. The verbatim report
also does not confirm that every input method named in SC-001 was exercised. The residual risk is low, because the
input-handling code is byte-identical game code. But FR-016/SC-001 as written ("the swapped build … keyboard,
mouse, touch and gamepad") is evidenced only partially, and the acceptance matrix records it as a clean pass.

### DRIFT-3: README refresh guidance contradicts itself and the refresh contract

**Type**: PUNTED-FR (doc accuracy)
**Severity**: LOW
**Spec reference**: FR-017; `contracts/refresh-protocol.md` rules 3 and 6
**Evidence**:
- `README.md:62` (commands table) says `npm run test:refresh` is "The **only** way screenshot references and replay
  expectations are created or changed."
- `README.md:327-333` says screenshots and replays are never refreshed together and gives per-project commands
  instead.
- Contract rule 3 says "Do **not** use `npm run test:refresh`".
- The README's refresh section also omits contract rule 6 (after a refresh: full check plus a repeat of the
  10-run stability). WP05's reviewer flagged (b) and (c) as non-blocking follow-ups. Nothing after the merge
  records them.

**Analysis**: A future agent that reads only the commands table is told to use the one command the contract
forbids for a single-kind refresh. This is the exact RISK-1 path this mission was meant to close.

---

## Risk Findings

### RISK-1: Review follow-ups were deferred silently, with no post-merge record

**Type**: CROSS-WP-INTEGRATION (process)
**Severity**: LOW
**Location**: WP03 `review-cycle-4.md`, WP04 `review-cycle-1.md`, WP05 `review-cycle-1.md`
**Trigger condition**: the follow-ups were written only inside approval notes. `retrospective.yaml` has `gaps: []` and `proposals: []`.

**Analysis**: These non-blocking items exist only in the review records:
- WP03: the Annex B error prints "statement -1", because hoisted bindings keep `stmt -1`.
- WP04: `contracts/build-output.md` says `require('three/package.json')`, which `three`'s exports map refuses; the
  test resolves through the `import` condition instead.
- WP05: (a) the raw bench paste is truncated in the log; (b) and (c), see DRIFT-3.

They are listed under Open items below so they are not lost.

### RISK-2: WP03 review history is partly outside the repo and misnumbered

**Type**: CROSS-WP-INTEGRATION (traceability)
**Severity**: LOW
**Location**: `kitty-specs/three-from-npm-01M937BE/tasks/WP03-game-module-generator/`
**Trigger condition**: auditing WP03's 7 review rounds from the repo alone.

**Analysis**: WP03 went through 6 rejections (the retrospective records n-001), 3 forced backward rewinds (all
rejection rewinds, none forced approvals) and two conductor blocks. Only cycles 1, 2, 6 and 7 are in-repo as
`review-cycle-1..4.md`. `review-cycle-3.md` is headed "cycle 6". The feedback for cycles 3 to 5 lives at
`.conductor/reviews/...` outside the repo, so this review could not read it. The final code was independently
verified (see below), so the risk is to audit trail only. No `ReviewerSelfApproval` or arbiter events exist.

### RISK-3: The p99 frame time on the swapped build is about 7 % higher in the owner's benchmark

**Type**: BOUNDARY-CONDITION (performance; informational)
**Severity**: LOW
**Location**: WP05 Activity Log T025
**Trigger condition**: an owner bench on the Quadro K2200, 3 runs each.

**Analysis**: The medians: build p99 52.7 ms vs capture 49.1 ms. NFR-003 only requires p99 to be *recorded*, and
the bench verdict (median-based) is PASS at +0.5 %. The per-run p99 values overlap heavily (capture 49.1/57.1/48.2,
build 52.7/57.0/49.7), so this is within run noise. It is noted so that the next de-minifying mission compares
against both numbers rather than assuming p99 parity.

### Verified non-risks (checked, nothing found)

- **Generator correctness on the real capture**: `--check` reproduces the committed module byte for byte. The
  identity self-check proves that every non-rename byte equals the spliced capture. WP03's 7 review rounds
  hardened scope resolution: destructuring writes, block hoisting, catch bodies, static blocks, decorators and
  Annex B block functions all fail closed.
- **Strict-mode switch** (classic script → module): research R3 found 0 parse errors in strict mode, no `with`,
  no undeclared assignments and no top-level `this`. The behaviour net and the owner bench were green.
- **Namespace-as-value** (`{THREE:THREE}` is now a sealed module namespace object): grep finds no `.THREE` reads
  in repo code or tests outside `kitty-specs/`. Research A8 accepted this.
- **Lint edits** (`?.` rewrites in test support and `bench-compare.mjs`): each rewrite gives the same result for
  falsy non-nullish left sides, in the forms used here (`!x || !x.y`, `(x && x.y) || x`, `x && x.y ? …`).
- **Boot failure-injection test**: still effective after the swap, because it asserts that the route matched
  (challenge A7).

---

## Silent Failure Candidates

| Location | Condition | Silent result | Spec impact |
|---|---|---|---|
| `scripts/derive-game-module.mjs:125` (`declaredNames`) | Statement that declares nothing | `[]` | None: correct by definition; unknown shapes fail closed elsewhere |
| `scripts/derive-game-module.mjs:147` (`lookup`) | Name not bound in any scope | `null` (a free reference) | None: free references to removed names are rejected by `checkOutput` |
| `tests/unit/build-output.test.js:39`, `fidelity.test.js` build block | `dist/index.html` absent | whole describe block **skipped** | Low: `npm run check` always builds first. A bare `vitest run` without a build silently skips the FR-005 and NFR-004 checks (same design as the pre-existing fidelity build block) |

No `catch { return "" }`-style swallowing was introduced. Every generator `catch` re-throws as `DeriveError`, or
exits 1 at the CLI.

---

## Security Notes

| Finding | Location | Risk class | Recommendation |
|---|---|---|---|
| `execFileSync('git', ['rev-parse','--short','HEAD'])` uses list arguments and no shell | `tests/e2e/stats.spec.js:51` | none | — |
| New runtime dependency `three@0.180.0` | `package.json`, lockfile | supply chain | Already controlled: exact pin, sha512 integrity, no lifecycle scripts, 0 transitive deps, 15-month-old release (research R5). `npm ci` here: 0 vulnerabilities |
| Generator `--out` writes an arbitrary path given on the CLI | `scripts/derive-game-module.mjs:1376` | PATH (dev tool) | Acceptable: developer-run script with no untrusted input. The write is atomic (temp file + rename) |

No HTTP, auth, locking or shell-string subprocess code was added. Offline behaviour is unchanged: the build adds
no network origins.

---

## Final Verdict

**PASS WITH NOTES**

### Verdict rationale

All 17 FRs are implemented and evidenced:
- 10 FRs by tests that constrain the real production path (regeneration byte equality, the single-copy marker on
  the real `dist/`, the size budget, the exact pin, the fail-closed fixtures, the replays and render stats on the
  real build);
- the other 7 (FR-001, 009, 010, 014, 015, 016, 017) by recorded runs, audits, owner reports or doc review.

All 7 NFRs meet their thresholds. The full handoff gate `npm run check` passes at HEAD on a clean install, and the
generated module is reproducible from the capture. No locked decision is violated in the code. There are no
non-goal invasions: only three.js references were renamed, no three.js upgrade, no CI or hooks, and the benchmark
method is unchanged. There are no CRITICAL or HIGH findings and no security findings.

The two MEDIUM findings are process and evidence gaps, not shipped defects:
- DRIFT-1: the squash merge broke the contract's commit separation on the landed history and orphaned the cited
  commits.
- DRIFT-2: the owner playtest covered the dev server rather than the production bundle.

Spec-kitty's own `review` gate could not run (pytest missing in its pipx environment), so its machine-readable
verdict file does not exist.

### Open items (non-blocking follow-ups)

1. *(Settled 2026-12-06 by owner waiver, see Owner disposition.)* **DRIFT-2 (owner)**: playtest the **production** build once (`npm run build && npx vite preview --port 4173`)
   with keyboard and mouse (incl. pointer lock), touch and gamepad. Record the result verbatim, or record an
   explicit waiver stating that the dev-server playtest is accepted.
2. *(Settled 2026-12-06: squashed history accepted, see Owner disposition.)* **DRIFT-1 (owner decision)**: either keep the lane commits reachable (for example, tag `767236b` and `b56e022`)
   before reflog expiry, or record that squash-merged history is accepted for refresh separation. For future
   missions with a commit-separation rule, put the rule in the merge plan (a non-squash merge, or a separate
   refresh commit after the squash).
3. **DRIFT-3**: fix `README.md:62` so it no longer calls `npm run test:refresh` "the only way", and point to the
   per-project commands. Add contract rule 6 (full check plus 10-run stability after a refresh) to the README
   refresh section.
4. `contracts/build-output.md`: replace `require('three/package.json')` with the `import`-condition resolution the
   test actually uses (WP04 follow-up).
5. Generator nit: record the declaring statement index during `hoist`, so Annex B errors stop printing
   "statement -1" (WP03 follow-up).
6. Keep the owner's raw bench paste in full if it is wanted as evidence. The logged entry is a restructured
   transcription and is truncated (WP05 follow-up a).
7. Tooling: make `spec-kitty review` runnable here (`pipx inject spec-kitty-cli pytest`, the owner's call), then
   rerun it to produce `mission-review-report.md`.
8. Process: keep conductor review feedback for every cycle in-repo (`review-cycle-N.md`, numbered by actual
   cycle), so a WP's whole review history can be audited from git (RISK-2).
9. Local environment: the primary checkout needs `npm ci` after merging any mission that changes dependencies.
   This review found `three` missing, and the first `npm run check` failed at build.

## Owner disposition

2026-12-06: the owner read this review on the Kitty Conductor dashboard and replied, verbatim:
"All good record as done".

Recorded as the owner accepting the **PASS WITH NOTES** verdict and closing the mission review as done.

2026-12-06: asked whether that reply also settled open items 1 and 2, the owner replied, verbatim:
"settle both". Recorded as:

- **Item 1 / DRIFT-2: settled by owner waiver.** The owner accepts their dev-server playtest ("playtest done all
  good") as the SALT-002 / FR-016 playtest for the swap. No separate playtest of the production build is required.
  Reason: the owner's acceptance; the production bundle is covered by the automated boot, screenshot, replay and
  stats checks and by the owner's benchmark on `dist/`.
- **Item 2 / DRIFT-1: settled by accepting the squash-merged history.** The landed commit `046af36` (swap and stats
  baseline together) is accepted as the record. The lane commits `767236b` and `b56e022` were **not** tagged and
  may be pruned by `git gc`.

The remaining open items (3 to 9) stay as non-blocking follow-ups.

## Retrospective Reminder

The canonical post-merge sequence is: **mission review → author or verify the retrospective (`retrospect create`)
→ surface findings (`summary` aggregates; `synthesize` reviews proposals)**.

The record exists. In this repo it is `kitty-specs/three-from-npm-01M937BE/retrospective.yaml` (generated
2026-12-06T15:27:44Z, `findings_status: has_findings`). It records WP03's 6 rejection cycles, 3 forced rewinds and
3 implementation cycles. It has `gaps: []` and `proposals: []`, so the follow-ups above (DRIFT-1..3, RISK-1) are
not in it yet. Next:

- `spec-kitty retrospect summary`: cross-mission aggregation (read-only).
- `spec-kitty agent retrospect synthesize --mission three-from-npm-01M937BE`: inspect proposals (dry-run).
- `spec-kitty agent retrospect synthesize --mission three-from-npm-01M937BE --apply`: apply proposals (mutates).

---
work_package_id: WP04
title: Full check wiring and Biome
dependencies:
- WP01
- WP02
- WP03
requirement_refs:
- C-004
- C-005
- FR-004
- FR-009
- FR-011
- FR-012
- NFR-005
- NFR-006
- NFR-007
planning_base_branch: feat/behaviour-safety-net
merge_target_branch: feat/behaviour-safety-net
branch_strategy: Planning artifacts for this mission were generated on feat/behaviour-safety-net. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/behaviour-safety-net unless the human explicitly redirects the landing branch.
subtasks:
- T018
- T019
- T020
- T023
- T024
phase: Phase 3 - Check wiring and tooling
history:
- at: '2026-12-03T19:33:19Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
- at: '2026-12-04T00:00:00Z'
  actor: user
  action: 'Amended: commit hook dropped; checks are suggested after committing instead'
agent_profile: implementer-ivan
authoritative_surface: package.json
create_intent:
- biome.json
execution_mode: code_change
model: ''
owned_files:
- package.json
- package-lock.json
- biome.json
- tests/e2e/boot-check.js
- tests/e2e/boot.spec.js
- tests/unit/fidelity.test.js
- scripts/bench-compare.mjs
- scripts/extract-capture.mjs
- vite.config.js
- vitest.config.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP04 – Full check wiring and Biome

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `implementer-ivan`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and select the best match for this work package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/behaviour-safety-net`
- **Final merge target for completed work**: `feat/behaviour-safety-net`
- **Actual execution workspace is resolved later**: `/spec-kitty.implement` decides the lane workspace path from `lanes.json` and records the lane branch in `base_branch`. Sequential WPs in the same lane reuse the same worktree.
- **If the resolved workspace differs from your expectation**: trust the path printed by `spec-kitty agent action implement`; do not manually create a different worktree.
- **If human instructions contradict these fields**: stop and resolve the intended landing branch before working.
- **Never commit `kitty-specs/` files on the lane branch.** Commit only your owned code files there (`git add <owned files>`, not `git add -A`). Record Activity Log entries and status only through `spec-kitty` commands, which write to the planning branch; if `kitty-specs/` shows as changed in the lane worktree, leave it uncommitted. (WP01's approval was refused by the lane guard for this reason.)

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) or the Activity Log below. If this WP was returned from review, every feedback item is your TODO list; log what you changed for each.

---

## Objectives & Success Criteria

Turn the pieces into one gate and one fast local feedback loop, **without a commit hook**:

1. `npm run check` = build, Biome lint, Vitest, all Playwright projects
   (boot, visual, replay), in under 3 minutes from a clean build (FR-009,
   NFR-005).
2. Biome formats and lints **owned code only** — never the verbatim game
   script, stylesheet, page, governance files or build output (FR-011, C-001).
3. Commits are never blocked or slowed by tests. Instead the workflow
   **suggests running the comparison checks after committing** — `npm run check`
   (or the narrower `npm run check:visual` / `npm run check:replay`) — and the
   exact suggestion is recorded for WP05's README (FR-012). The full check
   stays the handoff gate (SALT-001).
4. Exactly **one** new direct dev dependency (Biome), zero runtime
   dependencies (NFR-007, SALT-006); no CI (C-004); no git hook files.

**Done when**:

- `npm run check` exits 0 on the merged lane, timed < 3 min from a clean build.
- `npm run lint` and `npm run format` behave per the contract; excluded paths
  are untouched (verified by fidelity hashes).
- No `.githooks/` directory or hook-install script exists; a plain commit runs
  no checks and no `core.hooksPath` is set.
- Existing fidelity tests pass after the one-time reformat (same recorded
  hashes).
- No CI workflow file exists; the dependency count stays at four dev
  dependencies (three existing + Biome).

---

## Context & Constraints

Read first:

- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/npm-scripts.md` — the
  exact script contract (names, behaviour, Playwright projects).
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/post-commit-check.md` —
  the suggested post-commit comparison run (no hook; commits are never
  blocked).
- `kitty-specs/behaviour-safety-net-01M8YJY4/research.md` — D5/D6 and the
  Supply chain table (Biome 2.6.9 chosen; 2.6.10 is < 7 days old and rejected).
- `package.json`, `playwright.config.js` (WP02's state), `vitest.config.js`.
- `tests/unit/fidelity.test.js` — hashes must stay equal to
  `tests/fixtures/capture-hashes.json`.

Constraints and ownership:

- Owned files: `package.json`, `package-lock.json`, `biome.json`, plus the
  **existing** owned files this WP formats once (`tests/e2e/boot-check.js`,
  `tests/e2e/boot.spec.js`, `tests/unit/fidelity.test.js`,
  `scripts/bench-compare.mjs`, `scripts/extract-capture.mjs`,
  `vite.config.js`, `vitest.config.js`).
- Do **not** edit `playwright.config.js` (WP02), `tests/e2e/visual.spec.js`,
  `tests/e2e/replay.spec.js`, `tests/e2e/support/**`, `tests/replays/**`,
  `tests/visual/**`, `README.md` (WP05), or the game/page/stylesheet.
- Do **not** create `.githooks/`, `scripts/hooks-install.mjs` or any other
  commit hook; the owner dropped the hook because the comparison checks take
  minutes and commits must stay fast.
- The one-time `npm run format` run may rewrite files created by WP01–WP03 that
  have already landed in this lane. That is expected and not an ownership
  violation — do not list those files in `owned_files`; simply format what is
  present and record the file list in the Activity Log.
- No hook-manager package and no CI service (C-004, NFR-007).
- nvm per shell: `. ~/.nvm/nvm.sh && nvm use >/dev/null && <command>`.

---

## Subtasks & Detailed Guidance

### Subtask T018 – Update `package.json` scripts

**Purpose**: Implement the script contract so one command is the handoff gate.

**Steps**:

1. Keep unchanged: `dev`, `build`, `preview`, `test`, `bench`.
2. Set the script rows from `contracts/npm-scripts.md` exactly:

   ```json
   "lint": "biome check",
   "format": "biome check --write",
   "check:boot": "vite build && playwright test --project boot",
   "check:visual": "vite build && playwright test --project visual",
   "check:replay": "vite build && playwright test --project replay",
   "check": "vite build && npm run lint && vitest run && playwright test",
   "test:refresh": "vite build && playwright test --project visual --update-snapshots && REPLAY_REFRESH=1 playwright test --project replay"
   ```

   Notes:
   - `check` must run Biome **after** the build so formatting/lint failures
     fail the gate before spending Playwright time.
   - `test:refresh` is the only command that updates references/expectations;
     it must print what changed (Playwright prints updated snapshots; the replay
     spec prints old → new lines).
   - `REPLAY_REFRESH=1` is a POSIX prefix; the repo targets Linux. Do not add
     `cross-env` (NFR-007).
3. Verify every script exists with `npm run 2>/dev/null` or `npm pkg get scripts`.
4. Do not add `hooks:install`, a pre-commit or pre-push hook, or CI. Commits
   stay plain git commits; the suggested post-commit run lives in the README
   (WP05) and in this WP's Activity Log.

**Files**: `package.json` (edit).

**Validation**: listed scripts match the contract names and behaviour; JSON is
valid (`node -e "JSON.parse(require('fs').readFileSync('package.json'))"`).

### Subtask T019 – Install and audit `@biomejs/biome` 2.6.9

**Purpose**: One formatter+linter with supply-chain evidence (DIRECTIVE_051,
DM-01M8YNPAZ421JXKNC9ETZQA089).

**Steps**:

1. Install exactly:
   `. ~/.nvm/nvm.sh && nvm use >/dev/null && npm install --save-dev --save-exact --ignore-scripts @biomejs/biome@2.6.9`
2. Verify: `npx biome --version` prints `2.6.9`; `npm query ':attr(scripts, [postinstall])'`
   and the `[install]`/`[preinstall]` equivalents show no new install scripts
   (platform binary comes from `@biomejs/cli-<platform>` optional dep).
3. `npm audit signatures` — record verified signature/attestation counts and
   any failure.
4. Confirm the lockfile pins 2.6.9 exactly and that direct dev dependencies are
   still four (three existing + Biome); zero `dependencies` field entries.
   Record the publish date (2026-11-24) and official repository evidence in the
   Activity Log for the reviewer.
5. Do not run `npm audit fix` or bump anything else.

**Files**: `package.json`, `package-lock.json` (edit).

**Validation**: Biome runs without lifecycle scripts; audits clean; dependency
count evidence recorded.

### Subtask T020 – Write `biome.json`

**Purpose**: Format/lint owned code only, with the verbatim and governance
paths excluded (research D6; SALT-005 protection).

**Steps**:

1. Confirm the configuration schema/keys for the installed version before
   writing — read the bundled configuration documentation/schema in
   `node_modules/@biomejs/biome` (and/or run `npx biome init` in a scratch dir,
   never in the repo) so `files.includes`/`files.ignore` keys are correct for
   v2.6.9. Do not paste a schema from memory.
2. Include owned code: `tests/` (excluding reference PNGs and replay JSON? —
   JSON is owned data and fine to format, but references are binary), `scripts/`,
   root config files (`package.json`, `playwright.config.js`, `vite.config.js`,
   `vitest.config.js`).
3. Exclude explicitly: `public/`, `src/styles/ui.css`, `index.html`, `dist/`,
   `kitty-specs/`, `.kittify/`, `package-lock.json`, `test-results/`,
   `playwright-report/`, and binary references (`tests/visual/**`).
4. Set formatter/linter defaults sensibly (indent, line width) and enable the
   recommended lint rules; avoid rules that would rewrite semantics. If any
   rule produces noisy false positives on the Playwright/Vitest specs, disable
   that single rule with a recorded reason — not the whole linter.
5. Prove exclusions: `npx biome check` must not report or write any excluded
   path; `git diff --stat public src/styles/ui.css index.html` after a format run
   must be empty.

**Files**: `biome.json` (new).

**Validation**: `npx biome check` exits 0 on owned code; excluded paths
untouched; no ignored file listed in output.

### Subtask T023 – One-time reformat with fidelity and lint proof

**Purpose**: All owned code has one style; the verbatim files remain
byte-identical (FR-011, SALT-005).

**Steps**:

1. Before formatting, record the fidelity hashes by running `npm test`.
2. Run `npm run format` (Biome writes owned code only). Record the list of
   files it changed (from `git diff --stat`) in the Activity Log — this may
   include WP01–WP03 files that landed in this lane, which is expected.
3. Run `npm test` again: fidelity hashes must be unchanged (game script,
   stylesheet, page, and `dist/` copies after a build). If any fidelity test
   fails, stop and fix `biome.json` excludes — never edit the excluded files to
   satisfy the formatter.
4. Run `npm run lint`: exit 0.
5. Confirm excluded paths untouched:
   `git status --porcelain public/ src/styles/ui.css index.html kitty-specs/ .kittify/`
   shows no modifications from formatting.
6. Do not reformat `package-lock.json`, `dist/`, `test-results/`, or
   `tests/visual/**`.

**Files**: existing owned files (formatting only), `biome.json` (if a rule
needs correcting).

**Validation**: fidelity green, lint green, excluded paths untouched, changed
file list recorded.

### Subtask T024 – Measure the full check and record the post-commit suggestion

**Purpose**: Prove NFR-005/NFR-006 budgets and make the suggested post-commit
run concrete.

**Steps**:

1. Measure `npm run check` from a clean build (`rm -rf dist test-results` first)
   end to end; it must exit 0 and finish `< 3 min`; record wall time and the
   per-phase split (build, lint, vitest, boot/visual/replay) if available.
2. Sanity-check `npm run check:visual` and `npm run check:replay` independently
   — both exit 0; record their wall times. These are the shorter commands the
   post-commit suggestion offers when full-check time is unwanted.
3. Confirm plain commits are never blocked: with no `core.hooksPath` set
   (`git config --get core.hooksPath` must print nothing or be unset) and no
   hook files present, a scratch commit of a deliberately misformatted file
   succeeds; do not leave that commit behind. Record the evidence.
4. Record the exact post-commit suggestion for WP05's README (e.g. "After
   committing, run `npm run check` before handing off; for a quick check run
   `npm run check:visual` / `npm run check:replay`"). Keep the wording factual;
   no hook is installed and nothing runs automatically.
5. If the full check exceeds 3 min, report the bottleneck and the measured
   worker count; do not silently trim tests. The owner decides whether to tune
   workers (WP02's env override) — record the recommendation.

**Files**: none new (Activity Log evidence).

**Validation**: timings recorded and within budgets; all wired commands exit 0;
commit path proven unblocked; suggested command recorded.

---

## Test Strategy

```bash
. ~/.nvm/nvm.sh && nvm use >/dev/null
npm ci --ignore-scripts
npm run lint
npm test
npm run check:boot
npm run check:visual
npm run check:replay
rm -rf dist test-results && npm run check        # timed, must exit 0
git config --get core.hooksPath                  # must print nothing
```

Record every timing and audit result in the Activity Log. No CI, no hook, no
extra dependency.

---

## Risks & Mitigations

- **Biome touching verbatim files** → explicit excludes in `biome.json`, plus
  `npm test` fidelity proof after the format run; stop and fix config on any
  failure (A6).
- **Repo-wide reformat rewriting WP01–WP03 files** → expected; they landed
  before this WP; do not add them to `owned_files`; record the file list.
- **Commits are no longer guarded by checks** → accepted by the owner: commits
  stay fast, and WP05's README states plainly that the comparison run is a
  suggested step after committing, not an automatic one.
- **Someone recreating the dropped hook** → do not add `.githooks/`,
  `hooks:install`, `core.hooksPath`, or pre-push scripts; verify none exist.
- **Playwright CLI flag `--update-snapshots` fighting config
  `updateSnapshots: 'none'`** → CLI flag intentionally overrides for
  `test:refresh`; verify normal runs still write nothing.
- **POSIX prefix `REPLAY_REFRESH=1` on non-Linux** → repo targets Linux; do not
  add `cross-env`. Document the assumption in the Activity Log.
- **Biome config key drift across versions** → read the installed schema; pin
  exact 2.6.9.

---

## Definition of Done

- Scripts in `package.json` match `contracts/npm-scripts.md`; `npm run check`
  exits 0 in < 3 min.
- `@biomejs/biome` 2.6.9 exact, audits clean, no install scripts, one new dev
  dep; `biome.json` includes/excludes verified; excluded files untouched.
- One-time format complete; fidelity hashes unchanged; lint exits 0.
- No commit hook: `.githooks/` absent, `hooks:install` not in scripts, no
  `core.hooksPath` set; plain commits run no checks.
- The post-commit suggestion (run `npm run check` after committing; narrower
  project commands available) recorded for WP05; no CI workflow created.
- `git status` clean except intended files; no test commits left behind.

## Reviewer Guidance

- Confirm script names and behaviour against `contracts/npm-scripts.md`; check
  `check` runs lint after build and all three projects.
- Confirm Biome is exactly 2.6.9, installed with `--ignore-scripts`, signature
  audit recorded, and that dependency counts are four dev / zero runtime.
- Confirm excludes cover `public/`, `src/styles/ui.css`, `index.html`, `dist/`,
  `kitty-specs/`, `.kittify/`, `package-lock.json`, `test-results/`,
  `playwright-report/`, and that fidelity hashes are unchanged after the format
  run.
- Confirm **no** commit hook exists and no `core.hooksPath` is configured;
  commits must neither run checks nor be blocked.
- Confirm the recorded post-commit suggestion matches `contracts/post-commit-check.md`.
- Confirm `test:refresh` is the only writer and prints changes; normal runs
  write nothing.
- Confirm recorded timings are measurements, not estimates.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T19:33:19Z – system – Prompt created.
- 2026-12-04T00:00:00Z – user – Amended: commit hook dropped; checks are suggested after committing instead.
- 2026-12-04T23:33:07Z – claude – shell_pid=340004 – T018 scripts wired per contracts/npm-scripts.md: added lint (biome check), format (biome check --write), check:visual, check:replay, test:refresh; retargeted check:boot at --project boot; check is now 'vite build && npm run lint && vitest run && playwright test' so Biome runs after the build and fails the gate before Playwright time. dev/build/preview/test/bench unchanged. REPLAY_REFRESH=1 is a POSIX prefix (repo targets Linux); no cross-env added (NFR-007). JSON validates via node -e JSON.parse.
- 2026-12-04T23:33:22Z – claude – shell_pid=340004 – T019 supply chain: @biomejs/biome installed with 'npm install --save-dev --save-exact --ignore-scripts @biomejs/biome@2.6.9'; npx biome --version prints 2.6.9. Lockfile pins node_modules/@biomejs/biome 2.6.9 exactly. Registry evidence: version 2.6.9, repository git+https://github.com/biomejs/biome.git, unpackedSize 1175456, published 2026-11-24T15:13:44.710Z; 2.6.10 published 2026-12-03T09:22:10Z and rejected as < 7 days old (research D6 / DM-01M8YNPAZ421JXKNC9ETZQA089). Install-script audit: npm query ':attr(scripts, [postinstall])', [preinstall] and [install] all return [] — no lifecycle scripts; the platform binary comes from the @biomejs/cli-<platform> optional deps (11 platform packages added to the lockfile). npm audit signatures: 40 packages audited, 40 verified registry signatures, 23 verified attestations. npm audit: 0 vulnerabilities. Counts: 0 runtime dependencies, 4 dev dependencies (@biomejs/biome, @playwright/test, vite, vitest). No npm audit fix, no other bump.
- 2026-12-04T23:33:30Z – claude – shell_pid=340004 – T020 biome.json written from the INSTALLED 2.6.9 schema (node_modules/@biomejs/biome/configuration_schema.json) plus 'biome init' run in /tmp (never in the repo) — not from memory. Schema facts used: v2.6.9 has NO files.ignore; the allowlist key is files.includes (NormalizedGlob: segment-only **, brace alternatives, leading ! negation, no ? or character classes). files.includes is an ALLOWLIST of tests/e2e/**, tests/unit/**, scripts/**, package.json, playwright.config.js, vite.config.js, vitest.config.js — so public/, src/styles/ui.css, index.html, dist/, kitty-specs/, .kittify/, package-lock.json, test-results/, playwright-report/, tests/visual/** (binary references), tests/fixtures/** and tests/replays/** are excluded STRUCTURALLY rather than by a denylist that could drift. Generated JSON artifacts are excluded on purpose: extract-capture.mjs writes capture-hashes.json and replay.spec.js writes the replay expectations, both as JSON.stringify(x, null, 2)+newline, so formatting them would fight their own generators — same principle as excluding package-lock.json. Formatter matches measured house style: indentStyle space, indentWidth 2, lineWidth 120 (measured over 1972 non-empty code lines across the 14 JS/MJS files: p50 41, p90 91, p95 99, p99 121, max 151, 20 lines > 120; zero tab-indented lines anywhere), javascript.formatter.quoteStyle single (single quotes dominate every file). Linter keeps the recommended preset with ONE rule off: correctness/usePlaywrightValidDescribeCallback — REASON: it fires on describe(parts.css)/describe(parts.script) at scripts/extract-capture.mjs:83, where describe is a local 4-line helper returning {sha256, bytes}; the rule assumes every describe() call is a Playwright/Vitest block, so both hits are false positives in a non-test capture tool. Verified with 'biome check' that 16 files are discovered and that no excluded path is reported or written.
- 2026-12-04T23:33:37Z – claude – shell_pid=340004 – T023 one-time reformat. BEFORE: npm run build then npm test = 37 passed / 37 (dist/ present, so the build-output fidelity assertions actually ran; 34 passed / 3 skipped without dist/). Ran npm run format (biome check --write). Files it changed (9, all owned code): scripts/bench-compare.mjs, tests/e2e/boot-check.js, tests/e2e/boot.spec.js, tests/e2e/replay.spec.js, tests/e2e/visual.spec.js, tests/e2e/support/compare.js, tests/e2e/support/frame-driver.js, tests/unit/compare.test.js, tests/unit/fidelity.test.js. Files present in the allowlist that needed NO change: playwright.config.js, vite.config.js, vitest.config.js, scripts/extract-capture.mjs. Two semantic-neutral lint safe-fixes landed in tests/e2e/support/compare.js: Object.prototype.hasOwnProperty.call(o,k) -> Object.hasOwn(o,k) at lines 70 and 173 (equivalent by spec: Object.hasOwn performs HasOwnProperty). Everything else is line re-wrapping to the 120-col budget. AFTER: npm test = 37 passed / 37, fidelity hashes UNCHANGED. Excluded paths proven untouched: git status --porcelain over public/ src/styles/ui.css index.html kitty-specs/ .kittify/ tests/visual/ tests/fixtures/ tests/replays/ README.md dist/ test-results/ playwright-report/ returns nothing but the new biome.json. npm run lint exits 0.
- 2026-12-04T23:33:50Z – claude – shell_pid=340004 – T024 measured timings (all WALL seconds via /usr/bin/time, all exit 0, measured in the lane-d worktree on the owner's 64-core machine, Playwright workers = 3 from playwright.config.js): npm run check from a CLEAN build (rm -rf dist test-results first) = 76.09 s — build, then Biome lint, then Vitest (37 passed, 131 ms), then all three Playwright projects (9 passed in 1.2 m: 3 boot, 4 visual, 2 replay). That is 1 m 16 s against the 3 min NFR-005 budget, so no worker tuning or test trimming is recommended. npm run check:boot = 39.10 s (3 passed; contract budget < 60 s per NFR-004). npm run check:visual = 38.41 s (4 passed). npm run check:replay = 21.28 s (2 passed). Full test strategy also run: npm ci --ignore-scripts (38 packages, 0 vulnerabilities), npm run lint (exit 0), npm test (37/37).
- 2026-12-04T23:34:17Z – claude – shell_pid=340004 – T024 commit path proven unblocked. git config --get core.hooksPath is UNSET at local, global and system scope. No .githooks/ directory, no scripts/hooks-install.mjs, no 'hooks' key in package.json, no pre-push script, no hook-manager package (devDependencies are exactly @biomejs/biome, @playwright/test, vite, vitest), and no .github/ so there is no CI workflow (C-004). Evidence: a scratch file with deliberately bad formatting (tab indentation, double quotes, trailing whitespace, a 130-character line — everything Biome would flag) was git added and committed successfully with exit 0 and no check output; the commit was then undone with git reset --mixed and the file deleted, leaving HEAD and the working tree exactly as before. HONESTY NOTE for the reviewer: a pre-existing hook DOES exist at .git/hooks/pre-commit, but it is not a project hook and WP04 did not create it — it is generated by the Spec Kitty CLI ('Generated by spec-kitty. Do not edit by hand.', installed 2026-12-04T19:35:49Z), is untracked by git (git ls-files does not know the path, and .git/hooks is never versioned), and execs specify_cli.policy.commit_guard_hook, a path-protection guard that only warns about protected kitty-specs paths. It runs no tests, no lint and no build, and it did not block or slow the scratch commit. POST-COMMIT SUGGESTION recorded for WP05's README (matches contracts/post-commit-check.md, factual, no hook implied): 'After committing, run npm run check before handing off — it builds, lints with Biome, runs the Vitest unit tests and all three Playwright projects (boot, visual, replay). From a clean build that measured 76 s. For a shorter comparison run after a commit, use npm run check:visual (about 38 s) or npm run check:replay (about 21 s); each rebuilds dist/ first, and npm run check:boot (about 39 s) runs just the boot rules. Nothing runs automatically when you commit — there is no hook and no CI — so a green commit is not a green check.'
- 2026-12-04T23:34:25Z – claude – shell_pid=340004 – RESIDUAL LINT STATE — disclosed, not hidden. After the format run, npm run lint exits 0 but still prints 23 warnings + 1 info. Composition: complexity/useOptionalChain x 22, correctness/noUnusedVariables x 1 (tests/e2e/support/frame-driver.js:192 — an unused 'err' binding in a catch whose body only sets alive = null), style/useTemplate x 1 (info). WHY THEY REMAIN: the 22 useOptionalChain hits are marked UNSAFE by Biome — it refuses to rewrite 'a && a.b' to 'a?.b' because the two differ when 'a' is a falsy non-nullish value (0, '', NaN). They are therefore NOT clearable by any sanctioned command: npm run format is contractually 'biome check --write' (safe fixes only) and --write --unsafe is not part of the contract. They are also true findings rather than false positives, so disabling the rule was not the sanctioned 'disable noisy false positives' path (that clause was used only for usePlaywrightValidDescribeCallback, above). Hand-editing WP01-WP03's already-approved source to silence them was judged outside WP04's check-wiring scope, so they are flagged here for the reviewer/owner to decide: either accept the warnings, or schedule the optional-chain pass as its own change with --unsafe plus a re-run of the full gate. No CI, no hook and no dependency were added to work around any of this.

---
work_package_id: WP04
title: Full check wiring, Biome and commit hook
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
- T021
- T022
- T023
- T024
phase: Phase 3 - Check wiring and tooling
history:
- at: '2026-12-03T19:33:19Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: package.json
create_intent:
- biome.json
- .githooks/pre-commit
- scripts/hooks-install.mjs
execution_mode: code_change
model: ''
owned_files:
- package.json
- package-lock.json
- biome.json
- .githooks/pre-commit
- scripts/hooks-install.mjs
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

# Work Package Prompt: WP04 – Full check wiring, Biome and commit hook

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

Turn the pieces into one gate and one fast local feedback loop:

1. `npm run check` = build, Biome lint, Vitest, all Playwright projects
   (boot, visual, replay), in under 3 minutes from a clean build (FR-009,
   NFR-005).
2. Biome formats and lints **owned code only** — never the verbatim game
   script, stylesheet, page, governance files or build output (FR-011, C-001).
3. `.githooks/pre-commit` runs the quick checks on commits touching owned code,
   exits immediately for Spec Kitty-only commits, prints a skip notice when
   dependencies are absent, and fits < 10 s / < 1 s (FR-012, NFR-006).
4. `scripts/hooks-install.mjs` makes installation a one-time, idempotent step.
5. Exactly **one** new direct dev dependency (Biome), zero runtime
   dependencies (NFR-007, SALT-006); no CI (C-004).

**Done when**:

- `npm run check` exits 0 on the merged lane, timed < 3 min from a clean build.
- `npm run lint` and `npm run format` behave per the contract; excluded paths
  are untouched (verified by fidelity hashes).
- The hook passes/fails/skips correctly in all four scenarios and meets both
  timing budgets.
- Existing fidelity tests pass after the one-time reformat (same recorded
  hashes).
- No CI workflow file exists; the dependency count stays at four dev
  dependencies (three existing + Biome).

---

## Context & Constraints

Read first:

- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/npm-scripts.md` — the
  exact script contract (names, behaviour, Playwright projects).
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/commit-hook.md` — hook
  order, messages and exit codes.
- `kitty-specs/behaviour-safety-net-01M8YJY4/research.md` — D5/D6 and the
  Supply chain table (Biome 2.6.9 chosen; 2.6.10 is < 7 days old and rejected).
- `package.json`, `playwright.config.js` (WP02's state), `vitest.config.js`.
- `tests/unit/fidelity.test.js` — hashes must stay equal to
  `tests/fixtures/capture-hashes.json`.

Constraints and ownership:

- Owned files: `package.json`, `package-lock.json`, `biome.json`,
  `.githooks/pre-commit`, `scripts/hooks-install.mjs`, plus the **existing**
  owned files this WP formats once (`tests/e2e/boot-check.js`,
  `tests/e2e/boot.spec.js`, `tests/unit/fidelity.test.js`,
  `scripts/bench-compare.mjs`, `scripts/extract-capture.mjs`,
  `vite.config.js`, `vitest.config.js`).
- Do **not** edit `playwright.config.js` (WP02), `tests/e2e/visual.spec.js`,
  `tests/e2e/replay.spec.js`, `tests/e2e/support/**`, `tests/replays/**`,
  `tests/visual/**`, `README.md` (WP05), or the game/page/stylesheet.
- The one-time `npm run format` run may rewrite files created by WP01–WP03 that
  have already landed in this lane. That is expected and not an ownership
  violation — do not list those files in `owned_files`; simply format what is
  present and record the file list in the Activity Log.
- No hook-manager package and no CI service (C-004, NFR-007).
- Linux/POSIX shell only; the hook is `#!/bin/sh`.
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
   "test:refresh": "vite build && playwright test --project visual --update-snapshots && REPLAY_REFRESH=1 playwright test --project replay",
   "hooks:install": "node scripts/hooks-install.mjs"
   ```

   Notes:
   - `check` must run Biome **after** the build so formatting/lint failures
     fail the gate before spending Playwright time.
   - `test:refresh` is the only command that updates references/expectations;
     it must print what changed (Playwright prints updated snapshots; the replay
     spec prints old → new lines).
   - `REPLAY_REFRESH=1` is a POSIX prefix; the repo targets Linux and the hook
     is POSIX — acceptable. Do not add `cross-env` (NFR-007).
3. Verify every script exists with `npm run 2>/dev/null` or `npm pkg get scripts`.
4. Do not add CI or pre-push hooks.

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
   `vitest.config.js`, `.githooks/pre-commit` is shell — Biome ignores it).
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

### Subtask T021 – Write and exercise `.githooks/pre-commit`

**Purpose**: Fast local feedback that never blocks Spec Kitty bookkeeping or
lane worktrees without dependencies (A5 disposition).

**Steps**:

1. Create `.githooks/pre-commit`, POSIX `sh`, executable (`chmod +x`). Follow
   `contracts/commit-hook.md` exactly:
   - get staged paths: `git diff --cached --name-only --diff-filter=ACMR`;
   - if **every** staged path is under `kitty-specs/` or `.kittify/` → exit 0
     immediately (no tool lookups, < 1 s);
   - if `node_modules/.bin/biome` is missing → print
     `pre-commit: dependencies not installed here; skipping checks (run npm ci --ignore-scripts)`
     and exit 0;
   - run Biome on the staged owned files (Biome's own excludes apply) — e.g.
     `printf '%s\n' "$FILES" | ...` or pass paths to `node_modules/.bin/biome check`;
     on failure print the problems and `run: npm run format` then exit 1;
   - run `npm test` (Vitest) and exit 1 on failure;
   - exit 0 otherwise.
2. Edge cases to handle: filenames with spaces (read loop with `while IFS=`
   or use `git diff -z` + `xargs -0`); deleted files (excluded by
   `--diff-filter=ACMR`); a commit with no staged files (exit 0).
3. Never run the build, boot, screenshots or replays in the hook
   (`npm run check` stays the handoff gate, SALT-001).
4. Exercise every path manually (no real commits needed):
   - Spec Kitty-only: stage a `kitty-specs/` file, `time sh .githooks/pre-commit`,
     expect < 1 s exit 0;
   - missing-deps: run the hook from a copy/worktree with no `node_modules`
     (or temporarily rename `.bin/biome`), expect the skip notice exit 0;
   - lint failure: stage a deliberately misformatted scratch owned file, expect
     exit 1 with problems and the `npm run format` hint; clean up (no commit);
   - success: stage a clean owned file, expect exit 0, timed < 10 s;
   - `--no-verify` bypass remains possible (document only, not a script).
5. Record each scenario and timing in the Activity Log.

**Files**: `.githooks/pre-commit` (new).

**Validation**: all scenarios behave per contract; hook is executable; no
commit was created during testing.

### Subtask T022 – Write `scripts/hooks-install.mjs`

**Purpose**: One-time, idempotent activation without a dependency.

**Steps**:

1. Node ESM script (existing toolchain, no new package):
   - run `git config core.hooksPath .githooks` (via `node:child_process`
     `execFileSync('git', ['config','core.hooksPath','.githooks'])`);
   - read it back (`git config --get core.hooksPath`) and print
     `hooks path: .githooks`;
   - exit 0; exit non-zero with a clear message if git fails.
2. Idempotent: running twice prints the same path and leaves configuration
   unchanged; verify.
3. No shell profile edits, no sudo, no hooks for other repos.

**Files**: `scripts/hooks-install.mjs` (new).

**Validation**: run `npm run hooks:install` twice; read back the same value;
`git config --get core.hooksPath` returns `.githooks`.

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

### Subtask T024 – Measure hook and full-check timings

**Purpose**: Prove NFR-005/NFR-006 budgets on the owner's machine.

**Steps**:

1. Measure the commit hook:
   - Spec Kitty-only staged path → timed `< 1 s`;
   - owned-code clean path → timed `< 10 s`;
   - record both with the timing method (e.g. `date +%s%N` around the hook).
2. Measure `npm run check` from a clean build (`rm -rf dist test-results` first)
   end to end; it must exit 0 and finish `< 3 min`; record wall time and the
   per-phase split (build, lint, vitest, boot/visual/replay) if available.
3. Sanity-check `npm run check:visual` and `npm run check:replay` independently
   — both exit 0.
4. If the full check exceeds 3 min, report the bottleneck and the measured
   worker count; do not silently trim tests. The owner decides whether to tune
   workers (WP02's env override) — record the recommendation.

**Files**: none new (Activity Log evidence).

**Validation**: timings recorded and within budgets; all wired commands exit 0.

---

## Test Strategy

```bash
. ~/.nvm/nvm.sh && nvm use >/dev/null
npm ci --ignore-scripts
npm run lint
npm test
npm run check:boot
rm -rf dist test-results && npm run check        # timed, must exit 0
npm run hooks:install                            # twice, idempotent
sh .githooks/pre-commit                          # scenario matrix, no commits
```

Record every timing and audit result in the Activity Log. No CI, no extra
dependency.

---

## Risks & Mitigations

- **Biome touching verbatim files** → explicit excludes in `biome.json`, plus
  `npm test` fidelity proof after the format run; stop and fix config on any
  failure (A6).
- **Repo-wide reformat rewriting WP01–WP03 files** → expected; they landed
  before this WP; do not add them to `owned_files`; record the file list.
- **`core.hooksPath` breaks lane worktrees without `node_modules`** → the hook
  prints the skip notice and exits 0 (A5).
- **Hook slowing normal commits** → Spec Kitty-only fast path and < 10 s
  budget measured; no build/boot/screenshot work in the hook.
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
- `.githooks/pre-commit` executable and correct in all four scenarios; timings
  recorded (< 10 s / < 1 s); `scripts/hooks-install.mjs` idempotent.
- One-time format complete; fidelity hashes unchanged; lint exits 0.
- No CI workflow created; hook bypass documented for WP05.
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
- Confirm hook order and messages match `contracts/commit-hook.md`; check
  spaces-in-filenames handling and the missing-deps skip.
- Confirm `test:refresh` is the only writer and prints changes; normal runs
  write nothing.
- Confirm recorded timings are measurements, not estimates.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T19:33:19Z – system – Prompt created.

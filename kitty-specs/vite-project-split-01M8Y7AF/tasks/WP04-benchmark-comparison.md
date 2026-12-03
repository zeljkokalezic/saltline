---
work_package_id: WP04
title: Benchmark comparison
dependencies:
- WP02
requirement_refs:
- FR-010
- NFR-001
- NFR-002
planning_base_branch: feat/vite-project-split
merge_target_branch: feat/vite-project-split
branch_strategy: Planning artifacts for this mission were generated on feat/vite-project-split. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/vite-project-split unless the human explicitly redirects the landing branch.
subtasks:
- T016
- T017
- T018
- T019
phase: Phase 3 - Verification tooling
history:
- at: '2026-12-03T15:22:11Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: scripts/bench-compare.mjs
create_intent:
- scripts/bench-compare.mjs
execution_mode: code_change
model: ''
owned_files:
- scripts/bench-compare.mjs
agent: claude
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP04 – Benchmark comparison

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `node-norris`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and select the best match for this work package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/vite-project-split`
- **Final merge target for completed work**: `feat/vite-project-split`
- **Actual execution workspace is resolved later**: `/spec-kitty.implement` decides the lane workspace path from `lanes.json` and records the lane branch in `base_branch`.
- **If the resolved workspace differs from your expectation**: trust the path printed by `spec-kitty agent action implement`; do not manually create a different worktree.
- **If human instructions contradict these fields**: stop and resolve the intended landing branch before working.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) or the Activity Log below. Address every feedback item and log what you changed.

---

## Objectives & Success Criteria

Give the owner `npm run bench`: an honest, repeatable comparison of the captured page (`c27501f`) against the new build using the game's own `?bench` mode on **their real GPU**.

- Implements `kitty-specs/vite-project-split-01M8Y7AF/contracts/bench-compare.md` (procedure, report format, validity rules, exit codes 0/1/2).
- Verdict thresholds: frame median delta ≤ +5% (NFR-001), ready-time delta ≤ +10% (NFR-002).
- A `--smoke` mode lets agents verify the harness headless in ~1 minute without producing a verdict.

Done when `node scripts/bench-compare.mjs --smoke` prints a well-formed report labelled `SMOKE (no verdict)` and exits 0. The **real** run is the owner's (WP05 hands it over); agents must not claim a performance PASS from headless numbers.

Requirements: FR-010, NFR-001, NFR-002.

## Context & Constraints

Read first:
- `kitty-specs/vite-project-split-01M8Y7AF/contracts/bench-compare.md` (authoritative).
- `kitty-specs/vite-project-split-01M8Y7AF/data-model.md` — BenchRun / BenchReport.
- `kitty-specs/vite-project-split-01M8Y7AF/research.md` — "Bench mode" facts, D7.
- `scripts/extract-capture.mjs` (WP02) — import `readCapture`/page writing instead of re-implementing extraction.

Bench overlay (`pre#bench`) text format, written every second once frames are collected (t > 2 s):

```
SALTLINE BENCH  t=<s>s
GPU: <renderer string>
buffer <w>x<h>  quality <name>  dpr <n>
frame ms avg <a>  median <m>  p99 <p>  => <fps> fps
stats <json>
errors <n>[\n - <msg>…]
```

`?bench` implies `noaudio` + `autostart` and disables the player; the camera follows a 30 s loop. Node built-ins only plus `@playwright/test` (already a dev dependency). No new dependencies.

## Subtasks & Detailed Guidance

### Subtask T016 – Harness: servers and browser launch [P]

- **Steps**:
  1. Parse args: `--runs <n>` (default 3), `--seconds <s>` (default 35), `--smoke`, `--keep` (keep temp dir), `--port-base <p>` (default 4310).
  2. Ensure `dist/index.html` exists (`npm run bench` builds first); if missing, exit 2 with a hint.
  3. Write the captured page to a temp dir (`fs.mkdtemp(os.tmpdir() + '/saltline-capture-')`) using `scripts/extract-capture.mjs` exports.
  4. Serve both with one tiny static server per root using `node:http` (≈ 30 lines: resolve path safely under root — reject `..` traversal; `Content-Type` for `.html`, `.js`, `.css`; 404 otherwise). Do **not** use `vite preview` here so both targets are served identically.
  5. Launch Chromium via `import { chromium } from '@playwright/test'`: real mode `headless: false`, `args: ['--window-size=1280,720']`, context `viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1`. Smoke mode: headless with SwiftShader args (WP01 Activity Log).
  6. Always clean up (servers closed, browser closed, temp dir removed unless `--keep`) in `finally`, and on `SIGINT`.
- **Files**: `scripts/bench-compare.mjs` (new).

### Subtask T017 – Run loop and overlay parsing

- **Steps**:
  1. Order runs alternately: capture, build, capture, build, … (`runs` each) to spread thermal/background drift evenly.
  2. Each run: fresh page; block font hosts (same as boot check, both targets equally); `t0 = Date.now()`; `goto(<url>?bench)`; `waitForFunction(() => window.__ready === true, null, { timeout: 60_000 })`; `readyMs = Date.now() - t0`. Prefer `performance.now()` read in-page at ready (navigation-start based) if simpler and consistent for both targets — use the same method for both.
  3. Wait `seconds` (smoke: 6 s), then read `document.getElementById('bench')?.textContent`.
  4. Parse with regexes: `GPU: (.+)`, `buffer (\d+)x(\d+)\s+quality (\S+)\s+dpr ([\d.]+)`, `frame ms avg ([\d.]+)\s+median ([\d.]+)\s+p99 ([\d.]+)`, `errors (\d+)`. Missing overlay or unparsable ⇒ the run is invalid with a clear reason.
  5. Collect `BenchRun` objects (data-model.md).

### Subtask T018 – Report, validity, verdict, exit codes

- **Steps**:
  1. Per target: median of `readyMs`; median of `medianFrameMs`; median of `p99FrameMs`.
  2. Deltas: `(build - capture) / capture * 100`, signed, 1 decimal.
  3. Validity (exit 2, message lists mismatches): GPU, buffer, quality or DPR differ between any runs; any run with `errors > 0`; any invalid run.
  4. Verdict: PASS if frame delta ≤ +5.0 and ready delta ≤ +10.0 ⇒ exit 0; else FAIL ⇒ exit 1.
  5. Print the report exactly in the contract's layout; also write `bench-report.json` (all runs + summary) into the temp dir and print its path when `--keep` is set.
  6. Smoke mode: print the same table headed `SMOKE (no verdict) — headless software rendering, numbers are not meaningful`, skip the verdict, exit 0 if every run parsed, else 2.

### Subtask T019 – Smoke verification

- **Steps**:
  1. `npm run build` then `node scripts/bench-compare.mjs --smoke --runs 1`. Record the printed report and duration.
  2. Verify cleanup: no lingering node/chromium processes, temp dir removed.
  3. Verify the invalid path: run smoke with a deliberately wrong `--port-base` collision or by temporarily pointing at a missing `dist/` (rename it, run, restore) → exit 2 with a helpful message.
- **Notes**: Do not attempt a headed run in an agent session without a display; that is the owner's step (WP05 hands it over).

## Test Strategy

No unit tests required; the smoke run is the verification. Commands: `npm run build && node scripts/bench-compare.mjs --smoke --runs 1`.

## Risks & Mitigations

- **Unfair comparison** → identical server, viewport, DPR, URL, font blocking; alternating order; validity checks.
- **Reading too early** → default 35 s (one full 30 s loop + warm-up).
- **Agents over-claiming** → smoke mode never prints a verdict.

## Review Guidance

- Report format matches the contract; exit codes 0/1/2 as specified.
- Static server rejects path traversal and serves only under its root.
- Both targets get identical conditions; capture page comes from `c27501f` via the WP02 extractor.
- Smoke evidence in the Activity Log.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T15:22:11Z – system – Prompt created.
- 2026-12-03T16:39:49Z – claude – shell_pid=154786 – Smoke evidence (commit 90e4305): 'npm run build && node scripts/bench-compare.mjs --smoke --runs 1' -> report headed 'SMOKE (no verdict)', no verdict line, both runs parsed (GPU SwiftShader, buffer 1280x720, quality medium, dpr 1, errors 0), exit 0, 110 s wall (software GL under parallel CPU load). Cleanup: no bench-compare node process, no chromium from our run left, temp dir removed, ports 4310/4311 closed; browser.close bounded to 10 s then Playwright's exit hook SIGKILLs the browser group. SIGINT mid-run: exit 130 within 0.2 s, all 6 browser-group procs gone, temp dir + listeners gone. Invalid paths: dist/ hidden -> exit 2 'dist/index.html not found. Build first: npm run build'; port collision -> exit 2 'EADDRINUSE. Pick a free range with --port-base'; bad args -> exit 2 + usage. --keep writes bench-report.json; served capture byte-identical to c27501f:index.html. Scratch unit checks passed: overlay parser (sample + missing/unparsable), alternating order, median, delta rounding, PASS at exactly +5.0/+10.0, FAIL at +5.1/+10.1, INVALID on GPU/DPR mismatch, errors>0, invalid run; smoke never prints PASS/FAIL; path traversal (../, %2f, %5c, NUL, bad encoding, symlink escape) rejected. FINDING: bare '?bench' does NOT enable bench mode (game uses !!params.bench, '' is falsy) -> harness uses '?bench=1' for both targets; contract text says '?bench'. No headed run attempted (no display); the real verdict is the owner's (WP05).

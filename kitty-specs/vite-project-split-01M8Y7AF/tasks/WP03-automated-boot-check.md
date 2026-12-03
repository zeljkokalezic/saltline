---
work_package_id: WP03
title: Automated boot check
dependencies:
- WP02
requirement_refs:
- C-004
- FR-007
- FR-008
- NFR-003
- NFR-004
- NFR-005
planning_base_branch: feat/vite-project-split
merge_target_branch: feat/vite-project-split
branch_strategy: Planning artifacts for this mission were generated on feat/vite-project-split. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/vite-project-split unless the human explicitly redirects the landing branch.
subtasks:
- T011
- T012
- T013
- T014
- T015
phase: Phase 3 - Verification tooling
history:
- at: '2026-12-03T15:22:11Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: tests/e2e/
create_intent:
- playwright.config.js
- tests/e2e/boot-check.js
- tests/e2e/boot.spec.js
execution_mode: code_change
model: ''
owned_files:
- playwright.config.js
- tests/e2e/boot-check.js
- tests/e2e/boot.spec.js
agent: claude
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP03 – Automated boot check

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `frontend-freddy`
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

Build the charter's SALT-001 gate: one command (`npm run check:boot`, and as part of `npm run check`) that serves the **production build**, opens it in headless Chromium and returns PASS only when the game boots, renders, enters play and keeps running with zero errors.

- Implements `kitty-specs/vite-project-split-01M8Y7AF/contracts/boot-check.md` exactly (setup + 8 verdict rules + negative test).
- Three Playwright tests: root `/`, sub-path `/saltline/`, negative (broken script ⇒ FAIL).
- Reliability: 10/10 PASS unchanged, 3/3 FAIL negative (NFR-003). Whole `check:boot` < 90 s (NFR-004).
- Offline-capable proof: fonts blocked during every run (NFR-005).

Requirements: FR-007, FR-008, NFR-003, NFR-004, NFR-005, C-004.

## Context & Constraints

Read first:
- `kitty-specs/vite-project-split-01M8Y7AF/contracts/boot-check.md` (authoritative rules).
- `kitty-specs/vite-project-split-01M8Y7AF/data-model.md` — GameHooks and BootVerdict.
- `kitty-specs/vite-project-split-01M8Y7AF/research.md` — "Game script facts", D6, A3, A4.
- WP01 Activity Log — **WebGL probe result** and which launch mode/flags work; nvm usage.
- WP02 Activity Log — headless smoke probe results.

Game hooks you rely on (do not modify the game):
- `window.__ready` → `true` at frame 2; `window.__fatal` → `null` or message; `window.__errors` → array; `window.__frames` → increments per frame.
- `document.querySelector('.menu').dataset.screen` → `"none"` while in play.
- URL: `?autostart=1&noaudio=1&seed=4207`.

`package.json` scripts (owned by WP01, already declared): `check:boot` = `vite build && playwright test`; `check` = `vite build && vitest run && playwright test`. If a script needs changing, record a one-line rationale and coordinate via the Activity Log; do not silently edit.

## Subtasks & Detailed Guidance

### Subtask T011 – `playwright.config.js`

- **Steps**:
  1. ```js
     import { defineConfig, devices } from '@playwright/test';

     const swiftshader = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

     export default defineConfig({
       testDir: 'tests/e2e',
       testMatch: '**/*.spec.js',
       fullyParallel: false,
       workers: 1,               // software WebGL is CPU-heavy; serial runs are more reliable
       retries: 0,               // a flaky boot is a finding, not something to retry away
       timeout: 75_000,
       reporter: [['list']],
       use: {
         ...devices['Desktop Chrome'],
         viewport: { width: 1280, height: 720 },
         launchOptions: { args: swiftshader },
       },
       webServer: [
         { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: false, timeout: 30_000 },
         { command: 'npx vite preview --port 4174 --strictPort --base /saltline/', url: 'http://localhost:4174/saltline/', reuseExistingServer: false, timeout: 30_000 },
       ],
     });
     ```
  2. Adjust launch mode per WP01's probe (e.g. `channel: 'chromium'` if new headless mode was needed). Document the choice in a comment.
  3. Confirm `vite preview --base /saltline/` serves `dist/` under that path with the relative-base build (open the URL once and check `game/saltline.js` resolves to `/saltline/game/saltline.js`).
- **Files**: `playwright.config.js` (new).

### Subtask T012 – `tests/e2e/boot-check.js`

- **Purpose**: A reusable function so the positive and negative tests share one definition of "boots" (FR-008 meaningfulness).
- **API**: `export async function checkBoot(page, url, { readyTimeoutMs = 45_000, playTimeoutMs = 15_000, observeMs = 5_000, minFrames = 20 } = {})` → `BootVerdict` (see data-model.md).
- **Steps**:
  1. Before navigation: `page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort())`.
  2. Attach listeners: `page.on('console', m => m.type() === 'error' && consoleErrors.push(m.text()))` and `page.on('pageerror', e => pageErrors.push(String(e && e.stack || e)))`. Filter **only** console errors that refer to the blocked font hosts or are the generic `Failed to load resource: net::ERR_FAILED` emitted for those aborted requests (track aborted URLs via `page.on('requestfailed')` to confirm the filtered errors belong to font hosts — do not filter all `ERR_FAILED` blindly).
  3. `await page.goto(url, { waitUntil: 'load' })`.
  4. Rule 1 (WebGL): `page.evaluate(() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); })` — false ⇒ reason `WebGL unavailable`, stop, return FAIL.
  5. Rule 2: `page.waitForFunction(() => window.__ready === true, null, { timeout: readyTimeoutMs })`; on timeout record reason including `window.__fatal` and `document.getElementById('boot-msg')?.textContent`.
  6. Rule 7: wait for `.menu` with `dataset.screen === 'none'` (up to `playTimeoutMs`).
  7. Rule 8: read `__frames`, wait `observeMs` (`page.waitForTimeout`), read again; `framesAdvanced = after - before`; require `>= minFrames`.
  8. Rules 3–6: read `__fatal`, `__errors`; evaluate collected `pageErrors`/`consoleErrors`.
  9. Return `{ pass: reasons.length === 0, reasons, consoleErrors, pageErrors, fatal, gameErrors, framesAdvanced, screen }`. Never throw for a rule failure — collect reasons so the negative test can inspect them. Catch navigation errors into `reasons` too.
- **Files**: `tests/e2e/boot-check.js` (new, ~110 lines).
- **Notes**: `minFrames = 20` over 5 s is ≥ 4 fps — deliberately low for software rendering; the frame-rate contract is WP04's job.

### Subtask T013 – `tests/e2e/boot.spec.js`

- **Tests**:
  1. `boots and plays from the site root`: `checkBoot(page, 'http://localhost:4173/?autostart=1&noaudio=1&seed=4207')`; `expect(verdict.reasons).toEqual([])` (so failures print every reason) and attach the verdict JSON with `testInfo.attach`.
  2. `boots and plays from a sub-path`: same against `http://localhost:4174/saltline/?autostart=1&noaudio=1&seed=4207`.
  3. `fails when the game script is broken` (negative): before `checkBoot`, `page.route('**/game/saltline.js', r => r.fulfill({ contentType: 'text/javascript', body: "throw new Error('injected boot failure');" }))`; use short timeouts (`readyTimeoutMs: 8_000`, `playTimeoutMs: 2_000`, `observeMs: 1_000`); `expect(verdict.pass).toBe(false)`; `expect(verdict.reasons.join(' ')).toMatch(/ready|injected boot failure/)`; `expect(verdict.pageErrors.join(' ')).toContain('injected boot failure')`.
- **Files**: `tests/e2e/boot.spec.js` (new, ~50 lines).

### Subtask T014 – Reliability and timing

- **Steps**:
  1. `npm run build` once, then `npx playwright test -g "site root" --repeat-each=10` → expect 10 passed.
  2. `npx playwright test -g "broken" --repeat-each=3` → expect 3 passed (each asserting FAIL).
  3. `time npm run check:boot` → total < 90 s.
  4. Record counts and durations in the Activity Log (NFR-003, NFR-004 evidence).
- **Notes**: If any positive run flakes, investigate (timeouts vs. real errors) and record findings; do not add retries.

### Subtask T015 – Full gate

- **Steps**: `npm run check` from a clean state (`rm -rf dist test-results`), record output tail. Also confirm the check **fails** (non-zero exit) when you temporarily break `public/game/saltline.js` locally (e.g. append `;throw 1`), then restore with `git checkout -- public/game/saltline.js` and re-run the fidelity test. Never commit the broken file.

## Test Strategy

The Playwright specs **are** the deliverable. Commands: `npm run check:boot`, `npm run check`, plus T014's repeat runs.

## Risks & Mitigations

- **No WebGL headless** → rule 1 fails loudly with `WebGL unavailable`; report to the owner instead of weakening the check.
- **Over-filtering console errors** → filter only errors tied to aborted font requests (tracked via `requestfailed`).
- **Port collisions** → `--strictPort`; fail fast if 4173/4174 are in use.
- **Slow software rendering** → generous ready timeout (45 s) but bounded total (< 90 s).

## Review Guidance

- Each of the 8 contract rules is implemented and produces a distinct reason string.
- Negative test genuinely exercises `checkBoot` (not a separate code path).
- Font filtering is narrow; no other errors are ignored.
- Activity Log has 10/10, 3/3 and timing evidence, plus the temporary-break demonstration in T015.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T15:22:11Z – system – Prompt created.
- 2026-12-03T17:09:38Z – claude – shell_pid=154198 – T011-T013 done (commit 2fca27e): playwright.config.js (default headless + --use-angle=swiftshader --enable-unsafe-swiftshader per WP01 probe; workers 1, retries 0, test timeout 90 s = 45 ready + 15 play + 15 observe + nav; preview servers 4173 root and 4174 --base /saltline/, --strictPort). tests/e2e/boot-check.js checkBoot(page,url,opts) implements the 8 contract rules with distinct 'rule N:' reasons, never throws, catches navigation errors. Font filter is narrow: fonts.googleapis/gstatic aborted via page.route; a console error is excused only if its text is exactly 'Failed to load resource: net::ERR_FAILED' AND its location URL is in the set of font URLs seen in requestfailed. tests/e2e/boot.spec.js: root, sub-path, negative (route game/saltline.js to throw) all through checkBoot. Sub-path verified: /saltline/game/saltline.js 200 1391985 B, /game/saltline.js 404 on the 4174 server.
- 2026-12-03T17:09:40Z – claude – shell_pid=154198 – DEVIATION rule 8 (needs reviewer/owner acceptance; contract says +20 frames in 5 s): measured in-play rendering, headless SwiftShader 1280x720, idle machine and under WP04 load alike: burst of 12-17 frames in the first second of play, ~6 s stall, then ~0.35 fps (1 frame per ~3 s; 25 frames in 30 s idle). channel 'chromium' is slower (ready 26 s, 8 frames/20 s). 20 frames in 5 s is unreachable, lengthening to 8 s does not help, and a plain total low enough to pass can be met by the opening burst alone. Implemented: 15 s window split in halves, need >= 10 frames total AND >= 1 frame in the last 7.5 s (proves rendering continues after the burst; a game frozen after the burst fails). Verdict also reports lateFramesAdvanced (extra field beyond data-model). Observed margins over 10 runs: total 18-23, late half 3-8.
- 2026-12-03T17:09:41Z – claude – shell_pid=154198 – Test-harness design: one browser per test via a page fixture that uses launchServer() + server.kill(). Measured: with the shared worker browser, the next newContext() blocked ~50 s (SwiftShader GPU process draining the previous game's frames); browser.close() waits out the 30 s graceful timeout; page.goto('about:blank') hangs; server.kill() takes ~0.13 s. Launch/context options still come from playwright.config.js. Without this, check:boot took 3m07s.
- 2026-12-03T17:09:43Z – claude – shell_pid=154198 – T014 evidence (NFR-003/004/005). WP04 bench (bench-compare.mjs, headless chromium) was running concurrently during ALL runs below; no idle window appeared (idle-only probe earlier: ready 15.7 s vs 16-17 s loaded). 10/10 PASS: npx playwright test -g 'site root' --repeat-each=10 -> 10 passed (6.0m), 31.6-40.5 s each, every verdict reasons=[] consoleErrors=[] screen=none, framesAdvanced 18-23, lateFramesAdvanced 3-8. 3/3 negative: -g broken --repeat-each=3 -> 3 passed (26.4 s), each verdict pass=false with reasons rule 2 (__ready not true in 8000 ms), rule 7/8 not checked, rule 3 (__fatal undefined), rule 4 (__errors undefined), rule 5 (Error: injected boot failure). time npm run check:boot -> exit 0, 3 passed, real 1m25.7s (< 90 s, under WP04 load; earlier run 1m23.0s). Fonts blocked in every run (NFR-005); the only font console error was filtered.
- 2026-12-03T17:09:45Z – claude – shell_pid=154198 – T015 evidence: rm -rf dist test-results && npm run check -> exit 0, real 1m21.3s: vite build ok; vitest 10 passed (10); playwright 3 passed (1.3m) [root 35.1s, sub-path 35.7s, negative 8.1s]. Temporary break: appended ';throw 1' to public/game/saltline.js locally -> npm run check exit 1 (fidelity: 2 failed | 8 passed); boot check alone on that broken build -> exit 1, verdict pass=false reasons ['rule 4: window.__errors has 1 entr(y/ies): ["Uncaught 1"]','rule 5: 1 uncaught page exception(s): 1']. Restored with git checkout -- public/game/saltline.js; rebuild + npm test -> 10 passed. Broken file never committed.

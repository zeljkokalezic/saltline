---
work_package_id: WP01
title: Toolchain and project scaffold
dependencies: []
requirement_refs:
- C-001
- FR-001
- FR-002
- FR-009
- NFR-007
planning_base_branch: feat/vite-project-split
merge_target_branch: feat/vite-project-split
branch_strategy: Planning artifacts for this mission were generated on feat/vite-project-split. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/vite-project-split unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - Setup
history:
- at: '2026-12-03T15:22:11Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: package.json
create_intent:
- .nvmrc
- package.json
- package-lock.json
- vite.config.js
- vitest.config.js
execution_mode: code_change
model: ''
owned_files:
- .nvmrc
- package.json
- package-lock.json
- vite.config.js
- vitest.config.js
- .gitignore
agent: claude
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 – Toolchain and project scaffold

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
- **Actual execution workspace is resolved later**: `/spec-kitty.implement` decides the lane workspace path from `lanes.json` and records the lane branch in `base_branch`. Sequential WPs in the same lane reuse the same worktree.
- **If the resolved workspace differs from your expectation**: trust the path printed by `spec-kitty agent action implement`; do not manually create a different worktree.
- **If human instructions contradict these fields**: stop and resolve the intended landing branch before working.

---

## ⚠️ IMPORTANT: Review Feedback

Check the `review_ref` field in the event log (`spec-kitty agent status`) or the Activity Log below. If this WP was returned from review, every feedback item is your TODO list; log what you changed for each.

---

## Objectives & Success Criteria

Give the repo a reproducible JavaScript toolchain so every later WP can build and test:

- Node.js (current **Active LTS**) installed per-user via **nvm**, major version pinned in `.nvmrc`.
- `package.json` with **exactly three** dev dependencies (`vite`, `vitest`, `@playwright/test`) at **exact** versions, **zero** runtime dependencies, and **all** npm scripts from `kitty-specs/vite-project-split-01M8Y7AF/contracts/npm-scripts.md` declared (some point at files later WPs create; that is expected).
- `package-lock.json` committed, produced with lifecycle scripts disabled.
- Playwright Chromium installed and a recorded answer to "does headless Chromium give us WebGL2 under SwiftShader?".
- `vite.config.js` and `vitest.config.js` matching the plan; `.gitignore` covers build/test output.

Done when: `node --version` matches `.nvmrc`; `npx vite --version`, `npx vitest --version`, `npx playwright --version` all succeed in the repo; the WebGL probe result is written in the Activity Log.

## Context & Constraints

Read first:
- `.kittify/charter/charter.md` — especially SALT-006 (minimal deps) and the selected DIRECTIVE_051 (supply-chain install safety).
- `kitty-specs/vite-project-split-01M8Y7AF/plan.md` — Technical Context, IC-01.
- `kitty-specs/vite-project-split-01M8Y7AF/research.md` — D3, D6, D8 and the **Supply chain** table.
- `kitty-specs/vite-project-split-01M8Y7AF/contracts/npm-scripts.md` — the script names you must declare.

Facts about this machine (verified during planning):
- Ubuntu 26.04.1 LTS. **No Node or npm installed.** Ubuntu's `nodejs` package is Node 22 (maintenance) — do **not** use it (decision DM-01M8Y7MX44TZKDBE9WBQ7YFHXN: nvm, current Active LTS).
- Python Playwright 1.65.3 is installed with browsers in `~/.cache/ms-playwright/` (`chromium-1255`, `chromium_headless_shell-1255`). The Node package may reuse these if revisions match; otherwise it downloads its own.
- No git remote. No sudo is needed for anything in this WP.

Constraints:
- Do **not** create `index.html`, `src/`, `public/`, `tests/`, `scripts/` or `playwright.config.js` — later WPs own them.
- Do **not** add any dependency beyond the three named (NFR-007 caps at 4; we use 3).

## Subtasks & Detailed Guidance

### Subtask T001 – Install nvm and Node Active LTS; write `.nvmrc`

- **Purpose**: Provide Node without sudo, reproducibly (D8).
- **Steps**:
  1. Find the latest **tagged** release of `nvm-sh/nvm` on GitHub (e.g. `gh release view --repo nvm-sh/nvm` or the releases page).
  2. Download `install.sh` for that tag to the session scratchpad, **read it in full** before running (DIRECTIVE_051, research.md supply-chain row "nvm"). Run it with `bash`. It appends nvm loading lines to the user's shell profile — that is accepted by the owner (research.md A7).
  3. In the same shell: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"`. Then `nvm ls-remote --lts` and identify the **Active LTS** line (the newest even-numbered major whose LTS status is active, not maintenance). Install it: `nvm install <major>`.
  4. Write `.nvmrc` containing just the major number (e.g. `26`) and a trailing newline.
  5. Verify: `nvm use` in the repo root picks it up; `node --version`; `npm --version`.
- **Files**: `.nvmrc` (new).
- **Notes**: Each Bash tool call is a fresh shell — always source `nvm.sh` before running node/npm/npx in later steps (e.g. prefix commands with `. ~/.nvm/nvm.sh && nvm use >/dev/null &&`). Record the exact Node version in the Activity Log.

### Subtask T002 – Select versions and write `package.json`

- **Purpose**: Pin the toolchain safely (research.md Supply chain: freshness, exact pins).
- **Steps**:
  1. For each of `vite`, `vitest`, `@playwright/test`: `npm view <pkg> time --json` and `npm view <pkg> dist-tags --json`. Choose the newest **stable** version (no `-beta`/`-rc`) that has been published **≥ 7 days** before today. Check `npm view <pkg> repository.url` matches the official repo (`vitejs/vite`, `vitest-dev/vitest`, `microsoft/playwright`).
  2. Check compatibility: the chosen `vitest` must support the chosen `vite` major (see `npm view vitest@<v> peerDependencies`); `@playwright/test` must declare support for your Node version (`engines`).
  3. Write `package.json`:

     ```json
     {
       "name": "saltline",
       "private": true,
       "version": "0.0.0",
       "type": "module",
       "description": "Saltline — a three.js WebGL game",
       "engines": { "node": ">=<LTS major>" },
       "scripts": {
         "dev": "vite",
         "build": "vite build",
         "preview": "vite preview",
         "test": "vitest run",
         "check:boot": "vite build && playwright test",
         "check": "vite build && vitest run && playwright test",
         "bench": "vite build && node scripts/bench-compare.mjs"
       },
       "devDependencies": {
         "@playwright/test": "<exact>",
         "vite": "<exact>",
         "vitest": "<exact>"
       }
     }
     ```

     `check` builds once then runs tests and the boot check, which is equivalent to `npm run build && npm test && npm run check:boot` without double-building. `bench` is owner-run.
  4. Add `.npmrc`? **No** — pass `--ignore-scripts` explicitly instead, so behaviour is visible in commands and docs.
- **Files**: `package.json` (new).
- **Notes**: Record each chosen version, its publish date and repo URL in the Activity Log (reviewers check freshness).

### Subtask T003 – Install with lifecycle scripts disabled; audit

- **Purpose**: Deny-by-default install scripts (DIRECTIVE_051).
- **Steps**:
  1. `npm install --ignore-scripts` (creates `package-lock.json`). Then verify a clean reproducible install: `rm -rf node_modules && npm ci --ignore-scripts`.
  2. `npm audit signatures` — must report verified registry signatures; record output summary.
  3. List packages declaring install-time scripts: `npm query ':attr(scripts, [postinstall])'` and also `[install]`, `[preinstall]`; record names. Expect esbuild (Vite's dependency) to have a postinstall — with `--ignore-scripts` it is skipped; esbuild still works through its platform-specific optional dependency (`@esbuild/linux-x64`). Verify by running `npx vite --version` and a trivial `npx esbuild --version`.
  4. Record total package count in the lockfile (`npm ls --all --parseable | wc -l`) and `npm audit` (vulnerabilities summary) in the Activity Log. Do **not** run `npm audit fix`.
- **Files**: `package-lock.json` (new).
- **Notes**: If any tool fails because a skipped install script was actually required, stop and report it in the Activity Log rather than re-enabling scripts globally; the reviewer decides.

### Subtask T004 – Install Playwright Chromium; probe headless WebGL

- **Purpose**: The boot check (WP03) depends on WebGL in headless Chromium (research.md A3).
- **Steps**:
  1. `npx playwright install chromium` (explicit browser install, no `--with-deps`, no sudo).
  2. Write a throwaway probe in the session scratchpad (not in the repo), e.g. `probe.mjs`, run with node from the repo root so it resolves `@playwright/test`:

     ```js
     import { chromium } from '@playwright/test';
     const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
     const page = await browser.newPage();
     const r = await page.evaluate(() => {
       const c = document.createElement('canvas');
       const gl2 = c.getContext('webgl2');
       const gl = gl2 || c.getContext('webgl');
       const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
       return { webgl2: !!gl2, webgl: !!gl, renderer: gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : null };
     });
     console.log(JSON.stringify(r)); await browser.close();
     ```
  3. Record the result. If `webgl2` is false, retry with `chromium.launch({ channel: 'chromium', args: [...] })` (new headless mode) and record which mode works. WP03 uses whatever works; if nothing works, record it clearly — WP03 must then fail loudly, never pass vacuously.
- **Files**: none in repo.

### Subtask T005 – `vite.config.js`, `vitest.config.js`, `.gitignore` [P]

- **Purpose**: Encode design decisions D2 and D3; scope Vitest to unit tests only.
- **Steps**:
  1. `vite.config.js`:

     ```js
     import { defineConfig } from 'vite';

     // base './': built files use relative URLs so dist/ works from any sub-path (D3).
     // cssMinify false: the captured stylesheet must reach players unchanged (D2, C-002/C-003).
     export default defineConfig({
       base: './',
       build: {
         outDir: 'dist',
         emptyOutDir: true,
         cssMinify: false,
       },
     });
     ```
  2. `vitest.config.js` (separate file so Vitest never picks up Playwright specs):

     ```js
     import { defineConfig } from 'vitest/config';
     export default defineConfig({
       test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
     });
     ```
  3. `.gitignore`: keep the existing Spec Kitty auto-managed block untouched; append a separate block:

     ```
     # Saltline project
     node_modules/
     dist/
     test-results/
     playwright-report/
     blob-report/
     ```
- **Files**: `vite.config.js`, `vitest.config.js` (new), `.gitignore` (append).
- **Parallel?**: Yes, independent of T003/T004 once `package.json` exists.

## Test Strategy

No product tests in this WP. Verification commands (record output in the Activity Log):

```bash
. ~/.nvm/nvm.sh && nvm use
node --version && npm --version
npx vite --version && npx vitest --version && npx playwright --version
npm ci --ignore-scripts   # reproducible from lockfile
```

## Risks & Mitigations

- **nvm not on PATH in later shells** → always source `~/.nvm/nvm.sh`; document in Activity Log for WP02–WP05.
- **Fresh release with an undiscovered compromise** → ≥ 7-day age rule, signature audit, scripts disabled.
- **WebGL unavailable headless** → recorded here; WP03 designs around it and fails loudly.

## Review Guidance

- Exactly 3 devDependencies, exact versions, 0 dependencies; versions ≥ 7 days old with official repos (Activity Log evidence).
- `package-lock.json` present and consistent (`npm ci --ignore-scripts` succeeds).
- Scripts match `contracts/npm-scripts.md`.
- `vite.config.js` has `base: './'` and `cssMinify: false`; Vitest only includes `tests/unit/**`.
- `.gitignore` Spec Kitty block untouched.
- WebGL probe result recorded.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T15:22:11Z – system – Prompt created.

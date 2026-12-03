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
- 2026-12-03T15:37:48Z – claude – shell_pid=109425 – T001: nvm v0.41.0 (latest tagged release, published 2026-11-04, official nvm-sh/nvm) installed per-user. install.sh (sha256 045932fe05f0d4247c946f2ec0ec4026dbfd8ce88a5f67ea28d8ea833227f48b) downloaded from the v0.41.0 tag and read in full before running: it clones https://github.com/nvm-sh/nvm.git at the tag into ~/.nvm and appends the nvm + bash_completion loader lines to ~/.bashrc; no other network calls. Node Active LTS = 26 "Lithium" (LTS since 2026-10-28; v24 entered maintenance 2026-10-20 per nodejs/Release schedule.json). Installed Node v26.14.0 (nvm checksum matched), npm 11.21.3. .nvmrc = "26".
- 2026-12-03T15:37:50Z – claude – shell_pid=109425 – T002: Versions (newest stable published >= 7 days before 2026-12-03; newer releases skipped as too fresh): vite 8.3.8 (published 2026-11-11, https://github.com/vitejs/vite; 8.4.0/8.4.1 skipped), vitest 5.1.2 (published 2026-11-25, https://github.com/vitest-dev/vitest), @playwright/test 1.65.1 (published 2026-11-13, https://github.com/microsoft/playwright; 1.65.2 skipped). All three published via GitHub Actions trusted publishing with SLSA provenance from the official repos (vitejs/vite publish.yml@main, vitest-dev/vitest publish.yml@main, microsoft/playwright publish_manual.yml@release-1.65). Compatibility: vitest 5.1.2 peer vite "^6.4.0 || ^7.0.0 || ^8.0.0", engines node "^22.12.0 || ^24.0.0 || >=26.0.0"; vite 8.3.8 engines "^20.19.0 || >=22.12.0"; @playwright/test 1.65.1 engines ">=20". package.json: 3 exact devDependencies, 0 dependencies, engines node ">=26", all 7 scripts from contracts/npm-scripts.md.
- 2026-12-03T15:37:52Z – claude – shell_pid=109425 – T003: Lockfile resolved with `npm install --ignore-scripts --before=2026-11-26T00:00:00Z` so the 7-day age rule covers transitive packages too (unbounded resolution would have pulled postcss@8.5.34 (2026-11-27) and source-map-js@1.3.0 (2026-11-29); pinned instead to postcss@8.5.33 and source-map-js@1.2.4). Newest package in the tree is now vitest 5.1.2 (2026-11-25). `npm ci` needs no extra flag (versions come from the lockfile). `npm audit signatures`: 38 packages have verified registry signatures, 21 have verified attestations. Packages with preinstall/install/postinstall scripts: none. Note: vite 8 bundles with rolldown + lightningcss (native optional deps @rolldown/binding-linux-x64-gnu, lightningcss-linux-x64-gnu); esbuild is only an optional peer and is NOT installed, so the expected esbuild postinstall does not exist and `npx esbuild --version` was not run (it would fetch an uninstalled package). Native bindings verified working without install scripts via a throwaway vite build in the session scratchpad (base './', cssMinify false; CSS emitted unminified). Package count: 38 installed (npm ls --all --parseable = 39 lines incl. root); lockfile has 70 entries (includes other-platform optional bindings), all resolved from https://registry.npmjs.org. `npm audit`: found 0 vulnerabilities. `rm -rf node_modules && npm ci --ignore-scripts`: added 38 packages, lockfile unchanged (sha256 b527b757…f518).
- 2026-12-03T15:37:53Z – claude – shell_pid=109425 – T004: `npx playwright install chromium`: @playwright/test 1.65.1 needs chromium + chromium-headless-shell revision 1255 (Chromium 159.0.8154.6), already in ~/.cache/ms-playwright from the Python install, so nothing was downloaded. WebGL probe (scratchpad script, not committed; args --use-angle=swiftshader --enable-unsafe-swiftshader): default headless (headless shell) -> {"webgl2":true,"webgl":true,"renderer":"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)","MAX_TEXTURE_SIZE":8192}; channel 'chromium' (new headless) -> identical result. WP03 can use the default headless launch with those two args; channel 'chromium' is a working fallback.
- 2026-12-03T15:37:55Z – claude – shell_pid=109425 – T005: vite.config.js (base './', outDir dist, emptyOutDir, cssMinify false) and vitest.config.js (include tests/unit/**/*.test.js, environment node) written and load correctly; .gitignore Spec Kitty block untouched, "# Saltline project" block appended (node_modules/, dist/, test-results/, playwright-report/, blob-report/). Verification: node --version v26.14.0 (matches .nvmrc 26); npx vite --version -> vite/8.3.8 linux-x64 node-v26.14.0; npx vitest --version -> vitest/5.1.2; npx playwright --version -> Version 1.65.1.
- 2026-12-03T15:37:56Z – claude – shell_pid=109425 – Note for WP02-WP05: each new non-interactive shell must load nvm first: `. ~/.nvm/nvm.sh && nvm use >/dev/null && <node/npm/npx command>` from the repo root (nvm use reads .nvmrc). Interactive bash shells get nvm from ~/.bashrc automatically. Install contract: `npm ci --ignore-scripts && npx playwright install chromium`. Do not bump dependencies without re-running the age/signature checks.
- 2026-12-03T15:38:23Z – claude – shell_pid=109425 – Implementation committed on lane-a (835a1e0); Definition of Done met. move-task to for_review blocked by pre-flight: lane branch carries CLI-committed kitty-specs files (acceptance-matrix.json from 5b18480/5fce9a3, status.events.jsonl + status.json from 350b697/d0409a1/ba22841) not authored by WP01. Not removed and not forced pending orchestrator decision (CLI remedy: restore kitty-specs/ from feat/vite-project-split on the lane and commit, or move-task --force).

---
work_package_id: WP02
title: Page split with byte fidelity
dependencies:
- WP01
requirement_refs:
- C-002
- C-003
- FR-003
- FR-004
- FR-005
- FR-006
- FR-009
- FR-012
planning_base_branch: feat/vite-project-split
merge_target_branch: feat/vite-project-split
branch_strategy: Planning artifacts for this mission were generated on feat/vite-project-split. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/vite-project-split unless the human explicitly redirects the landing branch.
subtasks:
- T006
- T007
- T008
- T009
- T010
phase: Phase 2 - Foundational
history:
- at: '2026-12-03T15:22:11Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: public/game/
create_intent:
- src/styles/ui.css
- public/game/saltline.js
- scripts/extract-capture.mjs
- tests/unit/fidelity.test.js
- tests/fixtures/capture-hashes.json
execution_mode: code_change
model: ''
owned_files:
- index.html
- src/styles/ui.css
- public/game/saltline.js
- scripts/extract-capture.mjs
- tests/unit/fidelity.test.js
- tests/fixtures/capture-hashes.json
agent: claude
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP02 – Page split with byte fidelity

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

Split the captured single-file page into a Vite project **without changing what players get**:

- `src/styles/ui.css` — the captured `<style>` content, **byte-identical**.
- `public/game/saltline.js` — the captured main inline `<script>` content, **byte-identical** (three.js r180 + game code, minified).
- `index.html` — new shell: same head essentials, same `#app` markup, classic script tag at the end of `<body>`; **no** artifact banner, **no** `claude:viewport-fit-sides` meta; `<title>` moved into `<head>`.
- Extraction is **scripted** (`scripts/extract-capture.mjs`) from `git show c27501f:index.html` — never hand-copied.
- `tests/unit/fidelity.test.js` proves byte fidelity for source files and the build output.

Done when `npm run build && npm test` pass, `dist/game/saltline.js` equals the capture bytes, and the game boots in both `npm run dev` and `npm run preview` (headless probe, T010).

Requirements: FR-003, FR-004, FR-005, FR-006, FR-009 (test), FR-012, C-002, C-003.

## Context & Constraints

Read first:
- `.kittify/charter/charter.md` — SALT-005 (behaviour-preserving restructure) is the governing rule.
- `kitty-specs/vite-project-split-01M8Y7AF/research.md` — "Findings about the captured page" and D1, D2, D4, D5.
- `kitty-specs/vite-project-split-01M8Y7AF/data-model.md` — CaptureHashes shape.
- WP01 Activity Log — Node/nvm usage (`. ~/.nvm/nvm.sh && nvm use` before npm/npx).

Structure of `c27501f:index.html` (1,424,625 bytes), in document order:

1. `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body><title>Saltline</title>`
2. `<meta name="claude:viewport-fit-sides" content="cover">`
3. `<link rel="preconnect" href="https://fonts.googleapis.com">`
4. `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@500;700;900&family=IBM+Plex+Mono:wght@400;500&family=Barlow+Condensed:wght@400;500;600&display=swap">`
5. One `<style>…</style>` (content starts with `\n/* game/ui.css — owned by the Game agent…`).
6. Markup (279 chars):

   ```html
   <div id="app">
     <canvas id="view" tabindex="0"></canvas>
     <div id="ui"></div>
     <div id="boot">
       <div class="boot-mark">SALTLINE</div>
       <div class="boot-sub" id="boot-msg">Raising the terminal</div>
       <div class="boot-bar"><i id="boot-fill"></i></div>
     </div>
   </div>
   ```
7. The **first** `<script>` (no attributes) — content is ~1,391,977 chars starting `\n(()=>{var _M=Object.defineProperty;…` and ending `…QC().catch(i=>bM(i&&i.stack||i));})();\n\n`.
8. `<div id="v8-bar" …>` banner, then a second small `<script>` that wires the banner — **both dropped**.
9. `</body></html>`

**Never** edit, reformat, re-minify or re-encode the game script or the CSS. Their content is the text strictly between the opening tag's `>` and the matching closing tag `</script>` / `</style>`, written as UTF-8 with no added or removed newline.

## Subtasks & Detailed Guidance

### Subtask T006 – `scripts/extract-capture.mjs`

- **Purpose**: Mechanical, repeatable extraction (no hand-copying), reused by WP04's bench (D5, IC-04).
- **Steps**:
  1. Node ESM script, no dependencies beyond Node built-ins (`node:child_process`, `node:fs`, `node:path`, `node:crypto`).
  2. Read the capture: `execFileSync('git', ['show', 'c27501f:index.html'], { maxBuffer: 64 * 1024 * 1024 })` → Buffer → UTF-8 string. Accept `--commit <rev>` to override (default `c27501f`).
  3. Locate parts **structurally**, failing loudly on surprises:
     - exactly one `<style>` … `</style>`;
     - the first `<script>` with no attributes and its `</script>`; assert the content contains `QC().catch(` (game entry) and that a `<div id="v8-bar"` follows it;
     - fail with a clear message if any assertion breaks.
  4. CLI modes (flags may combine):
     - `--parts <dir>`: write `<dir>/ui.css` and `<dir>/saltline.js` (exact bytes).
     - `--page <dir>`: write the full captured page as `<dir>/index.html` (for WP04's bench).
     - `--hashes <file>`: write the CaptureHashes JSON (`source_commit`, `css.sha256`, `css.bytes`, `script.sha256`, `script.bytes`; bytes = UTF-8 byte length).
  5. Export the core as functions (`readCapture`, `extractParts`, `sha256`) so WP04 can import it; guard the CLI with `if (import.meta.url === pathToFileURL(process.argv[1]).href)`.
- **Files**: `scripts/extract-capture.mjs` (new, ~90 lines).

### Subtask T007 – Generate the parts and the hash fixture

- **Steps**:
  1. `node scripts/extract-capture.mjs --parts <scratch>/parts --hashes tests/fixtures/capture-hashes.json`
  2. Copy `<scratch>/parts/ui.css` → `src/styles/ui.css` and `<scratch>/parts/saltline.js` → `public/game/saltline.js` with `cp` (byte copy).
  3. Cross-check independently: `python3 -c` (or `sha256sum`) on both files vs. the JSON; and confirm `wc -c public/game/saltline.js` is ≈ 1.39 MB.
- **Files**: `src/styles/ui.css`, `public/game/saltline.js`, `tests/fixtures/capture-hashes.json` (new).
- **Notes**: Check `.gitattributes` (repo root) does not apply text/eol conversion to `.js`/`.css`; if it would, note it and ensure the committed bytes are still identical (`git diff --stat` after commit; re-hash a fresh `git show HEAD:public/game/saltline.js`).

### Subtask T008 – New `index.html` shell

- **Purpose**: D1, D4. This replaces the captured root `index.html` (which remains in history at `c27501f`).
- **Content** (exactly this structure; markup block copied from the capture):

  ```html
  <!doctype html>
  <html lang="en">
  <head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Saltline</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@500;700;900&family=IBM+Plex+Mono:wght@400;500&family=Barlow+Condensed:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="./src/styles/ui.css">
  </head>
  <body>
  <div id="app"> … verbatim 279-char markup … </div>
  <script src="game/saltline.js"></script>
  </body>
  </html>
  ```

- **Rules**:
  - The game script tag is a **classic** script: no `type="module"`, no `defer`, no `async`. It must come **after** the `#app` markup (the script reads `#boot`, `#boot-msg`, `#boot-fill`, `#view` synchronously).
  - Fonts `<link>` order stays before the game stylesheet (same cascade as the capture, where the fonts link preceded the `<style>`).
  - Vite will log a warning that `<script src="game/saltline.js">` can't be bundled without `type="module"` — that is intended (research.md A1). Note it in the Activity Log.
- **Files**: `index.html` (rewrite).

### Subtask T009 – `tests/unit/fidelity.test.js`

- **Purpose**: A real contract test (DIRECTIVE_041): fails exactly when bytes drift.
- **Tests** (Vitest, `node:crypto`, `node:fs`):
  1. `src/styles/ui.css` SHA-256 and byte length equal `capture-hashes.json.css`.
  2. `public/game/saltline.js` SHA-256 and byte length equal `capture-hashes.json.script`.
  3. `index.html`: contains no `v8-bar`, no `claude:viewport-fit-sides`; has `<title>Saltline</title>` inside `<head>`; the game `<script src="game/saltline.js">` has no `type`/`defer`/`async` attribute and appears after `id="boot-fill"`.
  4. Build output (use `describe.skipIf(!existsSync('dist/index.html'))`, with a clear skip reason): `dist/game/saltline.js` hash equals the capture; the CSS file referenced from `dist/index.html` (`dist/assets/*.css`) has **the same SHA-256 as the source CSS**; `dist/index.html` still has the classic script tag after the markup.
- **Notes**: If test 4's CSS comparison fails because Vite altered the CSS, do **not** weaken the test. Apply the pre-approved fallback (research.md D2 alternative): move the stylesheet to `public/styles/ui.css`, link it as `href="styles/ui.css"`, update `owned_files` rationale in the Activity Log, and re-run. Record which variant shipped.
- **Files**: `tests/unit/fidelity.test.js` (new, ~80 lines).

### Subtask T010 – Build and verify

- **Steps**:
  1. `npm run build` → inspect `dist/` tree (record it). Expect `dist/index.html`, `dist/game/saltline.js`, `dist/assets/index-<hash>.css`.
  2. `npm test` → all fidelity tests pass, including the dist block.
  3. Headless smoke probe (scratchpad script, not committed — WP03 builds the real check): start `npx vite preview --port 4173 --strictPort` in the background, open `http://localhost:4173/?autostart=1&noaudio=1&seed=4207` with Playwright Chromium (SwiftShader args from WP01's probe result), wait up to 45 s for `window.__ready === true`, print `window.__fatal`, `window.__errors`, `window.__frames`, `document.querySelector('.menu')?.dataset.screen`. Do the same against `npx vite` (dev, port 5173). Stop both servers.
  4. Record results in the Activity Log.
- **Notes**: If the game fails to boot, do **not** touch the game script. Compare the shell against the capture structure above (order, missing element ids, script attributes).

## Test Strategy

Vitest fidelity tests are required by the spec (FR-005, FR-009). Run: `npm run build && npm test`.

## Risks & Mitigations

- **Hand-edits to the bundle** → extraction is scripted; fidelity test guards bytes in source and dist.
- **Script semantics change** (module/defer) → explicit test asserting a classic script after the markup.
- **Vite transforms CSS** → dist CSS hash test plus pre-approved `public/` fallback.
- **Line-ending conversion via `.gitattributes`** → verify committed bytes (T007 notes).

## Review Guidance

- `git show c27501f:index.html` vs. new files: run `node scripts/extract-capture.mjs --parts /tmp/x` and `cmp` against the committed parts.
- `index.html` contains only the shell; no banner/meta; classic script last.
- Fidelity tests are not tautological (they read hashes recorded from the capture, not from the files under test).
- The game boots in dev and preview (Activity Log evidence).

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T15:22:11Z – system – Prompt created.
- 2026-12-03T16:06:43Z – claude – shell_pid=138645 – T006-T010 done (commit 364f6b2). Parts extracted by scripts/extract-capture.mjs from c27501f (lossless UTF-8 round trip asserted): src/styles/ui.css sha256 e8de46e058377fd7151396f1d4b53b321cb008856570d7535172523cb4d5fdf9, 30777 bytes; public/game/saltline.js sha256 8d0057dc4d6dac77e20be2ef1f2b623e19346b5803fde1b3dbabbab508d75d9d, 1391985 bytes; cross-checked with an independent python3 slice and sha256sum; cmp vs fresh --parts extraction OK; --page output cmp-identical to c27501f:index.html. No .gitattributes / core.autocrlf; git show HEAD:public/game/saltline.js hash equals fixture. index.html shell 836 bytes (#app markup sliced from capture by script). Build (vite 8.3.8): dist/index.html 858 B, dist/game/saltline.js 1391985 B (hash = capture), dist/assets/index-CdWcIrP5.css 30777 B (hash = capture). Vite warning (intended, research A1): <script src="game/saltline.js"> in "/index.html" can not be bundled without type="module" attribute. Vite adds crossorigin to the built CSS link (same-origin, no effect). CSS fallback (public/) NOT needed: D2 variant shipped. npm test: 10 passed (7 + 3 dist; 3 skipped without dist); mutation check (1 byte in dist script, 1 byte appended to dist CSS) fails both dist tests. Headless probe Chromium SwiftShader ?autostart=1&noaudio=1&seed=4207: preview :4173 ready=true in 13.4s, fatal=null, errors=[], frames 3->13 over 2s, .menu screen=none, no console/page errors; dev :5173 ready=true in 13.3s, fatal=null, errors=[], frames 3->14, screen=none, no console/page errors. Servers stopped.

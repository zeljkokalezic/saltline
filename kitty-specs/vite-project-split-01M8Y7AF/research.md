# Research: Split Saltline into a Vite project

**Mission**: vite-project-split-01M8Y7AF · **Date**: 2026-12-03

## Findings about the captured page (`c27501f:index.html`, 1,424,625 bytes)

Brownfield study done before any restructuring (charter paradigm
`brownfield-onboarding`):

| Part | Offset / size | Notes |
|---|---|---|
| Head | `<meta charset>`, viewport; `</head>` closes immediately | `<title>Saltline</title>` sits misplaced at the start of `<body>` |
| Artifact meta | `<meta name="claude:viewport-fit-sides" content="cover">` | Artifact-viewer metadata, no effect outside the viewer |
| Fonts | `preconnect` + Google Fonts stylesheet `<link>` | Only external resource |
| Stylesheet | one `<style>`, 30,766 chars, header comment `game/ui.css — owned by the Game agent` | Design tokens, HUD, menus, touch controls, motion preferences |
| Markup | 279 chars: `#app` > `canvas#view`, `#ui`, `#boot` (mark, `#boot-msg`, `#boot-fill`) | |
| Game script | one inline classic `<script>`, 1,391,985 chars, IIFE `(()=>{…})();` | esbuild-style minified bundle: three.js r180 + game code merged, identifiers mangled, shader sources and HTML templates readable |
| Banner | `div#v8-bar` "Version 8 · the one-shotted build / Back to the updated version" + inline script | Artifact version-history chrome; button only reloads |

Game script facts that drive the design:

- **No external assets.** `fetch`/`.src` occurrences are inside three.js loaders and Web Audio buffers; the world, textures and audio are procedural. Nothing needs to be copied besides the script.
- **Boot sequence.** `QC()` reads `URLSearchParams(location.search)`, builds the context `window.__G`, reports progress into `#boot-msg`/`#boot-fill`, and on failure calls the fatal handler (sets `window.__fatal`, logs `[fatal]`, shows the boot error).
- **Test hooks.** `window.__frames` (incremented per rendered frame), `window.__ready` (true at frame 2), `window.__fatal` (null or message), `window.__errors` (array). The menu element `.menu` carries `data-screen`; `none` means in-game.
- **URL settings.** `seed` (default 4207), `q` (quality preset), `noaudio`, `autostart`, `shot` (forces the `test` quality preset), `bench` / `#bench` (implies `noaudio` + `autostart`).
- **Bench mode.** Disables the player, flies the camera along the level's cinematic path with a 30 s period, records frame times after t > 2 s, and every second writes into `pre#bench`: GPU string, buffer size, quality, DPR, `frame ms avg / median / p99 => fps`, render stats JSON, error count.
- **Timing dependency.** The script runs synchronously at the end of `<body>`, after `#app` exists. It relies on the DOM being present and runs in sloppy (non-strict) mode as a classic script.

## Design decisions

### D1 — Serve the game script verbatim from `public/` as a classic script
- **Decision**: `public/game/saltline.js`, referenced as `<script src="game/saltline.js"></script>` at the end of `<body>`, after the `#app` markup.
- **Rationale**: Vite copies `public/` unmodified and does not bundle non-module scripts, so the bytes players receive equal the capture (C-002). Same position and classic semantics keep execution order and sloppy mode identical (SALT-005).
- **Alternatives considered**: `import` as an ES module from `src/` (rejected: Vite would re-bundle/minify it, and modules are strict-mode and deferred, a behaviour change); keeping it inline in `index.html` (rejected: defeats the split and makes every shell diff huge).

### D2 — Stylesheet through Vite with CSS minification disabled
- **Decision**: `src/styles/ui.css` linked via `<link rel="stylesheet" href="./src/styles/ui.css">`; `build.cssMinify: false`.
- **Rationale**: Hot reload of UI styling during development, while the built CSS keeps the captured rules. The fidelity test compares the built CSS with the source to detect any transform.
- **Alternatives considered**: CSS in `public/` (zero risk of transforms, but no hot reload, which hurts future UI work; kept as the fallback if the fidelity test shows Vite changing rules).
- **Note**: The original `<style>` sat in `<body>`; a `<link>` in `<head>` is equally render-blocking, so first paint is unchanged.

### D3 — Relative base for sub-path hosting
- **Decision**: `base: './'` in `vite.config.js`; the script tag uses a relative URL.
- **Rationale**: Built output works from `/`, `/saltline/` or `file`-like static folders (edge case "sub-path hosting").

### D4 — Shell clean-ups
- **Decision**: Move `<title>` into `<head>`; drop `claude:viewport-fit-sides` meta; drop `#v8-bar` and its script (DM-01M8Y7F3W2PFYR499KGN1SD1XP). Keep the viewport meta, charset, fonts preconnect and stylesheet link exactly.
- **Rationale**: None is gameplay or visual (C-003); the banner is the one intended player-visible difference.

### D5 — Fidelity test as the Vitest suite
- **Decision**: `tests/fixtures/capture-hashes.json` records SHA-256 and byte length of the CSS and script as extracted from `c27501f` by `scripts/extract-capture.mjs`. `fidelity.test.js` checks the source files, and (when `dist/` exists) the built script and CSS, against those hashes.
- **Rationale**: Gives Vitest a test that fails exactly when the contract (byte fidelity) is broken (DIRECTIVE_041) instead of a placeholder.

### D6 — Boot check design
- **Decision**: Playwright Test with `webServer` running `vite preview` on the built `dist/`. Chromium headless with `--use-angle=swiftshader --enable-unsafe-swiftshader`. Requests to `fonts.googleapis.com` and `fonts.gstatic.com` are aborted (deterministic, proves offline). URL: `?autostart=1&noaudio=1&seed=4207`. Verdict rules in `contracts/boot-check.md`. Three tests: root path, `/saltline/` sub-path (second preview server with `--base /saltline/`), negative test that routes `game/saltline.js` to a script that throws during boot and asserts the verdict is FAIL.
- **Rationale**: Uses the game's own hooks instead of pixel comparisons; deterministic seed; covers FR-007, FR-008, NFR-003, NFR-005 and the sub-path edge case.
- **Alternatives considered**: Python Playwright (already installed) — rejected to keep one toolchain per charter C-001; screenshot diffing — rejected as brittle under software rendering.

### D7 — Benchmark comparison owned by the owner
- **Decision**: `npm run bench` builds, extracts the capture to a temp dir, serves both, and drives headed Chromium (real GPU, fixed 1280×720 window, DPR 1) through `?bench=1` (bare `?bench` is falsy in the game: `!!params.bench || location.hash === "#bench"`), 3 runs each, ≥ 35 s per run. Reads `pre#bench`, records median frame ms and time-to-ready (`__ready`), reports medians of medians and PASS/FAIL against 5% / 10%.
- **Rationale**: Software rendering numbers are meaningless; only the owner's GPU tells the truth (SALT-003).

### D8 — Toolchain provisioning
- **Decision**: nvm installed per-user; Node current Active LTS; `.nvmrc` pins the major. Dev deps: `vite`, `vitest`, `@playwright/test` at exact versions; `package-lock.json` committed.
- **Rationale**: DM-01M8Y7MX44TZKDBE9WBQ7YFHXN; no sudo; reproducible.

## Supply chain (DIRECTIVE_051, tactic supply-chain-install-safety)

| Check | Policy for this mission |
|---|---|
| Registry authenticity | Install only from `https://registry.npmjs.org/`; verify each package's publisher/repo matches the official project (vitejs/vite, vitest-dev/vitest, microsoft/playwright). Run `npm audit signatures` after install. |
| Freshness | Pick the newest stable release that has been public ≥ 7 days; no pre-releases. Exact versions (no `^`/`~`). |
| Lifecycle scripts | `npm ci --ignore-scripts` / `npm install --ignore-scripts` (deny by default). Browser binaries installed explicitly with `npx playwright install chromium`. |
| Transitive review | Record total package count from the lockfile; flag any package with an install script (`npm query ':attr(scripts, [postinstall])'`) in the WP notes. |
| nvm | Installed from the official `nvm-sh/nvm` GitHub repository at a tagged release; script read before running. |
| Node LTS | Use the current Active LTS line; Ubuntu's Node 22 (maintenance) rejected. |
| Runtime dependencies | None added; three.js stays embedded (pinned at r180 by construction). |

## Adversarial challenge pass

A multi-agent adversarial squad was **not** dispatched (spawning agents
requires the owner's request). A single-reviewer challenge pass was run
instead; each contested point and its disposition:

| # | Challenge | Disposition |
|---|---|---|
| A1 | "Vite will rewrite or warn about the non-module script tag and might inject it elsewhere." | **accepted** — Vite leaves non-module scripts in place and only warns; the boot check plus a dist fidelity hash on `dist/game/saltline.js` and a check of the built `index.html` script position catch any change. |
| A2 | "Vite's CSS pipeline may still transform rules even with minify off (e.g. target lowering)." | **changed** — fidelity test also hashes the built CSS (normalised only for Vite's file header if any); fallback D2 alternative (CSS in `public/`) is pre-approved if it fails. |
| A3 | "Headless SwiftShader may not support WebGL2 features the game needs, causing a false FAIL." | **deferred_with_rationale** — verified at implementation; if WebGL2 is unavailable headless, use `channel: 'chromium'` new headless mode with GPU flags. A FAIL here is safe (never a false PASS). |
| A4 | "Blocking fonts in the boot check hides a real font regression." | **accepted** — fonts are external and unchanged; the owner's playtest covers rendering with real fonts. |
| A5 | "Playwright browser download is itself a supply-chain risk." | **accepted** — downloaded by Playwright's own installer from Microsoft's CDN with checksum verification; the Python install already uses the same source. |
| A6 | "Removing `<title>` from `<body>` could change layout since it was rendered inside body." | **accepted** — `<title>` is `display:none` wherever it appears; no layout change. |
| A7 | "nvm modifies the shell profile." | **accepted** — owner chose nvm explicitly; the change is per-user and documented in the WP. |

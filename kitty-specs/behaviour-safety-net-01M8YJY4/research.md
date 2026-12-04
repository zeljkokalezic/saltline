# Research: Behaviour safety net for Saltline

**Mission**: behaviour-safety-net-01M8YJY4 · **Date**: 2026-12-03

All probes ran against the production build (`npm run build`, `vite preview`)
in headless Chromium rev 1255 with `--use-angle=swiftshader
--enable-unsafe-swiftshader`, fonts blocked. Probe scripts were scratch files,
not committed.

## Findings about the game (from `public/game/saltline.js`, unchanged)

| # | Finding | Evidence |
|---|---|---|
| R1 | The whole frame is one callback passed to `renderer.setAnimationLoop`. Order per frame: time (`dt` = `?dt` if set, else real delta capped at 0.05), `input.update`, `game.update`, then — if playing — `player`, `weapon`, `enemies`; then `fx`, `ground`, `level`, `backdrop`, `mats` (unless paused), `audio`, `hud`, `render.frame`, `input.endFrame`, `window.__frames++` (`__ready` at frame 2). | Loop source near char 1,385,000 |
| R2 | `?dt=<s>` fixes the time step: after 30 frames at 1/60, `time.t` = 0.5333 exactly. | Probe 1 |
| R3 | `window.__G` is assigned **before** `renderer` exists; `renderer` is set as a property later. A page-side trap on `__G` then on `renderer` captures `setAnimationLoop`'s callback before any frame runs; boot still completes. | Probe 2 (first attempt without the `renderer` trap timed out) |
| R4 | Software rendering speed: 1.4 fps at 1280×720 (`shot` quality), 2.9 fps at 320×180. Real-time replays of a few seconds would take minutes. | Probe 1 |
| R5 | Driving the captured callback with `render.frame` replaced by a no-op: 450 frames (7.5 s game time: 30 idle, 240 forward, 120 strafe, 60 idle) in ~1.5 s; identical final state in 3/3 runs (pos −16.954599, 0, 10.873068; yaw −π/2; hp 100; state `playing`; 3 enemies). Keyboard events dispatched between steps on `window` and `document` move the player. | Probe 2 |
| R6 | State available for snapshots: `player` (`pos`, `vel`, `yaw`, `pitch`, `health`, `alive`, `onGround`, `sprinting`, `crouching`), `game.state`, `game.run` (`time`, `retries`, `relays[3]`, `cut`, `allCut`, `queue`, `waveHot`), `enemies.list[]` (`id`, `type`, `pos`, `alive`, `hp`, `mode`, `shots`), `enemies.aliveCount()`, `weapon` (`ammo`, `reserve`, `state`), `level.objectives[3]`, `level.playerStart`, `level.extraction`, `time` (`t`, `frame`). | Probe 3 |
| R7 | Unseeded `Math.random` in game code: weapon spread (~1,159,985), audio (~1,196,509), a fallback where `rng.fork` is missing (~1,282,736). A seeded `rng` exists on `__G`. Movement and interaction do not touch the weapon path; firing does. | Script search |
| R8 | `?shot` forces the `test` quality preset and disables dynamic resolution; `?autostart` starts play skipping the intro; without it the title screen shows. | Boot function `QC` |

## Design decisions

### D1 — Test-side frame driver (DM-01M8YNHNMXR0M9RQ7B915Y4HJ1)
- **Decision**: An init script (Playwright `addInitScript`) traps `window.__G` and its `renderer` property, replaces `setAnimationLoop` with a capture, and exposes `step(n, {render})`. Node-side helpers open a page, step, send input between steps, and read snapshots. URL: `?seed=4207&shot=1&noaudio=1&dt=0.016666666666666666` (+ `autostart=1` except the title scene).
- **Rationale**: Deterministic (frame-keyed input, fixed dt, starts at frame 1), fast (R5), game file untouched (C-001, C-002). Driving is a test harness concern, like Playwright's own input.
- **Alternatives considered**: real-time loop with `?dt` and waiting (R4: minutes per replay; full check far over budget); GPU-accelerated headless (machine/driver-specific images, not portable); seeding `Math.random` (rejected by the owner for the firing replay; tolerances instead).

### D2 — Drawing off for replays, on for screenshot frames
- **Decision**: Replays replace `render.frame` with a no-op for their whole run. Screenshot scenes step with drawing off to the scene frame, then step one frame with drawing on, then capture.
- **Rationale**: Drawing is the only slow part. Rendering correctness is covered by screenshots; gameplay by replays.
- **Risk accepted**: if game logic ever depended on side effects of `render.frame` (e.g. matrix updates), replays would still be self-consistent but could diverge from interactive play; screenshots and the owner's playtest cover the interactive path.

### D3 — Screenshot comparison via Playwright `toHaveScreenshot`
- **Decision**: Built-in comparison, `animations: 'disabled'`, references in `tests/visual/__screenshots__/` via `snapshotPathTemplate`, `updateSnapshots: 'none'` by default; `npm run test:refresh` runs with `--update-snapshots`. Tolerance (`maxDiffPixelRatio`, `threshold`) set from measurement: capture each scene 10× on an unchanged build, take the worst observed difference, add a small margin; target ≤ 0.5 % pixels. Scenes that differ between identical runs beyond that are excluded and documented.
- **Rationale**: No new dependency; produces actual/expected/diff images on failure (FR-003).

### D4 — Replay files and comparison
- **Decision**: One JSON file per replay holding the input script (frame-keyed events) and the expectation (exact fields, or fields with tolerances). `compare.js` produces a list of `{path, expected, actual, rule}` mismatches; unit-tested with Vitest. Floats rounded to 1e-6 before exact compare. `npm run test:refresh` rewrites expectations from a run (exact values; tolerance bounds keep their configured widths around the new values) and prints the diff.
- **Rationale**: Readable, reviewable diffs when gameplay intentionally changes; failure output lists values (FR-007).

### D5 — Parallel boot check
- **Decision**: `fullyParallel: true`, `workers` default 3 (overridable by env), measured on the owner's machine; boot specs unchanged otherwise. Driver never installed on boot pages.
- **Rationale**: The two positive boot tests are independent (~35 s each); running them together brings the boot check to roughly 40–45 s.

### D6 — Biome and post-commit suggestion (DM-01M8YNPAZ421JXKNC9ETZQA089, DM-01M8YMM2X8CZTJJPJ7XTQKCPHW, amended 2026-12-04)
- **Decision**: `@biomejs/biome` 2.6.9 (exact). `biome.json` includes `tests/`, `scripts/`, root config files; excludes `public/`, `src/styles/ui.css`, `index.html`, `dist/`, `kitty-specs/`, `.kittify/`, `package-lock.json`, `test-results/`, `playwright-report/`. **No commit hook**: commits run no checks and are never blocked or slowed. The README suggests running the comparison checks after committing — `npm run check` (full gate) or `npm run check:visual` / `npm run check:replay` (shorter); `contracts/post-commit-check.md` holds the policy.
- **Rationale**: One package for format + lint, no hook manager dependency, and no hook: the comparison checks take minutes, so commits stay fast and the suggested post-commit run keeps checks before handoff without blocking lane worktrees.

## Supply chain (DIRECTIVE_051)

| Check | Result / policy |
|---|---|
| Registry authenticity | `@biomejs/biome` on registry.npmjs.org; repository `github.com/biomejs/biome` (official); maintainers are Biome core team members. |
| Freshness | Latest 2.6.10 published 2026-12-03 (< 7 days, rejected); **2.6.9 published 2026-11-24** (≥ 7 days) selected, exact pin. |
| Lifecycle scripts | Install with `npm install --save-dev --save-exact --ignore-scripts`; the platform binary comes from optional dependency `@biomejs/cli-<platform>`; verify `npx biome --version` works without scripts. Record any package with install scripts via `npm query ':attr(scripts, [postinstall])'`. |
| Signatures | `npm audit signatures` after install. |
| Node | Node 26 Active LTS (unchanged). |
| Footprint | +1 direct dev dependency (cap 3, NFR-007); 0 runtime. |

## Adversarial challenge pass

A multi-agent squad was not dispatched (spawning requires the owner's
request). Single-reviewer challenges and dispositions:

| # | Challenge | Disposition |
|---|---|---|
| A1 | "Capturing the loop changes the game's behaviour under test." | **accepted** — the callback is the game's own; only *when* it runs changes, with the same fixed `dt` the game already supports. Boot check keeps exercising the real loop. |
| A2 | "Skipping `render.frame` in replays hides render-coupled logic." | **accepted with mitigation** — screenshots step through the same frames and draw; the owner's playtest covers interactive play (D2). |
| A3 | "Exact float compare breaks on a Chromium/V8 upgrade." | **accepted** — round to 1e-6; an upgrade that shifts values is reviewed and refreshed explicitly via `npm run test:refresh` (diff shown). |
| A4 | "Screenshot tolerance could hide a real but small change." | **changed** — tolerance is set from measured noise of identical runs, not chosen up front; evidence must include a small deliberate CSS change that still fails. |
| A5 | "A repo-wide `core.hooksPath` breaks Spec Kitty lane commits." | **changed** — the commit hook was dropped entirely (owner amendment 2026-12-04): commits run no checks, so neither lane commits nor missing `node_modules` can block; the README suggests the comparison run after committing instead. |
| A6 | "Biome could reformat the verbatim CSS and break fidelity." | **changed** — explicit excludes plus `npm test` after the first format run. |
| A7 | "Parallel workers overload the CPU and cause boot timeouts." | **deferred_with_rationale** — worker count chosen by measurement on the owner's machine (64 cores); env override documented. |

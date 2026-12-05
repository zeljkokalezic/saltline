# Saltline

Saltline is a first-person WebGL game built on three.js r180, set in a
container port. In the game's words: "The port's security net has gone feral.
Cut its three uplinks. Reach the boat." Every surface, machine and sound is
generated in the browser; the game downloads no assets. It runs in any browser
with WebGL2.

This repository is a small Vite project around the original game. The game
script is the captured bundle, served unchanged; the page shell and stylesheet
are separate files so changes to them show up as small diffs.

Around that captured game sits a behaviour safety net: boot checks, screenshot
scenes and recorded gameplay replays that fail when the game's observable
behaviour changes. See [The safety net](#the-safety-net).

## Requirements

- Node.js 26, installed with [nvm](https://github.com/nvm-sh/nvm). The version
  is pinned in `.nvmrc`.
- A WebGL2-capable browser to play.
- Chromium from Playwright, only if you run the checks or the benchmark (see
  below).

## Get started

From a fresh clone:

```bash
nvm install                # installs and selects the Node version in .nvmrc
npm ci --ignore-scripts    # installs the locked dev dependencies
npm run dev                # open the printed localhost URL to play
```

For the checks and the benchmark, also install the browser once:

```bash
npx playwright install chromium
```

There is no commit hook to install. The only hook is Spec Kitty's, which it
installs itself; it warns but never blocks, and runs no checks (see
[After committing](#after-committing)).

In a new shell, run `nvm use` in the repo root before any `npm` command.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server. Open the printed URL to play. |
| `npm run build` | Builds the static site into `dist/`. |
| `npm run preview` | Serves `dist/` locally. Run `npm run build` first. |
| `npm test` | Vitest run: the fidelity tests (stylesheet and game script byte-identical to the capture) and the `compare.js` unit tests. |
| `npm run lint` | `biome check` on owned code. Exit 0 when formatting and lint are clean; never touches excluded paths. |
| `npm run format` | `biome check --write` on owned code. Rewrites only owned code. |
| `npm run check:boot` | Build, then the Playwright `boot` project: site root, `/saltline/` sub-path, and a broken-script test that must fail. |
| `npm run check:visual` | Build, then the Playwright `visual` project: all four screenshot scenes match their references within tolerance. |
| `npm run check:replay` | Build, then the Playwright `replay` project: both gameplay replays match their recorded expectations. |
| `npm run check` | `vite build && npm run lint && vitest run && playwright test` (all three projects). **The handoff gate**: the one command to run before handing off any change. |
| `npm run test:refresh` | Build, then the visual and replay projects with reference/expectation update. The **only** way references and expectations are created or changed. |
| `npm run bench` | Builds, then compares frame times of the capture and the build in a visible browser on your GPU. Owner-run. |

The three Playwright projects (`boot`, `visual`, `replay`) share one
configuration: headless Chromium with software WebGL (SwiftShader), 1280×720,
device pixel ratio 1, Google Fonts blocked. A normal run never updates
snapshots.

During `npm run build`, Vite prints
`<script src="game/saltline.js"> in "/index.html" can't be bundled without type="module" attribute`.
This is expected: the game script is a classic script that Vite copies, not
bundles.

## Verifying a change

Do these in order before handing off a change (project charter, SALT-001 to
SALT-003).

### 1. Automated check

```bash
npm run check
```

It must exit 0. It builds, lints with Biome, runs the Vitest unit tests, and
runs all three Playwright projects (boot, visual, replay).

The boot check uses software WebGL (SwiftShader) and takes about 40 seconds;
it needs ports 4173 and 4174, so stop any running `npm run preview` first. It
blocks Google Fonts on purpose, to prove the game boots without them. Playwright
runs 3 workers by default; override with `PLAYWRIGHT_WORKERS` on machines that
want a different count:

```bash
PLAYWRIGHT_WORKERS=6 npm run check:boot
```

### 2. Playtest

A change is done only after the owner playtests it or waives the playtest in
writing (SALT-002). Compare against the original: save it with
`git show c27501f:index.html > /tmp/saltline-original.html` and open that file
directly in the same browser.

- **Look**: title screen, menus, HUD and fonts match the original. The
  original shows a "Version 8 · the one-shotted build" bar at the top; the new
  build does not. That is the only intended difference (spec FR-006, C-003).
- **Menus**: Settings and Controls panels open and close; the pause menu
  (`Esc` or `P`) offers Resume, Settings, Controls and Restart mission.
- **Controls**: every row of the controls table below works except Melee,
  including mouse capture and the mouse-look fallback. Melee (`F`, `V`, middle
  button, `RB`, `R3`) and `Q` do nothing. The original behaves the same way, so
  this is expected and not caused by the split.
- **Settings**: change quality, mouse sensitivity, invert Y, volume and field
  of view, then reload; the values persist.
- **A full round**: cut all three relays, reach the boat, see the debrief.
  Also die once and use Retry.
- **Touch / small screen**: on a phone, or with the browser's device
  emulation, the touch controls appear and fit inside the screen's safe areas.
- **Offline fonts**: run `npm run build && npm run preview`, load the page
  once, turn off the network, reload. The game still boots, with fallback
  fonts.

Settings are saved in the browser's `localStorage` per origin, so the original
opened from a file, the dev server and the preview server each keep their own
settings. Settings not carrying over between them is expected.

### 3. Benchmark (changes that touch rendering)

```bash
npm run bench
```

Run it on your own machine with a real GPU, with nothing else heavy running.
It opens a visible Chromium window at 1280×720, runs the game's built-in
benchmark three times on the capture and three times on the build
(alternating), and prints a report. It takes about 5–7 minutes.

- Exit 0, **PASS**: frame time within +5% and time to ready within +10% of
  the capture, no errors on either page.
- Exit 1, **FAIL**: over a threshold.
- Exit 2, **INVALID**: GPU, buffer size, quality or pixel ratio differed
  between the two pages, a page reported errors, or the harness failed.

Keep the default `--seconds` (35). With a lower value the script still prints
a verdict, but it is based on less than one full 30-second camera loop and is
not reliable. `--smoke` runs a headless harness check and gives no verdict.

## The safety net

Three kinds of check, each answering a different question. All three run under
`npm run check`.

### Boot (`tests/e2e/boot.spec.js`)

Does the page still boot at all? Three tests: the site root, a `/saltline/`
sub-path deployment, and a deliberately broken script that must fail. Catches a
build that produces a page which never reaches the title screen.

### Screenshots (`tests/e2e/visual.spec.js`)

Does the game still *look* the same? Four scenes, captured at 1280×720, DPR 1,
fonts blocked, `?seed=4207&shot=1&noaudio=1&dt=1/60`:

| Scene | How it is reached | Captured at frame |
|---|---|---|
| `title` | no `autostart`; `q=test&dynres=0` (see below) | 120 |
| `in-game` | `autostart` | 45 |
| `pause` | from in-game, `Escape`, step 1 | — |
| `settings` | from pause, open Settings, step 1 | — |

The `title` scene sets `q=test&dynres=0` rather than `shot=1`, because `shot=1`
suppresses the title menu — the game shows the menu only when neither `shot`
nor `autostart` is set. The preset and dynamic-resolution settings are the same
ones `shot=1` would apply.

Every scene steps to its frame with drawing off, draws exactly one frame, then
captures. That fixed-frame, drawing-off model is what makes the images
repeatable: nothing depends on wall-clock time.

Compared with `toHaveScreenshot` against
`tests/visual/__screenshots__/<scene>.png`, with `animations: 'disabled'`.

**Recorded tolerances.** Measured across 10 identical runs of an unchanged
build, then given a small margin:

| Scene | `threshold` | `maxDiffPixelRatio` | Measured noise |
|---|---|---|---|
| `title` | 0.02 | 0.0005 (461 of 921,600 px, 0.05%) | 7–35 differing px in 6/10 runs |
| `in-game`, `pause`, `settings` | 0.02 | 0.00005 (46 px) | 0 differing px |

The `title` noise is not a rendering difference: every differing pixel is an
8-bit channel delta of exactly 1/255 in the fallback-font text area, which
pixelmatch normalises to a colour delta of about 0.004–0.005. `threshold` 0.02
discards that jitter and still catches a subtle 13/255 accent change
(`--signal #ffb347 → #f2a63a`), which fails all four scenes. A looser threshold
was tried at 0.1 and rejected: it lets that accent shift pass.

**No scene is excluded and no region is masked.** All four scenes are compared
in full. If identical runs of an unchanged build ever make a scene differ
beyond the target, that scene is removed and documented here — it is never
given a looser tolerance. A browser update that shifts the images is a
different case: resolve it with a reviewed refresh (see
[Refreshing references and expectations](#refreshing-references-and-expectations)).

The four references total about 4.0 MB (budget: 5 MB).

### Replays (`tests/e2e/replay.spec.js`)

Does the game still *behave* the same? Two recorded play-throughs, replayed
frame by frame through the WP01 driver (`tests/e2e/support/frame-driver.js`).
Both run at a fixed `dt` of 1/60 with `autostart`, `noaudio`, `shot=1` and
seed 4207, and every input is keyed to a frame number, so the run does not
depend on wall-clock time.

| Replay | Exercises | Mode | Compared |
|---|---|---|---|
| `movement` | idle, walk W/A/S/D, sprint, strafe, jump, crouch, keyboard turn, walk to the nearest relay and hold `E` until it is cut | `exact` | 26 values, all equal after rounding to 1e-6 |
| `firing` | aim and fire at enemies until one is hit, then reload | `tolerance` | 8 values under per-value rules |

Inputs are **keyboard only**. Synthetic mouse events have no effect under the
driver: the game reads the mouse only under pointer lock, and a click's lock
request falls back to drag mode after a 1200 ms real-time timeout, which is not
repeatable under frame stepping. The game's own bindings cover the same
actions — `ArrowLeft`/`ArrowRight` or `J`/`L` turn, `ArrowUp`/`ArrowDown` or
`I`/`K` look, `Enter` fires.

`movement` is exact because movement is fully deterministic on a fixed seed.
`firing` uses tolerance because one value genuinely varies: the dying gull's
bolt can land or miss inside a short window, so `player.health` is compared as
a range. The recorded rules:

| Value | Rule |
|---|---|
| `game.state`, `run.cut`, `run.allCut`, `enemies.totalHp`, `weapon.ammo`, `weapon.reserve` | `abs: 0` (exact) |
| `enemies.alive` | range `[2, 2]` |
| `player.health` | range `[89.5, 110.5]` |

The health range is deliberately wider than the measured fluctuation of
{93, 100}. A refresh re-centres a `{min, max}` width on the single newly
sampled value, so a range as tight as the fluctuation would slide off it and
start failing later runs. Keep any future range wider than twice the observed
spread.

In **every** mode the error count must be 0: page errors, console errors and
game errors. A path missing from the snapshot is a mismatch, never a silent
pass.

### Reading a failure

- **Screenshot failure**: Playwright writes `actual`, `expected` and `diff`
  images under `test-results/`, and names the scene. Open the diff to see
  which pixels moved.
- **Replay failure**: the test prints one line per mismatch,
  `path: expected X, got Y (rule)`, where `rule` is `exact`, `abs`, `range` or
  `missing`. The path points straight at the value that moved, for example
  `player.pos.x: expected 0.106633, got 3.606609 (exact)`.

A failing check is a finding about the build, not something to retry away:
`retries` is 0 in `playwright.config.js`.

## Refreshing references and expectations

References and expectations change **only** through one command:

```bash
npm run test:refresh
git diff tests/replays tests/visual   # review before committing
```

State this plainly when you use it:

- A **normal** run never writes references or expectations. It compares and
  fails.
- After a refresh, **read the diff before committing**. A changed reference is
  a behaviour change you are accepting, and the commit message should say so.
- A browser update that shifts images must be resolved by a **reviewed
  refresh**, not by loosening a tolerance.

## After committing

**Commits run no checks.** Commits run no tests, no lint and no build, and
are never blocked by them. There is no CI, no `.githooks/` directory and no
`core.hooksPath` configuration.

The one hook present is `.git/hooks/pre-commit`, which Spec Kitty generates
and installs itself. It runs Spec Kitty's ownership guard on the staged files
in warn mode (`.kittify/config.yaml` sets no `policy` override), so it may
print `[spec-kitty guard] WARNING` lines, but it never blocks a commit and
there is nothing to bypass.

A green commit is therefore **not** a green check. Run the comparisons after
committing, before handing off:

```bash
npm run check              # the full gate: build, lint, unit tests, all three projects
```

or a shorter comparison run:

```bash
npm run check:visual       # screenshots only
npm run check:replay       # replays only
npm run check:boot         # boot rules only
```

Each of those rebuilds `dist/` first.

Measured wall time on the owner's 64-core machine, from a clean build
(`rm -rf dist test-results playwright-report`), 3 Playwright workers:

| Command | Measured | Budget |
|---|---|---|
| `npm run check` | 80.3 s | < 3 min (NFR-005) |
| `npm run check:boot` | 39.7 s | < 60 s (NFR-004) |
| `npm run check:visual` | ~39 s | — |
| `npm run check:replay` | ~21 s | — |

## Playing

### Controls

From the game's own Controls panel (open it from the title screen or the pause
menu). Entries marked * come from the key bindings in the code, are not listed
in the panel, and have not been playtested.

| Action | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Move | `W` `A` `S` `D` | Left thumb, anywhere | Left stick |
| Look | Mouse | Drag the right side | Right stick |
| Fire | Left button | Hold FIRE, drag to track | RT |
| Aim | Right button | AIM (toggles) | LT |
| Reload | `R` | RLD | X |
| Cut relay | Hold `E` | Hold USE at a relay | Y |
| Jump | `Space` | JUMP | A |
| Sprint | `Shift` | Push the stick fully forward | L3 |
| Crouch | `C` or `Ctrl` | none | B |
| Melee (no effect, see below) | `F`; `V`* or middle button* | none | RB* or R3* |
| Pause | `Esc` or `P` | II | Start |

Click the view to capture the mouse; `Esc` releases it. If the browser will
not capture the mouse, the game switches to a fallback and says so on screen:
move the mouse to look (no button needed), rest the cursor near a screen edge
to keep turning, and click to fire (the right button aims). Arrow keys or `I`
`J` `K` `L` turn, and `Enter` fires. On the title screen, `Enter` also
deploys.

Melee does nothing in this build, and it did nothing in the original either.
The game's Controls panel lists `F` as Melee, and the code binds `F`, `V`, the
middle button, `RB` and `R3` to it, but nothing in the script acts on that
input. `Q` is in the same state: it is bound in the code to an action nothing
reads.

The game reads a gamepad only if the browser reports it with the "standard"
mapping. A controller without that mapping does nothing.

### URL settings

Add these to the page URL, for example
`http://localhost:5173/?autostart=1&seed=4207`.

| Setting | Effect |
|---|---|
| `seed=<n>` | Seed for the game's random generator. Default 4207. |
| `q=<preset>` | Forces a quality preset: `low`, `medium`, `high`, `ultra`, or `test`. Overrides the saved quality setting. Without it, or with an unknown value, the game picks `low` on mobile or tablet browsers and on touch screens whose shorter side is under 900 px, `medium` on software renderers, mobile GPUs and Intel integrated graphics (not Arc), and `high` otherwise; a saved quality setting other than Auto then replaces this automatic choice. |
| `autostart=1` | Skips the title screen and starts play. |
| `noaudio=1` | Starts without sound. |
| `fov=<degrees>` | Fixes the camera's field of view, overriding the settings slider. |
| `shot=1` | Screenshot mode: starts play, uses the `test` preset unless `q` is set, and turns off dynamic resolution. |
| `bench=1` or `#bench` | Benchmark mode: mutes, autostarts, flies the camera along a 30-second loop and shows frame times in the top-left corner. |

`autostart`, `noaudio`, `shot` and `bench` need a non-empty value. A bare
`?bench` or `?autostart` does nothing, while any value, even `0`, turns the
setting on.

The script also reads developer-only settings for inspecting parts of the
scene (`show`, `cam`, `exposure`, `dt`, `noweapon`, `dynres`, and others).
Read the script before relying on them.

## Project layout

```
index.html                   page shell: fonts, stylesheet, #app markup, game script tag
src/styles/ui.css            game stylesheet, byte-identical to the capture
public/game/saltline.js      the game: minified three.js r180 + game code, byte-identical to the capture
biome.json                   Biome config: allowlist of owned code, formatter, one rule off
tests/unit/fidelity.test.js  SHA-256 of ui.css and saltline.js (source and dist) against the capture
tests/unit/compare.test.js   unit tests for the replay comparison rules
tests/e2e/boot-check.js      checkBoot(): the boot-check rules
tests/e2e/boot.spec.js       boot tests: site root, /saltline/ sub-path, broken script
tests/e2e/visual.spec.js     screenshot scenes: title, in-game, pause, settings
tests/e2e/replay.spec.js     gameplay replays: movement (exact), firing (tolerance)
tests/e2e/support/driver.js      Node-side helpers the specs use: openGame, step, input, play, snapshot, errors
tests/e2e/support/frame-driver.js  page-side deterministic frame stepper
tests/e2e/support/compare.js      pure comparison rules for replay snapshots
tests/replays/movement.json      recorded movement replay and expectation
tests/replays/firing.json        recorded firing replay and expectation
tests/visual/__screenshots__/    the four screenshot references (PNG)
tests/fixtures/capture-hashes.json  recorded hashes and sizes from c27501f
scripts/extract-capture.mjs  extracts the stylesheet, script or full page from c27501f
scripts/bench-compare.mjs    the benchmark comparison behind npm run bench
vite.config.js               relative base (works from any sub-path), CSS not minified
vitest.config.js             unit tests only
playwright.config.js         three projects, headless Chromium with SwiftShader, preview servers on 4173/4174
.kittify/, kitty-specs/      Spec Kitty governance and mission records
```

`public/game/saltline.js` is the original minified bundle. Vite copies it to
`dist/game/saltline.js` without changing it, and `npm test` fails if a single
byte differs. Do not edit it by hand. Splitting it into readable modules is
future work.

The built site is static and has no backend. Built with `base: './'`, `dist/`
works from the site root or any sub-path. Its game files total 1,423,620 bytes
(page 858, stylesheet 30,777, script 1,391,985), slightly smaller than the
1,424,625-byte captured page.

## Dependencies

No runtime dependencies. Four development dependencies, pinned to exact
versions:

| Package | Version | Why |
|---|---|---|
| `vite` | 8.3.8 | Dev server, production build and preview server. |
| `vitest` | 5.1.2 | Runs the fidelity tests and the comparison unit tests. |
| `@playwright/test` | 1.65.1 | Drives Chromium for the boot check, screenshot scenes, replays and the benchmark. |
| `@biomejs/biome` | 2.6.9 | Formats and lints the owned test and script code (`npm run lint` / `npm run format`). |

Install with `npm ci --ignore-scripts` so no package install scripts run.
Before adding or upgrading a dependency, state the reason and check its
supply chain (charter SALT-006); prefer none.

Biome only sees an allowlist of owned code (`tests/e2e/**`, `tests/unit/**`,
`scripts/**`, `package.json`, `playwright.config.js`, `vite.config.js`,
`vitest.config.js`), so the captured game files, the stylesheet, the page shell
and the recorded references are out of its reach by construction.

## The original capture

The game was captured on 2026-11-30 from a Claude artifact
(https://claude.ai/artifact/BGY1SztrAYcJQHSsnHHGmp) by extracting its
`legacy-v8` base64 payload from the rendered page, without modifying the
document. The complete single-file page is kept in git history at commit
`c27501f`:

```bash
git show c27501f:index.html > /tmp/saltline-original.html
# or
node scripts/extract-capture.mjs --page <dir>     # writes <dir>/index.html
```

Open the file directly in a WebGL-capable browser to play the original.

The only network dependency is Google Fonts (Big Shoulders Display, IBM Plex
Mono, Barlow Condensed). Without a connection the game runs with fallback
fonts.

## Project governance

Project rules (playtest gate, frame-rate budget, visual style, dependency
policy) are in `.kittify/charter/charter.md`.

### Mission workflow

Changes to the game are planned and delivered as
[Spec Kitty](https://github.com/Priivacy-ai/spec-kitty) missions, run from
Claude Code. Each mission works on its own feature branch and lands on `main`
when it is merged:

| Step | Command | What it does |
|---|---|---|
| 1 | `git checkout -b feat/<mission-name> main` | Branch from `main` and create the mission on the feature branch, never while `main` is checked out (SALT-009). |
| 2 | `/spec-kitty.specify` | Write the spec: goals, requirements, constraints, out of scope. When it runs `spec-kitty agent mission create`, always add `--topology lanes`: the feature branch alone can still give the mission the wrong (`coord`) topology. Right after create, check `kitty-specs/<mission>/meta.json` says `"topology": "lanes"`; if not, delete the scaffold commit, the `kitty/mission-<mission>` branch and the scaffold folder, and create again. |
| 3 | `/spec-kitty.plan` | Technical plan, research and contracts. |
| 4 | `/spec-kitty.tasks` | Split the plan into work packages (WPs). |
| 5 | `/spec-kitty.analyze` | Optional: cross-check spec, plan and tasks for consistency. |
| 6 | `/spec-kitty.implement`, then `/spec-kitty.review` | Once per WP, in dependency order, until every WP is approved. Before the first one, check again that `kitty-specs/<mission>/meta.json` says `"topology": "lanes"`. |
| 7 | `/spec-kitty.accept` | Acceptance gate: every requirement recorded as passed. If it reports the acceptance matrix as `pending`, record a verdict for each requirement. |
| 8 | `/spec-kitty.merge` | Merge the WP lanes into the feature branch. |
| 9 | `/spec-kitty-mission-review` | Post-merge review of spec against code; the report is committed to the mission folder on the feature branch. |
| 10 | `git fetch . feat/<mission-name>:main` | Fast-forward `main` to the feature branch, so the review lands too. Run it while still on the feature branch (it refuses if `main` is checked out); otherwise `git checkout main && git merge --ff-only feat/<mission-name>`. |

Run `npm run check` and get the owner's playtest, or a written waiver with
its reason, before a WP is done (SALT-001, SALT-002). Mission records live in
`kitty-specs/<mission>/`. The authoritative rules are in
`.kittify/charter/charter.yaml`; the agent copy of this workflow is in
`.claude/CLAUDE.md`.

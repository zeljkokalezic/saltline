# Saltline

Saltline is a first-person WebGL game built on three.js r180, set in a
container port. In the game's words: "The port's security net has gone feral.
Cut its three uplinks. Reach the boat." Every surface, machine and sound is
generated in the browser; the game downloads no assets. It runs in any browser
with WebGL2.

This repository is a small Vite project around the original game. The game is
a set of hand-maintained ES modules (`src/game/`), de-minified from the
generated module by the readable-game-modules mission; they import three.js
from npm and are bundled at build time. The page shell and stylesheet are
separate files so changes to them show up as small diffs. A fidelity check
proved the source equals the original game apart from names, formatting,
module layout and five listed syntax rewrites; it is retired, and its bug
checks live on as four Biome lint rules. See [The game
source](#the-game-source) and [The fidelity check (retired)](#the-fidelity-check-retired).

Around that captured game sits a behaviour safety net: boot checks, screenshot
scenes, recorded gameplay replays and a render-stats check that fail when the
game's observable behaviour changes. See [The safety net](#the-safety-net).

This project is based on [Felix Rieseberg's post](https://x.com/felixrieseberg/status/2119925633564463609),
and it is an exercise in using a solo dev software factory:
[kitty-conductor](https://github.com/zeljkokalezic/kitty-conductor), a thin
orchestrator for Spec Kitty missions. Spec-driven development was used as an
exercise in making the original artefact maintainable — the generated game
module became the hand-maintained module set described below — and every
change here is planned, built, reviewed and accepted through that pipeline.
See [Project governance](#project-governance).

No copyright infringement is intended: the game is built from code generated
during this exercise, and nothing here claims anyone else's authorship.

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
npm ci --ignore-scripts    # installs the locked tools and three@0.180.0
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
| `npm test` | Vitest run: the fidelity tests (stylesheet byte-identical to the capture, page shell), the binding-name gate, the lint-rule tests (the four bug-check rules), the build-output tests (one three.js copy, size budget, exact pin), the generator's record tests, the restructure-script tests, the pure game-helper tests, the weapon-switching unit tests (the switch rules and the pistol shot sound) and the `compare.js` / benchmark unit tests. |
| `npm run lint` | `biome check --error-on-warnings` on owned code, the game source included. Exit 0 when formatting and lint are clean; warnings fail the run. Never touches excluded paths. |
| `npm run format` | `biome check --write` on owned code. Rewrites only owned code. |
| `npm run check:boot` | Build, then the Playwright `boot` project: site root, `/saltline/` sub-path, and a broken-script test that must fail. |
| `npm run check:visual` | Build, then the Playwright `visual` project: all four screenshot scenes match their references within tolerance. |
| `npm run check:replay` | Build, then the Playwright `replay` project: both gameplay replays match their recorded expectations. |
| `npm run check` | `vite build && npm run lint && vitest run && playwright test` (all five projects). **The handoff gate**: the one command to run before handing off any change. The bug checks run inside it, through lint. |
| `npm run test:refresh` | Build, then the visual and replay projects with reference/expectation update. The **only** way screenshot references and replay expectations are created or changed. Stats are never refreshed by it. |
| `npm run bench` | Builds, then compares frame times of the capture and the build in a visible browser on your GPU. Owner-run. `npm run bench -- --baseline <dir>` compares against another built site (for example the pre-mission `dist/`) instead of the capture. |

The five Playwright projects (`boot`, `visual`, `replay`, `stats`, `weapons`) share one
configuration: headless Chromium on the local GPU (ANGLE over EGL), 1280×720,
device pixel ratio 1, Google Fonts blocked. `PLAYWRIGHT_GPU=0` switches to
software WebGL (SwiftShader) for a host without a usable GPU; there every
project except `visual` still passes, because the screenshot references are
GPU-recorded. A normal run never updates
snapshots.

The game is a set of ES modules: `index.html` loads the entry
`./src/game/saltline.js` with `<script type="module">`, and the entry imports
every game module in evaluation order. `vite build` bundles the entry, all of
its modules and three.js from `node_modules` into one `dist/assets/` script.
There is no copied game file and no build warning; only Vite's generic
large-chunk notice remains. `npm run dev` serves the same modules unbundled,
with three.js from `node_modules`.

## Verifying a change

Do these in order before handing off a change (project charter, SALT-001 to
SALT-003).

### 1. Automated check

```bash
npm run check
```

It must exit 0. It builds, lints with Biome (warnings fail), runs the Vitest
unit tests, and runs all five Playwright projects (boot, visual, replay,
stats, weapons).

The browser tests render on the local GPU and take about 70 seconds (about
200 on SwiftShader). They need ports 4173 and 4174, so stop any running
`npm run preview` first. The boot check blocks Google Fonts on purpose, to
prove the game boots without them. Playwright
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

Changing a weapon model, a hand pose or anything else in the viewmodel? Follow
[docs/visual-debugging.md](docs/visual-debugging.md) before asking for the
playtest: render the real game, measure against the reference, check every
animation frame at several screen sizes, and show the owner captures.

- **Look**: title screen, menus, HUD and fonts match the original. The
  original shows a "Version 8 · the one-shotted build" bar at the top; the new
  build does not. That is the only intended difference (spec FR-006, C-003).
- **Menus**: Settings and Controls panels open and close; the pause menu
  (`Esc` or `P`) offers Resume, Settings, Controls and Restart mission.
- **Controls**: every row of the controls table below works except Melee,
  including mouse capture and the mouse-look fallback. Melee (`F`, `V`, middle
  button, `RB`, `R3`) do nothing. The original behaves the same way, so
  this is expected and not caused by the restructure.
- **Weapons**: switch with `1`, `2`, `Q`, one mouse-wheel notch up or down, LB
  or SWAP; `1` with the rifle drawn does nothing. The pistol fires one shot per
  click, has its own 12 + 48 rounds, hits harder than the rifle and has its own
  sound. Switching mid-reload loses no rounds; emptying the rifle completely and
  then pulling the trigger draws the pistol; Restart refills both and draws the
  rifle; switching does nothing on the title screen or while paused. The touch
  SWAP button fits inside the screen's safe areas.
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

To compare against a specific build instead of the capture — for example the
pre-mission `dist/` — pass `--baseline`:

```bash
git worktree add ../saltline-base main          # the pre-mission build
npm --prefix ../saltline-base ci --ignore-scripts
npm --prefix ../saltline-base run build
npm run bench -- --baseline ../saltline-base/dist
git worktree remove ../saltline-base
```

The report then shows `baseline` and `build` rows (median and p99 frame time,
time to ready) with the deltas computed against the baseline, and names the
directory and the commit it was built from. Same validity rules and exit codes.

`--query <k=v[&k=v…]>` appends extra parameters to the benchmark URL
(`?bench=1&<query>`), so both pages run with the same variant. The weapon
switching variant draws the P-12 pistol and switches weapons every 2 seconds:

```bash
npm run bench -- --baseline ../saltline-base/dist --query benchswitch=1
```

Developer-only: it measures the switching path, not the shipped default. Pairs
must be plain `k=v`; a leading `?` or `&` is rejected.

## The safety net

Five kinds of check, each answering a different question. All five run under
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

### Stats (`tests/e2e/stats.spec.js`)

Does the build still render the same amount of work? One test: it opens the
in-game scene with the same fixed settings as the visual in-game scene (seed
4207, `q=test`, `dynres=0`, frame 45), reads `window.__G.render.stats()` and
requires **exact** equality of draw calls and triangles with
`tests/fixtures/render-stats.json`, recorded from the pre-swap build. Where
the benchmark measures frame time, this pins the workload itself: identical
draw calls (494) and triangles (2,902,527) are the SALT-003 evidence that the
three.js swap did not change what the renderer does. The fixture is written
only by an explicit `STATS_REFRESH=1` run (see
[Refreshing references and expectations](#refreshing-references-and-expectations));
`npm run test:refresh` never refreshes it.

### Weapons (`tests/e2e/weapons.spec.js`)

Do the weapon-switching rules hold in the real game? The `weapons` project (run
alone with `npx playwright test --project weapons`) drives the production build
through the frame driver and asserts on real state: `window.__G.weapon.arsenal`
(the drawn weapon, the draw progress and both weapons' counts) plus a log of
`weapon:fire`, `weapon:switch` and `weapon:reload` events and of the damage each
shot requests. Nothing is mocked and no reference file is written.

It covers the pistol (drawn with `2`, one shot on a held trigger, one shot per
spaced tap, the 6 shots/s cap, 34 damage against the rifle's 26, its own
reserve on reload); every switching input (`1`, `2`, `Q`, wheel up and down),
the no-op cases (`1` with the rifle out, paused, title screen), the SC-002 draw
limits (0.5 s pistol, 0.8 s rifle, in frames), no shot during a draw, reload
cancel with no rounds lost; per-weapon counts, the auto-switch and its three
negative cases, the restart refill, and 20 switches with the trigger held losing
no rounds apart from shots fired; and the touch SWAP button's placement and
tap at 1280×720 and 640×360. The last test records the pistol-drawn
`render.stats()` as evidence (SALT-003) without comparing it to the rifle
fixture.

Fire is `Enter`, the same as in the replays: synthetic mouse buttons do nothing
without pointer lock. Timing is counted in frames at a fixed `dt` of 1/60, never
in wall time. The driver's `input()` gained a `wheel` type for the wheel
bindings; the snapshot shape and the replay files are unchanged.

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

## The game source

The game lives in `src/game/` as **39 hand-maintained ES modules**: the entry
`src/game/saltline.js` plus 38 subsystem modules in ten area directories. The
modules were de-minified from the generated module of the readable-game-modules
mission; the entry is a header comment, its imports in evaluation order, then
the boot statements (the `window.__*` hooks and the boot call).

### How to edit the game

- Edit the modules by hand. The generator is **not** run to produce game
  source any more (see [The generator's role](#the-generators-role)).
- Keep to the allowed module forms: `import * as THREE from 'three';`,
  `import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';`
  named relative imports (imported name equals exported name, no `as`), and
  `export function` / `export var/let/const` / `export class`. No default
  exports, export lists, re-exports or dynamic imports — anything else the
  retired fidelity check flagged as a `module-form` finding.
- A top-level binding is written only in the module that declares it; a write
  to an imported binding is a `noImportAssign` lint error (a TypeError at run
  time).
- Import order **is** evaluation order: the modules are linked in source
  order, and reordering an import changes which module runs first. A wrong
  order shows up in the boot and replay checks; `npm run check` runs them.
- Behaviour changes are out of scope for a readability edit: they are defects,
  not something to refresh away — the safety net fails on them.

### The modules

Grouped by area; each module's first line comment says the same.

| Area | Module | Covers |
|---|---|---|
| core | `core/esbuild-helpers.js` | esbuild namespace helpers used by every subsystem |
| core | `core/game-core.js` | world settings, quality presets, event emitter, seeded random, maths helpers and mesh builders |
| core | `core/game.js` | mission flow tuning and the `createGame` state machine |
| render | `render/sky-and-post.js` | sky, soft-shadow patch and post-processing shaders |
| render | `render/create-render.js` | `createRender` and `showcaseRender` |
| render | `render/material-shaders.js` | material module namespace and the surface-shader GLSL text *(data file)* |
| render | `render/materials.js` | bake shaders, signage library, material library and `createMaterials` |
| render | `render/particle-systems.js` | fx module: atlases, particle shaders, quad batch and particle/tracer/debris/shell pools |
| render | `render/create-effects.js` | decal pool, fx helpers, `createEffects` and `showcaseEffects` |
| world | `world/physics.js` | nav-grid constants, `createPhysics` and `toVector3` |
| world | `world/level-build-kit.js` | level module: build kit, shed and yard prop-group builders |
| world | `world/harbour-level.js` | quay wall, container yard placement and `createHarbourLevel` |
| world | `world/backdrop-geometry.js` | backdrop module: geometry batch, weathered materials and blinking lamps |
| world | `world/crane-and-ships.js` | gantry crane, moored cargo ship and harbour boat |
| world | `world/harbour-skyline.js` | skyline, gulls, backdrop assembly and showcase |
| world | `world/ground.js` | terrain, ground mask/detail/markings, wet apron, sea and rain |
| props | `props/registry-and-builders.js` | prop registry, prop geometry helpers, `PropBuilder` and shipping containers |
| props | `props/quayside-props.js` | quayside prop builders and their registrations |
| props | `props/clutter-geometry.js` | clutter prop geometry toolkit |
| props | `props/yard-clutter.js` | yard clutter and loose cargo builders and registrations |
| props | `props/machinery.js` | forklift, generator, dumpster, toolbox cart and machinery registrations |
| actors | `actors/enemy-rigs.js` | enemies module: rig builder, skinned mesh, leg IK, gull and hound rigs |
| actors | `actors/gull-and-hound.js` | gull and hound tuning, vectors and creators |
| actors | `actors/create-enemies.js` | raycasts, enemy tuning, `createEnemies` and `showcaseEnemies` |
| player | `player/player.js` | player tuning, `createPlayer` and `createCombat` |
| weapons | `weapons/viewmodel-geometry.js` | weapon module: rifle viewmodel geometry helpers |
| weapons | `weapons/gloved-hands.js` | gloved-hand builders, markings atlas, reflex sight and muzzle flash |
| weapons | `weapons/weapon-viewmodel.js` | rifle surface shaders, weapon tuning, springs, `createWeaponViewmodel` and `showcaseWeapon`; `cancelReload` / `setFireBlocked` hooks used by the arsenal |
| weapons | `weapons/weapon-arsenal.js` | `game.weapon` facade: forwards to the drawn weapon, applies switches, draw pose, `weapon:switch` event, `benchswitch` bench variant |
| weapons | `weapons/weapon-switch-state.js` | pure weapon-switching rules (drawn weapon, draw timer, auto-switch); no three.js; unit-tested by `tests/unit/weapon-switch-state.test.js` |
| weapons | `weapons/pistol-viewmodel.js` | the P-12 pistol: semi-automatic fire, ammunition, reload, aim, own seeded RNG |
| weapons | `weapons/pistol-geometry.js` | procedural pistol model |
| ui | `ui/hud.js` | compass tape and prompt ring, `createHudElement` and `createHud` |
| ui | `ui/menus.js` | settings storage, saved settings, controls markup and `createMenuScreens` |
| audio | `audio/sound-generators.js` | audio synthesis DSL and sound-bank generators, including `pistolShotSound` (the pistol's shorter, brighter report) |
| audio | `audio/music.js` | music voices and loops, objective sounds and impulse responses |
| audio | `audio/audio-engine.js` | sound bank (incl. boot-generated `pistol_shot`), sample-rate presets, render pipeline, `createAudio` and `createAudioEngine`; `weapon:fire` routes to `pistol_shot` when the payload carries `weapon: 'pistol'`, otherwise the rifle path |
| input | `input/input.js` | keyboard, mouse-wheel, touch and gamepad action bindings, weapon-switch requests (`input.weaponRequests`), look sensitivity and `createInput` |

The module boundaries follow the original source-module boundaries recovered
from the bundle; `scripts/restructure/layout.json` is the committed record of
the split (each module's statement range and `covers` string).

### The generator's role

`scripts/derive-game-module.mjs` is kept as the **record of how the game
module was first derived** from the capture (`c27501f`): the captured game
script with the embedded three.js cut out, every reference to it renamed to
`THREE.*`, and `three` plus `mergeGeometries` imported from npm. It still
produces the fidelity check's **reference** (kept as the record):
`loadReference()` re-derives the generated module in memory from the capture
and pins it against `tests/fixtures/game-reference.json` by SHA-256, so a
changed capture or generator fails the reference-chain tests of
`tests/unit/game-fidelity.test.js` instead of silently re-basing it.
`node scripts/derive-game-module.mjs --check` still proves the derivation is
reproducible. It no longer produces game source.

`scripts/restructure/` is the record of the de-minification:
`rewrite-syntax.mjs` (the five listed rewrites), `rename-bindings.mjs`
(binding renames through a name map), `split-modules.mjs` (the module split,
driven by `layout.json`). Each script refuses rather than guesses, and runs
the fidelity check at the end. Name maps are kept in scratch space, not
committed.

### The fidelity check (retired)

The fidelity check (`node scripts/game-fidelity.mjs`) **proved** the game
source was **alpha-equivalent** to the pinned reference: same statements in the
same order, same functions, same literals, operators, property keys and
declaration kinds — apart from binding names, formatting, comments, module
layout and the five listed syntax rewrites (`!0`/`!1` → `true`/`false`,
`void 0` → `undefined`, sequence statements spliced, `a && b;` → `if (a)
{b}`, statement conditionals → `if`/`else`). `var`/`let`/`const`, `||`
statements, optional chaining and template structure had to match exactly and
were never rewritten.

A finding named its place in the game source:

```
src/game/player/player.js:212:9  literal  expected 0.85, got 0.8 (reference offset 401233)
```

The kinds were `literal`, `operator`, `property-key`, `declaration-kind`,
`node-type`, `order`, `missing`, `extra`, `binding-map`, `free-name`,
`cross-module-write`, `module-form`, `listed-form-left` and the two name
kinds (`unrenamed`, `kept-conventional`).

**Retirement note**: the weapon-switching mission retired the real-source
comparison by the owner's decision
DM-01M98MQ5YWTQBWHP2FG5VVMYYE (which supersedes the re-pin plan
DM-01M97Z4Y65683JHP7Z9ABQH305; the pause during the mission was
DM-01M97Z8SVBGXVST777S1NF1QFW, closing the SALT-008 exception). Why there is
no re-pin: once gameplay changes on purpose, a reference re-derived from the
source can only show that the source equals itself as of the last re-pin, and
the check would be paused during exactly the work it is meant to guard. Kept
as the record: `scripts/game-fidelity.mjs`, `scripts/derive-game-module.mjs`,
the reference fixture
(`tests/fixtures/game-reference.json`), the kept-names records and the
synthetic-source tests of `tests/unit/game-fidelity.test.js` and
`tests/unit/binding-names.test.js`. The binding-name gate stays, rewritten to
need no reference (see [Binding names](#binding-names)).

**Bug checks**: the check's genuine bug detectors did not need a reference,
and four Biome rules cover them for every linted file (`biome.json`,
`npm run lint`): `noImportAssign` (a write to an imported binding — a
TypeError at run time), `noUndeclaredVariables` (a ReferenceError),
`noUnresolvedImports` (an import of an export that does not exist) and
`noConstAssign` (a reassignment of a `const` — a TypeError).
`tests/unit/lint-rules.test.js` pins the four rules in the config and proves
each one catches its bug.

### Lint exceptions for the game source

Biome formats and lints the game source (`src/game/**` is in
`biome.json`'s `files.includes`), with an `overrides` entry that turns off
rules whose safe fixes would change the code the fidelity check compared. The
overrides exist because of that retired check; turning them back on — one rule
at a time, each with a recorded reason — is a planned follow-up mission.
One line per rule:

| Rule (group) | Why it is off for `src/game/**` |
|---|---|
| `useConst` (style) | its fix changes `let` to `const`, a declaration-kind finding (~2,700 sites) |
| `noAssignInExpressions` (suspicious) | assignments inside expressions are the original code; restructuring them is forbidden |
| `noCommaOperator` (complexity) | sequence expressions in argument position are kept as-is (~565 sites) |
| `useOptionalChain` (complexity) | its fix is unsafe: it changes truthiness |
| `useTemplate` (style) | its fix changes the AST (~119 sites are string + key lookups) |
| `useExponentiationOperator` (style) | its fix changes the AST (~66 sites) |
| `noUnusedFunctionParameters` (correctness) | unused parameters are kept; removing one changes `fn.length` |
| `noDoubleEquals` (suspicious) | 34 `typeof x == 'undefined'` comparisons; `===` changes semantics |
| `noUnusedVariables` (correctness) | unused bindings are kept on purpose and marked `// No effect today:` instead |
| `useMathMinMax` (complexity) | its fix changes the AST (ternary to `Math.min`/`Math.max`) |
| `noApproximativeNumericConstant` (suspicious) | the constants are the game's own geometry (e.g. 1.4142) |
| `useIterableCallbackReturn` (suspicious) | `forEach` callbacks that return values; kept as-is |
| `noUselessLoneBlockStatements` (complexity) | sole-body blocks were created by the listed rewrites; removing them changes the AST |
| `noExtraBooleanCast` (complexity) | the `!!x` coercions are the original code; the fix changes the AST |

No rule was ever added to the override without a recorded reason, and no rule
that reports nothing may be turned off.

**Informational notices.** The only diagnostics Biome reports on the game
source are 42 infos of `lint/complexity/noUselessRename`: shorthand
destructuring patterns like `{ damage: damage = 28 }` that the naming pass
left where the minifier had `{ damage: i = 28 }`. Infos do not fail
`npm run lint` (warnings are fatal, infos are not), so the gate is 0/0. But
`npm run format` (`biome check --write`) applies their safe fixes and rewrites
those 42 sites to `{ damage = 28 }`. The rewrite was fidelity-neutral — the
retired check read `{k: k}` and `{k}` as the same property — but it touches game
source, so applying it is its own recorded cleanup, not something to fold into
an unrelated change.

### Binding names

Every binding has a descriptive `lowerCamelCase` name (classes
`UpperCamelCase`). The exceptions, enforced by
`tests/unit/binding-names.test.js`, are:

- the conventional names in `tests/fixtures/conventional-names.json` (at most
  20 entries): `i`, `j`, `k`, `n`, `x`, `y`, `z`, `t`, `dt`, `id`, `a`, `b`,
  `uv`, `gl`;
- property names, string contents, shader text, URL setting names,
  `localStorage` keys, element ids/classes and the `window.__*` hooks never
  change — they are part of the game's contract with the browser.

The test fails any **declared** binding name of two characters or fewer in
`src/game/**` that is not on the list. Since the fidelity check's retirement
(WP09) the gate needs no reference, so the kept-names records
(`tests/fixtures/kept-names/<scope>.json`, with their reference offsets) play
no part in it — they stay as part of the retired checker's record, exercised
only by the file's synthetic tests. Adding to `conventional-names.json` is a
separate owner decision, not a way to make the test pass.

### The 2,000-line limit

No non-data file under `src/game/` exceeds 2,000 lines, with these recorded
exceptions:

- `render/material-shaders.js` (data file): the surface-shader GLSL text —
  28 `surfaceShaders` assignments plus the bake vertex/prelude/main shaders.
- Six files over the limit, waived by the owner on 2026-12-07
  (decision `DM-01M97NM1PC1DR6WJQYPT7X11B0`, verbatim: "Waive NFR-007 and
  record a followup"): `world/crane-and-ships.js`, `props/quayside-props.js`,
  `render/create-effects.js`, `world/level-build-kit.js`,
  `audio/sound-generators.js`, `props/yard-clutter.js`. They grew past the
  limit through renames plus formatter reflow, not new code. Recorded
  followup: re-split them along content boundaries, or raise the limit, in a
  later mission. The weapon-switching mission then added the pistol shot sound
  generator to `audio/sound-generators.js` (2,169 lines as of 2026-12-07); the
  same waiver covers it and the followup stands.

## Where things are

From any row of the [controls table](#controls) to the module that
implements it (verified against the code):

| Action or feature | Module(s) |
|---|---|
| Move | `input/input.js` (bindings); movement physics in `player/player.js` (`createPlayer`) |
| Look | `input/input.js` (mouse capture, sensitivity, edge-turn fallback, keys); applied to the camera in `player/player.js` |
| Fire | `input/input.js` (bindings); firing, ammo and shot timing in the drawn weapon's module — `weapons/weapon-viewmodel.js` (rifle) or `weapons/pistol-viewmodel.js` (pistol) — applied through the `game.weapon` facade in `weapons/weapon-arsenal.js`; hits, damage and kill stats in `player/player.js` (`createCombat.playerShot`, shared by both) |
| Aim | `input/input.js` (bindings); aim smoothing and FOV blend in `player/player.js` |
| Reload | `input/input.js` (`R`); magazine and reserve handling in the drawn weapon's module (`weapons/weapon-viewmodel.js`, `weapons/pistol-viewmodel.js`) |
| Switch weapon | `input/input.js` (`1`/`2`/`Q` keys, mouse-wheel notches, gamepad LB, touch SWAP → `input.weaponRequests`); applied in `weapons/weapon-arsenal.js` with the pure rules in `weapons/weapon-switch-state.js` |
| Pistol (P-12) | `weapons/pistol-viewmodel.js` (fire, ammunition, reload, aim); `weapons/pistol-geometry.js` (model); shot sound in `audio/sound-generators.js` (`pistolShotSound`) and `audio/audio-engine.js` (the boot-generated `pistol_shot`, routed from `weapon:fire` when the payload says `weapon: 'pistol'`) |
| Cut relay | `input/input.js` (hold-`E`/USE/Y binding); relay proximity, cut progress and mission flow in `core/game.js` |
| Jump, Sprint, Crouch | `input/input.js` (bindings); movement response in `player/player.js` |
| Melee (`F`, `V`, middle button, `RB`, `R3`) | `input/input.js` only, marked `// No effect today:` above each binding — nothing reads them, by design |
| Pause | `input/input.js` (bindings); pause handling in `core/game.js`; the menu screens in `ui/menus.js` |
| Enemy spawning | `actors/create-enemies.js` (spawn tokens, pacing, tuning); rigs in `actors/enemy-rigs.js` and `actors/gull-and-hound.js` |
| Pause menu and Settings/Controls panels | `ui/menus.js` (`createMenuScreens`) |
| Settings persistence | `ui/menus.js` (`loadSavedSettings` / `saveSettings`, `localStorage`) |

## Refreshing references and expectations

References and expectations change **only** through an explicit refresh run:

```bash
npm run test:refresh                   # screenshots and replays (never stats)
git diff tests/replays tests/visual   # review before committing
```

`test:refresh` refreshes screenshots and replays together. When only one of
them should change, use the per-project commands listed below.

State this plainly when you use it:

- A **normal** run never writes references or expectations. It compares and
  fails.
- **Inspect before you commit.** For each failing scene or value, record what
  differs, where and how much (pixel count or value delta), and your
  assessment of the cause. After a refresh, **read the diff**: a changed
  reference is a behaviour change you are accepting, and the commit message
  should say so.
- **Owner sign-off.** The owner looks at the images or values and approves in
  their own words; the approval is recorded verbatim. Without it there is no
  refresh.
- **A refresh is its own commit**, separate from any code change, with a
  message starting `test(refresh): ` naming the owner's sign-off. A commit
  that changes how the game is built or supplied never contains a refresh.
- **Screenshots and replays are never refreshed together.**
  `npm run test:refresh` refreshes both at once, so when only one should
  change, run it per project instead:
  `npx playwright test --project visual --update-snapshots` for screenshots,
  `REPLAY_REFRESH=1 npx playwright test --project replay` for replays, and
  `STATS_REFRESH=1 STATS_BUILD=pre-swap|post-swap npx playwright test --project stats`
  for the render-stats fixture.
- **Never refresh to make a change pass without inspection.** The movement
  replay in particular is never refreshed to make a change pass: if it fails,
  that is a defect — stop and report it.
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
npm run check              # the full gate: build, lint, unit tests, all five projects
```

or a shorter comparison run:

```bash
npm run check:visual       # screenshots only
npm run check:replay       # replays only
npm run check:boot         # boot rules only
```

Each of those rebuilds `dist/` first.

Measured wall time from a clean build (`rm -rf dist test-results
playwright-report`), 3 Playwright workers, on the Kitty Conductor host during
the readable-game-modules mission run (2026-12-07); the mission's baseline at
WP01 was 1 m 25 s for `npm run check`:

| Command | Measured | Budget |
|---|---|---|
| `npm run check` | 105.0 s | < 3 min (NFR-005) |
| `npm run check:boot` | 35.2 s | < 60 s (NFR-005) |
| `npx playwright test --project visual` | 39.5–45.9 s per run | — |
| `npx playwright test --project replay` | 21.3–22.8 s per run | — |
| `npx playwright test --project stats` | 21.6 s | — |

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
| Switch weapon | `1` rifle, `2` pistol; `Q` or one mouse-wheel notch switches | SWAP | LB |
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

One mouse-wheel notch switches weapons, with or without mouse capture.

Melee does nothing in this build, and it did nothing in the original either.
The game's Controls panel lists `F` as Melee, and `src/game/input/input.js`
binds `F`, `V`, the middle button, `RB` and `R3` to it, but nothing acts on
that input: each binding carries a `// No effect today:` marker in the code
(kept by decision; removal is a later decision).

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

The game modules also read developer-only settings for inspecting parts of
the scene (`show`, `cam`, `exposure`, `dt`, `noweapon`, `dynres`, and others).
Every read site carries a `// Developer-only URL setting:` comment saying what
the setting does; search `src/game/` for that phrase to find them all, and
read the marker before relying on a setting.

## Project layout

```
index.html                   page shell: fonts, stylesheet, #app markup, game entry script tag
src/styles/ui.css            game stylesheet, byte-identical to the capture
src/game/saltline.js         the game entry: header, imports in evaluation order, boot code
src/game/<area>/             the 38 subsystem modules in core/, render/, world/, props/,
                             actors/, player/, weapons/, ui/, audio/ and input/
                             (the list: The modules)
biome.json                   Biome config: allowlist of owned code (src/game/** included),
                             formatter, lint overrides for the game source
tests/unit/fidelity.test.js  SHA-256 of ui.css (source and dist) against the capture, page-shell checks
tests/unit/derive-game-module.test.js  the generator's record: derivation reproducible, fail-closed
tests/unit/game-fidelity.test.js       the retired fidelity check's record: reference chain, normaliser and
                                       synthetic-source tests (SC-006, FR-007, FR-015)
tests/unit/lint-rules.test.js          the lint bug-check rules: config pin plus one probe per rule
tests/unit/binding-names.test.js       the binding-name gate: conventional names, kept-names records
tests/unit/build-output.test.js        dist checks: one three.js copy, size budget, exact pin
tests/unit/compare.test.js   unit tests for the replay comparison rules
tests/unit/bench-compare.test.js       benchmark harness unit tests, including --baseline
tests/unit/game-helpers.test.js        pure game-helper tests: seeded RNG pinned to seed 4207,
                                       maths helpers, angle wrap
tests/unit/weapon-switch-state.test.js the pure weapon-switching rules (drawn weapon, draw timer, auto-switch)
tests/unit/pistol-shot-sound.test.js   the pistol shot sound generator
tests/unit/restructure-rename.test.js  rename-bindings.mjs tests
tests/unit/restructure-rewrite.test.js rewrite-syntax.mjs tests
tests/unit/restructure-split.test.js   split-modules.mjs tests
tests/e2e/boot-check.js      checkBoot(): the boot-check rules
tests/e2e/boot.spec.js       boot tests: site root, /saltline/ sub-path, broken script
tests/e2e/visual.spec.js     screenshot scenes: title, in-game, pause, settings
tests/e2e/replay.spec.js     gameplay replays: movement (exact), firing (tolerance)
tests/e2e/stats.spec.js      render stats: exact draw calls and triangles vs the pre-swap fixture
tests/e2e/weapons.spec.js    weapon switching: pistol, switching, ammunition, touch SWAP, stats evidence
tests/e2e/support/driver.js      Node-side helpers the specs use: openGame, step, input (keys, mouse,
                               wheel), play, snapshot, errors
tests/e2e/support/frame-driver.js  page-side deterministic frame stepper
tests/e2e/support/compare.js      pure comparison rules for replay snapshots
tests/replays/movement.json      recorded movement replay and expectation
tests/replays/firing.json        recorded firing replay and expectation
tests/visual/__screenshots__/    the four screenshot references (PNG)
tests/fixtures/capture-hashes.json     recorded hashes and sizes from c27501f
tests/fixtures/game-reference.json     the fidelity check's pinned reference hash
tests/fixtures/render-stats.json       pre-swap draw calls and triangles
tests/fixtures/conventional-names.json the conventional short-name list (at most 20)
tests/fixtures/fidelity-gates.json     the fidelity check's gates (listed forms, name enforcement)
tests/fixtures/kept-names/           kept minified names with their recorded roles
scripts/extract-capture.mjs  extracts the stylesheet, script or full page from c27501f
scripts/derive-game-module.mjs derives the fidelity check's reference module from the capture (the record)
scripts/game-fidelity.mjs     the retired fidelity check, kept as the record
scripts/restructure/          the de-minification record: rewrite-syntax.mjs, rename-bindings.mjs,
                              split-modules.mjs and layout.json
scripts/bench-compare.mjs    the benchmark comparison behind npm run bench, including --baseline
vite.config.js               relative base (works from any sub-path), CSS not minified
vitest.config.js             unit tests only
playwright.config.js         five projects, headless Chromium on the GPU (PLAYWRIGHT_GPU=0: SwiftShader), preview servers on 4173/4174
.kittify/, kitty-specs/      Spec Kitty governance and mission records
```

The game modules are hand-maintained; see [The game
source](#the-game-source).

The built site is static and has no backend. Built with `base: './'`, `dist/`
works from the site root or any sub-path. Its game files total 1,410,140 bytes
(page 896, stylesheet 30,777, bundled script 1,378,467): the bundle is 13,518
bytes smaller than the 1,391,985-byte captured game script.
`tests/unit/build-output.test.js` enforces the 1,531,183-byte budget (the
captured script plus 10%, NFR-004).

## Dependencies

One runtime dependency and four development dependencies, all pinned to exact
versions:

| Package | Version | Why |
|---|---|---|
| `three` | 0.180.0 | The game's 3D library, bundled into the build; the only runtime dependency. The exact pin is a decision (SALT-005): upgrading is a separate mission. |
| `vite` | 8.3.8 | Dev server, production build and preview server. |
| `vitest` | 5.1.2 | Runs the fidelity tests and the comparison unit tests. |
| `@playwright/test` | 1.65.1 | Drives Chromium for the boot check, screenshot scenes, replays and the benchmark. |
| `@biomejs/biome` | 2.6.9 | Formats and lints the owned code, the game source included (`npm run lint` / `npm run format`). |

Install with `npm ci --ignore-scripts` so no package install scripts run.
Before adding or upgrading a dependency, state the reason and check its
supply chain (charter SALT-006); prefer none.

Biome only sees an allowlist of owned code (`src/game/**`, `tests/e2e/**`,
`tests/unit/**`, `scripts/**`, `package.json`, `playwright.config.js`,
`vite.config.js`, `vitest.config.js`), so the stylesheet, the page shell and
the recorded references are out of its reach by construction. The game source
is formatted and linted like the rest, under the recorded override entry
([Lint exceptions for the game source](#lint-exceptions-for-the-game-source)).
`npm run lint` reports 0 warnings and 0 errors; the only diagnostics left in
the game source are 42 informational `noUselessRename` notices, which
`npm run format` would apply — see the note there.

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

## Decisions

### three.js from npm (2026-12)

The game no longer carries an embedded copy of three.js. `three@0.180.0`
comes from npm, and the game script was first derived from the capture as a
single generated module with the embedded library removed and every reference
renamed to `THREE.*`. This was the first step towards readable, maintainable
game code; the readable-game-modules mission below completed it. It was
verified by comparison of the embedded library against npm three r180 (export
set and literals), by the behaviour safety net — unchanged screenshots, the
exact movement replay, the firing replay within tolerance and identical draw
calls and triangles — and gated on the owner's benchmark and playtest. The
full record is in `kitty-specs/three-from-npm-01M937BE/`.

### Readable game modules (2026-12)

The game is now hand-maintained ES modules under `src/game/`, de-minified from
the generated module of the previous mission. Only binding names, formatting,
comments, module layout and five listed syntax rewrites changed; no behaviour
changed. The change was proven by the fidelity check over all of the game code
(every statement, function and binding compared against the pinned reference;
the check is since retired — see [The fidelity check
(retired)](#the-fidelity-check-retired)) and by the unchanged safety net — unchanged
screenshots, the exact movement replay, the firing replay within tolerance and
identical draw calls and triangles. Code with no effect (the Melee bindings,
`Q`, unused functions and values) was kept and marked `// No effect today:`;
removing any of it is a later decision. Its gates are the owner's benchmark
against the pre-mission build and the owner's final playtest (FR-012, FR-013,
SALT-002, SALT-003); their results are recorded in the mission's WP19 log.
Decisions on record:
DM-01M9614ENT7NJSPK6GQTC96D29, DM-01M961XNJYZNW627KVGSAQZ0KC,
DM-01M961YTJ7TJ050C6307VR302Z, DM-01M962042V7HZAPGG8ZDDPMCHS,
DM-01M962X7TA3MW8QXNJJQJY18Z6 and DM-01M9630Q3ASKJKFQFJ466Q8HAF. The full
record is in `kitty-specs/readable-game-modules-01M9613X/`.

### Weapon switching (2026-12)

The rifle now has a backup: the P-12 pistol. Owner decisions on record: the
pistol is a semi-automatic backup sidearm — 12 + 48 rounds, 34 damage (tunable
between 32 and 36 after playtest, and it must stay above the rifle's 26), at
most 6 shots per second; switching inputs are `1` (rifle), `2` (pistol), `Q`,
one mouse-wheel notch, gamepad LB and the touch SWAP button; draw times are
0.45 s (pistol) and 0.75 s (rifle), one frame of margin under the 0.5 s / 0.8 s
spec limits; the rifle auto-switches to the pistol only when it is fully empty
and the trigger is pulled; `Q` is repurposed from the no-effect binding it was
kept as by the readable-game-modules mission (that decision only, the Melee
binding stays as it was). The switching rules live in a pure, unit-tested
module (`weapons/weapon-switch-state.js`) behind the `game.weapon` arsenal
facade (`weapons/weapon-arsenal.js`). The fidelity check's real-source
comparison was paused during the mission (DM-01M97Z8SVBGXVST777S1NF1QFW) and
retired by its last WP instead of re-pinned (DM-01M98MQ5YWTQBWHP2FG5VVMYYE,
superseding DM-01M97Z4Y65683JHP7Z9ABQH305). Evidence: the WP Activity Logs in
`kitty-specs/weapon-switching-01M97YPA/`, the `weapons` Playwright project and
the mission review.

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

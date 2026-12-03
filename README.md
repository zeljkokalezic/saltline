# Saltline

Saltline is a first-person WebGL game built on three.js r180, set in a
container port. In the game's words: "The port's security net has gone feral.
Cut its three uplinks. Reach the boat." Every surface, machine and sound is
generated in the browser; the game downloads no assets. It runs in any browser
with WebGL2.

This repository is a small Vite project around the original game. The game
script is the captured bundle, served unchanged; the page shell and stylesheet
are separate files so changes to them show up as small diffs.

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

In a new shell, run `nvm use` in the repo root before any `npm` command.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server. Open the printed URL to play. |
| `npm run build` | Builds the static site into `dist/`. |
| `npm run preview` | Serves `dist/` locally. Run `npm run build` first. |
| `npm test` | Runs the fidelity tests: the stylesheet and game script must match the capture byte for byte. |
| `npm run check:boot` | Builds, then runs the headless boot check (site root, `/saltline/` sub-path, and a broken-script test that must fail). |
| `npm run check` | Build + `npm test` + boot check. The gate before handing off any change. |
| `npm run bench` | Builds, then compares frame times of the capture and the build in a visible browser on your GPU. Owner-run. |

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

It must exit 0. The boot check uses software WebGL (SwiftShader) and takes
about 80–90 seconds; it needs ports 4173 and 4174, so stop any running
`npm run preview` first. It blocks Google Fonts on purpose, to prove the game
boots without them.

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
tests/unit/fidelity.test.js  SHA-256 of ui.css and saltline.js (source and dist) against the capture
tests/e2e/boot-check.js      checkBoot(): the boot-check rules
tests/e2e/boot.spec.js       boot tests: site root, /saltline/ sub-path, broken script
tests/fixtures/capture-hashes.json  recorded hashes and sizes from c27501f
scripts/extract-capture.mjs  extracts the stylesheet, script or full page from c27501f
scripts/bench-compare.mjs    the benchmark comparison behind npm run bench
vite.config.js               relative base (works from any sub-path), CSS not minified
vitest.config.js             unit tests only
playwright.config.js         headless Chromium with SwiftShader, preview servers on 4173/4174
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

No runtime dependencies. Three development dependencies, pinned to exact
versions:

| Package | Version | Why |
|---|---|---|
| `vite` | 8.3.8 | Dev server, production build and preview server. |
| `vitest` | 5.1.2 | Runs the fidelity tests. |
| `@playwright/test` | 1.65.1 | Drives Chromium for the boot check and the benchmark. |

Install with `npm ci --ignore-scripts` so no package install scripts run.
Before adding or upgrading a dependency, state the reason and check its
supply chain (charter SALT-006); prefer none.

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

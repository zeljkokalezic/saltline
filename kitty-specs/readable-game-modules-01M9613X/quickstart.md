# Quickstart: Readable game modules

Run every `npm` command from the repo root after `nvm use`.

## Set up

```bash
nvm use
npm ci --ignore-scripts
npx playwright install chromium     # once, for the checks and the bench
```

## The gates every step must pass

```bash
npm run check:fidelity     # game source == reference apart from names, formatting, module layout, listed rewrites
npm run check              # build, lint, unit tests (fidelity included), boot, visual, replay, stats
git diff --stat <mission base> -- tests/visual tests/replays tests/fixtures/render-stats.json   # must print nothing
```

`<mission base>` is the last commit before the first WP lands. Its product files are identical to `main`.

A fidelity finding names the place, for example
`src/game/player/movement.js:212:9  literal  expected 0.85, got 0.8 (reference offset 401233)`.
Fix the code; never change the reference fixture.

## Doing a transformation step

```bash
# listed syntax rewrites (IC-05)
node scripts/restructure/rewrite-syntax.mjs src/game/saltline.js

# renames: write a name map (see contracts/restructure-scripts.md), then
node scripts/restructure/rename-bindings.mjs --map <scratch>/names.json

# split (IC-07)
node scripts/restructure/split-modules.mjs --layout scripts/restructure/layout.json
```

Each script refuses rather than guesses, and runs the fidelity check at the end. Keep name maps in
scratch space; they are not committed.

## Owner benchmark (FR-012)

On your machine, with a real GPU and nothing heavy running:

```bash
git worktree add ../saltline-base main          # the pre-mission build
npm --prefix ../saltline-base ci --ignore-scripts
npm --prefix ../saltline-base run build
npm run bench -- --baseline ../saltline-base/dist
git worktree remove ../saltline-base
```

Record the following:

- the verdict (PASS / FAIL / INVALID);
- the median and p99 frame times for both builds;
- the time to ready.

Compare the p99 with the three-from-npm note: p99 about 7% higher on the swapped build, within run noise.

## Owner playtest (FR-013, SALT-002)

Compare against the pre-mission game (the `../saltline-base` build above via `npm --prefix ../saltline-base
run preview`, or `git show c27501f:index.html > /tmp/saltline-original.html`).

1. `npm run build && npm run preview`, then open the printed URL.
2. **Look**: the title screen, menus, HUD and fonts are unchanged.
3. **Menus**: Settings and Controls open and close. The pause menu (`Esc`/`P`) offers Resume, Settings,
   Controls and Restart mission.
4. **Keyboard and mouse**: every row of the README controls table behaves as before. Check mouse capture
   and the mouse-look fallback. Melee (`F`, `V`, middle button) and `Q` still do nothing.
5. **Gamepad** (standard mapping): move, look, fire (RT), aim (LT), reload (X), cut (Y), jump (A),
   crouch (B), sprint (L3), pause (Start).
6. **Touch**: use a phone or device emulation. The touch controls appear inside the safe areas; check
   move, look, FIRE, AIM, RLD, USE, JUMP and II.
7. **Settings**: change the quality, sensitivity, invert Y, volume and FOV, then reload. The values
   persist.
8. **A full round**: cut all three relays, reach the boat and see the debrief. Die once and use Retry.
9. **Offline**: load the page once, go offline and reload. The game boots with fallback fonts.

Report "no difference" or list what differs. A waiver must state its reason. The agent records only what
you report.

## Final evidence (IC-12)

```bash
for i in 1 2 3 4 5 6 7 8 9 10; do npx playwright test --project visual || break; done
for i in 1 2 3 4 5 6 7 8 9 10; do npx playwright test --project replay || break; done
```

Run these after `npm run build`. Record 10 out of 10 passes for each (NFR-001, NFR-002), the
`npm run check` wall time (under 3 minutes) and the boot check time (under 60 seconds).

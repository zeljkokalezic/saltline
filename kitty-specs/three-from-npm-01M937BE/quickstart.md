# Quickstart: three.js from npm

## 0. Install (once, and after any lockfile change)

```bash
npm ci            # installs the locked tools and, after the swap, three@0.180.0
```

## 1. Baseline (before any product change, on `main` at 6cc35fd)

```bash
git worktree add --detach ../saltline-baseline 6cc35fd   # detached: keeps main free for the final fast-forward
cd ../saltline-baseline && npm ci && npm run check      # must exit 0; record the summary and time
cd - && git worktree remove ../saltline-baseline        # remove it when done
```

Then record the render-stats baseline from this pre-swap build (contracts/build-output.md) and commit the fixture on
the lane, before the swap.

## 2. Regenerate the game module (after the generator exists)

```bash
node scripts/derive-game-module.mjs               # writes src/game/saltline.js from c27501f
node scripts/derive-game-module.mjs --check       # exit 0 = committed file matches
```

Never edit `src/game/saltline.js` by hand. Change the generator and regenerate.

## 3. Full check (the handoff gate, SALT-001)

```bash
npm run check     # build, lint (fails on warnings), unit tests, boot, visual, replay, stats
```

It must exit 0 **without** any refresh. If something fails, follow `contracts/refresh-protocol.md`: stop, inspect,
and ask the owner.

Stability evidence (NFR-001/NFR-002):

```bash
npm run build
for i in $(seq 10); do npx playwright test --project visual --project replay || break; done
```

## 4. Benchmark (owner, on the owner's GPU)

```bash
npm run bench     # capture (pre-swap game) vs build (swapped); verdict must be PASS
```

Paste the report into the WP Activity Log.

## 5. Playtest (owner, SALT-002)

```bash
npm run build && npx vite preview --port 4173
```

Open http://localhost:4173/ in a desktop browser and compare with the live `main` build, or with the capture via
`npm run bench -- --keep` and its kept page.

Controls are as in README "Controls".

1. Title screen → Deploy. The look, fonts, HUD and loc-card are unchanged.
2. Keyboard and mouse: click the view to capture the mouse, look around, walk, sprint, crouch and jump, then
   fire, aim and reload. Hold `E` at a relay to cut it. Pause with `Esc` or `P`; open Settings; change
   quality, sensitivity, FOV and volume, and invert Y. Reload the page: the settings are kept.
3. Mouse fallback: if the browser refuses to capture the mouse, the game says so. Move the mouse to look, and
   click to fire.
4. Touch (phone, or devtools device mode): the left thumb moves, dragging the right side looks, and FIRE, AIM,
   RLD, USE, JUMP and II work.
5. Gamepad (if available): the sticks, RT/LT, A/B/X/Y, L3 and Start.
6. Play until a debrief screen appears (win or lose). Redeploy works.
7. Offline: block fonts.googleapis.com. The game still runs with fallback fonts.

Report "no difference" or describe what differs. The report, or an explicit waiver with its reason, is recorded
in the WP.

## 6. Dev server

```bash
npm run dev       # the game boots from src/game/saltline.js with three from node_modules
```

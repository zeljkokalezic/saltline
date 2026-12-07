---
affected_files: []
cycle_number: 5
mission_slug: weapon-switching-01M97YPA
reproduction_command:
reviewed_at: '2026-12-07T19:44:31Z'
reviewer_agent: claude
wp_id: WP04
---

**Replan (cycle 5, from the cycle-4 review)**: WP04 is rejected narrowly. The review confirmed the two big wins — the frame's void is closed with no see-through anywhere in the silhouette, and the hands are proportionate — and found one new defect the fix introduced plus the residue of the blocker it was meant to clear. All three fixes below are specified by measurement, not by tuning.

**Item 1 (defect, introduced by cycle 4) - the frame web block buries the trigger.** `src/game/weapons/pistol-geometry.js:178-189`. The block spans model x ±0.0105, y -0.030..+0.009, z -0.030..+0.020. The trigger (`pistol-geometry.js:254`) is a 5 x 19 x 5 mm box at (0, -0.015, -0.017) tilted 0.22 rad, occupying x ±0.0025, y -0.0249..-0.0051, z -0.0215..-0.0125 — entirely inside the block. The trigger is invisible from every direction, and the guard's designed opening (z -8..-50 mm) is reduced to z -49.8..-30.2 mm.

The cycle-4 brief said explicitly: "Keep the opening inside the guard - that hole is correct." The commit message claims the block keeps the guard's inner opening; it keeps a smaller one and removes the part that was in it.

**Fix:** stop the block's front edge at or before the guard's rear wall. The hole starts at forward 0.008, so the edge 0.03 becomes about 0.006. That still overlaps the guard's rear wall, the grip's front strap at y -0.03 and the beavertail, so the void stays closed.

**Proof required:** re-run the occupancy-grid test over the frame. It must still find exactly one interior see-through region, the guard's opening, and the trigger must be outside the frame mesh and visible.

**Item 2 (residue of the blocker) - the hands are the right size but still do not enclose the grip.** `src/game/weapons/pistol-viewmodel.js:135-146` and `:196-215`. Measured with the game's own `buildGlovedHand` at the exact orientations and offsets the module uses: **0 of 292 sampled grip vertices lie inside either hand**. Median distance from a grip vertex to the firing hand's surface is 12.3 mm and to the support hand's 11.7 mm; only 65 of 292 (22%) are within 2 mm; a quarter are more than 12 mm away. On a grip 30 mm wide that is not a hand around a grip. At hip the grip's upper half is bare and the glove sits below and behind it, and the firing hand's index finger lies across the frame's side rather than curled onto the trigger.

**The first thing to look at:** the weapon-space nudge `(-0.012, 0, 0.02)` at `pistol-viewmodel.js:141` is the one hand-space offset in the cycle-4 diff that is **not** multiplied by `pistolHandScale`. Every other offset is. It is therefore 1.8x larger relative to the fist than when it was tuned at full hand size.

**Proof required:** a grip-enclosure test — the count of grip vertices inside each hand must be non-zero, and the median distance must be small against a 30 mm grip — plus a native-exposure capture at hip where the grip is visibly inside a fist and the index finger reads as on the trigger.

**Warning, learned the hard way:** the cycle-4 reviewer's first ray-triangle helper dropped the Möller–Trumbore determinant divide, which made every occlusion tally wrong and had to be re-run. If you write a ray/triangle test, check the determinant divide before you trust a single number from it.

**Item 3 (cost) - the checkering ribs cost 864 of the 1196 added triangles for a feature about 2 px tall on screen.** `src/game/weapons/pistol-geometry.js:314-328`. Eight beveled boxes at 108 triangles each. Plain `BoxGeometry` is 12 triangles, so the same silhouette costs 96. Use plain boxes, or drop the ribs; do not leave them beveled.

**Verified - do not rework.** The frame's void fix (the occupancy test proves one interior region, the guard's opening, and nothing else); the hand scale itself (whole-hand groups are now 84-88% of the weapon's 0.2545 m length, down from 156-157%); the hammer's geometry (its top is at y ≈ 0.033, below the slide's 0.034, and at aim it projects 19 px below the notch with sky visible through it); the aim logic and the sight picture, which is centred to within a pixel; draw, HUD and counts; fire rules, ammunition, reload, cancel, block, dispose and arsenal wiring; the per-frame update; the sprint pose. The gate is green: build, biome, 311 vitest, 32 Playwright with no firing-replay flake.

**Out of scope - these are owner decisions, not implementer work.** Do not try to fix them:
- The ADS framing. At aim the grip projects to y 812 and the hand origins to y 890 and y 955 against a 720 px viewport, so neither fist is on screen. That follows from `pistolSightHoldPose`, which the cycle-3 review certified and the cycle-4 brief put out of bounds. The rifle's ADS shows no hands at all, so the current framing is consistent with the game.
- The hammer's tonal separation. It cannot be fixed with a vertex-colour token: `pistolSlideJitter = 5` drives the slide's vertex colour across 0.90 to 6.93, and 1307 of the slide's 2748 vertices (48%) are already above the accent's 5.5 base, so the accent sits inside the slide's own wear-speckle band. `pistolSmallPartColor` would be worse; on phosphate it renders near-black.

**Known gap, do not chase it:** no unit test imports `pistol-geometry.js` and the e2e specs assert behaviour, not shape, so the pistol's geometry has zero automated coverage and the review is the only gate on the model. That is why a buried trigger reached a fourth cycle. Raising coverage is a separate piece of work, not part of this cycle.

**Proof standard, unchanged:** every claim carries an unbrightened, unmagnified 1280x720 capture at native exposure. Diagnostic colours are for finding geometry, never for the evidence.

**Renderer:** the probes in `/mnt/data/experiments/saltline/probe-tmp/` now launch Chromium on the local GPU with `['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist']`, which reaches ANGLE (NVIDIA Corporation, Quadro K2200/PCIe/SSE2). Print the unmasked renderer string at the top of a run to confirm. GPU frames are not pixel-identical to the SwiftShader references in `tests/visual/__screenshots__/`; that does not matter for this cycle, because nothing here compares against those references. Do not refresh them.

**Gate:** `npm run check` from the lane worktree, on the default SwiftShader path. Kill any leftover server on port 4173 first — the config uses `--strictPort` with `reuseExistingServer: false`. Known flake: the firing replay can miss its `player.health` tolerance once in the full 3-worker run; rerun that spec alone, then the suite, before calling it a regression.

**Next:** re-claim WP04. The owner playtests again before this WP can pass SALT-002; record no pass or waiver.
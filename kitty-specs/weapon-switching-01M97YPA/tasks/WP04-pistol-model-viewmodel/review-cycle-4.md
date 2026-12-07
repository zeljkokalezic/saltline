---
affected_files: []
cycle_number: 4
mission_slug: weapon-switching-01M97YPA
reproduction_command:
reviewed_at: '2026-12-07T18:41:21Z'
reviewer_agent: claude
wp_id: WP04
---

**Replan (cycle 4)**: WP04 is rejected. The cycle-3 review returned REJECT with the gate green, no regressions and the aim view fixed, but it measured a blocker that explains every owner fault across three cycles. The owner independently found a fourth fault in the same review pass. This cycle fixes the causes, not the symptoms.

**Scope note, read first.** The owner scoped cycle 3 (DM-01M98SYBJ07F70CWH9BKXBNEVJ) to "add the rear detail and fix the placement, and no further ... do not redesign the silhouette, the proportions or the hold poses". Item 1 below is a proportion change, so it crosses that line. The orchestrator widened the scope because the owner's standing goal for this feature is "the model and hand placements are 90% right with no major defects", and the review measured that the hands are the single cause. The owner has not yet confirmed the widening; if they withdraw it, item 1 must come back to them as a decision rather than being implemented.

**Item 1 (blocker) - the hands are about 2.5x too large for the weapon.** Measured in model metres:

| | hand bounding box | weapon length | hand / weapon |
| --- | --- | --- | --- |
| rifle PAC-9 | 0.43-0.60 m | 0.883 m | 49-67% |
| pistol P-12 | 0.41-0.44 m | 0.261 m | 157-167% |

Each pistol hand is larger than the entire weapon. `buildGlovedHand` is the rifle's builder at the rifle's scale, and the rifle's hands only work because the rifle is 3.4x longer. Cycle 2 shortened the sleeves from 0.30 to 0.22 and re-aimed the forearms, but never scaled the hands. This is why the grip is invisible, why the two fists merge into one mass, and why the support hand leaves the frame while aiming.

Ray-cast visible fraction at hip: frame 40% (support hand 32%, firing hand 19%), magazine 0%, grip panels 22-25%.

**Fix:** scale the firing and support hand groups, and the posed index-finger mesh which lives in the same space, to roughly 0.5-0.6 of their current size, and re-anchor the wrist offsets so the fists still sit on the grip afterwards. The reload track references the rest pose, so re-capture the reload too.

**Proof required:** at hip and at aim, at native exposure and unmagnified, the grip must be visibly inside a fist with at least one finger and the thumb readable against it, and both fists must be in frame while aiming.

**Item 2 (major, found by the owner) - the frame has a hole above the grip.** In a side view of the bare model the region above the grip and behind the trigger guard is empty: the background shows through where the frame's web and backstrap should be solid, the trigger guard hangs as an open ring that does not join the top of the grip, and the slide floats with a visible gap under its rear.

The cause is in `src/game/weapons/pistol-geometry.js`. `frame` merges five separate solids - dust cover, trigger guard, grip, beavertail, grip panels - into one mesh, and a merged mesh is not a solid: the pieces only read as one moulding if they overlap. The trigger guard is built as a ring with a hole cut through it and its rear does not bridge to the top of the grip.

**Fix:** make the frame read as one continuous moulding. Dust cover, trigger guard, the grip's front strap and the backstrap/tang must overlap into one mass, with no background visible between the trigger guard, the grip and the underside of the slide's rear. Keep the opening inside the guard - that hole is correct.

**Item 3 - the hammer has no tonal separation and sits in the sight line.** `pistol-geometry.js:243-245` gives the hammer `pistolSteelColor` on the phosphate material, the same value as the slide, so it reads as part of the slide rather than as a part. Its spur also reaches model y 0.0394, above the slide's top at 0.034 and above the rear sight walls' lower edge, so at aim it projects over the notch and the front post.

**Fix:** give the hammer an existing token - `pistolSmallPartColor`, or the rifle's `brightAccentColor [5.5, 5.5, 5.7]` from `viewmodel-geometry.js`, both C-001-legal - and cap its top at the slide's top or shift it back so its projection falls below the notch.

**Proof required:** a capture where the hammer is distinguishable from the slide at hip without brightening or magnifying the image, and an aim capture where the notch still shows sky between the walls.

**Item 4 - three parts the owner's reference shows and the model lacks.** These would read at the weapon's on-screen size (the slide is 223 x 88 px at hip):
- a slide stop / takedown lever on the side of the frame, above the trigger;
- a barrel bushing and guide-rod plug at the muzzle, instead of a bare cylinder;
- a texture break on the grip. The rifle's grip already has checkering, so the idiom exists in the game.

Do NOT add an ejection port or fine slide detail: at that size they are sub-pixel and would cost triangles for nothing.

**Item 5 - two nits the review found, fix if cheap.**
- `pistolSpec.sightY` is 0.0405, the rear sight wall top, not the notch/post height of 0.0372, so the sight picture sits about 6-11 px below the screen centre. The WP asks for the sights on the centre.
- The grip panels are 75-78% buried inside the fists in every pose, so their ~170 triangles buy almost nothing. Reconsider them once item 1 lands, since smaller hands may expose them.

**Verified sound - do not rework.** Aim logic (`input.ads` -> `adsE` -> the sight pose) and the aim view, which is clean and centred; both fists on the grip, the firing hand's held point within 1.5 mm of the grip's vertices and its index finger within 8.1 mm of the trigger; draw, HUD name and 12 / 48 counts; fire rules, ammunition, reload, cancel, block, dispose and arsenal wiring; the per-frame update; the sprint pose; the reload track, which the review captured end to end and which reads better than before.

**Proof standard for this cycle.** Bounding boxes are not evidence of readability, and "the scene is near-black" is the finding, not an excuse for not measuring it. Every claim must carry an unbrightened, unmagnified 1280x720 capture at native exposure. Diagnostic colours are for finding geometry, never for the evidence.

**How to look.** Clone `viewmodel-p12` onto the camera and recolour or hide the clone's parts to inspect them; the real materials sit at 0.0125-0.016 and hid the frame's void through three review cycles. Working probes are in `/mnt/data/experiments/saltline/probe-tmp/` (`colorcheck.mjs`, `inspect.mjs`) and in `/tmp/wp04r/`. Serve with `npx vite build` then `npx vite preview --port 4173 --strictPort`. **Kill any leftover preview server before running the gate**: `playwright.config.js` sets `reuseExistingServer: false` with `--strictPort`, so a server on 4173 fails `npm run check` before it starts.

**Gate:** `npm run check` from the lane worktree. Known flake: the firing replay can miss its `player.health` tolerance once in the full 3-worker Playwright run - rerun that spec alone, then the suite, before calling it a regression.

**Next:** re-claim WP04. The owner playtests again before this WP can pass SALT-002; record no pass or waiver.
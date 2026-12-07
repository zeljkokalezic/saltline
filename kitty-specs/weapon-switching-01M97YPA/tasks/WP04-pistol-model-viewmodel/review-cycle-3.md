---
affected_files: []
cycle_number: 3
mission_slug: weapon-switching-01M97YPA
reproduction_command:
reviewed_at: '2026-12-07T17:48:55Z'
reviewer_agent: claude
wp_id: WP04
---

**Replan (owner review of the cycle 2 fix, 2026-12-07)**: WP04 is rejected a second time. Cycle 2 fixed the occlusion - the weapon is now visible at hip and the sights are centred when aiming, and that progress stands. The owner then reviewed the corrected build and reported two further faults.

**Finding 1 - the rear of the weapon reads as incomplete.** The owner: "a part on the back is missing". This is literal, not a placement effect. `src/game/weapons/pistol-geometry.js` builds exactly five parts - slide, frame, sights, barrel, magazine - and nothing else. There is no hammer, no beavertail/backstrap and no grip panels anywhere in the geometry, so against an M1911-style reference the rear of the weapon is genuinely missing pieces. Verified by capturing the model with both hands hidden.

**Finding 2 - the support hand grips nothing.** The owner: "one hand is too forward". A tinted-hand capture (firing hand red, support hand blue) shows the blue fist sitting forward and below the grip, detached from the weapon, while the weapon floats above and between the two hands. Cycle 2 moved the support hand's rest pose from Z +0.15 to -0.015 and it overshot past the grip. Both hands must visibly wrap the grip.

**Scope, decided by the owner (DM-01M98SYBJ07F70CWH9BKXBNEVJ)**: add the rear detail and fix the placement in this cycle, and no further. A silhouette rework was explicitly declined - the current model shape stays.

**Rework:**
1. Add hammer, beavertail/backstrap and grip panels at the rear of the weapon, in `pistol-geometry.js`, using the existing part conventions: the same per-vertex `color` attribute (a part without it renders black), `pistolSmallPartColor` for the small steel parts, and the same phosphate/polymer/matte materials the other parts use. Keep the triangle cost in mind: the mission already carries a gloved-hand budget concern.
2. Put both hands back on the grip. The firing hand wraps the grip with the index finger on the trigger; the support hand cups it from the left. The support hand must not return to a position toward the camera - that was the cycle 1 fault.
3. Do not redesign the silhouette, the proportions or the hold poses beyond what these two findings require.

**Verified sound, do not rework:** the aim logic (`input.ads` -> `adsE` -> `pistolSightHoldPose`), the weapon's visibility when aiming, draw, HUD name and 12 / 48 counts, the per-frame update, and the reload and sprint poses, which were checked and read correctly after cycle 2.

**How to see what the owner sees.** Two techniques, both throwaway probes:
- Clone `viewmodel-p12` onto the camera, hide the clone's two hand groups, and pose the clone yourself. The weapon update never touches a clone, so it holds still. This shows the bare model from any angle.
- Clone it again and replace the hand meshes' materials with flat red (firing) and blue (support). This shows exactly where each hand sits relative to the weapon at true scale.
Drive real Chromium through the repo's frame driver: `npx vite build`, `npx vite preview --port 4173 --strictPort`, seed 4207, dt 1/60, one frame drawn before each capture. **Click the canvas once before pressing right mouse** - the first click is consumed by the capture-the-mouse gate and aim reads false otherwise.

**Gate:** `npm run check` from the lane worktree. It runs and passes there (verified at cycle 2: build, biome, 311 vitest, 32 Playwright, exit 0). Known flake: the firing replay can miss its `player.health` tolerance once in the full 3-worker run - rerun that spec alone, then the suite, before calling it a regression.

**Next:** re-claim WP04. The owner playtests again before this WP can pass SALT-002; record no pass or waiver.
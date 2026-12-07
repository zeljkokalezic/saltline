---
affected_files: []
cycle_number: 2
mission_slug: weapon-switching-01M97YPA
reproduction_command:
reviewed_at: '2026-12-07T17:12:33Z'
reviewer_agent: claude
wp_id: WP04
---

**Replan (owner playtest, 2026-12-07)**: WP04 is rejected on the owner playtest gate. The pistol draws, fires and aims correctly, but its viewmodel is unreadable: the owner reported that it is not aligned with the hands and that aiming obstructs the view with the model apparently absent. Both faults reproduce on the lane build (lane-a at 3f42bb2) and are measured, not estimated.

**Finding 1 - the hands sit between the camera and the weapon.** Camera-space depth through the 54 degree view camera, 1280x720:

| pose | part | depth from lens | on-screen box |
| --- | --- | --- | --- |
| hip | slide and frame | 0.440 m | 152 x 92 px |
| hip | firing hand | 0.319 m | 13223 x 10563 px |
| hip | support hand | 0.277 m | 2013 x 3913 px |
| aim | slide and frame | 0.260 m | 83 x 85 px |
| aim | firing hand | 0.133 m | 959 x 1248 px |
| aim | support hand | 0.110 m | 1628 x 1259 px |

At 0.110 m the whole visible window is 0.112 m wide and the support hand measures 0.446 m across, so the slide is completely occluded. The model is not missing; it is buried inside the hands.

**Cause - placement, not scale.** Both hands come from `buildGlovedHand`, the rifle's own builder, at the rifle's own size: the rifle's hands measure 0.488 m across hand and sleeve and its frames read correctly. What differs is depth. `pistol-viewmodel.js:189` places the support hand 0.15 m toward the camera from the weapon root, `:129-132` offsets the firing hand's wrist the same way, and both hands carry a 0.3 m sleeve (`sleeve: 0.3` at `:123` and `:174`) that runs toward the lens. On an 0.177 m weapon the sleeve is longer than the weapon.

**Verified sound, do not rework:** aim logic (`input.ads` reaches the module, `adsE` ramps over 0.15 s, fov narrows to 52.9 deg, the root lands exactly on `pistolSightHoldPose`); the pistol's own geometry (0.177 x 0.031 x 0.065 m); draw, HUD name and 12 / 48 counts; the per-frame update (idle sway moves the root every frame).

**Rework:**
1. Move both hand groups so no part of a hand or sleeve sits between the lens and the weapon.
2. Reconsider the 0.3 m sleeve on both hands.
3. Re-check `pistolSightHoldPose` against the corrected hands: sights centred, weapon visible against the sky, on-screen size comparable to the rifle's.
4. Prove it by capture, not by eye in the editor: the slide's on-screen box unoccluded in both poses, and nothing within roughly 0.20 m of the lens.

**Reproduction note for the next playtest:** the first click on the canvas is consumed by the capture-the-mouse gate, so a right mouse press as the very first input never reaches the game and aim reads false. Click once, then aim.

**Next:** re-claim WP04 and replan the viewmodel placement. FR-002, FR-011 and FR-019 stay unverified until the owner re-playtests the corrected build.
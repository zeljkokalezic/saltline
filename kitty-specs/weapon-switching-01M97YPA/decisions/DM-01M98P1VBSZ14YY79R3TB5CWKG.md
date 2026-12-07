# Decision Moment `01M98P1VBSZ14YY79R3TB5CWKG`

- **Mission:** `weapon-switching-01M97YPA`
- **Origin flow:** `plan`
- **Slot key:** `accept.owner-gate.playtest-game-feel`
- **Input key:** `accept_owner_playtest_game_feel`
- **Status:** `resolved`
- **Created:** `2026-12-07T16:40:36.473632+00:00`
- **Resolved:** `2026-12-07T17:12:17.674174+00:00`
- **Resolved by:** `owner playtest 2026-12-07`
- **Opened by:** `claude`
- **Other answer:** `false`

## Question

Accept is blocked on SALT-002. The owner playtests for the four game-feel WPs are OPEN: WP03 (the rifle feels exactly as before: fire, aim, reload, sprint, HUD), WP04 (the pistol model in the gloved hands is a C-001 styling change to judge, plus single shots, 34 hit strength, reload, aim, switching back), WP05 (the pistol shot sounds different from the rifle's and fits the game, FR-019) and WP06 (all seven switch inputs work: 1, 2, Q, wheel up, wheel down, LB on a gamepad, the touch SWAP button, SC-001). Steps: npm run dev, then play from the feat/weapon-switching checkout. FR-002, FR-011 and FR-019 can only be verified by this playtest. What is the result?

## Options

- Playtested: all four WPs are fine (add any notes)
- Playtested: problems found (describe them; the affected WP goes back for rework)
- Waive the playtest for some or all of these WPs (give the reason for each)
- Other

## Final answer

Playtested: problems found. The owner playtested the pistol on the lane build (lane-a at 3f42bb2) and reported two visual faults, both reproduced and measured with Playwright on a real Chromium: (1) the pistol is not properly aligned with the hands - a gloved forearm and glove fill the lower right of the frame at hip and the weapon is a sliver; (2) aiming obstructs the view and the model reads as absent - both hands sit between the camera and the weapon. Measured in camera space through the 54 degree view camera: at hip the support hand is 0.277 m from the lens against the weapon's 0.440 m (screen 2013x3913 px for a 0.464x0.212x0.159 m part); aiming pulls the root to 0.260 m and the hands to 0.133 m and 0.110 m, where the whole visible window is 0.112 m wide and the hand is 0.446 m across, so the 83x85 px slide is fully occluded. Cause is placement, not scale: buildGlovedHand is the rifle's builder at the rifle's size (rifle hands 0.488 m across and read correctly), but pistol-viewmodel.js:189 puts the support hand 0.15 m toward the camera, :129-132 offsets the firing hand the same way, and both carry a 0.3 m sleeve (:123, :174) running toward the lens. Aim logic itself verified sound: input.ads reaches the module, adsE ramps over 0.15 s, fov narrows to 52.9 deg and the root lands on the sight pose. WP04 goes back for rework; FR-002, FR-011 and FR-019 stay unverified until the owner re-playtests the corrected build.

## Rationale

_(none)_

## Change log

- `2026-12-07T16:40:36.473632+00:00` — opened
- `2026-12-07T17:12:17.674174+00:00` — resolved (final_answer="Playtested: problems found. The owner playtested the pistol on the lane build (lane-a at 3f42bb2) and reported two visual faults, both reproduced and measured with Playwright on a real Chromium: (1) the pistol is not properly aligned with the hands - a gloved forearm and glove fill the lower right of the frame at hip and the weapon is a sliver; (2) aiming obstructs the view and the model reads as absent - both hands sit between the camera and the weapon. Measured in camera space through the 54 degree view camera: at hip the support hand is 0.277 m from the lens against the weapon's 0.440 m (screen 2013x3913 px for a 0.464x0.212x0.159 m part); aiming pulls the root to 0.260 m and the hands to 0.133 m and 0.110 m, where the whole visible window is 0.112 m wide and the hand is 0.446 m across, so the 83x85 px slide is fully occluded. Cause is placement, not scale: buildGlovedHand is the rifle's builder at the rifle's size (rifle hands 0.488 m across and read correctly), but pistol-viewmodel.js:189 puts the support hand 0.15 m toward the camera, :129-132 offsets the firing hand the same way, and both carry a 0.3 m sleeve (:123, :174) running toward the lens. Aim logic itself verified sound: input.ads reaches the module, adsE ramps over 0.15 s, fov narrows to 52.9 deg and the root lands on the sight pose. WP04 goes back for rework; FR-002, FR-011 and FR-019 stay unverified until the owner re-playtests the corrected build.")

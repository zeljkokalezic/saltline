---
affected_files: []
cycle_number: 7
mission_slug: weapon-switching-01M97YPA
reproduction_command:
reviewed_at: '2026-12-07T20:36:42Z'
reviewer_agent: user
wp_id: WP04
---

**Replan (owner playtest, after the cycle-5 approval)**: WP04 is rejected by the owner's playtest (SALT-002). The owner's words, verbatim:

> the pistol is not pointed straight in idle and still not matching the shape of reference [reference image] it does not have to be that detailed but the shape has to match

The reference is a long-slide service pistol shown side on: a long, flat slide; a dust cover running most of the slide's length; a squared trigger guard; a grip sitting directly under the slide's rear with a shallow rake and a beavertail barely past the slide; a magazine floorplate flush with the grip's bottom.

**Item 1 - idle is not pointed straight.** `src/game/weapons/pistol-viewmodel.js` `pistolHipHoldPose.r[1]` is 0.62 rad: the muzzle is canted 35° across the screen at idle. The rifle's hip yaw is 0.085 rad (`weapon-viewmodel.js` `hipHoldPose`).

**Item 2 - the silhouette does not match the reference.** Measured side on (`pistol-geometry.js`): the grip rakes back about 25° and its rear sits 62 mm behind the slide's rear face, so the frame reads as an L with a missing middle; the reference's grip rakes about 12° and its rear is within 7 mm of the slide's. The dust cover stops short and the guard is a rounded ring rather than the reference's squared guard.

**Fix:** trace the frame from the reference's proportions onto the existing slide (keep the slide's length and top, so the sight picture and the muzzle do not move), as one outline with the guard opening as a hole; then move the grip anchor, the magazine and the hands with the grip.

**Proof required:** side-on and in-hand captures against the reference; hip and aim at native exposure; reload; the gate.

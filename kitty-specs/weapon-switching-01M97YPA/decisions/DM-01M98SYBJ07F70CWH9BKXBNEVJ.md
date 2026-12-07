# Decision Moment `01M98SYBJ07F70CWH9BKXBNEVJ`

- **Mission:** `weapon-switching-01M97YPA`
- **Origin flow:** `plan`
- **Slot key:** `rework.wp04-cycle-3-scope`
- **Input key:** `rework_wp04_cycle3_scope`
- **Status:** `resolved`
- **Created:** `2026-12-07T17:48:36.288766+00:00`
- **Resolved:** `2026-12-07T17:48:40.309441+00:00`
- **Resolved by:** `owner review 2026-12-07`
- **Opened by:** `claude`
- **Other answer:** `false`

## Question

WP04 cycle 3: the owner re-reviewed the corrected pistol and reported two further faults: the rear of the weapon reads as missing parts, and one hand sits too far forward. The bare model is built from five parts only (slide, frame, sights, barrel, magazine) - no hammer, beavertail/backstrap or grip panels exist in the geometry. How far should this cycle go?

## Options

- Add the rear detail (hammer, backstrap, grip panels) - new geometry in pistol-geometry.js
- It is hidden behind a hand - placement only
- Both: add the rear detail and fix the hand placement

## Final answer

Add the rear detail (hammer, backstrap, grip panels) as new geometry, and fix the hand placement in the same cycle - but placement and rear detail only. The owner explicitly declined a silhouette rework: the current model shape stays, so this is not the 'placement plus silhouette' option. The owner's second fault is that one hand sits too far forward; the tinted-hand capture shows the support hand's fist forward and below the grip, gripping nothing, after cycle 2 moved its rest pose from Z +0.15 to -0.015.

## Rationale

The owner is the playtest gate and reviewed the corrected build on 2026-12-07. Adding rear geometry is required because the model never builds a hammer, backstrap or grip panels, so the rear reads as incomplete against an M1911-style reference; a full silhouette rework was declined to keep the cycle bounded.

## Change log

- `2026-12-07T17:48:36.288766+00:00` — opened
- `2026-12-07T17:48:40.309441+00:00` — resolved (final_answer="Add the rear detail (hammer, backstrap, grip panels) as new geometry, and fix the hand placement in the same cycle - but placement and rear detail only. The owner explicitly declined a silhouette rework: the current model shape stays, so this is not the 'placement plus silhouette' option. The owner's second fault is that one hand sits too far forward; the tinted-hand capture shows the support hand's fist forward and below the grip, gripping nothing, after cycle 2 moved its rest pose from Z +0.15 to -0.015.")

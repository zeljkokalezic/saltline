---
affected_files: []
cycle_number: 1
mission_slug: weapon-switching-01M97YPA
reproduction_command: spec-kitty agent tasks move-task WP07 --to approved --mission weapon-switching-01M97YPA
reviewed_at: '2026-12-07T14:52:42Z'
reviewer_agent: user
wp_id: WP07
---

Approved by user: Review passed: tests/e2e/weapons.spec.js adds 22 real-game cases covering T032-T036 (pistol FR-003..006, switching FR-009/010/013/014/015 with SC-002 limits of 30/48 frames, ammo/backup FR-007/016/017 and SC-003, touch SWAP FR-012 at 1280x720 and 640x360, pistol-drawn stats). driver.js diff is only the wheel branch and its JSDoc; snapshot() is unchanged. Reviewer-run npm run check is green: build, lint (infos only), vitest 302 passed/19 skipped, playwright 32/32 in 3.4m, weapons 22/22. Stats line reproduced: calls=489 tris=2872895. The WP07 commit does not touch src, package files, tests/replays, tests/visual, tests/fixtures, frame-driver.js or kitty-specs. Checklist: dead code PASS (the wheel input is used by the spec, no production code added); synthetic fixture PASS (asserts on window.__G state, mutation sanity recorded); silent empty return PASS (stepUntilReady/holdFireUntilMagazine return -1 and the caller asserts on it); FR coverage PASS; frozen surface PASS; locked decision PASS (no mocks); shared-file ownership PASS (README.md is shared by the sequential lane-a WPs; WP07 edits only the project counts, the new Weapons subsection and the file map); production fragility N/A. Owner playtest/waiver remains OPEN (SALT-002). Follow-ups, not blocking: (a) .loc-card at opacity 0 still hit-tests over the Deploy/Restart buttons, so the specs dispatch click on the button instead; this predates the mission (ui.css is unchanged from main) and real pointer clicks may be intercepted, so the owner should check it. (b) The README file-map lines go slightly beyond the 'touch nothing else' instruction but keep the map accurate.

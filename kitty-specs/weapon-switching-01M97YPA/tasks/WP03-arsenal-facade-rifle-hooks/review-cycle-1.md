---
affected_files: []
cycle_number: 1
mission_slug: weapon-switching-01M97YPA
reproduction_command: spec-kitty agent tasks move-task WP03 --to approved --mission weapon-switching-01M97YPA
reviewed_at: '2026-12-07T13:33:22Z'
reviewer_agent: user
wp_id: WP03
---

Approved by user: Review passed: arsenal facade matches contracts/arsenal-api.md; rifle diff limited to cancelReload, setFireBlocked plus the rifleFireBlocked reads in fireHeld/isAiming, weapon:'rifle' event keys and export keywords; saltline.js changes one import and one loader line at the same positions. Reviewer reran npm run check in the lane worktree, unrefreshed: build ok, biome 0 warnings (42 pre-existing infos outside WP03 files), Vitest 293 passed / 19 skipped, Playwright 10/10 (boot 3, visual 4/4, movement replay exact, firing replay within tolerance, stats equal to fixture). git diff over tests/replays, tests/visual, render-stats.json, package.json and package-lock.json is empty. Checklist: dead code PASS (createWeaponArsenal is called from saltline.js; the exported helpers are for WP04 as the WP asks); synthetic fixture N/A (no new tests; NFR-003 proven by the unchanged safety net, switching tests are WP07's job); silent empty return PASS (cancelReload returns false and is documented; the debug reloadT guard has a comment); FR coverage PASS for this WP's scope through the replay/visual/stats gate, with switch behaviour deferred to WP07 per the test strategy; frozen surface PASS; locked decision PASS (no game.rng in the arsenal, rifle created first); shared files PASS (README, saltline.js and weapon-viewmodel.js are shared with later lane-a WPs on the same lane, so edits are sequential); production fragility PASS (no new throw). Owner playtest SALT-002 is still OPEN: an unattended run with no owner present, so the owner must test commit 1028f23 before merge. Follow-ups, not blocking: (1) benchswitch reads game.params.bench, so a hash-only bench run does not start the variant; (2) the combined request buffer can grow beyond 16 only if input ever queues more than 8 requests; (3) the arsenal select() returns true even when the pistol is absent, because it is a queued no-op.

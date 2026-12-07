---
affected_files: []
cycle_number: 1
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-07T02:15:25Z'
reviewer_agent: user
wp_id: WP11
---

# WP11 review, cycle 1: changes requested

Reviewed the lane branch at `ddab09d` (worktree `readable-game-modules-01M9613X-lane-a`) on 2026-12-07.

## What is fine

- The five committed files (backdrop-geometry 153, physics 206, harbour-level 180, harbour-skyline 338,
  ground 407) have good, descriptive names. A sample from physics (`collisionBoxes`, `navGridDirty`,
  `blockedCells`, `firstCorner`/`secondCorner`, `options`) shows only identifier changes and formatter reflow.
- The `bshow` developer-only URL-setting marker is in place (3ff6d94).

## Blocking issues

**Issue 1: two of the seven world files have no committed renames.**
`git log kitty/mission-readable-game-modules-01M9613X..HEAD -- src/game/world/crane-and-ships.js src/game/world/level-build-kit.js`
shows no WP11 commit. These are the two largest files (3485 and 1787 lines). Your own activity-log entry says they
were still with parallel agents. The work exists only as uncommitted changes in the shared lane worktree, and
another agent's commit can sweep those up or lose them. The committed state fails the success criterion, the
`--unrenamed src/game/world/` → nothing check in the DoD.
Fix: finish both files and commit each one by name as `refactor(game): name world/<file> locals (<n>)`.

**Issue 2: level-build-kit.js is not finished, even in the working tree.**
`node scripts/game-fidelity.mjs --max-findings 100000 --unrenamed src/game/world/` on the working tree
(crane-and-ships is clean there) still lists **266 unrenamed and 54 kept-conventional** bindings, all in
`src/game/world/level-build-kit.js`. Most of them are in `buildHarbourShed` (around L771–L1536, including the inner
function `F` at L816) and in the helpers from L1542 to the end of the file: `addYardPropGroup`, `addBoxPart`,
`addCylinderPart`, `addYawedCollider`, `buildMeshCage`, `buildMeshBin`, `buildTimberAndPoleStack`,
`buildWheelChock`, `buildLaneSignPost`, `buildSteelSheetStack`, `layGroundCable` and `buildHazardPedestalBox`.
Their parameters are still `(i, e, t, n, s, …)`.
Fix: name them all. Rename the kept-conventional `i`/`t`/`n`/`a`/`x`/`y`/`b`/`k` hits as well, unless the short
name is idiomatic for that use. Record any you keep in `tests/fixtures/kept-names/world.json` (Issue 3).

**Issue 3: `tests/fixtures/kept-names/world.json` does not exist.**
This file is in `create_intent`. If you keep any kept-conventional name, create the file as
`{ "accepted": [ … ] }` with ref, name and role for each, and stage it by name.

**Issue 4: T055 is incomplete.**
- No `--unused src/game/world/` markers are recorded for crane-and-ships.js or level-build-kit.js. Run
  `--unused src/game/world/` after Issues 1–2 and mark each hit in those files with the DM-01M961YTJ7TJ050C6307VR302Z
  "No effect today" form, or the WP05 biome-ignore form.
- The full gates for the finished WP have not been shown: `npm run check:fidelity`, `npm run lint` (0/0),
  `npm run check`, and an empty no-refresh diff
  (`git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json`).
  Run them after the last commit and record the results in the activity log.

## Not blocking

- Owner playtest: the blanket SALT-002 waiver (activity log, 2026-12-06T17:21:36Z) covers WP11. Record a pointer to it.
- Shared-lane coordination: WP12–WP16 share this worktree. Commit each world file by name as soon as it is green,
  so other agents' commits don't pick up the uncommitted world files.

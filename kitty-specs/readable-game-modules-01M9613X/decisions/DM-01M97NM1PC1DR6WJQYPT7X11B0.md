# Decision Moment `01M97NM1PC1DR6WJQYPT7X11B0`

- **Mission:** `readable-game-modules-01M9613X`
- **Origin flow:** `plan`
- **Slot key:** `wp16-nfr-007-oversize-files`
- **Input key:** `wp16-nfr-007-oversize-files`
- **Status:** `resolved`
- **Created:** `2026-12-07T07:13:49.772692+00:00`
- **Resolved:** `2026-12-07T07:15:34.258879+00:00`
- **Resolved by:** `owner`
- **Opened by:** `cli`
- **Other answer:** `true`

## Question

WP16 is parked blocked: six src/game files exceed the NFR-007 2,000-line limit after the rename WPs (crane-and-ships 3485, quayside-props 2594, create-effects 2155, level-build-kit 2116, sound-generators 2113, yard-clutter 2004). How should the mission resolve this?

## Options

- Re-split the six files into smaller modules (new layout WP, fidelity-gated)
- Waive or amend NFR-007 for these six files and list them in the README with reasons
- Other (reply with your decision)

## Final answer

Waive NFR-007 and record a followup

## Rationale

Owner typed on the Kitty Conductor dashboard 2026-12-07: "Waive NFR-007 and record a followup". Scope: the six src/game files over 2,000 lines that the WP09-WP15 renames plus formatter reflow produced (world/crane-and-ships.js 3485, props/quayside-props.js 2594, render/create-effects.js 2155, world/level-build-kit.js 2116, audio/sound-generators.js 2113, props/yard-clutter.js 2004). Reason: the files grew from descriptive naming and biome reflow, not from added complexity; re-splitting the layout at mission end was not chosen. Followup: revisit splitting these six files (or raising the limit) in a later mission, and document the waiver in the README alongside the data-file exemptions (WP19).

## Change log

- `2026-12-07T07:13:49.772692+00:00` — opened
- `2026-12-07T07:15:34.258879+00:00` — resolved (final_answer="Waive NFR-007 and record a followup")

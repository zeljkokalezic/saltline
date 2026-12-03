# Decision Moment `01M8YJZ4NMPB67FVNV55BJN3KW`

- **Mission:** `behaviour-safety-net-01M8YJY4`
- **Origin flow:** `specify`
- **Slot key:** `specify.replay.determinism`
- **Input key:** `replay_determinism`
- **Status:** `resolved`
- **Created:** `2026-12-03T18:34:17.652983+00:00`
- **Resolved:** `2026-12-03T19:02:53.474576+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Weapon effects use unseeded Math.random, so a replay with firing is not exactly repeatable. What should the gameplay replay compare?

## Options

- Movement-only replay compared exactly, plus a firing replay compared within tolerances (Recommended)
- Make firing deterministic by seeding Math.random in the test page only
- Movement and interaction only, no firing
- Other

## Final answer

Movement-only replay compared exactly, plus a firing replay compared within tolerances

## Rationale

_(none)_

## Change log

- `2026-12-03T18:34:17.652983+00:00` — opened
- `2026-12-03T19:02:53.474576+00:00` — resolved (final_answer="Movement-only replay compared exactly, plus a firing replay compared within tolerances")

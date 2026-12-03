# Decision Moment `01M8YNHNMXR0M9RQ7B915Y4HJ1`

- **Mission:** `behaviour-safety-net-01M8YJY4`
- **Origin flow:** `plan`
- **Slot key:** `plan.architecture.frame-driver`
- **Input key:** `frame_driver`
- **Status:** `resolved`
- **Created:** `2026-12-03T19:19:22.013972+00:00`
- **Resolved:** `2026-12-03T19:21:53.440664+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Should tests drive the game frame by frame themselves (capture the animation loop from the test page), with drawing off for replays and on only for screenshot frames?

## Options

- Yes: test-driven frames, drawing off for replays (Recommended)
- No: let the game run in real time with ?dt and wait
- Other

## Final answer

Test-driven frame stepping from frame 1 with fixed dt; drawing off for replays, on only for screenshot frames

## Rationale

_(none)_

## Change log

- `2026-12-03T19:19:22.013972+00:00` — opened
- `2026-12-03T19:21:53.440664+00:00` — resolved (final_answer="Test-driven frame stepping from frame 1 with fixed dt; drawing off for replays, on only for screenshot frames")

# Decision Moment `01M98P1Z9SA8ZBS77ND0FZZS7T`

- **Mission:** `weapon-switching-01M97YPA`
- **Origin flow:** `plan`
- **Slot key:** `accept.owner-gate.bench-nfr001`
- **Input key:** `accept_owner_bench_nfr001`
- **Status:** `resolved`
- **Created:** `2026-12-07T16:40:40.505729+00:00`
- **Resolved:** `2026-12-07T16:59:47.902898+00:00`
- **Opened by:** `claude`
- **Other answer:** `false`

## Question

Accept is blocked on the owner bench (SALT-003, NFR-001; WP04 left it OPEN because conductor hosts have no GPU). From the feat/weapon-switching checkout: git worktree add ../saltline-base main; npm --prefix ../saltline-base ci --ignore-scripts; npm --prefix ../saltline-base run build; npm run bench -- --baseline ../saltline-base/dist; npm run bench -- --baseline ../saltline-base/dist --query benchswitch=1; git worktree remove ../saltline-base. Pass rule: frame time within +5% of the baseline on both runs, time to ready within +10%, no errors on either page. Note: the pistol's triangle count (mostly the two gloved hands) is 44% of the rifle's, against a 25% target. With the rifle drawn, the render stats match the fixture. With the pistol drawn, there are 5 fewer draw calls and 29,632 fewer triangles than with the rifle. What is the result?

## Options

- Bench run: both runs pass (give the frame-time numbers)
- Bench run: fails (give the numbers; WP04 goes back for rework)
- Waive the bench (give the reason)
- Other

## Final answer

Bench run: PASS (owner-run, single run with --query benchswitch=1, which alternates rifle and pistol every 2 s; the rifle-only run was not done). GPU Quadro K2200 (ANGLE OpenGL ES 3.2), 1280x720, quality high, dpr 1, 3 runs per target, 35 s each. Baseline main 1dca89e vs build lane-a 3f42bb2: frame median 17.8 -> 17.5 ms (-1.7%), ready 3926 -> 4167 ms (+6.1%), p99 49.6 -> 54.6 ms, errors 0 on both. Verdict PASS (frame <= +5%, ready <= +10%).

## Rationale

_(none)_

## Change log

- `2026-12-07T16:40:40.505729+00:00` — opened
- `2026-12-07T16:59:47.902898+00:00` — resolved (final_answer="Bench run: PASS (owner-run, single run with --query benchswitch=1, which alternates rifle and pistol every 2 s; the rifle-only run was not done). GPU Quadro K2200 (ANGLE OpenGL ES 3.2), 1280x720, quality high, dpr 1, 3 runs per target, 35 s each. Baseline main 1dca89e vs build lane-a 3f42bb2: frame median 17.8 -> 17.5 ms (-1.7%), ready 3926 -> 4167 ms (+6.1%), p99 49.6 -> 54.6 ms, errors 0 on both. Verdict PASS (frame <= +5%, ready <= +10%).")

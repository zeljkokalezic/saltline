# Quickstart: Second weapon and weapon switching

## Run it

```bash
nvm use
npm ci --ignore-scripts      # no new dependencies in this mission
npm run dev                  # open the printed URL, deploy
```

## Try every switch input (owner playtest, SC-001)

| Device | Do | Expect |
|---|---|---|
| Keyboard | `2`, then `1` | pistol comes up fast (≤ 0.5 s), rifle a little slower (≤ 0.8 s); HUD label and ammo change |
| Keyboard | `1` with the rifle drawn | nothing happens |
| Keyboard | `Q` | the other weapon is drawn |
| Mouse | one wheel notch up, one down | each notch switches |
| Gamepad | LB | switches (standard-mapping pads only) |
| Touch | SWAP (above RLD, left of JUMP) | switches; does not overlap any other button |

Also check: pistol fires once per click (hold does nothing more), hits harder than the rifle, has its own
shot sound and its own 12 + 48 rounds; switching mid-reload loses nothing; emptying the rifle completely
then pulling the trigger draws the pistol; Restart mission refills both and draws the rifle; switching does
nothing on the title screen or while paused.

## Checks

```bash
npm run check          # handoff gate (SALT-001): build, lint, Vitest, Playwright (boot, visual, replay, stats, weapons)
npx vitest run tests/unit/weapon-switch-state.test.js
npx playwright test --project weapons
```

Until the last WP, `npm run check` shows the real-source fidelity tests as **skipped** with the reason
`identityEnforced=false (DM-01M97Z8SVBGXVST777S1NF1QFW)`. That is the approved exception, not a failure.
After the last WP (the fidelity retirement, DM-01M98MQ5YWTQBWHP2FG5VVMYYE) there are no fidelity skips.

## Owner-run performance check (SALT-003, NFR-001)

```bash
git worktree add ../saltline-base main
npm --prefix ../saltline-base ci --ignore-scripts
npm --prefix ../saltline-base run build
npm run bench -- --baseline ../saltline-base/dist     # rifle only
# plus the pistol-drawn/switching variant documented in the README by the WP that adds it
git worktree remove ../saltline-base
```

PASS = frame time within +5% of the baseline. Report draw calls and triangles before/after in the WP.

## Fidelity retirement (last WP only)

```bash
npm run lint                                      # four bug rules on; 0 errors, 0 warnings
npx vitest run tests/unit/lint-rules.test.js      # each rule catches its bug
npx vitest run tests/unit/game-fidelity.test.js tests/unit/binding-names.test.js   # 0 skipped
```

There is no re-pin and no `check:fidelity` script any more (DM-01M98MQ5YWTQBWHP2FG5VVMYYE).

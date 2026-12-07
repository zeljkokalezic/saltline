# Decision Moment `01M98MQ5YWTQBWHP2FG5VVMYYE`

- **Mission:** `weapon-switching-01M97YPA`
- **Origin flow:** `plan`
- **Slot key:** `plan.verification.fidelity-check-retirement-v2`
- **Input key:** `fidelity_check_retirement_v2`
- **Status:** `resolved`
- **Created:** `2026-12-07T16:17:18.300122+00:00`
- **Resolved:** `2026-12-07T16:17:26.792373+00:00`
- **Resolved by:** `user`
- **Opened by:** `user`
- **Other answer:** `false`

## Question

DM-01M97Z4Y65683JHP7Z9ABQH305 chose to re-pin the fidelity reference to the post-mission source in the last WP, so every later gameplay mission would also have to pause the check and re-pin it. After the re-pin the reference is derived from the source itself, so the comparison can only show that the source equals the source at the last re-pin, and it is paused during each mission, which is when it would matter. Its real bug checks (cross-module write, free name) need no reference. Replan WP09?

## Options

- Retire the real-source comparison in WP09: replace its bug checks with four Biome rules (noImportAssign, noUndeclaredVariables, noUnresolvedImports, noConstAssign), rewrite the binding-name gate so it needs no reference, and keep game-fidelity.mjs with its synthetic-source tests as the record
- Keep the re-pin as planned (DM-01M97Z4Y65683JHP7Z9ABQH305)
- Other

## Final answer

Retire the real-source comparison in WP09: replace its bug checks with four Biome rules (noImportAssign, noUndeclaredVariables, noUnresolvedImports, noConstAssign), rewrite the binding-name gate so it needs no reference, and keep game-fidelity.mjs with its synthetic-source tests as the record

## Rationale

Owner, in the planning session on 2026-12-07: 'if this needs to change every time we add something e.g. bomb what is the point' and 'we need to replan the wp09 to work as above'. The owner chose a reference-free rewrite of the binding-name gate. The failed WP09 agent's uncommitted re-pin work was discarded without saving, at the owner's request. Supersedes DM-01M97Z4Y65683JHP7Z9ABQH305.

## Change log

- `2026-12-07T16:17:18.300122+00:00` — opened
- `2026-12-07T16:17:26.792373+00:00` — resolved (final_answer="Retire the real-source comparison in WP09: replace its bug checks with four Biome rules (noImportAssign, noUndeclaredVariables, noUnresolvedImports, noConstAssign), rewrite the binding-name gate so it needs no reference, and keep game-fidelity.mjs with its synthetic-source tests as the record")

# Decision Moment `01M97Z8SVBGXVST777S1NF1QFW`

- **Mission:** `weapon-switching-01M97YPA`
- **Origin flow:** `plan`
- **Slot key:** `plan.verification.fidelity-interim-gate`
- **Input key:** `fidelity_interim_gate`
- **Status:** `resolved`
- **Created:** `2026-12-07T10:02:27.051258+00:00`
- **Resolved:** `2026-12-07T10:03:06.672648+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

With the re-pin in the last WP, the fidelity identity case and the binding-name gate fail in npm run check from the first gameplay WP until that last WP. npm run check must pass before every WP handoff (SALT-001, C-006), and skipping a gate needs your recorded approval (SALT-008). How should the WPs before the re-pin handle it?

## Options

- Approve a recorded exception (recommended): the first WP adds an identityEnforced gate to tests/fixtures/fidelity-gates.json (like namesEnforced) set false, so both tests show as skipped with the reason; the last WP re-pins and sets it back to true
- Re-pin in every gameplay WP instead, so npm run check stays fully green at each handoff (more re-pin churn)
- Approve the two tests simply failing at intermediate handoffs; reviewers accept only those two failures until the last WP
- Other

## Final answer

Approve a recorded exception: the first WP adds an identityEnforced gate to tests/fixtures/fidelity-gates.json (like namesEnforced) set false, so both tests show as skipped with the reason; the last WP re-pins and sets it back to true

## Rationale

_(none)_

## Change log

- `2026-12-07T10:02:27.051258+00:00` — opened
- `2026-12-07T10:03:06.672648+00:00` — resolved (final_answer="Approve a recorded exception: the first WP adds an identityEnforced gate to tests/fixtures/fidelity-gates.json (like namesEnforced) set false, so both tests show as skipped with the reason; the last WP re-pins and sets it back to true")

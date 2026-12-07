# Contract: fidelity check exception and re-pin

Owner decisions: DM-01M97Z4Y65683JHP7Z9ABQH305 (re-base at the end; **superseded** by
DM-01M98MQ5YWTQBWHP2FG5VVMYYE, retire instead), DM-01M97Z8SVBGXVST777S1NF1QFW (recorded exception until the
last WP). Details: research R1 (R2 superseded).

## Phase 1 — the exception (first WP, no gameplay change)

`tests/fixtures/fidelity-gates.json`:

```json
{ "listedFormsBlocking": true, "namesEnforced": true, "identityEnforced": false }
```

- `readGates()` returns the new key; a missing key means `true` (fail closed for any other branch).
- When `identityEnforced` is `false`, these tests are `it.skip` with the reason
  `paused until the weapon-switching re-pin: identityEnforced=false (DM-01M97Z8SVBGXVST777S1NF1QFW)`:
  the identity case, the consistent-rename case, the hand-rewrite cases and the mutation cases in
  `tests/unit/game-fidelity.test.js`, and the binding-name gate in `tests/unit/binding-names.test.js`.
- Every other test in those files keeps running.
- The WP that adds the key must show, in its handoff, `npm run check` green with exactly those skips, and
  that **with `identityEnforced` flipped to `true` on the unchanged source the five groups still pass**
  (the key alone changes nothing yet).
- Commit message and WP activity log record: "Gate exception (SALT-008): real-source fidelity tests paused
  until the re-pin, approved by the owner in DM-01M97Z8SVBGXVST777S1NF1QFW."

## Phase 2 — retirement (last WP)

Supersedes the re-pin that this contract first specified. Owner decision DM-01M98MQ5YWTQBWHP2FG5VVMYYE
(supersedes DM-01M97Z4Y65683JHP7Z9ABQH305). There is no re-pin script, no `joined-source` reference kind and no
kept-names re-keying.

**Why**: a reference re-derived from the source can only show that the source equals itself as of the last
re-pin, and every gameplay mission would have to pause it and re-pin it, which is exactly when it would matter.
The checker's real bug detectors (`cross-module-write`, `free-name`) need no reference, and Biome rules cover
them.

### Changes

1. `biome.json`, top-level `linter.rules` (all linted files): `correctness.noUndeclaredVariables`,
   `correctness.noUnresolvedImports`, `correctness.noConstAssign` and `suspicious.noImportAssign`, each `"error"`.
2. `tests/unit/lint-rules.test.js`: asserts the four rules are configured, and that each one reports on a
   synthetic probe in a temp project built from the project's own rule settings (and stays silent on a clean
   file).
3. `tests/unit/game-fidelity.test.js`: delete the identity, consistent-rename, hand-rewrite and mutation groups
   and the Phase 1 gating. Keep the capture reference-chain, normaliser and synthetic-source tests as the
   record.
4. `tests/unit/binding-names.test.js`: the binding-name gate runs over `src/game/**` without a reference. A
   declared binding of two characters or fewer must be on `tests/fixtures/conventional-names.json`. No skip
   branch.
5. `tests/fixtures/fidelity-gates.json`: `identityEnforced` removed. `package.json`: `check:fidelity` script
   removed (scripts only; C-002 holds).
6. Unchanged, as the record: `scripts/game-fidelity.mjs`, `scripts/derive-game-module.mjs`,
   `tests/fixtures/game-reference.json` and `tests/fixtures/kept-names/*`.

### Acceptance

- `npm run check` green with **0 skipped** in `game-fidelity.test.js` and `binding-names.test.js`. `npm run lint`
  0 errors / 0 warnings.
- `lint-rules.test.js`: each of the four rules reports on its own probe, and nothing reports on the clean probe.
- A throwaway write to an imported binding in a game module fails `npm run lint`, and a throwaway unlisted
  two-character binding fails the name gate. Both are reverted.
- No `identityEnforced` and no `check:fidelity` outside `kitty-specs/`.
- README: the fidelity section is in the past tense, with a retirement note citing DM-01M98MQ5YWTQBWHP2FG5VVMYYE
  and a "Bug checks" paragraph. The "Retirement rule" and "Exception in force" paragraphs are gone, and no
  "Re-pin rule" is added.
- Commit body: "Gate exception closed (SALT-008): real-source fidelity tests retired, identityEnforced removed
  (DM-01M98MQ5YWTQBWHP2FG5VVMYYE)."

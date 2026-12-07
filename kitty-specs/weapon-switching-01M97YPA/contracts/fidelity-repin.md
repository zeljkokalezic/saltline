# Contract: fidelity check exception and re-pin

Owner decisions: DM-01M97Z4Y65683JHP7Z9ABQH305 (re-base at the end), DM-01M97Z8SVBGXVST777S1NF1QFW
(recorded exception until then). Details: research R1, R2.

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

## Phase 2 — the re-pin (last WP)

### Command

```
node scripts/repin-reference.mjs --commit <sha> [--dry-run]
```

`<sha>`: the last commit on the mission branch that changes `src/game/**` (the re-pin commit itself
changes only scripts, fixtures, tests and README).

### Behaviour

1. Read every `src/game/**/*.js` at `<sha>` via `git show`. Link from `src/game/saltline.js` with the
   checker's evaluation-order linker.
2. Emit the joined reference: the two `three` imports, then one `(() => { … })();` with every statement
   in evaluation order, local `import` declarations dropped and `export` keywords stripped.
3. Refuse (exit 2, nothing written) on: a top-level name declared by two modules, an import that is not a
   local relative module or one of the two `three` imports, `export *`/`export default`/aliased
   imports, a parse error, or a kept-names record that cannot be re-keyed.
4. Write `tests/fixtures/game-reference.json`:
   ```json
   { "kind": "joined-source", "source_commit": "<sha>", "sha256": "…", "bytes": 0,
     "statements": 0, "functions": 0, "modules": 0 }
   ```
5. Re-key each `tests/fixtures/kept-names/*.json` record's `ref` to the new reference offset
   (old reference binding → source binding → new reference binding); names and roles unchanged.
6. Set `identityEnforced` back to `true`.

### Checker changes

- `loadReference()` dispatches on `kind`: `capture` (default when absent; today's derivation) or
  `joined-source` (re-run the join from git at `source_commit`, then verify the hash as today).
- Identity test: `functionsMatched` and the module count come from the fixture, not from `360` and
  `scripts/restructure/layout.json`.
- Name report for `joined-source`: `unrenamed` = "≤2 characters and not on the conventional list";
  `kept-conventional` unchanged.

### Acceptance

- `npm run check` green with **no** fidelity skips; `npm run check:fidelity` exits 0.
- All mutation cases fail the check at their mutation site against the new reference (the checker still
  catches changes).
- Running the command twice on the same `<sha>` produces byte-identical fixtures (idempotent).
- README: "Retirement rule" replaced by "Re-pin rule" naming the command and stating that every mission
  that changes gameplay on purpose re-pins in its last WP, with the exception pattern above in between.

---
affected_files: []
cycle_number: 1
mission_slug: readable-game-modules-01M9613X
reproduction_command:
reviewed_at: '2026-12-06T17:53:38Z'
reviewer_agent: user
wp_id: WP01
---

# WP01 review, cycle 1: changes requested (one small fix)

The implementation is correct and every gate is green. One required test does not check what T005 asks
for, so the WP goes back for a one-line fix.

## Issue 1: the "no findings on canonical source" assertion covers only 1 of 14 sources

`tests/unit/game-fidelity.test.js:203`:

```js
expect(listedFormsLeft(new Map(canonical.map((source) => [`ok.js`, source])))).toEqual([]);
```

Every entry uses the same key, `ok.js`, so the `Map` keeps only the last source (`l: { if (a) { b(); } }`).
The map size is 1 (checked with a scratch script). Thirteen of the fourteen canonical outputs and exclusions
are never scanned. T005 requires "`listedFormsLeft` returns `[]` for every canonical output above", and this
assertion would still pass if the scanner wrongly reported, for example, `if (x) { if (a) { b(); } } else c();`
or `l:a,b;`.

**Fix**: give each source its own key, for example
`new Map(canonical.map((source, index) => [`ok-${index}.js`, source]))`, or check each source on its own in a
loop or `it.each`. I scanned each of the 14 sources separately and each returned `[]`, so the code should
pass the corrected test unchanged.

## Verified this cycle (no action needed)

- `node scripts/derive-game-module.mjs --check` passes ("up to date (698388 bytes)"). The generator diff is
  only `export`, `bind(…, node)`, `patternIdentifiers` and the `declarations` map. Duplicate names map to the
  binding the scope keeps.
- `npx vitest run tests/unit/game-fidelity.test.js tests/unit/derive-game-module.test.js`: 54 passed.
- `npx biome check scripts/ tests/unit/` is clean. `npm run check` is green: build, lint 0/0, 95 unit tests and 10 Playwright tests.
- `git diff e033610 -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json src/game/saltline.js` prints nothing.
- The normaliser's predicates match contracts/syntax-rewrites.md for R1–R5. The R5 `else if` rule, block
  wrapping of sole bodies (tested for dangling `else`), labelled R3 left alone, the exclusions, R2
  fail-closed and idempotence all hold. Extra probes also behaved as the contract requires: `while` and
  `do` bodies, `switch` cases, static blocks, and R1/R2 inside arrow block bodies.

## Anti-pattern checklist

1. Dead code: PASS. `analyze` is used by `scripts/game-fidelity.mjs`. The new exports in `game-fidelity.mjs`
   and the `declarations` map have no callers yet, as planned: WP02 adds the CLI and WP03 adds the rename
   script.
2. Synthetic fixtures: PASS. The tests call the real derivation, parser and normaliser. The only gap is the
   assertion in Issue 1, which checks too little.
3. Silent empty returns: PASS. `rewriteUnary` returns `null` to mean "no rewrite", and its one caller
   replaces that with the original node (`?? child`).
4. FR coverage: FAIL until Issue 1 is fixed. FR-007 and FR-015 are tested, but part of the T005 assertion
   for FR-015 does not check anything. FR-008, NFR-005 and NFR-009 are backed by `npm run check` and the
   unchanged references and lockfile.
5. Frozen surface: PASS.
6. Locked decision: PASS. No new dependency; the parser is `parseAst` from `vite`.
7. Shared-file ownership: PASS. `scripts/derive-game-module.mjs` is owned by WP01. Later lane-a WPs
   (WP05 retires the regeneration test) run one after another in the same worktree.
8. Production fragility: PASS. Every throw is a documented fail-closed `FidelitySetupError`.

## Follow-ups (not blocking)

- R1 matches on the numeric value, so `!0x0` and `!1e0` are rewritten too. That fits the contract's
  "compare values, not raw forms" rule, but WP03's rewriter should accept exactly the same set.
- A function expression's own name shares a scope with its parameters, so `function a(a){}` maps the `id`
  node to the parameter binding. This behaviour was already there. WP03 should keep it in mind when
  renaming.

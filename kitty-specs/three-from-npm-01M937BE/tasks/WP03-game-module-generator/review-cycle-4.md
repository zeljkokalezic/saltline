---
affected_files: []
cycle_number: 4
mission_slug: three-from-npm-01M937BE
reproduction_command: spec-kitty agent tasks move-task WP03 --to approved --mission three-from-npm-01M937BE
reviewed_at: '2026-12-06T11:14:06Z'
reviewer_agent: user
wp_id: WP03
---

Approved by user: Review passed (cycle 7). Cycle-6 issues fixed: (1) the Annex B block-function check now fires - checkBlockFunction reads the parent edge, treats IIFE body / static block / function body as non-block, and walks the scope chain walk holds; verified in plain Node that block, if body (braced and unbraced), else, switch case, label, try/catch/finally, loop body and nested blocks all throw 'used as write ... Annex B.3.3', while function f(){{function W(){}}}, an arrow body, an intervening let W shadow, a static block and a non-removed name all derive with the outer read renamed. (2) The test now asserts the throw via expectDeriveError for five wrappers plus the exact positive output, and the inaccurate Vitest-proxy comment is gone. No regressions in earlier cycles. Gates: derive --check exit 0, module byte-identical (698388 bytes), report unchanged (422 getters, lib stmts 4-331, add-on 338-339, 89/766 renames, lt 18+2, mergeGeometries 5); unit test 23/23; biome scripts/ clean; npm run check green (60 unit, 9 Playwright). Anti-pattern checklist: dead code PASS, synthetic fixture PASS, silent empty return PASS, FR coverage PASS, frozen surface PASS (extract-capture.mjs untouched), locked decision PASS (no parser dependency, rules match contract rule 6), shared-file ownership PASS (only the three owned files), production fragility PASS (every DeriveError is a documented fail-closed abort). SALT-002 covered by the recorded blanket waiver. Follow-up nit (non-blocking): hoisted bindings keep stmt -1 so the Annex B message prints 'statement -1'; record the declaring statement index during hoist.

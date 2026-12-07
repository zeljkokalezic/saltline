---
verdict: fail
mode: post-merge
reviewed_at: 2026-12-07T08:07:14.151792+00:00
findings: 1
gates_recorded:
  - id: gate_1
    name: wp_lane_check
    command: spec-kitty review (internal gate 1)
    exit_code: 0
    result: pass
  - id: gate_2
    name: dead_code_scan
    command: spec-kitty review (internal gate 2)
    exit_code: 1
    result: fail
  - id: gate_3
    name: ble001_audit
    command: spec-kitty review (internal gate 3)
    exit_code: 0
    result: pass
issue_matrix_present: not_applicable
mission_exception_present: false
---

## Findings

- **dead_code_undeterminable** `MISSION_REVIEW_DEAD_CODE_UNDETERMINABLE`: changed source set contains no supported Python files; remediation=`Verify the baseline commit and Git repository, then rerun `spec-kitty review`.`

---

# Mission Review Report: readable-game-modules-01M9613X

**Reviewer**: Claude (spec-kitty-mission-review skill, unattended Kitty Conductor run)
**Date**: 2026-12-07
**Mission**: `readable-game-modules-01M9613X`: Readable game modules
**Baseline commit**: `692edcf8f5af89bf154f3af3f4d88fec77a2f4ae` (last feature-branch commit before the squash merge `bde6d72`; no product file differs from the pinned mission base `e033610`)
**HEAD at review**: `1ae9d3c02cda2e4b55e69a9cca95a588a9532da9`
**WPs reviewed**: WP01..WP19 (all 19 in `done`)

## About the machine verdict above

The frontmatter `verdict: fail` comes from `spec-kitty review` and is left as the tool wrote it. Its only
finding is `MISSION_REVIEW_DEAD_CODE_UNDETERMINABLE`. The dead-code scan understands Python only, and this
mission changed JavaScript only, so the scan could not run. **This is a tool limitation, not a finding
about the mission.** The tool's other checks passed: WP lane check (19/19 done), review-artifact
consistency, BLE001 audit (0), and issue matrix (not applicable, since the spec cites no issues). This
review covers dead code by hand in "Dead code" below.

The reviewer verdict for this report is **PASS WITH NOTES** (see Final Verdict).

---

## Gate Results

The skill's gates 1-3 name spec-kitty's own test suites (`tests/contract/`, `tests/architectural/`, the
spec-kitty end-to-end repo). Saltline has none of them. Its single handoff gate is `npm run check`
(SALT-001). This review re-ran that gate and the fidelity check on merged HEAD.

### Gate 1: Contract tests
- Command: n/a. Saltline has no `tests/contract/` suite.
- Result: NOT APPLICABLE

### Gate 2: Architectural tests
- Command: n/a. Saltline has no `tests/architectural/` suite.
- Result: NOT APPLICABLE

### Gate 3: Cross-repo E2E
- Command: n/a. Single-repo static game; no cross-repo behaviour is claimed.
- Result: NOT APPLICABLE. No `mission-exception.md` is needed.

### Gate 4: Issue matrix
- File: none. `spec-kitty review` reports `not_applicable`, because the spec cites zero issue references.
- Result: PASS (not applicable)

### Project gate: `npm run check` (SALT-001), re-run on HEAD `1ae9d3c`
- Command: `npm --prefix /mnt/data/experiments/saltline run check`
- Exit code: 0
- Result: PASS. Build ok. Biome: 68 files, 0 warnings, 0 errors, 42 infos (`noUselessRename`, documented).
  Vitest: 11 files, 281/281. Playwright: 10/10 (boot x3; visual title, in-game, pause and settings; movement
  and firing replays; render stats), 1.3 min.

### Fidelity check, re-run on HEAD
- Command: `node scripts/game-fidelity.mjs`
- Exit code: 0
- Output: `ok 184 statements compared, 360/360 functions matched, 11630 bindings mapped`; source R1-R5 all 0;
  listed forms left 0; unrenamed 0, kept-conventional 0, stale kept-names 0; modules 35; reflection
  warnings 162; unused bindings 264; 4.85 s.

### No-refresh and no-dependency checks (C-002, NFR-009, C-006)
- `git diff --stat e033610 HEAD -- tests/visual tests/replays tests/fixtures/render-stats.json package-lock.json tests/e2e playwright.config.js vite.config.js index.html` is **empty**.
- `package.json` changes only by adding the `check:fidelity` script line.
- The merged product code equals the commit the owner benchmarked and playtested:
  `git diff --stat 5e0fc9a HEAD -- . ':!kitty-specs'` is empty.

---

## Process signals (event log and review history)

- 389 events. No `ReviewerSelfApproval` events, no arbiter overrides, no `RetrospectiveCaptureFailed`.
  The seven `force: true` events are all the normal `in_review -> planned` rewinds after a rejection
  (WP01, WP03, WP05, WP10 x2, WP11, WP15).
- WP10 (render local names) had the most cycles (3). Its cycle-1 findings were shadowed browser
  globals, wrongly named `forEachShadowCorner` parameters, and six "No effect today" markers on code
  that does have an effect. All were verified fixed in cycles 2-3. **The same class of defect (names
  that say "unused" about live values) survives elsewhere: see DRIFT-1.**
- Owner gates: WP01-WP18 ran under the owner's blanket SALT-002 waiver, quoted verbatim ("give playtest
  waiver to all tasks I will playtest at the end"). WP19 T091 records the owner's final playtest verbatim
  as "Playtest okay", and T090 records the owner's benchmark as PASS. Both ran on lane-d `5e0fc9a`, which
  equals merged HEAD for product files.
- NFR-007 was waived by the owner (DM-01M97NM1PC1DR6WJQYPT7X11B0, verbatim: "Waive NFR-007 and record a
  followup"). The README records the waiver.

---

## FR Coverage Matrix

| FR ID | Description (brief) | WP Owner | Test / evidence | Test Adequacy | Finding |
|-------|---------------------|----------|-----------------|---------------|---------|
| FR-001 | Formatted game source | WP05 | `biome format src/game` reports "No fixes applied" (re-run); `npm run lint` 0/0 | ADEQUATE | — |
| FR-002 | Split into subsystem modules | WP04, WP08 | fidelity identity test asserts modules = layout + 1; README table matches the 35 files | ADEQUATE | — |
| FR-003 | Meaningful names for every binding | WP06-WP16 | `binding-names.test.js` (enforced); fidelity: unrenamed 0 | PARTIAL | DRIFT-1, RISK-1 |
| FR-004 | Agent names, scope-safe rename | WP03 | `restructure-rename.test.js` (capture and shadow refusals); fidelity `binding-map` mutation | ADEQUATE | — |
| FR-005 | Only bindings renamed | WP02 | fidelity mutations: string, property name, free global; identity on real source | ADEQUATE | — |
| FR-006 | Fidelity check replaces regeneration test | WP01, WP02, WP05 | `game-fidelity.test.js` identity and 11 mutations on real game files; regeneration test removed from `derive-game-module.test.js` | ADEQUATE | RISK-3 (minor) |
| FR-007 | Generator kept as record | WP01 | `derive-game-module.test.js`; reference pinned by SHA-256 (`game-reference.json`) | ADEQUATE | — |
| FR-008 | Safety net passes unrefreshed | WP19 | Playwright 10/10 re-run; no-refresh diff empty | ADEQUATE | — |
| FR-009 | No-effect code kept and marked | WP06-WP16 | review audit (WP16 T075); markers present for Melee, `Q` and every developer-only URL setting | PARTIAL | DRIFT-1, DRIFT-2 |
| FR-010 | Unit tests for pure helpers | WP17 | `game-helpers.test.js`: real module imports; RNG values cross-checked against the pinned reference at run time | ADEQUATE | URL parsing skipped with a reason (C-004) |
| FR-011 | Game source linted | WP05 | `biome.json` includes `src/game/**`; 14-rule override, each rule documented in the README | ADEQUATE | — |
| FR-012 | Owner benchmark | WP18, WP19 | owner report: frame median 17.6 vs 17.8 ms (-1.1%), p99 48.7 vs 53.7, verdict PASS | ADEQUATE (owner report) | — |
| FR-013 | Owner playtest | WP19 | owner verbatim "Playtest okay"; blanket waiver for WP01-WP18 recorded verbatim | ADEQUATE (owner report) | — |
| FR-014 | README and decision note | WP19 | README "The game source", "Where things are", "Decisions" | ADEQUATE | — |
| FR-015 | Minifier syntax rewritten | WP01, WP03, WP05 | normaliser tests; fidelity: listed forms left 0; `var` to `let` and wrong-rewrite mutations fail | ADEQUATE | — |

**NFRs**: NFR-001 and NFR-002 (10/10 visual and replay runs, WP19 T088 log) met. NFR-003 met (owner PASS;
stats 494 and 2,902,527 exact, re-run). NFR-004 met (1,410,140 of 1,531,183 bytes). NFR-005 met on the
conductor host (check 105 s, boot 35.2 s), not on the owner's machine as the spec says (OPEN-5).
NFR-006 met mechanically: 14 conventional names, 0 unrenamed (but see RISK-1). NFR-007: six files over
the limit, **owner-waived**. NFR-008 met (0/0; 42 infos). NFR-009 met (lockfile unchanged).

---

## Drift Findings

### DRIFT-1: Parameters named "unused" that carry live values, and other misleading names

**Type**: PUNTED-FR (partial delivery of FR-003, with an FR-009 removal hazard)
**Severity**: MEDIUM
**Spec reference**: FR-003, FR-009, DM-01M961YTJ7TJ050C6307VR302Z
**Evidence**:
- `src/game/world/level-build-kit.js:1620-1621`:
  `placeProp = (propName, propX, propZ, propYaw, propY, options = floorHeight, unusedOptions) => kit.place(propName, propX, propZ, propYaw, propY, options, unusedOptions);`
  The target is `placeProp(propName, positionX, positionZ, yaw = 0, propOptions = {}, elevationY = 0, placementOptions = {})` (line 220).
  The wrapper's last three names are one slot off: `propY` holds the prop options (`{ seed: 3 }`),
  `options` holds the elevation (default `floorHeight`), and `unusedOptions` holds `placementOptions`.
  Line 1627 passes `{ noCol: true }` through `unusedOptions`, and line 227 reads it
  (`!placementOptions.noCol && ... addPropColliders(...)`).
- `src/game/render/materials.js:1908-1910` (material showcase, developer-only):
  `addSample = (geometry, material, x, z, unused) => { ... mesh.position.set(x, z, unused) ... }`.
  `z` holds the Y height (0.76, 0.012, 0.46) and `unused` holds the Z position.
- `src/game/render/materials.js:1961-1968`: `placeDecal = (decal, unused, height) => {...}`.
  `unused` is the decal height (read at lines 1962, 1967 and 1968). `height` is never passed by any of the
  call sites (lines 1976 and 1980-1984 pass two arguments) and never read.

**Analysis**: FR-003 asks for meaningful names. These names are actively wrong, which is worse than a
minified name: a reader trusts them. The `unusedOptions` case is the hazard WP10 cycle 1 (Issue 3) warned
about. DM-01M961YTJ7TJ050C6307VR302Z leaves removal of no-effect code to a later decision. A later "remove
the unused parameter" edit would drop `{ noCol: true }` and give the shelved cardboard boxes colliders:
a gameplay change. No player-visible behaviour changes today (the fidelity check and the replays prove
that), so this does not block release. The WP16 FR-009 audit worked from the `--unused` report, which lists
only bindings that are never read. A live binding with a misleading name never appears in that report, so
the audit could not see these. A grep for `\bunused` over `src/game` found all three in minutes. A
deliberate audit of parameter names would likely find more.

### DRIFT-2: Two unused parameters without the FR-009 marker

**Type**: PUNTED-FR (FR-009 coverage)
**Severity**: LOW
**Spec reference**: FR-009, US4 scenario 2
**Evidence**:
- `src/game/props/machinery.js:115`: `function addVehicleWheel(..., unusedSpin, rng)`. `unusedSpin` is never
  read and has no `// No effect today:` comment. Its name signals the fact, but it does not follow the
  marker convention used elsewhere.
- `src/game/render/materials.js:1961`: the `height` parameter of `placeDecal` is never passed and never
  read, and it has no marker (its name also misleads; see DRIFT-1).

**Analysis**: FR-009 says unused values are marked with a short comment. These two were missed for the same
reason as DRIFT-1: parameters fall outside what the audit sampled.

### DRIFT-3 (accepted known issue): NFR-007 module size waived

**Type**: NFR-MISS (owner-waived)
**Severity**: LOW (accepted)
**Spec reference**: NFR-007; DM-01M97NM1PC1DR6WJQYPT7X11B0
**Evidence**: `wc -l`: `world/crane-and-ships.js` 3485, `props/quayside-props.js` 2594,
`render/create-effects.js` 2155, `world/level-build-kit.js` 2116, `audio/sound-generators.js` 2113,
`props/yard-clutter.js` 2004. None is a data or shader file.
**Analysis**: The owner waived NFR-007 verbatim. The README lists all six files with the waiver and the
follow-up. Recorded here only so the follow-up is not lost (OPEN-3).

---

## Risk Findings

### RISK-1: The name gate checks form, not meaning

**Type**: BOUNDARY-CONDITION (gate coverage)
**Severity**: LOW
**Location**: `scripts/game-fidelity.mjs:1667` (`if (!listed && (sameAsReference || node.name.length <= 2))`)
**Trigger condition**: any binding renamed to a name of 3 or more characters that differs from the
reference name. The name is accepted whatever it says.
**Analysis**: NFR-006 ("100% descriptive") is enforced as "renamed, longer than two characters, or on the
list". Whether a name is descriptive was judged only in per-WP review sampling across 11,630 bindings.
DRIFT-1 shows what sampling missed. No behaviour risk; it is a readability-assurance gap. Today's README
claim, "Every binding has a descriptive name", is stronger than what the gate checks.

### RISK-2: 162 reflection warnings, not reviewed in any recorded review

**Type**: BOUNDARY-CONDITION
**Severity**: LOW (informational)
**Location**: `scripts/game-fidelity.mjs:1769` (`reflectionWarnings`); the count is printed on every run
**Trigger condition**: code that looks up a binding by a name held in a string, or reads a function's or
class's `.name`.
**Analysis**: No review cycle mentions the 162 warnings. This review grepped `src/game` for
`constructor.name`, `Function.prototype`, `.toString()`, `new Function` and `eval(` and found **no
matches**. The warnings are almost certainly short minified names (for example `e` or `t`) occurring as
words in strings. Combined with the boot, visual and replay passes, the risk that a rename changed an
observable name is low. One pass to classify the 162 entries would close the question.

### RISK-3: Five "hand rewrite" test cases now pass without asserting anything

**Type**: CROSS-WP-INTEGRATION (test adequacy)
**Severity**: LOW
**Location**: `tests/unit/game-fidelity.test.js:397-434` (`HAND_REWRITES`) and `:785-799`
**Trigger condition**: always, since WP05 applied the rewrites. Each case's `findSite` finds no input form,
returns `null`, and the test returns early.
**Analysis**: The five `applying R1..R5 by hand changes nothing the check sees` cases report as passed,
but they verify nothing on the real source. The normaliser tests (`describe('normaliser (FR-015)')`) still
cover the rewrites on synthetic input, and the `a rewrite done wrongly` mutation covers the negative case,
so FR-015 is not left untested. The vacuous cases make the passing-test count overstate the coverage.

---

## Dead code

`spec-kitty review` could not scan JavaScript (see the top of this report). By hand: every new module
under `src/game/` is imported from the entry `src/game/saltline.js`. The fidelity identity test links all
35 modules from the entry and matches 360/360 functions, so no game module is orphaned. The
`biome-ignore noUnusedImports` imports in the entry are deliberate evaluation-order imports, each commented.
New scripts all have live callers: `scripts/game-fidelity.mjs` (`npm run check:fidelity` and the unit
tests) and `scripts/restructure/*.mjs` (kept as the record of the de-minify, each with its own unit tests).
`analyze()` is now exported from the generator, and the fidelity check, the rename script and the tests
call it. Code with no effect inside the game is kept on purpose (C-003) and marked (FR-009, with the
exceptions in DRIFT-2).

## Silent Failure Candidates

| Location | Condition | Silent result | Spec impact |
|----------|-----------|---------------|-------------|
| `scripts/bench-compare.mjs:130-137` (`gitHead`) | git missing or not a work tree | returns `COMMIT_UNKNOWN` | None. It labels the report and does not change the verdict. Documented as never fatal. |
| `tests/unit/game-fidelity.test.js:790-794` | no hand-rewrite site left | test returns early and passes | RISK-3 |

No `catch { return '' }` swallowing was found in game code added by this mission. The game source changes
only by renames, formatting and the listed rewrites, as the fidelity check proves.

## Security Notes

| Finding | Location | Risk class | Recommendation |
|---------|----------|------------|----------------|
| `execFile('git', ['-C', dir, 'rev-parse', 'HEAD'])` with an argument array | `scripts/bench-compare.mjs:132` | none (no shell) | — |
| Static server path resolution | `scripts/bench-compare.mjs:151-168` | PATH-TRAVERSAL (guarded) | Guard is correct: `..`, NUL, the root prefix and the realpath are all checked; the server binds to `127.0.0.1` (line 190). |
| `execFileSync(biome, ['format', '--write', ...paths])` | `scripts/restructure/shared.mjs:249` | none (no shell, developer tool) | — |
| New network calls in game code | `src/game/**` | — | None found (`fetch`, `XMLHttpRequest`, `WebSocket`, `http(s)://` URLs, dynamic `import(`). C-007 (offline) holds; the boot check blocks fonts and passes. |

---

## Final Verdict

**PASS WITH NOTES**

### Verdict rationale

All 15 FRs trace from spec to WP to evidence. The core promise, no player-visible change (C-001, C-002,
FR-008), is verified independently on merged HEAD. `npm run check` passes with screenshots, replays and
render stats unrefreshed since `e033610`. The fidelity check proves the 35-module source is
alpha-equivalent to the pinned reference (360/360 functions, 11,630 bindings, zero listed forms left).
The merged code is byte-identical to the build the owner benchmarked (PASS) and playtested ("Playtest
okay"). No locked decision is violated: `var` stays `var`, no naming tool was added, the lockfile is
unchanged, three.js stays at r180, and no code was removed. The only NFR miss (NFR-007) is an
owner-waived, documented known issue. The `spec-kitty review` FAIL comes only from its Python-only
dead-code scan, a tool limitation, not a mission defect. The notes are readability defects inside a
readability mission (DRIFT-1, MEDIUM; DRIFT-2, LOW) and assurance gaps (RISK-1 to RISK-3). None of them
changes behaviour, so none blocks release.

### Open items (non-blocking follow-ups)

1. **OPEN-1 (DRIFT-1, MEDIUM)**: Rename the misnamed parameters with `scripts/restructure/rename-bindings.mjs`:
   - `world/level-build-kit.js:1620`: `(propName, propX, propZ, propYaw, propY, options, unusedOptions)` becomes
     `(propName, propX, propZ, propYaw, propOptions, elevationY, placementOptions)`.
   - `render/materials.js:1908`: `(…, x, z, unused)` becomes `(…, x, y, z)` (for example `positionX`, `positionY`, `positionZ`).
   - `render/materials.js:1961`: `(decal, unused, height)` becomes `(decal, decalHeight, unusedHeight)`, plus a no-effect marker.
2. **OPEN-2 (DRIFT-1, RISK-1)**: Audit all parameters across `src/game` for names that contradict their use,
   starting with every binding whose name contains `unused`, `ignored` or `dummy` and is read, and with
   wrapper functions whose parameters forward to a callee with a different parameter order.
3. **OPEN-3 (DRIFT-3)**: Re-split the six owner-waived files over 2,000 lines along content boundaries, or
   raise the limit as a recorded decision (DM-01M97NM1PC1DR6WJQYPT7X11B0 follow-up).
4. **OPEN-4 (DRIFT-2)**: Add `// No effect today:` markers to `addVehicleWheel`'s `unusedSpin`
   (`props/machinery.js:115`) and `placeDecal`'s third parameter (`render/materials.js:1961`).
5. **OPEN-5**: NFR-005 timings (check 105 s, boot 35.2 s) were measured on the conductor host, not on the
   owner's machine as the spec says. The owner can confirm on their machine at the next opportunity.
6. **OPEN-6 (RISK-2)**: Classify the 162 fidelity `reflection warnings` once, and record that they are
   benign or fix any real one.
7. **OPEN-7 (RISK-3)**: Turn the five `HAND_REWRITES` cases into `it.skip` with a reason, or point them at a
   synthetic fixture, so the passing count does not overstate the coverage.
8. **OPEN-8**: `npm run format` is not a no-op (42 `noUselessRename` safe fixes). Apply them as their own
   recorded cleanup (WP11 to WP13 and WP19 follow-ups).
9. **OPEN-9**: Reviewer follow-ups carried from the WP reviews: rename `onShaderError`'s 4th parameter to
   `glFragmentShader` (`render/create-render.js:50`); replace `poseVector3Alias` and
   `poseQuaternionAlias` with `THREE.*` (WP14); make the factory verbs (`make*`, `create*`, `build*`) uniform
   (WP16); also name `core/game.js` (`spawnPatrols`, `spawnStagger`) in the README "Enemy spawning" row (WP19).
10. **OPEN-10**: In `acceptance-matrix.json`, every criterion still carries
    `"notes": "TODO: replace with a real acceptance criterion"` and a generic description
    ("Verify FR-NNN is satisfied"). The evidence fields are real; the placeholder text is a tooling
    artifact worth cleaning up in the acceptance flow.

## Retrospective Reminder

The canonical post-merge sequence is: **mission review, then author or verify the retrospective
(`retrospect create`), then surface findings (`summary` aggregates; `synthesize` reviews proposals)**.

In this repo the retrospective lives at `kitty-specs/readable-game-modules-01M9613X/retrospective.yaml`,
not under `.kittify/missions/`. It **exists** (generated 2026-12-07T08:06:36Z, `findings_status:
has_findings`, committed in `1ae9d3c`), and the event log has no `RetrospectiveCaptureFailed` event.

Next, surface the findings:

- `spec-kitty retrospect summary` for cross-mission aggregation (read-only)
- `spec-kitty agent retrospect synthesize --mission readable-game-modules-01M9613X` to inspect proposals (dry-run by default)
- `spec-kitty agent retrospect synthesize --mission readable-game-modules-01M9613X --apply` to apply proposals (mutates)

Per the project workflow (CLAUDE.md step 8), `main` is then fast-forwarded from
`feat/readable-game-modules`.

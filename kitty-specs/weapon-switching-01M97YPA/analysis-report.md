---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: weapon-switching-01M97YPA
mission_id: 01M97YPAHBH8ZXFCSJEE06RG21
generated_at: '2026-12-07T11:06:22.666751+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/weapon-switching-01M97YPA/spec.md
    sha256: 59feba2c79c2410c3b4a59fb9ecedcc9b35ac1318167ec77a11b58d7c2b2e6be
  plan.md:
    path: kitty-specs/weapon-switching-01M97YPA/plan.md
    sha256: 740350475abd352775be692a629842ed1d3f97ad3fb7e78cf6929a11e5ee1c47
  tasks.md:
    path: kitty-specs/weapon-switching-01M97YPA/tasks.md
    sha256: 338644a23f91df8080bb9e4216360692a0c39fc6f06f51ee5f7bb0c9416e2c13
  charter:
    path: .kittify/charter/charter.yaml
    sha256: fdadaf0f93108abe096c2463fd5a1e7c70ca7ab65654b584702f133c1b5acf92
verdict: ready
issue_counts:
  high: 0
  critical: 0
  low: 4
  medium: 3
  info: 0
findings:
- id: U1
  severity: medium
  category: underspecification
  summary: Spec edge cases 'switch while holding E to cut a relay' and 'switching while sprinting/crouching/jumping does not change movement' have no task, test or playtest step.
- id: I1
  severity: medium
  category: inconsistency
  summary: NFR-005 says 100% of switch inputs start a switch and none are dropped, but the input contract drops requests beyond 8 per frame and the wheel needs a full 50 px before a notch counts.
- id: I2
  severity: medium
  category: inconsistency
  summary: WP09 / tasks.md add a source_tree pin and read the join through the tree, but contracts/fidelity-repin.md still describes only source_commit and git show at the commit.
- id: T1
  severity: low
  category: terminology
  summary: US1 scenario 1 says the HUD shows 'pistol'; data-model and WP04/WP07 use the label 'P-12 Pistol' (and the rifle label is 'PAC-9 Longshore').
- id: C1
  severity: low
  category: underspecification
  summary: WP04 owns scripts/bench-compare.mjs and tests/unit/bench-compare.test.js, which are absent from the plan's Project Structure.
- id: G1
  severity: low
  category: coverage
  summary: FR-011 (gamepad LB) has no automated check; it relies only on the owner playtest (SC-001). NFR-006 does not require it, so this is a gap, not a violation.
- id: A1
  severity: low
  category: ambiguity
  summary: WP07 T036 step 4 requires 'git diff <base> -- ... tests/fixtures src ...' to be empty without defining <base>; against the mission base it would fail because WP01-WP06 change src and fidelity-gates.json.
---

## Specification Analysis Report

Mission: `weapon-switching-01M97YPA` (Second weapon and weapon switching). Artifacts analysed: spec.md, plan.md,
tasks.md, the nine WP prompts (frontmatter `requirement_refs` and key subtasks), data-model.md, contracts/
(arsenal-api, input-bindings, fidelity-repin), quickstart.md, and the charter (`.kittify/charter/charter.md`).
`meta.json` reports `"topology": "lanes"` (SALT-009 satisfied).

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| U1 | Underspecification | MEDIUM | spec.md:L142-143; tasks/WP03, WP06, WP07 (no match) | Two spec edge cases have no task or check: holding `E` to cut a relay must not be interrupted by a switch input, and switching while sprinting, crouching or jumping must not change movement. Aim release is handled in WP03/WP04, death mid-switch in WP03 T015, and pointer-lock fallback in WP06, but these two are not. | Add a step to the WP06 verification (T031) or a WP07 case: hold `E` near a relay, press `Q`, confirm the cut completes; switch while sprinting and confirm the player's velocity is unchanged. At minimum, add both to the owner playtest list. |
| I1 | Inconsistency | MEDIUM | spec.md:L185 (NFR-005); contracts/input-bindings.md:L28, L33-36; data-model.md:L90 | NFR-005 requires that 100% of switch inputs start a switch on the next frame with none dropped. The contract drops requests beyond 8 per frame, and in pixel mode a wheel event below 50 px accumulates without starting a switch, which can look like a dropped input to a trackpad user. | Reword NFR-005 to define a switch input as a key, button or tap press edge, or one wheel notch under the notch rule, and accept the 8-per-frame cap as unreachable by a human. Alternatively, make the plan state the cap as an accepted deviation. |
| I2 | Inconsistency | MEDIUM | tasks.md:L322-323; tasks/WP09:L118, L183-190; contracts/fidelity-repin.md:L39-49 | tasks.md and WP09 add a design change: the fixture also pins `source_tree`, and the join reads through it because the mission's squash merge would orphan a lane commit. The contract still specifies only `source_commit` and `git show` at `<sha>`. A reviewer checking WP09 against the contract will see a mismatch. | Update contracts/fidelity-repin.md Phase 2 (fixture shape and step 1) to add `source_tree`, or have the WP09 reviewer treat tasks.md as the authority. Recording the change in the contract is cleaner. |
| T1 | Terminology | LOW | spec.md:L63; data-model.md:L11; tasks/WP04:L283-284; tasks/WP07:L165-166 | The spec's acceptance scenario says the HUD shows "pistol". The plan calls the actual label "P-12 Pistol" a working name, and the rifle's label is "PAC-9 Longshore", not "rifle". WP07 checks that the label contains "Pistol", which is close enough, but the two documents name it differently. | Treat it as intended, or change US1 scenario 1 to "the HUD shows the pistol's name (e.g. 'P-12 Pistol')". |
| C1 | Underspecification | LOW | plan.md:L108-124; tasks/WP04:L48-49, L302-306 | WP04 changes `scripts/bench-compare.mjs` (a new `--query` option) and its unit test, but the plan's Project Structure lists neither file. | Add both files to plan.md Project Structure under `scripts/` and `tests/unit/`. |
| G1 | Coverage | LOW | spec.md:L166 (FR-011); tasks/WP06:L234; tasks/WP07 | Gamepad LB is checked only by the owner playtest. A Playwright case that stubs `navigator.getGamepads` with a standard-mapping pad would catch regressions without hardware. | Optional: add a stubbed-gamepad case to WP07 T034. Otherwise leave it as an owner-playtest item. |
| A1 | Ambiguity | LOW | tasks/WP07:L231; tasks/WP03:L305 | WP07 T036 step 4 does not define `<base>`. The diff includes `src` and `tests/fixtures`, which WP01-WP06 change. It is only empty if `<base>` means the lane head before WP07. WP03's version excludes `src` and narrows fixtures to `render-stats.json`, so it is unambiguous. | Change WP07 to "the lane commit before WP07 started", or narrow the paths to the ones WP03 uses. |

### Coverage Summary Table

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 player-carries-two-weapons | Yes | WP03 (T013, T015), WP04 (T022) | |
| FR-002 pistol-on-screen-model | Yes | WP04 (T017, T018) | Owner playtest judges the look |
| FR-003 pistol-semi-automatic-fire | Yes | WP04 (T019), WP07 (T033) | |
| FR-004 pistol-damage | Yes | WP04 (T019), WP07 (T033) | |
| FR-005 pistol-maximum-fire-rate | Yes | WP04 (T019), WP07 (T033) | |
| FR-006 pistol-ammunition | Yes | WP04 (T020), WP07 (T033) | |
| FR-007 ammunition-kept-per-weapon | Yes | WP03 (T014), WP07 (T035) | |
| FR-008 aim-with-the-pistol | Yes | WP04 (T021) | No automated check; playtest |
| FR-009 keyboard-direct-selection | Yes | WP02 (T007), WP06 (T027), WP07 (T034) | |
| FR-010 keyboard-and-mouse-toggle | Yes | WP06 (T027, T028), WP07 (T034) | |
| FR-011 gamepad-toggle | Yes | WP06 (T027, T031) | Playtest only (G1) |
| FR-012 touch-swap-button | Yes | WP06 (T029), WP07 (T036) | |
| FR-013 draw-time | Yes | WP02 (T008), WP03 (T014), WP07 (T034) | |
| FR-014 switch-cancels-reload-safely | Yes | WP03 (T011), WP04 (T020), WP07 (T034) | |
| FR-015 switching-only-during-play | Yes | WP02 (T007), WP03 (T014), WP06 (T027), WP07 (T034) | |
| FR-016 auto-switch-when-rifle-fully-empty | Yes | WP02 (T009), WP03 (T014), WP07 (T035) | |
| FR-017 restart-refills-both-weapons | Yes | WP02, WP03 (T015), WP04 (T020), WP07 (T035) | |
| FR-018 hud-shows-the-drawn-weapon | Yes | WP03 (T013), WP04 (T022), WP07 (T033) | HUD code is unchanged; it reads the facade |
| FR-019 pistol-shot-sound | Yes | WP05 (T024-T026) | |
| FR-020 controls-documented | Yes | WP06 (T030), WP08 (T037) | |
| NFR-001 frame-rate | Yes | WP03 (T014 benchswitch), WP04 (T023), WP07 (T036) | Owner-run bench (no GPU on conductor hosts) |
| NFR-002 no-per-frame-allocation | Yes | WP02 (T006), WP03 (T016), WP04 (T018), WP05 | |
| NFR-003 rifle-behaviour-unchanged | Yes | WP03 (T016), WP04 (T023), WP07 (T036) | |
| NFR-004 boots-and-stays-playable | Yes | WP01, WP09, all WPs via `npm run check` | |
| NFR-005 switch-responsiveness | Yes | WP02, WP03 (T014), WP06 | Wording conflict (I1) |
| NFR-006 automated-coverage-of-new-behaviour | Yes | WP02 (T010), WP07 (T032-T036) | Mutation sanity step in T036 |
| C-001 look-and-feel | Yes | WP04, WP06 | |
| C-002 no-new-dependencies | Yes | Cross-cutting rule; WP05 | |
| C-003 owner-playtest-gate | Yes | Every WP's handoff step | |
| C-004 scope-boundary | Yes | WP04 | |
| C-005 existing-bindings-preserved | Yes | WP06 | |
| C-006 handoff-gate | Yes | WP01, WP09, cross-cutting | |

### Charter Alignment Issues

None. Checked against SALT-001 to SALT-009:

- **SALT-001 / SALT-008:** Pausing the real-source fidelity tests from WP01 to WP09 is an owner-approved gate exception (DM-01M97Z8SVBGXVST777S1NF1QFW). The plan records it, the skips stay visible with a reason, and WP09 restores them.
- **SALT-002:** Every WP that changes game feel has an owner playtest step, and unattended runs record it as OPEN.
- **SALT-003:** The plan provides a triangle budget, stats evidence, the `benchswitch` variant and an owner bench.
- **SALT-004:** Existing tokens and the `.t-btn` button style are reused.
- **SALT-005:** The exception and re-pin WPs contain no gameplay change.
- **SALT-006:** No new dependencies.
- **SALT-007:** Each WP updates the README, and WP08 consolidates it.
- **SALT-009:** `meta.json` reports `"topology": "lanes"`.

### Unmapped Tasks

None. WP01 and WP09 (the fidelity exception and re-pin) map to NFR-004 and C-006. WP04 T023's `bench-compare --query` change maps to NFR-001.

### Metrics

- Total Requirements: 32 (20 FR, 6 NFR, 6 C)
- Total Tasks: 9 work packages, 45 subtasks (T001-T045)
- Coverage: 100% (32 of 32 requirements have at least one task)
- Ambiguity Count: 1 (A1)
- Duplication Count: 0
- Critical Issues Count: 0

Other checks: no placeholders (TODO, TKTK, ???, TBD) in any mission markdown, and no `#<number>` text in tasks/*.md that would trip the issue-matrix gate. The plan's draw times (0.45 s / 0.75 s) are within the spec's limits (≤ 0.5 s / ≤ 0.8 s), and the plan's 6 shots/s (360 rpm) matches FR-005.

### Next Actions

- No CRITICAL or HIGH findings, so implementation can proceed (`/spec-kitty.implement`, starting with WP01).
- Optional fixes before or during implementation:
  - U1: add the relay-cut and movement edge cases to WP06 T031 or WP07 T034 (edit the WP prompt manually, without renaming it).
  - I1: refine NFR-005 wording with `/spec-kitty.specify`, or record the accepted deviation in plan.md.
  - I2: update `contracts/fidelity-repin.md` Phase 2 for the `source_tree` pin.
  - A1: define `<base>` in WP07 T036 step 4.
  - T1, C1, G1: optional wording, plan-structure and test additions.

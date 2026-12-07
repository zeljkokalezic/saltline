---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: weapon-switching-01M97YPA
mission_id: 01M97YPAHBH8ZXFCSJEE06RG21
generated_at: '2026-12-07T16:28:01.653327+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/weapon-switching-01M97YPA/spec.md
    sha256: 59feba2c79c2410c3b4a59fb9ecedcc9b35ac1318167ec77a11b58d7c2b2e6be
  plan.md:
    path: kitty-specs/weapon-switching-01M97YPA/plan.md
    sha256: 01c91526273ab731077cf70d8d4ea1a5f0c73d9dc4836292d253f331a1eb3121
  tasks.md:
    path: kitty-specs/weapon-switching-01M97YPA/tasks.md
    sha256: 8fd735dfef56d405c4269347d397feb567b76e529818f75eae2845b5e8e77a92
  charter:
    path: .kittify/charter/charter.yaml
    sha256: fdadaf0f93108abe096c2463fd5a1e7c70ca7ab65654b584702f133c1b5acf92
verdict: ready
issue_counts:
  critical: 0
  high: 0
  medium: 2
  low: 7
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
  summary: FR-011 (gamepad LB) has no automated check; it relies only on the owner playtest (SC-001).
- id: A1
  severity: low
  category: ambiguity
  summary: WP07 T036 step 4 requires 'git diff <base> -- ... tests/fixtures src ...' to be empty without defining <base>.
- id: I3
  severity: low
  category: inconsistency
  summary: Prompts of already-approved WP01, WP02, WP04 and WP08 still mention the WP09 re-pin, the Re-pin rule and check:fidelity, which DM-01M98MQ5YWTQBWHP2FG5VVMYYE superseded.
- id: T2
  severity: low
  category: terminology
  summary: The binding-name gate block WP09 T044 replaces is labelled '(NFR-006)', which is the readable-game-modules mission's NFR-006; this mission's NFR-006 is automated coverage of new behaviour.
- id: I4
  severity: low
  category: inconsistency
  summary: tasks.md says new code adds no names of two characters or fewer except i/j/k, but the reference-free gate in WP09 T044 accepts any conventional-list name (x, y, z, dt, t, uv, gl, ...).
---

## Specification Analysis Report

Mission: `weapon-switching-01M97YPA` (Second weapon and weapon switching). This is a **re-analysis after the WP09
replan** (commit `dcd79f4`, DM-01M98MQ5YWTQBWHP2FG5VVMYYE: retire the real-source fidelity comparison instead of
re-pinning it). `plan.md` and `tasks.md` changed since the previous report (2026-12-07T11:06Z), so its input
hashes were stale. `spec.md` and the charter are unchanged.

Artifacts analysed: spec.md, plan.md, tasks.md, the nine WP prompts (WP09 in full), contracts/fidelity-repin.md,
research.md (R1, R2, R15 and the decision table), quickstart.md, lanes.json, and the charter
(`.kittify/charter/charter.md` / `charter.yaml`). WP01–WP08 are approved. WP09 is `planned`.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| U1 | Underspecification | MEDIUM | spec.md:L142-143; tasks/WP03, WP06, WP07 | (Carried over.) Two spec edge cases have no task or check: a switch input must not interrupt holding `E` to cut a relay, and switching while sprinting, crouching or jumping must not change movement. WP03, WP06 and WP07 are already approved. | Add both cases to the owner playtest list at the mission playtest, or file them as follow-up tests. Do not reopen the approved WPs for this alone. |
| I1 | Inconsistency | MEDIUM | spec.md:L185 (NFR-005); contracts/input-bindings.md:L28, L33-36 | (Carried over.) NFR-005 says no switch input is dropped. The contract caps requests at 8 per frame, and sub-notch wheel movement accumulates without starting a switch. | Record the cap and the notch rule as an accepted reading of NFR-005 at acceptance (the matrix evidence for NFR-005), or refine the NFR wording. |
| T1 | Terminology | LOW | spec.md:L63; data-model.md:L11; tasks/WP04, WP07 | (Carried over.) The spec says the HUD shows "pistol"; the label is "P-12 Pistol". | Treat as intended. |
| C1 | Underspecification | LOW | plan.md Project Structure; tasks/WP04 | (Carried over, still open.) The plan's structure omits `scripts/bench-compare.mjs` and `tests/unit/bench-compare.test.js`, which WP04 changed. The replan edited that tree but did not add them. | Add both lines to plan.md Project Structure. |
| G1 | Coverage | LOW | spec.md:L166 (FR-011); tasks/WP06, WP07 | (Carried over.) Gamepad LB is checked by the owner playtest only. | Leave as an owner-playtest item. |
| A1 | Ambiguity | LOW | tasks/WP07 T036 step 4 | (Carried over.) `<base>` is undefined. WP07 is approved, so this only matters if WP07 is reopened. | No action unless WP07 is reworked. |
| I3 | Inconsistency | LOW | tasks/WP01:L84-266; tasks/WP02:L113; tasks/WP04:L139; tasks/WP08:L16 | **New.** Approved WP prompts still describe the plan as it was when they ran: WP09 "re-pins", a README "Re-pin rule", `check:fidelity` "reports findings until the re-pin". They are accurate history, but a reader may take them as current. The WP01 README paragraph they produced is the one WP09 T045 replaces. | No edit to approved WPs. The superseding decision is cited in plan.md, tasks.md, the contract and research R2, which is enough. Mission review should check that README no longer says "re-pin". |
| T2 | Terminology | LOW | tests/unit/binding-names.test.js `describe('the binding-name gate (NFR-006)')`; tasks/WP09 T044 | **New.** That NFR-006 is the readable-game-modules mission's requirement. In this spec, NFR-006 means "automated coverage of new behaviour". The block T044 rewrites would carry the wrong reference into this mission. | Name the new block without the bare ID, for example `the binding-name gate (short names must be conventional)`, or cite `readable-game-modules NFR-006`. The implementer can do this inside T044. |
| I4 | Inconsistency | LOW | tasks.md:L22-24; tasks/WP09 T044 | **New.** The cross-cutting rule for new code allows only `i`/`j`/`k` among short names. The reference-free gate cannot tell new code from old, so it enforces the looser conventional list (which includes `x`, `y`, `z`, `dt`, `t`, `uv`, `gl`, `a`, `b`, `n`, `id`). The stricter rule is enforced only in review. The previous gate did not check new bindings at all, because they had no reference partner, so this is a net tightening. | Accept. Have the README "Bug checks"/naming text (T045) state that the gate enforces the conventional list and that review enforces the stricter rule for new code. |

**Resolved since the previous report:** I2 (the contract lacked the WP09 `source_tree` pin). The replan removed the
re-pin and rewrote contracts/fidelity-repin.md Phase 2 as "retirement", so the mismatch no longer exists.

### Replanned WP09: checks run during this analysis

- **Contract ↔ tasks ↔ prompt agree:** the same five subtasks (T041–T045), the same four rules, the same
  acceptance (0 skipped in the two fidelity files; no `identityEnforced`; no `check:fidelity`; the README
  retirement note and "Bug checks"). `owned_files` match lanes.json lane-a `write_scope`.
  `finalize-tasks --validate-only` passes: no WP changes, one lane, no ownership warnings.
- **The prompt's factual claims, verified against the post-mission lane source (`60ce21d`):**
  - with the four rules added, `biome check --error-on-warnings` over all 74 files exits 0 with **0 warnings and
    42 infos**, matching T041's expectation;
  - the rule groups are correct for Biome 2.6.9 (`noUnresolvedImports` is in `correctness`);
  - `require.resolve('@biomejs/biome/bin/biome')` resolves from both the primary checkout and the lane
    worktree (the package has no `exports` map);
  - the T042 temp-project probe reports exactly the four intended `(file, rule)` pairs at error level, and
    nothing for the clean file; stdin mode does not name rules, as the prompt warns;
  - there are 215 short bindings in `src/game/`, all on the conventional list, so the T044 gate starts at 0.
- **package.json:** removing the `check:fidelity` script touches scripts only. C-002 ("no new npm
  dependencies") holds. The stricter research R15 rule now records this one exception.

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
| FR-008 aim-with-the-pistol | Yes | WP04 (T021) | Playtest only |
| FR-009 keyboard-direct-selection | Yes | WP02 (T007), WP06 (T027), WP07 (T034) | |
| FR-010 keyboard-and-mouse-toggle | Yes | WP06 (T027, T028), WP07 (T034) | |
| FR-011 gamepad-toggle | Yes | WP06 (T027, T031) | Playtest only (G1) |
| FR-012 touch-swap-button | Yes | WP06 (T029), WP07 (T036) | |
| FR-013 draw-time | Yes | WP02 (T008), WP03 (T014), WP07 (T034) | |
| FR-014 switch-cancels-reload-safely | Yes | WP03 (T011), WP04 (T020), WP07 (T034) | |
| FR-015 switching-only-during-play | Yes | WP02 (T007), WP03 (T014), WP06 (T027), WP07 (T034) | |
| FR-016 auto-switch-when-rifle-fully-empty | Yes | WP02 (T009), WP03 (T014), WP07 (T035) | |
| FR-017 restart-refills-both-weapons | Yes | WP02, WP03 (T015), WP04 (T020), WP07 (T035) | |
| FR-018 hud-shows-the-drawn-weapon | Yes | WP03 (T013), WP04 (T022), WP07 (T033) | |
| FR-019 pistol-shot-sound | Yes | WP05 (T024-T026) | |
| FR-020 controls-documented | Yes | WP06 (T030), WP08 (T037) | |
| NFR-001 frame-rate | Yes | WP03, WP04 (T023), WP07 (T036) | Owner-run bench |
| NFR-002 no-per-frame-allocation | Yes | WP02 (T006), WP03 (T016), WP04 (T018), WP05 | |
| NFR-003 rifle-behaviour-unchanged | Yes | WP03 (T016), WP04 (T023), WP07 (T036) | |
| NFR-004 boots-and-stays-playable | Yes | WP01, WP09 (T041–T045), all WPs via `npm run check` | WP09 ends the exception by retirement |
| NFR-005 switch-responsiveness | Yes | WP02, WP03 (T014), WP06 | Wording conflict (I1) |
| NFR-006 automated-coverage-of-new-behaviour | Yes | WP02 (T010), WP07 (T032-T036) | Label clash with the old gate (T2) |
| C-001 look-and-feel | Yes | WP04, WP06 | |
| C-002 no-new-dependencies | Yes | Cross-cutting; WP05; WP09 (scripts-only package.json change) | |
| C-003 owner-playtest-gate | Yes | Every WP's handoff step | WP09: waiver OPEN, owner only |
| C-004 scope-boundary | Yes | WP04 | |
| C-005 existing-bindings-preserved | Yes | WP06 | |
| C-006 handoff-gate | Yes | WP01, WP09, cross-cutting | |

### Charter Alignment Issues

None. Checked against SALT-001 to SALT-009 and the cited directives:

- **SALT-001 / SALT-008:** WP09 closes the WP01 gate exception (DM-01M97Z8SVBGXVST777S1NF1QFW). The tests it
  paused are retired by an owner decision recorded in the ledger (DM-01M98MQ5YWTQBWHP2FG5VVMYYE, supersedes
  DM-01M97Z4Y65683JHP7Z9ABQH305), not skipped silently. `npm run check` must be green with 0 fidelity skips.
- **SALT-005:** WP09 owns no `src/game/**` file. Its throwaway proofs are reverted and checked. The charter's
  restructure rule concerned the finished de-minification. The checker that proved it stays as the record, and
  the charter does not require the checker to stay in the gate.
- **SALT-006 / C-002:** no dependency change; the `package.json` edit is scripts only.
- **SALT-007:** WP09 T045 rewrites the README fidelity section, adds "Bug checks" and updates every reference.
- **SALT-002:** WP09 records its owner playtest/waiver as OPEN and never writes a waiver itself.
- **SALT-009:** `meta.json` reports `"topology": "lanes"`; one lane (lane-a).
- **DIRECTIVE_003 (decision documentation):** the replan is a recorded Decision Moment with the owner's words as
  rationale, and is cited in plan, tasks, contract and research.
- **DIRECTIVE_030 / 041 (test gate, tests as scaffold):** the real-source fidelity tests are deleted because the
  owner retired the invariant they asserted. Their bug-catching role passes to `lint-rules.test.js`, which
  proves each replacement rule fires. No test is deleted to make a failure disappear.

### Unmapped Tasks

None. WP09's T041–T045 map to NFR-004 and C-006 (SALT-001, SALT-008).

### Metrics

- Total Requirements: 32 (20 FR, 6 NFR, 6 C)
- Total Tasks: 9 work packages, 45 subtasks (T001–T045)
- Coverage: 100% (32 of 32 requirements have at least one task)
- Ambiguity Count: 1 (A1)
- Duplication Count: 0
- Critical Issues Count: 0

Other checks: no placeholders (TODO, TKTK, ???, TBD) in the mission markdown, and no `#<number>` text in
tasks/*.md that would trip the issue-matrix gate.

### Next Actions

- No CRITICAL or HIGH findings: WP09 can be implemented (`spec-kitty agent action implement WP09 --agent <name>`).
- Optional, inside WP09 at no extra cost: T2 (do not carry the `NFR-006` label into the new gate block) and I4
  (state in the README which naming rule the gate enforces).
- Before acceptance: U1 (add the two edge cases to the owner playtest), I1 (record how NFR-005 is read, with the
  cap and notch rule as evidence), C1 (one-line plan.md structure fix).
- No action: T1, G1, A1, I3 (approved-WP history).

---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: behaviour-safety-net-01M8YJY4
mission_id: 01M8YJY4Q4W3BBN8QKJ5PV3SRM
generated_at: '2026-12-03T20:17:59.279925+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/behaviour-safety-net-01M8YJY4/spec.md
    sha256: cc7b4478c7d824f26396b5a05ff9e121e865795874f71d7fc5ffb51855dcc996
  plan.md:
    path: kitty-specs/behaviour-safety-net-01M8YJY4/plan.md
    sha256: 4e767d7921c4ef152d6e7f5c0bdcfede39cb8e22891eac2b5abcd67719bfa46c
  tasks.md:
    path: kitty-specs/behaviour-safety-net-01M8YJY4/tasks.md
    sha256: c6ece87abed2fa5f3341c75cbc0f8ab2fecdbd271f663190e983c901644e30d5
  charter:
    path: .kittify/charter/charter.yaml
    sha256: 5a054e5b26ad67491a472f3b77822519273f8ae7efcbc68ca70f79e001afe3d0
verdict: ready
issue_counts:
  critical: 0
  medium: 2
  high: 0
  low: 3
  info: 0
findings:
- id: U1
  severity: medium
  category: underspecification
  summary: Movement replay assumes no unseeded randomness, but enemy engagement during the walk to a relay is not ruled out and no fallback is defined if enemies attack or the relay cannot be cut.
- id: A1
  severity: medium
  category: ambiguity
  summary: NFR-003 'at least one visual and one gameplay change per test' is ambiguous; tasks (T027) interpret it as at least 2 visual + 2 gameplay changes overall.
- id: D1
  severity: low
  category: duplication
  summary: Change-detection evidence appears in both WP02 T010 (one scratch change) and WP05 T027 (formal 3/3 evidence).
- id: C1
  severity: low
  category: consistency
  summary: Resolved by the owner's 2026-12-04 amendment — the commit hook was dropped entirely; commits run no checks and the README suggests the post-commit comparison run.
- id: P1
  severity: low
  category: assignment
  summary: WP05 runs test evidence (deliberate changes, reliability and timing runs) but is assigned curator-carla, a documentation/doctrine profile.
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| U1 | Underspecification | MEDIUM | spec.md FR-005, C-003; research.md R7; WP03 T014 | The movement replay must be exact, and research R7 says movement avoids unseeded randomness. That holds for the player's weapon, but walking to a relay could alert enemies, and enemy attacks or game-flow waves (`waveHot`, `pursuitT`) may involve unseeded paths (`Math.random` also appears in combat/impact code near char ~1,160,000). WP03 requires 10/10 identical runs, which would catch it, but no fallback is defined. | In WP03 T014, also assert `enemies.list[*].mode` stays non-attacking and the player's `health` is unchanged during the movement replay; if engagement can't be avoided, shorten the path or record that the replay stops before contact. |
| A1 | Ambiguity | MEDIUM | spec.md NFR-003; tasks.md T010, T027; SC-001 | "Each new test fails ... (at least one visual and one gameplay change per test)" can be read as every scene/replay needing both a visual and a gameplay change. Tasks use ≥ 2 visual + 2 gameplay changes overall, matching SC-001 (≥ 4). | Treat the tasks' reading as authoritative: each new test is shown failing on at least one relevant change (visual for scenes, gameplay for replays), ≥ 4 changes in total. Optionally reword NFR-003. |
| D1 | Duplication | LOW | WP02 T010, WP05 T027 | Change-detection evidence appears twice. | Keep both: WP02's is a smoke proof while building; WP05's is the recorded 3/3 evidence. No change needed. |
| C1 | Consistency | LOW | contracts/post-commit-check.md; spec FR-012 | **Resolved** by the owner's 2026-12-04 amendment: the commit hook was dropped, commits run no checks, and the README (WP05 T025) states the suggested post-commit comparison run so a green commit is not mistaken for a green check. | None. |
| P1 | Assignment | LOW | WP05 frontmatter `agent_profile: curator-carla` | WP05 runs builds, deliberate-change experiments and timing measurements as well as writing the README. | Consider `implementer-ivan` or `frontend-freddy` for WP05, or split README writing from evidence collection. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 fixed-scene-screenshots | Yes | T001–T004, T007 | |
| FR-002 reference-comparison-tolerance | Yes | T008 | |
| FR-003 failure-evidence-screenshots | Yes | T010 | |
| FR-004 explicit-reference-refresh | Yes | T009, T018 | `test:refresh` in WP04 |
| FR-005 movement-replay | Yes | T014, T016, T017 | see U1 |
| FR-006 firing-replay | Yes | T015, T016, T017 | |
| FR-007 replay-failure-detail | Yes | T012, T013, T016 | |
| FR-008 proven-to-catch-changes | Yes | T010, T027 | see A1, D1 |
| FR-009 part-of-full-check | Yes | T018 | |
| FR-010 faster-boot-check | Yes | T006, T011 | |
| FR-011 format-lint | Yes | T019, T020, T023 | |
| FR-012 post-commit-suggestion | Yes | T018, T025 | amended 2026-12-04: no hook; README suggests the run after commit |
| FR-013 readme | Yes | T025 | |
| NFR-001 screenshot-stability | Yes | T008, T026 | |
| NFR-002 replay-stability | Yes | T017, T026 | |
| NFR-003 change-detection | Yes | T010, T027 | see A1 |
| NFR-004 boot-check-speed | Yes | T011, T028 | |
| NFR-005 full-check-speed | Yes | T024, T028 | |
| NFR-006 post-commit-check-speed | Yes | T024 | no hook timing; commits run nothing |
| NFR-007 dependency-footprint | Yes | T019 | Biome only (+1) |
| NFR-008 reference-size | Yes | T009 | |
| C-001 game-untouched | Yes | T005, T023, T029 | fidelity hashes rechecked |
| C-002 use-game-hooks | Yes | T001–T004 | |
| C-003 exact-where-possible | Yes | T012, T014 | |
| C-004 no-ci | Yes | T018 | no commit hook either (amended) |
| C-005 existing-toolchain | Yes | T006, T019 | |
| C-006 owner-playtest | Yes | T029 | |

**Charter Alignment Issues:** None. SALT-001 (full check stays the gate), SALT-002 (T029), SALT-005/C-001 (fidelity hashes rechecked after the reformat, T023), SALT-006/DIRECTIVE_051 (T019 supply-chain checks for one dependency), SALT-007 (T025), SALT-008 (commits run no checks; post-commit run suggested), SALT-009 (lanes topology, no coordination branch) and DIRECTIVE_041 (T010, T027) are all addressed.

**Unmapped Tasks:** None. Every T001–T029 maps to at least one FR/NFR/C.

**Ownership:** No overlapping `owned_files`. WP02 owns `playwright.config.js`, including the `replay` project whose spec WP03 delivers in parallel (WP02 documents the "no tests found" interim). WP04 owns `package.json`, the lockfile and the existing owned code for the one-time reformat, and depends on WP02 and WP03.

**Metrics:**

- Total Requirements: 27 (13 FR, 8 NFR, 6 C)
- Total Tasks: 29 subtasks in 5 work packages
- Coverage %: 100 % (27/27 requirements with ≥ 1 task)
- Ambiguity Count: 1
- Duplication Count: 1
- Critical Issues Count: 0

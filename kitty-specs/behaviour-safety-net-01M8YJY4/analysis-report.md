---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: behaviour-safety-net-01M8YJY4
mission_id: 01M8YJY4Q4W3BBN8QKJ5PV3SRM
generated_at: '2026-12-04T00:23:52.368341+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/behaviour-safety-net-01M8YJY4/spec.md
    sha256: e4408793ebe172a3712af4ff347c654958de7da87169c2a8979bb119a1ed2408
  plan.md:
    path: kitty-specs/behaviour-safety-net-01M8YJY4/plan.md
    sha256: ee3d836591338f108bc3cada64b41f9dbaa5ba4eccb1cd82d922e02efce8146b
  tasks.md:
    path: kitty-specs/behaviour-safety-net-01M8YJY4/tasks.md
    sha256: f822fd4ff0a0c43f1f427304ee1937faafee82576df273fe8cc50b62832ef2f9
  charter:
    path: .kittify/charter/charter.yaml
    sha256: 5a054e5b26ad67491a472f3b77822519273f8ae7efcbc68ca70f79e001afe3d0
verdict: ready
issue_counts:
  high: 0
  critical: 0
  low: 3
  medium: 2
  info: 0
findings:
- id: U1
  severity: medium
  category: underspecification
  summary: Movement replay assumes no unseeded randomness, but enemy engagement en route to a relay is not ruled out and no fallback is defined if enemies attack or the relay cannot be cut.
- id: A1
  severity: medium
  category: ambiguity
  summary: NFR-003 'at least one visual and one gameplay change per test' is ambiguous; T027 reads it as at least 2 visual + 2 gameplay changes overall.
- id: D1
  severity: low
  category: duplication
  summary: 'Deliberate-change evidence appears twice: WP02 T010 (smoke proof) and WP05 T027 (recorded 3/3 evidence).'
- id: C1
  severity: low
  category: consistency
  summary: "Residual 'hook' terminology: WP04 prompt filename still reads 'check-wiring-biome-hook' and spec.md status is still Draft, though no commit hook exists (C-004 amendment)."
- id: I1
  severity: low
  category: inconsistency
  summary: Subtask numbering skips T021 and T022 (T020 then T023); the index documents 27 subtasks, not the 29 implied by the highest ID.
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| U1 | Underspecification | MEDIUM | spec.md FR-005, C-003; plan.md IC-03 risks; tasks.md T014 | The movement-and-interaction replay is compared exactly and must avoid unseeded randomness. Walking to the nearest relay can alert enemies, and combat/impact paths use `Math.random`; no fallback is defined if the relay cannot be cut or the player is hit. WP03's 10/10 stability run would expose this, but only after implementation. | In WP03 T014, also assert `enemies.list[*].mode` stays non-attacking and `health` is unchanged through the replay; if engagement cannot be avoided, shorten the path or record that the replay stops before contact. |
| A1 | Ambiguity | MEDIUM | spec.md NFR-003; tasks.md T010, T027; SC-001 | "Each new test fails ... (at least one visual and one gameplay change per test)" can be read as every scene/replay needing both a visual and a gameplay change. Tasks read it as ≥ 2 visual + 2 gameplay changes overall, matching SC-001 (≥ 4). | Treat the tasks' reading as authoritative (each test caught by at least one relevant change, ≥ 4 total); optionally reword NFR-003 to say "at least one relevant deliberate change per new test, at least two visual and two gameplay changes overall". |
| D1 | Duplication | LOW | tasks.md T010 (WP02), T027 (WP05) | Deliberate-change evidence is produced twice. | Keep both: WP02's is an in-build smoke proof; WP05's is the recorded 3/3 evidence. No change needed. |
| C1 | Consistency | LOW | tasks/WP04-check-wiring-biome-hook.md (filename); spec.md line 5 (`Status: Draft`) | The commit hook was dropped by the 2026-12-04 amendment (C-004, DM-01M8YMM2X8CZTJJPJ7XTQKCPHW), yet the WP04 prompt filename still contains "hook" and spec.md still reports Draft status. Content is correct; only labels drift. | Optionally rename the WP04 prompt file (keeping the recorded filename in events) and set spec.md status to reflect confirmed decisions. Cosmetic; not blocking. |
| I1 | Inconsistency | LOW | tasks.md Subtask Index | Subtask IDs run T001–T020 then jump to T023–T029: 27 subtasks, gaps at T021/T022. Traceability is still complete, but the gap invites "missing task" questions. | Add a one-line note that T021/T022 were merged/removed during task authoring, or renumber if a tighter sequence is wanted. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 fixed-scene-screenshots | Yes | T001–T004, T007 | driver + four scenes |
| FR-002 reference-comparison-tolerance | Yes | T008 | measured worst diff + margin |
| FR-003 failure-evidence-screenshots | Yes | T010 | actual/expected/diff images |
| FR-004 explicit-reference-refresh | Yes | T009, T018 | `test:refresh` script |
| FR-005 movement-and-interaction-replay | Yes | T014, T016, T017 | see U1 |
| FR-006 firing-replay | Yes | T015, T016, T017 | tolerance comparison |
| FR-007 replay-failure-detail | Yes | T012, T013, T016 | per-value mismatch output |
| FR-008 safety-net-proven | Yes | T010, T027 | see A1, D1 |
| FR-009 part-of-full-check | Yes | T018 | `check` script |
| FR-010 faster-boot-check | Yes | T006, T011 | parallel projects/workers |
| FR-011 format-and-lint | Yes | T019, T020, T023 | Biome, exclusions, one-time reformat |
| FR-012 post-commit-suggestion | Yes | T018, T024, T025 | no hook; README suggests `npm run check` after commit |
| FR-013 readme | Yes | T025 | commands, failures, refresh |
| NFR-001 screenshot-stability | Yes | T008, T026 | 10/10 consecutive |
| NFR-002 replay-stability | Yes | T017, T026 | 10/10 including ≥ 3 under load |
| NFR-003 change-detection | Yes | T010, T027 | see A1 |
| NFR-004 boot-check-speed | Yes | T011, T028 | < 60 s |
| NFR-005 full-check-speed | Yes | T024, T028 | < 3 min clean build |
| NFR-006 post-commit-check-speed | Yes | T018, T024 | < 3 min; commits run nothing |
| NFR-007 dependency-footprint | Yes | T019 | Biome only (+1 dev dep, exact pin, audit) |
| NFR-008 reference-size | Yes | T009 | ≤ 5 MB |
| C-001 game-untouched | Yes | T005, T023, T029 | fidelity hashes unchanged |
| C-002 use-game-hooks | Yes | T001–T004 | no test-only game code |
| C-003 exact-where-possible | Yes | T012, T014 | exact movement replay, tolerances only elsewhere |
| C-004 no-ci | Yes | T018, T024 | no CI, no commit hook |
| C-005 existing-toolchain | Yes | T006, T019 | Vite/Vitest/Playwright/npm + Biome |
| C-006 owner-playtest | Yes | T029 | checklist or recorded waiver |

**Charter Alignment Issues:** None.

- SALT-001: full check remains the handoff gate (T018, WP05 evidence).
- SALT-002: T029 hands off the owner playtest checklist or records a waiver.
- SALT-003: no render-path change; `npm run bench` untouched (out of scope).
- SALT-004: screenshot tests guard look-and-feel from now on (T007–T009).
- SALT-005: no game/page edits; fidelity hashes rechecked after reformat (T005, T023, T029).
- SALT-006 / DIRECTIVE_051: one new dev dependency, exact pin, ≥ 7 days old, signature audit (T019).
- SALT-007: README updated (T025).
- SALT-008: commits run no checks; the post-commit comparison run is documented as suggested, not enforced (T024, T025).
- SALT-009: `meta.json` topology is `lanes`, mission on `feat/behaviour-safety-net`; no coord topology.
- DIRECTIVE_041: each new test shown failing on a deliberate change (T010, T027).

**Unmapped Tasks:** None. Every subtask T001–T020 and T023–T029 maps to at least one FR/NFR/C.

**Ownership:** No overlapping `owned_files` across WP01–WP05. WP02 and WP03 are marked parallel with disjoint file sets; WP04 owns the shared config/lockfile and the one-time reformat, landing after WP02/WP03.

**Metrics:**

- Total Requirements: 27 (13 FR, 8 NFR, 6 C)
- Total Tasks: 27 subtasks across 5 work packages (IDs skip T021/T022; see I1)
- Coverage %: 100 % (27/27 requirements with ≥ 1 task)
- Ambiguity Count: 1
- Duplication Count: 1
- Critical Issues Count: 0

## Next Actions

No CRITICAL or HIGH issues. Two MEDIUM findings (U1, A1) are judgment calls that WP03/WP05 can absorb during implementation without artifact changes:

1. U1 — in WP03 T014, add assertions that enemies stay non-attacking and health is unchanged during the movement replay; define the fallback if the relay cannot be cut.
2. A1 — treat the tasks' reading of NFR-003 (≥ 2 visual + 2 gameplay changes overall) as authoritative during WP05 evidence recording.
3. LOW items (D1, C1, I1) need no action before implementation; they are bookkeeping notes.

Proceed with `/spec-kitty.implement` once the report is recorded.

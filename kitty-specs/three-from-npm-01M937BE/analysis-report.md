---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: three-from-npm-01M937BE
mission_id: 01M937BEXQNZ9DN5Q8VE05JFZJ
generated_at: '2026-12-05T14:24:42.780014+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/three-from-npm-01M937BE/spec.md
    sha256: 638c2e8ebe1f01f0ff1664023b468008d2969af6802ebf781c63429b33f057db
  plan.md:
    path: kitty-specs/three-from-npm-01M937BE/plan.md
    sha256: 2d676d9a58028aea34637ddc36789a8c2581a2cc72f9b19b1e225f89cbb4af20
  tasks.md:
    path: kitty-specs/three-from-npm-01M937BE/tasks.md
    sha256: 17f78135c2193333c700b9039e78f4d1f564f33608e31c46cce2b6845b9c0fab
  charter:
    path: .kittify/charter/charter.yaml
    sha256: fdadaf0f93108abe096c2463fd5a1e7c70ca7ab65654b584702f133c1b5acf92
verdict: ready
issue_counts:
  high: 0
  medium: 2
  low: 3
  critical: 0
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: contracts/build-output.md allows the stats fixture to be refreshed by npm run test:refresh; WP01 and refresh-protocol rule 3 say test:refresh never refreshes stats.
- id: U1
  severity: medium
  category: underspecification
  summary: NFR-004 size budget (+10%) has no pre-implementation estimate; the {THREE:lt} value uses disable tree-shaking, and no fallback beyond 'report to owner' is defined.
- id: C1
  severity: low
  category: charter
  summary: SALT-002 closure for WP01, WP02, WP03, WP05 and WP06 relies on five owner playtest waivers; allowed by the charter, but the owner should expect five waiver requests.
- id: I2
  severity: low
  category: inconsistency
  summary: 'Render-stats fixture fields differ: data-model.md lists {scene, url, recordedFrom, calls, tris}; WP01 adds frame.'
- id: R1
  severity: low
  category: risk
  summary: npm run test:refresh refreshes the replay project including movement.json, which FR-008 forbids; the guard is only prose in refresh-protocol.md, the README and WP05's audit.
---

## Specification Analysis Report

**Mission**: `three-from-npm-01M937BE` · **Branch**: `feat/three-from-npm` · **Analysed**: spec.md, plan.md, tasks.md and
WP01–WP06, with data-model.md, research.md, quickstart.md, the contracts and `.kittify/charter/charter.md` for context.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | contracts/build-output.md "Render stats check → Record"; tasks/WP01 T003; contracts/refresh-protocol.md rule 3 | The contract says the stats fixture may be refreshed by `npm run test:refresh` "only per refresh-protocol.md". WP01 says `test:refresh` intentionally does **not** refresh stats. | Change the contract wording: the stats fixture is refreshed only with `STATS_REFRESH=1 STATS_BUILD=…`, never by `test:refresh`. |
| U1 | Underspecification | MEDIUM | spec.md NFR-004; plan.md Performance Goals; research.md A8; tasks/WP04 T017/T019 | The size budget (≤ 1,531,183 bytes) is only checked after the swap. The namespace is passed as a value (`{THREE:lt}`), so the bundler keeps all of three.js, and Vite's minifier output size relative to esbuild's is unknown. If the build is over budget, WP04 only says "report to the owner". | Optional: have WP04 T017 record the size before committing the swap commit, and note the likely owner options (accept and amend NFR-004, or change minifier settings). This is a judgement call, so it isn't blocking. |
| C1 | Charter | LOW | tasks/WP01, WP02, WP03, WP05, WP06 Definition of Done; charter SALT-002 | Five WPs have no player-facing change and close with an owner playtest **waiver**. The charter allows this (SALT-002: "or explicitly waived"), but it means five waiver requests. | None required. You may grant one blanket waiver up front for the no-player-change WPs, to be recorded in each WP. |
| I2 | Inconsistency | LOW | data-model.md "Render-stats baseline"; tasks/WP01 T002 | WP01's fixture adds a `frame` field that data-model.md doesn't list. | Add `frame` to data-model.md, or drop it from WP01. Either is harmless. |
| R1 | Risk | LOW | package.json `test:refresh`; contracts/refresh-protocol.md rules 1, 3; tasks/WP05 T026 | `npm run test:refresh` runs `REPLAY_REFRESH=1` on the whole replay project, so it would also rewrite `tests/replays/movement.json`. Nothing technical stops that. The guard is the protocol text, the README (WP05) and the after-the-fact audit (WP05 T026). | Acceptable for this mission, because the audit catches it. A later mission could split `test:refresh` per project. |

### Coverage Summary

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 baseline-check-on-main | Yes | T001 | Detached worktree at 6cc35fd |
| FR-002 three-from-npm-package | Yes | T010, T017 | Pin in WP02; used from WP04 |
| FR-003 embedded-copy-removed | Yes | T012, T014, T017 | Removed from the module (WP03), file deleted (WP04) |
| FR-004 addon-from-same-package | Yes | T012, T014 | Named import `mergeGeometries` |
| FR-005 exactly-one-copy | Yes | T019, T021 | Warning-text marker; dev network check |
| FR-006 readable-three-names | Yes | T013, T015, T016 | `THREE.*` |
| FR-007 rest-of-game-unchanged | Yes | T014, T016, T018 | Regeneration test replaces the byte check |
| FR-008 movement-replay-unrefreshed | Yes | T021, T026 | Audit in WP05 |
| FR-009 screenshot-refresh-signoff | Yes | T021, T026 | Refresh protocol |
| FR-010 refresh-separate-commit | Yes | T020 (swap commit rule), T026 | |
| FR-011 stop-on-non-official | Yes | T012, T013, T015, T021 | Fail-closed generator |
| FR-012 runtime-adjustments-preserved | Yes | T013, T021 | ShaderChunk mutation; one copy |
| FR-013 lint-warnings-enforced | Yes | T006–T009 | |
| FR-014 frame-driver-mouse-note | Yes | T030–T032 | Planning-branch WP |
| FR-015 owner-benchmark | Yes | T025 (T004 baseline stats) | |
| FR-016 owner-playtest | Yes | T022 | |
| FR-017 readme-and-decision-note | Yes | T027–T029 | |
| NFR-001 unchanged-look | Yes | T021, T023 | |
| NFR-002 unchanged-play | Yes | T021, T023 | |
| NFR-003 no-frame-rate-regression | Yes | T002–T004, T025 | Bench median and p99; stats exact |
| NFR-004 download-size | Yes | T017, T019, T024 | See U1 |
| NFR-005 check-speed | Yes | T005, T024 | |
| NFR-006 dependency-footprint | Yes | T010, T019 | |
| NFR-007 lint-cleanliness | Yes | T006–T009 | |
| C-001 to C-007 | Yes | mapped to WP02–WP05 | |

**Charter alignment**:
- SALT-001: full check before every handoff.
- SALT-002: a playtest in WP04, waivers elsewhere (C1).
- SALT-003: bench plus exact stats.
- SALT-004: CSS byte checks kept.
- SALT-005: exact pin, generated module, refresh protocol.
- SALT-006: one dependency, with a supply-chain record.
- SALT-007: WP05 README.
- SALT-008: no planned gate skips.
- SALT-009: topology `lanes`, verified.
- DIRECTIVE_033: staging by name in every WP.
- DIRECTIVE_051: research R5 plus WP02 T010.

No charter conflicts.

**Unmapped tasks**: none. Every T001–T032 belongs to exactly one WP, and every WP has `requirement_refs`.

**Ordering check**: WP04 depends on WP01 (stats fixture first), WP02 (dependency) and WP03 (module). WP05 depends
on WP04. The baseline (T001) runs on a detached worktree, so it doesn't depend on lane order. WP06 is in
`lane-planning`. There are no contradictions.

### Metrics

- Total requirements: 31 (17 FR, 7 NFR, 7 C)
- Total tasks: 32 subtasks in 6 WPs
- Coverage: 100% (31/31 requirements have at least one task)
- Ambiguity count: 0 (no vague adjectives without thresholds; no placeholders)
- Duplication count: 0
- Critical issues: 0; high: 0

### Next Actions

- No CRITICAL or HIGH findings, so implementation may proceed (`/spec-kitty.implement` or
  `/spec-kitty-implement-review`).
- Suggested small fixes before implementing (they don't block): I1 (one sentence in contracts/build-output.md) and
  I2 (one field in data-model.md). U1 is optional: a size note in WP04.

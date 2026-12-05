# Saltline Project Charter

Saltline is a three.js r180 WebGL browser game, originally captured unmodified
from a Claude artifact as one self-contained `index.html` (commit `c27501f`).
The goal is to modify and expand the game. The first structural step is moving
to a source layout: game JS/CSS in modules, three.js as a pinned npm
dependency, Vite as dev server and bundler, Vitest + Playwright for checks.

Authoritative policy lives in `charter.yaml` (`governance` + `directives`
SALT-001..008). This file is the human-readable companion; its Policy Summary
is what agents see first at each workflow action.

## Policy Summary

- SALT-001 (error): The game must boot and stay playable. Before handoff: build succeeds, unit tests pass, Playwright smoke check shows the page boots, WebGL renders, the game reaches its playable state, zero console errors; handoff says exactly how to playtest.
- SALT-002 (error): A work package is done only after the owner playtests it or explicitly waives the playtest (waiver and reason recorded).
- SALT-003 (error): No frame-rate regression. Target steady 60 fps on mid-range desktop, playable on mobile/weak GPUs. Render-path changes report before/after frame time and draw calls/triangles; no per-frame allocations in hot paths; dispose removed GPU resources.
- SALT-004 (warn): Preserve the look and feel (dark port-authority signage meets film title card). Reuse the existing CSS tokens (ink/bone/signal/rust/steel/alarm) and fonts (Big Shoulders Display, Barlow Condensed, IBM Plex Mono); no new colours/fonts without owner approval.
- SALT-005 (error): The restructure out of the single captured file is behaviour-preserving. Never mix gameplay changes into restructuring work; upgrading three.js past r180 is a separate decision.
- SALT-006 (warn): Output is a static, offline-capable site with no backend; Google Fonts is the only runtime network dependency. New npm dependencies need a stated reason and a supply-chain check; prefer none.
- SALT-007 (warn): Keep README.md current (install, dev, build, test, play, controls) and record material decisions as short notes.
- SALT-008 (info): Skipping any gate requires the owner's explicit approval, recorded with the reason.
- SALT-009 (warn): Create Spec Kitty missions from a feature branch, never from main, and always pass `--topology lanes` to `mission create` (a feature branch alone still gave coord on 2026-12-05). Commit Spec Kitty setup files first. Right after create and before the first implement claim, check meta.json says `"topology": "lanes"`; if it says `"coord"`, recreate the mission.

## Stack

- JavaScript ES modules, HTML, CSS; three.js r180 (pinned); Vite; Node.js/npm.
- Tests: Vitest for extracted pure game logic (rules, scoring, state, spawning,
  maths); Playwright headless boot smoke check. Test-first is not mandated;
  tests protect behaviour rather than mirror implementation.
- TypeScript is not adopted; adopting it later is an explicit decision.

## Risk Priorities

1. Game fails to load or becomes unplayable/unfinishable.
2. Frame rate drops.
3. Look-and-feel drift.

## Review

Solo project: the owner is the single approver. Reviews check gameplay
correctness, performance impact and visual consistency, and explicitly flag
any change to frame budget, render loop, asset size or UI styling.

## Selected Doctrine

- Paradigm: brownfield-onboarding (understand the captured code before restructuring it).
- Directives: DIRECTIVE_001 (architectural integrity), 003 (decision
  documentation), 024 (locality of change), 030 (test quality gate), 033
  (targeted staging), 041 (tests as scaffold), 051 (supply-chain install safety).
- Doctrine gaps encoded as project directives: frame-rate budget (SALT-003),
  visual-style consistency (SALT-004), human playtest gate (SALT-002).
  Candidates for later extraction into reusable doctrine.

## Amendments and Exceptions

The owner amends this charter via `/spec-kitty.charter`; changes are committed
as `chore(charter): ...`. Gate exceptions follow SALT-008.

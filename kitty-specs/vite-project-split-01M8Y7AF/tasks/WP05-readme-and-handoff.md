---
work_package_id: WP05
title: README and owner handoff
dependencies:
- WP03
- WP04
requirement_refs:
- C-005
- FR-011
- FR-012
- NFR-006
planning_base_branch: feat/vite-project-split
merge_target_branch: feat/vite-project-split
branch_strategy: Planning artifacts for this mission were generated on feat/vite-project-split. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/vite-project-split unless the human explicitly redirects the landing branch.
subtasks:
- T020
- T021
- T022
phase: Phase 4 - Polish and handoff
history:
- at: '2026-12-03T15:22:11Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: comms-cleo
authoritative_surface: README.md
create_intent: []
execution_mode: code_change
model: ''
owned_files:
- README.md
agent: claude
role: communicator
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP05 – README and owner handoff

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile specified in the frontmatter (or any user-defined profile), and behave according to its guidance before parsing the rest of this prompt.

- **Profile**: `comms-cleo`
- **Role**: `communicator`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and select the best match for this work package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/vite-project-split`
- **Final merge target for completed work**: `feat/vite-project-split`
- **Actual execution workspace is resolved later**: `/spec-kitty.implement` decides the lane workspace path from `lanes.json` and records the lane branch in `base_branch`.
- **If the resolved workspace differs from your expectation**: trust the path printed by `spec-kitty agent action implement`; do not manually create a different worktree.
- **If human instructions contradict these fields**: stop and resolve the intended landing branch before working.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) or the Activity Log below. Address every feedback item and log what you changed.

---

## Objectives & Success Criteria

Make the project self-explanatory and hand the owner exactly what they need to close the mission (C-005, SALT-002):

- `README.md` rewritten for the Vite project: what Saltline is, requirements, setup, everyday commands, checks, benchmark, URL settings, **controls**, project layout, dependency reasons, and where the original capture lives.
- Controls and URL settings are taken **from the game script**, not invented.
- Final `npm run check` passes; built size checked against NFR-006; clone-to-play in ≤ 3 commands (SC-001).
- An owner playtest + bench checklist recorded in the Activity Log and summarised in the README's "Verifying a change" section.

Requirements: FR-011, FR-012, NFR-006, C-005.

## Context & Constraints

Read first:
- Current `README.md` (describes the captured artifact; facts about fonts and the capture date are still true and should be kept, reworded).
- `.kittify/charter/charter.md` — SALT-001/002/003/007.
- `kitty-specs/vite-project-split-01M8Y7AF/quickstart.md`, `contracts/npm-scripts.md`, `contracts/bench-compare.md`.
- WP01 Activity Log (Node version, dependency versions and reasons), WP03 and WP04 Activity Logs (check/bench behaviour).

Audience: the owner today and future agents. Plain, direct, short sections. No marketing tone.

## Subtasks & Detailed Guidance

### Subtask T020 – Extract controls and URL settings from the game script

- **Purpose**: SALT-007 requires accurate controls documentation.
- **Steps**:
  1. Search `public/game/saltline.js` for input bindings: key codes/`e.code` strings (`"KeyW"`, `"Space"`, `"ShiftLeft"`, `"KeyR"`, `"Escape"`, …), `pointerlock`, mouse buttons, touch controls (the CSS `/* touch controls */` section and the touch UI markup the script builds), and any in-game help/controls screen text (HTML templates in the script are readable — e.g. search for `"<dt>"`, `"controls"`, `"Move"`, `"Sprint"`).
  2. Prefer the game's own controls/help text if it exists; otherwise derive from bindings. Note anything uncertain as "(from code, unverified)" for the owner to confirm in playtest.
  3. URL settings (from research.md, verify in code): `seed` (default 4207), `q`, `noaudio`, `autostart`, `shot`, `bench` / `#bench`. List valid `q` preset names by finding the quality preset table.
  4. Record the raw findings (with search terms used) in the Activity Log.
- **Files**: none (findings feed T021).

### Subtask T021 – Rewrite `README.md`

- **Outline** (adapt wording, keep it concise):
  1. **Saltline** — one paragraph: three.js r180 WebGL game; procedural world; plays in any WebGL2 browser.
  2. **Requirements** — Node (version from `.nvmrc`, via nvm), a WebGL2-capable browser.
  3. **Get started** — `nvm install && npm ci --ignore-scripts` · `npx playwright install chromium` (only for checks) · `npm run dev`. Keep clone-to-play ≤ 3 commands (SC-001): `nvm install`, `npm ci --ignore-scripts`, `npm run dev`.
  4. **Commands** — table from `contracts/npm-scripts.md`.
  5. **Verifying a change** (charter gate) — `npm run check`; then playtest checklist (below); for render-path changes, `npm run bench`.
  6. **Playing** — controls (T020), URL settings table.
  7. **Project layout** — tree from plan.md; explain that `public/game/saltline.js` is the minified original bundle (three.js + game), served verbatim and guarded by `tests/unit/fidelity.test.js`; untangling it is future work.
  8. **Dependencies** — the three dev dependencies, one-line reason each, install with `--ignore-scripts` (DIRECTIVE_051).
  9. **The original capture** — captured 2026-11-30 from a Claude artifact; full single-file page at `git show c27501f:index.html`; `node scripts/extract-capture.mjs --page <dir>` recreates it. Fonts: Google Fonts is the only network dependency; works offline with fallbacks.
  10. **Project governance** — pointer to `.kittify/charter/charter.md`.
- **Files**: `README.md` (rewrite).

### Subtask T022 – Final gate, size check, owner checklist

- **Steps**:
  1. Clean run: `rm -rf node_modules dist test-results && npm ci --ignore-scripts && npm run check` — record the tail.
  2. NFR-006: sum bytes of `dist/index.html`, `dist/game/saltline.js`, `dist/assets/*.css` vs. 1,424,625 (captured page). Must be ≤ 1,495,856 (+5%). Record numbers.
  3. Write the **owner checklist** into the Activity Log (and summarise in the README's "Verifying a change"):
     - `npm run dev`, open the URL: title screen, menus and fonts look the same as `git show c27501f:index.html` opened directly in the browser; the "Version 8" banner is gone.
     - Play a full round: movement, look, fire, any special actions (list from T020), pause menu, settings (change FOV/volume/quality, reload: settings persist), death/restart, a win/objective completion if reachable.
     - Touch device or browser device-emulation: touch controls and safe areas.
     - `npm run bench` on your GPU: verdict PASS (frame ≤ +5%, ready ≤ +10%).
     - Offline: disable network after `npm run preview` loads once → reload; game still boots with fallback fonts.
  4. Move the WP to review per the normal workflow; the mission closes only after the owner reports the playtest (or explicitly waives it, SALT-008).

## Test Strategy

No new tests. Evidence: clean `npm run check` output, size numbers, and the checklist.

## Risks & Mitigations

- **Inaccurate controls** → derived from code with search terms logged; uncertain items flagged for the owner.
- **README drift from scripts** → copy command names from `package.json`, not memory.

## Review Guidance

- Every command in the README exists in `package.json` and works.
- Controls/URL settings are traceable to code (Activity Log).
- Original capture instructions work (`git show c27501f:index.html`).
- Clean-install `npm run check` evidence and NFR-006 numbers present.

## Activity Log

> Append entries at the END, oldest first: `- YYYY-MM-DDTHH:MM:SSZ – <agent_id> – <action>`

- 2026-12-03T15:22:11Z – system – Prompt created.

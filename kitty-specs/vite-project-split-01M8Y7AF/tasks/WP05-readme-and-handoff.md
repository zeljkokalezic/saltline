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
- 2026-12-03T17:34:37Z – claude – shell_pid=240359 – T020 findings (public/game/saltline.js, byte offsets; search terms: URLSearchParams, params\., code===, keydown, <kbd, <dt>, touchstart, getGamepads, localStorage, Pr={). Controls: the game's own Controls panel templates $C (keyboard/mouse, ~1359.4k), ZC (touch) and the panel's gamepad note (~1363k), plus title-screen legend; key map h_ at 1217410: WASD move, Space jump, Shift L/R sprint, C/Ctrl L/R crouch, R reload, E interact (hold = cut relay), F/V melee, Esc/P pause, Q 'alt' (no reader found anywhere in the script), Enter/NumpadEnter fire, arrows/IJKL turn. Mouse (v_ at 1217875): button 0 fire, 2 aim, 1 melee; click requests pointer lock, drag-look fallback when lock fails. Gamepad (standard mapping): 0 A jump, 1 B crouch, 2 X reload, 3 Y interact, 5 RB melee, 6 LT aim, 7 RT fire, 9 Start pause, 10 L3 sprint, 11 R3 melee; sticks move/look. Touch UI (built in v_): FIRE, AIM (toggle), RLD, JUMP, USE, II; stick spawns on the left 45% of the screen. Not in the panel and flagged in README as code-only/unplaytested: V, middle mouse, RB, R3 melee; Q. Settings (pM ~1361k): localStorage key saltline.settings.v1 (per origin): quality auto|low|medium|high|ultra, sens 0.2-3, invertY, volume 0-1, fov 60-95, fullscreen button. URL settings (QC at 1385077): seed (default 4207), q (presets table Pr at 702173: test, low, medium, high, ultra; unknown value -> auto-detect zy: low on mobile UA / small touch screen, medium on SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR|Intel non-Arc, else high; q also overrides the saved quality), autostart, noaudio, shot (quality test unless q, starts play, no dynamic resolution), fov, bench / #bench (forces noaudio+autostart, 30 s camera loop, pre#bench overlay). Flags use JS truthiness: empty value (bare ?bench) = off, any non-empty value incl. 0 = on. Developer-only params seen: show, cam, exposure, dt, noweapon, dynres, only, wet, names, bshow, fx*, wpose, eseed, eshow, epre, efreeze.
- 2026-12-03T17:34:39Z – claude – shell_pid=240359 – T022 gate evidence: node v26.14.0, npm 11.21.3. rm -rf node_modules dist test-results && npm ci --ignore-scripts (ok, 0 vulnerabilities; npm ls: @playwright/test@1.65.1, vite@8.3.8, vitest@5.1.2) && npx playwright install chromium (already present). rm -rf dist test-results && time npm run check -> EXIT=0, real 1m23.9s: vite build ok (expected warning: classic script game/saltline.js not bundled); vitest Tests 10 passed (10); playwright 3 passed (1.4m) [site root 35.1s, sub-path 38.2s, broken script 8.1s]. cmp dist/game/saltline.js public/game/saltline.js identical. NFR-006: dist/index.html 858 + dist/game/saltline.js 1,391,985 + dist/assets/index-CdWcIrP5.css 30,777 = 1,423,620 B vs capture 1,424,625 B (-1,005 B, -0.07%); limit 1,495,856 -> PASS. NFR-007: 3 direct devDependencies (vite 8.3.8, vitest 5.1.2, @playwright/test 1.65.1), 0 runtime dependencies, reasons in README Dependencies table -> PASS. SC-001: clone-to-play = nvm install, npm ci --ignore-scripts, npm run dev (3 commands; dev server verified: http://localhost:5173/ 200, /game/saltline.js 200 1391985 B). FR-012: git show c27501f:index.html and node scripts/extract-capture.mjs --page <dir> both verified byte-identical (1,424,625 B).
- 2026-12-03T17:34:40Z – claude – shell_pid=240359 – OWNER PLAYTEST CHECKLIST (SALT-002 / C-005; mission closes only after the owner reports this or waives it in writing, SALT-008). Setup: nvm use && npm ci --ignore-scripts && npm run dev; save the original with git show c27501f:index.html > /tmp/saltline-original.html and open it directly in the same browser, side by side. [1] Look: title screen, menus, HUD and fonts match the original; the 'Version 8 - the one-shotted build' bar is gone from the new build and that is the only intended difference. [2] Menus: Settings and Controls panels open/close; pause (Esc or P) shows Resume, Settings, Controls, Restart mission. [3] Controls: WASD move, mouse look (click to capture, Esc releases; drag-to-look fallback), LMB fire, RMB aim, R reload, hold E cut relay, Space jump, Shift sprint, C/Ctrl crouch, F melee, Esc/P pause; arrows/IJKL turn, Enter fires; please also confirm the code-only bindings V / middle button / gamepad RB,R3 melee, and that Q does nothing. [4] Settings: change quality, sensitivity, invert Y, volume, FOV; reload; values persist. Note: settings live in localStorage per origin, so the file:// original, dev (:5173) and preview (:4173) each keep their own; no carry-over between them is expected. [5] Full round: cut all three relays, reach the boat, debrief shows rating/time/accuracy/kills/retries; die once and Retry. [6] Touch/small screen: phone or device emulation: touch buttons FIRE/AIM/RLD/JUMP/USE/II and left stick appear and sit inside safe areas. [7] Offline fonts: npm run build && npm run preview, load once, disable network, reload: game boots with fallback fonts. [8] Bench (real GPU, nothing heavy running): npx playwright install chromium once, then npm run bench; headed Chromium 1280x720, 3 runs per target alternating, about 5-7 min; exit 0 PASS (frame <= +5%, ready <= +10%, 0 errors), 1 FAIL, 2 INVALID (GPU/buffer/quality/DPR mismatch, page errors, harness error). Keep default --seconds 35. Report the bench table and any playtest differences.
- 2026-12-03T17:34:42Z – claude – shell_pid=240359 – Non-blocking findings for the owner: (1) NFR-004 headroom is small: npm run check:boot measured ~80-88 s against the 90 s budget (2-10% headroom; this run's full check took 83.9 s total). Headless SwiftShader takes ~16 s to ready; a slower or busier machine could exceed 90 s without anything being broken. (2) bench --seconds below 35 still prints a PASS/FAIL verdict in real mode, but from less than one full 30 s camera loop; README tells the owner to keep the default. (3) Q key is bound to an 'alt' action that nothing reads (captured behaviour, not changed). (4) Charter has no Code Review Checklist section (spec-kitty charter context reports it unauthored).
- 2026-12-03T17:43:02Z – unknown – Cycle 2 (review-feedback-1), commit 92e1117, README.md only. CORRECTION to T020 findings and owner checklist: melee does NOT work. 'melee' is bound (h_ KeyF/KeyV ~1217611, mouse button 1 ~1219759, pad buttons 5/11 ~1224417) but never read: the only input reads are down('interact'), pressed('jump'), pressed('pause'), pressed('reload'); 'weapon:melee' has an audio listener (~1207533) but is never emitted. Same at c27501f, so captured behaviour. README: Melee row marked 'no effect, see below'; note that the Controls panel lists F as Melee (~1359912) but nothing acts on it, Q likewise. Owner checklist item [3] now: every control works except Melee; F/V/middle button/RB/R3 and Q doing nothing is expected and matches the original (do NOT ask the owner to confirm melee works). Mouse fallback reworded to match describeMode() (~1218538): drag mode turns on any mouse movement with no button held (mousemove ~1220270), resting the cursor near an edge keeps turning (update(): x<.12/x>.88, y<.1/y>.9, ~1225249), click fires, right button aims. q row: zy() (~702749) picks low for UA /Android|iPhone|iPad|Mobile/ or maxTouchPoints>1 with shorter screen side <900; unknown q falls back to auto; a saved quality other than auto replaces the auto pick on load unless q or shot is set (~1366944). Optional items added: only gamepads with mapping==='standard' are read (~1224761); Enter on the title screen deploys (~1376740). npm run build + npm test: 10/10 pass.

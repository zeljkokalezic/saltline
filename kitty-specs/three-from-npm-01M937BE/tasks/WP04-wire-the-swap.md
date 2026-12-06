---
work_package_id: WP04
title: Wire the swap and prove it
dependencies:
- WP01
- WP02
- WP03
requirement_refs:
- C-001
- C-002
- C-004
- C-007
- FR-002
- FR-003
- FR-005
- FR-008
- FR-010
- FR-011
- FR-012
- FR-016
- NFR-001
- NFR-002
- NFR-004
planning_base_branch: feat/three-from-npm
merge_target_branch: feat/three-from-npm
branch_strategy: Planning artifacts for this mission were generated on feat/three-from-npm. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/three-from-npm unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-three-from-npm-01M937BE
base_commit: 9130066f6a1e32c2b9db8d3977be5492bdea58ae
created_at: '2026-12-06T11:14:16.571700+00:00'
subtasks:
- T017
- T018
- T019
- T020
- T021
- T022
phase: Phase 2 - The swap
history:
- !!omap
  - at: '2026-12-05T14:15:37Z'
  - actor: system
  - action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: index.html
create_intent:
- tests/unit/build-output.test.js
execution_mode: code_change
model: ''
owned_files:
- index.html
- public/game/saltline.js
- tests/unit/fidelity.test.js
- tests/unit/build-output.test.js
- tests/e2e/boot.spec.js
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP04 – Wire the swap and prove it

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `frontend-freddy`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning/base branch at prompt creation**: `feat/three-from-npm`
- **Final merge target for completed work**: `feat/three-from-npm`
- **The execution workspace is resolved later**: trust the path printed by
  `spec-kitty agent action implement`. This WP depends on WP01, WP02 and WP03. If the lane doesn't already carry
  all three, follow the implement command's instructions.
- **Never commit `kitty-specs/` files on the lane branch.** Stage owned files by name.
- **If `move-task` refuses because the lane's `kitty-specs/` differs from the planning branch**, run this in the
  lane worktree, then retry:
  `git restore --source feat/three-from-npm --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

This is **the swap**. After it, players get the game code from `src/game/saltline.js`, bundled by Vite with
npm `three@0.180.0`. The embedded copy is gone.

1. `index.html` loads `./src/game/saltline.js` as `type="module"`, and `public/game/saltline.js` is deleted
   (FR-002, FR-003).
2. The tests follow the new shape:
   - the byte check on the game script is retired, because WP03's regeneration test now guards it;
   - the shell expects the module script;
   - the CSS checks stay;
   - a new build-output test proves there is one three.js copy, no leftover file, the size budget and the exact
     pin (FR-005, NFR-004);
   - the boot test's failure injection targets the bundled asset.
3. `npm run check` exits 0 **without any refresh** (FR-008, FR-010, NFR-001/002 first evidence):
   - the movement replay matches **exactly**;
   - all screenshots match their **existing** references;
   - the firing replay stays within its **existing** tolerances;
   - the stats match WP01's pre-swap fixture.
4. `npm run dev` boots the game (dev pre-bundling sanity check).
5. **Owner playtest** (FR-016, SALT-002): the owner reports no difference, or explicitly waives the playtest.

**If any check fails**: stop and follow `contracts/refresh-protocol.md`. Never refresh the movement replay, never
refresh in a swap commit, and never refresh without inspection and the owner's verbatim sign-off.

## Context & Constraints

- Read `kitty-specs/three-from-npm-01M937BE/plan.md` (IC-03, IC-04),
  `kitty-specs/three-from-npm-01M937BE/contracts/build-output.md`,
  `kitty-specs/three-from-npm-01M937BE/contracts/refresh-protocol.md`,
  `kitty-specs/three-from-npm-01M937BE/research.md` R3 (classic → module is safe) and A2/A7/A8.
- WP03 committed `src/game/saltline.js` (generated, **never hand-edit**) and
  `tests/unit/derive-game-module.test.js` (the regeneration guard). WP02 pinned `three` and made lint strict.
  WP01 added the `stats` project and its pre-swap fixture.
- Current `index.html` line 21 is `<script src="game/saltline.js"></script>`, a classic script after the `#app`
  markup. Vite currently copies `public/game/saltline.js` and warns
  `<script src="game/saltline.js"> in "/index.html" can't be bundled without type="module" attribute`. After
  the swap that warning must be gone, and `dist/game/` must not exist.
- `vite.config.js`: `base: './'`, `cssMinify: false`. **Do not change it.** JS minification stays Vite's
  default. The `/saltline/` sub-path boot (port 4174) depends on `base: './'`.
- `tests/unit/fidelity.test.js` today:
  - `public/game/saltline.js` and `dist/game/saltline.js` byte checks against `capture.script`;
  - `expectClassicGameScriptAfterMarkup` for `index.html` and `dist/index.html`;
  - CSS checks for `src/styles/ui.css` and the dist stylesheet (keep these unchanged);
  - the capture fixture test (keep it; `capture-hashes.json` still describes the capture).
- `tests/e2e/boot.spec.js` injects a broken script with `page.route('**/game/saltline.js', …)`. After the swap
  that URL no longer exists, so the route must target the bundled entry asset instead.

## Subtasks & Detailed Guidance

### Subtask T017 – Module script; remove the embedded copy

**Steps**:

1. In `index.html`, replace `<script src="game/saltline.js"></script>` with
   `<script type="module" src="./src/game/saltline.js"></script>`. Keep the position (last element in `<body>`,
   after `#app`). Change nothing else in `index.html`: fonts, stylesheet link, markup and title stay.
2. `git rm public/game/saltline.js`. Afterwards, check whether `public/` is empty. If it is, leave the folder
   absent; git doesn't track empty folders, and Vite handles a missing `public/`.
3. `npm run build`. Check that:
   - the "can't be bundled" warning is gone;
   - `dist/game/` doesn't exist;
   - `dist/index.html` has one `<script type="module" crossorigin src="./assets/index-<hash>.js">` (the name may
     differ; record it);
   - the build prints no warning about duplicated or missing `three` imports.
4. **Size gate before the swap commit (NFR-004)**: record the total size of `dist/assets/*.js` against the budget
   (≤ 1,531,183 bytes) in the Activity Log **before** committing T017–T020. The game passes the namespace as a
   value (`{THREE:THREE}`), so the bundler keeps all of three.js, and the size depends on Vite's minifier
   (research A8).
   - **If over budget**: don't commit the swap yet. Report the numbers to the owner: the total, the entry asset
     size, gzip sizes, and the capture's 1,391,985 bytes. Offer these options:
     (a) accept the size and amend NFR-004 in `spec.md` on the planning branch (an owner decision, recorded);
     (b) a build-setting change such as a different minifier option in `vite.config.js`. That's outside this
         WP's owned files and needs the owner's approval, and every check must then be re-run.
   - Never trim game or library code to meet the budget.

### Subtask T018 – Update `tests/unit/fidelity.test.js`

**Steps**:

1. Remove `GAME_SCRIPT_SRC`, the `public/game/saltline.js` byte test and the `dist/game/saltline.js` byte test.
   Add a short comment pointing to `tests/unit/derive-game-module.test.js`, the replacement guard (FR-007), and
   to this mission.
2. Replace `expectClassicGameScriptAfterMarkup` with `expectModuleGameScriptAfterMarkup(html, srcPattern)`:
   - exactly one `<script>` tag;
   - `type="module"`;
   - for `index.html`, `src="./src/game/saltline.js"`; for `dist/index.html`, `src="./assets/<name>.js"` (regex
     `^\.\/assets\/[\w.-]+\.js$`);
   - no `defer`/`async`;
   - all `#app`, `#view`, `#ui`, `#boot`, `#boot-msg` and `#boot-fill` ids come before it.

   Keep the same assertion messages style.
3. Keep: the capture fixture test, both CSS byte tests, the banner/title/fonts-order shell tests, and the
   `describe.skipIf(!hasBuild)` structure.
4. `npx vitest run tests/unit/fidelity.test.js` must pass, after `npm run build` for the dist half.

### Subtask T019 – `tests/unit/build-output.test.js`

Follow `contracts/build-output.md`. Skip when `dist/index.html` is absent, as fidelity does.

1. Parse `dist/index.html` and find the single module script; read that asset. Also list all
   `dist/assets/*.js`.
2. **One three.js copy (FR-005)**: across all `dist/assets/*.js`, count three.js's instance-registration
   warning text, `WARNING: Multiple instances of Three.js being imported.`. Each copy of three.core contains
   it exactly once. Its minified form in the capture is
   `typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180")`.
   Require **exactly 1** occurrence in total. Don't count `__THREE__`, because it appears **twice** per copy.
   Verify the count on the built output first, and document the marker in a comment.
3. **No leftover**: `dist/game/saltline.js` doesn't exist, and `dist/` has no `game/` folder. An embedded
   second library would also show up as a second marker in step 2. Don't search for minified names such as
   `lt`: Vite's minifier renames freely, so those would match by coincidence.
4. **Size (NFR-004)**: the total bytes of `dist/assets/*.js` are ≤ 1,531,183. Print the actual total in the
   assertion message.
5. **Exact pin (NFR-006)**: `package.json` `dependencies.three === '0.180.0'` (string equality, no range), and
   the installed version (`three/package.json` via `createRequire`) is `0.180.0`.

### Subtask T020 – Boot test failure injection

**Steps**:

1. In `tests/e2e/boot.spec.js`, test `'fails when the game script is broken'`: replace
   `page.route('**/game/saltline.js', …)` with a route on the bundled entry, `page.route('**/assets/*.js', …)`,
   fulfilled with `contentType: 'text/javascript'` and the same `throw new Error('injected boot failure');`
   body. A module that throws on evaluation reports a page error, as the classic script did.
2. If Vite emits more than one JS asset (code splitting), route only the entry. Read its name from
   `dist/index.html` in the test, or match the `index-*.js` pattern. The existing assertions
   (`verdict.pass === false`, reasons match `ready|injected boot failure`, `pageErrors` contains the text) stay
   unchanged. They prove the route actually matched (challenge A7).
3. Run `npx playwright test --project boot`. All boot tests pass, including the sub-path one on port 4174.

Commit T017–T020 together as **the swap commit**:
`feat: load the game as an ES module with three.js from npm (r180); remove the embedded copy`.
The commit must not contain any file from `tests/visual/__screenshots__/`, `tests/replays/` or
`tests/fixtures/render-stats.json` (refresh-protocol rule 2).

### Subtask T021 – Full check unrefreshed; dev smoke check

**Steps**:

1. `time npm run check` from a clean build. **Expected: exit 0 with zero reference or expectation changes**:
   - `boot` passes;
   - `visual` passes all 4 scenes against the existing PNGs;
   - `replay` `movement` passes exactly and `firing` within its tolerances;
   - `stats` equals the pre-swap fixture;
   - lint shows 0 warnings;
   - unit tests pass, including regeneration and build-output.
2. Check: `git diff --stat main -- tests/visual tests/replays` is empty, and
   `git diff main -- tests/fixtures/render-stats.json` shows only WP01's addition.
3. Dev server: `npm run dev`, open the printed URL headless with Playwright or a quick script, and wait for
   `window.__ready`. Alternatively run the boot check against the dev URL by hand. Record that it booted with 0
   console errors. Check the network log for a single `three` chunk, with no duplicate pre-bundled `three`
   instances.
4. **If anything fails**: stop. Don't edit `src/game/saltline.js`, don't refresh anything, and don't loosen a
   tolerance. Record:
   - the failing project and test;
   - the artifacts in `test-results/` (actual, expected and diff PNG paths, or the replay mismatch lines, or the
     stats expected/actual values);
   - your assessment.

   Report to the owner (FR-011, refresh-protocol rules 4–5). Continue only with the owner's decision:
   - a fix, in a new commit;
   - or a refresh, done per the protocol in its own `test(refresh): …` commit, with the owner's sign-off quoted
     verbatim in the Activity Log;
   - never a refresh of `movement.json`.

### Subtask T022 – Owner playtest handoff

**Steps**:

1. Give the owner `kitty-specs/three-from-npm-01M937BE/quickstart.md` §5 (playtest): build, `vite preview`,
   keyboard and mouse, pointer-lock fallback, touch, gamepad, a run to the debrief screen, settings persistence,
   and offline fonts. Name the commit to test.
2. Record the owner's report **verbatim** in the Activity Log (SALT-002): "no difference", or the differences.
   If the owner waives the playtest, record the waiver and its reason.
3. If the owner reports a difference: that's a stop-and-ask defect, so follow T021 step 4.

## Test Strategy

- New: `tests/unit/build-output.test.js`.
- Changed: `tests/unit/fidelity.test.js` and `tests/e2e/boot.spec.js`.
- The whole existing safety net, unchanged and **unrefreshed**, is the behavioural proof. The owner playtest
  covers mouse, pointer lock, touch and gamepad, which aren't automated.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Two three.js copies (add-on or dev pre-bundle) | build-output single-copy test; dev network check |
| Failure-injection route silently matches nothing | Existing assertion that `pageErrors` contains the injected text |
| A screenshot differs slightly | Refresh protocol: stop, inspect, owner sign-off, separate commit; never in the swap commit |
| Movement replay differs | Defect, so stop and ask. Never refresh it (FR-008) |
| Size over budget | Size gate in T017 step 4 runs before the swap commit: report the numbers and the options (a)/(b), and wait for the owner's decision |

## Definition of Done

- [ ] T017–T022 done and marked done.
- [ ] The swap commit contains only owned files, with no refresh files.
- [ ] `npm run check` green unrefreshed (or every deviation handled per the refresh protocol with recorded
  owner sign-off); movement replay untouched.
- [ ] Dev server boots; single `three` instance.
- [ ] Owner playtest report or waiver recorded verbatim.

## Reviewer Guidance

- `git show --stat <swap commit>`: only `index.html`, `public/game/saltline.js` (deleted) and the three test
  files.
- `git diff main -- tests/replays/movement.json` is empty.
- `dist/` has one "Multiple instances of Three.js" marker and no `game/` folder; the size is recorded.
- Old byte checks on the game script are gone **and** `tests/unit/derive-game-module.test.js` exists and
  passes. The guard was replaced, not dropped.
- The playtest record is the owner's own words.

## Activity Log

- 2026-12-05T14:15:37Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-06T11:18:50Z – claude-strata – shell_pid=33725 – WP04 implemented (agent: claude-strata, profile frontend-freddy, 2026-12-06). Lane lane-d carries WP01+WP02+WP03 (merges 39bd36b, 1b0de4d). Swap commit b56e022 "feat: load the game as an ES module with three.js from npm (r180); remove the embedded copy" on kitty/mission-three-from-npm-01M937BE-lane-d. Files: index.html (module script, position kept), public/game/saltline.js deleted (public/ now absent), tests/unit/fidelity.test.js, tests/unit/build-output.test.js (new), tests/e2e/boot.spec.js. No refresh file in the commit (refresh-protocol rule 2); tests/visual, tests/replays untouched (git diff main -- tests/visual tests/replays empty) and render-stats.json shows only WP01 addition. Full details per subtask below.
- 2026-12-06T11:18:53Z – claude-strata – shell_pid=33725 – T017 size gate (NFR-004), recorded before the swap commit: post-swap vite build prints no bundle warning, dist/game/ absent, dist/index.html has one <script type="module" crossorigin src="./assets/index-BEtxG69O.js">. dist/assets/*.js total = 1,378,335 bytes (single entry file) vs budget 1,531,183 -> under by 152,848; gzip 423,952; capture game script was 1,391,985 so the bundle is 13,650 bytes smaller. Options (a)/(b) not needed. vite.config.js untouched. Only Vite generic >500 kB chunk-size notice remains (informational).
- 2026-12-06T11:18:57Z – claude-strata – shell_pid=33725 – T018 fidelity.test.js: GAME_SCRIPT_SRC and both game-script byte tests removed; header points to tests/unit/derive-game-module.test.js (FR-007 guard) and build-output.test.js. expectModuleGameScriptAfterMarkup(html, srcPattern, {afterMarkup}) checks one <script>, type="module", no defer/async, src pattern, and on index.html only that all six ids precede the script. Captured-CSS byte test, dist stylesheet test, banner/title/fonts shell tests, capture fixture test and describe.skipIf(!hasBuild) kept. Added: index.html no longer references game/saltline.js and the public copy is gone; dist script must carry crossorigin. DEVIATION for reviewer: T018 text applies the id-order check to both pages, but Vite 8 always moves a module script into <head> and adds crossorigin in dist/index.html, and vite.config.js must not change. Safe per research R3: module scripts are deferred and the generated module has 0 document.currentScript, 0 document.scripts, 0 readyState, 0 DOMContentLoaded; boot, visual and replay all pass against the built page. Reasoning is in a code comment.
- 2026-12-06T11:18:58Z – claude-strata – shell_pid=33725 – T019 build-output.test.js (new; skipped without dist/): (1) dist/index.html references exactly one JS entry matching ^\./assets/[\w.-]+\.js$ and it exists; (2) exactly one three.js copy: the instance-guard text WARNING: Multiple instances of Three.js being imported. occurs exactly once across all dist/assets/*.js - verified on the build (marker 1, __THREE__ 2; Vite 8 minifies it with backticks, so only the literal text is matched; documented in a comment); mutation-checked by appending a second marker to a copy of the asset: the test failed, asset restored; (3) no dist/game/saltline.js and no dist/game/; (4) total dist/assets/*.js bytes <= 1,531,183, actual total in the message; (5) package.json dependencies.three === "0.180.0" (string equality) and installed version 0.180.0. Note for reviewer: three package.json is not in its exports map, so createRequire().resolve("three/package.json") throws ERR_PACKAGE_PATH_NOT_EXPORTED; the test resolves three with the import condition (what the bundler uses) and reads ../../package.json by path.
- 2026-12-06T11:19:00Z – claude-strata – shell_pid=33725 – T020 boot.spec.js: failure-injection route now targets the bundled entry; bundledEntryPath() reads the src from dist/index.html and fails loudly unless it is one ./assets/*.js module script; the test also asserts the route matched at least once, on top of the existing pageErrors/reasons assertions (challenge A7). npx playwright test --project boot: 3 passed (root, sub-path 4174, broken script) in 34.6 s.
- 2026-12-06T11:19:03Z – claude-strata – shell_pid=33725 – T021 full check unrefreshed: time npm run check from a clean build (rm -rf dist first) exited 0, real 1m29.5s. build without the bundle warning; lint 0 warnings; vitest 4 files / 64 tests passed (incl. regeneration and build-output); playwright 10/10: boot 3, visual 4/4 scenes against the EXISTING PNGs, replay movement EXACT, replay firing within EXISTING tolerances, stats equals WP01 pre-swap fixture (calls 494, tris 2,902,527). No refresh, no tolerance or expectation change. Dev server (vite --port 5199, npm run dev) opened headless (SwiftShader) at /?autostart=1&noaudio=1&seed=4207: __ready true, __fatal null, __errors [], 20 frames, THREE.REVISION "180", 0 console errors apart from the Google-Fonts request the script aborted on purpose. Network JS: /src/game/saltline.js plus pre-bundled three.js (9.7 kB re-export), three.module-Dz5zRI2l.js (instance-guard marker x1) and BufferGeometryUtils chunk (marker x0, imports three by package name): single three instance in dev too.
- 2026-12-06T11:19:05Z – claude-strata – shell_pid=33725 – T022 owner playtest handoff: quickstart.md section 5 handed to the owner (build, npx vite preview --port 4173, keyboard/mouse with pointer-lock fallback, touch, gamepad, a run to the debrief screen, settings persistence, offline fonts); commit to test is b56e022. No owner is present in this unattended conductor run, so no playtest report or waiver exists yet and none is invented. The playtest (FR-016, SALT-002) is OPEN: the owner report, verbatim, or an explicit waiver with its reason, must be recorded before the mission is accepted.
- 2026-12-06T11:20:28Z – claude-strata – shell_pid=33725 – Kitty Conductor run 16 (primary implement): implementation handed to review. WP04 is complete and nothing is left for me to do: the swap commit `b56e022` is in, the subtasks are marked done, the WP has moved to `for_review`, and the lane worktree is clean. The only open item is the owner playtest, which I can't do here, and it's logged as open. The loop that was waiting on the full check has served its purpose, so I've stopped it. Review is the conductor's next step.
- 2026-12-06T11:23:14Z – claude – shell_pid=33725 – Kitty Conductor run 17 (primary review): review: approved. I approved WP04 and moved it to `approved`. The owner playtest (SALT-002 / FR-016) is still open: it has to be recorded before WP04 counts as done or the mission is accepted. **What I checked** - **The swap commit (`b56e022`)** changes only the WP's own files: `index.html` now loads `./src/game/saltline.js` as a module, `public/game/saltline.js` is deleted, and the three test files are updated or new. Nothing under `tests/visual` or `tests/replays` changed, and neither did `vite.config.js`. `public/` no longer exists. - **`npm run check`** passed when I re-ran it: lint showed 0 warnings, all 64 unit tests passed, and all 10 Playwright tests passed: - the 3 boot tests, including the sub-path…
- 2026-12-06T15:06:57Z – claude – shell_pid=33725 – Owner playtest gate closed (2026-12-06, recorded from the WP05 Activity Log by the WP05 implementer). The owner playtested the dev server (npm run dev, http://localhost:5173/) serving the swapped build — swap commit b56e022 itself plus the WP05 docs-only commit abba1a2 — and typed, verbatim, via the Kitty Conductor dashboard: 'playtest done all good'. This is the owner report that T022 left open; no difference reported, so no stop-and-ask. Recorded here because WP04's DoD requires it; WP04's status is untouched (that is the reviewer's and conductor's call).

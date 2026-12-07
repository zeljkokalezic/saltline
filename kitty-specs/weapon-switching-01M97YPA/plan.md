# Implementation Plan: Second weapon and weapon switching

**Branch**: `feat/weapon-switching` (planning base and merge target: `feat/weapon-switching`) | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `kitty-specs/weapon-switching-01M97YPA/spec.md`

## Summary

Add a semi-automatic pistol (12 + 48 rounds, about 34 damage, ≤ 6 shots/s) alongside the existing rifle and
let the player switch between them with `1`/`2`, `Q`, the mouse wheel, gamepad LB and a touch SWAP button,
with draw times of 0.45 s (pistol) and 0.75 s (rifle). An emptied rifle auto-switches to the pistol on the
trigger pull. Technically, `game.weapon` becomes an **arsenal facade** that forwards to the drawn weapon,
so the HUD, player, loop and test hooks keep working unchanged. The rifle module gets only two hooks
(`cancelReload`, `setFireBlocked`). The pistol is a new module with its own seeded RNG so the shared game RNG
and the existing replays stay exact. The switching rules live in a pure, unit-tested state module.

This is the first mission that changes gameplay on purpose, so the game-fidelity check is paused by an
owner-approved gate exception from the first WP and **retired in the last WP**, with its bug checks replaced by
four Biome rules (DM-01M98MQ5YWTQBWHP2FG5VVMYYE, which supersedes the earlier re-pin decision
DM-01M97Z4Y65683JHP7Z9ABQH305; exception DM-01M97Z8SVBGXVST777S1NF1QFW).

## Engineering Alignment (confirmed: DM-01M97ZBPRPAMN37PXCYV2Q1ZET)

1. `game.weapon` = `createWeaponArsenal(game)`: getters/methods forward to the drawn weapon; `reset()` refills both
   and draws the rifle; `game.weapon.arsenal` is the test view.
2. Rifle module touched minimally: `cancelReload()` and `setFireBlocked()` only; tuning, maths and update order unchanged.
3. Pistol: own module + procedural geometry, existing gloved hands and materials, created at load and
   disposed on teardown, semi-auto, own seeded RNG (never `game.rng.fork()`).
4. Pure `weapon-switch-state.js` (no three.js) for the switching rules, unit-tested with Vitest.
5. Input: ordered, preallocated per-frame `weaponRequests`; `Digit1`/`Digit2` direct, `Q`/wheel/LB/SWAP toggle;
   wheel works with or without pointer lock.
6. HUD label = drawn weapon's name ("P-12 Pistol", working name); `weapon:fire` carries `weapon`, audio plays
   a new `pistol_shot`; Controls panel and README updated; title legend unchanged.
7. Vitest for the state module; a new Playwright `weapons` project via the frame driver (+ `wheel` input
   type); existing replays, screenshots and stats untouched.
8. First WP: `identityEnforced: false` exception. Last WP: real-source comparison retired, four Biome bug
   rules on, `identityEnforced` removed (DM-01M98MQ5YWTQBWHP2FG5VVMYYE). Bench and
   playtests are owner gates.

## Technical Context

**Language/Version**: JavaScript (ES modules, ES2022+) on Node ≥ 26 (`.nvmrc`); browser target: evergreen Chromium/Firefox/Safari with WebGL2
**Primary Dependencies**: three.js 0.180.0 (r180, npm-pinned, unchanged); dev: Vite 8.3.8, Vitest 5.1.2, Playwright 1.65.1, Biome 2.6.9, all unchanged. **No dependency added, upgraded or removed** (C-002, SALT-006, DIRECTIVE_051: research R15)
**Storage**: N/A (in-memory game state; settings `localStorage` untouched)
**Testing**: `npm run check` (build, Biome lint, Vitest, Playwright `boot`/`visual`/`replay`/`stats` + new `weapons` project); new `tests/unit/weapon-switch-state.test.js`, `tests/e2e/weapons.spec.js`; owner playtest per WP (SALT-002); owner-run `npm run bench` for the pistol model (SALT-003)
**Target Platform**: static site (`vite build` → `dist/`), desktop browsers with mouse/keyboard or gamepad, mobile/touch browsers; offline-capable with fallback fonts
**Project Type**: single project (browser game, `src/game/**` ES modules)
**Performance Goals**: steady 60 fps on a mid-range desktop GPU; frame time with the pistol drawn and while switching within 5% of the rifle-only baseline (NFR-001); zero per-frame allocations from switching/pistol fire (NFR-002); switch starts on the next rendered frame (NFR-005)
**Constraints**: rifle-drawn behaviour bit-for-bit unchanged for the replays, screenshots and stats fixture (NFR-003); `src/styles/ui.css` is byte-pinned to the capture, so no CSS edits (research R10); no `game.rng` consumption by new code (research R3); existing colour tokens/fonts only (C-001)
**Scale/Scope**: 2 weapons, 6 switch inputs over 4 devices, ~4 new game modules (~1.5–2.5k lines incl. procedural pistol geometry), 3 new test files (incl. lint-rule tests), no new script (the re-pin was replaced by retirement), README/Controls updates

## Charter Check

*Pre-design and post-design evaluation (charter `.kittify/charter/charter.yaml`, project directives SALT-001..009, built-ins).*

| Directive | Requirement | Plan status |
|---|---|---|
| SALT-001 Boots and playable | `npm run check` green before each handoff; handoff says how to playtest | **Pass with recorded exception**: real-source fidelity tests skipped via `identityEnforced=false` until the last WP retires them (owner-approved, SALT-008; DM-01M98MQ5YWTQBWHP2FG5VVMYYE). Every WP handoff includes playtest steps (quickstart.md). |
| SALT-002 Owner playtest | WP done only after playtest or waiver | Every WP that changes feel/rendering ends with an owner playtest step; unattended runs park such WPs as `blocked` with the exact unblock action (C-003). |
| SALT-003 No frame-rate regression | before/after frame time, draw calls, triangles; no per-frame allocation; dispose | Pistol created at load, hidden when holstered; stats fixture proves no change with rifle drawn; pistol-drawn stats logged; owner bench (research R14). |
| SALT-004 Look and feel | reuse tokens/fonts; flag styling changes | SWAP uses `.t-btn` + inline position with existing `--sar`/`--sab`; HUD label reuses `.h-wname`; pistol uses existing materials. Reviewers flag the SWAP button and pistol model explicitly. |
| SALT-005 Restructure behaviour-preserving | no gameplay in restructure WPs; three.js stays r180 | The exception WP and the retirement WP contain **no gameplay change**; gameplay WPs contain no restructuring. three.js unchanged. |
| SALT-006 Static, offline | no backend; deps need reason + check | No new dependency; procedural audio and geometry, no new assets. |
| SALT-007 README current | controls, decisions | README controls table, playtest checklist, "where things live", fidelity retirement note, "Bug checks" and decision notes updated. |
| SALT-008 Gate exceptions | owner approval recorded | DM-01M97Z8SVBGXVST777S1NF1QFW; recorded again in the WP and commit message. |
| SALT-009 Lane topology | `meta.json` topology lanes | Verified `"topology": "lanes"` at plan time; re-check before the first implement claim. |
| DIRECTIVE_001 / 024 Boundaries, locality | clear components, small blast radius | Facade + pure state module + separate pistol module; rifle edits limited to two hooks. |
| DIRECTIVE_003 Decisions documented | material decisions recorded | research.md, decision moments, README decision notes. |
| DIRECTIVE_030 / 041 Test gate, tests as scaffold | tests fail only on contract violation | Pure-logic tests assert outcomes; e2e checks real game state; fidelity tests skipped visibly (not deleted) during the exception, then deleted in the last WP because the owner retired the invariant they check (DM-01M98MQ5YWTQBWHP2FG5VVMYYE); lint-rule tests prove the replacement bug checks bite. |
| DIRECTIVE_033 Targeted staging | stage only WP deliverables | Commits name files explicitly; `package.json`/lockfile must stay unchanged. |
| DIRECTIVE_051 Supply chain | dependency checks | Not triggered (no dependency change); recorded in research R15. |

**Gate result**: PASS (one recorded, owner-approved exception; no unjustified violation). Re-checked after Phase 1: no new conflicts.

## Project Structure

### Documentation (this mission)

```
kitty-specs/weapon-switching-01M97YPA/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── arsenal-api.md
│   ├── input-bindings.md
│   └── fidelity-repin.md
├── decisions/           # decision moments (specify + plan)
└── tasks.md             # /spec-kitty.tasks (not created here)
```

### Source Code (repository root)

```
src/game/
├── saltline.js                     # load createWeaponArsenal instead of createWeaponViewmodel (same key/label)
├── input/input.js                  # Digit1/Digit2/KeyQ/LB/SWAP/wheel → weaponRequests
├── weapons/
│   ├── weapon-arsenal.js           # NEW: game.weapon facade, switch effects, draw pose
│   ├── weapon-switch-state.js      # NEW: pure switching rules (no three.js)
│   ├── pistol-viewmodel.js         # NEW: pistol fire/reload/aim, own RNG, API like the rifle
│   ├── pistol-geometry.js          # NEW: procedural pistol model
│   ├── weapon-viewmodel.js         # + cancelReload(), setFireBlocked(), weapon key on events
│   └── gloved-hands.js             # reused (buildGlovedHand), unchanged
├── audio/sound-generators.js       # + pistol_shot generator
├── audio/audio-engine.js           # weapon:fire picks pistol_shot for weapon === 'pistol'
└── ui/menus.js                     # Controls panel rows (keyboard, touch, gamepad note)

scripts/
└── game-fidelity.mjs               # unchanged; the retired check, kept as the record

biome.json                          # last WP: + four bug rules for every linted file
package.json                        # last WP: - check:fidelity script (no dependency change)

tests/
├── fixtures/fidelity-gates.json    # + identityEnforced (first WP), removed again (last WP)
├── unit/game-fidelity.test.js      # real-source cases gated (first WP), then deleted (last WP)
├── unit/binding-names.test.js      # name gate gated (first WP), then reference-free (last WP)
├── unit/lint-rules.test.js         # NEW (last WP): the four bug rules are on and bite
├── unit/weapon-switch-state.test.js  # NEW
├── e2e/weapons.spec.js             # NEW (Playwright project "weapons")
└── e2e/support/driver.js           # + wheel input type (snapshot unchanged)

playwright.config.js                # + { name: 'weapons', testMatch: 'weapons.spec.js' }
README.md                           # controls, playtest, where-things-live, fidelity retirement, decision notes
```

**Structure Decision**: single project; new code goes into `src/game/weapons/` next to the rifle, following the
existing one-concern-per-module layout. `src/styles/ui.css`, `index.html`, the replay JSON files, the
screenshot references and the stats fixture are **not** edited.

## Architecture

```mermaid
flowchart LR
    subgraph Input["input.js"]
      K["1 / 2 / Q / wheel / LB / SWAP"] --> RQ["weaponRequests (ordered, per frame)"]
      F["fire / ads / reload"]
    end
    RQ --> AR
    F --> AR
    subgraph Weapons["src/game/weapons"]
      AR["weapon-arsenal.js<br/>(game.weapon facade)"] --> SS["weapon-switch-state.js<br/>(pure rules)"]
      AR -->|drawn: update, fire-blocked during draw| RF["weapon-viewmodel.js<br/>(rifle, + 2 hooks)"]
      AR -->|drawn: update| PS["pistol-viewmodel.js<br/>(+ pistol-geometry.js)"]
    end
    AR -.getters.-> HUD["hud.js (unchanged)"]
    AR -.getters.-> PL["player.js (unchanged)"]
    RF --> EV(("game.events<br/>weapon:fire/dry/reload/switch"))
    PS --> EV
    EV --> AU["audio-engine.js<br/>rifle_shot / pistol_shot"]
    EV --> EN["create-enemies.js (hearing, unchanged)"]
    PS --> CB["combat.playerShot (damage 34)"]
    RF --> CB
```

Per-frame order inside `arsenal.update(dt)`: read requests → `switchState.step` → apply switch effects
(cancel reload, hide/show roots, start draw pose) → drawn weapon `update(dt)` with `setFireBlocked(drawing)`
→ draw-pose offset applied on top of the weapon's own hold pose. The holstered weapon is not updated.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Real-source fidelity tests skipped during the mission | The check compares against the pre-change reference and cannot pass deliberate gameplay code | Owner chose re-pin at the end (DM-01M97Z4Y65683JHP7Z9ABQH305) and approved the interim skip (DM-01M97Z8SVBGXVST777S1NF1QFW); re-pinning in every WP was offered and not chosen. Later replanned: the last WP retires the comparison instead (DM-01M98MQ5YWTQBWHP2FG5VVMYYE) |
| SWAP button positioned by inline style | `ui.css` is byte-pinned to the capture by `tests/unit/fidelity.test.js` | Editing `ui.css` or adding a stylesheet breaks that pin and would need a second exception |

## Implementation Concern Map

### IC-01 — Fidelity gate exception

- **Purpose**: Let `npm run check` stay the handoff gate while gameplay code diverges from the pinned reference, with the owner-approved skip visible and reasoned.
- **Relevant requirements**: NFR-004, C-006 (SALT-001, SALT-008); contracts/fidelity-repin.md Phase 1
- **Affected surfaces**: `tests/fixtures/fidelity-gates.json`, `scripts/game-fidelity.mjs` (`readGates`), `tests/unit/game-fidelity.test.js`, `tests/unit/binding-names.test.js`, README fidelity section
- **Sequencing/depends-on**: none; must land before any `src/game/**` gameplay change
- **Risks**: Skipping too little leaves `npm run check` red (research R1 lists all five groups); no gameplay change may ride along (SALT-005).

### IC-02 — Switching core: state rules and arsenal facade

- **Purpose**: One owner of "which weapon is drawn", with pure, testable rules and a facade so existing consumers do not change.
- **Relevant requirements**: FR-001, FR-007, FR-009 (no-op rule), FR-013, FR-014, FR-015, FR-016, FR-017, NFR-003, NFR-005, NFR-006
- **Affected surfaces**: `src/game/weapons/weapon-switch-state.js` (new), `src/game/weapons/weapon-arsenal.js` (new), `src/game/weapons/weapon-viewmodel.js` (two hooks, `weapon` key on events), `src/game/saltline.js` (loader line), `tests/unit/weapon-switch-state.test.js` (new)
- **Sequencing/depends-on**: IC-01
- **Risks**: Boot order (rifle created first, no new `game.rng` use) or any forwarded value differing with the rifle drawn breaks the exact movement replay; the arsenal may be built with a stub second weapon until IC-03 lands, as long as the replays stay green.

### IC-03 — Pistol weapon: model, fire, reload, aim, sound

- **Purpose**: The pistol itself, in the established look, with semi-auto fire, its own ammunition and shot sound.
- **Relevant requirements**: FR-002, FR-003, FR-004, FR-005, FR-006, FR-008, FR-019, NFR-001, NFR-002, C-001
- **Affected surfaces**: `src/game/weapons/pistol-viewmodel.js`, `src/game/weapons/pistol-geometry.js` (new), `src/game/weapons/gloved-hands.js` (reuse only), `src/game/audio/sound-generators.js`, `src/game/audio/audio-engine.js`
- **Sequencing/depends-on**: IC-02 (API shape and arsenal slot)
- **Risks**: Rendering/perf change: needs stats evidence and an owner bench; game feel needs the owner playtest; new materials must be disposed; any `game.rng` call shifts enemy seeds.

### IC-04 — Switch inputs on every device

- **Purpose**: Turn `1`/`2`/`Q`/wheel/LB/SWAP into ordered requests only during play.
- **Relevant requirements**: FR-009, FR-010, FR-011, FR-012, FR-015, C-005, NFR-005
- **Affected surfaces**: `src/game/input/input.js` (bindings, `weaponRequests`, wheel listener, LB mapping, SWAP button with inline position)
- **Sequencing/depends-on**: IC-02 (request consumer); independent of IC-03
- **Risks**: Wheel bursts from trackpads (notch rule, research R8); SWAP overlap on small screens; `preventDefault` on wheel must not block menu scrolling outside gameplay.

### IC-05 — Feedback and documentation

- **Purpose**: The player can see and learn the new weapon and its controls.
- **Relevant requirements**: FR-018, FR-020 (SALT-007), C-001
- **Affected surfaces**: `src/game/ui/menus.js` (Controls panel), `README.md` (controls table, playtest checklist, where-things-live, decision notes); HUD needs no code change (verify `.h-wname` and pips via the facade)
- **Sequencing/depends-on**: IC-03, IC-04 (documents what they deliver)
- **Risks**: Touching the title legend would break the `title` screenshot; the settings screenshot must stay unchanged (Controls pane is hidden in it).

### IC-06 — Automated coverage of the new behaviour

- **Purpose**: Prove the new rules in the real game and keep them from regressing.
- **Relevant requirements**: NFR-006, SC-002, SC-003, NFR-003 (existing checks untouched)
- **Affected surfaces**: `tests/e2e/weapons.spec.js` (new), `tests/e2e/support/driver.js` (`wheel` type), `playwright.config.js` (`weapons` project)
- **Sequencing/depends-on**: IC-02, IC-03, IC-04 (can grow alongside them; each gameplay concern should land its own e2e cases)
- **Risks**: Firing must use `Enter` (synthetic mouse has no effect without pointer lock); the firing replay can flake under 3-worker load, so rerun it alone before calling it a regression; the snapshot shape must not change.

### IC-07 — Fidelity retirement and lint bug checks

- **Purpose**: End the gate exception by retiring the real-source fidelity comparison, which can only be re-based by re-deriving the reference from the source it checks, and keep its real bug detection as Biome rules that never need re-basing. (Replanned; the first plan was a re-pin.)
- **Relevant requirements**: NFR-004, C-006; owner decisions DM-01M98MQ5YWTQBWHP2FG5VVMYYE (supersedes DM-01M97Z4Y65683JHP7Z9ABQH305) / DM-01M97Z8SVBGXVST777S1NF1QFW; contracts/fidelity-repin.md Phase 2 (retirement)
- **Affected surfaces**: `biome.json` (four rules), `package.json` (`check:fidelity` script removed), `tests/unit/lint-rules.test.js` (new), `tests/unit/game-fidelity.test.js` (real-source groups deleted), `tests/unit/binding-names.test.js` (reference-free gate), `tests/fixtures/fidelity-gates.json`, README
- **Sequencing/depends-on**: last; after every concern that changes `src/game/**`
- **Risks**: Deleting a helper a kept synthetic test still uses; rule tests passing vacuously; no gameplay change in this concern.

## Owner gates and unattended runs

- Playtest (SALT-002) is required for IC-02 (rifle behaviour with the arsenal), IC-03, IC-04 and IC-05; IC-01, IC-06 and IC-07 change no game feel and can be waived with that reason recorded only if the owner says so.
- The bench (SALT-003) is required for IC-03. Conductor hosts have no GPU: park the WP `blocked` with the exact command from quickstart.md.

## Risks summary

1. Exact movement replay broken by RNG or boot-order changes → research R3, contract arsenal-api "rifle first".
2. Fidelity retirement removes a helper a kept synthetic test needs → delete only helpers with no remaining caller; kept tests must stay green. (Replaced the re-pin risk after DM-01M98MQ5YWTQBWHP2FG5VVMYYE.)
3. Trackpad wheel noise causing unwanted switches → notch rule; owner playtest tunes thresholds.
4. Pistol model cost on weak GPUs → triangle budget (≤ 25% of the rifle), hidden when holstered, owner bench.

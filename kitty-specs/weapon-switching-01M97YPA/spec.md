# Mission Specification: Second weapon and weapon switching

**Mission Branch**: `feat/weapon-switching`
**Created**: 2026-12-07
**Status**: Draft
**Input**: User description: "We have only a rifle, let's add a gun and the ability to switch between weapons"

## Intent Summary (confirmed 2026-12-07)

The player currently carries only the rifle. From the start of every run they now also carry a
semi-automatic **pistol** as a backup sidearm, and can switch between the two during play on every
supported input device (keyboard and mouse, touch, gamepad). The pistol fires one shot per trigger
press, has its own 12-round magazine and 48 reserve rounds, and hits harder per shot than the rifle
(about 34 damage against the rifle's 26). Each weapon keeps its own ammunition, and a restart refills
both. If the rifle is completely out of ammunition when the player pulls the trigger, the game
switches to the pistol on its own. With the rifle drawn, the game behaves exactly as it does today.

Decisions recorded during discovery: second weapon kind (DM-01M97YQ022N5H6C9JV6Q1R5066), switch
controls (DM-01M97YSMSNRJAP95JZNBV6TGFQ), pistol ammunition (DM-01M97YTQ2N57AWS5HZYXHXM7T4), intent
confirmation including the auto-switch and switch-timing defaults (DM-01M97YVW30C9KEBQQ84HR661V3).

```mermaid
stateDiagram-v2
    [*] --> RifleDrawn: run starts or restarts
    RifleDrawn --> DrawingPistol: 2, Q, wheel, LB, SWAP\nor trigger with rifle fully empty
    DrawingPistol --> PistolDrawn: draw completes (≤ 0.5 s)
    PistolDrawn --> DrawingRifle: 1, Q, wheel, LB, SWAP
    DrawingRifle --> RifleDrawn: draw completes (≤ 0.8 s)
    DrawingPistol --> DrawingRifle: switch pressed again
    DrawingRifle --> DrawingPistol: switch pressed again
    note right of DrawingPistol: no firing while a draw is in progress;\nany reload in progress is cancelled, no rounds lost
```

## Domain Language

| Canonical term | Meaning | Avoid |
|---|---|---|
| **rifle** | The existing automatic weapon (30-round magazine, 150 reserve, 26 damage per shot). | "main gun", "primary" |
| **pistol** | The new semi-automatic sidearm (12-round magazine, 48 reserve, about 34 damage per shot). | "gun" (ambiguous), "handgun", "secondary" |
| **drawn weapon** | The one weapon currently in the player's hands; fire, aim and reload act on it. | "active", "equipped", "selected" |
| **switch** | Putting the drawn weapon away and drawing the other one. | "swap" (except as the touch button label SWAP) |
| **draw time** | Time from the switch input until the newly drawn weapon can fire. | "equip time" |
| **magazine** / **reserve** | Rounds loaded in the drawn weapon / spare rounds carried for that weapon. | "clip", "ammo pool" |
| **fully empty** | A weapon whose magazine and reserve are both zero. | "dry" (in requirements) |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Carry and fire the pistol (Priority: P1)

A player deploys into a run and, besides the rifle, has a pistol. They press `2` and the pistol is
drawn. Each click of the fire button fires exactly one pistol shot; holding the button down does not
keep firing. The pistol aims and reloads with the same inputs as the rifle, and its shots damage
enemies harder than a single rifle round does.

**Why this priority**: Without a second weapon there is nothing to switch to; the pistol is the core
of the mission.

**Independent Test**: Start a run, press `2`, fire single shots at an enemy, reload with `R`, and
check the HUD ammo count and the enemy damage per hit.

**Acceptance Scenarios**:

1. **Given** a freshly started run, **When** the player presses `2`, **Then** the pistol is drawn, shown in the gloved hands, and the HUD shows "pistol" with 12 in the magazine and 48 in reserve.
2. **Given** the pistol is drawn with rounds in the magazine, **When** the player holds the fire button for two seconds, **Then** exactly one shot is fired.
3. **Given** the pistol is drawn, **When** the player clicks fire five times in quick succession, **Then** five shots are fired (subject to the maximum rate in FR-005) and the magazine drops by five.
4. **Given** a pistol shot hits an enemy, **When** damage is applied, **Then** the enemy loses about 34 health, more than one rifle hit (26).
5. **Given** the pistol magazine is not full and reserve rounds remain, **When** the player presses reload, **Then** the pistol reloads from its own reserve and the rifle's ammunition is unchanged.

---

### User Story 2 - Switch between rifle and pistol on any device (Priority: P1)

During play, a keyboard-and-mouse player presses `1` for the rifle, `2` for the pistol, or turns the
mouse wheel or presses `Q` to switch to the other weapon. A gamepad player presses the left bumper
(LB). A touch player taps a new SWAP button. The drawn weapon is put away and the other one comes up
after a short draw; the pistol comes up faster than the rifle.

**Why this priority**: Switching is the other half of the request; a pistol the player cannot reach
has no value.

**Independent Test**: In one run, switch weapons with each binding (`1`, `2`, wheel up, wheel down,
`Q`, LB, SWAP) and check the drawn weapon and HUD after each.

**Acceptance Scenarios**:

1. **Given** the rifle is drawn, **When** the player presses `2`, **Then** the pistol is drawn and can fire within 0.5 s.
2. **Given** the pistol is drawn, **When** the player presses `1`, **Then** the rifle is drawn and can fire within 0.8 s.
3. **Given** the rifle is drawn, **When** the player presses `1`, **Then** nothing changes (no draw animation, no delay).
4. **Given** either weapon is drawn, **When** the player presses `Q`, turns the mouse wheel one notch in either direction, presses LB on a standard-mapping gamepad, or taps SWAP, **Then** the other weapon is drawn.
5. **Given** a switch is in progress, **When** the player presses fire, **Then** no shot is fired until the draw completes.
6. **Given** the rifle is mid-reload, **When** the player switches to the pistol, **Then** the reload is cancelled, no rounds are lost from the rifle's magazine or reserve, and switching back lets the player reload again.
7. **Given** the game is on the title screen or paused, **When** the player presses any switch input, **Then** the drawn weapon does not change.

---

### User Story 3 - Each weapon keeps its own ammunition, and the pistol is the backup (Priority: P2)

A player empties most of the rifle, switches to the pistol, fires a few shots, and switches back: each
weapon shows exactly the rounds it had. When the rifle is completely out (magazine and reserve both
zero) and the player pulls the trigger, the game draws the pistol for them. Restarting the mission
refills both weapons and starts with the rifle drawn.

**Why this priority**: The pistol's role is a backup when the rifle runs dry; separate ammunition and
the auto-switch make that role work, but switching and firing (P1) are useful without them.

**Independent Test**: Fire the rifle until fully empty, pull the trigger, and confirm the pistol is
drawn; then restart and confirm both weapons are full and the rifle is drawn.

**Acceptance Scenarios**:

1. **Given** the rifle has 7 + 40 rounds and the pistol 12 + 48, **When** the player switches to the pistol, fires 3 shots and switches back, **Then** the rifle shows 7 + 40 and the pistol 9 + 48.
2. **Given** the rifle is drawn and fully empty and the pistol has rounds left, **When** the player pulls the trigger, **Then** the pistol is drawn automatically (same draw time as a manual switch).
3. **Given** the rifle is drawn and fully empty and the pistol is also fully empty, **When** the player pulls the trigger, **Then** no switch happens and the empty-weapon behaviour of today applies.
4. **Given** the rifle magazine is empty but its reserve is not, **When** the player pulls the trigger, **Then** no auto-switch happens; the rifle behaves as it does today.
5. **Given** any ammunition state, **When** the player restarts the mission, **Then** the rifle is drawn with 30 + 150 and the pistol has 12 + 48.

---

### User Story 4 - See and learn the new weapon (Priority: P2)

The HUD always tells the player which weapon is drawn and that weapon's magazine and reserve. The
in-game Controls panel and the README controls table list the switch inputs on every device, and the
pistol has its own shot sound.

**Why this priority**: Without feedback the player cannot tell which weapon is drawn or learn the
controls, but the feature works without it.

**Independent Test**: Open the Controls panel and the README controls table and check the switch
rows; switch weapons and check the HUD label and ammo; fire each weapon and listen for distinct
shot sounds.

**Acceptance Scenarios**:

1. **Given** either weapon is drawn, **When** the player looks at the HUD, **Then** it names the drawn weapon and shows its magazine and reserve.
2. **Given** the Controls panel is open, **When** the player reads it, **Then** it lists `1` / `2`, mouse wheel, `Q`, LB and SWAP as weapon-switch controls.
3. **Given** the pistol is fired, **When** the shot sounds, **Then** it is audibly different from a rifle shot.

### Edge Cases

- Several switch inputs in quick succession (e.g. wheel spun several notches): each input toggles the target weapon; the weapon drawn at the end is the last one requested, and the draw time restarts from the latest switch.
- Switching while aiming down sights: aiming is released for the switch; if the aim input is still held when the draw completes, the new weapon aims.
- Switching while sprinting, crouching or jumping is allowed and does not change movement.
- Switching while holding `E` to cut a relay: the cut is not interrupted by the switch input.
- The mouse-capture fallback mode (no pointer lock): `1`, `2`, `Q` and the wheel still switch.
- A gamepad without the "standard" mapping does nothing, as today; LB therefore does nothing on it.
- Touch: the SWAP button must fit inside the screen's safe areas alongside the existing buttons and must not overlap FIRE, AIM, RLD, USE, JUMP or pause.
- Pistol fully empty and rifle drawn with rounds: no auto-switch ever happens toward an empty weapon; manual switching to an empty pistol is allowed and the empty-weapon behaviour applies.
- Player death or mission end mid-switch: no error; the next run starts with the rifle drawn.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status |
|----|-------|------------|----------|--------|
| FR-001 | Player carries two weapons | As a player, I want to carry both the rifle and the pistol from the start of every run, with the rifle drawn, so that I always have a backup. | High | Open |
| FR-002 | Pistol on-screen model | As a player, I want the pistol shown in the existing gloved hands when it is drawn, in the game's established visual style, so that I can see which weapon I hold. | High | Open |
| FR-003 | Pistol semi-automatic fire | As a player, I want each fire press to fire exactly one pistol shot, and holding fire not to repeat, so that the pistol feels like a semi-automatic sidearm. | High | Open |
| FR-004 | Pistol damage | As a player, I want each pistol hit to deal about 34 damage (more than one rifle hit), so that single deliberate shots matter. | High | Open |
| FR-005 | Pistol maximum fire rate | As a player, I want the pistol to fire no faster than 6 shots per second however fast I click, so that it stays a backup and not a replacement for the rifle. | Medium | Open |
| FR-006 | Pistol ammunition | As a player, I want the pistol to have its own 12-round magazine and 48 reserve rounds, reloaded with the same reload input, so that its ammunition is separate from the rifle's. | High | Open |
| FR-007 | Ammunition kept per weapon | As a player, I want each weapon to keep its own magazine and reserve counts when I switch away and back, so that switching never loses or moves rounds. | High | Open |
| FR-008 | Aim with the pistol | As a player, I want the aim input to aim down the pistol's sights when the pistol is drawn, so that both weapons share one control scheme. | Medium | Open |
| FR-009 | Keyboard direct selection | As a keyboard player, I want `1` to draw the rifle and `2` to draw the pistol, and pressing the key of the already-drawn weapon to do nothing, so that I can pick a weapon directly. | High | Open |
| FR-010 | Keyboard and mouse toggle | As a keyboard-and-mouse player, I want `Q` and one mouse-wheel notch in either direction to switch to the other weapon, so that I can switch without looking for a key. `Q` stops being an input with no effect. | High | Open |
| FR-011 | Gamepad toggle | As a gamepad player, I want the left bumper (LB) on a standard-mapping gamepad to switch to the other weapon, so that I can switch with a controller. | High | Open |
| FR-012 | Touch SWAP button | As a touch player, I want a SWAP button that switches to the other weapon, placed inside the safe areas without overlapping existing buttons, so that I can switch on a phone or tablet. | High | Open |
| FR-013 | Draw time | As a player, I want a switch to finish so the pistol can fire within 0.5 s and the rifle within 0.8 s of the switch input, with no shots fired while a draw is in progress, so that switching has weight but the pistol comes out fast. | Medium | Open |
| FR-014 | Switch cancels reload safely | As a player, I want switching mid-reload to cancel the reload without losing any rounds, so that switching is always safe. | Medium | Open |
| FR-015 | Switching only during play | As a player, I want switch inputs to be ignored on the title screen and while paused, so that menus behave as today. | Medium | Open |
| FR-016 | Auto-switch when rifle is fully empty | As a player, I want the game to draw the pistol when I pull the trigger with the rifle fully empty (magazine and reserve zero) and the pistol has rounds, so that the pistol works as a backup. No auto-switch happens in any other case. | Medium | Open |
| FR-017 | Restart refills both weapons | As a player, I want a mission restart to refill the rifle to 30 + 150 and the pistol to 12 + 48 and draw the rifle, so that each run starts the same. | High | Open |
| FR-018 | HUD shows the drawn weapon | As a player, I want the HUD to name the drawn weapon and show its magazine and reserve, so that I always know what I am holding and how much ammunition it has. | High | Open |
| FR-019 | Pistol shot sound | As a player, I want the pistol to have its own shot sound, audibly different from the rifle's, so that I can hear which weapon fired. | Medium | Open |
| FR-020 | Controls documented | As a player, I want the in-game Controls panel and the README controls table to list every weapon-switch input on keyboard and mouse, touch and gamepad, so that I can learn them (SALT-007). | Medium | Open |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Frame rate | With the pistol drawn and while switching, mean frame time on the project's performance check stays within 5% of the rifle-only baseline, and draw-call and triangle counts are reported before and after (SALT-003). | Performance | High | Open |
| NFR-002 | No per-frame allocation | Switching weapons and firing the pistol create no new geometries, materials or textures after the game reaches its playable state; any created at load are disposed of on teardown (SALT-003). | Performance | High | Open |
| NFR-003 | Rifle behaviour unchanged | With the rifle drawn and no switch input, every existing automated replay check passes with its current tolerances and every existing visual check passes with its current thresholds. | Reliability | High | Open |
| NFR-004 | Boots and stays playable | The production build succeeds, all unit tests pass, and the headless smoke check shows the game booting to its playable state with zero uncaught errors and zero console errors (SALT-001). | Reliability | High | Open |
| NFR-005 | Switch responsiveness | 100% of switch inputs given during play start a switch on the next rendered frame; none are dropped. | Usability | Medium | Open |
| NFR-006 | Automated coverage of new behaviour | Automated checks cover pistol single-shot firing, per-weapon ammunition, each switch input on keyboard and mouse, the auto-switch rule and restart refill; each check fails if its rule is broken. | Maintainability | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Look and feel | The pistol model, HUD weapon label and SWAP button reuse the existing colour tokens, fonts and visual idioms; no new colours, fonts or idioms without the owner's approval (SALT-004). | Design | High | Open |
| C-002 | No new dependencies | No new npm dependencies; the build stays a static, offline-capable site (SALT-006). | Technical | High | Open |
| C-003 | Owner playtest gate | Every work package that changes game feel or rendering is done only after the owner playtests it or explicitly waives the playtest, with the waiver and its reason recorded (SALT-002, SALT-008). | Process | High | Open |
| C-004 | Scope boundary | Out of scope: ammunition pickups or refills during a run, a third weapon, melee (its inputs stay as they are), weapon choice before deploying, and any change to enemies. | Business | High | Open |
| C-005 | Existing bindings preserved | All existing bindings other than `Q` keep their current actions; `Q`'s "no effect today" marker is removed because `Q` now switches weapons. | Technical | Medium | Open |
| C-006 | Handoff gate | `npm run check` passes before each work package is handed off (SALT-001); handoff notes say how the owner should playtest the change. | Process | High | Open |

### Key Entities

- **Weapon**: one of the two carried weapons (rifle, pistol); has a fire mode (automatic / semi-automatic), damage per shot, maximum fire rate, magazine capacity, draw time, on-screen model and shot sound.
- **Weapon ammunition state**: per weapon, the rounds in the magazine and in reserve; kept independently for each weapon and reset on restart.
- **Drawn weapon**: which weapon is in the player's hands, plus whether a switch (draw) is in progress; fire, aim and reload act on it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a playtest, the owner switches weapons with every listed input on keyboard and mouse, gamepad and touch, and each one draws the expected weapon on the first try (7 of 7 inputs).
- **SC-002**: The pistol is ready to fire within 0.5 s of a switch and the rifle within 0.8 s, measured in game time.
- **SC-003**: Across 20 rapid switches with fire held in between, no rounds are gained or lost on either weapon apart from shots actually fired.
- **SC-004**: All existing rifle-only replay and visual checks pass unchanged (0 regressions), and the frame-time change with the pistol drawn is under 5%.
- **SC-005**: The owner's playtest confirms the pistol reads as a distinct, semi-automatic backup weapon that fits the game's look, or the owner records a waiver.

## Assumptions

- Draw-time values (0.5 s pistol, 0.8 s rifle), the 6 shots-per-second pistol cap and the edge-case rules above are reasonable defaults confirmed as part of the Intent Summary; they can be tuned during the owner's playtest without changing the spec's intent.
- "About 34 damage" allows tuning within ±2 after playtest; it must stay above the rifle's 26.
- Pistol spread and recoil are tuned for feel during implementation; they are not specified here.
- The gamepad left bumper is the standard-mapping LB button, which has no action today.
- Repurposing `Q` overrides only the earlier decision that kept `Q` bound with no effect; the other "no effect today" inputs (melee) remain as they are.
- Existing test hooks that report weapon ammunition keep reporting the rifle's values while the rifle is drawn, so existing replay checks are unaffected.

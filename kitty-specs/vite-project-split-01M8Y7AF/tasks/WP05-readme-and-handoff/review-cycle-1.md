---
affected_files: []
cycle_number: 1
mission_slug: vite-project-split-01M8Y7AF
reproduction_command:
reviewed_at: '2026-12-03T17:40:56Z'
reviewer_agent: user
wp_id: WP05
---

# WP05 review feedback, cycle 1

Reviewer: reviewer-renata. Deliverable reviewed: `07f42a0` (README.md only).

Most of the README is accurate and checks out against the code. Commands,
sizes, dependency versions, bench exit codes, the capture recovery steps,
every URL setting, and all keyboard, touch and gamepad bindings except
melee match `public/game/saltline.js`, `package.json` and
`scripts/bench-compare.mjs`. One controls claim is wrong, and the owner's
playtest checklist depends on it, so the WP goes back.

## Required

**Issue 1: Melee is documented as working, but nothing in the script ever
triggers it.**

The README lists `Melee | F; V* or middle button* | none | RB* or R3*`. It
also singles out `Q` as the only binding "to an action nothing in the script
reads". The checklist then says "every row of the controls table below works".

The `melee` action is in the same state as `alt`:

- `melee` is put into the input set by the key map `h_` (KeyF, KeyV, offset
  ~1217605), by mouse button 1 (`g=P=>...P===1?"melee"`, ~1219758) and by
  gamepad buttons 5 and 11 (map `X`, ~1224416).
- The input object only exposes held actions through `down()`/`pressed()` and
  the fields `move/look/fire/ads/sprint/crouch`. The only literal calls in the
  whole script are `down("interact")`, `pressed("jump")`, `pressed("pause")`
  and `pressed("reload")`. No call passes a variable.
  `.has("melee")` appears nowhere.
- The audio module listens for `weapon:melee` (~1207533), but no code emits it.
  The only `weapon:*` events emitted are `weapon:fire`, `weapon:dry` and
  `weapon:reload`.
- All 10 occurrences of the string `melee` in the script are accounted for:
  the input maps above, that audio listener, and the enemy (`enemy:melee`,
  hound lunge) code.

The capture at `c27501f` contains the same code, so this is captured behaviour
and not a regression. But the README tells the owner it works. During the
mission-closing playtest (C-005), F doing nothing would look like a fault
caused by the split.

Fix: keep the row, because the game's own Controls panel lists `Melee: F`,
and add a note like the one for Q. Something like: "Melee (`F`, plus the
code-only `V`, middle button, `RB`, `R3`) is listed in the game's panel and
bound in the code, but nothing in the script acts on it, so it does nothing in
the original either." In the Playtest section, change "every row of the
controls table works" so it excludes melee, or ask the owner to confirm that
melee does nothing in both builds. Correct the WP05 Activity Log findings to
match.

## Should fix (small wording, same edit)

**Issue 2: The description of the mouse fallback is incomplete.** The README
copies the panel's note: "hold a mouse button and drag to look (left also
fires, right also aims)". In the code's `drag` mode, `mousemove` turns the
view whether or not a button is held (`if(r&&(...f.locked||f.mode==="drag"))`).
Resting the cursor within about 12% of the left or right edge, or about 10% of
the top or bottom edge, keeps it turning (`update()` at ~1225156, `x<.12`/`x>.88`). A
click fires. The game's own on-screen message for this mode
(`describeMode()`, ~1218538) says: "move the mouse to look, rest it at a
screen edge to keep turning · click fires · arrows or IJKL also turn". Either
use that wording, or keep the panel's text and add the edge-turning
behaviour.

**Issue 3: The note on automatic quality choice is slightly off** (`q` row).
`zy()` picks `low` when the user agent matches
`Android|iPhone|iPad|Mobile`, which includes tablets. It also picks `low` on
any touch device whose shorter screen side is under 900 px. So "phones and
small touch screens" undersells it. Also, with no `q`, a saved quality other
than `auto` is still applied on load, so the auto-pick only matters while the
setting is `auto`. Suggested wording: "...picks `low` on mobile or tablet
browsers and small touch screens, ...; a saved quality setting other than
Auto then replaces this choice." An unknown `q` value also falls back to the
automatic choice; you may say so.

## Optional

- Gamepad: only controllers that report the browser's `standard` mapping are
  read (`mapping==="standard"`). One clause in the README would prevent a
  "my pad does nothing" report.
- On the title screen, `Enter` also deploys (separate keydown listener at
  ~1376740). This is harmless and fine to leave out.

## Verified (no action needed)

- Scope: `07f42a0` touches only README.md. lanes.json gives README.md to
  lane-e alone.
- Commands: all seven scripts exist in package.json, and the descriptions
  match. `npm ci --ignore-scripts` reports 0 vulnerabilities, and npm ls shows
  vite 8.3.8, vitest 5.1.2 and @playwright/test 1.65.1, matching the
  Dependencies table. `npm run build` exits 0 and prints the classic-script
  warning quoted in the README. `npm test` passes 10/10. `npm run dev` serves
  `/` 200 and `/game/saltline.js` 200 (1,391,985 B).
- SC-001: the README gets from clone to play in 3 commands.
- FR-012: `node scripts/extract-capture.mjs --page <dir>` writes
  1,424,625 B, byte-identical to `git show c27501f:index.html`.
- NFR-006: 858 + 1,391,985 + 30,777 = 1,423,620 B, under the 1,495,856 B limit.
  The README's figures are correct.
- Bench: 1280x720 headed, 3 runs alternating, default `--seconds` 35, `--smoke`
  gives no verdict; exit codes 0/1/2 and the 5%/10% thresholds match
  bench-compare.mjs.
- URL settings `seed` (default 4207), `q` presets
  (test/low/medium/high/ultra from `Pr`), `autostart`, `noaudio`, `fov`,
  `shot` and `bench=1`/`#bench` all match `QC()`. The claim "a flag with an
  empty value does nothing; any value, even 0, turns it on" is correct for
  all four flags.
- Controls (keyboard, touch, gamepad) checked against `h_`, `$C`, `ZC`, the
  panel's gamepad note, the touch markup and the gamepad map `X`. All match
  apart from Issue 1.

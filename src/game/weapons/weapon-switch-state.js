// weapon module: pure weapon-switching rules (drawn weapon, draw timer, auto-switch); no three.js

/**
 * The switching rules (data-model.md "SwitchState"), with no three.js, DOM or `game` access.
 * The arsenal (WP03) owns one state, steps it once per gameplay frame and applies the reported effect.
 * This module only reports that a switch happened; hiding models, cancelling the reload and emitting
 * events are the arsenal's job.
 */

// One frame of margin under the spec's 0.5 s / 0.8 s limits (SC-002); research R7.
export var weaponSwitchDrawSeconds = { rifle: 0.75, pistol: 0.45 };
// A draw this close to 0 counts as complete: float subtraction can leave a residue that would add a frame.
export var weaponSwitchTimeEpsilon = 1e-6;

export function createWeaponSwitchState() {
  return {
    drawn: 'rifle', // 'rifle' | 'pistol': the weapon in the hands or being drawn
    drawRemaining: 0, // seconds; > 0 while a draw is in progress
    prevFireHeld: false, // for the trigger-pull edge used by the auto-switch
    // Allocated once and reused by every step: stepWeaponSwitchState never allocates.
    result: { switched: false, from: 'rifle', to: 'rifle', auto: false, drawing: false, fireBlocked: false },
  };
}

/** Reset to the start of a run (data-model Rule 5, FR-017): rifle drawn, nothing being drawn. */
export function resetWeaponSwitchState(switchState) {
  switchState.drawn = 'rifle';
  switchState.drawRemaining = 0;
  switchState.prevFireHeld = false;
  clearWeaponSwitchResult(switchState);
}

function clearWeaponSwitchResult(switchState) {
  const result = switchState.result;
  result.switched = false;
  result.auto = false;
  result.from = switchState.drawn;
  result.to = switchState.drawn;
  result.drawing = false;
  result.fireBlocked = false;
}

/** The other weapon kind. */
export function weaponSwitchOther(kind) {
  return kind === 'rifle' ? 'pistol' : 'rifle';
}

/** True while a draw is in progress. */
export function isWeaponSwitchDrawing(switchState) {
  return switchState.drawRemaining > weaponSwitchTimeEpsilon;
}

/**
 * One gameplay frame. Returns `switchState.result` (the same object every call).
 *
 * `frame` = { dt, playing, requests, requestCount, fireHeld, rifleFullyEmpty, pistolHasRounds, pistolAvailable }.
 * `requests` is the input's array plus `requestCount` valid entries (0–8), applied in order; entries past
 * `min(requestCount, requests.length)` are never read. Only `pistolAvailable` defaults to true when missing
 * (the arsenal runs before the pistol exists); everything else defaults falsy.
 *
 * Rules (data-model.md):
 * - `!playing`: requests ignored, auto-switch skipped, draw timer frozen (the loop does not update entities
 *   while paused, so this branch is a backstop). `prevFireHeld` is set to false: paused frames neither keep
 *   nor consume a pull edge, so a trigger held since before the pause cannot swallow the next real pull.
 *   Consequence: if the game ever steps this module while paused and resumes with the trigger already down,
 *   that frame reads as a pull.
 * - Requests in order: 'rifle' / 'pistol' target that kind, 'toggle' targets the other; unknown values are
 *   ignored. A request for the pistol while `pistolAvailable === false`, or for the drawn weapon (including
 *   during its draw, so it does not restart the timer), is a no-op. Every effective change sets `drawn` and
 *   restarts `drawRemaining` at the target's draw time.
 * - Several effective changes in one frame collapse into one effect: `from` is the weapon drawn at the start
 *   of the frame, `to` the final one. If the final weapon equals `from` (e.g. two toggles), `switched` is
 *   still true with `from === to`: the timer restarted, so the arsenal must re-run the draw pose.
 * - Auto-switch: only when no request changed the weapon, the rifle is drawn and not drawing, the trigger
 *   was pulled this frame (held and not held last frame), the rifle is fully empty and the pistol has rounds
 *   and is available. It behaves exactly like `request('pistol')` and sets `result.auto`.
 * - Then the draw timer counts down this frame's `dt`.
 */
export function stepWeaponSwitchState(switchState, frame) {
  clearWeaponSwitchResult(switchState);
  const playing = !!frame.playing;
  if (!playing) {
    switchState.prevFireHeld = false;
    reportWeaponSwitchDraw(switchState);
    return switchState.result;
  }
  const requestCount = Math.min(frame.requestCount, frame.requests.length);
  for (let requestIndex = 0; requestIndex < requestCount; requestIndex += 1) {
    applyWeaponSwitchRequest(switchState, frame.requests[requestIndex], frame);
  }
  applyWeaponSwitchAuto(switchState, frame);
  // The timer counts down after the requests and the auto-switch, so the switch frame is frame 0 of the draw.
  switchState.drawRemaining = Math.max(0, switchState.drawRemaining - frame.dt);
  if (switchState.drawRemaining <= weaponSwitchTimeEpsilon) switchState.drawRemaining = 0;
  reportWeaponSwitchDraw(switchState);
  return switchState.result;
}

function applyWeaponSwitchRequest(switchState, request, frame) {
  let target;
  if (request === 'rifle' || request === 'pistol') target = request;
  else if (request === 'toggle') target = weaponSwitchOther(switchState.drawn);
  else return; // unknown value: ignored
  if (target === 'pistol' && frame.pistolAvailable === false) return;
  if (target === switchState.drawn) return; // no-op, also during a draw (data-model Rule 2)
  // result.from stays the weapon drawn at the start of the frame (cleared there, never re-set).
  switchState.drawn = target;
  switchState.drawRemaining = weaponSwitchDrawSeconds[target];
  switchState.result.switched = true;
  switchState.result.to = target;
}

function applyWeaponSwitchAuto(switchState, frame) {
  const triggerPulled = !!frame.fireHeld && !switchState.prevFireHeld;
  switchState.prevFireHeld = !!frame.fireHeld;
  const canDrawPistol = frame.pistolAvailable !== false && !!frame.pistolHasRounds;
  const rifleReady = switchState.drawn === 'rifle' && switchState.drawRemaining === 0;
  if (switchState.result.switched || !triggerPulled || !frame.rifleFullyEmpty || !rifleReady || !canDrawPistol) return;
  switchState.drawn = 'pistol';
  switchState.drawRemaining = weaponSwitchDrawSeconds.pistol;
  switchState.result.switched = true;
  switchState.result.to = 'pistol';
  switchState.result.auto = true;
}

function reportWeaponSwitchDraw(switchState) {
  const drawing = isWeaponSwitchDrawing(switchState);
  switchState.result.drawing = drawing;
  switchState.result.fireBlocked = drawing;
}

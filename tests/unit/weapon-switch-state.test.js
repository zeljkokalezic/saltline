// Pure switching rules (src/game/weapons/weapon-switch-state.js): data-model.md Rules 1–5, FR-009, FR-013,
// FR-015, FR-016, FR-017. The module is pure, so Vitest imports it in Node with no DOM. No mocks: every
// assertion is on a rule's outcome.

import { describe, expect, it } from 'vitest';
import {
  createWeaponSwitchState,
  isWeaponSwitchDrawing,
  resetWeaponSwitchState,
  stepWeaponSwitchState,
  weaponSwitchDrawSeconds,
  weaponSwitchOther,
} from '../../src/game/weapons/weapon-switch-state.js';

const DT = 1 / 60;
const frame = (overrides = {}) => ({
  dt: DT,
  playing: true,
  requests: [],
  requestCount: 0,
  fireHeld: false,
  rifleFullyEmpty: false,
  pistolHasRounds: true,
  pistolAvailable: true,
  ...overrides,
});
const req = (...kinds) => ({ requests: kinds, requestCount: kinds.length });

const step = (state, overrides) => stepWeaponSwitchState(state, frame(overrides));
const ready = (state) => step(state, {});

describe('createWeaponSwitchState / resetWeaponSwitchState', () => {
  it('starts with the rifle drawn and nothing being drawn', () => {
    const state = createWeaponSwitchState();
    expect(state.drawn).toBe('rifle');
    expect(state.drawRemaining).toBe(0);
    expect(isWeaponSwitchDrawing(state)).toBe(false);
    const result = ready(state);
    expect(result).toMatchObject({ switched: false, from: 'rifle', to: 'rifle', auto: false, drawing: false });
  });

  it('reset returns a mid-draw pistol to the rifle, ready', () => {
    const state = createWeaponSwitchState();
    step(state, req('pistol'));
    expect(isWeaponSwitchDrawing(state)).toBe(true);
    resetWeaponSwitchState(state);
    expect(state.drawn).toBe('rifle');
    expect(state.drawRemaining).toBe(0);
    expect(state.prevFireHeld).toBe(false);
    expect(ready(state)).toMatchObject({
      switched: false,
      from: 'rifle',
      to: 'rifle',
      drawing: false,
      fireBlocked: false,
    });
  });

  it('weaponSwitchOther alternates the two kinds', () => {
    expect(weaponSwitchOther('rifle')).toBe('pistol');
    expect(weaponSwitchOther('pistol')).toBe('rifle');
  });
});

describe('direct selection (data-model Rule 2)', () => {
  it("'pistol' draws the pistol and reports one switch, not auto", () => {
    const state = createWeaponSwitchState();
    const result = step(state, req('pistol'));
    expect(state.drawn).toBe('pistol');
    expect(result).toMatchObject({ switched: true, from: 'rifle', to: 'pistol', auto: false });
    expect(state.drawRemaining).toBeCloseTo(weaponSwitchDrawSeconds.pistol - DT, 12);
  });

  it("'rifle' while the rifle is drawn is a no-op (US2 scenario 3)", () => {
    const state = createWeaponSwitchState();
    const result = step(state, req('rifle'));
    expect(result).toMatchObject({ switched: false, from: 'rifle', to: 'rifle', drawing: false });
    expect(state.drawRemaining).toBe(0);
  });

  it("'pistol' during a pistol draw does not restart the timer", () => {
    const state = createWeaponSwitchState();
    step(state, req('pistol'));
    step(state, {});
    const remainingBefore = state.drawRemaining;
    const result = step(state, req('pistol'));
    expect(result).toMatchObject({ switched: false });
    expect(state.drawRemaining).toBeCloseTo(remainingBefore - DT, 12);
  });
});

describe('toggle (data-model Rule 2)', () => {
  it("'toggle' alternates the drawn weapon", () => {
    const state = createWeaponSwitchState();
    expect(step(state, req('toggle')).to).toBe('pistol');
    expect(step(state, req('toggle')).to).toBe('rifle');
    expect(step(state, req('toggle')).to).toBe('pistol');
  });

  it('two toggles in one frame end on the start weapon but restart its timer', () => {
    const state = createWeaponSwitchState();
    const result = step(state, req('toggle', 'toggle'));
    expect(state.drawn).toBe('rifle');
    expect(result).toMatchObject({ switched: true, from: 'rifle', to: 'rifle', auto: false });
    expect(state.drawRemaining).toBeCloseTo(weaponSwitchDrawSeconds.rifle - DT, 12);
    expect(isWeaponSwitchDrawing(state)).toBe(true);
  });

  it('ignores unknown request values', () => {
    const state = createWeaponSwitchState();
    const result = step(state, req('shotgun', '', null, 2));
    expect(result.switched).toBe(false);
    expect(state.drawn).toBe('rifle');
  });
});

describe('last request wins with a timer restart (spec edge case)', () => {
  it("'pistol' then 'rifle' in one frame ends on the rifle with a 0.75 s draw", () => {
    const state = createWeaponSwitchState();
    const result = step(state, req('pistol', 'rifle'));
    expect(state.drawn).toBe('rifle');
    expect(result).toMatchObject({ switched: true, from: 'rifle', to: 'rifle' });
    expect(state.drawRemaining).toBeCloseTo(weaponSwitchDrawSeconds.rifle - DT, 12);
  });

  it('a toggle mid-draw retargets and restarts from the latest input', () => {
    const state = createWeaponSwitchState();
    step(state, req('pistol'));
    step(state, {});
    const result = step(state, req('toggle'));
    expect(state.drawn).toBe('rifle');
    // `from` is the weapon drawn at the start of this frame: the pistol mid-draw.
    expect(result).toMatchObject({ switched: true, from: 'pistol', to: 'rifle' });
    expect(state.drawRemaining).toBeCloseTo(weaponSwitchDrawSeconds.rifle - DT, 12);
  });
});

describe('draw timing (data-model Rule 4, FR-013, SC-002)', () => {
  // Frames of a draw, counted from the switch frame (frame 0) to the first frame the weapon may fire.
  const drawFrames = (kind) => {
    const state = createWeaponSwitchState();
    if (kind === 'rifle') {
      // The run starts with the rifle drawn, so the rifle draw is reached from the pistol.
      step(state, req('toggle'));
      settleDraw(state);
      step(state, req('rifle'));
    } else {
      step(state, req(kind));
    }
    // The switch frame already counted down once; frameIndex counts the frames after it.
    for (let frameIndex = 1; frameIndex <= 200; frameIndex += 1) {
      if (!step(state, {}).fireBlocked) return { frames: frameIndex + 1, elapsed: (frameIndex + 1) * DT };
    }
    throw new Error(`the ${kind} draw never completed`);
  };

  const settleDraw = (state) => {
    while (isWeaponSwitchDrawing(state)) step(state, {});
  };

  it('the pistol is fire-ready on the 27th 1/60 s frame (≤ 0.5 s)', () => {
    const { frames, elapsed } = drawFrames('pistol');
    expect(frames).toBe(27);
    expect(elapsed).toBeLessThanOrEqual(0.5);
  });

  it('the rifle is fire-ready on the 45th 1/60 s frame (≤ 0.8 s)', () => {
    const { frames, elapsed } = drawFrames('rifle');
    expect(frames).toBe(45);
    expect(elapsed).toBeLessThanOrEqual(0.8);
  });

  it('fire is blocked for the 26 frames of a pistol draw and unblocked on the 27th', () => {
    const state = createWeaponSwitchState();
    const blocked = [step(state, req('pistol')).fireBlocked]; // the switch frame
    for (let frameIndex = 1; frameIndex <= 26; frameIndex += 1) blocked.push(step(state, {}).fireBlocked);
    expect(blocked.slice(0, 26)).toEqual(Array(26).fill(true));
    expect(blocked[26]).toBe(false);
  });

  it('the timer settles at exactly 0, never a float residue', () => {
    const state = createWeaponSwitchState();
    step(state, req('pistol'));
    for (let stepIndex = 0; stepIndex < 40; stepIndex += 1) step(state, {});
    expect(state.drawRemaining).toBe(0);
    expect(isWeaponSwitchDrawing(state)).toBe(false);
  });
});

describe('not playing (FR-015)', () => {
  it('ignores requests, freezes the timer and skips the auto-switch', () => {
    const state = createWeaponSwitchState();
    step(state, req('pistol'));
    const remaining = state.drawRemaining;
    const result = step(
      state,
      frame({ playing: false, ...req('rifle', 'pistol', 'toggle'), fireHeld: true, rifleFullyEmpty: true }),
    );
    expect(state.drawn).toBe('pistol');
    expect(state.drawRemaining).toBe(remaining);
    expect(result).toMatchObject({ switched: false, auto: false });
    expect(result.fireBlocked).toBe(true);
  });

  it('re-arms the trigger edge across a pause: a stale held flag cannot swallow the next pull', () => {
    const state = createWeaponSwitchState();
    step(state, frame({ fireHeld: true, rifleFullyEmpty: false })); // a pull with rounds left: no auto-switch
    step(state, frame({ playing: false, fireHeld: true, rifleFullyEmpty: false }));
    expect(step(state, frame({ playing: false, fireHeld: true, rifleFullyEmpty: false })).auto).toBe(false);
    step(state, frame({ fireHeld: false, rifleFullyEmpty: true }));
    expect(step(state, frame({ fireHeld: true, rifleFullyEmpty: true })).auto).toBe(true);
  });

  it('resuming with the trigger already down reads as a pull (the loop never steps while paused)', () => {
    const state = createWeaponSwitchState();
    step(state, frame({ playing: false, fireHeld: true, rifleFullyEmpty: true }));
    expect(step(state, frame({ fireHeld: true, rifleFullyEmpty: true })).auto).toBe(true);
  });
});

describe('auto-switch (FR-016, data-model Rule 3)', () => {
  const autoFrame = (overrides) => frame({ fireHeld: true, rifleFullyEmpty: true, ...overrides });

  it('switches to the pistol on a trigger pull with the rifle fully empty and pistol rounds', () => {
    const state = createWeaponSwitchState();
    const result = step(state, autoFrame());
    expect(state.drawn).toBe('pistol');
    expect(result).toMatchObject({ switched: true, from: 'rifle', to: 'pistol', auto: true, fireBlocked: true });
    expect(state.drawRemaining).toBeCloseTo(weaponSwitchDrawSeconds.pistol - DT, 12);
  });

  it('does not switch when the magazine is empty but the reserve has rounds', () => {
    const state = createWeaponSwitchState();
    const result = step(state, frame({ fireHeld: true, rifleFullyEmpty: false }));
    expect(result.auto).toBe(false);
    expect(state.drawn).toBe('rifle');
  });

  it('does not switch toward a pistol with no rounds', () => {
    const state = createWeaponSwitchState();
    expect(step(state, autoFrame({ pistolHasRounds: false })).auto).toBe(false);
    expect(state.drawn).toBe('rifle');
  });

  it('does not switch back from the pistol to the rifle', () => {
    const state = createWeaponSwitchState();
    step(state, req('pistol'));
    for (let stepIndex = 0; stepIndex < 40; stepIndex += 1) step(state, {});
    const result = step(state, autoFrame({ rifleFullyEmpty: true, pistolHasRounds: true }));
    expect(result.auto).toBe(false);
    expect(state.drawn).toBe('pistol');
  });

  it('does not switch while the trigger is held from the previous frame (pull edge only)', () => {
    const state = createWeaponSwitchState();
    step(state, frame({ fireHeld: true, rifleFullyEmpty: false })); // pull with rounds: no switch, edge consumed
    const held = step(state, frame({ fireHeld: true, rifleFullyEmpty: true })); // still held, now empty
    expect(held.auto).toBe(false);
    expect(state.drawn).toBe('rifle');
    // Releasing and pulling again does switch, so the edge is a real edge and not a blocked state.
    step(state, frame({ fireHeld: false, rifleFullyEmpty: true }));
    expect(step(state, autoFrame()).auto).toBe(true);
  });

  it('does not switch when a request already changed the weapon this frame', () => {
    const state = createWeaponSwitchState();
    const result = step(state, frame({ ...req('toggle'), fireHeld: true, rifleFullyEmpty: true }));
    expect(result).toMatchObject({ switched: true, to: 'pistol', auto: false });
  });

  it('does not switch while the rifle is still being drawn', () => {
    const state = createWeaponSwitchState();
    step(state, req('toggle')); // draw the pistol
    for (let stepIndex = 0; stepIndex < 40; stepIndex += 1) step(state, {});
    step(state, req('rifle')); // now the rifle is being drawn
    expect(isWeaponSwitchDrawing(state)).toBe(true);
    const result = step(state, autoFrame());
    expect(result.auto).toBe(false);
    expect(state.drawn).toBe('rifle');
  });

  it('does not switch when the pistol is unavailable', () => {
    const state = createWeaponSwitchState();
    expect(step(state, autoFrame({ pistolAvailable: false })).auto).toBe(false);
    expect(state.drawn).toBe('rifle');
  });
});

describe('pistolAvailable: false (the arsenal before the pistol exists)', () => {
  it("'pistol' and 'toggle' are no-ops", () => {
    const state = createWeaponSwitchState();
    expect(step(state, frame({ pistolAvailable: false, ...req('pistol') })).switched).toBe(false);
    expect(step(state, frame({ pistolAvailable: false, ...req('toggle') })).switched).toBe(false);
    expect(state.drawn).toBe('rifle');
    expect(step(state, frame({ pistolAvailable: false, ...req('rifle') })).to).toBe('rifle');
  });

  it('defaults to true when the field is missing', () => {
    const state = createWeaponSwitchState();
    expect(step(state, { ...frame({ ...req('pistol') }), pistolAvailable: undefined }).switched).toBe(true);
  });
});

describe('frame input limits', () => {
  it('a request count larger than the array does not throw and reads only the array', () => {
    const state = createWeaponSwitchState();
    const read = [];
    const requests = new Proxy(['pistol'], {
      get(target, property, receiver) {
        read.push(property);
        return Reflect.get(target, property, receiver);
      },
    });
    const input = { dt: DT, playing: true, requests, requestCount: 8, fireHeld: true, rifleFullyEmpty: true };
    const result = stepWeaponSwitchState(state, input);
    expect(result).toMatchObject({ switched: true, to: 'pistol' });
    expect(read.filter((property) => property !== 'length')).toEqual(['0']);
  });

  it('defaults a missing request count, fire state and ammo flags to falsy', () => {
    const state = createWeaponSwitchState();
    const result = stepWeaponSwitchState(state, { dt: DT, playing: true, requests: ['pistol'] });
    expect(result.switched).toBe(false);
    expect(result.auto).toBe(false);
    expect(result.drawing).toBe(false);
  });
});

describe('no per-frame allocation', () => {
  it('step returns the same result object every call', () => {
    const state = createWeaponSwitchState();
    const first = step(state, req('pistol'));
    const second = step(state, {});
    expect(second).toBe(first);
    expect(step(state, req('rifle'))).toBe(first);
  });
});

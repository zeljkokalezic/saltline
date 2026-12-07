// WP17 — the mission's first unit tests of the game logic the split extracted (FR-010, US5, C-004).
//
// How each helper is reached (T077). A helper qualifies when its result depends only on its arguments and it
// can run in Node. Two ways, in this order of preference:
//
//   1. import the module. `src/game/core/game-core.js` loads in Node (its only DOM reads are inside
//      `resolveQualityPreset`), and so does `src/game/actors/gull-and-hound.js`; both are imported and called;
//   2. evaluate source text in a fresh `node:vm` context, for code that is not an importable module. Only the
//     reference's own minified generator needs this, in the RNG block below.
//
// No function body is copied into this file, and no game code changed to make a helper testable (C-004).
//
// Skipped candidates, with the reason:
//
//   - `src/game/saltline.js`, `bootGame`: URL settings are parsed with `new URLSearchParams(location.search)`
//     inside the boot function itself. It reads `location` directly, so there is no pure parser to call (T080).
//   - `src/game/ui/menus.js`, `loadSavedSettings`: reads `localStorage`, is not exported, and needs other
//     module bindings (`settingsStorageKey`, `qualityPresetNames`), so it is neither pure nor extractable (T080).
//   - `resolveQualityPreset` (game-core.js): probes `navigator`, `screen` and `document` for a WebGL renderer.
//   - `createPhysics`, `createGame`, `createInput`, … : factories over a `game` object, not pure helpers.
//   - `stepSpringTowards` (gull-and-hound.js): pure maths, but not exported, and it steps the state it is
//     handed rather than returning a value, so it belongs in a test of its caller.
//   - `clampToRange` (gull-and-hound.js): a second clamp of the same shape as `clamp`; `clamp` covers the idea.
//   - the geometry builders in game-core.js (`boxGeometry`, `beveledBoxGeometry`, `tubeGeometry`, …): they
//     allocate three.js geometry rather than compute a value, and the fidelity check covers them.

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { loadReference } from '../../scripts/game-fidelity.mjs';
import { shortestAngleDifference } from '../../src/game/actors/gull-and-hound.js';
import {
  clamp,
  clamp01,
  createSeededRandom,
  exponentialDamp,
  lerp,
  smoothstep,
} from '../../src/game/core/game-core.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

// ---------------------------------------------------------------------------------------------
// Running code that is not an importable module
// ---------------------------------------------------------------------------------------------

/**
 * Run one piece of source text in a fresh context: no DOM, no module state, only the built-ins a fresh realm
 * has (`Math`, `Number`, …). The parentheses make both a `function` declaration and an arrow function into an
 * expression whose value is the function itself, so the real source runs and nothing else does.
 */
function evaluateAlone(source) {
  return runInNewContext(`(${source})`, createContext(Object.create(null)));
}

// ---------------------------------------------------------------------------------------------
// The seeded random generator
// ---------------------------------------------------------------------------------------------

/**
 * The first eight values the game's random generator produces for seed 4207, the README's default seed.
 *
 * How they were computed, and why they are not a copy of the code under test (US5 scenario 2):
 * `loadReference()` (scripts/game-fidelity.mjs) re-derives the minified reference module from the capture and
 * pins it to tests/fixtures/game-reference.json. The generator is the one top-level function of that module
 * whose source carries all three of `REFERENCE_FINGERPRINT` below; in the reference it is
 * `function il(i = 1337)`. The pairing is not a guess: the reference's boot code reads
 * `rng: il(+(i.seed || 4207))`, the same call `src/game/saltline.js` makes as `createSeededRandom(+(params.seed || 4207))`.
 * The numbers came from running that reference function once through `node:vm` and drawing eight values.
 * The second test in this block runs that same computation again at run time, so these numbers cannot go
 * stale unnoticed.
 */
const REFERENCE_VALUES_FOR_SEED_4207 = [
  0.13735605729743838, 0.29776155576109886, 0.4384602855425328, 0.8275199378840625, 0.3013846904505044,
  0.5631244271062315, 0.9673764519393444, 0.0284242935013026,
];

/** Marks every seeded generator in the reference shares with this one, and only this one shares all three. */
const REFERENCE_FINGERPRINT = ['1831565813', '=1337', '.fork='];

const DRAW_COUNT = 8;
const DEFAULT_SEED = 4207;

/** The first `count` values of a generator, as a plain array. */
function firstValues(random, count = DRAW_COUNT) {
  const values = [];
  for (let index = 0; index < count; index++) values.push(random());
  return values;
}

/** The reference's own generator, located by fingerprint and evaluated alone in a fresh context. */
function referenceSeededRandom() {
  const { code, body } = loadReference({ root });
  const matches = body.filter(
    (statement) =>
      statement.type === 'FunctionDeclaration' &&
      REFERENCE_FINGERPRINT.every((mark) => code.slice(statement.start, statement.end).includes(mark)),
  );
  if (matches.length !== 1) {
    throw new Error(
      `expected exactly one reference generator matching ${REFERENCE_FINGERPRINT}, found ${matches.length}`,
    );
  }
  return evaluateAlone(code.slice(matches[0].start, matches[0].end));
}

describe('createSeededRandom (src/game/core/game-core.js)', () => {
  it('produces the values the game produces today for seed 4207', () => {
    expect(firstValues(createSeededRandom(DEFAULT_SEED))).toEqual(REFERENCE_VALUES_FOR_SEED_4207);
  });

  it("still agrees with the reference, so the pinned values are the game's today", () => {
    expect(firstValues(referenceSeededRandom()(DEFAULT_SEED))).toEqual(REFERENCE_VALUES_FOR_SEED_4207);
  });

  it('is deterministic: the same seed twice gives the same sequence', () => {
    const firstRun = firstValues(createSeededRandom(DEFAULT_SEED));
    const secondRun = firstValues(createSeededRandom(DEFAULT_SEED));
    expect(secondRun).toEqual(firstRun);
    expect(secondRun).toEqual(REFERENCE_VALUES_FOR_SEED_4207);
  });

  it('gives a different sequence for a different seed', () => {
    const otherSeed = firstValues(createSeededRandom(1));
    expect(otherSeed).not.toEqual(REFERENCE_VALUES_FOR_SEED_4207);
    expect(otherSeed).toHaveLength(DRAW_COUNT);
  });
});

// ---------------------------------------------------------------------------------------------
// Maths helpers
// ---------------------------------------------------------------------------------------------

describe('clamp (src/game/core/game-core.js)', () => {
  it('leaves a value inside the range alone', () => {
    expect(clamp(0.5, 0, 1)).toBe(0.5);
    expect(clamp(-0.25, -1, 1)).toBe(-0.25);
  });

  it('holds a value at the bound it crosses, including exactly on the bound', () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(0, 0, 1)).toBe(0);
    expect(clamp(1, 0, 1)).toBe(1);
  });
});

describe('clamp01 (src/game/core/game-core.js)', () => {
  it('holds a value at 0 and 1 and leaves the middle alone', () => {
    expect(clamp01(-0.4)).toBe(0);
    expect(clamp01(1.9)).toBe(1);
    expect(clamp01(0)).toBe(0);
    expect(clamp01(1)).toBe(1);
    expect(clamp01(0.3)).toBeCloseTo(0.3, 12);
  });
});

describe('lerp (src/game/core/game-core.js)', () => {
  it('starts at `start` and ends at `end`', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(-1, 1, 0)).toBe(-1);
    expect(lerp(-1, 1, 1)).toBe(1);
  });

  it('measures the way across the range', () => {
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(lerp(-1, 1, 0.25)).toBe(-0.5);
    expect(lerp(0, 100, 0.07)).toBeCloseTo(7, 12);
  });
});

describe('smoothstep (src/game/core/game-core.js)', () => {
  it('is 0 at and below edge0 and 1 at and above edge1', () => {
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(10, 20, 5)).toBe(0);
    expect(smoothstep(10, 20, 25)).toBe(1);
  });

  it('blends to a half at the middle of the edges', () => {
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(10, 20, 15)).toBe(0.5);
    expect(smoothstep(0, 1, 0.25)).toBeCloseTo(0.15625, 12);
  });
});

describe('exponentialDamp (src/game/core/game-core.js)', () => {
  it('does not move when no time passes', () => {
    expect(exponentialDamp(3, 10, 4, 0)).toBe(3);
  });

  it('covers 1 - e^-1 of the way after one unit of time at lambda 1', () => {
    // 10 * (1 - e^-1); e^-1 is 0.36787944117144233.
    expect(exponentialDamp(0, 10, 1, 1)).toBeCloseTo(6.321205588285577, 10);
  });

  it('gets within 1e-7 of the target after 20 units of time', () => {
    expect(exponentialDamp(0, 10, 1, 20)).toBeCloseTo(10, 7);
    expect(exponentialDamp(10, 0, 2, 20)).toBeCloseTo(0, 7);
  });
});

describe('shortestAngleDifference (src/game/actors/gull-and-hound.js)', () => {
  it('keeps a difference under half a turn as it is, with its sign', () => {
    expect(shortestAngleDifference(3, 0)).toBe(3);
    expect(shortestAngleDifference(0, 3)).toBe(-3);
    expect(shortestAngleDifference(1, 0.75)).toBeCloseTo(0.25, 12);
  });

  it('wraps a difference of more than half a turn back the short way', () => {
    expect(shortestAngleDifference(7, 0)).toBeCloseTo(7 - 2 * Math.PI, 12);
    expect(shortestAngleDifference(0, 7)).toBeCloseTo(2 * Math.PI - 7, 12);
    // One and a half turns wraps to exactly half a turn: the wrap keeps ±π on the positive side.
    expect(shortestAngleDifference(Math.PI * 3, 0)).toBeCloseTo(Math.PI, 12);
  });

  it('leaves whole turns at zero and half turns at ±π', () => {
    expect(shortestAngleDifference(Math.PI * 4, 0)).toBe(0);
    expect(shortestAngleDifference(0, Math.PI * -2)).toBe(0);
    expect(shortestAngleDifference(Math.PI, 0)).toBe(Math.PI);
    expect(shortestAngleDifference(0, Math.PI)).toBe(-Math.PI);
  });
});

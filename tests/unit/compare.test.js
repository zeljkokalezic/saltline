import { describe, expect, it } from 'vitest';
import { compare, formatMismatches, resolvePath, toleranceBounds } from '../e2e/support/compare.js';

// Unit proof for the comparison engine (contracts/replay-format.md, data-model.md).
// Runs in Node: the semantics must hold without a browser (T013).

const exact = (values) => ({ mode: 'exact', values });
const tolerance = (values, tolerances) => ({ mode: 'tolerance', values, tolerances });
const snapshotOf = (player, extras = {}) => ({ player, ...extras });

describe('compare — exact mode', () => {
  it('passes when numbers, strings, booleans and null are equal', () => {
    const result = compare(
      exact({ 'player.health': 100, 'game.state': 'playing', 'player.alive': true, 'run.retries': null }),
      snapshotOf({ health: 100, alive: true }, { game: { state: 'playing' }, run: { retries: null } }),
    );
    expect(result).toEqual([]);
  });

  it('fails on a difference of exactly 1e-6', () => {
    const result = compare(exact({ 'player.pos.x': 1 }), snapshotOf({ pos: { x: 1.000001 } }));
    expect(result).toEqual([{ path: 'player.pos.x', expected: 1, actual: 1.000001, rule: 'exact' }]);
  });

  it('fails on a difference of 2e-6', () => {
    const result = compare(exact({ 'player.pos.x': 1 }), snapshotOf({ pos: { x: 1.000002 } }));
    expect(result).toEqual([{ path: 'player.pos.x', expected: 1, actual: 1.000002, rule: 'exact' }]);
  });

  it('passes a difference below the rounding boundary (1.0000004 vs 1.0)', () => {
    const result = compare(exact({ 'player.pos.x': 1 }), snapshotOf({ pos: { x: 1.0000004 } }));
    expect(result).toEqual([]);
  });

  it('fails on a type mismatch: number vs string', () => {
    const result = compare(exact({ 'player.health': 100 }), snapshotOf({ health: '100' }));
    expect(result).toEqual([{ path: 'player.health', expected: 100, actual: '100', rule: 'exact' }]);
  });

  it('fails on a type mismatch: boolean vs 0', () => {
    const result = compare(exact({ 'player.alive': true }), snapshotOf({ alive: 0 }));
    expect(result).toEqual([{ path: 'player.alive', expected: true, actual: 0, rule: 'exact' }]);
  });

  it('reports one missing mismatch for an absent path', () => {
    const result = compare(exact({ 'player.pos.y': 0 }), snapshotOf({ pos: { x: 1, z: 2 } }));
    expect(result).toEqual([{ path: 'player.pos.y', expected: 0, actual: undefined, rule: 'missing' }]);
  });

  it('compares arrays by index with bracket paths', () => {
    const result = compare(
      exact({ 'enemies.list': [{ alive: true }, { alive: true }, { alive: false }] }),
      snapshotOf({}, { enemies: { list: [{ alive: true }, { alive: true }, { alive: true }] } }),
    );
    expect(result).toEqual([{ path: 'enemies.list[2].alive', expected: false, actual: true, rule: 'exact' }]);
  });

  it('recurses objects per key with dotted paths', () => {
    const result = compare(exact({ 'player.pos': { x: 1, y: 0, z: 3 } }), snapshotOf({ pos: { x: 1, z: 3 } }));
    expect(result).toEqual([{ path: 'player.pos.y', expected: 0, actual: undefined, rule: 'missing' }]);
  });
});

describe('compare — tolerance mode', () => {
  it('accepts an abs difference inside the bound and rejects one outside', () => {
    const expectation = (expected) => tolerance({ 'enemies.alive': expected }, { 'enemies.alive': { abs: 1 } });
    expect(compare(expectation(3), snapshotOf({}, { enemies: { alive: 2 } }))).toEqual([]);
    expect(compare(expectation(3), snapshotOf({}, { enemies: { alive: 0 } }))).toEqual([
      { path: 'enemies.alive', expected: 3, actual: 0, rule: 'abs' },
    ]);
  });

  it('accepts range bounds inclusively and rejects values outside', () => {
    const expectation = (expected) => tolerance({ 'player.health': expected }, { 'player.health': { min: 2, max: 4 } });
    expect(compare(expectation(3), snapshotOf({ health: 2 }))).toEqual([]);
    expect(compare(expectation(3), snapshotOf({ health: 4 }))).toEqual([]);
    expect(compare(expectation(3), snapshotOf({ health: 1 }))).toEqual([
      { path: 'player.health', expected: 3, actual: 1, rule: 'range' },
    ]);
    expect(compare(expectation(3), snapshotOf({ health: 5 }))).toEqual([
      { path: 'player.health', expected: 3, actual: 5, rule: 'range' },
    ]);
  });

  it('never passes a tolerance path that has no rule', () => {
    const result = compare(tolerance({ 'weapon.ammo': 30 }, {}), snapshotOf({}, { weapon: { ammo: 30 } }));
    expect(result).toEqual([{ path: 'weapon.ammo', expected: 30, actual: 30, rule: 'missing' }]);
  });

  it('reports a missing actual path even when a rule exists', () => {
    const result = compare(tolerance({ 'weapon.ammo': 30 }, { 'weapon.ammo': { abs: 0 } }), snapshotOf({}, {}));
    expect(result).toEqual([{ path: 'weapon.ammo', expected: 30, actual: undefined, rule: 'missing' }]);
  });

  it('compares non-numeric values with exact equality in tolerance mode (T015)', () => {
    // game.state holds its exact value even in tolerance mode; {abs: 0} is the rule.
    const expectation = tolerance(
      { 'game.state': 'playing', 'run.allCut': false },
      { 'game.state': { abs: 0 }, 'run.allCut': { abs: 0 } },
    );
    const snap = snapshotOf({}, { game: { state: 'playing' }, run: { allCut: false } });
    expect(compare(expectation, snap)).toEqual([]);

    const changed = snapshotOf({}, { game: { state: 'gameover' }, run: { allCut: true } });
    expect(compare(expectation, changed)).toEqual([
      { path: 'game.state', expected: 'playing', actual: 'gameover', rule: 'exact' },
      { path: 'run.allCut', expected: false, actual: true, rule: 'exact' },
    ]);
  });

  it('reports a type mismatch under exact when a tolerance rule exists but types differ', () => {
    const result = compare(
      tolerance({ 'game.state': 'playing' }, { 'game.state': { abs: 0 } }),
      snapshotOf({}, { game: { state: 42 } }),
    );
    expect(result).toEqual([{ path: 'game.state', expected: 'playing', actual: 42, rule: 'exact' }]);
  });

  it('still requires a rule for non-numeric paths in tolerance mode', () => {
    const result = compare(tolerance({ 'game.state': 'playing' }, {}), snapshotOf({}, { game: { state: 'playing' } }));
    expect(result).toEqual([{ path: 'game.state', expected: 'playing', actual: 'playing', rule: 'missing' }]);
  });
});

describe('compare — errors', () => {
  it('appends exactly one errors mismatch when the totals are non-zero', () => {
    const result = compare(exact({}), { errors: { page: 0, console: 1, game: 0 } });
    expect(result).toEqual([{ path: 'errors', expected: 0, actual: 1, rule: 'exact' }]);
  });

  it('appends nothing when every error total is zero', () => {
    expect(compare(exact({}), { errors: { page: 0, console: 0, game: 0 } })).toEqual([]);
  });

  it('appends the errors rule in tolerance mode too', () => {
    const result = compare(tolerance({}, {}), { errors: { page: 0, console: 0, game: 2 } });
    expect(result).toEqual([{ path: 'errors', expected: 0, actual: 2, rule: 'exact' }]);
  });
});

describe('formatMismatches', () => {
  it('formats one line per mismatch as path: expected X, got Y (rule)', () => {
    const mismatches = compare(
      exact({ 'game.state': 'playing', 'player.health': 100 }),
      snapshotOf({ health: 99 }, { game: { state: 'paused' } }),
    );
    expect(formatMismatches(mismatches)).toBe(
      'game.state: expected playing, got paused (exact)\nplayer.health: expected 100, got 99 (exact)',
    );
  });

  it('shows missing values as undefined and keeps a single line for one item', () => {
    const mismatches = compare(exact({ 'run.cut': 1 }), snapshotOf({}, {}));
    expect(formatMismatches(mismatches)).toBe('run.cut: expected 1, got undefined (missing)');
  });

  it('formats structured expectations with JSON', () => {
    const mismatches = [{ path: 'run.relays', expected: [1, 2], actual: [1], rule: 'exact' }];
    expect(formatMismatches(mismatches)).toBe('run.relays: expected [1,2], got [1] (exact)');
  });
});

describe('resolvePath', () => {
  it('resolves dotted and bracketed paths', () => {
    expect(resolvePath({ run: { relays: [{ cut: true }] } }, 'run.relays[0].cut')).toBe(true);
    expect(resolvePath({ enemies: { list: [{ hp: 7 }] } }, 'enemies.list[0].hp')).toBe(7);
  });

  it('returns undefined for absent or unreachable segments', () => {
    expect(resolvePath({ player: { pos: { x: 1 } } }, 'player.pos.y')).toBeUndefined();
    expect(resolvePath({ player: null }, 'player.pos.x')).toBeUndefined();
    expect(resolvePath({ enemies: { list: [] } }, 'enemies.list[0].hp')).toBeUndefined();
  });
});

describe('toleranceBounds', () => {
  it('keeps an abs width unchanged', () => {
    expect(toleranceBounds(12, { abs: 2 })).toEqual({ abs: 2 });
  });

  it('keeps a range width and re-centres it on the measured value', () => {
    expect(toleranceBounds(6, { min: 0, max: 10 })).toEqual({ min: 1, max: 11 });
    expect(toleranceBounds(5, { min: 0, max: 10 })).toEqual({ min: 0, max: 10 });
  });

  it('passes unknown shapes through untouched', () => {
    const record = { min: 3 };
    expect(toleranceBounds(5, record)).toBe(record);
  });
});

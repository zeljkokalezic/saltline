// Comparison engine for replay expectations (contracts/replay-format.md, data-model.md).
//
// Pure, dependency-free and browser-free so every rule is unit-tested in Node
// (T013, DIRECTIVE_041). `compare(expectation, snapshot)` returns a list of
// Mismatch `{ path, expected, actual, rule }`; an empty list means the snapshot
// satisfies the expectation.
//
// Rules:
// - exact:     numbers are rounded to 1e-6 on both sides then compared strictly;
//              strings, booleans and null compare strictly; a type mismatch is
//              always a mismatch. Arrays compare by index (`list[2].alive`),
//              objects recurse per key present in the expectation.
// - abs:       `|expected - actual| <= tolerances[path].abs`
// - range:     `tolerances[path].min <= actual <= tolerances[path].max`
// - missing:   a path absent from the snapshot, or (tolerance mode) a path with no
//              tolerance rule; it can never pass silently.
// In tolerance mode a non-numeric value (string, boolean, null) has no expressible
// tolerance and compares with exact equality under a rule that must still exist
// (game.state / run.allCut hold their exact value there, T015); a failure reports
// under 'exact'.
//
// The error rule is appended in every mode: page + console + game errors must total 0.

const PRECISION = 1e6;

function round1e6(value) {
  const rounded = Math.round(value * PRECISION) / PRECISION;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Splits a dotted path into segments, turning `list[2].alive` into ['list', '2', 'alive']. */
function parsePath(path) {
  const segments = [];
  let cursor = 0;
  while (cursor < path.length) {
    const open = path.indexOf('[', cursor);
    const dot = path.indexOf('.', cursor);
    const stop = open >= 0 && (dot < 0 || open < dot) ? open : dot;
    const end = stop < 0 ? path.length : stop;
    if (end > cursor) segments.push(path.slice(cursor, end));
    if (stop < 0) break;
    if (path[stop] === '.') {
      cursor = stop + 1;
      continue;
    }
    const close = path.indexOf(']', stop);
    if (close < 0 || close > path.length) return null;
    segments.push(path.slice(stop + 1, close));
    cursor = close + 1;
    if (path[cursor] === '.') cursor += 1;
  }
  return segments;
}

/**
 * Resolves a dotted path (`player.pos.x`, `run.relays[0].cut`) into a snapshot.
 * Returns undefined when any segment is absent or an intermediate value is null-ish.
 * Exported because the refresh path in replay.spec.js records values the same way.
 */
export function resolvePath(snapshot, path) {
  const segments = parsePath(path);
  if (!segments) return undefined;
  let current = snapshot;
  for (const segment of segments) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    if (!Object.hasOwn(current, segment)) return undefined;
    current = current[segment];
  }
  return current;
}

/** The rule name a tolerance record reports a failure under. */
function ruleName(record) {
  if (!record) return 'missing';
  if (record.abs !== undefined) return 'abs';
  if (record.min !== undefined && record.max !== undefined) return 'range';
  return 'missing';
}

function hasRule(record) {
  if (!record) return false;
  if (record.abs !== undefined) return typeof record.abs === 'number';
  return typeof record.min === 'number' && typeof record.max === 'number';
}

function compareScalar(mismatches, path, expected, actual, mode, tolerances) {
  // Both sides came through resolvePath; undefined means the snapshot does not
  // have this value at all, which is a mismatch in every mode.
  if (actual === undefined) {
    mismatches.push({ path, expected, actual: undefined, rule: 'missing' });
    return;
  }

  if (mode === 'tolerance') {
    const record = tolerances[path];
    if (!hasRule(record)) {
      // Configuration error: a tolerance path with no rule must never pass.
      mismatches.push({ path, expected, actual, rule: 'missing' });
      return;
    }
    const numeric =
      typeof expected === 'number' &&
      typeof actual === 'number' &&
      Number.isFinite(expected) &&
      Number.isFinite(actual);
    if (!numeric) {
      // Non-numeric values (strings, booleans, null) carry no expressible tolerance,
      // so they compare with exact equality even in tolerance mode — T015 requires
      // game.state/run.allCut to hold their exact value there. A rule must still
      // exist (checked above); the mismatch reports under 'exact'.
      if (typeof expected !== typeof actual || !Object.is(expected, actual)) {
        mismatches.push({ path, expected, actual, rule: 'exact' });
      }
      return;
    }
    if (record.abs !== undefined) {
      if (Math.abs(expected - actual) > record.abs) {
        mismatches.push({ path, expected, actual, rule: 'abs' });
      }
      return;
    }
    if (actual < record.min || actual > record.max) {
      mismatches.push({ path, expected, actual, rule: 'range' });
    }
    return;
  }

  if (typeof expected !== typeof actual) {
    mismatches.push({ path, expected, actual, rule: 'exact' });
    return;
  }
  if (typeof expected === 'number') {
    const equal =
      Number.isFinite(expected) && Number.isFinite(actual)
        ? round1e6(expected) === round1e6(actual)
        : Object.is(expected, actual);
    if (!equal) mismatches.push({ path, expected, actual, rule: 'exact' });
    return;
  }
  if (expected !== actual) mismatches.push({ path, expected, actual, rule: 'exact' });
}

function structuralRule(mode, tolerances, path) {
  if (mode !== 'tolerance') return 'exact';
  return ruleName(tolerances[path]);
}

function compareValue(mismatches, path, expected, actual, mode, tolerances) {
  if (actual === undefined) {
    mismatches.push({ path, expected, actual: undefined, rule: 'missing' });
    return;
  }

  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) {
      mismatches.push({ path, expected, actual, rule: structuralRule(mode, tolerances, path) });
      return;
    }
    for (let index = 0; index < expected.length; index += 1) {
      compareValue(mismatches, `${path}[${index}]`, expected[index], actual[index], mode, tolerances);
    }
    return;
  }

  if (isPlainObject(expected)) {
    if (!isPlainObject(actual)) {
      mismatches.push({ path, expected, actual, rule: structuralRule(mode, tolerances, path) });
      return;
    }
    for (const key of Object.keys(expected)) {
      const childPath = path ? `${path}.${key}` : key;
      const childActual = Object.hasOwn(actual, key) ? actual[key] : undefined;
      compareValue(mismatches, childPath, expected[key], childActual, mode, tolerances);
    }
    return;
  }

  compareScalar(mismatches, path, expected, actual, mode, tolerances);
}

function errorTotal(snapshot) {
  const errors = snapshot && snapshot.errors;
  if (!errors || typeof errors !== 'object') return 0;
  return (Number(errors.page) || 0) + (Number(errors.console) || 0) + (Number(errors.game) || 0);
}

/**
 * Compares an Expectation (mode, values, tolerances) against a StateSnapshot.
 * `values` is a map of dotted path -> expected value; keys may hold nested
 * objects/arrays, which recurse into index/key paths. Always appends the errors
 * rule (page + console + game totals must be 0).
 */
export function compare(expectation, snapshot) {
  const mismatches = [];
  const mode = expectation && expectation.mode === 'tolerance' ? 'tolerance' : 'exact';
  const values = (expectation && expectation.values) || {};
  const tolerances = (expectation && expectation.tolerances) || {};

  for (const [path, expected] of Object.entries(values)) {
    const actual = resolvePath(snapshot, path);
    compareValue(mismatches, path, expected, actual, mode, tolerances);
  }

  const total = errorTotal(snapshot);
  if (total > 0) {
    mismatches.push({ path: 'errors', expected: 0, actual: total, rule: 'exact' });
  }
  return mismatches;
}

function formatValue(value) {
  if (typeof value === 'string') return value;
  if (value === undefined) return 'undefined';
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
  return JSON.stringify(value);
}

/** One line per mismatch: `path: expected X, got Y (rule)`. */
export function formatMismatches(list) {
  return list
    .map(
      (item) => `${item.path}: expected ${formatValue(item.expected)}, got ${formatValue(item.actual)} (${item.rule})`,
    )
    .join('\n');
}

/**
 * Keeps a configured tolerance width around a newly measured value (refresh mode):
 * `{ abs: n }` stays centred on the measured value with the same width; a range
 * keeps its width and re-centres on the measured value. Unknown shapes pass through
 * untouched so a malformed rule never silently widens.
 */
export function toleranceBounds(value, record) {
  if (!record) return record;
  if (typeof record.abs === 'number') return { abs: record.abs };
  if (typeof record.min === 'number' && typeof record.max === 'number') {
    const half = (record.max - record.min) / 2;
    return { min: round1e6(value - half), max: round1e6(value + half) };
  }
  return record;
}

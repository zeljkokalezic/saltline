import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { compare, formatMismatches, resolvePath, toleranceBounds } from './support/compare.js';
import { openGame, play, urlFor } from './support/driver.js';

// WP03 gameplay replays (contracts/replay-format.md, data-model.md, SALT-001).
//
// Two recorded replays play through the WP01 frame driver and their end-state
// snapshot is compared with the recorded expectation:
// - movement: exact comparison (C-003), keyboard-only script that cuts a relay;
// - firing:   tolerance comparison (FR-006) because weapon spread is unseeded (R7).
//
// Every mismatch is reported one per line as `path: expected X, got Y (rule)`
// (FR-007); the list is never truncated.
//
// Refresh mode (`REPLAY_REFRESH=1`, set by WP04's `npm run test:refresh`) is the
// only path that writes the JSON files: it rewrites `expect.values` from the
// measured snapshot, keeps each configured tolerance width (toleranceBounds),
// updates `recordedWith`, and prints old -> new per changed field. Normal runs
// never open the files for writing.

const ORIGIN = 'http://localhost:4173/';
const REFRESH = process.env.REPLAY_REFRESH === '1';

const require = createRequire(import.meta.url);

/** Version of an installed package, found by walking up from its resolved entry. */
function packageVersion(name) {
  let dir = dirname(require.resolve(name));
  while (dir !== dirname(dir)) {
    const manifest = join(dir, 'package.json');
    if (existsSync(manifest)) {
      try {
        const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
        if (pkg.name === name) return pkg.version;
      } catch {
        // fall through and keep walking
      }
    }
    dir = dirname(dir);
  }
  return 'unknown';
}

const PLAYWRIGHT_VERSION = packageVersion('@playwright/test');

/** ReplayFile shape (data-model.md); loaded once per run. */
function loadReplay(name) {
  const path = fileURLToPath(new URL(`../replays/${name}.json`, import.meta.url));
  return { name, path, file: JSON.parse(readFileSync(path, 'utf8')) };
}

const REPLAYS = [loadReplay('movement'), loadReplay('firing')];

/**
 * Rewrites `expect.values` from the measured snapshot and records provenance.
 * Tolerance mode keeps each configured width around the new measured value; a
 * tolerance path without a rule is a configuration error and throws instead of
 * silently widening. Prints old -> new per changed value (T016).
 */
function refreshExpectation(replay, snapshot) {
  const expectation = replay.file.expect;
  const oldValues = expectation.values || {};
  const values = {};
  for (const path of Object.keys(oldValues)) {
    const actual = resolvePath(snapshot, path);
    if (actual === undefined) {
      throw new Error(`refresh: the snapshot has no value at ${path} — expectation and snapshot disagree on shape`);
    }
    if (expectation.mode === 'tolerance') {
      const record = (expectation.tolerances || {})[path];
      if (!record) {
        throw new Error(
          `refresh: tolerance mode requires a tolerance rule for ${path} — refusing to record without one`,
        );
      }
      expectation.tolerances[path] = toleranceBounds(actual, record);
    }
    const old = oldValues[path];
    if (JSON.stringify(old) !== JSON.stringify(actual)) {
      console.log(`[replay-refresh] ${replay.name} ${path}: ${JSON.stringify(old)} -> ${JSON.stringify(actual)}`);
    }
    values[path] = actual;
  }
  expectation.values = values;
  expectation.recordedWith = {
    chromium: replay.browserVersion || 'unknown',
    playwright: PLAYWRIGHT_VERSION,
    date: new Date().toISOString(),
  };
  writeFileSync(replay.path, `${JSON.stringify(replay.file, null, 2)}\n`);
}

/** Errors must be 0 in every mode (contract); checked before anything is recorded. */
function errorMismatches(snapshot) {
  return compare({ mode: 'exact', values: {} }, snapshot);
}

for (const replay of REPLAYS) {
  test(`${replay.name} replay matches its recorded expectation`, async ({ page, browser }) => {
    replay.browserVersion = browser.version();
    await openGame(page, ORIGIN + urlFor(replay.file.url));
    const snapshot = await play(page, replay.file);

    const errorsFound = errorMismatches(snapshot);
    expect(errorsFound, formatMismatches(errorsFound)).toEqual([]);

    if (REFRESH) {
      refreshExpectation(replay, snapshot);
      return;
    }

    // Normal run: compare only, never write. Every difference is visible, one per line.
    const mismatches = compare(replay.file.expect, snapshot);
    expect(mismatches, formatMismatches(mismatches)).toEqual([]);
  });
}

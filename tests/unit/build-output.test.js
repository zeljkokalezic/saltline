// Build-output contract for the three-from-npm swap (WP04, kitty-specs/three-from-npm-01M937BE/contracts/build-output.md).
// FR-005 (exactly one three.js copy), NFR-004 (size budget), NFR-006 (exact pin), C-004 (no leftover embedded copy).
// Skipped when dist/ is absent, exactly like the build half of fidelity.test.js.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const fromRoot = (...p) => join(root, ...p);

// NFR-004: the captured game script (1,391,985 bytes) plus 10%.
const SIZE_BUDGET_BYTES = 1_531_183;
const PINNED_THREE_VERSION = '0.180.0';

// FR-005 marker. Every copy of three's core module registers the instance guard exactly once:
//   window.__THREE__ ? console.warn("WARNING: Multiple instances of Three.js being imported.") : window.__THREE__ = REVISION
// (node_modules/three/src/Three.Core.js). So the warning text counts copies. `__THREE__` itself occurs
// twice per copy (read and write) and would not; in the capture the text is minified with double quotes,
// Vite 8's minifier emits it in backticks, so only the literal text is matched, not the quoting.
const THREE_COPY_MARKER = 'WARNING: Multiple instances of Three.js being imported.';

const distIndex = fromRoot('dist/index.html');
const hasBuild = existsSync(distIndex);

/** The src of the single module script Vite emitted into dist/index.html, or null. */
function emittedEntry(html) {
  const tags = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1]);
  if (tags.length !== 1) return null;
  return /\ssrc="([^"]*)"/.exec(tags[0])?.[1] ?? null;
}

function countOccurrences(haystack, needle) {
  return haystack.split(needle).length - 1;
}

describe.skipIf(!hasBuild)('build output (needs dist/: skipped until `npm run build` has run)', () => {
  const html = hasBuild ? readFileSync(distIndex, 'utf8') : '';
  const entry = emittedEntry(html);
  const assetsDir = fromRoot('dist/assets');
  const jsAssets = hasBuild
    ? readdirSync(assetsDir)
        .filter((name) => name.endsWith('.js'))
        .sort()
    : [];

  it('dist/index.html references exactly one bundled JS entry that exists', () => {
    expect(entry, 'one module script with a src in dist/index.html').not.toBeNull();
    expect(entry).toMatch(/^\.\/assets\/[\w.-]+\.js$/);
    expect(existsSync(fromRoot('dist', entry.replace(/^\.\//, ''))), `${entry} exists`).toBe(true);
  });

  it('bundles exactly one copy of three.js (FR-005)', () => {
    expect(jsAssets.length, 'dist/assets/*.js listed').toBeGreaterThan(0);
    const copies = jsAssets
      .map((name) => ({
        name,
        count: countOccurrences(readFileSync(join(assetsDir, name), 'utf8'), THREE_COPY_MARKER),
      }))
      .filter((row) => row.count > 0);
    expect(
      copies,
      `three.js instance-guard marker "${THREE_COPY_MARKER}" must occur exactly once across dist/assets/*.js; ` +
        `found in ${JSON.stringify(copies)}`,
    ).toHaveLength(1);
    expect(copies[0].count).toBe(1);
  });

  it('carries no leftover of the embedded copy (C-004, FR-003)', () => {
    expect(existsSync(fromRoot('dist/game/saltline.js')), 'dist/game/saltline.js is absent').toBe(false);
    expect(existsSync(fromRoot('dist/game')), 'dist/game/ is absent').toBe(false);
  });

  it('stays within the size budget (NFR-004)', () => {
    const sizes = jsAssets.map((name) => statSync(join(assetsDir, name)).size);
    const total = sizes.reduce((sum, size) => sum + size, 0);
    expect(total, `dist/assets/*.js total ${total} bytes exceeds the budget ${SIZE_BUDGET_BYTES}`).toBeLessThanOrEqual(
      SIZE_BUDGET_BYTES,
    );
  });

  it('pins three to exactly 0.180.0 and has it installed (NFR-006)', () => {
    const manifest = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8'));
    expect(manifest.dependencies?.three, 'package.json dependencies.three is an exact pin').toBe(PINNED_THREE_VERSION);
    // The installed copy, resolved by Node's own resolution from this file. Three's package.json is
    // not in its "exports" map, so createRequire refuses 'three/package.json'; the "import" condition
    // (what the bundler resolves) is resolved instead and its package.json read by path.
    const require = createRequire(import.meta.url);
    const entryPath = require.resolve('three', { conditions: new Set(['import']) });
    const packageJson = resolve(dirname(entryPath), '..', 'package.json');
    const installed = JSON.parse(readFileSync(packageJson, 'utf8'));
    expect(installed.name, 'resolved package').toBe('three');
    expect(installed.version, `installed three version (via ${entryPath})`).toBe(PINNED_THREE_VERSION);
  });
});

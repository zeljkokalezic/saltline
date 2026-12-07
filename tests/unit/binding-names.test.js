// The name gate (NFR-006, FR-004): every binding of the game source either carries a descriptive name or
// is on the conventional list, and a minified name that happens to be on that list is kept only when it
// is an idiomatic loop counter or is recorded with its role. The rules are
// contracts/fidelity-check.md "The name report" and research R7.
//
// The gate is off until WP16 names the last binding (`namesEnforced` in tests/fixtures/fidelity-gates.json).
// Until then the report is progress, and the shape of the fixtures is checked on every run anyway.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';
import { checkGameFidelity, readGates, readKeptNames } from '../../scripts/game-fidelity.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const namesFixture = JSON.parse(readFileSync(resolve(root, 'tests/fixtures/conventional-names.json'), 'utf8'));
const KEPT_NAMES = resolve(root, 'tests/fixtures/kept-names');
const IDENTIFIER = /^[$A-Z_a-z][$\w]*$/;
const THREE_IMPORTS = [
  "import * as THREE from 'three';",
  "import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';",
];

/** A full run parses and analyses two copies of a 698 KB module. */
const TIMEOUT = 120_000;

describe('conventional names and kept-names records', () => {
  it('holds at most 20 unique, valid identifiers', () => {
    const { names } = namesFixture;
    expect(names.length).toBeLessThanOrEqual(20);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name, name).toMatch(IDENTIFIER);
  });

  it('reads every kept-names record, and none when the directory is absent', () => {
    const { entries, files } = readKeptNames();
    const onDisk = existsSync(KEPT_NAMES)
      ? readdirSync(KEPT_NAMES)
          .filter((name) => name.endsWith('.json'))
          .sort()
      : [];
    expect(files).toEqual(onDisk);
    const seen = new Set();
    for (const entry of entries) {
      expect(Number.isInteger(entry.ref), JSON.stringify(entry)).toBe(true);
      expect(namesFixture.names, JSON.stringify(entry)).toContain(entry.name);
      expect(typeof entry.role, JSON.stringify(entry)).toBe('string');
      expect(entry.role.length, JSON.stringify(entry)).toBeGreaterThan(0);
      expect(seen.has(entry.ref), `ref ${entry.ref} recorded twice`).toBe(false);
      seen.add(entry.ref);
    }
  });
});

describe('the kept-conventional rule', () => {
  it('reports a kept listed name that nothing accepts', () => {
    // `i`, `t` and `x` are all on the conventional list, so keeping them is kept-conventional; `q` is
    // not on it and keeps its one-character reference name, so it is unrenamed.
    const report = nameReportFor('var i = 0;\nvar t = i;\nvar x = t;\nvar q = x;\nconsole.log(q);');
    expect(
      kept(report)
        .map((entry) => entry.name)
        .sort(),
    ).toEqual(['i', 't', 'x']);
    expect(unrenamed(report).map((entry) => entry.name)).toEqual(['q']);
  });

  it('accepts an i/j/k for-loop counter automatically', () => {
    const report = nameReportFor('for (var i = 0; i < 3; i++) { console.log(i); }');
    expect(kept(report)).toEqual([]);
    expect(unrenamed(report)).toEqual([]);
  });

  it('accepts a kept name recorded with its role', () => {
    const body = 'var t = 0;\nconsole.log(t);';
    const report = nameReportFor(body, {
      records: {
        'top-level.json': { accepted: [{ ref: declaringOffset(wrap(body), 't'), name: 't', role: 'frame delta' }] },
      },
    });
    expect(kept(report)).toEqual([]);
  });

  it('reports a record whose binding has since been renamed', () => {
    const body = 'var t = 0;\nconsole.log(t);';
    const records = {
      'top-level.json': { accepted: [{ ref: declaringOffset(wrap(body), 't'), name: 't', role: 'frame delta' }] },
    };
    expect(nameReportFor(body, { records }).filter((entry) => entry.stale)).toEqual([]);
    // The source renamed the binding the record keeps; the record now describes nothing.
    const renamed = body.replace('var t = 0;', 'var delta = 0;').replace('console.log(t);', 'console.log(delta);');
    const stale = nameReportFor(body, { records, source: renamed }).filter((entry) => entry.stale);
    expect(stale).toHaveLength(1);
    expect(stale[0].message).toMatch(/renamed/);
  });
});

describe('the binding-name gate (NFR-006)', () => {
  const { gates } = readGates();
  if (gates.namesEnforced) {
    it(
      'every binding of the game source is named or accepted',
      () => {
        const result = checkGameFidelity();
        const offenders = result.unrenamed;
        const shown = offenders
          .slice(0, 50)
          .map(
            (entry) => `${entry.file}:${entry.line}:${entry.column}  ${entry.name}  ${entry.kind}  in ${entry.scope}`,
          )
          .join('\n');
        expect(offenders, shown).toHaveLength(0);
        expect(result.stats.staleKeptNames).toBe(0);
      },
      TIMEOUT,
    );
  } else {
    it.skip('every binding of the game source is named or accepted (enforced by WP16 (namesEnforced=false))', () => {});
  }
});

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

const kept = (report) => report.filter((entry) => entry.kind === 'kept-conventional' && !entry.stale);
const unrenamed = (report) => report.filter((entry) => entry.kind === 'unrenamed');

/** A generated module's shape around a body: the two `three` imports plus a zero-argument arrow IIFE. */
const wrap = (body) => [...THREE_IMPORTS, `(() => {\n${body}\n})();`].join('\n');

/**
 * The name report over a small source of our own, measured against a reference of the same body.
 * `records` are written to a temporary kept-names directory — the real one belongs to the naming work
 * packages — and passed through the `keptNames` seam the check offers for exactly this. A record's `ref`
 * is an offset in the reference file, so `declaringOffset` takes the wrapped code, not the body.
 */
function nameReportFor(body, { records = null, source = body } = {}) {
  const reference = { code: wrap(body) };
  const directory = records ? mkdtempSync(join(tmpdir(), 'saltline-kept-names-')) : undefined;
  try {
    if (directory) {
      for (const [name, content] of Object.entries(records)) {
        writeFileSync(join(directory, name), `${JSON.stringify(content, null, 2)}\n`);
      }
    }
    // The source is the same body by default, which is what makes every name a kept one; `source`
    // replaces it when the case needs the source to differ from the reference.
    const code = wrap(source);
    return checkGameFidelity({
      files: new Map([['game.js', code]]),
      entry: 'game.js',
      reference,
      keptNames: directory,
    }).unrenamed;
  } finally {
    if (directory) rmSync(directory, { recursive: true, force: true });
  }
}

/** The offset of the identifier that declares `name` in a reference file. */
function declaringOffset(code, name) {
  let found = null;
  const program = parseAst(code);
  const visit = (node) => {
    if (!node || typeof node !== 'object' || found) return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (typeof node.type !== 'string') return;
    if (node.type === 'Identifier' && node.name === name) found = node;
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (value && typeof value === 'object') visit(value);
    }
  };
  visit(program);
  return found.start;
}

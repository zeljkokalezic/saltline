// The name gate (NFR-006, FR-004): every declared binding of the game source whose name is two
// characters or fewer must be on the conventional list. Since WP09 (DM-01M98MQ5YWTQBWHP2FG5VVMYYE)
// the gate needs no reference: without one it cannot tell a chosen `x` from a minifier's, so the
// kept-names records play no part in it. They and the describes below that exercise the retired
// fidelity checker's name rules through synthetic references are part of that record; none of them
// reads the real game source.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../scripts/derive-game-module.mjs';
import { checkGameFidelity, readKeptNames } from '../../scripts/game-fidelity.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const namesFixture = JSON.parse(readFileSync(resolve(root, 'tests/fixtures/conventional-names.json'), 'utf8'));
const CONVENTIONAL = new Set(namesFixture.names);
const KEPT_NAMES = resolve(root, 'tests/fixtures/kept-names');
const IDENTIFIER = /^[$A-Z_a-z][$\w]*$/;
const THREE_IMPORTS = [
  "import * as THREE from 'three';",
  "import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';",
];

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
  it('every declared short binding of the game source is on the conventional list', () => {
    const offenders = [];
    for (const file of gameSourceFiles()) {
      offenders.push(...shortNamesIn(file, readFileSync(join(root, file), 'utf8')));
    }
    expect(offenders, offenders.join('\n')).toEqual([]);
  });

  it('reports an unlisted two-character binding in a synthetic source', () => {
    expect(shortNamesIn('synthetic.js', 'var q = 1;')).toEqual(['synthetic.js:1:5  q']);
  });

  it('accepts a listed two-character binding in a synthetic source', () => {
    expect(shortNamesIn('synthetic.js', 'var dt = 1;')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** Every game source file, as a repo-relative path, sorted. */
function gameSourceFiles() {
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
      const relative = `${directory}/${entry.name}`;
      if (entry.isDirectory()) walk(relative);
      else if (entry.name.endsWith('.js')) files.push(relative);
    }
  };
  walk('src/game');
  return files.sort();
}

/**
 * The declared bindings of `source` whose name has two characters or fewer and is not on the
 * conventional list, as `file:line:column  name` strings. The gate and the synthetic cases both
 * run through this, so the rule the gate enforces is pinned by the cases too.
 */
function shortNamesIn(file, source) {
  const analysis = analyze(parseAst(source));
  const offenders = [];
  for (const node of analysis.declarations.keys()) {
    if (node.name.length > 2 || CONVENTIONAL.has(node.name)) continue;
    const before = source.slice(0, node.start);
    const line = before.split('\n').length;
    const column = node.start - (before.lastIndexOf('\n') + 1) + 1;
    offenders.push(`${file}:${line}:${column}  ${node.name}`);
  }
  return offenders;
}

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

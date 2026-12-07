// The split script (WP04): scripts/restructure/split-modules.mjs turns a single-file game into ES
// modules from a layout. The guarantee these tests carry is the one FR-005 and research R4 rest on — the
// ES-module evaluation the split produces is the single file's statement order, byte for byte of behaviour
// — so every case that passes is checked twice: the script's own simulator says the order matches the
// layout, and `checkGameFidelity` links the emitted files against a reference of the same shape (WP02's
// `reference` seam) and reports nothing.
//
// The refusals matter as much as the passes: a layout the script cannot honour must stop the run with a
// message that tells WP08 what to move, and it must write nothing.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { checkGameFidelity, readGates } from '../../scripts/game-fidelity.mjs';
import { splitSource } from '../../scripts/restructure/split-modules.mjs';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const SCRIPT = join(root, 'scripts/restructure/split-modules.mjs');
const ENTRY = 'src/game/saltline.js';
const NUMBERS = 'src/game/core/numbers.js';
const SCENE = 'src/game/world/scene.js';
const SHADERS = 'src/game/render/shaders.js';

const directories = [];

afterAll(() => {
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
});

function temporaryDirectory(prefix) {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  directories.push(directory);
  return directory;
}

// ---------------------------------------------------------------------------------------------
// Synthetic games
// ---------------------------------------------------------------------------------------------

const THREE_IMPORTS = [
  "import * as THREE from 'three';",
  "import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';",
];

/**
 * A single-file game in the generated module's shape: the two `three` imports and one arrow IIFE whose
 * body is `lines`. The same text is the reference the fidelity check compares against, so a split that
 * changes behaviour cannot pass.
 */
function game(lines) {
  return `${[...THREE_IMPORTS, '', '(() => {', ...lines.map((line) => `  ${line}`), '})();', ''].join('\n')}\n`;
}

const layout = (modules) => ({ entry: ENTRY, modules });

/** Split `text` and require the run to pass: no refusal, and nothing for the fidelity check to report. */
function split(text, modules, { fidelity = true } = {}) {
  const result = splitSource(text, layout(modules));
  if (result.refusals.length > 0) {
    throw new Error(`refused: ${result.refusals.map((refusal) => refusal.reason).join('; ')}`);
  }
  if (fidelity) {
    // The synthetic game is its own reference, so every name it declares keeps the reference name by
    // construction; the name gate applies to the real game source only (WP16, namesEnforced).
    const check = checkGameFidelity({
      files: result.files,
      entry: ENTRY,
      reference: { code: text },
      gates: { ...readGates().gates, namesEnforced: false },
    });
    if (!check.ok) {
      throw new Error(
        `fidelity: ${check.blocking.map((finding) => `${finding.kind} ${finding.file}: ${finding.message}`).join('; ')}`,
      );
    }
  }
  return result;
}

/** Every refusal `splitSource` reports for `modules`, as one string. */
const refusalsOf = (text, modules) =>
  splitSource(text, layout(modules))
    .refusals.map((refusal) => refusal.reason)
    .join('\n');

// ---------------------------------------------------------------------------------------------
// The passes
// ---------------------------------------------------------------------------------------------

const HAPPY = game([
  'var alpha = 1;',
  'function helper(value) {',
  '  return value * 2;',
  '}',
  'var beta = new THREE.Vector3(1, 2, 3);',
  'beta = beta.clone();',
  'var gamma = helper(beta.x);',
  'console.log(alpha, gamma);',
]);

const HAPPY_MODULES = [
  { path: NUMBERS, covers: 'numbers', statements: [[0, 1]] },
  { path: SCENE, covers: 'scene', statements: [[2, 4]] },
];

describe('split: the passes', () => {
  it('splits three modules and the boot code, and the result links clean', () => {
    const result = split(HAPPY, HAPPY_MODULES);
    expect([...result.files.keys()]).toEqual([NUMBERS, SCENE, ENTRY]);
    expect(result.report.order).toEqual([NUMBERS, SCENE, ENTRY]);
  }, 30_000);

  it('writes the entry with the contract header, its imports in evaluation order, then the boot code', () => {
    const { files, report } = split(HAPPY, HAPPY_MODULES);
    const entry = files.get(ENTRY);
    expect(entry.startsWith('// Saltline game entry. Hand-maintained source')).toBe(true);
    expect(entry).toContain("import { gamma } from './world/scene.js';");
    expect(entry).toContain("import { alpha } from './core/numbers.js';");
    expect(entry.indexOf('./world/scene.js')).toBeLessThan(entry.indexOf('./core/numbers.js'));
    expect(entry).toContain('console.log(alpha, gamma);');
    expect(entry).not.toContain('(() =>');
    // The IIFE is gone, the header is the contract's, and the boot statement is the last one.
    expect(report.entry.statements).toBe(1);
    expect(report.entry.imports).toHaveLength(2);
  }, 30_000);

  it('exports only what another module reads, and imports `three` where it is used', () => {
    const { files, report } = split(HAPPY, HAPPY_MODULES);
    expect(files.get(NUMBERS)).toContain('export var alpha = 1;');
    expect(files.get(NUMBERS)).toContain('export function helper(value) {');
    expect(files.get(SCENE)).not.toContain('export var beta');
    expect(files.get(SCENE)).toContain('export var gamma = helper(beta.x);');
    // `beta` is written in its own module, so no import carries it and nothing is exported for it.
    expect(files.get(SCENE)).toContain('beta = beta.clone();');
    expect(files.get(SCENE)).toContain("import * as THREE from 'three';");
    expect(files.get(NUMBERS)).not.toContain("import * as THREE from 'three';");
    expect(report.modules.find((module) => module.path === NUMBERS).exports).toEqual(['alpha', 'helper']);
    expect(report.modules.find((module) => module.path === SCENE).exports).toEqual(['gamma']);
  }, 30_000);

  it('keeps a comment that sits above its statement', () => {
    const text = game([
      'var alpha = 1;',
      '// the helper doubles its value',
      'function helper(value) {',
      '  return value * 2;',
      '}',
      'var beta = helper(alpha);',
      'console.log(beta);',
    ]);
    const { files } = split(text, [
      { path: NUMBERS, statements: [[0, 0]], functions: ['helper'] },
      { path: SCENE, statements: [[1, 2]] },
    ]);
    expect(files.get(NUMBERS)).toContain('// the helper doubles its value');
    expect(files.get(NUMBERS).indexOf('// the helper doubles its value')).toBeLessThan(
      files.get(NUMBERS).indexOf('function helper'),
    );
  }, 30_000);

  it('moves a function a module lists, out of a later range', () => {
    const text = game([
      'var alpha = 1;',
      'function helper(value) {',
      '  return value * 2;',
      '}',
      'var beta = helper(alpha);',
      'console.log(beta);',
    ]);
    const result = split(text, [
      { path: NUMBERS, statements: [[0, 0]], functions: ['helper'] },
      { path: SCENE, statements: [[1, 2]] },
    ]);
    // `helper` is declared inside the scene's range and lands in the module that lists it.
    expect(result.files.get(NUMBERS)).toContain('export function helper(value) {');
    expect(result.files.get(SCENE)).not.toContain('function helper');
    expect(result.files.get(SCENE)).toContain('export var beta = helper(alpha);');
  }, 30_000);

  it('solves a cycle by nesting the earlier module under the later one', () => {
    // Module 2 reads `late`, declared in module 3; module 3 reads module 2's bindings. The only order
    // that works is module 2 inside module 3's subtree, with module 3 the entry's child.
    const text = game([
      'var alpha = 1;',
      'var beta = alpha * 2;',
      'var gamma = late();',
      'function late() {',
      '  return 7;',
      '}',
      'var delta = beta + gamma;',
      'console.log(alpha, beta, gamma, delta);',
    ]);
    const result = split(text, [
      { path: NUMBERS, statements: [[0, 0]] },
      { path: SCENE, statements: [[1, 2]] },
      { path: SHADERS, statements: [[3, 4]] },
    ]);
    expect(result.report.order).toEqual([NUMBERS, SCENE, SHADERS, ENTRY]);
    // The cycle: scene imports a name shaders declares, and shaders the two scene declares.
    expect(result.files.get(SCENE)).toContain("import { late } from '../render/shaders.js';");
    expect(result.files.get(SHADERS)).toContain("import { beta, gamma } from '../world/scene.js';");
  }, 30_000);

  it('imports a module the boot code never reads, for evaluation order alone', () => {
    // As the cycle above, but the boot code reads only `alpha`: shaders is still the entry's child, and
    // nothing in the entry uses the name it imports.
    const text = game([
      'var alpha = 1;',
      'var beta = alpha * 2;',
      'var gamma = late();',
      'function late() {',
      '  return 7;',
      '}',
      'var delta = beta + gamma;',
      'console.log(alpha);',
    ]);
    const result = split(text, [
      { path: NUMBERS, statements: [[0, 0]] },
      { path: SCENE, statements: [[1, 2]] },
      { path: SHADERS, statements: [[3, 4]] },
    ]);
    // Every module the entry is the parent of is imported; the two whose bindings the boot code does
    // not read are imported for evaluation order alone.
    expect(result.report.entry.evaluationOrderImports).toBeGreaterThanOrEqual(1);
    const entry = result.files.get(ENTRY);
    expect(entry).toContain(
      `// biome-ignore lint/correctness/noUnusedImports: evaluation order — ${SHADERS} must run here`,
    );
    expect(entry).toMatch(/import \{ late \} from '\.\/render\/shaders\.js';/);
  }, 30_000);
});

// ---------------------------------------------------------------------------------------------
// The refusals
// ---------------------------------------------------------------------------------------------

describe('split: refusals', () => {
  it('refuses a write to a binding another module declares', () => {
    const text = game(['var alpha = 1;', 'alpha = 2;', 'console.log(alpha);']);
    const reasons = refusalsOf(text, [
      { path: NUMBERS, statements: [[0, 0]] },
      { path: SCENE, statements: [[1, 1]] },
    ]);
    expect(reasons).toMatch(/writes `alpha`/);
    expect(reasons).toMatch(/module src\/game\/core\/numbers\.js, or merge the two/);
  }, 30_000);

  it('refuses an order it cannot reproduce, naming the module, the target and the binding', () => {
    // `numbers` reads `late` from the later `shaders`; `scene` sits between them and imports nothing
    // `numbers` declares, so `shaders` is closed before `numbers` is placed and cannot host it.
    const text = game([
      'var alpha = 1;',
      'var uses = alpha + late();',
      'var mid = 2;',
      'function late() {',
      '  return 1;',
      '}',
      'console.log(alpha, mid);',
    ]);
    const reasons = refusalsOf(text, [
      { path: NUMBERS, statements: [[0, 1]] },
      { path: SCENE, statements: [[2, 2]] },
      { path: SHADERS, statements: [[3, 3]] },
    ]);
    expect(reasons).toMatch(/statement order cannot be reproduced/);
    expect(reasons).toMatch(
      /module src\/game\/core\/numbers\.js reads `late` from the later module src\/game\/render\/shaders\.js/,
    );
  }, 30_000);

  it('refuses a statement no module claims that sits inside the modules', () => {
    const text = game(['var alpha = 1;', 'var beta = 2;', 'console.log(alpha, beta);']);
    const reasons = refusalsOf(text, [{ path: NUMBERS, statements: [[1, 1]] }]);
    expect(reasons).toMatch(/statement 0 \(var alpha\) belongs to no module/);
    expect(reasons).toMatch(/the entry's statements run after every module/);
  }, 30_000);

  it('refuses a statement two modules claim', () => {
    const text = game(['var alpha = 1;', 'var beta = 2;', 'console.log(alpha, beta);']);
    const reasons = refusalsOf(text, [
      { path: NUMBERS, statements: [[0, 1]] },
      { path: SCENE, statements: [[1, 1]] },
    ]);
    expect(reasons).toMatch(/both claim statement 1 \(var beta\)/);
  }, 30_000);

  it('refuses a module whose non-function statements are not one run', () => {
    const text = game(['var alpha = 1;', 'var beta = 2;', 'var gamma = 3;', 'console.log(alpha, beta, gamma);']);
    const reasons = refusalsOf(text, [
      {
        path: NUMBERS,
        statements: [
          [0, 0],
          [2, 2],
        ],
      },
      { path: SCENE, statements: [[1, 1]] },
    ]);
    expect(reasons).toMatch(/not one contiguous run/);
  }, 30_000);

  it('refuses a module that exports nothing', () => {
    const text = game(['var alpha = 1;', 'var beta = 2;', 'console.log(alpha);']);
    const reasons = refusalsOf(text, [
      { path: NUMBERS, statements: [[0, 0]] },
      { path: SCENE, statements: [[1, 1]] },
    ]);
    expect(reasons).toMatch(/src\/game\/world\/scene\.js exports nothing; merge it into a neighbour/);
  }, 30_000);

  it('refuses a module over 2,000 lines that is not marked as data', () => {
    const lines = [
      'var big = [',
      ...Array.from({ length: 2100 }, (_, index) => `${index},`),
      '];',
      'console.log(big.length);',
    ];
    const text = game(lines);
    const modules = [{ path: NUMBERS, statements: [[0, 0]] }];
    expect(refusalsOf(text, modules)).toMatch(/2102 lines, over the 2000-line limit \(NFR-007\)/);
    // The same module is fine once the layout marks it as data.
    const result = split(text, [{ ...modules[0], data: true }]);
    expect(result.report.modules[0].data).toBe(true);
  }, 60_000);

  it('refuses a top-level return', () => {
    const text = game(['var alpha = 1;', 'return alpha;', 'console.log(alpha);']);
    expect(refusalsOf(text, [{ path: NUMBERS, statements: [[0, 0]] }])).toMatch(/`ReturnStatement` cannot stand/);
  }, 30_000);

  it('refuses a function two modules list, and one the file does not have', () => {
    const text = game(['var alpha = 1;', 'function helper() {', '  return 1;', '}', 'console.log(alpha);']);
    expect(
      refusalsOf(text, [
        { path: NUMBERS, statements: [[0, 0]], functions: ['helper'] },
        { path: SCENE, statements: [], functions: ['helper'] },
      ]),
    ).toMatch(/both list "helper" in "functions"/);
    expect(refusalsOf(text, [{ path: NUMBERS, statements: [[0, 0]], functions: ['nope'] }])).toMatch(
      /the file has no top-level function of that name/,
    );
  }, 30_000);

  it('refuses a module path outside src/game/, a duplicate path and the entry itself', () => {
    const text = game(['var alpha = 1;', 'var beta = 2;', 'console.log(alpha, beta);']);
    expect(refusalsOf(text, [{ path: 'src/other/numbers.js', statements: [[0, 0]] }])).toMatch(
      /must sit under src\/game\//,
    );
    expect(
      refusalsOf(text, [
        { path: NUMBERS, statements: [[0, 0]] },
        { path: NUMBERS, statements: [[1, 1]] },
      ]),
    ).toMatch(/lists this path twice/);
    expect(refusalsOf(text, [{ path: ENTRY, statements: [[0, 0]] }])).toMatch(/a module may not be the entry/);
  }, 30_000);
});

// ---------------------------------------------------------------------------------------------
// The CLI
// ---------------------------------------------------------------------------------------------

/** A single-file game and a layout in a temporary directory, as the CLI reads them. */
function writeGame(directory, lines, modules) {
  const text = game(lines);
  mkdirSync(join(directory, 'src/game/core'), { recursive: true });
  writeFileSync(join(directory, ENTRY), text, 'utf8');
  const path = join(directory, 'layout.json');
  writeFileSync(path, JSON.stringify({ entry: ENTRY, modules }), 'utf8');
  return { text, path };
}

function runCli(cwd, args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' });
}

describe('split CLI', () => {
  it('writes every module and the entry, then exits 0', () => {
    const directory = temporaryDirectory('saltline-split-');
    writeGame(
      directory,
      [
        'var alpha = 1;',
        'function helper(v) {',
        '  return v * 2;',
        '}',
        'var gamma = helper(alpha);',
        'console.log(gamma);',
      ],
      [
        { path: NUMBERS, statements: [[0, 1]] },
        { path: SCENE, statements: [[2, 2]] },
      ],
    );
    const run = runCli(directory, ['--layout', 'layout.json', '--no-format', '--no-verify']);
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/split into 2 module\(s\) and the entry/);
    expect(readFileSync(join(directory, NUMBERS), 'utf8')).toContain('export var alpha = 1;');
    expect(readFileSync(join(directory, SCENE), 'utf8')).toContain('export var gamma = helper(alpha);');
    expect(readFileSync(join(directory, ENTRY), 'utf8')).toContain('console.log(gamma);');
  }, 60_000);

  it('refuses with exit 1 and writes nothing when the layout cannot be honoured', () => {
    const directory = temporaryDirectory('saltline-split-');
    writeGame(
      directory,
      ['var alpha = 1;', 'alpha = 2;', 'console.log(alpha);'],
      [
        { path: NUMBERS, statements: [[0, 0]] },
        { path: SCENE, statements: [[1, 1]] },
      ],
    );
    const before = readFileSync(join(directory, ENTRY), 'utf8');
    const run = runCli(directory, ['--layout', 'layout.json', '--no-format', '--no-verify']);
    expect(run.status).toBe(1);
    expect(run.stdout).toMatch(/writes `alpha`/);
    expect(run.stdout).toMatch(/no file changed/);
    expect(readFileSync(join(directory, ENTRY), 'utf8')).toBe(before);
    // Nothing new on disk either: the two module paths hold nothing.
    expect(() => readFileSync(join(directory, SCENE), 'utf8')).toThrow();
  }, 60_000);

  it('exits 2 on a usage error: a missing layout, and a file that is not the single file', () => {
    const directory = temporaryDirectory('saltline-split-');
    writeGame(directory, ['var alpha = 1;', 'console.log(alpha);'], [{ path: NUMBERS, statements: [[0, 0]] }]);
    expect(runCli(directory, []).status).toBe(2);
    expect(runCli(directory, ['--layout', 'nope.json']).status).toBe(2);
    expect(runCli(directory, ['--layout', 'layout.json', '--nope']).status).toBe(2);
    runCli(directory, ['--layout', 'layout.json', '--no-format', '--no-verify']);
    const again = runCli(directory, ['--layout', 'layout.json', '--no-format', '--no-verify']);
    expect(again.status).toBe(2);
    expect(again.stderr).toMatch(/already split\?/);
  }, 60_000);

  it('prints the statement listing on a dry run and writes nothing', () => {
    const directory = temporaryDirectory('saltline-split-');
    const { text, path } = writeGame(
      directory,
      ['var alpha = 1;', 'var beta = 2;', 'console.log(alpha, beta);'],
      [{ path: NUMBERS, statements: [[0, 0]] }],
    );
    const before = readFileSync(join(directory, ENTRY), 'utf8');
    const run = runCli(directory, ['--layout', 'layout.json', '--dry-run']);
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/statements of the single file/);
    expect(run.stdout).toMatch(/0 {2}var alpha {20,}var alpha = 1;/);
    expect(run.stdout).toMatch(/evaluation order: src\/game\/core\/numbers\.js → src\/game\/saltline\.js/);
    expect(readFileSync(join(directory, ENTRY), 'utf8')).toBe(before);
    expect(text).toBe(before);
    expect(path.endsWith('layout.json')).toBe(true);
    expect(() => readFileSync(join(directory, SCENE), 'utf8')).toThrow();
  }, 60_000);
});

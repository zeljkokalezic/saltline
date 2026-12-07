// The rename script (WP03): scripts/restructure/rename-bindings.mjs renames bindings a name map names,
// and touches nothing but binding identifiers (FR-004, FR-005). The rules are
// contracts/restructure-scripts.md; the shorthand rule is research R5. These tests run the pure
// `renameInSources` on small sources, plus one CLI run per exit-code rule.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { renameInSources } from '../../scripts/restructure/rename-bindings.mjs';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const SCRIPT = join(root, 'scripts/restructure/rename-bindings.mjs');

const directories = [];

afterAll(() => {
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
});

function temporaryDirectory() {
  const directory = mkdtempSync(join(tmpdir(), 'saltline-rename-'));
  directories.push(directory);
  return directory;
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** The 1-based `line:column` of the nth standalone `name` in `source` — where a map entry points. */
function at(source, name, nth = 0) {
  const pattern = new RegExp(`(?<![\\w$.])${name}(?![\\w$])`, 'g');
  let seen = 0;
  for (const match of source.matchAll(pattern)) {
    if (seen === nth) return positionAt(source, match.index);
    seen += 1;
  }
  throw new Error(`no occurrence of ${name} in the source`);
}

/** The 1-based `line:column` of a byte offset. */
function positionAt(source, index) {
  const before = source.slice(0, index);
  return `${before.split('\n').length}:${index - (before.lastIndexOf('\n') + 1) + 1}`;
}

const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

/** Apply one file's map to `files`; `also` lists the files the rename reaches across modules. */
function rename(files, renames, { file = 'game.js', also = [], digest } = {}) {
  const sources = new Map(Object.entries(files));
  return renameInSources(sources, { file, sha256: digest ?? sha256(sources.get(file)), renames }, { also });
}

/** The refusals of a run as `file:line:column reason` lines. */
const reasons = (result) =>
  result.refusals.map((refusal) => `${refusal.file}:${refusal.line}:${refusal.column} ${refusal.reason}`);

/** The renamed text of `file`, or the source unchanged when the run refused. */
const textOf = (result, file = 'game.js') => result.files.get(file);

// ---------------------------------------------------------------------------------------------
// What a rename touches
// ---------------------------------------------------------------------------------------------

describe('rename-bindings: occurrences', () => {
  it('renames a local and every reference to it', () => {
    const source = 'function f(){var a=1;return a+a;}\n';
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }]);
    expect(reasons(result)).toEqual([]);
    expect(textOf(result)).toBe('function f(){var alpha=1;return alpha+alpha;}\n');
    expect(result.counts).toEqual({ bindings: 1, occurrences: 3, shorthand: 0 });
  });

  it.each([
    ['a parameter', 'function f(a){return a;}', 'a', 'alpha', 'function f(alpha){return alpha;}'],
    ['a catch parameter', 'try{x()}catch(e){use(e);}', 'e', 'error', 'try{x()}catch(error){use(error);}'],
    ['a function name', 'function f(){return 1;}\nf();', 'f', 'answer', 'function answer(){return 1;}\nanswer();'],
    ['a class name', 'class K{}\nnew K();', 'K', 'Widget', 'class Widget{}\nnew Widget();'],
  ])('renames %s', (_what, source, from, to, expected) => {
    const result = rename({ 'game.js': source }, [{ at: at(source, from), from, to }]);
    expect(reasons(result), source).toEqual([]);
    expect(textOf(result), source).toBe(expected);
  });

  it('renames both declarations of a duplicated top-level var', () => {
    const source = 'var a=1;\nvar a=2;\nconsole.log(a);\n';
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }]);
    expect(reasons(result)).toEqual([]);
    expect(textOf(result)).toBe('var alpha=1;\nvar alpha=2;\nconsole.log(alpha);\n');
  });

  it.each([
    ['an object literal', 'var a=1;var o={a};', 'var alpha=1;var o={a: alpha};'],
    ['a destructuring declaration', 'const {a} = o;use(a);', 'const {a: alpha} = o;use(alpha);'],
    ['a destructuring default', 'const {a = 1} = o;use(a);', 'const {a: alpha = 1} = o;use(alpha);'],
  ])('expands a shorthand property in %s, keeping the key', (_what, source, expected) => {
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }]);
    expect(reasons(result)).toEqual([]);
    expect(textOf(result)).toBe(expected);
    expect(result.counts.shorthand).toBe(1);
  });

  it('touches nothing but binding identifiers', () => {
    // The `${…}` here is the source under test, a template expression the rename must move with the
    // binding; it is not a placeholder in this file's own text.
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the string under test contains a template
    const source = "var a=1;obj.a;var o={a: 1};a: for(;;){break a;}var s='a';var t=`a${a}`;\n";
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }]);
    expect(reasons(result)).toEqual([]);
    // The member, the key, the label and the string keep their text.
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the expected text contains a template
    const expected = "var alpha=1;obj.a;var o={a: 1};a: for(;;){break a;}var s='a';var t=`a${alpha}`;\n";
    expect(textOf(result)).toBe(expected);
  });
});

// ---------------------------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------------------------

describe('rename-bindings: refusals', () => {
  it('refuses a name that would capture a binding read inside the scope', () => {
    // The nested function reads the outer `count`; renaming the inner `x` to `count` would make that
    // read the inner binding instead.
    const source = 'function outer(){var count=0;function inner(){var x=1;use(count);return x;}return inner();}\n';
    const result = rename({ 'game.js': source }, [{ at: at(source, 'x'), from: 'x', to: 'count' }]);
    expect(reasons(result)).toHaveLength(1);
    expect(result.refusals[0].reason).toMatch(/would capture\/shadow count at \d+:\d+/);
    expect(textOf(result)).toBe(source);
  });

  it('refuses a name that would shadow a free global used inside the scope', () => {
    const source = 'function f(){var a=1;use(Math);return a;}\n';
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'Math' }]);
    expect(reasons(result)).toHaveLength(1);
    expect(result.refusals[0].reason).toMatch(/would capture Math/);
    expect(textOf(result)).toBe(source);
  });

  it('refuses a name that would shadow another binding in scope', () => {
    const source = 'function f(){var b=1;function g(){var a=1;use(b);return a;}return g();}\n';
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'b' }]);
    expect(reasons(result)).toHaveLength(1);
    expect(textOf(result)).toBe(source);
  });

  it.each(['class', 'let', 'yield', 'static', 'undefined', 'NaN', 'arguments', 'eval', 'a-b', '1x'])(
    'refuses the new name %s',
    (to) => {
      const source = 'function f(){var a=1;return a;}\n';
      const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to }]);
      expect(reasons(result)).toHaveLength(1);
      expect(result.refusals[0].reason).toMatch(/^renaming to /);
      expect(textOf(result)).toBe(source);
    },
  );

  it('refuses a map made for another version of the file', () => {
    const source = 'var a=1;\n';
    const result = rename({ 'game.js': source }, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }], {
      digest: 'f'.repeat(64),
    });
    expect(reasons(result)).toEqual([
      'game.js:1:1 the map was made for another version of the file (sha256 does not match)',
    ]);
  });

  it('refuses an `at` that is not a declaring identifier', () => {
    const source = 'var a=1;use(a);\n';
    const declaration = at(source, 'a');
    const reference = at(source, 'a', 1);
    const wrongName = rename({ 'game.js': source }, [{ at: declaration, from: 'b', to: 'alpha' }]);
    expect(reasons(wrongName)).toEqual([`game.js:${declaration} no declaring identifier named b at ${declaration}`]);
    const notADeclaration = rename({ 'game.js': source }, [{ at: reference, from: 'a', to: 'alpha' }]);
    expect(reasons(notADeclaration)).toEqual([`game.js:${reference} no declaring identifier named a at ${reference}`]);
  });

  it('refuses two entries that rename one binding to different names', () => {
    const source = 'var a=1;\nvar a=2;\n';
    const result = rename({ 'game.js': source }, [
      { at: at(source, 'a'), from: 'a', to: 'alpha' },
      { at: at(source, 'a', 1), from: 'a', to: 'beta' },
    ]);
    expect(reasons(result)).toHaveLength(1);
    expect(result.refusals[0].reason).toMatch(/two entries rename the same binding/);
  });

  it('refuses an exported binding whose importer is not listed with --also', () => {
    const files = {
      'core.js': 'export function helper(value) {\n  return value * 2;\n}\n',
      'game.js': "import { helper } from './core.js';\nconsole.log(helper(1));\n",
    };
    const result = rename(files, [{ at: at(files['core.js'], 'helper'), from: 'helper', to: 'compute' }], {
      file: 'core.js',
    });
    expect(reasons(result)).toEqual([
      'game.js:1:1 "helper" crosses a module boundary here; list the file with --also or the rename is refused',
    ]);
    expect(textOf(result, 'core.js')).toBe(files['core.js']);
  });

  it('renames an export across the module and its importer with --also', () => {
    const files = {
      'core.js': 'export function helper(value) {\n  return value * 2;\n}\n',
      'game.js': "import { helper } from './core.js';\nconsole.log(helper(1));\n",
    };
    const result = rename(files, [{ at: at(files['core.js'], 'helper'), from: 'helper', to: 'compute' }], {
      file: 'core.js',
      also: ['game.js'],
    });
    expect(reasons(result)).toEqual([]);
    expect(textOf(result, 'core.js')).toBe('export function compute(value) {\n  return value * 2;\n}\n');
    expect(textOf(result, 'game.js')).toBe("import { compute } from './core.js';\nconsole.log(compute(1));\n");
  });

  it('treats a local that shares an export name as its own binding, not as the export', () => {
    // Minified code reuses short names in inner scopes all the time. The parameter of `other` is a
    // different binding from the exported `clamp`, so the rename is local: no importer changes and no
    // `--also` is needed. Deciding by name alone would rewrite `game.js` into an import of a name that
    // core.js does not export.
    const files = {
      'core.js': 'export function clamp(v){return v;}\nexport function other(clamp){return clamp;}\n',
      'game.js': "import { clamp } from './core.js';\nclamp(1);\n",
    };
    const result = rename(files, [{ at: at(files['core.js'], 'clamp', 1), from: 'clamp', to: 'limit' }], {
      file: 'core.js',
    });
    expect(reasons(result)).toEqual([]);
    expect(textOf(result, 'core.js')).toBe(
      'export function clamp(v){return v;}\nexport function other(limit){return limit;}\n',
    );
    expect(textOf(result, 'game.js')).toBe(files['game.js']);
  });

  it('treats an inner function named like an export as its own binding', () => {
    const files = {
      'core.js': 'export function helper(){return 1;}\nfunction f(){function helper(){return 2;}return helper();}\n',
      'game.js': "import { helper } from './core.js';\nhelper(1);\n",
    };
    const result = rename(files, [{ at: at(files['core.js'], 'helper', 1), from: 'helper', to: 'inner' }], {
      file: 'core.js',
    });
    expect(reasons(result)).toEqual([]);
    expect(textOf(result, 'core.js')).toBe(
      'export function helper(){return 1;}\nfunction f(){function inner(){return 2;}return inner();}\n',
    );
    expect(textOf(result, 'game.js')).toBe(files['game.js']);
  });

  it('still follows an export named by an `export { … }` list across the module', () => {
    const files = {
      'core.js': 'function helper(value) {\n  return value;\n}\nexport { helper };\n',
      'game.js': "import { helper } from './core.js';\nhelper(1);\n",
    };
    const unlisted = rename(files, [{ at: at(files['core.js'], 'helper'), from: 'helper', to: 'compute' }], {
      file: 'core.js',
    });
    expect(reasons(unlisted)).toEqual([
      'game.js:1:1 "helper" crosses a module boundary here; list the file with --also or the rename is refused',
    ]);
    const listed = rename(files, [{ at: at(files['core.js'], 'helper'), from: 'helper', to: 'compute' }], {
      file: 'core.js',
      also: ['game.js'],
    });
    expect(reasons(listed)).toEqual([]);
    expect(textOf(listed, 'core.js')).toBe('function compute(value) {\n  return value;\n}\nexport { compute };\n');
    expect(textOf(listed, 'game.js')).toBe("import { compute } from './core.js';\ncompute(1);\n");
  });

  it('renames an import from the importing file, with the exporter listed', () => {
    const files = {
      'core.js': 'export function helper(value) {\n  return value * 2;\n}\n',
      'game.js': "import { helper } from './core.js';\nconsole.log(helper(1));\n",
    };
    const result = rename(files, [{ at: at(files['game.js'], 'helper'), from: 'helper', to: 'compute' }], {
      file: 'game.js',
      also: ['core.js'],
    });
    expect(reasons(result)).toEqual([]);
    expect(textOf(result, 'core.js')).toBe('export function compute(value) {\n  return value * 2;\n}\n');
    expect(textOf(result, 'game.js')).toBe("import { compute } from './core.js';\nconsole.log(compute(1));\n");
  });

  it('refuses an importer that renames the import with "as"', () => {
    const files = {
      'core.js': 'export function helper(value) {\n  return value;\n}\n',
      'game.js': "import { helper as h } from './core.js';\nh(1);\n",
    };
    const result = rename(files, [{ at: at(files['core.js'], 'helper'), from: 'helper', to: 'compute' }], {
      file: 'core.js',
      also: ['game.js'],
    });
    expect(reasons(result)).toHaveLength(1);
    expect(result.refusals[0].reason).toMatch(/renames it with "as"/);
  });
});

// ---------------------------------------------------------------------------------------------
// The CLI
// ---------------------------------------------------------------------------------------------

function runCli(args, { cwd = root } = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' });
}

/** A name map for one file in a temporary directory. */
function writeMap(directory, file, renames) {
  const path = join(directory, 'names.json');
  writeFileSync(path, JSON.stringify({ file, sha256: sha256(readFileSync(file, 'utf8')), renames }), 'utf8');
  return path;
}

describe('rename-bindings CLI', () => {
  it('renames in place, prints the counts and exits 0', () => {
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    const source = 'function f(a){return a;}\n';
    writeFileSync(file, source, 'utf8');
    const map = writeMap(directory, file, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }]);
    const result = runCli(['--map', map, '--no-format', '--no-verify']);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('renamed 1 bindings, changed 2 occurrences (0 shorthand expansions)');
    expect(readFileSync(file, 'utf8')).toBe('function f(alpha){return alpha;}\n');
  });

  it('writes nothing on a refusal and exits 1', () => {
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    const source = 'function f(a){return a;}\n';
    writeFileSync(file, source, 'utf8');
    const map = writeMap(directory, file, [{ at: at(source, 'a'), from: 'a', to: 'class' }]);
    const result = runCli(['--map', map, '--no-format', '--no-verify']);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('no file changed');
    expect(readFileSync(file, 'utf8')).toBe(source);
  });

  it('writes a repository-internal file to its repository path, run from another directory', () => {
    // A file inside the repository is keyed by a path relative to it, so both the read and the write
    // resolve that label against the repository and not against the directory the command ran from.
    const directory = mkdtempSync(join(root, '.rename-cli-'));
    directories.push(directory);
    const file = join(directory, 'game.js');
    const source = 'function f(a){return a;}\n';
    writeFileSync(file, source, 'utf8');
    const map = join(directory, 'names.json');
    const entry = { file, sha256: sha256(source), renames: [{ at: '1:12', from: 'a', to: 'alpha' }] };
    writeFileSync(map, JSON.stringify(entry), 'utf8');
    const result = runCli(['--map', map, '--no-format', '--no-verify'], { cwd: join(root, 'tests') });
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('function f(alpha){return alpha;}\n');
  });

  it('exits 2 on a usage error', () => {
    expect(runCli([]).status).toBe(2);
    expect(runCli(['--map']).status).toBe(2);
    expect(runCli(['--nope']).status).toBe(2);
  });

  it('exits 2 for a path Biome would skip, and writes nothing', () => {
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    const source = 'function f(a){return a;}\n';
    writeFileSync(file, source, 'utf8');
    const map = writeMap(directory, file, [{ at: at(source, 'a'), from: 'a', to: 'alpha' }]);
    const result = runCli(['--map', map, '--no-verify']);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Biome would skip');
    expect(readFileSync(file, 'utf8')).toBe(source);
  });
});

// The syntax rewriter (WP03): the five listed forms of contracts/syntax-rewrites.md, applied by
// scripts/restructure/rewrite-syntax.mjs. The guarantee these tests carry is the one the mission's proof
// rests on — the rewriter and the fidelity check's normaliser (WP01) agree, so a rewritten game parses to
// exactly the AST the check compares. Every case below is checked both ways: against the canonical output
// the contract writes, and against `normaliseProgram` on the same input.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { analyze } from '../../scripts/derive-game-module.mjs';
import { normaliseProgram } from '../../scripts/game-fidelity.mjs';
import { rewriteSource } from '../../scripts/restructure/rewrite-syntax.mjs';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const SCRIPT = join(root, 'scripts/restructure/rewrite-syntax.mjs');

const directories = [];

afterAll(() => {
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
});

/** A temporary directory that removes itself with the run. */
function temporaryDirectory() {
  const directory = mkdtempSync(join(tmpdir(), 'saltline-restructure-'));
  directories.push(directory);
  return directory;
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/**
 * Fields a comparison never looks at: positions, a literal's raw text, and `shorthand`. The normaliser
 * reads a shorthand property as a keyed one in the AST; the rewriter keeps the source's shorthand, and
 * the fidelity check's own comparator ignores the flag too (contracts/fidelity-check.md).
 */
const IGNORED = new Set(['start', 'end', 'range', 'loc', 'raw', 'shorthand']);

function structure(value) {
  if (Array.isArray(value)) return value.map(structure);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!IGNORED.has(key) && !key.startsWith('_')) out[key] = structure(entry);
    }
    return out;
  }
  return value;
}

const parse = (source) => parseAst(source).body;

/** What WP01's normaliser makes of `source`: the canonical body and the counts behind it. */
function normalise(source) {
  const program = parseAst(source);
  const counts = normaliseProgram(program.body, { analysis: analyze(program) });
  return { body: program.body, counts };
}

const NO_REWRITES = { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 };

/** The rewrite of `source`, or the refusal that stopped it. */
const rewrite = (source) => rewriteSource(source, { file: 'game.js' });

// ---------------------------------------------------------------------------------------------
// The rewrites
// ---------------------------------------------------------------------------------------------

/** The four examples of contracts/syntax-rewrites.md, and the dangling `else` the plan's IC-05 names. */
const CONTRACT_EXAMPLES = [
  { input: 'n&&(a=1,b());', output: 'if (n) { a = 1; b(); }', counts: { R3: 1, R4: 1 } },
  { input: 'x?y():z?w():v();', output: 'if (x) { y(); } else if (z) { w(); } else { v(); }', counts: { R5: 2 } },
  { input: 'for(;;)i++,j--;', output: 'for (;;) { i++; j--; }', counts: { R3: 1 } },
  { input: 'f(!0,void 0);', output: 'f(true, undefined);', counts: { R1: 1, R2: 1 } },
  { input: 'if(x)a&&b();else c();', output: 'if (x) { if (a) { b(); } } else c();', counts: { R4: 1 } },
];

/** Forms the contract does not list: they must come out of the rewriter exactly as they went in. */
const UNTOUCHED = ['l:a,b;', 'a||b();', 'a??b();', 'void f();', '!2;', 'for(a=0,b=0;;);', 'function g(){return a,b}'];

/** Every input the consistency guarantee is checked on. */
const CASES = [
  ...CONTRACT_EXAMPLES.map(({ input }) => input),
  ...UNTOUCHED,
  'h=()=>(a,b);',
  'l:a&&b();',
  'typeof!0;',
  'a&&({b}=c);',
  'x?function(){}():0;',
  'a&&(()=>{p?1:2;});',
  'if(x)a,b;else c;',
  'for(a in b) c,d;',
  'do a,b; while(x);',
  'switch(x){case 1: a,b; break;}',
  'try{}catch(e){a&&b();}',
  'l:{a&&b();}',
  'class K{ static { a,b; } }',
  'f(!0?void 0:!1);',
  'while(a,b);',
  // An R1/R2 site that is the whole operand of an expansion: the test of an `&&`, a whole `?:` branch, a
  // whole sequence element. The rewriter replaces the operand instead of leaving the form behind.
  '!0&&f();',
  'a&&!0;',
  'x?!0:!1;',
  'a?void 0:f();',
  'a&&(b,!0);',
];

describe('rewrite-syntax (FR-015)', () => {
  it.each(CONTRACT_EXAMPLES)('rewrites $input into $output', ({ input, output }) => {
    const result = rewrite(input);
    expect(result.refusals, input).toEqual([]);
    expect(structure(parse(result.code)), input).toEqual(structure(parse(output)));
  });

  it.each(CONTRACT_EXAMPLES)('counts the rewrites behind $input', ({ input, counts }) => {
    expect(rewrite(input).counts, input).toEqual({ ...NO_REWRITES, ...counts });
  });

  it.each(CASES)('agrees with the normaliser on %s', (input) => {
    const result = rewrite(input);
    expect(result.refusals, input).toEqual([]);
    expect(structure(parse(result.code)), input).toEqual(structure(normalise(input).body));
  });

  it('keeps the else of an outer if outside a rewritten body (dangling else)', () => {
    const body = parse(rewrite('if(x)a&&b();else c();').code);
    expect(body[0].consequent.body[0].alternate).toBe(null);
    expect(body[0].alternate.type).toBe('ExpressionStatement');
  });

  it('leaves a labelled sequence alone and block-wraps a labelled &&', () => {
    expect(rewrite('l:a,b;').code).toBe('l:a,b;');
    expect(rewrite('l:a,b;').counts).toEqual(NO_REWRITES);
    expect(structure(parse(rewrite('l:a&&b();').code))).toEqual(structure(parse('l: { if (a) { b(); } }')));
  });

  it('parenthesises an expansion that would otherwise start as a block or a declaration', () => {
    expect(rewrite('a&&({b}=c);').code).toContain('({');
    expect(structure(parse(rewrite('a&&({b}=c);').code))).toEqual(structure(parse('if (a) { ({ b } = c); }')));
    expect(structure(parse(rewrite('x?function(){}():0;').code))).toEqual(
      structure(parse('if (x) { (function () {}()); } else { 0; }')),
    );
  });

  it('expands a listed form nested inside an arrow body inside an && statement', () => {
    expect(structure(parse(rewrite('a&&(()=>{p?1:2;});').code))).toEqual(
      structure(parse('if (a) { (() => { if (p) { 1; } else { 2; } }); }')),
    );
  });

  it('rewrites an R1/R2 site that is the whole operand of an expansion', () => {
    // The operand is the whole test, branch or sequence element: it is replaced, not left behind as a
    // listed form the run would then refuse.
    expect(rewrite('!0&&f();').code).toBe('if (true) { f(); }');
    expect(structure(parse(rewrite('x?!0:!1;').code))).toEqual(structure(parse('if (x) { true; } else { false; }')));
    expect(structure(parse(rewrite('a&&(b,!0);').code))).toEqual(structure(parse('if (a) { b; true; }')));
  });

  it('pads a replacement that would fuse with a neighbouring identifier', () => {
    expect(rewrite('typeof!0;').code).toBe('typeof true;');
    expect(structure(parse(rewrite('typeof!0;').code))).toEqual(structure(parse('typeof true;')));
  });

  it.each(UNTOUCHED)('leaves %s exactly as it is', (input) => {
    const result = rewrite(input);
    expect(result.counts, input).toEqual(NO_REWRITES);
    expect(result.code, input).toBe(input);
  });

  it('is idempotent: a second run changes nothing and counts nothing', () => {
    for (const input of CASES) {
      const first = rewrite(input);
      const second = rewrite(first.code);
      expect(second.code, input).toBe(first.code);
      expect(second.counts, input).toEqual(NO_REWRITES);
      expect(second.refusals, input).toEqual([]);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------------------------

describe('rewrite-syntax refusals', () => {
  it('refuses a statement carrying a comment inside the range it would rewrite', () => {
    const result = rewrite('n&&(/* keep */ a=1);');
    expect(result.refusals).toHaveLength(1);
    expect(result.refusals[0].reason).toBe('comment inside a rewritten statement; rewrite it by hand');
    expect(`${result.refusals[0].file}:${result.refusals[0].line}:${result.refusals[0].column}`).toBe('game.js:1:1');
  });

  it('takes a comment outside the rewritten statement along', () => {
    // The comment sits before the statement, so the rewrite keeps it and the run goes on.
    const result = rewrite('// keep\nn&&a();');
    expect(result.refusals).toEqual([]);
    expect(result.code.startsWith('// keep')).toBe(true);
  });

  it('refuses R2 wherever a binding named undefined exists', () => {
    const result = rewrite('var undefined=1;f(void 0);');
    expect(result.refusals.length).toBeGreaterThan(0);
    expect(result.refusals.every((refusal) => refusal.reason.includes('undefined'))).toBe(true);
    expect(result.counts.R2).toBe(0);
    expect(result.code).toContain('void 0');
    // The other rewrites still apply, so the refusal reports what it stopped, not a half-run.
    expect(result.counts.R1).toBe(0);
  });

  it('refuses a source that does not parse, and says where', () => {
    expect(() => rewrite('function ( {')).toThrow(/does not parse/);
  });
});

// ---------------------------------------------------------------------------------------------
// The CLI
// ---------------------------------------------------------------------------------------------

function runCli(args, { cwd = root } = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' });
}

describe('rewrite-syntax CLI', () => {
  it('rewrites a file in place and exits 0', () => {
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    writeFileSync(file, 'n&&(a=1,b());\n', 'utf8');
    const result = runCli([file, '--no-format', '--no-verify']);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('R3-sequence 1');
    expect(structure(parse(readFileSync(file, 'utf8')))).toEqual(structure(parse('if (n) { a = 1; b(); }')));
  });

  it('writes nothing on --dry-run and reports what it would do', () => {
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    const source = 'n&&(a=1,b());\n';
    writeFileSync(file, source, 'utf8');
    const result = runCli([file, '--dry-run', '--no-format', '--no-verify']);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('dry run');
    expect(readFileSync(file, 'utf8')).toBe(source);
  });

  it('changes nothing when it refuses, and exits 1', () => {
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    const source = 'var undefined=1;f(void 0);\n';
    writeFileSync(file, source, 'utf8');
    const result = runCli([file, '--no-format', '--no-verify']);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/game\.js:1:\d+ .*undefined/);
    expect(result.stdout).toContain('no file changed');
    expect(readFileSync(file, 'utf8')).toBe(source);
  });

  it('exits 2 on a usage error', () => {
    expect(runCli([]).status).toBe(2);
    expect(runCli(['--nope']).status).toBe(2);
    expect(runCli(['--map']).status).toBe(2);
  });

  it('exits 2 for a path Biome would skip, and writes nothing', () => {
    // The game source is outside biome.json's allowlist until WP04, so formatting a file there is
    // refused before anything is written rather than skipped in silence.
    const directory = temporaryDirectory();
    const file = join(directory, 'game.js');
    writeFileSync(file, 'n&&(a=1,b());\n', 'utf8');
    const result = runCli([file, '--no-verify']);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Biome would skip');
    expect(readFileSync(file, 'utf8')).toBe('n&&(a=1,b());\n');
  });
});

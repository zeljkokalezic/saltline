// Foundations of the mission's proof (WP01): the pinned reference and the normaliser that puts both sides
// of the comparison into one canonical form. The rules are contracts/fidelity-check.md and
// contracts/syntax-rewrites.md; the reference chain is research R3 (re-derived in memory, never a second
// committed copy), the rewrite list is FR-015.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../scripts/derive-game-module.mjs';
import {
  checkGameFidelity,
  FidelitySetupError,
  listedFormsLeft,
  loadReference,
  locate,
  normaliseProgram,
  readGates,
  statementExpansion,
  verifyReference,
} from '../../scripts/game-fidelity.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const fixture = JSON.parse(readFileSync(resolve(root, 'tests/fixtures/game-reference.json'), 'utf8'));
const DRIFT = 'reference drifted; the generator or the capture changed';
const UNDEFINED_BOUND = 'a binding named undefined exists; R2 normalisation would be unsound — stop and ask';

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** Fields a rewrite invents or the parser records but a comparison never looks at. `_`-prefixed fields
 * are the scope analyser's own annotations on the AST (`_predeclaredBinding`), not syntax. */
const IGNORED = new Set(['start', 'end', 'range', 'loc', 'raw']);

/** A node as the comparator sees it: everything but positions, raw literal text and analysis annotations. */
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

/** Normalise a fresh parse of `source`: the rewritten body, the counts, and an untouched parse to compare with. */
function normalise(source) {
  const program = parseAst(source);
  const counts = normaliseProgram(program.body, { analysis: analyze(program) });
  return { body: program.body, counts, untouched: parse(source) };
}

/** Normalise an already normalised body, the way the idempotence test does. */
const normaliseAgain = (body) => normaliseProgram(body, { analysis: analyze({ type: 'Program', body }) });

const noRewrites = { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 };

/** The minified inputs of contracts/syntax-rewrites.md and the canonical output each must become. */
const REWRITES = [
  { input: 'n&&(a=1,b());', output: 'if (n) { a = 1; b(); }', counts: { R3: 1, R4: 1 } },
  { input: 'x?y():z?w():v();', output: 'if (x) { y(); } else if (z) { w(); } else { v(); }', counts: { R5: 2 } },
  { input: 'for(;;)i++,j--;', output: 'for (;;) { i++; j--; }', counts: { R3: 1 } },
  { input: 'f(!0,void 0);', output: 'f(true, undefined);', counts: { R1: 1, R2: 1 } },
  { input: 'if(x)a&&b();else c();', output: 'if (x) { if (a) { b(); } } else c();', counts: { R4: 1 } },
];

/** Forms that are not on the list and must come out of the normaliser exactly as they went in. */
const EXCLUSIONS = [
  'a||b();',
  'a??b();',
  'void f();',
  '!2;',
  'for(a=0,b=0;;);',
  'function g(){return a,b}',
  'h=()=>(a,b);',
  'l:a,b;',
];

// ---------------------------------------------------------------------------------------------
// The reference chain (FR-007)
// ---------------------------------------------------------------------------------------------

describe('reference chain (FR-007)', () => {
  it('re-derives the pinned module: same SHA-256 and byte count as the fixture', () => {
    const reference = loadReference();
    expect(createHash('sha256').update(reference.code, 'utf8').digest('hex')).toBe(fixture.sha256);
    expect(Buffer.byteLength(reference.code, 'utf8')).toBe(fixture.bytes);
  });

  it('holds the shape research R1 recorded: two imports and 544 body statements, 360 of them functions', () => {
    const reference = loadReference();
    expect(reference.imports).toHaveLength(2);
    expect(reference.body).toHaveLength(fixture.statements);
    expect(reference.body.filter((statement) => statement.type === 'FunctionDeclaration')).toHaveLength(360);
  });

  it('refuses a fixture whose hash or size moved, instead of drifting with it', () => {
    const reference = loadReference();
    const tampered = { ...fixture, sha256: 'f'.repeat(64) };
    expect(() => verifyReference(reference.code, tampered)).toThrow(FidelitySetupError);
    expect(() => verifyReference(reference.code, tampered)).toThrow(DRIFT);
    expect(() => verifyReference(reference.code, { ...fixture, bytes: fixture.bytes - 1 })).toThrow(DRIFT);
  });

  it('refuses a program whose shape or statement count moved', () => {
    const code = [
      'import * as THREE from "three";',
      'import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";',
      '(() => { var a = 1; })();',
    ].join('\n');
    const pinned = {
      ...fixture,
      sha256: createHash('sha256').update(code, 'utf8').digest('hex'),
      bytes: Buffer.byteLength(code, 'utf8'),
    };
    expect(() => verifyReference(code, { ...pinned, statements: 544 })).toThrow(
      'reference shape changed: expected 544 body statements, found 1',
    );
    expect(() => verifyReference(code, { ...pinned, statements: 1 })).not.toThrow();
  });

  it('locates a byte offset as a 1-based line and column', () => {
    const source = 'function f() {\n  n && (a = 1, b());\n}\n';
    expect(locate(source, 0)).toEqual({ line: 1, column: 1 });
    expect(locate(source, source.indexOf('n &&'))).toEqual({ line: 2, column: 3 });
    expect(locate(source, source.indexOf('}') + 1)).toEqual({ line: 3, column: 2 });
  });
});

// ---------------------------------------------------------------------------------------------
// The normaliser (FR-015)
// ---------------------------------------------------------------------------------------------

describe('normaliser (FR-015)', () => {
  it.each(REWRITES)('rewrites $input into $output', ({ input, output }) => {
    expect(structure(normalise(input).body)).toEqual(structure(parse(output)));
  });

  it.each(REWRITES)('counts the rewrites behind $input', ({ input, counts }) => {
    expect(normalise(input).counts, input).toMatchObject(counts);
  });

  it('keeps the else of an outer if outside a rewritten if body (dangling else)', () => {
    const { body } = normalise('if(x)a&&b();else c();');
    const outer = body[0];
    expect(outer.consequent.body[0].alternate).toBe(null);
    expect(outer.alternate.type).toBe('ExpressionStatement');
  });

  it('wraps a labelled && but leaves a labelled sequence alone', () => {
    expect(structure(normalise('l:a&&b();').body)).toEqual(structure(parse('l: { if (a) { b(); } }')));
    const labelled = normalise('l:a,b;');
    expect(labelled.counts).toEqual(noRewrites);
    expect(structure(labelled.body)).toEqual(structure(parse('l:a,b;')));
  });

  it('is idempotent: a second pass rewrites nothing and changes nothing', () => {
    for (const { input, counts } of [...REWRITES, { input: 'l:a&&b();', counts: { R4: 1 } }]) {
      const { body } = normalise(input);
      const first = JSON.stringify(structure(body));
      expect(counts, input).not.toEqual(noRewrites);
      expect(normaliseAgain(body), input).toEqual(noRewrites);
      expect(JSON.stringify(structure(body)), input).toBe(first);
    }
    for (const input of EXCLUSIONS) {
      const { body } = normalise(input);
      expect(normaliseAgain(body), input).toEqual(noRewrites);
    }
  });

  it.each(EXCLUSIONS)('leaves %s exactly as it is', (source) => {
    const { body, counts, untouched } = normalise(source);
    expect(counts, source).toEqual(noRewrites);
    expect(structure(body)).toEqual(structure(untouched));
  });

  it('reads a shorthand property as a keyed one', () => {
    expect(structure(normalise('var o={k};').body)).toEqual(structure(parse('var o={k: k};')));
    expect(structure(normalise('const {k = 1} = o;').body)).toEqual(structure(parse('const {k: k = 1} = o;')));
  });

  it('refuses R2 when something binds the name undefined', () => {
    expect(() => normalise('var undefined=1;f(void 0);')).toThrow(FidelitySetupError);
    expect(() => normalise('var undefined=1;f(void 0);')).toThrow(UNDEFINED_BOUND);
  });

  it('needs the analysis of the program it normalises', () => {
    expect(() => normaliseProgram(parse('a;'), {})).toThrow(FidelitySetupError);
  });

  it('expands an expression into statements as S(X) says', () => {
    expect(structure(statementExpansion(parse('a,b;')[0].expression))).toEqual(structure(parse('a;b;')));
    expect(structure(statementExpansion(parse('n&&a;')[0].expression))).toEqual(structure(parse('if (n) { a; }')));
    expect(structure(statementExpansion(parse('f();')[0].expression))).toEqual(structure(parse('f();')));
  });

  it('reports every listed form left in a source, located 1-based', () => {
    const canonical = [...REWRITES.map(({ output }) => output), ...EXCLUSIONS, 'l: { if (a) { b(); } }'];
    const canonicalMap = new Map(canonical.map((source, index) => [`ok-${index}.js`, source]));
    expect(canonicalMap.size).toBe(canonical.length);
    expect(listedFormsLeft(canonicalMap)).toEqual([]);
    expect(() => listedFormsLeft(new Map([['game.js', 'var undefined=1;f(void 0);']]))).toThrow(UNDEFINED_BOUND);

    for (const { input } of REWRITES) {
      const findings = listedFormsLeft(new Map([['game.js', input]]));
      expect(findings.length, input).toBeGreaterThan(0);
      expect(findings.every((finding) => finding.kind === 'listed-form-left')).toBe(true);
    }

    const source = 'function f() {\n  n && (a = 1, b());\n}\n';
    const findings = listedFormsLeft(new Map([['game.js', source]]));
    expect(findings).toContainEqual({
      kind: 'listed-form-left',
      file: 'game.js',
      line: 2,
      column: 3,
      message: 'R4-and: "&&" used as a statement',
    });
    expect(findings.filter((finding) => finding.message.startsWith('R3-sequence'))).toHaveLength(1);
    expect(findings.every((finding) => finding.line === 2)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// The fidelity check itself (WP02)
// ---------------------------------------------------------------------------------------------

describe('fidelity check (FR-006, SC-006)', () => {
  /** The entry the check links from (C-010); every helper finds its site in whichever file holds it. */
  const ENTRY = 'src/game/saltline.js';
  /** A full run parses and analyses two copies of a 698 KB module; the first one also derives it. */
  const TIMEOUT = 120_000;
  /** Function-like nodes: a site inside one is found through the function pairing, not the statement walk. */
  const FUNCTION_LIKE = new Set([
    'FunctionDeclaration',
    'FunctionExpression',
    'ArrowFunctionExpression',
    'ClassDeclaration',
    'ClassExpression',
    'MethodDefinition',
    'PropertyDefinition',
  ]);

  // -------------------------------------------------------------------------------------------
  // Helpers. Every one of them finds its site through the AST, in whichever file of the linked
  // program holds it, so the tests keep working from the single minified module to the split source.
  // -------------------------------------------------------------------------------------------

  /** Every game source file, keyed the way the check keys them. */
  function gameFiles() {
    const files = new Map();
    const walk = (directory) => {
      for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
        const relative = `${directory}/${entry.name}`;
        if (entry.isDirectory()) walk(relative);
        else if (entry.name.endsWith('.js')) files.set(relative, readFileSync(join(root, relative), 'utf8'));
      }
    };
    walk('src/game');
    return files;
  }

  /** The statement lists a file contributes to the linked program: the IIFE body, or the module body. */
  function hostsOf(source) {
    const program = parseAst(source);
    const last = program.body[program.body.length - 1];
    const call = last?.type === 'ExpressionStatement' ? last.expression : null;
    const shaped =
      call?.type === 'CallExpression' &&
      call.arguments.length === 0 &&
      call.callee?.type === 'ArrowFunctionExpression' &&
      call.callee.body.type === 'BlockStatement' &&
      program.body.slice(0, -1).every((statement) => statement.type === 'ImportDeclaration');
    if (shaped) return [call.callee.body];
    // WP08 split the game, so every file is now a module. A module contributes its statements to the
    // linked program, not its imports — the checker's own linked walk skips ImportDeclaration too — and
    // the helpers here must keep seeing statements only: an import specifier is plumbing, not game code.
    const body = program.body.filter((statement) => statement.type !== 'ImportDeclaration');
    return [{ ...program, body }];
  }

  /** Visit every node of `node` with its parent. `outsideFunctions` stops at function bodies. */
  function walkWithParents(node, visit, { outsideFunctions = false } = {}) {
    const stack = [[node, null]];
    while (stack.length > 0) {
      const [current, parent] = stack.pop();
      if (!current || typeof current !== 'object') continue;
      if (Array.isArray(current)) {
        for (const child of current) stack.push([child, parent]);
        continue;
      }
      if (typeof current.type !== 'string') continue;
      visit(current, parent);
      if (outsideFunctions && parent && FUNCTION_LIKE.has(parent.type)) continue;
      for (const key of Object.keys(current)) {
        const value = current[key];
        if (value && typeof value === 'object') stack.push([value, current]);
      }
    }
  }

  /** The first node matching `accept`, outside function bodies first and inside them as a fallback. */
  function findSite(files, accept) {
    for (const outsideFunctions of [true, false]) {
      for (const [file, source] of files) {
        for (const host of hostsOf(source)) {
          let found = null;
          walkWithParents(
            host,
            (node, parent) => {
              if (found) return;
              if (accept(node, parent)) found = { file, node, parent, host };
            },
            { outsideFunctions },
          );
          if (found) return { ...found, source };
        }
      }
    }
    return null;
  }

  /** One-based line of `offset` in `source`. */
  const lineAt = (source, offset) => locate(source, offset).line;

  /** A copy of `files` with one range of one file replaced. */
  function edit(files, file, start, end, text) {
    const source = files.get(file);
    const next = new Map(files);
    next.set(file, `${source.slice(0, start)}${text}${source.slice(end)}`);
    return next;
  }

  /**
   * Every pair of neighbouring top-level statements of one statement list. Whether the pair can be
   * swapped by text depends on the separator the parser left out of the statement ranges, so the caller
   * keeps the first candidate whose result still parses.
   */
  function adjacentStatements(files, accept) {
    const out = [];
    for (const [file, source] of files) {
      for (const host of hostsOf(source)) {
        const body = host.body;
        for (let index = 0; index + 1 < body.length; index++) {
          const [left, right] = [body[index], body[index + 1]];
          if (!accept(left) || !accept(right)) continue;
          out.push({ file, source, left, right, between: source.slice(left.end, right.start) });
        }
      }
    }
    return out;
  }

  /** The first adjacent pair whose swapped file still parses as a module. */
  function swappablePair(files) {
    for (const candidate of adjacentStatements(files, isTopLevelStatement)) {
      const text = `${candidate.source.slice(candidate.right.start, candidate.right.end)}${candidate.between}${candidate.source.slice(candidate.left.start, candidate.left.end)}`;
      const mutated = edit(files, candidate.file, candidate.left.start, candidate.right.end, text);
      try {
        parseAst(mutated.get(candidate.file));
      } catch {
        continue;
      }
      return { ...candidate, files: mutated };
    }
    throw new Error('no swappable pair of top-level statements found');
  }

  // A statement whose position the check sees. Function declarations are position-free — the split moves
  // them between modules freely, and the check's statement list filters them out — so swapping one with
  // a neighbour changes nothing the check compares. WP08's split wraps the exported ones in an
  // `export`, so both forms are excluded here.
  const isTopLevelStatement = (node) =>
    node.type !== 'FunctionDeclaration' &&
    !(node.type === 'ExportNamedDeclaration' && node.declaration?.type === 'FunctionDeclaration');

  /** A statement in a position where the rewrites expand: a direct member of a block. */
  const inBlock = (_node, parent) => parent?.type === 'BlockStatement';

  /** An expression S(X) leaves alone: not a sequence, `&&` or `?:`, so it stays one statement. */
  const isPlainExpression = (node) =>
    node.type !== 'SequenceExpression' &&
    !(node.type === 'LogicalExpression' && node.operator === '&&') &&
    node.type !== 'ConditionalExpression';

  /**
   * The five listed rewrites, applied by hand to one site each — the canonical form written into the
   * source, which is what WP05's rewriter does. Each returns `null` when the source no longer carries
   * that input form, so the case skips once WP05 has run.
   */
  const HAND_REWRITES = {
    'R1-bool': (files) => {
      const site = findSite(
        files,
        (node) =>
          node.type === 'UnaryExpression' &&
          node.operator === '!' &&
          node.argument.type === 'Literal' &&
          (node.argument.value === 0 || node.argument.value === 1),
      );
      if (!site) return null;
      const text = site.node.argument.value === 0 ? 'true' : 'false';
      return { files: edit(files, site.file, site.node.start, site.node.end, text), description: 'R1-bool' };
    },
    'R2-undefined': (files) => {
      const site = findSite(
        files,
        (node) =>
          node.type === 'UnaryExpression' &&
          node.operator === 'void' &&
          node.argument.type === 'Literal' &&
          node.argument.value === 0,
      );
      if (!site) return null;
      return {
        files: edit(files, site.file, site.node.start, site.node.end, 'undefined'),
        description: 'R2-undefined',
      };
    },
    'R3-sequence': (files) => {
      const site = findSite(
        files,
        (node, parent) =>
          node.type === 'ExpressionStatement' && node.expression.type === 'SequenceExpression' && inBlock(node, parent),
      );
      if (!site) return null;
      const parts = site.node.expression.expressions.map((element) => site.source.slice(element.start, element.end));
      if (parts.some((part) => /^(function|class|async|let|const|var)\s/.test(part))) return null;
      return {
        files: edit(files, site.file, site.node.start, site.node.end, parts.join('; ')),
        description: 'R3-sequence',
      };
    },
    'R4-and': (files) => {
      // S(E) must be `E;` for the canonical form to be `if (a) { E }`: a sequence or a nested `&&`/`?:`
      // on the right expands to several statements, which the hand-written form would have to spell out.
      const site = findSite(
        files,
        (node, parent) =>
          node.type === 'ExpressionStatement' &&
          node.expression.type === 'LogicalExpression' &&
          node.expression.operator === '&&' &&
          inBlock(node, parent) &&
          isPlainExpression(node.expression.right),
      );
      if (!site) return null;
      const { left, right } = site.node.expression;
      const text = `if (${site.source.slice(left.start, left.end)}) { ${site.source.slice(right.start, right.end)} }`;
      return { files: edit(files, site.file, site.node.start, site.node.end, text), description: 'R4-and' };
    },
    'R5-conditional': (files) => {
      const site = findSite(
        files,
        (node, parent) =>
          node.type === 'ExpressionStatement' &&
          node.expression.type === 'ConditionalExpression' &&
          inBlock(node, parent) &&
          isPlainExpression(node.expression.consequent) &&
          isPlainExpression(node.expression.alternate),
      );
      if (!site) return null;
      const { test, consequent, alternate } = site.node.expression;
      const text =
        `if (${site.source.slice(test.start, test.end)}) { ${site.source.slice(consequent.start, consequent.end)} } ` +
        `else { ${site.source.slice(alternate.start, alternate.end)} }`;
      return { files: edit(files, site.file, site.node.start, site.node.end, text), description: 'R5-conditional' };
    },
  };

  /**
   * Rename three bindings the way `rename-bindings.mjs` will: one top-level function, one parameter, one
   * local. Every occurrence is edited at the position the scope analyser gives — the declaration and
   * every reference — never by matching text.
   */
  function renameThreeBindings(files) {
    for (const [file, source] of files) {
      for (const host of hostsOf(source)) {
        const analysis = analyze(host);
        const reads = new Map();
        for (const reference of analysis.references) {
          if (reference.binding) reads.set(reference.binding, (reads.get(reference.binding) ?? 0) + 1);
        }
        const referenceNodes = (binding) =>
          binding ? analysis.references.filter((reference) => reference.binding === binding).map((r) => r.node) : [];
        const used = new Set();
        walkWithParents(host, (node) => {
          if (node.type === 'Identifier') used.add(node.name);
        });
        const fresh = (base) => {
          let name = base;
          while (used.has(name)) name += 'X';
          return name;
        };

        let declaration = null;
        let parameter = null;
        let local = null;
        walkWithParents(host, (node, parent) => {
          if (!declaration && node.type === 'FunctionDeclaration' && node.id && parent === host) declaration = node;
          // A parameter is renamed whether or not its body reads it: an unread parameter is part of the
          // signature the check compares, and renaming it must not change anything either.
          if (
            !parameter &&
            node.type === 'Identifier' &&
            FUNCTION_LIKE.has(parent?.type) &&
            Array.isArray(parent.params) &&
            parent.params.includes(node)
          ) {
            parameter = node;
          }
          if (!local && node.type === 'Identifier') {
            const binding = analysis.declarations.get(node);
            if (binding && !binding.topLevel && (reads.get(binding) ?? 0) > 0) local = node;
          }
        });
        if (!declaration || !parameter || !local) continue;

        const name = declaration.id.name;
        const outer = analysis.top.lexical.get(name) ?? analysis.top.vars.get(name);
        const inner = analysis.declarations.get(declaration.id);
        const plan = [
          {
            what: 'top-level function',
            name: fresh('renamedFunction'),
            nodes: [declaration.id, ...referenceNodes(outer), ...referenceNodes(inner)],
          },
          {
            what: 'parameter',
            name: fresh('renamedParameter'),
            nodes: [parameter, ...referenceNodes(analysis.declarations.get(parameter))],
          },
          {
            what: 'local',
            name: fresh('renamedLocal'),
            nodes: [local, ...referenceNodes(analysis.declarations.get(local))],
          },
        ];
        const changes = [];
        const edits = plan.flatMap((entry) =>
          entry.nodes.map((node) => ({ start: node.start, end: node.end, text: entry.name, what: entry.what })),
        );
        let text = source;
        for (const change of edits.sort((a, b) => b.start - a.start)) {
          text = `${text.slice(0, change.start)}${change.text}${text.slice(change.end)}`;
          changes.push({ what: change.what, name: change.text });
        }
        const next = new Map(files);
        next.set(file, text);
        return { files: next, changes };
      }
    }
    throw new Error('no top-level function, parameter or local found to rename');
  }

  /** A mutation: change one file in memory and say where the change is. */
  const MUTATIONS = {
    'a numeric constant changed': (files) => {
      const site = findSite(files, (node) => node.type === 'Literal' && Number.isInteger(node.value) && node.value > 1);
      return {
        files: edit(files, site.file, site.node.start, site.node.end, String(site.node.value + 1)),
        file: site.file,
        at: site.node.start,
        kind: 'literal',
      };
    },
    'a + became a -': (files) => {
      const site = findSite(files, (node) => node.type === 'BinaryExpression' && node.operator === '+');
      const gap = site.source.slice(site.node.left.end, site.node.right.start);
      const at = site.node.left.end + gap.indexOf('+');
      return { files: edit(files, site.file, at, at + 1, '-'), file: site.file, at, kind: 'operator' };
    },
    'a string changed': (files) => {
      const site = findSite(
        files,
        (node) => node.type === 'Literal' && typeof node.value === 'string' && node.value.length > 2,
      );
      const text = JSON.stringify(`${site.node.value}x`);
      return {
        files: edit(files, site.file, site.node.start, site.node.end, text),
        file: site.file,
        at: site.node.start,
        kind: 'literal',
      };
    },
    'a property name changed': (files) => {
      const site = findSite(
        files,
        (node) =>
          node.type === 'MemberExpression' &&
          !node.computed &&
          node.property.type === 'Identifier' &&
          node.property.name.length > 2,
      );
      const name = site.node.property.name;
      return {
        files: edit(files, site.file, site.node.property.start, site.node.property.end, `${name}Renamed`),
        file: site.file,
        at: site.node.property.start,
        kind: 'property-key',
      };
    },
    'a var became a let': (files) => {
      const site = findSite(files, (node) => node.type === 'VariableDeclaration' && node.kind === 'var');
      return {
        files: edit(files, site.file, site.node.start, site.node.start + 3, 'let'),
        file: site.file,
        at: site.node.start,
        kind: 'declaration-kind',
      };
    },
    'a rewrite done wrongly': (files) => {
      // Before WP05 the source still carries `a && b();`; after it, the canonical `if (a) { b(); }`.
      // Both are negated here, which is exactly the mistake the normaliser would have caught.
      const and = findSite(
        files,
        (node, parent) =>
          node.type === 'ExpressionStatement' &&
          node.expression.type === 'LogicalExpression' &&
          node.expression.operator === '&&' &&
          parent?.type === 'BlockStatement',
      );
      if (and) {
        const { left, right } = and.node.expression;
        const text = `if (!${and.source.slice(left.start, left.end)}) { ${and.source.slice(right.start, right.end)} }`;
        return {
          files: edit(files, and.file, and.node.start, and.node.end, text),
          file: and.file,
          at: and.node.start,
          kinds: ['node-type', 'operator'],
        };
      }
      const negated = findSite(
        files,
        (node) =>
          node.type === 'IfStatement' &&
          node.test.type === 'Identifier' &&
          !node.alternate &&
          node.consequent.type === 'BlockStatement' &&
          node.consequent.body.length === 1,
      );
      return {
        files: edit(files, negated.file, negated.node.test.start, negated.node.test.start, '!'),
        file: negated.file,
        at: negated.node.test.start,
        kinds: ['node-type', 'operator'],
      };
    },
    'an || statement turned into an if': (files) => {
      // The `if (a) { E }` written here puts E in statement position, so E must be an expression S(X)
      // leaves alone: a sequence, `&&` or `?:` there would itself be a listed form (R3, R4, R5), and the
      // first blocking finding would then be about that form rather than about the node type this
      // mutation means to break.
      const site = findSite(
        files,
        (node, parent) =>
          node.type === 'ExpressionStatement' &&
          node.expression.type === 'LogicalExpression' &&
          node.expression.operator === '||' &&
          isPlainExpression(node.expression.right) &&
          parent?.type === 'BlockStatement',
      );
      const { left, right } = site.node.expression;
      const text = `if (${site.source.slice(left.start, left.end)}) { ${site.source.slice(right.start, right.end)} }`;
      return {
        files: edit(files, site.file, site.node.start, site.node.end, text),
        file: site.file,
        at: site.node.start,
        kind: 'node-type',
      };
    },
    'two top-level statements swapped': (files) => {
      const site = swappablePair(files);
      return { files: site.files, file: site.file, at: site.left.start, kinds: ['order', 'literal', 'binding-map'] };
    },
    'a statement removed': (files) => {
      // A statement that declares nothing: removing a declaration would also turn every reference to
      // its names into free names, and then the check has a real difference to report, not a gap.
      // The replacement statement must carry a different string literal from the removed one: the check
      // pairs two bindings silently (names are renameable), so two statements that differ only in
      // their names shift the walk past the gap and the `missing` finding lands wherever the shifted
      // walk next hits a real difference — not at the site. A literal difference is seen at once.
      const literalsOf = (node) => {
        const found = [];
        walkWithParents(node, (current) => {
          if (current.type === 'Literal' && typeof current.value === 'string') found.push(current.value);
        });
        return found.join(' ');
      };
      const site = adjacentStatements(
        files,
        (node) => isTopLevelStatement(node) && node.type !== 'VariableDeclaration' && node.type !== 'ClassDeclaration',
      ).find(
        (candidate) =>
          candidate.left.type === 'ExpressionStatement' && literalsOf(candidate.left) !== literalsOf(candidate.right),
      );
      return {
        files: edit(files, site.file, site.left.start, site.right.start, ''),
        file: site.file,
        // In the mutated file the statement that took the removed one's place starts where the removed
        // one started; that is the statement the `missing` finding points at.
        at: site.left.start,
        kind: 'missing',
      };
    },
    'a rename that captures another binding': (files) => {
      // Every read of one top-level binding is rewritten to the name of another one. The declaration
      // stays, so the scope keeps both bindings and the reads now denote the one they must not: the
      // capture the rename script must never produce.
      for (const host of hostsOf(files.get(ENTRY))) {
        const analysis = analyze(host);
        const taken = host.body.find((statement) => statement.type === 'FunctionDeclaration' && statement.id);
        if (!taken) continue;
        const name = taken.id.name;
        for (const binding of analysis.declarations.values()) {
          if (!binding?.topLevel || binding.name === name) continue;
          const occurrences = analysis.references.filter((reference) => reference.binding === binding);
          if (occurrences.length === 0) continue;
          const source = files.get(ENTRY);
          let text = source;
          for (const reference of [...occurrences].sort((a, b) => b.node.start - a.node.start)) {
            text = `${text.slice(0, reference.node.start)}${name}${text.slice(reference.node.end)}`;
          }
          const next = new Map(files);
          next.set(ENTRY, text);
          return { files: next, file: ENTRY, at: occurrences[0].node.start, kind: 'binding-map' };
        }
      }
      throw new Error('no top-level binding to capture found');
    },
    'a free global renamed': (files) => {
      const site = findSite(files, (node) => node.type === 'Identifier' && node.name === 'Math');
      return {
        files: edit(files, site.file, site.node.start, site.node.end, 'Mth'),
        file: site.file,
        at: site.node.start,
        kind: 'free-name',
      };
    },
  };

  it(
    'the current game source equals the reference (identity)',
    () => {
      const result = checkGameFidelity();
      const { gates } = readGates();
      expect(result.ok).toBe(true);
      expect(result.blocking).toEqual([]);
      expect(result.stats.sourceStatements).toBe(result.stats.referenceStatements);
      expect(result.stats.functionsMatched).toBe(360);
      // WP08 split the game: the source now links as the layout's modules plus the entry.
      const layout = JSON.parse(readFileSync(resolve(root, 'scripts/restructure/layout.json'), 'utf8'));
      expect(result.stats.modules).toBe(layout.modules.length + 1);
      // WP05 applied the rewrites and turned the switch on, so the gate blocks and the source now has no
      // listed form left for it to block on.
      const listed = result.findings.filter((finding) => finding.kind === 'listed-form-left');
      expect(gates.listedFormsBlocking).toBe(true);
      expect(listed).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    'a consistent rename of three bindings changes nothing the check sees',
    () => {
      const files = gameFiles();
      const renamed = renameThreeBindings(files);
      // One edit per occurrence, so three bindings are three names over however many occurrences each has.
      expect(new Set(renamed.changes.map((change) => change.name)).size).toBe(3);
      expect(new Set(renamed.changes.map((change) => change.what))).toEqual(
        new Set(['top-level function', 'parameter', 'local']),
      );
      const result = checkGameFidelity({ files: renamed.files });
      expect(result.blocking).toEqual([]);
      expect(result.ok).toBe(true);
    },
    TIMEOUT,
  );

  it.each(Object.keys(HAND_REWRITES))(
    'applying %s by hand changes nothing the check sees',
    (id) => {
      const files = gameFiles();
      const site = HAND_REWRITES[id](files);
      if (!site) {
        // WP05 applies the rewrites; after that the source carries no input form to rewrite by hand.
        // WP01's normaliser tests keep covering the rewrite itself.
        return;
      }
      const result = checkGameFidelity({ files: site.files });
      expect(result.blocking, site.description).toEqual([]);
    },
    TIMEOUT,
  );

  it.each(Object.entries(MUTATIONS))(
    'mutation: %s',
    (_name, mutate) => {
      const files = gameFiles();
      const mutation = mutate(files);
      const mutated = mutation.files.get(mutation.file);
      expect(mutated).not.toBe(files.get(mutation.file));
      const result = checkGameFidelity({ files: mutation.files });
      expect(result.ok).toBe(false);
      const first = result.blocking[0];
      expect(first, mutation.description ?? _name).toBeDefined();
      expect(mutation.kinds ?? [mutation.kind]).toContain(first.kind);
      expect(`${first.file}:${first.line}`).toBe(`${mutation.file}:${lineAt(mutated, mutation.at)}`);
    },
    TIMEOUT,
  );

  // -------------------------------------------------------------------------------------------
  // Several modules: the `reference` seam. The game is one file until WP08 splits it, so the
  // cross-module rules are exercised here, against a small reference of our own. `reference` exists
  // for the tests alone — the CLI never takes it, and the real run always uses the pinned reference.
  // -------------------------------------------------------------------------------------------

  const THREE_IMPORTS = [
    "import * as THREE from 'three';",
    "import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';",
  ];

  /**
   * The reference: the generated module's shape, one IIFE, five non-function statements. The two
   * subsystem modules below it import nothing from each other, so the order the entry imports them in
   * is the order they are evaluated in — which is what the wrong-order case turns.
   */
  const SPLIT_REFERENCE = [
    ...THREE_IMPORTS,
    '(() => {',
    '  var alpha = 1;',
    '  var beta = new THREE.Vector3(1, 2, 3);',
    '  beta = beta.clone();',
    '  var gamma = helper(beta.x);',
    '  function helper(value) {',
    '    return value * 2;',
    '  }',
    '  console.log(alpha, gamma);',
    '})();',
  ].join('\n');

  const HELPER = ['export function helper(value) {', '  return value * 2;', '}'];
  const BETA = 'export var beta = new THREE.Vector3(1, 2, 3);';
  const WRITE = 'beta = beta.clone();';

  const SPLIT = {
    'game.js': [
      "import { alpha } from './core.js';",
      "import { gamma } from './data.js';",
      '',
      'console.log(alpha, gamma);',
    ].join('\n'),
    'core.js': ['export var alpha = 1;'].join('\n'),
    'data.js': [...THREE_IMPORTS, ...HELPER, '', BETA, WRITE, 'export var gamma = helper(beta.x);'].join('\n'),
  };

  const splitFiles = (overrides) => new Map(Object.entries({ ...SPLIT, ...overrides }));
  // The synthetic split is its own reference, so every name it declares keeps the reference name by
  // construction; the name gate applies to the real game source only (WP16, namesEnforced).
  const checkSplit = (files) =>
    checkGameFidelity({
      files,
      entry: 'game.js',
      reference: { code: SPLIT_REFERENCE },
      gates: { ...readGates().gates, namesEnforced: false },
    });

  it(
    'links a correct split: right order, right exports, nothing to report',
    () => {
      const result = checkSplit(splitFiles());
      expect(result.ok).toBe(true);
      expect(result.blocking).toEqual([]);
      expect(result.stats.modules).toBe(3);
      expect(result.stats.functionsMatched).toBe(1);
      expect(result.stats.sourceStatements).toBe(5);
    },
    TIMEOUT,
  );

  it(
    'catches a top-level binding written from another module',
    () => {
      // `beta` moves to core.js, so the write in data.js now goes through an import: a TypeError at run
      // time. The linked order is unchanged, so this is the only finding.
      const files = splitFiles({
        'core.js': [...THREE_IMPORTS, 'export var alpha = 1;', BETA].join('\n'),
        'data.js': [
          ...THREE_IMPORTS,
          "import { beta } from './core.js';",
          ...HELPER,
          '',
          WRITE,
          'export var gamma = helper(beta.x);',
        ].join('\n'),
      });
      const result = checkSplit(files);
      expect(result.ok).toBe(false);
      expect(result.blocking).toHaveLength(1);
      expect(result.blocking[0].kind).toBe('cross-module-write');
      const write = findSite(
        new Map([['data.js', files.get('data.js')]]),
        (node) => node.type === 'AssignmentExpression',
      );
      expect(`${result.blocking[0].file}:${result.blocking[0].line}`).toBe(
        `data.js:${lineAt(files.get('data.js'), write.node.start)}`,
      );
    },
    TIMEOUT,
  );

  it(
    'catches a module imported in the wrong order',
    () => {
      const files = splitFiles({
        'game.js': [
          "import { gamma } from './data.js';",
          "import { alpha } from './core.js';",
          '',
          'console.log(alpha, gamma);',
        ].join('\n'),
      });
      const result = checkSplit(files);
      expect(result.ok).toBe(false);
      // The report points at the statement where the order broke, not at the import that moved it: the
      // import is legal on its own, the linked program is not.
      expect(result.blocking[0].kind).toBe('order');
      expect(result.blocking[0].message).toMatch(/wrong order/);
    },
    TIMEOUT,
  );

  it(
    'catches an unsupported module form',
    () => {
      const files = splitFiles({
        'data.js': SPLIT['data.js'].replace('export function helper', 'export default function helper'),
      });
      const result = checkSplit(files);
      expect(result.ok).toBe(false);
      expect(result.blocking[0].kind).toBe('module-form');
      const declaration = findSite(
        new Map([['data.js', files.get('data.js')]]),
        (node) => node.type === 'ExportDefaultDeclaration',
      );
      expect(`${result.blocking[0].file}:${result.blocking[0].line}`).toBe(
        `data.js:${lineAt(files.get('data.js'), declaration.node.start)}`,
      );
    },
    TIMEOUT,
  );
});

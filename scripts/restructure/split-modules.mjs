#!/usr/bin/env node
// Splits the single-file game into ES modules from a layout (C-010, FR-002, FR-005, NFR-007). The rules
// are contracts/restructure-scripts.md ("split-modules.mjs") and contracts/game-source.md (the module
// forms the split may emit); why ES-module evaluation has to reproduce the IIFE's statement order is
// research R4. The script never chooses a name and never reorders a statement: it slices the single file
// and moves only the function declarations a layout lists. Anything else is refused, never guessed.
//
// The proof is two-fold. Before writing, the script computes the ES-module post-order of the files it is
// about to write and requires it to equal the layout order — a simulator that re-derives the order from
// the emitted text, so it does not trust the solver. After writing, the fidelity check links the files
// exactly the way the engine does. Nothing survives either check.
//
// Usage:
//   node scripts/restructure/split-modules.mjs --layout <layout.json> [--dry-run] [--no-format] [--no-verify]
//     --dry-run    print the statement listing, every module's imports, exports and line count, and the
//                  solved evaluation order; write nothing
//     --no-format  skip `biome format --write` (tests only)
//     --no-verify  skip the fidelity check (tests only)
//
// Layout (`scripts/restructure/layout.json`, written by WP08):
//   { "entry": "src/game/saltline.js",
//     "modules": [ { "path": "src/game/core/math.js", "covers": "maths helpers",
//                    "statements": [[150, 162]], "functions": ["clamp"], "data": false } ] }
//   `statements` are inclusive index ranges into the IIFE body's statements; `--dry-run` prints the
//   index, kind and first characters of every statement, so the ranges can be authored against it.
//   `functions` names top-level function declarations by their current name, wherever they are declared.
//
// Library:
//   splitSource(text, layout, { file }) → { files, report, refusals }
//
// Exit codes: 0 success, 1 a refusal (no file changed), 2 a usage error. Every line and column is 1-based.
// The layout's paths are resolved against the directory the command runs from, which is the repository
// root in the documented run; a run from anywhere else would read and write that directory instead.

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'vite';
import { analyze } from '../derive-game-module.mjs';
import { locate } from '../game-fidelity.mjs';
import {
  assertFormatable,
  commitOrRollBack,
  parseArgs,
  patternIdentifiers,
  printRefusals,
  Refusal,
  UsageError,
} from './shared.mjs';

const USAGE =
  'usage: node scripts/restructure/split-modules.mjs --layout <layout.json> [--dry-run] [--no-format] [--no-verify]';

/** NFR-007: a module longer than this and not marked `"data": true` is refused. */
const MAX_MODULE_LINES = 2000;

/** The two bare specifiers contracts/game-source.md allows, and the name each one binds. */
const EXTERNAL = [
  { specifier: 'three', name: 'THREE', namespace: true },
  { specifier: 'three/addons/utils/BufferGeometryUtils.js', name: 'mergeGeometries', namespace: false },
];

/** How the `three` imports are written, per module that uses them. */
const EXTERNAL_IMPORTS = [
  "import * as THREE from 'three';",
  "import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';",
];

/** The header contracts/game-source.md gives the entry; it replaces whatever header the single file has. */
const ENTRY_HEADER = [
  '// Saltline game entry. Hand-maintained source, de-minified from the generated module',
  '// (kitty-specs/readable-game-modules-01M9613X). `npm run check:fidelity` proves the source still equals',
  '// the original game apart from names, formatting, module layout and the listed syntax rewrites.',
].join('\n');

/** How many characters of a statement the listing and the messages show. */
const PREVIEW = 60;

/** Top-level statement forms a module may hold: everything a module top level can hold. */
const MODULE_TOP_LEVEL = new Set([
  'ExpressionStatement',
  'EmptyStatement',
  'VariableDeclaration',
  'FunctionDeclaration',
  'ClassDeclaration',
  'BlockStatement',
  'IfStatement',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
  'SwitchStatement',
  'TryStatement',
  'LabeledStatement',
  'ThrowStatement',
]);

/** Statements whose whole text can take an `export ` prefix. */
const EXPORTABLE = new Set(['FunctionDeclaration', 'ClassDeclaration', 'VariableDeclaration']);

/** The file's entry, which is not one of the layout's modules: every owner is a module index or this. */
const ENTRY = null;

// ---------------------------------------------------------------------------------------------
// The single file
// ---------------------------------------------------------------------------------------------

/**
 * Parse `text` and require the single file's shape: the two allowed `three` imports and one zero-argument
 * arrow IIFE, and nothing else. A file that is not that — an already-split game — is a usage error: there
 * is nothing here to split.
 */
function readSingleFile(text, label) {
  let program;
  try {
    program = parseAst(text);
  } catch (err) {
    throw new UsageError(`${label} does not parse: ${err.message}\n${USAGE}`);
  }
  const statements = program.body;
  const last = statements[statements.length - 1];
  const imports = statements.slice(0, -1);
  const call = last?.type === 'ExpressionStatement' ? last.expression : null;
  const callee = call?.type === 'CallExpression' && call.arguments.length === 0 ? call.callee : null;
  const shape =
    statements.length === 3 &&
    imports.every((statement) => statement.type === 'ImportDeclaration') &&
    callee?.type === 'ArrowFunctionExpression' &&
    callee.body.type === 'BlockStatement';
  if (!shape) {
    throw new UsageError(
      `${label} is not the single file (two \`three\` imports and one arrow IIFE); already split?\n${USAGE}`,
    );
  }
  for (const [index, external] of EXTERNAL.entries()) requireExternalImport(imports[index], external, label);
  return callee.body;
}

/** The single file must carry exactly the two `three` imports the split reproduces per module. */
function requireExternalImport(statement, external, label) {
  const head = external.namespace ? `import * as ${external.name}` : `import { ${external.name} }`;
  const only =
    statement.specifiers.length === 1 &&
    statement.specifiers[0].type === (external.namespace ? 'ImportNamespaceSpecifier' : 'ImportSpecifier') &&
    statement.specifiers[0].local.name === external.name &&
    statement.source.value === external.specifier;
  if (!only) {
    throw new UsageError(`${label} must carry \`${head} from '${external.specifier}'\`\n${USAGE}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Statements
// ---------------------------------------------------------------------------------------------

/** A short label for a statement: the dry run's listing and the refusals both use it. */
function describeStatement(statement) {
  if (statement.type === 'FunctionDeclaration') return `function ${statement.id?.name ?? '(anonymous)'}`;
  if (statement.type === 'ClassDeclaration') return `class ${statement.id?.name ?? '(anonymous)'}`;
  if (statement.type === 'VariableDeclaration') {
    const names = statement.declarations
      .flatMap((declarator) => patternIdentifiers(declarator.id))
      .map((identifier) => identifier.name);
    return `${statement.kind} ${names.join(', ')}`;
  }
  return statement.type;
}

/** The ranges of every template literal inside `node`, so a dedent never touches a string's text. */
function templateRanges(node, out) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const child of node) templateRanges(child, out);
    return out;
  }
  if (typeof node.type !== 'string') return;
  if (node.type === 'TemplateLiteral') out.push([node.start, node.end]);
  for (const key of Object.keys(node)) {
    if (key === 'type' || key === 'start' || key === 'end' || key.startsWith('_')) continue;
    const value = node[key];
    if (value && typeof value === 'object') templateRanges(value, out);
  }
  return out;
}

/**
 * The text of a range of the single file, with one level of the IIFE body's indentation removed. A line
 * that starts inside a template literal keeps its indentation: the template's text is code the fidelity
 * check compares, and reindenting it would change the string. A range's own first line is never touched;
 * it starts where the range starts.
 */
function sliceStatement(source, start, end, templates, indent) {
  const lines = [];
  let lineStart = start;
  let first = true;
  while (lineStart < end) {
    const newline = source.indexOf('\n', lineStart);
    const stop = newline === -1 || newline > end ? end : newline;
    const line = source.slice(lineStart, stop);
    const insideTemplate = templates.some(([from, to]) => lineStart >= from && lineStart < to);
    lines.push(!first && !insideTemplate && line.startsWith(indent) ? line.slice(indent.length) : line);
    first = false;
    if (newline === -1) break;
    lineStart = newline + 1;
  }
  return lines.join('\n');
}

/**
 * The IIFE body's own indentation, which every slice loses one level of: the smallest indentation of the
 * lines the body's statements start on. Empty when the body is written flush left.
 */
function detectIndent(statements, source) {
  let width = null;
  for (const statement of statements) {
    const lineStart = source.lastIndexOf('\n', statement.start - 1) + 1;
    const prefix = source.slice(lineStart, statement.start);
    if (prefix.trim() !== '') continue;
    width = width === null ? prefix.length : Math.min(width, prefix.length);
  }
  return width === null ? '' : ' '.repeat(width);
}

/** The names a top-level statement declares in the file's top scope, and whether the statement can export them. */
function declaredNames(statement) {
  if (statement.type === 'VariableDeclaration') {
    const names = statement.declarations.flatMap((declarator) =>
      patternIdentifiers(declarator.id).map((id) => id.name),
    );
    return { names, exportable: EXPORTABLE.has(statement.type) };
  }
  if (statement.type === 'FunctionDeclaration' || statement.type === 'ClassDeclaration') {
    return statement.id ? { names: [statement.id.name], exportable: true } : { names: [], exportable: false };
  }
  // `for (var x of …)`, `for (var x in …)` and `for (var i = 0; …)`: a `var` head declares in the file's
  // top scope, and no `export` prefix can be put on a loop.
  const head =
    statement.type === 'ForInStatement' || statement.type === 'ForOfStatement'
      ? statement.left
      : statement.type === 'ForStatement'
        ? statement.init
        : null;
  if (head?.kind === 'var') {
    const names = head.declarations.flatMap((declarator) => patternIdentifiers(declarator.id).map((id) => id.name));
    return { names, exportable: false };
  }
  return { names: [], exportable: false };
}

/**
 * Every top-level statement of the IIFE body, in order. A statement a module cannot hold at its top level
 * (a `return`, a `break`, an `import` inside the body) is refused here, with its location.
 */
function listStatements(block, source, state) {
  const statements = [];
  for (const [index, node] of block.body.entries()) {
    if (!MODULE_TOP_LEVEL.has(node.type)) {
      const at = locate(source, node.start);
      state.refusals.push(
        new Refusal(
          state.label,
          at.line,
          at.column,
          `\`${node.type}\` cannot stand at the top level of a module (statement ${index}); move it into a function`,
        ),
      );
      continue;
    }
    const { names, exportable } = declaredNames(node);
    const preview = source.slice(node.start, Math.min(node.end, node.start + PREVIEW)).replace(/\s+/g, ' ');
    statements.push({
      index,
      node,
      kind: describeStatement(node),
      start: node.start,
      end: node.end,
      preview,
      declarations: names,
      exportable,
    });
  }
  return statements;
}

// ---------------------------------------------------------------------------------------------
// The layout
// ---------------------------------------------------------------------------------------------

/** The layout's own shape: a usage error when it is malformed. */
function readLayout(layout) {
  if (!layout || typeof layout !== 'object' || Array.isArray(layout)) {
    throw new UsageError(`the layout must be an object\n${USAGE}`);
  }
  if (typeof layout.entry !== 'string' || layout.entry === '') {
    throw new UsageError(`the layout must name an entry\n${USAGE}`);
  }
  if (!Array.isArray(layout.modules)) throw new UsageError(`the layout must list its modules\n${USAGE}`);
  const pair = (value) => Array.isArray(value) && value.length === 2 && value.every((part) => Number.isInteger(part));
  const modules = layout.modules.map((module, index) => {
    if (!module || typeof module !== 'object' || typeof module.path !== 'string') {
      throw new UsageError(`module ${index} of the layout has no "path"\n${USAGE}`);
    }
    const ranges = module.statements ?? [];
    const functions = module.functions ?? [];
    if (!Array.isArray(ranges) || !ranges.every(pair)) {
      throw new UsageError(`module ${index} (${module.path}) has a "statements" range that is not a pair\n${USAGE}`);
    }
    if (!Array.isArray(functions) || functions.some((name) => typeof name !== 'string')) {
      throw new UsageError(`module ${index} (${module.path}) has a "functions" entry that is not a name\n${USAGE}`);
    }
    return {
      path: module.path,
      covers: typeof module.covers === 'string' ? module.covers : '',
      ranges: ranges.map((range) => [...range]),
      functions: [...functions],
      data: Boolean(module.data),
    };
  });
  return { entry: layout.entry, modules };
}

/**
 * Assign every statement to a module or to the entry, and check the layout against the file. Every
 * failure names the module and the statement it is about, so WP08 knows what to move. A function a module
 * lists belongs to that module wherever it is declared; a statement no module claims is the entry's.
 */
function assignStatements(statements, layout, state) {
  const count = statements.length;
  const refuse = (statement, message) => {
    const where = statement ? locate(state.source, statement.node.start) : { line: 1, column: 1 };
    state.refusals.push(new Refusal(state.label, where.line, where.column, message));
  };
  const ownerOf = new Array(count).fill(ENTRY);
  const claimedBy = new Map();
  const listedBy = new Map();

  // (1) the layout's paths.
  const seen = new Set();
  for (const module of layout.modules) {
    const clean = module.path.startsWith('src/game/') && module.path.endsWith('.js') && !module.path.includes('..');
    if (!clean) refuse(null, `${module.path}: a module path must sit under src/game/ and end in .js`);
    if (module.path === layout.entry) refuse(null, `${module.path}: a module may not be the entry`);
    if (seen.has(module.path)) refuse(null, `${module.path}: the layout lists this path twice`);
    seen.add(module.path);
  }

  // (2) the ranges, then the functions each module lists.
  const indexOf = (path) => layout.modules.findIndex((module) => module.path === path);
  layout.modules.forEach((module) => {
    for (const [from, to] of module.ranges) {
      if (from < 0 || to >= count || to < from) {
        refuse(null, `${module.path}: the range [${from}, ${to}] is outside the file's ${count} statements`);
        continue;
      }
      for (let statement = from; statement <= to; statement++) {
        const holder = claimedBy.get(statement);
        if (holder !== undefined) {
          refuse(
            statements[statement],
            `${module.path} and ${holder} both claim statement ${statement} (${statements[statement].kind})`,
          );
          continue;
        }
        claimedBy.set(statement, module.path);
      }
    }
    for (const name of module.functions) {
      const found = statements.find(
        (statement) => statement.node.type === 'FunctionDeclaration' && statement.node.id?.name === name,
      );
      if (!found) {
        refuse(
          null,
          `${module.path}: "functions" names "${name}", and the file has no top-level function of that name`,
        );
        continue;
      }
      const holder = listedBy.get(name);
      if (holder !== undefined) {
        refuse(found, `${module.path} and ${holder} both list "${name}" in "functions"`);
        continue;
      }
      listedBy.set(name, module.path);
    }
  });

  // (3) every statement to one owner: the module that lists its function, else the range that claims it.
  for (const statement of statements) {
    const name = statement.node.type === 'FunctionDeclaration' ? statement.node.id?.name : undefined;
    const listed = name === undefined ? undefined : listedBy.get(name);
    if (listed !== undefined) {
      ownerOf[statement.index] = indexOf(listed);
      continue;
    }
    const claim = claimedBy.get(statement.index);
    if (claim !== undefined) ownerOf[statement.index] = indexOf(claim);
  }

  // (4) each module's non-function statements form one contiguous run, and the runs increase.
  const nonFunction = statements.filter((statement) => statement.node.type !== 'FunctionDeclaration');
  const positionOf = new Map(nonFunction.map((statement, position) => [statement.index, position]));
  const firstOf = new Map();
  layout.modules.forEach((module, index) => {
    const positions = nonFunction
      .filter((statement) => ownerOf[statement.index] === index)
      .map((statement) => positionOf.get(statement.index))
      .sort((a, b) => a - b);
    if (positions.length === 0) return;
    firstOf.set(index, positions[0]);
    const contiguous = positions.every((position, step) => position === positions[0] + step);
    if (!contiguous) {
      refuse(
        nonFunction[positions[0]],
        `${module.path}: its non-function statements are not one contiguous run of the file's`,
      );
    }
  });
  const inOrder = [...firstOf].sort((a, b) => a[1] - b[1]);
  for (const [position, [index, first]] of inOrder.entries()) {
    if (position === 0 || first > inOrder[position - 1][1]) continue;
    refuse(nonFunction[first], `${layout.modules[index].path}: its statements run before the module listed before it`);
  }

  // (5) the statements no module claims are the entry's boot code, and the entry runs last: they all have
  // to come after every module's run. A function declaration is exempt; its position is free.
  const owned = nonFunction.filter((statement) => ownerOf[statement.index] !== ENTRY);
  const lastModuleStatement = owned.length === 0 ? -1 : owned[owned.length - 1].index;
  for (const statement of statements) {
    if (ownerOf[statement.index] !== ENTRY || statement.node.type === 'FunctionDeclaration') continue;
    if (statement.index > lastModuleStatement) continue;
    refuse(
      statement,
      `statement ${statement.index} (${statement.kind}) belongs to no module and sits inside the modules' statements; ` +
        `the entry's statements run after every module, so claim it in a module`,
    );
  }

  return ownerOf;
}

// ---------------------------------------------------------------------------------------------
// References: what each file needs from the others
// ---------------------------------------------------------------------------------------------

/**
 * Walk the single file's own scope analysis and classify every reference to a top-level binding by the
 * file its statement sits in and the file its declaring statement sits in. The result carries:
 *
 * - `needs`: module → module → the names imported (the entry is `ENTRY`, and never a target: a module
 *   may not read a name the entry declares, because the entry runs after every module);
 * - `boot`: the names the entry's boot code reads, from the module that declares them;
 * - `externals`: `THREE` and `mergeGeometries` per file;
 * - refusals for a write across files and for a module reading the entry's own declarations.
 */
function classifyReferences(statements, ownerOf, analysis, source, layout, state) {
  const ownerLabel = (owner) => (owner === ENTRY ? 'the entry' : `module ${layout.modules[owner].path}`);
  const at = (offset) => locate(source, offset);
  const declaredBy = new Map();
  const exportable = new Map();
  for (const statement of statements) {
    for (const name of statement.declarations) {
      const previous = declaredBy.get(name);
      if (previous !== undefined && ownerOf[previous] !== ownerOf[statement.index]) {
        const where = at(statement.node.start);
        state.refusals.push(
          new Refusal(
            state.label,
            where.line,
            where.column,
            `\`${name}\` is declared by statement ${previous} and by statement ${statement.index}, which the layout puts ` +
              'in different files; the split would turn one binding into two',
          ),
        );
        continue;
      }
      declaredBy.set(name, statement.index);
      exportable.set(name, statement.exportable);
    }
  }

  const needs = new Map();
  const boot = new Map();
  const externals = new Map();
  const need = (writer, target, name) => {
    const held = needs.get(writer) ?? new Map();
    if (!held.has(target)) held.set(target, new Set());
    held.get(target).add(name);
    needs.set(writer, held);
  };

  for (const reference of analysis.references) {
    const writer = reference.stmt;
    if (writer < 0 || writer >= statements.length) continue;
    const writerOwner = ownerOf[writer];
    if (!reference.binding) {
      const external = EXTERNAL.find((candidate) => candidate.name === reference.name);
      if (!external) continue;
      const held = externals.get(writerOwner) ?? new Set();
      held.add(external.name);
      externals.set(writerOwner, held);
      continue;
    }
    if (!reference.binding.topLevel) continue;
    const name = reference.binding.name;
    const declaration = declaredBy.get(name);
    if (declaration === undefined) continue;
    const declaringOwner = ownerOf[declaration];
    if (declaringOwner === writerOwner) continue;

    if (reference.use === 'write') {
      const where = at(reference.node.start);
      state.refusals.push(
        new Refusal(
          state.label,
          where.line,
          where.column,
          `statement ${writer} of ${ownerLabel(writerOwner)} writes \`${name}\`, which statement ${declaration} of ` +
            `${ownerLabel(declaringOwner)} declares; an import is read-only, so this throws TypeError at run time. ` +
            `Place the writing function in ${ownerLabel(declaringOwner)}, or merge the two`,
        ),
      );
      continue;
    }
    if (declaringOwner === ENTRY) {
      const where = at(reference.node.start);
      state.refusals.push(
        new Refusal(
          state.label,
          where.line,
          where.column,
          `statement ${writer} of ${ownerLabel(writerOwner)} reads \`${name}\`, which statement ${declaration} of the ` +
            `entry declares; the entry runs after every module, so list the function in ${ownerLabel(writerOwner)} or ` +
            'move the declaration into a module',
        ),
      );
      continue;
    }
    if (writerOwner === ENTRY) {
      const held = boot.get(declaringOwner) ?? new Set();
      held.add(name);
      boot.set(declaringOwner, held);
      continue;
    }
    need(writerOwner, declaringOwner, name);
  }

  return { declaredBy, exportable, needs, boot, externals };
}

// ---------------------------------------------------------------------------------------------
// The evaluation-order solver
// ---------------------------------------------------------------------------------------------

/**
 * The import tree whose depth-first post-order is the layout order (research R4). In a post-order each
 * module's subtree is a contiguous block ending at that module, so a reference from module `x` to a
 * *later* module `q` is safe only while `q` is an ancestor of `x` — `q` in progress when `x` runs, which
 * is how the original esbuild modules handled cycles.
 *
 * The modules are walked from last to first with a stack (bottom = the entry). Module `x` takes as its
 * parent the topmost stack node `p` that (a) is the entry or references `x`, and (b) sits at or above
 * every module `x` references forward, so choosing `p` never pops one of them. The nodes above `p` are
 * popped: their subtrees are complete. When no node satisfies (b), a forward target has already been
 * popped and the order cannot be reproduced: a refusal naming `x`, `q` and the binding that created the
 * forward edge. The simulator confirms the result against the emitted files; the solver is never trusted
 * on its own.
 */
function solveOrder(count, needs, layout) {
  const path = (owner) => layout.modules[owner].path;
  /** A forward edge the tree cannot honour: name the module, its target and the binding that pulls it. */
  const refusal = (x, q, why) => ({
    refusal: {
      x,
      q,
      binding: firstOf(needs.get(x)?.get(q)),
      message:
        `statement order cannot be reproduced: module ${path(x)} reads \`${firstOf(needs.get(x)?.get(q))}\` from the ` +
        `later module ${path(q)}, which ${why}. Move the statement that reads it, or merge the two modules`,
    },
  });
  const deps = [];
  for (let index = 0; index < count; index++) deps.push(new Set(needs.get(index)?.keys() ?? []));
  const parent = new Array(count).fill(ENTRY);
  const position = new Map([[ENTRY, 0]]);
  const stack = [ENTRY];

  for (let x = count - 1; x >= 0; x--) {
    const forward = [...deps[x]].filter((q) => q > x);
    let floor = 0;
    for (const q of forward) {
      if (!position.has(q)) {
        return refusal(x, q, 'was already closed when the modules above it were placed');
      }
      floor = Math.max(floor, position.get(q));
    }
    let chosen = -1;
    for (let top = stack.length - 1; top >= 0; top--) {
      const p = stack[top];
      if (p !== ENTRY && !deps[p].has(x)) continue;
      if (position.get(p) < floor) continue;
      chosen = top;
      break;
    }
    if (chosen === -1) {
      return refusal(x, forward[0], `no module above it can host module ${path(x)}`);
    }
    for (let top = stack.length - 1; top > chosen; top--) position.delete(stack[top]);
    stack.length = chosen + 1;
    parent[x] = stack[chosen];
    position.set(x, stack.length);
    stack.push(x);
  }
  return { parent, deps };
}

function firstOf(names) {
  return [...(names ?? [])].sort()[0] ?? '?';
}

// ---------------------------------------------------------------------------------------------
// Emission
// ---------------------------------------------------------------------------------------------

/** The specifier one file uses to reach another: `./`-relative, POSIX, always ending in `.js`. */
function specifier(from, to) {
  const relativePath = posix.relative(posix.dirname(from), to);
  return relativePath.startsWith('.') ? relativePath : `./${relativePath}`;
}

function countLines(text) {
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

/**
 * A whole file: its imports, one blank line, then its statements. The first statement of a file may carry
 * the newline that followed the statement before it in the single file; with no imports above it, that
 * newline would open the file with a blank line, so it goes.
 */
function assemble(head, body) {
  if (head === '') return `${body.replace(/^\n+/, '')}\n`;
  return `${head}\n${body}\n`;
}

/**
 * The files the split produces: every module and the entry, keyed by the path the layout gives. The
 * import declarations of a module are its children in ascending layout order first — a child's subtree is
 * evaluated before its parent — and then every other import in ascending order.
 */
function emitFiles(state, plan) {
  const { layout, statements, ownerOf, slices, solved, exports, references } = plan;
  const children = new Map();
  for (const [index, parent] of solved.parent.entries()) {
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(index);
  }
  for (const list of children.values()) list.sort((a, b) => a - b);

  /**
   * One import declaration per module `owner` depends on, in evaluation order. `used` names the bindings
   * the file itself reads; a dependency whose bindings it does not read is imported for evaluation order
   * alone, and the entry marks that with a `biome-ignore`.
   */
  const importLines = (owner, own, used) => {
    const targets = [...own].sort((a, b) => a - b);
    const kids = new Set(children.get(owner) ?? []);
    targets.sort((a, b) => Number(kids.has(b)) - Number(kids.has(a)) || a - b);
    const lines = [];
    for (const target of targets) {
      const names = [...(used.get(target) ?? [])].sort();
      // A dependency the file reads nothing from is still imported, by one of its exported names: the
      // import is what pulls the module, and only a named import exists in this contract.
      const evaluationOrder = names.length === 0;
      const picked = evaluationOrder ? [...(exports.get(target) ?? [])].sort().slice(0, 1) : names;
      const line = `import { ${picked.join(', ')} } from '${specifier(pathOf(state, owner), pathOf(state, target))}';`;
      lines.push({ target, line, evaluationOrder });
    }
    return lines;
  };

  /**
   * One statement as this file writes it: the comments before it, `export ` when another module reads a
   * name it declares, and the statement itself.
   */
  const statementText = (statement, owner) => {
    const slice = slices.get(statement.index);
    const held = exports.get(owner) ?? new Set();
    const shares = statement.declarations.some((name) => held.has(name));
    return `${slice.gap}${shares ? 'export ' : ''}${slice.own}`;
  };

  const modules = [];
  const files = new Map();
  const byFile = new Map();
  for (const [index, module] of layout.modules.entries()) {
    const own = statements.filter((statement) => ownerOf[statement.index] === index);
    const imports = [];
    const externals = references.externals.get(index) ?? new Set();
    if (externals.has('THREE')) imports.push(EXTERNAL_IMPORTS[0]);
    if (externals.has('mergeGeometries')) imports.push(EXTERNAL_IMPORTS[1]);
    const held = references.needs.get(index) ?? new Map();
    for (const entry of importLines(index, held.keys(), held)) imports.push(entry.line);
    const text = assemble(imports.join('\n'), own.map((statement) => statementText(statement, index)).join(''));
    files.set(module.path, text);
    byFile.set(
      module.path,
      own.map((statement) => statement.index),
    );
    modules.push({
      path: module.path,
      covers: module.covers,
      data: module.data,
      lines: countLines(text),
      statements: own.length,
      imports,
      exports: [...(exports.get(index) ?? [])].sort(),
    });
  }

  // The entry: the header, its imports in evaluation order, then the boot code, with the IIFE gone.
  const boot = statements.filter((statement) => ownerOf[statement.index] === ENTRY);
  const externals = references.externals.get(ENTRY) ?? new Set();
  const head = [ENTRY_HEADER, ''];
  if (externals.has('THREE')) head.push(EXTERNAL_IMPORTS[0]);
  if (externals.has('mergeGeometries')) head.push(EXTERNAL_IMPORTS[1]);
  const entryImports = importLines(ENTRY, ownTargets(references, children), references.boot);
  for (const entry of entryImports) {
    if (entry.evaluationOrder) {
      head.push(
        `// biome-ignore lint/correctness/noUnusedImports: evaluation order — ${pathOf(state, entry.target)} must run here`,
      );
    }
    head.push(entry.line);
  }
  if (plan.headComment) head.push(plan.headComment);
  const text = assemble(head.join('\n'), boot.map((statement) => statementText(statement, ENTRY)).join(''));
  files.set(layout.entry, text);
  byFile.set(
    layout.entry,
    boot.map((statement) => statement.index),
  );

  return {
    files,
    byFile,
    report: {
      modules,
      entry: {
        path: layout.entry,
        lines: countLines(text),
        statements: boot.length,
        imports: entryImports.map((entry) => entry.line),
        evaluationOrderImports: entryImports.filter((entry) => entry.evaluationOrder).length,
      },
    },
  };
}

/** What the entry imports: the modules its boot code reads, plus every module it is the parent of. */
function ownTargets(references, children) {
  const targets = new Set(references.boot.keys());
  for (const kids of children.values()) for (const kid of kids) if (kid !== ENTRY) targets.add(kid);
  return targets;
}

function pathOf(state, owner) {
  return owner === ENTRY ? state.layout.entry : state.layout.modules[owner].path;
}

// ---------------------------------------------------------------------------------------------
// The simulator
// ---------------------------------------------------------------------------------------------

/**
 * The ES-module post-order of the emitted files, re-derived from their text alone: parse each file, walk
 * its relative imports depth first, skip a module already evaluated or in progress (the engine's cycle
 * semantics), and collect the statements as they run. Function declarations are initialised before any
 * module runs, so only the other statements constrain the order.
 *
 * A statement of a file is identified by its place in that file's statement list, which the emission knows
 * (`byFile`); the order itself comes only from the parsed text, so a file whose statements are not the ones
 * that were emitted is an error rather than a silent pass.
 */
function simulateOrder(files, entry, byFile) {
  const evaluated = new Set();
  const inProgress = new Set();
  const order = [];
  const ran = [];
  const pulledBy = new Map();
  const visit = (path, chain) => {
    if (evaluated.has(path) || inProgress.has(path)) return;
    if (!files.has(path)) throw new Error(`internal: ${path} is imported but was not emitted`);
    if (!pulledBy.has(path)) pulledBy.set(path, [...chain]);
    inProgress.add(path);
    const program = parseAst(files.get(path));
    for (const statement of program.body) {
      if (statement.type !== 'ImportDeclaration') continue;
      const target = statement.source.value;
      if (!target.startsWith('./') && !target.startsWith('../')) continue;
      visit(posix.normalize(posix.join(posix.dirname(path), target)), [...chain, path]);
    }
    inProgress.delete(path);
    evaluated.add(path);
    order.push(path);
    const emitted = byFile.get(path) ?? [];
    const parsed = program.body.filter((statement) => statement.type !== 'ImportDeclaration');
    if (parsed.length !== emitted.length) {
      throw new Error(`internal: ${path} holds ${parsed.length} statement(s), the split emitted ${emitted.length}`);
    }
    parsed.forEach((statement, position) => {
      // An exported declaration parses as an `export <declaration>`; the declaration is what runs.
      const body =
        statement.type === 'ExportNamedDeclaration' && statement.declaration ? statement.declaration : statement;
      if (body.type === 'FunctionDeclaration') return;
      ran.push({ path, index: emitted[position] });
    });
  };
  visit(entry, []);
  return { order, ran, pulledBy };
}

/** The statements the layout says must run, in the order the layout puts them. */
function expectedOrder(statements, ownerOf, layout) {
  const expected = [];
  for (const [index, module] of layout.modules.entries()) {
    for (const statement of statements) {
      if (ownerOf[statement.index] !== index || statement.node.type === 'FunctionDeclaration') continue;
      expected.push({ index: statement.index, path: module.path });
    }
  }
  for (const statement of statements) {
    if (ownerOf[statement.index] !== ENTRY || statement.node.type === 'FunctionDeclaration') continue;
    expected.push({ index: statement.index, path: layout.entry });
  }
  return expected;
}

/** The first statement that runs somewhere other than where the layout puts it, or null. */
function firstDivergence(expected, simulated, statements) {
  const describe = (entry) => {
    if (!entry) return '(nothing)';
    const statement = statements.find((candidate) => candidate.index === entry.index);
    return `${statement ? statement.kind : '?'} at ${entry.path}`;
  };
  const total = Math.max(expected.length, simulated.ran.length);
  for (let position = 0; position < total; position++) {
    const want = expected[position];
    const got = simulated.ran[position];
    if (want?.index === got?.index) continue;
    const chain = simulated.pulledBy.get(got?.path ?? '') ?? [];
    const ranAt = want ? simulated.ran.findIndex((entry) => entry.index === want.index) : -1;
    const where = ranAt < 0 ? 'it never runs' : `it runs ${ranAt + 1}st instead of ${position + 1}st`;
    return (
      `the statement order differs from the layout: ${describe(want)} should run ${position + 1}st, but ${where}; ` +
      `position ${position + 1} holds ${describe(got)}` +
      `${chain.length ? ` — ${got.path} was pulled early by the import chain ${[...chain, got.path].join(' → ')}` : ''}`
    );
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// The split (library)
// ---------------------------------------------------------------------------------------------

/**
 * Split the single-file game `text` into the modules `layout` describes. Pure: nothing is read or
 * written. A non-empty `refusals` means the run must not be written, and then `files` is empty.
 */
export function splitSource(text, layoutInput, { file } = {}) {
  const state = { source: text, label: file, refusals: [] };
  const layout = readLayout(layoutInput);
  state.layout = layout;
  if (!state.label) state.label = layout.entry;
  const block = readSingleFile(text, state.label);
  const statements = listStatements(block, text, state);
  if (state.refusals.length > 0) return { files: new Map(), report: null, refusals: state.refusals };
  const fail = () => ({ files: new Map(), report: null, refusals: state.refusals });

  // The comment between the IIFE's `{` and its first statement stays with the entry, and the tail after
  // the last statement must hold nothing but whitespace: a comment there would be lost. The body runs
  // from just after its `{` to just before its `}`.
  const last = statements[statements.length - 1];
  const tail = text.slice(last?.end ?? block.end - 1, block.end - 1);
  if (tail.trim() !== '') {
    const where = locate(text, last.end);
    state.refusals.push(
      new Refusal(
        state.label,
        where.line,
        where.column,
        'a comment after the last statement would be lost; move it into the file',
      ),
    );
    return fail();
  }
  const head = text.slice(block.start + 1, statements[0]?.start ?? block.end - 1);
  const headComment = head.includes('//') || head.includes('/*') ? head.trim() : '';

  const ownerOf = assignStatements(statements, layout, state);
  if (state.refusals.length > 0) return fail();

  const analysis = analyze(block);
  const references = classifyReferences(statements, ownerOf, analysis, text, layout, state);
  if (state.refusals.length > 0) return fail();

  // What each module must export for the others to read, and what the entry's boot code reads.
  const exports = new Map();
  const ownerLabel = (owner) => (owner === ENTRY ? 'the entry' : `module ${pathOf(state, owner)}`);
  const demand = (from, to, name) => {
    if (!references.exportable.get(name)) {
      const where = locate(text, statements[references.declaredBy.get(name)].node.start);
      state.refusals.push(
        new Refusal(
          state.label,
          where.line,
          where.column,
          `\`${name}\` is declared inside a \`for\` head, so no \`export\` can mark it, and ${ownerLabel(from)} needs it`,
        ),
      );
      return;
    }
    if (!exports.has(to)) exports.set(to, new Set());
    exports.get(to).add(name);
  };
  for (const [writer, targets] of references.needs) {
    for (const [target, names] of targets) for (const name of names) demand(writer, target, name);
  }
  for (const [target, names] of references.boot) for (const name of names) demand(ENTRY, target, name);
  if (state.refusals.length > 0) return fail();

  // Export collisions, and a module that exports nothing: it could never be imported, so it never runs.
  const exportedBy = new Map();
  for (const [target, names] of exports) {
    for (const name of names) {
      const holder = exportedBy.get(name);
      if (holder === undefined) exportedBy.set(name, target);
      else if (holder !== target) {
        state.refusals.push(
          new Refusal(
            state.label,
            1,
            1,
            `\`${name}\` would be exported by ${ownerLabel(holder)} and by ${ownerLabel(target)}`,
          ),
        );
      }
    }
  }
  for (const [index, module] of layout.modules.entries()) {
    const names = exports.get(index);
    if (names && names.size > 0) continue;
    state.refusals.push(new Refusal(state.label, 1, 1, `${module.path} exports nothing; merge it into a neighbour`));
  }
  for (const [writer, targets] of references.needs) {
    for (const names of targets.values()) {
      for (const name of names) {
        if (
          !statements.some((statement) => ownerOf[statement.index] === writer && statement.declarations.includes(name))
        )
          continue;
        state.refusals.push(
          new Refusal(state.label, 1, 1, `module ${pathOf(state, writer)} imports \`${name}\` and declares it itself`),
        );
      }
    }
  }
  if (state.refusals.length > 0) return fail();

  // The statement text: each statement, the comments between it and the statement before, and one level
  // of the IIFE body's indentation removed from both.
  const indent = detectIndent(statements, text);
  const slices = new Map();
  for (const [position, statement] of statements.entries()) {
    const gap = position === 0 ? '' : statements[position - 1].end;
    const own = (from, to) => sliceStatement(text, from, to, templateRanges(statement.node, []), indent);
    slices.set(statement.index, {
      gap: gap === '' ? '' : own(gap, statement.start),
      own: own(statement.start, statement.end),
    });
  }

  const solved = solveOrder(layout.modules.length, references.needs, layout);
  if (solved.refusal) {
    // The refusal points at the statement that declares the binding the forward edge reads.
    const declaration = references.declaredBy.get(solved.refusal.binding);
    const where = declaration === undefined ? { line: 1, column: 1 } : locate(text, statements[declaration].node.start);
    state.refusals.push(new Refusal(state.label, where.line, where.column, solved.refusal.message));
    return fail();
  }

  const emitted = emitFiles(state, {
    layout,
    statements,
    ownerOf,
    slices,
    solved,
    exports,
    references,
    headComment,
  });

  // The line limit (NFR-007), counted on the text this script emits.
  for (const module of emitted.report.modules) {
    if (module.data || module.lines <= MAX_MODULE_LINES) continue;
    state.refusals.push(
      new Refusal(
        state.label,
        1,
        1,
        `${module.path} is ${module.lines} lines, over the ${MAX_MODULE_LINES}-line limit (NFR-007); mark it ` +
          '"data": true or split it further',
      ),
    );
  }
  if (state.refusals.length > 0) return fail();

  const simulated = simulateOrder(emitted.files, layout.entry, emitted.byFile);
  const divergence = firstDivergence(expectedOrder(statements, ownerOf, layout), simulated, statements);
  if (divergence) {
    state.refusals.push(new Refusal(state.label, 1, 1, divergence));
    return fail();
  }

  return { files: emitted.files, report: { ...emitted.report, order: simulated.order }, refusals: [] };
}

// ---------------------------------------------------------------------------------------------
// The CLI
// ---------------------------------------------------------------------------------------------

function readSource(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch (err) {
    throw new UsageError(`${path} could not be read: ${err.message}\n${USAGE}`);
  }
}

function printListing(statements) {
  process.stdout.write('statements of the single file (index, kind, first characters):\n');
  for (const statement of statements) {
    process.stdout.write(
      `  ${String(statement.index).padStart(4)}  ${statement.kind.padEnd(30)}  ${statement.preview}\n`,
    );
  }
}

function printReport(report) {
  for (const module of report.modules) {
    process.stdout.write(
      `${module.path} — ${module.lines} line(s), ${module.statements} statement(s)${module.data ? ' [data]' : ''}\n`,
    );
    process.stdout.write(`  covers: ${module.covers || '(none)'}\n`);
    process.stdout.write(`  exports: ${module.exports.join(', ') || '(none)'}\n`);
    for (const line of module.imports) process.stdout.write(`  ${line}\n`);
  }
  const { entry } = report;
  process.stdout.write(`${entry.path} — ${entry.lines} line(s), ${entry.statements} boot statement(s)\n`);
  for (const line of entry.imports) process.stdout.write(`  ${line}\n`);
  process.stdout.write(`evaluation order: ${report.order.join(' → ')}\n`);
}

function main(argv) {
  const options = parseArgs(argv, { usage: USAGE, flags: ['dry-run', 'no-format', 'no-verify'], values: ['layout'] });
  if (!options.values.layout) throw new UsageError(`--layout is required\n${USAGE}`);
  let layout;
  try {
    layout = JSON.parse(readSource(resolve(options.values.layout)));
  } catch (err) {
    // `readSource` already carries the usage line; `JSON.parse` does not.
    throw new UsageError(`${options.values.layout} is not readable JSON: ${err.message}`);
  }
  if (typeof layout?.entry !== 'string') throw new UsageError(`the layout must name an entry\n${USAGE}`);

  const text = readSource(resolve(layout.entry));
  const { files, report, refusals } = splitSource(text, layout, { file: layout.entry });
  if (refusals.length > 0) {
    printRefusals(refusals);
    process.stdout.write(`refused: ${refusals.length} finding(s); no file changed\n`);
    return 1;
  }

  if (options.flags['dry-run']) {
    const block = readSingleFile(text, layout.entry);
    printListing(listStatements(block, text, { label: layout.entry, refusals: [] }));
    printReport(report);
    process.stdout.write('dry run: nothing written, nothing formatted, no fidelity check\n');
    return 0;
  }

  // A module path that already holds something is not overwritten: the split writes new files.
  for (const path of files.keys()) {
    if (path === layout.entry || !existsSync(resolve(path))) continue;
    throw new UsageError(`${path} already exists; remove it before splitting\n${USAGE}`);
  }

  const originals = new Map();
  const written = new Map();
  for (const [path, next] of files) {
    const absolute = resolve(path);
    if (path === layout.entry) {
      originals.set(absolute, text);
    } else if (existsSync(absolute)) {
      // Refused above; a module that appears between the check and here is read all the same.
      originals.set(absolute, readSource(absolute));
    }
    if (originals.get(absolute) !== next) written.set(absolute, next);
  }
  if (written.size === 0) {
    process.stdout.write('split: every file already holds the split\n');
    return 0;
  }
  if (!options.flags['no-format']) assertFormatable([...written.keys()]);

  // A module lives in `src/game/<area>/<name>.js`, so its area may not exist yet. The directories are
  // made here, after every refusal: a rolled-back run leaves them empty, and no file behind.
  for (const absolute of written.keys()) mkdirSync(dirname(absolute), { recursive: true });

  const { ok, failures } = commitOrRollBack({
    originals,
    written,
    format: !options.flags['no-format'],
    verify: !options.flags['no-verify'],
  });
  if (!ok) {
    for (const failure of failures) process.stdout.write(`${failure.message}\n`);
    process.stdout.write('rolled back: every file holds the bytes it had before the run\n');
    return 1;
  }

  const exports = report.modules.reduce((total, module) => total + module.exports.length, 0);
  const imports = report.modules.reduce((total, module) => total + module.imports.length, 0);
  process.stdout.write(
    `split into ${report.modules.length} module(s) and the entry: ${exports} export(s), ${imports} module import(s), ` +
      `${report.entry.imports.length} entry import(s), ${report.entry.evaluationOrderImports} of them for evaluation order\n`,
  );
  process.stdout.write(`evaluation order: ${report.order.join(' → ')}\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    const usage = err instanceof UsageError;
    const refusal = err instanceof Refusal;
    if (refusal) printRefusals([err]);
    process.stderr.write(`${usage || refusal ? '' : 'split-modules: '}${err.message}\n`);
    process.exit(usage ? 2 : 1);
  }
}

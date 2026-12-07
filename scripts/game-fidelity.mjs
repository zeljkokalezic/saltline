#!/usr/bin/env node
// The fidelity check: the proof that turning the generated, minified src/game/saltline.js into readable
// modules changed nothing a player can see, hear, do or have saved (C-001, SALT-005). The rules live in
// kitty-specs/readable-game-modules-01M9613X/contracts/fidelity-check.md and the syntax rewrites it allows
// are listed exhaustively in contracts/syntax-rewrites.md; this file follows both to the letter.
//
// NEVER edit tests/fixtures/game-reference.json to make the check pass. The fixture pins the reference by
// hash; the reference itself is re-derived in memory from the capture (research R3), so a drifted hash
// means the generator or the capture moved and the run must stop, not the fixture be rewritten.
//
// Usage (CLI):
//   node scripts/game-fidelity.mjs [--entry <file>] [--json] [--max-findings <n>]
//                                  [--unrenamed [<path-prefix>]] [--unused [<path-prefix>]]
//
// Library:
//   checkGameFidelity({ files?, entry?, reference?, root? }) → { ok, findings, stats, bindingMap, … }
//
// Exit codes: 0 no blocking finding, 1 at least one blocking finding, 2 setup error (FidelitySetupError),
// a parse error or an unknown option.
// Every line and column this module reports is 1-based, the editor convention.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseAst } from 'vite';
import { analyze, deriveGameModule } from './derive-game-module.mjs';
import { DEFAULT_COMMIT, extractParts, readCapture } from './extract-capture.mjs';

const REFERENCE_FIXTURE = new URL('../tests/fixtures/game-reference.json', import.meta.url);
const CONVENTIONAL_NAMES = new URL('../tests/fixtures/conventional-names.json', import.meta.url);
const FIDELITY_GATES = new URL('../tests/fixtures/fidelity-gates.json', import.meta.url);
const KEPT_NAMES_DIR = new URL('../tests/fixtures/kept-names/', import.meta.url);

/** The repository this script ships in: the capture is read from git and game files from disk. */
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_ENTRY = 'src/game/saltline.js';

/** Every fail-closed abort of the setup half. The CLI maps it to exit 2. */
export class FidelitySetupError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FidelitySetupError';
  }
}

// ---------------------------------------------------------------------------------------------
// Positions
// ---------------------------------------------------------------------------------------------

/**
 * The offsets the lines of `source` start at, indexed once per source. Locating an offset by scanning
 * its prefix is O(offset); the normaliser locates thousands of rewrites in one 700 KB file, so the index
 * is cached for the sources a run touches and the lookup becomes a binary search. The cache holds a few
 * entries: a test run passes a handful of whole game files, and each is scanned once.
 */
const lineIndexes = new Map();
const MAX_CACHED_INDEXES = 8;

function lineStarts(source) {
  const cached = lineIndexes.get(source);
  if (cached) return cached;
  const starts = [0];
  for (let index = 0; index < source.length; index++) {
    if (source[index] === '\n') starts.push(index + 1);
  }
  if (lineIndexes.size >= MAX_CACHED_INDEXES) lineIndexes.delete(lineIndexes.keys().next().value);
  lineIndexes.set(source, starts);
  return starts;
}

/** Byte offset → 1-based `{ line, column }`. One helper for every message this mission prints. */
export function locate(source, offset) {
  const starts = lineStarts(source);
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (starts[mid] <= offset) low = mid;
    else high = mid - 1;
  }
  return { line: low + 1, column: offset - starts[low] + 1 };
}

// ---------------------------------------------------------------------------------------------
// The reference
// ---------------------------------------------------------------------------------------------

/** The pinned reference fixture. Read per call so a test that swaps it in is not fooled by a cache. */
function readReferenceFixture() {
  return JSON.parse(readFileSync(REFERENCE_FIXTURE, 'utf8'));
}

/** Deriving the module costs about a second, so a process derives it once per repository root. */
const derived = new Map();

/**
 * The reference, re-derived in memory from the capture and pinned by `tests/fixtures/game-reference.json`.
 * Returns `{ code, program, imports, body }`, where `body` is the IIFE body's statement array.
 */
export function loadReference({ root } = {}) {
  const key = root ? resolve(root) : '';
  const cached = derived.get(key);
  if (cached) return cached;
  const code = deriveGameModule(extractParts(readCapture(DEFAULT_COMMIT, root)).script).code;
  const reference = verifyReference(code, readReferenceFixture());
  derived.set(key, reference);
  return reference;
}

/**
 * Check derived code against the fixture and return its reference shape. The hash and the byte count are
 * the pin; the shape and the statement count say what the comparison starts from.
 */
export function verifyReference(code, fixture) {
  const digest = createHash('sha256').update(code, 'utf8').digest('hex');
  const bytes = Buffer.byteLength(code, 'utf8');
  if (digest !== fixture.sha256 || bytes !== fixture.bytes) {
    throw new FidelitySetupError('reference drifted; the generator or the capture changed');
  }
  const program = parseAst(code);
  const { imports, body } = referenceShape(program, fixture);
  return { code, program, imports, body };
}

/** Two imports and one zero-argument arrow IIFE; the shape research R1 recorded. */
function referenceShape(program, fixture) {
  const statements = program.body;
  const imports = statements.slice(0, statements.length - 1);
  const entry = statements[statements.length - 1];
  const fails = (message) => new FidelitySetupError(`reference shape changed: ${message}`);
  if (imports.length !== 2 || !imports.every((statement) => statement.type === 'ImportDeclaration')) {
    throw fails('expected two import declarations before the entry');
  }
  if (entry?.type !== 'ExpressionStatement') throw fails('expected the entry to be an expression statement');
  const call = entry.expression;
  if (call?.type !== 'CallExpression' || call.arguments.length !== 0) {
    throw fails('expected the entry to call with no arguments');
  }
  if (call.callee?.type !== 'ArrowFunctionExpression' || call.callee.body.type !== 'BlockStatement') {
    throw fails('expected the entry to be an arrow function with a block body');
  }
  if (call.callee.body.body.length !== fixture.statements) {
    throw fails(`expected ${fixture.statements} body statements, found ${call.callee.body.body.length}`);
  }
  return { imports, body: call.callee.body.body };
}

// ---------------------------------------------------------------------------------------------
// The AST normaliser (FR-015)
// ---------------------------------------------------------------------------------------------

function childrenOf(node) {
  const out = [];
  for (const [key, value] of Object.entries(node)) {
    if (Array.isArray(value)) {
      value.forEach((child, index) => {
        if (child && typeof child === 'object' && typeof child.type === 'string') out.push({ child, key, index });
      });
    } else if (value && typeof value === 'object' && typeof value.type === 'string') {
      out.push({ child: value, key, index: -1 });
    }
  }
  return out;
}

function zeroCounts() {
  return { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 };
}

/** The properties of `node` that hold a statement list, normalised whole so an expansion can splice. */
function statementListKeys(node) {
  if (node.type === 'BlockStatement' || node.type === 'StaticBlock') return ['body'];
  return node.type === 'SwitchCase' ? ['consequent'] : [];
}

function isStatementListKey(node, key) {
  return statementListKeys(node).includes(key);
}

/** Sole bodies: a statement standing where a block could stand (`if (…) stmt;`, a loop body). */
const SOLE_BODY_KEYS = new Map([
  ['IfStatement', ['consequent', 'alternate']],
  ['ForStatement', ['body']],
  ['ForInStatement', ['body']],
  ['ForOfStatement', ['body']],
  ['WhileStatement', ['body']],
  ['DoWhileStatement', ['body']],
]);

function isLogicalAnd(expression) {
  return expression.type === 'LogicalExpression' && expression.operator === '&&';
}

function isConditional(expression) {
  return expression.type === 'ConditionalExpression';
}

function isNumberLiteral(node) {
  return node.type === 'Literal' && typeof node.value === 'number';
}

function block(body) {
  return { type: 'BlockStatement', body };
}

function expressionStatement(expression, at) {
  return { type: 'ExpressionStatement', expression, ...position(at) };
}

function ifStatement(test, consequent, alternate, at) {
  return { type: 'IfStatement', test, consequent: block(consequent), alternate, ...position(at) };
}

/** Keep the offsets of the node a rewrite replaced: the result stays locatable in the original source. */
function position(node) {
  return node && node.start !== undefined ? { start: node.start, end: node.end } : {};
}

/**
 * Normalise a freshly parsed AST in place into the canonical form of contracts/syntax-rewrites.md and
 * return how many rewrites of each kind it made. `analysis` is the result of `analyze()` on the same
 * program; it carries the R2 precondition (no binding named `undefined`). `report` turns the run into a
 * scan: every rewrite is also recorded as a finding (see `listedFormsLeft`).
 *
 * Never normalise a cached reference twice: callers parse fresh.
 */
export function normaliseProgram(statements, { analysis, report = null } = {}) {
  if (!analysis) {
    throw new FidelitySetupError('normaliseProgram needs the analysis of the program it normalises');
  }
  requireNoUndefinedBinding(analysis);
  const context = { report, counts: zeroCounts() };
  normaliseStatementList(Array.isArray(statements) ? statements : statements.body, context);
  return context.counts;
}

/** R2 rewrites `void 0` into the identifier `undefined`; that is only sound when nothing binds that name. */
function requireNoUndefinedBinding(analysis) {
  if (analysis.bindings.some((binding) => binding.name === 'undefined')) {
    throw new FidelitySetupError('a binding named undefined exists; R2 normalisation would be unsound — stop and ask');
  }
}

function record(context, kind, node, message) {
  context.counts[kind] += 1;
  if (!context.report) return;
  const { line, column } = locate(context.report.source, node.start);
  context.report.findings.push({ kind: 'listed-form-left', file: context.report.file, line, column, message });
}

/**
 * One statement, normalised, and the statements it expands to: its own content first (R1 and R2 reach
 * every expression, nested statements are normalised in their own lists), then the statement-level
 * rewrite R3, R4 or R5 if the statement is one of the listed input forms.
 */
function expandStatement(statement, context) {
  normaliseStructure(statement, context);
  if (statement.type !== 'ExpressionStatement') return [statement];
  const expression = statement.expression;
  if (expression.type === 'SequenceExpression' || isLogicalAnd(expression) || isConditional(expression)) {
    return expandExpression(expression, context);
  }
  return [statement];
}

/**
 * The contract's S(X): the statement expansion of an expression. A sequence becomes its elements in
 * order, `&&` becomes an `if`, `?:` becomes if/else, anything else becomes `X;`. R1 and R2 are not
 * applied here; the walk that produced the expression already rewrote them inside.
 */
export function statementExpansion(expression) {
  return expandExpression(expression, { report: null, counts: zeroCounts() });
}

function expandExpression(expression, context) {
  if (expression.type === 'SequenceExpression') {
    record(context, 'R3', expression, 'R3-sequence: "," used as a statement');
    return expression.expressions.flatMap((element) => expandExpression(element, context));
  }
  if (isLogicalAnd(expression)) {
    record(context, 'R4', expression, 'R4-and: "&&" used as a statement');
    return [ifStatement(expression.left, expandExpression(expression.right, context), null, expression)];
  }
  if (isConditional(expression)) {
    record(context, 'R5', expression, 'R5-conditional: "?:" used as a statement');
    const alternate = expandExpression(expression.alternate, context);
    // `else if` when the alternate expands to exactly one `if`, braces otherwise (contract R5).
    const alt = alternate.length === 1 && alternate[0].type === 'IfStatement' ? alternate[0] : block(alternate);
    return [ifStatement(expression.test, expandExpression(expression.consequent, context), alt, expression)];
  }
  return [expressionStatement(expression, expression)];
}

function normaliseStatementList(list, context) {
  const out = [];
  for (const statement of list) out.push(...expandStatement(statement, context));
  list.length = 0;
  for (const statement of out) list.push(statement);
}

/**
 * A statement in a sole-body position. Every expansion is wrapped in braces here, R3 included and R4/R5
 * included even when the expansion is a single `if`: `if (x) a && b(); else c();` must become
 * `if (x) { if (a) { b(); } } else c();`, never `if (x) if (a) { b(); } else c();`, whose `else` would
 * bind to the inner `if` (the plan's IC-05 risk). WP03's rewriter emits the same form.
 */
function soleBody(statement, context) {
  if (statement.type === 'BlockStatement') {
    normaliseStatementList(statement.body, context);
    return statement;
  }
  if (statement.type !== 'ExpressionStatement') {
    normaliseStructure(statement, context);
    return statement;
  }
  const expanded = expandStatement(statement, context);
  if (expanded.length === 1 && expanded[0] === statement) return statement;
  return block(expanded);
}

/** A labelled body. The contract leaves a sequence there as it is; R4 and R5 apply as in any sole-body
 * position, so they are block-wrapped for the same dangling-`else` reason. */
function labelBody(statement, context) {
  if (statement.type === 'BlockStatement') {
    normaliseStatementList(statement.body, context);
    return statement;
  }
  if (statement.type !== 'ExpressionStatement') {
    normaliseStructure(statement, context);
    return statement;
  }
  const expression = statement.expression;
  if (isLogicalAnd(expression) || isConditional(expression)) return block(expandStatement(statement, context));
  normaliseStructure(statement, context);
  return statement;
}

/** Normalise every descendant of `node`, replacing expression slots in place.
 * Statement lists go first and whole: an expansion splices into the list, which the slot-by-slot walk
 * below cannot do. Those slots are then skipped, so no statement is normalised twice. */
function normaliseStructure(node, context) {
  for (const key of statementListKeys(node)) normaliseStatementList(node[key], context);
  for (const { child, key, index } of childrenOf(node)) {
    if (isStatementListKey(node, key)) continue;
    const replacement = normaliseSlot(child, node, key, context);
    if (replacement === child) continue;
    if (index >= 0) node[key][index] = replacement;
    else node[key] = replacement;
  }
}

/** Normalise one child of `node`, given the property it sits in; return what takes its place. */
function normaliseSlot(child, node, key, context) {
  if (typeof child.type !== 'string') return child;
  if (SOLE_BODY_KEYS.get(node.type)?.includes(key)) return soleBody(child, context);
  if (node.type === 'LabeledStatement' && key === 'body') return labelBody(child, context);
  // A shorthand property `{ k }`, and the destructuring `{ k = d }`, read as `{ k: k }` and `{ k: k = d }`.
  // The value is already its own node; only the flag makes the two sides read the same. Counted nowhere.
  if (child.type === 'Property' && child.shorthand) child.shorthand = false;
  normaliseStructure(child, context);
  return rewriteUnary(child, context) ?? child;
}

/** R1 and R2: a negated numeric literal is a boolean, `void 0` is `undefined`. Nothing wider. */
function rewriteUnary(node, context) {
  if (node.type !== 'UnaryExpression') return null;
  if (node.operator === '!' && isNumberLiteral(node.argument)) {
    if (node.argument.value !== 0 && node.argument.value !== 1) return null;
    const value = node.argument.value === 0;
    record(context, 'R1', node, `R1-bool: "!${node.argument.value}" rewrites to "${value}"`);
    return { type: 'Literal', value, ...position(node) };
  }
  if (node.operator === 'void' && isNumberLiteral(node.argument) && node.argument.value === 0) {
    record(context, 'R2', node, 'R2-undefined: "void 0" rewrites to "undefined"');
    return { type: 'Identifier', name: 'undefined', ...position(node) };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// The listed-forms scan (US1 scenario 5)
// ---------------------------------------------------------------------------------------------

/**
 * Every listed form (FR-015) left in `files`, a `Map` of path → source text. The scan runs the same
 * normaliser with a recorder attached, so its predicates and its position rules are the normaliser's by
 * construction: a labelled sequence is left alone and is not reported, a sequence in a sole body is
 * reported because it is rewritten.
 */
export function listedFormsLeft(files) {
  const findings = [];
  for (const [file, source] of files) {
    const program = parseAst(source);
    normaliseProgram(program.body, { analysis: analyze(program), report: { file, source, findings } });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// The check (FR-006): link the game source, normalise both sides, compare
// ---------------------------------------------------------------------------------------------

const THREE_SPECIFIER = 'three';
const MERGE_SPECIFIER = 'three/addons/utils/BufferGeometryUtils.js';
const EXTERNAL_THREE = 'THREE';
const EXTERNAL_MERGE = 'mergeGeometries';
/** The two bare specifiers contracts/game-source.md allows, and the one name each of them may bind. */
const EXTERNAL_IMPORTS = new Map([
  [THREE_SPECIFIER, { namespace: EXTERNAL_THREE }],
  [MERGE_SPECIFIER, { named: EXTERNAL_MERGE }],
]);
/** The label every reference-side node carries as its `file`. Findings are always located on the source. */
const REFERENCE_LABEL = 'reference';
const MAX_FINDINGS = 50;

/** The kinds the name report uses. Everything else is blocking, always (contracts/fidelity-check.md). */
const NAME_KINDS = new Set(['unrenamed', 'kept-conventional']);

/** Fields whose difference is a `declaration-kind` finding; every other primitive field is `node-type`. */
const DECLARATION_FIELDS = new Set([
  'kind',
  'async',
  'generator',
  'static',
  'computed',
  'optional',
  'prefix',
  'delegate',
  'await',
]);

/** Positions the parser records, and comment attachments: never compared (contracts/fidelity-check.md). */
const IGNORED_FIELDS = new Set([
  'start',
  'end',
  'range',
  'loc',
  'raw',
  'comments',
  'leadingComments',
  'trailingComments',
  'innerComments',
]);

/** Nodes whose `key` is a property name, compared by name and never as a binding. */
const KEYED_TYPES = new Set(['Property', 'MethodDefinition', 'PropertyDefinition']);
const LABELLED_TYPES = new Set(['LabeledStatement', 'BreakStatement', 'ContinueStatement']);
/** Function-like nodes: the name report files a binding under the innermost of these. */
const FUNCTION_LIKE = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'ClassDeclaration',
  'ClassExpression',
  'MethodDefinition',
  'PropertyDefinition',
]);

function isNode(value) {
  return Boolean(value) && typeof value === 'object' && typeof value.type === 'string';
}

/** Parse one file as an ES module; a syntax error becomes a setup error with the file named. */
function parseModule(file, source) {
  try {
    return parseAst(source);
  } catch (err) {
    throw new FidelitySetupError(`${file} does not parse as an ES module: ${err.message}`);
  }
}

/** A per-file locator: `locate` against one source, with the line index already warm. */
function makeLocator(source) {
  lineStarts(source);
  return (offset) => locate(source, offset);
}

/** Every name a binding pattern introduces, as `[identifier node, name]` pairs, in source order. */
function patternIdentifiers(pattern) {
  const out = [];
  const visit = (node) => {
    if (!node) return;
    if (node.type === 'Identifier') {
      out.push(node);
      return;
    }
    if (node.type === 'ObjectPattern') {
      for (const prop of node.properties) visit(prop.type === 'RestElement' ? prop.argument : prop.value);
      return;
    }
    if (node.type === 'ArrayPattern') {
      for (const element of node.elements) visit(element);
      return;
    }
    if (node.type === 'AssignmentPattern') visit(node.left);
    else if (node.type === 'RestElement') visit(node.argument);
  };
  visit(pattern);
  return out;
}

/** Map from every node to the node that contains it. Iterative: the minified capture nests hundreds deep. */
function buildParents(root) {
  const parents = new Map();
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (Array.isArray(value)) {
        for (const child of value) {
          if (isNode(child)) {
            parents.set(child, node);
            stack.push(child);
          }
        }
      } else if (isNode(value)) {
        parents.set(value, node);
        stack.push(value);
      }
    }
  }
  return parents;
}

// ---------------------------------------------------------------------------------------------
// Modules: reading, parsing, analysing, normalising
// ---------------------------------------------------------------------------------------------

function readSourceFile(file, { files, root }) {
  if (files?.has(file)) return files.get(file);
  try {
    return readFileSync(join(root, file), 'utf8');
  } catch (err) {
    // A game file the check cannot read is a setup failure, not a fidelity finding: exit 2.
    throw new FidelitySetupError(`${file} could not be read: ${err.message}`);
  }
}

function fileExists(file, { files, root }) {
  if (files?.has(file)) return true;
  return existsSync(join(root, file));
}

/** Resolve a relative import specifier against the importing module. Import specifiers are POSIX paths. */
function resolveSpecifier(from, specifier) {
  return posix.normalize(posix.join(posix.dirname(from), specifier));
}

/**
 * Parse, analyse and normalise one file. The analysis runs before the normaliser: it carries the
 * declaring identifiers and references the comparison locates nodes with, and those are the nodes the
 * normaliser keeps. Returns the module record the linker assembles.
 */
function openModule(file, source, host) {
  const module = {
    file,
    source,
    host,
    locator: makeLocator(source),
    findings: [],
    topLevelBindings: new Map(),
    exported: new Set(),
    importTargets: new Map(),
    externalNames: new Set(),
  };
  module.analysis = analyze(host);
  module.counts = normaliseProgram(host.body, {
    analysis: module.analysis,
    report: { file, source, findings: module.findings },
  });
  return module;
}

/**
 * The two allowed `three` imports of a program, checked and turned into external names. A module graph
 * (`allowRelative`) has relative imports of its own, which `checkModuleImports` checks; a shape-A entry
 * is a single module until the split, so a relative import there is a form the contract does not list.
 */
function checkThreeImports(statements, module, { allowRelative = false } = {}) {
  for (const statement of statements) {
    if (statement.type !== 'ImportDeclaration') continue;
    const specifier = statement.source.value;
    if (specifier.startsWith('./') || specifier.startsWith('../')) {
      if (!allowRelative) {
        moduleForm(module, statement, `relative import "${specifier}" is not allowed in a single-module entry`);
      }
      continue;
    }
    const allowed = EXTERNAL_IMPORTS.get(specifier);
    if (!allowed) {
      moduleForm(module, statement, `bare specifier "${specifier}" is not one of the two allowed`);
      continue;
    }
    if (allowed.namespace) {
      const only =
        statement.specifiers.length === 1 &&
        statement.specifiers[0].type === 'ImportNamespaceSpecifier' &&
        statement.specifiers[0].local.name === EXTERNAL_THREE;
      if (!only) moduleForm(module, statement, `expected "import * as ${EXTERNAL_THREE} from '${THREE_SPECIFIER}'"`);
      else module.externalNames.add(EXTERNAL_THREE);
      continue;
    }
    const only =
      statement.specifiers.length === 1 &&
      statement.specifiers[0].type === 'ImportSpecifier' &&
      statement.specifiers[0].imported.name === EXTERNAL_MERGE &&
      statement.specifiers[0].local.name === EXTERNAL_MERGE &&
      !statement.specifiers[0].imported.computed;
    if (!only) {
      moduleForm(module, statement, `expected "import { ${EXTERNAL_MERGE} } from '${MERGE_SPECIFIER}'"`);
      continue;
    }
    module.externalNames.add(EXTERNAL_MERGE);
  }
}

function moduleForm(module, node, message) {
  const { line, column } = module.locator(node.start);
  module.findings.push({ kind: 'module-form', file: module.file, line, column, message });
}

/**
 * The entry's shape. Shape A (until the split in WP08) is the generated module: the two allowed `three`
 * imports plus one zero-argument arrow IIFE and nothing else, whose body is the linked program. Anything
 * else is shape B: an ES module graph, linked depth first like the engine evaluates it (research R4).
 */
function iifeEntry(program) {
  const statements = program.body;
  if (statements.length === 0) return null;
  const last = statements[statements.length - 1];
  if (last.type !== 'ExpressionStatement') return null;
  const call = last.expression;
  if (call.type !== 'CallExpression' || call.arguments.length !== 0) return null;
  const callee = call.callee;
  if (callee.type !== 'ArrowFunctionExpression' || callee.body.type !== 'BlockStatement') return null;
  if (!statements.slice(0, -1).every((statement) => statement.type === 'ImportDeclaration')) return null;
  return { block: callee.body, imports: statements.slice(0, -1) };
}

/**
 * Read the entry and return `{ entryModule, modules, linked, findings }`, or `null` when the entry is not
 * IIFE-shaped and must be linked as a module graph instead.
 */
function linkEntryIife(entry, { files, root }) {
  const source = readSourceFile(entry, { files, root });
  const program = parseModule(entry, source);
  const iife = iifeEntry(program);
  if (!iife) return null;
  const module = openModule(entry, source, iife.block);
  checkThreeImports(iife.imports, module);
  return { module, modules: [module], linked: linkedStatements(module) };
}

/** The names a top-level statement declares, and whether it exports them. */
function collectTopLevel(module, statement) {
  const bind = (node) => {
    const binding = module.analysis.top.lexical.get(node.name) ?? module.analysis.top.vars.get(node.name) ?? null;
    if (binding) module.topLevelBindings.set(node, binding);
  };
  if (statement.type === 'VariableDeclaration') {
    for (const declarator of statement.declarations) {
      for (const identifier of patternIdentifiers(declarator.id)) bind(identifier);
    }
    return;
  }
  if (statement.type === 'FunctionDeclaration' || statement.type === 'ClassDeclaration') {
    if (statement.id) bind(statement.id);
  }
}

/** Every name a statement exports: the declared names of `export <declaration>`, or nothing for a list. */
function exportedNamesOf(statement) {
  if (statement.type !== 'ExportNamedDeclaration' || !statement.declaration) return [];
  const declaration = statement.declaration;
  if (declaration.type === 'VariableDeclaration') {
    return declaration.declarations.flatMap((declarator) => patternIdentifiers(declarator.id).map((n) => n.name));
  }
  if ((declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration') && declaration.id) {
    return [declaration.id.name];
  }
  return [];
}

/**
 * The statements a module contributes to the linked program, in order: imports dropped, `export`
 * unwrapped to the declaration it declares (the declaration keeps its own positions), every other form
 * reported as `module-form`. A disallowed form still contributes its declaration, so the comparison goes
 * on and reports the whole difference, not just the first form.
 */
function linkedStatements(module) {
  const out = [];
  const body = module.host.body;
  for (const statement of body) {
    if (statement.type === 'ImportDeclaration') continue;
    if (statement.type === 'ExportNamedDeclaration') {
      for (const name of exportedNamesOf(statement)) module.exported.add(name);
      if (statement.declaration) {
        out.push({ file: module.file, node: statement.declaration, module });
        collectTopLevel(module, statement.declaration);
      } else {
        moduleForm(module, statement, 'export { … } lists are not allowed; export the declaration itself');
      }
      continue;
    }
    if (statement.type === 'ExportDefaultDeclaration') {
      moduleForm(module, statement, 'default exports are not allowed');
      if (statement.declaration) out.push({ file: module.file, node: statement.declaration, module });
      continue;
    }
    if (statement.type === 'ExportAllDeclaration') {
      moduleForm(module, statement, `re-export "export * from '${statement.source.value}'" is not allowed`);
      continue;
    }
    collectTopLevel(module, statement);
    out.push({ file: module.file, node: statement, module });
  }
  return out;
}

/** Check every import of a shape-B module for the forms contracts/game-source.md allows. */
function checkModuleImports(module, { files, root }) {
  for (const statement of module.host.body) {
    if (statement.type !== 'ImportDeclaration') continue;
    if (statement.with?.length || statement.attributes?.length) {
      moduleForm(module, statement, 'import attributes are not allowed');
    }
    const specifier = statement.source.value;
    if (EXTERNAL_IMPORTS.has(specifier)) continue;
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
      moduleForm(module, statement, `bare specifier "${specifier}" is not one of the two allowed`);
      continue;
    }
    if (!specifier.endsWith('.js')) {
      moduleForm(module, statement, `relative import "${specifier}" does not end in .js`);
      continue;
    }
    const target = resolveSpecifier(module.file, specifier);
    if (!fileExists(target, { files, root })) {
      moduleForm(module, statement, `relative import "${specifier}" does not resolve to a file`);
      continue;
    }
    for (const prop of statement.specifiers) {
      if (prop.type !== 'ImportSpecifier') {
        moduleForm(module, statement, `import "${specifier}": only named imports are allowed`);
        continue;
      }
      if (prop.imported.computed || prop.imported.name !== prop.local.name) {
        moduleForm(module, statement, `import "${specifier}": "${prop.local.name}" must equal its exported name`);
      }
    }
  }
}

/** `import()` expressions anywhere in a module: not an allowed form (contracts/game-source.md). */
function checkDynamicImport(module, node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(checkDynamicImport.bind(null, module));
  if (typeof node.type !== 'string') return false;
  if (node.type === 'ImportExpression') {
    moduleForm(module, node, 'dynamic import() is not allowed');
    return true;
  }
  for (const key of Object.keys(node)) {
    const value = node[key];
    if (value && typeof value === 'object' && checkDynamicImport(module, value)) return true;
  }
  return false;
}

/**
 * Link a shape-B entry: depth first from the entry, each module once, a module in progress skipped (the
 * engine's cycle semantics). Returns the modules in linked order and the linked statements.
 */
function linkModuleGraph(entry, { files, root }) {
  const modules = [];
  const byFile = new Map();
  const linked = [];
  const emitted = new Set();
  const inProgress = new Set();

  const visit = (file) => {
    if (emitted.has(file) || inProgress.has(file)) return;
    if (!fileExists(file, { files, root })) {
      // Only reachable for a bad entry; the caller reports a missing entry itself.
      throw new FidelitySetupError(`${file} does not exist`);
    }
    inProgress.add(file);
    const source = readSourceFile(file, { files, root });
    const program = parseModule(file, source);
    const module = openModule(file, source, program);
    checkThreeImports(program.body, module, { allowRelative: true });
    checkModuleImports(module, { files, root });
    checkDynamicImport(module, program);
    for (const statement of program.body) {
      if (statement.type !== 'ImportDeclaration') continue;
      const specifier = statement.source.value;
      if (specifier.startsWith('./') || specifier.startsWith('../')) {
        visit(resolveSpecifier(file, specifier));
      }
    }
    inProgress.delete(file);
    emitted.add(file);
    modules.push(module);
    byFile.set(file, module);
    linked.push(...linkedStatements(module));
  };

  visit(entry);
  // Import targets are resolved once the whole graph is linked, not while the walk is still open: an
  // import of a module that is still in progress — a cycle, which the engine evaluates fine — denotes a
  // binding of that module all the same, and resolving early would read it as the free name it is not.
  for (const module of modules) resolveImportTargets(module, byFile);
  return { modules, byFile, linked };
}

/**
 * Point every import binding of `module` at what it denotes: one external identity per `three` name, and
 * the exporting module's top-level binding for a relative import. An import the exporting module does not
 * export is a `module-form` finding (it would be `undefined` at run time, and nothing to compare).
 */
function resolveImportTargets(module, byFile) {
  for (const statement of module.host.body) {
    if (statement.type !== 'ImportDeclaration') continue;
    const specifier = statement.source.value;
    for (const prop of statement.specifiers) {
      const binding = module.analysis.top.lexical.get(prop.local.name) ?? null;
      if (!binding) continue;
      if (EXTERNAL_IMPORTS.has(specifier)) {
        module.importTargets.set(binding, { kind: 'external', name: prop.local.name });
        continue;
      }
      if (!specifier.startsWith('./') && !specifier.startsWith('../')) continue;
      const target = byFile.get(resolveSpecifier(module.file, specifier));
      if (!target) {
        module.importTargets.set(binding, { kind: 'missing', name: prop.local.name });
        continue;
      }
      const exported =
        target.analysis.top.lexical.get(prop.local.name) ?? target.analysis.top.vars.get(prop.local.name) ?? null;
      if (!exported || !target.exported.has(prop.local.name)) {
        moduleForm(module, statement, `imports ${prop.local.name}, which ${specifier} does not export`);
        module.importTargets.set(binding, { kind: 'missing', name: prop.local.name });
        continue;
      }
      module.importTargets.set(binding, { kind: 'binding', binding: exported, module: target });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Identities: which binding an identifier occurrence denotes
// ---------------------------------------------------------------------------------------------

/**
 * Identity of one identifier occurrence, on one side:
 * `{ kind: 'binding', binding, module }`, `{ kind: 'external', name }` for the two `three` imports, or
 * `{ kind: 'free', name }` for anything else (`window`, `Math`, …).
 *
 * A top-level `function` declaration is bound three times by the scope analyser — hoisted into `vars`,
 * pre-declared into `lexical`, and again as the function's own name inside its body. References resolve
 * through `lexical`, so a declaration site is pinned to that same binding here, or the function's name
 * would map to two bindings and the name report would count it twice.
 */
function identityOf(module, node) {
  const entry = module.identities.get(node);
  if (!entry) return { kind: 'free', name: node.name };
  let binding = entry.decl ? entry.binding : entry.ref.binding;
  if (entry.decl) {
    const topLevel = module.topLevelBindings.get(node);
    if (topLevel) binding = topLevel;
  }
  if (!binding) {
    // In the reference and in shape A the two `three` imports are free inside the IIFE body.
    if (module.externalNames.has(node.name)) return { kind: 'external', name: node.name };
    return { kind: 'free', name: node.name };
  }
  const target = module.importTargets.get(binding);
  if (target) {
    if (target.kind === 'binding') return target;
    // An import the exporting module does not export has already been reported as `module-form`; for the
    // comparison it denotes nothing, so it reads as the free name it would be at run time.
    return { kind: target.kind === 'external' ? 'external' : 'free', name: target.name };
  }
  return { kind: 'binding', binding, module };
}

/** Build the per-module identity index: every declaring identifier and every reference occurrence. */
function indexIdentities(module) {
  const identities = new Map();
  for (const reference of module.analysis.references) identities.set(reference.node, { ref: reference });
  for (const [node, binding] of module.analysis.declarations) {
    const existing = identities.get(node);
    if (existing) existing.binding = binding;
    else identities.set(node, { decl: node, binding });
  }
  module.identities = identities;
}

/** Map from a binding to the identifier that declares it, so a finding can name a binding's site. */
function indexDeclarations(module) {
  const declNode = new Map();
  for (const [node, binding] of module.analysis.declarations) {
    if (!declNode.has(binding)) declNode.set(binding, node);
  }
  for (const [node, binding] of module.topLevelBindings) {
    declNode.set(binding, node);
  }
  module.declNode = declNode;
}

// ---------------------------------------------------------------------------------------------
// The reference side
// ---------------------------------------------------------------------------------------------

/**
 * The reference, normalised and indexed. The memoised reference AST is never touched: this parses a fresh
 * copy, because normalising rewrites the tree in place. `reference` is the test seam (T012): a synthetic
 * `{ code }` in the generated module's shape stands in for the pinned reference in the multi-module
 * tests. The CLI never takes it.
 */
const referenceSides = new Map();

export function referenceSide(reference) {
  const code = typeof reference === 'string' ? reference : reference.code;
  const cached = referenceSides.get(code);
  if (cached) return cached;
  const program = parseAst(code);
  const iife = iifeEntry(program);
  if (!iife) {
    throw new FidelitySetupError('reference shape changed: expected two imports and one zero-argument arrow IIFE');
  }
  const module = openModule(REFERENCE_LABEL, code, iife.block);
  checkThreeImports(iife.imports, module);
  for (const statement of iife.block.body) collectTopLevel(module, statement);
  indexIdentities(module);
  indexDeclarations(module);
  const side = {
    module,
    code,
    linked: iife.block.body.map((node) => ({ file: REFERENCE_LABEL, node, module })),
    statementRanges: iife.block.body.map((statement) => [statement.start, statement.end]),
  };
  referenceSides.set(code, side);
  return side;
}

/** Build the real reference side: re-derived, hash-pinned, then normalised like any other side. */
function realReferenceSide(root) {
  const reference = loadReference({ root });
  return referenceSide(reference.code);
}

/** The index of the reference statement that declares a binding, or -1. Used for `ref-stmt N`. */
function referenceStatementIndex(side, binding) {
  const node = side.module.declNode.get(binding);
  if (!node) return -1;
  const ranges = side.statementRanges;
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const [start, end] = ranges[mid];
    if (node.start < start) high = mid - 1;
    else if (node.start > end) low = mid + 1;
    else return mid;
  }
  return -1;
}

// ---------------------------------------------------------------------------------------------
// The fingerprint: an alpha-normalised serialisation, for pairing functions and aligning statements
// ---------------------------------------------------------------------------------------------

function keyText(node) {
  if (!node) return 'null';
  if (node.type === 'Identifier' || node.type === 'PrivateIdentifier') return node.name;
  if (node.type === 'Literal') return literalText(node);
  return node.type;
}

function literalText(node) {
  // A regex literal: oxc puts the pattern and the flags in `regex`, and `value` is null.
  if (node.regex) return `regexp/${node.regex.pattern}/${node.regex.flags}`;
  if (typeof node.bigint === 'string') return `bigint:${node.bigint}`;
  if (typeof node.value === 'number') return `num:${Object.is(node.value, -0) ? '-0' : node.value}`;
  if (typeof node.value === 'bigint') return `bigint:${node.value}`;
  if (node.value === null) return 'null';
  return `${typeof node.value}:${String(node.value)}`;
}

/** The `key`/`property` slot of a node that holds a property name rather than an expression. */
function isKeySlot(node, key) {
  if (node.computed) return false;
  if (KEYED_TYPES.has(node.type)) return key === 'key';
  if (node.type === 'MemberExpression') return key === 'property';
  return false;
}

/**
 * Serialise a node with every binding name replaced: a top-level reference is one placeholder, a name
 * bound inside the node is its index in order of first appearance, an external or free name is its name.
 * Two functions that differ only in names serialise identically, which is what makes them pairable.
 */
function serialiseNode(node, frame) {
  if (node == null) return 'null';
  if (Array.isArray(node)) return `[${node.map((child) => serialiseNode(child, frame)).join(',')}]`;
  if (!isNode(node)) return JSON.stringify(node) ?? 'null';
  if (node.type === 'Identifier') return serialiseIdentity(node, frame);
  const parts = [node.type];
  for (const [key, value] of Object.entries(node)) {
    if (IGNORED_FIELDS.has(key) || key.startsWith('_') || key === 'shorthand') continue;
    parts.push(`${key}:${serialiseValue(node, key, value, frame)}`);
  }
  return parts.join(' ');
}

function serialiseValue(node, key, value, frame) {
  if (node.type === 'Literal' && key === 'value') return `v${literalText(node)}`;
  if (node.type === 'Literal' && (key === 'bigint' || key === 'regex' || key === 'regexp')) return '';
  if (node.type === 'TemplateElement' && key === 'value') return `v${value.raw}`;
  if (isKeySlot(node, key)) return `#${keyText(value)}`;
  if (Array.isArray(value)) return `[${value.map((child) => serialiseNode(child, frame)).join(',')}]`;
  if (isNode(value)) return serialiseNode(value, frame);
  return JSON.stringify(value);
}

function serialiseIdentity(node, frame) {
  const identity = identityOf(frame.module, node);
  if (identity.kind === 'binding') {
    if (identity.binding.topLevel) return 'T';
    if (!frame.ids.has(identity.binding)) frame.ids.set(identity.binding, frame.ids.size);
    return `#${frame.ids.get(identity.binding)}`;
  }
  if (identity.kind === 'external') return `X:${identity.name}`;
  return `F:${identity.name}`;
}

/** The fingerprint of a node: a hash of its alpha-normalised serialisation. */
function fingerprintOf(module, node) {
  return createHash('sha256')
    .update(serialiseNode(node, { module, ids: new Map() }))
    .digest('hex');
}

// ---------------------------------------------------------------------------------------------
// The comparison
// ---------------------------------------------------------------------------------------------

function describeIdentity(identity) {
  if (identity.kind === 'binding') return `binding \`${identity.binding.name}\``;
  if (identity.kind === 'external') return `external \`${identity.name}\``;
  if (identity.kind === 'free') return `free \`${identity.name}\``;
  return 'unknown';
}

function report(ctx, kind, node, file, { expected, actual, message, reference = null, extra = {} }) {
  const locate = ctx.locators.get(file);
  const located = node && locate ? locate(node.start) : { line: 1, column: 1 };
  ctx.findings.push({
    kind,
    file,
    line: located.line,
    column: located.column,
    referenceOffset: (reference ?? ctx.referenceNode)?.start ?? null,
    expected,
    actual,
    message,
    ...extra,
  });
}

/** Compare two property names, in a key slot or as a private name. */
function compareKeys(ctx, a, b, file) {
  if (keyText(a) === keyText(b)) return;
  report(ctx, 'property-key', b, file, {
    reference: a,
    expected: keyText(a),
    actual: keyText(b),
    message: `property name is "${keyText(a)}" in the reference, "${keyText(b)}" in the source`,
  });
}

function compareLiteral(ctx, a, b, file) {
  if (literalText(a) === literalText(b)) return;
  report(ctx, 'literal', b, file, {
    reference: a,
    expected: literalText(a),
    actual: literalText(b),
    message: `literal is ${literalText(a)} in the reference, ${literalText(b)} in the source`,
  });
}

function compareIdentity(ctx, refId, srcId, file) {
  const left = identityOf(ctx.referenceSide.module, refId);
  const right = identityOf(ctx.modules.get(file), srcId);
  if (left.kind === 'binding' && right.kind === 'binding') {
    pairBindings(ctx, left.binding, right.binding, srcId, file);
    return;
  }
  // Two free names, or two imports of the same `three` name: the names must be equal.
  if ((left.kind === 'free' || left.kind === 'external') && left.kind === right.kind && left.name === right.name) {
    return;
  }
  if (left.kind === 'free' && right.kind === 'free') {
    report(ctx, 'free-name', srcId, file, {
      reference: refId,
      expected: left.name,
      actual: right.name,
      message: `the reference reads the global "${left.name}" where the source reads "${right.name}"`,
    });
    return;
  }
  report(ctx, 'binding-map', srcId, file, {
    reference: refId,
    expected: describeIdentity(left),
    actual: describeIdentity(right),
    message: `the reference reads ${describeIdentity(left)} where the source reads ${describeIdentity(right)}`,
  });
}

/** Extend the one-to-one map reference binding ↔ source binding, or report the conflict. */
function pairBindings(ctx, refBinding, srcBinding, srcNode, file) {
  const located = ctx.locators.get(file)(srcNode.start);
  const known = ctx.pairs.get(refBinding);
  if (known) {
    if (known.src === srcBinding) return;
    report(ctx, 'binding-map', srcNode, file, {
      expected: `binding \`${known.src.name}\``,
      actual: `binding \`${srcBinding.name}\``,
      message:
        `reference binding \`${refBinding.name}\` is already mapped to source binding \`${known.src.name}\` ` +
        `at ${known.at.file}:${known.at.line}:${known.at.column}; the source now also reads ` +
        `\`${srcBinding.name}\` here`,
    });
    return;
  }
  const back = ctx.back.get(srcBinding);
  if (back && back !== refBinding) {
    const first = ctx.pairs.get(back);
    report(ctx, 'binding-map', srcNode, file, {
      expected: `reference binding \`${back.name}\``,
      actual: `reference binding \`${refBinding.name}\``,
      message:
        `source binding \`${srcBinding.name}\` is already mapped to reference binding \`${back.name}\` at ` +
        `${first.at.file}:${first.at.line}:${first.at.column}; the source now reads it where the reference ` +
        `reads \`${refBinding.name}\``,
    });
    return;
  }
  ctx.pairs.set(refBinding, { src: srcBinding, at: { file, ...located } });
  ctx.back.set(srcBinding, refBinding);
}

function compareArray(ctx, a, b, file, anchor) {
  const length = Math.min(a.length, b.length);
  if (a.length !== b.length) {
    if (a.length > b.length) {
      report(ctx, 'missing', anchor ?? b[length - 1] ?? null, file, {
        reference: a[b.length],
        expected: `${a.length} elements`,
        actual: `${b.length} elements`,
        message: `the reference has ${a.length - b.length} more element(s) here than the source`,
      });
    } else {
      report(ctx, 'extra', b[a.length], file, {
        expected: `${a.length} elements`,
        actual: `${b.length} elements`,
        message: `the source has ${b.length - a.length} more element(s) here than the reference`,
      });
    }
  }
  for (let index = 0; index < length; index++) compareNode(ctx, a[index], b[index], file, anchor);
}

/**
 * The keys the walk handles itself, per node type. Everything else goes through the generic pass, which
 * compares nodes, arrays and primitives; a handled key must never be compared twice.
 */
function isHandledKey(node, key) {
  if (isKeySlot(node, key)) return true;
  if (node.type === 'MemberExpression') return key === 'property' || key === 'object';
  if (KEYED_TYPES.has(node.type)) return key === 'key';
  if (LABELLED_TYPES.has(node.type)) return key === 'label';
  if (node.type === 'MetaProperty') return key === 'meta' || key === 'property';
  if (node.type === 'Literal') return key === 'value' || key === 'regex' || key === 'regexp' || key === 'bigint';
  if (node.type === 'TemplateElement') return key === 'value';
  return false;
}

/**
 * Compare one primitive field: `operator`, `declaration-kind` for the listed ones, else `node-type`.
 * `a` and `b` are the two node pairs' values; the finding is located with the source file's locator, so
 * it anchors on `b`, the source node.
 */
function compareField(ctx, a, b, key, file) {
  if (Object.is(a[key], b[key])) return;
  const kind = key === 'operator' ? 'operator' : DECLARATION_FIELDS.has(key) ? 'declaration-kind' : 'node-type';
  report(ctx, kind, b, file, {
    reference: a,
    expected: String(a[key]),
    actual: String(b[key]),
    message: `field \`${key}\` is ${String(a[key])} in the reference, ${String(b[key])} in the source`,
  });
}

/**
 * The parallel node walk (contract "Comparison" step 2). `anchor` is the **source** node that owns a slot
 * being compared, so a finding whose source side is absent still has a place to point at: every finding
 * is located with the source file's locator, and a reference node's offset means nothing in the source
 * once the two differ by more than a rename.
 */
function compareNode(ctx, a, b, file, anchor = null) {
  if (a == null || b == null) {
    if ((a == null) !== (b == null)) {
      report(ctx, 'node-type', b ?? anchor, file, {
        reference: a,
        expected: a == null ? 'nothing' : a.type,
        actual: b == null ? 'nothing' : b.type,
        message:
          a == null
            ? 'the source has a node here the reference does not'
            : 'the reference has a node here the source does not',
      });
    }
    return;
  }
  if (!isNode(a) || !isNode(b)) {
    if (!Object.is(a, b)) {
      report(ctx, 'node-type', anchor, file, {
        expected: String(a),
        actual: String(b),
        message: `value is ${String(a)} in the reference, ${String(b)} in the source`,
      });
    }
    return;
  }
  if (a.type !== b.type) {
    report(ctx, 'node-type', b, file, {
      reference: a,
      expected: a.type,
      actual: b.type,
      message: `node is ${a.type} in the reference, ${b.type} in the source`,
    });
    return;
  }
  if (a.type === 'Identifier') {
    compareIdentity(ctx, a, b, file);
    return;
  }
  if (a.type === 'PrivateIdentifier') {
    compareKeys(ctx, a, b, file);
    return;
  }
  if (a.type === 'Literal') compareLiteral(ctx, a, b, file);
  if (a.type === 'TemplateElement') {
    if (a.value.raw !== b.value.raw) {
      report(ctx, 'literal', b, file, {
        reference: a,
        expected: JSON.stringify(a.value.raw),
        actual: JSON.stringify(b.value.raw),
        message: 'template text differs',
      });
    }
  }
  if (KEYED_TYPES.has(a.type)) {
    if (a.computed) compareNode(ctx, a.key, b.key, file, b);
    else compareKeys(ctx, a.key, b.key, file);
  }
  if (a.type === 'MemberExpression') {
    compareNode(ctx, a.object, b.object, file, b);
    if (a.computed) compareNode(ctx, a.property, b.property, file, b);
    else compareKeys(ctx, a.property, b.property, file);
  }
  if (LABELLED_TYPES.has(a.type)) {
    const left = a.label?.name ?? null;
    const right = b.label?.name ?? null;
    if (left !== right) {
      report(ctx, 'free-name', b.label ?? anchor, file, {
        reference: a.label,
        expected: String(left),
        actual: String(right),
        message: `label is "${left}" in the reference, "${right}" in the source; labels are never renamed`,
      });
    }
  }
  if (a.type === 'MetaProperty') {
    if (a.meta.name !== b.meta.name || a.property.name !== b.property.name) {
      report(ctx, 'free-name', b, file, {
        reference: a,
        expected: `${a.meta.name}.${a.property.name}`,
        actual: `${b.meta.name}.${b.property.name}`,
        message: 'meta property differs; meta property names are never renamed',
      });
    }
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (IGNORED_FIELDS.has(key) || key.startsWith('_') || key === 'shorthand' || key === 'comments') continue;
    if (isHandledKey(a, key) || isHandledKey(b, key)) continue;
    const left = a[key];
    const right = b[key];
    if (Array.isArray(left) || Array.isArray(right)) {
      compareArray(ctx, Array.isArray(left) ? left : [], Array.isArray(right) ? right : [], file, b);
      continue;
    }
    if (isNode(left) || isNode(right)) {
      compareNode(ctx, left, right, file, b);
      continue;
    }
    compareField(ctx, a, b, key, file);
  }
}

/**
 * The first index after `from` whose node serialises like `node`. Statement alignment uses it to tell a
 * statement that moved from one that changed: the serialisation ignores binding names, so a renamed
 * statement still lines up.
 */
function findLaterMatch(list, from, node) {
  for (let index = from + 1; index < list.length; index++) {
    if (list[index].fingerprint === node.fingerprint) return index;
  }
  return -1;
}

/**
 * Compare two lists of top-level non-function statements (contract "Comparison" step 1). Pairwise in
 * order; at the first mismatch, a statement that matches a *later* reference statement is reported as
 * `order` (equal lengths), `missing` (the source is shorter) or `extra` (the source is longer) instead of
 * a cascade of node findings.
 */
function compareStatementLists(ctx, reference, source) {
  let i = 0;
  let j = 0;
  while (i < reference.length || j < source.length) {
    if (i >= reference.length) {
      report(ctx, 'extra', source[j].node, source[j].file, {
        expected: `${reference.length} statements`,
        actual: `${source.length} statements`,
        message: `source statement ${j} has no counterpart in the reference`,
      });
      j += 1;
      continue;
    }
    if (j >= source.length) {
      const last = source[source.length - 1];
      report(ctx, 'missing', last?.node ?? null, last?.file ?? ctx.entry, {
        expected: reference[i].node.type,
        actual: 'nothing',
        message: `reference statement ${i} (${describeStatement(reference[i].node)}) is missing from the source`,
      });
      i += 1;
      continue;
    }
    const left = reference[i];
    const right = source[j];
    ctx.referenceNode = left.node;
    const before = ctx.findings.length;
    compareNode(ctx, left.node, right.node, right.file, right.node);
    if (ctx.findings.length === before) {
      i += 1;
      j += 1;
      continue;
    }
    // A mismatch. What the pair produced is set aside: when the statement only moved, or a whole
    // statement is absent, that is the finding, and the node cascade would only bury it.
    const produced = ctx.findings.splice(before);
    const match = findLaterMatch(reference, i, right);
    const sourceMatch = findLaterMatch(source, j, left);
    let classified = false;
    if (reference.length === source.length && match >= 0) {
      classified = true;
      report(ctx, 'order', right.node, right.file, {
        expected: `reference statement ${match}`,
        actual: `source statement ${j}`,
        message:
          `source statement ${j} (${describeStatement(right.node)}) sits where the reference has statement ${i}; ` +
          `it matches reference statement ${match} (${describeStatement(reference[match].node)}): ` +
          'the two statements are in the wrong order',
      });
    } else if (reference.length > source.length && match >= 0) {
      classified = true;
      for (let skipped = i; skipped < match; skipped++) {
        report(ctx, 'missing', right.node, right.file, {
          expected: describeStatement(reference[skipped].node),
          actual: 'nothing',
          message:
            `reference statement ${skipped} (${describeStatement(reference[skipped].node)}) is missing ` +
            'from the source',
        });
      }
      i = match;
    } else if (source.length > reference.length && sourceMatch >= 0) {
      classified = true;
      for (let skipped = j; skipped < sourceMatch; skipped++) {
        report(ctx, 'extra', source[skipped].node, source[skipped].file, {
          expected: 'nothing',
          actual: describeStatement(source[skipped].node),
          message:
            `source statement ${skipped} (${describeStatement(source[skipped].node)}) has no counterpart ` +
            'in the reference',
        });
      }
      j = sourceMatch;
    }
    if (!classified) ctx.findings.push(...produced);
    i += 1;
    j += 1;
  }
  ctx.referenceNode = null;
}

function describeStatement(node) {
  if (node.type === 'FunctionDeclaration') return `function ${node.id?.name ?? '(anonymous)'}`;
  if (node.type === 'ClassDeclaration') return `class ${node.id?.name ?? '(anonymous)'}`;
  if (node.type === 'VariableDeclaration') {
    const names = node.declarations
      .flatMap((declarator) => patternIdentifiers(declarator.id))
      .map((identifier) => identifier.name);
    return `${node.kind} ${names.join(', ') || '(none)'}`;
  }
  return node.type;
}

function groupByFingerprint(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (!groups.has(entry.fingerprint)) groups.set(entry.fingerprint, []);
    groups.get(entry.fingerprint).push(entry);
  }
  return groups;
}

/**
 * Pair the top-level function declarations as a set (contract "Comparison" step 1): unique fingerprint
 * first, then the binding map the statement comparison already established for the function's own name,
 * then relative order inside the remaining equal-fingerprint groups. The map is retried after every round
 * of comparisons, so two look-alike functions pair by name once their references have been mapped.
 */
function pairFunctions(ctx, reference, source) {
  for (const entry of [...reference, ...source]) {
    entry.binding = entry.node.id ? (entry.module.topLevelBindings.get(entry.node.id) ?? null) : null;
  }
  const refByFingerprint = groupByFingerprint(reference);
  const srcByFingerprint = groupByFingerprint(source);
  const pairs = [];
  const freeRef = new Set(reference);
  const freeSrc = new Set(source);
  const compare = (entry) => {
    ctx.referenceNode = entry.ref.node;
    compareNode(ctx, entry.ref.node, entry.source.node, entry.source.file, entry.source.node);
    ctx.referenceNode = null;
    ctx.matched += 1;
  };

  for (;;) {
    const before = pairs.length;
    // (1) a fingerprint that is unique on both sides.
    for (const [fingerprint, refGroup] of refByFingerprint) {
      const srcGroup = srcByFingerprint.get(fingerprint) ?? [];
      if (refGroup.length !== 1 || srcGroup.length !== 1) continue;
      const refEntry = refGroup[0];
      const srcEntry = srcGroup[0];
      if (!freeRef.has(refEntry) || !freeSrc.has(srcEntry)) continue;
      freeRef.delete(refEntry);
      freeSrc.delete(srcEntry);
      pairs.push({ ref: refEntry, source: srcEntry });
    }
    // (2) the function's own name, through the binding map the comparisons so far established.
    for (const srcEntry of [...freeSrc]) {
      const srcBinding = srcEntry.binding;
      const refBinding = srcBinding ? ctx.back.get(srcBinding) : undefined;
      if (!refBinding) continue;
      for (const refEntry of refByFingerprint.get(srcEntry.fingerprint) ?? []) {
        if (!freeRef.has(refEntry) || refEntry.binding !== refBinding) continue;
        freeRef.delete(refEntry);
        freeSrc.delete(srcEntry);
        pairs.push({ ref: refEntry, source: srcEntry });
        break;
      }
    }
    for (const entry of pairs.slice(before)) compare(entry);
    if (pairs.length === before) break;
  }

  // (3) relative order inside the remaining equal-fingerprint groups.
  for (const [fingerprint, refGroup] of refByFingerprint) {
    const left = refGroup.filter((entry) => freeRef.has(entry));
    const right = (srcByFingerprint.get(fingerprint) ?? []).filter((entry) => freeSrc.has(entry));
    const shared = Math.min(left.length, right.length);
    for (let index = 0; index < shared; index++) {
      freeRef.delete(left[index]);
      freeSrc.delete(right[index]);
      const entry = { ref: left[index], source: right[index] };
      pairs.push(entry);
      compare(entry);
    }
  }

  // (4) What is left over, by relative order. A function whose body changed has a fingerprint of its
  // own, so steps (1) to (3) leave it out; pairing it with the function it came from is what reports the
  // change at its own line instead of as a function that went missing. Only equal counts pair here: a
  // function that really is absent stays unpaired and is reported below.
  const leftOver = [...freeRef];
  const rightOver = [...freeSrc];
  if (leftOver.length === rightOver.length) {
    for (let index = 0; index < leftOver.length; index++) {
      freeRef.delete(leftOver[index]);
      freeSrc.delete(rightOver[index]);
      const entry = { ref: leftOver[index], source: rightOver[index] };
      pairs.push(entry);
      compare(entry);
    }
  }

  for (const entry of freeRef) {
    report(ctx, 'missing', null, ctx.entry, {
      expected: `function ${entry.node.id?.name}`,
      actual: 'nothing',
      extra: { referenceOffset: entry.node.start, referenceName: entry.node.id?.name },
      message:
        `function ${entry.node.id?.name} of the reference (statement ` +
        `${referenceStatementIndex(ctx.referenceSide, entry.binding)}, offset ${entry.node.start}) ` +
        'has no counterpart in the source',
    });
  }
  for (const entry of freeSrc) {
    report(ctx, 'extra', entry.node, entry.source.file, {
      expected: 'nothing',
      actual: `function ${entry.node.id?.name}`,
      message: `source function ${entry.node.id?.name} has no counterpart in the reference`,
    });
  }
}

// ---------------------------------------------------------------------------------------------
// The name report (NFR-006, FR-004)
// ---------------------------------------------------------------------------------------------

/** The conventional-name list and the two switches. Read per call: a test may swap them. */
export function readGates() {
  const names = JSON.parse(readFileSync(CONVENTIONAL_NAMES, 'utf8')).names;
  const gates = JSON.parse(readFileSync(FIDELITY_GATES, 'utf8'));
  return { names: new Set(names), list: names, gates };
}

/**
 * Every kept-names record. A missing directory means no records (contracts/fidelity-check.md).
 * `directory` is the fixture directory by default; the name-report tests pass a temporary one of their
 * own, because the real directory belongs to the naming work packages and a test must not write in it.
 */
export function readKeptNames(directory = fileURLToPath(KEPT_NAMES_DIR)) {
  if (!existsSync(directory)) return { entries: [], files: [] };
  const entries = [];
  const files = readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort();
  for (const name of files) {
    const parsed = JSON.parse(readFileSync(join(directory, name), 'utf8'));
    for (const entry of parsed.accepted ?? []) entries.push({ ...entry, file: name });
  }
  return { entries, files };
}

/** `param`, `catch`, `import`, `class`, `function`, `var` or `lexical`: the kind a report line shows. */
function bindingKindOf(module, node) {
  const parent = module.parents.get(node);
  if (!parent) return module.analysis.declarations.get(node)?.kind ?? 'lexical';
  if (Array.isArray(parent.params) && parent.params.includes(node)) return 'param';
  if (parent.type === 'CatchClause' && parent.param === node) return 'catch';
  if (parent.type === 'ImportSpecifier' && parent.local === node) return 'import';
  if ((parent.type === 'ClassDeclaration' || parent.type === 'ClassExpression') && parent.id === node) return 'class';
  return module.analysis.declarations.get(node)?.kind ?? 'lexical';
}

/** The innermost function-like node around `node`, or null at the top of the module. */
function enclosingFunction(module, node) {
  let current = module.parents.get(node);
  while (current) {
    if (FUNCTION_LIKE.has(current.type)) return current;
    if (current === module.host) return null;
    current = module.parents.get(current);
  }
  return null;
}

function functionName(node) {
  if (node.id?.name) return node.id.name;
  if (node.key) return keyText(node.key);
  if (node.type === 'ArrowFunctionExpression') return '(anonymous)';
  return '(anonymous)';
}

/**
 * An `i`/`j`/`k` declared in the `init` of a `for` statement and updated in its `update` clause: the
 * idiomatic loop counter, accepted without a record (contracts/fidelity-check.md "The name report").
 */
function isLoopCounter(module, node, binding) {
  const parentOf = (candidate) => (candidate ? module.parents.get(candidate) : undefined);
  const declarator = parentOf(node);
  const declaration = parentOf(declarator);
  const loop = parentOf(declaration);
  if (loop?.type !== 'ForStatement' || loop.init !== declaration) return false;
  if (!loop.update) return false;
  const writesTo = (target) => {
    if (!target) return false;
    if (target.type === 'Identifier') return identityOf(module, target).binding === binding;
    if (target.type === 'MemberExpression') return writesTo(target.object);
    return false;
  };
  const updated = (expression) => {
    if (!expression) return false;
    if (expression.type === 'UpdateExpression') return writesTo(expression.argument);
    if (expression.type === 'AssignmentExpression') return writesTo(expression.left);
    if (expression.type === 'SequenceExpression') return expression.expressions.some(updated);
    return false;
  };
  return updated(loop.update);
}

/**
 * The name report: one entry per declaring identifier of the source that kept a name it should not have.
 * `unrenamed` keeps the reference name, `short` is a name of at most two characters, `kept-conventional`
 * kept a name that happens to be on the conventional list without being accepted. Entries also carry the
 * position a rename map needs (`at`, the declaring identifier's `line:column`).
 */
function nameReport(ctx) {
  const { names } = readGates();
  const { entries: records } = readKeptNames(ctx.keptNames);
  const recordByRef = new Map();
  for (const record of records) {
    if (!recordByRef.has(record.ref)) recordByRef.set(record.ref, record);
  }
  const reportOut = [];
  const referenceSide = ctx.referenceSide;

  for (const module of ctx.side.modules) {
    module.parents = buildParents(module.host);
    for (const node of module.analysis.declarations.keys()) {
      const identity = identityOf(module, node);
      if (identity.kind !== 'binding') continue;
      const refBinding = ctx.back.get(identity.binding);
      if (!refBinding || refBinding.kind === 'import') continue;
      const kind = bindingKindOf(module, node);
      if (kind === 'import') continue;
      const { line, column } = module.locator(node.start);
      const owner = enclosingFunction(module, node);
      const scope = owner ? functionName(owner) : 'top level';
      const base = {
        file: module.file,
        line,
        column,
        at: `${line}:${column}`,
        name: node.name,
        referenceName: refBinding.name,
        bindingKind: kind,
        scope,
        referenceOffset: referenceSide.module.declNode.get(refBinding)?.start ?? null,
      };
      const topLevel = module.topLevelBindings.has(node);
      if (topLevel) base.refStmt = referenceStatementIndex(referenceSide, refBinding);

      const listed = names.has(node.name);
      const sameAsReference = node.name === refBinding.name;
      if (!listed && (sameAsReference || node.name.length <= 2)) {
        reportOut.push({
          ...base,
          kind: 'unrenamed',
          message: sameAsReference
            ? `kept the reference name "${node.name}"`
            : `short name "${node.name}" is not on the conventional list`,
        });
        continue;
      }
      if (!listed || !sameAsReference) continue;

      const accepted =
        (['i', 'j', 'k'].includes(node.name) && isLoopCounter(module, node, identity.binding)) ||
        recordByRef.get(base.referenceOffset);
      if (accepted) continue;
      reportOut.push({
        ...base,
        kind: 'kept-conventional',
        message:
          `kept the conventional name "${node.name}" without a record (role: loop counter, or a ` +
          'kept-names entry with this ref)',
      });
    }
  }

  // Stale records: the reference no longer declares at `ref`, its name moved, or the mapped source
  // binding has been renamed. Reported with the same switch as the rest of the report.
  for (const record of records) {
    const refBinding = referenceBindingsByOffset(referenceSide).get(record.ref) ?? null;
    const problem = !refBinding
      ? `no reference binding declares at offset ${record.ref}`
      : refBinding.name !== record.name
        ? `the reference name at offset ${record.ref} is "${refBinding.name}", not "${record.name}"`
        : null;
    const srcBinding = problem ? null : ctx.pairs.get(refBinding)?.src;
    const renamed = srcBinding && srcBinding.name !== record.name;
    if (!problem && !renamed) continue;
    const message = problem
      ? `stale kept-names record in ${record.file}: ${problem}`
      : `stale kept-names record in ${record.file}: the source binding at ref ${record.ref} was renamed to ` +
        `"${srcBinding.name}"`;
    reportOut.push({
      kind: 'kept-conventional',
      stale: true,
      file: ctx.entry,
      line: 1,
      column: 1,
      at: '1:1',
      name: record.name,
      referenceName: record.name,
      role: record.role,
      referenceOffset: record.ref,
      ref: record.ref,
      scope: record.file,
      message,
    });
  }
  return reportOut;
}

/** The reference binding whose declaring identifier sits at `offset`, indexed once per run. */
function referenceBindingsByOffset(side) {
  if (side.byOffset) return side.byOffset;
  const byOffset = new Map();
  for (const [binding, node] of side.module.declNode) {
    if (!byOffset.has(node.start)) byOffset.set(node.start, binding);
  }
  side.byOffset = byOffset;
  return byOffset;
}

// ---------------------------------------------------------------------------------------------
// Early warning (research R5) and unused bindings (FR-009)
// ---------------------------------------------------------------------------------------------

/** Every string literal value and template text of the reference, as one haystack. */
function referenceText(side) {
  const parts = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string') parts.push(node.value);
    if (node.type === 'TemplateElement') parts.push(node.value.raw);
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (value && typeof value === 'object') walk(value);
    }
  };
  walk(side.module.host);
  return parts.join('\n');
}

/**
 * Reference names that appear as a whole word in a string literal or a template. A rename never touches
 * string contents (FR-005), so this is an early warning for reflection — code that looks a name up in a
 * string — and nothing more.
 */
function reflectionWarnings(side) {
  const haystack = referenceText(side);
  const names = new Set();
  for (const binding of side.module.analysis.bindings) names.add(binding.name);
  // Whole words only: one tokenising pass over the text beats a pattern per binding name.
  const counts = new Map();
  for (const token of haystack.split(/[^A-Za-z0-9_$]+/)) {
    if (names.has(token)) counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const WRITE_USES = new Set(['write', 'member-write']);

/**
 * Bindings the source never reads: no read reference anywhere, counting the references of the modules
 * that import them. Parameters and catch parameters are excluded; they are part of a signature.
 */
function unusedBindings(ctx) {
  const reads = new Map();
  for (const module of ctx.side.modules) {
    for (const reference of module.analysis.references) {
      if (WRITE_USES.has(reference.use) || !reference.binding) continue;
      const target = module.importTargets.get(reference.binding);
      const binding = target && target.kind === 'binding' ? target.binding : reference.binding;
      reads.set(binding, (reads.get(binding) ?? 0) + 1);
    }
  }
  const out = [];
  for (const module of ctx.side.modules) {
    for (const node of module.analysis.declarations.keys()) {
      const identity = identityOf(module, node);
      if (identity.kind !== 'binding') continue;
      const kind = bindingKindOf(module, node);
      if (kind === 'param' || kind === 'catch' || kind === 'import') continue;
      if (reads.get(identity.binding)) continue;
      const { line, column } = module.locator(node.start);
      const owner = enclosingFunction(module, node);
      out.push({
        file: module.file,
        line,
        column,
        at: `${line}:${column}`,
        name: node.name,
        bindingKind: kind,
        scope: owner ? functionName(owner) : 'top level',
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// The check itself
// ---------------------------------------------------------------------------------------------

/**
 * Prove the game source equals the reference apart from formatting, comments, the five listed rewrites,
 * module layout and binding names (FR-006, US3).
 *
 * `files` is a `Map` of repo-relative path → source and overrides disk reads, so a test can run a
 * mutation in memory. `entry` defaults to `src/game/saltline.js`. Three more arguments are **test seams**,
 * never CLI options: `reference` (`{ code }`) stands in for the pinned reference in the multi-module
 * tests, `keptNames` points the record reader at a directory of the test's own, and `gates` replaces the
 * gate switches for a check that is not over the real game source (a synthetic source is its own
 * reference, so every name it declares "keeps" the reference name by construction).
 */
export function checkGameFidelity({
  files,
  entry = DEFAULT_ENTRY,
  reference,
  keptNames,
  gates: gatesOption,
  root = REPO_ROOT,
} = {}) {
  const started = Date.now();
  const expected = reference ? referenceSide(reference) : realReferenceSide(root);
  const linked = linkEntryIife(entry, { files, root }) ?? linkModuleGraph(entry, { files, root });
  for (const module of linked.modules) {
    indexIdentities(module);
    indexDeclarations(module);
  }
  const locators = new Map(linked.modules.map((module) => [module.file, module.locator]));
  const side = { modules: linked.modules, entry };

  const ctx = {
    side,
    locators,
    keptNames,
    modules: new Map(linked.modules.map((module) => [module.file, module])),
    referenceSide: expected,
    entry,
    findings: linked.modules.flatMap((module) => module.findings),
    pairs: new Map(),
    back: new Map(),
    matched: 0,
    referenceNode: null,
  };

  const refEntries = expected.linked.map((item) => ({
    ...item,
    fingerprint: fingerprintOf(expected.module, item.node),
  }));
  const srcEntries = linked.linked.map((item) => ({
    ...item,
    fingerprint: fingerprintOf(item.module, item.node),
  }));
  const functions = (list) => list.filter((item) => item.node.type === 'FunctionDeclaration');
  const others = (list) => list.filter((item) => item.node.type !== 'FunctionDeclaration');

  // The statements are compared first on purpose (T008 step 4): their references map most top-level
  // function names, which is what the function pairing needs before it can tell look-alikes apart.
  compareStatementLists(ctx, others(refEntries), others(srcEntries));
  pairFunctions(ctx, functions(refEntries), functions(srcEntries));
  checkCrossModuleWrites(ctx);

  const names = nameReport(ctx);
  const unused = unusedBindings(ctx);
  const warnings = reflectionWarnings(expected);
  const gates = gatesOption ?? readGates().gates;
  ctx.findings.push(...names);

  const blocking = ctx.findings.filter((finding) => isBlockingFinding(finding, gates));
  const refOthers = others(refEntries);
  const srcOthers = others(srcEntries);

  return {
    ok: blocking.length === 0,
    findings: ctx.findings,
    blocking,
    stats: {
      entry,
      modules: linked.modules.length,
      statementsCompared: Math.min(refOthers.length, srcOthers.length),
      referenceStatements: refOthers.length,
      sourceStatements: srcOthers.length,
      functionsMatched: ctx.matched,
      referenceFunctions: functions(refEntries).length,
      bindingsMapped: ctx.pairs.size,
      normalisation: {
        source: sumCounts(linked.modules.map((module) => module.counts)),
        reference: expected.module.counts,
      },
      listedFormsLeft: ctx.findings.filter((finding) => finding.kind === 'listed-form-left').length,
      unrenamed: names.filter((item) => item.kind === 'unrenamed').length,
      keptConventional: names.filter((item) => item.kind === 'kept-conventional' && !item.stale).length,
      staleKeptNames: names.filter((item) => item.stale).length,
      unused: unused.length,
      reflectionWarnings: warnings.length,
      gates,
      durationMs: Date.now() - started,
    },
    bindingMap: {
      toReference: ctx.back,
      toSource: new Map([...ctx.pairs].map(([refBinding, value]) => [value.src, refBinding])),
      size: ctx.pairs.size,
    },
    unrenamed: names,
    unused,
    reflectionWarnings: warnings,
  };
}

function isBlockingFinding(finding, gates) {
  if (NAME_KINDS.has(finding.kind)) return Boolean(gates.namesEnforced);
  if (finding.kind === 'listed-form-left') return Boolean(gates.listedFormsBlocking);
  return true;
}

function sumCounts(list) {
  const total = zeroCounts();
  for (const counts of list) {
    for (const key of Object.keys(total)) total[key] += counts[key];
  }
  return total;
}

/**
 * A write to a top-level binding that lives in another module (research R4): imports are read-only, so
 * such a write throws `TypeError` when the module runs.
 */
function checkCrossModuleWrites(ctx) {
  for (const module of ctx.side.modules) {
    for (const reference of module.analysis.references) {
      if (reference.use !== 'write' || !reference.binding) continue;
      const target = module.importTargets.get(reference.binding);
      if (target?.kind !== 'binding' || target.module === module) continue;
      const { line, column } = module.locator(reference.node.start);
      ctx.findings.push({
        kind: 'cross-module-write',
        file: module.file,
        line,
        column,
        referenceOffset: reference.node.start,
        expected: 'a read',
        actual: 'a write',
        message:
          `\`${reference.name}\` is imported from ${target.module.file} and written here; an import is ` +
          'read-only, so this throws TypeError at run time',
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The CLI
// ---------------------------------------------------------------------------------------------

const USAGE = `usage: node scripts/game-fidelity.mjs [--entry <file>] [--json] [--max-findings <n>]
                                  [--unrenamed [<path-prefix>]] [--unused [<path-prefix>]]`;

function parseArgs(argv) {
  const options = {
    entry: DEFAULT_ENTRY,
    json: false,
    maxFindings: MAX_FINDINGS,
    unrenamed: false,
    unused: false,
    prefix: '',
  };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--json') {
      options.json = true;
      continue;
    }
    if (arg === '--entry' || arg === '--max-findings') {
      const value = argv[++index];
      if (value === undefined || value.startsWith('--')) throw new FidelitySetupError(`${arg} needs a value`);
      if (arg === '--entry') options.entry = value;
      else options.maxFindings = Number.parseInt(value, 10);
      continue;
    }
    if (arg === '--unrenamed' || arg === '--unused') {
      options[arg.slice(2)] = true;
      // The prefix is optional; the next argument is one only when it is not another option.
      if (argv[index + 1] !== undefined && !argv[index + 1].startsWith('--')) {
        options.prefix = argv[++index];
      }
      continue;
    }
    throw new FidelitySetupError(`unknown option ${arg}\n${USAGE}`);
  }
  if (!Number.isInteger(options.maxFindings) || options.maxFindings < 0) {
    throw new FidelitySetupError(`--max-findings needs a whole number\n${USAGE}`);
  }
  return options;
}

function findingLine(finding) {
  const detail = [];
  if (finding.expected !== undefined && finding.expected !== null) detail.push(`expected ${finding.expected}`);
  if (finding.actual !== undefined && finding.actual !== null) detail.push(`got ${finding.actual}`);
  if (finding.referenceOffset !== null && finding.referenceOffset !== undefined) {
    detail.push(`reference offset ${finding.referenceOffset}`);
  }
  const tail = detail.length ? ` (${detail.join('; ')})` : '';
  return `${finding.file}:${finding.line}:${finding.column}  ${finding.kind}  ${finding.message}${tail}`;
}

function nameLine(entry) {
  const parts = [`${entry.file}:${entry.line}:${entry.column}  ${entry.name}  ${entry.kind}  in ${entry.scope}`];
  if (entry.refStmt !== undefined) parts.push(`ref-stmt ${entry.refStmt}`);
  if (entry.kind === 'kept-conventional' && entry.referenceOffset !== null) {
    parts.push(`kept-conventional ref ${entry.referenceOffset}`);
  }
  return parts.join('  ');
}

function printSummary(result) {
  const { stats } = result;
  const lines = [
    `${result.ok ? 'ok' : 'FAIL'}  ${stats.statementsCompared} statements compared, ` +
      `${stats.functionsMatched}/${stats.referenceFunctions} functions matched, ` +
      `${stats.bindingsMapped} bindings mapped`,
    `normalised rewrites — source: ${formatCounts(stats.normalisation.source)}, ` +
      `reference: ${formatCounts(stats.normalisation.reference)}`,
    `listed forms left: ${stats.listedFormsLeft}`,
    `unrenamed bindings: ${stats.unrenamed}, kept-conventional: ${stats.keptConventional}, ` +
      `stale kept-names records: ${stats.staleKeptNames}`,
    `modules: ${stats.modules}, reflection warnings: ${stats.reflectionWarnings}, ` +
      `unused bindings: ${stats.unused}, ${stats.durationMs} ms`,
  ];
  return lines.join('\n');
}

function formatCounts(counts) {
  return Object.entries(counts)
    .map(([kind, count]) => `${kind} ${count}`)
    .join(', ');
}

function main(argv) {
  const options = parseArgs(argv);
  const result = checkGameFidelity({ entry: options.entry });
  const blocking = result.blocking;

  if (options.json) {
    process.stdout.write(
      `${JSON.stringify(
        {
          ok: result.ok,
          findings: result.findings,
          stats: result.stats,
          unrenamed: result.unrenamed,
          unused: result.unused,
          reflectionWarnings: result.reflectionWarnings,
        },
        null,
        2,
      )}\n`,
    );
    return blocking.length === 0 ? 0 : 1;
  }

  const shown = blocking.slice(0, options.maxFindings);
  for (const finding of shown) process.stdout.write(`${findingLine(finding)}\n`);
  if (blocking.length > shown.length) {
    process.stdout.write(`… ${blocking.length - shown.length} more finding(s); raise --max-findings\n`);
  }
  const names = result.unrenamed.filter((entry) => !options.prefix || entry.file.startsWith(options.prefix));
  const unused = result.unused.filter((entry) => !options.prefix || entry.file.startsWith(options.prefix));
  if (options.unrenamed) {
    for (const entry of names) process.stdout.write(`${nameLine(entry)}\n`);
  }
  if (options.unused) {
    for (const entry of unused) {
      process.stdout.write(
        `${entry.file}:${entry.line}:${entry.column}  ${entry.name}  ${entry.bindingKind}  in ${entry.scope}\n`,
      );
    }
  }
  process.stdout.write(`${printSummary(result)}\n`);
  return blocking.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    const setup = err instanceof FidelitySetupError;
    process.stderr.write(`game-fidelity: ${err.message}\n`);
    if (setup) process.stderr.write(USAGE);
    process.exit(setup || err.name === 'SyntaxError' ? 2 : 1);
  }
}

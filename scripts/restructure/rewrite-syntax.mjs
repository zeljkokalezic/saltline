#!/usr/bin/env node
// Applies the five listed syntax rewrites (FR-015) to the game source and nothing else. The input forms,
// the canonical output forms and the fail-closed rules are contracts/syntax-rewrites.md; the equivalence
// proofs are research R2. This script never chooses a name and never invents a rewrite: anything the
// contract does not list stays exactly as it is, and anything it cannot rewrite safely is refused.
//
// The output is the canonical form the fidelity check's normaliser defines, and
// tests/unit/restructure-rewrite.test.js proves the two agree on every case below.
//
// Usage:
//   node scripts/restructure/rewrite-syntax.mjs <file>... [--dry-run] [--no-format] [--no-verify]
//     --dry-run    compute and report, write nothing (nothing is formatted or verified either)
//     --no-format  skip `biome format --write` (tests only)
//     --no-verify  skip the fidelity check (tests only)
//
// Library:
//   rewriteSource(text, { file }) → { code, counts, refusals }
//
// Exit codes: 0 success, 1 a refusal (no file changed), 2 a usage error. Every line and column is 1-based.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'vite';
import { analyze } from '../derive-game-module.mjs';
import { listedFormsLeft, locate } from '../game-fidelity.mjs';
import { assertFormatable, commitOrRollBack, parseArgs, printRefusals, Refusal, UsageError } from './shared.mjs';

const USAGE = 'usage: node scripts/restructure/rewrite-syntax.mjs <file>... [--dry-run] [--no-format] [--no-verify]';

/** The rewrite ids, in the order the script prints them. */
const REWRITE_LABELS = [
  ['R1', 'R1-bool'],
  ['R2', 'R2-undefined'],
  ['R3', 'R3-sequence'],
  ['R4', 'R4-and'],
  ['R5', 'R5-conditional'],
];

function zeroCounts() {
  return { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 };
}

// ---------------------------------------------------------------------------------------------
// AST helpers
// ---------------------------------------------------------------------------------------------

function isNode(value) {
  return Boolean(value) && typeof value === 'object' && typeof value.type === 'string';
}

/** Walk a node's children, skipping the fields that are not syntax. */
function childrenOf(node) {
  const out = [];
  for (const key of Object.keys(node)) {
    if (key === 'type' || key === 'start' || key === 'end' || key.startsWith('_')) continue;
    const value = node[key];
    if (Array.isArray(value)) {
      for (const child of value) if (isNode(child)) out.push(child);
    } else if (isNode(value)) out.push(value);
  }
  return out;
}

const isBlockStatement = (node) => node.type === 'BlockStatement';

const isLogicalAnd = (expression) => expression.type === 'LogicalExpression' && expression.operator === '&&';

/** The node types whose child is a statement list, and the keys whose children are sole or labelled bodies. */
const LIST_KEYS = new Map([
  ['BlockStatement', 'body'],
  ['StaticBlock', 'body'],
  ['SwitchCase', 'consequent'],
]);

const SOLE_BODY_KEYS = new Map([
  ['IfStatement', ['consequent', 'alternate']],
  ['ForStatement', ['body']],
  ['ForInStatement', ['body']],
  ['ForOfStatement', ['body']],
  ['WhileStatement', ['body']],
  ['DoWhileStatement', ['body']],
  ['LabeledStatement', ['body']],
]);

/**
 * Every statement list inside `node`, each with the position its statements sit in: `list` for a block,
 * `sole` for the non-block body of an `if` or a loop, `label` for a labelled body. The walk hands a list
 * over instead of walking into it, so no statement is seen twice.
 */
function collectStatementLists(node, out) {
  const listKey = LIST_KEYS.get(node.type);
  if (listKey) {
    out.push({ list: node[listKey], kind: 'list' });
    return;
  }
  const handedOver = new Set();
  for (const key of SOLE_BODY_KEYS.get(node.type) ?? []) {
    const child = node[key];
    if (!isNode(child) || isBlockStatement(child)) continue;
    out.push({ list: [child], kind: node.type === 'LabeledStatement' ? 'label' : 'sole' });
    handedOver.add(child);
  }
  for (const child of childrenOf(node)) {
    if (handedOver.has(child)) continue;
    collectStatementLists(child, out);
  }
}

/** A numeric literal: the only operand R1 and R2 accept. */
function isNumberLiteral(node) {
  return node.type === 'Literal' && typeof node.value === 'number';
}

/** The R1 or R2 rewrite a unary expression asks for, or null. Nothing wider than the contract lists. */
function unaryRewrite(node) {
  if (node.type !== 'UnaryExpression') return null;
  if (node.operator === '!' && isNumberLiteral(node.argument)) {
    if (node.argument.value !== 0 && node.argument.value !== 1) return null;
    return { text: node.argument.value === 0 ? 'true' : 'false', kind: 'R1' };
  }
  if (node.operator === 'void' && isNumberLiteral(node.argument) && node.argument.value === 0) {
    return { text: 'undefined', kind: 'R2' };
  }
  return null;
}

/**
 * A statement cannot start with `{`, `function`, `class`, `let [` or `async function`: the parser reads
 * those as a block or a declaration. An expansion that starts with one is parenthesised.
 */
const STATEMENT_START_HAZARD = /^(?:\{|function\b|class\b|let\s*\[|async\s+function\b)/;

const IDENTIFIER_CHARACTER = /[A-Za-z0-9_$]/;

// ---------------------------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------------------------

/** The ranges of `node` whose text is never code: string and regex literals and template quasis. */
function literalRanges(node, out) {
  if (!isNode(node)) return;
  if (node.type === 'Literal' && (node.regex || typeof node.value === 'string')) out.push([node.start, node.end]);
  if (node.type === 'TemplateLiteral') for (const quasi of node.quasis) out.push([quasi.start, quasi.end]);
  for (const child of childrenOf(node)) literalRanges(child, out);
}

/**
 * Whether a comment sits inside the text of `node`. Without a tokenizer: the text with every string,
 * template and regex range blanked out, then a search for `//` or `/*`. A false positive is a refusal,
 * which is the safe direction; a miss would lose a comment, which is not.
 */
function hasCommentInside(source, node) {
  const ranges = [];
  literalRanges(node, ranges);
  let text = source.slice(node.start, node.end);
  for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
    const from = start - node.start;
    const to = Math.min(end - node.start, text.length);
    if (from < 0 || to <= from) continue;
    text = text.slice(0, from) + ' '.repeat(to - from) + text.slice(to);
  }
  return text.includes('//') || text.includes('/*');
}

// ---------------------------------------------------------------------------------------------
// The rewrite (library)
// ---------------------------------------------------------------------------------------------

/**
 * Rewrite every listed form in `text` and return the new source, the counts and the refusals. Pure:
 * nothing is read or written here. A non-empty `refusals` means the run must not be written, and then
 * `code` is `text` unchanged.
 */
export function rewriteSource(text, { file = '<source>' } = {}) {
  let program;
  try {
    program = parseAst(text);
  } catch (err) {
    throw new Refusal(file, 1, 1, `does not parse: ${err.message}`);
  }
  const analysis = analyze(program);
  const counts = zeroCounts();
  const refusals = [];
  const edits = collectEdits({ text, program, analysis, counts, refusals, file });
  // A refusal stops the run, so there is no rewritten source to check: report what was found and leave
  // the text as it is rather than pile the leftovers of an abandoned rewrite on top.
  if (refusals.length > 0) return { code: text, counts, refusals };

  const code = applyEdits(text, edits);
  try {
    parseAst(code);
  } catch (err) {
    const at = locate(code, err.pos ?? 0);
    refusals.push(new Refusal(file, at.line, at.column, `the rewritten source does not parse: ${err.message}`));
    return { code: text, counts, refusals };
  }

  let left;
  try {
    left = listedFormsLeft(new Map([[file, code]]));
  } catch (err) {
    refusals.push(new Refusal(file, 1, 1, `the rewritten source cannot be checked: ${err.message}`));
    return { code: text, counts, refusals };
  }
  for (const finding of left) {
    refusals.push(
      new Refusal(file, finding.line, finding.column, `a listed form is left after the rewrite: ${finding.message}`),
    );
  }
  return { code, counts, refusals };
}

/**
 * Every rewrite in the program as one flat list of non-overlapping edits, applied to the source in
 * order. A statement-level edit (R3, R4, R5) carries its whole expansion, the R1/R2 rewrites and the
 * statement expansions nested inside it included, so only the outermost edits reach this list.
 */
function collectEdits({ text, program, analysis, counts, refusals, file }) {
  const undefinedBound = undefinedBindingExists(analysis, text, file, refusals);
  const unary = collectUnary(program, { text, counts, refusals, file, undefinedBound });
  const state = { text, counts, unary, refusals, file, edits: [] };
  const statementEdits = processList(program.body, state).sort((a, b) => a.start - b.start);
  // An R1/R2 rewrite inside a statement expansion is already part of that expansion's text, so only
  // the ones the expansions do not cover reach the file.
  const outside = [];
  let next = 0;
  for (const edit of unary) {
    while (next < statementEdits.length && statementEdits[next].end <= edit.start) next += 1;
    const host = statementEdits[next];
    if (host && edit.start >= host.start && edit.end <= host.end) continue;
    outside.push(edit);
  }
  return [...outside, ...statementEdits].sort((a, b) => a.start - b.start);
}

/**
 * Whether R2 may not run here: R2 turns `void 0` into the identifier `undefined`, which is only the
 * global while nothing binds that name. The check is per file, stricter than per site and fail-closed —
 * the same rule the fidelity check's normaliser follows — so one binding anywhere refuses every R2 site.
 */
function undefinedBindingExists(analysis, text, file, refusals) {
  if (!analysis.bindings.some((candidate) => candidate.name === 'undefined')) return false;
  const declaring = [...analysis.declarations.keys()].find((node) => node.name === 'undefined');
  const at = declaring ? locate(text, declaring.start) : { line: 1, column: 1 };
  refusals.push(
    new Refusal(file, at.line, at.column, 'a binding named `undefined` exists; every R2 site in this file is refused'),
  );
  return true;
}

/** R1 and R2 everywhere: they apply in any expression position and never change a statement's shape. */
function collectUnary(program, { text, counts, refusals, file, undefinedBound }) {
  const found = [];
  const visit = (node) => {
    const rewrite = unaryRewrite(node);
    if (rewrite) {
      if (rewrite.kind === 'R2' && undefinedBound) {
        const at = locate(text, node.start);
        refusals.push(
          new Refusal(
            file,
            at.line,
            at.column,
            'R2 refused: a binding named `undefined` exists, so `void 0` here is not the global',
          ),
        );
      } else {
        counts[rewrite.kind] += 1;
        found.push({ start: node.start, end: node.end, text: padded(rewrite.text, text, node) });
      }
    }
    for (const child of childrenOf(node)) visit(child);
  };
  visit(program);
  return found;
}

/**
 * Token safety: a replacement that would fuse with an identifier on either side gets a space, so
 * `typeof!0` becomes `typeof true` and not `typeoftrue`. The formatter tidies the spacing afterwards.
 */
function padded(replacement, text, node) {
  const before = node.start > 0 && IDENTIFIER_CHARACTER.test(text[node.start - 1]);
  const after = node.end < text.length && IDENTIFIER_CHARACTER.test(text[node.end]);
  return `${before ? ' ' : ''}${replacement}${after ? ' ' : ''}`;
}

/** The listed form an expression statement asks for, or null. */
function listedForm(statement) {
  if (statement.type !== 'ExpressionStatement') return null;
  const expression = statement.expression;
  if (expression.type === 'SequenceExpression') return 'R3';
  if (isLogicalAnd(expression)) return 'R4';
  if (expression.type === 'ConditionalExpression') return 'R5';
  return null;
}

/** Every statement of one statement list, processed: the edits they contribute, in source order. */
function processList(list, state) {
  const edits = [];
  for (const statement of list) edits.push(...processStatement(statement, 'list', state));
  return edits;
}

/**
 * One statement in a `list`, `sole` or `label` position. A listed form in a rewritable position becomes
 * one edit carrying its whole expansion; anything else contributes the edits of the statement lists
 * nested inside it. A sole body is wrapped in braces whatever it expands to, R3 included, so an `else`
 * can never bind to the inner `if` (research R2, WP01's note on block wrapping). A labelled body keeps
 * a sequence as it is; `&&` and `?:` are block-wrapped there for the same dangling-`else` reason.
 */
function processStatement(statement, kind, state) {
  const nested = [];
  const found = [];
  collectStatementLists(statement, found);
  for (const entry of found) {
    const inner =
      entry.kind === 'list' ? processList(entry.list, state) : processStatement(entry.list[0], entry.kind, state);
    nested.push(...inner);
  }
  const form = listedForm(statement);
  if (!form || (kind === 'label' && form === 'R3')) return nested;
  if (hasCommentInside(state.text, statement)) {
    const at = locate(state.text, statement.start);
    state.refusals.push(
      new Refusal(state.file, at.line, at.column, 'comment inside a rewritten statement; rewrite it by hand'),
    );
    return nested;
  }
  const expansion = statementsOf(statement.expression, { ...state, edits: nested });
  const body = expansion.text;
  return [{ start: statement.start, end: statement.end, text: kind === 'list' ? body : `{ ${body} }` }];
}

/**
 * The statements an expression expands to, as text — contracts/syntax-rewrites.md, S(X): a sequence
 * becomes its elements in order, `&&` an `if`, `?:` an if/else, anything else `X;`. `if` says the
 * expansion is exactly one `if` statement, which is what makes an alternate an `else if`.
 */
function statementsOf(expression, state) {
  if (expression.type === 'SequenceExpression') {
    state.counts.R3 += 1;
    const parts = expression.expressions.map((element) => statementsOf(element, state));
    return { text: parts.map((part) => part.text).join(' '), if: parts.length === 1 && parts[0].if };
  }
  if (isLogicalAnd(expression)) {
    state.counts.R4 += 1;
    return { text: ifText(expression, state), if: true };
  }
  if (expression.type === 'ConditionalExpression') {
    state.counts.R5 += 1;
    return { text: ifText(expression, state), if: true };
  }
  const text = renderRange(expression, state);
  return { text: `${STATEMENT_START_HAZARD.test(text) ? `(${text})` : text};`, if: false };
}

/** `if (a) { … }` for `&&`, `if (a) { … } else …` for `?:`; the alternate is an `else if` when S(C) is one `if`. */
function ifText(expression, state) {
  if (isLogicalAnd(expression)) {
    return `if (${renderRange(expression.left, state)}) { ${statementsOf(expression.right, state).text} }`;
  }
  const consequent = statementsOf(expression.consequent, state).text;
  const alternate = statementsOf(expression.alternate, state);
  const tail = alternate.if ? `else ${alternate.text}` : `else { ${alternate.text} }`;
  return `if (${renderRange(expression.test, state)}) { ${consequent} } ${tail}`;
}

/**
 * The source of `expression` with every rewrite nested inside it applied. Only the outermost edits
 * within the range are applied: an edit inside another edit is already part of that edit's text. An R1/R2
 * rewrite that covers the whole range replaces it — the unary is the operand itself (`!0` as a whole `&&`
 * test, a whole `?:` branch or a whole sequence element), and dropping it would leave a listed form the
 * run then refuses.
 */
function renderRange(expression, state) {
  const { start, end } = expression;
  const whole = state.unary.find((edit) => edit.start === start && edit.end === end);
  if (whole) return whole.text;
  const inside = (edit) => edit.start >= start && edit.end <= end && (edit.start !== start || edit.end !== end);
  const chosen = [...(state.edits ?? []), ...state.unary].filter(inside).sort((a, b) => a.start - b.start);
  let out = '';
  let cursor = start;
  for (const edit of chosen) {
    if (edit.start < cursor) continue; // inside an edit applied just before this one
    out += state.text.slice(cursor, edit.start) + edit.text;
    cursor = edit.end;
  }
  return out + state.text.slice(cursor, end);
}

/** Apply non-overlapping edits, earliest first. */
function applyEdits(text, edits) {
  let out = '';
  let cursor = 0;
  for (const edit of edits) {
    // A statement expansion carries the rewrites nested inside it, so the edits that reach here never
    // overlap. An overlap would mean the walk missed one, and guessing which half to keep is not an
    // option: stop, write nothing, and report the offset.
    if (edit.start < cursor) {
      throw new Error(`internal: overlapping rewrites at offset ${edit.start}, after a rewrite ending at ${cursor}`);
    }
    out += text.slice(cursor, edit.start) + edit.text;
    cursor = edit.end;
  }
  return out + text.slice(cursor);
}

// ---------------------------------------------------------------------------------------------
// The CLI
// ---------------------------------------------------------------------------------------------

function readOrFail(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch (err) {
    throw new UsageError(`${path} could not be read: ${err.message}\n${USAGE}`);
  }
}

function main(argv) {
  const options = parseArgs(argv, { usage: USAGE, flags: ['dry-run', 'no-format', 'no-verify'], positionals: true });
  if (options.positionals.length === 0) throw new UsageError(`name at least one file\n${USAGE}`);

  const originals = new Map();
  const written = new Map();
  const counts = zeroCounts();
  const refusals = [];
  for (const argument of options.positionals) {
    const text = readOrFail(resolve(argument));
    originals.set(resolve(argument), text);
    const result = rewriteSource(text, { file: argument });
    refusals.push(...result.refusals);
    for (const [key, count] of Object.entries(result.counts)) counts[key] += count;
    if (result.code !== text) written.set(resolve(argument), result.code);
  }

  if (refusals.length > 0) {
    printRefusals(refusals);
    process.stdout.write(`refused: ${refusals.length} finding(s); no file changed\n`);
    return 1;
  }

  process.stdout.write(
    `${REWRITE_LABELS.map(([key, label]) => `${label} ${counts[key]}`).join(', ')} in ` +
      `${written.size}/${options.positionals.length} file(s)\n`,
  );
  if (options.flags['dry-run']) {
    process.stdout.write('dry run: nothing written, nothing formatted, no fidelity check\n');
    return 0;
  }
  if (written.size === 0) return 0;
  if (!options.flags['no-format']) assertFormatable([...written.keys()]);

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
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    const usage = err instanceof UsageError;
    const refusal = err instanceof Refusal;
    if (refusal) printRefusals([err]);
    process.stderr.write(`${usage || refusal ? '' : 'rewrite-syntax: '}${err.message}\n`);
    process.exit(usage ? 2 : 1);
  }
}

#!/usr/bin/env node
// Renames bindings from a name map an agent supplied, scope-safely, and touches nothing but binding
// identifiers (FR-004, FR-005). The script never chooses a name: the map does (C-005, DM-01M961XNJYZNW627KVGSAQZ0KC).
// Property keys, member names, strings, template text, comments and labels keep their text, and a name the
// script cannot prove safe is refused, never guessed.
//
// The rules are contracts/restructure-scripts.md; the shorthand rule is research R5.
//
// Usage:
//   node scripts/restructure/rename-bindings.mjs --map <name-map.json> [--also <file>]...
//                                                [--dry-run] [--no-format] [--no-verify]
//     --map <file>   the name map (a transient file; never committed)
//     --also <file>  a file the rename reaches through an import or an export; repeatable
//     --dry-run      compute and report, write nothing (nothing is formatted or verified either)
//     --no-format    skip `biome format --write` (tests only)
//     --no-verify    skip the fidelity check (tests only)
//
// Name map:
//   { "file": "src/game/saltline.js", "sha256": "<of the file as read>",
//     "renames": [ { "at": "120:15", "from": "Bg", "to": "propLibrary" } ] }
//
// Library:
//   renameInSources(files: Map, map, { also }) → { files, counts, refusals }
//
// Exit codes: 0 success, 1 a refusal (no file changed), 2 a usage error. Every line and column is 1-based.

import { readdirSync, readFileSync } from 'node:fs';
import { posix, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'vite';
import { analyze } from '../derive-game-module.mjs';
import { locate } from '../game-fidelity.mjs';
import {
  assertFormatable,
  buildParents,
  commitOrRollBack,
  parseArgs,
  patternIdentifiers,
  printRefusals,
  REPO_ROOT,
  Refusal,
  sha256,
  UsageError,
} from './shared.mjs';

const USAGE =
  'usage: node scripts/restructure/rename-bindings.mjs --map <name-map.json> [--also <file>]... ' +
  '[--dry-run] [--no-format] [--no-verify]';

/** A new name must be an ASCII identifier and must not be a word JavaScript will not bind. */
const IDENTIFIER_NAME = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

const RESERVED_WORDS = new Set([
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'export',
  'extends',
  'finally',
  'for',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'new',
  'return',
  'super',
  'switch',
  'this',
  'throw',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  // Reserved in strict mode, which every game module is.
  'implements',
  'interface',
  'let',
  'package',
  'private',
  'protected',
  'public',
  'static',
  'yield',
  'await',
  'enum',
  // Keywords that are literals, never identifier names.
  'null',
  'true',
  'false',
]);

/** Names the script will not bind: the globals a rename would silently shadow or replace. */
const FORBIDDEN_NAMES = new Set(['undefined', 'NaN', 'Infinity', 'arguments', 'eval']);

const POSITION = /^([0-9]+):([0-9]+)$/;

function zeroCounts() {
  return { bindings: 0, occurrences: 0, shorthand: 0 };
}

// ---------------------------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------------------------

/**
 * A parsed source and everything derived from it: the program, the host the scope analyser walks (the
 * IIFE body of a generated module, the program itself otherwise), its analysis and its parent map.
 */
function openSource(label, source) {
  const program = parseAst(source);
  const host = iifeBody(program) ?? program;
  return { label, source, program, host, analysis: analyze(host), parents: buildParents(host) };
}

/**
 * The body of the generated module's arrow IIFE, or null. The game is one file until WP08 splits it, and
 * the name report the maps come from analyses that body, so `at` positions resolve against the same host.
 */
function iifeBody(program) {
  const statements = program.body;
  if (statements.length === 0) return null;
  const last = statements[statements.length - 1];
  if (last.type !== 'ExpressionStatement') return null;
  const call = last.expression;
  if (call.type !== 'CallExpression' || call.arguments.length !== 0) return null;
  const callee = call.callee;
  if (callee.type !== 'ArrowFunctionExpression' || callee.body.type !== 'BlockStatement') return null;
  return statements.slice(0, -1).every((statement) => statement.type === 'ImportDeclaration') ? callee.body : null;
}

/** Byte offset of 1-based `line`, `column`. */
function offsetOf(source, line, column) {
  const starts = [0];
  for (let index = 0; index < source.length; index++) if (source[index] === '\n') starts.push(index + 1);
  if (line > starts.length) return source.length;
  return starts[line - 1] + column - 1;
}

/** Resolve a relative import specifier the way the fidelity check does. */
function resolveSpecifier(from, specifier) {
  return posix.normalize(posix.join(posix.dirname(from), specifier));
}

// ---------------------------------------------------------------------------------------------
// The map
// ---------------------------------------------------------------------------------------------

function mapProblem(refusals, label, message) {
  refusals.push(new Refusal(label, 1, 1, message));
}

/** The map's shape, its file and its hash. Returns the entries, or an empty list once it refused. */
function readMap(ctx, map) {
  const { files, refusals } = ctx;
  if (!map || typeof map !== 'object' || Array.isArray(map)) {
    mapProblem(refusals, '<map>', 'the name map is not an object');
    return [];
  }
  if (typeof map.file !== 'string' || map.file === '') {
    mapProblem(refusals, '<map>', 'the name map has no "file"');
    return [];
  }
  if (!files.has(map.file)) {
    mapProblem(refusals, map.file, 'the name map names a file this run does not carry');
    return [];
  }
  if (typeof map.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(map.sha256)) {
    mapProblem(refusals, map.file, 'the name map has no "sha256" of the file as read');
    return [];
  }
  if (sha256(files.get(map.file)) !== map.sha256) {
    mapProblem(refusals, map.file, 'the map was made for another version of the file (sha256 does not match)');
    return [];
  }
  if (!Array.isArray(map.renames)) {
    mapProblem(refusals, map.file, 'the name map has no "renames" list');
    return [];
  }
  const entries = [];
  map.renames.forEach((entry, index) => {
    const where = `renames[${index}]`;
    if (!entry || typeof entry !== 'object') {
      mapProblem(refusals, map.file, `${where} is not an object`);
      return;
    }
    for (const key of ['at', 'from', 'to']) {
      if (typeof entry[key] !== 'string' || entry[key] === '') {
        mapProblem(refusals, map.file, `${where} has no "${key}"`);
        return;
      }
    }
    if (!POSITION.test(entry.at)) {
      mapProblem(refusals, map.file, `${where}: "at" must be line:column, 1-based`);
      return;
    }
    if (!IDENTIFIER_NAME.test(entry.from)) {
      mapProblem(refusals, map.file, `${where}: "from" is not an identifier name`);
      return;
    }
    entries.push(entry);
  });
  return refusals.length === 0 ? entries : [];
}

/** Why `to` may not be bound, or null. */
function problemWithNewName(name) {
  if (!IDENTIFIER_NAME.test(name)) return `"${name}" is not an identifier name`;
  if (RESERVED_WORDS.has(name)) return `"${name}" is a reserved word`;
  if (FORBIDDEN_NAMES.has(name)) return `"${name}" is a global the script will not bind`;
  return null;
}

/** The declaring identifier a map entry points at, or null once it refused. */
function declaringIdentifierAt(ctx, label, entry) {
  const { refusals } = ctx;
  const match = POSITION.exec(entry.at);
  const line = Number(match[1]);
  const column = Number(match[2]);
  const run = runOf(ctx, label);
  const offset = offsetOf(run.source, line, column);
  for (const [node] of run.analysis.declarations) {
    if (node.start !== offset) continue;
    if (node.name === entry.from) return node;
    break;
  }
  refusals.push(new Refusal(label, line, column, `no declaring identifier named ${entry.from} at ${line}:${column}`));
  return null;
}

// ---------------------------------------------------------------------------------------------
// Occurrences
// ---------------------------------------------------------------------------------------------

/**
 * Every binding a function declaration stands for: the one in its own name scope, the one the scope
 * around it holds, and — for a declaration inside a block, where sloppy-mode Annex B.3.3 also writes an
 * enclosing `var` — any binding of that name on the way out to that scope. References outside the body
 * resolve through the outer ones, so renaming only the own-name binding would leave them behind.
 */
function functionDeclarationBindings(binding, name) {
  const bindings = [binding];
  const seen = new Set(bindings);
  for (let scope = binding.scope?.parent; scope; scope = scope.parent) {
    for (const candidate of [scope.lexical.get(name), scope.vars.get(name)]) {
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        bindings.push(candidate);
      }
    }
    if (scope.kind === 'function' || scope.kind === 'module') break;
  }
  return bindings;
}

/**
 * The bindings one declaring identifier stands for, and which one rename therefore moves as one: the one
 * the analysis holds for it, plus, for a function declaration, the ones the scope walk above adds. An
 * exported name is denoted by one of these, which is what decides whether a rename crosses a module.
 */
function bindingsOf(run, node) {
  const held = run.analysis.declarations.get(node);
  const bindings = new Set([held]);
  const parent = run.parents.get(node);
  if (parent?.type === 'FunctionDeclaration' && parent.id === node) {
    for (const binding of functionDeclarationBindings(held, node.name)) bindings.add(binding);
  }
  return bindings;
}

/**
 * Every occurrence of a binding: its declaring identifiers — a duplicated `var` declares twice — and
 * every reference resolved to it. A shorthand property is reported as the property, because the key and
 * the value are one node and the whole property has to be rewritten to keep the key's text.
 */
function occurrencesOf(ctx, label, node) {
  const run = runOf(ctx, label);
  const bindings = bindingsOf(run, node);
  const found = new Map();
  const add = (identifier) => {
    const property = shorthandPropertyOf(run, identifier);
    const key = property ? `${property.start}:${property.end}` : `${identifier.start}:${identifier.end}`;
    if (!found.has(key)) found.set(key, { identifier, property, shorthand: Boolean(property) });
  };
  // Every declaring identifier of the binding, so a duplicated `var` moves as one, and every reference
  // resolved to it.
  for (const [identifier, binding] of run.analysis.declarations) {
    if (bindings.has(binding)) add(identifier);
  }
  for (const reference of run.analysis.references) {
    if (bindings.has(reference.binding)) add(reference.node);
  }
  return [...found.values()];
}

/**
 * The shorthand property an identifier belongs to, or null. A pattern default wraps the identifier in an
 * `AssignmentPattern` (`{ a = 1 }`), so the walk stops at the first property it meets and reads its flag:
 * a value inside an ordinary `{ key: value }` property is never a shorthand.
 */
function shorthandPropertyOf(run, identifier) {
  let current = run.parents.get(identifier);
  while (current && current.type !== 'Property') current = run.parents.get(current);
  return current?.shorthand ? current : null;
}

/** The edits one binding needs in one file: the new name at every occurrence. */
function editsForBinding(ctx, label, node, to) {
  const run = runOf(ctx, label);
  return occurrencesOf(ctx, label, node).map((occurrence) => {
    if (!occurrence.shorthand) {
      return { start: occurrence.identifier.start, end: occurrence.identifier.end, text: to, shorthand: false };
    }
    const { identifier, property } = occurrence;
    // `{ from }` becomes `{ from: to }` and `{ from = d }` becomes `{ from: to = d }`: the key keeps the
    // old text, so the property name — which the game can observe — does not change (research R5). The
    // property node spans the property itself, the braces belong to the object, so the text carries no
    // braces; a pattern default is whatever follows the identifier inside the property.
    const tail = run.source.slice(identifier.end, property.end);
    return { start: property.start, end: property.end, text: `${identifier.name}: ${to}${tail}`, shorthand: true };
  });
}

// ---------------------------------------------------------------------------------------------
// Imports and exports
// ---------------------------------------------------------------------------------------------

/** The names a file exports, from `export <declaration>` and from `export { … }` lists. */
function exportedNames(run) {
  const names = new Map();
  for (const statement of run.host.body) {
    if (statement.type !== 'ExportNamedDeclaration') continue;
    if (statement.declaration) {
      const declaration = statement.declaration;
      if (declaration.type === 'VariableDeclaration') {
        for (const declarator of declaration.declarations) {
          for (const identifier of patternIdentifiers(declarator.id)) names.set(identifier.name, identifier);
        }
      } else if (
        (declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration') &&
        declaration.id
      ) {
        names.set(declaration.id.name, declaration.id);
      }
    } else {
      for (const specifier of statement.specifiers) names.set(specifier.local.name, specifier.local);
    }
  }
  return names;
}

/**
 * The bindings a file exports, by identity, cached per run. Deciding "this binding crosses a module
 * boundary" by name alone is wrong: an inner parameter or local that happens to carry an export's name is
 * a different binding, and renaming it is local — a minified game reuses short names in inner scopes all
 * the time. An `export { x }` list entry is a reference rather than a declaration, so its binding is read
 * from the analysis's references when the declarations do not hold it.
 */
function exportedBindings(ctx, label) {
  if (!ctx.exported.has(label)) {
    const run = runOf(ctx, label);
    const referenced = new Map();
    for (const reference of run.analysis.references) referenced.set(reference.node, reference.binding);
    const bindings = new Set();
    for (const identifier of exportedNames(run).values()) {
      const binding = run.analysis.declarations.get(identifier) ?? referenced.get(identifier);
      if (binding) bindings.add(binding);
    }
    ctx.exported.set(label, bindings);
  }
  return ctx.exported.get(label);
}

/** The import declaration of `label` that binds `node`, or null. */
function importDeclarationOf(ctx, label, node) {
  const run = runOf(ctx, label);
  for (const statement of run.host.body) {
    if (statement.type !== 'ImportDeclaration') continue;
    for (const specifier of statement.specifiers) if (specifier.local === node) return statement;
  }
  return null;
}

/**
 * Every file that imports `name` from `exporter`, with its specifier. Scans the sources the run carries;
 * the CLI carries the whole of `src/game/**`, so nothing that could import it is missed.
 */
function importersOf(ctx, exporter, name) {
  const found = [];
  for (const label of ctx.files.keys()) {
    if (label === exporter || !label.endsWith('.js')) continue;
    // A file that does not parse is not skipped silently: the run stops rather than rename past a file
    // it cannot read.
    const run = runOf(ctx, label);
    for (const statement of run.host.body) {
      if (statement.type !== 'ImportDeclaration') continue;
      if (resolveSpecifier(label, statement.source.value) !== exporter) continue;
      for (const specifier of statement.specifiers) {
        if (specifier.type === 'ImportSpecifier' && !specifier.computed && specifier.imported.name === name) {
          found.push({ label, statement, specifier });
        }
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------------------------------------
// Resolution preservation
// ---------------------------------------------------------------------------------------------

/**
 * The binding-relevant identifiers of a version, in source order: every declaring identifier and every
 * reference. A rename never reorders them, and a shorthand expansion only adds a key that is neither, so
 * the list of the renamed version pairs with this one by index.
 */
function identifierList(run) {
  const seen = new Map();
  for (const [node, binding] of run.analysis.declarations) seen.set(node, { node, binding, declaration: true });
  for (const reference of run.analysis.references) {
    if (seen.has(reference.node)) continue;
    seen.set(reference.node, { node: reference.node, binding: reference.binding, declaration: false });
  }
  return [...seen.values()].sort((a, b) => a.node.start - b.node.start || a.node.end - b.node.end);
}

/**
 * The capture and shadowing check (contracts/restructure-scripts.md): analyse the file before and after
 * the rename in memory and require that every identifier keeps its resolution. A binding before maps to
 * one binding after, across the whole file; a free name stays free with the same text. Anything else —
 * a name that becomes bound, a binding whose references now read something else, two bindings that came
 * to denote one — is a refusal at the identifier where it shows.
 */
function preservationRefusals(run, before, after, { label, from, to }) {
  const refusals = [];
  if (before.length !== after.length) {
    refusals.push(
      new Refusal(
        label,
        1,
        1,
        `renaming ${from} to ${to} changed the number of binding-relevant identifiers ` +
          `(${before.length} became ${after.length}); stop and ask`,
      ),
    );
    return refusals;
  }
  const forward = new Map();
  const backward = new Map();
  for (let index = 0; index < before.length; index++) {
    const left = before[index];
    const right = after[index];
    const at = locate(run.source, left.node.start);
    const where = `${at.line}:${at.column}`;
    if (left.declaration !== right.declaration) {
      refusals.push(
        new Refusal(
          label,
          at.line,
          at.column,
          `renaming ${from} to ${to} turned a ${left.declaration ? 'declaration' : 'reference'} into a ${right.declaration ? 'declaration' : 'reference'} at ${where}`,
        ),
      );
      continue;
    }
    if (!left.binding) {
      if (right.binding) {
        refusals.push(
          new Refusal(
            label,
            at.line,
            at.column,
            `renaming ${from} to ${to} would capture ${right.binding.name} at ${where}`,
          ),
        );
      } else if (left.node.name !== right.node.name) {
        refusals.push(
          new Refusal(
            label,
            at.line,
            at.column,
            `renaming ${from} to ${to} would change the free name "${left.node.name}" to "${right.node.name}" at ${where}`,
          ),
        );
      }
      continue;
    }
    if (!right.binding) {
      refusals.push(
        new Refusal(
          label,
          at.line,
          at.column,
          `renaming ${from} to ${to} would leave "${left.binding.name}" at ${where} reading nothing`,
        ),
      );
      continue;
    }
    const known = forward.get(left.binding);
    if (known && known !== right.binding) {
      refusals.push(
        new Refusal(
          label,
          at.line,
          at.column,
          `renaming ${from} to ${to} would capture/shadow ${left.binding.name} at ${where}: it already reads ${describe(known)}`,
        ),
      );
      continue;
    }
    const taken = backward.get(right.binding);
    if (taken && taken !== left.binding) {
      refusals.push(
        new Refusal(
          label,
          at.line,
          at.column,
          `renaming ${from} to ${to} would shadow ${taken.name} with ${left.binding.name} at ${where}`,
        ),
      );
      continue;
    }
    forward.set(left.binding, right.binding);
    backward.set(right.binding, left.binding);
  }
  return refusals;
}

function describe(binding) {
  return `"${binding.name}"`;
}

// ---------------------------------------------------------------------------------------------
// The rename (library)
// ---------------------------------------------------------------------------------------------

/**
 * Apply a name map to the sources in `files` (a `Map` of path → text) and return the new sources. Pure:
 * nothing is read or written. `also` lists the files a rename reaches through an import or an export;
 * an importer that is not listed is a refusal, and so is every capture or shadow the rename would cause.
 * A non-empty `refusals` means nothing may be written, and then `files` is returned unchanged.
 */
export function renameInSources(files, map, { also = [] } = {}) {
  const ctx = {
    files,
    cache: new Map(),
    exported: new Map(),
    refusals: [],
    also: new Set(also),
    mapFile: map?.file,
    touched: new Map(),
  };

  const entries = readMap(ctx, map);
  if (ctx.refusals.length > 0) return { files, counts: zeroCounts(), refusals: ctx.refusals };

  const plan = [];
  const claimed = new Map();
  for (const entry of entries) {
    const at = POSITION.exec(entry.at);
    const line = Number(at[1]);
    const column = Number(at[2]);
    const problem = problemWithNewName(entry.to);
    if (problem) {
      ctx.refusals.push(new Refusal(ctx.mapFile, line, column, `renaming to ${problem}`));
      continue;
    }
    const node = declaringIdentifierAt(ctx, ctx.mapFile, entry);
    if (!node) continue;
    const binding = runOf(ctx, ctx.mapFile).analysis.declarations.get(node);
    const known = claimed.get(binding);
    if (known) {
      // Two entries for one binding: harmless when they agree, a conflict when they do not.
      if (known.to !== entry.to) {
        ctx.refusals.push(
          new Refusal(ctx.mapFile, line, column, `two entries rename the same binding: ${known.to} and ${entry.to}`),
        );
      }
      continue;
    }
    claimed.set(binding, entry);
    plan.push({ entry, node, binding, label: ctx.mapFile });
  }
  if (ctx.refusals.length > 0) return { files, counts: zeroCounts(), refusals: ctx.refusals };

  /** The edits per file, and which rename each file was touched for (the refusal messages name it). */
  const edits = new Map();
  const addEdits = (label, list, item) => {
    const current = edits.get(label) ?? [];
    current.push(...list);
    edits.set(label, current);
    if (!ctx.touched.has(label)) ctx.touched.set(label, item);
  };

  for (const item of plan) {
    const { entry, node, label } = item;
    const binding = runOf(ctx, label).analysis.declarations.get(node);
    if (binding.kind === 'import') {
      // The declaration lives in the module the import names; the entry only points at one of its users.
      const exporter = exportingModuleOf(ctx, label, node);
      if (!exporter) continue;
      const declaring = exportedNames(runOf(ctx, exporter)).get(entry.from);
      if (!declaring) {
        ctx.refusals.push(new Refusal(exporter, 1, 1, `${exporter} does not export "${entry.from}"`));
        continue;
      }
      renameAcrossModule(ctx, { ...item, node: declaring, label: exporter }, addEdits);
    } else if ([...bindingsOf(runOf(ctx, label), node)].some((held) => exportedBindings(ctx, label).has(held))) {
      renameAcrossModule(ctx, item, addEdits);
    } else {
      addEdits(label, editsForBinding(ctx, label, node, entry.to), item);
    }
  }
  if (ctx.refusals.length > 0) return { files, counts: zeroCounts(), refusals: ctx.refusals };

  return applyRenames(ctx, plan, edits);
}

/** Run the parse cache: one parse and analysis per file per run. */
function runOf(ctx, label) {
  if (!ctx.cache.has(label)) ctx.cache.set(label, openSource(label, ctx.files.get(label)));
  return ctx.cache.get(label);
}

/** The file a `label`'s import of `node` names, or null once it refused. */
function exportingModuleOf(ctx, label, node) {
  const statement = importDeclarationOf(ctx, label, node);
  if (!statement) {
    ctx.refusals.push(new Refusal(label, 1, 1, 'the entry is not an import'));
    return null;
  }
  const target = resolveSpecifier(label, statement.source.value);
  if (!ctx.files.has(target)) {
    ctx.refusals.push(
      new Refusal(label, 1, 1, `"${statement.source.value}" does not resolve to a file this run carries`),
    );
    return null;
  }
  return target;
}

/**
 * Rename a binding a module exports: the declaration in the module, and the specifier and the references
 * in every importer that names it. The rename is refused unless every file it reaches — the module and
 * each importer — is covered by `--also` (or is the file the map names), and the resolution check then
 * runs on every one of them.
 */
function renameAcrossModule(ctx, item, addEdits) {
  const { label, node, entry } = item;
  const required = new Set([label]);
  for (const importer of importersOf(ctx, label, entry.from)) required.add(importer.label);
  const covered = new Set([...ctx.also, ctx.mapFile]);
  for (const file of required) {
    if (covered.has(file)) continue;
    ctx.refusals.push(
      new Refusal(
        file,
        1,
        1,
        `"${entry.from}" crosses a module boundary here; list the file with --also or the rename is refused`,
      ),
    );
  }
  if (ctx.refusals.length > 0) return;

  addEdits(label, editsForBinding(ctx, label, node, entry.to), item);
  for (const importer of importersOf(ctx, label, entry.from)) {
    // The parser gives `imported` and `local` two nodes over the same text; only the name says whether
    // the importer renamed it with `as`.
    if (importer.specifier.imported.name !== importer.specifier.local.name) {
      ctx.refusals.push(
        new Refusal(
          importer.label,
          1,
          1,
          `the import of "${entry.from}" renames it with "as"; that form is not allowed`,
        ),
      );
      continue;
    }
    addEdits(importer.label, editsForBinding(ctx, importer.label, importer.specifier.local, entry.to), item);
  }
}

/** Build the renamed sources in memory, then prove every file kept its resolutions. */
function applyRenames(ctx, plan, edits) {
  const { files, refusals } = ctx;
  const next = new Map(files);
  for (const [label, list] of edits) {
    const before = runOf(ctx, label);
    const sorted = [...list].sort((a, b) => a.start - b.start || a.end - b.end);
    let text = '';
    let cursor = 0;
    let broken = false;
    for (const edit of sorted) {
      if (edit.start < cursor) {
        refusals.push(new Refusal(label, 1, 1, `internal: overlapping renames at offset ${edit.start}`));
        broken = true;
        break;
      }
      text += before.source.slice(cursor, edit.start) + edit.text;
      cursor = edit.end;
    }
    if (broken) continue;
    next.set(label, text + before.source.slice(cursor));
  }
  if (refusals.length > 0) return { files, counts: zeroCounts(), refusals };

  const counts = zeroCounts();
  for (const [label, list] of edits) {
    counts.occurrences += list.length;
    counts.shorthand += list.filter((edit) => edit.shorthand).length;
    const before = runOf(ctx, label);
    let after;
    try {
      after = openSource(label, next.get(label));
    } catch (err) {
      refusals.push(new Refusal(label, 1, 1, `the renamed source does not parse: ${err.message}`));
      continue;
    }
    const item = ctx.touched.get(label);
    refusals.push(
      ...preservationRefusals(before, identifierList(before), identifierList(after), {
        label,
        from: item?.entry.from ?? '?',
        to: item?.entry.to ?? '?',
      }),
    );
  }
  if (refusals.length > 0) return { files, counts: zeroCounts(), refusals };

  counts.bindings = plan.length;
  return { files: next, counts, refusals };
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

/** How the run keys a file: the path relative to the repository, absolute when it is outside it. */
function labelFor(path) {
  const absolute = resolve(path);
  const inside = relative(REPO_ROOT, absolute);
  return inside.startsWith('..') ? absolute : inside;
}

/** Every JavaScript file under `src/game`, absolute paths in order: an importer of a renamed binding. */
function gameSources() {
  const directory = resolve(REPO_ROOT, 'src/game');
  const out = [];
  const walk = (current) => {
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const path = resolve(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.js')) out.push(path);
    }
  };
  walk(directory);
  return out;
}

function main(argv) {
  const options = parseArgs(argv, {
    usage: USAGE,
    flags: ['dry-run', 'no-format', 'no-verify'],
    values: ['map'],
    lists: ['also'],
  });
  if (!options.values.map) throw new UsageError(`--map is required\n${USAGE}`);

  const mapPath = resolve(options.values.map);
  let map;
  try {
    map = JSON.parse(readSource(mapPath));
  } catch (err) {
    throw new UsageError(`${options.values.map} is not readable JSON: ${err.message}\n${USAGE}`);
  }
  // The map's `file` and every `--also` are keyed the way the run keys its sources.
  map = typeof map?.file === 'string' ? { ...map, file: labelFor(map.file) } : map;
  const also = options.lists.also.map((path) => labelFor(path));

  // The whole game directory travels with the run: an importer the map does not name is a refusal, and
  // finding it means reading every file that could import the renamed binding.
  const files = new Map();
  for (const path of gameSources()) files.set(labelFor(path), readSource(path));
  // The map's file and every `--also`; the map itself is not a source. A file that cannot be read stays
  // out, and the map then refuses with "a file this run does not carry" rather than the run stopping on
  // the read. Both are labels by now, so the read resolves them the way the write does — against the
  // repository, not against the directory the command ran from.
  const wanted = [...(typeof map?.file === 'string' ? [map.file] : []), ...options.lists.also];
  for (const label of wanted) {
    if (files.has(label)) continue;
    try {
      files.set(label, readSource(resolve(REPO_ROOT, label)));
    } catch {
      // Left out on purpose; see above.
    }
  }

  const result = renameInSources(files, map, { also });
  if (result.refusals.length > 0) {
    printRefusals(result.refusals);
    process.stdout.write(`refused: ${result.refusals.length} finding(s); no file changed\n`);
    return 1;
  }

  const { counts } = result;
  process.stdout.write(
    `renamed ${counts.bindings} bindings, changed ${counts.occurrences} occurrences ` +
      `(${counts.shorthand} shorthand expansions)\n`,
  );
  if (options.flags['dry-run']) {
    process.stdout.write('dry run: nothing written, nothing formatted, no fidelity check\n');
    return 0;
  }

  const originals = new Map();
  const written = new Map();
  for (const [name, source] of files) {
    const next = result.files.get(name);
    if (next === undefined || next === source) continue;
    // A label inside the repository is relative to it, so the write resolves against REPO_ROOT and not
    // against the directory the command ran from.
    const absolute = resolve(REPO_ROOT, name);
    originals.set(absolute, source);
    written.set(absolute, next);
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
    process.stderr.write(`${usage || refusal ? '' : 'rename-bindings: '}${err.message}\n`);
    process.exit(usage ? 2 : 1);
  }
}

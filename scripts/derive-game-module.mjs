#!/usr/bin/env node
// Generator for src/game/saltline.js: the captured game script with the embedded three.js cut out and every
// reference to it rewritten onto the npm package. The rules live in
// kitty-specs/three-from-npm-01M937BE/contracts/game-module.md and this file follows them to the letter.
//
// NEVER hand-edit src/game/saltline.js. Change the generator and rerun it.
//
// Usage:
//   node scripts/derive-game-module.mjs [--commit <rev>] [--out <file>] [--check] [--verbose]
//     --commit <rev>  capture to derive from (default: DEFAULT_COMMIT from extract-capture.mjs)
//     --out <file>    where to write the module (default: src/game/saltline.js)
//     --check         write nothing; exit 0 when <out> already equals the derived bytes, else 1
//     --verbose       print the report: counts, the top renames and the removed statement ranges
//
// Every rule is fail-closed: anything the contract does not describe raises DeriveError and writes nothing.
// That is the FR-011 stop-and-ask, and it is never worked around.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'vite';
import { DEFAULT_COMMIT, extractParts, readCapture } from './extract-capture.mjs';

export const DEFAULT_OUT = 'src/game/saltline.js';

const MERGE_GEOMETRIES_MARKER = 'THREE.BufferGeometryUtils: .mergeGeometries()';
const MERGE_ATTRIBUTES_MARKER = 'THREE.BufferGeometryUtils: .mergeAttributes()';
const MERGE_GEOMETRIES_IMPORT = 'three/addons/utils/BufferGeometryUtils.js';
const NAMESPACE_IMPORT = 'three';
const NAMESPACE_ALIAS = 'THREE';
const MERGE_GEOMETRIES_ALIAS = 'mergeGeometries';
/** Bytes of a removed statement used as its "still present?" fingerprint. */
const MARKER_SLICE = 200;
/** Shortest removed-statement fingerprint worth searching for; shorter snippets can occur by chance. */
const MIN_MARKER_LENGTH = 64;
const SEPARATORS = new Set([';', '}', '{']);
const WHITESPACE = /^\s*$/;

/** Every fail-closed abort. The message names the binding, the statement and the offset. */
export class DeriveError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DeriveError';
  }
}

// ---------------------------------------------------------------------------------------------
// AST helpers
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

function forEachNode(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) forEachNode(child, visit);
    return;
  }
  if (typeof node.type !== 'string') return;
  visit(node);
  for (const { child } of childrenOf(node)) forEachNode(child, visit);
}

/** Map from every node to the node that contains it.
 * Iterative on purpose: the capture nests its minified functions hundreds of levels deep, and the
 * recursive walk overflows the stack at that depth (review cycle 5, found while fixing the Annex B
 * block-function check — the overflow was silently swallowed and left nodes without parents). */
function buildParents(root) {
  const parents = new Map();
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    for (const { child } of childrenOf(node)) {
      parents.set(child, node);
      stack.push(child);
    }
  }
  return parents;
}

/** Every name a binding pattern introduces. */
function patternNames(pattern) {
  const names = [];
  const visit = (node) => {
    if (!node) return;
    if (node.type === 'Identifier') {
      names.push(node.name);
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
  return names;
}

/** Every `Identifier` node a binding pattern introduces, in the same order and with the same traversal
 * as `patternNames`. Used where the declaring node itself matters, not just its name. */
function patternIdentifiers(pattern) {
  const nodes = [];
  const visit = (node) => {
    if (!node) return;
    if (node.type === 'Identifier') {
      nodes.push(node);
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
  return nodes;
}

/** Names a top-level statement declares. */
function declaredNames(statement) {
  if (statement.type === 'VariableDeclaration') {
    return statement.declarations.flatMap((declarator) => patternNames(declarator.id));
  }
  if (statement.type === 'FunctionDeclaration' || statement.type === 'ClassDeclaration') {
    return statement.id ? [statement.id.name] : [];
  }
  return [];
}

function range(from, to) {
  const out = [];
  for (let index = from; index <= to; index++) out.push(index);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Scopes
// ---------------------------------------------------------------------------------------------

function createScope(kind, parent) {
  return { kind, parent, vars: new Map(), lexical: new Map() };
}

function lookup(scope, name) {
  for (let current = scope; current; current = current.parent) {
    if (current.lexical.has(name)) return current.lexical.get(name);
    if (current.vars.has(name)) return current.vars.get(name);
  }
  return null;
}

function declare(target, name, binding) {
  if (!target.has(name)) target.set(name, binding);
}

// ---------------------------------------------------------------------------------------------
// Reference collection
// ---------------------------------------------------------------------------------------------

/** Positions where an Identifier is not a reference at all. */
function isNonReference(node, parent) {
  if (!parent) return false;
  if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) return true;
  if (
    (parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') &&
    parent.key === node &&
    !parent.computed &&
    !parent.shorthand
  ) {
    return true;
  }
  if (parent.type === 'LabeledStatement' && parent.label === node) return true;
  if ((parent.type === 'BreakStatement' || parent.type === 'ContinueStatement') && parent.label === node) return true;
  if (parent.type === 'MetaProperty') return true;
  if (parent.type === 'VariableDeclarator' && parent.id === node) return true;
  if (parent.type === 'CatchClause' && parent.param === node) return true;
  if (
    (parent.type === 'FunctionDeclaration' ||
      parent.type === 'FunctionExpression' ||
      parent.type === 'ClassDeclaration' ||
      parent.type === 'ClassExpression') &&
    parent.id === node
  ) {
    return true;
  }
  if (Array.isArray(parent.params) && parent.params.includes(node)) return true;
  return (
    (parent.type === 'ImportSpecifier' ||
      parent.type === 'ImportDefaultSpecifier' ||
      parent.type === 'ImportNamespaceSpecifier') &&
    parent.local === node
  );
}

/**
 * The member expressions that are write targets: the assignment/update/for-in/for-of left or `delete`
 * operand, or a member leaf of a destructuring-assignment target. A member expression is a leaf here —
 * the target chain ends at the object, so there is nothing deeper to mark.
 */
function collectWriteTargetMembers(root) {
  const members = new Set();
  /** The target of a write: a member expression leaf is a write target; patterns recurse. */
  const markTarget = (node) => {
    if (!node) return;
    // `delete lt?.Vector3` wraps the member in a ChainExpression (review cycle 4): the operand of the
    // write is the member itself, optional chaining or not.
    if (node.type === 'ChainExpression') {
      markTarget(node.expression);
      return;
    }
    if (node.type === 'MemberExpression') {
      members.add(node);
      return;
    }
    if (node.type === 'ObjectPattern') {
      for (const prop of node.properties) {
        if (prop.computed) mark(prop.key);
        markTarget(prop.type === 'RestElement' ? prop.argument : prop.value);
      }
      return;
    }
    if (node.type === 'ArrayPattern') {
      for (const element of node.elements) markTarget(element);
      return;
    }
    if (node.type === 'RestElement') {
      markTarget(node.argument);
      return;
    }
    if (node.type === 'AssignmentPattern') {
      markTarget(node.left);
      mark(node.right);
    }
  };
  /** An expression: scan it for write positions. */
  const mark = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) mark(child);
      return;
    }
    if (typeof node.type !== 'string') return;
    if (node.type === 'UpdateExpression') {
      markTarget(node.argument);
      return;
    }
    if (node.type === 'AssignmentExpression') {
      markTarget(node.left);
      mark(node.right);
      return;
    }
    if (node.type === 'ForInStatement' || node.type === 'ForOfStatement') {
      if (node.left.type !== 'VariableDeclaration') markTarget(node.left);
      mark(node.right);
      mark(node.body);
      return;
    }
    if (node.type === 'UnaryExpression' && node.operator === 'delete') {
      markTarget(node.argument);
      return;
    }
    for (const { child } of childrenOf(node)) mark(child);
  };
  for (const statement of root.body) mark(statement);
  return members;
}

/** The shape a reference takes; this is what decides whether the contract allows a rename here. */
function describeUse(node, parent, writeTargetMembers) {
  if (!parent) return 'read';
  if (parent.type === 'Property' && parent.shorthand && (parent.value === node || parent.key === node)) {
    return 'shorthand';
  }
  if (parent.type === 'AssignmentExpression' && parent.left === node) return 'write';
  if (parent.type === 'UpdateExpression' && parent.argument === node) return 'write';
  if ((parent.type === 'ForInStatement' || parent.type === 'ForOfStatement') && parent.left === node) return 'write';
  if (parent.type === 'MemberExpression' && parent.object === node) {
    // The object of a member expression that is itself a write target (review cycle 3): `lt.Vector3=1`,
    // `delete lt.Vector3`, `[lt.Vector3]=[1]` … write through the binding, they never just read it.
    if (writeTargetMembers.has(parent)) return 'member-write';
    return parent.computed ? 'member-computed' : 'member-object';
  }
  if (parent.type === 'Property' && parent.value === node) return 'property-value';
  if (parent.type === 'CallExpression' && parent.callee === node) return 'call-callee';
  if (parent.type === 'NewExpression' && parent.callee === node) return 'new-callee';
  return 'read';
}

/**
 * Walk `root` (a Program, or the IIFE body BlockStatement), build its scopes and record every identifier
 * reference with the form it appears in. Binding patterns contribute bindings, never references; their
 * default values and computed keys are still walked as expressions. `removedNames`, when given, names the
 * bindings the derivation removes; the Annex B block-function check only fires for those.
 * The result carries `declarations`, a map from every declaring `Identifier` node to the binding its
 * scope holds, so a caller can go from the identifier a rewrite produced back to its binding.
 */
export function analyze(root, removedNames = null) {
  const parents = buildParents(root);
  const top = createScope(root.type === 'Program' ? 'module' : 'function', null);
  const references = [];
  const bindings = [];
  const declarations = new Map();
  const state = { stmt: -1 };
  const writeTargetMembers = collectWriteTargetMembers(root);

  const bind = (scope, name, kind, node = null) => {
    const binding = { name, scope, kind, topLevel: scope === top, stmt: state.stmt };
    bindings.push(binding);
    const target = kind === 'lexical' || kind === 'import' ? scope.lexical : scope.vars;
    declare(target, name, binding);
    // A name declared twice in one scope keeps the first binding (`var a; var a;`, or a `let` both
    // `predeclare`d and walked). The map must point at the binding the scope actually holds, never at a
    // duplicate that `declare` discarded, so one name in one scope is always one binding.
    if (node) declarations.set(node, target.get(name));
    return binding;
  };
  const record = (node, binding, use) => {
    const parent = parents.get(node) ?? null;
    references.push({
      name: node.name,
      node,
      parent,
      binding,
      use: use ?? describeUse(node, parent, writeTargetMembers),
      stmt: state.stmt,
    });
  };

  /** Register the `var` and function declarations that hoist into `scope` from `body`.
   * Stops at every var-scope boundary: nested function, arrow and class expressions, and class static
   * blocks (a `static {}` is a function-like boundary whose `var`s belong to it alone, review cycle 4).
   * `walk` hoists each of those bodies when it reaches it. */
  const hoist = (body, scope) => {
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (const child of node) visit(child);
        return;
      }
      if (typeof node.type !== 'string') return;
      if (node.type === 'FunctionDeclaration') {
        if (node.id) bind(scope, node.id.name, 'function', node.id);
        return;
      }
      if (
        node.type === 'FunctionExpression' ||
        node.type === 'ClassExpression' ||
        node.type === 'ArrowFunctionExpression' ||
        node.type === 'StaticBlock'
      ) {
        return;
      }
      if (node.type === 'VariableDeclaration' && node.kind === 'var') {
        for (const declarator of node.declarations) {
          for (const identifier of patternIdentifiers(declarator.id)) {
            bind(scope, identifier.name, 'var', identifier);
          }
        }
      }
      for (const { child } of childrenOf(node)) visit(child);
    };
    visit(body);
  };

  /** Pre-declare the lexical names (`let`, `const`, `class`, function declarations) that the statements of a
   * statement list introduce, so a reference before the declaration resolves to it and not outward (the
   * temporal dead zone is still a runtime error, never a reason to rename). Nested blocks and function
   * bodies own their own declarations and are not scanned here. */
  const predeclare = (statements, scope) => {
    for (const statement of statements) {
      if (statement.type === 'VariableDeclaration' && statement.kind !== 'var') {
        for (const declarator of statement.declarations) {
          for (const identifier of patternIdentifiers(declarator.id)) {
            bind(scope, identifier.name, 'lexical', identifier);
          }
        }
      } else if (statement.type === 'FunctionDeclaration' || statement.type === 'ClassDeclaration') {
        // The binding is kept on the node so the Annex B check can tell this declaration's own block
        // binding apart from a lexical shadow of the same name in a scope further out (review cycle 6).
        if (statement.id) statement._predeclaredBinding = bind(scope, statement.id.name, 'lexical', statement.id);
      }
    }
  };
  hoist(root, top);

  /** Review cycle 5: a `function` declaration that is not directly in a function body, static-block body
   * or the IIFE body is a block-level function. The capture is a plain sloppy-mode `<script>`, so Annex B.3.3
   * applies: when the block runs, such a declaration also assigns to the enclosing var binding of that name.
   * If that binding is a removed top-level name, the block function writes to a library binding, which
   * contract rule 6 rejects; renaming the later reads would silently change what they build. */
  const checkBlockFunction = (node, scope) => {
    if (!node.id) return;
    const name = node.id.name;
    // Review cycle 6: the test reads one parent edge off the declaration, never the declaration itself
    // (the first version started at the node and so never looked at any wrapper). A declaration is
    // block-level unless it sits directly in the IIFE body (`root`), in a class static block, or directly
    // in a function body. Everything else — a nested block, a `switch` case, an `if`/loop/`try` body, a
    // label — is a block, and Annex B.3.3 applies there. A missing parent edge fails closed.
    const parent = parents.get(node);
    if (!parent) {
      throw new DeriveError(
        `binding \`${name}\` at offset ${node.id.start}: the block-level function check found no parent ` +
          `for the declaration; stop and ask`,
      );
    }
    const grandparent = parents.get(parent);
    const inFunctionBody =
      parent.type === 'BlockStatement' &&
      grandparent !== undefined &&
      ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(grandparent.type);
    if (parent === root || parent.type === 'StaticBlock' || inFunctionBody) return;

    // The binding Annex B writes to: `hoist` put this block function into the var scope of the nearest
    // enclosing function, so walk the scope chain outward from `scope` (the scope `walk` holds for the
    // declaration) and stop at the first function-like scope. `predeclare` bound the declaration's own
    // name lexically in `scope`; that binding is the block function itself, not a shadow, so it is
    // skipped. Any other lexical binding of the name on the way out wins in the engines (verified in
    // Chromium and Node's vm): the declaration there is block-local, the outer `var` is never written,
    // and neither is anything a rename would touch. A binding that is not removed is left alone too:
    // the block function then writes to a binding the output keeps, exactly as the capture does.
    const own = node._predeclaredBinding;
    for (let current = scope; current; current = current.parent) {
      if (own && current.lexical.get(name) === own) continue;
      if (current.kind !== 'block') {
        const binding = current.vars.get(name) ?? null;
        if (binding?.topLevel && removedNames?.has(name)) {
          throw new DeriveError(
            `binding \`${binding.name}\` (statement ${binding.stmt}) is used as write at offset ${node.id.start} ` +
              `(sloppy-mode block function, Annex B.3.3): \`function ${name}(){…}\` inside a block, ` +
              `switch case or \`if\` body also assigns to the enclosing \`var\`; the contract allows only reads`,
          );
        }
        return;
      }
      if (current.lexical.has(name)) return;
    }
  };

  const walk = (node, scope) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Identifier') {
      const parent = parents.get(node);
      if (isNonReference(node, parent)) return;
      record(node, lookup(scope, node.name));
      return;
    }
    if (
      node.type === 'FunctionDeclaration' ||
      node.type === 'FunctionExpression' ||
      node.type === 'ArrowFunctionExpression'
    ) {
      if (node.type === 'FunctionDeclaration') checkBlockFunction(node, scope);
      const inner = createScope('function', scope);
      hoist(node.body, inner);
      for (const param of node.params) walkPattern(param, inner);
      if (node.id) bind(inner, node.id.name, 'lexical', node.id);
      if (node.body.type === 'BlockStatement') {
        predeclare(node.body.body, inner);
        for (const statement of node.body.body) walk(statement, inner);
      } else {
        walk(node.body, inner);
      }
      return;
    }
    if (node.type === 'ClassDeclaration') {
      rejectDecorators(node, 'class');
      if (node.id) bind(scope, node.id.name, 'lexical', node.id);
      walk(node.superClass, scope);
      walkClassBody(node.body, scope);
      return;
    }
    if (node.type === 'ClassExpression') {
      rejectDecorators(node, 'class');
      const inner = createScope('class', scope);
      if (node.id) bind(inner, node.id.name, 'lexical', node.id);
      walk(node.superClass, inner);
      walkClassBody(node.body, inner);
      return;
    }
    if (node.type === 'VariableDeclaration') {
      if (node.kind !== 'var') {
        for (const declarator of node.declarations) {
          for (const identifier of patternIdentifiers(declarator.id)) {
            bind(scope, identifier.name, 'lexical', identifier);
          }
        }
      }
      for (const declarator of node.declarations) {
        walkPatternDefaults(declarator.id, scope);
        walk(declarator.init, scope);
      }
      return;
    }
    if (node.type === 'VariableDeclarator') {
      walkPatternDefaults(node.id, scope);
      walk(node.init, scope);
      return;
    }
    if (node.type === 'StaticBlock') {
      // A class static block is a function-like boundary (review cycle 4): its `var`s and function
      // declarations belong to it alone and never hoist into the enclosing function.
      const inner = createScope('function', scope);
      hoist(node.body, inner);
      predeclare(node.body, inner);
      for (const statement of node.body) walk(statement, inner);
      return;
    }
    if (node.type === 'BlockStatement') {
      const inner = createScope('block', scope);
      predeclare(node.body, inner);
      for (const statement of node.body) walk(statement, inner);
      return;
    }
    if (node.type === 'ForStatement' || node.type === 'ForInStatement' || node.type === 'ForOfStatement') {
      const inner = createScope('block', scope);
      if (node.init?.type === 'VariableDeclaration') predeclare([node.init], inner);
      walk(node.init, inner);
      if (node.type === 'ForStatement') walk(node.test, inner);
      if (node.left) {
        // `for (let x of …)` declares through a VariableDeclaration left; a bare `for (x in …)` or a pattern
        // left without a declaration is a write position, never a new binding.
        if (node.left.type === 'VariableDeclaration') walk(node.left, inner);
        else walkTarget(node.left, inner);
      }
      walk(node.right, inner);
      if (node.type === 'ForStatement') walk(node.update, inner);
      walk(node.body, inner);
      return;
    }
    if (node.type === 'SwitchStatement') {
      const inner = createScope('block', scope);
      predeclare(
        node.cases.flatMap((switchCase) => switchCase.consequent),
        inner,
      );
      walk(node.discriminant, inner);
      for (const switchCase of node.cases) {
        walk(switchCase.test, inner);
        // Walk the case node itself, not just its statements, so a `SwitchCase` has a parent (a
        // block-level function in a case is an Annex B write target; review cycle 5).
        walk(switchCase, inner);
      }
      return;
    }
    if (node.type === 'SwitchCase') {
      for (const statement of node.consequent) walk(statement, scope);
      return;
    }
    if (node.type === 'CatchClause') {
      const inner = createScope('block', scope);
      // The param and the body share one scope (`catch(e){let e}` is allowed), but the body is still a
      // statement list: pre-declare its lexical names so a reference before a later `let`/`const`/`class`
      // resolves to it and not outward.
      predeclare(node.body.body, inner);
      walkPattern(node.param, inner);
      for (const statement of node.body.body) walk(statement, inner);
      return;
    }
    if (node.type === 'LabeledStatement') {
      walk(node.body, scope);
      return;
    }
    // Review cycle 4 (optional item, taken): `with` and a direct `eval()` can put a name in scope that no
    // scope tree shows, so a reference could resolve to something other than the binding this resolver
    // picks. Both are rejected rather than guessed at. Note also that Vite's `parseAst` does not report
    // strict-mode early errors, so the "parses as a module" self-check would not catch a `with` either.
    if (node.type === 'WithStatement') {
      throw new DeriveError(
        `\`with\` statements are not supported: name resolution is unsound (offset ${node.start}); stop and ask`,
      );
    }
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'eval') {
      throw new DeriveError(
        `direct eval() calls are not supported: name resolution is unsound (offset ${node.start}); stop and ask`,
      );
    }
    if (node.type === 'BreakStatement' || node.type === 'ContinueStatement' || node.type === 'MetaProperty') return;
    if (node.type === 'MemberExpression') {
      walk(node.object, scope);
      if (node.computed) walk(node.property, scope);
      return;
    }
    if (node.type === 'Property') {
      if (node.shorthand) {
        walk(node.value, scope);
        return;
      }
      if (node.computed) walk(node.key, scope);
      walk(node.value, scope);
      return;
    }
    if (node.type === 'MethodDefinition' || node.type === 'PropertyDefinition') {
      if (node.computed) walk(node.key, scope);
      walk(node.value, scope);
      return;
    }
    if (node.type === 'AssignmentExpression') {
      walkTarget(node.left, scope);
      walk(node.right, scope);
      return;
    }
    if (node.type === 'UpdateExpression') {
      walkTarget(node.argument, scope);
      return;
    }
    if (node.type === 'ImportDeclaration') {
      for (const specifier of node.specifiers) bind(scope, specifier.local.name, 'import', specifier.local);
      return;
    }
    for (const { child } of childrenOf(node)) walk(child, scope);
  };

  /** Decorators are a proposal `parseAst` accepts and this generator does not handle: never skip one
   * silently (review cycle 4). Class-level and element decorators are both rejected. */
  const rejectDecorators = (node, label = 'class body') => {
    if (!node.decorators?.length) return;
    const offset = node.decorators[0].start ?? node.start;
    throw new DeriveError(`${label}: decorators are not supported (offset ${offset}); stop and ask`);
  };

  const walkClassBody = (body, scope) => {
    if (!body) return;
    for (const element of body.body) {
      rejectDecorators(element, 'class body');
      if (element.type === 'StaticBlock') {
        // A static block is a statement list with its own block scope: walk it through `walk` so its
        // references are classified and its own lexical names shadow correctly (review cycle 3).
        walk(element, scope);
        continue;
      }
      if (element.computed) walk(element.key, scope);
      walk(element.value, scope);
    }
  };

  const walkPattern = (node, scope) => {
    if (!node) return;
    if (node.type === 'Identifier') {
      bind(scope, node.name, 'lexical', node);
      return;
    }
    if (node.type === 'ObjectPattern') {
      for (const prop of node.properties) {
        if (prop.computed) walk(prop.key, scope);
        walkPattern(prop.type === 'RestElement' ? prop.argument : prop.value, scope);
      }
      return;
    }
    if (node.type === 'ArrayPattern') {
      for (const element of node.elements) walkPattern(element, scope);
      return;
    }
    if (node.type === 'AssignmentPattern') {
      walkPattern(node.left, scope);
      walk(node.right, scope);
      return;
    }
    if (node.type === 'RestElement') walkPattern(node.argument, scope);
  };

  /** Walk a destructuring pattern's initialisers and computed keys, without recording its bindings. */
  const walkPatternDefaults = (pattern, scope) => {
    if (!pattern) return;
    if (pattern.type === 'Identifier') return;
    if (pattern.type === 'ObjectPattern') {
      for (const prop of pattern.properties) {
        if (prop.computed) walk(prop.key, scope);
        walkPatternDefaults(prop.type === 'RestElement' ? prop.argument : prop.value, scope);
      }
      return;
    }
    if (pattern.type === 'ArrayPattern') {
      for (const element of pattern.elements) walkPatternDefaults(element, scope);
      return;
    }
    if (pattern.type === 'AssignmentPattern') {
      walkPatternDefaults(pattern.left, scope);
      walk(pattern.right, scope);
      return;
    }
    if (pattern.type === 'RestElement') walkPatternDefaults(pattern.argument, scope);
  };

  /** Walk the target of an assignment or update. Every leaf identifier is a write reference against the
   * names already in scope: destructuring assignment never binds. Defaults and computed keys are walked as
   * expressions and a MemberExpression leaf is a normal expression. */
  const walkTargetPattern = (pattern, scope) => {
    if (!pattern) return;
    if (pattern.type === 'Identifier') {
      record(pattern, lookup(scope, pattern.name), 'write');
      return;
    }
    if (pattern.type === 'ObjectPattern') {
      for (const prop of pattern.properties) {
        if (prop.computed) walk(prop.key, scope);
        walkTargetPattern(prop.type === 'RestElement' ? prop.argument : prop.value, scope);
      }
      return;
    }
    if (pattern.type === 'ArrayPattern') {
      for (const element of pattern.elements) walkTargetPattern(element, scope);
      return;
    }
    if (pattern.type === 'AssignmentPattern') {
      walkTargetPattern(pattern.left, scope);
      walk(pattern.right, scope);
      return;
    }
    if (pattern.type === 'RestElement') {
      walkTargetPattern(pattern.argument, scope);
      return;
    }
    walk(pattern, scope);
  };

  const walkTarget = (node, scope) => {
    if (!node) return;
    if (node.type === 'ObjectPattern' || node.type === 'ArrayPattern' || node.type === 'RestElement') {
      walkTargetPattern(node, scope);
      return;
    }
    walk(node, scope);
  };

  if (root.type === 'Program') {
    predeclare(root.body, top);
    for (const statement of root.body) walk(statement, top);
  } else {
    predeclare(root.body, top);
    root.body.forEach((statement, index) => {
      state.stmt = index;
      walk(statement, top);
    });
  }

  return { top, references, bindings, declarations };
}

// ---------------------------------------------------------------------------------------------
// Capture structure
// ---------------------------------------------------------------------------------------------

function unwrapParentheses(node) {
  let current = node;
  while (current && current.type === 'ParenthesizedExpression') current = current.expression;
  return current;
}

function checkShape(program) {
  if (program.body.length !== 1) {
    throw new DeriveError(`unexpected bundle shape: expected one statement, found ${program.body.length}`);
  }
  const statement = program.body[0];
  if (statement.type !== 'ExpressionStatement') {
    throw new DeriveError(`unexpected bundle shape: expected an ExpressionStatement, found ${statement.type}`);
  }
  const call = unwrapParentheses(statement.expression);
  if (call?.type !== 'CallExpression') {
    throw new DeriveError('unexpected bundle shape: the statement is not a call expression');
  }
  if (call.arguments.length !== 0) {
    throw new DeriveError(`unexpected bundle shape: the IIFE call takes ${call.arguments.length} arguments`);
  }
  const callee = unwrapParentheses(call.callee);
  if (callee?.type !== 'ArrowFunctionExpression' || callee.body.type !== 'BlockStatement') {
    throw new DeriveError('unexpected bundle shape: the callee is not an arrow function with a block body');
  }
  return { body: callee.body };
}

function findHelpers(statements) {
  let defineName = null;
  let exportHelperName = null;
  for (const statement of statements) {
    if (statement.type !== 'VariableDeclaration' || statement.declarations.length !== 1) continue;
    const declarator = statement.declarations[0];
    const init = declarator.init;
    if (!init || declarator.id.type !== 'Identifier') continue;
    if (!defineName && init.type === 'MemberExpression' && !init.computed && init.property.name === 'defineProperty') {
      defineName = declarator.id.name;
      continue;
    }
    if (!exportHelperName && defineName && isExportHelper(init, defineName)) exportHelperName = declarator.id.name;
  }
  if (!defineName) throw new DeriveError('missing esbuild helper: no `var <name>=Object.defineProperty` declaration');
  if (!exportHelperName) {
    throw new DeriveError(`missing esbuild helper: no arrow function with a for-in over \`${defineName}\``);
  }
  return { defineName, exportHelperName };
}

function isExportHelper(init, defineName) {
  if (init.type !== 'ArrowFunctionExpression') return false;
  let sawLoop = false;
  let sawDefine = false;
  forEachNode(init.body, (node) => {
    if (node.type === 'ForInStatement' || node.type === 'ForOfStatement') sawLoop = true;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === defineName) {
      sawDefine = true;
    }
  });
  return sawLoop && sawDefine;
}

function findNamespace(statements, exportHelperName) {
  let namespaceName = null;
  let namespaceIndex = -1;
  let tableIndex = -1;
  let table = null;
  statements.forEach((statement, index) => {
    const init =
      statement.type === 'VariableDeclaration' && statement.declarations.length === 1
        ? statement.declarations[0].init
        : null;
    if (
      !namespaceName &&
      init?.type === 'ObjectExpression' &&
      init.properties.length === 0 &&
      statement.declarations[0].id.type === 'Identifier'
    ) {
      namespaceName = statement.declarations[0].id.name;
      namespaceIndex = index;
      return;
    }
    const call = statement.type === 'ExpressionStatement' ? statement.expression : null;
    if (
      namespaceName &&
      tableIndex === -1 &&
      call?.type === 'CallExpression' &&
      call.callee.type === 'Identifier' &&
      call.callee.name === exportHelperName &&
      call.arguments.length === 2 &&
      call.arguments[0].type === 'Identifier' &&
      call.arguments[0].name === namespaceName &&
      call.arguments[1].type === 'ObjectExpression'
    ) {
      tableIndex = index;
      table = call.arguments[1];
    }
  });
  if (!namespaceName) throw new DeriveError('missing three.js namespace: no `var <name>={}` declaration');
  if (!table) {
    throw new DeriveError(`missing three.js namespace: no \`${exportHelperName}(${namespaceName},{…})\` call`);
  }
  return { namespaceName, namespaceIndex, tableIndex, table };
}

function readExportTable(table, namespaceName) {
  const exportOf = new Map();
  for (const property of table.properties) {
    const key =
      property.key?.type === 'Identifier'
        ? property.key.name
        : property.key?.type === 'Literal'
          ? String(property.key.value)
          : null;
    const value = property.value;
    const valid =
      property.type === 'Property' &&
      property.kind === 'init' &&
      !property.computed &&
      !property.shorthand &&
      key !== null &&
      value?.type === 'ArrowFunctionExpression' &&
      value.params.length === 0 &&
      value.body.type === 'Identifier';
    if (!valid) {
      throw new DeriveError(
        `namespace \`${namespaceName}\` getter table: unexpected property shape at offset ${property.start}`,
      );
    }
    if (exportOf.has(value.body.name)) {
      throw new DeriveError(`namespace \`${namespaceName}\` getter table: \`${value.body.name}\` is exported twice`);
    }
    exportOf.set(value.body.name, key);
  }
  if (exportOf.size === 0) throw new DeriveError(`namespace \`${namespaceName}\` getter table is empty`);
  return exportOf;
}

function findAddon(statements, from) {
  const found = { mergeGeometries: [], mergeAttributes: [] };
  statements.forEach((statement, index) => {
    if (index < from || statement.type !== 'FunctionDeclaration') return;
    const markers = new Set();
    forEachNode(statement, (node) => {
      if (node.type !== 'Literal' || typeof node.value !== 'string') return;
      if (node.value.startsWith(MERGE_GEOMETRIES_MARKER)) markers.add('mergeGeometries');
      if (node.value.startsWith(MERGE_ATTRIBUTES_MARKER)) markers.add('mergeAttributes');
    });
    for (const marker of markers) found[marker].push({ name: statement.id?.name, index });
  });
  for (const [kind, hits] of Object.entries(found)) {
    const marker = kind === 'mergeGeometries' ? MERGE_GEOMETRIES_MARKER : MERGE_ATTRIBUTES_MARKER;
    if (hits.length !== 1) {
      throw new DeriveError(`add-on: expected exactly one function carrying \`${marker}\`, found ${hits.length}`);
    }
  }
  const mergeGeometries = found.mergeGeometries[0];
  const mergeAttributes = found.mergeAttributes[0];
  if (!mergeGeometries.name || !mergeAttributes.name) {
    throw new DeriveError('add-on: the merge functions are not named declarations');
  }
  if (mergeGeometries.name === mergeAttributes.name) {
    throw new DeriveError('add-on: mergeGeometries and mergeAttributes resolved to the same function');
  }
  return { mergeGeometries, mergeAttributes };
}

// ---------------------------------------------------------------------------------------------
// Region checks
// ---------------------------------------------------------------------------------------------

function checkRegionClosure(references, context) {
  const { declaredAt, libraryStart, libraryEnd, exportOf, addonIndices } = context;
  const declaredInRegion = (index) => index >= libraryStart && index <= libraryEnd;
  for (const ref of references) {
    const binding = ref.binding;
    if (!binding?.topLevel) continue;
    const index = declaredAt.get(binding.name);
    if (index === undefined) continue;

    if (ref.stmt >= libraryStart && ref.stmt <= libraryEnd) {
      // The library must not depend on game code; anything declared before it is a kept helper.
      if (index > libraryEnd) {
        throw new DeriveError(
          `library statement ${ref.stmt} references game binding \`${binding.name}\` declared later at statement ${index}, ` +
            `at offset ${ref.node.start}`,
        );
      }
      continue;
    }
    if (addonIndices.has(ref.stmt) || !declaredInRegion(index)) continue;
    if (!exportOf.has(binding.name)) {
      throw new DeriveError(
        `game code references non-exported library binding \`${binding.name}\` at offset ${ref.node.start}`,
      );
    }
  }
}

function checkMergeAttributesScope(references, addon) {
  for (const ref of references) {
    if (ref.binding?.name !== addon.mergeAttributes.name || !ref.binding.topLevel) continue;
    if (ref.stmt === addon.mergeGeometries.index) continue;
    throw new DeriveError(
      `add-on: \`${addon.mergeAttributes.name}\` is referenced from statement ${ref.stmt} at offset ${ref.node.start}, ` +
        `not only from the mergeGeometries function`,
    );
  }
}

function checkReplacementCollisions(references, bindings, keptIndices, declaredAt) {
  for (const alias of [NAMESPACE_ALIAS, MERGE_GEOMETRIES_ALIAS]) {
    if (declaredAt.has(alias)) {
      throw new DeriveError(
        `collision: the capture declares \`${alias}\` at top level (statement ${declaredAt.get(alias)}); ` +
          `the rename would resolve to it`,
      );
    }
    for (const binding of bindings) {
      if (binding.name === alias && binding.stmt >= 0 && keptIndices.has(binding.stmt)) {
        throw new DeriveError(
          `collision: kept code declares \`${alias}\` at statement ${binding.stmt}; the rename would resolve to it`,
        );
      }
    }
    for (const ref of references) {
      if (ref.name === alias && keptIndices.has(ref.stmt)) {
        throw new DeriveError(
          `collision: kept code already references \`${alias}\` at offset ${ref.node.start}; the rename would be captured`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Classification and splicing
// ---------------------------------------------------------------------------------------------

function classifyReferences(references, context) {
  const { exportOf, removed, addonIndices, keptIndices, helperNames } = context;
  const edits = [];
  const exportCounts = new Map();
  const counts = {
    exportReferences: 0,
    distinctExports: 0,
    namespaceReads: 0,
    namespaceValues: 0,
    mergeGeometriesCalls: 0,
    helperUses: 0,
  };

  const fail = (ref, binding, entry, allowed) => {
    throw new DeriveError(
      `binding \`${binding.name}\` (${entry.kind}) is used as ${ref.use} at offset ${ref.node.start}` +
        ` in statement ${ref.stmt}; the contract allows only ${allowed}`,
    );
  };

  for (const ref of references) {
    const binding = ref.binding;
    if (!binding?.topLevel || !keptIndices.has(ref.stmt)) continue;
    if (helperNames.has(binding.name)) {
      counts.helperUses++;
      continue;
    }
    const entry = removed.get(binding.name);
    if (!entry) continue;
    if (addonIndices.has(ref.stmt)) continue;

    if (entry.kind === 'library') {
      const exportName = exportOf.get(binding.name);
      if (exportName === undefined) fail(ref, binding, entry, 'nothing: it is not in the getter table');
      if (ref.use === 'write') fail(ref, binding, entry, 'a read');
      if (ref.use === 'shorthand') fail(ref, binding, entry, 'a read that is not a shorthand property');
      edits.push({ start: ref.node.start, end: ref.node.end, text: `THREE.${exportName}` });
      exportCounts.set(binding.name, (exportCounts.get(binding.name) ?? 0) + 1);
      counts.exportReferences++;
      continue;
    }
    if (entry.kind === 'namespace') {
      if (ref.use === 'member-object') {
        counts.namespaceReads++;
      } else if (ref.use === 'property-value') {
        counts.namespaceValues++;
      } else {
        fail(ref, binding, entry, 'a static member read or a non-shorthand property value');
      }
      edits.push({ start: ref.node.start, end: ref.node.end, text: NAMESPACE_ALIAS });
      continue;
    }
    if (entry.kind === 'mergeGeometries') {
      if (ref.use !== 'call-callee') fail(ref, binding, entry, 'a call');
      counts.mergeGeometriesCalls++;
      edits.push({ start: ref.node.start, end: ref.node.end, text: MERGE_GEOMETRIES_ALIAS });
      continue;
    }
    fail(ref, binding, entry, 'nothing: it is only reachable from inside mergeGeometries');
  }

  counts.distinctExports = exportCounts.size;
  const renames = [...exportCounts]
    .map(([minified, count]) => ({ minified, exportName: exportOf.get(minified), count }))
    .sort((a, b) => b.count - a.count || a.minified.localeCompare(b.minified));
  return { edits, counts, renames };
}

function buildRemovalRuns(removedIndices) {
  const sorted = [...removedIndices].sort((a, b) => a - b);
  const runs = [];
  let start = null;
  let previous = null;
  for (const index of sorted) {
    if (start === null) start = index;
    else if (index !== previous + 1) {
      runs.push({ from: start, to: previous });
      start = index;
    }
    previous = index;
  }
  if (start !== null) runs.push({ from: start, to: previous });
  return runs;
}

function splice(text, runs) {
  let out = '';
  let cursor = 0;
  for (const run of runs) {
    out += text.slice(cursor, run.start);
    cursor = run.end;
  }
  return out + text.slice(cursor);
}

function checkSplice(text, spliced, statements, runs, body) {
  const removedIndices = new Set(runs.flatMap((run) => range(run.from, run.to)));
  const kept = statements.filter((_, index) => !removedIndices.has(index));

  let rebuilt = '';
  let cursor = 0;
  statements.forEach((statement, index) => {
    if (removedIndices.has(index)) {
      cursor = Math.max(cursor, statement.end);
      return;
    }
    rebuilt += text.slice(cursor, statement.start);
    rebuilt += text.slice(statement.start, statement.end);
    cursor = statement.end;
  });
  rebuilt += text.slice(cursor);
  if (rebuilt !== spliced) {
    throw new DeriveError('splice: the kept statements and their separators do not rebuild the spliced text');
  }

  for (const run of runs) {
    if (run.start > 0 && !SEPARATORS.has(text[run.start - 1])) {
      throw new DeriveError(
        `splice: the byte before the removed range at offset ${run.start} is ${JSON.stringify(text[run.start - 1])}, ` +
          `expected ';', '}' or '{'`,
      );
    }
    const previousKept = [...kept].reverse().find((statement) => statement.end <= run.start);
    const gapBefore = text.slice(previousKept ? previousKept.end : body.start, run.start);
    if (!WHITESPACE.test(gapBefore)) {
      throw new DeriveError(`splice: non-whitespace before the removed range at offset ${run.start}`);
    }
    const nextKept = kept.find((statement) => statement.start >= run.end);
    const gapAfter = text.slice(run.end, nextKept ? nextKept.start : body.end - 1);
    if (!WHITESPACE.test(gapAfter)) {
      throw new DeriveError(`splice: non-whitespace after the removed range ending at offset ${run.end}`);
    }
  }
}

function assemble(text, runs, edits, prefix) {
  const ops = runs.map((run) => ({ start: run.start, end: run.end, replacement: '', original: '' }));
  for (const edit of edits) {
    ops.push({ start: edit.start, end: edit.end, replacement: edit.text, original: text.slice(edit.start, edit.end) });
  }
  ops.sort((a, b) => a.start - b.start || a.end - b.end);

  let out = '';
  let cursor = 0;
  const outputEdits = [];
  for (const op of ops) {
    if (op.start < cursor) {
      throw new DeriveError(`assemble: overlapping change at offset ${op.start}`);
    }
    out += text.slice(cursor, op.start);
    const start = out.length;
    out += op.replacement;
    if (op.replacement !== '') outputEdits.push({ start, end: out.length, original: op.original });
    cursor = op.end;
  }
  return { code: prefix + out + text.slice(cursor), outputEdits };
}

function buildPrefix(commit) {
  return [
    `// GENERATED by scripts/derive-game-module.mjs from ${commit}:index.html (the captured game script).`,
    '// Do not edit by hand: change the generator and rerun `node scripts/derive-game-module.mjs`.',
    '// three.js r180 comes from the npm package `three` (exact 0.180.0); see kitty-specs/three-from-npm-01M937BE.',
    `import * as THREE from '${NAMESPACE_IMPORT}';`,
    `import { mergeGeometries } from '${MERGE_GEOMETRIES_IMPORT}';`,
    '',
  ].join('\n');
}

function checkOutput(context) {
  const { code, text, prefix, spliced, outputEdits, removed, runs, statements } = context;

  let outputAst;
  try {
    outputAst = parseAst(code);
  } catch (err) {
    throw new DeriveError(`self-check: the generated module does not parse as an ES module: ${err.message}`);
  }

  if (!code.startsWith(prefix)) {
    throw new DeriveError('self-check: the generated module does not start with the generated header');
  }
  // Descending, so an earlier undo never shifts the offsets of a later one.
  let recovered = code.slice(prefix.length);
  for (const edit of [...outputEdits].reverse()) {
    recovered = recovered.slice(0, edit.start) + edit.original + recovered.slice(edit.end);
  }
  if (recovered !== spliced) {
    const offset = firstDifference(recovered, spliced);
    throw new DeriveError(
      `self-check: undoing the renames does not reproduce the spliced capture (C-003); first differing offset ${offset}` +
        ` (recovered ${JSON.stringify(recovered.slice(Math.max(0, offset - 40), offset + 40))}` +
        ` vs spliced ${JSON.stringify(spliced.slice(Math.max(0, offset - 40), offset + 40))})`,
    );
  }

  const removedNames = new Set(removed.keys());
  const output = analyze(outputAst, removedNames);
  for (const ref of output.references) {
    const resolvesToImport = ref.binding?.kind === 'import';
    // A reference whose name matches a removed binding is safe only when the output's own resolver binds
    // it to a kept local: that is a genuine shadow (review cycles 1-2 and 4), and rule 6 renames exactly
    // the references that resolve to the IIFE top-level binding, so leaving it is correct. Anything else
    // — a free name, or one that resolves to an import — means a rename was missed.
    const shadowsKeptBinding = ref.binding && !resolvesToImport;
    if (removedNames.has(ref.name) && !shadowsKeptBinding) {
      throw new DeriveError(
        `self-check: \`${ref.name}\` at offset ${ref.node.start} still references a removed three.js binding`,
      );
    }
    if ((ref.name === NAMESPACE_ALIAS || ref.name === MERGE_GEOMETRIES_ALIAS) && !resolvesToImport) {
      throw new DeriveError(`self-check: \`${ref.name}\` at offset ${ref.node.start} does not resolve to its import`);
    }
  }

  for (const run of runs) {
    for (const index of range(run.from, run.to)) {
      const start = statements[index].start;
      const length = Math.min(statements[index].end - start, MARKER_SLICE);
      if (length < MIN_MARKER_LENGTH) continue;
      if (code.includes(text.slice(start, start + length))) {
        throw new DeriveError(`self-check: removed statement ${index} still appears in the generated module`);
      }
    }
  }

  if (code.includes(MERGE_ATTRIBUTES_MARKER) || code.includes(MERGE_GEOMETRIES_MARKER)) {
    throw new DeriveError('self-check: the generated module still carries an inlined add-on message');
  }
  if (/(?:^|[^\w$.])REVISION\s*[:=]\s*["']/.test(code)) {
    throw new DeriveError('self-check: the generated module still assigns a REVISION string');
  }
}

// ---------------------------------------------------------------------------------------------
// Derivation
// ---------------------------------------------------------------------------------------------

/**
 * Derive the game module from a captured script.
 * Returns `{ code, report }`; `renames` and `removed` are also returned at the top level for the tests.
 */
export function deriveGameModule(scriptText, options = {}) {
  const commit = options.commit ?? DEFAULT_COMMIT;
  const text = String(scriptText);
  if (!text) throw new DeriveError('the captured game script is empty');

  const { body } = checkShape(parseAst(text));
  const statements = body.body;

  const { defineName, exportHelperName } = findHelpers(statements);
  const { namespaceName, namespaceIndex, tableIndex, table } = findNamespace(statements, exportHelperName);
  const exportOf = readExportTable(table, namespaceName);

  const declaredAt = new Map();
  statements.forEach((statement, index) => {
    for (const name of declaredNames(statement)) {
      if (declaredAt.has(name)) {
        throw new DeriveError(
          `duplicate top-level declaration \`${name}\` at statements ${declaredAt.get(name)} and ${index}`,
        );
      }
      declaredAt.set(name, index);
    }
  });

  const libraryStart = tableIndex + 1;
  let libraryEnd = -1;
  for (const [name, index] of declaredAt) {
    if (exportOf.has(name) && index > libraryEnd) libraryEnd = index;
  }
  if (libraryEnd < libraryStart) {
    throw new DeriveError(`library region is empty: no getter-table target is declared after offset ${tableIndex}`);
  }

  const removed = new Map();
  const markRemoved = (name, kind, index) => removed.set(name, { name, kind, index });
  markRemoved(namespaceName, 'namespace', namespaceIndex);
  for (const [name, index] of declaredAt) {
    if (index >= libraryStart && index <= libraryEnd) markRemoved(name, 'library', index);
  }

  const addon = findAddon(statements, libraryEnd + 1);
  markRemoved(addon.mergeGeometries.name, 'mergeGeometries', addon.mergeGeometries.index);
  markRemoved(addon.mergeAttributes.name, 'mergeAttributes', addon.mergeAttributes.index);
  const addonIndices = new Set([addon.mergeGeometries.index, addon.mergeAttributes.index]);
  // After the add-on names are marked: the Annex B block-function check inside `analyze` needs the full
  // removed set, and nothing between here and the old call site reads the analysis.
  const analysis = analyze(body, new Set(removed.keys()));

  const removedIndices = new Set([namespaceIndex, tableIndex, ...range(libraryStart, libraryEnd), ...addonIndices]);
  const keptIndices = new Set(statements.map((_, index) => index).filter((index) => !removedIndices.has(index)));

  checkRegionClosure(analysis.references, {
    declaredAt,
    libraryStart,
    libraryEnd,
    exportOf,
    addonIndices,
    namespaceName,
    text,
  });
  checkMergeAttributesScope(analysis.references, addon);
  checkReplacementCollisions(analysis.references, analysis.bindings, keptIndices, declaredAt);

  const { edits, counts, renames } = classifyReferences(analysis.references, {
    exportOf,
    removed,
    addonIndices,
    keptIndices,
    helperNames: new Set([defineName, exportHelperName]),
  });

  const runs = buildRemovalRuns(removedIndices).map((run) => ({
    ...run,
    start: statements[run.from].start,
    end: statements[run.to].end,
  }));

  const spliced = splice(text, runs);
  checkSplice(text, spliced, statements, runs, body);

  const prefix = buildPrefix(commit);
  const { code, outputEdits } = assemble(text, runs, edits, prefix);
  checkOutput({ code, text, prefix, spliced, outputEdits, removed, runs, statements });

  const report = {
    commit,
    captureBytes: Buffer.byteLength(text, 'utf8'),
    statementCount: statements.length,
    helpers: { defineProperty: defineName, exportHelper: exportHelperName },
    namespace: namespaceName,
    exportTableSize: exportOf.size,
    library: { start: libraryStart, end: libraryEnd, endByte: statements[libraryEnd].end },
    addon: {
      mergeGeometries: addon.mergeGeometries.name,
      mergeAttributes: addon.mergeAttributes.name,
      statements: [addon.mergeGeometries.index, addon.mergeAttributes.index],
    },
    removed: runs.map((run) => ({
      from: run.from,
      to: run.to,
      start: run.start,
      end: run.end,
      statements: run.to - run.from + 1,
    })),
    renames,
    counts,
  };

  return { code, report, renames: report.renames, removed: report.removed };
}

// ---------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------

function parseArgs(argv) {
  const options = { commit: DEFAULT_COMMIT, out: DEFAULT_OUT, check: false, verbose: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') {
      options.check = true;
      continue;
    }
    if (arg === '--verbose') {
      options.verbose = true;
      continue;
    }
    if (arg !== '--commit' && arg !== '--out') throw new DeriveError(`unknown argument ${arg}`);
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) throw new DeriveError(`${arg} needs a value`);
    if (arg === '--commit') options.commit = value;
    else options.out = value;
  }
  return options;
}

function firstDifference(a, b) {
  const limit = Math.min(a.length, b.length);
  for (let i = 0; i < limit; i++) if (a[i] !== b[i]) return i;
  return limit;
}

function printReport(report) {
  const lines = [
    `capture ${report.commit}:index.html — ${report.captureBytes} bytes, ${report.statementCount} statements`,
    `helpers: ${report.helpers.defineProperty} (defineProperty), ${report.helpers.exportHelper} (export helper)`,
    `namespace: ${report.namespace}, ${report.exportTableSize} getters`,
    `library region: statements ${report.library.start}–${report.library.end}, ending at byte ${report.library.endByte}`,
    `add-on: ${report.addon.mergeGeometries} (mergeGeometries), ${report.addon.mergeAttributes} (mergeAttributes), statements ${report.addon.statements.join(' and ')}`,
    `removed statements: ${report.removed.map((r) => `${r.from}–${r.to} [${r.start},${r.end})`).join(', ')}`,
    `renames: ${report.counts.distinctExports} distinct exports, ${report.counts.exportReferences} references`,
    `namespace: ${report.counts.namespaceReads} static reads, ${report.counts.namespaceValues} property values`,
    `mergeGeometries calls: ${report.counts.mergeGeometriesCalls}`,
    `helper uses kept: ${report.counts.helperUses}`,
    'top renames:',
  ];
  for (const rename of report.renames.slice(0, 15)) {
    lines.push(`  ${String(rename.count).padStart(4)}  ${rename.minified} -> THREE.${rename.exportName}`);
  }
  console.log(lines.join('\n'));
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const parts = extractParts(readCapture(options.commit));
  const { code, report } = deriveGameModule(parts.script, { commit: options.commit });
  if (options.verbose) printReport(report);

  const file = resolve(options.out);
  const bytes = Buffer.byteLength(code, 'utf8');
  if (options.check) {
    const existing = readFileSync(file, 'utf8');
    if (existing !== code) {
      const offset = firstDifference(existing, code);
      throw new DeriveError(`${options.out} is stale; first differing offset ${offset}`);
    }
    console.log(`${options.out} is up to date (${bytes} bytes)`);
    return;
  }
  mkdirSync(dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}`;
  writeFileSync(temporary, code, 'utf8');
  renameSync(temporary, file);
  console.log(`wrote ${options.out} (${bytes} bytes)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (err) {
    console.error(`derive-game-module: ${err.message}`);
    process.exit(1);
  }
}

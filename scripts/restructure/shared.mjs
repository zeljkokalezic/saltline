// The conventions the restructure scripts share (WP03, T013): one implementation of refusals, argument
// parsing, atomic writes, formatting, the fidelity check and the write-then-verify-then-rollback order,
// so `rewrite-syntax.mjs`, `rename-bindings.mjs` and WP04's `split-modules.mjs` cannot drift apart.
// The rules are contracts/restructure-scripts.md; this file follows it to the letter.
//
// Exit codes every script here uses: 0 success, 1 a refusal (printed as `file:line:column reason`, and
// no file changed), 2 a usage error. Every line and column is 1-based, the editor convention.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkGameFidelity } from '../game-fidelity.mjs';

/** The repository this script ships in: `biome.json` and the game source are found from here. */
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** A refusal: one thing the script will not do, located. The CLI prints it and exits 1. */
export class Refusal extends Error {
  constructor(file, line, column, reason) {
    super(reason);
    this.name = 'Refusal';
    this.file = file;
    this.line = line;
    this.column = column;
    this.reason = reason;
  }
}

/** A usage error: the command line, a name map's shape or a path is wrong. The CLI exits 2. */
export class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

/** One refusal as the line contracts/restructure-scripts.md prescribes. */
export function refusalLine(refusal) {
  return `${refusal.file}:${refusal.line}:${refusal.column} ${refusal.reason}`;
}

/** Print refusals as `file:line:column reason` lines, one per line. */
export function printRefusals(list) {
  for (const refusal of list) process.stdout.write(`${refusalLine(refusal)}\n`);
}

// ---------------------------------------------------------------------------------------------
// AST helpers
// ---------------------------------------------------------------------------------------------

function isNode(value) {
  return Boolean(value) && typeof value === 'object' && typeof value.type === 'string';
}

/**
 * Map from every node to the node that contains it. Iterative on purpose: the minified capture nests its
 * functions hundreds of levels deep and a recursive walk overflows the stack at that depth.
 */
export function buildParents(root) {
  const parents = new Map();
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    for (const key of Object.keys(node)) {
      if (key === 'type' || key === 'start' || key === 'end' || key.startsWith('_')) continue;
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

/** Every `Identifier` node a binding pattern introduces, in source order. */
export function patternIdentifiers(pattern) {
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

// ---------------------------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------------------------

/**
 * A tiny parser for `--flag`, `--option value` and repeated `--option value` (`lists`). `spec` is
 * `{ usage, flags: [], values: [], lists: [], positionals }`; a flag with dashes is kept under its
 * dashed name. Anything else — an unknown option, an option with no value, a positional where none is
 * allowed — is a `UsageError` carrying the usage text.
 */
export function parseArgs(argv, spec) {
  const options = { flags: {}, values: {}, lists: {}, positionals: [] };
  for (const flag of spec.flags ?? []) options.flags[flag] = false;
  for (const value of spec.values ?? []) options.values[value] = undefined;
  for (const list of spec.lists ?? []) options.lists[list] = [];
  const unknown = (message) => new UsageError(`${message}\n${spec.usage}`);

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      if (!spec.positionals) throw unknown(`unexpected argument ${arg}`);
      options.positionals.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (Object.hasOwn(options.flags, name)) {
      options.flags[name] = true;
      continue;
    }
    if (Object.hasOwn(options.values, name) || Object.hasOwn(options.lists, name)) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) throw unknown(`${arg} needs a value`);
      index += 1;
      if (Object.hasOwn(options.lists, name)) options.lists[name].push(value);
      else options.values[name] = value;
      continue;
    }
    throw unknown(`unknown option ${arg}`);
  }
  return options;
}

// ---------------------------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------------------------

let temporaryCount = 0;

/** Write `text` to `path` atomically: a temporary file in the same directory, then a rename. */
export function writeAtomic(path, text) {
  temporaryCount += 1;
  const temporary = `${path}.tmp-${process.pid}-${temporaryCount}`;
  try {
    writeFileSync(temporary, text, 'utf8');
    renameSync(temporary, path);
  } catch (err) {
    try {
      rmSync(temporary, { force: true });
    } catch {
      // A temporary file left behind is noise, not a second failure worth reporting.
    }
    throw err;
  }
}

/** The SHA-256 of the bytes of `text`, the form a name map pins a file with. */
export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

// ---------------------------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------------------------

/** Biome's glob → a regular expression anchored to the whole relative path: `**` crosses `/`, `*` does not. */
function globToRegExp(glob) {
  let source = '';
  for (let index = 0; index < glob.length; index++) {
    const char = glob[index];
    if (char === '*') {
      if (glob[index + 1] === '*') {
        index += 1;
        if (glob[index + 1] === '/') {
          index += 1;
          source += '(?:.*/)?';
        } else source += '.*';
      } else source += '[^/]*';
    } else source += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`);
}

/** `biome.json`'s `files.includes`: the paths Biome will format, relative to the repository root. */
export function biomeIncludes(root = REPO_ROOT) {
  const config = JSON.parse(readFileSync(join(root, 'biome.json'), 'utf8'));
  return config?.files?.includes ?? [];
}

/** Whether Biome formats `file` (a path inside the repository), given its `includes` globs. */
export function isBiomeIncluded(file, includes = biomeIncludes(), root = REPO_ROOT) {
  const target = resolve(root, file);
  const relativePath = relative(root, target).split(sep).join('/');
  if (relativePath.startsWith('..')) return false;
  return includes.some((glob) => globToRegExp(glob).test(relativePath));
}

/** The Biome executable of this repository's locked dependency. */
function biomeExecutable(root = REPO_ROOT) {
  const require = createRequire(join(root, 'package.json'));
  const manifest = require.resolve('@biomejs/biome/package.json');
  const { bin } = JSON.parse(readFileSync(manifest, 'utf8'));
  return join(dirname(manifest), bin.biome);
}

/**
 * Refuse, before anything is written, a path Biome would skip. `formatFiles` checks again at the moment
 * it formats; a script calls this first so a run that could not format fails without touching a file.
 */
export function assertFormatable(paths, { root = REPO_ROOT } = {}) {
  const includes = biomeIncludes(root);
  const skipped = paths.filter((path) => !isBiomeIncluded(path, includes, root));
  if (skipped.length > 0) {
    throw new UsageError(
      `Biome would skip ${skipped.join(', ')}: the path is outside biome.json "files.includes", ` +
        'so `biome format` would leave it unformatted. Format it another way, or pass --no-format',
    );
  }
}

/**
 * Run `biome format --write` on `paths`, with no shell. Biome silently ignores a path outside
 * `biome.json`'s `files.includes`, and a skipped format that passes silently is exactly what this
 * script must never do: every path is checked first and a path Biome would skip is a usage error.
 * `src/game/**` is not in the allowlist until WP04 adds it, so a game file is refused until then.
 */
export function formatFiles(paths, { root = REPO_ROOT } = {}) {
  if (paths.length === 0) return;
  assertFormatable(paths, { root });
  try {
    execFileSync(biomeExecutable(root), ['format', '--write', ...paths], { cwd: root, stdio: 'pipe' });
  } catch (err) {
    const detail = [err.stderr, err.stdout].filter(Boolean).join('\n').trim();
    throw new Error(`biome format failed for ${paths.join(', ')}${detail ? `:\n${detail}` : ''}`);
  }
}

// ---------------------------------------------------------------------------------------------
// The fidelity check
// ---------------------------------------------------------------------------------------------

/** How many blocking findings the fidelity summary prints before it stops. */
const MAX_SUMMARY_FINDINGS = 20;

/**
 * Run the fidelity check in process and print its summary. Returns `{ ok, findings }`: `findings` is
 * the blocking list, empty when the check passed. A script calls this after writing, so a failure
 * here means the change it just wrote is not faithful and must be rolled back.
 */
export function verifyFidelity() {
  const result = checkGameFidelity();
  const { stats } = result;
  const lines = [
    `fidelity: ${result.ok ? 'ok' : 'FAIL'} — ${stats.statementsCompared}/${stats.referenceStatements} statements ` +
      `compared, ${stats.functionsMatched}/${stats.referenceFunctions} functions matched, ` +
      `${stats.bindingsMapped} bindings mapped, ${stats.modules} module(s), ${stats.durationMs} ms`,
  ];
  for (const finding of result.blocking.slice(0, MAX_SUMMARY_FINDINGS)) {
    lines.push(`  ${finding.file}:${finding.line}:${finding.column} ${finding.kind}: ${finding.message}`);
  }
  if (result.blocking.length > MAX_SUMMARY_FINDINGS) {
    lines.push(`  … ${result.blocking.length - MAX_SUMMARY_FINDINGS} more finding(s)`);
  }
  process.stdout.write(`${lines.join('\n')}\n`);
  return { ok: result.ok, findings: result.blocking };
}

// ---------------------------------------------------------------------------------------------
// Write, format, verify, roll back
// ---------------------------------------------------------------------------------------------

/**
 * The one order every restructure script follows after its refusals are settled: write every file
 * atomically, format them, run the fidelity check. Any failure after the first write restores every
 * written file from `originals` (the bytes each had before the run) and reports the failure, so
 * "no file changed" holds even when the fidelity check is what fails.
 *
 * `originals` and `written` are `Map`s of path → text; `written` is the subset that changes. A written
 * file that `originals` does not carry did not exist before the run — a split creates its modules — so a
 * rollback removes it rather than restoring it.
 */
export function commitOrRollBack({ originals, written, format = true, verify = true }) {
  for (const [file, text] of written) writeAtomic(file, text);
  const failures = [];
  try {
    if (format) formatFiles([...written.keys()]);
    if (verify) {
      const { ok, findings } = verifyFidelity();
      if (!ok) failures.push(new Error(`the fidelity check reports ${findings.length} blocking finding(s)`));
    }
  } catch (err) {
    failures.push(err);
  }
  if (failures.length === 0) return { ok: true, failures };
  for (const file of written.keys()) {
    if (originals.has(file)) writeAtomic(file, originals.get(file));
    else rmSync(file, { force: true });
  }
  return { ok: false, failures };
}

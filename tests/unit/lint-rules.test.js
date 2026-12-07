// The bug checks that replaced the retired real-source fidelity comparison (WP09, owner decision
// DM-01M98MQ5YWTQBWHP2FG5VVMYYE): four Biome rules cover the run-time errors the checker's bug
// detectors caught — noImportAssign (a write to an import: TypeError), noUndeclaredVariables
// (ReferenceError), noUnresolvedImports (an import of an export that does not exist) and
// noConstAssign (a reassignment of a const: TypeError). This file is the proof they bite: a config
// pin over the project's biome.json, and one behaviour case per rule on a synthetic probe in a temp
// project built from the project's own rule settings. Biome's stdin mode never names a rule, so the
// probes are linted as a real temp project.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const projectConfig = JSON.parse(readFileSync(resolve(root, 'biome.json'), 'utf8'));
const biomeBin = createRequire(import.meta.url).resolve('@biomejs/biome/bin/biome');

/** The probe files the temp project is linted with: one bug per file, plus two clean ones. */
const PROBES = {
  'lib.js': 'export const value = 1;\nexport function make() { return value; }\n',
  'importassign.js': "import { make } from './lib.js';\nmake = null;\nexport { make };\n",
  'undeclared.js': 'export function f() { return ghostFunction(); }\n',
  'unresolved.js': "import { noSuchExport } from './lib.js';\nexport const g = noSuchExport;\n",
  'constassign.js': 'const k = 1;\nk = 2;\nexport { k };\n',
  'clean.js': "import { make } from './lib.js';\nexport const v = make();\n",
};

/**
 * Lint the probes in a throwaway project and return the diagnostics. The temp project carries the
 * project's own `linter.rules` object — not a hand copy — so the test exercises the real settings.
 * Biome exits 1 on findings, so the JSON report is also read from the error's stdout.
 */
function lintProbes() {
  const directory = mkdtempSync(join(tmpdir(), 'saltline-lint-'));
  try {
    writeFileSync(
      join(directory, 'biome.json'),
      `${JSON.stringify(
        { linter: { enabled: true, rules: projectConfig.linter.rules }, formatter: { enabled: false } },
        null,
        2,
      )}\n`,
    );
    for (const [name, source] of Object.entries(PROBES)) writeFileSync(join(directory, name), source);
    let stdout;
    try {
      stdout = execFileSync(biomeBin, ['lint', '--reporter=json', '.'], { cwd: directory, encoding: 'utf8' });
    } catch (error) {
      stdout = error.stdout;
    }
    return JSON.parse(stdout).diagnostics;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** The diagnostics Biome reports for one probe file, by rule id. */
function rulesFor(diagnostics, file) {
  return diagnostics
    .filter((diagnostic) => {
      // The diagnostic's file is at `location.path.file`; some Biome versions put the string there
      // directly, so both shapes are handled.
      const path = diagnostic.location?.path;
      const name = typeof path === 'string' ? path : path?.file;
      return typeof name === 'string' && basename(name) === file;
    })
    .map((diagnostic) => diagnostic.category);
}

describe('the lint bug-check rules', () => {
  it('pins the four rules to "error" in biome.json', () => {
    const rules = projectConfig.linter.rules;
    expect(rules.correctness.noUndeclaredVariables).toBe('error');
    expect(rules.correctness.noUnresolvedImports).toBe('error');
    expect(rules.correctness.noConstAssign).toBe('error');
    expect(rules.suspicious.noImportAssign).toBe('error');
  });

  it.each([
    ['importassign.js', 'lint/suspicious/noImportAssign'],
    ['undeclared.js', 'lint/correctness/noUndeclaredVariables'],
    ['unresolved.js', 'lint/correctness/noUnresolvedImports'],
    ['constassign.js', 'lint/correctness/noConstAssign'],
  ])('reports %s as %s', (file, category) => {
    const rules = rulesFor(lintProbes(), file);
    expect(rules, `${file}: ${rules.join(', ')}`).toContain(category);
  });

  it('stays silent on the clean probes', () => {
    const diagnostics = lintProbes();
    expect(rulesFor(diagnostics, 'clean.js')).toEqual([]);
    expect(rulesFor(diagnostics, 'lib.js')).toEqual([]);
  });
});

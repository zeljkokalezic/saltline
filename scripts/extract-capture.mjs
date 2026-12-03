#!/usr/bin/env node
// Mechanical extraction of the captured single-file Saltline page (default: c27501f:index.html).
// Never hand-copy the stylesheet or the game script: run this instead (SALT-005, C-002).
//
// Usage:
//   node scripts/extract-capture.mjs [--commit <rev>] [--parts <dir>] [--page <dir>] [--hashes <file>]
//     --parts <dir>   write <dir>/ui.css and <dir>/saltline.js (exact bytes)
//     --page <dir>    write the full captured page as <dir>/index.html
//     --hashes <file> write the CaptureHashes JSON (see data-model.md)

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_COMMIT = 'c27501f';

/** Read the captured page from git history as a Buffer (exact bytes). */
export function readCapture(commit = DEFAULT_COMMIT, cwd = process.cwd()) {
  return execFileSync('git', ['show', `${commit}:index.html`], {
    cwd,
    maxBuffer: 64 * 1024 * 1024,
  });
}

function fail(message) {
  throw new Error(`extract-capture: ${message}`);
}

function countOccurrences(haystack, needle) {
  let count = 0;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) count++;
  return count;
}

/**
 * Locate the stylesheet and the game script structurally.
 * Returns their content (text strictly between the opening tag's '>' and the closing tag).
 */
export function extractParts(page) {
  const html = Buffer.isBuffer(page) ? page.toString('utf8') : String(page);
  // Text slices are re-encoded as UTF-8; refuse input whose bytes would not survive that round trip.
  if (Buffer.isBuffer(page) && !Buffer.from(html, 'utf8').equals(page)) fail('capture is not lossless UTF-8');

  const styleOpen = '<style>';
  const styleClose = '</style>';
  if (countOccurrences(html, '<style') !== 1) fail('expected exactly one <style> element');
  if (countOccurrences(html, styleClose) !== 1) fail('expected exactly one </style>');
  const styleStart = html.indexOf(styleOpen);
  if (styleStart === -1) fail('<style> must have no attributes');
  const cssStart = styleStart + styleOpen.length;
  const cssEnd = html.indexOf(styleClose, cssStart);
  if (cssEnd === -1) fail('</style> not found after <style>');
  const css = html.slice(cssStart, cssEnd);

  const scriptOpen = '<script>';
  const scriptClose = '</script>';
  const firstScriptTag = html.indexOf('<script');
  if (firstScriptTag === -1) fail('no <script> found');
  if (html.indexOf(scriptOpen) !== firstScriptTag) fail('first <script> must have no attributes');
  const jsStart = firstScriptTag + scriptOpen.length;
  const jsEnd = html.indexOf(scriptClose, jsStart);
  if (jsEnd === -1) fail('</script> not found after the first <script>');
  if (jsStart < cssEnd) fail('game script must follow the stylesheet');
  const script = html.slice(jsStart, jsEnd);
  if (!script.includes('QC().catch(')) fail('game script does not contain the entry call QC().catch(');
  if (html.indexOf('<div id="v8-bar"', jsEnd) === -1) fail('expected <div id="v8-bar" after the game script');

  return { css, script };
}

export function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

function describe(text) {
  const bytes = Buffer.from(text, 'utf8');
  return { sha256: sha256(bytes), bytes: bytes.length };
}

export function captureHashes(parts, commit = DEFAULT_COMMIT) {
  return { source_commit: commit, css: describe(parts.css), script: describe(parts.script) };
}

function writeOut(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

function parseArgs(argv) {
  const opts = { commit: DEFAULT_COMMIT };
  const flags = { '--commit': 'commit', '--parts': 'parts', '--page': 'page', '--hashes': 'hashes' };
  for (let i = 0; i < argv.length; i++) {
    const key = flags[argv[i]];
    if (!key) fail(`unknown argument ${argv[i]}`);
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) fail(`${argv[i - 1]} needs a value`);
    opts[key] = value;
  }
  if (!opts.parts && !opts.page && !opts.hashes) fail('nothing to do: pass --parts, --page and/or --hashes');
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const page = readCapture(opts.commit);
  const parts = extractParts(page);
  if (opts.parts) {
    const dir = resolve(opts.parts);
    writeOut(join(dir, 'ui.css'), Buffer.from(parts.css, 'utf8'));
    writeOut(join(dir, 'saltline.js'), Buffer.from(parts.script, 'utf8'));
    console.log(`wrote ${join(dir, 'ui.css')} and ${join(dir, 'saltline.js')}`);
  }
  if (opts.page) {
    const file = join(resolve(opts.page), 'index.html');
    writeOut(file, page);
    console.log(`wrote ${file} (${page.length} bytes)`);
  }
  if (opts.hashes) {
    const file = resolve(opts.hashes);
    writeOut(file, `${JSON.stringify(captureHashes(parts, opts.commit), null, 2)}\n`);
    console.log(`wrote ${file}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

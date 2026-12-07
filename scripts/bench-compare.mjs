#!/usr/bin/env node

// Benchmark comparison: the captured page (c27501f:index.html) against the Vite build (dist/),
// both driven through the game's own bench mode, `?bench=1` (contracts/bench-compare.md, FR-010, NFR-001/002).
//
// The real run is the owner's, headed, on their own GPU (SALT-003):
//   npm run bench                     (= vite build && node scripts/bench-compare.mjs)
// Agents verify the harness only, headless, without a verdict:
//   node scripts/bench-compare.mjs --smoke --runs 1
//
// Options:
//   --runs <n>         runs per target, alternating capture/build (default 3; smoke 1)
//   --seconds <s>      seconds to let bench mode run after ready (default 35; smoke 6)
//   --baseline <dir>   compare <dir> (a built site, e.g. the pre-mission dist/) against dist/ instead of the capture
//   --query <k=v…>     extra bench parameters appended to the URL (`?bench=1&<query>`), e.g. --query benchswitch=1
//   --smoke            headless SwiftShader harness check; prints no PASS/FAIL verdict
//   --keep             keep the temp dir (captured page + bench-report.json) and print its path
//   --port-base <p>    capture is served on <p>, build on <p>+1 (default 4310)
//
// Exit codes: 0 PASS (smoke: every run parsed), 1 FAIL, 2 invalid run or harness error.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import { DEFAULT_COMMIT, readCapture } from './extract-capture.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

const EXIT_PASS = 0;
const EXIT_FAIL = 1;
const EXIT_INVALID = 2;

const FRAME_THRESHOLD_PCT = 5.0; // NFR-001
const READY_THRESHOLD_PCT = 10.0; // NFR-002
const READY_TIMEOUT_MS = 60_000;
const OVERLAY_GRACE_MS = 60_000; // extra wait if the overlay has not been written yet (slow software GL)
// The game enables bench mode with `!!params.bench || location.hash === '#bench'`: a bare `?bench`
// yields "" (falsy) and leaves bench mode OFF, so the query needs a value.
const BENCH_QUERY = '?bench=1';
const CINEMATIC_LOOP_S = 30; // bench camera period; a real run must cover one full loop
const BROWSER_CLOSE_TIMEOUT_MS = 10_000;
const SETTLE_MS = 2_000; // pause between runs so the previous page's GPU work drains (same for both targets)
const VIEWPORT = { width: 1280, height: 720 };
const BLOCKED_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const SMOKE_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const TARGETS = ['capture', 'build']; // the default pair; `--baseline <dir>` swaps in ['baseline', 'build']
const BASELINE_TARGETS = ['baseline', 'build'];
const BASELINE_HINT = '--baseline <dir> must be a built site containing index.html, for example the pre-mission dist/';
const COMMIT_UNKNOWN = 'commit unknown';

const USAGE = `usage: node scripts/bench-compare.mjs [--runs <n>] [--seconds <s>] [--baseline <dir>] [--query <k=v[&k=v…]>] [--smoke] [--keep] [--port-base <p>]`;
// A bench query pair: a plain key and a plain value, nothing that could start a fragment or another URL.
const QUERY_PAIR_PATTERN = /^[A-Za-z0-9_.-]+=[A-Za-z0-9_.-]*$/;

export class UsageError extends Error {}

// ---------------------------------------------------------------- arguments

function positiveNumber(flag, raw, { integer = false } = {}) {
  const n = Number(raw);
  if (raw === undefined || raw.startsWith('--') || !Number.isFinite(n) || n <= 0 || (integer && !Number.isInteger(n))) {
    throw new UsageError(`${flag} needs a positive ${integer ? 'integer' : 'number'}, got ${raw ?? 'nothing'}`);
  }
  return n;
}

/**
 * Validate `--query <k=v[&k=v…]>`, the extra parameters appended to the bench URL (`?bench=1&<query>`).
 * A leading `?` or `&`, or anything that is not a `k=v` pair, is a usage error: the value is pasted into a
 * URL, so it must not be able to start a fragment or carry another URL.
 */
export function parseQueryPairs(raw) {
  if (raw === undefined || raw.startsWith('--') || !raw.trim())
    throw new UsageError(`--query needs k=v pairs, got ${raw ?? 'nothing'}`);
  if (raw.startsWith('?') || raw.startsWith('&'))
    throw new UsageError('--query takes the pairs themselves, not "?k=v" or "&k=v"');
  if (!raw.split('&').every((pair) => QUERY_PAIR_PATTERN.test(pair)))
    throw new UsageError(`--query takes only k=v pairs joined by "&", got "${raw}"`);
  return raw;
}

export function parseArgs(argv) {
  const opts = {
    runs: undefined,
    seconds: undefined,
    smoke: false,
    keep: false,
    portBase: 4310,
    help: false,
    baselineDir: undefined,
    query: undefined,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--smoke') opts.smoke = true;
    else if (arg === '--keep') opts.keep = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--runs') opts.runs = positiveNumber(arg, argv[++i], { integer: true });
    else if (arg === '--seconds') opts.seconds = positiveNumber(arg, argv[++i]);
    else if (arg === '--baseline') {
      const raw = argv[++i];
      if (raw === undefined || raw.startsWith('--') || !raw.trim())
        throw new UsageError(`--baseline needs a directory, got ${raw ?? 'nothing'}`);
      opts.baselineDir = resolve(raw);
    } else if (arg === '--query') opts.query = parseQueryPairs(argv[++i]);
    else if (arg === '--port-base') {
      opts.portBase = positiveNumber(arg, argv[++i], { integer: true });
      if (opts.portBase + 1 > 65535) throw new UsageError('--port-base must leave room for two ports (<= 65534)');
    } else throw new UsageError(`unknown argument ${arg}`);
  }
  opts.runs ??= opts.smoke ? 1 : 3;
  opts.seconds ??= opts.smoke ? 6 : 35;
  return opts;
}

// ---------------------------------------------------------------- baseline option

/**
 * Validate `--baseline <dir>`: it must be a built site (a directory with index.html) and must not be
 * this repo's own dist/ — comparing a build with itself proves nothing. Returns the real absolute path.
 */
export async function resolveBaseline(raw, dist = DIST) {
  let dir;
  try {
    dir = await realpath(resolve(raw));
  } catch {
    throw new UsageError(BASELINE_HINT);
  }
  let isSite = false;
  try {
    isSite = (await stat(join(dir, 'index.html'))).isFile();
  } catch {
    isSite = false;
  }
  if (!isSite) throw new UsageError(BASELINE_HINT);
  const own = await realpath(dist).catch(() => null);
  if (own && dir === own)
    throw new UsageError(`--baseline must not be this repo's own dist/ (${own}): that compares a build with itself`);
  return dir;
}

/** The commit `dir` sits on, or COMMIT_UNKNOWN — git trouble (no git, no work tree) is never fatal. */
async function gitHead(dir) {
  try {
    const { stdout } = await promisify(execFile)('git', ['-C', dir, 'rev-parse', 'HEAD']);
    return stdout.trim() || COMMIT_UNKNOWN;
  } catch {
    return COMMIT_UNKNOWN;
  }
}

// ---------------------------------------------------------------- static server

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

/**
 * Resolve a request path to a file strictly under `root` (a realpath). Returns null when the
 * path escapes the root (`..`, encoded traversal, symlinks pointing outside) or is malformed.
 */
export async function resolveUnderRoot(root, rawUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0') || pathname.split(/[\\/]/).includes('..')) return null;
  let file = resolve(root, `.${pathname}`);
  if (file !== root && !file.startsWith(root + sep)) return null;
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    file = await realpath(file);
  } catch {
    return undefined; // inside the root but missing
  }
  return file.startsWith(root + sep) ? file : null;
}

async function startStaticServer(dir, port) {
  const root = await realpath(dir);
  const server = createServer(async (req, res) => {
    const send = (code, body, headers = {}) => {
      res.writeHead(code, { 'Cache-Control': 'no-store', ...headers });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'method not allowed\n', { Allow: 'GET, HEAD' });
    const file = await resolveUnderRoot(root, req.url);
    if (file === null) return send(403, 'forbidden\n');
    const type = file && CONTENT_TYPES[extname(file).toLowerCase()];
    if (!type) return send(404, 'not found\n');
    try {
      send(200, await readFile(file), { 'Content-Type': type });
    } catch {
      send(404, 'not found\n');
    }
  });
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', fail);
      ok();
    });
  }).catch((err) => {
    throw new Error(
      `cannot serve ${dir} on 127.0.0.1:${port}: ${err.code ?? err.message}. Pick a free range with --port-base <p>.`,
    );
  });
  return server;
}

function closeServer(server) {
  return new Promise((done) => {
    server.closeAllConnections?.();
    server.close(() => done());
  });
}

// ---------------------------------------------------------------- overlay parsing

const num = (s) => Number.parseFloat(s);

/**
 * Parse the `pre#bench` overlay text written by the game's bench mode.
 * Returns { ok: true, ...fields } or { ok: false, reason }.
 */
export function parseOverlay(text) {
  if (!text?.trim()) return { ok: false, reason: 'bench overlay pre#bench missing or empty' };
  const gpu = /^GPU: (.+)$/m.exec(text);
  const buffer = /buffer (\d+)x(\d+)\s+quality (\S+)\s+dpr ([\d.]+)/.exec(text);
  const frame = /frame ms avg ([\d.]+)\s+median ([\d.]+)\s+p99 ([\d.]+)/.exec(text);
  const errors = /^errors (\d+)/m.exec(text);
  const t = /SALTLINE BENCH\s+t=(\d+)s/.exec(text);
  const missing = [];
  if (!gpu) missing.push('GPU line');
  if (!buffer) missing.push('buffer/quality/dpr line');
  if (!frame) missing.push('frame ms line');
  if (!errors) missing.push('errors line');
  if (missing.length) return { ok: false, reason: `bench overlay unparsable (missing ${missing.join(', ')})` };
  const values = [num(frame[1]), num(frame[2]), num(frame[3])];
  if (values.some((v) => !Number.isFinite(v) || v <= 0))
    return { ok: false, reason: 'bench overlay has non-positive frame times' };
  return {
    ok: true,
    gpu: gpu[1].trim(),
    buffer: `${buffer[1]}x${buffer[2]}`,
    quality: buffer[3],
    dpr: buffer[4],
    avgFrameMs: values[0],
    medianFrameMs: values[1],
    p99FrameMs: values[2],
    errors: Number(errors[1]),
    benchSeconds: t ? Number(t[1]) : null,
  };
}

// ---------------------------------------------------------------- runs

/** capture, build, capture, build, … so thermal/background drift hits both targets evenly. */
export function runOrder(runs, targets = TARGETS) {
  const order = [];
  for (let run = 1; run <= runs; run++) for (const target of targets) order.push({ target, run });
  return order;
}

async function benchRun(browser, { target, run, url, seconds, minBenchSeconds, query }) {
  const base = { target, run, url };
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  try {
    // Same font blocking as the boot check, applied to both targets identically.
    await context.route(
      (u) => BLOCKED_HOSTS.has(u.hostname),
      (route) => route.abort(),
    );
    const page = await context.newPage();
    await page.goto(`${url}${BENCH_QUERY}${query ? `&${query}` : ''}`, { waitUntil: 'commit' });
    let readyMs;
    try {
      // performance.now() is measured from navigation start; same method for both targets.
      const handle = await page.waitForFunction(() => (window.__ready === true ? performance.now() : false), null, {
        polling: 20,
        timeout: READY_TIMEOUT_MS,
      });
      readyMs = await handle.jsonValue();
    } catch {
      const fatal = await page.evaluate(() => window.__fatal).catch(() => null);
      return {
        ...base,
        valid: false,
        reason: `window.__ready not true within ${READY_TIMEOUT_MS / 1000} s${fatal ? ` (fatal: ${fatal})` : ''}`,
      };
    }
    await page.waitForTimeout(seconds * 1000);
    let overlay = await page.evaluate(() => document.getElementById('bench')?.textContent ?? null);
    if (!overlay) {
      overlay = await page
        .waitForFunction(() => document.getElementById('bench')?.textContent || false, null, {
          timeout: OVERLAY_GRACE_MS,
        })
        .then((h) => h.jsonValue())
        .catch(() => null);
    }
    const fatal = await page.evaluate(() => window.__fatal);
    const parsed = parseOverlay(overlay);
    const result = { ...base, readyMs: Math.round(readyMs), overlay };
    if (!parsed.ok) return { ...result, valid: false, reason: parsed.reason };
    const { ok, ...fields } = parsed;
    if (fatal) return { ...result, ...fields, valid: false, reason: `window.__fatal: ${fatal}` };
    if (minBenchSeconds && fields.benchSeconds !== null && fields.benchSeconds < minBenchSeconds) {
      return {
        ...result,
        ...fields,
        valid: false,
        reason: `overlay read at t=${fields.benchSeconds}s, before t=${minBenchSeconds}s`,
      };
    }
    return { ...result, ...fields, valid: true };
  } catch (err) {
    return { ...base, valid: false, reason: `run failed: ${err.message.split('\n')[0]}` };
  } finally {
    await context.close().catch(() => {});
  }
}

// ---------------------------------------------------------------- report

export function median(values) {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Signed percentage change, rounded to one decimal; the rounded value is also what the verdict uses. */
export function deltaPct(build, capture) {
  if (!(capture > 0) || !Number.isFinite(build)) return NaN;
  return Math.round(((build - capture) / capture) * 1000) / 10;
}

const fmtPct = (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : v < 0 ? '' : '+'}${v.toFixed(1)}%` : 'n/a');
const fmtMs = (v, digits) => (Number.isFinite(v) ? v.toFixed(digits) : 'n/a');

export function summarize(runs, { smoke, targets = TARGETS }) {
  const problems = [];
  for (const r of runs) if (!r.valid) problems.push(`${r.target} run ${r.run} invalid: ${r.reason}`);
  const valid = runs.filter((r) => r.valid);
  for (const field of ['gpu', 'buffer', 'quality', 'dpr']) {
    const seen = new Map();
    for (const r of valid) seen.set(r[field], [...(seen.get(r[field]) ?? []), `${r.target}#${r.run}`]);
    if (seen.size > 1) {
      const detail = [...seen].map(([value, who]) => `"${value}" (${who.join(', ')})`).join(' vs ');
      problems.push(`${field} differs between runs: ${detail}`);
    }
  }
  for (const r of valid) if (r.errors > 0) problems.push(`${r.target} run ${r.run} reports errors ${r.errors}`);

  const perTarget = {};
  for (const target of targets) {
    const rs = valid.filter((r) => r.target === target);
    perTarget[target] = {
      runs: rs.length,
      readyMs: median(rs.map((r) => r.readyMs)),
      medianFrameMs: median(rs.map((r) => r.medianFrameMs)),
      p99FrameMs: median(rs.map((r) => r.p99FrameMs)),
    };
    if (!rs.length && !problems.some((p) => p.startsWith(target))) problems.push(`no valid ${target} runs`);
  }
  // Deltas are always the build against the other target (the capture, or the baseline).
  const compared = perTarget[targets[0]] ?? {};
  const delta = {
    readyPct: deltaPct(perTarget.build.readyMs, compared.readyMs),
    framePct: deltaPct(perTarget.build.medianFrameMs, compared.medianFrameMs),
  };

  const allParsed = runs.every((r) => r.valid);
  let verdict;
  let exitCode;
  if (smoke) {
    verdict = 'SMOKE';
    exitCode = allParsed ? EXIT_PASS : EXIT_INVALID;
  } else if (problems.length || !Number.isFinite(delta.readyPct) || !Number.isFinite(delta.framePct)) {
    verdict = 'INVALID';
    exitCode = EXIT_INVALID;
  } else if (delta.framePct <= FRAME_THRESHOLD_PCT && delta.readyPct <= READY_THRESHOLD_PCT) {
    verdict = 'PASS';
    exitCode = EXIT_PASS;
  } else {
    verdict = 'FAIL';
    exitCode = EXIT_FAIL;
  }
  const first = valid[0] ?? {};
  return {
    gpu: first.gpu ?? 'n/a',
    buffer: first.buffer ?? 'n/a',
    quality: first.quality ?? 'n/a',
    dpr: first.dpr ?? 'n/a',
    perTarget,
    delta,
    problems,
    verdict,
    exitCode,
  };
}

/** Text report in the layout of contracts/bench-compare.md. */
export function formatReport(summary, { runs, smoke, targets = TARGETS, baseline = null }) {
  const frameHeader = `frame ms median (median of ${runs})`;
  const w0 = 12;
  const w1 = 'ready ms (median)'.length + 3;
  const w2 = frameHeader.length + 3;
  const row = (a, b, c, d = '') => `${a.padEnd(w0)}${b.padEnd(w1)}${c.padEnd(w2)}${d}`.trimEnd();
  const lines = [];
  if (baseline) {
    const commit = baseline.commit === COMMIT_UNKNOWN ? COMMIT_UNKNOWN : `commit ${baseline.commit}`;
    lines.push(`baseline: ${baseline.dir} (${commit})`);
  }
  if (smoke) lines.push('SMOKE (no verdict) — headless software rendering, numbers are not meaningful');
  lines.push(
    `SALTLINE BENCH COMPARE   GPU: ${summary.gpu}   buffer ${summary.buffer}  quality ${summary.quality}  dpr ${summary.dpr}`,
  );
  lines.push(row('', 'ready ms (median)', frameHeader, 'p99'));
  for (const target of targets) {
    const t = summary.perTarget[target];
    lines.push(row(target, fmtMs(t.readyMs, 0), fmtMs(t.medianFrameMs, 1), fmtMs(t.p99FrameMs, 1)));
  }
  lines.push(row('delta', fmtPct(summary.delta.readyPct), fmtPct(summary.delta.framePct)));
  if (!smoke) {
    const verdict = summary.verdict === 'INVALID' ? 'INVALID (exit 2, see problems below)' : summary.verdict;
    lines.push(
      `${'verdict'.padEnd(w0)}${verdict}   (frame ≤ +${FRAME_THRESHOLD_PCT}%, ready ≤ +${READY_THRESHOLD_PCT}%, errors 0 on both)`,
    );
  }
  if (summary.problems.length) {
    lines.push('', smoke ? 'smoke problems:' : 'problems:');
    for (const p of summary.problems) lines.push(` - ${p}`);
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------- main

async function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    if (!(err instanceof UsageError)) throw err;
    console.error(`bench-compare: ${err.message}\n${USAGE}`);
    return EXIT_INVALID;
  }
  if (opts.help) {
    console.log(USAGE);
    return EXIT_PASS;
  }
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error(
      `bench-compare: ${join(DIST, 'index.html')} not found. Build first: \`npm run build\` (or run \`npm run bench\`, which builds).`,
    );
    return EXIT_INVALID;
  }

  // With --baseline the comparison is baseline vs dist/; without it, the captured page vs dist/.
  let baseline = null;
  if (opts.baselineDir) {
    try {
      const dir = await resolveBaseline(opts.baselineDir);
      baseline = { dir, commit: await gitHead(dir) };
    } catch (err) {
      if (!(err instanceof UsageError)) throw err;
      console.error(`bench-compare: ${err.message}\n${USAGE}`);
      return EXIT_INVALID;
    }
  }
  const targets = baseline ? BASELINE_TARGETS : TARGETS;
  const compared = baseline ? `baseline ${baseline.dir} (${baseline.commit})` : `capture ${DEFAULT_COMMIT}`;

  const res = { servers: [], browser: null, tmp: null, interrupted: false };
  let cleaning = null;
  const cleanup = () =>
    (cleaning ??= (async () => {
      if (res.browser) {
        // Software GL can keep Chromium busy for a long time after the last page closed; bound the
        // wait. On timeout, the process.exit() below lets Playwright's exit hook kill the browser.
        const closed = await Promise.race([
          res.browser.close().then(
            () => true,
            () => true,
          ),
          new Promise((done) => setTimeout(done, BROWSER_CLOSE_TIMEOUT_MS, false).unref()),
        ]);
        if (!closed)
          console.error(`bench-compare: browser did not close within ${BROWSER_CLOSE_TIMEOUT_MS / 1000} s; killing it`);
      }
      await Promise.all(res.servers.map(closeServer));
      if (res.tmp && !opts.keep) await rm(res.tmp, { recursive: true, force: true });
    })());
  const onSignal = (signal) => {
    res.interrupted = true;
    console.error(`\nbench-compare: ${signal}, cleaning up…`);
    cleanup().finally(() => process.exit(signal === 'SIGINT' ? 130 : 143));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  try {
    res.tmp = await mkdtemp(join(tmpdir(), 'saltline-capture-'));
    if (!baseline) await writeFile(join(res.tmp, 'index.html'), readCapture(DEFAULT_COMMIT, ROOT));

    const urls = {};
    for (const [i, [target, dir]] of [
      [baseline ? 'baseline' : 'capture', baseline ? baseline.dir : res.tmp],
      ['build', DIST],
    ].entries()) {
      const port = opts.portBase + i;
      res.servers.push(await startStaticServer(dir, port));
      urls[target] = `http://127.0.0.1:${port}/`;
    }

    res.browser = await chromium.launch({
      headless: opts.smoke,
      args: opts.smoke ? SMOKE_ARGS : [`--window-size=${VIEWPORT.width},${VIEWPORT.height}`],
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
    });

    const mode = opts.smoke ? 'smoke (headless SwiftShader)' : 'headed';
    console.log(
      `bench-compare: ${mode}, ${opts.runs} run(s) per target, ${opts.seconds} s each, ${compared} vs dist/${
        opts.query ? `, query ${opts.query}` : ''
      }`,
    );
    const pad = Math.max(...targets.map((t) => t.length)); // 7 for capture/build, 8 with a baseline
    const runs = [];
    for (const [i, step] of runOrder(opts.runs, targets).entries()) {
      if (i > 0) await new Promise((done) => setTimeout(done, SETTLE_MS));
      // Real runs must have read the overlay after a full loop (overlay t is whole seconds, allow 1 s).
      const minBenchSeconds = opts.smoke ? 0 : Math.min(CINEMATIC_LOOP_S, opts.seconds) - 1;
      const r = await benchRun(res.browser, {
        ...step,
        url: urls[step.target],
        seconds: opts.seconds,
        minBenchSeconds,
        query: opts.query,
      });
      if (res.interrupted) return EXIT_INVALID; // the signal handler is cleaning up and exiting
      runs.push(r);
      const detail = r.valid
        ? `ready ${r.readyMs} ms, frame median ${r.medianFrameMs} ms, p99 ${r.p99FrameMs} ms, t=${r.benchSeconds}s, errors ${r.errors}`
        : `INVALID: ${r.reason}`;
      console.log(`  ${step.target.padEnd(pad)} run ${step.run}: ${detail}`);
    }

    const summary = summarize(runs, { smoke: opts.smoke, targets });
    console.log(`\n${formatReport(summary, { runs: opts.runs, smoke: opts.smoke, targets, baseline })}`);

    const reportFile = join(res.tmp, 'bench-report.json');
    const { exitCode, ...summaryOut } = summary;
    const report = {
      createdAt: new Date().toISOString(),
      mode: opts.smoke ? 'smoke' : 'real',
      captureCommit: DEFAULT_COMMIT,
      ...(baseline ? { baselineDir: baseline.dir, baselineCommit: baseline.commit } : {}),
      options: { runs: opts.runs, seconds: opts.seconds, portBase: opts.portBase, query: opts.query ?? null },
      runs,
      summary: { ...summaryOut, exitCode },
    };
    await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`);
    if (opts.keep) console.log(`\nkept ${res.tmp} (report: ${reportFile})`);
    return exitCode;
  } catch (err) {
    console.error(`bench-compare: ${err.message}`);
    return EXIT_INVALID;
  } finally {
    await cleanup();
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Exit explicitly: a browser that ignored close() must not keep the process alive.
  process.exit(await main(process.argv.slice(2)));
}

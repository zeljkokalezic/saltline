import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  formatReport,
  parseArgs,
  resolveBaseline,
  runOrder,
  summarize,
  UsageError,
} from '../../scripts/bench-compare.mjs';

// Unit proof for the benchmark harness (contracts/bench-baseline.md, FR-012, NFR-003).
// Pure functions only: no browser, no server. The report text below was pinned from the code before
// `--baseline` was added, so "without the option, output is byte-for-byte as before" is a test, not a claim.

const tmpDirs = [];

async function scratchDir(withIndexHtml = true) {
  const dir = await mkdtemp(join(tmpdir(), 'bench-compare-test-'));
  tmpDirs.push(dir);
  if (withIndexHtml) await writeFile(join(dir, 'index.html'), '<!doctype html>\n');
  return dir;
}

afterEach(async () => {
  await Promise.all(tmpDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const run = (target, n, { readyMs, medianFrameMs, p99FrameMs, valid = true, reason }) => ({
  target,
  run: n,
  url: '',
  valid,
  gpu: 'Apple M1',
  buffer: '1280x720',
  quality: 'high',
  dpr: '1',
  errors: 0,
  readyMs,
  medianFrameMs,
  p99FrameMs,
  ...(valid ? {} : { reason }),
});

const captureRuns = () => [
  run('capture', 1, { readyMs: 1200, medianFrameMs: 16.6, p99FrameMs: 20.1 }),
  run('build', 1, { readyMs: 1100, medianFrameMs: 16.2, p99FrameMs: 21.5 }),
  run('capture', 2, { readyMs: 1210, medianFrameMs: 16.7, p99FrameMs: 20.4 }),
  run('build', 2, { readyMs: 1120, medianFrameMs: 16.4, p99FrameMs: 21.9 }),
];

const baselineRuns = () => [
  run('baseline', 1, { readyMs: 1200, medianFrameMs: 16.6, p99FrameMs: 20.1 }),
  run('build', 1, { readyMs: 1100, medianFrameMs: 16.2, p99FrameMs: 21.5 }),
  run('baseline', 2, { readyMs: 1210, medianFrameMs: 16.7, p99FrameMs: 20.4 }),
  run('build', 2, { readyMs: 1120, medianFrameMs: 16.4, p99FrameMs: 21.9 }),
];

describe('parseArgs — --baseline', () => {
  it('stores the resolved absolute directory', () => {
    const opts = parseArgs(['--baseline', 'some/dist']);
    expect(opts.baselineDir).toBe(resolve('some/dist'));
  });

  it('leaves every default untouched without the option', () => {
    expect(parseArgs([])).toEqual({
      runs: 3,
      seconds: 35,
      smoke: false,
      keep: false,
      portBase: 4310,
      help: false,
      baselineDir: undefined,
    });
    expect(parseArgs(['--smoke', '--runs', '1'])).toMatchObject({ runs: 1, seconds: 6, smoke: true });
  });

  it('rejects a missing value', () => {
    expect(() => parseArgs(['--baseline'])).toThrow(UsageError);
    expect(() => parseArgs(['--baseline', '--smoke'])).toThrow(UsageError);
    expect(() => parseArgs(['--baseline'])).toThrow(/--baseline needs a directory/);
  });

  it('still parses the other options around it', () => {
    expect(parseArgs(['--smoke', '--baseline', './dist-base', '--runs', '1', '--port-base', '5000'])).toMatchObject({
      smoke: true,
      runs: 1,
      portBase: 5000,
      baselineDir: resolve('./dist-base'),
    });
  });
});

describe('parseArgs — --query', () => {
  it('stores the pairs unchanged for a single pair and for several', () => {
    expect(parseArgs(['--query', 'benchswitch=1']).query).toBe('benchswitch=1');
    expect(parseArgs(['--query', 'benchswitch=1&seed=4207']).query).toBe('benchswitch=1&seed=4207');
  });

  it('accepts an empty value and dotted or dashed keys', () => {
    expect(parseArgs(['--query', 'bench=']).query).toBe('bench=');
    expect(parseArgs(['--query', 'bench-switch=1']).query).toBe('bench-switch=1');
  });

  it('leaves the option out of the defaults', () => {
    expect(parseArgs([]).query).toBeUndefined();
  });

  it('rejects a leading ? or &, a missing value and a non-pair', () => {
    expect(() => parseArgs(['--query', '?benchswitch=1'])).toThrow(/not "\?k=v"/);
    expect(() => parseArgs(['--query', '&benchswitch=1'])).toThrow(/not "\?k=v"/);
    expect(() => parseArgs(['--query'])).toThrow(/needs k=v pairs/);
    expect(() => parseArgs(['--query', 'benchswitch'])).toThrow(UsageError);
    expect(() => parseArgs(['--query', 'benchswitch=1&seed'])).toThrow(/only k=v pairs/);
    expect(() => parseArgs(['--query', 'bench switch=1'])).toThrow(UsageError);
    expect(() => parseArgs(['--query', 'a=1#frag'])).toThrow(UsageError);
    expect(() => parseArgs(['--query', 'a=1?b=2'])).toThrow(UsageError);
    expect(() => parseArgs(['--query', '=1'])).toThrow(UsageError);
  });

  it('still parses the other options around it', () => {
    expect(parseArgs(['--smoke', '--baseline', './dist-base', '--query', 'benchswitch=1'])).toMatchObject({
      smoke: true,
      baselineDir: resolve('./dist-base'),
      query: 'benchswitch=1',
    });
  });
});

describe('resolveBaseline', () => {
  it('accepts a directory containing index.html and returns its absolute path', async () => {
    const dir = await scratchDir();
    expect(await resolveBaseline(dir)).toBe(resolve(dir));
  });

  it('rejects a directory without index.html', async () => {
    const dir = await scratchDir(false);
    await expect(resolveBaseline(dir)).rejects.toThrow(/must be a built site containing index\.html/);
  });

  it('rejects a directory that does not exist', async () => {
    const dir = await scratchDir();
    const missing = join(dir, 'nope');
    await expect(resolveBaseline(missing)).rejects.toThrow(UsageError);
  });

  it('rejects a build compared with itself', async () => {
    const dir = await scratchDir();
    await expect(resolveBaseline(dir, dir)).rejects.toThrow(/compares a build with itself/);
  });
});

describe('runOrder', () => {
  it('alternates capture and build by default', () => {
    expect(runOrder(2)).toEqual([
      { target: 'capture', run: 1 },
      { target: 'build', run: 1 },
      { target: 'capture', run: 2 },
      { target: 'build', run: 2 },
    ]);
  });

  it('alternates baseline and build with the baseline pair', () => {
    expect(runOrder(2, ['baseline', 'build'])).toEqual([
      { target: 'baseline', run: 1 },
      { target: 'build', run: 1 },
      { target: 'baseline', run: 2 },
      { target: 'build', run: 2 },
    ]);
  });
});

describe('summarize and formatReport — default (capture vs build)', () => {
  // Pinned before the change: this exact text is the pre-`--baseline` output.
  it('produces the report text as before', () => {
    const summary = summarize(captureRuns(), { smoke: false });
    expect(formatReport(summary, { runs: 2, smoke: false })).toBe(
      [
        'SALTLINE BENCH COMPARE   GPU: Apple M1   buffer 1280x720  quality high  dpr 1',
        '            ready ms (median)   frame ms median (median of 2)   p99',
        'capture     1205                16.6                            20.3',
        'build       1110                16.3                            21.7',
        'delta       -7.9%               -2.1%',
        'verdict     PASS   (frame ≤ +5%, ready ≤ +10%, errors 0 on both)',
      ].join('\n'),
    );
  });

  it('keeps the smoke text and the INVALID text as before', () => {
    const runs = captureRuns();
    expect(formatReport(summarize(runs, { smoke: true }), { runs: 2, smoke: true })).toBe(
      [
        'SMOKE (no verdict) — headless software rendering, numbers are not meaningful',
        'SALTLINE BENCH COMPARE   GPU: Apple M1   buffer 1280x720  quality high  dpr 1',
        '            ready ms (median)   frame ms median (median of 2)   p99',
        'capture     1205                16.6                            20.3',
        'build       1110                16.3                            21.7',
        'delta       -7.9%               -2.1%',
      ].join('\n'),
    );

    const invalid = [...runs, run('build', 3, { valid: false, reason: 'window.__ready not true within 60 s' })];
    const summary = summarize(invalid, { smoke: false });
    expect(summary.verdict).toBe('INVALID');
    expect(summary.exitCode).toBe(2);
    expect(formatReport(summary, { runs: 2, smoke: false })).toBe(
      [
        'SALTLINE BENCH COMPARE   GPU: Apple M1   buffer 1280x720  quality high  dpr 1',
        '            ready ms (median)   frame ms median (median of 2)   p99',
        'capture     1205                16.6                            20.3',
        'build       1110                16.3                            21.7',
        'delta       -7.9%               -2.1%',
        'verdict     INVALID (exit 2, see problems below)   (frame ≤ +5%, ready ≤ +10%, errors 0 on both)',
        '',
        'problems:',
        ' - build run 3 invalid: window.__ready not true within 60 s',
      ].join('\n'),
    );
  });

  it('summarizes exactly as before (per-target medians and deltas against the capture)', () => {
    expect(summarize(captureRuns(), { smoke: false })).toEqual({
      gpu: 'Apple M1',
      buffer: '1280x720',
      quality: 'high',
      dpr: '1',
      perTarget: {
        capture: { runs: 2, readyMs: 1205, medianFrameMs: 16.65, p99FrameMs: 20.25 },
        build: { runs: 2, readyMs: 1110, medianFrameMs: 16.299999999999997, p99FrameMs: 21.7 },
      },
      delta: { readyPct: -7.9, framePct: -2.1 },
      problems: [],
      verdict: 'PASS',
      exitCode: 0,
    });
  });
});

describe('summarize and formatReport — baseline vs build', () => {
  const targets = ['baseline', 'build'];

  it('labels the rows baseline and build', () => {
    const summary = summarize(baselineRuns(), { smoke: false, targets });
    expect(
      formatReport(summary, {
        runs: 2,
        smoke: false,
        targets,
        baseline: { dir: '/tmp/saltline-base/dist', commit: 'abc1234' },
      }),
    ).toBe(
      [
        'baseline: /tmp/saltline-base/dist (commit abc1234)',
        'SALTLINE BENCH COMPARE   GPU: Apple M1   buffer 1280x720  quality high  dpr 1',
        '            ready ms (median)   frame ms median (median of 2)   p99',
        'baseline    1205                16.6                            20.3',
        'build       1110                16.3                            21.7',
        'delta       -7.9%               -2.1%',
        'verdict     PASS   (frame ≤ +5%, ready ≤ +10%, errors 0 on both)',
      ].join('\n'),
    );
  });

  it('computes the deltas of the build against the baseline, with the same verdict thresholds', () => {
    const summary = summarize(baselineRuns(), { smoke: false, targets });
    expect(summary.perTarget.baseline).toEqual({ runs: 2, readyMs: 1205, medianFrameMs: 16.65, p99FrameMs: 20.25 });
    expect(summary.perTarget.build).toEqual({
      runs: 2,
      readyMs: 1110,
      medianFrameMs: 16.299999999999997,
      p99FrameMs: 21.7,
    });
    expect(summary.delta).toEqual({ readyPct: -7.9, framePct: -2.1 });
    expect(summary.verdict).toBe('PASS');

    // Frame time ~10% worse than the baseline: over the +5% threshold, so FAIL — same rule as the capture.
    const slower = baselineRuns().map((r) =>
      r.target === 'build' ? { ...r, medianFrameMs: r.medianFrameMs * 1.12 } : r,
    );
    const failed = summarize(slower, { smoke: false, targets });
    expect(failed.delta.framePct).toBe(9.6);
    expect(failed.verdict).toBe('FAIL');
    expect(failed.exitCode).toBe(1);
  });

  it('names the baseline directory, and says "commit unknown" when git gives nothing', () => {
    const text = formatReport(summarize(baselineRuns(), { smoke: false, targets }), {
      runs: 2,
      smoke: false,
      targets,
      baseline: { dir: '/tmp/saltline-base/dist', commit: 'commit unknown' },
    });
    expect(text.split('\n')[0]).toBe('baseline: /tmp/saltline-base/dist (commit unknown)');
  });

  it('keeps the validity checks for both targets', () => {
    const mismatched = baselineRuns().map((r) => (r.target === 'baseline' ? { ...r, quality: 'low' } : r));
    const summary = summarize(mismatched, { smoke: false, targets });
    expect(summary.verdict).toBe('INVALID');
    expect(summary.problems.join('\n')).toMatch(/quality differs between runs/);
  });
});

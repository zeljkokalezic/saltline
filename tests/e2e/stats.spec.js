import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { errors, openGame, step, urlFor } from './support/driver.js';

// Render-stats baseline (three-from-npm NFR-003, contracts/build-output.md).
//
// Reads window.__G.render.stats() ({ calls, tris }) in the fixed in-game scene and compares it
// exactly with tests/fixtures/render-stats.json. The fixture is the pre-swap baseline the
// three-from-npm swap is measured against (SALT-003). Normal runs only compare; the fixture is
// written only by an explicit STATS_REFRESH=1 run, per contracts/refresh-protocol.md.
//
// The scene mirrors visual.spec.js's in-game scene exactly (same URL settings, frame 45, one
// drawn frame), so the stats describe the same view the in-game.png reference shows.

const ORIGIN = 'http://localhost:4173/';
const IN_GAME_FRAME = 45; // same as visual.spec.js in-game scene
const FIXTURE = new URL('../fixtures/render-stats.json', import.meta.url);
const REFRESH = process.env.STATS_REFRESH === '1';

/** Errors must be clean before the stats are read, mirroring visual.spec.js's expectClean. */
async function expectClean(page) {
  const collected = await errors(page);
  expect(collected.page, `uncaught page errors:\n${collected.page.join('\n')}`).toEqual([]);
  expect(collected.console, `console errors:\n${collected.console.join('\n')}`).toEqual([]);
  expect(collected.game, `game errors:\n${collected.game.join('\n')}`).toEqual([]);
  expect(collected.clean).toBe(true);
}

test('in-game render stats match the pre-swap baseline', async ({ page }) => {
  const url = urlFor({ autostart: true });
  await openGame(page, ORIGIN + url);
  await step(page, IN_GAME_FRAME, { render: false });

  expect(await page.evaluate(() => window.__G.game.state)).toBe('playing');
  await expectClean(page);

  // Draw exactly one frame, then read the stats: they reflect the last drawn frame. Reading on a
  // non-drawn frame gives 0 or stale values, so a zero is a test bug and is never recorded.
  await step(page, 1, { render: true });
  const { calls, tris } = await page.evaluate(() => {
    const stats = window.__G.render.stats();
    return { calls: stats.calls, tris: stats.tris };
  });
  expect(Number.isInteger(calls) && calls > 0, `draw calls must be a positive integer, got ${calls}`).toBe(true);
  expect(Number.isInteger(tris) && tris > 0, `triangles must be a positive integer, got ${tris}`).toBe(true);

  if (REFRESH) {
    const build = process.env.STATS_BUILD;
    expect(build === 'pre-swap' || build === 'post-swap', 'STATS_BUILD must be "pre-swap" or "post-swap"').toBe(true);
    const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();
    const previous = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, 'utf8')) : {};
    const fixture = {
      scene: 'in-game',
      url,
      frame: IN_GAME_FRAME,
      recordedFrom: { commit, build },
      calls,
      tris,
    };
    writeFileSync(FIXTURE, `${JSON.stringify(fixture, null, 2)}\n`);
    const summary = `calls: ${previous.calls} -> ${calls}, tris: ${previous.tris} -> ${tris}`;
    console.log(`[stats-refresh] ${summary} (build=${build}, commit=${commit})`);
    test.info().annotations.push({
      type: 'stats-refresh',
      description: `recorded calls=${calls} tris=${tris} from the ${build} build at ${commit}`,
    });
    return;
  }

  // Normal run: compare exactly, never write. Every mismatch is visible, one per line.
  if (!existsSync(FIXTURE)) {
    throw new Error('render-stats fixture missing: run STATS_REFRESH=1 per refresh-protocol.md');
  }
  const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  const mismatches = [];
  if (calls !== fixture.calls) mismatches.push(`calls: expected ${fixture.calls}, got ${calls}`);
  if (tris !== fixture.tris) mismatches.push(`tris: expected ${fixture.tris}, got ${tris}`);
  expect(mismatches, mismatches.join('\n')).toEqual([]);
});

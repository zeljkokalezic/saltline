import { expect, test } from '@playwright/test';
import { errors, input, openGame, step, urlFor } from './support/driver.js';

// WP02 screenshot scenes (contracts/visual.md, research D2/D3, SALT-004).
//
// Each scene steps to a fixed frame with drawing off, draws exactly one frame, then captures.
// References live in tests/visual/__screenshots__/<scene>.png (snapshotPathTemplate in
// playwright.config.js). A normal run only compares; references are written only by an
// explicit `--update-snapshots` run.
//
// Tolerance is the worst per-scene difference measured across 10 identical runs of the
// unchanged build, plus a small margin (T008). See the Activity Log for the measured table.
// The references were re-recorded on the local GPU on 2026-12-07 (owner decision), after the
// unchanged build had passed the SwiftShader references; 10 repeated GPU runs of all four scenes
// then passed at the tolerances below unchanged (40 of 40), so the GPU is no noisier.

const ORIGIN = 'http://localhost:4173/';

// Measured from 10 identical runs of the unchanged build (T008; numbers in the Activity Log):
// - in-game / pause / settings: 0 differing pixels at threshold 0.
// - title: 7-35 differing pixels between runs, every one an 8-bit channel difference of exactly
//   1/255 in the text area (fallback-font rasterisation jitter). Pixelmatch normalises that to a
//   colour delta of ~0.004-0.005.
// threshold 0.02 is that measured delta plus a small margin (~4x, not 20x): it discards the
// 1/255 rasterisation jitter and still catches subtle shifts such as a 13/255 accent change
// (--signal #ffb347 -> #f2a63a), which fails all four scenes and moves ~465 px in in-game. A
// looser threshold (0.1 was tried) lets that accent shift pass, so it is not used.
// Pixel caps: title measured 7-35 noisy pixels, so maxDiffPixelRatio 0.0005 (461 of 921,600 px,
// 0.05%) is a margin over the measured worst; in-game / pause / settings measured 0 noisy
// pixels, so their cap is tighter (0.00005, 46 px) - that still absorbs a browser-update
// wobble and catches a small HUD change that the 0.05% cap would let through.
// timeout: the first compositor readback after a drawn frame takes ~5.5 s under SwiftShader
// (measured), just over Playwright's 5 s default; later shots are ~270 ms.
const THRESHOLD = 0.02;
const SNAPSHOT = {
  animations: 'disabled',
  threshold: THRESHOLD,
  maxDiffPixelRatio: 0.0005, // title: measured 7-35 noisy px; 461 px cap
  timeout: 30_000,
};
// Scenes that measured 0 differing pixels: a tighter cap still catches small-area changes.
const STABLE_SNAPSHOT = {
  ...SNAPSHOT,
  maxDiffPixelRatio: 0.00005, // 46 px cap
};

// Fixed capture frames. Game time is `frames / 60` because dt is canonical (research R2);
// nothing below depends on wall-clock time.
const IN_GAME_FRAME = 45; // 0.75 s of play: HUD settled, no wave warning yet
const TITLE_FRAME = 120; // 2 s into the title screen: intro bars and veil settled

/** Errors must be clean before any capture, so a scene never passes while the game logged errors. */
async function expectClean(page) {
  const collected = await errors(page);
  expect(collected.page, `uncaught page errors:\n${collected.page.join('\n')}`).toEqual([]);
  expect(collected.console, `console errors:\n${collected.console.join('\n')}`).toEqual([]);
  expect(collected.game, `game errors:\n${collected.game.join('\n')}`).toEqual([]);
  expect(collected.clean).toBe(true);
}

/**
 * Opens the game and steps to the pause screen. `Escape` is dispatched on both window and
 * document (research R5); the pause guard re-reads the pause key every frame after 0.35 s,
 * so the key is released right after the pause is entered to keep the scene stable.
 */
async function pauseAfter(page, frames) {
  await step(page, frames, { render: false });
  await input(page, { type: 'keydown', key: 'Escape', code: 'Escape' });
  await step(page, 1, { render: false }); // pause is applied inside the game update
  await input(page, { type: 'keyup', key: 'Escape', code: 'Escape' });
  await step(page, 1, { render: false });
}

test.describe('visual scenes', () => {
  test('title', async ({ page }) => {
    // shot=1 suppresses the title menu (the game calls show("title") only when !shot &&
    // !autostart), so the title scene sets the same render settings directly: q=test fixes
    // the test quality preset and dynres=0 turns dynamic resolution off, as shot=1 does.
    await openGame(page, ORIGIN + urlFor({ autostart: false, shot: undefined, q: 'test', dynres: '0' }));
    await step(page, TITLE_FRAME, { render: false });

    await expect(page.locator('.menu')).toHaveAttribute('data-screen', 'title');
    await expect(page.locator('.m-screen[data-s="title"]')).toBeVisible();
    expect(await page.evaluate(() => window.__G.game.state)).toBe('title');
    await expectClean(page);

    await step(page, 1, { render: true });
    await expect(page).toHaveScreenshot('title.png', SNAPSHOT);
  });

  test('in-game', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor({ autostart: true }));
    await step(page, IN_GAME_FRAME, { render: false });

    await expect(page.locator('.menu')).toHaveAttribute('data-screen', 'none');
    expect(await page.evaluate(() => window.__G.game.state)).toBe('playing');
    await expectClean(page);

    await step(page, 1, { render: true });
    await expect(page).toHaveScreenshot('in-game.png', STABLE_SNAPSHOT);
  });

  test('pause', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor({ autostart: true }));
    await pauseAfter(page, IN_GAME_FRAME);

    await expect(page.locator('.menu')).toHaveAttribute('data-screen', 'paused');
    await expect(page.locator('.m-screen[data-s="paused"]')).toBeVisible();
    expect(await page.evaluate(() => window.__G.game.state)).toBe('paused');
    await expectClean(page);

    await step(page, 1, { render: true });
    await expect(page).toHaveScreenshot('pause.png', STABLE_SNAPSHOT);
  });

  test('settings', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor({ autostart: true }));
    await pauseAfter(page, IN_GAME_FRAME);

    // Settings is opened from the pause menu; the paused section's button is the stable locator
    // (the title section has one too, but is hidden here).
    await page.locator('.m-screen[data-s="paused"] button[data-act="settings"]').click();
    await step(page, 1, { render: false });

    await expect(page.locator('.menu')).toHaveClass(/panel-open/);
    await expect(page.locator('.panel')).toBeVisible();
    await expect(page.locator('.panel-b[data-pane="settings"]')).toBeVisible();
    await expect(page.locator('.panel-b[data-pane="controls"]')).toBeHidden();
    expect(await page.evaluate(() => window.__G.game.state)).toBe('paused');
    await expectClean(page);

    await step(page, 1, { render: true });
    await expect(page).toHaveScreenshot('settings.png', STABLE_SNAPSHOT);
  });
});

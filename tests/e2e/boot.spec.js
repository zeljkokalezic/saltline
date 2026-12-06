import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';
import { checkBoot } from './boot-check.js';

// SALT-001 boot check against the production build (contracts/boot-check.md).
const QUERY = '?autostart=1&noaudio=1&seed=4207';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * The URL path of Vite's bundled entry (the single <script type="module" src="./assets/<name>.js"> in
 * dist/index.html). Read from the build rather than guessed, so the failure-injection route below can
 * never match nothing by a stale name (challenge A7).
 */
function bundledEntryPath() {
  const html = readFileSync(join(root, 'dist/index.html'), 'utf8');
  const tags = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1]);
  expect(tags, 'exactly one <script> in dist/index.html').toHaveLength(1);
  const src = /\ssrc="([^"]*)"/.exec(tags[0])?.[1];
  expect(src, 'the entry has a src').toMatch(/^\.\/assets\/[\w.-]+\.js$/);
  return new URL(`http://localhost:4173/${src.replace(/^\.\//, '')}`).pathname;
}

// One browser per test, killed afterwards. Under SwiftShader the game's renderer stays blocked on
// the GPU process long after the verdict is taken, which makes normal teardown slow (measured):
// with the shared worker browser the next test's newContext() waited ~50 s; browser.close() waits
// out Playwright's 30 s graceful-close timeout. Killing the browser server takes ~0.1 s.
// Launch and context options still come from playwright.config.js.
const test = base.extend({
  page: async (
    {
      playwright,
      browserName,
      headless,
      channel,
      launchOptions,
      viewport,
      userAgent,
      deviceScaleFactor,
      isMobile,
      hasTouch,
    },
    use,
  ) => {
    const browserType = playwright[browserName];
    const server = await browserType.launchServer({ ...launchOptions, headless, channel });
    try {
      const browser = await browserType.connect(server.wsEndpoint());
      const context = await browser.newContext({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });
      await use(await context.newPage());
    } finally {
      await server.kill();
    }
  },
});

async function attachVerdict(testInfo, verdict) {
  await testInfo.attach('boot-verdict.json', {
    body: JSON.stringify(verdict, null, 2),
    contentType: 'application/json',
  });
}

test('boots and plays from the site root', async ({ page }, testInfo) => {
  const verdict = await checkBoot(page, `http://localhost:4173/${QUERY}`);
  await attachVerdict(testInfo, verdict);
  expect(verdict.reasons).toEqual([]); // on failure this prints every broken rule
  expect(verdict.pass).toBe(true);
});

test('boots and plays from a sub-path', async ({ page }, testInfo) => {
  const verdict = await checkBoot(page, `http://localhost:4174/saltline/${QUERY}`);
  await attachVerdict(testInfo, verdict);
  expect(verdict.reasons).toEqual([]);
  expect(verdict.pass).toBe(true);
});

test('fails when the game script is broken', async ({ page }, testInfo) => {
  // WP04: the page no longer loads public/game/saltline.js; it loads the bundled entry module. A module
  // that throws while evaluating reports a page error, exactly as the classic script did. The assertion
  // below that pageErrors contains the injected text proves this route matched (challenge A7).
  const entryPath = bundledEntryPath();
  let matched = 0;
  await page.route(`**${entryPath}`, (route) => {
    matched += 1;
    return route.fulfill({ contentType: 'text/javascript', body: "throw new Error('injected boot failure');" });
  });
  const verdict = await checkBoot(page, `http://localhost:4173/${QUERY}`, {
    readyTimeoutMs: 8_000,
    playTimeoutMs: 2_000,
    observeMs: 1_000,
  });
  await attachVerdict(testInfo, verdict);
  expect(matched, 'the route matched the bundled entry').toBeGreaterThan(0);
  expect(verdict.pass).toBe(false);
  expect(verdict.reasons.join(' ')).toMatch(/ready|injected boot failure/);
  expect(verdict.pageErrors.join(' ')).toContain('injected boot failure');
});

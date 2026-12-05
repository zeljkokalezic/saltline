import { test as base, expect } from '@playwright/test';
import { checkBoot } from './boot-check.js';

// SALT-001 boot check against the production build (contracts/boot-check.md).
const QUERY = '?autostart=1&noaudio=1&seed=4207';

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
  await page.route('**/game/saltline.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "throw new Error('injected boot failure');" }),
  );
  const verdict = await checkBoot(page, `http://localhost:4173/${QUERY}`, {
    readyTimeoutMs: 8_000,
    playTimeoutMs: 2_000,
    observeMs: 1_000,
  });
  await attachVerdict(testInfo, verdict);
  expect(verdict.pass).toBe(false);
  expect(verdict.reasons.join(' ')).toMatch(/ready|injected boot failure/);
  expect(verdict.pageErrors.join(' ')).toContain('injected boot failure');
});

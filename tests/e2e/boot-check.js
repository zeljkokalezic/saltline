// One shared definition of "the game boots" (contracts/boot-check.md, SALT-001).
// Used by the positive tests and the negative test alike, so a FAIL in the negative test proves
// these exact rules can fail (FR-008).

const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

/**
 * @typedef {object} BootVerdict
 * @property {boolean} pass           all 8 rules hold
 * @property {string[]} reasons       one entry per broken rule
 * @property {string[]} consoleErrors console `error` messages (aborted-font noise excluded)
 * @property {string[]} pageErrors    uncaught exceptions
 * @property {string|null} fatal      window.__fatal at the end
 * @property {string[]} gameErrors    window.__errors at the end
 * @property {number} framesAdvanced  frames rendered during the observation window
 * @property {number} lateFramesAdvanced frames rendered in the second half of that window (rule 8)
 * @property {string|null} screen     .menu data-screen at the end
 */

/**
 * Open `url` and judge whether the game boots, renders, enters play and keeps running.
 * Never throws for a rule failure: every broken rule becomes a reason.
 *
 * Rule 8 calibration (deviation from the contract's "+20 frames in 5 s", recorded in the WP03
 * Activity Log): measured in-play rendering under headless SwiftShader at 1280x720 is a burst of
 * 12-17 frames in the first second of play, a ~6 s stall, then ~0.35 fps (about one frame every
 * 3 s), idle machine or not. 20 frames in 5 s is unreachable, and any plain total small enough to
 * pass could be met by the opening burst alone. So the window is 15 s and split in halves:
 * at least `minFrames` in total AND at least `minLateFrames` in the second half, which proves the
 * loop is still rendering after the burst (a game that freezes after the burst fails).
 * @returns {Promise<BootVerdict>}
 */
export async function checkBoot(
  page,
  url,
  { readyTimeoutMs = 45_000, playTimeoutMs = 15_000, observeMs = 15_000, minFrames = 10, minLateFrames = 1 } = {},
) {
  const reasons = [];
  const rawConsoleErrors = [];
  const pageErrors = [];
  const abortedFontUrls = new Set();
  let fatal = null;
  let gameErrors = [];
  let framesAdvanced = 0;
  let lateFramesAdvanced = 0;
  let screen = null;

  // Offline proof (NFR-005): Google Fonts is the only external dependency; block it every run.
  await page.route(FONT_HOSTS, (route) => route.abort());
  page.on('requestfailed', (req) => {
    if (FONT_HOSTS.test(req.url())) abortedFontUrls.add(req.url());
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') rawConsoleErrors.push({ text: msg.text(), url: msg.location()?.url ?? '' });
  });
  page.on('pageerror', (err) => pageErrors.push(String((err && err.stack) || err)));

  const evaluate = async (fn, fallback) => {
    try {
      return await page.evaluate(fn);
    } catch (err) {
      reasons.push(`page evaluation failed: ${String((err && err.message) || err)}`);
      return fallback;
    }
  };

  const navStart = Date.now();
  let navigated = true;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: readyTimeoutMs });
  } catch (err) {
    navigated = false;
    reasons.push(`navigation to ${url} failed: ${String((err && err.message) || err)}`);
  }

  // Rule 1: a WebGL context must exist, otherwise nothing below means anything.
  if (navigated) {
    const webgl = await evaluate(() => {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    }, false);
    if (!webgl) reasons.push('rule 1: WebGL unavailable');
  }
  if (!navigated || reasons.length > 0) return finish();

  // Rule 2: __ready within readyTimeoutMs of navigation start.
  let ready = false;
  try {
    const remaining = Math.max(1, readyTimeoutMs - (Date.now() - navStart));
    await page.waitForFunction(() => window.__ready === true, null, { timeout: remaining });
    ready = true;
  } catch {
    const state = await evaluate(
      () => ({ fatal: window.__fatal, bootMsg: document.getElementById('boot-msg')?.textContent ?? null }),
      {},
    );
    reasons.push(
      `rule 2: window.__ready not true within ${readyTimeoutMs} ms` +
        ` (__fatal=${JSON.stringify(state.fatal)}, boot-msg=${JSON.stringify(state.bootMsg)})`,
    );
  }

  if (ready) {
    // Rule 7: autostart takes the game into play (.menu data-screen "none").
    let playing = false;
    try {
      await page.waitForFunction(() => document.querySelector('.menu')?.dataset.screen === 'none', null, {
        timeout: playTimeoutMs,
      });
      playing = true;
    } catch {
      const s = await evaluate(() => document.querySelector('.menu')?.dataset.screen ?? null, null);
      reasons.push(`rule 7: .menu data-screen is ${JSON.stringify(s)}, not "none", ${playTimeoutMs} ms after ready`);
    }

    // Rule 8: the game keeps rendering while in play (see calibration note above).
    if (playing) {
      const half = Math.round(observeMs / 2);
      const before = await evaluate(() => window.__frames, NaN);
      await page.waitForTimeout(half);
      const mid = await evaluate(() => window.__frames, NaN);
      await page.waitForTimeout(observeMs - half);
      const after = await evaluate(() => window.__frames, NaN);
      framesAdvanced = after - before;
      lateFramesAdvanced = after - mid;
      if (!(framesAdvanced >= minFrames)) {
        reasons.push(`rule 8: window.__frames advanced by ${framesAdvanced} in ${observeMs} ms, need >= ${minFrames}`);
      }
      if (!(lateFramesAdvanced >= minLateFrames)) {
        reasons.push(
          `rule 8: window.__frames advanced by ${lateFramesAdvanced} in the last ${observeMs - half} ms` +
            ` of the window, need >= ${minLateFrames} (rendering stopped)`,
        );
      }
    } else {
      reasons.push('rule 8: frame advance not observed because the game never entered play');
    }
  } else {
    reasons.push('rule 7: not checked because the game never became ready');
    reasons.push('rule 8: not checked because the game never became ready');
  }

  return finish();

  async function finish() {
    if (navigated) {
      const end = await evaluate(
        () => ({
          fatal: window.__fatal,
          errors: window.__errors,
          screen: document.querySelector('.menu')?.dataset.screen ?? null,
        }),
        {},
      );
      fatal = end.fatal === undefined ? null : end.fatal;
      gameErrors = Array.isArray(end.errors) ? end.errors.map(String) : [];
      screen = end.screen ?? null;

      // Rules 3 and 4 are only meaningful once rule 1 passed (the game script got to run).
      if (!reasons.some((r) => r.startsWith('rule 1:'))) {
        // Rule 3
        if (end.fatal !== null) reasons.push(`rule 3: window.__fatal is ${JSON.stringify(end.fatal)}, expected null`);
        // Rule 4
        if (!Array.isArray(end.errors)) {
          reasons.push(`rule 4: window.__errors is ${JSON.stringify(end.errors)}, expected an empty array`);
        } else if (end.errors.length > 0) {
          reasons.push(`rule 4: window.__errors has ${end.errors.length} entr(y/ies): ${JSON.stringify(gameErrors)}`);
        }
      }
    }

    // Rule 5
    if (pageErrors.length > 0) {
      reasons.push(`rule 5: ${pageErrors.length} uncaught page exception(s): ${pageErrors.map(firstLine).join(' | ')}`);
    }

    // Rule 6: only the resource-load error Chromium logs for each font request we aborted is excused.
    const consoleErrors = rawConsoleErrors
      .filter((e) => !(abortedFontUrls.has(e.url) && /^Failed to load resource: net::ERR_FAILED$/.test(e.text)))
      .map((e) => (e.url ? `${e.text} (${e.url})` : e.text));
    if (consoleErrors.length > 0) {
      reasons.push(`rule 6: ${consoleErrors.length} console error(s): ${consoleErrors.join(' | ')}`);
    }

    return {
      pass: reasons.length === 0,
      reasons,
      consoleErrors,
      pageErrors,
      fatal,
      gameErrors,
      framesAdvanced,
      lateFramesAdvanced,
      screen,
    };
  }
}

function firstLine(s) {
  return String(s).split('\n')[0];
}

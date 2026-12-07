// Node-side helpers for the frame driver (contracts/frame-driver.md).
//
// Imported only by the visual/replay specs (WP02/WP03). Boot specs keep using
// checkBoot() from ./boot-check.js unchanged: boot rule 8 observes the real loop,
// so the driver is never installed on boot-check pages.
//
// Node 26 + @playwright/test only: no new dependency.
import { frameDriver } from './frame-driver.js';

// Same predicate as the FONT_HOSTS constant in ./boot-check.js (NFR-005: Google
// Fonts is the only external dependency, blocked every run). boot-check.js does
// not export it and WP01 owns only tests/e2e/support/, so it is copied here
// instead of imported; keep the two in step when the offline rule changes.
const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

const FONT_ABORT_NOISE = /^Failed to load resource: net::ERR_FAILED$/;

// Canonical run settings (research R1/R2/R8): fixed 1/60 s step, test quality
// preset, no audio, seeded build. `autostart` is added unless explicitly denied.
const CANONICAL_SETTINGS = { seed: 4207, shot: 1, noaudio: 1, dt: 1 / 60 };

// Per-page error collectors registered by openGame(). Keyed weakly so pages can
// be discarded without leaking.
const collectors = new WeakMap();

function collectorFor(page) {
  let collector = collectors.get(page);
  if (!collector) {
    collector = { pageErrors: [], rawConsole: [], abortedFonts: new Set() };
    collectors.set(page, collector);
  }
  return collector;
}

function consoleErrorsFor(collector) {
  // Only the resource-load error Chromium logs for each font request we aborted
  // is excused (same filter as boot-check.js rule 6).
  return collector.rawConsole
    .filter((entry) => !(collector.abortedFonts.has(entry.url) && FONT_ABORT_NOISE.test(entry.text)))
    .map((entry) => (entry.url ? `${entry.text} (${entry.url})` : entry.text));
}

function firstLine(value) {
  return String(value).split('\n')[0];
}

/**
 * Canonical query string for a game URL (data-model.md ReplayFile.url).
 * `autostart` defaults to 1; pass `{ autostart: false }` for the title scene.
 * Extra settings keys are appended after the canonical ones.
 */
export function urlFor(settings = {}) {
  const merged = { ...CANONICAL_SETTINGS, ...settings };
  const params = new URLSearchParams();
  if (settings.autostart !== false) params.set('autostart', String(settings.autostart ?? 1));
  for (const [key, value] of Object.entries(merged)) {
    if (key === 'autostart' || value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

/**
 * Opens the game with the driver installed, blocks fonts, collects errors and
 * proves boot: the driver's own two drawn frames must set window.__ready.
 * Throws with the collected reason if __fatal is set or __ready never appears.
 * `url` is authoritative; if it carries no query string, urlFor({ autostart }) is appended.
 */
export async function openGame(page, url, { autostart = true } = {}) {
  const collector = collectorFor(page);

  await page.route(FONT_HOSTS, (route) => route.abort());
  page.on('requestfailed', (req) => {
    if (FONT_HOSTS.test(req.url())) collector.abortedFonts.add(req.url());
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') collector.rawConsole.push({ text: msg.text(), url: msg.location()?.url ?? '' });
  });
  page.on('pageerror', (err) => collector.pageErrors.push(String(err?.stack || err)));

  await page.addInitScript(frameDriver);

  const target = url.includes('?') ? url : url + urlFor({ autostart });
  await page.goto(target, { waitUntil: 'load', timeout: 60_000 });

  // Wait for the captured callback (<= 60 s), but fail fast on a boot fatal or
  // an uncaught page error rather than hanging out the full cap.
  const deadline = Date.now() + 60_000;
  let bootState = null;
  let reason = null;
  while (Date.now() < deadline) {
    try {
      bootState = await page.evaluate(() => ({
        driverReady: !!(window.__driver && window.__driver.ready === true),
        fatal: window.__fatal === undefined ? null : window.__fatal,
        ready: window.__ready === undefined ? null : window.__ready,
        frames: window.__frames === undefined ? null : window.__frames,
      }));
    } catch (err) {
      reason = `page evaluation failed: ${String(err?.message || err)}`;
      break;
    }
    if (bootState.driverReady) break;
    if (bootState.fatal !== null) {
      reason = `game boot failed before the driver was ready: __fatal=${JSON.stringify(bootState.fatal)}`;
      break;
    }
    if (collector.pageErrors.length > 0) {
      reason = `${collector.pageErrors.length} uncaught page error(s) before the driver was ready: ${collector.pageErrors.map(firstLine).join(' | ')}`;
      break;
    }
    await page.waitForTimeout(100);
  }
  if (!bootState?.driverReady) {
    throw new Error(
      `driver never became ready${reason ? ` — ${reason}` : ''} ` +
        `(__ready=${JSON.stringify(bootState ? bootState.ready : null)}, ` +
        `__frames=${JSON.stringify(bootState ? bootState.frames : null)}, ` +
        `__fatal=${JSON.stringify(bootState ? bootState.fatal : null)})`,
    );
  }

  // The game flips window.__ready at frame 2 inside the captured callback, so
  // the driver draws these two frames itself (T004).
  await step(page, 2, { render: true });

  const afterBoot = await page.evaluate(() => ({
    ready: window.__ready === true,
    fatal: window.__fatal === undefined ? null : window.__fatal,
    frames: window.__frames === undefined ? null : window.__frames,
  }));
  if (afterBoot.fatal !== null) throw new Error(`game boot failed: __fatal=${JSON.stringify(afterBoot.fatal)}`);
  if (!afterBoot.ready) {
    throw new Error(`game did not reach __ready after 2 drawn frames (__frames=${JSON.stringify(afterBoot.frames)})`);
  }

  return { ready: true, url: target };
}

/** Steps `n` frames. `{ render: false }` (default) temporarily no-ops drawing. */
export async function step(page, n, options = {}) {
  return page.evaluate(([count, opts]) => window.__driver.step(count, opts), [n, options]);
}

/**
 * Dispatches one InputEvent (data-model.md). Keys go to both window and document
 * (research R5); mouse events go to the game canvas; `wheel` goes to the canvas and
 * bubbles to the window listener the weapon-switch input installs (contracts/input-bindings.md).
 * Never steps frames.
 */
export async function input(page, event) {
  await page.evaluate((ev) => {
    const type = ev.type;
    if (type === 'keydown' || type === 'keyup') {
      const key = ev.key || ev.code || '';
      const make = () => new KeyboardEvent(type, { code: ev.code || '', key: key, bubbles: true, cancelable: true });
      window.dispatchEvent(make());
      document.dispatchEvent(make());
      return;
    }
    const canvas = document.querySelector('canvas');
    if (!canvas) throw new Error('input: canvas not found');
    if (type === 'mousedown' || type === 'mouseup') {
      canvas.dispatchEvent(new MouseEvent(type, { button: ev.button ?? 0, bubbles: true, cancelable: true }));
      return;
    }
    if (type === 'mousemove') {
      const move = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: ev.clientX ?? 0,
        clientY: ev.clientY ?? 0,
      });
      Object.defineProperty(move, 'movementX', { value: ev.dx ?? 0 });
      Object.defineProperty(move, 'movementY', { value: ev.dy ?? 0 });
      canvas.dispatchEvent(move);
      return;
    }
    if (type === 'wheel') {
      canvas.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: ev.deltaY ?? 100,
          deltaMode: ev.deltaMode ?? 1,
          bubbles: true,
          cancelable: true,
        }),
      );
      return;
    }
    throw new Error(`input: unsupported event type ${String(type)}`);
  }, event);
}

/**
 * Plays a replay file: inputs are applied at their frames (frame 0 = before the
 * first step), with one step between events, then the remaining frames are
 * stepped. `frames` counts steps after openGame's two boot frames.
 * Returns the StateSnapshot.
 */
export async function play(page, replayFile) {
  const inputs = Array.isArray(replayFile?.inputs) ? [...replayFile.inputs].sort((a, b) => a.frame - b.frame) : [];
  const total = Number.isInteger(replayFile?.frames) ? replayFile.frames : 0;
  let cursor = 0;
  for (const event of inputs) {
    const targetFrame = Number.isInteger(event.frame) ? event.frame : cursor;
    if (targetFrame > cursor) {
      await step(page, targetFrame - cursor);
      cursor = targetFrame;
    }
    await input(page, event);
  }
  await step(page, Math.max(0, total - cursor));
  return snapshot(page);
}

/** StateSnapshot (data-model.md), with page/console error counts from the node side. */
export async function snapshot(page) {
  const snap = await page.evaluate(() => window.__driver.snapshot());
  const collector = collectors.get(page);
  if (collector && snap && typeof snap === 'object') {
    snap.errors = {
      page: collector.pageErrors.length,
      console: consoleErrorsFor(collector).length,
      game: snap.errors && snap.errors.game != null ? snap.errors.game : null,
      messages: snap.errors && Array.isArray(snap.errors.messages) ? snap.errors.messages : [],
    };
  }
  return snap;
}

/** Collected page errors, console errors (font noise excluded) and window.__errors. */
export async function errors(page) {
  const collector = collectorFor(page);
  const game = await page.evaluate(() => (Array.isArray(window.__errors) ? window.__errors.map(String) : []));
  const consoleErrors = consoleErrorsFor(collector);
  return {
    page: collector.pageErrors.slice(),
    console: consoleErrors,
    game: game,
    clean: collector.pageErrors.length === 0 && consoleErrors.length === 0 && game.length === 0,
  };
}

import { expect, test } from '@playwright/test';
import { errors, input, openGame, step, urlFor } from './support/driver.js';

// Automated coverage of the weapon-switching rules in the real game (WP07, research R13, NFR-006).
//
// Every case drives the production build through the frame driver (tests/e2e/support/driver.js) and
// reads real game state — `window.__G.weapon.arsenal` (contracts/arsenal-api.md) plus a small log of
// `weapon:fire` / `weapon:switch` / `weapon:reload` events and of the damage each shot requests. No
// game code is mocked and no reference file is written: each test opens its own page and fails when
// the rule it covers is broken (the mutation sanity run in the WP07 Activity Log shows which cases
// fail for which broken rule).
//
// Timing is counted in frames, never in wall time: `dt` is fixed at 1/60 s (research R2), so one
// frame is exactly 1/60 s of game time. Drawing is off except where the render stats are read.
//
// Fire is `Enter` (bound to fire, contracts/input-bindings.md): synthetic mouse buttons do nothing
// without pointer lock.

const ORIGIN = 'http://localhost:4173/';

// Filled magazines and per-shot damage (FR-003..FR-006, FR-017).
const RIFLE_FULL = { ammo: 30, reserve: 150 };
const PISTOL_FULL = { ammo: 12, reserve: 48 };
const RIFLE_DAMAGE = 26;
const PISTOL_DAMAGE = 34;

// SC-002 draw limits: 0.5 s for the pistol, 0.8 s for the rifle, in frames at 60 fps.
const PISTOL_DRAW_LIMIT = 30;
const RIFLE_DRAW_LIMIT = 48;
// Generous cap for setup draws and for waits that are not the thing under test.
const DRAW_CAP = 120;

const keyDown = (code, key) => ({ type: 'keydown', code, key: key || code });
const keyUp = (code, key) => ({ type: 'keyup', code, key: key || code });
const ENTER = { code: 'Enter', key: 'Enter' };
const FIRE = 'Enter';

/** Errors must be clean at the end of every case, so a broken game never passes silently. */
async function expectClean(page) {
  const collected = await errors(page);
  expect(collected.page, `uncaught page errors:\n${collected.page.join('\n')}`).toEqual([]);
  expect(collected.console, `console errors:\n${collected.console.join('\n')}`).toEqual([]);
  expect(collected.game, `game errors:\n${collected.game.join('\n')}`).toEqual([]);
  expect(collected.clean).toBe(true);
}

/** The arsenal snapshot (contracts/arsenal-api.md): drawn weapon, draw progress and both count sets. */
async function arsenal(page) {
  return page.evaluate(() => window.__G.weapon.arsenal);
}

async function gameState(page) {
  return page.evaluate(() => window.__G.game.state);
}

/** Key press: down, one frame (the game consumes input inside the frame), up. Never fires twice. */
async function press(page, code, key) {
  await input(page, keyDown(code, key));
  await step(page, 1);
  await input(page, keyUp(code, key));
}

/** Holds the trigger for `frames` frames (FR-003: the pistol fires once, on the pull, not while held). */
async function holdFire(page, frames) {
  await input(page, keyDown(FIRE, ENTER.key));
  await step(page, frames);
  await input(page, keyUp(FIRE, ENTER.key));
}

/**
 * `count` trigger pulls `spacing` frames apart (FR-004: spaced taps fire one shot each). The press
 * itself steps one frame, so `spacing - 1` frames separate two presses.
 */
async function tapFire(page, count, spacing) {
  for (let tap = 0; tap < count; tap += 1) {
    await press(page, FIRE, ENTER.key);
    if (tap < count - 1) await step(page, spacing - 1);
  }
}

/**
 * Holds the trigger until the given weapon's magazine is at or below `ammo`, then releases. Returns
 * the frames stepped (-1 and a failure when the magazine never got there). Used to empty a magazine
 * exactly, without depending on the fire rate.
 */
async function holdFireUntilMagazine(page, weapon, ammo, maxFrames = 900) {
  await input(page, keyDown(FIRE, ENTER.key));
  const frames = await page.evaluate(
    ([kind, target, cap]) => {
      for (let stepped = 0; stepped < cap; stepped += 1) {
        window.__driver.step(1);
        if (window.__G.weapon.arsenal[kind].ammo <= target) return stepped + 1;
      }
      return -1;
    },
    [weapon, ammo, maxFrames],
  );
  await input(page, keyUp(FIRE, ENTER.key));
  expect(frames, `${weapon} never reached ${ammo} rounds within ${maxFrames} frames`).toBeGreaterThan(0);
  return frames;
}

/**
 * Steps one frame at a time until no draw is in progress and returns how many frames it took (-1
 * when the draw was still running after `maxFrames`). Runs inside the page: one round trip.
 */
async function stepUntilReady(page, maxFrames = DRAW_CAP) {
  return page.evaluate((cap) => {
    for (let stepped = 0; stepped <= cap; stepped += 1) {
      if (!window.__G.weapon.arsenal.drawing) return stepped;
      window.__driver.step(1);
    }
    return -1;
  }, maxFrames);
}

/**
 * Steps the frame that consumes a queued request (a key press has already done this) and then waits
 * for the draw. Returns the frames from the request until the weapon is ready.
 */
async function waitForDraw(page) {
  await step(page, 1);
  const extra = await stepUntilReady(page);
  expect(extra, 'the draw never finished').toBeGreaterThanOrEqual(0);
  return 1 + extra;
}

/** Switches with a key and waits for the draw. Returns the frames from the input until it is ready. */
async function switchByKey(page, code, key) {
  await press(page, code, key);
  const extra = await stepUntilReady(page);
  expect(extra, 'the draw never finished').toBeGreaterThanOrEqual(0);
  return 1 + extra;
}

/** One wheel notch (`deltaMode` 1: one notch per event, contracts/input-bindings.md) and the draw. */
async function wheelSwitch(page, deltaY) {
  await input(page, { type: 'wheel', deltaY, deltaMode: 1 });
  return waitForDraw(page);
}

/** Switches programmatically (contracts/arsenal-api.md `select`) and waits for the draw: setup only. */
async function selectWeapon(page, kind) {
  await page.evaluate((requested) => window.__G.weapon.select(requested), kind);
  return waitForDraw(page);
}

/**
 * Installs the observation the cases read: a log of `weapon:fire` (weapon kind), `weapon:switch`
 * (from/to/auto) and `weapon:reload` (phase) events, and a `combat.playerShot` wrapper that records
 * the damage each shot requests and calls the original through. Test-side instrumentation only.
 */
async function installLogs(page) {
  await page.evaluate(() => {
    const game = window.__G;
    const log = { fire: [], switch: [], reload: [], dry: [], shots: [] };
    window.__weaponLog = log;
    game.events.on('weapon:fire', (event) => log.fire.push({ weapon: event.weapon }));
    game.events.on('weapon:switch', (event) => log.switch.push({ from: event.from, to: event.to, auto: !!event.auto }));
    game.events.on('weapon:reload', (event) => log.reload.push({ phase: event.phase, weapon: event.weapon }));
    game.events.on('weapon:dry', (event) => log.dry.push({ weapon: event.weapon }));
    const combat = game.combat;
    const playerShot = combat.playerShot;
    combat.playerShot = function recordShot(origin, direction, options) {
      log.shots.push({ damage: options?.damage, drawn: game.weapon.arsenal.drawn });
      return playerShot.call(combat, origin, direction, options);
    };
  });
}

async function weaponLog(page) {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.__weaponLog)));
}

/** `Escape` in and out of the pause menu, the way visual.spec.js pauses. */
async function pause(page) {
  await press(page, 'Escape');
  expect(await gameState(page)).toBe('paused');
}

/** Leaves the pause menu. The 0.35 s pause grace swallows an instant resume, so step past it first. */
async function resume(page) {
  await step(page, 25);
  await press(page, 'Escape');
  expect(await gameState(page)).toBe('playing');
}

/**
 * Presses a menu button through its own click handler. A real pointer click is not usable here: the
 * location card (`.loc-card`, opacity 0 outside the intro) sits over the Deploy and Restart buttons
 * and swallows the hit test, so the click is dispatched on the button instead — the same delegated
 * `click` listener on `.menu` a pointer click would reach.
 */
async function clickMenuButton(page, selector) {
  await page.locator(selector).dispatchEvent('click');
}

/** Empties the event log after a setup step, so a case asserts on its own actions only. */
async function clearLog(page) {
  await page.evaluate(() => {
    for (const key of Object.keys(window.__weaponLog)) window.__weaponLog[key].length = 0;
  });
}

/** Steps until the game is playing again (after a deploy or a restart the intro runs first). */
async function stepUntilPlaying(page, maxFrames = 300) {
  const frames = await page.evaluate((cap) => {
    for (let stepped = 0; stepped <= cap; stepped += 1) {
      if (window.__G.game.state === 'playing') return stepped;
      window.__driver.step(1);
    }
    return -1;
  }, maxFrames);
  expect(frames, `the game never returned to play within ${maxFrames} frames`).toBeGreaterThanOrEqual(0);
  return frames;
}

// --------------------------------------------------------------------------- US1: the pistol (FR-003..FR-006)

test.describe('pistol', () => {
  test('2 draws the pistol, the HUD names it and its counts are 12 / 48', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);
    expect((await arsenal(page)).drawn).toBe('rifle');

    await switchByKey(page, 'Digit2');

    const state = await arsenal(page);
    expect(state.drawn).toBe('pistol');
    expect(state.drawing).toBe(false);
    expect(state.pistol).toMatchObject(PISTOL_FULL);
    expect(state.rifle).toMatchObject(RIFLE_FULL);
    // FR-002: the HUD shows the drawn weapon's name and counts; it repaints inside the frame.
    await step(page, 2);
    await expect(page.locator('.h-wname')).toContainText('Pistol');
    await expectClean(page);
  });

  test('holding the trigger fires exactly one pistol shot (FR-003)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);
    await switchByKey(page, 'Digit2');

    await holdFire(page, 120); // 2 s of held trigger

    const log = await weaponLog(page);
    expect(log.fire).toEqual([{ weapon: 'pistol' }]);
    expect((await arsenal(page)).pistol.ammo).toBe(PISTOL_FULL.ammo - 1);
    await expectClean(page);
  });

  test('five taps 12 frames apart fire five shots (FR-004)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);
    await switchByKey(page, 'Digit2');

    await tapFire(page, 5, 12);

    const log = await weaponLog(page);
    expect(log.fire).toHaveLength(5);
    expect((await arsenal(page)).pistol).toMatchObject({ ammo: PISTOL_FULL.ammo - 5 });
    await expectClean(page);
  });

  test('fast taps are capped at the pistol fire rate (FR-005)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);
    await switchByKey(page, 'Digit2');

    // 15 pulls one every 2 frames: 28 frames = 0.5 s of game time. At 6 shots per second the most
    // that fits is floor(0.5 * 6) + 1 (the first pull), and a working semi-auto fires at least two.
    await tapFire(page, 15, 2);

    const log = await weaponLog(page);
    const cap = Math.floor(0.5 * 6) + 1;
    expect(log.fire.length, `${log.fire.length} shots in 0.5 s exceeds the 6/s cap of ${cap}`).toBeLessThanOrEqual(cap);
    expect(log.fire.length, 'the pistol did not fire at all').toBeGreaterThanOrEqual(2);
    await expectClean(page);
  });

  test('a pistol shot requests 34 damage and a rifle shot 26 (FR-006)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await holdFire(page, 20); // the rifle, full auto
    await switchByKey(page, 'Digit2');
    await tapFire(page, 2, 12);

    const log = await weaponLog(page);
    const rifleShots = log.shots.filter((shot) => shot.drawn === 'rifle');
    const pistolShots = log.shots.filter((shot) => shot.drawn === 'pistol');
    expect(rifleShots.length, 'the rifle fired no shot').toBeGreaterThan(0);
    expect(pistolShots.length, 'the pistol fired no shot').toBeGreaterThan(0);
    expect(rifleShots.map((shot) => shot.damage)).toEqual(rifleShots.map(() => RIFLE_DAMAGE));
    expect(pistolShots.map((shot) => shot.damage)).toEqual(pistolShots.map(() => PISTOL_DAMAGE));
    await expectClean(page);
  });

  test('reloading uses the pistol reserve and leaves the rifle alone (FR-006, US1)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);
    await switchByKey(page, 'Digit2');

    await tapFire(page, 3, 12); // pistol 9 / 48
    expect((await arsenal(page)).pistol).toMatchObject({ ammo: 9, reserve: PISTOL_FULL.reserve });

    await press(page, 'KeyR');
    await step(page, 95); // 1.58 s: past the pistol's 1.5 s tactical reload and its 0.95 s mag-in

    const state = await arsenal(page);
    expect(state.pistol).toMatchObject({ ammo: 12, reserve: 45 });
    expect(state.rifle).toMatchObject(RIFLE_FULL);
    await expectClean(page);
  });
});

// --------------------------------------------------------------------------- US2: switching

test.describe('switching', () => {
  test('1, 2, Q and the wheel each draw the expected weapon (FR-009, FR-010)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await switchByKey(page, 'Digit2');
    expect((await arsenal(page)).drawn).toBe('pistol');
    await switchByKey(page, 'Digit1');
    expect((await arsenal(page)).drawn).toBe('rifle');
    await switchByKey(page, 'KeyQ');
    expect((await arsenal(page)).drawn).toBe('pistol');
    await wheelSwitch(page, -100); // up: back to the rifle
    expect((await arsenal(page)).drawn).toBe('rifle');
    await wheelSwitch(page, 100); // down: the pistol again (direction does not matter, every notch toggles)
    expect((await arsenal(page)).drawn).toBe('pistol');

    const log = await weaponLog(page);
    expect(log.switch.map((entry) => `${entry.from}>${entry.to}${entry.auto ? '(auto)' : ''}`)).toEqual([
      'rifle>pistol',
      'pistol>rifle',
      'rifle>pistol',
      'pistol>rifle',
      'rifle>pistol',
    ]);
    await expectClean(page);
  });

  test('1 with the rifle drawn changes nothing (FR-013)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await press(page, 'Digit1');
    await step(page, 2);

    expect((await arsenal(page)).drawing).toBe(false);
    expect((await arsenal(page)).drawn).toBe('rifle');
    expect((await weaponLog(page)).switch).toEqual([]);
    await expectClean(page);
  });

  test('the pistol is ready within 0.5 s and the rifle within 0.8 s of the input (SC-002)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    const pistolFrames = await switchByKey(page, 'Digit2');
    expect(pistolFrames).toBeGreaterThan(0);
    expect(pistolFrames, `the pistol draw took ${pistolFrames} frames, over the 0.5 s limit`).toBeLessThanOrEqual(
      PISTOL_DRAW_LIMIT,
    );
    // FR-003: the weapon is usable as soon as the draw is done — the first pull fires.
    const before = (await weaponLog(page)).fire.length;
    await press(page, FIRE, ENTER.key);
    expect((await weaponLog(page)).fire.length).toBe(before + 1);

    const rifleFrames = await switchByKey(page, 'Digit1');
    expect(rifleFrames, `the rifle draw took ${rifleFrames} frames, over the 0.8 s limit`).toBeLessThanOrEqual(
      RIFLE_DRAW_LIMIT,
    );
    await expectClean(page);
  });

  test('no shot during a draw (FR-013)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);
    await switchByKey(page, 'Digit2');

    // Trigger down, then 1: the rifle is drawn while the trigger is held. One row per frame: whether
    // a draw was in progress after the frame and how many shots that frame fired.
    await input(page, keyDown(FIRE, ENTER.key));
    await input(page, keyDown('Digit1'));
    const trace = await page.evaluate(() => {
      const rows = [];
      for (let stepped = 0; stepped < 60; stepped += 1) {
        window.__driver.step(1);
        rows.push({ drawing: window.__G.weapon.arsenal.drawing, fired: window.__weaponLog.fire.length });
      }
      return rows;
    });
    await input(page, keyUp(FIRE, ENTER.key));
    await input(page, keyUp('Digit1'));

    const shotsByFrame = trace.map((row, index) => ({
      drawing: row.drawing,
      fired: row.fired - (index > 0 ? trace[index - 1].fired : 0),
    }));
    // `drawing` is read after the frame: the arsenal blocks fire exactly while a draw is in progress,
    // so a shot on a frame that still ends mid-draw is the failure this case looks for.
    expect(
      shotsByFrame.some((row) => row.drawing),
      'no draw was in progress',
    ).toBe(true);
    expect(
      shotsByFrame.some((row) => row.fired > 0),
      'the rifle never fired once the draw ended',
    ).toBe(true);
    expect(
      shotsByFrame.filter((row) => row.drawing && row.fired > 0),
      'a shot was fired while a draw was in progress',
    ).toEqual([]);
    await expectClean(page);
  });

  test('switching mid-reload cancels it with no rounds lost (FR-014)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await holdFireUntilMagazine(page, 'rifle', 25); // rifle 25 / 150
    expect((await arsenal(page)).rifle).toMatchObject({ ammo: 25 });

    await press(page, 'KeyR');
    await step(page, 20); // 0.33 s in, before the rifle's mag-in at 1.345 s
    expect((await arsenal(page)).rifle.state).toBe('reloading');

    await switchByKey(page, 'Digit2');
    const afterSwitch = await weaponLog(page);
    expect(afterSwitch.reload).toContainEqual({ phase: 'cancel', weapon: 'rifle' });
    expect((await arsenal(page)).rifle).toMatchObject({ ammo: 25, reserve: 150 });

    await switchByKey(page, 'Digit1');
    await press(page, 'KeyR');
    await step(page, 135); // 2.25 s: past the rifle's 2.1 s tactical reload

    const state = await arsenal(page);
    expect(state.rifle).toMatchObject({ ammo: 30, reserve: 145 });
    expect(state.pistol).toMatchObject(PISTOL_FULL);
    await expectClean(page);
  });

  test('switching while paused does nothing (FR-015)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await pause(page);
    await press(page, 'Digit2');
    await press(page, 'KeyQ');
    await input(page, { type: 'wheel', deltaY: -100, deltaMode: 1 });
    await step(page, 5);
    expect((await arsenal(page)).drawn).toBe('rifle');

    await resume(page);
    await step(page, 5);
    expect((await arsenal(page)).drawn).toBe('rifle');
    expect((await weaponLog(page)).switch).toEqual([]);
    await expectClean(page);
  });

  test('switching on the title screen does nothing and Deploy draws the rifle (FR-015)', async ({ page }) => {
    // shot is dropped so the title menu shows (the way visual.spec.js's title scene opens).
    await openGame(page, ORIGIN + urlFor({ autostart: false, shot: undefined, q: 'test', dynres: '0' }));
    await installLogs(page);
    expect(await gameState(page)).toBe('title');

    await press(page, 'Digit2');
    await press(page, 'KeyQ');
    await input(page, { type: 'wheel', deltaY: -100, deltaMode: 1 });
    await step(page, 5);
    expect((await arsenal(page)).drawn).toBe('rifle');
    expect((await weaponLog(page)).switch).toEqual([]);

    await clickMenuButton(page, '.m-screen[data-s="title"] button[data-act="deploy"]');
    await stepUntilPlaying(page);
    expect(await gameState(page)).toBe('playing');
    expect((await arsenal(page)).drawn).toBe('rifle');
    expect((await arsenal(page)).rifle).toMatchObject(RIFLE_FULL);
    expect((await weaponLog(page)).switch).toEqual([]);
    await expectClean(page);
  });
});

// --------------------------------------------------------------------------- US3: ammunition and backup

test.describe('ammunition and backup', () => {
  test('each weapon keeps its own counts (FR-007, US3 scenario 1)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await holdFireUntilMagazine(page, 'rifle', 7); // 23 rounds fired: rifle 7 / 150
    await page.evaluate(() => window.__G.weapon.addAmmo(40 - window.__G.weapon.reserve));
    expect((await arsenal(page)).rifle).toMatchObject({ ammo: 7, reserve: 40 });
    expect((await arsenal(page)).pistol).toMatchObject(PISTOL_FULL);

    await switchByKey(page, 'Digit2');
    expect((await arsenal(page)).rifle).toMatchObject({ ammo: 7, reserve: 40 }); // the holstered rifle is frozen
    await tapFire(page, 3, 12);
    expect((await arsenal(page)).pistol).toMatchObject({ ammo: 9, reserve: 48 });

    await switchByKey(page, 'Digit1');
    const state = await arsenal(page);
    expect(state.rifle).toMatchObject({ ammo: 7, reserve: 40 });
    expect(state.pistol).toMatchObject({ ammo: 9, reserve: 48 });
    await expectClean(page);
  });

  test('the rifle auto-switches only when it is fully empty and the pistol has rounds (FR-016)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await page.evaluate(() => window.__G.weapon.addAmmo(-150)); // rifle 30 / 0
    await holdFireUntilMagazine(page, 'rifle', 0);
    await clearLog(page);
    expect((await arsenal(page)).drawn).toBe('rifle');

    // A frame with the trigger released first, so the next pull is a real rising edge.
    await step(page, 2);
    await press(page, FIRE, ENTER.key); // one new trigger pull with nothing left in the rifle
    const log = await weaponLog(page);
    expect(log.switch).toEqual([{ from: 'rifle', to: 'pistol', auto: true }]);

    const frames = await stepUntilReady(page);
    expect(frames).toBeGreaterThanOrEqual(0);
    expect(1 + frames, `the auto-switch draw took ${1 + frames} frames`).toBeLessThanOrEqual(PISTOL_DRAW_LIMIT);
    expect((await arsenal(page)).drawn).toBe('pistol');
    await expectClean(page);
  });

  test('an empty magazine with reserve does not auto-switch (FR-016)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await holdFireUntilMagazine(page, 'rifle', 0); // rifle 0 / 120, reserve untouched
    expect((await arsenal(page)).rifle).toMatchObject({ ammo: 0, reserve: RIFLE_FULL.reserve });
    await clearLog(page);

    await step(page, 2); // a frame without the trigger, so the next pull is a rising edge
    await press(page, FIRE, ENTER.key);
    await step(page, 20);

    const state = await arsenal(page);
    const log = await weaponLog(page);
    expect(state.drawn).toBe('rifle');
    expect(log.switch).toEqual([]);
    // The pull was seen: the rifle's own dry click fired, it just had no reason to hand over.
    expect(log.dry).toContainEqual({ weapon: 'rifle' });
    await expectClean(page);
  });

  test('no auto-switch toward an empty pistol (FR-016)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await selectWeapon(page, 'pistol');
    await page.evaluate(() => window.__G.weapon.addAmmo(-48)); // pistol 12 / 0
    await tapFire(page, 12, 12);
    expect((await arsenal(page)).pistol).toMatchObject({ ammo: 0, reserve: 0 });

    await selectWeapon(page, 'rifle');
    await page.evaluate(() => window.__G.weapon.addAmmo(-150)); // rifle 30 / 0
    await holdFireUntilMagazine(page, 'rifle', 0);
    await clearLog(page);

    await step(page, 2); // a frame without the trigger, so the next pull is a rising edge
    await press(page, FIRE, ENTER.key); // a pull with the rifle empty and the pistol empty too
    await step(page, 20);

    const state = await arsenal(page);
    const log = await weaponLog(page);
    expect(state.drawn).toBe('rifle');
    expect(log.switch).toEqual([]);
    expect(log.dry, 'the trigger pull was never seen by the rifle').toContainEqual({ weapon: 'rifle' });
    await expectClean(page);
  });

  test('restarting the mission refills both weapons and draws the rifle (FR-017)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    await holdFireUntilMagazine(page, 'rifle', 25); // rifle 25 / 150
    await switchByKey(page, 'Digit2');
    await tapFire(page, 3, 12); // pistol 9 / 48
    expect(await arsenal(page)).toMatchObject({ drawn: 'pistol' });

    await pause(page);
    await clickMenuButton(page, '.m-screen[data-s="paused"] button[data-act="restart"]');
    await stepUntilPlaying(page);

    const state = await arsenal(page);
    expect(state.drawn).toBe('rifle');
    expect(state.rifle).toMatchObject(RIFLE_FULL);
    expect(state.pistol).toMatchObject(PISTOL_FULL);
    expect(state.drawing).toBe(false);
    await expectClean(page);
  });

  test('20 switches with the trigger held lose no rounds apart from shots fired (SC-003)', async ({ page }) => {
    await openGame(page, ORIGIN + urlFor());
    await installLogs(page);

    const before = await arsenal(page);
    await input(page, keyDown(FIRE, ENTER.key));
    await step(page, 10); // the rifle is drawn and ready: it fires before the first toggle
    for (let toggle = 0; toggle < 20; toggle += 1) {
      await press(page, 'KeyQ');
      await step(page, 7); // 8 frames between toggles, 20 switches in all
    }
    await input(page, keyUp(FIRE, ENTER.key));
    await step(page, 30);

    const after = await arsenal(page);
    const log = await weaponLog(page);
    const fired = { rifle: 0, pistol: 0 };
    for (const shot of log.fire) fired[shot.weapon] += 1;
    expect(fired.rifle, 'the rifle fired no shot while the trigger was held').toBeGreaterThan(0);
    for (const kind of ['rifle', 'pistol']) {
      const lost = before[kind].ammo + before[kind].reserve - (after[kind].ammo + after[kind].reserve);
      expect(lost, `${kind} lost ${lost} rounds but fired ${fired[kind]}`).toBe(fired[kind]);
    }
    expect((await weaponLog(page)).switch).toHaveLength(20);
    await expectClean(page);
  });
});

// --------------------------------------------------------------------------- FR-012: touch SWAP

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 640, height: 360 },
]) {
  test.describe(`touch SWAP at ${viewport.width}x${viewport.height}`, () => {
    test.use({ hasTouch: true, viewport });

    test('SWAP lies inside the viewport, overlaps no other button and switches weapons', async ({ page }) => {
      await openGame(page, ORIGIN + urlFor());
      await installLogs(page);

      // One tap on the canvas enables touch mode (input.js enableTouchMode), which shows .touch.
      await page.touchscreen.tap(Math.round(viewport.width / 2), 60);
      await step(page, 1);
      await expect(page.locator('.touch')).toHaveClass(/on/);

      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll('.touch .t-btn')]
          .filter((button) => button.getBoundingClientRect().width > 0)
          .map((button) => {
            const rect = button.getBoundingClientRect();
            return { label: button.getAttribute('aria-label'), x: rect.x, y: rect.y, w: rect.width, h: rect.height };
          }),
      );
      const swap = boxes.find((box) => box.label === 'Switch weapon');
      expect(swap, 'the SWAP button is not laid out').toBeTruthy();
      expect(boxes.length, `only ${boxes.length} touch buttons are visible`).toBeGreaterThanOrEqual(6);

      // Inside the viewport.
      expect(swap.x, 'SWAP hangs off the left edge').toBeGreaterThanOrEqual(0);
      expect(swap.y, 'SWAP hangs off the top edge').toBeGreaterThanOrEqual(0);
      expect(swap.x + swap.w, 'SWAP hangs off the right edge').toBeLessThanOrEqual(viewport.width);
      expect(swap.y + swap.h, 'SWAP hangs off the bottom edge').toBeLessThanOrEqual(viewport.height);

      // No overlap with any other visible button (FIRE, AIM, RLD, JUMP, pause, USE when shown).
      const overlaps = boxes
        .filter((other) => other.label !== 'Switch weapon')
        .map((other) => {
          const sharedX = Math.min(swap.x + swap.w, other.x + other.w) - Math.max(swap.x, other.x);
          const sharedY = Math.min(swap.y + swap.h, other.y + other.h) - Math.max(swap.y, other.y);
          return sharedX > 0.01 && sharedY > 0.01
            ? `${other.label} by ${sharedX.toFixed(1)}x${sharedY.toFixed(1)} px`
            : null;
        })
        .filter(Boolean);
      expect(overlaps, `SWAP overlaps: ${overlaps.join(', ')}`).toEqual([]);

      // Tapping it switches weapons.
      await page.touchscreen.tap(swap.x + swap.w / 2, swap.y + swap.h / 2);
      await step(page, 1);
      const frames = await stepUntilReady(page);
      expect(frames).toBeGreaterThanOrEqual(0);
      expect(1 + frames).toBeLessThanOrEqual(PISTOL_DRAW_LIMIT);
      expect((await arsenal(page)).drawn).toBe('pistol');
      expect((await weaponLog(page)).switch).toEqual([{ from: 'rifle', to: 'pistol', auto: false }]);
      await expectClean(page);
    });
  });
}

// --------------------------------------------------------------------------- SALT-003: pistol-drawn stats

test('the pistol-drawn render stats are recorded as evidence', async ({ page }) => {
  // Same URL as the stats fixture's scene (tests/fixtures/render-stats.json), so the numbers below
  // describe the same view the rifle baseline was recorded from.
  await openGame(page, ORIGIN + urlFor());

  await selectWeapon(page, 'pistol');
  expect((await arsenal(page)).drawn).toBe('pistol');
  await step(page, 1, { render: true });

  const stats = await page.evaluate(() => {
    const measured = window.__stats();
    return { calls: measured.calls, tris: measured.tris, state: measured.state };
  });
  expect(stats.state).toBe('playing');
  // The rifle fixture is not compared against: the pistol adds its own draw calls and triangles.
  expect(Number.isInteger(stats.calls) && stats.calls > 0, `draw calls must be positive, got ${stats.calls}`).toBe(
    true,
  );
  expect(Number.isInteger(stats.tris) && stats.tris > 0, `triangles must be positive, got ${stats.tris}`).toBe(true);
  console.log(`[weapons] pistol-drawn render.stats(): calls=${stats.calls} tris=${stats.tris}`);
  test.info().annotations.push({
    type: 'pistol-drawn-stats',
    description: `pistol drawn, in-game scene: calls=${stats.calls} tris=${stats.tris}`,
  });
  await expectClean(page);
});

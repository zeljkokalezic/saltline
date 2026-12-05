// Page-side frame driver for Saltline (contracts/frame-driver.md).
//
// Installed with page.addInitScript(frameDriver) by ./driver.js. Test-side only:
// the game file is untouched (C-001, C-002).
//
// Two-step trap (research R3): window.__G is assigned before the game creates its
// renderer, and `renderer` is assigned later as a property of the game object. So
// the trap installs an accessor for window.__G first, then a `renderer` accessor on
// the game object, and captures renderer.setAnimationLoop's callback instead of
// starting it. The captured callback is never run by the driver except through
// step(n), so the first frame stepped is frame 1.
//
// frameDriver is serialised into the page by Playwright: it must stay
// self-contained (no imports, no closures over module scope).

export function frameDriver() {
  const state = {
    cb: null,
    game: null,
    render: null,
    renderer: null,
    originalSetAnimationLoop: null,
    rendererAssignments: 0,
    wrappedRenderers: 0,
  };

  let game = null;
  let renderer = null;
  const wrappedRenderers = new WeakSet();

  const driver = {
    ready: false,
    state: state,
    step: step,
    snapshot: snapshot,
  };

  // Exists before navigation so page code can poll it safely.
  window.__driver = driver;

  function vector(v) {
    if (!v || typeof v !== 'object') return null;
    const part = (key) => (typeof v[key] === 'number' ? v[key] : null);
    return { x: part('x'), y: part('y'), z: part('z') };
  }

  function roundNumbers(value) {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return value;
      const rounded = Math.round(value * 1e6) / 1e6;
      return Object.is(rounded, -0) ? 0 : rounded;
    }
    if (Array.isArray(value)) return value.map(roundNumbers);
    if (value && typeof value === 'object') {
      const out = {};
      for (const key of Object.keys(value)) out[key] = roundNumbers(value[key]);
      return out;
    }
    return value;
  }

  function wrapRenderer(next) {
    state.rendererAssignments += 1;
    state.renderer = next;
    if (game && game.render) state.render = game.render;
    if (!next || typeof next !== 'object' || wrappedRenderers.has(next)) return;
    wrappedRenderers.add(next);
    state.wrappedRenderers += 1;
    if (typeof next.setAnimationLoop === 'function') {
      const original = next.setAnimationLoop.bind(next);
      state.originalSetAnimationLoop = original; // kept for reference, never started
      next.setAnimationLoop = function captureAnimationLoop(cb) {
        state.cb = cb; // stored, NOT started
        state.game = game;
        driver.ready = true;
      };
    }
  }

  function installRendererTrap(obj) {
    try {
      Object.defineProperty(obj, 'renderer', {
        configurable: true,
        enumerable: true,
        get: () => renderer,
        set: (next) => {
          renderer = next;
          wrapRenderer(next);
        },
      });
    } catch (err) {
      // Property already present/non-configurable: wrap the current value directly.
      if (obj.renderer) wrapRenderer(obj.renderer);
      else console.warn('[driver] could not install renderer trap:', err);
    }
  }

  Object.defineProperty(window, '__G', {
    configurable: true,
    enumerable: true,
    get: () => game,
    set: (value) => {
      game = value;
      state.game = value;
      if (value && typeof value === 'object') installRendererTrap(value);
    },
  });

  // Steps `n` frames synchronously through the captured callback.
  // Input is never dispatched here: the node-side helper sends it between calls.
  // Returns the number of frames stepped by this call.
  function step(n, options) {
    const opts = options || {};
    const draw = opts.render === true;
    if (!state.cb) throw new Error('driver not ready: the game has not installed its animation-loop callback');
    if (!Number.isInteger(n) || n < 0)
      throw new Error('step(n) expects a non-negative integer frame count, got ' + String(n));
    if (n === 0) return 0;

    const gameObj = game;
    const renderModule = gameObj && gameObj.render;
    const originalFrame = renderModule && renderModule.frame;
    const replaceFrame = !draw && renderModule && typeof originalFrame === 'function';
    let stepped = 0;
    try {
      if (replaceFrame) renderModule.frame = function noDraw() {};
      for (let i = 0; i < n; i += 1) {
        state.cb();
        stepped += 1;
      }
    } finally {
      if (replaceFrame) renderModule.frame = originalFrame;
    }
    return stepped;
  }

  // One stable, rounded read of everything the replays compare (data-model.md).
  // Missing paths become null (comparable later), never throw. Read-only.
  function snapshot() {
    const g = game;
    const time = g && g.time ? { frame: g.time.frame, t: g.time.t } : null;

    const runObj = g && g.game ? g.game.run : null;
    const run = runObj
      ? {
          cut: runObj.cut == null ? null : runObj.cut,
          allCut: runObj.allCut == null ? null : runObj.allCut,
          retries: runObj.retries == null ? null : runObj.retries,
          relays: Array.isArray(runObj.relays)
            ? runObj.relays.map((r) => ({
                id: r && r.id != null ? r.id : null,
                short: r && r.short != null ? r.short : null,
                cut: r && r.cut != null ? r.cut : null,
              }))
            : null,
        }
      : null;

    const playerObj = g && g.player ? g.player : null;
    const player = playerObj
      ? {
          pos: vector(playerObj.pos),
          vel: vector(playerObj.vel),
          yaw: playerObj.yaw == null ? null : playerObj.yaw,
          pitch: playerObj.pitch == null ? null : playerObj.pitch,
          health: playerObj.health == null ? null : playerObj.health,
          alive: playerObj.alive == null ? null : playerObj.alive,
          onGround: playerObj.onGround == null ? null : playerObj.onGround,
          crouching: playerObj.crouching == null ? null : playerObj.crouching,
          sprinting: playerObj.sprinting == null ? null : playerObj.sprinting,
        }
      : null;

    const enemiesObj = g && g.enemies ? g.enemies : null;
    let enemies = null;
    if (enemiesObj) {
      const list = Array.isArray(enemiesObj.list)
        ? enemiesObj.list.map((e) => ({
            alive: e && e.alive != null ? e.alive : null,
            hp: e && e.hp != null ? e.hp : null,
            mode: e && e.mode != null ? e.mode : null,
          }))
        : null;
      let alive = null;
      try {
        alive =
          typeof enemiesObj.aliveCount === 'function'
            ? enemiesObj.aliveCount()
            : Array.isArray(enemiesObj.list)
              ? enemiesObj.list.filter((e) => e && e.alive).length
              : null;
      } catch (err) {
        alive = null;
      }
      let totalHp = null;
      if (Array.isArray(enemiesObj.list)) {
        totalHp = 0;
        for (const e of enemiesObj.list) {
          if (e && e.alive && typeof e.hp === 'number') totalHp += e.hp;
        }
      }
      enemies = { alive: alive, totalHp: totalHp, list: list };
    }

    const weaponObj = g && g.weapon ? g.weapon : null;
    const weapon = weaponObj
      ? {
          ammo: weaponObj.ammo == null ? null : weaponObj.ammo,
          reserve: weaponObj.reserve == null ? null : weaponObj.reserve,
          state: weaponObj.state == null ? null : weaponObj.state,
        }
      : null;

    // Page errors and console errors are counted on the node side (driver.js);
    // here only the game's own window.__errors is readable.
    const messages = Array.isArray(window.__errors) ? window.__errors.map(String) : [];
    const errors = { page: null, console: null, game: messages.length, messages: messages };

    return roundNumbers({
      time: time,
      game: { state: g && g.game ? (g.game.state == null ? null : g.game.state) : null },
      run: run,
      player: player,
      enemies: enemies,
      weapon: weapon,
      errors: errors,
    });
  }
}

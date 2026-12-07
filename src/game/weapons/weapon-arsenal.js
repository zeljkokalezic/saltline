// weapon module: the arsenal facade installed as game.weapon (rifle + pistol, switching, draw pose)
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); the rifle module must run first
import { createWeaponViewmodel, quinticSmoothstep } from './weapon-viewmodel.js';
import { createPistolViewmodel } from './pistol-viewmodel.js';
import {
  createWeaponSwitchState,
  isWeaponSwitchDrawing,
  resetWeaponSwitchState,
  stepWeaponSwitchState,
  weaponSwitchDrawSeconds,
} from './weapon-switch-state.js';

// Draw-pose starting values (research R7): the weapon being drawn starts this far below and this far pitched
// down from its own hold pose and eases to both over the draw time. Tuning values for the owner playtest.
var weaponArsenalDrawDropMetres = 0.14,
  weaponArsenalDrawPitchRadians = 0.55;
// Bench variant (research R14): with ?bench and benchswitch, one toggle request every this many game seconds.
var weaponArsenalBenchSwitchSeconds = 2;
// Preallocated buffers: the input queue holds at most 8 requests a frame (input.js) and the programmatic
// queue at most 8, so the combined buffer is 16 and never grows.
var weaponArsenalRequestCapacity = 16,
  weaponArsenalPendingCapacity = 8;

/**
 * `game.weapon`: one facade over both weapons. It owns "which weapon is drawn" (the pure rules in
 * weapon-switch-state.js), applies a switch by hiding the outgoing weapon, cancelling its reload and easing
 * the incoming weapon in from below, and forwards every field and method the consumers read today to the
 * drawn weapon, so the HUD, the player, the loop and the test hooks need no change (contracts/arsenal-api.md).
 *
 * Only the drawn weapon is updated each frame; the holstered weapon is frozen.
 */
export async function createWeaponArsenal(game) {
  // The rifle is created first and by the same call as before, at the same point in boot order: it forks
  // game.rng there and the enemies are created after the weapon (research R3).
  let rifleWeapon = await createWeaponViewmodel(game);
  // The pistol is created after the rifle (research R3): the rifle forks game.rng at its creation point
  // and the enemies are created after the weapon, so nothing may run between them. If the pistol factory
  // throws, the game keeps running rifle-only.
  let pistolWeapon = null;
  try {
    pistolWeapon = await createPistolViewmodel(game);
  } catch (pistolError) {
    // console.warn, not console.error: the boot check fails on console errors.
    console.warn('[weapon] pistol unavailable, rifle only: ' + pistolError);
  }
  let arsenalSwitchState = createWeaponSwitchState(),
    arsenalVisible = true,
    // Reused every frame: stepWeaponSwitchState and the facade allocate nothing per frame (NFR-005).
    arsenalFrame = {
      dt: 0,
      playing: false,
      requests: new Array(weaponArsenalRequestCapacity),
      requestCount: 0,
      fireHeld: false,
      rifleFullyEmpty: false,
      pistolHasRounds: false,
      pistolAvailable: false,
    },
    arsenalPendingRequests = new Array(weaponArsenalPendingCapacity),
    arsenalPendingCount = 0,
    arsenalSwitchEvent = { from: 'rifle', to: 'rifle', auto: false },
    // Draw-pose bookkeeping: the weapon writes its own hold pose inside update, so the offset applied last
    // frame has to be subtracted again before the next update (the weapon may skip its pose update entirely).
    arsenalDrawWeapon = null,
    arsenalDrawSeconds = 0,
    arsenalDrawDrop = 0,
    arsenalDrawPitch = 0,
    arsenalBenchSeconds = 0;

  function drawnWeapon() {
    return arsenalSwitchState.drawn === 'pistol' && pistolWeapon ? pistolWeapon : rifleWeapon;
  }

  function queueArsenalRequest(kind) {
    if (arsenalPendingCount >= weaponArsenalPendingCapacity) return false;
    arsenalPendingRequests[arsenalPendingCount] = kind;
    arsenalPendingCount += 1;
    return true;
  }

  function restoreArsenalDrawPose() {
    if (!arsenalDrawWeapon) return;
    let drawRoot = arsenalDrawWeapon.root;
    drawRoot.position.y += arsenalDrawDrop;
    drawRoot.rotation.x += arsenalDrawPitch;
    arsenalDrawWeapon = null;
    arsenalDrawDrop = 0;
    arsenalDrawPitch = 0;
  }

  function updateArsenal(deltaTime) {
    let input = game.input,
      requestCount = 0;
    if (game.params && game.params.bench && game.params.benchswitch) {
      arsenalBenchSeconds += deltaTime;
      if (arsenalBenchSeconds >= weaponArsenalBenchSwitchSeconds) {
        arsenalBenchSeconds -= weaponArsenalBenchSwitchSeconds;
        queueArsenalRequest('toggle');
      }
    }
    // Input requests first, then the programmatic ones; both may be absent until WP06 lands.
    let inputRequests = input ? input.weaponRequests : null,
      inputRequestCount = input ? input.weaponRequestCount | 0 : 0;
    if (inputRequests) {
      let readableCount = Math.min(inputRequestCount, inputRequests.length, weaponArsenalRequestCapacity);
      for (let requestIndex = 0; requestIndex < readableCount; requestIndex += 1) {
        arsenalFrame.requests[requestCount] = inputRequests[requestIndex];
        requestCount += 1;
      }
    }
    for (let pendingIndex = 0; pendingIndex < arsenalPendingCount; pendingIndex += 1) {
      arsenalFrame.requests[requestCount] = arsenalPendingRequests[pendingIndex];
      requestCount += 1;
    }
    arsenalPendingCount = 0;
    // Entries past requestCount hold last frame's values; stepWeaponSwitchState never reads them.
    arsenalFrame.requestCount = requestCount;
    arsenalFrame.dt = deltaTime;
    arsenalFrame.playing = !!(game.game && game.game.state === 'playing');
    arsenalFrame.fireHeld = !!(input && input.fire);
    arsenalFrame.rifleFullyEmpty = rifleWeapon.ammo === 0 && rifleWeapon.reserve === 0;
    arsenalFrame.pistolAvailable = !!pistolWeapon;
    arsenalFrame.pistolHasRounds = !!pistolWeapon && (pistolWeapon.ammo > 0 || pistolWeapon.reserve > 0);

    let switchResult = stepWeaponSwitchState(arsenalSwitchState, arsenalFrame);
    if (switchResult.switched) {
      let outgoingWeapon = switchResult.from === 'pistol' && pistolWeapon ? pistolWeapon : rifleWeapon,
        incomingWeapon = switchResult.to === 'pistol' && pistolWeapon ? pistolWeapon : rifleWeapon;
      // FR-014: the reload in progress dies with the switch, its rounds kept.
      outgoingWeapon.cancelReload();
      outgoingWeapon.setFireBlocked(true);
      // from === to means the draw was retargeted: the timer restarted, so the pose starts again.
      if (switchResult.from !== switchResult.to) outgoingWeapon.setVisible(false);
      incomingWeapon.setVisible(arsenalVisible);
      arsenalDrawSeconds = weaponSwitchDrawSeconds[switchResult.to];
      arsenalSwitchEvent.from = switchResult.from;
      arsenalSwitchEvent.to = switchResult.to;
      arsenalSwitchEvent.auto = switchResult.auto;
      game.events.emit('weapon:switch', arsenalSwitchEvent);
    }

    // Undo last frame's draw offset before the weapon writes its own pose.
    restoreArsenalDrawPose();
    let drawn = drawnWeapon();
    drawn.setFireBlocked(switchResult.fireBlocked);
    drawn.update(deltaTime);

    if (switchResult.drawing && arsenalDrawSeconds > 0) {
      let drawProgress = 1 - arsenalSwitchState.drawRemaining / arsenalDrawSeconds,
        easedProgress = quinticSmoothstep(drawProgress),
        drawDrop = (1 - easedProgress) * weaponArsenalDrawDropMetres,
        drawPitch = (1 - easedProgress) * weaponArsenalDrawPitchRadians;
      drawn.root.position.y -= drawDrop;
      drawn.root.rotation.x -= drawPitch;
      arsenalDrawWeapon = drawn;
      arsenalDrawDrop = drawDrop;
      arsenalDrawPitch = drawPitch;
    }
  }

  // FR-017: a new run starts with both magazines filled and the rifle drawn.
  function resetArsenal() {
    restoreArsenalDrawPose();
    arsenalPendingCount = 0;
    arsenalBenchSeconds = 0;
    rifleWeapon.reset();
    rifleWeapon.setFireBlocked(false);
    if (pistolWeapon) {
      pistolWeapon.reset();
      pistolWeapon.setFireBlocked(false);
      pistolWeapon.setVisible(false);
    }
    resetWeaponSwitchState(arsenalSwitchState);
    rifleWeapon.setVisible(arsenalVisible);
  }

  let arsenalApi = {
    get name() {
      return drawnWeapon().name;
    },
    get ammo() {
      return drawnWeapon().ammo;
    },
    get reserve() {
      return drawnWeapon().reserve;
    },
    get magSize() {
      return drawnWeapon().magSize;
    },
    get ads() {
      return drawnWeapon().ads;
    },
    get spread() {
      return drawnWeapon().spread;
    },
    get damage() {
      return drawnWeapon().damage;
    },
    get rpm() {
      return drawnWeapon().rpm;
    },
    get info() {
      return drawnWeapon().info;
    },
    get root() {
      return drawnWeapon().root;
    },
    // 'switching' while a draw is in progress; otherwise the drawn weapon's own state.
    get state() {
      return isWeaponSwitchDrawing(arsenalSwitchState) ? 'switching' : drawnWeapon().state;
    },
    // Developer tools always reach the rifle's debug flags.
    get debug() {
      return rifleWeapon.debug;
    },
    // The real weapon is never a stub; player.js reads this to decide whether to touch player.ads.
    stub: undefined,
    update: updateArsenal,
    reset: resetArsenal,
    setVisible(visible) {
      arsenalVisible = !!visible;
      drawnWeapon().setVisible(arsenalVisible);
    },
    setWetness(wetness) {
      rifleWeapon.setWetness(wetness);
      if (pistolWeapon) pistolWeapon.setWetness(wetness);
    },
    snap() {
      return drawnWeapon().snap();
    },
    muzzleWorld(target) {
      return drawnWeapon().muzzleWorld(target);
    },
    reloadNow() {
      return drawnWeapon().reloadNow();
    },
    addAmmo(amount) {
      return drawnWeapon().addAmmo(amount);
    },
    // Programmatic switch requests: queued here and consumed by the next update under the same rules as
    // input requests (ignored while not playing). Dropped beyond the queue capacity.
    select(kind) {
      return queueArsenalRequest(kind);
    },
    toggle() {
      return queueArsenalRequest('toggle');
    },
    // NFR-002: the pistol module owns geometries and materials it can release. The rifle has no dispose
    // today. Nothing in the game calls this yet — there is no teardown path — so it exists for tests and
    // for a future teardown.
    dispose() {
      if (pistolWeapon && pistolWeapon.dispose) pistolWeapon.dispose();
    },
    // Test hook (contracts/arsenal-api.md): a fresh plain object per read. Nothing in the game loop reads
    // it, so it adds no per-frame allocation.
    get arsenal() {
      return {
        drawn: arsenalSwitchState.drawn,
        drawing: isWeaponSwitchDrawing(arsenalSwitchState),
        drawRemaining: arsenalSwitchState.drawRemaining,
        rifle: { ammo: rifleWeapon.ammo, reserve: rifleWeapon.reserve, state: rifleWeapon.state },
        pistol: pistolWeapon
          ? { ammo: pistolWeapon.ammo, reserve: pistolWeapon.reserve, state: pistolWeapon.state }
          : null,
      };
    },
  };
  return arsenalApi;
}

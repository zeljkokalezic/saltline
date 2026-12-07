// Saltline game entry. Hand-maintained source, de-minified from the generated module
// (kitty-specs/readable-game-modules-01M9613X). `npm run check:fidelity` proves the source still equals
// the original game apart from names, formatting, module layout and the listed syntax rewrites.

// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import { createRender } from './render/create-render.js';
import { createMaterials } from './render/materials.js';
import { createPhysics } from './world/physics.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/props/machinery.js must run here
import { tireGeometry } from './props/machinery.js';
import { createHarbourLevel } from './world/harbour-level.js';
import { createBackdrop } from './world/harbour-skyline.js';
import { createGround, groundExports } from './world/ground.js';
import { createEffects } from './render/create-effects.js';
import { createAudio } from './audio/audio-engine.js';
import { createInput } from './input/input.js';
import { createCombat, createPlayer } from './player/player.js';
import { createWeaponViewmodel } from './weapons/weapon-viewmodel.js';
import { createEnemies } from './actors/create-enemies.js';
import { createHud } from './ui/hud.js';
import { createGame } from './core/game.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/core/esbuild-helpers.js must run here
import { defineExportGetters } from './core/esbuild-helpers.js';
import {
  createEventEmitter,
  createMesh,
  createSeededRandom,
  playerMetrics,
  resolveQualityPreset,
  stubSubsystems,
} from './core/game-core.js';
import { renderExports } from './render/sky-and-post.js';
import { materialExports } from './render/material-shaders.js';
import { createPropFactory, propsExports } from './props/registry-and-builders.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/props/quayside-props.js must run here
import { registerProp } from './props/quayside-props.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/props/clutter-geometry.js must run here
import { ClutterPropBuilder } from './props/clutter-geometry.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/props/yard-clutter.js must run here
import { registerLooseCargoProps } from './props/yard-clutter.js';
import { levelExports } from './world/level-build-kit.js';
import { backdropExports } from './world/backdrop-geometry.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/world/crane-and-ships.js must run here
import { buildGantryCrane } from './world/crane-and-ships.js';
import { fxExports } from './render/particle-systems.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/audio/sound-generators.js must run here
import { allocateAudioSamples } from './audio/sound-generators.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/audio/music.js must run here
import { allObjectivesDoneSound } from './audio/music.js';
import { weaponExports } from './weapons/viewmodel-geometry.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/weapons/gloved-hands.js must run here
import { buildGlovedHand } from './weapons/gloved-hands.js';
import { enemiesExports } from './actors/enemy-rigs.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/actors/gull-and-hound.js must run here
import { createGullEnemy } from './actors/gull-and-hound.js';
// biome-ignore lint/correctness/noUnusedImports: evaluation order — src/game/ui/menus.js must run here
import { createMenuScreens } from './ui/menus.js';

var showcaseModules = {
  mats: materialExports,
  level: levelExports,
  backdrop: backdropExports,
  ground: groundExports,
  fx: fxExports,
  weapon: weaponExports,
  enemies: enemiesExports,
  props: propsExports,
  render: renderExports,
};
window.__frames = 0;
window.__ready = false;
window.__fatal = null;
window.__errors = [];
var bootOverlay = document.getElementById('boot'),
  bootMessage = document.getElementById('boot-msg'),
  bootProgressFill = document.getElementById('boot-fill');
function reportFatalError(error) {
  window.__fatal = String(error);
  console.error('[fatal] ' + error);
  let fatalBanner = document.getElementById('fatal');
  fatalBanner ||
    ((fatalBanner = document.createElement('div')),
    (fatalBanner.id = 'fatal'),
    document.getElementById('app').appendChild(fatalBanner));
  fatalBanner.textContent = 'Saltline could not start: ' + error;
}
window.addEventListener('error', (errorEvent) => {
  window.__errors.push(String(errorEvent.message));
});
{
  let nativeConsoleError = console.error.bind(console);
  console.error = (...args) => {
    try {
      window.__errors.push(
        args
          .map((argument) => (argument && argument.stack) || String(argument))
          .join(' ')
          .slice(0, 400),
      );
    } catch {}
    nativeConsoleError(...args);
  };
}
var yieldToEventLoop = () => new Promise((resolve) => setTimeout(resolve, 0));
async function updateBootProgress(message, progress) {
  if (bootMessage) {
    bootMessage.textContent = message;
  }
  if (bootProgressFill) {
    bootProgressFill.style.width = Math.round(progress * 100) + '%';
  }
  await yieldToEventLoop();
}
async function bootGame() {
  let params = Object.fromEntries(new URLSearchParams(location.search)),
    benchMode = !!params.bench || location.hash === '#bench';
  if (benchMode) {
    params.noaudio = '1';
    params.autostart = '1';
  }
  let game = {
    THREE: THREE,
    params: params,
    events: createEventEmitter(),
    rng: createSeededRandom(+(params.seed || 4207)),
    time: { t: 0, dt: 0, frame: 0, real: 0 },
    quality: resolveQualityPreset(params.q || (params.shot ? 'test' : '')),
  };
  window.__G = game;
  // Developer-only URL setting: show boots the named development showcase module instead of the mission.
  let showcaseName = params.show && showcaseModules[params.show] ? params.show : null;
  game.showcase = showcaseName;
  let shotCamera = null;
  function applyShotOverrides(shotSettings) {
    if (shotSettings.cam) {
      let camValues = String(shotSettings.cam).split(',').map(Number);
      shotCamera = {
        pos: new THREE.Vector3(camValues[0], camValues[1], camValues[2]),
        look: new THREE.Vector3(camValues[3] ?? 0, camValues[4] ?? 1, camValues[5] ?? 0),
      };
    }
    if (shotSettings.cam === '') {
      shotCamera = null;
    }
    if (shotSettings.fov) {
      game.camera.fov = +shotSettings.fov;
      game.camera.updateProjectionMatrix();
    }
    // Developer-only URL setting: exposure overrides the renderer exposure.
    if (shotSettings.exposure) {
      game.render.exposure = +shotSettings.exposure;
    }
  }
  window.__setShot = applyShotOverrides;
  async function loadSubsystem(subsystemKey, logLabel, factory, required = false) {
    let startTime = performance.now();
    try {
      game[subsystemKey] = await factory();
    } catch (error) {
      if (
        (console.error(`[boot] module "${subsystemKey}" failed: ${(error && error.stack) || error}`),
        required || !stubSubsystems[subsystemKey])
      )
        throw error;
      game[subsystemKey] = stubSubsystems[subsystemKey]();
    }
    let elapsedMs = performance.now() - startTime;
    if (elapsedMs > 150) {
      console.log(`[boot] ${subsystemKey} ${elapsedMs.toFixed(0)}ms`);
    }
  }
  if (
    (await updateBootProgress('Waking the renderer', 0.04),
    await loadSubsystem('render', 'render', () => createRender(game), true),
    (game.renderer = game.render.renderer),
    (game.scene = game.render.scene),
    (game.camera = game.render.camera),
    (game.viewCamera = game.render.viewCamera),
    await updateBootProgress('Mixing paint, rust and rain', 0.12),
    await loadSubsystem('mats', 'materials', () => createMaterials(game)),
    (game.physics = createPhysics(game)),
    (game.props = createPropFactory(game)),
    (game.input = showcaseName ? createStubInput() : createInput(game)),
    showcaseName)
  ) {
    let groundPlane = createMesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), game.mats.get('concrete'), {
      cast: false,
    });
    if (
      (game.scene.add(groundPlane),
      (game.level = {
        stub: true,
        playerStart: { pos: new THREE.Vector3(0, 0, 4), yaw: 0 },
        objectives: [],
        enemySpawns: [],
        zones: [],
        interiorBoxes: [],
        cinematicPath: [],
        extraction: { pos: new THREE.Vector3(), radius: 2 },
        groundSurfaceAt: () => 'concrete',
        update() {},
      }),
      (game.backdrop = stubSubsystems.backdrop()),
      (game.ground = stubSubsystems.ground()),
      game.physics.build(),
      showcaseName === 'fx')
    )
      await loadSubsystem('fx', 'fx', () => createEffects(game));
    else
      try {
        game.fx = await createEffects(game);
      } catch {
        game.fx = stubSubsystems.fx();
      }
    game.audio = stubSubsystems.audio();
    game.hud = stubSubsystems.hud();
    game.player = createStubPlayer(game);
    game.combat = createCombat(game);
    game.weapon = stubSubsystems.weapon();
    game.enemies = stubSubsystems.enemies();
    game.game = { state: 'showcase', update: () => false, start() {} };
    let showcaseInfo = null;
    try {
      showcaseInfo = await showcaseModules[showcaseName].showcase(game);
    } catch (error) {
      reportFatalError(`showcase "${showcaseName}" threw: ${(error && error.stack) || error}`);
    }
    game.showcaseInfo = showcaseInfo || {};
    if (showcaseInfo && showcaseInfo.cam) {
      applyShotOverrides({ cam: [...showcaseInfo.cam, ...(showcaseInfo.target || [0, 1, 0])].join(',') });
    }
  } else {
    if (
      (await updateBootProgress('Stacking containers', 0.34),
      await loadSubsystem('level', 'level', () => createHarbourLevel(game), true),
      await updateBootProgress('Raising the cranes', 0.5),
      await loadSubsystem('backdrop', 'backdrop', () => createBackdrop(game)),
      await updateBootProgress('Flooding the apron', 0.58),
      await loadSubsystem('ground', 'ground', () => createGround(game)),
      game.ground.stub)
    ) {
      let groundPlane = createMesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), game.mats.get('asphalt'), {
        cast: false,
      });
      game.scene.add(groundPlane);
    }
    game.physics.build();
    await updateBootProgress('Loading tracers and smoke', 0.66);
    await loadSubsystem('fx', 'fx', () => createEffects(game));
    await loadSubsystem('audio', 'audio', () => (params.noaudio ? stubSubsystems.audio() : createAudio(game)));
    game.player = createPlayer(game);
    game.combat = createCombat(game);
    await updateBootProgress('Checking the rifle', 0.74);
    await loadSubsystem('weapon', 'weapon', () => createWeaponViewmodel(game));
    await updateBootProgress('Waking the Harbormaster', 0.82);
    await loadSubsystem('enemies', 'enemies', () => createEnemies(game));
    await loadSubsystem('hud', 'hud', () => createHud(game));
    game.game = createGame(game);
  }
  await updateBootProgress('Waiting for first light', 0.92);
  try {
    await game.render.onLevelReady();
  } catch (error) {
    console.error('[boot] render.onLevelReady failed: ' + ((error && error.stack) || error));
  }
  let smoothedFrameTime = 0;
  if (
    ((window.__stats = () => ({
      ...(game.render.stats ? game.render.stats() : {}),
      fps: smoothedFrameTime ? +(1 / smoothedFrameTime).toFixed(1) : 0,
      state: game.game && game.game.state,
    })),
    // Developer-only URL setting: cam places the shot camera at "x,y,z,lookX,lookY,lookZ".
    params.cam && applyShotOverrides(params),
    params.fov && applyShotOverrides({ fov: params.fov }),
    !showcaseName && (params.shot || params.autostart))
  )
    try {
      game.game.start({ skipIntro: true });
    } catch (error) {
      console.error('[boot] game.start failed', error);
    }
  // Developer-only URL setting: noweapon hides the weapon model.
  if (params.noweapon && game.weapon.setVisible) {
    game.weapon.setVisible(false);
  }
  if (benchMode) {
    startBenchOverlay(game);
  }
  await updateBootProgress('Ready', 1);
  bootOverlay.classList.add('done');
  setTimeout(() => {
    bootOverlay.hidden = true;
  }, 700);
  let lastFrameTime = performance.now(),
    wetness = 1,
    updateSubsystem = (subsystemKey, dt) => {
      let subsystem = game[subsystemKey];
      if (subsystem && subsystem.update)
        try {
          subsystem.update(dt);
        } catch (error) {
          updateSubsystem.err[subsystemKey] ||
            ((updateSubsystem.err[subsystemKey] = 1),
            console.error(`[loop] ${subsystemKey}.update threw: ${(error && error.stack) || error}`));
        }
    };
  updateSubsystem.err = {};
  game.renderer.setAnimationLoop(() => {
    let now = performance.now(),
      frameSeconds = (now - lastFrameTime) / 1e3;
    lastFrameTime = now;
    smoothedFrameTime = smoothedFrameTime ? smoothedFrameTime * 0.95 + frameSeconds * 0.05 : frameSeconds;
    let deltaTime = Math.min(frameSeconds, 0.05);
    // Developer-only URL setting: dt forces a fixed simulation timestep in seconds.
    if (params.dt) {
      deltaTime = +params.dt;
    }
    game.time.dt = deltaTime;
    game.time.t += deltaTime;
    game.time.real = now / 1e3;
    game.time.frame++;
    updateSubsystem('input', deltaTime);
    let shouldUpdateEntities = false;
    try {
      shouldUpdateEntities =
        game.game.update(deltaTime) !== false && game.game.state !== 'title' && game.game.state !== 'paused';
    } catch (error) {
      updateSubsystem.err.game ||
        ((updateSubsystem.err.game = 1),
        console.error('[loop] game.update threw: ' + ((error && error.stack) || error)));
    }
    if (showcaseName) {
      if (game.showcaseInfo.update)
        try {
          game.showcaseInfo.update(deltaTime);
        } catch (error) {
          updateSubsystem.err.sc ||
            ((updateSubsystem.err.sc = 1),
            console.error('[loop] showcase update threw: ' + ((error && error.stack) || error)));
        }
    } else {
      if (shouldUpdateEntities) {
        updateSubsystem('player', deltaTime);
        updateSubsystem('weapon', deltaTime);
        updateSubsystem('enemies', deltaTime);
      }
    }
    if (
      game.weapon &&
      game.weapon.setWetness &&
      game.level &&
      game.level.interiorBoxes &&
      game.level.interiorBoxes[0]
    ) {
      let interiorBox = game.level.interiorBoxes[0],
        cameraPosition = game.camera.position,
        isInsideInterior =
          cameraPosition.x > interiorBox.min.x &&
          cameraPosition.x < interiorBox.max.x &&
          cameraPosition.z > interiorBox.min.z &&
          cameraPosition.z < interiorBox.max.z &&
          cameraPosition.y < interiorBox.max.y;
      wetness += ((isInsideInterior ? 0.3 : 1) - wetness) * Math.min(1, deltaTime * (isInsideInterior ? 0.25 : 0.6));
      try {
        game.weapon.setWetness(wetness);
      } catch {}
    }
    if (game.game.state !== 'paused') {
      updateSubsystem('fx', deltaTime);
      updateSubsystem('ground', deltaTime);
      updateSubsystem('level', deltaTime);
      updateSubsystem('backdrop', deltaTime);
      updateSubsystem('mats', deltaTime);
    }
    updateSubsystem('audio', deltaTime);
    updateSubsystem('hud', deltaTime);
    if (shotCamera) {
      game.camera.position.copy(shotCamera.pos);
      game.camera.lookAt(shotCamera.look);
    }
    if (game.bench) {
      game.bench.frame(frameSeconds);
    }
    try {
      game.render.frame(deltaTime);
    } catch (error) {
      updateSubsystem.err.render ||
        ((updateSubsystem.err.render = 1),
        console.error('[loop] render.frame threw: ' + ((error && error.stack) || error)));
    }
    if (game.input.endFrame) {
      game.input.endFrame();
    }
    window.__frames++;
    if (window.__frames === 2) {
      window.__ready = true;
    }
  });
}
function startBenchOverlay(game) {
  let overlay = document.createElement('pre');
  overlay.id = 'bench';
  overlay.style.cssText =
    'position:absolute;left:12px;top:12px;z-index:90;margin:0;padding:10px 12px;font:12px/1.45 "IBM Plex Mono",ui-monospace,monospace;color:#d8f0d0;background:rgba(0,0,0,.72);white-space:pre-wrap;max-width:min(560px,90vw);pointer-events:none';
  document.getElementById('app').appendChild(overlay);
  let gpuRenderer = 'unknown';
  try {
    let gl = game.renderer.getContext(),
      debugRendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
    gpuRenderer = debugRendererInfo
      ? gl.getParameter(debugRendererInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
  } catch {}
  let cameraPath =
      game.level.cinematicPath && game.level.cinematicPath.length >= 2
        ? game.level.cinematicPath
        : [
            { pos: [-32, 1.7, 6], look: [0, 2, 5] },
            { pos: [10, 1.7, 6], look: [30, 6, 0] },
          ],
    frameTimes = [],
    elapsedTime = 0,
    lastReportSeconds = 0,
    loopSeconds = 30,
    positionFrom = new THREE.Vector3(),
    positionTo = new THREE.Vector3(),
    lookFrom = new THREE.Vector3(),
    lookTo = new THREE.Vector3();
  if (game.player) {
    game.player.enabled = false;
  }
  game.bench = {
    frame(dt) {
      elapsedTime += dt;
      let pathPosition = ((elapsedTime / loopSeconds) % 1) * (cameraPath.length - 1),
        segmentIndex = Math.min(cameraPath.length - 2, Math.floor(pathPosition)),
        blendFactor = pathPosition - segmentIndex,
        smoothstep = blendFactor * blendFactor * (3 - 2 * blendFactor);
      if (
        (positionFrom.fromArray(cameraPath[segmentIndex].pos),
        positionTo.fromArray(cameraPath[segmentIndex + 1].pos),
        lookFrom.fromArray(cameraPath[segmentIndex].look),
        lookTo.fromArray(cameraPath[segmentIndex + 1].look),
        game.camera.position.lerpVectors(positionFrom, positionTo, smoothstep),
        game.camera.lookAt(lookFrom.lerp(lookTo, smoothstep)),
        elapsedTime > 2 && frameTimes.push(dt * 1e3),
        frameTimes.length > 3e3 && frameTimes.shift(),
        elapsedTime - lastReportSeconds > 1 && frameTimes.length > 10)
      ) {
        lastReportSeconds = elapsedTime;
        let sortedTimes = frameTimes.slice().sort((left, right) => left - right),
          averageMs = sortedTimes.reduce((total, sample) => total + sample, 0) / sortedTimes.length,
          p99Ms = sortedTimes[Math.floor(sortedTimes.length * 0.99)],
          medianMs = sortedTimes[sortedTimes.length >> 1],
          renderStats = game.render.stats ? game.render.stats() : {},
          bufferSize = game.renderer.getDrawingBufferSize(new THREE.Vector2());
        overlay.textContent = `SALTLINE BENCH  t=${elapsedTime.toFixed(0)}s
GPU: ${gpuRenderer}
buffer ${bufferSize.x}x${bufferSize.y}  quality ${game.quality.name}  dpr ${window.devicePixelRatio}
frame ms avg ${averageMs.toFixed(1)}  median ${medianMs.toFixed(1)}  p99 ${p99Ms.toFixed(1)}  => ${(1e3 / averageMs).toFixed(0)} fps
stats ${JSON.stringify(renderStats)}
errors ${window.__errors.length}${
          window.__errors.length
            ? `
 - ` +
              window.__errors.slice(0, 6).join(`
 - `)
            : ''
        }`;
      }
    },
  };
}
function createStubInput() {
  let noop = () => {};
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    fire: false,
    ads: false,
    sprint: false,
    crouch: false,
    locked: false,
    touch: false,
    sensitivity: 1,
    down: () => false,
    pressed: () => false,
    update: noop,
    endFrame: noop,
    requestLock: noop,
    exitLock: noop,
  };
}
function createStubPlayer(game) {
  return {
    pos: new THREE.Vector3(0, 0, 4),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    health: 100,
    maxHealth: 100,
    alive: true,
    onGround: true,
    sprinting: false,
    crouching: false,
    ads: 0,
    speed: 0,
    eye: new THREE.Vector3(0, playerMetrics.eye, 4),
    forward: new THREE.Vector3(0, 0, -1),
    enabled: false,
    reset() {},
    damage() {},
    heal() {},
    addRecoil() {},
    addShake() {},
    update() {},
  };
}
bootGame().catch((error) => reportFatalError((error && error.stack) || error));

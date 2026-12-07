// mission flow tuning and the createGame state machine
import * as THREE from 'three';
import { createMenuScreens } from '../ui/menus.js';
import { clamp, clamp01, exponentialDamp, smoothstep } from './game-core.js';

var missionFlowTuning = {
    introSeconds: 3.5,
    retryIntroSeconds: 1.3,
    interactRange: 2.2,
    interactFacing: 0.45,
    cutSeconds: 2.4,
    patrol: { gull: 2, hound: 1 },
    waves: [
      { gull: 3, hound: 1 },
      { gull: 3, hound: 2 },
      { gull: 4, hound: 3 },
    ],
    maxAlive: 9,
    spawnStagger: 0.85,
    spawnFar: 18,
    pursuitEvery: 7,
    pursuitMinAlive: 4,
    pursuitExtra: 5,
    titleSpeed: 1.15,
    titleFov: 50,
  },
  contactBearingNames = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'],
  controlRadioLines = {
    intro:
      'Breacher, this is Control. The Harbormaster holds the berth. Cut its three uplinks \u2014 yard, shed, quay.',
    contact: 'It has seen you. Gulls fly, Hounds walk. Put them down.',
    cut: [
      'One relay dark. It felt that \u2014 machines inbound.',
      'Two dark. It is throwing everything it has left at you.',
    ],
    all: 'All three dark. The boat is holding at the quay ladder, south end. Run.',
    low: 'You are hit hard. Get behind steel and breathe.',
    done: 'Breacher is aboard. Saltline is dark. Good work.',
  };
export function createGame(game) {
  let post = (game.render && game.render.post) || {},
    baseSaturation = typeof post.saturation == 'number' ? post.saturation : 1,
    player = game.player,
    level = game.level,
    hud = game.hud,
    input = game.input,
    callSafely = (target, methodName, ...args) => {
      try {
        if (target && typeof target[methodName] == 'function') return target[methodName](...args);
      } catch (error) {
        console.error(`[game] ${methodName} threw`, error);
      }
    },
    menus = createMenuScreens(game, {
      deploy() {
        callSafely(game.audio, 'resume');
        input.requestLock();
        startRun({});
      },
      resume() {
        resumeGame(true);
      },
      restart() {
        callSafely(game.audio, 'resume');
        input.requestLock();
        run.retries++;
        startRun({ quick: true, keepRetries: true });
      },
      retry() {
        callSafely(game.audio, 'resume');
        input.requestLock();
        run.retries++;
        startRun({ quick: true, keepRetries: true });
      },
      redeploy() {
        callSafely(game.audio, 'resume');
        input.requestLock();
        startRun({ quick: true });
      },
    });
  menus.applySettings();
  let run = {
      time: 0,
      retries: 0,
      relays: [],
      cut: 0,
      allCut: false,
      queue: [],
      waveHot: 0,
      alertT: 0,
      pursuitT: 0,
      pursuitLeft: 0,
      contactSaid: false,
      lowSaid: false,
      extractHint: 0,
      intensity: 0.15,
      used: new Map(),
    },
    stateSeconds = 0,
    introSeconds = missionFlowTuning.introSeconds,
    locationCardShown = false,
    introRadioShown = false,
    pauseGrace = 0,
    // No effect today: run-state local, declared but never read or written (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    unused = 0,
    wasLocked = false,
    lastLookMode = '',
    lookHintTimer = 0.8,
    scratchPosition = new THREE.Vector3(),
    scratchLook = new THREE.Vector3(),
    getObjectives = () => (level && level.objectives) || [],
    stateMachine = {
      state: 'title',
      flow: missionFlowTuning,
      run: run,
      menus: menus,
      start(options = {}) {
        startRun({ skipIntro: !!options.skipIntro, quick: !!options.quick });
      },
      pause() {
        pauseGame();
      },
      resume() {
        resumeGame(false);
      },
      update: update,
      debugCut() {
        let relay = run.relays.find((candidate) => !candidate.cut);
        if (relay) {
          cutRelay(relay);
        }
      },
    };
  function setState(nextState) {
    let previousState = stateMachine.state;
    if (nextState !== previousState) {
      stateMachine.state = nextState;
      stateSeconds = 0;
      game.events.emit('game:state', { state: nextState, prev: previousState });
    }
  }
  let titlePath = { pos: [], look: [], len: 1, t: 0 };
  function buildTitlePath() {
    let waypoints = (level && level.cinematicPath) || [];
    if (
      ((titlePath.pos = waypoints.map((waypoint) => new THREE.Vector3(...waypoint.pos))),
      (titlePath.look = waypoints.map((waypoint) => new THREE.Vector3(...waypoint.look))),
      titlePath.pos.length < 2)
    ) {
      let startPos = (level && level.playerStart && level.playerStart.pos) || new THREE.Vector3();
      titlePath.pos = [
        new THREE.Vector3(startPos.x, 2.2, startPos.z),
        new THREE.Vector3(startPos.x + 8, 2, startPos.z),
      ];
      titlePath.look = [
        new THREE.Vector3(startPos.x + 30, 2.5, startPos.z - 2),
        new THREE.Vector3(startPos.x + 40, 3, startPos.z - 2),
      ];
    }
    let pathLength = 0;
    for (let i = 1; i < titlePath.pos.length; i++) pathLength += titlePath.pos[i].distanceTo(titlePath.pos[i - 1]);
    titlePath.len = Math.max(pathLength, 4);
  }
  function samplePath(points, progress, target) {
    let lastIndex = points.length - 1,
      pathPosition = clamp(progress, 0, 1) * lastIndex,
      segmentIndex = Math.min(lastIndex - 1, Math.floor(pathPosition)),
      fraction = pathPosition - segmentIndex,
      pointPrev = points[Math.max(0, segmentIndex - 1)],
      pointStart = points[segmentIndex],
      pointEnd = points[segmentIndex + 1],
      pointNext = points[Math.min(lastIndex, segmentIndex + 2)],
      fractionSquared = fraction * fraction,
      fractionCubed = fractionSquared * fraction,
      catmullRomValue = (valuePrev, valueStart, valueEnd, valueNext) =>
        0.5 *
        (2 * valueStart +
          (-valuePrev + valueEnd) * fraction +
          (2 * valuePrev - 5 * valueStart + 4 * valueEnd - valueNext) * fractionSquared +
          (-valuePrev + 3 * valueStart - 3 * valueEnd + valueNext) * fractionCubed);
    return target.set(
      catmullRomValue(pointPrev.x, pointStart.x, pointEnd.x, pointNext.x),
      catmullRomValue(pointPrev.y, pointStart.y, pointEnd.y, pointNext.y),
      catmullRomValue(pointPrev.z, pointStart.z, pointEnd.z, pointNext.z),
    );
  }
  function updateTitleCamera(dt) {
    let pathDuration = Math.max(26, titlePath.len / missionFlowTuning.titleSpeed);
    titlePath.t += dt;
    if (titlePath.t >= pathDuration) {
      titlePath.t = 0;
    }
    let normalizedTime = titlePath.t / pathDuration,
      easedProgress = normalizedTime * normalizedTime * (3 - 2 * normalizedTime) * 0.25 + normalizedTime * 0.75,
      camera = game.camera,
      gameTime = game.time.t;
    samplePath(titlePath.pos, easedProgress, scratchPosition);
    samplePath(titlePath.look, easedProgress, scratchLook);
    scratchPosition.x += Math.sin(gameTime * 0.31) * 0.05;
    scratchPosition.y += Math.sin(gameTime * 0.43 + 1.7) * 0.035;
    scratchPosition.z += Math.sin(gameTime * 0.27 + 0.6) * 0.05;
    scratchLook.y += Math.sin(gameTime * 0.19) * 0.12;
    scratchLook.x += Math.sin(gameTime * 0.13 + 2) * 0.2;
    camera.position.copy(scratchPosition);
    camera.lookAt(scratchLook);
    camera.rotation.z += Math.sin(gameTime * 0.21) * 0.006;
    if (!game.params.fov && Math.abs(camera.fov - missionFlowTuning.titleFov) > 0.01) {
      camera.fov = missionFlowTuning.titleFov;
      camera.updateProjectionMatrix();
    }
    post.fade = Math.max(
      1 - smoothstep(0, 1.8, titlePath.t),
      smoothstep(pathDuration - 1.6, pathDuration, titlePath.t),
    );
  }
  function resetRun() {
    callSafely(game.enemies, 'clear');
    callSafely(game.fx, 'clear');
    callSafely(game.combat, 'reset');
    callSafely(game.weapon, 'reset');
    run.time = 0;
    run.cut = 0;
    run.allCut = false;
    run.queue.length = 0;
    run.waveHot = 0;
    run.alertT = 0;
    run.pursuitT = 0;
    run.pursuitLeft = 0;
    run.contactSaid = false;
    run.lowSaid = false;
    run.extractHint = 0;
    run.used.clear();
    run.relays = getObjectives().map((objective, index) => {
      let shortCode = (/([a-z0-9])$/i.exec(String(objective.id || '')) || [
        0,
        String.fromCharCode(65 + index),
      ])[1].toUpperCase();
      return (
        setRelayState(objective, 'live'),
        { o: objective, id: objective.id || 'relay_' + index, short: shortCode, t: 0, cut: false, cutting: false }
      );
    });
    player.reset(level.playerStart);
    if (hud.reset) {
      hud.reset();
    }
    post.saturation = baseSaturation;
    post.flash = 0;
    refreshMarkers();
    if (hud.setRelays) {
      hud.setRelays(0, run.relays.length);
    }
    spawnPatrols();
  }
  function setRelayState(relay, state) {
    try {
      let userData = relay && relay.object && relay.object.userData;
      if (userData && typeof userData.setState == 'function') {
        userData.setState(state);
      }
    } catch (error) {
      console.error('[game] relay setState threw', error);
    }
  }
  function refreshMarkers() {
    if (!hud.setMarkers) return;
    let markers = run.relays
      .filter((relay) => !relay.cut)
      .map((relay) => ({
        id: relay.id,
        short: relay.short,
        label: relay.o.label || 'Relay ' + relay.short,
        pos: relay.o.pos,
        kind: 'relay',
      }));
    if (run.allCut && level.extraction) {
      markers.push({ id: 'extract', short: 'EX', label: 'Boat', pos: level.extraction.pos, kind: 'extract' });
    }
    hud.setMarkers(markers);
  }
  function startRun({ skipIntro = false, quick = false, keepRetries = false } = {}) {
    if (
      (keepRetries || (run.retries = 0),
      menus.show('none'),
      menus.locationCard(false),
      callSafely(game.audio, 'setPaused', false),
      resetRun(),
      callSafely(game.weapon, 'setVisible', true),
      (wasLocked = false),
      skipIntro)
    ) {
      post.fade = 0;
      enterPlaying();
      return;
    }
    introSeconds = quick ? missionFlowTuning.retryIntroSeconds : missionFlowTuning.introSeconds;
    locationCardShown = quick;
    introRadioShown = quick;
    player.enabled = false;
    if (input.setGameplay) {
      input.setGameplay(false);
    }
    hud.show(false);
    post.fade = 1;
    callSafely(game.audio, 'setIntensity', 0.15);
    setState('intro');
  }
  function enterPlaying() {
    player.enabled = true;
    hud.show(true);
    if (input.setGameplay) {
      input.setGameplay(true);
    }
    hud.setObjective(objectiveText());
    setState('playing');
    updateLookModeMessage(true);
  }
  function objectiveText() {
    if (run.allCut) return 'Get to the boat';
    let remainingRelays = run.relays.length - run.cut;
    return run.cut === 0
      ? 'Cut the three uplink relays'
      : remainingRelays === 1
        ? 'Cut the last relay'
        : `Cut the remaining ${remainingRelays} relays`;
  }
  function updateLookModeMessage(force) {
    let modeDescription = input.describeMode ? input.describeMode() : '';
    menus.setLookMode(modeDescription);
    if (!(!force && modeDescription === lastLookMode)) {
      lastLookMode = modeDescription;
      if (
        stateMachine.state === 'playing' &&
        (input.mode === 'drag' ||
          (input.mode === 'lock' && !input.locked && !game.params.shot && !game.params.autostart))
      ) {
        hud.message(modeDescription, input.mode === 'drag' ? 7 : 4);
      } else if (stateMachine.state === 'playing' && input.locked) {
        hud.message('', 0);
      }
    }
  }
  if (input.onModeChange) {
    input.onModeChange(() => updateLookModeMessage(false));
  }
  game.events.on('input:lock', (lockEvent) => {
    if (lockEvent.locked) {
      wasLocked = true;
      updateLookModeMessage(false);
      return;
    }
    if (stateMachine.state === 'playing' && wasLocked) {
      pauseGame();
    }
    wasLocked = false;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && stateMachine.state === 'playing') {
      pauseGame();
    }
  });
  addEventListener('keydown', (keyEvent) => {
    stateMachine.state !== 'title' ||
      menus.panelOpen ||
      (keyEvent.code !== 'Enter' && keyEvent.code !== 'NumpadEnter') ||
      (keyEvent.target && keyEvent.target.tagName === 'BUTTON') ||
      (callSafely(game.audio, 'resume'), input.requestLock(), startRun({}));
  });
  function pauseGame() {
    if (stateMachine.state === 'playing') {
      if (input.setGameplay) {
        input.setGameplay(false);
      }
      input.exitLock();
      callSafely(game.audio, 'setPaused', true);
      menus.setLookMode(
        input.mode === 'drag' ? input.describeMode() : input.touch ? '' : 'Resume recaptures the mouse.',
      );
      hud.show(false);
      menus.show('paused');
      pauseGrace = 0.35;
      setState('paused');
    }
  }
  function resumeGame(ignored) {
    if (stateMachine.state === 'paused') {
      menus.show('none');
      callSafely(game.audio, 'setPaused', false);
      hud.show(true);
      if (input.setGameplay) {
        input.setGameplay(true);
      }
      wasLocked = false;
      input.requestLock();
      setState('playing');
      setTimeout(() => updateLookModeMessage(true), 700);
    }
  }
  function spawnsOfType(enemyType) {
    let kind = enemyType === 'gull' ? 'air' : 'ground',
      allSpawns = (level && level.enemySpawns) || [],
      typedSpawns = allSpawns.filter((spawn) => spawn.type === kind);
    return typedSpawns.length ? typedSpawns : allSpawns;
  }
  function pickSpawnPoint(
    enemyType,
    { minDist = missionFlowTuning.spawnFar, from = player.pos, preferHidden = true } = {},
  ) {
    let candidates = spawnsOfType(enemyType),
      bestSpawn = null,
      bestScore = -1e9;
    for (let spawn of candidates) {
      let distance = Math.hypot(spawn.pos.x - from.x, spawn.pos.z - from.z),
        score = game.rng() * 1.5;
      if (
        ((score += distance >= minDist ? 2 + Math.min(1, (distance - minDist) / 30) * 0.5 : -(minDist - distance) / 4),
        preferHidden)
      ) {
        scratchPosition.copy(spawn.pos);
        scratchPosition.y += enemyType === 'gull' ? 0 : 1;
        let hasLineOfSight = true;
        try {
          hasLineOfSight = game.physics.lineOfSight(scratchPosition, player.eye);
        } catch {}
        hasLineOfSight || (score += 2.5);
      }
      let lastUsedTime = run.used.get(spawn);
      if (lastUsedTime !== undefined && run.time - lastUsedTime < 6) {
        score -= 3;
      }
      if (score > bestScore) {
        bestScore = score;
        bestSpawn = spawn;
      }
    }
    let position = new THREE.Vector3();
    if (bestSpawn) {
      run.used.set(bestSpawn, run.time);
      position.copy(bestSpawn.pos);
      let offsetX = (game.rng() - 0.5) * 2.4,
        offsetZ = (game.rng() - 0.5) * 2.4,
        isGull = enemyType === 'gull';
      try {
        isGull || (isGull = game.physics.nav.isWalkable(position.x + offsetX, position.z + offsetZ));
      } catch {
        isGull = false;
      }
      if (isGull) {
        position.x += offsetX;
        position.z += offsetZ;
      }
    } else {
      let angle = game.rng() * Math.PI * 2;
      position.set(clamp(from.x + Math.cos(angle) * 26, -34, 26), 0, clamp(from.z + Math.sin(angle) * 26, -26, 24));
    }
    return (enemyType === 'gull' && position.y < 2.5 && (position.y = 6 + game.rng() * 3), position);
  }
  function spawnEnemy(type, pos, options) {
    let spawned = null;
    try {
      spawned = game.enemies.spawn(type, pos, options);
    } catch (error) {
      console.error('[game] enemies.spawn threw', error);
    }
    return spawned;
  }
  function spawnPatrols() {
    let fromPos = (level.playerStart && level.playerStart.pos) || player.pos;
    for (let type of ['gull', 'hound'])
      for (let i = 0; i < missionFlowTuning.patrol[type]; i++)
        spawnEnemy(type, pickSpawnPoint(type, { minDist: 32, from: fromPos, preferHidden: true }), { state: 'patrol' });
  }
  function spawnWave(waveIndex) {
    let composition = missionFlowTuning.waves[Math.min(waveIndex, missionFlowTuning.waves.length - 1)],
      waveTypes = [];
    for (let i = 0; i < composition.gull; i++) waveTypes.push('gull');
    for (let i = 0; i < composition.hound; i++) waveTypes.splice(Math.min(waveTypes.length, 1 + i * 2), 0, 'hound');
    let sumX = 0,
      sumZ = 0;
    waveTypes.forEach((type, index) => {
      let spawnPos = pickSpawnPoint(type);
      sumX += spawnPos.x - player.pos.x;
      sumZ += spawnPos.z - player.pos.z;
      run.queue.push({ type: type, pos: spawnPos, at: run.time + 1.6 + index * missionFlowTuning.spawnStagger });
    });
    run.waveHot = 30;
    let bearing = ((Math.atan2(sumX, -sumZ) * 180) / Math.PI + 360) % 360;
    if (hud.warn) {
      hud.warn('Contact \u2014 ' + contactBearingNames[Math.round(bearing / 45) % 8], 3.4);
    }
  }
  function updateSpawning(dt) {
    let aliveCount = countAlive();
    for (let i = 0; i < run.queue.length; i++) {
      let queued = run.queue[i];
      if (run.time < queued.at) continue;
      if (aliveCount >= missionFlowTuning.maxAlive) {
        queued.at = run.time + 1;
        continue;
      }
      if (
        !spawnEnemy(queued.type, queued.pos, { state: 'alert', target: player.pos }) &&
        !game.enemies.stub &&
        (queued.tries = (queued.tries || 0) + 1) < 6
      ) {
        queued.at = run.time + 1.5;
        continue;
      }
      run.queue.splice(i, 1);
      callSafely(game.enemies, 'alert', player.pos, 60);
      break;
    }
    if (run.allCut) {
      if (
        ((run.pursuitT -= dt),
        run.pursuitT <= 0 && run.pursuitLeft > 0 && !run.queue.length && aliveCount < missionFlowTuning.pursuitMinAlive)
      ) {
        run.pursuitT = missionFlowTuning.pursuitEvery;
        run.pursuitLeft--;
        let type = game.rng() < 0.6 ? 'gull' : 'hound';
        run.queue.push({ type: type, pos: pickSpawnPoint(type), at: run.time + 0.5 });
      }
      if (run.pursuitT <= 0) {
        run.pursuitT = 4;
        callSafely(game.enemies, 'alert', player.pos, 90);
      }
    }
  }
  function countAlive() {
    try {
      return game.enemies.aliveCount
        ? game.enemies.aliveCount()
        : game.enemies.list.filter((enemy) => enemy.alive).length;
    } catch {
      return 0;
    }
  }
  function enemyWithinRange(range) {
    let enemies = (game.enemies && game.enemies.list) || [];
    for (let i = 0; i < enemies.length; i++) {
      let enemy = enemies[i];
      if (
        enemy &&
        enemy.alive &&
        enemy.pos &&
        Math.hypot(enemy.pos.x - player.pos.x, enemy.pos.z - player.pos.z) < range
      )
        return true;
    }
    return false;
  }
  game.events.on('enemy:alert', () => {
    run.alertT = 10;
    if (stateMachine.state === 'playing' && !run.contactSaid) {
      run.contactSaid = true;
      if (hud.radio) {
        hud.radio(controlRadioLines.contact, 3.2);
      }
    }
  });
  game.events.on('player:hit', () => {
    run.alertT = Math.max(run.alertT, 8);
  });
  game.events.on('player:rescued', () => {
    if (stateMachine.state === 'playing') {
      hud.message('Hauled out of the water', 2.5);
    }
  });
  function findNearbyRelay() {
    let bestRelay = null,
      bestDistance = missionFlowTuning.interactRange;
    for (let relay of run.relays) {
      if (relay.cut) continue;
      let deltaX = relay.o.pos.x - player.pos.x,
        deltaZ = relay.o.pos.z - player.pos.z,
        distance = Math.hypot(deltaX, deltaZ);
      distance > bestDistance ||
        Math.abs((relay.o.pos.y || 0) - player.pos.y) > 2.5 ||
        (distance > 0.9 &&
          (deltaX * player.forward.x + deltaZ * player.forward.z) /
            (distance * Math.max(0.2, Math.hypot(player.forward.x, player.forward.z))) <
            missionFlowTuning.interactFacing) ||
        ((bestRelay = relay), (bestDistance = distance));
    }
    return bestRelay;
  }
  function updateCutting(dt) {
    let nearestRelay = player.alive ? findNearbyRelay() : null;
    for (let relay of run.relays)
      relay.cut ||
        (relay === nearestRelay && input.down('interact')
          ? (relay.cutting || ((relay.cutting = true), setRelayState(relay.o, 'cutting')),
            (relay.t += dt / missionFlowTuning.cutSeconds),
            game.events.emit('objective:progress', { id: relay.id, t: Math.min(1, relay.t) }),
            relay.t >= 1 && cutRelay(relay))
          : relay.t > 0 &&
            ((relay.t = Math.max(0, relay.t - dt * 1.6)),
            relay.cutting &&
              ((relay.cutting = false),
              setRelayState(relay.o, 'live'),
              game.events.emit('objective:progress', { id: relay.id, t: 0 }))));
    if (nearestRelay && !nearestRelay.cut) {
      if (hud.setPrompt) {
        hud.setPrompt('Cut relay ' + nearestRelay.short, clamp01(nearestRelay.t));
      }
    } else if (hud.setPrompt) {
      hud.setPrompt(null);
    }
    let extraction = level.extraction;
    if (extraction && extraction.pos) {
      let distance = Math.hypot(extraction.pos.x - player.pos.x, extraction.pos.z - player.pos.z),
        atExtraction = distance < (extraction.radius || 2.5) && Math.abs(extraction.pos.y - player.pos.y) < 3.5;
      if (atExtraction && run.allCut && player.alive) {
        completeMission();
      } else if (atExtraction && !run.allCut && run.extractHint <= 0) {
        run.extractHint = 8;
        hud.message('Relays still live \u2014 the boat will not wait under fire', 3.5);
      }
      run.extractHint = Math.max(0, run.extractHint - dt);
    }
  }
  function cutRelay(relay) {
    relay.cut = true;
    relay.cutting = false;
    relay.t = 1;
    run.cut++;
    setRelayState(relay.o, 'cut');
    let totalRelays = run.relays.length;
    game.events.emit('objective:done', { id: relay.id, index: run.cut, total: totalRelays });
    if (hud.setRelays) {
      hud.setRelays(run.cut, totalRelays);
    }
    if (hud.setPrompt) {
      hud.setPrompt(null);
    }
    player.addShake(0.18);
    spawnWave(run.cut - 1);
    if (run.cut >= totalRelays) {
      run.allCut = true;
      run.pursuitLeft = missionFlowTuning.pursuitExtra;
      run.pursuitT = 12;
      game.events.emit('objective:all', {});
      if (hud.radio) {
        hud.radio(controlRadioLines.all, 4.5);
      }
    } else if (hud.radio) {
      hud.radio(controlRadioLines.cut[Math.min(run.cut - 1, controlRadioLines.cut.length - 1)], 3.6);
    }
    hud.setObjective(objectiveText());
    refreshMarkers();
  }
  game.events.on('player:dead', () => {
    (stateMachine.state !== 'playing' && stateMachine.state !== 'paused') ||
      (input.setGameplay && input.setGameplay(false),
      input.exitLock(),
      hud.setPrompt && hud.setPrompt(null),
      hud.show(false),
      hud.clearRadio && hud.clearRadio(),
      menus.setDead({ time: run.time, relays: run.cut, total: run.relays.length }),
      setState('dead'));
  });
  function completeMission() {
    player.invulnerable = true;
    player.enabled = false;
    if (input.setGameplay) {
      input.setGameplay(false);
    }
    input.exitLock();
    if (hud.setPrompt) {
      hud.setPrompt(null);
    }
    hud.show(false);
    game.events.emit('extraction:reached', {});
    if (hud.clearRadio) {
      hud.clearRadio();
    }
    if (hud.radio) {
      hud.radio(controlRadioLines.done, 2.2);
    }
    let combatStats = (game.combat && game.combat.stats) || { shots: 0, hits: 0, kills: 0 },
      accuracy = combatStats.shots > 0 ? clamp(combatStats.hits / combatStats.shots, 0, 1) : null,
      ratingIndex =
        (run.time < 270 ? 2 : run.time < 400 ? 1 : 0) +
        (accuracy >= 0.5 ? 2 : accuracy >= 0.3 ? 1 : 0) +
        (run.retries === 0 ? 1 : 0),
      rating = ['Messy', 'Loud', 'Steady', 'Clean', 'Sharp', 'Surgical'][ratingIndex];
    menus.setDebrief({
      time: run.time,
      accuracy: accuracy,
      kills: combatStats.kills || 0,
      retries: run.retries,
      rating: rating,
    });
    setState('complete');
  }
  function update(dt) {
    switch (((stateSeconds += dt), stateMachine.state)) {
      case 'title':
        return (updateTitleCamera(dt), false);
      case 'intro':
        return (
          (post.fade = 1 - smoothstep(0.25, Math.min(introSeconds, 2.6), stateSeconds)),
          !locationCardShown && stateSeconds > 0.5 && ((locationCardShown = true), menus.locationCard(true)),
          !introRadioShown &&
            stateSeconds > 1.3 &&
            ((introRadioShown = true), hud.radio && hud.radio(controlRadioLines.intro, 4.2)),
          stateSeconds > introSeconds - 0.6 &&
            !hud.root?.classList.contains('on') &&
            (hud.show(true), hud.setObjective(objectiveText())),
          stateSeconds >= introSeconds && (menus.locationCard(false), (post.fade = 0), enterPlaying()),
          true
        );
      case 'playing': {
        if (
          ((run.time += dt),
          (post.fade = exponentialDamp(post.fade || 0, 0, 6, dt)),
          pauseGrace > 0 && (pauseGrace -= dt),
          input.pressed('pause'))
        )
          return (pauseGame(), false);
        if ((updateCutting(dt), stateMachine.state !== 'playing')) return true;
        updateSpawning(dt);
        run.alertT = Math.max(0, run.alertT - dt);
        run.waveHot = Math.max(0, run.waveHot - dt);
        let aliveCount = countAlive();
        if (run.waveHot > 0 && aliveCount === 0 && !run.queue.length && run.waveHot < 24) {
          run.waveHot = 0;
        }
        let targetIntensity =
          run.allCut || run.queue.length || (run.waveHot > 0 && aliveCount > 0)
            ? 1
            : run.alertT > 0 || (aliveCount > 0 && enemyWithinRange(26))
              ? 0.6
              : 0.15;
        return (
          targetIntensity !== run.intensity &&
            ((run.intensity = targetIntensity), callSafely(game.audio, 'setIntensity', targetIntensity)),
          input.mode === 'lock' && !input.locked && !input.touch && !game.params.shot && !game.params.autostart
            ? ((lookHintTimer -= dt),
              lookHintTimer <= 0 && ((lookHintTimer = 2), hud.message(input.describeMode(), 2.6)))
            : (lookHintTimer = 0.8),
          !run.lowSaid &&
            player.alive &&
            player.health < 30 &&
            ((run.lowSaid = true), hud.radio && hud.radio(controlRadioLines.low, 3)),
          true
        );
      }
      case 'paused':
        return (
          pauseGrace > 0 ? (pauseGrace -= dt) : input.pressed('pause') && (menus.closePanel() || resumeGame(false)),
          false
        );
      case 'dead':
        return (
          (post.saturation = exponentialDamp(post.saturation ?? 1, 0.12, 2.2, dt)),
          (post.fade = exponentialDamp(post.fade || 0, 0.55, 1.4, dt)),
          stateSeconds > 1.5 &&
            menus.screen !== 'dead' &&
            (menus.show('dead'), callSafely(game.audio, 'setIntensity', 0.15)),
          true
        );
      case 'complete':
        return (
          (post.fade = exponentialDamp(post.fade || 0, 0.72, 0.9, dt)),
          (post.saturation = exponentialDamp(post.saturation ?? 1, baseSaturation * 0.7, 1, dt)),
          stateSeconds > 3.3 &&
            menus.screen !== 'complete' &&
            (menus.show('complete'), callSafely(game.audio, 'setIntensity', 0.15)),
          true
        );
    }
    return false;
  }
  return (
    buildTitlePath(),
    (player.enabled = false),
    hud.show(false),
    callSafely(game.weapon, 'setVisible', false),
    input.setGameplay && input.setGameplay(false),
    callSafely(game.audio, 'setIntensity', 0.15),
    game.params.shot || game.params.autostart || menus.show('title'),
    stateMachine
  );
}

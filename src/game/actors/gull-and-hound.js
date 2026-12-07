// gull and hound tuning, vectors and creators
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import { buildEnemySkinnedMesh, gullRigLayout, houndRigDimensions, solveLegJointAngles } from './enemy-rigs.js';
import { raycastCapsule, raycastSphere } from './create-enemies.js';

export var gullTuning = {
    hp: 45,
    boltDamage: 7,
    boltSpeed: 70,
    burst: 3,
    burstGap: 0.12,
    telegraph: 0.55,
    cooldown: [1.9, 3.3],
    rangeMin: 12,
    rangeMax: 25,
    altMin: 4,
    altMax: 8,
    maxSpeed: 8,
    patrolSpeed: 3,
    accel: 11,
    spreadFar: 0.065,
    spreadNear: 0.018,
    fireRange: 42,
    explodeRadius: 3,
    explodeDamage: 30,
  },
  gullStats = gullTuning,
  gullEffectVector = new THREE.Vector3(),
  // No effect today: a scratch Vector3 declared beside the gull AI's steering vectors but never read
  // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  gullUnusedVector = new THREE.Vector3(),
  gullDirectionVector = new THREE.Vector3(),
  gullAccelerationVector = new THREE.Vector3(),
  // No effect today: a second scratch Vector3 for the gull's steering acceleration, never read
  // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  gullUnusedAccelerationVector = new THREE.Vector3(),
  gullAimTargetVector = new THREE.Vector3(),
  gullUpAxisVector = new THREE.Vector3(0, 1, 0),
  gullDownAxisVector = new THREE.Vector3(0, -1, 0),
  gullCalmLensColor = [8, 4, 0.7],
  gullAlertLensColor = [14, 1, 0.35],
  shortestAngleDifference = (angleA, angleB) => {
    let wrappedDifference = (angleA - angleB) % (Math.PI * 2);
    return (
      wrappedDifference > Math.PI
        ? (wrappedDifference -= Math.PI * 2)
        : wrappedDifference < -Math.PI && (wrappedDifference += Math.PI * 2),
      wrappedDifference
    );
  },
  clampToRange = (value, minimum, maximum) => (value < minimum ? minimum : value > maximum ? maximum : value);
export function createGullEnemy(director, gullRigDefinition, materials, poolIndex) {
  let game = director.G,
    random = director.rng,
    lensMaterial = materials.lensBase.clone(),
    rig = buildEnemySkinnedMesh(
      gullRigDefinition,
      {
        shell: materials.shell,
        metal: materials.metal,
        glow: materials.glow,
        lens: lensMaterial,
        disc: materials.disc,
        cone: materials.cone,
      },
      { radius: 0.9, center: [0, 0, 0], extra: { def: gullRigDefinition.extra, radius: 10 } },
    ),
    bones = rig.bones;
  rig.group.rotation.order = 'YXZ';
  rig.group.visible = false;
  let labelMaterial = game.mats.label('G-' + String(poolIndex + 11), {
      color: 'black',
      font: 'stencil',
      distress: 0.35,
    }),
    labelWidth = 0.105,
    labelHeight = Math.min(0.045, labelWidth / (labelMaterial.aspect || 3)),
    labelGeometry = new THREE.PlaneGeometry(labelWidth, labelHeight);
  labelGeometry.rotateX(-Math.PI / 2);
  labelGeometry.rotateY(Math.PI);
  let labelMesh = new THREE.Mesh(labelGeometry, labelMaterial.material);
  labelMesh.position.set(0, 0.0985, -0.085);
  labelMesh.castShadow = false;
  labelMesh.receiveShadow = true;
  bones.body.add(labelMesh);
  let gull = {
    id: 0,
    type: 'gull',
    pos: rig.group.position,
    alive: false,
    hp: gullStats.hp,
    active: false,
    rig: rig,
    lens: lensMaterial,
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    roll: 0,
    home: new THREE.Vector3(),
    lastKnown: new THREE.Vector3(),
    sensor: new THREE.Vector3(),
    fwd: new THREE.Vector3(0, 0, 1),
    muzzle: new THREE.Vector3(),
    mode: 'patrol',
    los: false,
    seeT: 0,
    noSeeT: 0,
    senseT: 0,
    exposure: 0,
    modeT: 0,
    passive: false,
    hasToken: false,
    orbitA: 0,
    orbitDir: 1,
    orbitR: 16,
    alt: 6,
    hoverY: 0,
    phase: 0,
    ceil: 1e9,
    ceilT: 0,
    flipT: 0,
    avoid: new THREE.Vector3(),
    atk: 'idle',
    atkT: 0,
    cool: 1,
    shots: 0,
    smokeT: 0,
    feeler: 0,
    strobeT: 0,
    flare: 0,
    lensC: [gullCalmLensColor[0], gullCalmLensColor[1], gullCalmLensColor[2]],
    dieT: 0,
    spin: 0,
    lostRotor: 0,
    gy: 0,
    gp: 0,
    loop: null,
    sweep: 0,
    thr: 1,
    damage(amount, hitPoint, impulse, part) {
      return gull.alive
        ? ((gull.hp -= amount),
          game.events.emit('enemy:hit', { enemy: gull, point: hitPoint, part: part || 'body' }),
          impulse &&
            (gull.vel.addScaledVector(impulse, Math.min(3, amount * 0.09)),
            (gull.roll += (random() - 0.5) * 0.5),
            (gull.pitch += (random() - 0.5) * 0.4)),
          director.provoke(gull),
          gull.hp <= 0 ? (killGull(impulse), true) : false)
        : false;
    },
    _activate(spawnPosition, options = {}) {
      gull.active = true;
      gull.alive = true;
      gull.hp = gullStats.hp;
      gull.passive = !!options.passive;
      gull.pos.copy(spawnPosition);
      gull.home.copy(spawnPosition);
      gull.vel.set(0, 0, 0);
      gull.yaw = options.yaw ?? random() * 6.283;
      gull.pitch = gull.roll = 0;
      gull.mode = options.state === 'alert' ? 'investigate' : 'patrol';
      gull.modeT = 8;
      gull.lastKnown.copy(options.target || (game.player ? game.player.pos : spawnPosition));
      gull.los = false;
      gull.seeT = gull.noSeeT = 0;
      gull.exposure = 0;
      gull.senseT = random() * 0.2;
      gull.hasToken = false;
      gull.orbitDir = random() < 0.5 ? 1 : -1;
      gull.orbitR = gullStats.rangeMin + 2 + random() * (gullStats.rangeMax - gullStats.rangeMin - 5);
      gull.alt = options.hover ?? gullStats.altMin + 0.8 + random() * (gullStats.altMax - gullStats.altMin - 1.6);
      gull.hoverFixed = options.hover != null;
      gull.patrolR = options.patrolRadius ?? 4 + random() * 5;
      gull.phase = random() * 6.283;
      gull.orbitA = random() * 6.283;
      gull.ceil = 1e9;
      gull.flipT = 3 + random() * 4;
      gull.atk = 'idle';
      gull.cool = 1 + random() * 1.5;
      gull.dieT = 0;
      gull.spin = 0;
      gull.lostRotor = -1;
      gull.flare = 0;
      gull.thr = 1;
      for (let rotorIndex = 0; rotorIndex < 4; rotorIndex++) bones['rotor' + rotorIndex].scale.setScalar(1);
      if (
        (bones.lamp.scale.setScalar(1),
        bones.body.rotation.set(0, 0, 0),
        (rig.group.visible = true),
        rig.group.rotation.set(0, gull.yaw, 0),
        game.audio && game.audio.loop && !gull.loop)
      )
        try {
          gull.loop = game.audio.loop('gull_rotor', { pos: gull.pos, gain: 0.5 });
        } catch {
          gull.loop = null;
        }
    },
    _deactivate() {
      if (
        ((gull.active = false),
        (gull.alive = false),
        (rig.group.visible = false),
        director.releaseToken(gull),
        gull.loop)
      ) {
        try {
          gull.loop.stop();
        } catch {}
        gull.loop = null;
      }
    },
    _raycast(rayOrigin, direction, maxDistance, hit) {
      let toCenterX = rayOrigin.x - gull.pos.x,
        toCenterY = (rayOrigin.y - gull.pos.y + 0.03) * 2.3,
        toCenterZ = rayOrigin.z - gull.pos.z,
        dirX = direction.x,
        dirY = direction.y * 2.3,
        dirZ = direction.z,
        directionLengthSquared = dirX * dirX + dirY * dirY + dirZ * dirZ,
        centerProjection = toCenterX * dirX + toCenterY * dirY + toCenterZ * dirZ,
        quadraticConstant = toCenterX * toCenterX + toCenterY * toCenterY + toCenterZ * toCenterZ - 0.5 * 0.5,
        discriminant = centerProjection * centerProjection - directionLengthSquared * quadraticConstant;
      if (discriminant < 0) return false;
      let nearestDistance = (-centerProjection - Math.sqrt(discriminant)) / directionLengthSquared;
      return nearestDistance < 0 || nearestDistance > maxDistance || nearestDistance >= hit.dist
        ? false
        : ((hit.dist = nearestDistance),
          (hit.part = 'body'),
          (hit.enemy = gull),
          hit.point.copy(rayOrigin).addScaledVector(direction, nearestDistance),
          hit.normal.copy(hit.point).sub(gull.pos),
          (hit.normal.y *= 2.3),
          hit.normal.normalize(),
          true);
    },
    _update(deltaTime) {
      if (gull.alive) {
        updateGullFlight(deltaTime);
      } else {
        updateFallingGull(deltaTime);
      }
    },
  };
  function killGull(impulse) {
    gull.alive = false;
    director.releaseToken(gull);
    gull.dieT = 0;
    gull.lostRotor = Math.floor(random() * 4);
    bones['rotor' + gull.lostRotor].scale.setScalar(1e-4);
    gullEffectVector
      .set(gullRigLayout.rotors[gull.lostRotor][0], 0.05, gullRigLayout.rotors[gull.lostRotor][2])
      .applyAxisAngle(gullUpAxisVector, gull.yaw)
      .add(gull.pos);
    game.fx.sparks(gullEffectVector, gullUpAxisVector, 14);
    game.fx.debris(gullEffectVector, { count: 3 });
    game.fx.smoke(gullEffectVector, { size: 0.5, life: 1 });
    gull.spin = (random() < 0.5 ? -1 : 1) * (5 + random() * 3);
    gull.vel.y += 1.5;
    if (impulse) {
      gull.vel.addScaledVector(impulse, 2.5);
    }
    bones.lamp.scale.setScalar(1e-4);
    bones.strobeG.scale.setScalar(1e-4);
    bones.strobeR.scale.setScalar(1e-4);
    bones.strobeW.scale.setScalar(1e-4);
    lensMaterial.color.setRGB(0.3, 0.05, 0.02);
    game.events.emit('enemy:killed', { enemy: gull, pos: gull.pos, type: 'gull' });
  }
  function updateFallingGull(deltaTime) {
    gull.dieT += deltaTime;
    gull.vel.y -= 9.5 * deltaTime;
    gull.vel.x *= 1 - 0.4 * deltaTime;
    gull.vel.z *= 1 - 0.4 * deltaTime;
    gull.spin += Math.sign(gull.spin) * 7 * deltaTime;
    gull.yaw += gull.spin * deltaTime;
    gull.roll += gull.spin * 0.35 * deltaTime;
    gull.pitch += 0.9 * deltaTime;
    let speed = gull.vel.length(),
      fallDistance = speed * deltaTime,
      expired = gull.dieT > 5 || gull.pos.y < -3;
    if (!expired && speed > 0.01) {
      gullDirectionVector.copy(gull.vel).multiplyScalar(1 / speed);
      let groundProbe = game.physics.raycast(gull.pos, gullDirectionVector, fallDistance + 0.3);
      if (groundProbe) {
        gull.pos.copy(groundProbe.point).addScaledVector(groundProbe.normal, 0.2);
        expired = true;
      }
    }
    expired || gull.pos.addScaledVector(gull.vel, deltaTime);
    rig.group.rotation.set(gull.pitch, gull.yaw, gull.roll);
    for (let rotorIndex = 0; rotorIndex < 4; rotorIndex++) {
      if (rotorIndex !== gull.lostRotor) {
        bones['rotor' + rotorIndex].rotation.y +=
          (rotorIndex % 3 === 0 ? 1 : -1) * 30 * Math.max(0.2, 1 - gull.dieT * 0.5) * deltaTime;
      }
    }
    gull.smokeT -= deltaTime;
    if (gull.smokeT <= 0) {
      gull.smokeT = 0.045;
      game.fx.smoke(gull.pos, { size: 0.45, life: 1.3, color: 1381914, rise: 0.6 });
      if (random() < 0.5) {
        gullEffectVector.set(random() - 0.5, random(), random() - 0.5).normalize();
        game.fx.sparks(gull.pos, gullEffectVector, 3);
      }
    }
    if (gull.loop) {
      gull.loop.setPos(gull.pos);
      gull.loop.setPitch(Math.max(0.4, 1.25 - gull.dieT * 0.4));
      gull.loop.setGain(0.5);
    }
    if (expired) {
      game.fx.explosion(gull.pos, 1.2);
      if (game.combat && game.combat.explode) {
        game.combat.explode(gull.pos, gullStats.explodeRadius, gullStats.explodeDamage, 'enemy');
      }
      director.retire(gull);
    }
  }
  function updateGullFlight(deltaTime) {
    let player = game.player,
      gameTime = director.t;
    gull.fwd.set(Math.sin(gull.yaw), 0, Math.cos(gull.yaw));
    gull.sensor.set(0, -0.17, 0.27).applyAxisAngle(gullUpAxisVector, gull.yaw).add(gull.pos);
    director.think(gull, deltaTime, 0.4);
    let isEngaging = gull.mode === 'engage',
      isWounded = gull.hp < gullStats.hp * 0.5,
      maxSpeed = gullStats.patrolSpeed,
      orbitTargetX,
      orbitTargetY,
      orbitTargetZ;
    if (isEngaging && player) {
      maxSpeed = gullStats.maxSpeed;
      let isAttacking = gull.atk !== 'idle';
      gull.flipT -= deltaTime;
      if (gull.flipT <= 0) {
        gull.flipT = 3 + random() * 5;
        if (random() < 0.6) {
          gull.orbitDir = -gull.orbitDir;
        }
        gull.orbitR = clampToRange(gull.orbitR + (random() - 0.5) * 6, gullStats.rangeMin + 1, gullStats.rangeMax - 2);
      }
      if (gull.noSeeT > 1.5) {
        orbitTargetX = gull.lastKnown.x;
        orbitTargetZ = gull.lastKnown.z;
        orbitTargetY = gull.lastKnown.y + gull.alt + 1;
        gull.orbitA = Math.atan2(gull.pos.z - gull.lastKnown.z, gull.pos.x - gull.lastKnown.x);
      } else {
        gull.orbitA += ((gull.orbitDir * (isAttacking ? 0.9 : 3.6)) / gull.orbitR) * deltaTime;
        orbitTargetX = player.pos.x + Math.cos(gull.orbitA) * gull.orbitR;
        orbitTargetZ = player.pos.z + Math.sin(gull.orbitA) * gull.orbitR;
        orbitTargetY = player.pos.y + gull.alt;
      }
    } else {
      if (gull.mode === 'investigate' || gull.mode === 'search') {
        maxSpeed = 5.5;
        gull.orbitA += 0.5 * deltaTime;
        orbitTargetX = gull.lastKnown.x + Math.cos(gull.orbitA) * 4.5;
        orbitTargetZ = gull.lastKnown.z + Math.sin(gull.orbitA) * 4.5;
        orbitTargetY = gull.lastKnown.y + Math.min(gull.alt, 5.5);
      } else {
        gull.orbitA += 0.28 * deltaTime * gull.orbitDir;
        orbitTargetX = gull.home.x + Math.cos(gull.orbitA) * gull.patrolR;
        orbitTargetZ = gull.home.z + Math.sin(gull.orbitA) * gull.patrolR;
        orbitTargetY = gull.hoverFixed ? gull.alt : gull.home.y;
      }
    }
    if (orbitTargetY > gull.ceil) {
      orbitTargetY = gull.ceil;
    }
    if (!gull.hoverFixed && orbitTargetY < 2.2) {
      orbitTargetY = 2.2;
    }
    gullAccelerationVector.set(
      (orbitTargetX - gull.pos.x) * 2.2 - gull.vel.x * 2.4,
      (orbitTargetY - gull.pos.y) * 5 - gull.vel.y * 3.6,
      (orbitTargetZ - gull.pos.z) * 2.2 - gull.vel.z * 2.4,
    );
    gull.feeler = (gull.feeler + 1) % 3;
    let horizontalSpeed = Math.hypot(gull.vel.x, gull.vel.z);
    if (gull.feeler === 0 && horizontalSpeed > 0.6) {
      gullDirectionVector.set(gull.vel.x / horizontalSpeed, 0, gull.vel.z / horizontalSpeed);
      let probeDistance = 2.2 + horizontalSpeed * 0.5,
        forwardProbeHit = game.physics.raycast(gull.pos, gullDirectionVector, probeDistance);
      if (forwardProbeHit) {
        let proximityFactor = 1 - forwardProbeHit.dist / probeDistance;
        gull.avoid.copy(forwardProbeHit.normal).multiplyScalar(26 * proximityFactor);
        gull.avoid.y += 9 * proximityFactor;
        if (proximityFactor > 0.5) {
          gull.orbitDir = -gull.orbitDir;
          gull.flipT = 2.5;
        }
      }
    } else if (gull.feeler === 1) {
      let groundProbeHit = game.physics.raycast(gull.pos, gullDownAxisVector, 2.4);
      if (groundProbeHit && !gull.hoverFixed) {
        gull.avoid.y += (2.4 - groundProbeHit.dist) * 10;
      }
    } else if (gull.feeler === 2 && ((gull.ceilT -= deltaTime * 3), gull.ceilT <= 0)) {
      gull.ceilT = 0.35;
      let ceilingProbeHit = game.physics.raycast(gull.pos, gullUpAxisVector, 4);
      gull.ceil = ceilingProbeHit ? gull.pos.y + ceilingProbeHit.dist - 1.3 : 1e9;
    }
    gullAccelerationVector.add(gull.avoid);
    gull.avoid.multiplyScalar(Math.exp(-6 * deltaTime));
    if (isWounded) {
      gullAccelerationVector.x += Math.sin(gameTime * 7.3 + gull.phase) * 5;
      gullAccelerationVector.z += Math.cos(gameTime * 6.1 + gull.phase) * 5;
      gullAccelerationVector.y += Math.sin(gameTime * 9.7) * 3;
    }
    let accelerationMagnitude = gullAccelerationVector.length();
    if (accelerationMagnitude > gullStats.accel) {
      gullAccelerationVector.multiplyScalar(gullStats.accel / accelerationMagnitude);
    }
    gull.vel.addScaledVector(gullAccelerationVector, deltaTime);
    let speed = gull.vel.length();
    if (speed > maxSpeed) {
      gull.vel.multiplyScalar(maxSpeed / speed);
      speed = maxSpeed;
    }
    for (let axisIndex = 0; axisIndex < 3; axisIndex++) {
      let axisVelocity = axisIndex === 0 ? gull.vel.x : axisIndex === 1 ? gull.vel.y : gull.vel.z;
      if (Math.abs(axisVelocity) < 0.02) continue;
      let velocitySign = axisVelocity > 0 ? 1 : -1,
        probeMargin = axisIndex === 1 ? 0.35 : 0.62;
      gullDirectionVector.set(
        axisIndex === 0 ? velocitySign : 0,
        axisIndex === 1 ? velocitySign : 0,
        axisIndex === 2 ? velocitySign : 0,
      );
      let axisProbeHit = game.physics.raycast(
        gull.pos,
        gullDirectionVector,
        Math.abs(axisVelocity) * deltaTime + probeMargin,
      );
      if (axisProbeHit) {
        gull.vel.setComponent(axisIndex, -axisVelocity * 0.25);
        gull.avoid.setComponent(axisIndex, gull.avoid.getComponent(axisIndex) - velocitySign * 8);
        if (axisProbeHit.dist < probeMargin) {
          gull.pos.setComponent(
            axisIndex,
            gull.pos.getComponent(axisIndex) - velocitySign * (probeMargin - axisProbeHit.dist),
          );
        }
      }
    }
    if ((gull.pos.addScaledVector(gull.vel, deltaTime), !gull.hoverFixed)) {
      let minimumHeight = game.physics.groundHeight(gull.pos.x, gull.pos.z, gull.pos.y + 0.5) + 1.1;
      if (gull.pos.y < minimumHeight) {
        gull.pos.y = minimumHeight;
        if (gull.vel.y < 0) {
          gull.vel.y = 0;
        }
      }
    }
    let desiredYaw = gull.yaw;
    if ((isEngaging || gull.mode === 'search' || gull.mode === 'investigate') && player) {
      let lookTarget = isEngaging && gull.noSeeT < 1.5 ? player.pos : gull.lastKnown;
      desiredYaw = Math.atan2(lookTarget.x - gull.pos.x, lookTarget.z - gull.pos.z);
    } else {
      if (horizontalSpeed > 0.4) {
        desiredYaw = Math.atan2(gull.vel.x, gull.vel.z);
      }
    }
    let yawError = shortestAngleDifference(desiredYaw, gull.yaw);
    gull.yaw += clampToRange(yawError, -3.2 * deltaTime, 3.2 * deltaTime);
    let cosYaw = Math.cos(gull.yaw),
      sinYaw = Math.sin(gull.yaw),
      forwardAcceleration = gullAccelerationVector.x * sinYaw + gullAccelerationVector.z * cosYaw,
      lateralAcceleration = gullAccelerationVector.x * cosYaw - gullAccelerationVector.z * sinYaw,
      pitchTiltTarget = clampToRange(forwardAcceleration * 0.04, -0.42, 0.42),
      rollTiltTarget = clampToRange(-lateralAcceleration * 0.04, -0.42, 0.42);
    if (isWounded) {
      pitchTiltTarget += Math.sin(gameTime * 11 + gull.phase) * 0.1;
      rollTiltTarget += Math.cos(gameTime * 8.7 + gull.phase * 2) * 0.13;
    }
    let tiltSmoothing = 1 - Math.exp(-7 * deltaTime);
    gull.pitch += (pitchTiltTarget - gull.pitch) * tiltSmoothing;
    gull.roll += (rollTiltTarget - gull.roll) * tiltSmoothing;
    rig.group.rotation.set(gull.pitch, gull.yaw, gull.roll);
    bones.body.position.y =
      Math.sin(gameTime * 2.1 + gull.phase) * 0.045 + Math.sin(gameTime * 3.7 + gull.phase * 1.7) * 0.018;
    gull.thr +=
      (1 + clampToRange(gullAccelerationVector.y * 0.03, -0.25, 0.4) + horizontalSpeed * 0.02 - gull.thr) *
      tiltSmoothing;
    let rotorStep = 41 * gull.thr * deltaTime;
    bones.rotor0.rotation.y += rotorStep;
    bones.rotor1.rotation.y -= rotorStep * 1.03;
    bones.rotor2.rotation.y -= rotorStep * 0.98;
    bones.rotor3.rotation.y += rotorStep * 1.01;
    let strobePhase = (gameTime * 0.9 + gull.phase * 0.1) % 1,
      redStrobeScale = strobePhase < 0.05 || (strobePhase > 0.13 && strobePhase < 0.18) ? 1 : 1e-4;
    if (
      (bones.strobeR.scale.setScalar(redStrobeScale),
      bones.strobeG.scale.setScalar(redStrobeScale),
      bones.strobeW.scale.setScalar(strobePhase > 0.5 && strobePhase < 0.56 ? 1 : 1e-4),
      isEngaging && player)
    )
      gullAimTargetVector.set(player.pos.x, player.pos.y + 1.1, player.pos.z);
    else if (gull.mode !== 'patrol') {
      gull.sweep += deltaTime;
      gullAimTargetVector.set(
        gull.lastKnown.x + Math.sin(gull.sweep * 0.9) * 3,
        gull.lastKnown.y,
        gull.lastKnown.z + Math.cos(gull.sweep * 0.7) * 3,
      );
    } else {
      gull.sweep += deltaTime;
      let patrolLookYaw = gull.yaw + Math.sin(gull.sweep * 0.5 + gull.phase) * 0.9;
      gullAimTargetVector.set(
        gull.pos.x + Math.sin(patrolLookYaw) * 5,
        gull.pos.y - (gull.hoverFixed ? 1.6 : 5),
        gull.pos.z + Math.cos(patrolLookYaw) * 5,
      );
    }
    gullEffectVector.copy(gullAimTargetVector).sub(gull.sensor);
    let aimLateralComponent = gullEffectVector.x * cosYaw - gullEffectVector.z * sinYaw,
      aimForwardComponent = gullEffectVector.x * sinYaw + gullEffectVector.z * cosYaw,
      aimUpComponent = gullEffectVector.y,
      gimbalYawTarget = Math.atan2(aimLateralComponent, aimForwardComponent),
      gimbalPitchTarget = clampToRange(
        Math.atan2(-aimUpComponent, Math.hypot(aimLateralComponent, aimForwardComponent)),
        -0.5,
        1.5,
      ),
      aimSmoothing = 1 - Math.exp(-9 * deltaTime);
    gull.gy += shortestAngleDifference(gimbalYawTarget, gull.gy) * aimSmoothing;
    gull.gp += (gimbalPitchTarget - gull.gp) * aimSmoothing;
    bones.gimbalYaw.rotation.y = gull.gy;
    bones.ball.rotation.x = gull.gp - gull.pitch;
    bones.gun.rotation.x = clampToRange(gull.gp, -0.2, 1.3) - gull.pitch;
    let lensColor = isEngaging ? gullAlertLensColor : gullCalmLensColor,
      lensBrightness = 1 + gull.flare * 3.2 + (isEngaging ? 0 : Math.sin(gameTime * 3 + gull.phase) * 0.15);
    for (let lensIndex = 0; lensIndex < 3; lensIndex++)
      gull.lensC[lensIndex] += (lensColor[lensIndex] - gull.lensC[lensIndex]) * (1 - Math.exp(-8 * deltaTime));
    if (
      (lensMaterial.color.setRGB(
        gull.lensC[0] * lensBrightness,
        gull.lensC[1] * lensBrightness,
        gull.lensC[2] * lensBrightness,
      ),
      (gull.flare = Math.max(0, gull.flare - deltaTime * 1.5)),
      gull.muzzle.set(0, -0.12, 0.17).applyAxisAngle(gullUpAxisVector, gull.yaw).add(gull.pos),
      (gull.cool -= deltaTime),
      gull.atk === 'idle')
    ) {
      if (
        isEngaging &&
        gull.los &&
        gull.cool <= 0 &&
        player &&
        player.alive &&
        Math.abs(yawError) < 0.35 &&
        gull.pos.distanceTo(player.pos) < gullStats.fireRange &&
        director.requestToken(gull)
      ) {
        gull.atk = 'tele';
        gull.atkT = gullStats.telegraph;
        game.events.emit('enemy:telegraph', { enemy: gull, type: 'gull', time: gullStats.telegraph, pos: gull.pos });
      }
    } else if (gull.atk === 'tele') {
      gull.atkT -= deltaTime;
      gull.flare = Math.min(1, gull.flare + deltaTime * 4.5);
      if (isEngaging) {
        if (gull.atkT <= 0) {
          gull.atk = 'burst';
          gull.shots = gullStats.burst;
          gull.atkT = 0;
          gull.lead = 0.2 + random() * 0.65;
        }
      } else {
        gull.atk = 'idle';
        director.releaseToken(gull);
      }
    } else if (gull.atk === 'burst' && ((gull.atkT -= deltaTime), (gull.flare = 1), gull.atkT <= 0)) {
      if (((gull.atkT = gullStats.burstGap), gull.shots--, player)) {
        let targetDistance = gull.muzzle.distanceTo(player.pos),
          travelTime = targetDistance / gullStats.boltSpeed;
        gullAimTargetVector.set(
          player.pos.x + player.vel.x * travelTime * gull.lead,
          player.pos.y + 1.05,
          player.pos.z + player.vel.z * travelTime * gull.lead,
        );
        gullDirectionVector.copy(gullAimTargetVector).sub(gull.muzzle).normalize();
        let spreadAmount =
          (gullStats.spreadFar + (gullStats.spreadNear - gullStats.spreadFar) * gull.exposure) *
          (1 + director.playerSpeed * 0.45) *
          (isWounded ? 1.5 : 1);
        gullDirectionVector.x += (random() - 0.5) * 2 * spreadAmount;
        gullDirectionVector.y += (random() - 0.5) * 2 * spreadAmount;
        gullDirectionVector.z += (random() - 0.5) * 2 * spreadAmount;
        gullDirectionVector.normalize();
        director.fireBolt(gull.muzzle, gullDirectionVector, gull);
        game.fx.muzzleFlash(gull.muzzle, gullDirectionVector, { scale: 0.55 });
        game.events.emit('enemy:fire', { enemy: gull, pos: gull.muzzle, dir: gullDirectionVector, type: 'gull' });
        gull.vel.addScaledVector(gullDirectionVector, -0.35);
      }
      if (gull.shots <= 0) {
        gull.atk = 'idle';
        gull.cool = gullStats.cooldown[0] + random() * (gullStats.cooldown[1] - gullStats.cooldown[0]);
        director.releaseToken(gull);
      }
    }
    if (isWounded) {
      gull.smokeT -= deltaTime;
      if (gull.smokeT <= 0) {
        gull.smokeT = 0.16;
        game.fx.smoke(gull.pos, { size: 0.3, life: 1.1, color: 2500652, rise: 0.8 });
        if (random() < 0.15) {
          game.fx.sparks(gull.pos, gullDownAxisVector, 2);
        }
      }
    }
    if (gull.loop) {
      gull.loop.setPos(gull.pos);
      gull.loop.setPitch(0.85 + gull.thr * 0.2 + (isWounded ? Math.sin(gameTime * 13) * 0.05 : 0));
    }
  }
  return gull;
}
export var houndTuning = {
    hp: 140,
    shotDamage: 5,
    burst: 4,
    burstGap: 0.11,
    telegraph: 0.5,
    cooldown: [1.8, 3],
    runSpeed: 4.5,
    stalkSpeed: 2,
    patrolSpeed: 1.5,
    accel: 7,
    turnRate: 2.5,
    rangeMin: 8,
    rangeMax: 18,
    spreadFar: 0.12,
    spreadNear: 0.045,
    lungeRange: 3,
    lungeDamage: 15,
    lungeCooldown: 3.5,
    lungeSpeed: 9.5,
    replan: 0.6,
    smokeBelow: 0.4,
  },
  houndStats = houndTuning,
  houndDimensions = houndRigDimensions,
  houndSmokeVector = new THREE.Vector3(),
  houndSparkVector = new THREE.Vector3(),
  houndFireDirectionVector = new THREE.Vector3(),
  houndGunMuzzleVector = new THREE.Vector3(),
  houndTracerEndVector = new THREE.Vector3(),
  houndAimVector = new THREE.Vector3(),
  houndDownAxisVector = new THREE.Vector3(0, 1, 0),
  houndLegJointAngles = { abd: 0, hip: 0, knee: 0, reach: 0 },
  houndCalmLensColor = [8, 4, 0.7],
  houndAlertLensColor = [14, 1, 0.35],
  houndAngleDifference = (angleA, angleB) => {
    let wrappedDifference = (angleA - angleB) % (Math.PI * 2);
    return (
      wrappedDifference > Math.PI
        ? (wrappedDifference -= Math.PI * 2)
        : wrappedDifference < -Math.PI && (wrappedDifference += Math.PI * 2),
      wrappedDifference
    );
  },
  houndClampToRange = (value, minimum, maximum) => (value < minimum ? minimum : value > maximum ? maximum : value),
  houndFootPairOrder = [
    [0, 3],
    [1, 2],
  ];
function stepSpringTowards(spring, target, stiffness, damping, deltaTime) {
  return (
    (spring.v += ((target - spring.x) * stiffness - spring.v * damping) * deltaTime),
    (spring.x += spring.v * deltaTime),
    spring.x
  );
}
export function createHoundEnemy(director, houndRigDefinition, materials, poolIndex) {
  let game = director.G,
    random = director.rng,
    lensMaterial = materials.lensBase.clone(),
    rig = buildEnemySkinnedMesh(
      houndRigDefinition,
      { shell: materials.shell, metal: materials.metal, glow: materials.glow, lens: lensMaterial },
      { radius: 1.5, center: [0, 0.6, 0] },
    ),
    bones = rig.bones;
  rig.group.visible = false;
  let abdBones = [],
    thighBones = [],
    shinBones = [];
  for (let legIndex = 0; legIndex < 4; legIndex++) {
    abdBones.push(bones['abd' + houndDimensions.legs[legIndex]]);
    thighBones.push(bones['thigh' + houndDimensions.legs[legIndex]]);
    shinBones.push(bones['shin' + houndDimensions.legs[legIndex]]);
  }
  let labelMaterial = game.mats.label('H-' + String(poolIndex + 3).padStart(2, '0'), {
      color: 'black',
      font: 'stencil',
      distress: 0.3,
    }),
    labelWidth = 0.2,
    labelHeight = Math.min(0.085, labelWidth / (labelMaterial.aspect || 3)),
    firstLabelGeometry = new THREE.PlaneGeometry(labelWidth, labelHeight);
  firstLabelGeometry.rotateY(Math.PI / 2);
  firstLabelGeometry.translate(0.1675, 0.03, -0.085);
  let secondLabelGeometry = new THREE.PlaneGeometry(labelWidth, labelHeight);
  secondLabelGeometry.rotateY(-Math.PI / 2);
  secondLabelGeometry.translate(-0.1675, 0.03, -0.085);
  let mergedLabelGeometry = director.mergeSimple([firstLabelGeometry, secondLabelGeometry]),
    labelMesh = new THREE.Mesh(mergedLabelGeometry, labelMaterial.material);
  labelMesh.castShadow = false;
  labelMesh.receiveShadow = true;
  bones.body.add(labelMesh);
  let feet = [0, 1, 2, 3].map(() => ({
      p: new THREE.Vector3(),
      from: new THREE.Vector3(),
      to: new THREE.Vector3(),
      slide: new THREE.Vector3(),
    })),
    hound = {
      id: 0,
      type: 'hound',
      pos: rig.group.position,
      alive: false,
      hp: houndStats.hp,
      active: false,
      rig: rig,
      lens: lensMaterial,
      feet: feet,
      yaw: 0,
      speed: 0,
      yawRate: 0,
      home: new THREE.Vector3(),
      lastKnown: new THREE.Vector3(),
      goal: new THREE.Vector3(),
      firePos: new THREE.Vector3(),
      firePlayer: new THREE.Vector3(),
      sensor: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, 1),
      muzzle: new THREE.Vector3(),
      headPos: new THREE.Vector3(),
      push: new THREE.Vector3(),
      mode: 'patrol',
      los: false,
      seeT: 0,
      noSeeT: 0,
      senseT: 0,
      exposure: 0,
      modeT: 0,
      passive: false,
      hasToken: false,
      es: 'move',
      esT: 0,
      cool: 1,
      shots: 0,
      bursts: 0,
      lungeCd: 0,
      path: null,
      wp: 0,
      planT: 0,
      hasGoal: false,
      waitT: 0,
      moveT: 0,
      stuckT: 0,
      sw: -1,
      swT: 0,
      swDur: 0.2,
      lastPair: 1,
      idleT: 0,
      lift: 0.08,
      sY: { x: 0, v: 0 },
      sP: { x: 0, v: 0 },
      sR: { x: 0, v: 0 },
      sL: { x: 0, v: 0 },
      sA: { x: 0, v: 0 },
      sA2: { x: 0, v: 0 },
      crouch: 0,
      tyaw: 0,
      tpitch: 0,
      hyaw: 0,
      hpitch: 0,
      flare: 0,
      lensC: [houndCalmLensColor[0], houndCalmLensColor[1], houndCalmLensColor[2]],
      smokeT: 0,
      phase: 0,
      scan: 0,
      dieT: 0,
      vy: 0,
      dieRoll: 0,
      diePitch: 0,
      wreck: false,
      sink: 0,
      loop: null,
      prevSpeed: 0,
      maxSpeed: houndStats.patrolSpeed,
      damage(amount, hitPoint, impulse, part) {
        if (!hound.alive) return false;
        if (
          ((hound.hp -= amount),
          game.events.emit('enemy:hit', { enemy: hound, point: hitPoint, part: part || 'body' }),
          impulse)
        ) {
          let cosYaw = Math.cos(hound.yaw),
            sinYaw = Math.sin(hound.yaw),
            recoilScale = Math.min(1.6, amount / 28),
            forwardImpulse = impulse.x * sinYaw + impulse.z * cosYaw,
            lateralImpulse = impulse.x * cosYaw - impulse.z * sinYaw;
          hound.sL.v += lateralImpulse * 1.4 * recoilScale;
          hound.sR.v += -lateralImpulse * 3.2 * recoilScale;
          hound.sP.v += forwardImpulse * 2.4 * recoilScale * (part === 'weak' ? 1.6 : 1);
          hound.sY.v -= 0.5 * recoilScale;
        }
        return (director.provoke(hound), hound.hp <= 0 ? (killHound(impulse), true) : false);
      },
      _activate(spawnPosition, options = {}) {
        hound.active = true;
        hound.alive = true;
        hound.wreck = false;
        hound.hp = houndStats.hp;
        hound.passive = !!options.passive;
        hound.sink = 0;
        hound.pos.copy(spawnPosition);
        hound.pos.y = game.physics.groundHeight(spawnPosition.x, spawnPosition.z, spawnPosition.y + 1);
        hound.home.copy(hound.pos);
        hound.yaw = options.yaw ?? random() * 6.283;
        hound.speed = 0;
        hound.yawRate = 0;
        hound.push.set(0, 0, 0);
        hound.mode = options.state === 'alert' ? 'investigate' : 'patrol';
        hound.modeT = 10;
        hound.modeSeen = hound.mode;
        hound.lastKnown.copy(options.target || (game.player ? game.player.pos : spawnPosition));
        hound.los = false;
        hound.seeT = hound.noSeeT = 0;
        hound.exposure = 0;
        hound.senseT = random() * 0.2;
        hound.hasToken = false;
        hound.patrolR = options.patrolRadius ?? 7;
        hound.patrolLine = options.patrolLine || null;
        hound.patrolI = 0;
        hound.es = 'move';
        hound.cool = 0.6 + random();
        hound.lungeCd = 0.3;
        hound.path = null;
        hound.hasGoal = false;
        hound.waitT = random() * 1.5;
        hound.planT = 0;
        hound.sw = -1;
        hound.idleT = 0;
        hound.crouch = 0;
        hound.feelT = 0;
        hound.blocked = false;
        hound.flare = 0;
        hound.phase = random() * 6.283;
        hound.dieT = 0;
        hound.tyaw = hound.hyaw = 0;
        hound.tpitch = hound.hpitch = 0;
        for (let springState of [hound.sY, hound.sP, hound.sR, hound.sL, hound.sA, hound.sA2]) {
          springState.x = 0;
          springState.v = 0;
        }
        for (let footIndex = 0; footIndex < 4; footIndex++)
          placeFoot(feet[footIndex].p, footIndex, hound.pos.x, hound.pos.z, hound.yaw);
        if (
          (bones.neck.rotation.set(0, 0, 0),
          bones.gun.rotation.set(0, 0, 0),
          (rig.group.visible = true),
          updateHoundBodyPose(0.016),
          game.audio && game.audio.loop && !hound.loop)
        )
          try {
            hound.loop = game.audio.loop('hound_servo', { pos: hound.pos, gain: 0 });
          } catch {
            hound.loop = null;
          }
      },
      _deactivate() {
        if (
          ((hound.active = false),
          (hound.alive = false),
          (hound.wreck = false),
          (rig.group.visible = false),
          director.releaseToken(hound),
          hound.loop)
        ) {
          try {
            hound.loop.stop();
          } catch {}
          hound.loop = null;
        }
      },
      _raycast(rayOrigin, direction, maxDistance, hit) {
        let anyHit = false;
        if (raycastSphere(rayOrigin, direction, hound.headPos, 0.155, maxDistance, hit)) {
          hit.part = 'weak';
          hit.enemy = hound;
          anyHit = true;
        }
        let cosYaw = Math.cos(hound.yaw),
          sinYaw = Math.sin(hound.yaw),
          shoulderHeight = hound.pos.y + houndDimensions.stand + hound.sY.x - hound.crouch;
        return (
          houndSmokeVector.set(hound.pos.x - sinYaw * 0.45, shoulderHeight + 0.03, hound.pos.z - cosYaw * 0.45),
          houndSparkVector.set(hound.pos.x + sinYaw * 0.47, shoulderHeight + 0.03, hound.pos.z + cosYaw * 0.47),
          raycastCapsule(rayOrigin, direction, houndSmokeVector, houndSparkVector, 0.27, maxDistance, hit) &&
            ((hit.part = 'body'), (hit.enemy = hound), (anyHit = true)),
          (houndSmokeVector.y = houndSparkVector.y = hound.pos.y + (shoulderHeight - hound.pos.y) * 0.45),
          raycastCapsule(rayOrigin, direction, houndSmokeVector, houndSparkVector, 0.25, maxDistance, hit) &&
            ((hit.part = 'body'), (hit.enemy = hound), (anyHit = true)),
          anyHit
        );
      },
      _update(deltaTime) {
        if (hound.alive) {
          updateHound(deltaTime);
        } else {
          updateDeadHound(deltaTime);
        }
      },
    };
  function placeFoot(footPosition, legIndex, centerX, centerZ, bodyYaw) {
    let sideOffset = houndDimensions.side[legIndex] * houndDimensions.footX,
      foreAftOffset = houndDimensions.footZ[legIndex],
      cosYaw = Math.cos(bodyYaw),
      sinYaw = Math.sin(bodyYaw);
    return (
      footPosition.set(
        centerX + sideOffset * cosYaw + foreAftOffset * sinYaw,
        0,
        centerZ - sideOffset * sinYaw + foreAftOffset * cosYaw,
      ),
      footPosition
    );
  }
  function setHoundGoal(goalPosition, force) {
    (!force && hound.hasGoal && hound.goal.distanceToSquared(goalPosition) < 0.25) ||
      (hound.goal.copy(goalPosition), (hound.hasGoal = true), (hound.planT = 0), (hound.stuckT = 0));
  }
  function replanHoundPath() {
    hound.planT = houndStats.replan + random() * 0.15;
    let navPath = null;
    try {
      navPath = game.physics.nav.findPath(hound.pos, hound.goal);
    } catch {
      navPath = null;
    }
    hound.path = navPath && navPath.length ? navPath : null;
    hound.wp = 0;
    if (hound.path && hound.path.length > 1 && hound.path[0].distanceToSquared(hound.pos) < 0.36) {
      hound.wp = 1;
    }
  }
  function moveTowardGoal(deltaTime, speedCap) {
    if (!hound.hasGoal) return ((hound.maxSpeed = 0), true);
    hound.planT -= deltaTime;
    if (hound.planT <= 0) {
      replanHoundPath();
    }
    let currentWaypoint = hound.goal;
    if (hound.path) {
      for (
        ;
        hound.wp < hound.path.length - 1 &&
        Math.hypot(hound.path[hound.wp].x - hound.pos.x, hound.path[hound.wp].z - hound.pos.z) < 0.55;
      )
        hound.wp++;
      currentWaypoint = hound.path[Math.min(hound.wp, hound.path.length - 1)];
    }
    let goalDeltaX = hound.goal.x - hound.pos.x,
      goalDeltaZ = hound.goal.z - hound.pos.z,
      goalDistance = Math.hypot(goalDeltaX, goalDeltaZ);
    if (goalDistance < 0.45) return ((hound.hasGoal = false), (hound.maxSpeed = 0), true);
    let waypointDeltaX = currentWaypoint.x - hound.pos.x,
      waypointDeltaZ = currentWaypoint.z - hound.pos.z;
    hound.wantYaw = Math.atan2(waypointDeltaX, waypointDeltaZ);
    let headingError = Math.abs(houndAngleDifference(hound.wantYaw, hound.yaw));
    return (
      (hound.maxSpeed =
        headingError > 1.1 ? 0 : Math.min(speedCap * (1 - headingError * 0.5), 0.4 + goalDistance * 2.6)),
      false
    );
  }
  function chooseHoundFirePosition() {
    let player = game.player;
    if (!player) return;
    let bestScore = 1 / 0,
      playerAimPoint = player.eye || player.pos,
      scoreFireCandidate = (candidatePosition, candidateBias) => {
        let playerDistance = Math.hypot(candidatePosition.x - player.pos.x, candidatePosition.z - player.pos.z);
        if (
          playerDistance < houndStats.rangeMin ||
          playerDistance > houndStats.rangeMax ||
          (game.physics.nav.isWalkable && !game.physics.nav.isWalkable(candidatePosition.x, candidatePosition.z))
        )
          return;
        let candidateScore =
            Math.hypot(candidatePosition.x - hound.pos.x, candidatePosition.z - hound.pos.z) * 0.9 +
            candidateBias +
            random() * 3,
          playerDeltaX = candidatePosition.x - player.pos.x,
          playerDeltaZ = candidatePosition.z - player.pos.z;
        for (let otherHound of director.list) {
          if (otherHound === hound || !otherHound.alive || otherHound.type !== 'hound' || otherHound.mode !== 'engage')
            continue;
          let otherFirePosition = otherHound.es === 'move' ? otherHound.firePos : otherHound.pos,
            otherDeltaX = otherFirePosition.x - player.pos.x,
            otherDeltaZ = otherFirePosition.z - player.pos.z,
            laneAlignment =
              (playerDeltaX * otherDeltaX + playerDeltaZ * otherDeltaZ) /
              (Math.hypot(playerDeltaX, playerDeltaZ) * Math.hypot(otherDeltaX, otherDeltaZ) + 1e-4);
          if (laneAlignment > 0.86) {
            candidateScore += (14 * (laneAlignment - 0.86)) / 0.14;
          }
          if (Math.hypot(candidatePosition.x - otherFirePosition.x, candidatePosition.z - otherFirePosition.z) < 3) {
            candidateScore += 16;
          }
        }
        candidateScore >= bestScore ||
          (houndAimVector.set(candidatePosition.x, candidatePosition.y + 0.95, candidatePosition.z),
          game.physics.lineOfSight(houndAimVector, playerAimPoint) || (candidateScore += 22),
          candidateScore < bestScore &&
            ((bestScore = candidateScore),
            hound.firePos.set(candidatePosition.x, candidatePosition.y, candidatePosition.z)));
      },
      coverPoints = game.level && game.level.coverPoints;
    if (coverPoints)
      for (let coverIndex = 0; coverIndex < coverPoints.length; coverIndex++)
        scoreFireCandidate(coverPoints[coverIndex], -2);
    for (let randomProbeIndex = 0; randomProbeIndex < 7; randomProbeIndex++) {
      let randomPoint = game.physics.nav.randomPoint(player.pos, houndStats.rangeMax);
      if (randomPoint) {
        scoreFireCandidate(randomPoint, 0);
      }
    }
    let bearingToPlayer = Math.atan2(hound.pos.z - player.pos.z, hound.pos.x - player.pos.x);
    for (let muzzleProbeIndex = 0; muzzleProbeIndex < 5; muzzleProbeIndex++) {
      let probeAngle = bearingToPlayer + (random() - 0.5) * 2.6,
        probeDistance = houndStats.rangeMin + 1 + random() * (houndStats.rangeMax - houndStats.rangeMin - 2);
      houndGunMuzzleVector.set(
        player.pos.x + Math.cos(probeAngle) * probeDistance,
        player.pos.y,
        player.pos.z + Math.sin(probeAngle) * probeDistance,
      );
      houndGunMuzzleVector.y = game.physics.groundHeight(
        houndGunMuzzleVector.x,
        houndGunMuzzleVector.z,
        player.pos.y + 1,
      );
      scoreFireCandidate(houndGunMuzzleVector, 1);
    }
    if (bestScore === 1 / 0) {
      hound.firePos.copy(hound.pos);
    }
    hound.firePlayer.copy(player.pos);
    setHoundGoal(hound.firePos, true);
    hound.es = 'move';
    hound.esT = 0;
    hound.moveT = 0;
    hound.bursts = 0;
  }
  function updateHound(deltaTime) {
    let player = game.player,
      // No effect today: the game clock is read into a local in updateHound but never used again there
      // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
      unusedGameTime = director.t;
    hound.fwd.set(Math.sin(hound.yaw), 0, Math.cos(hound.yaw));
    hound.sensor.copy(hound.headPos);
    director.think(hound, deltaTime, 0.55);
    if (hound.mode !== hound.modeSeen) {
      hound.modeSeen = hound.mode;
      hound.hasGoal = false;
      hound.path = null;
      hound.waitT = 0;
      if (hound.mode === 'engage') {
        chooseHoundFirePosition();
      } else if (hound.es === 'tele' || hound.es === 'burst') {
        director.releaseToken(hound);
        hound.es = 'move';
      }
    }
    hound.wantYaw = hound.yaw;
    hound.maxSpeed = 0;
    hound.cool -= deltaTime;
    hound.lungeCd -= deltaTime;
    let engageAimPoint = null,
      lookAtPoint = null,
      crouchTarget = 0,
      isLunging = false,
      playerDistance = player ? Math.hypot(player.pos.x - hound.pos.x, player.pos.z - hound.pos.z) : 1e9;
    if (hound.mode === 'patrol') {
      if (hound.hasGoal) {
        if (moveTowardGoal(deltaTime, houndStats.patrolSpeed)) {
          hound.waitT = 1.5 + random() * 3;
        }
      } else if (((hound.waitT -= deltaTime), hound.waitT <= 0))
        if (hound.patrolLine) {
          hound.patrolI = (hound.patrolI + 1) % hound.patrolLine.length;
          setHoundGoal(hound.patrolLine[hound.patrolI], true);
        } else {
          let randomPatrolPoint = game.physics.nav.randomPoint(hound.home, hound.patrolR);
          if (randomPatrolPoint) {
            setHoundGoal(randomPatrolPoint, true);
          } else {
            hound.waitT = 1;
          }
        }
    } else if (hound.mode === 'investigate' || hound.mode === 'search') {
      lookAtPoint = hound.lastKnown;
      let lastKnownDistance = Math.hypot(hound.lastKnown.x - hound.pos.x, hound.lastKnown.z - hound.pos.z);
      if (lastKnownDistance > 2.2) {
        setHoundGoal(hound.lastKnown);
        moveTowardGoal(deltaTime, lastKnownDistance < 8 ? houndStats.stalkSpeed : houndStats.runSpeed);
      } else {
        hound.hasGoal = false;
        hound.scan += deltaTime;
        hound.wantYaw = hound.yaw + Math.sin(hound.scan * 0.8) * 0.9;
        lookAtPoint = null;
      }
    } else if (player) {
      engageAimPoint = player.pos;
      lookAtPoint = player.pos;
      let playerBearing = Math.atan2(player.pos.x - hound.pos.x, player.pos.z - hound.pos.z);
      switch (
        ((hound.es === 'move' || hound.es === 'aim' || hound.es === 'cool') &&
          playerDistance < houndStats.lungeRange &&
          hound.lungeCd <= 0 &&
          player.alive &&
          ((hound.es = 'wind'),
          (hound.esT = 0.28),
          director.releaseToken(hound),
          game.events.emit('enemy:telegraph', {
            enemy: hound,
            type: 'hound',
            time: 0.28,
            pos: hound.pos,
            melee: true,
          })),
        hound.es)
      ) {
        case 'move': {
          hound.moveT += deltaTime;
          let moveResult = moveTowardGoal(deltaTime, houndStats.runSpeed),
            playerInRange = playerDistance > houndStats.rangeMin - 1 && playerDistance < houndStats.rangeMax + 2;
          if (
            moveResult ||
            (hound.moveT > 1.4 && hound.los && playerInRange && random() < deltaTime * 0.7) ||
            hound.moveT > 7
          ) {
            hound.es = 'aim';
            hound.esT = 0;
            hound.hasGoal = false;
          } else if (player.pos.distanceToSquared(hound.firePlayer) > 49) {
            chooseHoundFirePosition();
          }
          break;
        }
        case 'aim':
        case 'cool': {
          hound.wantYaw = playerBearing;
          hound.esT += deltaTime;
          if (hound.los) {
            if (playerDistance < houndStats.rangeMin - 3 && hound.esT > 0.8) {
              chooseHoundFirePosition();
            } else if (
              hound.cool <= 0 &&
              player.alive &&
              Math.abs(houndAngleDifference(playerBearing - hound.yaw, hound.tyaw)) < 0.14 &&
              director.requestToken(hound)
            ) {
              hound.es = 'tele';
              hound.esT = houndStats.telegraph;
              game.events.emit('enemy:telegraph', {
                enemy: hound,
                type: 'hound',
                time: houndStats.telegraph,
                pos: hound.pos,
              });
            }
          } else if (hound.noSeeT > 1.1 || hound.esT > 3) {
            chooseHoundFirePosition();
          }
          break;
        }
        case 'tele': {
          hound.wantYaw = playerBearing;
          hound.esT -= deltaTime;
          hound.flare = Math.min(1, hound.flare + deltaTime * 5);
          crouchTarget = 0.05;
          if (hound.esT <= 0) {
            hound.es = 'burst';
            hound.shots = houndStats.burst;
            hound.esT = 0;
          }
          break;
        }
        case 'burst': {
          hound.wantYaw = playerBearing;
          hound.esT -= deltaTime;
          hound.flare = 1;
          crouchTarget = 0.05;
          if (hound.esT <= 0) {
            hound.esT = houndStats.burstGap;
            hound.shots--;
            fireHoundGun(player);
          }
          if (hound.shots <= 0) {
            director.releaseToken(hound);
            hound.cool = houndStats.cooldown[0] + random() * (houndStats.cooldown[1] - houndStats.cooldown[0]);
            hound.bursts++;
            if (hound.bursts >= 1 + (random() < 0.4 ? 1 : 0)) {
              chooseHoundFirePosition();
            } else {
              hound.es = 'cool';
              hound.esT = 0;
            }
          }
          break;
        }
        case 'wind': {
          hound.wantYaw = playerBearing;
          hound.esT -= deltaTime;
          crouchTarget = 0.16;
          hound.sP.v += 3 * deltaTime;
          if (hound.esT <= 0) {
            hound.es = 'lunge';
            hound.esT = 0.36;
            hound.speed = houndStats.lungeSpeed;
            hound.yaw = playerBearing;
          }
          break;
        }
        case 'lunge': {
          isLunging = true;
          hound.esT -= deltaTime;
          hound.wantYaw = playerBearing;
          hound.maxSpeed = houndStats.lungeSpeed;
          hound.speed = houndStats.lungeSpeed;
          if (playerDistance < 1.35 && player.alive) {
            player.damage(houndStats.lungeDamage, hound.pos);
            game.events.emit('enemy:melee', { enemy: hound, pos: hound.pos });
            hound.esT = 0;
            hound.sP.v -= 4;
          }
          if (hound.esT <= 0) {
            hound.es = 'recover';
            hound.esT = 0.55;
            hound.lungeCd = houndStats.lungeCooldown;
            hound.speed *= 0.3;
          }
          break;
        }
        case 'recover': {
          hound.esT -= deltaTime;
          hound.wantYaw = playerBearing;
          if (hound.esT <= 0) {
            chooseHoundFirePosition();
          }
          break;
        }
      }
    }
    let yawError = houndAngleDifference(hound.wantYaw, hound.yaw),
      desiredYawRate = houndClampToRange(yawError * 6, -houndStats.turnRate, houndStats.turnRate) * (isLunging ? 2 : 1);
    hound.yawRate += (desiredYawRate - hound.yawRate) * (1 - Math.exp(-10 * deltaTime));
    hound.yaw += hound.yawRate * deltaTime;
    let acceleration = hound.maxSpeed > hound.speed ? houndStats.accel : -houndStats.accel * 1.4;
    hound.prevSpeed = hound.speed;
    hound.speed = isLunging
      ? hound.speed
      : houndClampToRange(hound.speed + acceleration * deltaTime, 0, Math.max(hound.maxSpeed, 0));
    if (!isLunging && acceleration < 0 && hound.speed < hound.maxSpeed) {
      hound.speed = hound.maxSpeed;
    }
    let sinYaw = Math.sin(hound.yaw),
      cosYaw = Math.cos(hound.yaw);
    for (let otherHound of director.list) {
      if (otherHound === hound || otherHound.type !== 'hound' || !otherHound.active) continue;
      let separationDeltaX = hound.pos.x - otherHound.pos.x,
        separationDeltaZ = hound.pos.z - otherHound.pos.z,
        separationDistance = Math.hypot(separationDeltaX, separationDeltaZ);
      if (separationDistance < 1.7 && separationDistance > 0.001) {
        let separationScale = ((1.7 - separationDistance) * 2.2) / separationDistance;
        hound.push.x += separationDeltaX * separationScale * deltaTime * 6;
        hound.push.z += separationDeltaZ * separationScale * deltaTime * 6;
      }
    }
    if (player && !isLunging && playerDistance < 1.25 && playerDistance > 0.001) {
      let playerPushScale = ((1.25 - playerDistance) * 3) / playerDistance;
      hound.push.x += (hound.pos.x - player.pos.x) * playerPushScale * deltaTime * 6;
      hound.push.z += (hound.pos.z - player.pos.z) * playerPushScale * deltaTime * 6;
    }
    hound.push.multiplyScalar(Math.exp(-5 * deltaTime));
    let nextPosX = hound.pos.x + (sinYaw * hound.speed + hound.push.x) * deltaTime,
      nextPosZ = hound.pos.z + (cosYaw * hound.speed + hound.push.z) * deltaTime,
      navigation = game.physics.nav;
    if (((hound.feelT -= deltaTime), hound.feelT <= 0 && hound.speed > 0.3)) {
      hound.feelT = 0.12;
      houndGunMuzzleVector.set(hound.pos.x, hound.pos.y + 0.55, hound.pos.z);
      houndFireDirectionVector.set(sinYaw, 0, cosYaw);
      let forwardProbeHit = game.physics.raycast(
        houndGunMuzzleVector,
        houndFireDirectionVector,
        0.75 + hound.speed * 0.12,
      );
      hound.blocked = !!forwardProbeHit;
    } else {
      if (hound.speed <= 0.3) {
        hound.blocked = false;
      }
    }
    if (
      (navigation.isWalkable && !navigation.isWalkable(nextPosX, nextPosZ)) ||
      (hound.blocked && !isLunging) ||
      (hound.blocked && isLunging && hound.esT < 0.3)
    ) {
      if (hound.blocked) {
        nextPosX = hound.pos.x + hound.push.x * deltaTime;
        nextPosZ = hound.pos.z + hound.push.z * deltaTime;
        hound.yawRate += (hound.phase > 3.14 ? 1 : -1) * 4 * deltaTime;
      } else if (navigation.isWalkable(nextPosX, hound.pos.z)) {
        nextPosZ = hound.pos.z;
      } else if (navigation.isWalkable(hound.pos.x, nextPosZ)) {
        nextPosX = hound.pos.x;
      } else {
        nextPosX = hound.pos.x;
        nextPosZ = hound.pos.z;
      }
      hound.speed *= 0.6;
      hound.stuckT += deltaTime;
      if (hound.stuckT > 0.5) {
        hound.stuckT = 0;
        hound.planT = 0;
        if (hound.mode === 'engage' && hound.es === 'move') {
          chooseHoundFirePosition();
        } else if (hound.mode === 'patrol') {
          hound.hasGoal = false;
        }
      }
    }
    hound.pos.x = nextPosX;
    hound.pos.z = nextPosZ;
    hound.pos.y +=
      (game.physics.groundHeight(nextPosX, nextPosZ, hound.pos.y + 0.6) - hound.pos.y) *
      (1 - Math.exp(-12 * deltaTime));
    updateHoundFootwork(deltaTime);
    hound.crouch += (crouchTarget - hound.crouch) * (1 - Math.exp(-12 * deltaTime));
    let aimCosYaw = Math.cos(hound.yaw),
      aimSinYaw = Math.sin(hound.yaw),
      turretYawTarget = 0,
      turretPitchTarget = 0,
      headYawTarget = 0,
      headPitchTarget = 0.05,
      shoulderHeight = hound.pos.y + houndDimensions.stand + hound.sY.x - hound.crouch;
    if (engageAimPoint) {
      let targetDeltaX = engageAimPoint.x - hound.pos.x,
        targetDeltaZ = engageAimPoint.z - hound.pos.z,
        targetHeightDifference = engageAimPoint.y + 1 - (shoulderHeight + 0.25);
      turretYawTarget = Math.atan2(
        targetDeltaX * aimCosYaw - targetDeltaZ * aimSinYaw,
        targetDeltaX * aimSinYaw + targetDeltaZ * aimCosYaw,
      );
      turretPitchTarget = houndClampToRange(
        Math.atan2(-targetHeightDifference, Math.hypot(targetDeltaX, targetDeltaZ)),
        -0.9,
        0.35,
      );
    } else {
      hound.scan += deltaTime * 0.5;
      turretYawTarget = Math.sin(hound.scan * 0.9 + hound.phase) * 1.1;
    }
    if (lookAtPoint) {
      let lookDeltaX = lookAtPoint.x - hound.pos.x,
        lookDeltaZ = lookAtPoint.z - hound.pos.z,
        lookHeightDifference = lookAtPoint.y + 1.2 - (shoulderHeight + 0.2);
      headYawTarget = houndClampToRange(
        Math.atan2(lookDeltaX * aimCosYaw - lookDeltaZ * aimSinYaw, lookDeltaX * aimSinYaw + lookDeltaZ * aimCosYaw),
        -1.2,
        1.2,
      );
      headPitchTarget = houndClampToRange(
        Math.atan2(-lookHeightDifference, Math.hypot(lookDeltaX, lookDeltaZ)),
        -0.6,
        0.5,
      );
    } else
      headYawTarget =
        Math.sin(director.t * 0.7 + hound.phase) * 0.5 + houndClampToRange(hound.yawRate * 0.25, -0.6, 0.6);
    let turretStepLimit = houndClampToRange(4.5 * deltaTime, 0, 1);
    hound.tyaw += houndClampToRange(
      houndAngleDifference(turretYawTarget, hound.tyaw),
      -turretStepLimit,
      turretStepLimit,
    );
    hound.tpitch += (turretPitchTarget - hound.tpitch) * (1 - Math.exp(-10 * deltaTime));
    let headSmoothing = 1 - Math.exp(-7 * deltaTime);
    hound.hyaw += (headYawTarget - hound.hyaw) * headSmoothing;
    hound.hpitch += (headPitchTarget - hound.hpitch) * headSmoothing;
    updateHoundBodyPose(deltaTime);
    let beaconPhase = (director.t * (hound.mode === 'patrol' ? 0.8 : 2.2) + hound.phase) % 1;
    bones.beacon.scale.setScalar(beaconPhase < 0.12 || (beaconPhase > 0.22 && beaconPhase < 0.3) ? 1 : 1e-4);
    let lensColor = hound.mode === 'engage' ? houndAlertLensColor : houndCalmLensColor,
      lensBrightness = 1 + hound.flare * 3.5;
    for (let lensIndex = 0; lensIndex < 3; lensIndex++)
      hound.lensC[lensIndex] += (lensColor[lensIndex] - hound.lensC[lensIndex]) * (1 - Math.exp(-8 * deltaTime));
    lensMaterial.color.setRGB(
      hound.lensC[0] * lensBrightness,
      hound.lensC[1] * lensBrightness,
      hound.lensC[2] * lensBrightness,
    );
    hound.flare = Math.max(0, hound.flare - deltaTime * 2);
    if (hound.hp < houndStats.hp * houndStats.smokeBelow) {
      hound.smokeT -= deltaTime;
      if (hound.smokeT <= 0) {
        hound.smokeT = 0.2;
        houndSmokeVector.set(hound.pos.x - sinYaw * 0.3, shoulderHeight + 0.2, hound.pos.z - cosYaw * 0.3);
        game.fx.smoke(houndSmokeVector, { size: 0.35, life: 1.3, color: 2303272, rise: 0.9 });
        if (random() < 0.2) {
          game.fx.sparks(houndSmokeVector, houndDownAxisVector, 3);
        }
      }
    }
    if (hound.loop) {
      hound.loop.setPos(hound.pos);
      hound.loop.setGain(houndClampToRange(0.12 + hound.speed * 0.12 + Math.abs(hound.yawRate) * 0.1, 0, 0.8));
      hound.loop.setPitch(0.8 + hound.speed * 0.08);
    }
  }
  function fireHoundGun(player) {
    // No effect today: the cos/sin of the hound's aimed yaw are computed in fireHoundGun but never read;
    // the shot direction comes from the muzzle-to-target vector below (kept by
    // DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    let unusedAimCosYaw = Math.cos(hound.yaw + hound.tyaw),
      unusedAimSinYaw = Math.sin(hound.yaw + hound.tyaw);
    houndGunMuzzleVector.setFromMatrixPosition(bones.gun.matrixWorld);
    if (houndGunMuzzleVector.lengthSq() < 1e-6 || Math.abs(houndGunMuzzleVector.x - hound.pos.x) > 2) {
      houndGunMuzzleVector.set(hound.pos.x, hound.pos.y + houndDimensions.stand + 0.25, hound.pos.z);
    }
    houndAimVector.set(player.pos.x, player.pos.y + 1, player.pos.z);
    houndFireDirectionVector.copy(houndAimVector).sub(houndGunMuzzleVector).normalize();
    hound.muzzle.copy(houndGunMuzzleVector).addScaledVector(houndFireDirectionVector, 0.43);
    let spreadAmount =
      (houndStats.spreadFar + (houndStats.spreadNear - houndStats.spreadFar) * hound.exposure) *
      (1 + director.playerSpeed * 0.3);
    houndFireDirectionVector.x += (random() - 0.5) * 2 * spreadAmount;
    houndFireDirectionVector.y += (random() - 0.5) * 2 * spreadAmount;
    houndFireDirectionVector.z += (random() - 0.5) * 2 * spreadAmount;
    houndFireDirectionVector.normalize();
    let worldHit = game.physics.raycast(hound.muzzle, houndFireDirectionVector, 200),
      shotDistance = game.combat.enemyShot(hound.muzzle, houndFireDirectionVector, {
        damage: houndStats.shotDamage,
        range: 200,
      })
        ? hound.muzzle.distanceTo(houndAimVector)
        : worldHit
          ? worldHit.dist
          : 90;
    houndTracerEndVector.copy(hound.muzzle).addScaledVector(houndFireDirectionVector, shotDistance);
    game.fx.tracer(hound.muzzle, houndTracerEndVector, { color: 16760944, speed: 260, width: 0.035 });
    game.fx.muzzleFlash(hound.muzzle, houndFireDirectionVector, { scale: 0.9 });
    if (game.render && game.render.lightPool) {
      game.render.lightPool.flash(hound.muzzle, 16756832, 22, 7, 0.05);
    }
    game.events.emit('enemy:fire', { enemy: hound, pos: hound.muzzle, dir: houndFireDirectionVector, type: 'hound' });
    hound.sP.v += 1.1;
    hound.sY.v -= 0.25;
  }
  function updateHoundFootwork(deltaTime) {
    let motionX = Math.sin(hound.yaw) * hound.speed + hound.push.x,
      motionZ = Math.cos(hound.yaw) * hound.speed + hound.push.z,
      isInMotion = hound.speed > 0.15 || Math.abs(hound.yawRate) > 0.25;
    if (hound.sw < 0) {
      hound.idleT = isInMotion ? 0 : hound.idleT + deltaTime;
      let gaitSpeed = hound.speed + Math.abs(hound.yawRate) * 0.5,
        strideOffset = houndClampToRange(0.27 - gaitSpeed * 0.026, 0.14, 0.27),
        bestPairIndex = -1,
        bestStride = 0;
      for (let pairIndex = 0; pairIndex < 2; pairIndex++) {
        let pairStride = 0;
        for (let footIndex of houndFootPairOrder[pairIndex]) {
          placeFoot(
            houndSmokeVector,
            footIndex,
            hound.pos.x + motionX * strideOffset,
            hound.pos.z + motionZ * strideOffset,
            hound.yaw + hound.yawRate * strideOffset,
          );
          let footReach = Math.hypot(
            houndSmokeVector.x - feet[footIndex].p.x,
            houndSmokeVector.z - feet[footIndex].p.z,
          );
          if (footReach > pairStride) {
            pairStride = footReach;
          }
        }
        if (pairIndex !== hound.lastPair) {
          pairStride *= 1.25;
        }
        if (pairStride > bestStride) {
          bestStride = pairStride;
          bestPairIndex = pairIndex;
        }
      }
      let stepThreshold = isInMotion ? 0.09 : hound.idleT > 0.25 ? 0.035 : 1e9;
      if (bestPairIndex >= 0 && bestStride > stepThreshold) {
        hound.sw = bestPairIndex;
        hound.swT = 0;
        hound.swDur = strideOffset;
        hound.lift = 0.065 + Math.min(0.09, gaitSpeed * 0.02);
        for (let strideFootIndex of houndFootPairOrder[bestPairIndex]) {
          let foot = feet[strideFootIndex];
          foot.from.copy(foot.p);
          placeFoot(
            foot.to,
            strideFootIndex,
            hound.pos.x + motionX * strideOffset * 1.5,
            hound.pos.z + motionZ * strideOffset * 1.5,
            hound.yaw + hound.yawRate * strideOffset * 1.5,
          );
          foot.to.y = game.physics.groundHeight(foot.to.x, foot.to.z, hound.pos.y + 0.6);
        }
      }
    } else {
      hound.swT += deltaTime / hound.swDur;
      let swingProgress = hound.swT >= 1 ? 1 : hound.swT,
        smoothedProgress = swingProgress * swingProgress * (3 - 2 * swingProgress);
      for (let swingFootIndex of houndFootPairOrder[hound.sw]) {
        let foot = feet[swingFootIndex];
        foot.p.lerpVectors(foot.from, foot.to, smoothedProgress);
        foot.p.y += Math.sin(Math.PI * swingProgress) * hound.lift;
      }
      if (hound.swT >= 1) {
        let steppingFoot = feet[houndFootPairOrder[hound.sw][0]];
        game.events.emit('enemy:step', { pos: steppingFoot.p, type: 'hound', enemy: hound, speed: hound.speed });
        hound.sY.v -= 0.12 + hound.speed * 0.03;
        hound.lastPair = hound.sw;
        hound.sw = -1;
      }
    }
  }
  function updateHoundBodyPose(deltaTime) {
    let cosYaw = Math.cos(hound.yaw),
      sinYaw = Math.sin(hound.yaw),
      frontFootHeight = (feet[0].p.y + feet[1].p.y) * 0.5,
      rearFootHeight = (feet[2].p.y + feet[3].p.y) * 0.5,
      leftFootHeight = (feet[0].p.y + feet[2].p.y) * 0.5,
      rightFootHeight = (feet[1].p.y + feet[3].p.y) * 0.5,
      footHeightAboveBody = (frontFootHeight + rearFootHeight) * 0.5 - hound.pos.y,
      longitudinalAcceleration = deltaTime > 0 ? (hound.speed - hound.prevSpeed) / deltaTime : 0,
      pitchTarget =
        Math.atan2(rearFootHeight - frontFootHeight, 0.8) * 0.6 +
        houndClampToRange(longitudinalAcceleration * 0.006, -0.07, 0.07),
      rollTarget =
        Math.atan2(leftFootHeight - rightFootHeight, 0.55) * 0.6 +
        houndClampToRange(hound.yawRate * hound.speed * 0.02, -0.12, 0.12),
      heightTarget = footHeightAboveBody * 0.45 - Math.min(0.05, hound.speed * 0.011);
    hound.alive || ((pitchTarget = hound.diePitch), (rollTarget = hound.dieRoll), (heightTarget = 0));
    if (hound.alive) {
      stepSpringTowards(hound.sY, heightTarget, 160, 17, deltaTime);
      stepSpringTowards(hound.sP, pitchTarget, 130, 15, deltaTime);
      stepSpringTowards(hound.sR, rollTarget, 130, 15, deltaTime);
      stepSpringTowards(hound.sL, 0, 110, 13, deltaTime);
    }
    let breathingSway = hound.alive ? Math.sin(director.t * 1.7 + hound.phase) * 0.004 : 0,
      bodyOffsetX = hound.sL.x,
      bodyOffsetY = houndDimensions.stand + hound.sY.x - hound.crouch + breathingSway,
      bodyPitch = hound.sP.x,
      bodyRoll = hound.sR.x;
    rig.group.rotation.y = hound.yaw;
    bones.body.position.set(bodyOffsetX, bodyOffsetY, 0);
    bones.body.rotation.set(bodyPitch, 0, bodyRoll);
    bones.turret.rotation.y = hound.tyaw;
    bones.gun.rotation.x = hound.tpitch - bodyPitch * 0.5;
    bones.head.rotation.set(hound.hpitch, hound.hyaw, 0);
    stepSpringTowards(
      hound.sA,
      houndClampToRange(-longitudinalAcceleration * 0.03 - bodyPitch, -0.6, 0.6),
      60,
      5,
      deltaTime,
    );
    stepSpringTowards(hound.sA2, houndClampToRange(hound.yawRate * 0.12 - bodyRoll, -0.6, 0.6), 60, 5, deltaTime);
    bones.antenna.rotation.set(hound.sA.x, 0, hound.sA2.x);
    let cosPitch = Math.cos(bodyPitch),
      sinPitch = Math.sin(bodyPitch),
      cosRoll = Math.cos(bodyRoll),
      sinRoll = Math.sin(bodyRoll);
    for (let legIndex = 0; legIndex < 4; legIndex++) {
      let footPosition = feet[legIndex].p,
        footDeltaX = footPosition.x - hound.pos.x,
        footRelativeHeight = footPosition.y + houndDimensions.footR * 0.6 - hound.pos.y,
        footDeltaZ = footPosition.z - hound.pos.z,
        lateralFootOffset = footDeltaX * cosYaw - footDeltaZ * sinYaw - bodyOffsetX,
        verticalFootOffset = footRelativeHeight - bodyOffsetY,
        forwardFootOffset = footDeltaX * sinYaw + footDeltaZ * cosYaw,
        pitchedFootOffset = verticalFootOffset * cosPitch + forwardFootOffset * sinPitch,
        rolledFootOffset = -verticalFootOffset * sinPitch + forwardFootOffset * cosPitch,
        hipTargetX = lateralFootOffset * cosRoll + pitchedFootOffset * sinRoll,
        hipTargetY = -lateralFootOffset * sinRoll + pitchedFootOffset * cosRoll;
      solveLegJointAngles(
        houndLegJointAngles,
        hipTargetX - houndDimensions.side[legIndex] * houndDimensions.hipX,
        hipTargetY - houndDimensions.hipY,
        rolledFootOffset - houndDimensions.fore[legIndex] * houndDimensions.hipZ,
        houndDimensions.side[legIndex],
        houndDimensions.l0,
        houndDimensions.L1,
        houndDimensions.L2 - houndDimensions.footR * 0.6,
      );
      abdBones[legIndex].rotation.z = houndLegJointAngles.abd;
      thighBones[legIndex].rotation.x = houndLegJointAngles.hip;
      shinBones[legIndex].rotation.x = houndLegJointAngles.knee;
    }
    rig.group.updateMatrixWorld(true);
    hound.headPos.setFromMatrixPosition(bones.head.matrixWorld);
  }
  function killHound(
    // No effect today: the impulse direction damage() passes to killHound is never read; the gull's
    // killGull uses its own, and the hound's death springs are fixed (kept by
    // DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    unusedImpulse,
  ) {
    hound.alive = false;
    director.releaseToken(hound);
    hound.dieT = 0;
    hound.vy = 0;
    hound.es = 'move';
    bones.beacon.scale.setScalar(1e-4);
    hound.dieRoll = (random() < 0.5 ? -1 : 1) * (0.25 + random() * 0.3);
    hound.diePitch = (random() - 0.5) * 0.25;
    hound.sR.v += hound.dieRoll * 3;
    hound.sP.v += (random() - 0.5) * 2;
    for (let footIndex = 0; footIndex < 4; footIndex++) {
      let foot = feet[footIndex];
      if (hound.sw >= 0) {
        foot.p.y = hound.pos.y;
      }
      let bodyYaw = hound.yaw,
        lateralSlide = houndDimensions.side[footIndex] * (0.16 + random() * 0.2),
        forwardSlide = houndDimensions.fore[footIndex] * (0.05 + random() * 0.22) + (random() - 0.5) * 0.1;
      foot.slide.set(
        lateralSlide * Math.cos(bodyYaw) + forwardSlide * Math.sin(bodyYaw),
        0,
        -lateralSlide * Math.sin(bodyYaw) + forwardSlide * Math.cos(bodyYaw),
      );
    }
    hound.sw = -1;
    hound.speed *= 0.3;
    houndSmokeVector.copy(hound.headPos);
    game.fx.sparks(houndSmokeVector, houndDownAxisVector, 16);
    game.fx.debris(houndSmokeVector, { count: 4 });
    game.events.emit('enemy:killed', { enemy: hound, pos: hound.pos, type: 'hound' });
    director.addWreck(hound);
  }
  function updateDeadHound(deltaTime) {
    if (hound.sink > 0) {
      hound.sink += deltaTime;
      hound.pos.y -= 0.22 * deltaTime;
      if (hound.sink > 3.2) {
        director.retire(hound);
      }
      return;
    }
    hound.dieT += deltaTime;
    let timeSinceDeath = hound.dieT;
    if (timeSinceDeath < 2.2) {
      let collapseHeight = 0.215 - houndDimensions.stand;
      hound.vy -= 9.8 * deltaTime * (timeSinceDeath < 0.12 ? 0.3 : 1);
      hound.sY.x += hound.vy * deltaTime;
      if (hound.sY.x < collapseHeight) {
        hound.sY.x = collapseHeight;
        if (hound.vy < -1.2) {
          game.events.emit('enemy:step', { pos: hound.pos, type: 'hound', enemy: hound, speed: 5, crash: true });
          game.fx.dust(hound.pos, houndDownAxisVector);
        }
        hound.vy = -hound.vy * 0.22;
      }
      stepSpringTowards(hound.sP, hound.diePitch, 60, 9, deltaTime);
      stepSpringTowards(hound.sR, hound.dieRoll, 60, 9, deltaTime);
      stepSpringTowards(hound.sL, 0, 40, 8, deltaTime);
      let slideDamping = Math.exp(-3.2 * deltaTime);
      for (let footIndex = 0; footIndex < 4; footIndex++) {
        let foot = feet[footIndex];
        foot.p.x += foot.slide.x * (1 - slideDamping);
        foot.p.z += foot.slide.z * (1 - slideDamping);
        foot.slide.multiplyScalar(slideDamping);
      }
      hound.pos.x += Math.sin(hound.yaw) * hound.speed * deltaTime;
      hound.pos.z += Math.cos(hound.yaw) * hound.speed * deltaTime;
      hound.speed *= Math.exp(-5 * deltaTime);
      hound.hpitch += (0.55 - hound.hpitch) * (1 - Math.exp(-5 * deltaTime));
      hound.hyaw += (hound.dieRoll - hound.hyaw) * (1 - Math.exp(-3 * deltaTime));
      hound.tpitch += (0.3 - hound.tpitch) * (1 - Math.exp(-4 * deltaTime));
      let lensFlicker =
        timeSinceDeath < 1.2 ? (Math.sin(timeSinceDeath * 60) > 0.2 ? 1 - timeSinceDeath / 1.2 : 0.05) : 0.02;
      lensMaterial.color.setRGB(6 * lensFlicker + 0.05, 0.6 * lensFlicker + 0.01, 0.2 * lensFlicker);
      updateHoundBodyPose(deltaTime);
    }
    if (timeSinceDeath < 6.5) {
      hound.smokeT -= deltaTime;
      if (hound.smokeT <= 0) {
        hound.smokeT = timeSinceDeath < 2 ? 0.09 : 0.2;
        houndSmokeVector.set(
          hound.pos.x + (random() - 0.5) * 0.4,
          hound.pos.y + 0.42,
          hound.pos.z + (random() - 0.5) * 0.4,
        );
        game.fx.smoke(houndSmokeVector, { size: 0.5 + random() * 0.3, life: 1.8, color: 1513499, rise: 1.1 });
        if (timeSinceDeath < 4 && random() < 0.55) {
          houndSparkVector.set(random() - 0.5, 1, random() - 0.5).normalize();
          game.fx.sparks(houndSmokeVector, houndSparkVector, timeSinceDeath < 1 ? 8 : 3);
        }
        if (timeSinceDeath < 3.5 && random() < 0.4) {
          game.fx.smoke(houndSmokeVector, { size: 0.22, life: 0.45, color: 16742946, rise: 1.6 });
        }
      }
    } else if (!hound.wreck && ((hound.wreck = true), hound.loop)) {
      try {
        hound.loop.stop();
      } catch {}
      hound.loop = null;
    }
    if (hound.loop) {
      hound.loop.setGain(Math.max(0, 0.4 - timeSinceDeath * 0.3));
    }
  }
  return hound;
}

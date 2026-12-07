// player tuning, createPlayer and createCombat
import * as THREE from 'three';
import { clamp, clamp01, exponentialDamp, lerp, playerMetrics, smoothstep, worldBounds } from '../core/game-core.js';

var playerTuning = {
    walk: 3.8,
    sprint: 6.4,
    crouch: 1.9,
    ads: 2.4,
    accelGround: 34,
    decelGround: 26,
    accelAir: 9,
    gravity: 21,
    jumpApex: 1,
    coyote: 0.12,
    jumpBuffer: 0.13,
    standHeight: playerMetrics.height,
    crouchHeight: 1.15,
    eyeRate: 11,
    stride: { walk: 1.55, sprint: 2.1, crouch: 1.05 },
    bobY: 0.024,
    bobX: 0.013,
    bobSprint: 1.9,
    bobAds: 0.22,
    rollStrafe: 0.02,
    landDip: 0.36,
    landDipMax: 0.2,
    fovSprint: 6,
    fovAds: 52,
    adsLook: 0.6,
    regenDelay: 4,
    regenRate: 25,
    recoilKeep: 0.35,
    recoilApply: 34,
    recoilRecover: 6.5,
    recoilHold: 0.09,
    shakeDecay: 1.7,
    shakePitch: 0.03,
    shakeYaw: 0.03,
    shakeRoll: 0.045,
    pitchLimit: 1.5,
  },
  jumpLaunchSpeed = Math.sqrt(2 * playerTuning.gravity * playerTuning.jumpApex);
export function createPlayer(game) {
  let camera = game.camera,
    getPostEffects = () => (game.render && game.render.post) || placeholderPostEffects,
    placeholderPostEffects = {},
    eyeHeight = playerMetrics.eye,
    capsuleHeight = playerTuning.standHeight,
    coyoteTimer = 0,
    jumpBufferTimer = 0,
    wasOnGround = true,
    airTime = 0,
    maxFallSpeed = 0,
    stridePhase = 0,
    bobIntensity = 0,
    bobSideOffset = 0,
    bobHeightOffset = 0,
    strafeRoll = 0,
    landDipSpring = { x: 0, v: 0 },
    pendingRecoilPitch = 0,
    pendingRecoilYaw = 0,
    appliedRecoilPitch = 0,
    appliedRecoilYaw = 0,
    recoilHoldTimer = 0,
    shakeAmount = 0,
    shakeTime = 0,
    timeSinceDamage = 99,
    hurtPulse = 0,
    lowHealthLevel = 0,
    deathTime = 0,
    fieldOfView = playerMetrics.fov,
    smoothedAimAmount = 0,
    groundSurface = 'concrete',
    desiredVelocity = new THREE.Vector3(),
    cameraEuler = new THREE.Euler(0, 0, 0, 'YXZ'),
    lastSafePosition = new THREE.Vector3(),
    player = {
      pos: new THREE.Vector3(),
      eye: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      forward: new THREE.Vector3(0, 0, -1),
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
      enabled: true,
      invulnerable: false,
      baseFov: playerMetrics.fov,
      hurtPulse: 0,
      lookScale: 1,
      lastSafe: lastSafePosition,
      tuning: playerTuning,
      reset(spawnOverride) {
        let resolvedSpawn = spawnOverride ||
          (game.level && game.level.playerStart) || { pos: new THREE.Vector3(), yaw: 0 };
        player.pos.copy(resolvedSpawn.pos);
        player.yaw = resolvedSpawn.yaw || 0;
        player.pitch = 0;
        player.vel.set(0, 0, 0);
        player.health = player.maxHealth;
        player.alive = true;
        player.onGround = true;
        player.sprinting = false;
        player.crouching = false;
        player.invulnerable = false;
        player.speed = 0;
        eyeHeight = playerMetrics.eye;
        capsuleHeight = playerTuning.standHeight;
        coyoteTimer = 0;
        jumpBufferTimer = 0;
        wasOnGround = true;
        airTime = 0;
        maxFallSpeed = 0;
        stridePhase = 0;
        bobIntensity = 0;
        bobSideOffset = bobHeightOffset = 0;
        strafeRoll = 0;
        landDipSpring.x = landDipSpring.v = 0;
        pendingRecoilPitch = pendingRecoilYaw = appliedRecoilPitch = appliedRecoilYaw = 0;
        recoilHoldTimer = 0;
        shakeAmount = 0;
        timeSinceDamage = 99;
        hurtPulse = 0;
        lowHealthLevel = 0;
        deathTime = 0;
        player.hurtPulse = 0;
        lastSafePosition.copy(player.pos);
        let postEffects = getPostEffects();
        postEffects.damage = 0;
        postEffects.lowHealth = 0;
        postEffects.ads = 0;
        updateCamera(0);
      },
      damage(amount, fromPosition) {
        !player.alive ||
          player.invulnerable ||
          !(amount > 0) ||
          ((player.health = Math.max(0, player.health - amount)),
          (timeSinceDamage = 0),
          (hurtPulse = Math.min(1, hurtPulse + 0.35 + amount / 40)),
          player.addShake(0.22 + amount / 70),
          game.events.emit('player:hit', { amount: amount, fromPos: fromPosition }),
          player.health <= 0 &&
            ((player.alive = false), (deathTime = 0), (player.sprinting = false), game.events.emit('player:dead', {})));
      },
      heal(amount) {
        if (player.alive) {
          player.health = Math.min(player.maxHealth, player.health + amount);
        }
      },
      addRecoil(pitchKick = 0, yawKick = 0) {
        let recoilKeep = playerTuning.recoilKeep;
        player.pitch = clamp(player.pitch + pitchKick * recoilKeep, -playerTuning.pitchLimit, playerTuning.pitchLimit);
        player.yaw += yawKick * recoilKeep;
        pendingRecoilPitch += pitchKick * (1 - recoilKeep);
        pendingRecoilYaw += yawKick * (1 - recoilKeep);
        pendingRecoilPitch = clamp(pendingRecoilPitch, -0.3, 0.3);
        pendingRecoilYaw = clamp(pendingRecoilYaw, -0.2, 0.2);
        recoilHoldTimer = playerTuning.recoilHold;
      },
      addShake(amount = 0.3) {
        shakeAmount = Math.min(1, shakeAmount + amount);
      },
      setFov(fieldOfView) {
        player.baseFov = clamp(+fieldOfView || playerMetrics.fov, 55, 100);
      },
      update: updatePlayer,
    };
  game.events.on('explosion', (explosion) => {
    if (!explosion || !explosion.pos) return;
    let distance = player.eye.distanceTo(explosion.pos),
      explosionSize = explosion.size || 1,
      shakeStrength = clamp01(1 - distance / (14 + explosionSize * 10)) * (0.35 + 0.35 * explosionSize);
    if (shakeStrength > 0.01) {
      player.addShake(shakeStrength);
    }
  });
  function canStandUp() {
    let collisionBoxes = game.physics && game.physics.boxes;
    if (!collisionBoxes) return true;
    let playerRadius = playerMetrics.radius * 0.9,
      crouchTopY = player.pos.y + playerTuning.crouchHeight - 0.05,
      standTopY = player.pos.y + playerTuning.standHeight;
    for (let boxIndex = 0; boxIndex < collisionBoxes.length; boxIndex++) {
      let box = collisionBoxes[boxIndex];
      if (
        !box.bulletOnly &&
        !(
          player.pos.x + playerRadius < box.min.x ||
          player.pos.x - playerRadius > box.max.x ||
          player.pos.z + playerRadius < box.min.z ||
          player.pos.z - playerRadius > box.max.z
        ) &&
        box.min.y < standTopY &&
        box.max.y > crouchTopY
      )
        return false;
    }
    return true;
  }
  function detectGroundSurface() {
    let positionX = player.pos.x,
      positionZ = player.pos.z;
    try {
      if (game.ground && game.ground.isPuddle && player.pos.y < 0.05 && game.ground.isPuddle(positionX, positionZ))
        return 'water';
    } catch {}
    if (groundSurface && groundSurface !== 'concrete') return groundSurface;
    try {
      return (
        (game.level && game.level.groundSurfaceAt && game.level.groundSurfaceAt(positionX, positionZ)) ||
        groundSurface ||
        'concrete'
      );
    } catch {
      return groundSurface || 'concrete';
    }
  }
  function updatePlayer(deltaTime) {
    let input = game.input,
      weapon = game.weapon || {};
    if (
      (weapon.stub || typeof weapon.ads != 'number'
        ? ((smoothedAimAmount = exponentialDamp(smoothedAimAmount, player.enabled && input.ads ? 1 : 0, 14, deltaTime)),
          (player.ads = smoothedAimAmount))
        : (player.ads = clamp01(weapon.ads)),
      !player.alive)
    ) {
      deathTime += deltaTime;
      updateCorpse(deltaTime);
      updateCamera(deltaTime);
      updatePostEffects(deltaTime);
      return;
    }
    let controlsEnabled = player.enabled;
    player.lookScale = lerp(1, playerTuning.adsLook, player.ads);
    if (controlsEnabled) {
      player.yaw -= input.look.dx * player.lookScale;
      player.pitch = clamp(
        player.pitch - input.look.dy * player.lookScale,
        -playerTuning.pitchLimit,
        playerTuning.pitchLimit,
      );
      if (player.yaw > Math.PI * 4 || player.yaw < -Math.PI * 4) {
        player.yaw = player.yaw % (Math.PI * 2);
      }
    }
    if (controlsEnabled && input.crouch) {
      player.crouching = true;
    } else if (player.crouching && canStandUp()) {
      player.crouching = false;
    }
    capsuleHeight = player.crouching ? playerTuning.crouchHeight : playerTuning.standHeight;
    let moveX = controlsEnabled ? input.move.x : 0,
      moveY = controlsEnabled ? input.move.y : 0,
      isMoving = moveX * moveX + moveY * moveY > 0.01,
      wantsSprint =
        controlsEnabled &&
        input.sprint &&
        moveY > 0.55 &&
        Math.abs(moveX) < 0.6 &&
        !player.crouching &&
        player.ads < 0.35 &&
        !input.fire;
    player.sprinting =
      (wantsSprint && player.onGround && player.speed > playerTuning.walk * 0.6) ||
      (wantsSprint && !player.onGround && player.sprinting);
    let targetSpeed = playerTuning.walk;
    if (player.crouching) {
      targetSpeed = playerTuning.crouch;
    } else if (wantsSprint) {
      targetSpeed = playerTuning.sprint;
    }
    targetSpeed = lerp(targetSpeed, Math.min(targetSpeed, playerTuning.ads), player.ads);
    if (moveY < 0) {
      targetSpeed *= lerp(1, 0.82, -moveY);
    }
    let sinYaw = Math.sin(player.yaw),
      cosYaw = Math.cos(player.yaw);
    desiredVelocity
      .set(moveX * cosYaw - moveY * sinYaw, 0, -moveX * sinYaw - moveY * cosYaw)
      .multiplyScalar(targetSpeed);
    let acceleration = player.onGround
        ? isMoving
          ? playerTuning.accelGround
          : playerTuning.decelGround
        : isMoving
          ? playerTuning.accelAir
          : 0.6,
      velocityErrorX = desiredVelocity.x - player.vel.x,
      velocityErrorZ = desiredVelocity.z - player.vel.z;
    if (!player.onGround && !isMoving) {
      velocityErrorX = -player.vel.x;
      velocityErrorZ = -player.vel.z;
    }
    let errorMagnitude = Math.hypot(velocityErrorX, velocityErrorZ),
      maxVelocityChange = acceleration * deltaTime;
    if (errorMagnitude <= maxVelocityChange || errorMagnitude < 1e-6) {
      if (player.onGround || isMoving) {
        player.vel.x = desiredVelocity.x;
        player.vel.z = desiredVelocity.z;
      }
    } else {
      player.vel.x += (velocityErrorX / errorMagnitude) * maxVelocityChange;
      player.vel.z += (velocityErrorZ / errorMagnitude) * maxVelocityChange;
    }
    coyoteTimer = player.onGround ? playerTuning.coyote : Math.max(0, coyoteTimer - deltaTime);
    jumpBufferTimer =
      controlsEnabled && input.pressed('jump') ? playerTuning.jumpBuffer : Math.max(0, jumpBufferTimer - deltaTime);
    if (jumpBufferTimer > 0 && coyoteTimer > 0 && (!player.crouching || canStandUp())) {
      player.vel.y = jumpLaunchSpeed;
      jumpBufferTimer = 0;
      coyoteTimer = 0;
      player.onGround = false;
      player.crouching = false;
      capsuleHeight = playerTuning.standHeight;
      game.events.emit('player:jump', { pos: player.pos });
    }
    player.vel.y -= playerTuning.gravity * deltaTime * 0.5;
    if (player.vel.y < -40) {
      player.vel.y = -40;
    }
    let preMoveFallSpeed = player.vel.y,
      moveResult =
        game.physics.moveCapsule(player.pos, player.vel, deltaTime, playerMetrics.radius, capsuleHeight, wasOnGround) ||
        {};
    moveResult.onGround || (player.vel.y -= playerTuning.gravity * deltaTime * 0.5);
    let physicsBounds = game.physics.bounds;
    if (
      (physicsBounds &&
        ((player.pos.x = clamp(player.pos.x, physicsBounds.min.x + 0.4, physicsBounds.max.x - 0.4)),
        (player.pos.z = clamp(player.pos.z, physicsBounds.min.z + 0.4, physicsBounds.max.z - 0.4))),
      (player.onGround = !!moveResult.onGround),
      moveResult.surface && (groundSurface = moveResult.surface),
      player.onGround)
    ) {
      if (!wasOnGround && airTime > 0.12) {
        let landingSpeed = Math.max(0, -preMoveFallSpeed, maxFallSpeed);
        landDipSpring.v -= Math.min(landingSpeed * playerTuning.landDip, 3.2);
        if (landingSpeed > 7.5) {
          player.addShake(Math.min(0.5, (landingSpeed - 7.5) * 0.06));
        }
        game.events.emit('player:land', { speed: landingSpeed, surface: detectGroundSurface(), pos: player.pos });
        if (landingSpeed > 13) {
          player.damage((landingSpeed - 13) * 7, null);
        }
        stridePhase = 0.35;
      }
      airTime = 0;
      maxFallSpeed = 0;
      if (player.pos.x <= worldBounds.quayX - 1.2 && player.pos.y > -0.5) {
        lastSafePosition.copy(player.pos);
      }
    } else {
      airTime += deltaTime;
      maxFallSpeed = Math.max(maxFallSpeed, -player.vel.y);
    }
    wasOnGround = player.onGround;
    if (player.pos.y < worldBounds.seaY - 2.2) {
      player.pos.copy(lastSafePosition);
      player.vel.set(0, 0, 0);
      player.onGround = true;
      wasOnGround = true;
      shakeAmount = 0.6;
      player.yaw += Math.PI;
      player.damage(12, null);
      game.events.emit('player:rescued', {});
    }
    player.speed = Math.hypot(player.vel.x, player.vel.z);
    let strideRate = player.crouching
      ? playerTuning.stride.crouch
      : player.sprinting
        ? playerTuning.stride.sprint
        : playerTuning.stride.walk;
    if (player.onGround && player.speed > 0.5) {
      let strideBeforeStep = stridePhase;
      stridePhase += (player.speed * deltaTime) / strideRate;
      if (Math.floor(stridePhase) > Math.floor(strideBeforeStep)) {
        game.events.emit('player:step', { surface: detectGroundSurface(), sprint: player.sprinting, pos: player.pos });
      }
    } else {
      if (player.onGround) {
        stridePhase = exponentialDamp(stridePhase, Math.round(stridePhase), 8, deltaTime);
      }
    }
    let bobTargetIntensity = player.onGround
      ? clamp01(player.speed / playerTuning.walk) *
        (player.sprinting ? playerTuning.bobSprint : 1) *
        lerp(1, playerTuning.bobAds, player.ads) *
        (player.crouching ? 0.7 : 1)
      : 0;
    bobIntensity = exponentialDamp(bobIntensity, bobTargetIntensity, 9, deltaTime);
    bobHeightOffset = -Math.cos(stridePhase * Math.PI * 2) * playerTuning.bobY * bobIntensity;
    bobSideOffset = Math.sin(stridePhase * Math.PI) * playerTuning.bobX * bobIntensity;
    let lateralSpeed = player.vel.x * cosYaw - player.vel.z * sinYaw;
    strafeRoll = exponentialDamp(
      strafeRoll,
      (-lateralSpeed / playerTuning.sprint) * playerTuning.rollStrafe * lerp(1, 0.4, player.ads),
      8,
      deltaTime,
    );
    timeSinceDamage += deltaTime;
    if (timeSinceDamage > playerTuning.regenDelay && player.health < player.maxHealth) {
      player.health = Math.min(player.maxHealth, player.health + playerTuning.regenRate * deltaTime);
    }
    updateCamera(deltaTime);
    updatePostEffects(deltaTime);
  }
  function updateCorpse(deltaTime) {
    player.vel.x = exponentialDamp(player.vel.x, 0, 5, deltaTime);
    player.vel.z = exponentialDamp(player.vel.z, 0, 5, deltaTime);
    player.vel.y -= playerTuning.gravity * deltaTime;
    try {
      let moveResult = game.physics.moveCapsule(
        player.pos,
        player.vel,
        deltaTime,
        playerMetrics.radius,
        0.6,
        wasOnGround,
      );
      wasOnGround = !!(moveResult && moveResult.onGround);
    } catch {}
    if (player.pos.y < worldBounds.seaY - 1) {
      player.pos.y = worldBounds.seaY - 1;
      player.vel.y = 0;
    }
    player.speed = 0;
    player.sprinting = false;
    bobIntensity = exponentialDamp(bobIntensity, 0, 10, deltaTime);
    bobSideOffset *= 0.9;
    bobHeightOffset *= 0.9;
  }
  function updateCamera(deltaTime) {
    let targetEyeHeight = player.crouching ? playerMetrics.crouchEye : playerMetrics.eye,
      deathRollOffset = 0,
      deathPitchOffset = 0;
    if (player.alive) {
      if (deltaTime > 0) {
        eyeHeight = exponentialDamp(eyeHeight, targetEyeHeight, playerTuning.eyeRate, deltaTime);
      } else {
        eyeHeight = targetEyeHeight;
      }
    } else {
      let deathFade = smoothstep(0, 0.85, deathTime),
        deathFadeSquared = deathFade * deathFade;
      targetEyeHeight = lerp(playerMetrics.eye, 0.22, deathFadeSquared);
      eyeHeight = exponentialDamp(eyeHeight, targetEyeHeight, 18, deltaTime);
      deathRollOffset = 1.15 * deathFadeSquared;
      deathPitchOffset = -0.25 * deathFade + 0.12 * Math.sin(deathFade * Math.PI);
    }
    if (deltaTime > 0) {
      let dipSpringAcceleration = -landDipSpring.x * 150 - landDipSpring.v * 17;
      landDipSpring.v += dipSpringAcceleration * deltaTime;
      landDipSpring.x += landDipSpring.v * deltaTime;
      landDipSpring.x = clamp(landDipSpring.x, -playerTuning.landDipMax, 0.05);
      recoilHoldTimer -= deltaTime;
      if (recoilHoldTimer <= 0) {
        pendingRecoilPitch = exponentialDamp(pendingRecoilPitch, 0, playerTuning.recoilRecover, deltaTime);
        pendingRecoilYaw = exponentialDamp(pendingRecoilYaw, 0, playerTuning.recoilRecover, deltaTime);
      }
      appliedRecoilPitch = exponentialDamp(appliedRecoilPitch, pendingRecoilPitch, playerTuning.recoilApply, deltaTime);
      appliedRecoilYaw = exponentialDamp(appliedRecoilYaw, pendingRecoilYaw, playerTuning.recoilApply, deltaTime);
      shakeAmount = Math.max(0, shakeAmount - playerTuning.shakeDecay * deltaTime);
      shakeTime += deltaTime;
    }
    let sinYaw = Math.sin(player.yaw),
      cosYaw = Math.cos(player.yaw);
    player.eye.set(
      player.pos.x + bobSideOffset * cosYaw,
      player.pos.y + eyeHeight + bobHeightOffset + landDipSpring.x,
      player.pos.z - bobSideOffset * sinYaw,
    );
    let finalPitch = clamp(player.pitch + appliedRecoilPitch, -1.55, 1.55),
      finalYaw = player.yaw + appliedRecoilYaw;
    cameraEuler.set(finalPitch, finalYaw, 0, 'YXZ');
    player.forward.set(0, 0, -1).applyEuler(cameraEuler);
    let shakeAmountSquared = shakeAmount * shakeAmount,
      shakePhase = shakeTime,
      pitchShakeOffset =
        shakeAmountSquared *
        playerTuning.shakePitch *
        (Math.sin(shakePhase * 43.1) + 0.6 * Math.sin(shakePhase * 71.7 + 1.3)),
      yawShakeOffset =
        shakeAmountSquared *
        playerTuning.shakeYaw *
        (Math.sin(shakePhase * 37.3 + 2.1) + 0.6 * Math.sin(shakePhase * 83.9)),
      rollShakeOffset =
        shakeAmountSquared *
        playerTuning.shakeRoll *
        (Math.sin(shakePhase * 29.7 + 0.7) + 0.5 * Math.sin(shakePhase * 61.3 + 4));
    if (
      (camera.position.copy(player.eye),
      camera.rotation.set(
        finalPitch + pitchShakeOffset + deathPitchOffset + landDipSpring.x * 0.12,
        finalYaw + yawShakeOffset,
        strafeRoll + rollShakeOffset + deathRollOffset + bobSideOffset * 0.35,
        'YXZ',
      ),
      // Developer-only URL setting: fov pins the camera field of view and skips the sprint/aim FOV blend.
      !game.params || !game.params.fov)
    ) {
      let targetFieldOfView = lerp(
        player.baseFov + (player.sprinting ? playerTuning.fovSprint : 0),
        playerTuning.fovAds,
        player.ads,
      );
      fieldOfView =
        deltaTime > 0
          ? exponentialDamp(fieldOfView, targetFieldOfView, player.ads > 0.02 && player.ads < 0.98 ? 30 : 7, deltaTime)
          : targetFieldOfView;
      if (Math.abs(camera.fov - fieldOfView) > 0.01) {
        camera.fov = fieldOfView;
        camera.updateProjectionMatrix();
      }
    }
  }
  function updatePostEffects(deltaTime) {
    hurtPulse = Math.max(0, hurtPulse - deltaTime * 1.9);
    player.hurtPulse = hurtPulse;
    let lowHealthTarget = player.alive ? smoothstep(0.55, 0.12, player.health / player.maxHealth) : 1;
    lowHealthLevel = exponentialDamp(lowHealthLevel, lowHealthTarget, 4, deltaTime);
    let postEffects = getPostEffects();
    postEffects.damage = hurtPulse;
    postEffects.lowHealth = lowHealthLevel;
    postEffects.ads = player.ads;
  }
  return player;
}
export function createCombat(game) {
  let combatStats = { shots: 0, hits: 0, kills: 0 };
  return (
    game.events.on('enemy:killed', () => {
      combatStats.kills++;
    }),
    {
      stats: combatStats,
      reset() {
        combatStats.shots = combatStats.hits = combatStats.kills = 0;
      },
      playerShot(
        rayOrigin,
        direction,
        // No effect today: the impulse option playerShot accepts is never read; the shot applies no
        // knockback (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
        { damage: damage = 28, range: maxRange = 300, impulse: unusedImpulse = 1 } = {},
      ) {
        combatStats.shots++;
        let worldHit = game.physics.raycast(rayOrigin, direction, maxRange),
          enemyHit = game.enemies.raycast(rayOrigin, direction, worldHit ? worldHit.dist : maxRange);
        if (enemyHit) {
          combatStats.hits++;
          let weakPointMultiplier = enemyHit.part === 'weak' ? 2.2 : 1,
            hitKilledEnemy =
              enemyHit.enemy.damage(damage * weakPointMultiplier, enemyHit.point, direction, enemyHit.part) === true,
            impactInfo = {
              point: enemyHit.point,
              normal: enemyHit.normal || direction.clone().negate(),
              dist: enemyHit.dist,
              surface: 'enemy',
              enemy: enemyHit.enemy,
              part: enemyHit.part,
              dir: direction,
              from: 'player',
              killed: hitKilledEnemy,
            };
          return (
            game.events.emit('impact', impactInfo),
            game.events.emit('player:hitEnemy', {
              enemy: enemyHit.enemy,
              part: enemyHit.part,
              killed: hitKilledEnemy,
              weak: enemyHit.part === 'weak',
            }),
            impactInfo
          );
        }
        if (worldHit) {
          let surfaceImpactInfo = {
            point: worldHit.point,
            normal: worldHit.normal,
            dist: worldHit.dist,
            surface: worldHit.surface,
            enemy: null,
            dir: direction,
            from: 'player',
          };
          return (game.events.emit('impact', surfaceImpactInfo), surfaceImpactInfo);
        }
        return null;
      },
      enemyShot(rayOrigin, direction, { damage: damage = 6, range: maxRange = 200 } = {}) {
        let worldHit = game.physics.raycast(rayOrigin, direction, maxRange),
          hitDistance = worldHit ? worldHit.dist : maxRange,
          player = game.player;
        if (player && player.alive) {
          let aimPoint = combatScratchPoint.copy(player.pos);
          aimPoint.y += 1;
          let forwardDistance = aimPoint.sub(rayOrigin).dot(direction);
          if (forwardDistance > 0 && forwardDistance < hitDistance) {
            combatScratchVector.copy(rayOrigin).addScaledVector(direction, forwardDistance);
            let heightDifference = Math.abs(combatScratchVector.y - (player.pos.y + 0.95));
            if (
              Math.hypot(combatScratchVector.x - player.pos.x, combatScratchVector.z - player.pos.z) < 0.38 &&
              heightDifference < 0.95
            )
              return (player.damage(damage, rayOrigin), true);
          }
        }
        return (
          worldHit &&
            game.events.emit('impact', {
              point: worldHit.point,
              normal: worldHit.normal,
              dist: worldHit.dist,
              surface: worldHit.surface,
              enemy: null,
              dir: direction,
              from: 'enemy',
            }),
          false
        );
      },
      explode(
        explosionCenter,
        radius = 5,
        damage = 80,
        // No effect today: the attacker tag explode accepts ('player' by default) is never read; the
        // damage it applies is unconditional (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later
        // decision).
        unusedPlayerTag = 'player',
      ) {
        for (let enemy of game.enemies.list) {
          if (!enemy.alive) continue;
          let distanceToEnemy = enemy.pos.distanceTo(explosionCenter);
          if (
            distanceToEnemy < radius &&
            game.physics.lineOfSight(explosionCenter, combatScratchPoint.copy(enemy.pos).setY(enemy.pos.y + 0.5))
          ) {
            enemy.damage(
              damage * (1 - distanceToEnemy / radius),
              enemy.pos,
              combatScratchVector.copy(enemy.pos).sub(explosionCenter).normalize(),
              'body',
            );
          }
        }
        let player = game.player;
        if (player && player.alive) {
          let playerDistance = combatScratchPoint
            .copy(player.pos)
            .setY(player.pos.y + 1)
            .distanceTo(explosionCenter);
          if (
            playerDistance < radius &&
            game.physics.lineOfSight(explosionCenter, combatScratchPoint.copy(player.pos).setY(player.pos.y + 1))
          ) {
            player.damage(damage * 0.5 * (1 - playerDistance / radius), explosionCenter);
          }
        }
      },
    }
  );
}
var combatScratchPoint = new THREE.Vector3(),
  combatScratchVector = new THREE.Vector3();

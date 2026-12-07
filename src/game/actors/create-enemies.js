// raycasts, enemy tuning, createEnemies and showcaseEnemies
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGullEnemy, createHoundEnemy, gullTuning, houndTuning } from './gull-and-hound.js';
import { createSeededRandom } from '../core/game-core.js';
import { buildGullRig, buildHoundRig } from './enemy-rigs.js';

export function raycastSphere(rayOrigin, direction, sphereCenter, sphereRadius, maxDistance, hit) {
  let toCenterX = rayOrigin.x - sphereCenter.x,
    toCenterY = rayOrigin.y - sphereCenter.y,
    toCenterZ = rayOrigin.z - sphereCenter.z,
    centerProjection = toCenterX * direction.x + toCenterY * direction.y + toCenterZ * direction.z,
    quadraticConstant =
      toCenterX * toCenterX + toCenterY * toCenterY + toCenterZ * toCenterZ - sphereRadius * sphereRadius,
    discriminant = centerProjection * centerProjection - quadraticConstant;
  if (discriminant < 0) return false;
  let nearestDistance = -centerProjection - Math.sqrt(discriminant);
  return nearestDistance < 0 || nearestDistance > maxDistance || nearestDistance >= hit.dist
    ? false
    : ((hit.dist = nearestDistance),
      hit.point.copy(rayOrigin).addScaledVector(direction, nearestDistance),
      hit.normal.copy(hit.point).sub(sphereCenter).normalize(),
      true);
}
var capsuleAxisVector = new THREE.Vector3(),
  capsuleOriginOffsetVector = new THREE.Vector3(),
  closestCapsulePointVector = new THREE.Vector3();
export function raycastCapsule(rayOrigin, direction, capsuleStart, capsuleEnd, radius, maxDistance, hit) {
  capsuleAxisVector.copy(capsuleEnd).sub(capsuleStart);
  capsuleOriginOffsetVector.copy(rayOrigin).sub(capsuleStart);
  let axisLengthSquared = capsuleAxisVector.dot(capsuleAxisVector),
    axisDirectionDot = capsuleAxisVector.dot(direction),
    axisOffsetDot = capsuleAxisVector.dot(capsuleOriginOffsetVector),
    directionOffsetDot = direction.dot(capsuleOriginOffsetVector),
    axisDenominator = axisLengthSquared - axisDirectionDot * axisDirectionDot,
    closestParam =
      axisDenominator > 1e-8 ? (axisOffsetDot - axisDirectionDot * directionOffsetDot) / axisDenominator : 0;
  return (
    (closestParam = closestParam < 0 ? 0 : closestParam > 1 ? 1 : closestParam),
    closestCapsulePointVector.copy(capsuleStart).addScaledVector(capsuleAxisVector, closestParam),
    raycastSphere(rayOrigin, direction, closestCapsulePointVector, radius, maxDistance, hit)
  );
}
export var enemyTuning = {
    gull: gullTuning,
    hound: houndTuning,
    sightRange: 45,
    sightCone: 200,
    loseSight: 4,
    searchTime: 8,
    hearRadius: 45,
    maxTokens: 2,
    maxTokensCrowd: 3,
    tokenGap: 1.25,
    exposureUp: 0.1,
    exposureDown: 0.45,
    poolGulls: 10,
    poolHounds: 8,
    maxWrecks: 5,
    maxBolts: 32,
  },
  enemySightConeCosine = Math.cos(((enemyTuning.sightCone / 2) * Math.PI) / 180),
  boltTravelledPointVector = new THREE.Vector3(),
  // No effect today: a scratch Vector3 declared beside the bolt-instance vectors but never read
  // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  boltUnusedVector = new THREE.Vector3(),
  gullSearchlightDirectionVector = new THREE.Vector3(),
  boltInstanceRotationQuaternion = new THREE.Quaternion(),
  boltInstanceMatrix = new THREE.Matrix4(),
  boltInstanceScaleVector = new THREE.Vector3(1, 1, 1),
  boltForwardAxisVector = new THREE.Vector3(0, 0, 1),
  // No effect today: a constant (0,-1,0) down-axis Vector3 declared beside the bolt-instance vectors
  // but never read (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  boltUnusedDownVector = new THREE.Vector3(0, -1, 0),
  playerChestPointVector = new THREE.Vector3(),
  playerHeadPointVector = new THREE.Vector3();
export async function createEnemies(game) {
  // Developer-only URL setting: eseed seeds the enemy AI and firing RNG (default 9001).
  let random = createSeededRandom(+((game.params && game.params.eseed) || 9001)),
    activeEnemies = [],
    wreckList = [],
    enemyGroup = new THREE.Group();
  enemyGroup.name = 'enemies';
  game.scene.add(enemyGroup);
  let whiteGlowMaterial = game.mats.emissive(16777215, 1),
    glowMaterial =
      whiteGlowMaterial && whiteGlowMaterial.isMeshBasicMaterial
        ? whiteGlowMaterial.clone()
        : new THREE.MeshBasicMaterial();
  glowMaterial.color.setRGB(1, 1, 1);
  glowMaterial.vertexColors = true;
  glowMaterial.needsUpdate = true;
  let lensEmissiveMaterial = game.mats.emissive(16752704, 6),
    lensMaterial =
      lensEmissiveMaterial && lensEmissiveMaterial.isMeshBasicMaterial
        ? lensEmissiveMaterial
        : new THREE.MeshBasicMaterial({ color: 16752704 }),
    toneMapped = whiteGlowMaterial && whiteGlowMaterial.toneMapped !== undefined ? whiteGlowMaterial.toneMapped : true,
    enemyMaterials = {
      shell: game.mats.get('armor_white', { triplanar: true, vertexColors: true }),
      metal: game.mats.get('gunmetal', { triplanar: true, vertexColors: true }),
      glow: glowMaterial,
      lensBase: lensMaterial,
      disc: new THREE.MeshBasicMaterial({
        color: 789775,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: toneMapped,
      }),
      cone: new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(1, 0.9, 0.74) }, uGain: { value: 0.085 } },
        vertexShader: `
        #include <common>
        #include <skinning_pars_vertex>
        varying float vT; varying vec3 vN; varying vec3 vV;
        void main() {
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
          vN = normalMatrix * objectNormal; vV = -mv.xyz; vT = 1.0 - uv.y;
          gl_Position = projectionMatrix * mv;
        }`,
        fragmentShader: `
        uniform vec3 uColor; uniform float uGain;
        varying float vT; varying vec3 vN; varying vec3 vV;
        void main() {
          float f = abs(dot(normalize(vN), normalize(vV)));
          f = f * f * (3.0 - 2.0 * f);
          float t = clamp(vT, 0.0, 1.0);
          float k = pow(1.0 - t, 1.7) * (0.35 + 0.65 * smoothstep(0.0, 0.06, t));
          gl_FragColor = vec4(uColor * (uGain * f * k), 1.0);
        }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    },
    enemyContext = {
      G: game,
      rng: random,
      list: activeEnemies,
      t: 0,
      playerSpeed: 0,
      tokens: 0,
      tokenT: -9,
      lastType: '',
      wantT: { gull: -9, hound: -9 },
      mergeSimple: (geometries) => mergeGeometries(geometries, false),
      requestToken(enemy) {
        if (enemy.hasToken) return true;
        let aliveEnemyCount = 0;
        for (let otherEnemy of activeEnemies) {
          if (otherEnemy.alive) {
            aliveEnemyCount++;
          }
        }
        let tokenLimit = aliveEnemyCount > 5 ? enemyTuning.maxTokensCrowd : enemyTuning.maxTokens,
          timeSinceSpawn = enemyContext.t - enemyContext.tokenT,
          oppositeType = enemy.type === 'gull' ? 'hound' : 'gull',
          spawnTooRecent =
            enemyContext.lastType === enemy.type &&
            enemyContext.t - enemyContext.wantT[oppositeType] < 0.5 &&
            timeSinceSpawn < enemyTuning.tokenGap * 2.2;
        return enemyContext.tokens >= tokenLimit || timeSinceSpawn < enemyTuning.tokenGap || spawnTooRecent
          ? ((enemyContext.wantT[enemy.type] = enemyContext.t), false)
          : (enemyContext.tokens++,
            (enemyContext.tokenT = enemyContext.t),
            (enemyContext.lastType = enemy.type),
            (enemy.hasToken = true),
            true);
      },
      releaseToken(enemy) {
        if (enemy.hasToken) {
          enemy.hasToken = false;
          enemyContext.tokens = Math.max(0, enemyContext.tokens - 1);
        }
      },
      think(enemy, deltaTime, seeThreshold) {
        let player = game.player;
        if (enemy.passive || !player) {
          enemy.los = false;
          return;
        }
        if (((enemy.senseT -= deltaTime), enemy.senseT <= 0)) {
          enemy.senseT = 0.11 + random() * 0.08;
          let hasLineOfSight = false;
          if (player.alive !== false) {
            let playerPoint = player.eye || player.pos,
              playerDeltaX = playerPoint.x - enemy.sensor.x,
              playerDeltaY = playerPoint.y - enemy.sensor.y,
              playerDeltaZ = playerPoint.z - enemy.sensor.z,
              playerDistance = Math.hypot(playerDeltaX, playerDeltaY, playerDeltaZ);
            if (playerDistance < enemyTuning.sightRange) {
              let horizontalDistance = Math.hypot(playerDeltaX, playerDeltaZ) || 1e-4,
                facingAlignment = (playerDeltaX * enemy.fwd.x + playerDeltaZ * enemy.fwd.z) / horizontalDistance;
              if (enemy.mode === 'engage' || facingAlignment > enemySightConeCosine || playerDistance < 3.5) {
                hasLineOfSight = game.physics.lineOfSight(enemy.sensor, playerPoint);
              }
            }
          }
          enemy.los = hasLineOfSight;
        }
        if (enemy.los) {
          enemy.seeT += deltaTime;
          enemy.noSeeT = 0;
          enemy.lastKnown.copy(player.pos);
          enemy.exposure = Math.min(1, enemy.exposure + deltaTime * enemyTuning.exposureUp);
        } else {
          enemy.noSeeT += deltaTime;
          enemy.seeT = Math.max(0, enemy.seeT - deltaTime * 0.6);
          enemy.exposure = Math.max(0, enemy.exposure - deltaTime * enemyTuning.exposureDown);
        }
        if (enemy.mode === 'engage') {
          if (enemy.noSeeT > enemyTuning.loseSight || player.alive === false) {
            enemy.mode = 'search';
            enemy.modeT = enemyTuning.searchTime + random() * 3;
            enemyContext.releaseToken(enemy);
          }
        } else if (enemy.los && enemy.seeT > (enemy.mode === 'patrol' ? seeThreshold : seeThreshold * 0.45)) {
          enemy.mode = 'engage';
          enemy.noSeeT = 0;
          game.events.emit('enemy:alert', { enemy: enemy });
          enemyContext.rally(enemy.pos, 18, player.pos, enemy);
        } else if (enemy.mode !== 'patrol') {
          enemy.modeT -= deltaTime;
          if (enemy.modeT <= 0) {
            enemy.mode = 'patrol';
            enemy.home.x = enemy.pos.x;
            enemy.home.z = enemy.pos.z;
          }
        }
      },
      rally(rallyPoint, rallyRadius, lastKnownPos, excludedEnemy) {
        for (let otherEnemy of activeEnemies)
          otherEnemy === excludedEnemy ||
            !otherEnemy.alive ||
            otherEnemy.passive ||
            otherEnemy.mode === 'engage' ||
            otherEnemy.pos.distanceToSquared(rallyPoint) > rallyRadius * rallyRadius ||
            (otherEnemy.lastKnown.copy(lastKnownPos),
            (otherEnemy.mode = 'investigate'),
            (otherEnemy.modeT = 9 + random() * 4));
      },
      provoke(enemy) {
        let player = game.player;
        !player ||
          enemy.passive ||
          !enemy.alive ||
          (enemy.mode !== 'engage' &&
            (enemy.lastKnown.copy(player.pos),
            (enemy.mode = 'investigate'),
            (enemy.modeT = 10),
            (enemy.seeT = 1),
            (enemy.senseT = 0)),
          enemyContext.rally(enemy.pos, 20, player.pos, enemy));
      },
      fireBolt(
        rayOrigin,
        direction,
        // No effect today: the owning enemy the gull passes to fireBolt is never read; the bolt records
        // only its origin and direction (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
        unusedOwner,
      ) {
        let freeBolt = null;
        for (let j = 0; j < boltPool.length; j++)
          if (!boltPool[j].on) {
            freeBolt = boltPool[j];
            break;
          }
        if (freeBolt) {
          freeBolt.on = true;
          freeBolt.life = 1.3;
          freeBolt.pos.copy(rayOrigin);
          freeBolt.dir.copy(direction);
          freeBolt.from.copy(rayOrigin);
          freeBolt.len = 0;
        }
      },
      addWreck(wreck) {
        for (wreckList.push(wreck); wreckList.length > enemyTuning.maxWrecks; ) {
          let oldestWreck = wreckList.shift();
          if (oldestWreck.active) {
            oldestWreck.sink = 0.001;
          }
        }
      },
      retire(enemy) {
        enemy._deactivate();
        let enemyIndex = activeEnemies.indexOf(enemy);
        if (enemyIndex >= 0) {
          activeEnemies.splice(enemyIndex, 1);
        }
        enemyIndex = wreckList.indexOf(enemy);
        if (enemyIndex >= 0) {
          wreckList.splice(enemyIndex, 1);
        }
      },
    },
    gullRig = buildGullRig(),
    houndRig = buildHoundRig(),
    gullPool = [],
    houndPool = [];
  for (let gullIndex = 0; gullIndex < enemyTuning.poolGulls; gullIndex++) {
    let gullEnemy = createGullEnemy(enemyContext, gullRig, enemyMaterials, gullIndex);
    gullPool.push(gullEnemy);
    enemyGroup.add(gullEnemy.rig.group);
  }
  for (let houndIndex = 0; houndIndex < enemyTuning.poolHounds; houndIndex++) {
    let houndEnemy = createHoundEnemy(enemyContext, houndRig, enemyMaterials, houndIndex);
    houndPool.push(houndEnemy);
    enemyGroup.add(houndEnemy.rig.group);
  }
  let boltPool = [];
  for (let boltIndex = 0; boltIndex < enemyTuning.maxBolts; boltIndex++)
    boltPool.push({
      on: false,
      life: 0,
      len: 0,
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      from: new THREE.Vector3(),
    });
  let boltGeometry = new THREE.CylinderGeometry(0.016, 0.03, 1, 6, 1);
  boltGeometry.rotateX(Math.PI / 2);
  boltGeometry.translate(0, 0, -0.5);
  let boltEmissiveMaterial = game.mats.emissive(16738858, 14),
    boltMaterial =
      boltEmissiveMaterial && boltEmissiveMaterial.isMeshBasicMaterial
        ? boltEmissiveMaterial
        : new THREE.MeshBasicMaterial({ color: new THREE.Color(16738858).multiplyScalar(14) }),
    boltMesh = new THREE.InstancedMesh(boltGeometry, boltMaterial, enemyTuning.maxBolts);
  boltMesh.frustumCulled = false;
  boltMesh.castShadow = false;
  boltMesh.receiveShadow = false;
  boltMesh.count = 0;
  boltMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  enemyGroup.add(boltMesh);
  let impactInfo = {
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    dist: 0,
    surface: 'concrete',
    enemy: null,
    part: null,
    dir: new THREE.Vector3(),
    from: 'enemy',
  };
  function updateBolts(deltaTime) {
    let player = game.player,
      drawnBoltCount = 0;
    for (let boltIndex = 0; boltIndex < boltPool.length; boltIndex++) {
      let bolt = boltPool[boltIndex];
      if (!bolt.on) continue;
      let boltTravel = enemyTuning.gull.boltSpeed * deltaTime;
      bolt.life -= deltaTime;
      let worldHit = game.physics.raycast(bolt.pos, bolt.dir, boltTravel),
        hitDistance = worldHit ? worldHit.dist : boltTravel,
        boltHitsPlayer = false;
      if (
        (player &&
          player.alive !== false &&
          (boltTravelledPointVector.copy(bolt.pos).addScaledVector(bolt.dir, hitDistance),
          playerChestPointVector.set(player.pos.x, player.pos.y + 0.35, player.pos.z),
          playerHeadPointVector.set(player.pos.x, player.pos.y + (player.crouching ? 1 : 1.5), player.pos.z),
          squaredDistanceBetweenSegments(
            bolt.pos,
            boltTravelledPointVector,
            playerChestPointVector,
            playerHeadPointVector,
          ) <
            0.36 * 0.36 && (boltHitsPlayer = true)),
        boltHitsPlayer)
      ) {
        player.damage(enemyTuning.gull.boltDamage, bolt.from);
        bolt.on = false;
        continue;
      }
      if (worldHit) {
        impactInfo.point.copy(worldHit.point);
        impactInfo.normal.copy(worldHit.normal);
        impactInfo.dist = worldHit.dist;
        impactInfo.surface = worldHit.surface;
        impactInfo.dir.copy(bolt.dir);
        game.events.emit('impact', impactInfo);
        bolt.on = false;
        continue;
      }
      if (bolt.life <= 0) {
        bolt.on = false;
        continue;
      }
      bolt.pos.addScaledVector(bolt.dir, boltTravel);
      bolt.len = Math.min(1.5, bolt.len + boltTravel);
      boltInstanceRotationQuaternion.setFromUnitVectors(boltForwardAxisVector, bolt.dir);
      boltInstanceScaleVector.set(1, 1, Math.max(0.2, bolt.len));
      boltInstanceMatrix.compose(bolt.pos, boltInstanceRotationQuaternion, boltInstanceScaleVector);
      boltMesh.setMatrixAt(drawnBoltCount++, boltInstanceMatrix);
    }
    if (drawnBoltCount || boltMesh.count) {
      boltMesh.count = drawnBoltCount;
      boltMesh.instanceMatrix.needsUpdate = true;
    }
  }
  let searchlight = null,
    searchlightAcquired = false,
    searchlightRetargetTimer = 0,
    searchlightPosition = new THREE.Vector3(),
    searchlightStrength = 0;
  function updateGullSearchlight(deltaTime) {
    if (!searchlightAcquired) {
      searchlightAcquired = true;
      try {
        searchlight =
          game.render && game.render.lightPool && game.render.lightPool.acquire
            ? game.render.lightPool.acquire()
            : null;
      } catch {
        searchlight = null;
      }
      if (searchlight && searchlight.light) {
        searchlight.light.color.setRGB(1, 0.9, 0.75);
        searchlight.light.distance = 9;
      }
    }
    if (!searchlight || !searchlight.light) return;
    let nearestGull = null,
      nearestDistanceSquared = 3600,
      cameraPosition = game.camera ? game.camera.position : null;
    for (let gull of activeEnemies) {
      if (gull.type !== 'gull' || !gull.alive) continue;
      let gullDistanceSquared = cameraPosition ? gull.pos.distanceToSquared(cameraPosition) : 0;
      if (gullDistanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = gullDistanceSquared;
        nearestGull = gull;
      }
    }
    let targetIntensity = 0;
    if (nearestGull) {
      if (((searchlightRetargetTimer -= deltaTime), searchlightRetargetTimer <= 0)) {
        searchlightRetargetTimer = 0.1;
        let searchlightAimYaw = nearestGull.yaw + nearestGull.gy,
          cosPitch = Math.cos(nearestGull.gp);
        gullSearchlightDirectionVector
          .set(
            Math.sin(searchlightAimYaw) * cosPitch,
            -Math.sin(nearestGull.gp),
            Math.cos(searchlightAimYaw) * cosPitch,
          )
          .normalize();
        let searchlightProbeHit = game.physics.raycast(nearestGull.sensor, gullSearchlightDirectionVector, 14);
        searchlightPosition
          .copy(nearestGull.sensor)
          .addScaledVector(gullSearchlightDirectionVector, (searchlightProbeHit ? searchlightProbeHit.dist : 8) - 0.6);
        searchlightStrength = searchlightProbeHit ? 1 : 0.3;
      }
      targetIntensity = 26 * searchlightStrength;
      searchlight.light.position.lerp(searchlightPosition, 1 - Math.exp(-12 * deltaTime));
    }
    searchlight.light.intensity += (targetIntensity - searchlight.light.intensity) * (1 - Math.exp(-8 * deltaTime));
  }
  let nextEnemyId = 1,
    noiseCooldown = 0,
    enemiesApi = {
      list: activeEnemies,
      TUNE: enemyTuning,
      spawn(enemyType, spawnPosition, options = {}) {
        let enemyPool = enemyType === 'gull' ? gullPool : enemyType === 'hound' ? houndPool : null;
        if (!enemyPool) return null;
        let spareEnemy = null;
        for (let pooledEnemy of enemyPool)
          if (!pooledEnemy.active) {
            spareEnemy = pooledEnemy;
            break;
          }
        if (!spareEnemy && enemyType === 'hound' && wreckList.length) {
          let retiredWreck = wreckList[0];
          enemyContext.retire(retiredWreck);
          spareEnemy = retiredWreck;
        }
        return spareEnemy
          ? ((spareEnemy.id = nextEnemyId++),
            activeEnemies.push(spareEnemy),
            spareEnemy._activate(spawnPosition, options),
            game.events.emit('enemy:spawn', { enemy: spareEnemy }),
            spareEnemy)
          : null;
      },
      raycast(rayOrigin, direction, maxDistance = 300) {
        let nearestHit = null;
        for (let j = 0; j < activeEnemies.length; j++) {
          let enemy = activeEnemies[j];
          if (!enemy.alive) continue;
          let enemyDeltaX = enemy.pos.x - rayOrigin.x,
            enemyDeltaY = enemy.pos.y + (enemy.type === 'hound' ? 0.6 : 0) - rayOrigin.y,
            enemyDeltaZ = enemy.pos.z - rayOrigin.z,
            forwardProjection = enemyDeltaX * direction.x + enemyDeltaY * direction.y + enemyDeltaZ * direction.z;
          forwardProjection < -1.5 ||
            forwardProjection > maxDistance + 1.5 ||
            enemyDeltaX * enemyDeltaX +
              enemyDeltaY * enemyDeltaY +
              enemyDeltaZ * enemyDeltaZ -
              forwardProjection * forwardProjection >
              1.7 ||
            (nearestHit ||
              (nearestHit = {
                dist: 1 / 0,
                point: new THREE.Vector3(),
                normal: new THREE.Vector3(),
                enemy: null,
                part: 'body',
              }),
            enemy._raycast(rayOrigin, direction, maxDistance, nearestHit));
        }
        return nearestHit && nearestHit.enemy ? nearestHit : null;
      },
      aliveCount() {
        let aliveCount = 0;
        for (let enemy of activeEnemies) {
          if (enemy.alive) {
            aliveCount++;
          }
        }
        return aliveCount;
      },
      clear() {
        for (let gullEnemy of gullPool) {
          if (gullEnemy.active) {
            gullEnemy._deactivate();
          }
        }
        for (let houndEnemy of houndPool) {
          if (houndEnemy.active) {
            houndEnemy._deactivate();
          }
        }
        activeEnemies.length = 0;
        wreckList.length = 0;
        enemyContext.tokens = 0;
        for (let bolt of boltPool) bolt.on = false;
        boltMesh.count = 0;
        if (searchlight && searchlight.light) {
          searchlight.light.intensity = 0;
        }
      },
      alert(noisePos, alertRadius = 40) {
        for (let otherEnemy of activeEnemies)
          !otherEnemy.alive ||
            otherEnemy.passive ||
            otherEnemy.mode === 'engage' ||
            otherEnemy.pos.distanceToSquared(noisePos) > alertRadius * alertRadius ||
            (otherEnemy.lastKnown.copy(noisePos),
            (otherEnemy.lastKnown.y = Math.max(0, noisePos.y - 1.6)),
            otherEnemy.mode === 'patrol' && game.events.emit('enemy:alert', { enemy: otherEnemy, noise: true }),
            (otherEnemy.mode = 'investigate'),
            (otherEnemy.modeT = 9 + random() * 4));
      },
      update(deltaTime) {
        if (deltaTime <= 0) return;
        if (deltaTime > 0.05) {
          deltaTime = 0.05;
        }
        enemyContext.t += deltaTime;
        noiseCooldown -= deltaTime;
        let player = game.player;
        if (player) {
          let playerPlanarSpeed = player.vel ? Math.hypot(player.vel.x, player.vel.z) : player.speed || 0;
          enemyContext.playerSpeed += (playerPlanarSpeed - enemyContext.playerSpeed) * (1 - Math.exp(-6 * deltaTime));
        }
        for (let enemyIndex = activeEnemies.length - 1; enemyIndex >= 0; enemyIndex--)
          activeEnemies[enemyIndex]._update(deltaTime);
        updateBolts(deltaTime);
        updateGullSearchlight(deltaTime);
      },
      debug: {
        ctx: enemyContext,
        gulls: gullPool,
        hounds: houndPool,
        wrecks: wreckList,
        bolts: boltPool,
        mats: enemyMaterials,
        tris: { gull: gullRig.tris + gullRig.extra.tris, hound: houndRig.tris },
      },
    };
  return (
    game.events.on('weapon:fire', (fireEvent) => {
      if (noiseCooldown > 0) return;
      noiseCooldown = 0.3;
      let fireOrigin = (fireEvent && (fireEvent.origin || fireEvent.muzzle)) || (game.player && game.player.pos);
      if (fireOrigin) {
        enemiesApi.alert(fireOrigin, enemyTuning.hearRadius);
      }
    }),
    game.events.on('explosion', (explosionEvent) => {
      if (explosionEvent && explosionEvent.pos) {
        enemiesApi.alert(explosionEvent.pos, 30);
      }
    }),
    game.events.on('game:state', (stateEvent) => {
      if (stateEvent && stateEvent.state === 'title') {
        enemiesApi.clear();
      }
    }),
    enemiesApi
  );
}
var segmentOneDirectionVector = new THREE.Vector3(),
  segmentTwoDirectionVector = new THREE.Vector3(),
  segmentOffsetVector = new THREE.Vector3();
function squaredDistanceBetweenSegments(segmentOneStart, segmentOneEnd, segmentTwoStart, segmentTwoEnd) {
  segmentOneDirectionVector.copy(segmentOneEnd).sub(segmentOneStart);
  segmentTwoDirectionVector.copy(segmentTwoEnd).sub(segmentTwoStart);
  segmentOffsetVector.copy(segmentOneStart).sub(segmentTwoStart);
  let segmentOneLengthSquared = segmentOneDirectionVector.dot(segmentOneDirectionVector),
    segmentTwoLengthSquared = segmentTwoDirectionVector.dot(segmentTwoDirectionVector),
    offsetProjection = segmentTwoDirectionVector.dot(segmentOffsetVector),
    paramOnSegmentOne,
    paramOnSegmentTwo;
  if (segmentOneLengthSquared <= 1e-9 && segmentTwoLengthSquared <= 1e-9)
    return segmentOffsetVector.dot(segmentOffsetVector);
  if (segmentOneLengthSquared <= 1e-9) {
    paramOnSegmentOne = 0;
    paramOnSegmentTwo = Math.min(1, Math.max(0, offsetProjection / segmentTwoLengthSquared));
  } else {
    let segmentOneOffsetDot = segmentOneDirectionVector.dot(segmentOffsetVector);
    if (segmentTwoLengthSquared <= 1e-9) {
      paramOnSegmentTwo = 0;
      paramOnSegmentOne = Math.min(1, Math.max(0, -segmentOneOffsetDot / segmentOneLengthSquared));
    } else {
      let segmentDirectionDot = segmentOneDirectionVector.dot(segmentTwoDirectionVector),
        denominator = segmentOneLengthSquared * segmentTwoLengthSquared - segmentDirectionDot * segmentDirectionDot;
      paramOnSegmentOne =
        denominator > 1e-9
          ? Math.min(
              1,
              Math.max(
                0,
                (segmentDirectionDot * offsetProjection - segmentOneOffsetDot * segmentTwoLengthSquared) / denominator,
              ),
            )
          : 0;
      paramOnSegmentTwo = (segmentDirectionDot * paramOnSegmentOne + offsetProjection) / segmentTwoLengthSquared;
      if (paramOnSegmentTwo < 0) {
        paramOnSegmentTwo = 0;
        paramOnSegmentOne = Math.min(1, Math.max(0, -segmentOneOffsetDot / segmentOneLengthSquared));
      } else if (paramOnSegmentTwo > 1) {
        paramOnSegmentTwo = 1;
        paramOnSegmentOne = Math.min(
          1,
          Math.max(0, (segmentDirectionDot - segmentOneOffsetDot) / segmentOneLengthSquared),
        );
      }
    }
  }
  let closestOffsetX =
      segmentOffsetVector.x +
      segmentOneDirectionVector.x * paramOnSegmentOne -
      segmentTwoDirectionVector.x * paramOnSegmentTwo,
    closestOffsetY =
      segmentOffsetVector.y +
      segmentOneDirectionVector.y * paramOnSegmentOne -
      segmentTwoDirectionVector.y * paramOnSegmentTwo,
    closestOffsetZ =
      segmentOffsetVector.z +
      segmentOneDirectionVector.z * paramOnSegmentOne -
      segmentTwoDirectionVector.z * paramOnSegmentTwo;
  return closestOffsetX * closestOffsetX + closestOffsetY * closestOffsetY + closestOffsetZ * closestOffsetZ;
}
export async function showcaseEnemies(game) {
  let enemies = await createEnemies(game);
  game.enemies = enemies;
  let makeVector = (posX, posY, posZ) => new THREE.Vector3(posX, posY, posZ),
    // Developer-only URL setting: eshow picks which enemies the enemy showcase assembles
    // (gull, hound, fight, dead, or both).
    showcaseMode = game.params.eshow || 'both',
    cameraPosition = [3, 1.45, 3.9],
    cameraTarget = [0.5, 0.95, 0],
    warmupSeconds = 2.6;
  if (showcaseMode === 'gull') {
    enemies.spawn('gull', makeVector(0, 1.6, 0), { passive: true, hover: 1.6, patrolRadius: 0.02, yaw: 0.7 });
    cameraPosition = [1.25, 1.95, 1.45];
    cameraTarget = [0, 1.52, 0];
    warmupSeconds = 1.2;
  } else if (showcaseMode === 'hound') {
    enemies.spawn('hound', makeVector(0, 0, 0), {
      passive: true,
      yaw: 0.9,
      patrolLine: [makeVector(1.6, 0, 1.3), makeVector(-1.6, 0, -1.3)],
    });
    cameraPosition = [2.1, 1, 2.3];
    cameraTarget = [0.5, 0.62, 0.4];
    warmupSeconds = 1.25;
  } else if (showcaseMode === 'fight') {
    enemies.spawn('hound', makeVector(-7, 0, -9), { state: 'alert' });
    enemies.spawn('hound', makeVector(8, 0, -7), { state: 'alert' });
    enemies.spawn('hound', makeVector(0, 0, -14), { state: 'alert' });
    enemies.spawn('gull', makeVector(-5, 6, -13), { state: 'alert' });
    enemies.spawn('gull', makeVector(9, 6, -11), { state: 'alert' });
    cameraPosition = [5, 2.6, 10];
    cameraTarget = [0, 2.2, -5];
    warmupSeconds = 7;
  } else if (showcaseMode === 'dead') {
    let deadHound = enemies.spawn('hound', makeVector(0, 0, 0), { passive: true, yaw: 0.8 }),
      deadGull = enemies.spawn('gull', makeVector(-1.6, 3.4, -0.5), { passive: true, hover: 3.4, patrolRadius: 0.02 });
    enemies.spawn('hound', makeVector(2.2, 0, -1.6), {
      passive: true,
      yaw: -0.6,
      patrolLine: [makeVector(2.2, 0, -1.6), makeVector(3.4, 0, -3)],
    });
    for (let warmupStep = 0; warmupStep < 30; warmupStep++) enemies.update(1 / 60);
    deadHound.damage(999, deadHound.pos, makeVector(0.6, 0, -0.8), 'body');
    for (let warmupStep = 0; warmupStep < 110; warmupStep++) enemies.update(1 / 60);
    deadGull.damage(999, deadGull.pos, makeVector(0, 0, 1), 'body');
    cameraPosition = [2.6, 1.3, 3.2];
    cameraTarget = [0, 0.5, 0];
    warmupSeconds = 0.42;
  } else {
    enemies.spawn('gull', makeVector(-0.9, 2.2, -0.2), { passive: true, hover: 2.2, patrolRadius: 0.25, yaw: 0.5 });
    enemies.spawn('hound', makeVector(0.2, 0, 0.6), {
      passive: true,
      yaw: 1.2,
      patrolLine: [makeVector(2.6, 0, 1.2), makeVector(-1.8, 0, 0.2)],
    });
  }
  // Developer-only URL setting: epre overrides the showcase warm-up length in seconds.
  if (game.params.epre != null) {
    warmupSeconds = +game.params.epre;
  }
  for (let warmupStep = 0, warmupFrames = Math.round(warmupSeconds * 60); warmupStep < warmupFrames; warmupStep++)
    enemies.update(1 / 60);
  // Developer-only URL setting: efreeze stops the showcase from updating after the warm-up.
  let frozen = !!game.params.efreeze;
  return {
    cam: cameraPosition,
    target: cameraTarget,
    update(deltaTime) {
      frozen || enemies.update(deltaTime);
    },
  };
}

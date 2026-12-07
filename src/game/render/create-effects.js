// decal pool, fx helpers, createEffects and showcaseEffects
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  DebrisChunkPool,
  EjectedShellPool,
  ParticlePool,
  TracerPool,
  additiveAtlasColumns,
  additiveAtlasRows,
  additiveFrameDroplet,
  additiveFrameFirePuff,
  additiveFrameJetFlame,
  additiveFrameRing,
  additiveFrameSoftDot,
  additiveFrameStarburst,
  additiveFrameStreak,
  createAdditiveSpriteAtlasTexture,
  createImpactDecalAtlas,
  createInstancedQuadBatch,
  createSmokeAtlasTexture,
  decalAtlasFrames,
  particleGroundBounceFlag,
  particleGroundKillFlag,
  smokeAtlasColumns,
  smokeAtlasRows,
} from './particle-systems.js';
import { beveledBoxGeometry, skyColors, sunLight } from '../core/game-core.js';

var defaultDecalSizes = {
    bullet_metal: 0.25,
    bullet_concrete: 0.34,
    bullet_wood: 0.24,
    scorch: 2.4,
    soot: 0.3,
    bullet_glass: 0.3,
  },
  decalFadeOutCount = 14,
  DecalPool = class {
    constructor(game, capacity = 160) {
      this.cap = capacity;
      this.next = 0;
      this.count = 0;
      let atlas = (this.atlas = createImpactDecalAtlas(256)),
        geometry = new THREE.BufferGeometry();
      this.pos = new THREE.BufferAttribute(new Float32Array(capacity * 12), 3);
      this.pos.setUsage(THREE.DynamicDrawUsage);
      this.nor = new THREE.BufferAttribute(new Float32Array(capacity * 12), 3);
      this.nor.setUsage(THREE.DynamicDrawUsage);
      this.uv = new THREE.BufferAttribute(new Float32Array(capacity * 8), 2);
      this.uv.setUsage(THREE.DynamicDrawUsage);
      this.col = new THREE.BufferAttribute(new Float32Array(capacity * 16), 4);
      this.col.setUsage(THREE.DynamicDrawUsage);
      this.baseA = new Float32Array(capacity);
      geometry.setAttribute('position', this.pos);
      geometry.setAttribute('normal', this.nor);
      geometry.setAttribute('uv', this.uv);
      geometry.setAttribute('color', this.col);
      let indices = new Uint16Array(capacity * 6);
      for (let slotIndex = 0; slotIndex < capacity; slotIndex++) {
        let vertexBase = slotIndex * 4,
          indexBase = slotIndex * 6;
        indices[indexBase] = vertexBase;
        indices[indexBase + 1] = vertexBase + 1;
        indices[indexBase + 2] = vertexBase + 2;
        indices[indexBase + 3] = vertexBase;
        indices[indexBase + 4] = vertexBase + 2;
        indices[indexBase + 5] = vertexBase + 3;
      }
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      let material = new THREE.MeshStandardMaterial({
        map: atlas.map,
        roughnessMap: atlas.orm,
        metalnessMap: atlas.orm,
        roughness: 1,
        metalness: 1,
        transparent: true,
        vertexColors: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      if (atlas.nrm) {
        material.normalMap = atlas.nrm;
        material.normalScale = new THREE.Vector2(1, 1);
      }
      material.name = 'fx_decals';
      let mesh = (this.mesh = new THREE.Mesh(geometry, material));
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.renderOrder = -5;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'fx_decals';
      mesh.visible = false;
      this.uvs = {};
      for (let decalName in decalAtlasFrames)
        this.uvs[decalName] = decalAtlasFrames[decalName].map((frameIndex) => atlas.uv(frameIndex));
    }
    clear() {
      this.col.array.fill(0);
      this.pos.array.fill(0);
      this.col.needsUpdate = this.pos.needsUpdate = true;
      this.next = 0;
      this.count = 0;
      this.mesh.visible = false;
    }
    add(position, normal, decalName, size, brightness = 1, alpha = 1) {
      let uvCandidates = this.uvs[decalName] || this.uvs.bullet_concrete,
        uvRect = uvCandidates[(Math.random() * uvCandidates.length) | 0],
        halfSize = (size || defaultDecalSizes[decalName] || 0.25) * (0.85 + Math.random() * 0.3) * 0.5,
        slotIndex = this.next;
      this.next = (slotIndex + 1) % this.cap;
      if (this.count < this.cap) {
        this.count++;
      }
      let normalX = normal.x,
        normalY = normal.y,
        normalZ = normal.z,
        normalLength = Math.hypot(normalX, normalY, normalZ) || 1;
      normalX /= normalLength;
      normalY /= normalLength;
      normalZ /= normalLength;
      let perpX, perpY, perpZ;
      if (Math.abs(normalY) > 0.9) {
        perpX = 1;
        perpY = 0;
        perpZ = 0;
      } else {
        perpX = -normalZ;
        perpY = 0;
        perpZ = normalX;
      }
      let normalDot = perpX * normalX + perpY * normalY + perpZ * normalZ;
      perpX -= normalX * normalDot;
      perpY -= normalY * normalDot;
      perpZ -= normalZ * normalDot;
      let perpLength = Math.hypot(perpX, perpY, perpZ) || 1;
      perpX /= perpLength;
      perpY /= perpLength;
      perpZ /= perpLength;
      let binormalX = normalY * perpZ - normalZ * perpY,
        binormalY = normalZ * perpX - normalX * perpZ,
        binormalZ = normalX * perpY - normalY * perpX,
        spinAngle = decalName === 'bullet_wood' ? (Math.random() - 0.5) * 0.3 : Math.random() * 6.283,
        cosSpin = Math.cos(spinAngle),
        sinSpin = Math.sin(spinAngle),
        rightX = (perpX * cosSpin + binormalX * sinSpin) * halfSize,
        rightY = (perpY * cosSpin + binormalY * sinSpin) * halfSize,
        rightZ = (perpZ * cosSpin + binormalZ * sinSpin) * halfSize,
        upX = (binormalX * cosSpin - perpX * sinSpin) * halfSize,
        upY = (binormalY * cosSpin - perpY * sinSpin) * halfSize,
        upZ = (binormalZ * cosSpin - perpZ * sinSpin) * halfSize,
        surfaceOffset = 0.004 + (slotIndex % 7) * 3e-4,
        centerX = position.x + normalX * surfaceOffset,
        centerY = position.y + normalY * surfaceOffset,
        centerZ = position.z + normalZ * surfaceOffset,
        positions = this.pos.array,
        normals = this.nor.array,
        uvs = this.uv.array,
        colors = this.col.array,
        posBase = slotIndex * 12;
      positions[posBase] = centerX - rightX - upX;
      positions[posBase + 1] = centerY - rightY - upY;
      positions[posBase + 2] = centerZ - rightZ - upZ;
      positions[posBase + 3] = centerX + rightX - upX;
      positions[posBase + 4] = centerY + rightY - upY;
      positions[posBase + 5] = centerZ + rightZ - upZ;
      positions[posBase + 6] = centerX + rightX + upX;
      positions[posBase + 7] = centerY + rightY + upY;
      positions[posBase + 8] = centerZ + rightZ + upZ;
      positions[posBase + 9] = centerX - rightX + upX;
      positions[posBase + 10] = centerY - rightY + upY;
      positions[posBase + 11] = centerZ - rightZ + upZ;
      for (let cornerIndex = 0; cornerIndex < 4; cornerIndex++) {
        normals[posBase + cornerIndex * 3] = normalX;
        normals[posBase + cornerIndex * 3 + 1] = normalY;
        normals[posBase + cornerIndex * 3 + 2] = normalZ;
      }
      posBase = slotIndex * 8;
      uvs[posBase] = uvRect[0];
      uvs[posBase + 1] = uvRect[1];
      uvs[posBase + 2] = uvRect[2];
      uvs[posBase + 3] = uvRect[1];
      uvs[posBase + 4] = uvRect[2];
      uvs[posBase + 5] = uvRect[3];
      uvs[posBase + 6] = uvRect[0];
      uvs[posBase + 7] = uvRect[3];
      posBase = slotIndex * 16;
      this.baseA[slotIndex] = alpha;
      for (let cornerIndex = 0; cornerIndex < 4; cornerIndex++) {
        colors[posBase + cornerIndex * 4] = brightness;
        colors[posBase + cornerIndex * 4 + 1] = brightness;
        colors[posBase + cornerIndex * 4 + 2] = brightness;
        colors[posBase + cornerIndex * 4 + 3] = alpha;
      }
      if (this.count >= this.cap)
        for (let fadeIndex = 0; fadeIndex < decalFadeOutCount; fadeIndex++) {
          let fadeSlot = (this.next + fadeIndex) % this.cap,
            fadeAlpha = (this.baseA[fadeSlot] * (fadeIndex + 1)) / (decalFadeOutCount + 1),
            colorBase = fadeSlot * 16;
          colors[colorBase + 3] = colors[colorBase + 7] = colors[colorBase + 11] = colors[colorBase + 15] = fadeAlpha;
        }
      this.pos.needsUpdate = this.nor.needsUpdate = this.uv.needsUpdate = this.col.needsUpdate = true;
      this.mesh.visible = true;
    }
  };
var litParticleCapacity = 1400,
  additiveParticleCapacity = 3200,
  fxRandom = Math.random,
  fxRandomBetween = (low, high) => low + (high - low) * Math.random(),
  fxScratchDirection = new THREE.Vector3(),
  fxScratchNormal = new THREE.Vector3(),
  fxReflectionScratch = new THREE.Vector3(),
  fxRandomOffsetScratch = new THREE.Vector3(),
  fxScratchPoint = new THREE.Vector3(),
  fxScratchFloorPoint = new THREE.Vector3(),
  fxUpDirection = new THREE.Vector3(0, 1, 0),
  fxDownDirection = new THREE.Vector3(0, -1, 0),
  fxScratchColor = new THREE.Color(),
  fxScratchRgb = [1, 1, 1];
function resolveFxColor(color, red, green, blue) {
  return (
    color == null
      ? ((fxScratchRgb[0] = red), (fxScratchRgb[1] = green), (fxScratchRgb[2] = blue))
      : Array.isArray(color)
        ? ((fxScratchRgb[0] = color[0]), (fxScratchRgb[1] = color[1]), (fxScratchRgb[2] = color[2]))
        : color.isColor
          ? ((fxScratchRgb[0] = color.r), (fxScratchRgb[1] = color.g), (fxScratchRgb[2] = color.b))
          : (fxScratchColor.set(color),
            (fxScratchRgb[0] = fxScratchColor.r),
            (fxScratchRgb[1] = fxScratchColor.g),
            (fxScratchRgb[2] = fxScratchColor.b)),
    fxScratchRgb
  );
}
function randomPointInSphere(center, radius, result) {
  let randX = fxRandom() * 2 - 1,
    randY = fxRandom() * 2 - 1,
    randZ = fxRandom() * 2 - 1,
    randLength = Math.hypot(randX, randY, randZ) || 1,
    offsetDistance = (radius * Math.cbrt(fxRandom())) / randLength;
  result.set(center.x + randX * offsetDistance, center.y + randY * offsetDistance, center.z + randZ * offsetDistance);
  let resultLength = result.length();
  return (resultLength < 1e-4 ? result.copy(center) : result.multiplyScalar(1 / resultLength), result);
}
export async function createEffects(game) {
  let scene = game.scene || (game.render && game.render.scene),
    wind = new THREE.Vector3(-0.8, 0, 0.3),
    sunAmbient = new THREE.Vector3(sunLight.color.r, sunLight.color.g, sunLight.color.b).multiplyScalar(
      (sunLight.intensity / Math.PI) * 0.9,
    ),
    ambientHigh = new THREE.Vector3(
      skyColors.zenith.r * 0.6 + skyColors.horizonAway.r * 0.5 + skyColors.fog.r * 0.25,
      skyColors.zenith.g * 0.6 + skyColors.horizonAway.g * 0.5 + skyColors.fog.g * 0.25,
      skyColors.zenith.b * 0.6 + skyColors.horizonAway.b * 0.5 + skyColors.fog.b * 0.25,
    ),
    ambientLow = new THREE.Vector3(
      skyColors.horizonAway.r * 0.3 + skyColors.fog.r * 0.14,
      skyColors.horizonAway.g * 0.3 + skyColors.fog.g * 0.14,
      skyColors.horizonAway.b * 0.3 + skyColors.fog.b * 0.14,
    ),
    litBatch = createInstancedQuadBatch(game, litParticleCapacity, {
      lit: true,
      tex: createSmokeAtlasTexture(128),
      cols: smokeAtlasColumns,
      rows: smokeAtlasRows,
      renderOrder: 10,
      sun: sunAmbient,
      sunDir: sunLight.dir.clone().normalize(),
      ambLo: ambientLow,
      ambHi: ambientHigh,
    }),
    additiveBatch = createInstancedQuadBatch(game, additiveParticleCapacity, {
      lit: false,
      tex: createAdditiveSpriteAtlasTexture(128),
      cols: additiveAtlasColumns,
      rows: additiveAtlasRows,
      renderOrder: 20,
    }),
    litParticles = new ParticlePool(litParticleCapacity, true),
    additiveParticles = new ParticlePool(additiveParticleCapacity - 160, false),
    tracers = new TracerPool(48),
    debris = new DebrisChunkPool(game, 256),
    shells = new EjectedShellPool(game, 60),
    decals = new DecalPool(game, 160),
    root = new THREE.Group();
  root.name = 'fx';
  root.add(decals.mesh, debris.mesh, shells.mesh, litBatch.mesh, additiveBatch.mesh);
  scene.add(root);
  let elapsedTime = 0,
    lastFlashTime = -1,
    lastTracerTrail = -1,
    getLightPool = () => game.render && game.render.lightPool,
    flash = (position, color, intensity, radius, duration) => {
      let lightPool = getLightPool();
      if (lightPool) {
        lightPool.flash(position, color, intensity, radius, duration);
      }
    };
  function getSunShade(rayOrigin, direction) {
    let physics = game.physics;
    if (!physics || !physics.raycast) return 1;
    fxScratchPoint.copy(rayOrigin);
    if (direction) {
      fxScratchPoint.addScaledVector(direction, 0.08);
    }
    fxScratchPoint.y += 0.03;
    let hit = null;
    try {
      hit = physics.raycast(fxScratchPoint, sunLight.dir, 90);
    } catch {
      hit = null;
    }
    return hit ? 0.2 : 1;
  }
  function floorHeightAt(position) {
    let physics = game.physics;
    if (!physics || !physics.raycast) return 0;
    fxScratchPoint.copy(position);
    fxScratchPoint.y += 0.1;
    let hit = null;
    try {
      hit = physics.raycast(fxScratchPoint, fxDownDirection, 12);
    } catch {
      hit = null;
    }
    return hit ? hit.point.y : -50;
  }
  function emitSmoke(
    posX,
    posY,
    posZ,
    velX,
    velY,
    velZ,
    life,
    size0,
    size1,
    colorR,
    colorG,
    colorB,
    alpha,
    shade,
    drag,
    grav,
    wind,
    frame,
  ) {
    let particleIndex = litParticles.emit(posX, posY, posZ, velX, velY, velZ, life, size0, size1);
    return particleIndex < 0
      ? -1
      : ((litParticles.r[particleIndex] = colorR),
        (litParticles.g[particleIndex] = colorG),
        (litParticles.b[particleIndex] = colorB),
        (litParticles.a[particleIndex] = alpha),
        (litParticles.shade[particleIndex] = shade),
        (litParticles.drag[particleIndex] = drag),
        (litParticles.grav[particleIndex] = -grav),
        (litParticles.wind[particleIndex] = wind),
        (litParticles.turb[particleIndex] = 0.5),
        (litParticles.rot[particleIndex] = fxRandom() * 6.283),
        (litParticles.rotv[particleIndex] = (fxRandom() - 0.5) * 1.2),
        (litParticles.frame[particleIndex] = frame < 0 ? (fxRandom() * 6) | 0 : frame),
        (litParticles.fin[particleIndex] = 0.06),
        (litParticles.fout[particleIndex] = 0.3),
        (litParticles.sk[particleIndex] = 2.5),
        particleIndex);
  }
  function emitSpark(posX, posY, posZ, velX, velY, velZ, life, size0, size1, colorR, colorG, flags) {
    let particleIndex = additiveParticles.emit(posX, posY, posZ, velX, velY, velZ, life, size0, size0 * 0.5);
    return particleIndex < 0
      ? -1
      : ((additiveParticles.mode[particleIndex] = 1),
        (additiveParticles.frame[particleIndex] = additiveFrameStreak),
        (additiveParticles.stretch[particleIndex] = 0.03),
        (additiveParticles.grav[particleIndex] = 9.81),
        (additiveParticles.drag[particleIndex] = 0.9),
        (additiveParticles.ramp[particleIndex] = 1),
        (additiveParticles.r[particleIndex] = size1 * 0.6),
        (additiveParticles.g[particleIndex] = colorR * 0.6),
        (additiveParticles.b[particleIndex] = colorG * 0.6),
        (additiveParticles.fout[particleIndex] = 0.55),
        (additiveParticles.flags[particleIndex] = flags),
        (additiveParticles.sk[particleIndex] = 1),
        particleIndex);
  }
  function emitSparkBurst(
    position,
    normal,
    count,
    speedMin,
    speedMax,
    spread,
    lifeMin,
    lifeMax,
    colorR,
    colorG,
    colorB,
    flags,
  ) {
    for (let sparkIndex = 0; sparkIndex < count; sparkIndex++) {
      randomPointInSphere(normal, spread, fxRandomOffsetScratch);
      let speed = fxRandomBetween(speedMin, speedMax) * (0.35 + 0.65 * fxRandom());
      emitSpark(
        position.x,
        position.y,
        position.z,
        fxRandomOffsetScratch.x * speed,
        fxRandomOffsetScratch.y * speed,
        fxRandomOffsetScratch.z * speed,
        fxRandomBetween(lifeMin, lifeMax),
        fxRandomBetween(0.01, 0.02),
        colorR * fxRandomBetween(0.6, 1.2),
        colorG * fxRandomBetween(0.6, 1.2),
        colorB,
        flags,
      );
    }
  }
  function emitGlow(posX, posY, posZ, life, size0, size1, colorR, colorG, colorB, frame) {
    let particleIndex = additiveParticles.emit(posX, posY, posZ, 0, 0, 0, life, size0, size1);
    return particleIndex < 0
      ? -1
      : ((additiveParticles.frame[particleIndex] = frame),
        (additiveParticles.r[particleIndex] = colorR),
        (additiveParticles.g[particleIndex] = colorG),
        (additiveParticles.b[particleIndex] = colorB),
        (additiveParticles.fout[particleIndex] = 0.2),
        (additiveParticles.rot[particleIndex] = fxRandom() * 6.283),
        (additiveParticles.sk[particleIndex] = 1.5),
        particleIndex);
  }
  function emitRing(posX, posY, posZ, life, size0, size1, colorR, colorG, colorB) {
    let particleIndex = additiveParticles.emit(posX, posY, posZ, 0, 0, 0, life, size0, size1);
    return particleIndex < 0
      ? -1
      : ((additiveParticles.mode[particleIndex] = 2),
        (additiveParticles.frame[particleIndex] = additiveFrameRing),
        (additiveParticles.r[particleIndex] = colorR),
        (additiveParticles.g[particleIndex] = colorG),
        (additiveParticles.b[particleIndex] = colorB),
        (additiveParticles.fout[particleIndex] = 0.15),
        (additiveParticles.fin[particleIndex] = 0.08),
        (additiveParticles.sk[particleIndex] = 2.2),
        (additiveParticles.rot[particleIndex] = fxRandom() * 6.283),
        particleIndex);
  }
  function emitDebrisBurst(
    position,
    normal,
    count,
    speedMin,
    speedMax,
    sizeXMin,
    sizeXMax,
    sizeYMin,
    sizeYMax,
    sizeZMin,
    sizeZMax,
    colorR,
    colorG,
    colorB,
    spread,
    floorHeight,
  ) {
    for (let chunkIndex = 0; chunkIndex < count; chunkIndex++) {
      randomPointInSphere(normal, spread, fxRandomOffsetScratch);
      let speed = fxRandomBetween(speedMin, speedMax),
        tintJitter = fxRandomBetween(0.8, 1.15);
      debris.add(
        position.x + fxRandomOffsetScratch.x * 0.02,
        position.y + fxRandomOffsetScratch.y * 0.02,
        position.z + fxRandomOffsetScratch.z * 0.02,
        fxRandomOffsetScratch.x * speed,
        fxRandomOffsetScratch.y * speed + 0.8,
        fxRandomOffsetScratch.z * speed,
        fxRandomBetween(sizeXMin, sizeXMax),
        fxRandomBetween(sizeYMin, sizeYMax),
        fxRandomBetween(sizeZMin, sizeZMax),
        colorR * tintJitter,
        colorG * tintJitter,
        colorB * tintJitter,
        fxRandomBetween(3.5, 6),
        floorHeight,
      );
    }
  }
  function emitSparks(position, normal, count = 12) {
    fxScratchNormal.copy(normal || fxUpDirection);
    if (fxScratchNormal.lengthSq() < 1e-6) {
      fxScratchNormal.copy(fxUpDirection);
    }
    fxScratchNormal.normalize();
    emitSparkBurst(position, fxScratchNormal, count, 5, 18, 0.6, 0.15, 0.5, 36, 22, 9, particleGroundBounceFlag);
    emitGlow(position.x, position.y, position.z, 0.05, 0.2, 0.35, 10, 6.5, 3, additiveFrameSoftDot);
  }
  function emitSmokePuff(position, options = {}) {
    let size = options.size || 1,
      life = options.life || 2.5,
      rise = options.rise === undefined ? 0.6 : options.rise,
      smokeColor = resolveFxColor(options.color, 0.32, 0.32, 0.33),
      velocity = options.vel,
      shade = getSunShade(position, null),
      count = options.count || 3;
    for (let smokeIndex = 0; smokeIndex < count; smokeIndex++)
      emitSmoke(
        position.x + (fxRandom() - 0.5) * 0.2 * size,
        position.y + (fxRandom() - 0.5) * 0.2 * size,
        position.z + (fxRandom() - 0.5) * 0.2 * size,
        (velocity ? velocity.x : 0) + (fxRandom() - 0.5) * 0.4,
        (velocity ? velocity.y : 0) + fxRandom() * 0.3,
        (velocity ? velocity.z : 0) + (fxRandom() - 0.5) * 0.4,
        life * fxRandomBetween(0.75, 1.2),
        size * 0.3,
        size * fxRandomBetween(1, 1.5),
        smokeColor[0],
        smokeColor[1],
        smokeColor[2],
        options.alpha || 0.4,
        shade,
        1.2,
        rise,
        1,
        -1,
      );
  }
  function emitDust(position, direction, scale = 1, colorR = 0.5, colorG = 0.48, colorB = 0.45) {
    fxScratchDirection.copy(direction || fxUpDirection);
    if (fxScratchDirection.lengthSq() < 1e-6) {
      fxScratchDirection.copy(fxUpDirection);
    }
    fxScratchDirection.normalize();
    let shade = getSunShade(position, fxScratchDirection);
    for (let dustIndex = 0; dustIndex < 8; dustIndex++) {
      randomPointInSphere(fxScratchDirection, 0.5, fxRandomOffsetScratch);
      let speed = fxRandomBetween(1, 4.5) * scale,
        jitter = fxRandomBetween(0.85, 1.1);
      emitSmoke(
        position.x + fxScratchDirection.x * 0.03,
        position.y + fxScratchDirection.y * 0.03,
        position.z + fxScratchDirection.z * 0.03,
        fxRandomOffsetScratch.x * speed,
        fxRandomOffsetScratch.y * speed,
        fxRandomOffsetScratch.z * speed,
        fxRandomBetween(0.5, 1.1),
        0.08 * scale,
        fxRandomBetween(0.35, 0.7) * scale,
        colorR * jitter,
        colorG * jitter,
        colorB * jitter,
        0.9,
        shade,
        3.5,
        0.15,
        0.6,
        dustIndex < 3 ? 7 : -1,
      );
    }
    for (let dustIndex = 0; dustIndex < 2; dustIndex++)
      emitSmoke(
        position.x + fxScratchDirection.x * 0.15,
        position.y + fxScratchDirection.y * 0.15,
        position.z + fxScratchDirection.z * 0.15,
        fxScratchDirection.x * 0.5 + (fxRandom() - 0.5) * 0.3,
        fxScratchDirection.y * 0.5 + 0.1,
        fxScratchDirection.z * 0.5 + (fxRandom() - 0.5) * 0.3,
        fxRandomBetween(2.2, 3.6),
        0.25 * scale,
        fxRandomBetween(0.9, 1.5) * scale,
        colorR,
        colorG,
        colorB,
        0.28,
        shade,
        1.5,
        0.1,
        1,
        -1,
      );
    return shade;
  }
  function emitDebris(position, options = {}) {
    let color;
    if (options.color !== undefined) color = resolveFxColor(options.color, 0.4, 0.4, 0.4);
    else if (options.mat) {
      let material = null;
      try {
        material = typeof options.mat == 'string' ? game.mats.get(options.mat) : options.mat;
      } catch {
        material = null;
      }
      color = resolveFxColor(material && material.color ? material.color : null, 0.4, 0.4, 0.4);
    } else color = resolveFxColor(null, 0.4, 0.39, 0.37);
    let colorR = color[0],
      colorG = color[1],
      colorB = color[2],
      size = options.size || 0.06,
      speed = options.speed || 5;
    fxScratchDirection.copy(options.normal || fxUpDirection).normalize();
    emitDebrisBurst(
      position,
      fxScratchDirection,
      Math.min(options.count || 6, 40),
      speed * 0.4,
      speed * 1.3,
      size * 0.4,
      size * 1.2,
      size * 0.3,
      size * 0.9,
      size * 0.4,
      size * 1.2,
      colorR,
      colorG,
      colorB,
      options.spread || 1,
      floorHeightAt(position),
    );
  }
  function emitSplash(position, scale = 1) {
    let shade = getSunShade(position, fxUpDirection),
      surfaceY = position.y;
    for (let sprayIndex = 0; sprayIndex < 5; sprayIndex++) {
      let spraySize = fxRandomBetween(0.35, 0.6) * scale,
        spraySlot = emitSmoke(
          position.x + (fxRandom() - 0.5) * 0.08 * scale,
          surfaceY + 0.1 * scale,
          position.z + (fxRandom() - 0.5) * 0.08 * scale,
          (fxRandom() - 0.5) * 0.5,
          fxRandomBetween(1.6, 2.8) * Math.sqrt(scale),
          (fxRandom() - 0.5) * 0.5,
          fxRandomBetween(0.4, 0.65),
          spraySize * 0.3,
          spraySize,
          0.72,
          0.78,
          0.84,
          0.95,
          shade,
          0.5,
          -7,
          0,
          6,
        );
      if (spraySlot >= 0) {
        litParticles.rot[spraySlot] = (fxRandom() - 0.5) * 0.3;
        litParticles.rotv[spraySlot] = 0;
        litParticles.turb[spraySlot] = 0;
        litParticles.sk[spraySlot] = 3;
        litParticles.fout[spraySlot] = 0.4;
      }
    }
    for (let puffIndex = 0; puffIndex < 2; puffIndex++)
      emitSmoke(
        position.x,
        surfaceY + 0.15 * scale,
        position.z,
        (fxRandom() - 0.5) * 0.6,
        0.5,
        (fxRandom() - 0.5) * 0.6,
        fxRandomBetween(0.7, 1.1),
        0.2 * scale,
        0.7 * scale,
        0.7,
        0.75,
        0.8,
        0.14,
        shade,
        2,
        0,
        0.8,
        -1,
      );
    let splashR = 1.9 * shade + 0.35,
      splashG = 1.5 * shade + 0.45,
      splashB = 1.05 * shade + 0.55,
      dropletCount = Math.round(14 * Math.min(scale, 1.6));
    for (let dropletIndex = 0; dropletIndex < dropletCount; dropletIndex++) {
      randomPointInSphere(fxUpDirection, 0.75, fxRandomOffsetScratch);
      let dropletSpeed = fxRandomBetween(1.5, 4.8) * Math.sqrt(scale),
        dropletSlot = additiveParticles.emit(
          position.x,
          surfaceY + 0.03,
          position.z,
          fxRandomOffsetScratch.x * dropletSpeed,
          Math.abs(fxRandomOffsetScratch.y) * dropletSpeed,
          fxRandomOffsetScratch.z * dropletSpeed,
          fxRandomBetween(0.5, 1),
          fxRandomBetween(0.012, 0.024),
          0.01,
        );
      if (dropletSlot >= 0) {
        additiveParticles.mode[dropletSlot] = 1;
        additiveParticles.frame[dropletSlot] = additiveFrameDroplet;
        additiveParticles.stretch[dropletSlot] = 0.012;
        additiveParticles.grav[dropletSlot] = 9.81;
        additiveParticles.drag[dropletSlot] = 0.4;
        additiveParticles.r[dropletSlot] = splashR;
        additiveParticles.g[dropletSlot] = splashG;
        additiveParticles.b[dropletSlot] = splashB;
        additiveParticles.fout[dropletSlot] = 0.7;
        additiveParticles.flags[dropletSlot] = particleGroundKillFlag;
        additiveParticles.sk[dropletSlot] = 1;
        additiveParticles.gy[dropletSlot] = surfaceY;
      }
    }
    emitRing(
      position.x,
      surfaceY + 0.012,
      position.z,
      0.9,
      0.12 * scale,
      1.5 * scale,
      0.3 * shade + 0.08,
      0.27 * shade + 0.09,
      0.22 * shade + 0.1,
    );
    let ringIndex = emitRing(
      position.x,
      surfaceY + 0.012,
      position.z,
      1.3,
      0.05 * scale,
      1 * scale,
      0.2 * shade + 0.05,
      0.18 * shade + 0.06,
      0.15 * shade + 0.07,
    );
    if (ringIndex >= 0) {
      additiveParticles.fin[ringIndex] = 0.35;
    }
  }
  let impactScratch = { p: new THREE.Vector3() };
  function emitImpact(position, normal, surface, direction, isEnemy) {
    fxScratchDirection.copy(normal || fxUpDirection);
    if (fxScratchDirection.lengthSq() < 1e-6) {
      fxScratchDirection.copy(fxUpDirection);
    }
    fxScratchDirection.normalize();
    if (direction && direction.lengthSq() > 1e-6) {
      fxScratchNormal.copy(direction).normalize();
    } else {
      fxScratchNormal.copy(fxScratchDirection).negate();
    }
    fxReflectionScratch
      .copy(fxScratchNormal)
      .addScaledVector(fxScratchDirection, -2 * fxScratchNormal.dot(fxScratchDirection))
      .normalize();
    let impactPoint = impactScratch.p.copy(position);
    if (
      (isEnemy && (surface = 'enemy'),
      surface !== 'enemy' && surface !== 'water' && fxScratchDirection.y > 0.7 && game.ground && game.ground.isPuddle)
    )
      try {
        if (game.ground.isPuddle(impactPoint.x, impactPoint.z) && impactPoint.y < 0.08) {
          surface = 'water';
        }
      } catch {}
    let isFarFromCamera =
        (game.camera ? game.camera.position : fxScratchPoint.set(0, 0, 0)).distanceToSquared(impactPoint) > 3025,
      distanceFade = isFarFromCamera ? 0.5 : 1,
      dirX = fxScratchDirection.x,
      dirY = fxScratchDirection.y,
      dirZ = fxScratchDirection.z;
    switch (surface) {
      case 'metal': {
        fxRandomOffsetScratch.copy(fxReflectionScratch).addScaledVector(fxScratchDirection, 0.6).normalize();
        fxScratchNormal.copy(fxRandomOffsetScratch);
        emitSparkBurst(
          impactPoint,
          fxScratchNormal,
          Math.round(18 * distanceFade),
          6,
          24,
          0.55,
          0.1,
          0.38,
          40,
          25,
          10.5,
          0,
        );
        emitSparkBurst(
          impactPoint,
          fxScratchNormal,
          2 + ((fxRandom() * 2) | 0),
          9,
          18,
          0.9,
          0.7,
          1.3,
          32,
          18,
          7,
          particleGroundBounceFlag,
        );
        emitGlow(
          impactPoint.x + dirX * 0.03,
          impactPoint.y + dirY * 0.03,
          impactPoint.z + dirZ * 0.03,
          0.05,
          0.25,
          0.45,
          16,
          11,
          5.5,
          additiveFrameSoftDot,
        );
        emitGlow(
          impactPoint.x + dirX * 0.04,
          impactPoint.y + dirY * 0.04,
          impactPoint.z + dirZ * 0.04,
          0.04,
          0.35,
          0.5,
          9,
          6,
          2.6,
          additiveFrameStarburst + ((fxRandom() * 2) | 0),
        );
        if (elapsedTime - lastFlashTime > 0.09) {
          lastFlashTime = elapsedTime;
          fxScratchPoint.copy(impactPoint).addScaledVector(fxScratchDirection, 0.12);
          flash(fxScratchPoint, 16760944, 10, 5, 0.05);
        }
        let smokeShade = getSunShade(impactPoint, fxScratchDirection);
        for (let smokeIndex = 0; smokeIndex < 2; smokeIndex++)
          emitSmoke(
            impactPoint.x + dirX * 0.04,
            impactPoint.y + dirY * 0.04,
            impactPoint.z + dirZ * 0.04,
            dirX * 0.8 + (fxRandom() - 0.5) * 0.5,
            dirY * 0.8 + 0.2,
            dirZ * 0.8 + (fxRandom() - 0.5) * 0.5,
            fxRandomBetween(0.5, 0.9),
            0.06,
            fxRandomBetween(0.3, 0.5),
            0.4,
            0.4,
            0.41,
            0.4,
            smokeShade,
            2.5,
            0.3,
            0.8,
            -1,
          );
        isFarFromCamera ||
          emitDebrisBurst(
            impactPoint,
            fxScratchDirection,
            2,
            1.5,
            4,
            0.012,
            0.03,
            0.003,
            0.005,
            0.01,
            0.025,
            0.2,
            0.21,
            0.23,
            0.8,
            floorHeightAt(impactPoint),
          );
        decals.add(impactPoint, fxScratchDirection, 'bullet_metal');
        break;
      }
      case 'wood': {
        let dustShade = emitDust(impactPoint, fxScratchDirection, 0.75, 0.5, 0.42, 0.32);
        emitDebrisBurst(
          impactPoint,
          fxScratchDirection,
          isFarFromCamera ? 3 : 7,
          2,
          6,
          0.004,
          0.009,
          0.03,
          0.1,
          0.004,
          0.012,
          0.62,
          0.5,
          0.33,
          0.7,
          floorHeightAt(impactPoint),
        );
        if (dustShade > 0.5 && fxRandom() < 0.3) {
          emitGlow(impactPoint.x, impactPoint.y, impactPoint.z, 0.04, 0.1, 0.2, 3, 2, 1, additiveFrameSoftDot);
        }
        decals.add(impactPoint, fxScratchDirection, 'bullet_wood');
        break;
      }
      case 'water': {
        emitSplash(impactPoint, 1);
        break;
      }
      case 'rubber':
      case 'dirt': {
        let smokeShade = getSunShade(impactPoint, fxScratchDirection),
          isDirt = surface === 'dirt',
          colorR = isDirt ? 0.3 : 0.14,
          colorG = isDirt ? 0.25 : 0.14,
          colorB = isDirt ? 0.19 : 0.14;
        for (let dustIndex = 0; dustIndex < 5; dustIndex++) {
          randomPointInSphere(fxScratchDirection, 0.6, fxRandomOffsetScratch);
          let dustSpeed = fxRandomBetween(0.6, 2.6);
          emitSmoke(
            impactPoint.x + dirX * 0.03,
            impactPoint.y + dirY * 0.03,
            impactPoint.z + dirZ * 0.03,
            fxRandomOffsetScratch.x * dustSpeed,
            fxRandomOffsetScratch.y * dustSpeed,
            fxRandomOffsetScratch.z * dustSpeed,
            fxRandomBetween(0.5, 1),
            0.07,
            fxRandomBetween(0.3, 0.55),
            colorR,
            colorG,
            colorB,
            0.85,
            smokeShade,
            3.5,
            0.1,
            0.6,
            dustIndex < 2 ? 7 : -1,
          );
        }
        emitDebrisBurst(
          impactPoint,
          fxScratchDirection,
          3,
          1.5,
          4,
          0.01,
          0.03,
          0.008,
          0.02,
          0.01,
          0.03,
          colorR * 0.8,
          colorG * 0.8,
          colorB * 0.8,
          0.7,
          floorHeightAt(impactPoint),
        );
        decals.add(impactPoint, fxScratchDirection, 'soot', 0.2, 1, 0.8);
        break;
      }
      case 'glass': {
        for (let shardIndex = 0; shardIndex < 12; shardIndex++) {
          randomPointInSphere(fxScratchDirection, 0.9, fxRandomOffsetScratch);
          let shardSpeed = fxRandomBetween(1.5, 6),
            shardSlot = additiveParticles.emit(
              impactPoint.x,
              impactPoint.y,
              impactPoint.z,
              fxRandomOffsetScratch.x * shardSpeed,
              fxRandomOffsetScratch.y * shardSpeed,
              fxRandomOffsetScratch.z * shardSpeed,
              fxRandomBetween(0.4, 0.9),
              fxRandomBetween(0.012, 0.02),
              0.008,
            );
          if (shardSlot >= 0) {
            additiveParticles.mode[shardSlot] = 1;
            additiveParticles.frame[shardSlot] = additiveFrameDroplet;
            additiveParticles.stretch[shardSlot] = 0.01;
            additiveParticles.grav[shardSlot] = 9.81;
            additiveParticles.r[shardSlot] = 2.6;
            additiveParticles.g[shardSlot] = 2.7;
            additiveParticles.b[shardSlot] = 2.8;
            additiveParticles.flags[shardSlot] = particleGroundKillFlag;
            additiveParticles.ramp[shardSlot] = 3;
          }
        }
        emitDebrisBurst(
          impactPoint,
          fxScratchDirection,
          4,
          1.5,
          5,
          0.01,
          0.03,
          0.002,
          0.004,
          0.01,
          0.03,
          0.62,
          0.72,
          0.74,
          0.8,
          floorHeightAt(impactPoint),
        );
        emitSmoke(
          impactPoint.x,
          impactPoint.y,
          impactPoint.z,
          dirX * 0.6,
          dirY * 0.6 + 0.2,
          dirZ * 0.6,
          0.6,
          0.08,
          0.4,
          0.75,
          0.8,
          0.82,
          0.2,
          getSunShade(impactPoint, fxScratchDirection),
          2.5,
          0.2,
          0.8,
          -1,
        );
        decals.add(impactPoint, fxScratchDirection, 'bullet_glass');
        break;
      }
      case 'enemy': {
        fxRandomOffsetScratch.copy(fxReflectionScratch).addScaledVector(fxScratchDirection, 0.8).normalize();
        fxScratchNormal.copy(fxRandomOffsetScratch);
        emitSparkBurst(
          impactPoint,
          fxScratchNormal,
          Math.round(13 * distanceFade),
          5,
          20,
          0.9,
          0.12,
          0.45,
          42,
          29,
          14,
          0,
        );
        emitSparkBurst(impactPoint, fxScratchNormal, 2, 6, 12, 1, 0.6, 1.1, 32, 18, 7, particleGroundBounceFlag);
        emitGlow(impactPoint.x, impactPoint.y, impactPoint.z, 0.06, 0.3, 0.55, 18, 12, 6, additiveFrameSoftDot);
        emitGlow(
          impactPoint.x,
          impactPoint.y,
          impactPoint.z,
          0.04,
          0.3,
          0.45,
          8,
          5,
          2.4,
          additiveFrameStarburst + ((fxRandom() * 2) | 0),
        );
        if (elapsedTime - lastFlashTime > 0.09) {
          lastFlashTime = elapsedTime;
          flash(impactPoint, 16756832, 8, 4.5, 0.05);
        }
        let smokeShade = getSunShade(impactPoint, fxScratchDirection);
        for (let smokeIndex = 0; smokeIndex < 2; smokeIndex++)
          emitSmoke(
            impactPoint.x,
            impactPoint.y,
            impactPoint.z,
            dirX * 0.5 + (fxRandom() - 0.5) * 0.4,
            dirY * 0.5 + 0.3,
            dirZ * 0.5 + (fxRandom() - 0.5) * 0.4,
            fxRandomBetween(0.6, 1.1),
            0.06,
            fxRandomBetween(0.3, 0.5),
            0.13,
            0.13,
            0.14,
            0.65,
            smokeShade,
            2.2,
            0.5,
            0.9,
            -1,
          );
        if (!isFarFromCamera) {
          let spawnExtraDebris = fxRandom() < 0.35;
          emitDebrisBurst(
            impactPoint,
            fxScratchDirection,
            3,
            2,
            6,
            0.012,
            0.035,
            0.004,
            0.008,
            0.012,
            0.03,
            0.6,
            spawnExtraDebris ? 0.2 : 0.62,
            spawnExtraDebris ? 0.05 : 0.64,
            0.8,
            floorHeightAt(impactPoint),
          );
        }
        break;
      }
      default: {
        emitDust(impactPoint, fxScratchDirection, 1, 0.52, 0.5, 0.47);
        emitDebrisBurst(
          impactPoint,
          fxScratchDirection,
          isFarFromCamera ? 2 : 4,
          1.5,
          5.5,
          0.012,
          0.035,
          0.008,
          0.02,
          0.012,
          0.035,
          0.42,
          0.41,
          0.39,
          0.7,
          floorHeightAt(impactPoint),
        );
        fxRandomOffsetScratch.copy(fxReflectionScratch).addScaledVector(fxScratchDirection, 0.7).normalize();
        fxScratchNormal.copy(fxRandomOffsetScratch);
        for (let smokeIndex = 0; smokeIndex < 4; smokeIndex++) {
          randomPointInSphere(fxScratchNormal, 0.5, fxRandomOffsetScratch);
          let puffSpeed = fxRandomBetween(3, 9),
            puffSlot = emitSmoke(
              impactPoint.x,
              impactPoint.y,
              impactPoint.z,
              fxRandomOffsetScratch.x * puffSpeed,
              fxRandomOffsetScratch.y * puffSpeed,
              fxRandomOffsetScratch.z * puffSpeed,
              fxRandomBetween(0.25, 0.45),
              0.03,
              0.09,
              0.6,
              0.58,
              0.54,
              0.7,
              1,
              2,
              -6,
              0.2,
              7,
            );
          if (puffSlot >= 0) {
            litParticles.turb[puffSlot] = 0;
          }
        }
        if (fxRandom() < 0.3) {
          emitSparkBurst(impactPoint, fxScratchNormal, 3, 4, 10, 0.6, 0.08, 0.2, 26, 15, 6, 0);
        }
        decals.add(impactPoint, fxScratchDirection, 'bullet_concrete');
      }
    }
  }
  function emitTracer(from, target, options = {}) {
    let tracerColor = resolveFxColor(options.color, 1, 0.8, 0.46),
      intensity = options.intensity || 16;
    if (
      (tracers.add(
        from,
        target,
        tracerColor[0] * intensity,
        tracerColor[1] * intensity,
        tracerColor[2] * intensity,
        options.speed || 260,
        options.width || 0.024,
      ),
      elapsedTime - lastTracerTrail > 0.07 && options.trail !== false)
    ) {
      lastTracerTrail = elapsedTime;
      fxRandomOffsetScratch.subVectors(target, from);
      let length = fxRandomOffsetScratch.length();
      if (length > 2) {
        fxRandomOffsetScratch.multiplyScalar(1 / length);
        let trailCount = 5,
          maxTrailDistance = Math.min(length, 7),
          shade = getSunShade(from, null);
        for (let trailIndex = 0; trailIndex < trailCount; trailIndex++) {
          let trailDistance = 0.6 + ((trailIndex + fxRandom()) / trailCount) * (maxTrailDistance - 0.6),
            smokeSlot = emitSmoke(
              from.x + fxRandomOffsetScratch.x * trailDistance,
              from.y + fxRandomOffsetScratch.y * trailDistance,
              from.z + fxRandomOffsetScratch.z * trailDistance,
              fxRandomOffsetScratch.x * 0.6,
              0.05,
              fxRandomOffsetScratch.z * 0.6,
              fxRandomBetween(0.45, 0.8),
              0.04,
              fxRandomBetween(0.12, 0.2),
              0.6,
              0.6,
              0.62,
              0.1,
              shade,
              2,
              0.1,
              0.7,
              -1,
            );
          if (smokeSlot >= 0) {
            litParticles.fin[smokeSlot] = 0.25;
          }
        }
      }
    }
  }
  function muzzleFlash(position, normal, options = {}) {
    let scale = options.scale || 1;
    fxScratchNormal.copy(normal || fxUpDirection);
    if (fxScratchNormal.lengthSq() < 1e-6) {
      fxScratchNormal.set(0, 0, -1);
    }
    fxScratchNormal.normalize();
    let flashColor = resolveFxColor(options.color, 1, 0.68, 0.32),
      posX = position.x,
      posY = position.y,
      posZ = position.z,
      colorR = flashColor[0],
      colorG = flashColor[1],
      colorB = flashColor[2];
    emitGlow(
      posX + fxScratchNormal.x * 0.1 * scale,
      posY + fxScratchNormal.y * 0.1 * scale,
      posZ + fxScratchNormal.z * 0.1 * scale,
      0.045,
      0.75 * scale,
      1.15 * scale,
      34 * colorR,
      34 * colorG,
      34 * colorB,
      additiveFrameStarburst,
    );
    emitGlow(
      posX + fxScratchNormal.x * 0.14 * scale,
      posY + fxScratchNormal.y * 0.14 * scale,
      posZ + fxScratchNormal.z * 0.14 * scale,
      0.035,
      0.5 * scale,
      0.85 * scale,
      22 * colorR,
      22 * colorG,
      22 * colorB,
      additiveFrameStarburst + 1,
    );
    emitGlow(
      posX + fxScratchNormal.x * 0.05 * scale,
      posY + fxScratchNormal.y * 0.05 * scale,
      posZ + fxScratchNormal.z * 0.05 * scale,
      0.045,
      0.13 * scale,
      0.2 * scale,
      22,
      22 * (colorG + 0.25),
      22 * (colorB + 0.3),
      additiveFrameSoftDot,
    );
    emitGlow(
      posX,
      posY,
      posZ,
      0.05,
      0.8 * scale,
      1.1 * scale,
      0.4 * colorR,
      0.4 * colorG,
      0.4 * colorB,
      additiveFrameSoftDot,
    );
    let flameIndex = additiveParticles.emit(
      posX + fxScratchNormal.x * 0.4 * scale,
      posY + fxScratchNormal.y * 0.4 * scale,
      posZ + fxScratchNormal.z * 0.4 * scale,
      -fxScratchNormal.x,
      -fxScratchNormal.y,
      -fxScratchNormal.z,
      0.04,
      0.11 * scale,
      0.14 * scale,
    );
    if (flameIndex >= 0) {
      additiveParticles.mode[flameIndex] = 1;
      additiveParticles.frame[flameIndex] = additiveFrameJetFlame;
      additiveParticles.stretch[flameIndex] = 0.9 * scale;
      additiveParticles.r[flameIndex] = 18 * colorR;
      additiveParticles.g[flameIndex] = 18 * colorG;
      additiveParticles.b[flameIndex] = 18 * colorB;
      additiveParticles.fout[flameIndex] = 0.3;
    }
    for (let emberIndex = 0; emberIndex < 3; emberIndex++) {
      randomPointInSphere(fxScratchNormal, 0.25, fxRandomOffsetScratch);
      let emberSpeed = fxRandomBetween(8, 22);
      emitSpark(
        posX,
        posY,
        posZ,
        fxRandomOffsetScratch.x * emberSpeed,
        fxRandomOffsetScratch.y * emberSpeed,
        fxRandomOffsetScratch.z * emberSpeed,
        fxRandomBetween(0.08, 0.22),
        0.012,
        30,
        18,
        7,
        0,
      );
    }
    emitSmoke(
      posX + fxScratchNormal.x * 0.2,
      posY + fxScratchNormal.y * 0.2,
      posZ + fxScratchNormal.z * 0.2,
      fxScratchNormal.x * 1.5,
      fxScratchNormal.y * 1.5 + 0.2,
      fxScratchNormal.z * 1.5,
      fxRandomBetween(0.5, 0.9),
      0.08 * scale,
      0.45 * scale,
      0.5,
      0.5,
      0.52,
      0.16,
      1,
      3,
      0.3,
      0.8,
      -1,
    );
    fxScratchPoint.copy(position).addScaledVector(fxScratchNormal, 0.25);
    flash(fxScratchPoint, 16756832, 16 * scale, 7 * scale, 0.05);
  }
  function emitShell(position, velocity) {
    shells.add(position, velocity);
  }
  let explosionEvent = { pos: new THREE.Vector3(), size: 1 };
  function explode(position, scale = 1) {
    let clampedScale = Math.max(0.4, Math.min(scale, 4)),
      posX = position.x,
      posY = position.y,
      posZ = position.z,
      sqrtScale = Math.sqrt(clampedScale),
      floorY = floorHeightAt(position),
      nearFloor = posY - floorY < 1.4 * clampedScale,
      shade = getSunShade(position, fxUpDirection);
    fxScratchPoint.set(posX, posY + 0.4, posZ);
    flash(fxScratchPoint, 16769712, 320 * clampedScale, 10 + 9 * clampedScale, 0.08);
    flash(fxScratchPoint, 16747056, 55 * clampedScale, 8 + 6 * clampedScale, 0.45);
    let fireballY = posY + 0.35 * clampedScale;
    emitGlow(posX, fireballY, posZ, 0.055, 1.5 * clampedScale, 2.3 * clampedScale, 16, 13.5, 9.5, additiveFrameSoftDot);
    emitGlow(
      posX,
      fireballY,
      posZ,
      0.05,
      2.6 * clampedScale,
      4.2 * clampedScale,
      7,
      5,
      2.4,
      additiveFrameStarburst + ((fxRandom() * 2) | 0),
    );
    emitGlow(posX, fireballY, posZ, 0.3, 3.5 * clampedScale, 5.5 * clampedScale, 0.35, 0.2, 0.08, additiveFrameSoftDot);
    let sparkCount = Math.round(13 + 5 * clampedScale);
    for (let sparkIndex = 0; sparkIndex < sparkCount; sparkIndex++) {
      randomPointInSphere(fxUpDirection, 1.6, fxRandomOffsetScratch);
      if (nearFloor && fxRandomOffsetScratch.y < -0.1) {
        fxRandomOffsetScratch.y = -fxRandomOffsetScratch.y * 0.5;
      }
      let sparkSpeed = fxRandomBetween(2.2, 7.5) * sqrtScale,
        colorScale = fxRandomBetween(0.7, 1.15),
        particleIndex = litParticles.emit(
          posX + fxRandomOffsetScratch.x * 0.3 * clampedScale,
          fireballY + fxRandomOffsetScratch.y * 0.3 * clampedScale,
          posZ + fxRandomOffsetScratch.z * 0.3 * clampedScale,
          fxRandomOffsetScratch.x * sparkSpeed,
          fxRandomOffsetScratch.y * sparkSpeed + 1.4,
          fxRandomOffsetScratch.z * sparkSpeed,
          fxRandomBetween(0.55, 1.05),
          0.85 * clampedScale,
          fxRandomBetween(1.8, 2.7) * clampedScale,
        );
      if (particleIndex >= 0) {
        litParticles.frame[particleIndex] = sparkIndex % 4 === 0 ? 7 : (fxRandom() * 6) | 0;
        litParticles.ramp[particleIndex] = 2;
        litParticles.r[particleIndex] = 5.8 * colorScale;
        litParticles.g[particleIndex] = 2.4 * colorScale;
        litParticles.b[particleIndex] = 0.5 * colorScale;
        litParticles.a[particleIndex] = 0.96;
        litParticles.shade[particleIndex] = 2 + shade;
        litParticles.drag[particleIndex] = 4;
        litParticles.grav[particleIndex] = -2.6;
        litParticles.wind[particleIndex] = 0.6;
        litParticles.turb[particleIndex] = 1.5;
        litParticles.rot[particleIndex] = fxRandom() * 6.283;
        litParticles.rotv[particleIndex] = (fxRandom() - 0.5) * 2.5;
        litParticles.sk[particleIndex] = 3;
        litParticles.fin[particleIndex] = 0;
        litParticles.fout[particleIndex] = 0.6;
      }
    }
    for (let puffIndex = 0; puffIndex < 5; puffIndex++) {
      randomPointInSphere(fxUpDirection, 1.4, fxRandomOffsetScratch);
      let puffSpeed = fxRandomBetween(2, 5) * sqrtScale,
        particleIndex = additiveParticles.emit(
          posX + fxRandomOffsetScratch.x * 0.3 * clampedScale,
          fireballY + fxRandomOffsetScratch.y * 0.3 * clampedScale,
          posZ + fxRandomOffsetScratch.z * 0.3 * clampedScale,
          fxRandomOffsetScratch.x * puffSpeed,
          Math.abs(fxRandomOffsetScratch.y) * puffSpeed + 1.2,
          fxRandomOffsetScratch.z * puffSpeed,
          fxRandomBetween(0.3, 0.55),
          0.6 * clampedScale,
          fxRandomBetween(1.2, 1.8) * clampedScale,
        );
      if (particleIndex >= 0) {
        additiveParticles.frame[particleIndex] = additiveFrameFirePuff;
        additiveParticles.ramp[particleIndex] = 2;
        additiveParticles.r[particleIndex] = 2.4;
        additiveParticles.g[particleIndex] = 1.1;
        additiveParticles.b[particleIndex] = 0.3;
        additiveParticles.drag[particleIndex] = 4;
        additiveParticles.grav[particleIndex] = -2.5;
        additiveParticles.rot[particleIndex] = fxRandom() * 6.283;
        additiveParticles.sk[particleIndex] = 3;
        additiveParticles.fout[particleIndex] = 0.4;
      }
    }
    let smokePuffCount = Math.round(11 + 5 * clampedScale);
    for (let smokeIndex = 0; smokeIndex < smokePuffCount; smokeIndex++) {
      let isLargePuff = smokeIndex % 2 === 0;
      randomPointInSphere(fxUpDirection, 1.4, fxRandomOffsetScratch);
      if (nearFloor && fxRandomOffsetScratch.y < 0) {
        fxRandomOffsetScratch.y = -fxRandomOffsetScratch.y * 0.4;
      }
      let smokeSpeed = (isLargePuff ? fxRandomBetween(4.5, 9) : fxRandomBetween(1.5, 5)) * sqrtScale,
        smokeSize = fxRandomBetween(0.04, 0.1),
        smokeOpacity = isLargePuff ? 0.75 : 0.3,
        particleIndex = emitSmoke(
          posX + fxRandomOffsetScratch.x * smokeOpacity * clampedScale,
          fireballY + fxRandomOffsetScratch.y * smokeOpacity * clampedScale,
          posZ + fxRandomOffsetScratch.z * smokeOpacity * clampedScale,
          fxRandomOffsetScratch.x * smokeSpeed,
          fxRandomOffsetScratch.y * smokeSpeed + 0.8,
          fxRandomOffsetScratch.z * smokeSpeed,
          fxRandomBetween(2.8, 4.8),
          (isLargePuff ? 0.8 : 1.2) * clampedScale,
          fxRandomBetween(2.6, 4.2) * clampedScale,
          smokeSize,
          smokeSize * 0.95,
          smokeSize * 0.9,
          isLargePuff ? 0.7 : 0.8,
          shade,
          3.4,
          fxRandomBetween(0.8, 1.7),
          1,
          smokeIndex % 3 === 0 ? 7 : -1,
        );
      if (particleIndex >= 0) {
        litParticles.fin[particleIndex] = isLargePuff ? 0.025 : 0.16;
        litParticles.fout[particleIndex] = 0.35;
        litParticles.turb[particleIndex] = 1.2;
      }
    }
    spawnEmitter(posX, posY + 0.3 * clampedScale, posZ, 'smolder', 1.3 + 0.3 * clampedScale, clampedScale, shade);
    let emberCount = Math.min(90, Math.round(34 * clampedScale));
    for (let emberIndex = 0; emberIndex < emberCount; emberIndex++) {
      randomPointInSphere(fxUpDirection, 1.5, fxRandomOffsetScratch);
      if (nearFloor && fxRandomOffsetScratch.y < 0) {
        fxRandomOffsetScratch.y = -fxRandomOffsetScratch.y;
      }
      let emberSpeed = fxRandomBetween(6, 26) * sqrtScale,
        particleIndex = emitSpark(
          posX,
          posY + 0.05,
          posZ,
          fxRandomOffsetScratch.x * emberSpeed,
          fxRandomOffsetScratch.y * emberSpeed,
          fxRandomOffsetScratch.z * emberSpeed,
          fxRandomBetween(0.5, 1.5),
          fxRandomBetween(0.014, 0.028),
          40,
          23,
          8,
          particleGroundBounceFlag,
        );
      if (particleIndex >= 0) {
        additiveParticles.drag[particleIndex] = 1.4;
        additiveParticles.stretch[particleIndex] = 0.035;
      }
    }
    for (let glowIndex = 0; glowIndex < 10 * clampedScale; glowIndex++) {
      randomPointInSphere(fxUpDirection, 1.2, fxRandomOffsetScratch);
      let glowSpeed = fxRandomBetween(1, 5),
        particleIndex = additiveParticles.emit(
          posX,
          posY + 0.3,
          posZ,
          fxRandomOffsetScratch.x * glowSpeed,
          Math.abs(fxRandomOffsetScratch.y) * glowSpeed + 1,
          fxRandomOffsetScratch.z * glowSpeed,
          fxRandomBetween(1.4, 3),
          0.035,
          0.02,
        );
      if (particleIndex >= 0) {
        additiveParticles.frame[particleIndex] = additiveFrameSoftDot;
        additiveParticles.ramp[particleIndex] = 3;
        additiveParticles.r[particleIndex] = 9;
        additiveParticles.g[particleIndex] = 4;
        additiveParticles.b[particleIndex] = 1;
        additiveParticles.drag[particleIndex] = 1.2;
        additiveParticles.grav[particleIndex] = 0.6;
        additiveParticles.turb[particleIndex] = 3;
        additiveParticles.wind[particleIndex] = 1;
        additiveParticles.fout[particleIndex] = 0.5;
      }
    }
    if (nearFloor) {
      let ringY = floorY + 0.015;
      emitRing(posX, ringY, posZ, 0.32, 0.6 * clampedScale, 9 * clampedScale, 1.6, 1.2, 0.75);
      let ringSmokeCount = Math.round(12 + 3 * clampedScale);
      for (let ringSmokeIndex = 0; ringSmokeIndex < ringSmokeCount; ringSmokeIndex++) {
        let ringAngle = ((ringSmokeIndex + fxRandom()) / ringSmokeCount) * 6.283,
          ringSmokeSpeed = fxRandomBetween(5, 10) * sqrtScale,
          ringSmokeColor = fxRandomBetween(0.42, 0.55),
          particleIndex = emitSmoke(
            posX + Math.cos(ringAngle) * 0.4 * clampedScale,
            ringY + 0.2,
            posZ + Math.sin(ringAngle) * 0.4 * clampedScale,
            Math.cos(ringAngle) * ringSmokeSpeed,
            fxRandomBetween(0.2, 0.9),
            Math.sin(ringAngle) * ringSmokeSpeed,
            fxRandomBetween(1.2, 2.2),
            0.4 * clampedScale,
            fxRandomBetween(1.2, 1.9) * clampedScale,
            ringSmokeColor,
            ringSmokeColor * 0.96,
            ringSmokeColor * 0.9,
            0.26,
            shade,
            3,
            0.15,
            0.7,
            -1,
          );
        if (particleIndex >= 0) {
          litParticles.fin[particleIndex] = 0.1;
        }
      }
      fxScratchFloorPoint.set(posX, floorY, posZ);
      decals.add(fxScratchFloorPoint, fxUpDirection, 'scorch', 2.3 * clampedScale, 1, 0.92);
    }
    fxScratchFloorPoint.set(posX, Math.max(posY, floorY + 0.1), posZ);
    emitDebrisBurst(
      fxScratchFloorPoint,
      fxUpDirection,
      Math.round(13 + 6 * clampedScale),
      4,
      13 * sqrtScale,
      0.04,
      0.13,
      0.025,
      0.08,
      0.04,
      0.13,
      0.07,
      0.066,
      0.062,
      1.1,
      floorY,
    );
    explosionEvent.pos.copy(position);
    explosionEvent.size = scale;
    game.events.emit('explosion', explosionEvent);
  }
  let emitters = [];
  for (let emitterIndex = 0; emitterIndex < 24; emitterIndex++) {
    let emitter = {
      active: false,
      kind: 'steam',
      pos: new THREE.Vector3(),
      acc: 0,
      acc2: 0,
      ttl: 1 / 0,
      scale: 1,
      shade: 1,
      t: 0,
      light: null,
      drop: -1,
    };
    emitter.stop = () => {
      emitter.active = false;
      if (emitter.light) {
        emitter.light.release();
        emitter.light = null;
      }
    };
    emitter.setPos = (position) => {
      emitter.pos.copy(position);
    };
    emitters.push(emitter);
  }
  let inactiveEmitter = { active: false, pos: new THREE.Vector3(), stop() {}, setPos() {} };
  function spawnEmitter(posX, posY, posZ, kind, ttl, scale, shade) {
    let emitter = null;
    for (let emitterIndex = 0; emitterIndex < emitters.length; emitterIndex++)
      if (!emitters[emitterIndex].active) {
        emitter = emitters[emitterIndex];
        break;
      }
    if (!emitter) return inactiveEmitter;
    if (
      ((emitter.active = true),
      (emitter.kind = kind),
      emitter.pos.set(posX, posY, posZ),
      (emitter.acc = 0),
      (emitter.acc2 = 0),
      (emitter.ttl = ttl),
      (emitter.scale = scale),
      (emitter.t = 0),
      (emitter.drop = -1),
      (emitter.shade = shade === undefined ? getSunShade(emitter.pos, null) : shade),
      kind === 'fire')
    ) {
      let lightPool = getLightPool();
      emitter.light = lightPool && lightPool.acquire ? lightPool.acquire() : null;
      if (emitter.light) {
        emitter.light.light.color.set(16747066);
        emitter.light.light.distance = 9;
        emitter.light.light.position.set(posX, posY + 0.5, posZ);
      }
    }
    return emitter;
  }
  function addEmitterAt(position, kind = 'steam', options = {}) {
    return spawnEmitter(position.x, position.y, position.z, kind, options.ttl || 1 / 0, options.scale || 1, undefined);
  }
  function updateEmitters(deltaTime) {
    for (let emitterIndex = 0; emitterIndex < emitters.length; emitterIndex++) {
      let emitter = emitters[emitterIndex];
      if (!emitter.active) continue;
      if (((emitter.t += deltaTime), emitter.t > emitter.ttl)) {
        emitter.stop();
        continue;
      }
      let posX = emitter.pos.x,
        posY = emitter.pos.y,
        posZ = emitter.pos.z,
        scale = emitter.scale;
      if (emitter.kind === 'steam')
        for (emitter.acc += deltaTime * 13; emitter.acc > 1; ) {
          emitter.acc -= 1;
          let particleIndex = emitSmoke(
            posX + (fxRandom() - 0.5) * 0.08,
            posY,
            posZ + (fxRandom() - 0.5) * 0.08,
            (fxRandom() - 0.5) * 0.4,
            fxRandomBetween(1.4, 2.4),
            (fxRandom() - 0.5) * 0.4,
            fxRandomBetween(1.8, 3),
            0.12 * scale,
            fxRandomBetween(0.8, 1.3) * scale,
            0.8,
            0.82,
            0.85,
            0.2,
            emitter.shade,
            1.3,
            0.5,
            1,
            -1,
          );
          if (particleIndex >= 0) {
            litParticles.fin[particleIndex] = 0.12;
            litParticles.turb[particleIndex] = 0.9;
          }
        }
      else if (emitter.kind === 'smolder')
        for (emitter.acc += deltaTime * 9 * (1 - emitter.t / emitter.ttl); emitter.acc > 1; ) {
          emitter.acc -= 1;
          let smokeColor = fxRandomBetween(0.05, 0.11),
            particleIndex = emitSmoke(
              posX + (fxRandom() - 0.5) * 0.5 * scale,
              posY,
              posZ + (fxRandom() - 0.5) * 0.5 * scale,
              (fxRandom() - 0.5) * 0.6,
              fxRandomBetween(1.2, 2.4),
              (fxRandom() - 0.5) * 0.6,
              fxRandomBetween(2.4, 3.8),
              0.5 * scale,
              fxRandomBetween(1.6, 2.6) * scale,
              smokeColor,
              smokeColor,
              smokeColor,
              0.6,
              emitter.shade,
              1,
              0.9,
              1,
              -1,
            );
          if (particleIndex >= 0) {
            litParticles.fin[particleIndex] = 0.12;
            litParticles.turb[particleIndex] = 1;
          }
        }
      else if (emitter.kind === 'embers')
        for (emitter.acc += deltaTime * 8; emitter.acc > 1; ) {
          emitter.acc -= 1;
          let particleIndex = additiveParticles.emit(
            posX + (fxRandom() - 0.5) * 0.4 * scale,
            posY,
            posZ + (fxRandom() - 0.5) * 0.4 * scale,
            (fxRandom() - 0.5) * 0.6,
            fxRandomBetween(0.6, 1.8),
            (fxRandom() - 0.5) * 0.6,
            fxRandomBetween(1.5, 3.2),
            fxRandomBetween(0.02, 0.04),
            0.012,
          );
          if (particleIndex >= 0) {
            additiveParticles.frame[particleIndex] = additiveFrameSoftDot;
            additiveParticles.ramp[particleIndex] = 3;
            additiveParticles.r[particleIndex] = 10;
            additiveParticles.g[particleIndex] = 4.2;
            additiveParticles.b[particleIndex] = 1;
            additiveParticles.drag[particleIndex] = 0.8;
            additiveParticles.grav[particleIndex] = -0.5;
            additiveParticles.turb[particleIndex] = 3.5;
            additiveParticles.wind[particleIndex] = 1;
            additiveParticles.fout[particleIndex] = 0.5;
          }
        }
      else if (emitter.kind === 'fire') {
        for (emitter.acc += deltaTime * 24; emitter.acc > 1; ) {
          emitter.acc -= 1;
          let particleIndex = additiveParticles.emit(
            posX + (fxRandom() - 0.5) * 0.3 * scale,
            posY + 0.1 * scale,
            posZ + (fxRandom() - 0.5) * 0.3 * scale,
            (fxRandom() - 0.5) * 0.5,
            fxRandomBetween(1.2, 2.6) * scale,
            (fxRandom() - 0.5) * 0.5,
            fxRandomBetween(0.35, 0.65),
            0.45 * scale,
            fxRandomBetween(0.2, 0.35) * scale,
          );
          if (particleIndex >= 0) {
            additiveParticles.frame[particleIndex] = additiveFrameFirePuff;
            additiveParticles.ramp[particleIndex] = 2;
            additiveParticles.r[particleIndex] = 9;
            additiveParticles.g[particleIndex] = 5.5;
            additiveParticles.b[particleIndex] = 2.2;
            additiveParticles.drag[particleIndex] = 1;
            additiveParticles.rot[particleIndex] = fxRandom() * 6.283;
            additiveParticles.rotv[particleIndex] = (fxRandom() - 0.5) * 4;
            additiveParticles.fin[particleIndex] = 0.12;
            additiveParticles.fout[particleIndex] = 0.4;
            additiveParticles.wind[particleIndex] = 1;
            additiveParticles.turb[particleIndex] = 2;
          }
        }
        for (emitter.acc2 += deltaTime * 4; emitter.acc2 > 1; ) {
          emitter.acc2 -= 1;
          let smokeColor = fxRandomBetween(0.05, 0.1),
            particleIndex = emitSmoke(
              posX,
              posY + 0.8 * scale,
              posZ,
              (fxRandom() - 0.5) * 0.4,
              fxRandomBetween(1.2, 2),
              (fxRandom() - 0.5) * 0.4,
              fxRandomBetween(2.2, 3.4),
              0.3 * scale,
              fxRandomBetween(1.1, 1.8) * scale,
              smokeColor,
              smokeColor,
              smokeColor,
              0.5,
              emitter.shade,
              0.9,
              0.8,
              1,
              -1,
            );
          if (particleIndex >= 0) {
            litParticles.fin[particleIndex] = 0.2;
            litParticles.turb[particleIndex] = 1;
          }
          let emberIndex = additiveParticles.emit(
            posX + (fxRandom() - 0.5) * 0.3,
            posY + 0.3,
            posZ + (fxRandom() - 0.5) * 0.3,
            fxRandom() - 0.5,
            fxRandomBetween(1.5, 3),
            fxRandom() - 0.5,
            fxRandomBetween(1, 2.2),
            0.03,
            0.012,
          );
          if (emberIndex >= 0) {
            additiveParticles.frame[emberIndex] = additiveFrameSoftDot;
            additiveParticles.ramp[emberIndex] = 3;
            additiveParticles.r[emberIndex] = 10;
            additiveParticles.g[emberIndex] = 4.2;
            additiveParticles.b[emberIndex] = 1;
            additiveParticles.drag[emberIndex] = 0.8;
            additiveParticles.grav[emberIndex] = -0.6;
            additiveParticles.turb[emberIndex] = 4;
            additiveParticles.wind[emberIndex] = 1;
          }
        }
        if (emitter.light) {
          emitter.light.light.intensity = (14 + 6 * Math.sin(emitter.t * 23) + 4 * Math.sin(emitter.t * 37.7)) * scale;
        }
      } else if (emitter.kind === 'drip') {
        if (((emitter.acc += deltaTime * 1.6), emitter.drop >= 0 && ((emitter.drop -= deltaTime), emitter.drop < 0))) {
          let shade = emitter.shade;
          emitRing(posX, 0.014, posZ, 0.8, 0.05, 0.55, 0.4 * shade + 0.14, 0.36 * shade + 0.16, 0.3 * shade + 0.18);
          for (let dripIndex = 0; dripIndex < 3; dripIndex++) {
            randomPointInSphere(fxUpDirection, 0.7, fxRandomOffsetScratch);
            let dropletIndex = additiveParticles.emit(
              posX,
              0.03,
              posZ,
              fxRandomOffsetScratch.x * 1.2,
              Math.abs(fxRandomOffsetScratch.y) * 1.6,
              fxRandomOffsetScratch.z * 1.2,
              0.35,
              0.012,
              0.008,
            );
            if (dropletIndex >= 0) {
              additiveParticles.mode[dropletIndex] = 1;
              additiveParticles.frame[dropletIndex] = additiveFrameDroplet;
              additiveParticles.stretch[dropletIndex] = 0.012;
              additiveParticles.grav[dropletIndex] = 9.81;
              additiveParticles.r[dropletIndex] = 1.6 * shade + 0.3;
              additiveParticles.g[dropletIndex] = 1.3 * shade + 0.4;
              additiveParticles.b[dropletIndex] = 0.9 * shade + 0.5;
              additiveParticles.flags[dropletIndex] = particleGroundKillFlag;
            }
          }
        }
        for (; emitter.acc > 1; ) {
          emitter.acc -= 1 + fxRandom() * 0.6;
          let fallTime = Math.sqrt((2 * Math.max(posY, 0.05)) / 9.81),
            dropletIndex = additiveParticles.emit(posX, posY, posZ, 0, -0.2, 0, fallTime + 0.05, 0.014, 0.014);
          if (dropletIndex >= 0) {
            additiveParticles.mode[dropletIndex] = 1;
            additiveParticles.frame[dropletIndex] = additiveFrameDroplet;
            additiveParticles.stretch[dropletIndex] = 0.02;
            additiveParticles.grav[dropletIndex] = 9.81;
            additiveParticles.r[dropletIndex] = 1.4 * emitter.shade + 0.4;
            additiveParticles.g[dropletIndex] = 1.2 * emitter.shade + 0.5;
            additiveParticles.b[dropletIndex] = 0.9 * emitter.shade + 0.6;
            additiveParticles.flags[dropletIndex] = particleGroundKillFlag;
            additiveParticles.fout[dropletIndex] = 0.98;
          }
          emitter.drop = fallTime;
        }
      }
    }
  }
  game.events.on('impact', (impact) => {
    !impact || !impact.point || emitImpact(impact.point, impact.normal, impact.surface, impact.dir, impact.enemy);
  });
  let isPuddleAt = (posX, posZ) => {
    try {
      return !!(game.ground && game.ground.isPuddle && game.ground.isPuddle(posX, posZ));
    } catch {
      return false;
    }
  };
  game.events.on('player:step', (step) => {
    let position = (step && step.pos) || (game.player && game.player.pos);
    if (position && ((step && step.surface === 'water') || isPuddleAt(position.x, position.z))) {
      fxScratchFloorPoint.set(position.x, Math.max(0, position.y), position.z);
      emitSplash(fxScratchFloorPoint, step && step.sprint ? 0.55 : 0.4);
    }
  });
  game.events.on('player:land', (landing) => {
    let position = game.player && game.player.pos;
    if (position) {
      if (
        (fxScratchFloorPoint.set(position.x, Math.max(0, position.y), position.z),
        (landing && landing.surface === 'water') || isPuddleAt(position.x, position.z))
      )
        emitSplash(fxScratchFloorPoint, 0.9);
      else if (landing && landing.speed > 5) {
        let shade = getSunShade(fxScratchFloorPoint, fxUpDirection);
        for (let dustIndex = 0; dustIndex < 6; dustIndex++) {
          let dustAngle = fxRandom() * 6.283;
          emitSmoke(
            fxScratchFloorPoint.x + Math.cos(dustAngle) * 0.2,
            fxScratchFloorPoint.y + 0.08,
            fxScratchFloorPoint.z + Math.sin(dustAngle) * 0.2,
            Math.cos(dustAngle) * 1.6,
            0.3,
            Math.sin(dustAngle) * 1.6,
            fxRandomBetween(0.7, 1.2),
            0.15,
            fxRandomBetween(0.5, 0.8),
            0.45,
            0.44,
            0.42,
            0.22,
            shade,
            3,
            0.1,
            0.8,
            -1,
          );
        }
      }
    }
  });
  function updateEffects(deltaTime) {
    deltaTime > 0 || (deltaTime = 0);
    elapsedTime += deltaTime;
    updateEmitters(deltaTime);
    let cameraPosition = game.camera ? game.camera.position : fxScratchPoint.set(0, 0, 0);
    litBatch.begin();
    litParticles.update(deltaTime, litBatch, cameraPosition, wind, elapsedTime);
    litBatch.end();
    additiveBatch.begin();
    additiveParticles.update(deltaTime, additiveBatch, cameraPosition, wind, elapsedTime);
    tracers.update(deltaTime, additiveBatch, additiveFrameJetFlame, additiveFrameSoftDot);
    additiveBatch.end();
    debris.update(deltaTime);
    shells.update(deltaTime);
  }
  function clearEffects() {
    litParticles.clear();
    additiveParticles.clear();
    tracers.clear();
    debris.clear();
    shells.clear();
    decals.clear();
    for (let emitter of emitters) {
      if (emitter.active) {
        emitter.stop();
      }
    }
    litBatch.begin();
    litBatch.end();
    additiveBatch.begin();
    additiveBatch.end();
  }
  return {
    update: updateEffects,
    clear: clearEffects,
    muzzleFlash: muzzleFlash,
    tracer: emitTracer,
    impact: emitImpact,
    sparks: emitSparks,
    smoke: emitSmokePuff,
    dust: emitDust,
    explosion: explode,
    shell: emitShell,
    splash: emitSplash,
    addEmitter: addEmitterAt,
    debris: emitDebris,
    decal(position, normal, decalName = 'bullet_concrete', size) {
      fxScratchDirection.copy(normal || fxUpDirection);
      decals.add(position, fxScratchDirection, decalName, size);
    },
    wind: wind,
    root: root,
    stats() {
      return { lit: litParticles.n, add: additiveParticles.n, tracers: tracers.n, debris: debris.live, drawCalls: 5 };
    },
  };
}
export function showcaseEffects(showcase) {
  let fxApi = showcase.fx,
    // Developer-only URL setting: fxshow selects which showcase group runs (all, impact, explosion, tracer).
    mode = showcase.params.fxshow || 'all',
    props = new THREE.Group(),
    addProp = (geometry, materialName, posX, posY, posZ) => {
      let mesh = new THREE.Mesh(geometry, showcase.mats.get(materialName));
      return (
        mesh.position.set(posX, posY, posZ), (mesh.castShadow = mesh.receiveShadow = true), props.add(mesh), mesh
      );
    };
  addProp(beveledBoxGeometry(2.6, 2.2, 0.3, 0.02), 'concrete', -3.2, 1.1, 0);
  addProp(beveledBoxGeometry(2.2, 2, 0.08, 0.01), 'paint_blue', 0, 1, 0);
  addProp(beveledBoxGeometry(1.2, 1.2, 1.2, 0.015), 'wood_pallet', 3.2, 0.6, 0);
  showcase.scene.add(props);
  showcase.physics.addBox([-4.5, 0, -0.15], [-1.9, 2.2, 0.15], { surface: 'concrete' });
  showcase.physics.addBox([-1.1, 0, -0.04], [1.1, 2, 0.04], { surface: 'metal' });
  showcase.physics.addBox([2.6, 0, -0.6], [3.8, 1.2, 0.6], { surface: 'wood' });
  let vec3 = (x, y, z) => new THREE.Vector3(x, y, z),
    leftMuzzle = vec3(-6.5, 1.5, 7),
    rightMuzzle = vec3(6.5, 1.4, 7),
    weaponMuzzle = vec3(5.2, 1.3, 3.2),
    shellOrigin = vec3(-4.6, 1.35, 4.2),
    impactPoint = vec3(0, 0, 0),
    impactDirection = vec3(0, 0, 0),
    scratchVector = vec3(0, 0, 0),
    // No effect today: the upDirection vector is never read after construction; the showcase uses other up vectors (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    upDirection = vec3(0, 1, 0),
    impactEvent = {
      point: vec3(0, 0, 0),
      normal: vec3(0, 1, 0),
      surface: 'concrete',
      dir: vec3(0, 0, 0),
      enemy: null,
      from: 'player',
    },
    random = Math.random,
    // No effect today: the impactTimer is only ever incremented, never read; the showcase paces itself from other counters (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    impactTimer = 0,
    impactShotIndex = 0,
    muzzleShotIndex = 0,
    explosionSizeCounter = 0,
    impactCountdown = 0,
    tracerCountdown = 0.2,
    shellCountdown = 0,
    explosionCountdown = 3.4,
    fastForwarded = false,
    impactsEnabled = mode === 'all' || mode === 'impact',
    explosionsEnabled = mode === 'all' || mode === 'explosion',
    tracersEnabled = mode === 'all' || mode === 'tracer',
    explosionInterval = mode === 'explosion' ? 2.4 : 3.5;
  if (mode === 'explosion') {
    explosionCountdown = 0.6;
  }
  if (mode === 'all' || mode === 'impact') {
    fxApi.addEmitter(vec3(-6.2, 0.05, -1.5), 'steam');
    fxApi.addEmitter(vec3(5.6, 0, 1.6), 'fire');
    fxApi.addEmitter(vec3(0.4, 2.6, 1.6), 'drip');
  }
  function fireShot(shotIndex) {
    let muzzle = muzzleShotIndex++ % 2 ? rightMuzzle : leftMuzzle;
    if (((impactEvent.enemy = null), (impactEvent.from = 'player'), shotIndex === 5)) {
      impactEvent.point.set(-1.5 + random() * 0.3, 2.5 + random() * 0.3, 0.8);
      impactEvent.normal.copy(muzzle).sub(impactEvent.point).normalize();
      impactEvent.surface = 'enemy';
      impactEvent.enemy = {};
      impactEvent.dir.copy(impactEvent.point).sub(muzzle).normalize();
      fxApi.tracer(muzzle, impactEvent.point);
      showcase.events.emit('impact', impactEvent);
      return;
    }
    if (shotIndex === 0) {
      impactPoint.set(-3.2 + (random() - 0.5) * 2, 0.4 + random() * 1.5, 0);
    } else if (shotIndex === 1 || shotIndex === 7) {
      impactPoint.set((random() - 0.5) * 1.8, 0.3 + random() * 1.5, 0);
    } else if (shotIndex === 2) {
      impactPoint.set(3.2 + (random() - 0.5) * 0.9, 0.2 + random() * 0.9, 0.6);
    } else if (shotIndex === 3) {
      impactPoint.set(-1.6 + (random() - 0.5) * 1.2, 0, 2.2 + random());
    } else if (shotIndex === 4) {
      impactPoint.set(1.5 + (random() - 0.5) * 0.8, 0, 2.6 + random() * 0.8);
    } else {
      impactPoint.set(3.4 + (random() - 0.5), 0, 2.4 + random() * 0.6);
    }
    impactDirection.copy(impactPoint).sub(muzzle).normalize();
    let rayHit = showcase.physics.raycast(muzzle, impactDirection, 100);
    if (rayHit) {
      impactEvent.point.copy(rayHit.point);
      impactEvent.normal.copy(rayHit.normal);
      impactEvent.dir.copy(impactDirection);
      impactEvent.surface = shotIndex === 4 ? 'water' : shotIndex === 6 ? 'dirt' : rayHit.surface;
      fxApi.tracer(muzzle, impactEvent.point);
      showcase.events.emit('impact', impactEvent);
    }
  }
  // Developer-only URL setting: fxhold=muzzle loops the muzzle-flash test instead of the showcase cycle.
  let holdMode = showcase.params.fxhold,
    muzzlePosition = vec3(0, 1.3, 3),
    muzzleDirection = vec3(1, 0, 0);
  function stepShowcase(deltaTime) {
    if (
      ((impactTimer += deltaTime),
      holdMode === 'muzzle' &&
        (fxApi.muzzleFlash(muzzlePosition, muzzleDirection, { scale: 1 }),
        (muzzlePosition.x = 2.5),
        muzzleDirection.set(-0.5, 0, 0.86),
        fxApi.muzzleFlash(muzzlePosition, muzzleDirection, { scale: 1.6 }),
        (muzzlePosition.x = 0),
        muzzleDirection.set(1, 0, 0)),
      impactsEnabled)
    )
      for (impactCountdown -= deltaTime; impactCountdown <= 0; ) {
        impactCountdown += mode === 'impact' ? 0.09 : 0.13;
        fireShot(impactShotIndex++ % 8);
      }
    if (
      (tracersEnabled &&
        ((tracerCountdown -= deltaTime),
        tracerCountdown <= 0 &&
          ((tracerCountdown += mode === 'tracer' ? 0.16 : 0.45),
          scratchVector.set(-5 + random() * 3, 1.2 + random() * 0.8, 6 + random() * 2),
          impactDirection.copy(scratchVector).sub(weaponMuzzle).normalize(),
          fxApi.muzzleFlash(weaponMuzzle, impactDirection, { scale: 1 }),
          fxApi.tracer(weaponMuzzle, scratchVector, { color: 16730658, speed: 120 }),
          mode === 'tracer' &&
            (scratchVector.set(6, 1 + random() * 1.5, -6 - random() * 6),
            impactPoint.set(-7, 1.6, 6.5),
            fxApi.tracer(impactPoint, scratchVector, { speed: 200 }))),
        (shellCountdown -= deltaTime),
        shellCountdown <= 0 &&
          ((shellCountdown += 0.22),
          scratchVector.set(1.6 + random() * 0.8, 1.6 + random() * 0.8, 0.4 + (random() - 0.5) * 0.8),
          fxApi.shell(shellOrigin, scratchVector))),
      explosionsEnabled && ((explosionCountdown -= deltaTime), explosionCountdown <= 0))
    ) {
      explosionCountdown += explosionInterval;
      // Developer-only URL setting: fxsize scales the showcase explosions.
      let explosionSize = +(showcase.params.fxsize || 0) || 1 + (explosionSizeCounter++ % 3);
      scratchVector.set(mode === 'explosion' ? 0 : 7, 0.25, mode === 'explosion' ? 3.5 : -3.5);
      fxApi.explosion(scratchVector, explosionSize);
    }
  }
  let frozen = false,
    liveUpdate = fxApi.update;
  fxApi.update = (deltaTime) => {
    frozen || liveUpdate(deltaTime);
  };
  let originalSetShot = window.__setShot;
  return (
    originalSetShot &&
      (window.__setShot = (shotSettings) => {
        if (shotSettings && shotSettings.fxage !== undefined) {
          fxApi.clear();
          scratchVector.set(0, 0.25, 3.5);
          fxApi.explosion(scratchVector, +(shotSettings.fxsize || 1.2));
          let ageSeconds = +shotSettings.fxage;
          for (let fastForwardStep = 0; fastForwardStep < ageSeconds - 1e-6; fastForwardStep += 1 / 60)
            liveUpdate(1 / 60);
          liveUpdate(0);
          frozen = true;
        }
        originalSetShot(shotSettings);
      }),
    {
      cam: mode === 'explosion' ? [0, 2, 12.5] : [0.3, 1.6, 7.2],
      target: mode === 'explosion' ? [0, 2.2, 3.5] : [0.2, 1, 0],
      update(deltaTime) {
        if (!fastForwarded) {
          fastForwarded = true;
          // Developer-only URL setting: fxt fast-forwards that many seconds of effects before the first frame.
          let fastForwardSeconds = +(showcase.params.fxt || 0);
          for (let warmupStep = 0; warmupStep < fastForwardSeconds; warmupStep += 1 / 30) {
            stepShowcase(1 / 30);
            fxApi.update(1 / 30);
          }
        }
        frozen || stepShowcase(deltaTime);
      },
    }
  );
}

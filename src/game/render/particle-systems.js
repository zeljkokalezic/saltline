// fx module: atlases, particle shaders, quad batch and particle/tracer/debris/shell pools
import * as THREE from 'three';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import { createEffects, showcaseEffects } from './create-effects.js';

export var fxExports = {};
defineExportGetters(fxExports, { create: () => createEffects, showcase: () => showcaseEffects });
function createFxNoiseField(seed) {
  let values = new Float32Array(4096),
    rngState = seed >>> 0,
    nextRandom = () => {
      rngState |= 0;
      rngState = (rngState + 1831565813) | 0;
      let mulA = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
      return (
        (mulA = (mulA + Math.imul(mulA ^ (mulA >>> 7), 61 | mulA)) ^ mulA), ((mulA ^ (mulA >>> 14)) >>> 0) / 4294967296
      );
    };
  for (let entryIndex = 0; entryIndex < 4096; entryIndex++) values[entryIndex] = nextRandom();
  let sampleNoise = (sampleX, sampleY) => {
    let floorX = Math.floor(sampleX),
      floorY = Math.floor(sampleY),
      fracX = sampleX - floorX,
      fracY = sampleY - floorY;
    fracX = fracX * fracX * (3 - 2 * fracX);
    fracY = fracY * fracY * (3 - 2 * fracY);
    let leftCell = floorX & 63,
      rightCell = (floorX + 1) & 63,
      topCell = (floorY & 63) * 64,
      bottomCell = ((floorY + 1) & 63) * 64,
      corner00 = values[topCell + leftCell],
      corner01 = values[topCell + rightCell],
      corner10 = values[bottomCell + leftCell],
      corner11 = values[bottomCell + rightCell];
    return (
      corner00 +
      (corner01 - corner00) * fracX +
      (corner10 - corner00 + (corner00 - corner01 - corner10 + corner11) * fracX) * fracY
    );
  };
  return {
    noise: sampleNoise,
    fbm: (sampleX, sampleY, octaves = 4) => {
      let sum = 0,
        amplitude = 0.5,
        total = 0;
      for (let octaveIndex = 0; octaveIndex < octaves; octaveIndex++) {
        sum += sampleNoise(sampleX, sampleY) * amplitude;
        total += amplitude;
        sampleX = sampleX * 2.03 + 17.1;
        sampleY = sampleY * 2.03 + 9.7;
        amplitude *= 0.5;
      }
      return sum / total;
    },
    rnd: nextRandom,
  };
}
export var fxSmoothstepBetween = (low, high, value) => {
    let progress = (value - low) / (high - low);
    return ((progress = progress < 0 ? 0 : progress > 1 ? 1 : progress), progress * progress * (3 - 2 * progress));
  },
  smokeAtlasColumns = 4,
  smokeAtlasRows = 2;
export function createSmokeAtlasTexture(size = 128) {
  let width = size * smokeAtlasColumns,
    height = size * smokeAtlasRows,
    pixels = new Uint8Array(width * height * 4),
    noise = createFxNoiseField(9173),
    heat = new Float32Array(size * size),
    alpha = new Float32Array(size * size),
    glow = new Float32Array(size * size);
  for (let columnIndex = 0; columnIndex < smokeAtlasColumns * smokeAtlasRows; columnIndex++) {
    let column = columnIndex % smokeAtlasColumns,
      row = Math.floor(columnIndex / smokeAtlasColumns),
      noiseSeedU = columnIndex * 13.37 + 3.1,
      noiseSeedV = columnIndex * 7.77 + 1.3;
    for (let pixelRow = 0; pixelRow < size; pixelRow++)
      for (let pixelCol = 0; pixelCol < size; pixelCol++) {
        let normX = ((pixelCol + 0.5) / size) * 2 - 1,
          normY = ((pixelRow + 0.5) / size) * 2 - 1,
          edgeFade = 1 - fxSmoothstepBetween(0.78, 0.98, Math.max(Math.abs(normX), Math.abs(normY))),
          alphaChannel,
          heatChannel,
          glowChannel;
        if (columnIndex === 6) {
          let coreV = normY * 0.5 + 0.5,
            coreRadius = 0.16 + 0.5 * coreV * coreV,
            coreTurbulence = (noise.fbm(normX * 2 + noiseSeedU, coreV * 2 + noiseSeedV, 3) - 0.5) * 0.25,
            coreMask = 1 - fxSmoothstepBetween(coreRadius * 0.3, coreRadius, Math.abs(normX + coreTurbulence * coreV)),
            coreDetail = noise.fbm(normX * 9 + noiseSeedU, coreV * 2.2 + noiseSeedV, 4),
            hotCoreMask =
              1 - fxSmoothstepBetween(0.55, 0.95, coreV - (noise.noise(normX * 6 + noiseSeedU, 3.3) - 0.5) * 0.35),
            baseFade = fxSmoothstepBetween(0, 0.12, coreV);
          alphaChannel =
            coreMask * hotCoreMask * baseFade * fxSmoothstepBetween(0.22, 0.7, coreDetail + 0.25 * (1 - coreV));
          heatChannel = coreMask * hotCoreMask;
          glowChannel = alphaChannel * 0.5;
        } else {
          let isStreak = columnIndex === 7,
            lobeWidth = isStreak ? 0.3 : 0.6,
            warpU = (noise.fbm(normX * 1.4 + noiseSeedU, normY * 1.4 + noiseSeedV, 3) - 0.5) * lobeWidth,
            warpV = (noise.fbm(normX * 1.4 + noiseSeedV + 5.2, normY * 1.4 + noiseSeedU + 1.7, 3) - 0.5) * lobeWidth,
            warpedX = normX + warpU,
            warpedY = normY + warpV,
            radialDistance = Math.sqrt(warpedX * warpedX + warpedY * warpedY),
            edgeNoise = (noise.fbm(warpedX * 2.2 + noiseSeedU, warpedY * 2.2 + noiseSeedV, 3) - 0.5) * 0.6,
            discMask = 1 - fxSmoothstepBetween(0, isStreak ? 0.84 : 0.8, radialDistance + edgeNoise),
            streakDetail = noise.fbm(warpedX * 4.2 + noiseSeedU * 2, warpedY * 4.2 + noiseSeedV * 2, 5),
            coverage = discMask * (isStreak ? 0.8 + 0.7 * streakDetail : 0.25 + 1.5 * streakDetail);
          alphaChannel = fxSmoothstepBetween(isStreak ? 0.02 : 0.06, isStreak ? 0.7 : 0.95, coverage);
          heatChannel = discMask;
          glowChannel =
            discMask * 0.55 +
            discMask * noise.fbm(warpedX * 3.1 + noiseSeedU * 3, warpedY * 3.1 + noiseSeedV * 3, 3) * 0.9;
        }
        let pixelIndex = pixelRow * size + pixelCol;
        alpha[pixelIndex] = alphaChannel * edgeFade;
        glow[pixelIndex] = heatChannel;
        heat[pixelIndex] = glowChannel * edgeFade;
      }
    for (let blurRow = 0; blurRow < size; blurRow++)
      for (let blurCol = 0; blurCol < size; blurCol++) {
        let leftCol = Math.max(0, blurCol - 2),
          rightCol = Math.min(size - 1, blurCol + 2),
          topRow = Math.max(0, blurRow - 2),
          bottomRow = Math.min(size - 1, blurRow + 2),
          gradientX = ((heat[blurRow * size + rightCol] - heat[blurRow * size + leftCol]) * size) / 8,
          gradientY = ((heat[bottomRow * size + blurCol] - heat[topRow * size + blurCol]) * size) / 8,
          bumpScale = 0.55,
          tangentX = -gradientX * bumpScale,
          tangentY = -gradientY * bumpScale,
          normalLength = 1 / Math.sqrt(tangentX * tangentX + tangentY * tangentY + 1);
        tangentX *= normalLength;
        tangentY *= normalLength;
        let atlasOffset = ((row * size + blurRow) * width + column * size + blurCol) * 4,
          tileOffset = blurRow * size + blurCol;
        pixels[atlasOffset] = Math.round((tangentX * 0.5 + 0.5) * 255);
        pixels[atlasOffset + 1] = Math.round((tangentY * 0.5 + 0.5) * 255);
        pixels[atlasOffset + 2] = Math.min(255, glow[tileOffset] * 255);
        pixels[atlasOffset + 3] = Math.min(255, alpha[tileOffset] * 255);
      }
  }
  let texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  return (
    (texture.magFilter = THREE.LinearFilter),
    (texture.minFilter = THREE.LinearMipmapLinearFilter),
    (texture.generateMipmaps = true),
    (texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping),
    (texture.colorSpace = THREE.NoColorSpace),
    (texture.needsUpdate = true),
    texture
  );
}
export var additiveAtlasColumns = 4,
  additiveAtlasRows = 2,
  additiveFrameSoftDot = 0,
  additiveFrameStreak = 1,
  additiveFrameStarburst = 2,
  additiveFrameStarburstVariant = 3,
  additiveFrameRing = 4,
  additiveFrameFirePuff = 5,
  additiveFrameDroplet = 6,
  additiveFrameJetFlame = 7;
export function createAdditiveSpriteAtlasTexture(size = 128) {
  let width = size * additiveAtlasColumns,
    height = size * additiveAtlasRows,
    pixels = new Uint8Array(width * height * 4),
    noise = createFxNoiseField(4441),
    starbursts = [0, 1].map(() => {
      let spikeCount = 7 + Math.floor(noise.rnd() * 4),
        spikes = [];
      for (let spikeIndex = 0; spikeIndex < spikeCount; spikeIndex++)
        spikes.push({
          a: (spikeIndex / spikeCount + (noise.rnd() - 0.5) * 0.12) * Math.PI * 2,
          l: 0.35 + noise.rnd() * 0.6,
          w: 0.018 + noise.rnd() * 0.05,
          g: 0.5 + noise.rnd() * 0.5,
        });
      return spikes;
    });
  for (let frameIndex = 0; frameIndex < 8; frameIndex++) {
    let column = frameIndex % additiveAtlasColumns,
      row = Math.floor(frameIndex / additiveAtlasColumns);
    for (let pixelRow = 0; pixelRow < size; pixelRow++)
      for (let pixelCol = 0; pixelCol < size; pixelCol++) {
        let normX = ((pixelCol + 0.5) / size) * 2 - 1,
          normY = ((pixelRow + 0.5) / size) * 2 - 1,
          radialDistance = Math.sqrt(normX * normX + normY * normY),
          squareMask = 1 - fxSmoothstepBetween(0.86, 0.99, Math.max(Math.abs(normX), Math.abs(normY))),
          intensity = 0;
        if (frameIndex === additiveFrameSoftDot) {
          let dotFalloff = Math.max(0, 1 - radialDistance);
          intensity =
            dotFalloff * dotFalloff * dotFalloff * 0.75 + Math.exp(-radialDistance * radialDistance * 22) * 0.5;
        } else if (frameIndex === additiveFrameStreak) {
          let streakFalloff = Math.pow(Math.max(0, 1 - normX * normX), 1.5);
          intensity = Math.exp(-(normY * normY) / (0.42 * 0.42)) * streakFalloff;
        } else if (frameIndex === additiveFrameStarburst || frameIndex === additiveFrameStarburstVariant) {
          let spikes = starbursts[frameIndex - additiveFrameStarburst],
            pixelAngle = Math.atan2(normY, normX);
          for (let spike of spikes) {
            let angleDelta = Math.abs(pixelAngle - spike.a) % (Math.PI * 2);
            if (angleDelta > Math.PI) {
              angleDelta = Math.PI * 2 - angleDelta;
            }
            let spikeCurve = Math.sin(Math.min(angleDelta, 1.5)) * radialDistance;
            if (angleDelta < 1.5) {
              intensity +=
                spike.g *
                Math.exp(-(spikeCurve * spikeCurve) / (spike.w * spike.w * (0.4 + radialDistance))) *
                Math.pow(Math.max(0, 1 - radialDistance / spike.l), 1.4);
            }
          }
          intensity =
            intensity * (0.7 + 0.6 * noise.fbm(normX * 5 + frameIndex * 9, normY * 5, 3)) +
            Math.exp(-radialDistance * radialDistance * 70) * 1.2 +
            Math.max(0, 1 - radialDistance * 2.2) * 0.06;
        } else if (frameIndex === additiveFrameRing) {
          let ringAngle = Math.atan2(normY, normX),
            ringRadius = 0.78 + (noise.noise(Math.cos(ringAngle) * 2 + 5, Math.sin(ringAngle) * 2 + 5) - 0.5) * 0.04;
          intensity =
            Math.exp(-((radialDistance - ringRadius) * (radialDistance - ringRadius)) / (0.03 * 0.03)) *
              (0.6 + 0.4 * noise.noise(Math.cos(ringAngle) * 5 + 9, Math.sin(ringAngle) * 5 + 9)) +
            0.05 *
              fxSmoothstepBetween(0.2, 0.78, radialDistance) *
              (1 - fxSmoothstepBetween(0.78, 0.8, radialDistance));
        } else if (frameIndex === additiveFrameFirePuff) {
          let noiseOffsetU = (noise.fbm(normX * 1.6 + 3.3, normY * 1.6 + 8.1, 3) - 0.5) * 0.5,
            noiseOffsetV = (noise.fbm(normX * 1.6 + 7.7, normY * 1.6 + 2.2, 3) - 0.5) * 0.5,
            displacedX = normX + noiseOffsetU,
            displacedY = normY + noiseOffsetV,
            puffDistance = Math.sqrt(displacedX * displacedX + displacedY * displacedY),
            puffMask = 1 - fxSmoothstepBetween(0, 0.84, puffDistance),
            puffDetail = noise.fbm(displacedX * 4 + 1.1, displacedY * 4 + 6.6, 5);
          intensity = fxSmoothstepBetween(0.04, 0.9, puffMask * (0.3 + 1.4 * puffDetail)) * (0.45 + 0.75 * puffMask);
        } else if (frameIndex === additiveFrameDroplet) intensity = 1 - fxSmoothstepBetween(0.3, 0.62, radialDistance);
        else if (frameIndex === additiveFrameJetFlame) {
          let flameV = normX * 0.5 + 0.5,
            flameWidth = 0.22 + 0.3 * flameV,
            flameCore = Math.exp(-(normY * normY) / (flameWidth * flameWidth)) * Math.pow(flameV, 1.8),
            tailOffset = (normX - 0.8) / 0.16;
          if (normX > 0.8) {
            flameCore *= Math.max(0, 1 - tailOffset * tailOffset);
          }
          intensity = flameCore * 1.15;
        }
        intensity *= squareMask;
        let pixelValue = Math.max(0, Math.min(255, intensity * 255)),
          pixelOffset = ((row * size + pixelRow) * width + column * size + pixelCol) * 4;
        pixels[pixelOffset] = pixels[pixelOffset + 1] = pixels[pixelOffset + 2] = pixelValue;
        pixels[pixelOffset + 3] = 255;
      }
  }
  let texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  return (
    (texture.magFilter = THREE.LinearFilter),
    (texture.minFilter = THREE.LinearMipmapLinearFilter),
    (texture.generateMipmaps = true),
    (texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping),
    (texture.colorSpace = THREE.NoColorSpace),
    (texture.needsUpdate = true),
    texture
  );
}
export var decalAtlasColumns = 4,
  decalAtlasRows = 2,
  decalAtlasFrames = {
    bullet_metal: [0, 1],
    bullet_concrete: [2, 3],
    bullet_wood: [4],
    scorch: [5],
    soot: [6],
    bullet_glass: [7],
  };
export function createImpactDecalAtlas(size = 256) {
  let width = size * decalAtlasColumns,
    height = size * decalAtlasRows,
    colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  let ormCanvas = document.createElement('canvas');
  ormCanvas.width = width;
  ormCanvas.height = height;
  let normalCanvas = document.createElement('canvas');
  normalCanvas.width = width;
  normalCanvas.height = height;
  let colorCtx = colorCanvas.getContext('2d'),
    ormCtx = ormCanvas.getContext('2d'),
    normalCtx = normalCanvas.getContext('2d', { willReadFrequently: true });
  normalCtx.fillStyle = 'rgb(128,128,128)';
  normalCtx.fillRect(0, 0, width, height);
  let fillRadialGradient = (stops, radius) => {
      let gradient = normalCtx.createRadialGradient(0, 0, 0, 0, 0, radius);
      for (let [stopPosition, stopValue] of stops)
        gradient.addColorStop(stopPosition, `rgb(${stopValue},${stopValue},${stopValue})`);
      normalCtx.fillStyle = gradient;
      normalCtx.beginPath();
      normalCtx.arc(0, 0, radius, 0, Math.PI * 2);
      normalCtx.fill();
    },
    random = createFxNoiseField(77123).rnd;
  ormCtx.fillStyle = 'rgb(0,235,0)';
  ormCtx.fillRect(0, 0, width, height);
  let fullCircle = Math.PI * 2,
    drawBlob = (ctx, radius, roughness, segments = 22, stretch = 1) => {
      ctx.beginPath();
      for (let segmentIndex = 0; segmentIndex < segments; segmentIndex++) {
        let angle = (segmentIndex / segments) * fullCircle,
          segmentRadius = radius * (1 + (random() - 0.5) * roughness),
          pointX = Math.cos(angle) * segmentRadius,
          pointY = Math.sin(angle) * segmentRadius * stretch;
        if (segmentIndex) {
          ctx.lineTo(pointX, pointY);
        } else {
          ctx.moveTo(pointX, pointY);
        }
      }
      ctx.closePath();
    },
    drawStreak = (ctx, startAngle, startRadius, endRadius, wobble, strokeWidth, strokeColor) => {
      ctx.beginPath();
      let currentRadius = startRadius,
        currentAngle = startAngle;
      ctx.moveTo(Math.cos(currentAngle) * currentRadius, Math.sin(currentAngle) * currentRadius);
      let segmentCount = 5 + Math.floor(random() * 4);
      for (let segmentIndex = 1; segmentIndex <= segmentCount; segmentIndex++) {
        currentRadius = startRadius + ((endRadius - startRadius) * segmentIndex) / segmentCount;
        currentAngle += (random() - 0.5) * wobble;
        ctx.lineTo(Math.cos(currentAngle) * currentRadius, Math.sin(currentAngle) * currentRadius);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    },
    drawInFrame = (frameIndex, drawFn) => {
      let centerX = ((frameIndex % decalAtlasColumns) + 0.5) * size,
        centerY = (Math.floor(frameIndex / decalAtlasColumns) + 0.5) * size,
        halfSize = size / 2;
      for (let context of [colorCtx, ormCtx, normalCtx]) {
        context.save();
        context.beginPath();
        context.rect(centerX - halfSize, centerY - halfSize, size, size);
        context.clip();
        context.translate(centerX, centerY);
      }
      drawFn(halfSize);
      colorCtx.restore();
      ormCtx.restore();
      normalCtx.restore();
    },
    makeRadialGradient = (ctx, innerRadius, outerRadius, stops) => {
      let gradient = ctx.createRadialGradient(0, 0, innerRadius, 0, 0, outerRadius);
      for (let [stopPosition, stopColor] of stops) gradient.addColorStop(stopPosition, stopColor);
      return gradient;
    };
  for (let frameIndex of decalAtlasFrames.bullet_metal)
    drawInFrame(frameIndex, (radius) => {
      colorCtx.fillStyle = makeRadialGradient(colorCtx, radius * 0.1, radius * 0.6, [
        [0, 'rgba(14,13,12,0.4)'],
        [0.5, 'rgba(18,17,16,0.14)'],
        [1, 'rgba(20,20,20,0)'],
      ]);
      colorCtx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      let crackCount = 6 + Math.floor(random() * 5);
      for (let crackIndex = 0; crackIndex < crackCount; crackIndex++) {
        let crackAngle = random() * fullCircle;
        drawStreak(
          colorCtx,
          crackAngle,
          radius * 0.2,
          radius * (0.38 + random() * 0.45),
          0.3,
          0.8 + random() * 1,
          'rgba(8,8,8,0.55)',
        );
      }
      let craterRadius = radius * (0.24 + random() * 0.08),
        craterSquash = 0.7 + random() * 0.5,
        craterAngle = random() * fullCircle,
        drawCrater = (dentCenterX, dentCenterY, dentRadius, dentAngle, dentJitter, dentCount) => {
          for (let context of [colorCtx, ormCtx]) {
            context.save();
            context.translate(dentCenterX, dentCenterY);
            context.rotate(dentAngle);
          }
          let radii = [];
          for (let radiusIndex = 0; radiusIndex < dentCount; radiusIndex++)
            radii.push(1 + (random() - 0.5) * dentJitter);
          let traceCraterOutline = (ctx, scale) => {
            ctx.beginPath();
            for (let vertexIndex = 0; vertexIndex < dentCount; vertexIndex++) {
              let angle = (vertexIndex / dentCount) * fullCircle,
                vertexRadius = dentRadius * radii[vertexIndex] * scale,
                pointX = Math.cos(angle) * vertexRadius,
                pointY = Math.sin(angle) * vertexRadius * craterSquash;
              if (vertexIndex) {
                ctx.lineTo(pointX, pointY);
              } else {
                ctx.moveTo(pointX, pointY);
              }
            }
            ctx.closePath();
          };
          traceCraterOutline(colorCtx, 1);
          colorCtx.lineJoin = 'miter';
          colorCtx.strokeStyle = 'rgba(92,54,36,0.95)';
          colorCtx.lineWidth = Math.max(1.5, dentRadius * 0.14);
          colorCtx.stroke();
          let copperRed = 150 + Math.floor(random() * 50);
          traceCraterOutline(colorCtx, 1);
          colorCtx.fillStyle = makeRadialGradient(colorCtx, 0, dentRadius * 1.2, [
            [0, `rgb(${copperRed - 30},${copperRed - 26},${copperRed - 20})`],
            [0.7, `rgb(${copperRed + 30},${copperRed + 33},${copperRed + 36})`],
            [1, `rgb(${copperRed},${copperRed + 3},${copperRed + 6})`],
          ]);
          colorCtx.fill();
          traceCraterOutline(ormCtx, 1);
          ormCtx.fillStyle = 'rgb(0,85,255)';
          ormCtx.fill();
          colorCtx.restore();
          ormCtx.restore();
        };
      drawCrater(0, 0, craterRadius, craterAngle, 0.75, 11);
      let craterCount = 2 + Math.floor(random() * 4);
      for (let craterIndex = 0; craterIndex < craterCount; craterIndex++) {
        let craterAngle = random() * fullCircle,
          craterDistance = craterRadius * (1 + random() * 0.7);
        drawCrater(
          Math.cos(craterAngle) * craterDistance,
          Math.sin(craterAngle) * craterDistance,
          craterRadius * (0.15 + random() * 0.3),
          random() * fullCircle,
          0.8,
          7,
        );
      }
      for (let dentIndex = 0; dentIndex < 9; dentIndex++) {
        let dentAngle = random() * fullCircle,
          dentRadius = craterRadius * 0.3,
          dentEndRadius = craterRadius * (0.6 + random() * 0.3);
        colorCtx.beginPath();
        colorCtx.moveTo(Math.cos(dentAngle) * dentRadius, Math.sin(dentAngle) * dentRadius);
        colorCtx.lineTo(Math.cos(dentAngle + 0.1) * dentEndRadius, Math.sin(dentAngle + 0.1) * dentEndRadius);
        colorCtx.strokeStyle = random() < 0.5 ? 'rgba(245,246,248,0.7)' : 'rgba(70,72,76,0.5)';
        colorCtx.lineWidth = 0.8;
        colorCtx.stroke();
      }
      let sparkRadius = radius * (0.1 + random() * 0.025),
        sparkCount = 8 + Math.floor(random() * 5);
      for (let sparkIndex = 0; sparkIndex < sparkCount; sparkIndex++) {
        if (random() < 0.15) continue;
        let sparkAngle = ((sparkIndex + (random() - 0.5) * 0.6) / sparkCount) * fullCircle,
          sparkTipRadius = sparkRadius * (1.25 + random() * 0.9),
          sparkHalfWidth = 0.16 + random() * 0.16,
          fleckColor = 205 + Math.floor(random() * 50);
        colorCtx.beginPath();
        colorCtx.moveTo(
          Math.cos(sparkAngle - sparkHalfWidth) * sparkRadius * 0.9,
          Math.sin(sparkAngle - sparkHalfWidth) * sparkRadius * 0.9,
        );
        colorCtx.lineTo(Math.cos(sparkAngle) * sparkTipRadius, Math.sin(sparkAngle) * sparkTipRadius);
        colorCtx.lineTo(
          Math.cos(sparkAngle + sparkHalfWidth) * sparkRadius * 0.9,
          Math.sin(sparkAngle + sparkHalfWidth) * sparkRadius * 0.9,
        );
        colorCtx.closePath();
        colorCtx.fillStyle = `rgb(${fleckColor},${fleckColor},${Math.min(255, fleckColor + 4)})`;
        colorCtx.fill();
        colorCtx.strokeStyle = 'rgba(40,40,42,0.6)';
        colorCtx.lineWidth = 0.7;
        colorCtx.stroke();
      }
      ormCtx.beginPath();
      ormCtx.arc(0, 0, sparkRadius * 1.8, 0, fullCircle);
      ormCtx.fillStyle = 'rgb(0,60,255)';
      ormCtx.fill();
      drawBlob(colorCtx, sparkRadius, 0.3, 11);
      colorCtx.fillStyle = makeRadialGradient(colorCtx, 0, sparkRadius, [
        [0, '#000000'],
        [0.8, '#040404'],
        [1, '#141414'],
      ]);
      colorCtx.fill();
      fillRadialGradient(
        [
          [0, 0],
          [0.26, 10],
          [0.36, 240],
          [0.5, 200],
          [0.62, 100],
          [1, 128],
        ],
        sparkRadius * 3.4,
      );
      drawBlob(ormCtx, sparkRadius, 0.1, 11);
      ormCtx.fillStyle = 'rgb(0,250,0)';
      ormCtx.fill();
    });
  for (let frameIndex of decalAtlasFrames.bullet_concrete)
    drawInFrame(frameIndex, (radius) => {
      colorCtx.fillStyle = makeRadialGradient(colorCtx, radius * 0.2, radius * 0.9, [
        [0, 'rgba(186,180,168,0.22)'],
        [0.6, 'rgba(180,175,165,0.07)'],
        [1, 'rgba(170,165,155,0)'],
      ]);
      colorCtx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      let crackCount = 4 + Math.floor(random() * 4);
      for (let crackIndex = 0; crackIndex < crackCount; crackIndex++) {
        let crackAngle = random() * fullCircle,
          crackReach = radius * (0.5 + random() * 0.42);
        drawStreak(colorCtx, crackAngle, radius * 0.25, crackReach, 0.35, 1.3 + random() * 1.3, 'rgba(20,19,18,0.75)');
        if (random() < 0.5) {
          drawStreak(
            colorCtx,
            crackAngle + (random() - 0.5) * 0.6,
            crackReach * 0.7,
            crackReach * 1.05,
            0.6,
            0.9,
            'rgba(20,19,18,0.5)',
          );
        }
      }
      let holeRadius = radius * (0.33 + random() * 0.09),
        edgePointCount = 12,
        edgeJitters = [];
      for (let jitterIndex = 0; jitterIndex < edgePointCount; jitterIndex++)
        edgeJitters.push(1 + (random() - 0.5) * 0.6);
      let traceConcreteHole = (ctx, scale, offsetX, offsetY) => {
        ctx.beginPath();
        for (let pointIndex = 0; pointIndex < edgePointCount; pointIndex++) {
          let angle = (pointIndex / edgePointCount) * fullCircle,
            debrisRadius = holeRadius * edgeJitters[pointIndex] * scale;
          if (pointIndex) {
            ctx.lineTo(Math.cos(angle) * debrisRadius + offsetX, Math.sin(angle) * debrisRadius + offsetY);
          } else {
            ctx.moveTo(Math.cos(angle) * debrisRadius + offsetX, Math.sin(angle) * debrisRadius + offsetY);
          }
        }
        ctx.closePath();
      };
      traceConcreteHole(colorCtx, 1.05, 1.5, 1.5);
      colorCtx.fillStyle = 'rgba(22,21,20,0.8)';
      colorCtx.fill();
      traceConcreteHole(colorCtx, 1, 0, 0);
      colorCtx.fillStyle = makeRadialGradient(colorCtx, holeRadius * 0.1, holeRadius * 1.1, [
        [0, '#35332f'],
        [0.4, '#6f6b63'],
        [0.8, '#8f8b82'],
        [1, '#9a968c'],
      ]);
      colorCtx.fill();
      traceConcreteHole(colorCtx, 0.97, -1, -1);
      colorCtx.strokeStyle = 'rgba(206,201,190,0.55)';
      colorCtx.lineWidth = 1.2;
      colorCtx.stroke();
      for (let debrisIndex = 0; debrisIndex < 6; debrisIndex++) {
        let debrisAngle = random() * fullCircle;
        drawStreak(colorCtx, debrisAngle, holeRadius * 0.2, holeRadius * 0.9, 0.5, 1, 'rgba(28,27,25,0.5)');
      }
      for (let speckIndex = 0; speckIndex < 60; speckIndex++) {
        let speckAngle = random() * fullCircle,
          speckDistance = Math.sqrt(random()) * holeRadius * 0.85;
        colorCtx.fillStyle = random() < 0.55 ? 'rgba(36,34,32,0.6)' : 'rgba(196,191,180,0.6)';
        colorCtx.beginPath();
        colorCtx.arc(
          Math.cos(speckAngle) * speckDistance,
          Math.sin(speckAngle) * speckDistance,
          0.7 + random() * 2,
          0,
          fullCircle,
        );
        colorCtx.fill();
      }
      drawBlob(colorCtx, holeRadius * 0.3, 0.45, 9);
      colorCtx.fillStyle = makeRadialGradient(colorCtx, 0, holeRadius * 0.33, [
        [0, '#060606'],
        [0.7, '#161514'],
        [1, '#2c2a27'],
      ]);
      colorCtx.fill();
      fillRadialGradient(
        [
          [0, 0],
          [0.24, 20],
          [0.3, 70],
          [0.8, 112],
          [0.88, 150],
          [1, 128],
        ],
        holeRadius * 1.15,
      );
      for (let chunkIndex = 0; chunkIndex < 22; chunkIndex++) {
        let chunkAngle = random() * fullCircle,
          chunkDistance = holeRadius * (1.15 + random() * 1.3);
        colorCtx.fillStyle = random() < 0.5 ? 'rgba(190,185,175,0.45)' : 'rgba(30,29,27,0.45)';
        colorCtx.beginPath();
        colorCtx.arc(
          Math.cos(chunkAngle) * chunkDistance,
          Math.sin(chunkAngle) * chunkDistance,
          0.6 + random() * 1.6,
          0,
          fullCircle,
        );
        colorCtx.fill();
      }
    });
  for (let frameIndex of decalAtlasFrames.bullet_wood)
    drawInFrame(frameIndex, (radius) => {
      drawBlob(colorCtx, radius * 0.27, 0.7, 11, 1.45);
      colorCtx.fillStyle = 'rgba(206,182,140,0.85)';
      colorCtx.fill();
      for (let splinterIndex = 0; splinterIndex < 46; splinterIndex++) {
        let splinterOffsetX = (random() - 0.5) * radius * 0.62,
          splinterHalfHeight = radius * (0.25 + random() * 0.6) * (1 - Math.abs(splinterOffsetX) / (radius * 0.4)),
          splinterOffsetY = (random() - 0.5) * radius * 0.2;
        colorCtx.beginPath();
        colorCtx.moveTo(splinterOffsetX, splinterOffsetY - splinterHalfHeight);
        colorCtx.lineTo(splinterOffsetX + (random() - 0.5) * 5, splinterOffsetY + splinterHalfHeight);
        colorCtx.strokeStyle = random() < 0.5 ? 'rgba(236,216,172,0.85)' : 'rgba(88,62,38,0.7)';
        colorCtx.lineWidth = 0.8 + random() * 2.2;
        colorCtx.stroke();
      }
      drawBlob(colorCtx, radius * 0.1, 0.5, 9, 1.1);
      colorCtx.fillStyle = makeRadialGradient(colorCtx, 0, radius * 0.12, [
        [0, '#050403'],
        [0.8, '#140f0a'],
        [1, '#3a2a1a'],
      ]);
      colorCtx.fill();
      fillRadialGradient(
        [
          [0, 0],
          [0.5, 30],
          [0.8, 140],
          [1, 128],
        ],
        radius * 0.17,
      );
    });
  for (let frameIndex of decalAtlasFrames.scorch)
    drawInFrame(frameIndex, (radius) => {
      colorCtx.fillStyle = makeRadialGradient(colorCtx, 0, radius * 0.98, [
        [0, 'rgba(6,5,5,0.92)'],
        [0.3, 'rgba(10,9,8,0.85)'],
        [0.55, 'rgba(22,18,15,0.5)'],
        [0.8, 'rgba(30,24,20,0.16)'],
        [1, 'rgba(30,24,20,0)'],
      ]);
      colorCtx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      for (let ashIndex = 0; ashIndex < 90; ashIndex++) {
        let ashAngle = random() * fullCircle,
          ashInnerRadius = radius * (0.1 + random() * 0.3),
          ashOuterRadius = radius * (0.5 + random() * 0.46);
        colorCtx.beginPath();
        colorCtx.moveTo(Math.cos(ashAngle - 0.03) * ashInnerRadius, Math.sin(ashAngle - 0.03) * ashInnerRadius);
        colorCtx.lineTo(Math.cos(ashAngle) * ashOuterRadius, Math.sin(ashAngle) * ashOuterRadius);
        colorCtx.lineTo(Math.cos(ashAngle + 0.03) * ashInnerRadius, Math.sin(ashAngle + 0.03) * ashInnerRadius);
        colorCtx.closePath();
        colorCtx.fillStyle = `rgba(8,7,6,${0.12 + random() * 0.3})`;
        colorCtx.fill();
      }
      for (let sootSpotIndex = 0; sootSpotIndex < 60; sootSpotIndex++) {
        let sootAngle = random() * fullCircle,
          sootRadius = radius * (0.15 + random() * 0.6);
        colorCtx.fillStyle = random() < 0.3 ? 'rgba(150,140,128,0.25)' : 'rgba(0,0,0,0.4)';
        colorCtx.beginPath();
        colorCtx.arc(
          Math.cos(sootAngle) * sootRadius,
          Math.sin(sootAngle) * sootRadius,
          1 + random() * 4,
          0,
          fullCircle,
        );
        colorCtx.fill();
      }
    });
  for (let frameIndex of decalAtlasFrames.soot)
    drawInFrame(frameIndex, (radius) => {
      for (let sootIndex = 0; sootIndex < 14; sootIndex++) {
        let sootAngle = random() * fullCircle,
          sootOffsetDistance = random() * radius * 0.3,
          sootRadius = radius * (0.15 + random() * 0.3),
          sootCenterX = Math.cos(sootAngle) * sootOffsetDistance,
          sootCenterY = Math.sin(sootAngle) * sootOffsetDistance,
          sootGradient = colorCtx.createRadialGradient(
            sootCenterX,
            sootCenterY,
            0,
            sootCenterX,
            sootCenterY,
            sootRadius,
          );
        sootGradient.addColorStop(0, 'rgba(8,8,8,0.4)');
        sootGradient.addColorStop(1, 'rgba(8,8,8,0)');
        colorCtx.fillStyle = sootGradient;
        colorCtx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      }
      drawBlob(colorCtx, radius * 0.1, 0.4, 12);
      colorCtx.fillStyle = 'rgba(0,0,0,0.9)';
      colorCtx.fill();
    });
  for (let frameIndex of decalAtlasFrames.bullet_glass)
    drawInFrame(frameIndex, (radius) => {
      colorCtx.fillStyle = makeRadialGradient(colorCtx, 0, radius * 0.5, [
        [0, 'rgba(235,240,242,0.55)'],
        [1, 'rgba(235,240,242,0)'],
      ]);
      colorCtx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      for (let rayIndex = 0; rayIndex < 13; rayIndex++) {
        let rayAngle = ((rayIndex + random() * 0.6) / 13) * fullCircle;
        drawStreak(
          colorCtx,
          rayAngle,
          radius * 0.07,
          radius * (0.5 + random() * 0.45),
          0.12,
          0.9 + random(),
          'rgba(240,246,248,0.85)',
        );
      }
      for (let ringIndex = 0; ringIndex < 3; ringIndex++) {
        let ringRadius = radius * (0.2 + ringIndex * 0.17 + random() * 0.05);
        for (let arcIndex = 0; arcIndex < 9; arcIndex++) {
          if (random() < 0.45) continue;
          let arcStart = (arcIndex / 9) * fullCircle;
          colorCtx.beginPath();
          colorCtx.arc(0, 0, ringRadius, arcStart, arcStart + 0.5);
          colorCtx.strokeStyle = 'rgba(240,246,248,0.6)';
          colorCtx.lineWidth = 1;
          colorCtx.stroke();
        }
      }
      drawBlob(colorCtx, radius * 0.07, 0.3, 10);
      colorCtx.fillStyle = '#060606';
      colorCtx.fill();
    });
  let colorTexture = new THREE.CanvasTexture(colorCanvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.anisotropy = 4;
  let ormTexture = new THREE.CanvasTexture(ormCanvas);
  ormTexture.colorSpace = THREE.NoColorSpace;
  let uvInset = 2 / size,
    uvForFrame = (frameIndex) => {
      let column = frameIndex % decalAtlasColumns,
        row = Math.floor(frameIndex / decalAtlasColumns);
      return [
        (column + uvInset) / decalAtlasColumns,
        1 - (row + 1 - uvInset) / decalAtlasRows,
        (column + 1 - uvInset) / decalAtlasColumns,
        1 - (row + uvInset) / decalAtlasRows,
      ];
    },
    normalTexture = null;
  try {
    let maskImageData = normalCtx.getImageData(0, 0, width, height),
      maskData = maskImageData.data;
    if (maskData && maskData.length === width * height * 4) {
      let normalImageData = normalCtx.createImageData(width, height),
        normalData = normalImageData.data,
        slopeScale = 5 / 255;
      for (let row = 0; row < height; row++) {
        let rowAboveOffset = Math.max(0, row - 1) * width,
          rowBelowOffset = Math.min(height - 1, row + 1) * width;
        for (let column = 0; column < width; column++) {
          let leftColumn = Math.max(0, column - 1),
            rightColumn = Math.min(width - 1, column + 1),
            slopeX =
              (maskData[(row * width + rightColumn) * 4] - maskData[(row * width + leftColumn) * 4]) * slopeScale,
            slopeY = (maskData[(rowBelowOffset + column) * 4] - maskData[(rowAboveOffset + column) * 4]) * slopeScale,
            normalScale = 1 / Math.sqrt(slopeX * slopeX + slopeY * slopeY + 1),
            pixelIndex = (row * width + column) * 4;
          normalData[pixelIndex] = (-slopeX * normalScale * 0.5 + 0.5) * 255;
          normalData[pixelIndex + 1] = (slopeY * normalScale * 0.5 + 0.5) * 255;
          normalData[pixelIndex + 2] = (normalScale * 0.5 + 0.5) * 255;
          normalData[pixelIndex + 3] = 255;
        }
      }
      normalCtx.putImageData(normalImageData, 0, 0);
      normalTexture = new THREE.CanvasTexture(normalCanvas);
      normalTexture.colorSpace = THREE.NoColorSpace;
    }
  } catch {
    normalTexture = null;
  }
  return { map: colorTexture, orm: ormTexture, nrm: normalTexture, uv: uvForFrame };
}
var particleVertexShader = `
attribute vec4 aPos;    // xyz centre, w size (m)
attribute vec4 aAxis;   // mode 1: stretch axis (length = streak length); mode 2: plane normal; w = roll (rad)
attribute vec4 aCol;    // rgb (HDR), a
attribute vec4 aMisc;   // x atlas frame, y mode (0 billboard, 1 velocity-stretched, 2 surface-aligned), z age 0..1, w sun visibility
uniform vec2 uAtlas;
uniform float uPx;      // world size of one pixel at distance 1
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vOff;
varying vec3 vToCam;
varying vec3 vInfo;     // view z, age, shade
varying float vSoftD;
varying vec3 vT;
varying vec3 vB;
void main() {
  vec2 c = position.xy;
  vec3 center = aPos.xyz; float size = aPos.w; float mode = aMisc.y;
  vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 toCam = cameraPosition - center; float dist = length(toCam); toCam /= max(dist, 1e-4);
  float sn = sin(aAxis.w), cs = cos(aAxis.w);
  vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
  vec3 off; float comp = 1.0;
  if (mode < 0.5) {
    off = (camR * rc.x + camU * rc.y) * size;
    vT = camR * cs + camU * sn; vB = camU * cs - camR * sn;
  } else if (mode < 1.5) {
    float len = length(aAxis.xyz); vec3 d = aAxis.xyz / max(len, 1e-5);
    vec3 side = cross(d, toCam); float sl = length(side); side = sl > 1e-3 ? side / sl : camR;
    float w = max(size, dist * uPx * 1.4); comp = size / w;
    if (aMisc.w > 1.5) w = min(w, dist * uPx * aMisc.w);       // additive only: cap on-screen width (tracers near the lens)
    off = d * (c.x * max(len, w)) + side * (c.y * w);
    vT = d; vB = side;
  } else {
    vec3 n = normalize(aAxis.xyz);
    vec3 t = normalize(abs(n.y) > 0.9 ? cross(n, vec3(1.0, 0.0, 0.0)) : cross(vec3(0.0, 1.0, 0.0), n));
    vec3 b = cross(n, t);
    off = (t * rc.x + b * rc.y) * size;
    vT = t * cs + b * sn; vB = b * cs - t * sn;
  }
  vec4 mv = viewMatrix * vec4(center + off, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = floor(aMisc.x + 0.5);
  float col = mod(f, uAtlas.x), row = floor(f / uAtlas.x);
  vUv = (vec2(col, row) + c + 0.5) / uAtlas;
  vCol = vec4(aCol.rgb * comp, aCol.a);
  vOff = off / max(size, 1e-4);
  vToCam = toCam;
  vInfo = vec3(mv.z, aMisc.z, aMisc.w);
  vSoftD = clamp(size * 0.4, 0.04, 0.7);
}`,
  softParticleFragmentShader = `
uniform sampler2D uTex;
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform vec2 uNearFar;
uniform float uSoft;
varying vec2 vUv;
varying vec4 vCol;
varying vec3 vOff;
varying vec3 vToCam;
varying vec3 vInfo;
varying float vSoftD;
varying vec3 vT;
varying vec3 vB;
float softFade() {
  float s = 1.0;
  if (uSoft > 0.5) {
    float d = texture2D(uDepth, gl_FragCoord.xy / uRes).x;
    float zs = (uNearFar.x * uNearFar.y) / ((uNearFar.y - uNearFar.x) * d - uNearFar.y);
    s = clamp((vInfo.x - zs) / vSoftD, 0.0, 1.0);
  }
  return s;
}`,
  litParticleFragmentShader =
    softParticleFragmentShader +
    `
uniform vec3 uSun, uSunDir, uAmbLo, uAmbHi;
void main() {
  vec4 t = texture2D(uTex, vUv);
  float er = vInfo.y * 0.45;                                  // wisps erode as the puff ages
  float a = smoothstep(er, er + (vInfo.z > 1.5 ? 0.38 : 0.6), t.a) * vCol.a;   // fire lobes: denser body, crisper edge
  a *= softFade() * smoothstep(0.2, 0.9, -vInfo.x);           // soft intersection + fade right at the lens
  if (a < 0.004) discard;
  vec3 V = normalize(vToCam);
  vec3 q = vOff * 2.0; float r2 = min(dot(q, q), 1.0);
  vec3 Ns = q + V * (sqrt(1.0 - r2) * 0.9 + 0.05);            // overall sphere normal
  vec2 tn = t.rg * 2.0 - 1.0;                                 // billow normal from the flipbook
  vec3 Nb = vT * tn.x + vB * tn.y + V * sqrt(max(1.0 - dot(tn, tn), 0.0));
  vec3 N = normalize(Ns * 0.55 + Nb);
  float wrap = clamp((dot(N, uSunDir) + 0.45) / 1.45, 0.0, 1.0);
  float back = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 5.0);   // looking into the sun: forward scatter through thin edges
  float thin = 1.0 - t.b * smoothstep(0.0, 0.5, a);
  float hot = step(1.5, vInfo.z), shade = vInfo.z - 2.0 * hot;      // aMisc.w >= 2: emissive fire lobe (colour = emission)
  vec3 sun = uSun * (wrap * wrap * 0.85 + back * (0.15 + 1.3 * thin)) * shade;
  vec3 amb = mix(uAmbLo, uAmbHi, N.y * 0.5 + 0.5) * (1.0 - 0.35 * t.b);
  vec3 col = vCol.rgb * (amb + sun);
  if (hot > 0.5) {
    // alpha-blended fire: hot dense cores, dim orange skin, soot underneath. Because it is NOT additive, overlapping lobes
    // keep their shape and smoke in front can occlude them.
    float lump = clamp(dot(tn, vec2(0.6, 0.8)) * 0.6 + 0.5, 0.0, 1.0);
    float core = t.b * t.b * smoothstep(0.15, 0.9, t.a);
    vec3 fire = vCol.rgb * (0.10 + 1.7 * core) * (0.45 + 1.1 * lump);
    col = vec3(0.045, 0.042, 0.04) * (amb + sun) + fire;
  }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;                         // premultiply after the (possibly no-op) output transform
}`,
  additiveParticleFragmentShader =
    softParticleFragmentShader +
    `
void main() {
  float t = texture2D(uTex, vUv).r;
  float k = t * vCol.a * softFade();
  if (k < 0.002) discard;
  gl_FragColor = vec4(vCol.rgb * k, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  particleViewportSizeScratch = new THREE.Vector2();
export function createInstancedQuadBatch(
  game,
  capacity,
  {
    lit: isLit,
    tex: texture,
    cols: atlasColumns,
    rows: atlasRows,
    renderOrder: renderOrder,
    sun: sunColor,
    sunDir: sunDirection,
    ambLo: ambientLow,
    ambHi: ambientHigh,
  },
) {
  let geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  let createAttribute = (attributeName) => {
      let attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      return (attribute.setUsage(THREE.DynamicDrawUsage), geometry.setAttribute(attributeName, attribute), attribute);
    },
    positionAttribute = createAttribute('aPos'),
    axisAttribute = createAttribute('aAxis'),
    colorAttribute = createAttribute('aCol'),
    miscAttribute = createAttribute('aMisc');
  geometry.instanceCount = 0;
  let uniforms = {
    uTex: { value: texture },
    uAtlas: { value: new THREE.Vector2(atlasColumns, atlasRows) },
    uPx: { value: 0.001 },
    uDepth: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uNearFar: { value: new THREE.Vector2(0.08, 900) },
    uSoft: { value: 0 },
  };
  if (isLit) {
    Object.assign(uniforms, {
      uSun: { value: sunColor },
      uSunDir: { value: sunDirection },
      uAmbLo: { value: ambientLow },
      uAmbHi: { value: ambientHigh },
    });
  }
  let material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: particleVertexShader,
    fragmentShader: isLit ? litParticleFragmentShader : additiveParticleFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    fog: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: isLit ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  material.name = isLit ? 'fx_lit' : 'fx_add';
  let mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.name = material.name;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    let renderTarget = renderer.getRenderTarget(),
      viewportHeight;
    if (renderTarget) {
      viewportHeight = renderTarget.height;
    } else {
      renderer.getDrawingBufferSize(particleViewportSizeScratch);
      viewportHeight = particleViewportSizeScratch.y;
    }
    let projectionElements = camera.projectionMatrix.elements;
    uniforms.uPx.value = 2 / (Math.max(projectionElements[5], 0.001) * Math.max(viewportHeight, 1));
    let renderPipeline = game.render,
      depthTexture = renderPipeline && renderPipeline.depthTexture;
    if (
      depthTexture &&
      depthTexture.image &&
      camera === game.camera &&
      renderPipeline.depthTextureIsLive !== true &&
      // Developer-only URL setting: fxsoft=0 disables depth-based soft-particle fading.
      game.params.fxsoft !== '0'
    ) {
      uniforms.uDepth.value = depthTexture;
      uniforms.uSoft.value = 1;
      if (renderPipeline.resolution && renderPipeline.resolution.x > 0) {
        uniforms.uRes.value.set(renderPipeline.resolution.x, renderPipeline.resolution.y);
      } else {
        uniforms.uRes.value.set(depthTexture.image.width || 1, depthTexture.image.height || 1);
      }
      uniforms.uNearFar.value.set(camera.near, camera.far);
    } else {
      uniforms.uDepth.value = null;
      uniforms.uSoft.value = 0;
    }
  };
  let positions = positionAttribute.array,
    axes = axisAttribute.array,
    colors = colorAttribute.array,
    misc = miscAttribute.array,
    batch = {
      mesh: mesh,
      cap: capacity,
      n: 0,
      P: positions,
      A: axes,
      C: colors,
      M: misc,
      begin() {
        batch.n = 0;
      },
      push(pos0, pos1, pos2, size, axisX, axisY, axisZ, roll, colorR, colorG, colorB, colorA, frame, mode, age, shade) {
        let instanceIndex = batch.n;
        if (instanceIndex >= capacity) return false;
        let componentIndex = instanceIndex * 4;
        return (
          (positions[componentIndex] = pos0),
          (positions[componentIndex + 1] = pos1),
          (positions[componentIndex + 2] = pos2),
          (positions[componentIndex + 3] = size),
          (axes[componentIndex] = axisX),
          (axes[componentIndex + 1] = axisY),
          (axes[componentIndex + 2] = axisZ),
          (axes[componentIndex + 3] = roll),
          (colors[componentIndex] = colorR),
          (colors[componentIndex + 1] = colorG),
          (colors[componentIndex + 2] = colorB),
          (colors[componentIndex + 3] = colorA),
          (misc[componentIndex] = frame),
          (misc[componentIndex + 1] = mode),
          (misc[componentIndex + 2] = age),
          (misc[componentIndex + 3] = shade),
          (batch.n = instanceIndex + 1),
          true
        );
      },
      end: null,
    },
    attributes = [positionAttribute, axisAttribute, colorAttribute, miscAttribute];
  return (
    (batch.end = () => {
      let instanceCount = batch.n;
      if (((geometry.instanceCount = instanceCount), (mesh.visible = instanceCount > 0), !!instanceCount))
        for (let attributeIndex = 0; attributeIndex < 4; attributeIndex++) {
          let attribute = attributes[attributeIndex];
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, instanceCount * 4);
          attribute.needsUpdate = true;
        }
    }),
    batch
  );
}
export var particleGroundBounceFlag = 1,
  particleGroundKillFlag = 2,
  particleGroundStickFlag = 4,
  ParticlePool = class {
    constructor(capacity, sorted) {
      this.cap = capacity;
      this.sorted = sorted;
      this.n = 0;
      this.freeTop = capacity;
      let createArray = () => new Float32Array(capacity);
      this.px = createArray();
      this.py = createArray();
      this.pz = createArray();
      this.vx = createArray();
      this.vy = createArray();
      this.vz = createArray();
      this.age = createArray();
      this.life = createArray();
      this.s0 = createArray();
      this.s1 = createArray();
      this.sk = createArray();
      this.rot = createArray();
      this.rotv = createArray();
      this.r = createArray();
      this.g = createArray();
      this.b = createArray();
      this.a = createArray();
      this.drag = createArray();
      this.grav = createArray();
      this.wind = createArray();
      this.turb = createArray();
      this.seed = createArray();
      this.fin = createArray();
      this.fout = createArray();
      this.stretch = createArray();
      this.shade = createArray();
      this.key = createArray();
      this.gy = createArray();
      this.frame = new Uint8Array(capacity);
      this.mode = new Uint8Array(capacity);
      this.flags = new Uint8Array(capacity);
      this.ramp = new Uint8Array(capacity);
      this.order = new Uint16Array(capacity);
      this.free = new Uint16Array(capacity);
      for (let fillIndex = 0; fillIndex < capacity; fillIndex++) this.free[fillIndex] = capacity - 1 - fillIndex;
    }
    clear() {
      this.n = 0;
      this.freeTop = this.cap;
      for (let slotIndex = 0; slotIndex < this.cap; slotIndex++) this.free[slotIndex] = this.cap - 1 - slotIndex;
    }
    emit(posX, posY, posZ, velX, velY, velZ, life, size0, size1) {
      if (this.freeTop === 0) return -1;
      let slotIndex = this.free[--this.freeTop];
      return (
        (this.order[this.n++] = slotIndex),
        (this.px[slotIndex] = posX),
        (this.py[slotIndex] = posY),
        (this.pz[slotIndex] = posZ),
        (this.vx[slotIndex] = velX),
        (this.vy[slotIndex] = velY),
        (this.vz[slotIndex] = velZ),
        (this.age[slotIndex] = -1),
        (this.life[slotIndex] = life),
        (this.s0[slotIndex] = size0),
        (this.s1[slotIndex] = size1),
        (this.sk[slotIndex] = 2),
        (this.rot[slotIndex] = 0),
        (this.rotv[slotIndex] = 0),
        (this.r[slotIndex] = 1),
        (this.g[slotIndex] = 1),
        (this.b[slotIndex] = 1),
        (this.a[slotIndex] = 1),
        (this.drag[slotIndex] = 0),
        (this.grav[slotIndex] = 0),
        (this.wind[slotIndex] = 0),
        (this.turb[slotIndex] = 0),
        (this.seed[slotIndex] = Math.random() * 100),
        (this.fin[slotIndex] = 0),
        (this.fout[slotIndex] = 0.5),
        (this.stretch[slotIndex] = 0.02),
        (this.shade[slotIndex] = 1),
        (this.key[slotIndex] = 0),
        (this.gy[slotIndex] = 0),
        (this.frame[slotIndex] = 0),
        (this.mode[slotIndex] = 0),
        (this.flags[slotIndex] = 0),
        (this.ramp[slotIndex] = 0),
        slotIndex
      );
    }
    update(deltaTime, batch, windPosition, windVelocity, time) {
      let {
          px: pxArray,
          py: pyArray,
          pz: pzArray,
          vx: vxArray,
          vy: vyArray,
          vz: vzArray,
          age: ageArray,
          life: lifeArray,
          order: orderArray,
          flags: flagsArray,
        } = this,
        windX = windPosition.x,
        windY = windPosition.y,
        windZ = windPosition.z,
        writeIndex = 0,
        count = this.n;
      for (let loopIndex = 0; loopIndex < count; loopIndex++) {
        let slotIndex = orderArray[loopIndex];
        if (ageArray[slotIndex] < 0) ageArray[slotIndex] = 0;
        else {
          if (((ageArray[slotIndex] += deltaTime), ageArray[slotIndex] >= lifeArray[slotIndex])) {
            this.free[this.freeTop++] = slotIndex;
            continue;
          }
          let dragFactor = 1 - Math.exp(-this.drag[slotIndex] * deltaTime),
            windForce = this.wind[slotIndex];
          vxArray[slotIndex] += (windVelocity.x * windForce - vxArray[slotIndex]) * dragFactor;
          vyArray[slotIndex] += (windVelocity.y * windForce - vyArray[slotIndex]) * dragFactor;
          vzArray[slotIndex] += (windVelocity.z * windForce - vzArray[slotIndex]) * dragFactor;
          vyArray[slotIndex] -= this.grav[slotIndex] * deltaTime;
          let turbulence = this.turb[slotIndex];
          if (turbulence > 0) {
            let particleSeed = this.seed[slotIndex];
            vxArray[slotIndex] +=
              Math.sin(pyArray[slotIndex] * 2.3 + particleSeed + time * 1.7) * turbulence * deltaTime;
            vzArray[slotIndex] +=
              Math.cos(pxArray[slotIndex] * 1.9 + particleSeed * 1.3 + time * 1.3) * turbulence * deltaTime;
            vyArray[slotIndex] +=
              Math.sin(pzArray[slotIndex] * 2.1 + particleSeed * 0.7 + time * 2.1) * turbulence * 0.4 * deltaTime;
          }
          pxArray[slotIndex] += vxArray[slotIndex] * deltaTime;
          pyArray[slotIndex] += vyArray[slotIndex] * deltaTime;
          pzArray[slotIndex] += vzArray[slotIndex] * deltaTime;
          this.rot[slotIndex] += this.rotv[slotIndex] * deltaTime;
          let particleFlags = flagsArray[slotIndex],
            groundHeight = this.gy[slotIndex] + 0.012;
          if (particleFlags && pyArray[slotIndex] < groundHeight) {
            if (particleFlags & particleGroundKillFlag) {
              this.free[this.freeTop++] = slotIndex;
              continue;
            }
            if (particleFlags & particleGroundBounceFlag) {
              pyArray[slotIndex] = groundHeight;
              if (vyArray[slotIndex] < 0) {
                vyArray[slotIndex] = -vyArray[slotIndex] * (0.25 + (this.seed[slotIndex] % 1) * 0.3);
                vxArray[slotIndex] *= 0.65;
                vzArray[slotIndex] *= 0.65;
              }
            } else if (particleFlags & particleGroundStickFlag) {
              pyArray[slotIndex] = groundHeight;
              vxArray[slotIndex] = vyArray[slotIndex] = vzArray[slotIndex] = 0;
            }
          }
        }
        if (this.sorted) {
          let deltaFromCameraX = pxArray[slotIndex] - windX,
            deltaFromCameraY = pyArray[slotIndex] - windY,
            deltaFromCameraZ = pzArray[slotIndex] - windZ;
          this.key[slotIndex] =
            deltaFromCameraX * deltaFromCameraX +
            deltaFromCameraY * deltaFromCameraY +
            deltaFromCameraZ * deltaFromCameraZ;
        }
        orderArray[writeIndex++] = slotIndex;
      }
      if (((this.n = writeIndex), this.sorted && writeIndex > 1)) {
        let sortKeys = this.key;
        for (let insertIndex = 1; insertIndex < writeIndex; insertIndex++) {
          let currentValue = orderArray[insertIndex],
            insertValue = sortKeys[currentValue],
            scanIndex = insertIndex - 1;
          for (; scanIndex >= 0 && sortKeys[orderArray[scanIndex]] < insertValue; ) {
            orderArray[scanIndex + 1] = orderArray[scanIndex];
            scanIndex--;
          }
          orderArray[scanIndex + 1] = currentValue;
        }
      }
      for (let pushIndex = 0; pushIndex < writeIndex; pushIndex++) {
        let slotIndex = orderArray[pushIndex],
          progress = ageArray[slotIndex] / lifeArray[slotIndex],
          inverseProgress = 1 - progress,
          sizeEase = 1 - Math.pow(inverseProgress, this.sk[slotIndex]),
          currentSize = this.s0[slotIndex] + (this.s1[slotIndex] - this.s0[slotIndex]) * sizeEase,
          currentAlpha = this.a[slotIndex],
          fadeIn = this.fin[slotIndex],
          fadeOut = this.fout[slotIndex];
        if ((fadeIn > 0 && progress < fadeIn && (currentAlpha *= progress / fadeIn), progress > fadeOut)) {
          let fadeOutFactor = 1 - (progress - fadeOut) / (1 - fadeOut);
          currentAlpha *= fadeOutFactor * fadeOutFactor * (3 - 2 * fadeOutFactor);
        }
        let colorR = this.r[slotIndex],
          colorG = this.g[slotIndex],
          colorB = this.b[slotIndex],
          rampMode = this.ramp[slotIndex];
        if (rampMode === 1) {
          colorR *= Math.pow(inverseProgress, 0.5);
          colorG *= Math.pow(inverseProgress, 1.4);
          colorB *= Math.pow(inverseProgress, 3);
        } else if (rampMode === 2) {
          let heatFade = 1 - Math.pow(progress, 1.6),
            heatScale = heatFade * Math.sqrt(heatFade);
          colorR *= heatScale;
          colorG *= (0.22 + 0.78 * Math.pow(heatFade, 1.3)) * heatScale;
          colorB *= (0.04 + 0.96 * Math.pow(heatFade, 3.5)) * heatScale;
        } else if (rampMode === 3) {
          let flicker = 0.55 + 0.45 * Math.sin(time * 17 + this.seed[slotIndex] * 9);
          colorR *= flicker;
          colorG *= flicker * (0.6 + 0.4 * inverseProgress);
          colorB *= flicker * inverseProgress;
        }
        let mode = this.mode[slotIndex],
          stretchX = 0,
          stretchY = 1,
          stretchZ = 0;
        if (mode === 1) {
          let stretchAmount = this.stretch[slotIndex];
          stretchX = vxArray[slotIndex] * stretchAmount;
          stretchY = vyArray[slotIndex] * stretchAmount;
          stretchZ = vzArray[slotIndex] * stretchAmount;
        }
        if (
          !batch.push(
            pxArray[slotIndex],
            pyArray[slotIndex],
            pzArray[slotIndex],
            currentSize,
            stretchX,
            stretchY,
            stretchZ,
            this.rot[slotIndex],
            colorR,
            colorG,
            colorB,
            currentAlpha,
            this.frame[slotIndex],
            mode,
            progress,
            this.shade[slotIndex],
          )
        )
          break;
      }
    }
  },
  TracerPool = class {
    constructor(capacity = 48) {
      this.cap = capacity;
      this.n = 0;
      let createArray = () => new Float32Array(capacity);
      this.fx = createArray();
      this.fy = createArray();
      this.fz = createArray();
      this.dx = createArray();
      this.dy = createArray();
      this.dz = createArray();
      this.dist = createArray();
      this.speed = createArray();
      this.trav = createArray();
      this.len = createArray();
      this.width = createArray();
      this.r = createArray();
      this.g = createArray();
      this.b = createArray();
      this.frames = new Uint8Array(capacity);
    }
    clear() {
      this.n = 0;
    }
    add(start, end, colorR, colorG, colorB, speed, width) {
      let slotIndex = this.n;
      if (slotIndex >= this.cap) {
        slotIndex = 0;
      } else {
        this.n++;
      }
      let directionX = end.x - start.x,
        directionY = end.y - start.y,
        directionZ = end.z - start.z,
        distance = Math.sqrt(directionX * directionX + directionY * directionY + directionZ * directionZ);
      if (distance < 0.001) {
        if (slotIndex === this.n - 1) {
          this.n--;
        }
        return;
      }
      this.fx[slotIndex] = start.x;
      this.fy[slotIndex] = start.y;
      this.fz[slotIndex] = start.z;
      this.dx[slotIndex] = directionX / distance;
      this.dy[slotIndex] = directionY / distance;
      this.dz[slotIndex] = directionZ / distance;
      this.dist[slotIndex] = distance;
      this.speed[slotIndex] = speed;
      this.trav[slotIndex] = 0;
      this.len[slotIndex] = Math.min(Math.max(speed * 0.022, 2), 7);
      this.width[slotIndex] = width;
      this.r[slotIndex] = colorR;
      this.g[slotIndex] = colorG;
      this.b[slotIndex] = colorB;
      this.frames[slotIndex] = 0;
    }
    update(deltaTime, batch, streakFrame, glowFrame) {
      let count = this.n;
      for (let slotIndex = 0; slotIndex < count; slotIndex++) {
        let speed = this.speed[slotIndex],
          distance = this.dist[slotIndex],
          length = this.len[slotIndex];
        if (this.frames[slotIndex] === 0) {
          this.trav[slotIndex] = Math.min(distance, speed * Math.max(deltaTime, 0.008) * (0.35 + Math.random() * 0.4));
        } else {
          this.trav[slotIndex] += speed * deltaTime;
        }
        let headDistance = Math.min(this.trav[slotIndex], distance),
          tailDistance = Math.max(0, this.trav[slotIndex] - length);
        if (tailDistance >= distance) {
          if (this.frames[slotIndex] >= 2) {
            if ((count--, slotIndex !== count)) {
              for (let fieldName of tracerFieldNames) this[fieldName][slotIndex] = this[fieldName][count];
              this.frames[slotIndex] = this.frames[count];
            }
            slotIndex--;
            continue;
          }
          tailDistance = Math.max(0, distance - length * 0.5);
          headDistance = distance;
        }
        this.frames[slotIndex] = Math.min(250, this.frames[slotIndex] + 1);
        let centerDistance = (headDistance + tailDistance) * 0.5,
          streakLength = Math.max(headDistance - tailDistance, 0.05),
          directionX = this.dx[slotIndex],
          directionY = this.dy[slotIndex],
          directionZ = this.dz[slotIndex],
          width = this.width[slotIndex],
          centerX = this.fx[slotIndex] + directionX * centerDistance,
          centerY = this.fy[slotIndex] + directionY * centerDistance,
          centerZ = this.fz[slotIndex] + directionZ * centerDistance,
          colorR = this.r[slotIndex],
          colorG = this.g[slotIndex],
          colorB = this.b[slotIndex];
        batch.push(
          centerX,
          centerY,
          centerZ,
          width,
          directionX * streakLength,
          directionY * streakLength,
          directionZ * streakLength,
          0,
          colorR,
          colorG,
          colorB,
          1,
          streakFrame,
          1,
          0,
          5,
        );
        batch.push(
          centerX,
          centerY,
          centerZ,
          width * 6,
          directionX * streakLength * 1.05,
          directionY * streakLength * 1.05,
          directionZ * streakLength * 1.05,
          0,
          colorR * 0.04,
          colorG * 0.032,
          colorB * 0.028,
          1,
          streakFrame,
          1,
          0,
          28,
        );
        batch.push(
          this.fx[slotIndex] + directionX * headDistance,
          this.fy[slotIndex] + directionY * headDistance,
          this.fz[slotIndex] + directionZ * headDistance,
          width * 5,
          0,
          1,
          0,
          0,
          colorR * 0.2,
          colorG * 0.16,
          colorB * 0.12,
          1,
          glowFrame,
          0,
          0,
          1,
        );
      }
      this.n = count;
    }
  },
  tracerFieldNames = ['fx', 'fy', 'fz', 'dx', 'dy', 'dz', 'dist', 'speed', 'trav', 'len', 'width', 'r', 'g', 'b'],
  instanceMatrixScratch = new THREE.Matrix4(),
  instanceQuaternionScratch = new THREE.Quaternion(),
  instancePositionScratch = new THREE.Vector3(),
  instanceScaleScratch = new THREE.Vector3(),
  debrisAxisScratch = new THREE.Vector3();
function createJitteredChunkGeometry() {
  let geometry = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2),
    positions = geometry.attributes.position,
    jitterState = 1234.5,
    nextJitter = () => (
      (jitterState = Math.sin(jitterState * 12.9898 + 78.233) * 43758.5453),
      (jitterState -= Math.floor(jitterState)),
      jitterState
    ),
    jitterCache = new Map();
  for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
    let cacheKey =
        positions.getX(vertexIndex).toFixed(3) +
        ',' +
        positions.getY(vertexIndex).toFixed(3) +
        ',' +
        positions.getZ(vertexIndex).toFixed(3),
      cached = jitterCache.get(cacheKey);
    if (!cached) {
      let jitteredX = positions.getX(vertexIndex),
        jitteredY = positions.getY(vertexIndex),
        jitteredZ = positions.getZ(vertexIndex),
        cornerScale = Math.abs(jitteredX) > 0.49 && Math.abs(jitteredZ) > 0.49 ? 0.72 + nextJitter() * 0.2 : 1;
      jitteredX = jitteredX * cornerScale + (nextJitter() - 0.5) * 0.14;
      jitteredZ = jitteredZ * cornerScale + (nextJitter() - 0.5) * 0.14;
      jitteredY = jitteredY * (0.8 + nextJitter() * 0.3) + (nextJitter() - 0.5) * 0.1;
      cached = [jitteredX, jitteredY, jitteredZ];
      jitterCache.set(cacheKey, cached);
    }
    positions.setXYZ(vertexIndex, cached[0], cached[1], cached[2]);
  }
  return ((geometry = geometry.toNonIndexed()), geometry.computeVertexNormals(), geometry);
}
export var DebrisChunkPool = class {
    constructor(game, capacity = 256) {
      this.G = game;
      this.cap = capacity;
      this.next = 0;
      this.live = 0;
      let debrisMaterial = new THREE.MeshStandardMaterial({ color: 16777215, roughness: 0.82, metalness: 0.05 });
      debrisMaterial.name = 'fx_debris';
      let mesh = (this.mesh = new THREE.InstancedMesh(createJitteredChunkGeometry(), debrisMaterial, capacity));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.name = 'fx_debris';
      let createArray = () => new Float32Array(capacity);
      this.px = createArray();
      this.py = createArray();
      this.pz = createArray();
      this.vx = createArray();
      this.vy = createArray();
      this.vz = createArray();
      this.ax = createArray();
      this.ay = createArray();
      this.az = createArray();
      this.ang = createArray();
      this.spin = createArray();
      this.sx = createArray();
      this.sy = createArray();
      this.sz = createArray();
      this.age = createArray();
      this.life = createArray();
      this.floor = createArray();
      this.state = new Uint8Array(capacity);
      instanceMatrixScratch.makeScale(0, 0, 0);
      for (let slotIndex = 0; slotIndex < capacity; slotIndex++)
        instanceMatrixScratch.toArray(mesh.instanceMatrix.array, slotIndex * 16);
      mesh.visible = false;
    }
    clear() {
      this.state.fill(0);
      instanceMatrixScratch.makeScale(0, 0, 0);
      for (let slotIndex = 0; slotIndex < this.cap; slotIndex++)
        instanceMatrixScratch.toArray(this.mesh.instanceMatrix.array, slotIndex * 16);
      this.mesh.instanceMatrix.needsUpdate = true;
      this.live = 0;
      this.mesh.visible = false;
    }
    add(posX, posY, posZ, velX, velY, velZ, sizeX, sizeY, sizeZ, colorR, colorG, colorB, life, floorHeight) {
      let slotIndex = this.next;
      this.next = (slotIndex + 1) % this.cap;
      this.px[slotIndex] = posX;
      this.py[slotIndex] = posY;
      this.pz[slotIndex] = posZ;
      this.vx[slotIndex] = velX;
      this.vy[slotIndex] = velY;
      this.vz[slotIndex] = velZ;
      let randomAxisX = Math.random() - 0.5,
        randomAxisY = Math.random() - 0.5,
        randomAxisZ = Math.random() - 0.5,
        axisLength = Math.hypot(randomAxisX, randomAxisY, randomAxisZ) || 1;
      this.ax[slotIndex] = randomAxisX / axisLength;
      this.ay[slotIndex] = randomAxisY / axisLength;
      this.az[slotIndex] = randomAxisZ / axisLength;
      this.ang[slotIndex] = Math.random() * 6.28;
      this.spin[slotIndex] = (Math.random() - 0.5) * 50;
      this.sx[slotIndex] = sizeX;
      this.sy[slotIndex] = sizeY;
      this.sz[slotIndex] = sizeZ;
      this.age[slotIndex] = 0;
      this.life[slotIndex] = life;
      this.floor[slotIndex] = floorHeight;
      this.state[slotIndex] = 1;
      let colorArray = this.mesh.instanceColor.array;
      colorArray[slotIndex * 3] = colorR;
      colorArray[slotIndex * 3 + 1] = colorG;
      colorArray[slotIndex * 3 + 2] = colorB;
      this.mesh.instanceColor.needsUpdate = true;
    }
    update(deltaTime) {
      let state = this.state,
        matrices = this.mesh.instanceMatrix.array,
        aliveCount = 0,
        matricesDirty = false;
      for (let slotIndex = 0; slotIndex < this.cap; slotIndex++) {
        let stateValue = state[slotIndex];
        if (!stateValue) continue;
        this.age[slotIndex] += deltaTime;
        let remainingLife = this.life[slotIndex] - this.age[slotIndex];
        if (remainingLife <= 0) {
          state[slotIndex] = 0;
          instanceMatrixScratch.makeScale(0, 0, 0);
          instanceMatrixScratch.toArray(matrices, slotIndex * 16);
          matricesDirty = true;
          continue;
        }
        if ((aliveCount++, stateValue === 2 && remainingLife > 0.5)) continue;
        if (stateValue === 1) {
          this.vy[slotIndex] -= 9.81 * deltaTime;
          this.px[slotIndex] += this.vx[slotIndex] * deltaTime;
          this.py[slotIndex] += this.vy[slotIndex] * deltaTime;
          this.pz[slotIndex] += this.vz[slotIndex] * deltaTime;
          this.ang[slotIndex] += this.spin[slotIndex] * deltaTime;
          let restHeight =
            this.floor[slotIndex] + Math.min(this.sx[slotIndex], this.sy[slotIndex], this.sz[slotIndex]) * 0.5;
          if (this.py[slotIndex] < restHeight && this.vy[slotIndex] < 0) {
            this.py[slotIndex] = restHeight;
            if (this.vy[slotIndex] > -1.2) {
              state[slotIndex] = 2;
              this.vx[slotIndex] = this.vy[slotIndex] = this.vz[slotIndex] = 0;
            } else {
              this.vy[slotIndex] = -this.vy[slotIndex] * 0.32;
              this.vx[slotIndex] *= 0.55;
              this.vz[slotIndex] *= 0.55;
              this.spin[slotIndex] *= 0.5;
            }
          }
        }
        let fadeScale = remainingLife < 0.5 ? remainingLife / 0.5 : 1;
        debrisAxisScratch.set(this.ax[slotIndex], this.ay[slotIndex], this.az[slotIndex]);
        instanceQuaternionScratch.setFromAxisAngle(debrisAxisScratch, this.ang[slotIndex]);
        instancePositionScratch.set(this.px[slotIndex], this.py[slotIndex], this.pz[slotIndex]);
        instanceScaleScratch.set(
          this.sx[slotIndex] * fadeScale,
          this.sy[slotIndex] * fadeScale,
          this.sz[slotIndex] * fadeScale,
        );
        instanceMatrixScratch.compose(instancePositionScratch, instanceQuaternionScratch, instanceScaleScratch);
        instanceMatrixScratch.toArray(matrices, slotIndex * 16);
        matricesDirty = true;
      }
      this.live = aliveCount;
      this.mesh.visible = aliveCount > 0;
      if (matricesDirty) {
        this.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  },
  shellBounceEvent = { pos: new THREE.Vector3(), surface: 'concrete' },
  shellDownDirection = new THREE.Vector3(0, -1, 0),
  shellFloorOrigin = new THREE.Vector3(),
  shellOrientationScratch = new THREE.Quaternion(),
  shellScaleScratch = new THREE.Euler();
function createShellCasingGeometry() {
  let profilePoints = [
      [0, 0],
      [0.006076, 0],
      [0.0062, 0.0012],
      [0.005083999999999999, 0.0022],
      [0.005083999999999999, 0.0034],
      [0.006013999999999999, 0.0046],
      [0.005889999999999999, 0.036399999999999995],
      [0.004092, 0.0416],
      [0.003968, 0.052],
      [0.003224, 0.052],
      [0.0031, 0.044719999999999996],
    ],
    geometry = new THREE.LatheGeometry(
      profilePoints.map((profilePoint) => new THREE.Vector2(profilePoint[0], profilePoint[1] - 0.052 / 2)),
      10,
    );
  return (geometry.computeVertexNormals(), geometry);
}
export var EjectedShellPool = class {
  constructor(game, capacity = 60) {
    this.G = game;
    this.cap = capacity;
    this.next = 0;
    let brassMaterial;
    try {
      brassMaterial = game.mats.get('brass');
    } catch {
      brassMaterial = null;
    }
    if (!brassMaterial || !brassMaterial.isMaterial) {
      brassMaterial = new THREE.MeshStandardMaterial({ color: 11570492, roughness: 0.3, metalness: 1 });
    }
    let mesh = (this.mesh = new THREE.InstancedMesh(createShellCasingGeometry(), brassMaterial, capacity));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.name = 'fx_shells';
    let createArray = () => new Float32Array(capacity);
    this.px = createArray();
    this.py = createArray();
    this.pz = createArray();
    this.vx = createArray();
    this.vy = createArray();
    this.vz = createArray();
    this.qx = createArray();
    this.qy = createArray();
    this.qz = createArray();
    this.qw = createArray().fill(1);
    this.wx = createArray();
    this.wy = createArray();
    this.wz = createArray();
    this.age = createArray();
    this.rest = createArray();
    this.floor = createArray();
    this.state = new Uint8Array(capacity);
    this.bounces = new Uint8Array(capacity);
    instanceMatrixScratch.makeScale(0, 0, 0);
    for (let slotIndex = 0; slotIndex < capacity; slotIndex++)
      instanceMatrixScratch.toArray(mesh.instanceMatrix.array, slotIndex * 16);
    mesh.visible = false;
    this.surface = new Array(capacity).fill('concrete');
  }
  clear() {
    this.state.fill(0);
    instanceMatrixScratch.makeScale(0, 0, 0);
    for (let slotIndex = 0; slotIndex < this.cap; slotIndex++)
      instanceMatrixScratch.toArray(this.mesh.instanceMatrix.array, slotIndex * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = false;
  }
  _floorAt(slotIndex) {
    let physics = this.G.physics;
    if (((this.floor[slotIndex] = 0), (this.surface[slotIndex] = 'concrete'), physics && physics.raycast)) {
      shellFloorOrigin.set(this.px[slotIndex], this.py[slotIndex] + 0.25, this.pz[slotIndex]);
      let hit = physics.raycast(shellFloorOrigin, shellDownDirection, 6);
      if (hit) {
        this.floor[slotIndex] = hit.point.y;
        this.surface[slotIndex] = hit.surface || 'concrete';
      } else {
        this.floor[slotIndex] = -50;
      }
    }
  }
  add(position, velocity) {
    let slotIndex = this.next;
    this.next = (slotIndex + 1) % this.cap;
    this.px[slotIndex] = position.x;
    this.py[slotIndex] = position.y;
    this.pz[slotIndex] = position.z;
    this.vx[slotIndex] = velocity.x;
    this.vy[slotIndex] = velocity.y;
    this.vz[slotIndex] = velocity.z;
    shellScaleScratch.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    instanceQuaternionScratch.setFromEuler(shellScaleScratch);
    this.qx[slotIndex] = instanceQuaternionScratch.x;
    this.qy[slotIndex] = instanceQuaternionScratch.y;
    this.qz[slotIndex] = instanceQuaternionScratch.z;
    this.qw[slotIndex] = instanceQuaternionScratch.w;
    this.wx[slotIndex] = (Math.random() - 0.5) * 40;
    this.wy[slotIndex] = (Math.random() - 0.5) * 20;
    this.wz[slotIndex] = (Math.random() - 0.5) * 40;
    this.age[slotIndex] = 0;
    this.rest[slotIndex] = 0;
    this.state[slotIndex] = 1;
    this.bounces[slotIndex] = 0;
    this._floorAt(slotIndex);
  }
  update(deltaTime) {
    let state = this.state,
      matrices = this.mesh.instanceMatrix.array,
      liveCount = 0,
      matricesDirty = false;
    for (let slotIndex = 0; slotIndex < this.cap; slotIndex++) {
      let stateValue = state[slotIndex];
      if (!stateValue) continue;
      liveCount++;
      this.age[slotIndex] += deltaTime;
      let scaleFactor = 1;
      if (stateValue === 1) {
        this.vy[slotIndex] -= 9.81 * deltaTime;
        this.px[slotIndex] += this.vx[slotIndex] * deltaTime;
        this.py[slotIndex] += this.vy[slotIndex] * deltaTime;
        this.pz[slotIndex] += this.vz[slotIndex] * deltaTime;
        let angularVelocityX = this.wx[slotIndex],
          angularVelocityY = this.wy[slotIndex],
          angularVelocityZ = this.wz[slotIndex],
          quaternionX = this.qx[slotIndex],
          quaternionY = this.qy[slotIndex],
          quaternionZ = this.qz[slotIndex],
          quaternionW = this.qw[slotIndex],
          halfStep = 0.5 * deltaTime,
          nextQuaternionX =
            quaternionX +
            halfStep *
              (angularVelocityX * quaternionW + angularVelocityY * quaternionZ - angularVelocityZ * quaternionY),
          nextQuaternionY =
            quaternionY +
            halfStep *
              (angularVelocityY * quaternionW + angularVelocityZ * quaternionX - angularVelocityX * quaternionZ),
          nextQuaternionZ =
            quaternionZ +
            halfStep *
              (angularVelocityZ * quaternionW + angularVelocityX * quaternionY - angularVelocityY * quaternionX),
          nextQuaternionW =
            quaternionW -
            halfStep *
              (angularVelocityX * quaternionX + angularVelocityY * quaternionY + angularVelocityZ * quaternionZ),
          inverseLength = 1 / (Math.hypot(nextQuaternionX, nextQuaternionY, nextQuaternionZ, nextQuaternionW) || 1);
        this.qx[slotIndex] = nextQuaternionX * inverseLength;
        this.qy[slotIndex] = nextQuaternionY * inverseLength;
        this.qz[slotIndex] = nextQuaternionZ * inverseLength;
        this.qw[slotIndex] = nextQuaternionW * inverseLength;
        let floorContactHeight = this.floor[slotIndex] + 0.0065;
        if (this.py[slotIndex] < floorContactHeight && this.vy[slotIndex] < 0) {
          this.py[slotIndex] = floorContactHeight;
          let bounceCount = this.bounces[slotIndex]++;
          if (bounceCount < 2) {
            shellBounceEvent.pos.set(this.px[slotIndex], this.py[slotIndex], this.pz[slotIndex]);
            shellBounceEvent.surface = this.surface[slotIndex];
            this.G.events.emit('shell:bounce', shellBounceEvent);
          }
          if (this.vy[slotIndex] > -0.9 || bounceCount >= 4) {
            state[slotIndex] = 2;
            this.vx[slotIndex] = this.vy[slotIndex] = this.vz[slotIndex] = 0;
            shellScaleScratch.set(Math.PI / 2, 0, Math.random() * 6.28, 'ZXY');
            instanceQuaternionScratch.setFromEuler(shellScaleScratch);
            this.qx[slotIndex] = instanceQuaternionScratch.x;
            this.qy[slotIndex] = instanceQuaternionScratch.y;
            this.qz[slotIndex] = instanceQuaternionScratch.z;
            this.qw[slotIndex] = instanceQuaternionScratch.w;
          } else {
            this.vy[slotIndex] = -this.vy[slotIndex] * (0.32 + Math.random() * 0.16);
            this.vx[slotIndex] = this.vx[slotIndex] * 0.6 + (Math.random() - 0.5) * 0.6;
            this.vz[slotIndex] = this.vz[slotIndex] * 0.6 + (Math.random() - 0.5) * 0.6;
            this.wx[slotIndex] = (Math.random() - 0.5) * 50;
            this.wy[slotIndex] = (Math.random() - 0.5) * 30;
            this.wz[slotIndex] = (Math.random() - 0.5) * 50;
            if (bounceCount === 0) {
              this._floorAt(slotIndex);
            }
          }
        }
        if (this.age[slotIndex] > 8) {
          state[slotIndex] = 2;
        }
      } else {
        if (((this.rest[slotIndex] += deltaTime), this.rest[slotIndex] < 4 && this.rest[slotIndex] > deltaTime * 1.5))
          continue;
        if (this.rest[slotIndex] >= 4.7) {
          state[slotIndex] = 0;
          instanceMatrixScratch.makeScale(0, 0, 0);
          instanceMatrixScratch.toArray(matrices, slotIndex * 16);
          matricesDirty = true;
          continue;
        }
        if (this.rest[slotIndex] >= 4) {
          scaleFactor = 1 - (this.rest[slotIndex] - 4) / 0.7;
        }
      }
      shellOrientationScratch.set(this.qx[slotIndex], this.qy[slotIndex], this.qz[slotIndex], this.qw[slotIndex]);
      instancePositionScratch.set(this.px[slotIndex], this.py[slotIndex], this.pz[slotIndex]);
      instanceScaleScratch.set(scaleFactor, scaleFactor, scaleFactor);
      instanceMatrixScratch.compose(instancePositionScratch, shellOrientationScratch, instanceScaleScratch);
      instanceMatrixScratch.toArray(matrices, slotIndex * 16);
      matricesDirty = true;
    }
    this.mesh.visible = liveCount > 0;
    if (matricesDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
};

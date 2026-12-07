// terrain, ground mask/detail/markings, wet apron, sea and rain
import * as THREE from 'three';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import { skyColors, sunLight, worldBounds } from '../core/game-core.js';

export var groundExports = {};
defineExportGetters(groundExports, { create: () => createGround, showcase: () => showcaseGround });
function groundLatticeHash01(cellX, cellZ, seed) {
  let hashBits = Math.imul(cellX | 0, 374761393) ^ Math.imul(cellZ | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  return (
    (hashBits = Math.imul(hashBits ^ (hashBits >>> 13), 1274126177)),
    ((hashBits ^ (hashBits >>> 16)) >>> 0) / 4294967296
  );
}
function groundValueNoise2D(noiseX, noiseZ, noiseSeed, tilePeriod) {
  let cellX = Math.floor(noiseX),
    cellZ = Math.floor(noiseZ),
    fracX = noiseX - cellX,
    fracZ = noiseZ - cellZ,
    blendX = fracX * fracX * (3 - 2 * fracX),
    blendZ = fracZ * fracZ * (3 - 2 * fracZ),
    lowCellX = cellX,
    highCellX = cellX + 1,
    lowCellZ = cellZ,
    highCellZ = cellZ + 1;
  if (tilePeriod) {
    lowCellX = ((lowCellX % tilePeriod) + tilePeriod) % tilePeriod;
    highCellX = ((highCellX % tilePeriod) + tilePeriod) % tilePeriod;
    lowCellZ = ((lowCellZ % tilePeriod) + tilePeriod) % tilePeriod;
    highCellZ = ((highCellZ % tilePeriod) + tilePeriod) % tilePeriod;
  }
  let hashCornerX0Z0 = groundLatticeHash01(lowCellX, lowCellZ, noiseSeed),
    hashCornerX1Z0 = groundLatticeHash01(highCellX, lowCellZ, noiseSeed),
    hashCornerX0Z1 = groundLatticeHash01(lowCellX, highCellZ, noiseSeed),
    hashCornerX1Z1 = groundLatticeHash01(highCellX, highCellZ, noiseSeed);
  return (
    hashCornerX0Z0 +
    (hashCornerX1Z0 - hashCornerX0Z0) * blendX +
    (hashCornerX0Z1 - hashCornerX0Z0) * blendZ +
    (hashCornerX0Z0 - hashCornerX1Z0 - hashCornerX0Z1 + hashCornerX1Z1) * blendX * blendZ
  );
}
function groundFractalNoise(noiseX, noiseZ, noiseSeed, octaveCount = 4, tilePeriod = 0) {
  let noiseSum = 0,
    amplitude = 0.5,
    amplitudeSum = 0;
  for (let octaveIndex = 0; octaveIndex < octaveCount; octaveIndex++) {
    noiseSum += amplitude * groundValueNoise2D(noiseX, noiseZ, noiseSeed + octaveIndex * 17, tilePeriod);
    amplitudeSum += amplitude;
    noiseX *= 2;
    noiseZ *= 2;
    tilePeriod *= 2;
    amplitude *= 0.5;
  }
  return noiseSum / amplitudeSum;
}
var clampToUnitRange = (value) => (value < 0 ? 0 : value > 1 ? 1 : value),
  groundSmoothstepBetween = (lowEdge, highEdge, sampleValue) => {
    let smoothFactor = clampToUnitRange((sampleValue - lowEdge) / (highEdge - lowEdge));
    return smoothFactor * smoothFactor * (3 - 2 * smoothFactor);
  },
  groundMaskPuddleMidpoint = 0.385,
  groundMaskRect = { x0: -44, z0: -40, size: 80 },
  yardDepressionSpots = [
    [-30.5, 6.6, 2.6, 1.7, 0.24],
    [-19.5, 5.2, 7.5, 1.5, 0.27],
    [-11.5, 7, 5, 1.2, 0.24],
    [-7.6, 5.6, 2.3, 1.7, 0.2],
    [5.6, 4.7, 3.3, 1.35, 0.26],
    [13, 6.6, 2.6, 1.2, 0.2],
    [-13, -1.3, 4.6, 1.5, 0.2],
    [1, -1.6, 3.4, 1.4, 0.18],
    [12.5, -1.4, 2.4, 1.3, 0.18],
    [-3.5, -8.2, 4.4, 1.6, 0.2],
    [-20, -8.6, 3.6, 1.6, 0.18],
    [14.6, -19.5, 2, 3.6, 0.2],
    [23.5, 6.9, 3.2, 2, 0.22],
    [23.2, -7.6, 3.4, 1.8, 0.2],
    [20.8, 1.5, 1.4, 3.6, 0.16],
    [23.5, 22.5, 3, 2, 0.2],
    [24, -25, 2.8, 2.6, 0.2],
    [-1, 16.5, 7, 1.7, 0.2],
    [11.5, 16.9, 3.6, 1.4, 0.18],
    [-17, 15.8, 3.2, 1.5, 0.18],
    [8.6, 12.3, 1.5, 3.4, 0.17],
    [-7.8, 19.5, 1.7, 3.6, 0.17],
    [-8, 25.8, 6, 1.3, 0.18],
    [9, 25.9, 4, 1.2, 0.18],
    [-32, -4, 2.6, 3.4, 0.18],
    [-31, 18, 3, 4, 0.18],
  ],
  yardDepressionSpreadScale = 1,
  yardDepressionEdgePadding = 0.02;
function groundHeightField(worldX, worldZ) {
  let height =
    0.5 +
    (groundFractalNoise(worldX / 8.5, worldZ / 8.5, 11, 4) - 0.47) * 0.3 +
    (groundFractalNoise(worldX / 2.4, worldZ / 2.4, 23, 3) - 0.5) * 0.14;
  for (let depressionIndex = 0; depressionIndex < yardDepressionSpots.length; depressionIndex++) {
    let depressionSpot = yardDepressionSpots[depressionIndex],
      offsetRatioX = (worldX - depressionSpot[0]) / (depressionSpot[2] * yardDepressionSpreadScale),
      offsetRatioZ = (worldZ - depressionSpot[1]) / (depressionSpot[3] * yardDepressionSpreadScale),
      offsetRatioSquared = offsetRatioX * offsetRatioX + offsetRatioZ * offsetRatioZ;
    if (offsetRatioSquared < 9) {
      height -= (depressionSpot[4] + yardDepressionEdgePadding) * Math.exp(-offsetRatioSquared * offsetRatioSquared);
    }
  }
  if (worldX > -37 && worldX < 29) {
    let rutNoise = 0.5 + 0.5 * groundValueNoise2D(worldX / 6, 3.1, 5),
      rutDistanceA = (worldZ - 4.9) / 0.5,
      rutDistanceB = (worldZ - 7.1) / 0.5,
      rutDistanceC = (worldZ - 15.4) / 0.5,
      rutDistanceD = (worldZ - 17.2) / 0.5,
      rutFadeMask =
        groundSmoothstepBetween(0.14, 0.34, groundFractalNoise(worldX / 9, 7.7, 19, 2)) *
        groundSmoothstepBetween(-27, -24, worldX) *
        (1 - groundSmoothstepBetween(14, 17, worldX));
    height -=
      0.22 *
        (0.55 + 0.45 * rutNoise) *
        rutFadeMask *
        (Math.exp(-rutDistanceA * rutDistanceA) + Math.exp(-rutDistanceB * rutDistanceB)) +
      0.09 *
        rutNoise *
        (1 - groundSmoothstepBetween(0.3, 0.6, groundFractalNoise(worldX / 9, 7.7, 19, 2))) *
        (Math.exp(-rutDistanceC * rutDistanceC) + Math.exp(-rutDistanceD * rutDistanceD));
  }
  return ((height += 0.25 * groundSmoothstepBetween(28.6, 29.8, worldX)), height);
}
function createGroundMaskData(maskResolution) {
  let maskPixels = new Uint8Array(maskResolution * maskResolution * 4),
    { x0: originX, z0: originZ, size: maskSize } = groundMaskRect,
    texelWorldSize = maskSize / maskResolution;
  for (let rowIndex = 0; rowIndex < maskResolution; rowIndex++) {
    let worldZ = originZ + (rowIndex + 0.5) * texelWorldSize;
    for (let columnIndex = 0; columnIndex < maskResolution; columnIndex++) {
      let worldX = originX + (columnIndex + 0.5) * texelWorldSize,
        pixelOffset = (rowIndex * maskResolution + columnIndex) * 4,
        terrainHeight = groundHeightField(worldX, worldZ);
      maskPixels[pixelOffset] = Math.round(
        clampToUnitRange(0.5 + (terrainHeight - groundMaskPuddleMidpoint) * 2.5) * 255,
      );
      maskPixels[pixelOffset + 1] = Math.round(
        clampToUnitRange(
          0.5 + (groundFractalNoise(worldX / 5.5, worldZ / 5.5, 41, 3) - 0.5) * 1.5 + (0.5 - terrainHeight) * 0.9,
        ) * 255,
      );
      let oilMaskValue =
        groundSmoothstepBetween(0.6, 0.78, groundFractalNoise(worldX / 1.4, worldZ / 1.4, 77, 4)) *
        groundSmoothstepBetween(0.47, 0.62, groundFractalNoise(worldX / 9, worldZ / 9, 91, 2));
      maskPixels[pixelOffset + 2] = Math.round(clampToUnitRange(oilMaskValue) * 255);
      maskPixels[pixelOffset + 3] = Math.round(
        clampToUnitRange(
          groundFractalNoise(worldX / 22, worldZ / 0.9, 57, 3) * 0.6 +
            groundFractalNoise(worldX / 13, worldZ / 13, 63, 3) * 0.4,
        ) * 255,
      );
    }
  }
  return maskPixels;
}
function sampleGroundMaskChannel(maskPixels, maskResolution, worldX, worldZ, channelIndex) {
  let texelX = ((worldX - groundMaskRect.x0) / groundMaskRect.size) * maskResolution - 0.5,
    texelZ = ((worldZ - groundMaskRect.z0) / groundMaskRect.size) * maskResolution - 0.5;
  texelX = texelX < 0 ? 0 : texelX > maskResolution - 1.001 ? maskResolution - 1.001 : texelX;
  texelZ = texelZ < 0 ? 0 : texelZ > maskResolution - 1.001 ? maskResolution - 1.001 : texelZ;
  let texelIndexX = texelX | 0,
    texelIndexZ = texelZ | 0,
    texelFractionX = texelX - texelIndexX,
    texelFractionZ = texelZ - texelIndexZ,
    texelByteOffset = (texelIndexZ * maskResolution + texelIndexX) * 4 + channelIndex,
    rowByteStride = maskResolution * 4;
  return (
    ((maskPixels[texelByteOffset] * (1 - texelFractionX) + maskPixels[texelByteOffset + 4] * texelFractionX) *
      (1 - texelFractionZ) +
      (maskPixels[texelByteOffset + rowByteStride] * (1 - texelFractionX) +
        maskPixels[texelByteOffset + rowByteStride + 4] * texelFractionX) *
        texelFractionZ) /
    255
  );
}
function createGroundDetailData(detailResolution) {
  let detailPixels = new Uint8Array(detailResolution * detailResolution * 4),
    normalPixels = new Uint8Array(detailResolution * detailResolution * 4),
    heightField = new Float32Array(detailResolution * detailResolution),
    lumpField = new Float32Array(detailResolution * detailResolution);
  for (let rowIndex = 0; rowIndex < detailResolution; rowIndex++)
    for (let columnIndex = 0; columnIndex < detailResolution; columnIndex++) {
      let normalizedX = columnIndex / detailResolution,
        normalizedZ = rowIndex / detailResolution,
        pixelIndex = rowIndex * detailResolution + columnIndex,
        grainNoise =
          groundFractalNoise(normalizedX * 96, normalizedZ * 96, 3, 2, 96) * 0.6 +
          groundFractalNoise(normalizedX * 40, normalizedZ * 40, 9, 2, 40) * 0.4,
        surfaceWearNoise = groundFractalNoise(normalizedX * 6, normalizedZ * 6, 21, 4, 6),
        crackleWarpX = (groundFractalNoise(normalizedX * 8, normalizedZ * 8, 31, 2, 8) - 0.5) * 0.25,
        crackleWarpZ = (groundFractalNoise(normalizedX * 8, normalizedZ * 8, 37, 2, 8) - 0.5) * 0.25,
        crackleNoise =
          1 -
          Math.abs(
            2 * groundFractalNoise((normalizedX + crackleWarpX) * 5, (normalizedZ + crackleWarpZ) * 5, 43, 3, 5) - 1,
          ),
        chipNoise = groundFractalNoise(normalizedX * 28, normalizedZ * 28, 51, 3, 28);
      detailPixels[pixelIndex * 4] = Math.round(clampToUnitRange(grainNoise) * 255);
      detailPixels[pixelIndex * 4 + 1] = Math.round(clampToUnitRange(surfaceWearNoise) * 255);
      detailPixels[pixelIndex * 4 + 2] = Math.round(clampToUnitRange(crackleNoise) * 255);
      detailPixels[pixelIndex * 4 + 3] = Math.round(clampToUnitRange(chipNoise) * 255);
      heightField[pixelIndex] = grainNoise;
      lumpField[pixelIndex] = groundFractalNoise(normalizedX * 9, normalizedZ * 9, 71, 4, 9);
    }
  let wrappedIndex = (index) => (index + detailResolution) % detailResolution;
  for (let rowIndex = 0; rowIndex < detailResolution; rowIndex++)
    for (let columnIndex = 0; columnIndex < detailResolution; columnIndex++) {
      let pixelIndex = rowIndex * detailResolution + columnIndex,
        heightSlopeX =
          (heightField[rowIndex * detailResolution + wrappedIndex(columnIndex + 1)] -
            heightField[rowIndex * detailResolution + wrappedIndex(columnIndex - 1)]) *
          2.2,
        heightSlopeZ =
          (heightField[wrappedIndex(rowIndex + 1) * detailResolution + columnIndex] -
            heightField[wrappedIndex(rowIndex - 1) * detailResolution + columnIndex]) *
          2.2,
        lumpSlopeX =
          (lumpField[rowIndex * detailResolution + wrappedIndex(columnIndex + 2)] -
            lumpField[rowIndex * detailResolution + wrappedIndex(columnIndex - 2)]) *
          9,
        lumpSlopeZ =
          (lumpField[wrappedIndex(rowIndex + 2) * detailResolution + columnIndex] -
            lumpField[wrappedIndex(rowIndex - 2) * detailResolution + columnIndex]) *
          9;
      normalPixels[pixelIndex * 4] = Math.round(clampToUnitRange(0.5 - heightSlopeX) * 255);
      normalPixels[pixelIndex * 4 + 1] = Math.round(clampToUnitRange(0.5 - heightSlopeZ) * 255);
      normalPixels[pixelIndex * 4 + 2] = Math.round(clampToUnitRange(0.5 - lumpSlopeX) * 255);
      normalPixels[pixelIndex * 4 + 3] = Math.round(clampToUnitRange(0.5 - lumpSlopeZ) * 255);
    }
  return { det: detailPixels, nrm: normalPixels };
}
function createGroundDataTexture(pixels, size, { repeat: repeat = true, aniso: anisotropy = 1 } = {}) {
  let texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  return (
    (texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping),
    (texture.magFilter = THREE.LinearFilter),
    (texture.minFilter = THREE.LinearMipmapLinearFilter),
    (texture.generateMipmaps = true),
    (texture.anisotropy = anisotropy),
    (texture.colorSpace = THREE.NoColorSpace),
    (texture.needsUpdate = true),
    texture
  );
}
var markingsCanvasRect = { x0: -40, z0: -30, w: 70, h: 60 };
function createGroundMarkingsTexture(textureSize, anisotropy = 1) {
  let canvas = document.createElement('canvas');
  canvas.width = canvas.height = textureSize;
  let context = canvas.getContext('2d');
  context.fillStyle = '#000';
  context.fillRect(0, 0, textureSize, textureSize);
  let pixelsPerMetreX = textureSize / markingsCanvasRect.w,
    pixelsPerMetreZ = textureSize / markingsCanvasRect.h;
  context.setTransform(
    pixelsPerMetreX,
    0,
    0,
    pixelsPerMetreZ,
    -markingsCanvasRect.x0 * pixelsPerMetreX,
    -markingsCanvasRect.z0 * pixelsPerMetreZ,
  );
  context.globalCompositeOperation = 'lighter';
  let redPaintColor = '#ff0000',
    greenPaintColor = '#00ff00',
    labelFontStack = '"Big Shoulders Display", "Barlow Condensed", Impact, "Arial Narrow", sans-serif',
    randomState = 90210,
    nextRandom = () => {
      randomState |= 0;
      randomState = (randomState + 1831565813) | 0;
      let hashBits = Math.imul(randomState ^ (randomState >>> 15), 1 | randomState);
      return (
        (hashBits = (hashBits + Math.imul(hashBits ^ (hashBits >>> 7), 61 | hashBits)) ^ hashBits),
        ((hashBits ^ (hashBits >>> 14)) >>> 0) / 4294967296
      );
    },
    strokeLine = (startX, startZ, endX, endZ, lineWidth, strokeColor, dashPattern) => {
      context.strokeStyle = strokeColor;
      context.lineWidth = lineWidth;
      context.lineCap = 'butt';
      context.setLineDash(dashPattern || []);
      context.beginPath();
      context.moveTo(startX, startZ);
      context.lineTo(endX, endZ);
      context.stroke();
      context.setLineDash([]);
    },
    strokeRectangle = (leftX, topZ, rightX, bottomZ, lineWidth, strokeColor) => {
      context.strokeStyle = strokeColor;
      context.lineWidth = lineWidth;
      context.setLineDash([]);
      context.strokeRect(leftX, topZ, rightX - leftX, bottomZ - topZ);
    },
    fillRectangle = (leftX, topZ, rightX, bottomZ, fillColor) => {
      context.fillStyle = fillColor;
      context.fillRect(leftX, topZ, rightX - leftX, bottomZ - topZ);
    },
    drawStencilText = (labelText, positionX, positionZ, textSize, rotation, textColor) => {
      context.save();
      context.translate(positionX, positionZ);
      context.rotate(rotation);
      context.scale(textSize / 100, textSize / 100);
      context.font = `900 100px ${labelFontStack}`;
      context.textAlign = 'left';
      context.textBaseline = 'middle';
      context.fillStyle = textColor;
      let penX = -context.measureText(labelText).width / 2;
      context.fillText(labelText, penX, 0);
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = '#000';
      for (let character of labelText) {
        let characterWidth = context.measureText(character).width;
        ' I1'.includes(character) || context.fillRect(penX + characterWidth * 0.36, -60, 4.5, 120);
        penX += characterWidth;
      }
      context.globalCompositeOperation = 'lighter';
      context.restore();
    },
    hatchZone = (leftX, topZ, rightX, bottomZ, hatchColor, hatchSpacing = 1.1, hatchLineWidth = 0.14) => {
      context.save();
      context.beginPath();
      context.rect(leftX, topZ, rightX - leftX, bottomZ - topZ);
      context.clip();
      let hatchSpan = rightX - leftX + (bottomZ - topZ);
      for (let hatchOffset = 0; hatchOffset < hatchSpan; hatchOffset += hatchSpacing)
        strokeLine(
          leftX + hatchOffset,
          topZ,
          leftX + hatchOffset - (bottomZ - topZ),
          bottomZ,
          hatchLineWidth,
          hatchColor,
        );
      context.restore();
      strokeRectangle(leftX, topZ, rightX, bottomZ, 0.15, hatchColor);
    },
    drawArrow = (arrowX, arrowZ, direction, arrowColor) => {
      context.save();
      context.translate(arrowX, arrowZ);
      context.scale(direction, 1);
      context.fillStyle = arrowColor;
      context.beginPath();
      context.moveTo(-1.6, -0.14);
      context.lineTo(0.5, -0.14);
      context.lineTo(0.5, -0.5);
      context.lineTo(1.7, 0);
      context.lineTo(0.5, 0.5);
      context.lineTo(0.5, 0.14);
      context.lineTo(-1.6, 0.14);
      context.closePath();
      context.fill();
      context.restore();
    };
  strokeLine(-25.6, 3.6, 16.2, 3.6, 0.15, redPaintColor);
  strokeLine(-25.6, 8.4, -5.6, 8.4, 0.15, redPaintColor);
  strokeLine(10.4, 8.4, 16.2, 8.4, 0.15, redPaintColor);
  strokeLine(-24, 6, -3, 6, 0.12, greenPaintColor, [3, 4.5]);
  strokeLine(6, 6, 15.5, 6, 0.12, greenPaintColor, [3, 4.5]);
  strokeLine(-23, 14, 16.2, 14, 0.15, redPaintColor);
  strokeLine(-23, 18.6, 16.2, 18.6, 0.15, redPaintColor);
  strokeLine(-23, 16.3, 15.5, 16.3, 0.1, greenPaintColor, [2, 6]);
  strokeLine(-23, -3.6, 16.2, -3.6, 0.12, redPaintColor);
  strokeLine(-23, 0.56, 16.2, 0.56, 0.12, redPaintColor);
  strokeLine(-23, 24.2, 16.2, 24.2, 0.12, redPaintColor);
  strokeLine(-37.5, 2.6, -26.4, 2.6, 0.15, greenPaintColor);
  strokeLine(-37.5, 9.2, -26.4, 9.2, 0.15, greenPaintColor);
  drawArrow(-14, 4.7, 1, greenPaintColor);
  drawArrow(13, 7.3, -1, greenPaintColor);
  drawArrow(-16, 15.2, 1, greenPaintColor);
  drawArrow(2, 17.5, -1, greenPaintColor);
  fillRectangle(-26.2, 3.6, -25.75, 8.4, greenPaintColor);
  for (let rungZ = 2.75; rungZ < 9; rungZ += 1) fillRectangle(-31.2, rungZ, -28.2, rungZ + 0.5, greenPaintColor);
  drawStencilText('SLOW', -21.4, 6, 1.7, Math.PI / 2, greenPaintColor);
  drawStencilText('10', -19, 6, 1.8, Math.PI / 2, greenPaintColor);
  context.strokeStyle = greenPaintColor;
  context.lineWidth = 0.14;
  context.beginPath();
  context.ellipse(-19, 6, 1.35, 1.8, 0, 0, Math.PI * 2);
  context.stroke();
  strokeLine(-30.4, 2.6, -30.4, -10.2, 0.12, greenPaintColor);
  strokeLine(-29, 2.6, -29, -8.8, 0.12, greenPaintColor);
  strokeLine(-30.4, -10.2, -7, -10.2, 0.12, greenPaintColor);
  strokeLine(-29, -8.8, -7, -8.8, 0.12, greenPaintColor);
  for (let laneTickX = -28; laneTickX < -7.5; laneTickX += 2.2)
    strokeLine(laneTickX, -10.2, laneTickX + 0.9, -8.8, 0.1, greenPaintColor);
  for (let laneTickZ = -7.5; laneTickZ < 2; laneTickZ += 2.2)
    strokeLine(-30.4, laneTickZ, -29, laneTickZ + 0.9, 0.1, greenPaintColor);
  let baySpans = [
      [-22.5, -10.3],
      [-5.3, 6.9],
      [10.5, 16.6],
    ],
    drawBayRow = (laneStartZ, laneEndZ, labelPrefix, labelZ, labelRotation, skipMiddleBay) => {
      baySpans.forEach((baySpan, spanIndex) => {
        if (skipMiddleBay && spanIndex === 1) return;
        let spanDivisions = spanIndex === 2 ? 1 : 2,
          laneDivisions = laneEndZ - laneStartZ > 4 ? 2 : 1;
        for (let columnIndex = 0; columnIndex < spanDivisions; columnIndex++)
          for (let rowIndex = 0; rowIndex < laneDivisions; rowIndex++) {
            let bracketStartX = baySpan[0] + ((baySpan[1] - baySpan[0]) * columnIndex) / spanDivisions,
              bracketEndX = baySpan[0] + ((baySpan[1] - baySpan[0]) * (columnIndex + 1)) / spanDivisions,
              bracketStartZ = laneStartZ + ((laneEndZ - laneStartZ) * rowIndex) / laneDivisions,
              bracketEndZ = laneStartZ + ((laneEndZ - laneStartZ) * (rowIndex + 1)) / laneDivisions;
            strokeRectangle(
              bracketStartX - 0.12,
              bracketStartZ - 0.12,
              bracketEndX + 0.12,
              bracketEndZ + 0.12,
              0.1,
              greenPaintColor,
            );
          }
        drawStencilText(
          labelPrefix + (spanIndex + 1),
          (baySpan[0] + baySpan[1]) / 2,
          labelZ,
          0.85,
          labelRotation,
          redPaintColor,
        );
      });
    };
  drawBayRow(-6.34, -3.9, 'D0', -2.9, Math.PI, false);
  drawBayRow(0.86, 3.3, 'C0', -0.15, 0, false);
  drawBayRow(8.7, 13.64, 'B0', 14.75, Math.PI, true);
  drawBayRow(18.9, 23.84, 'A0', 17.85, 0, false);
  for (let dividerX of [-10.3, -5.3, 6.9, 10.5])
    strokeLine(
      dividerX + (dividerX === -10.3 || dividerX === 6.9 ? 0.35 : -0.35),
      -6.3,
      dividerX + (dividerX === -10.3 || dividerX === 6.9 ? 0.35 : -0.35),
      23.8,
      0.1,
      redPaintColor,
      [1.5, 1.5],
    );
  hatchZone(-6.6, -10.9, -0.4, -8.9, redPaintColor, 0.9, 0.12);
  hatchZone(12.2, -22.6, 16.2, -16.4, redPaintColor);
  hatchZone(-0.9, 5.4, 3.9, 9.9, redPaintColor, 0.95, 0.13);
  drawStencilText('KEEP CLEAR', 1.5, 10.6, 0.62, 0, redPaintColor);
  hatchZone(19.8, -4.2, 27.2, 4.2, redPaintColor, 1.2, 0.16);
  drawStencilText('KEEP CLEAR', 17.4, -19.5, 0.8, Math.PI / 2, redPaintColor);
  strokeLine(16.9, -29.5, 16.9, 27.5, 0.15, redPaintColor);
  strokeLine(17.7, -29.5, 17.7, 27.5, 0.1, redPaintColor, [1, 1]);
  strokeLine(19.3, -29.5, 19.3, 27.5, 0.1, redPaintColor, [1, 1]);
  strokeLine(27.7, -29.5, 27.7, 27.5, 0.1, redPaintColor, [1, 1]);
  drawStencilText('BERTH 4', 23.5, 21.6, 1.9, 0, greenPaintColor);
  drawStencilText('BERTH 4', 23.5, -7.7, 1.7, Math.PI, greenPaintColor);
  for (let berthMarkZ = -27; berthMarkZ < 27; berthMarkZ += 9)
    drawStencilText(
      String(400 + Math.round((berthMarkZ + 27) / 9) * 5),
      26.9,
      berthMarkZ + 2,
      0.5,
      Math.PI / 2,
      greenPaintColor,
    );
  context.lineCap = 'round';
  let drawCableCurve = (cableStartX, cableStartZ, cableEndX, cableEndZ, cableBow, cableAlpha) => {
    for (let cablePairOffset of [-0.95, 0.95])
      for (let strandOffset of [-0.16, 0.16]) {
        context.strokeStyle = `rgba(0,0,255,${cableAlpha})`;
        context.lineWidth = 0.26;
        context.beginPath();
        context.moveTo(cableStartX, cableStartZ + cablePairOffset + strandOffset);
        context.quadraticCurveTo(
          (cableStartX + cableEndX) / 2,
          (cableStartZ + cableEndZ) / 2 + cableBow + cablePairOffset + strandOffset,
          cableEndX,
          cableEndZ + cablePairOffset + strandOffset,
        );
        context.stroke();
      }
  };
  for (let cableIndex = 0; cableIndex < 46; cableIndex++) {
    let laneCenterZ = nextRandom() < 0.68 ? 6 : 16.3,
      cableStartZ = laneCenterZ + (nextRandom() - 0.5) * 2.6,
      cableStartX = -36 + nextRandom() * 40,
      runLength = 8 + nextRandom() * 26;
    drawCableCurve(
      cableStartX,
      cableStartZ,
      Math.min(cableStartX + runLength, 28),
      cableStartZ + (nextRandom() - 0.5) * 1.6,
      (nextRandom() - 0.5) * 1.4,
      0.1 + nextRandom() * 0.22,
    );
  }
  for (let curveIndex = 0; curveIndex < 12; curveIndex++) {
    let laneCenterZ = nextRandom() < 0.5 ? 6 : 16.3,
      direction = nextRandom() < 0.5 ? -1 : 1,
      strokeAlpha = 0.12 + nextRandom() * 0.2;
    context.strokeStyle = `rgba(0,0,255,${strokeAlpha})`;
    context.lineWidth = 0.3;
    context.beginPath();
    context.moveTo(10 + nextRandom() * 4, laneCenterZ + (nextRandom() - 0.5) * 2);
    context.quadraticCurveTo(
      21 + nextRandom() * 3,
      laneCenterZ,
      22 + nextRandom() * 4,
      laneCenterZ + direction * (8 + nextRandom() * 10),
    );
    context.stroke();
  }
  for (let scratchIndex = 0; scratchIndex < 60; scratchIndex++) {
    let markX = -34 + nextRandom() * 62,
      markZ = -8 + nextRandom() * 34,
      markLength = 0.6 + nextRandom() * 2.5,
      markAngle = (nextRandom() - 0.5) * 0.5;
    context.strokeStyle = `rgba(0,0,255,${0.15 + nextRandom() * 0.3})`;
    context.lineWidth = 0.12 + nextRandom() * 0.2;
    context.beginPath();
    context.moveTo(markX, markZ);
    context.lineTo(markX + Math.cos(markAngle) * markLength, markZ + Math.sin(markAngle) * markLength);
    context.stroke();
  }
  let markingsTexture = new THREE.CanvasTexture(canvas);
  return (
    (markingsTexture.flipY = false),
    (markingsTexture.colorSpace = THREE.NoColorSpace),
    (markingsTexture.wrapS = markingsTexture.wrapT = THREE.ClampToEdgeWrapping),
    (markingsTexture.minFilter = THREE.LinearMipmapLinearFilter),
    (markingsTexture.magFilter = THREE.LinearFilter),
    (markingsTexture.generateMipmaps = true),
    (markingsTexture.anisotropy = anisotropy),
    (markingsTexture.needsUpdate = true),
    markingsTexture
  );
}
var apronSurfaceShaderPrelude = `
uniform float uTime, uRain, uWetG, uReflOn, uReflLod, uMarkRes, uMaskRes;
uniform sampler2D uMask, uMarks, uDetail, uDetailN, uRefl;
uniform vec3 uMaskRect; uniform vec4 uMarkRect; uniform mat4 uReflMatrix; uniform vec2 uReflScale;
varying vec3 vGWorld;
float gRough; vec2 gNxz; float gPuddle; float gWet; float gFilm; float gSoak;
vec3 gHash3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float gH1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gVN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gH1(i), gH1(i + vec2(1.0, 0.0)), f.x), mix(gH1(i + vec2(0.0, 1.0)), gH1(i + vec2(1.0, 1.0)), f.x), f.y); }
// 4-tap B-spline bicubic of the base level: no texel edge of a data map can ever show, however close the camera is
vec4 gBicubic(sampler2D t, vec2 uv, float res){
  vec2 p = uv * res - 0.5; vec2 i = floor(p); vec2 f = p - i; vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0, w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (i + w1 / g0 - 0.5) / res, h1 = (i + w3 / g1 + 1.5) / res;
  return (textureLod(t, vec2(h0.x, h0.y), 0.0) * g0.x + textureLod(t, vec2(h1.x, h0.y), 0.0) * g1.x) * g0.y
       + (textureLod(t, vec2(h0.x, h1.y), 0.0) * g0.x + textureLod(t, vec2(h1.x, h1.y), 0.0) * g1.x) * g1.y;
}
// one sparse layer of rain rings: every cell gets a new drop (position, size, strength) each cycle, thin soft crest
// that fades as it expands. Returns a slope (xz) contribution.
vec2 gRipple(vec2 p, float t, float cell, float seed){
  vec2 q = p / cell + seed * 17.3; vec2 id = floor(q); vec2 f = fract(q);
  vec3 h0 = gHash3(id + seed);
  float tt = t * (0.5 + 0.55 * h0.x) + h0.y * 9.0;
  float cyc = floor(tt), life = fract(tt);
  vec3 h = gHash3(id + seed + cyc * 7.31);
  vec3 hc = gHash3(id.yx + cyc * 3.71 + seed * 5.0);
  float on = step(h.z, 0.16 + 0.5 * uRain);
  float rmax = mix(0.1, 0.36, h.x * h.x);
  vec2 c = mix(vec2(rmax + 0.05), vec2(0.95 - rmax), hc.xy);
  vec2 dv = (f - c) * cell; float d = length(dv);
  float r = life * rmax * cell;
  float w = 0.005 + 0.02 * life;
  float x = (d - r) / w;
  float ring = x * exp(-x * x) * 2.3;
  float amp = 1.0 - life; amp = amp * amp * on * mix(0.3, 1.0, h.y) * smoothstep(0.0, 0.06, life);
  return (dv / max(d, 1e-4)) * ring * amp;
}
`,
  apronAlbedoFragmentShader = `
{
  vec2 gxz = vGWorld.xz;
  float gDist = length(cameraPosition - vGWorld);
  // ---- unique large-scale masks (puddle height, dampness, oil, wear) ----
  vec2 muv = (gxz - uMaskRect.xy) * uMaskRect.z;
  float mIn = smoothstep(0.0, 0.05, min(min(muv.x, 1.0 - muv.x), min(muv.y, 1.0 - muv.y)));
  vec4 mk = mix(vec4(0.66, 0.5, 0.0, 0.5), gBicubic(uMask, muv, uMaskRes), mIn);
  // ---- tiling detail ----
  vec4 d1 = texture2D(uDetail, gxz * 0.21);
  vec4 d2 = texture2D(uDetail, gxz * 1.37 + 0.37);
  vec4 n1 = texture2D(uDetailN, gxz * 1.37 + 0.37);
  vec4 n0 = texture2D(uDetailN, gxz * 0.21);
  float grain = d2.r;
  // ---- slabs: 6 m expansion joints with tar sealing ----
  vec2 sj = gxz / 6.0;
  vec2 sf = (0.5 - abs(fract(sj) - 0.5)) * 6.0;
  float jd = min(sf.x, sf.y) + (d1.a - 0.5) * 0.035;
  float jaa = fwidth(jd) + 1e-5;
  float tarW = 0.022 + 0.03 * d1.g;
  float tar = (1.0 - smoothstep(tarW - jaa, tarW + jaa, jd)) * clamp(tarW / jaa, 0.0, 1.0);
  float groove = (1.0 - smoothstep(0.004, 0.012 + jaa, jd)) * clamp(0.02 / jaa, 0.0, 1.0);
  vec2 sid = floor(sj);
  float sh = fract(sin(dot(sid, vec2(127.1, 311.7))) * 43758.5453);
  float sh2 = fract(sh * 7.31 + 0.13);
  // ---- cracks, some sealed with tar ----
  float crArea = smoothstep(0.6, 0.76, mk.a * 0.7 + sh * 0.45);
  float cfw = fwidth(d1.b) * 1.5 + 0.004;
  float crack = smoothstep(0.955 - cfw, 0.975, d1.b) * crArea;
  float seal = smoothstep(0.915 - cfw, 0.94, d1.b) * crArea * step(0.72, sh2);
  // ---- base albedo: worn asphalt in the yard, concrete slabs on the quay ----
  float conc = smoothstep(15.6, 16.6, gxz.x + (d1.g - 0.5) * 0.6);
  vec3 alb = mix(vec3(0.125, 0.125, 0.13), vec3(0.22, 0.215, 0.2), conc);
  alb *= (0.8 + 0.4 * sh2) * (0.8 + 0.4 * d1.g) * (0.62 + 0.76 * grain);
  alb += vec3(0.11, 0.105, 0.095) * smoothstep(0.58, 0.78, d2.a) * (1.0 - conc * 0.6);    // pale aggregate
  float polish = smoothstep(0.38, 0.72, mk.a);                                            // traffic-polished lanes
  alb *= mix(1.0, 0.78, polish);
  alb = mix(alb, vec3(0.018, 0.018, 0.02), max(max(tar, seal * 0.4) * 0.94, crack * 0.9));
  alb *= 1.0 - 0.62 * mk.b;                                                               // oil
  // ---- painted markings (worn, chipped) + tyre rubber ----
  vec2 kuv = (gxz - uMarkRect.xy) * uMarkRect.zw;
  float kIn = step(0.0, kuv.x) * step(kuv.x, 1.0) * step(0.0, kuv.y) * step(kuv.y, 1.0);
  vec3 mp = texture2D(uMarks, kuv).rgb;
  float kpx = max(fwidth(kuv.x), fwidth(kuv.y)) * uMarkRes;
  if (kpx < 1.0) mp = mix(gBicubic(uMarks, kuv, uMarkRes).rgb, mp, smoothstep(0.5, 1.0, kpx));   // magnified: no texel blocks
  mp *= kIn;
  float kw = clamp(kpx * 0.5, 0.16, 0.5);
  // chips: world-space procedural noise down to sub-centimetre (never the texels of a map)
  float chipN = 0.5;
  if (max(mp.r, mp.g) > 0.02) {
    float cf2 = 1.0 - smoothstep(6.0, 18.0, gDist), cf3 = 1.0 - smoothstep(2.5, 7.0, gDist);
    chipN = gVN(gxz * 17.0) * 0.45 + mix(0.5, gVN(gxz * 57.0 + 11.0), cf2) * 0.33 + mix(0.5, gVN(gxz * 181.0 + 5.0), cf3) * 0.22;
  }
  float chip = chipN * 0.62 + d1.a * 0.38;
  float wear = clamp(mk.a * 1.25 - 0.22 + mp.b * 0.6, 0.0, 1.0);
  float wt = mix(0.24, 0.55, wear);
  float keep = smoothstep(wt - 0.045, wt + 0.045, chip) * (1.0 - max(tar, crack));
  float eN = (chipN - 0.5) * 0.55 * (1.0 - kw * 2.0);
  float pY = smoothstep(0.5 - kw, 0.5 + kw, mp.r + eN) * keep;
  float pW = smoothstep(0.5 - kw, 0.5 + kw, mp.g + eN) * keep;
  alb *= 1.0 - 0.6 * mp.b * (1.0 - 0.5 * conc);
  float fade = 0.72 + 0.28 * d1.g;
  alb = mix(alb, vec3(0.52, 0.34, 0.035) * fade, pY * 0.94);
  alb = mix(alb, vec3(0.47, 0.47, 0.44) * fade, pW * 0.94);
  float paint = max(pY, pW);
  // ---- water: one continuous gradient  standing water -> soaked band -> damp -> drier patches ----
  // organic shoreline: world-space noise (40 / 15 / 5 cm) on the water-level comparison, independent of the mask res
  float sf2 = 1.0 - smoothstep(25.0, 60.0, gDist), sf3 = 1.0 - smoothstep(8.0, 22.0, gDist);
  float sn1 = gVN(gxz * 2.5 + 3.0), sn2 = mix(0.5, gVN(gxz * 6.7 + 17.0), sf2), sn3 = mix(0.5, gVN(gxz * 20.0 + 9.0), sf3);
  float sn = sn1 * 0.5 + sn2 * 0.3 + sn3 * 0.2;
  float depth = 0.5 - mk.r + (sn - 0.5) * 0.11 + (d1.g - 0.5) * 0.03 + (grain - 0.5) * 0.012 + groove * 0.04 + crack * 0.02 - paint * 0.01;
  float puddle = smoothstep(0.0, 0.035, depth) * uWetG;                 // mirror weight (~5 cm ramp)
  float deep = smoothstep(0.0, 0.22, depth);                           // 0 at the rim (bed shows) .. 1 a hand deep
  float bandW = 0.05 + 0.15 * sn1 * sn1 + 0.05 * d1.g;                  // soaked band, roughly 10-30 cm, varies along the shore
  float soak = smoothstep(-bandW, 0.0, depth) * uWetG;
  float fringe = smoothstep(-0.65, -0.02, depth);                      // damp halo, about a metre
  float dryP = 1.0 - smoothstep(0.2, 0.42, mk.g + fringe * 0.55 + (d1.g - 0.5) * 0.25 + (sn - 0.5) * 0.12);
  float damp = (1.0 - dryP) * uWetG;
  float wet = clamp(damp * 0.7 + soak * 0.3, 0.0, 1.0);
  float film = clamp(soak * (1.0 - smoothstep(0.35, 0.95, grain + (1.0 - soak) * 0.6)) + groove * 0.5, 0.0, 1.0) * (1.0 - paint * 0.4);
  alb *= mix(0.95, mix(0.7, 0.54, 1.0 - paint), damp);
  alb *= mix(1.0, 0.5, soak);
  // standing water: shallow rim shows the wet bed, deeper water goes murky and dark (never a black cut-out)
  alb = mix(alb, alb * mix(0.85, 0.4, deep) + vec3(0.004, 0.006, 0.0065) * deep, puddle);
  diffuseColor.rgb *= alb;
  // ---- roughness: dry ~0.72 -> damp 0.36..0.56 -> soaked 0.1..0.2 -> water 0.055, all smooth ramps ----
  float rough = mix(0.74, 0.42, damp) + (grain - 0.5) * 0.24 + (d1.g - 0.5) * 0.16 + conc * 0.03 - paint * 0.05;
  rough -= polish * 0.07 + mk.b * 0.16 + max(tar, seal) * 0.1;
  rough = mix(rough, 0.2 + (grain - 0.5) * 0.14, soak * 0.9);
  rough = mix(rough, 0.13, film * 0.8);
  rough += smoothstep(10.0, 80.0, gDist) * 0.04;
  rough = mix(clamp(rough, 0.1, 1.0), 0.055, puddle);
  // ---- normal (world xz slope): aggregate grain + lumps break up the mirror outside puddles ----
  vec2 nxz = (n1.rg - 0.5) * mix(2.1, 0.7, max(film, soak * 0.6)) + (n0.ba - 0.5) * 0.3;
  nxz *= 1.0 - puddle;
  float wsum = puddle + film * 0.2;
  vec2 wv = texture2D(uDetailN, gxz * 0.13 + uTime * vec2(0.031, 0.017)).ba - 0.5;
  vec2 wv2 = texture2D(uDetailN, gxz.yx * 0.31 - uTime * vec2(0.043, 0.027)).ba - 0.5;
  if (wsum > 0.004) {
    float rf = 1.0 - smoothstep(10.0, 34.0, gDist);
    vec2 rip = vec2(0.0);
    if (rf > 0.0) {
      vec2 gp2 = vec2(0.8 * gxz.x - 0.6 * gxz.y, 0.6 * gxz.x + 0.8 * gxz.y);
      vec2 r2 = gRipple(gp2, uTime * 0.87, 1.31, 2.0);
      rip = gRipple(gxz, uTime, 0.83, 1.0) + vec2(0.8 * r2.x + 0.6 * r2.y, -0.6 * r2.x + 0.8 * r2.y) * 0.9 + gRipple(gxz.yx, uTime * 1.13, 0.57, 3.0).yx * 0.6;
      rip *= rf * (0.3 + 0.7 * uRain) * 0.3 * smoothstep(0.0, 0.08, depth);
    }
    nxz += (rip + (wv * 0.03 + wv2 * 0.018) * (0.4 + 0.6 * deep)) * wsum;
    rough += (1.0 - rf) * 0.03 * puddle * uRain;
  }
  gSoak = soak;
  gRough = rough; gNxz = nxz; gPuddle = puddle; gWet = wet; gFilm = film;
}
`,
  apronReflectionFragmentShader = `
{
  vec3 gV = normalize(cameraPosition - vGWorld);
  vec4 rc = uReflMatrix * vec4(vGWorld.x, 0.0, vGWorld.z, 1.0);
  vec2 ruv = rc.xy / max(rc.w, 1e-4);
  vec2 gf = normalize(-gV.xz + vec2(1e-5)); vec2 gs = vec2(-gf.y, gf.x);
  float sinE = clamp(gV.y, 0.03, 1.0);
  float dk = (gPuddle + gFilm * 0.15 + 0.03) / (1.0 + length(cameraPosition - vGWorld) * 0.07);
  vec2 tilt = vec2(dot(gNxz, gs) * sinE, dot(gNxz, gf)) * dk;
  tilt = clamp(tilt, vec2(-0.12), vec2(0.12));
  ruv += tilt * uReflScale;
  float r = material.roughness;
  // puddles: sharp mirror. Damp asphalt: only a heavily blurred, vertically stretched reflection that tightens a
  // little at grazing angles (so it reads as a sheen, not as a second mirror)
  float graz = pow(1.0 - clamp(gV.y, 0.0, 1.0), 5.0);
  float lodP = clamp(r * 9.5 - 0.45, 0.0, 6.5) + 0.9;      // puddles: a touch soft, never razor sharp
  float lodD = clamp(3.0 + r * 6.5 - 3.4 * graz, 2.0, 7.5);
  float lod = mix(mix(lodD, min(lodD, 2.6 + r * 5.0), gSoak), lodP, gPuddle) + uReflLod;
  vec2 st = vec2(0.0, r * 0.11 + (1.0 - gPuddle) * 0.05);
  vec2 lo = vec2(0.002), hi = vec2(0.998);
  vec3 pr = textureLod(uRefl, clamp(ruv, lo, hi), lod).rgb * 0.5
          + textureLod(uRefl, clamp(ruv + st, lo, hi), lod + 0.6).rgb * 0.25
          + textureLod(uRefl, clamp(ruv - st * 0.6, lo, hi), lod + 0.6).rgb * 0.25;
  pr = min(pr, vec3(48.0));
  float pw = mix(1.0 - smoothstep(0.55, 0.9, r), 1.0, max(gPuddle, gSoak)) * uReflOn;
  radiance = mix(radiance, pr, pw);
}
`;
function createWetApron(game, groundTextures) {
  let apronUniforms = {
      uTime: { value: 0 },
      uRain: { value: 0.6 },
      uWetG: (game.mats && game.mats.uniforms && game.mats.uniforms.wet) || { value: 1 },
      uReflOn: { value: 0 },
      uReflLod: { value: 0 },
      uMarkRes: { value: groundTextures.marks.image.width },
      uMaskRes: { value: groundTextures.mask.image.width },
      uMask: { value: groundTextures.mask },
      uMarks: { value: groundTextures.marks },
      uDetail: { value: groundTextures.detail },
      uDetailN: { value: groundTextures.detailN },
      uRefl: { value: groundTextures.black },
      uMaskRect: { value: new THREE.Vector3(groundMaskRect.x0, groundMaskRect.z0, 1 / groundMaskRect.size) },
      uMarkRect: {
        value: new THREE.Vector4(
          markingsCanvasRect.x0,
          markingsCanvasRect.z0,
          1 / markingsCanvasRect.w,
          1 / markingsCanvasRect.h,
        ),
      },
      uReflMatrix: { value: new THREE.Matrix4() },
      uReflScale: { value: new THREE.Vector2(0.5, 0.5) },
    },
    apronMaterial = new THREE.MeshStandardMaterial({ color: 16777215, roughness: 1, metalness: 0 });
  apronMaterial.name = 'apron_wet';
  apronMaterial.onBeforeCompile = (compiledShader) => {
    Object.assign(compiledShader.uniforms, apronUniforms);
    compiledShader.vertexShader =
      `varying vec3 vGWorld;
` +
      compiledShader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    compiledShader.fragmentShader = compiledShader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
` + apronSurfaceShaderPrelude,
      )
      .replace('#include <map_fragment>', apronAlbedoFragmentShader)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  normal = normalize(mat3(viewMatrix) * normalize(vec3(-gNxz.x, 1.0, -gNxz.y)));`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
  material.specularColor = mix(material.specularColor, vec3(0.075), max(gPuddle, gSoak * 0.5));`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
` + apronReflectionFragmentShader,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(40.0));`,
      );
  };
  apronMaterial.customProgramCacheKey = () => 'saltline-apron-3';
  let apronGeometry = new THREE.PlaneGeometry(190, 320, 1, 1).rotateX(-Math.PI / 2).translate(-65, 0, 0),
    apronMesh = new THREE.Mesh(apronGeometry, apronMaterial);
  return (
    (apronMesh.receiveShadow = true),
    (apronMesh.castShadow = false),
    (apronMesh.name = 'apron'),
    (apronMesh.matrixAutoUpdate = false),
    apronMesh.updateMatrix(),
    { mesh: apronMesh, material: apronMaterial, uniforms: apronUniforms }
  );
}
function createPlanarReflectionPass(game, apronUniforms, hiddenMeshes) {
  let reflectionCamera = new THREE.PerspectiveCamera();
  reflectionCamera.layers.set(0);
  reflectionCamera.matrixAutoUpdate = true;
  let reflectionTarget = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
  });
  reflectionTarget.texture.name = 'planarReflection';
  let viewPosition = new THREE.Vector3(),
    lookAtTarget = new THREE.Vector3(),
    cameraRotation = new THREE.Matrix4(),
    viewportSize = new THREE.Vector2(),
    mirrorPlane = new THREE.Plane(),
    nearClipPlane = new THREE.Vector4(),
    nearPlaneCorner = new THREE.Vector4(),
    biasMatrix = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
    savedVisibility = [],
    reflectionPass = { target: reflectionTarget, camera: reflectionCamera, enabled: true, active: false };
  function renderReflection(renderer, scene, camera) {
    let reflectionScale = game.quality.planar || 0;
    if (!reflectionPass.enabled || reflectionScale <= 0) {
      apronUniforms.uReflOn.value = 0;
      reflectionPass.active = false;
      return;
    }
    if ((viewPosition.setFromMatrixPosition(camera.matrixWorld), viewPosition.y < 0.03)) {
      apronUniforms.uReflOn.value = 0;
      reflectionPass.active = false;
      return;
    }
    let renderResolution = game.render && game.render.resolution;
    if (renderResolution && renderResolution.x > 8) {
      viewportSize.copy(renderResolution);
    } else {
      renderer.getDrawingBufferSize(viewportSize);
    }
    let targetWidth = Math.max(64, Math.round((viewportSize.x * reflectionScale) / 16) * 16),
      targetHeight = Math.max(32, Math.round((viewportSize.y * reflectionScale) / 8) * 8);
    if (reflectionTarget.width !== targetWidth || reflectionTarget.height !== targetHeight) {
      reflectionTarget.setSize(targetWidth, targetHeight);
    }
    cameraRotation.extractRotation(camera.matrixWorld);
    lookAtTarget.set(0, 0, -1).applyMatrix4(cameraRotation).add(viewPosition);
    reflectionCamera.position.set(viewPosition.x, -viewPosition.y, viewPosition.z);
    reflectionCamera.up.set(0, 1, 0).applyMatrix4(cameraRotation);
    reflectionCamera.up.y = -reflectionCamera.up.y;
    lookAtTarget.y = -lookAtTarget.y;
    reflectionCamera.lookAt(lookAtTarget);
    reflectionCamera.near = camera.near;
    reflectionCamera.far = camera.far;
    reflectionCamera.updateMatrixWorld(true);
    reflectionCamera.matrixWorldInverse.copy(reflectionCamera.matrixWorld).invert();
    reflectionCamera.projectionMatrix.copy(camera.projectionMatrix);
    apronUniforms.uReflMatrix.value
      .copy(biasMatrix)
      .multiply(reflectionCamera.projectionMatrix)
      .multiply(reflectionCamera.matrixWorldInverse);
    mirrorPlane.normal.set(0, 1, 0);
    mirrorPlane.constant = 0.01;
    mirrorPlane.applyMatrix4(reflectionCamera.matrixWorldInverse);
    nearClipPlane.set(mirrorPlane.normal.x, mirrorPlane.normal.y, mirrorPlane.normal.z, mirrorPlane.constant);
    let reflectionProjectionElements = reflectionCamera.projectionMatrix.elements;
    nearPlaneCorner.x =
      (Math.sign(nearClipPlane.x) + reflectionProjectionElements[8]) / reflectionProjectionElements[0];
    nearPlaneCorner.y =
      (Math.sign(nearClipPlane.y) + reflectionProjectionElements[9]) / reflectionProjectionElements[5];
    nearPlaneCorner.z = -1;
    nearPlaneCorner.w = (1 + reflectionProjectionElements[10]) / reflectionProjectionElements[14];
    nearClipPlane.multiplyScalar(2 / nearClipPlane.dot(nearPlaneCorner));
    reflectionProjectionElements[2] = nearClipPlane.x;
    reflectionProjectionElements[6] = nearClipPlane.y;
    reflectionProjectionElements[10] = nearClipPlane.z + 1;
    reflectionProjectionElements[14] = nearClipPlane.w;
    reflectionCamera.projectionMatrixInverse.copy(reflectionCamera.projectionMatrix).invert();
    let cameraProjectionElements = camera.projectionMatrix.elements;
    apronUniforms.uReflScale.value.set(cameraProjectionElements[0] * 0.5, cameraProjectionElements[5] * 0.5);
    apronUniforms.uReflLod.value = Math.log2(Math.max(targetHeight, 1) / 270);
    for (let meshIndex = 0; meshIndex < hiddenMeshes.length; meshIndex++) {
      savedVisibility[meshIndex] = hiddenMeshes[meshIndex].visible;
      hiddenMeshes[meshIndex].visible = false;
    }
    try {
      game.render.renderWorld(reflectionCamera, reflectionTarget);
    } finally {
      for (let meshIndex = 0; meshIndex < hiddenMeshes.length; meshIndex++)
        hiddenMeshes[meshIndex].visible = savedVisibility[meshIndex];
    }
    apronUniforms.uRefl.value = reflectionTarget.texture;
    apronUniforms.uReflOn.value = 1;
    reflectionPass.active = true;
  }
  return ((reflectionPass.pass = renderReflection), reflectionPass);
}
var seaWaveComponents = [
    [-0.92, 0.39, 9.5, 0.06],
    [-0.75, -0.66, 5.7, 0.04],
    [-0.99, 0.12, 3.3, 0.026],
    [-0.5, 0.87, 2, 0.016],
  ],
  seaDetailWaveComponents = [
    [-0.8, 0.6, 1.31, 0.02],
    [-0.95, -0.31, 0.83, 0.014],
    [-0.35, -0.94, 0.57, 0.01],
    [-0.6, 0.8, 0.39, 0.007],
    [-1, 0.05, 0.27, 0.005],
    [0.3, 0.95, 0.47, 0.006],
    [-0.86, -0.51, 0.21, 0.0035],
  ];
for (let waveComponent of seaWaveComponents.concat(seaDetailWaveComponents)) {
  let directionLength = Math.hypot(waveComponent[0], waveComponent[1]);
  waveComponent[0] /= directionLength;
  waveComponent[1] /= directionLength;
  waveComponent[4] = (2 * Math.PI) / waveComponent[2];
  waveComponent[5] = Math.sqrt(9.81 * waveComponent[4]);
}
var formatWaveConstant = (value) => (Number.isInteger(value) ? value.toFixed(1) : value.toFixed(5));
function seaSurfaceHeightAt(worldX, worldZ, elapsedTime) {
  let shoreWaveWeight = 1 - THREE.MathUtils.smoothstep(Math.hypot(worldX - 30, worldZ), 50, 220),
    waveSum = 0;
  for (let waveComponent of seaWaveComponents)
    waveSum +=
      waveComponent[3] *
      Math.sin(
        waveComponent[4] * (waveComponent[0] * worldX + waveComponent[1] * worldZ) - waveComponent[5] * elapsedTime,
      );
  return worldBounds.seaY + waveSum * shoreWaveWeight;
}
var seaVertexDisplacementShader = seaWaveComponents
    .map(
      (waveComponent) =>
        `  { float ph = ${formatWaveConstant(waveComponent[4])} * dot(vec2(${formatWaveConstant(waveComponent[0])}, ${formatWaveConstant(waveComponent[1])}), swp.xz) - ${formatWaveConstant(waveComponent[5])} * uTime; sdisp.y += ${formatWaveConstant(waveComponent[3])} * sin(ph); sdisp.xz += vec2(${formatWaveConstant(waveComponent[0])}, ${formatWaveConstant(waveComponent[1])}) * (${formatWaveConstant(waveComponent[3] * 0.6)} * cos(ph)); }`,
    )
    .join(`
`),
  seaWaveSlopeShader = seaWaveComponents
    .map(
      (waveComponent) =>
        `  slopeA += vec2(${formatWaveConstant(waveComponent[0])}, ${formatWaveConstant(waveComponent[1])}) * (${formatWaveConstant(waveComponent[3] * waveComponent[4])} * cos(${formatWaveConstant(waveComponent[4])} * dot(vec2(${formatWaveConstant(waveComponent[0])}, ${formatWaveConstant(waveComponent[1])}), sxz) - ${formatWaveConstant(waveComponent[5])} * uTime));`,
    )
    .join(`
`),
  seaDetailSlopeShader = seaDetailWaveComponents
    .map(
      (waveComponent) =>
        `  slopeB += vec2(${formatWaveConstant(waveComponent[0])}, ${formatWaveConstant(waveComponent[1])}) * (${formatWaveConstant(waveComponent[3] * waveComponent[4])} * cos(${formatWaveConstant(waveComponent[4])} * dot(vec2(${formatWaveConstant(waveComponent[0])}, ${formatWaveConstant(waveComponent[1])}), sxz) - ${formatWaveConstant(waveComponent[5])} * uTime));`,
    )
    .join(`
`),
  seaSurfaceShaderPrelude = `
uniform float uTime; uniform sampler2D uDetail, uDetailN; uniform vec3 uHazeA, uHazeB, uSunDirW;
varying vec3 vGWorld; varying float vSAmp;
float gRough; vec2 gNxz; float gOcc; float gSDist; float gSpark;
`,
  seaSurfaceAlbedoFragmentShader = `
{
  vec2 sxz = vGWorld.xz;
  float sd = length(cameraPosition - vGWorld); gSDist = sd;
  vec2 slopeA = vec2(0.0), slopeB = vec2(0.0);
${seaWaveSlopeShader}
${seaDetailSlopeShader}
  float nearB = 1.0 - smoothstep(25.0, 110.0, sd);
  vec2 t1 = texture2D(uDetailN, sxz * 0.113 + uTime * vec2(-0.021, 0.009)).ba - 0.5;
  vec2 t2 = texture2D(uDetailN, sxz * 0.031 + uTime * vec2(-0.007, -0.004)).ba - 0.5;
  vec2 t3 = texture2D(uDetailN, sxz.yx * 0.39 + uTime * vec2(0.031, -0.027)).ba - 0.5;
  gNxz = slopeA * vSAmp + slopeB * nearB + t1 * 0.2 + t2 * 0.24 + t3 * 0.1 * nearB;
  // foam / scum along the quay wall (x = 30) and around the moored hull x[33,49] z[-60,-9]
  float dq = sxz.x - 30.0;
  vec2 hq = abs(sxz - vec2(41.0, -34.5)) - vec2(4.0, 21.5);
  float dh = length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0) - 4.0;
  float de = min(dq, dh);
  vec4 fn = texture2D(uDetail, sxz * 0.41 + uTime * vec2(-0.012, 0.007));
  vec4 fn2 = texture2D(uDetail, sxz * 0.093 + uTime * vec2(0.004, 0.003));
  float band = 1.0 - smoothstep(0.0, 0.2 + fn2.g * fn2.g * 2.2, de);
  float foam = clamp(band * smoothstep(0.5, 0.68, fn.a * 0.55 + fn.r * 0.25 + fn2.g * 0.3 + band * 0.2), 0.0, 1.0) * step(-0.3, de);
  float scum = (1.0 - smoothstep(0.0, 5.0, de)) * smoothstep(0.4, 0.7, fn2.g);
  vec3 alb = vec3(0.0045, 0.013, 0.017);
  alb = mix(alb, vec3(0.03, 0.04, 0.034), scum * 0.6);
  alb = mix(alb, vec3(0.3, 0.32, 0.3), foam * 0.7);
  diffuseColor.rgb *= alb;
  // wind structure: broad cat's-paw patches (ruffled, darker, duller) between calmer slicks, plus long swell shading
  vec4 fn3 = texture2D(uDetail, sxz * 0.0123 + uTime * vec2(0.0016, 0.0011));
  float gust = smoothstep(0.38, 0.62, fn2.g * 0.45 + fn3.g * 0.75 - 0.1);
  float swell = sin(dot(sxz, vec2(-0.118, 0.05)) - uTime * 0.55 + fn3.a * 5.0) * 0.5 + 0.5;
  gNxz = gNxz * mix(0.4, 1.35, gust) + vec2(-0.92, 0.39) * (swell - 0.5) * 0.07;
  gSpark = mix(0.55, 1.0, swell) * mix(1.0, 0.6, gust);
  diffuseColor.rgb *= mix(1.0, 0.6, gust);
  gRough = mix(mix(0.1, 0.32, smoothstep(12.0, 380.0, sd)) * mix(0.62, 1.5, gust), 0.65, max(foam, scum * 0.3));
  gNxz *= 1.0 - foam * 0.6;
  gOcc = mix(0.3, 1.0, smoothstep(0.0, 8.0, de)) * mix(0.8, 1.05, swell);
}
`,
  seaHazeFragmentShader = `
{
  vec3 sdir = normalize(vGWorld - cameraPosition);
  float toSun = pow(max(dot(normalize(sdir.xz + vec2(1e-5)), normalize(uSunDirW.xz)), 0.0), 3.0);
  vec3 hz = mix(uHazeA, uHazeB, toSun);
  outgoingLight = mix(outgoingLight, hz, smoothstep(220.0, 860.0, gSDist) * 0.8);
}
`;
function growRadialRingDistances(startDistance, endDistance, firstStepSize, stepGrowth, maxStepSize) {
  let ringDistances = [startDistance],
    ringDistance = startDistance,
    stepSize = firstStepSize;
  for (; ringDistance < endDistance - 0.001; ) {
    ringDistance = Math.min(endDistance, ringDistance + stepSize);
    ringDistances.push(ringDistance);
    stepSize = Math.min(maxStepSize, stepSize * stepGrowth);
  }
  return ringDistances;
}
function createSeaSurface(game, groundTextures) {
  let seaLevel = worldBounds.seaY,
    seawardDistances = growRadialRingDistances(27.5, 880, 0.75, 1.075, 120),
    lateralFarDistances = growRadialRingDistances(48, 880, 0.9, 1.085, 120),
    lateralDistances = lateralFarDistances
      .map((distance) => -distance)
      .reverse()
      .concat(growRadialRingDistances(-48 + 0.9, 48 - 0.9, 0.9, 1, 0.9), lateralFarDistances.slice(0)),
    seawardRingCount = seawardDistances.length,
    lateralRingCount = lateralDistances.length,
    patchVertexCount = 12,
    positions = new Float32Array((seawardRingCount * lateralRingCount + patchVertexCount) * 3),
    indices = [],
    positionCursor = 0;
  for (let lateralIndex = 0; lateralIndex < lateralRingCount; lateralIndex++)
    for (let seawardIndex = 0; seawardIndex < seawardRingCount; seawardIndex++) {
      positions[positionCursor++] = seawardDistances[seawardIndex];
      positions[positionCursor++] = seaLevel;
      positions[positionCursor++] = lateralDistances[lateralIndex];
    }
  for (let lateralIndex = 0; lateralIndex < lateralRingCount - 1; lateralIndex++)
    for (let seawardIndex = 0; seawardIndex < seawardRingCount - 1; seawardIndex++) {
      let vertexIndex = lateralIndex * seawardRingCount + seawardIndex,
        nextSeawardVertex = vertexIndex + 1,
        nextLateralVertex = vertexIndex + seawardRingCount,
        diagonalVertex = nextLateralVertex + 1;
      indices.push(
        vertexIndex,
        nextLateralVertex,
        nextSeawardVertex,
        nextSeawardVertex,
        nextLateralVertex,
        diagonalVertex,
      );
    }
  let addWaterPatch = (patchMinX, patchMinZ, patchMaxX, patchMaxZ) => {
    let patchStartVertex = positionCursor / 3;
    for (let [patchVertexX, patchVertexZ] of [
      [patchMinX, patchMinZ],
      [patchMaxX, patchMinZ],
      [patchMinX, patchMaxZ],
      [patchMaxX, patchMaxZ],
    ]) {
      positions[positionCursor++] = patchVertexX;
      positions[positionCursor++] = seaLevel;
      positions[positionCursor++] = patchVertexZ;
    }
    indices.push(
      patchStartVertex,
      patchStartVertex + 2,
      patchStartVertex + 1,
      patchStartVertex + 1,
      patchStartVertex + 2,
      patchStartVertex + 3,
    );
  };
  addWaterPatch(-880, -880, 27.5, -158);
  addWaterPatch(-880, 158, 27.5, 880);
  addWaterPatch(-880, -158, -158, 158);
  let seaGeometry = new THREE.BufferGeometry();
  seaGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  let normalData = new Float32Array(positions.length);
  for (let componentIndex = 1; componentIndex < normalData.length; componentIndex += 3) normalData[componentIndex] = 1;
  seaGeometry.setAttribute('normal', new THREE.BufferAttribute(normalData, 3));
  seaGeometry.setIndex(indices);
  seaGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, seaLevel, 0), 1300);
  let horizonAwayColor = skyColors.horizonAway.clone().multiplyScalar(0.85),
    horizonColor = skyColors.horizon.clone().multiplyScalar(0.8),
    seaUniforms = {
      uTime: { value: 0 },
      uDetail: { value: groundTextures.detail },
      uDetailN: { value: groundTextures.detailN },
      uHazeA: { value: horizonAwayColor },
      uHazeB: { value: horizonColor },
      uSunDirW: { value: sunLight.dir.clone() },
    },
    seaMaterial = new THREE.MeshStandardMaterial({ color: 16777215, roughness: 0.1, metalness: 0 });
  seaMaterial.name = 'sea';
  seaMaterial.onBeforeCompile = (compiledShader) => {
    Object.assign(compiledShader.uniforms, seaUniforms);
    compiledShader.vertexShader =
      `uniform float uTime; varying vec3 vGWorld; varying float vSAmp;
` +
      compiledShader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vec3 swp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vSAmp = 1.0 - smoothstep(50.0, 220.0, distance(swp.xz, vec2(30.0, 0.0)));
  vec3 sdisp = vec3(0.0);
${seaVertexDisplacementShader}
  transformed += sdisp * vSAmp;
  vGWorld = swp;`,
      );
    compiledShader.fragmentShader = compiledShader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
` + seaSurfaceShaderPrelude,
      )
      .replace('#include <map_fragment>', seaSurfaceAlbedoFragmentShader)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  normal = normalize(mat3(viewMatrix) * normalize(vec3(-gNxz.x, 1.0, -gNxz.y)));`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
  radiance *= gOcc; iblIrradiance *= gOcc;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  { // sun glitter: strongest along the sun's azimuth, calmer to the sides; broken by swell and cat's paws
    vec3 sv = normalize(vGWorld - cameraPosition);
    float az = max(dot(normalize(sv.xz + vec2(1e-5)), normalize(uSunDirW.xz)), 0.0);
    reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(40.0)) * gSpark * mix(0.3, 1.0, az * az * az);
  }`,
      )
      .replace(
        '#include <opaque_fragment>',
        seaHazeFragmentShader +
          `
#include <opaque_fragment>`,
      );
  };
  seaMaterial.customProgramCacheKey = () => 'saltline-sea-1';
  let seaMesh = new THREE.Mesh(seaGeometry, seaMaterial);
  seaMesh.name = 'sea';
  seaMesh.receiveShadow = true;
  seaMesh.castShadow = false;
  seaMesh.frustumCulled = false;
  seaMesh.matrixAutoUpdate = false;
  let quaySkirtMaterial = new THREE.MeshStandardMaterial({ color: 724238, roughness: 0.55, metalness: 0 }),
    quaySkirtMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 4.4).rotateY(Math.PI / 2).translate(29.88, -2.18, 0),
      quaySkirtMaterial,
    );
  return (
    (quaySkirtMesh.name = 'quaySkirt'),
    (quaySkirtMesh.receiveShadow = true),
    (quaySkirtMesh.matrixAutoUpdate = false),
    { mesh: seaMesh, skirt: quaySkirtMesh, uniforms: seaUniforms, material: seaMaterial }
  );
}
var weatherOcclusionShaderPrelude = `
uniform vec3 uBoxMin[4]; uniform vec3 uBoxMax[4];
bool wInside(vec3 p){
  for (int i = 0; i < 4; i++) { if (all(greaterThan(p, uBoxMin[i])) && all(lessThan(p, uBoxMax[i]))) return true; }
  return false;
}
float wPhase(float c){ float g = 0.72; return (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
`,
  rainStreakVertexShader = `
uniform float uTime, uRain, uPix, uDrip; uniform vec3 uVel, uBox, uSunDir, uSunCol, uAmb;
attribute vec4 aSeed;
varying vec3 vCol; varying float vA; varying vec2 vUv;
${weatherOcclusionShaderPrelude}
uniform vec4 uSky[8];   // roof openings (x, z, half w, half d): rain falls through these into the shed
bool wSky(vec3 p){
  for (int i = 0; i < 8; i++) { if (abs(p.x - uSky[i].x) < uSky[i].z && abs(p.z - uSky[i].y) < uSky[i].w) return true; }
  return false;
}
void main(){
  vUv = position.xy;
  float sp = 0.82 + 0.36 * aSeed.w;
  vec3 vel = uVel * sp;
  vec3 p; float len; float kill = 0.0;
  if (aSeed.w < 0.0) {                       // eave drip line (shed south eave), free-fall from 7 m
    float T = 1.19; float t = fract(uTime / T * (0.9 + 0.2 * aSeed.y) + aSeed.z) * T;
    p = vec3(mix(-16.0, 12.0, aSeed.x), 7.0 - 4.9 * t * t, -10.72 + 0.05 * sin(aSeed.x * 911.0));
    vel = vec3(0.0, -9.81 * t - 0.3, 0.0); len = 0.022 * length(vel) + 0.03;
    kill = 1.0 - uDrip;
    if (fract(aSeed.x * 37.7) > 0.55 + 0.45 * uRain) kill = 1.0;
  } else {
    p = aSeed.xyz * uBox + vel * uTime;
    p = mod(p - cameraPosition + 0.5 * uBox, uBox) - 0.5 * uBox + cameraPosition;
    len = 0.03 * length(vel);
    if (fract(aSeed.w * 7.13 + aSeed.x) > uRain) kill = 1.0;
    if (wInside(p) && !wSky(p)) kill = 1.0;
  }
  if (p.y < (p.x > 30.0 ? -1.6 : 0.0)) kill = 1.0;
  vec3 dir = normalize(vel);
  vec3 toP = p - cameraPosition; float dist = length(toP);
  vec3 side = normalize(cross(dir, toP));
  float w0 = 0.005 + 0.004 * fract(aSeed.w * 3.7);
  float w = max(w0, dist * uPix * 0.75);
  vec3 wp = p + dir * (len * (position.y - 0.5)) + side * (w * position.x);
  float a = (w0 / w) * smoothstep(0.7, 2.6, dist) * (1.0 - smoothstep(0.38, 0.5, dist / uBox.x));
  float c = dot(toP / max(dist, 1e-3), uSunDir);
  vCol = uAmb + uSunCol * wPhase(c);
  vA = a * (0.55 + 0.45 * fract(aSeed.w * 13.3));
  gl_Position = kill > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
  rainStreakFragmentShader = `
varying vec3 vCol; varying float vA; varying vec2 vUv;
void main(){
  float x = 1.0 - abs(vUv.x) * 2.0;
  float e = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  gl_FragColor = vec4(vCol, vA * x * e);
}`,
  rainSplashVertexShader = `
uniform float uTime, uRain; uniform vec3 uSunDir, uSunCol, uAmb, uMaskRect; uniform sampler2D uMask;
attribute vec4 aSeed;
varying vec3 vCol; varying float vA; varying vec2 vUv; varying float vLife;
${weatherOcclusionShaderPrelude}
vec2 sHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
void main(){
  vUv = position.xy;
  float period = 0.26 + 0.14 * aSeed.z;
  float tt = uTime / period + aSeed.w * 10.0; float cyc = floor(tt); float life = fract(tt);
  vec2 r = sHash(aSeed.xy * 91.7 + cyc * 0.371);
  vec2 rr = r - 0.5; rr *= 0.35 + 1.3 * abs(rr);                    // denser near the player
  vec2 snap = floor(cameraPosition.xz / 4.0) * 4.0;
  vec3 p = vec3(snap.x + rr.x * 30.0, 0.0, snap.y + rr.y * 30.0);
  float kill = 0.0;
  vec2 muv = (p.xz - uMaskRect.xy) * uMaskRect.z;
  float inM = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);
  float pud = step(textureLod(uMask, muv, 0.0).r, 0.49) * inM;
  float k = fract(aSeed.w * 5.3 + cyc * 0.17);
  if (pud < 0.5 && k > 0.3) kill = 1.0;
  if (k > 0.2 + 0.8 * uRain) kill = 1.0;
  if (p.x > 29.7 || wInside(p + vec3(0.0, 0.2, 0.0))) kill = 1.0;
  float sz = mix(0.04, 0.08, aSeed.z) * mix(0.65, 1.0, pud);
  float wd = sz * (0.7 + 1.5 * life), ht = sz * (0.4 + 1.3 * sin(life * 3.14159));
  vec3 toP = p - cameraPosition; float dist = length(toP);
  vec3 side = normalize(vec3(toP.z, 0.0, -toP.x));
  vec3 wp = p + side * (wd * position.x * 2.0) + vec3(0.0, ht * position.y + 0.004, 0.0);
  float c = dot(toP / max(dist, 1e-3), uSunDir);
  vCol = uAmb * 1.4 + uSunCol * wPhase(c) * 0.8;
  vA = (1.0 - life) * (1.0 - smoothstep(11.0, 15.0, dist)) * mix(0.5, 1.0, pud);
  vLife = life;
  gl_Position = kill > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
  rainSplashFragmentShader = `
varying vec3 vCol; varying float vA; varying vec2 vUv; varying float vLife;
void main(){
  float x = vUv.x * 2.0, y = vUv.y;
  // little crown: a rim arc that opens outward, plus a few thrown droplets
  float dome = smoothstep(1.0, 0.25, length(vec2(x * 1.15, y * 1.5)));
  float crown = dome * (0.35 + 0.65 * smoothstep(0.25, 0.75, length(vec2(x, y * 1.4))));
  float core = smoothstep(0.5, 0.0, length(vec2(x * 1.6, (y - 0.25) * 1.6))) * (1.0 - vLife);
  float dots = smoothstep(0.16, 0.05, length(vec2(abs(x) - 0.75, y - 0.82))) + smoothstep(0.14, 0.04, length(vec2(x - 0.2, y - 0.93)));
  float a = clamp(crown * 0.5 + core * 0.8 + dots * 0.0, 0.0, 1.0) * vA * 0.6;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol, a);
}`;
function createInstancedWeatherQuadGeometry(streakCount, dripCount, randomSource) {
  let geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3),
  );
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  let seeds = new Float32Array((streakCount + dripCount) * 4);
  for (let seedValueIndex = 0; seedValueIndex < (streakCount + dripCount) * 4; seedValueIndex++)
    seeds[seedValueIndex] = randomSource();
  for (let dripIndex = streakCount; dripIndex < streakCount + dripCount; dripIndex++) seeds[dripIndex * 4 + 3] = -1;
  return (
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)),
    (geometry.instanceCount = streakCount + dripCount),
    (geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5)),
    geometry
  );
}
function createRainSystem(game, groundTextures) {
  let randomSource = game.rng && game.rng.fork ? game.rng.fork() : Math.random,
    rainQuality = Math.max(0.15, game.quality.rain || 0.5),
    streakCount = Math.round(9e3 * rainQuality),
    dripCount = 260,
    splashCount = Math.round(900 * rainQuality),
    interiorBoxMins = [0, 1, 2, 3].map(() => new THREE.Vector3()),
    interiorBoxMaxes = [0, 1, 2, 3].map(() => new THREE.Vector3()),
    sunColor = sunLight.color.clone().multiplyScalar(1.9),
    ambientColor = skyColors.fog.clone().multiplyScalar(0.15),
    weatherUniforms = {
      uTime: { value: 0 },
      uRain: { value: 0.6 },
      uBoxMin: { value: interiorBoxMins },
      uBoxMax: { value: interiorBoxMaxes },
      uSunDir: { value: sunLight.dir.clone() },
      uSunCol: { value: sunColor },
      uAmb: { value: ambientColor },
    },
    skylightRects = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector4(0, 0, -1, -1)),
    streakUniforms = {
      ...weatherUniforms,
      uSky: { value: skylightRects },
      uPix: { value: 0.002 },
      uDrip: { value: 0 },
      uVel: { value: new THREE.Vector3(-2.6, -9.4, 1.1) },
      uBox: { value: new THREE.Vector3(26, 15, 26) },
    },
    streakMaterial = new THREE.ShaderMaterial({
      uniforms: streakUniforms,
      vertexShader: rainStreakVertexShader,
      fragmentShader: rainStreakFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    }),
    rainMesh = new THREE.Mesh(createInstancedWeatherQuadGeometry(streakCount, dripCount, randomSource), streakMaterial);
  rainMesh.frustumCulled = false;
  rainMesh.renderOrder = 900;
  rainMesh.name = 'rain';
  rainMesh.matrixAutoUpdate = false;
  rainMesh.castShadow = rainMesh.receiveShadow = false;
  let splashUniforms = {
      ...weatherUniforms,
      uMask: { value: groundTextures.mask },
      uMaskRect: { value: new THREE.Vector3(groundMaskRect.x0, groundMaskRect.z0, 1 / groundMaskRect.size) },
    },
    splashMaterial = new THREE.ShaderMaterial({
      uniforms: splashUniforms,
      vertexShader: rainSplashVertexShader,
      fragmentShader: rainSplashFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    }),
    splashMesh = new THREE.Mesh(createInstancedWeatherQuadGeometry(splashCount, 0, randomSource), splashMaterial);
  splashMesh.frustumCulled = false;
  splashMesh.renderOrder = 890;
  splashMesh.name = 'rainSplash';
  splashMesh.matrixAutoUpdate = false;
  let rainLevel = 0.6,
    targetRainLevel = 0.6,
    thunderCountdown = 22 + randomSource() * 25,
    weatherTime = 0,
    drawingBufferSize = new THREE.Vector2();
  return {
    rain: rainMesh,
    splash: splashMesh,
    wind: streakUniforms.uVel.value,
    setRain(level) {
      targetRainLevel = Math.min(1, Math.max(0, level));
    },
    get rainLevel() {
      return rainLevel;
    },
    update(deltaTime) {
      weatherTime += deltaTime;
      rainLevel += (targetRainLevel - rainLevel) * Math.min(1, deltaTime * 0.8);
      weatherUniforms.uTime.value = weatherTime;
      weatherUniforms.uRain.value = rainLevel;
      rainMesh.visible = splashMesh.visible = rainLevel > 0.01;
      let viewCamera = game.camera;
      if (viewCamera) {
        let renderResolution = game.render && game.render.resolution;
        if (renderResolution && renderResolution.x > 8) {
          drawingBufferSize.copy(renderResolution);
        } else {
          game.renderer.getDrawingBufferSize(drawingBufferSize);
        }
        streakUniforms.uPix.value = (2 * Math.tan((viewCamera.fov * Math.PI) / 360)) / Math.max(1, drawingBufferSize.y);
      }
      let interiorBoxes = (game.level && game.level.interiorBoxes) || [];
      for (let boxIndex = 0; boxIndex < 4; boxIndex++) {
        let interiorBox = interiorBoxes[boxIndex];
        if (interiorBox && interiorBox.min && interiorBox.max) {
          interiorBoxMins[boxIndex].set(interiorBox.min.x - 0.15, interiorBox.min.y - 1, interiorBox.min.z - 0.15);
          interiorBoxMaxes[boxIndex].set(interiorBox.max.x + 0.15, interiorBox.max.y + 0.3, interiorBox.max.z + 0.15);
        } else {
          interiorBoxMins[boxIndex].set(0, 0, 0);
          interiorBoxMaxes[boxIndex].set(0, 0, 0);
        }
      }
      streakUniforms.uDrip.value = interiorBoxes.length ? 1 : 0;
      let skylights = (game.level && game.level.skylights) || [];
      for (let skylightIndex = 0; skylightIndex < 8; skylightIndex++) {
        let skylight = skylights[skylightIndex];
        if (skylight && skylight.w > 0) {
          skylightRects[skylightIndex].set(skylight.x, skylight.z, skylight.w * 0.5, (skylight.d || skylight.w) * 0.5);
        } else {
          skylightRects[skylightIndex].set(0, 0, -1, -1);
        }
      }
      thunderCountdown -= deltaTime;
      if (thunderCountdown <= 0) {
        thunderCountdown = 30 + randomSource() * 30;
        game.events.emit('thunder', { intensity: 0.3 + 0.7 * randomSource() });
      }
    },
  };
}
export async function createGround(game) {
  let highResolution = (game.quality.tex || 512) >= 1024,
    maxAnisotropy = Math.min(
      8,
      game.renderer.capabilities.getMaxAnisotropy ? game.renderer.capabilities.getMaxAnisotropy() : 1,
    ),
    maskResolution = highResolution ? 1024 : 512,
    maskPixels = createGroundMaskData(maskResolution),
    maskTexture = createGroundDataTexture(maskPixels, maskResolution, { repeat: false, aniso: 2 }),
    detailResolution = highResolution ? 512 : 256,
    { det: detailPixels, nrm: normalPixels } = createGroundDetailData(detailResolution),
    detailTexture = createGroundDataTexture(detailPixels, detailResolution, { aniso: maxAnisotropy }),
    detailNormalTexture = createGroundDataTexture(normalPixels, detailResolution, { aniso: maxAnisotropy });
  try {
    if (document.fonts && document.fonts.load) {
      await Promise.race([
        document.fonts.load('900 40px "Big Shoulders Display"'),
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);
    }
  } catch {}
  let markingsTexture = createGroundMarkingsTexture(highResolution ? 2048 : 1024, maxAnisotropy),
    blackPlaceholderTexture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blackPlaceholderTexture.needsUpdate = true;
  let groundTextures = {
      mask: maskTexture,
      detail: detailTexture,
      detailN: detailNormalTexture,
      marks: markingsTexture,
      black: blackPlaceholderTexture,
    },
    groundGroup = new THREE.Group();
  groundGroup.name = 'ground';
  let apron = createWetApron(game, groundTextures),
    sea = createSeaSurface(game, groundTextures),
    rain = createRainSystem(game, groundTextures);
  groundGroup.add(apron.mesh, sea.mesh, sea.skirt, rain.rain, rain.splash);
  game.scene.add(groundGroup);
  let planarReflection = createPlanarReflectionPass(game, apron.uniforms, [
    apron.mesh,
    sea.mesh,
    rain.rain,
    rain.splash,
  ]);
  if (game.render && game.render.addPrePass) {
    game.render.addPrePass(planarReflection.pass);
  }
  let isInsideInteriorBox = (worldX, worldZ) => {
      let interiorBoxes = game.level && game.level.interiorBoxes;
      if (!interiorBoxes) return false;
      for (let boxIndex = 0; boxIndex < interiorBoxes.length; boxIndex++) {
        let interiorBox = interiorBoxes[boxIndex];
        if (
          interiorBox &&
          interiorBox.min &&
          worldX > interiorBox.min.x &&
          worldX < interiorBox.max.x &&
          worldZ > interiorBox.min.z &&
          worldZ < interiorBox.max.z
        )
          return true;
      }
      return false;
    },
    isInsideMaskRect = (worldX, worldZ) =>
      worldX > groundMaskRect.x0 &&
      worldX < groundMaskRect.x0 + groundMaskRect.size &&
      worldZ > groundMaskRect.z0 &&
      worldZ < groundMaskRect.z0 + groundMaskRect.size,
    elapsedTime = 0,
    ground = {
      root: groundGroup,
      apron: apron.mesh,
      sea: sea.mesh,
      rain: rain.rain,
      planar: planarReflection,
      reflectionTarget: planarReflection.target,
      reflectionCamera: planarReflection.camera,
      maskTexture: maskTexture,
      uniforms: apron.uniforms,
      puddleDepth(worldX, worldZ) {
        return worldX > worldBounds.quayX || !isInsideMaskRect(worldX, worldZ) || isInsideInteriorBox(worldX, worldZ)
          ? -0.2
          : 0.5 - sampleGroundMaskChannel(maskPixels, maskResolution, worldX, worldZ, 0);
      },
      isPuddle(worldX, worldZ) {
        return ground.puddleDepth(worldX, worldZ) > 0.015;
      },
      wetnessAt(worldX, worldZ) {
        if (worldX > worldBounds.quayX) return 1;
        if (isInsideInteriorBox(worldX, worldZ)) return 0.12;
        if (!isInsideMaskRect(worldX, worldZ)) return 0.6;
        let maskDepth = 0.5 - sampleGroundMaskChannel(maskPixels, maskResolution, worldX, worldZ, 0);
        if (maskDepth > 0.015) return 1;
        let smoothstep = THREE.MathUtils.smoothstep,
          soakedWeight = smoothstep(maskDepth, -0.11, 0),
          dampBandWeight = smoothstep(maskDepth, -0.65, -0.02),
          dryPatchFactor =
            1 -
            smoothstep(
              sampleGroundMaskChannel(maskPixels, maskResolution, worldX, worldZ, 1) + dampBandWeight * 0.55,
              0.2,
              0.42,
            );
        return Math.min(0.95, 0.25 + (1 - dryPatchFactor) * 0.4 + soakedWeight * 0.3);
      },
      seaHeight(worldX, worldZ) {
        return seaSurfaceHeightAt(worldX, worldZ, elapsedTime);
      },
      setRain(level) {
        rain.setRain(level);
      },
      get rainLevel() {
        return rain.rainLevel;
      },
      setReflections(enabled) {
        planarReflection.enabled = !!enabled;
      },
      update(deltaTime) {
        elapsedTime += deltaTime;
        rain.update(deltaTime);
        apron.uniforms.uTime.value = elapsedTime;
        apron.uniforms.uRain.value = rain.rainLevel;
        sea.uniforms.uTime.value = elapsedTime;
      },
    };
  return ground;
}
async function showcaseGround(game) {
  let placeholderPlane = game.scene.children.find(
    (sceneChild) =>
      sceneChild.isMesh &&
      sceneChild.geometry &&
      sceneChild.geometry.type === 'PlaneGeometry' &&
      sceneChild.geometry.parameters &&
      sceneChild.geometry.parameters.width === 80,
  );
  if (placeholderPlane) {
    game.scene.remove(placeholderPlane);
  }
  game.ground = await createGround(game);
  let propGroup = new THREE.Group(),
    addProp = (geometry, material, positionX, positionY, positionZ, rotationY = 0) => {
      let prop = new THREE.Mesh(geometry, material);
      return (
        prop.position.set(positionX, positionY, positionZ),
        (prop.rotation.y = rotationY),
        (prop.castShadow = prop.receiveShadow = true),
        propGroup.add(prop),
        prop
      );
    },
    getMaterial = (materialName) => game.mats.get(materialName);
  return (
    addProp(new THREE.BoxGeometry(6.06, 2.59, 2.44), getMaterial('paint_red'), 3, 1.295, -0.2),
    addProp(new THREE.BoxGeometry(6.06, 2.59, 2.44), getMaterial('paint_blue'), 9.4, 1.295, -0.2),
    addProp(new THREE.BoxGeometry(6.06, 2.59, 2.44), getMaterial('paint_teal'), 9.4, 3.885, -0.2),
    addProp(new THREE.BoxGeometry(12.19, 2.59, 2.44), getMaterial('paint_yellow'), 3, 1.295, 11.2),
    addProp(new THREE.BoxGeometry(6.06, 2.59, 2.44), getMaterial('paint_white'), 12.4, 1.295, 11.2),
    addProp(new THREE.BoxGeometry(1.1, 1.1, 1.1), getMaterial('paint_orange'), 5.6, 0.55, 4.7, 0.4),
    addProp(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), getMaterial('plastic_blue'), 3.9, 0.44, 6.3),
    addProp(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), getMaterial('steel_rust'), 4.6, 0.44, 6.6),
    addProp(new THREE.CylinderGeometry(0.06, 0.06, 5, 10), getMaterial('steel_galv'), 12.5, 2.5, 6.2),
    addProp(new THREE.BoxGeometry(0.08, 1.6, 0.08), game.mats.emissive(16726556, 6), 6.6, 0.82, 2.6),
    addProp(new THREE.BoxGeometry(0.08, 1.6, 0.08), game.mats.emissive(3524863, 5), 2.2, 0.82, 3.2),
    addProp(new THREE.BoxGeometry(2.4, 0.08, 0.06), game.mats.emissive(16773328, 6), 9.4, 2.2, 1.06),
    addProp(new THREE.BoxGeometry(0.3, 0.12, 0.3), game.mats.emissive(16760944, 12), 12.5, 5, 6.2),
    addProp(new THREE.BoxGeometry(0.06, 1.2, 0.06), game.mats.emissive(5832570, 5), 23, 0.62, 8.2),
    addProp(new THREE.BoxGeometry(1.2, 1.2, 1.2), getMaterial('steel_dark'), 22.4, 0.6, 9.6, 0.3),
    game.scene.add(propGroup),
    { cam: [-9, 1.65, 5.6], target: [14, 0.4, 5] }
  );
}

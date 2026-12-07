// skyline, gulls, backdrop assembly and showcase
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  buildGantryCrane,
  buildHarbourBoat,
  buildMooredCargoShip,
  stampDistantGantryCrane,
} from './crane-and-ships.js';
import { applyVertexColors } from '../core/game-core.js';
import {
  GeometryBatch,
  addHandrailsToBatch,
  backdropVector3,
  boxBetweenBoundsGeometry,
  createBlinkingLampMaterial,
  cylinderBetweenPointsGeometry,
  cylindersAlongPolylineGeometry,
  getWeatheredMaterial,
  lerpNoise3D,
  makeBeaconGeometry,
  orientedCylinderGeometry,
  rectBeamBetweenPointsGeometry,
  sagPointsBetween,
  seededRandomGenerator,
} from './backdrop-geometry.js';

var lighthouseLampColor = new THREE.Color(12172214),
  scaledTintFromHex = (hexColor, brightnessScale = 1) => {
    let sourceColor = new THREE.Color(hexColor);
    return [
      (brightnessScale * sourceColor.r) / lighthouseLampColor.r,
      (brightnessScale * sourceColor.g) / lighthouseLampColor.g,
      (brightnessScale * sourceColor.b) / lighthouseLampColor.b,
    ];
  },
  windowLightColors = [
    8200729, 8200729, 6957596, 2047846, 2047846, 2307146, 2906692, 2906692, 11751962, 9062946, 5922920, 5922920,
    4146764, 2055523, 10121752, 8093308, 6962468, 6962468,
  ].map((hexColor) => scaledTintFromHex(hexColor)),
  containerTints = [
    [0.6, 0.17, 0.13],
    [0.17, 0.29, 0.5],
    [0.2, 0.42, 0.3],
    [0.76, 0.35, 0.12],
    [0.78, 0.6, 0.16],
    [0.8, 0.81, 0.78],
    [0.4, 0.43, 0.47],
    [0.16, 0.42, 0.45],
    [0.55, 0.2, 0.15],
    [0.2, 0.3, 0.45],
  ],
  skylineSmoothstep = (edgeStart, edgeEnd, value) => {
    let blendFactor = Math.min(1, Math.max(0, (value - edgeStart) / (edgeEnd - edgeStart)));
    return blendFactor * blendFactor * (3 - 2 * blendFactor);
  },
  skylineLightFalloff = (positionX, positionZ) =>
    1 - 0.6 * skylineSmoothstep(38, 160, Math.hypot(positionX + 5, positionZ));
function buildHarbourSkyline(gameCore, blinkingLamps) {
  let geometryBatch = new GeometryBatch(),
    whitePaintMaterial = getWeatheredMaterial(gameCore, 'paint_white'),
    nextRandom = seededRandomGenerator(90417),
    warmLampColor = [5.5, 4.3, 2.9],
    redBeaconColor = [8, 0.45, 0.25],
    vertexColorScratch = [0, 0, 0];
  function vertexTintAt(weatherTint, vertexX, vertexY, vertexZ, lightFalloff = 1) {
    let baseNoise = lerpNoise3D(vertexX * 0.23 + 1.3, vertexY * 0.31, vertexZ * 0.23 + 7.7),
      rustNoise = lerpNoise3D(vertexX * 1.9 + 4.1, 2.2, vertexZ * 1.9 + 9.3),
      tintStrength = lightFalloff * (0.56 + 0.52 * baseNoise) * (0.62 + 0.38 * skylineSmoothstep(0, 5, vertexY)),
      tintRed = weatherTint[0] * tintStrength,
      tintGreen = weatherTint[1] * tintStrength,
      tintBlue = weatherTint[2] * tintStrength;
    if (rustNoise > 0.62) {
      let rustAmount = Math.min(1, (rustNoise - 0.62) / 0.3) * 0.55;
      tintRed = tintRed * (1 - rustAmount) + 0.3 * rustAmount * tintStrength;
      tintGreen = tintGreen * (1 - rustAmount) + 0.15 * rustAmount * tintStrength;
      tintBlue = tintBlue * (1 - rustAmount) + 0.08 * rustAmount * tintStrength;
    }
    return (
      (vertexColorScratch[0] = tintRed),
      (vertexColorScratch[1] = tintGreen),
      (vertexColorScratch[2] = tintBlue),
      vertexColorScratch
    );
  }
  let addSkylineGeometry = (geometry, weatherTint) => {
      if (!geometry) return;
      if (Array.isArray(geometry)) {
        for (let childGeometry of geometry) addSkylineGeometry(childGeometry, weatherTint);
        return;
      }
      geometry.computeBoundingBox();
      let bounds = geometry.boundingBox,
        centerX = (bounds.min.x + bounds.max.x) / 2,
        centerZ = (bounds.min.z + bounds.max.z) / 2;
      if (centerX < 31) {
        let lightFalloff = skylineLightFalloff(centerX, centerZ);
        applyVertexColors(geometry, (vertexX, vertexY, vertexZ) =>
          vertexTintAt(weatherTint, vertexX, vertexY, vertexZ, lightFalloff),
        );
        geometryBatch.add(whitePaintMaterial, geometry);
      } else geometryBatch.add(whitePaintMaterial, geometry, weatherTint);
    },
    facePositions = [],
    faceNormals = [],
    faceUvs = [],
    faceVertexColors = [];
  function pushFaceQuad(corners, faceNormal, cornerTints) {
    let firstEdgeX = corners[1][0] - corners[0][0],
      firstEdgeY = corners[1][1] - corners[0][1],
      firstEdgeZ = corners[1][2] - corners[0][2],
      secondEdgeX = corners[3][0] - corners[0][0],
      secondEdgeY = corners[3][1] - corners[0][1],
      secondEdgeZ = corners[3][2] - corners[0][2],
      windingReversed =
        (firstEdgeY * secondEdgeZ - firstEdgeZ * secondEdgeY) * faceNormal[0] +
          (firstEdgeZ * secondEdgeX - firstEdgeX * secondEdgeZ) * faceNormal[1] +
          (firstEdgeX * secondEdgeY - firstEdgeY * secondEdgeX) * faceNormal[2] <
        0;
    for (let cornerIndex of windingReversed ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      let corner = corners[cornerIndex];
      facePositions.push(corner[0], corner[1], corner[2]);
      faceNormals.push(faceNormal[0], faceNormal[1], faceNormal[2]);
      faceVertexColors.push(cornerTints[cornerIndex][0], cornerTints[cornerIndex][1], cornerTints[cornerIndex][2]);
      if (Math.abs(faceNormal[0]) > 0.5) {
        faceUvs.push(corner[2], corner[1]);
      } else if (Math.abs(faceNormal[1]) > 0.5) {
        faceUvs.push(corner[0], corner[2]);
      } else {
        faceUvs.push(corner[0], corner[1]);
      }
    }
  }
  let eastFaceNormal = [0.866, -0.5, 0],
    cornerTintsFor = (weatherTint, corners, lightFalloff) =>
      corners.map((corner) => vertexTintAt(weatherTint, corner[0], corner[1], corner[2], lightFalloff).slice());
  function pushWindowBoxFaces(minX, minY, minZ, maxX, maxY, maxZ, windowColor, faceLetters, lightFalloff) {
    for (let faceLetter of faceLetters) {
      let faceCorners, faceNormal;
      if (faceLetter === 'E') {
        faceCorners = [
          [maxX, minY, maxZ],
          [maxX, minY, minZ],
          [maxX, maxY, minZ],
          [maxX, maxY, maxZ],
        ];
        faceNormal = eastFaceNormal;
      } else if (faceLetter === 'W') {
        faceCorners = [
          [minX, minY, minZ],
          [minX, minY, maxZ],
          [minX, maxY, maxZ],
          [minX, maxY, minZ],
        ];
        faceNormal = [-1, 0, 0];
      } else if (faceLetter === 'S') {
        faceCorners = [
          [minX, minY, maxZ],
          [maxX, minY, maxZ],
          [maxX, maxY, maxZ],
          [minX, maxY, maxZ],
        ];
        faceNormal = [0, 0, 1];
      } else if (faceLetter === 'N') {
        faceCorners = [
          [maxX, minY, minZ],
          [minX, minY, minZ],
          [minX, maxY, minZ],
          [maxX, maxY, minZ],
        ];
        faceNormal = [0, 0, -1];
      } else {
        faceCorners = [
          [minX, maxY, maxZ],
          [maxX, maxY, maxZ],
          [maxX, maxY, minZ],
          [minX, maxY, minZ],
        ];
        faceNormal = [0, 1, 0];
      }
      let cornerTints = cornerTintsFor(
        windowColor,
        faceCorners,
        faceLetter === 'T' ? lightFalloff * 0.8 : faceLetter === 'E' ? lightFalloff * 0.92 : lightFalloff,
      );
      if (minY < 0.1 && faceLetter !== 'T')
        for (let lowerCornerIndex of [0, 1]) {
          cornerTints[lowerCornerIndex][0] *= 0.62;
          cornerTints[lowerCornerIndex][1] *= 0.62;
          cornerTints[lowerCornerIndex][2] *= 0.62;
        }
      pushFaceQuad(faceCorners, faceNormal, cornerTints);
    }
  }
  function buildShedBlocks(
    columnXPositions,
    startZ,
    endZ,
    { faceZ: faceZSide = 0, ribs: withRibs = false, doorRows: doorBayCount = 0, west: westSide = false } = {},
  ) {
    let bayStepSign = Math.sign(endZ - startZ),
      bays = [];
    for (
      let bayZ = startZ, bayNumber = 1;
      bayStepSign > 0 ? bayZ < endZ : bayZ > endZ;
      bayZ += bayStepSign * 2.62, bayNumber++
    ) {
      if (bayNumber % 8 >= 1 && bayNumber % 8 <= 5) {
        bays.push({ z: bayZ, blk: Math.floor(bayNumber / 8), first: bayNumber === 1 });
      }
    }
    let windowRowCounts = bays.map((bay, bayIndex) =>
        columnXPositions.map((columnX, columnIndex) => {
          let heightNoise = lerpNoise3D(columnX * 0.04 + 3, 0.5, bay.z * 0.05 + 7),
            rowEstimate = Math.round(0.2 + heightNoise * 5.4 + (nextRandom() - 0.5) * 2.4);
          return (
            !bay.first && nextRandom() < 0.07 && (rowEstimate = 0),
            Math.max(bay.first ? 2 : 0, Math.min(5, rowEstimate))
          );
        }),
      ),
      windowRowsAt = (bayIndex, columnIndex) =>
        bayIndex >= 0 && bayIndex < bays.length && columnIndex >= 0 && columnIndex < columnXPositions.length
          ? windowRowCounts[bayIndex][columnIndex]
          : 0;
    bays.forEach((bay, bayIndex) =>
      columnXPositions.forEach((columnX, columnIndex) => {
        let windowRows = windowRowCounts[bayIndex][columnIndex],
          bayZ = bay.z,
          lightFalloff = skylineLightFalloff(columnX, bayZ),
          nearSceneCenter = Math.max(Math.abs(columnX + 5) - 40, Math.abs(bayZ) - 30) < 55,
          columnsAreAdjacent = (columnAIndex, columnBIndex) =>
            columnAIndex >= 0 &&
            columnBIndex >= 0 &&
            columnAIndex < columnXPositions.length &&
            columnBIndex < columnXPositions.length &&
            Math.abs(columnXPositions[columnAIndex] - columnXPositions[columnBIndex]) < 12.8;
        for (let windowRow = 0; windowRow < windowRows; windowRow++) {
          let windowLightColor = windowLightColors[Math.floor(nextRandom() * windowLightColors.length)],
            brightnessScale = 0.6 + nextRandom() * 0.4,
            windowColor = [
              windowLightColor[0] * brightnessScale,
              windowLightColor[1] * brightnessScale,
              windowLightColor[2] * brightnessScale,
            ],
            xJitter = (nextRandom() - 0.5) * 0.22,
            rowMinY = windowRow * 2.6,
            minX = columnX - 6.095 + xJitter,
            maxX = columnX + 6.095 + xJitter,
            minZ = bayZ - 1.22,
            maxZ = bayZ + 1.22,
            faceLetters = windowRow === windowRows - 1 ? 'T' : '';
          for (let faceSide of faceZSide ? [faceZSide] : [-1, 1]) {
            let neighbourBayIndex = bayIndex + faceSide * bayStepSign;
            if (
              !(
                neighbourBayIndex >= 0 &&
                neighbourBayIndex < bays.length &&
                bays[neighbourBayIndex].blk === bay.blk &&
                Math.abs(bays[neighbourBayIndex].z - bayZ) < 2.7
              ) ||
              windowRowsAt(neighbourBayIndex, columnIndex) <= windowRow
            ) {
              faceLetters += faceSide > 0 ? 'S' : 'N';
            }
          }
          let eastFaceExposed = !(
              columnsAreAdjacent(columnIndex - 1, columnIndex) && windowRowsAt(bayIndex, columnIndex - 1) > windowRow
            ),
            westFaceExposed =
              !westSide &&
              !(
                columnsAreAdjacent(columnIndex + 1, columnIndex) && windowRowsAt(bayIndex, columnIndex + 1) > windowRow
              );
          if (eastFaceExposed) {
            faceLetters += 'E';
          }
          if (westFaceExposed) {
            faceLetters += 'W';
          }
          pushWindowBoxFaces(minX, rowMinY, minZ, maxX, rowMinY + 2.59, maxZ, windowColor, faceLetters, lightFalloff);
          let dimWindowColor = [windowColor[0] * 0.45, windowColor[1] * 0.45, windowColor[2] * 0.45],
            ribFaceCandidates = bay.first
              ? faceZSide
                ? [faceZSide]
                : [-bayStepSign]
              : columnIndex === 0 && westSide && Math.abs(bayZ) < 42
                ? [-1, 1].filter((faceSide) => faceLetters.includes(faceSide > 0 ? 'S' : 'N'))
                : [];
          if (withRibs && nearSceneCenter && ribFaceCandidates.length) {
            let ribSides = ribFaceCandidates;
            for (let ribSide of ribSides) {
              let ribFaceZ = ribSide > 0 ? maxZ : minZ,
                ribOuterZ = ribFaceZ + ribSide * 0.04,
                ribMinY = rowMinY + 0.15,
                ribMaxY = rowMinY + 2.45,
                ribColor = [windowColor[0] * 0.7, windowColor[1] * 0.7, windowColor[2] * 0.7];
              for (let ribX = minX + 0.24; ribX < maxX - 0.3; ribX += 0.575) {
                let ribCorners = [
                  [ribX, ribMinY, ribFaceZ],
                  [ribX + 0.07, ribMinY, ribOuterZ],
                  [ribX + 0.07, ribMaxY, ribOuterZ],
                  [ribX, ribMaxY, ribFaceZ],
                ];
                pushFaceQuad(ribCorners, [-0.5, 0, ribSide * 0.87], cornerTintsFor(ribColor, ribCorners, lightFalloff));
                ribCorners = [
                  [ribX + 0.07, ribMinY, ribOuterZ],
                  [ribX + 0.2, ribMinY, ribOuterZ],
                  [ribX + 0.2, ribMaxY, ribOuterZ],
                  [ribX + 0.07, ribMaxY, ribOuterZ],
                ];
                pushFaceQuad(ribCorners, [0, 0, ribSide], cornerTintsFor(windowColor, ribCorners, lightFalloff));
                ribCorners = [
                  [ribX + 0.2, ribMinY, ribOuterZ],
                  [ribX + 0.27, ribMinY, ribFaceZ],
                  [ribX + 0.27, ribMaxY, ribFaceZ],
                  [ribX + 0.2, ribMaxY, ribOuterZ],
                ];
                pushFaceQuad(
                  ribCorners,
                  [0.42, -0.52, ribSide * 0.74],
                  cornerTintsFor(ribColor, ribCorners, lightFalloff),
                );
              }
              for (let [bandStartZ, bandEndZ] of [
                [rowMinY, ribMinY],
                [ribMaxY, rowMinY + 2.59],
              ]) {
                let bandZ = ribFaceZ + ribSide * 0.05,
                  bandCorners = [
                    [minX, bandStartZ, bandZ],
                    [maxX, bandStartZ, bandZ],
                    [maxX, bandEndZ, bandZ],
                    [minX, bandEndZ, bandZ],
                  ];
                pushFaceQuad(bandCorners, [0, 0, ribSide], cornerTintsFor(dimWindowColor, bandCorners, lightFalloff));
                bandCorners = [
                  [minX, bandEndZ, ribFaceZ],
                  [maxX, bandEndZ, ribFaceZ],
                  [maxX, bandEndZ, bandZ],
                  [minX, bandEndZ, bandZ],
                ];
                pushFaceQuad(
                  bandCorners,
                  [0, bandStartZ === rowMinY ? 1 : -1, 0],
                  cornerTintsFor(dimWindowColor, bandCorners, lightFalloff),
                );
              }
            }
          }
          if (eastFaceExposed && columnIndex === 0 && bayIndex < doorBayCount) {
            let doorFrameX = maxX + 0.03,
              doorLeafX = maxX + 0.055,
              frameMinZ = rowMinY + 0.02,
              frameMaxZ = rowMinY + 2.57,
              doorFrameColor = [windowColor[0] * 0.55, windowColor[1] * 0.55, windowColor[2] * 0.55],
              doorColor = [0.34, 0.35, 0.36],
              seamColor = [0.05, 0.05, 0.055],
              pushEastFacePanel = (panelX, panelYStart, panelZStart, panelYEnd, panelZEnd, panelColor) => {
                let panelCorners = [
                    [panelX, panelYEnd, panelZStart],
                    [panelX, panelYEnd, panelYStart],
                    [panelX, panelZEnd, panelYStart],
                    [panelX, panelZEnd, panelZStart],
                  ],
                  panelTints = cornerTintsFor(panelColor, panelCorners, lightFalloff);
                if (rowMinY < 0.1 && panelYEnd < 0.3)
                  for (let lowerCornerIndex of [0, 1]) {
                    panelTints[lowerCornerIndex][0] *= 0.62;
                    panelTints[lowerCornerIndex][1] *= 0.62;
                    panelTints[lowerCornerIndex][2] *= 0.62;
                  }
                pushFaceQuad(panelCorners, eastFaceNormal, panelTints);
              };
            pushEastFacePanel(doorFrameX, minZ, minZ + 0.13, frameMinZ, frameMaxZ, doorFrameColor);
            pushEastFacePanel(doorFrameX, maxZ - 0.13, maxZ, frameMinZ, frameMaxZ, doorFrameColor);
            pushEastFacePanel(doorFrameX, minZ + 0.13, maxZ - 0.13, rowMinY, rowMinY + 0.15, doorFrameColor);
            pushEastFacePanel(doorFrameX, minZ + 0.13, maxZ - 0.13, rowMinY + 2.44, rowMinY + 2.59, doorFrameColor);
            pushEastFacePanel(doorFrameX, bayZ - 0.018, bayZ + 0.018, rowMinY + 0.15, rowMinY + 2.44, seamColor);
            for (let hingeOffsetY of [-0.8, -0.32, 0.32, 0.8])
              if (
                (pushEastFacePanel(
                  doorLeafX,
                  bayZ + hingeOffsetY - 0.024,
                  bayZ + hingeOffsetY + 0.024,
                  rowMinY + 0.1,
                  rowMinY + 2.5,
                  doorColor,
                ),
                bayIndex < 8)
              )
                for (let hingeBoltZOffset of [0.32, 2.2])
                  pushEastFacePanel(
                    doorLeafX + 0.01,
                    bayZ + hingeOffsetY - 0.07,
                    bayZ + hingeOffsetY + 0.07,
                    rowMinY + hingeBoltZOffset,
                    rowMinY + hingeBoltZOffset + 0.09,
                    doorColor,
                  );
            if (bayIndex < 8)
              for (let handleOffsetY of [-0.56, 0.56])
                pushEastFacePanel(
                  doorLeafX + 0.01,
                  bayZ + handleOffsetY - 0.1,
                  bayZ + handleOffsetY + 0.1,
                  rowMinY + 1.02,
                  rowMinY + 1.1,
                  doorColor,
                );
          }
        }
      }),
    );
  }
  let quaysideColumnX = [-48.6, -61.2, -73.8, -90.5, -103.1, -115.7, -132, -144.6],
    inlandColumnX = [6.3, -6.3, -18.9, -31.5];
  buildShedBlocks(quaysideColumnX, -4.9, -112, { ribs: true, doorRows: 15, west: true });
  buildShedBlocks(quaysideColumnX, 14.9, 112, { ribs: true, doorRows: 15, west: true });
  buildShedBlocks(inlandColumnX, -36.4, -110, { faceZ: 1, ribs: true, doorRows: 12 });
  buildShedBlocks(inlandColumnX, 33.9, 110, { faceZ: -1, ribs: true, doorRows: 12 });
  {
    let faceQuadGeometry = new THREE.BufferGeometry();
    faceQuadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(facePositions, 3));
    faceQuadGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(faceNormals, 3));
    faceQuadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(faceUvs, 2));
    faceQuadGeometry.setAttribute('color', new THREE.Float32BufferAttribute(faceVertexColors, 3));
    geometryBatch.add(whitePaintMaterial, faceQuadGeometry);
  }
  let gantryPaintColor = scaledTintFromHex(5922920, 0.85),
    darkSteelColor = [0.1, 0.1, 0.11],
    midSteelColor = [0.36, 0.38, 0.4],
    paleSteelColor = scaledTintFromHex(12159516, 0.5),
    lightGreyColor = [0.5, 0.5, 0.48];
  function buildGantryFrame(centerX, centerZ, paintColor, machineHouseOffsetZ, jibDrop) {
    let frameColor = paintColor,
      frameAccentColor = [frameColor[0] * 0.7, frameColor[1] * 0.7, frameColor[2] * 0.7];
    for (let legRowSign of [-1, 1]) {
      let legRowZ = centerZ + legRowSign * 9.5;
      for (let legSideSign of [-1, 1]) {
        let legX = centerX + legSideSign * 7.5;
        addSkylineGeometry(
          boxBetweenBoundsGeometry(legX - 1.5, 0.05, legRowZ - 0.28, legX + 1.5, 0.8, legRowZ + 0.28),
          darkSteelColor,
        );
        addSkylineGeometry(
          boxBetweenBoundsGeometry(legX - 0.36, 0.8, legRowZ - 0.36, legX + 0.36, 19.1, legRowZ + 0.36),
          frameColor,
        );
        addSkylineGeometry(
          boxBetweenBoundsGeometry(legX - 0.4, 6.9, legRowZ - 0.4, legX + 0.4, 7, legRowZ + 0.4),
          frameAccentColor,
        );
        addSkylineGeometry(
          boxBetweenBoundsGeometry(legX - 0.4, 13, legRowZ - 0.4, legX + 0.4, 13.1, legRowZ + 0.4),
          frameAccentColor,
        );
        addSkylineGeometry(
          rectBeamBetweenPointsGeometry([legX, 14.6, legRowZ], [legX - legSideSign * 3.2, 19.1, legRowZ], 0.3, 0.3),
          frameColor,
        );
      }
      addSkylineGeometry(
        boxBetweenBoundsGeometry(centerX - 9.3, 0.8, legRowZ - 0.4, centerX + 9.3, 1.7, legRowZ + 0.4),
        frameColor,
      );
      addSkylineGeometry(
        boxBetweenBoundsGeometry(centerX - 8, 19.1, legRowZ - 0.45, centerX + 8, 20.2, legRowZ + 0.45),
        frameColor,
      );
      addSkylineGeometry(
        boxBetweenBoundsGeometry(centerX - 2.4, 1.7, legRowZ - 0.5, centerX + 0.8, 3.9, legRowZ + 0.5),
        lightGreyColor,
      );
    }
    for (let endSign of [-1, 1]) {
      let portalX = centerX + endSign * 3.3,
        walkwayMinZ = centerZ - 9.5 - 5.6,
        walkwayMaxZ = centerZ + 9.5 + 5.6;
      addSkylineGeometry(
        boxBetweenBoundsGeometry(portalX - 0.45, 20.2, walkwayMinZ, portalX + 0.45, 21.9, walkwayMaxZ),
        frameColor,
      );
      for (let tieZ = walkwayMinZ + 4.4; tieZ < walkwayMaxZ; tieZ += 4.4)
        addSkylineGeometry(
          boxBetweenBoundsGeometry(portalX - 0.48, 20.15, tieZ - 0.03, portalX + 0.48, 21.95, tieZ + 0.03),
          frameAccentColor,
        );
      addSkylineGeometry(
        boxBetweenBoundsGeometry(
          portalX + endSign * 0.45,
          21,
          walkwayMinZ,
          portalX + endSign * 1.3,
          21.05,
          walkwayMaxZ,
        ),
        midSteelColor,
      );
      addHandrailsToBatch(
        handrailBatch,
        null,
        [
          [portalX + endSign * 1.27, 21.05, walkwayMinZ],
          [portalX + endSign * 1.27, 21.05, walkwayMaxZ],
        ],
        { post: 3.3, r: 0.035, mid: false, tint: paleSteelColor },
      );
      addSkylineGeometry(
        cylinderBetweenPointsGeometry(
          [portalX, 20.2, centerZ - 9.5 + 0.5],
          [portalX, 20.2, centerZ + 9.5 - 0.5],
          0.05,
          4,
        ),
        darkSteelColor,
      );
    }
    for (let crossBeamZ of [centerZ - 9.5 - 5.4, centerZ + 9.5 + 5.4])
      addSkylineGeometry(
        boxBetweenBoundsGeometry(centerX - 3.3, 20.4, crossBeamZ - 0.25, centerX + 3.3, 21.7, crossBeamZ + 0.25),
        frameColor,
      );
    let machineHouseZ = centerZ + machineHouseOffsetZ;
    addSkylineGeometry(
      boxBetweenBoundsGeometry(centerX - 4, 21.9, machineHouseZ - 2.3, centerX + 4, 22.5, machineHouseZ + 2.3),
      paleSteelColor,
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(centerX - 2.6, 22.5, machineHouseZ - 1.7, centerX + 1.4, 24.5, machineHouseZ + 1.7),
      lightGreyColor,
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(centerX + 1.8, 22.5, machineHouseZ - 0.9, centerX + 3.4, 23.3, machineHouseZ + 0.9),
      darkSteelColor,
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(centerX + 4.3, 17.2, machineHouseZ - 1, centerX + 6.1, 19.5, machineHouseZ + 1),
      lightGreyColor,
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(centerX + 4.4, 18.2, machineHouseZ - 1.02, centerX + 6.12, 19.2, machineHouseZ + 1.02),
      [0.08, 0.1, 0.12],
    );
    for (let hangerOffsetZ of [-0.9, 0.9])
      addSkylineGeometry(
        boxBetweenBoundsGeometry(
          centerX + 4.9,
          19.5,
          machineHouseZ + hangerOffsetZ - 0.06,
          centerX + 5.05,
          21.9,
          machineHouseZ + hangerOffsetZ + 0.06,
        ),
        paleSteelColor,
      );
    let jibDeckY = 21.9 - jibDrop;
    for (let suspendOffsetX of [-2.2, 2.2])
      for (let suspendOffsetZ of [-0.8, 0.8])
        addSkylineGeometry(
          cylinderBetweenPointsGeometry(
            [centerX + suspendOffsetX, 21.9, machineHouseZ + suspendOffsetZ],
            [centerX + suspendOffsetX, jibDeckY, machineHouseZ + suspendOffsetZ],
            0.03,
            4,
          ),
          darkSteelColor,
        );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(
        centerX - 6.1,
        jibDeckY - 0.4,
        machineHouseZ - 1.22,
        centerX + 6.1,
        jibDeckY,
        machineHouseZ + 1.22,
      ),
      paleSteelColor,
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(
        centerX - 2.4,
        jibDeckY,
        machineHouseZ - 0.9,
        centerX + 2.4,
        jibDeckY + 0.5,
        machineHouseZ + 0.9,
      ),
      paleSteelColor,
    );
    {
      let ladderX = centerX - 7.5 - 0.5,
        ladderZ = centerZ - 9.5,
        ladderBaseY = 1.7;
      for (let rungIndex = 0; rungIndex < 6; rungIndex++) {
        let stringerStartZ = ladderZ + (rungIndex % 2 ? 1.9 : -1.9),
          stringerEndZ = ladderZ + (rungIndex % 2 ? -1.9 : 1.9),
          rungTopY = Math.min(20.2, ladderBaseY + 3.1);
        addSkylineGeometry(
          rectBeamBetweenPointsGeometry(
            [ladderX, ladderBaseY, stringerStartZ],
            [ladderX, rungTopY, stringerEndZ],
            0.6,
            0.07,
          ),
          midSteelColor,
        );
        addSkylineGeometry(
          cylinderBetweenPointsGeometry(
            [ladderX - 0.3, ladderBaseY + 1, stringerStartZ],
            [ladderX - 0.3, rungTopY + 1, stringerEndZ],
            0.03,
            4,
          ),
          paleSteelColor,
        );
        addSkylineGeometry(
          boxBetweenBoundsGeometry(
            ladderX - 0.35,
            rungTopY - 0.04,
            stringerEndZ - 0.5,
            ladderX + 0.35,
            rungTopY,
            stringerEndZ + 0.5,
          ),
          midSteelColor,
        );
        ladderBaseY = rungTopY;
      }
      for (let uprightOffsetZ of [-2.4, 2.4])
        addSkylineGeometry(
          boxBetweenBoundsGeometry(
            ladderX - 0.3,
            1.7,
            ladderZ + uprightOffsetZ - 0.05,
            ladderX - 0.2,
            20.2,
            ladderZ + uprightOffsetZ + 0.05,
          ),
          frameAccentColor,
        );
      addSkylineGeometry(
        orientedCylinderGeometry(1.25, 1.25, 0.5, 'z', centerX + 7.5 + 1, 3.3, centerZ + 9.5 + 0.9, 12),
        paleSteelColor,
      );
      addSkylineGeometry(
        orientedCylinderGeometry(0.5, 0.5, 0.6, 'z', centerX + 7.5 + 1, 3.3, centerZ + 9.5 + 0.9, 8),
        darkSteelColor,
      );
      for (let pipeOffsetZ of [-0.2, 0.2])
        addSkylineGeometry(
          cylinderBetweenPointsGeometry(
            [centerX + 7.5 + 0.45, 1.7, centerZ - 9.5 + pipeOffsetZ],
            [centerX + 7.5 + 0.45, 20.2, centerZ - 9.5 + pipeOffsetZ],
            0.022,
            4,
          ),
          midSteelColor,
        );
    }
    blinkingLamps.add(makeBeaconGeometry(centerX, 24.9, machineHouseZ, 0.3), redBeaconColor, 3.1, nextRandom(), 0.4);
    blinkingLamps.add(makeBeaconGeometry(centerX - 3.3, 20, centerZ - 4, 0.24), warmLampColor, 0);
    blinkingLamps.add(makeBeaconGeometry(centerX + 3.3, 20, centerZ + 4, 0.24), warmLampColor, 0);
  }
  let handrailBatch = { add: (railMaterial, geometry, weatherTint) => addSkylineGeometry(geometry, weatherTint) },
    alternateGantryPaintColor = scaledTintFromHex(6172444, 0.7);
  buildGantryFrame(-61, -52.06, gantryPaintColor, -3, 4.5);
  buildGantryFrame(-61, 41.1, alternateGantryPaintColor, 5, 9);
  buildGantryFrame(-103, -10.14, alternateGantryPaintColor, 2, 3);
  buildGantryFrame(-6, -62.6, gantryPaintColor, -6, 7);
  buildGantryFrame(-12, 60.1, gantryPaintColor, 4, 5);
  for (let [mastX, mastZ, mastHeight] of [
    [-67.5, -22, 32],
    [-67.5, 31, 32],
    [-122, 4, 34],
    [-12.6, -53, 30],
    [-12.6, 51, 30],
    [-140, -84, 34],
    [-96, 96, 34],
    [0.2, -100, 30],
    [-52, -70, 28],
    [-55, 72, 28],
    [-84, -45, 34],
    [-84, 24, 34],
    [-25, -84, 30],
    [-28, 90, 30],
    [-120, 60, 34],
    [10.5, 49, 26],
  ]) {
    addSkylineGeometry(
      orientedCylinderGeometry(0.14, 0.3, mastHeight, 'y', mastX, mastHeight / 2, mastZ, 6),
      midSteelColor,
    );
    addSkylineGeometry(
      orientedCylinderGeometry(1.5, 1.5, 0.18, 'y', mastX, mastHeight - 0.5, mastZ, 8),
      darkSteelColor,
    );
    for (let [lampOffsetX, lampOffsetZ] of [
      [-1.4, 0],
      [1.4, 0],
      [0, -1.4],
      [0, 1.4],
    ]) {
      addSkylineGeometry(
        boxBetweenBoundsGeometry(
          mastX + lampOffsetX - 0.25,
          mastHeight - 0.95,
          mastZ + lampOffsetZ - 0.25,
          mastX + lampOffsetX + 0.25,
          mastHeight - 0.6,
          mastZ + lampOffsetZ + 0.25,
        ),
        darkSteelColor,
      );
      blinkingLamps.add(
        makeBeaconGeometry(mastX + lampOffsetX, mastHeight - 1.05, mastZ + lampOffsetZ, 0.2),
        warmLampColor,
        0,
      );
    }
  }
  for (let [pylonX, pylonZ, pylonHeight] of [
    [-158, -30, 62],
    [-76, -128, 48],
    [-150, 104, 54],
  ]) {
    let legOffsets = [
      [-1.1, -0.638],
      [1.1, -0.638],
      [0, 1.265],
    ];
    for (let [legOffsetX, legOffsetZ] of legOffsets)
      addSkylineGeometry(
        cylinderBetweenPointsGeometry(
          [pylonX + legOffsetX, 0, pylonZ + legOffsetZ],
          [pylonX + legOffsetX * 0.3, pylonHeight, pylonZ + legOffsetZ * 0.3],
          0.07,
          4,
        ),
        [0.42, 0.14, 0.1],
      );
    for (let tierBaseY = 3, tierIndex = 0; tierBaseY < pylonHeight; tierBaseY += 6, tierIndex++)
      for (let sideIndex = 0; sideIndex < 3; sideIndex++) {
        let sideLegOffset = legOffsets[sideIndex],
          nextLegOffset = legOffsets[(sideIndex + 1) % 3],
          baseTaper = 1 - (0.7 * tierBaseY) / pylonHeight,
          topTaper = 1 - (0.7 * Math.min(pylonHeight, tierBaseY + 6)) / pylonHeight;
        addSkylineGeometry(
          cylinderBetweenPointsGeometry(
            [pylonX + sideLegOffset[0] * baseTaper, tierBaseY, pylonZ + sideLegOffset[1] * baseTaper],
            [
              pylonX + nextLegOffset[0] * topTaper,
              Math.min(pylonHeight, tierBaseY + 6),
              pylonZ + nextLegOffset[1] * topTaper,
            ],
            0.04,
            3,
          ),
          tierIndex % 2 ? lightGreyColor : [0.42, 0.14, 0.1],
        );
      }
    for (let guyAngle of [0.5, 2.6, 4.7])
      addSkylineGeometry(
        cylinderBetweenPointsGeometry(
          [pylonX, pylonHeight * 0.72, pylonZ],
          [pylonX + Math.cos(guyAngle) * pylonHeight * 0.5, 0, pylonZ + Math.sin(guyAngle) * pylonHeight * 0.5],
          0.025,
          3,
        ),
        darkSteelColor,
      );
    addSkylineGeometry(
      cylinderBetweenPointsGeometry([pylonX, pylonHeight, pylonZ], [pylonX, pylonHeight + 5, pylonZ], 0.04, 3),
      darkSteelColor,
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(
        pylonX - 0.9,
        pylonHeight * 0.8,
        pylonZ - 0.25,
        pylonX + 0.9,
        pylonHeight * 0.8 + 1.6,
        pylonZ + 0.25,
      ),
      lightGreyColor,
    );
    blinkingLamps.add(
      makeBeaconGeometry(pylonX, pylonHeight + 0.4, pylonZ, 0.35),
      redBeaconColor,
      2.4,
      nextRandom(),
      0.45,
    );
    blinkingLamps.add(makeBeaconGeometry(pylonX, pylonHeight * 0.55, pylonZ, 0.28), redBeaconColor, 0);
  }
  for (let [shedX, shedZ, shedLength] of [
    [-178, -70, 90],
    [-182, 40, 110],
    [-60, -150, 70],
    [-70, 150, 80],
  ]) {
    let longAxisSwapped = Math.abs(shedZ) > 120,
      addShedBox = (alongStart, baseY, acrossStart, alongEnd, topY, acrossEnd, boxColor) =>
        addSkylineGeometry(
          longAxisSwapped
            ? boxBetweenBoundsGeometry(
                shedX + alongStart,
                baseY,
                shedZ + acrossStart,
                shedX + alongEnd,
                topY,
                shedZ + acrossEnd,
              )
            : boxBetweenBoundsGeometry(
                shedX + acrossStart,
                baseY,
                shedZ + alongStart,
                shedX + acrossEnd,
                topY,
                shedZ + alongEnd,
              ),
          boxColor,
        );
    addShedBox(-shedLength / 2, 0, -16, shedLength / 2, 9.5, 16, [0.2, 0.22, 0.24]);
    addShedBox(-shedLength / 2, 9.5, -16.4, shedLength / 2, 9.9, 16.4, [0.12, 0.12, 0.13]);
    addShedBox(-shedLength / 2, 9.9, -10, shedLength / 2, 12.2, 10, [0.17, 0.18, 0.2]);
    addShedBox(-shedLength / 2 + 4, 12.2, -1.2, shedLength / 2 - 4, 13.3, 1.2, [0.13, 0.13, 0.14]);
    for (let pierPosition = -shedLength / 2 + 6; pierPosition < shedLength / 2 - 5; pierPosition += 12) {
      addShedBox(pierPosition - 0.25, 0, -16.2, pierPosition + 0.25, 9.5, 16.2, [0.13, 0.14, 0.15]);
      if ((pierPosition | 0) % 3 === 0) {
        addShedBox(pierPosition + 2, 0, -16.1, pierPosition + 8, 6.2, 16.1, [0.06, 0.06, 0.07]);
      }
    }
  }
  buildGantryCrane(gameCore, blinkingLamps, { into: geometryBatch, mat: whitePaintMaterial, dz: 66 });
  [
    [-132, 1.15, true, [0.14, 0.17, 0.21]],
    [-186, 1.25, false, [0.14, 0.17, 0.21]],
    [-252, 1.35, true, [0.26, 0.12, 0.06]],
    [-336, 1.4, false, [0.26, 0.12, 0.06]],
    [128, 1.2, false, [0.14, 0.17, 0.21]],
    [182, 1.3, true, [0.24, 0.25, 0.27]],
    [250, 1.4, false, [0.24, 0.25, 0.27]],
    [330, 1.45, true, [0.26, 0.12, 0.06]],
  ].forEach(([craneX, craneScale, jibUp, craneTint], craneIndex) => {
    let craneBeaconPosition = stampDistantGantryCrane(geometryBatch, whitePaintMaterial, 23.5, craneX, {
      s: craneScale,
      up: jibUp,
      tint: craneTint,
    });
    blinkingLamps.add(
      makeBeaconGeometry(craneBeaconPosition[0], craneBeaconPosition[1], craneBeaconPosition[2], 0.45 * craneScale),
      redBeaconColor,
      2.6 + (craneIndex % 3) * 0.35,
      craneIndex * 0.37,
      0.45,
    );
  });
  addSkylineGeometry(boxBetweenBoundsGeometry(-230, -1.6, -384, 30, -0.12, 425), [0.24, 0.24, 0.25]);
  function buildContainerShip(minX, maxX, minZ, maxZ, deckY, hullColor, superstructureFraction) {
    addSkylineGeometry(boxBetweenBoundsGeometry(minX, -1.6, minZ, maxX, deckY, maxZ), hullColor);
    addSkylineGeometry(boxBetweenBoundsGeometry(minX, -1.6, minZ, maxX, 0.8, maxZ + 0.2), [0.42, 0.14, 0.1]);
    let hullLength = maxZ - minZ,
      superstructureZ = minZ + hullLength * superstructureFraction;
    addSkylineGeometry(
      boxBetweenBoundsGeometry(minX + 2, deckY, superstructureZ - 7, maxX - 2, deckY + 17, superstructureZ + 7),
      [0.72, 0.73, 0.7],
    );
    addSkylineGeometry(
      boxBetweenBoundsGeometry(
        (minX + maxX) / 2 - 3,
        deckY + 17,
        superstructureZ - 5,
        (minX + maxX) / 2 + 3,
        deckY + 24,
        superstructureZ + 1,
      ),
      [0.2, 0.3, 0.45],
    );
    for (let stackStartZ = minZ + 12; stackStartZ < maxZ - 12; stackStartZ += 13.2) {
      if (Math.abs(stackStartZ + 6 - superstructureZ) < 14) continue;
      let stackHeight = 2.6 * (2 + Math.floor(nextRandom() * 4)),
        leftRowColor = containerTints[Math.floor(nextRandom() * containerTints.length)];
      addSkylineGeometry(
        boxBetweenBoundsGeometry(
          minX + 1,
          deckY,
          stackStartZ,
          (minX + maxX) / 2 - 0.2,
          deckY + stackHeight,
          stackStartZ + 12.2,
        ),
        leftRowColor,
      );
      let rightRowColor = containerTints[Math.floor(nextRandom() * containerTints.length)];
      addSkylineGeometry(
        boxBetweenBoundsGeometry(
          (minX + maxX) / 2 + 0.2,
          deckY,
          stackStartZ,
          maxX - 1,
          deckY + stackHeight - 2.6 * Math.floor(nextRandom() * 2),
          stackStartZ + 12.2,
        ),
        rightRowColor,
      );
    }
    blinkingLamps.add(makeBeaconGeometry((minX + maxX) / 2, deckY + 26, superstructureZ, 0.4), [5, 4.6, 3.8], 0);
  }
  buildContainerShip(34, 62, 140, 345, 11, [0.1, 0.13, 0.2], 0.78);
  buildContainerShip(34, 58, -360, -205, 10, [0.2, 0.08, 0.07], 0.2);
  buildContainerShip(470, 500, -190, -40, 9, [0.12, 0.14, 0.17], 0.8);
  buildContainerShip(600, 626, 160, 300, 9, [0.16, 0.12, 0.1], 0.2);
  for (let breakwaterBlockZ = 340; breakwaterBlockZ > -66; breakwaterBlockZ -= 12.5) {
    let breakwaterBlockX = 398 + Math.sin(breakwaterBlockZ * 0.013) * 14 + (nextRandom() - 0.5) * 3,
      breakwaterBlockGeometry = boxBetweenBoundsGeometry(
        -6 - nextRandom() * 2,
        -1.6,
        -7,
        6 + nextRandom() * 2,
        2.2 + nextRandom() * 1.2,
        7,
      );
    breakwaterBlockGeometry.rotateY((nextRandom() - 0.5) * 0.5);
    breakwaterBlockGeometry.translate(breakwaterBlockX, 0, breakwaterBlockZ);
    addSkylineGeometry(breakwaterBlockGeometry, [0.2, 0.21, 0.22]);
  }
  {
    addSkylineGeometry(orientedCylinderGeometry(5, 6, 3.6, 'y', 399, 0.2, -72, 10), [0.3, 0.3, 0.3]);
    addSkylineGeometry(orientedCylinderGeometry(1.7, 2.3, 6, 'y', 399, 5, -72, 10), [0.85, 0.85, 0.82]);
    addSkylineGeometry(orientedCylinderGeometry(1.5, 1.7, 4, 'y', 399, 10, -72, 10), [0.62, 0.14, 0.1]);
    addSkylineGeometry(orientedCylinderGeometry(1.3, 1.5, 4, 'y', 399, 14, -72, 10), [0.85, 0.85, 0.82]);
    addSkylineGeometry(orientedCylinderGeometry(2, 2, 0.3, 'y', 399, 16.1, -72, 10), [0.3, 0.3, 0.32]);
    addSkylineGeometry(orientedCylinderGeometry(0.2, 1.3, 1.2, 'y', 399, 18.9, -72, 8), [0.25, 0.25, 0.27]);
    for (let galleryPostIndex = 0; galleryPostIndex < 6; galleryPostIndex++) {
      let postAngle = (galleryPostIndex / 6) * 6.283;
      addSkylineGeometry(
        boxBetweenBoundsGeometry(
          399 + Math.cos(postAngle) * 1.1 - 0.06,
          16.2,
          -72 + Math.sin(postAngle) * 1.1 - 0.06,
          399 + Math.cos(postAngle) * 1.1 + 0.06,
          18.3,
          -72 + Math.sin(postAngle) * 1.1 + 0.06,
        ),
        [0.25, 0.25, 0.27],
      );
    }
    blinkingLamps.add(makeBeaconGeometry(399, 17.25, -72, 0.85), [16, 15, 11], 6, 0, 0.09);
  }
  let farShoreCenterX = 300;
  addSkylineGeometry(
    boxBetweenBoundsGeometry(farShoreCenterX - 330, -1.6, -520, farShoreCenterX + 330, 2.2, -430),
    [0.16, 0.17, 0.18],
  );
  for (let [tankOffsetX, tankZ, tankRadius, tankHeight] of [
    [-150, -452, 17, 15],
    [-112, -458, 17, 15],
    [-76, -450, 13, 18],
    [20, -455, 20, 14],
    [64, -462, 20, 14],
    [104, -452, 14, 19],
    [136, -462, 14, 19],
    [210, -456, 22, 12],
  ]) {
    addSkylineGeometry(
      orientedCylinderGeometry(
        tankRadius,
        tankRadius,
        tankHeight,
        'y',
        farShoreCenterX + tankOffsetX,
        2.2 + tankHeight / 2,
        tankZ,
        14,
      ),
      [0.62, 0.63, 0.62],
    );
    addSkylineGeometry(
      orientedCylinderGeometry(
        tankRadius * 0.2,
        tankRadius,
        tankHeight * 0.12,
        'y',
        farShoreCenterX + tankOffsetX,
        2.2 + tankHeight * 1.06,
        tankZ,
        14,
      ),
      [0.52, 0.53, 0.53],
    );
  }
  for (let [chimneyOffsetX, chimneyZ, chimneyHeight, chimneyRadius] of [
    [-32, -470, 96, 3.2],
    [168, -475, 70, 2.6],
  ]) {
    addSkylineGeometry(
      orientedCylinderGeometry(
        chimneyRadius * 0.62,
        chimneyRadius,
        chimneyHeight,
        'y',
        farShoreCenterX + chimneyOffsetX,
        2.2 + chimneyHeight / 2,
        chimneyZ,
        10,
      ),
      [0.5, 0.5, 0.5],
    );
    for (let bandHeightFraction of [0.82, 0.94])
      addSkylineGeometry(
        orientedCylinderGeometry(
          chimneyRadius * 0.66,
          chimneyRadius * 0.7,
          chimneyHeight * 0.05,
          'y',
          farShoreCenterX + chimneyOffsetX,
          2.2 + chimneyHeight * bandHeightFraction,
          chimneyZ,
          10,
        ),
        [0.6, 0.15, 0.1],
      );
    blinkingLamps.add(
      makeBeaconGeometry(farShoreCenterX + chimneyOffsetX, 3.2 + chimneyHeight, chimneyZ, 0.9),
      redBeaconColor,
      2.2,
      nextRandom(),
      0.5,
    );
    blinkingLamps.add(
      makeBeaconGeometry(farShoreCenterX + chimneyOffsetX + chimneyRadius, 2.2 + chimneyHeight * 0.55, chimneyZ, 0.7),
      redBeaconColor,
      2.2,
      nextRandom(),
      0.5,
    );
  }
  for (let [buildingOffsetX, buildingZ, buildingWidth, buildingHeight, buildingDepth] of [
    [-230, -455, 70, 16, 30],
    [-10, -445, 30, 22, 18],
    [0, -452, 8, 44, 8],
    [-18, -450, 5, 36, 5],
    [270, -450, 60, 12, 30],
    [150, -448, 26, 28, 14],
  ])
    addSkylineGeometry(
      boxBetweenBoundsGeometry(
        farShoreCenterX + buildingOffsetX - buildingWidth / 2,
        2.2,
        buildingZ - buildingDepth / 2,
        farShoreCenterX + buildingOffsetX + buildingWidth / 2,
        2.2 + buildingHeight,
        buildingZ + buildingDepth / 2,
      ),
      [0.34, 0.36, 0.38],
    );
  for (let shoreLightIndex = 0; shoreLightIndex < 26; shoreLightIndex++)
    blinkingLamps.add(
      makeBeaconGeometry(
        farShoreCenterX - 300 + nextRandom() * 600,
        6 + nextRandom() * 26,
        -436 + nextRandom() * 6,
        0.55,
      ),
      nextRandom() > 0.3 ? warmLampColor : [3, 3.4, 3.8],
      0,
    );
  let skylineGroup = geometryBatch.build({ cast: false, recv: false });
  return ((skylineGroup.name = 'skyline'), { root: skylineGroup, tris: geometryBatch.tris });
}
function buildGulls(gameCore, timeUniform, gullCount = 12) {
  let nextRandom = seededRandomGenerator(5521),
    gullPositions = [],
    orbitData = [],
    flightParameters = [];
  for (let gullIndex = 0; gullIndex < gullCount; gullIndex++) {
    let orbitCenter =
        gullIndex % 3 === 0
          ? [54 + nextRandom() * 30, 9 + nextRandom() * 14, -4 + nextRandom() * 56]
          : [16 + nextRandom() * 26, 33 + nextRandom() * 12, -14 + nextRandom() * 28],
      orbitRadius = 9 + nextRandom() * 16,
      orbitSpeed = (0.16 + nextRandom() * 0.16) * (nextRandom() > 0.5 ? 1 : -1),
      startAngle = nextRandom() * 6.283,
      flapFrequency = 5 + nextRandom() * 3,
      gullVertices = [
        [0.15, 0, 0, 0],
        [-0.13, 0, 0, 0],
        [-0.24, 0, 0.8, 1],
        [0.15, 0, 0, 0],
        [-0.24, 0, -0.8, 1],
        [-0.13, 0, 0, 0],
      ];
    for (let gullVertex of gullVertices) {
      gullPositions.push(gullVertex[0], gullVertex[1] - 60, gullVertex[2]);
      orbitData.push(orbitCenter[0], orbitCenter[1], orbitCenter[2], orbitRadius);
      flightParameters.push(orbitSpeed, startAngle, flapFrequency, gullVertex[3]);
    }
  }
  let gullGeometry = new THREE.BufferGeometry();
  gullGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gullPositions, 3));
  gullGeometry.setAttribute('aOrbit', new THREE.Float32BufferAttribute(orbitData, 4));
  gullGeometry.setAttribute('aPar', new THREE.Float32BufferAttribute(flightParameters, 4));
  let gullMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.2, 0.21, 0.23),
    side: THREE.DoubleSide,
    fog: false,
  });
  gullMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader =
      `attribute vec4 aOrbit;
attribute vec4 aPar;
uniform float uTime;
` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      float ga = aPar.y + uTime * aPar.x;
      float gdir = sign(aPar.x);
      vec3 gfw = vec3(-sin(ga), 0.0, cos(ga)) * gdir;
      vec3 grt = vec3(gfw.z, 0.0, -gfw.x);
      vec3 gl = position + vec3(0.0, 60.0, 0.0);
      float glide = smoothstep(-0.2, 0.5, sin(uTime * 0.31 + aPar.y * 3.0));
      float gflap = sin(uTime * aPar.z + aPar.y * 7.0) * mix(0.12, 0.55, glide) + 0.18;
      gl.y += aPar.w * gflap * abs(gl.z);
      gl.z *= mix(1.0, 0.86, aPar.w * abs(gflap));
      vec3 gc = aOrbit.xyz + vec3(cos(ga), 0.0, sin(ga)) * aOrbit.w + vec3(0.0, sin(ga * 0.7 + aPar.y) * 2.2 + sin(uTime * 0.23 + aPar.y) * 1.5, 0.0);
      vec3 transformed = gc + gfw * gl.x + grt * gl.z + vec3(0.0, gl.y - 0.3 * gdir * gl.z, 0.0);`,
      );
  };
  gullMaterial.customProgramCacheKey = () => 'saltline-gulls';
  let gullMesh = new THREE.Mesh(gullGeometry, gullMaterial);
  return (
    (gullMesh.frustumCulled = false),
    (gullMesh.castShadow = false),
    (gullMesh.receiveShadow = false),
    (gullMesh.name = 'gulls'),
    gullMesh
  );
}
var backdropShowcaseOptions = ['crane', 'ship', 'boat', 'sky'];
function assembleBackdrop(gameCore, { only: onlyGroup = null, showcase: isShowcase = false } = {}) {
  let shouldBuildGroup = (groupKey) => !onlyGroup || onlyGroup === groupKey,
    backdropGroup = new THREE.Group();
  backdropGroup.name = 'backdrop';
  let blinkingLamps = createBlinkingLampMaterial(),
    boatBasePosition = new THREE.Vector3(31.5, -1.6, 21);
  if (isShowcase) {
    boatBasePosition.set(24, 0.34, 15);
  }
  let harbourBoat = null,
    gantryCrane = null,
    cargoShip = null,
    harbourSkyline = null,
    gullFlock = null;
  if (
    (shouldBuildGroup('boat') &&
      ((harbourBoat = buildHarbourBoat(gameCore, blinkingLamps)),
      harbourBoat.root.position.copy(boatBasePosition),
      (harbourBoat.root.rotation.y = -Math.PI / 2),
      backdropGroup.add(harbourBoat.root)),
    harbourBoat && !isShowcase)
  ) {
    let ropeBatch = new GeometryBatch(),
      ropeMaterial = gameCore.mats.get('rope');
    ropeBatch.add(
      ropeMaterial,
      cylindersAlongPolylineGeometry(
        sagPointsBetween(backdropVector3(3.2, 0.95, 0.05), backdropVector3(4.6, 2.12, 2.3), 0.22, 7),
        0.016,
        5,
      ),
    );
    ropeBatch.add(
      ropeMaterial,
      cylindersAlongPolylineGeometry(
        sagPointsBetween(backdropVector3(-3.25, 0.82, 0.95), backdropVector3(-4.6, 2.12, 2.3), 0.2, 7),
        0.016,
        5,
      ),
    );
    harbourBoat.root.add(ropeBatch.build({ cast: false, recv: false }));
  }
  if (shouldBuildGroup('crane')) {
    gantryCrane = buildGantryCrane(gameCore, blinkingLamps);
    backdropGroup.add(gantryCrane.root);
  }
  if (shouldBuildGroup('ship')) {
    cargoShip = buildMooredCargoShip(gameCore, blinkingLamps);
    backdropGroup.add(cargoShip.root);
  }
  if (shouldBuildGroup('sky')) {
    harbourSkyline = buildHarbourSkyline(gameCore, blinkingLamps);
    backdropGroup.add(harbourSkyline.root);
  }
  if (shouldBuildGroup('sky') || shouldBuildGroup('crane')) {
    gullFlock = buildGulls(gameCore, blinkingLamps.uTime, 12);
    backdropGroup.add(gullFlock);
  }
  let lampMesh = blinkingLamps.build();
  if (lampMesh) {
    lampMesh.name = 'backdrop-lamps';
    lampMesh.frustumCulled = false;
    backdropGroup.add(lampMesh);
  }
  gameCore.scene.add(backdropGroup);
  let physicsColliders = [],
    addColliderBox = (bounds, surfaceName) => {
      if (gameCore.physics && gameCore.physics.addBox) {
        physicsColliders.push(
          gameCore.physics.addBox(bounds.min, bounds.max, {
            surface: surfaceName,
            tag: 'backdrop',
            noNav: !!bounds.noNav,
          }),
        );
      }
    };
  if (gantryCrane) for (let colliderBounds of gantryCrane.colliders) addColliderBox(colliderBounds, 'metal');
  if (cargoShip) for (let colliderBounds of cargoShip.colliders) addColliderBox(colliderBounds, 'metal');
  if (harbourBoat && !isShowcase) {
    addColliderBox({ min: [30.25, -1.7, 17.4], max: [32.8, -0.7, 24.6] }, 'rubber');
  }
  let triangleCount = 0,
    drawCallCount = 0;
  backdropGroup.traverse((sceneNode) => {
    if (sceneNode.isMesh) {
      drawCallCount++;
      let nodeGeometry = sceneNode.geometry;
      triangleCount += (nodeGeometry.index ? nodeGeometry.index.count : nodeGeometry.attributes.position.count) / 3;
    }
  });
  let elapsedTime = 0;
  function updateBackdrop(deltaTime) {
    if (((elapsedTime += deltaTime), (blinkingLamps.uTime.value = elapsedTime), gantryCrane)) {
      let spreaderBeam = gantryCrane.spreader;
      spreaderBeam.rotation.x = 0.012 * Math.sin(elapsedTime * 0.52) + 0.004 * Math.sin(elapsedTime * 1.31 + 1);
      spreaderBeam.rotation.z = 0.009 * Math.sin(elapsedTime * 0.41 + 1.1);
    }
    if (cargoShip) {
      cargoShip.radar.rotation.y = elapsedTime * 1.9;
    }
    if (harbourBoat) {
      harbourBoat.root.position.y =
        boatBasePosition.y +
        (isShowcase ? 0 : 0.05 * Math.sin(elapsedTime * 1.15) + 0.025 * Math.sin(elapsedTime * 2.3 + 1.3));
      harbourBoat.hullGrp.rotation.x = 0.05 * Math.sin(elapsedTime * 0.9 + 0.4) + 0.016 * Math.sin(elapsedTime * 2.1);
      harbourBoat.hullGrp.rotation.z = 0.02 * Math.sin(elapsedTime * 1.3 + 2);
    }
  }
  return (
    updateBackdrop(0),
    {
      update: updateBackdrop,
      root: backdropGroup,
      boat: harbourBoat ? harbourBoat.root : new THREE.Object3D(),
      crane: gantryCrane ? gantryCrane.root : null,
      ship: cargoShip ? cargoShip.root : null,
      skyline: harbourSkyline ? harbourSkyline.root : null,
      gulls: gullFlock,
      lamps: lampMesh,
      colliders: physicsColliders,
      spreader: gantryCrane ? gantryCrane.spreader : null,
      boatBase: boatBasePosition,
      extractionPoint: new THREE.Vector3(30, 0, 20),
      shipName: 'KITTIWAKE',
      craneId: 'SALTLINE 04',
      stats: { tris: Math.round(triangleCount), drawCalls: drawCallCount },
    }
  );
}
export async function createBackdrop(gameCore) {
  return assembleBackdrop(gameCore, {});
}
export function showcaseBackdrop(gameCore) {
  // Developer-only URL setting: bshow names the one backdrop group (crane, ship, boat, sky) the showcase assembles.
  let showcaseGroup =
      gameCore.params && backdropShowcaseOptions.includes(gameCore.params.bshow) ? gameCore.params.bshow : null,
    backdrop = assembleBackdrop(gameCore, { only: showcaseGroup, showcase: true });
  console.log('[backdrop] ' + JSON.stringify(backdrop.stats));
  let showcaseViews = {
    crane: { cam: [0, 1.7, 27], target: [33, 13, 0] },
    ship: { cam: [24, 1.7, -2], target: [38, 9, -24] },
    boat: { cam: [19.5, 1.7, 11.5], target: [24, 0.9, 15] },
    sky: { cam: [-32, 1.7, 6], target: [30, 9, 0] },
  };
  return {
    ...(showcaseViews[showcaseGroup] || showcaseViews.crane),
    update: (deltaTime) => backdrop.update(deltaTime),
  };
}

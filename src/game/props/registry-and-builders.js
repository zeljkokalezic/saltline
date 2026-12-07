// prop registry, prop geometry helpers, PropBuilder and shipping containers
import * as THREE from 'three';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import {
  applyVertexColors,
  boxGeometry,
  createMesh,
  cylinderGeometry,
  mergeGeometriesList,
  tubeGeometry,
} from '../core/game-core.js';
import { registerProp } from './quayside-props.js';

export var propsExports = {};
defineExportGetters(propsExports, {
  PROP_SIZES: () => propSizes,
  create: () => createPropFactory,
  register: () => registerProp,
  showcase: () => showcaseProps,
});
export var propSizes = {
    container20: [6.06, 2.59, 2.44, 'paint_red', 'metal'],
    container40: [12.19, 2.59, 2.44, 'paint_blue', 'metal'],
    container40hc: [12.19, 2.9, 2.44, 'paint_green', 'metal'],
    jersey_barrier: [3, 0.81, 0.6, 'concrete', 'concrete'],
    light_mast: [0.5, 14, 0.5, 'steel_galv', 'metal'],
    fence_panel: [3, 2.4, 0.08, 'chainlink', 'metal'],
    guard_booth: [2.6, 2.7, 2.2, 'paint_white', 'metal'],
    gate_arm: [5, 1.1, 0.3, 'hazard_stripes', 'metal'],
    bollard_mooring: [0.7, 0.6, 0.7, 'steel_dark', 'metal'],
    bollard_post: [0.17, 1, 0.17, 'paint_yellow', 'metal'],
    relay_node: [1.2, 2.4, 0.8, 'paint_grey', 'metal'],
    shelf_rack: [2.7, 4.2, 1.1, 'paint_orange', 'metal'],
    stairs_metal: [3, 2.6, 1, 'diamond_plate', 'metal'],
    catwalk: [3, 1.1, 1.2, 'diamond_plate', 'metal'],
    reefer_unit: [0.5, 2.3, 2.3, 'paint_white', 'metal'],
    barrel: [0.6, 0.9, 0.6, 'paint_blue', 'metal'],
    pallet: [1.2, 0.144, 1, 'wood_pallet', 'wood'],
    pallet_stack: [1.2, 1.15, 1, 'wood_pallet', 'wood'],
    crate_wood: [1.1, 1, 0.9, 'wood_pallet', 'wood'],
    crate_stack: [1.2, 1.9, 1, 'wood_pallet', 'wood'],
    ibc_tote: [1.2, 1.16, 1, 'plastic_grey', 'metal'],
    forklift: [3.4, 2.2, 1.25, 'paint_yellow', 'metal'],
    cable_reel: [1.3, 1.3, 0.8, 'wood_dark', 'wood'],
    tire_stack: [0.8, 1, 0.8, 'tire', 'rubber'],
    dumpster: [1.9, 1.35, 1.1, 'paint_green', 'metal'],
    generator: [2.2, 1.4, 1, 'paint_yellow', 'metal'],
    jerry_can: [0.35, 0.47, 0.17, 'paint_green', 'metal'],
    traffic_cone: [0.36, 0.7, 0.36, 'plastic_red', 'rubber'],
    gas_cylinders: [0.9, 1.6, 0.5, 'steel_dark', 'metal'],
    tarp_cargo: [2.4, 1.5, 1.4, 'tarp', 'dirt'],
    sandbags: [2, 0.9, 0.6, 'tarp', 'dirt'],
    toolbox_cart: [0.9, 0.95, 0.5, 'plastic_red', 'metal'],
    floodlight_stand: [1, 2.2, 1, 'paint_yellow', 'metal'],
    cardboard_boxes: [1, 0.8, 0.8, 'cardboard', 'wood'],
    pipe_stack: [6, 0.9, 1.2, 'steel_rust', 'metal'],
    sign_post: [0.6, 2.4, 0.08, 'paint_white', 'metal'],
  },
  propBuilders = {};
export function createPropFactory(game) {
  return {
    names: () => Object.keys(propSizes),
    has: (propId) => !!propSizes[propId],
    build(propId, options = {}) {
      if (propBuilders[propId])
        try {
          let prop = propBuilders[propId](game, options);
          if (prop) return ((prop.userData.prop = propId), prop);
        } catch (error) {
          console.error(`[props] builder "${propId}" threw`, error);
        }
      let size = propSizes[propId] || [1, 1, 1, 'concrete', 'concrete'];
      propSizes[propId] || console.warn(`[props] unknown prop "${propId}"`);
      let group = new THREE.Group();
      return (
        group.add(createMesh(boxGeometry(size[0], size[1], size[2], 'bottom'), game.mats.get(size[3]))),
        (group.userData.colliders = [
          { min: [-size[0] / 2, 0, -size[2] / 2], max: [size[0] / 2, size[1], size[2] / 2], surface: size[4] },
        ]),
        (group.userData.size = [size[0], size[1], size[2]]),
        (group.userData.prop = propId),
        group
      );
    },
  };
}
function showcaseProps(game) {
  // Developer-only URL setting: names lists the props the prop showcase assembles (comma-separated).
  let propNames = game.params.names ? game.params.names.split(',') : Object.keys(propSizes),
    penX = 0,
    penZ = 0,
    rowDepth = 0,
    farthestX = 0;
  for (let propId of propNames) {
    let prop = game.props.build(propId, { seed: 7, doors: propId.startsWith('container') ? 0.6 : 0 }),
      size = prop.userData.size || propSizes[propId] || [1, 1, 1];
    if (penX + size[0] > 26) {
      penX = 0;
      penZ += rowDepth + 1.5;
      rowDepth = 0;
    }
    prop.position.set(penX + size[0] / 2, 0, penZ);
    game.scene.add(prop);
    penX += size[0] + 1;
    rowDepth = Math.max(rowDepth, size[2]);
    farthestX = Math.max(farthestX, penX);
  }
  let centerX = Math.min(farthestX, 26) / 2;
  return { cam: [centerX - 4, 2.2, penZ + rowDepth + 6], target: [centerX, 1, penZ / 2] };
}
export function seededRandom(seed) {
  let state = ((seed | 0) * 2654435761) | 0;
  return () => {
    state = (state + 1831565813) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    return (
      (mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed),
      ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
    );
  };
}
function hash2D(x, y) {
  let hashed = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return hashed - Math.floor(hashed);
}
export function noise2D(x, y) {
  let cellX = Math.floor(x),
    cellY = Math.floor(y),
    fracX = x - cellX,
    fracY = y - cellY,
    smoothX = fracX * fracX * (3 - 2 * fracX),
    smoothY = fracY * fracY * (3 - 2 * fracY),
    cornerHash00 = hash2D(cellX, cellY),
    cornerHash10 = hash2D(cellX + 1, cellY),
    cornerHash01 = hash2D(cellX, cellY + 1),
    cornerHash11 = hash2D(cellX + 1, cellY + 1);
  return (
    cornerHash00 +
    (cornerHash10 - cornerHash00) * smoothX +
    (cornerHash01 - cornerHash00) * smoothY +
    (cornerHash00 - cornerHash10 - cornerHash01 + cornerHash11) * smoothX * smoothY
  );
}
export var clampUnit = (value) => Math.max(0, Math.min(1, value)),
  smootherstep = (edgeStart, edgeEnd, value) => {
    let normalized = clampUnit((value - edgeStart) / (edgeEnd - edgeStart));
    return normalized * normalized * (3 - 2 * normalized);
  },
  lerpVec3 = (fromPoint, toPoint, amount) => [
    fromPoint[0] + (toPoint[0] - fromPoint[0]) * amount,
    fromPoint[1] + (toPoint[1] - fromPoint[1]) * amount,
    fromPoint[2] + (toPoint[2] - fromPoint[2]) * amount,
  ];
function buildRoundedBox(width, height, depth, cornerRadius = 0.01, anchor = 'center') {
  cornerRadius = Math.max(5e-4, Math.min(cornerRadius, width / 2 - 1e-4, height / 2 - 1e-4, depth / 2 - 1e-4));
  let halfWidth = width / 2,
    halfHeight = height / 2,
    halfDepth = depth / 2,
    positions = new Float32Array(72),
    normals = new Float32Array(72),
    uvs = new Float32Array(48),
    cornerVertexIndex = (signX, signY, signZ, axis) =>
      ((signX > 0 ? 1 : 0) + (signY > 0 ? 2 : 0) + (signZ > 0 ? 4 : 0)) * 3 + axis;
  for (let signX of [-1, 1])
    for (let signY of [-1, 1])
      for (let signZ of [-1, 1]) {
        let cornerPositions = [
            [signX * halfWidth, signY * (halfHeight - cornerRadius), signZ * (halfDepth - cornerRadius)],
            [signX * (halfWidth - cornerRadius), signY * halfHeight, signZ * (halfDepth - cornerRadius)],
            [signX * (halfWidth - cornerRadius), signY * (halfHeight - cornerRadius), signZ * halfDepth],
          ],
          cornerNormals = [
            [signX, 0, 0],
            [0, signY, 0],
            [0, 0, signZ],
          ];
        for (let vertexIndex = 0; vertexIndex < 3; vertexIndex++) {
          let vertexStart = cornerVertexIndex(signX, signY, signZ, vertexIndex);
          positions.set(cornerPositions[vertexIndex], vertexStart * 3);
          normals.set(cornerNormals[vertexIndex], vertexStart * 3);
          if (vertexIndex === 0) {
            uvs[vertexStart * 2] = cornerPositions[vertexIndex][2];
            uvs[vertexStart * 2 + 1] = cornerPositions[vertexIndex][1];
          } else if (vertexIndex === 1) {
            uvs[vertexStart * 2] = cornerPositions[vertexIndex][0];
            uvs[vertexStart * 2 + 1] = cornerPositions[vertexIndex][2];
          } else {
            uvs[vertexStart * 2] = cornerPositions[vertexIndex][0];
            uvs[vertexStart * 2 + 1] = cornerPositions[vertexIndex][1];
          }
        }
      }
  let indices = [],
    pushTriangle = (indexA, indexB, indexC) => {
      let pointAx = positions[indexA * 3],
        pointAy = positions[indexA * 3 + 1],
        pointAz = positions[indexA * 3 + 2],
        pointBx = positions[indexB * 3] - pointAx,
        pointBy = positions[indexB * 3 + 1] - pointAy,
        pointBz = positions[indexB * 3 + 2] - pointAz,
        pointCx = positions[indexC * 3] - pointAx,
        pointCy = positions[indexC * 3 + 1] - pointAy,
        pointCz = positions[indexC * 3 + 2] - pointAz,
        normalX = pointBy * pointCz - pointBz * pointCy,
        normalY = pointBz * pointCx - pointBx * pointCz,
        normalZ = pointBx * pointCy - pointBy * pointCx,
        centroidX = pointAx + (pointBx + pointCx) / 3,
        centroidY = pointAy + (pointBy + pointCy) / 3,
        centroidZ = pointAz + (pointBz + pointCz) / 3;
      if (normalX * centroidX + normalY * centroidY + normalZ * centroidZ >= 0) {
        indices.push(indexA, indexB, indexC);
      } else {
        indices.push(indexA, indexC, indexB);
      }
    },
    pushQuad = (indexA, indexB, indexC, indexD) => {
      pushTriangle(indexA, indexB, indexC);
      pushTriangle(indexA, indexC, indexD);
    },
    faceCorners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
  for (let signX of [-1, 1]) {
    pushQuad(...faceCorners.map(([cornerSignA, cornerSignB]) => cornerVertexIndex(signX, cornerSignA, cornerSignB, 0)));
    pushQuad(...faceCorners.map(([cornerSignA, cornerSignB]) => cornerVertexIndex(cornerSignA, signX, cornerSignB, 1)));
    pushQuad(...faceCorners.map(([cornerSignA, cornerSignB]) => cornerVertexIndex(cornerSignA, cornerSignB, signX, 2)));
  }
  for (let signX of [-1, 1])
    for (let signY of [-1, 1]) {
      pushQuad(
        cornerVertexIndex(-1, signX, signY, 1),
        cornerVertexIndex(1, signX, signY, 1),
        cornerVertexIndex(1, signX, signY, 2),
        cornerVertexIndex(-1, signX, signY, 2),
      );
      pushQuad(
        cornerVertexIndex(signX, -1, signY, 0),
        cornerVertexIndex(signX, 1, signY, 0),
        cornerVertexIndex(signX, 1, signY, 2),
        cornerVertexIndex(signX, -1, signY, 2),
      );
      pushQuad(
        cornerVertexIndex(signX, signY, -1, 0),
        cornerVertexIndex(signX, signY, 1, 0),
        cornerVertexIndex(signX, signY, 1, 1),
        cornerVertexIndex(signX, signY, -1, 1),
      );
    }
  for (let signX of [-1, 1])
    for (let signY of [-1, 1])
      for (let signZ of [-1, 1])
        pushTriangle(
          cornerVertexIndex(signX, signY, signZ, 0),
          cornerVertexIndex(signX, signY, signZ, 1),
          cornerVertexIndex(signX, signY, signZ, 2),
        );
  let geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3)),
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)),
    geometry.setIndex(indices),
    anchor === 'bottom' && geometry.translate(0, height / 2, 0),
    geometry
  );
}
function flipTriangleWinding(positions, uvs, startOffset, endOffset, center, flipIfNegative) {
  let signedVolume = 0;
  for (let triangleIndex = startOffset; triangleIndex < endOffset; triangleIndex += 9) {
    let edgeAx = positions[triangleIndex + 3] - positions[triangleIndex],
      edgeAy = positions[triangleIndex + 4] - positions[triangleIndex + 1],
      edgeAz = positions[triangleIndex + 5] - positions[triangleIndex + 2],
      edgeBx = positions[triangleIndex + 6] - positions[triangleIndex],
      edgeBy = positions[triangleIndex + 7] - positions[triangleIndex + 1],
      edgeBz = positions[triangleIndex + 8] - positions[triangleIndex + 2],
      crossX = edgeAy * edgeBz - edgeAz * edgeBy,
      crossY = edgeAz * edgeBx - edgeAx * edgeBz,
      crossZ = edgeAx * edgeBy - edgeAy * edgeBx;
    signedVolume +=
      crossX *
        ((positions[triangleIndex] + positions[triangleIndex + 3] + positions[triangleIndex + 6]) / 3 - center[0]) +
      crossY *
        ((positions[triangleIndex + 1] + positions[triangleIndex + 4] + positions[triangleIndex + 7]) / 3 - center[1]) +
      crossZ *
        ((positions[triangleIndex + 2] + positions[triangleIndex + 5] + positions[triangleIndex + 8]) / 3 - center[2]);
  }
  if (signedVolume < 0 != !!flipIfNegative)
    for (let triangleIndex = startOffset; triangleIndex < endOffset; triangleIndex += 9) {
      for (let componentIndex = 0; componentIndex < 3; componentIndex++) {
        let tempValue = positions[triangleIndex + 3 + componentIndex];
        positions[triangleIndex + 3 + componentIndex] = positions[triangleIndex + 6 + componentIndex];
        positions[triangleIndex + 6 + componentIndex] = tempValue;
      }
      let uvOffset = (triangleIndex / 3) * 2;
      for (let componentIndex = 0; componentIndex < 2; componentIndex++) {
        let tempValue = uvs[uvOffset + 2 + componentIndex];
        uvs[uvOffset + 2 + componentIndex] = uvs[uvOffset + 4 + componentIndex];
        uvs[uvOffset + 4 + componentIndex] = tempValue;
      }
    }
}
export function buildCorrugatedPanel(
  outline,
  levels,
  mapPoint,
  { closed: closed = false, center: center = null, inward: inward = false, caps: caps = false } = {},
) {
  let positions = [],
    uvs = [],
    pointCount = outline.length,
    segmentCount = closed ? pointCount : pointCount - 1,
    perimeterDistances = [0];
  for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex++) {
    let point = outline[segmentIndex],
      nextPoint = outline[(segmentIndex + 1) % pointCount];
    perimeterDistances.push(
      perimeterDistances[segmentIndex] + Math.hypot(nextPoint[0] - point[0], nextPoint[1] - point[1]),
    );
  }
  for (let levelIndex = 0; levelIndex < levels.length - 1; levelIndex++) {
    let levelStart = levels[levelIndex],
      levelEnd = levels[levelIndex + 1];
    for (let pointIndex = 0; pointIndex < segmentCount; pointIndex++) {
      let fromPoint = outline[pointIndex],
        toPoint = outline[(pointIndex + 1) % pointCount],
        quadPoint1 = mapPoint(fromPoint[0], fromPoint[1], levelStart, levelIndex),
        quadPoint2 = mapPoint(toPoint[0], toPoint[1], levelStart, levelIndex),
        quadPoint3 = mapPoint(toPoint[0], toPoint[1], levelEnd, levelIndex + 1),
        quadPoint4 = mapPoint(fromPoint[0], fromPoint[1], levelEnd, levelIndex + 1);
      positions.push(...quadPoint1, ...quadPoint2, ...quadPoint3, ...quadPoint1, ...quadPoint3, ...quadPoint4);
      uvs.push(
        perimeterDistances[pointIndex],
        levelStart,
        perimeterDistances[pointIndex + 1],
        levelStart,
        perimeterDistances[pointIndex + 1],
        levelEnd,
        perimeterDistances[pointIndex],
        levelStart,
        perimeterDistances[pointIndex + 1],
        levelEnd,
        perimeterDistances[pointIndex],
        levelEnd,
      );
    }
  }
  let positionCount = positions.length,
    cachedCenter = null,
    getCenter = () => {
      if (center) return center;
      if (!cachedCenter) {
        cachedCenter = [0, 0, 0];
        for (let coordinateIndex = 0; coordinateIndex < positionCount; coordinateIndex += 3) {
          cachedCenter[0] += positions[coordinateIndex];
          cachedCenter[1] += positions[coordinateIndex + 1];
          cachedCenter[2] += positions[coordinateIndex + 2];
        }
        let normalizeFactor = 3 / positionCount;
        cachedCenter[0] *= normalizeFactor;
        cachedCenter[1] *= normalizeFactor;
        cachedCenter[2] *= normalizeFactor;
      }
      return cachedCenter;
    };
  if ((flipTriangleWinding(positions, uvs, 0, positionCount, getCenter(), inward), caps && closed)) {
    let sumX = 0,
      sumY = 0;
    for (let point of outline) {
      sumX += point[0];
      sumY += point[1];
    }
    sumX /= pointCount;
    sumY /= pointCount;
    for (let levelIndex of [0, levels.length - 1]) {
      let capStart = positions.length,
        level = levels[levelIndex],
        centerPoint = mapPoint(sumX, sumY, level, levelIndex);
      for (let pointIndex = 0; pointIndex < pointCount; pointIndex++) {
        let fromPoint = outline[pointIndex],
          toPoint = outline[(pointIndex + 1) % pointCount];
        positions.push(
          ...centerPoint,
          ...mapPoint(fromPoint[0], fromPoint[1], level, levelIndex),
          ...mapPoint(toPoint[0], toPoint[1], level, levelIndex),
        );
        uvs.push(sumX, sumY, fromPoint[0], fromPoint[1], toPoint[0], toPoint[1]);
      }
      flipTriangleWinding(positions, uvs, capStart, positions.length, getCenter(), inward);
    }
  }
  let geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3)),
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2)),
    geometry.computeVertexNormals(),
    geometry
  );
}
function corrugationDepthAt(position, period, depth, flatLength, rampLength) {
  let phasePosition = position % period;
  if (phasePosition < 0) {
    phasePosition += period;
  }
  let fullDepthLength = period - flatLength - 2 * rampLength;
  return phasePosition <= flatLength
    ? 0
    : phasePosition < flatLength + rampLength
      ? (-depth * (phasePosition - flatLength)) / rampLength
      : phasePosition <= flatLength + rampLength + fullDepthLength
        ? -depth
        : -depth * (1 - (phasePosition - flatLength - rampLength - fullDepthLength) / rampLength);
}
function corrugationStations(rangeStart, rangeEnd, period, depth, flatLength, rampLength, phaseOrigin = rangeStart) {
  let fullDepthLength = period - flatLength - 2 * rampLength,
    stationOffsets = [0, flatLength, flatLength + rampLength, flatLength + rampLength + fullDepthLength],
    positions = [rangeStart],
    startPeriodIndex = Math.floor((rangeStart - phaseOrigin) / period) - 1,
    endPeriodIndex = Math.ceil((rangeEnd - phaseOrigin) / period) + 1;
  for (let periodIndex = startPeriodIndex; periodIndex <= endPeriodIndex; periodIndex++)
    for (let stationOffset of stationOffsets) {
      let candidatePosition = phaseOrigin + periodIndex * period + stationOffset;
      if (candidatePosition > rangeStart + 1e-4 && candidatePosition < rangeEnd - 1e-4) {
        positions.push(candidatePosition);
      }
    }
  return (
    positions.push(rangeEnd),
    positions.map((position) => [
      position,
      corrugationDepthAt(position - phaseOrigin, period, depth, flatLength, rampLength),
    ])
  );
}
export function buildRoundedRectFace(width, height, cornerSegments = 5) {
  let outline = [],
    cornerRadius = Math.min(width, height) / 2,
    straightHalfX = width / 2 - cornerRadius,
    straightHalfY = height / 2 - cornerRadius;
  for (let cornerIndex = 0; cornerIndex < 4; cornerIndex++)
    for (let stepIndex = 0; stepIndex <= cornerSegments; stepIndex++) {
      let angle = ((cornerIndex + stepIndex / cornerSegments) * Math.PI) / 2;
      outline.push([
        Math.cos(angle) * cornerRadius + (cornerIndex === 0 || cornerIndex === 3 ? straightHalfX : -straightHalfX),
        Math.sin(angle) * cornerRadius + (cornerIndex < 2 ? straightHalfY : -straightHalfY),
      ]);
    }
  let positions = [],
    uvs = [];
  for (let pointIndex = 0; pointIndex < outline.length; pointIndex++) {
    let point = outline[pointIndex],
      nextPoint = outline[(pointIndex + 1) % outline.length];
    positions.push(0, 0, 0, point[0], point[1], 0, nextPoint[0], nextPoint[1], 0);
    uvs.push(
      0.5,
      0.5,
      point[0] / width + 0.5,
      point[1] / height + 0.5,
      nextPoint[0] / width + 0.5,
      nextPoint[1] / height + 0.5,
    );
  }
  let geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3)),
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2)),
    geometry.computeVertexNormals(),
    geometry
  );
}
export function createPlaneGeometry(width, height) {
  return new THREE.PlaneGeometry(width, height);
}
export function duplicateWorldScaledPlane(width, height) {
  let planeGeometry = new THREE.PlaneGeometry(width, height),
    uvAttribute = planeGeometry.attributes.uv;
  for (let vertexIndex = 0; vertexIndex < uvAttribute.count; vertexIndex++)
    uvAttribute.setXY(vertexIndex, uvAttribute.getX(vertexIndex) * width, uvAttribute.getY(vertexIndex) * height);
  return planeGeometry;
}
function flatShadedCopy(geometry) {
  let flatCopy = geometry.index ? geometry.toNonIndexed() : geometry;
  return (flatCopy.computeVertexNormals(), flatCopy);
}
export function sphereGeometry(
  radius,
  widthSegments = 10,
  heightSegments = 6,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI,
) {
  return new THREE.SphereGeometry(radius, widthSegments, heightSegments, 0, phiLength, thetaStart, thetaLength);
}
export function latheGeometry(profile, segments = 16) {
  return new THREE.LatheGeometry(
    profile.map((point) => new THREE.Vector2(point[0], point[1])),
    segments,
  );
}
var scratchEuler = new THREE.Euler(),
  scratchQuaternion = new THREE.Quaternion(),
  scratchMatrix = new THREE.Matrix4(),
  scratchPosition = new THREE.Vector3(),
  unitScale = new THREE.Vector3(1, 1, 1);
export function transformGeometryInPlace(geometry, x = 0, y = 0, z = 0, rotation = null) {
  return (
    rotation
      ? (scratchEuler.set(rotation[0], rotation[1], rotation[2]), scratchQuaternion.setFromEuler(scratchEuler))
      : scratchQuaternion.identity(),
    scratchPosition.set(x, y, z),
    scratchMatrix.compose(scratchPosition, scratchQuaternion, unitScale),
    geometry.applyMatrix4(scratchMatrix),
    geometry
  );
}
export function composeTransformMatrix(x = 0, y = 0, z = 0, rotation = null) {
  return (
    rotation
      ? (scratchEuler.set(rotation[0], rotation[1], rotation[2]), scratchQuaternion.setFromEuler(scratchEuler))
      : scratchQuaternion.identity(),
    scratchPosition.set(x, y, z),
    new THREE.Matrix4().compose(scratchPosition, scratchQuaternion, unitScale)
  );
}
export var PropBuilder = class {
  constructor(game) {
    this.G = game;
    this.buckets = new Map();
    this.stack = [];
    this.m = null;
    this.defCol = new Map();
  }
  M(materialKey, options) {
    return this.G.mats.get(materialKey, options);
  }
  push(matrix) {
    return (this.stack.push(this.m), (this.m = this.m ? this.m.clone().multiply(matrix) : matrix.clone()), this);
  }
  pop() {
    return ((this.m = this.stack.pop()), this);
  }
  add(materialKey, geometry, color, noCast) {
    if (this.m) {
      geometry.applyMatrix4(this.m);
    }
    let vertexColor = color || this.defCol.get(materialKey);
    if (vertexColor) {
      applyVertexColors(geometry, vertexColor);
    }
    let bucket = this.buckets.get(materialKey);
    return (
      bucket || ((bucket = { mat: materialKey, geos: [], cast: !noCast }), this.buckets.set(materialKey, bucket)),
      bucket.geos.push(geometry),
      geometry
    );
  }
  box(materialKey, width, height, depth, x, y, z, options = {}) {
    return this.add(
      materialKey,
      transformGeometryInPlace(
        options.r === 0
          ? boxGeometry(width, height, depth)
          : buildRoundedBox(width, height, depth, options.r || Math.min(0.012, Math.min(width, height, depth) * 0.25)),
        x,
        y,
        z,
        options.rot,
      ),
      options.col,
    );
  }
  cyl(materialKey, radiusTop, radiusBottom, height, x, y, z, options = {}) {
    let geometry = cylinderGeometry(radiusTop, radiusBottom, height, options.seg || 12, !!options.open);
    return (
      options.flat && (geometry = flatShadedCopy(geometry)),
      this.add(materialKey, transformGeometryInPlace(geometry, x, y, z, options.rot), options.col)
    );
  }
  tube(materialKey, points, radius, options = {}) {
    return this.add(
      materialKey,
      tubeGeometry(points, radius, options.seg || 6, false, options.tension === undefined ? 0.5 : options.tension),
      options.col,
    );
  }
  bar(materialKey, fromPoint, toPoint, radius, options = {}) {
    let direction = new THREE.Vector3(toPoint[0] - fromPoint[0], toPoint[1] - fromPoint[1], toPoint[2] - fromPoint[2]),
      length = direction.length(),
      geometry = cylinderGeometry(
        options.r2 === undefined ? radius : options.r2,
        radius,
        length,
        options.seg || 6,
        !options.caps,
      ),
      orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return (
      geometry.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(
            (fromPoint[0] + toPoint[0]) / 2,
            (fromPoint[1] + toPoint[1]) / 2,
            (fromPoint[2] + toPoint[2]) / 2,
          ),
          orientation,
          unitScale,
        ),
      ),
      this.add(materialKey, geometry, options.col)
    );
  }
  beam(materialKey, fromPoint, toPoint, width, depth, options = {}) {
    let direction = new THREE.Vector3(toPoint[0] - fromPoint[0], toPoint[1] - fromPoint[1], toPoint[2] - fromPoint[2]),
      length = direction.length(),
      geometry =
        options.r === 0
          ? boxGeometry(width, length, depth)
          : buildRoundedBox(width, length, depth, options.r || Math.min(width, depth) * 0.2),
      orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return (
      options.twist &&
        orientation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), options.twist)),
      geometry.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(
            (fromPoint[0] + toPoint[0]) / 2,
            (fromPoint[1] + toPoint[1]) / 2,
            (fromPoint[2] + toPoint[2]) / 2,
          ),
          orientation,
          unitScale,
        ),
      ),
      this.add(materialKey, geometry, options.col)
    );
  }
  decal(decal, height, x, y, z, rotation, width) {
    return this.add(
      decal.material,
      transformGeometryInPlace(createPlaneGeometry(width || height * decal.aspect, height), x, y, z, rotation),
      null,
      true,
    );
  }
  parts() {
    let mergedParts = [];
    for (let bucket of this.buckets.values())
      mergedParts.push({ mat: bucket.mat, geo: mergeGeometriesList(bucket.geos), cast: bucket.cast });
    return mergedParts;
  }
  group(materialOverrides) {
    return buildMeshGroup(this.parts(), materialOverrides);
  }
};
function buildMeshGroup(parts, materialOverrides) {
  let group = new THREE.Group();
  for (let part of parts) {
    let mesh = new THREE.Mesh(part.geo, (materialOverrides && materialOverrides.get(part.mat)) || part.mat);
    mesh.castShadow = part.cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
export function tagPropGroup(propGroup, propId, size, colliders) {
  return (
    (propGroup.userData.size = size), (propGroup.userData.colliders = colliders), (propGroup.name = propId), propGroup
  );
}
var materialCache = new WeakMap();
export function getCachedLabel(game, text, options) {
  let cache = materialCache.get(game.mats);
  cache || ((cache = new Map()), materialCache.set(game.mats, cache));
  let cacheKey = 'L|' + text + '|' + JSON.stringify(options || {});
  if (!cache.has(cacheKey)) {
    let label;
    try {
      label = game.mats.label(text, options || {});
    } catch {
      label = null;
    }
    cache.set(
      cacheKey,
      label && label.material
        ? label
        : { material: game.mats.get('paint_white'), aspect: Math.max(1, text.length * 0.6) },
    );
  }
  return cache.get(cacheKey);
}
export function getCachedDecal(game, decalId) {
  let cache = materialCache.get(game.mats);
  cache || ((cache = new Map()), materialCache.set(game.mats, cache));
  let cacheKey = 'D|' + decalId;
  if (!cache.has(cacheKey)) {
    let decal;
    try {
      decal = game.mats.decal(decalId);
    } catch {
      decal = null;
    }
    cache.set(cacheKey, decal && decal.material ? decal : { material: game.mats.get('paint_white'), aspect: 1 });
  }
  return cache.get(cacheKey);
}
var containerInnerWidth = 2.438,
  shippingContainerSpecs = {
    container20: { type: '22G1', gross: '30,480', tare: '2,230', net: '28,250', cu: '33.2', def: 'red' },
    container40: { type: '42G1', gross: '32,500', tare: '3,750', net: '28,750', cu: '67.7', def: 'blue' },
    container40hc: { type: '45G1', gross: '32,500', tare: '3,940', net: '28,560', cu: '76.3', def: 'green' },
  },
  containerOwnerNumbers = [
    'SLTU 482915 7',
    'HBMU 307144 2',
    'NRDU 665201 9',
    'OKTU 119873 4',
    'VSLU 850362 1',
    'TQLU 274590 6',
  ],
  shippingLogoDecals = ['logo_a', 'logo_b', 'logo_c', 'logo_d'],
  containerColorNames = ['red', 'blue', 'green', 'yellow', 'orange', 'white', 'grey', 'teal'],
  containerBodyKey = { body: true },
  containerVariantCount = 6,
  containerGeometryCache = new Map(),
  cornerCastingWidth = 0.178,
  cornerCastingBottomHeight = 0.118,
  cornerCastingDepth = 0.162,
  sideWallCorrugation = { P: 0.278, d: 0.036, fo: 0.072, sl: 0.068 },
  doorEndCorrugation = { P: 0.209, d: 0.02, fo: 0.09, sl: 0.03 },
  roofCorrugation = { P: 0.25, d: 0.042, fo: 0.07, sl: 0.06 };
function buildContainerShell(game, propId, variantIndex, doorFraction, wear) {
  let length = propSizes[propId][0],
    height = propSizes[propId][1],
    spec = shippingContainerSpecs[propId],
    random = seededRandom(1e3 + variantIndex * 77 + propId.length * 13),
    builder = new PropBuilder(game),
    steelMaterial = builder.M('steel_galv'),
    woodMaterial = builder.M('wood_pallet'),
    innerHalfWidth = containerInnerWidth / 2,
    halfLength = length / 2,
    outerWallHalfWidth = innerHalfWidth - 0.012,
    wallStartX = -halfLength + 0.085,
    wallEndX = halfLength - 0.135,
    bottomEdge = 0.167,
    topEdge = height - 0.06,
    dentMarks = [],
    dentCount = Math.round((1 + random() * 2.4) * (0.4 + wear)),
    dentAvoidRanges = [
      [-halfLength * 0.75, -halfLength * 0.05],
      [halfLength - 2.2, halfLength],
    ];
  for (let dentIndex = 0; dentIndex < dentCount; dentIndex++) {
    let sideSign = random() < 0.5 ? 1 : -1,
      candidateX = 0,
      attempts = 0;
    do {
      candidateX = (random() * 2 - 1) * (halfLength - 0.9);
      attempts++;
    } while (
      attempts < 8 &&
      dentAvoidRanges.some(
        (avoidRange) => candidateX > avoidRange[0] - 0.4 && candidateX < avoidRange[1] + 0.4 && random() < 0.9,
      )
    );
    dentMarks.push({
      side: sideSign,
      x: sideSign * candidateX,
      y: 0.45 + random() * 1.3,
      r: 0.22 + random() * 0.3,
      depth: 0.025 + random() * 0.04,
    });
  }
  let streaks = [],
    streakCount = Math.round((length / 2.2) * (0.5 + wear) * (0.6 + random()));
  for (let streakIndex = 0; streakIndex < streakCount * 2; streakIndex++)
    streaks.push({
      side: streakIndex % 2 ? 1 : -1,
      x: (random() * 2 - 1) * (halfLength - 0.3),
      w: 0.05 + random() * 0.12,
      k: 0.4 + random() * 0.6,
    });
  let paintBaseColor = [0.5, 0.44, 0.38],
    streakTint = [0.62, 0.38, 0.24],
    noiseSeed = variantIndex * 9.7,
    bodyColorAt = (coordX, coordY, side) => {
      let shade = 1 + (noise2D(coordX * 0.9 + noiseSeed, coordY * 1.7 + side * 0.4) - 0.5) * 0.16 * (0.5 + wear);
      shade *= 0.94 + 0.06 * noise2D(coordX * 6.1 + side * 3.3, coordY * 5 + noiseSeed);
      let rgb = [shade, shade, shade],
        wearFactor =
          smootherstep(0.62, 0.02, coordY) *
          (0.45 + 0.5 * wear) *
          (0.75 + 0.5 * noise2D(coordX * 2.3 + side, noiseSeed));
      return (
        (rgb = lerpVec3(
          rgb,
          [paintBaseColor[0] * shade, paintBaseColor[1] * shade, paintBaseColor[2] * shade],
          Math.min(1, wearFactor),
        )),
        rgb
      );
    };
  builder.defCol.set(containerBodyKey, bodyColorAt);
  let dentDepthAt = (coordX, coordY, side) => {
      let dentDepth = 0;
      for (let dent of dentMarks)
        if (dent.side === side) {
          let dentProximity = Math.hypot(coordX - dent.x, (coordY - dent.y) * 0.9) / dent.r;
          if (dentProximity < 1) {
            let falloff = 1 - dentProximity * dentProximity;
            dentDepth += dent.depth * falloff * falloff;
          }
        }
      return dentDepth;
    },
    castingColor = [0.035, 0.035, 0.04];
  for (let xSign of [-1, 1])
    for (let topFlag of [0, 1])
      for (let zSign of [-1, 1]) {
        let castingX = xSign * (halfLength - cornerCastingWidth / 2),
          castingY = topFlag ? height - cornerCastingBottomHeight / 2 : cornerCastingBottomHeight / 2,
          castingZ = zSign * (innerHalfWidth - cornerCastingDepth / 2);
        builder.box(
          containerBodyKey,
          cornerCastingWidth,
          cornerCastingBottomHeight,
          cornerCastingDepth,
          castingX,
          castingY,
          castingZ,
          {
            r: 0.012,
          },
        );
        builder.add(
          containerBodyKey,
          transformGeometryInPlace(
            buildRoundedRectFace(0.078, 0.052, 3),
            castingX,
            castingY,
            zSign * (innerHalfWidth + 0.0012),
            [0, zSign > 0 ? 0 : Math.PI, 0],
          ),
          castingColor,
        );
        builder.add(
          containerBodyKey,
          transformGeometryInPlace(
            buildRoundedRectFace(0.064, 0.05, 3),
            xSign * (halfLength + 0.0012),
            castingY,
            castingZ,
            [0, (xSign * Math.PI) / 2, 0],
          ),
          castingColor,
        );
        if (topFlag) {
          builder.add(
            containerBodyKey,
            transformGeometryInPlace(buildRoundedRectFace(0.124, 0.064, 3), castingX, height + 0.0012, castingZ, [
              -Math.PI / 2,
              0,
              0,
            ]),
            castingColor,
          );
        }
      }
  for (let sideSign of [-1, 1]) {
    builder.box(
      containerBodyKey,
      0.085,
      height - 2 * cornerCastingBottomHeight + 0.01,
      0.15,
      -halfLength + 0.0465,
      height / 2,
      sideSign * (innerHalfWidth - 0.079),
      { r: 0.014 },
    );
    builder.box(
      containerBodyKey,
      0.14,
      height - 2 * cornerCastingBottomHeight + 0.01,
      0.056,
      halfLength - 0.074,
      height / 2,
      sideSign * (innerHalfWidth - 0.032),
      {
        r: 0.012,
      },
    );
    builder.box(
      containerBodyKey,
      length - 0.2,
      0.062,
      0.062,
      -0.02,
      height - 0.031,
      sideSign * (innerHalfWidth - 0.035),
      { r: 0.008 },
    );
    builder.box(
      containerBodyKey,
      length - 0.2,
      0.158,
      0.05,
      -0.02,
      0.012 + 0.079,
      sideSign * (innerHalfWidth - 0.029),
      { r: 0.008 },
    );
  }
  if (
    (builder.box(containerBodyKey, 0.062, 0.062, containerInnerWidth - 0.2, -halfLength + 0.035, height - 0.031, 0, {
      r: 0.008,
    }),
    builder.box(containerBodyKey, 0.05, 0.158, containerInnerWidth - 0.2, -halfLength + 0.029, 0.091, 0, { r: 0.008 }),
    builder.box(containerBodyKey, 0.13, 0.12, containerInnerWidth - 0.12, halfLength - 0.072, height - 0.06, 0, {
      r: 0.01,
    }),
    builder.box(containerBodyKey, 0.13, 0.158, containerInnerWidth - 0.12, halfLength - 0.072, 0.091, 0, { r: 0.01 }),
    builder.box(containerBodyKey, 0.03, 0.012, containerInnerWidth - 0.4, halfLength - 0.012, height - 0.125, 0, {
      r: 0.003,
      rot: [0, 0, -0.5],
    }),
    propId === 'container20')
  )
    for (let sideSign of [-1, 1])
      for (let markingX of [-1.025, 1.025]) {
        builder.add(
          containerBodyKey,
          transformGeometryInPlace(
            createPlaneGeometry(0.36, 0.112),
            markingX,
            0.075,
            sideSign * (innerHalfWidth - 0.0035),
            [0, sideSign > 0 ? 0 : Math.PI, 0],
          ),
          castingColor,
        );
        builder.box(containerBodyKey, 0.46, 0.018, 0.012, markingX, 0.142, sideSign * (innerHalfWidth - 0.002), {
          r: 0.003,
        });
        for (let stripeSign of [-1, 1])
          builder.box(
            containerBodyKey,
            0.018,
            0.13,
            0.01,
            markingX + stripeSign * 0.19,
            0.078,
            sideSign * (innerHalfWidth - 0.003),
            { r: 0.003 },
          );
      }
  let wallLevels = [bottomEdge, 0.44, 1.25, height - 0.5, topEdge],
    sideStations = corrugationStations(
      wallStartX,
      wallEndX,
      sideWallCorrugation.P,
      sideWallCorrugation.d,
      sideWallCorrugation.fo,
      sideWallCorrugation.sl,
      wallStartX + 0.02,
    );
  for (let sideSign of [-1, 1]) {
    let panelGeometry = buildCorrugatedPanel(
      sideStations,
      wallLevels,
      (stationX, stationDepth, level) => [
        stationX,
        level,
        sideSign * (outerWallHalfWidth + stationDepth - dentDepthAt(stationX, level, sideSign)),
      ],
      { center: [0, height / 2, 0] },
    );
    panelGeometry.computeVertexNormals();
    let positions = panelGeometry.attributes.position,
      displacedPositions = new Float32Array(positions.count * 3);
    for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
      let posX = positions.getX(vertexIndex),
        posY = positions.getY(vertexIndex),
        posZ = positions.getZ(vertexIndex),
        vertexColor = bodyColorAt(posX, posY, posZ),
        edgeDistance = outerWallHalfWidth - Math.abs(posZ),
        edgeFactor = smootherstep(0.008, 0.034, edgeDistance);
      vertexColor = [
        vertexColor[0] * (1 - 0.17 * edgeFactor),
        vertexColor[1] * (1 - 0.18 * edgeFactor),
        vertexColor[2] * (1 - 0.18 * edgeFactor),
      ];
      let topFade = smootherstep(height - 0.75, topEdge, posY);
      if (topFade > 0) {
        for (let streak of streaks)
          if (streak.side === sideSign) {
            let streakProximity = Math.abs(posX - streak.x) / streak.w;
            if (streakProximity < 1) {
              vertexColor = lerpVec3(
                vertexColor,
                [vertexColor[0] * streakTint[0], vertexColor[1] * streakTint[1], vertexColor[2] * streakTint[2]],
                topFade * topFade * streak.k * (1 - streakProximity * streakProximity) * (0.45 + 0.55 * wear),
              );
            }
          }
      }
      let dentDepth = dentDepthAt(posX, posY, sideSign);
      if (dentDepth > 0.004) {
        vertexColor = lerpVec3(
          vertexColor,
          [vertexColor[0] * 0.66, vertexColor[1] * 0.46, vertexColor[2] * 0.36],
          Math.min(0.8, dentDepth * 22),
        );
      }
      displacedPositions[vertexIndex * 3] = vertexColor[0];
      displacedPositions[vertexIndex * 3 + 1] = vertexColor[1];
      displacedPositions[vertexIndex * 3 + 2] = vertexColor[2];
    }
    panelGeometry.setAttribute('color', new THREE.BufferAttribute(displacedPositions, 3));
    builder.buckets.get(containerBodyKey).geos.push(panelGeometry);
  }
  for (let xSign of [-1, 1])
    for (let cornerSign of length > 7 ? [-1, 1] : [1]) {
      let bracketX = xSign * cornerSign * (halfLength - 0.62),
        bracketY = height - 0.165,
        bracketZ = xSign * (outerWallHalfWidth - 0.004);
      builder.box(containerBodyKey, 0.24, 0.1, 0.03, bracketX, bracketY, bracketZ, { r: 0.008 });
      for (let stripeOffsetIndex = -1; stripeOffsetIndex <= 1; stripeOffsetIndex++)
        builder.add(
          containerBodyKey,
          transformGeometryInPlace(
            createPlaneGeometry(0.18, 0.012),
            bracketX,
            bracketY + stripeOffsetIndex * 0.026,
            xSign * (outerWallHalfWidth + 0.0116),
            [0, xSign > 0 ? 0 : Math.PI, 0],
          ),
          castingColor,
        );
    }
  {
    let roofStations = corrugationStations(
        -innerHalfWidth + 0.155,
        innerHalfWidth - 0.155,
        roofCorrugation.P,
        roofCorrugation.d,
        roofCorrugation.fo,
        roofCorrugation.sl,
        -innerHalfWidth + 0.155 + 0.03,
      ),
      roofPanelGeometry = buildCorrugatedPanel(
        roofStations,
        [bottomEdge, 1.25, topEdge],
        (stationX, stationDepth, level) => [-(halfLength - 0.014 + stationDepth), level, stationX],
        { center: [0, height / 2, 0] },
      ),
      roofEdgeX = -(halfLength - 0.014);
    builder.add(containerBodyKey, roofPanelGeometry, (x, y, z) => {
      let paintedColor = bodyColorAt(x, y, z),
        edgeFade = smootherstep(0.008, 0.038, x - roofEdgeX);
      return [
        paintedColor[0] * (1 - 0.17 * edgeFade),
        paintedColor[1] * (1 - 0.18 * edgeFade),
        paintedColor[2] * (1 - 0.18 * edgeFade),
      ];
    });
  }
  {
    let endStations = corrugationStations(
        -halfLength + 0.07,
        halfLength - 0.13,
        doorEndCorrugation.P,
        doorEndCorrugation.d,
        doorEndCorrugation.fo,
        doorEndCorrugation.sl,
        -halfLength + 0.1,
      ),
      endPanelTopY = height - 0.008,
      endPanelGeometry = buildCorrugatedPanel(
        endStations,
        length > 7
          ? [-(innerHalfWidth - 0.066), innerHalfWidth - 0.066]
          : [-(innerHalfWidth - 0.066), 0, innerHalfWidth - 0.066],
        (stationX, stationDepth, level) => [
          stationX,
          endPanelTopY + stationDepth + (Math.abs(level) < 0.01 ? 0.006 : 0),
          level,
        ],
        { center: [0, height / 2, 0] },
      );
    builder.add(containerBodyKey, endPanelGeometry, (x, y, z) => {
      let paintVariation = 0.78 + 0.3 * noise2D(x * 0.8 + noiseSeed, z * 1.1),
        shadeFade = smootherstep(0.004, 0.018, endPanelTopY - y);
      return [
        paintVariation * (1 - 0.25 * shadeFade),
        paintVariation * (1 - 0.3 * shadeFade) * 0.97,
        paintVariation * (1 - 0.32 * shadeFade) * 0.94,
      ];
    });
  }
  let doorsOpen = doorFraction > 0.03,
    floorHeight = 0.172;
  if (doorsOpen) {
    let interiorColorAt = (x, y, z) => {
        let brightness =
          (0.16 + 0.62 * smootherstep(-halfLength, halfLength, x) * smootherstep(-halfLength, halfLength, x)) *
          (0.8 + 0.2 * smootherstep(0.2, 1.4, y));
        return [brightness, brightness, brightness];
      },
      innerWallStations = corrugationStations(
        wallStartX,
        wallEndX,
        sideWallCorrugation.P,
        sideWallCorrugation.d,
        sideWallCorrugation.fo,
        sideWallCorrugation.sl,
        wallStartX + 0.02,
      );
    for (let sideSign of [-1, 1])
      builder.add(
        containerBodyKey,
        buildCorrugatedPanel(
          innerWallStations,
          [floorHeight, topEdge - 0.02],
          (stationX, stationDepth, level) => [stationX, level, sideSign * (outerWallHalfWidth + stationDepth - 0.004)],
          {
            center: [0, height / 2, 0],
            inward: true,
          },
        ),
        interiorColorAt,
      );
    builder.add(
      containerBodyKey,
      transformGeometryInPlace(
        createPlaneGeometry(wallEndX - wallStartX, 2 * outerWallHalfWidth),
        (wallStartX + wallEndX) / 2,
        topEdge - 0.03,
        0,
        [Math.PI / 2, 0, 0],
      ),
      interiorColorAt,
    );
    builder.add(
      containerBodyKey,
      transformGeometryInPlace(
        createPlaneGeometry(2 * outerWallHalfWidth, topEdge - floorHeight),
        wallStartX + 0.03,
        (floorHeight + topEdge) / 2,
        0,
        [0, Math.PI / 2, 0],
      ),
      interiorColorAt,
    );
    let floorPlane = duplicateWorldScaledPlane(wallEndX - wallStartX + 0.1, 2 * outerWallHalfWidth - 0.02);
    builder.add(
      woodMaterial,
      transformGeometryInPlace(floorPlane, (wallStartX + wallEndX) / 2 + 0.05, floorHeight, 0, [-Math.PI / 2, 0, 0]),
      (x) => {
        let brightness = 0.3 + 0.6 * smootherstep(-halfLength, halfLength, x) ** 2;
        return [brightness, brightness * 0.97, brightness * 0.93];
      },
    );
    builder.box(steelMaterial, 0.05, 0.006, 2 * outerWallHalfWidth - 0.1, halfLength - 0.11, floorHeight + 0.001, 0, {
      r: 0.002,
    });
  }
  let doorBottomY = 0.175,
    doorTopY = height - 0.124,
    doorLeafHeight = doorTopY - doorBottomY,
    doorLeafWidth = innerHalfWidth - 0.058 - 0.004,
    doorHingeX = halfLength - 0.066,
    doorBodyColor = (coordX, coordY, side) => bodyColorAt(coordX, coordY, side),
    colliders = [];
  for (let doorSign of [1, -1]) {
    let doorAngle = doorFraction * (doorSign > 0 ? 1 : 0.88) * THREE.MathUtils.degToRad(doorSign > 0 ? 112 : 100),
      hingeZ = doorSign * (innerHalfWidth - 0.058);
    builder.push(composeTransformMatrix(doorHingeX, 0, hingeZ, [0, -doorSign * doorAngle, 0]));
    let toDoorSpace = (localZ) => -doorSign * localZ,
      leafCenterY = (doorBottomY + doorTopY) / 2;
    builder.box(
      containerBodyKey,
      0.034,
      doorLeafHeight,
      doorLeafWidth - 0.006,
      0,
      leafCenterY,
      toDoorSpace(doorLeafWidth / 2),
      { r: 0.008, col: doorBodyColor },
    );
    let rowCount = propId === 'container40hc' ? 7 : 6,
      firstRowY = doorBottomY + 0.085,
      lastRowY = doorTopY - 0.085,
      rowSpacing = (lastRowY - firstRowY) / rowCount,
      shallowOffset = 0.019,
      deepOffset = 0.031,
      panelProfile = [];
    for (let k = 0; k < rowCount; k++) {
      let rowY = firstRowY + k * rowSpacing;
      panelProfile.push(
        [rowY, shallowOffset],
        [rowY + 0.022, shallowOffset],
        [rowY + 0.05, deepOffset],
        [rowY + rowSpacing - 0.05, deepOffset],
        [rowY + rowSpacing - 0.022, shallowOffset],
      );
    }
    panelProfile.push([lastRowY, shallowOffset]);
    builder.add(
      containerBodyKey,
      buildCorrugatedPanel(
        panelProfile,
        [0.075, doorLeafWidth - 0.085],
        (stationX, stationDepth, level) => [stationDepth, stationX, toDoorSpace(level)],
        { center: [-1, leafCenterY, toDoorSpace(doorLeafWidth / 2)] },
      ),
      (x, y, z) => bodyColorAt(x, y, z),
    );
    let rowCenterAt = (rowIndex) => firstRowY + (rowIndex + 0.5) * rowSpacing,
      hardwareColor = [0.05, 0.05, 0.05];
    builder.box(
      containerBodyKey,
      0.022,
      doorLeafHeight + 0.012,
      0.018,
      0.004,
      leafCenterY,
      toDoorSpace(doorLeafWidth + 0.001),
      { r: 0, col: hardwareColor },
    );
    builder.box(
      containerBodyKey,
      0.022,
      0.016,
      doorLeafWidth,
      0.004,
      doorTopY + 0.004,
      toDoorSpace(doorLeafWidth / 2),
      { r: 0, col: hardwareColor },
    );
    builder.box(
      containerBodyKey,
      0.022,
      0.016,
      doorLeafWidth,
      0.004,
      doorBottomY - 0.004,
      toDoorSpace(doorLeafWidth / 2),
      { r: 0, col: hardwareColor },
    );
    let hingeRowCount = propId === 'container40hc' ? 5 : 4;
    for (let k = 0; k < hingeRowCount; k++) {
      let hingeRowY = doorBottomY + 0.16 + (k * (doorLeafHeight - 0.32)) / (hingeRowCount - 1);
      builder.box(containerBodyKey, 0.012, 0.062, 0.15, 0.021, hingeRowY, toDoorSpace(0.085), { r: 0 });
      builder.cyl(steelMaterial, 0.013, 0.013, 0.086, 0.026, hingeRowY, toDoorSpace(-0.002), { seg: 6, open: true });
    }
    for (let lockRodFraction of [0.31, 0.83]) {
      builder.cyl(
        steelMaterial,
        0.0155,
        0.0155,
        doorLeafHeight + 0.2,
        0.052,
        leafCenterY,
        toDoorSpace(lockRodFraction),
        { seg: 7, open: true },
      );
      for (let sideSign of [-1, 1]) {
        builder.add(
          steelMaterial,
          transformGeometryInPlace(
            boxGeometry(0.03, 0.045, 0.085),
            0.052 - 0.004,
            leafCenterY + sideSign * (doorLeafHeight / 2 + 0.065),
            toDoorSpace(lockRodFraction),
          ),
        );
        builder.box(
          containerBodyKey,
          0.03,
          0.05,
          0.075,
          0.052 - 0.012,
          leafCenterY + sideSign * (doorLeafHeight / 2 - 0.035),
          toDoorSpace(lockRodFraction),
          { r: 0 },
        );
      }
      for (let sideSign of [doorBottomY + doorLeafHeight * 0.3, doorBottomY + doorLeafHeight * 0.72])
        builder.box(containerBodyKey, 0.026, 0.04, 0.07, 0.052 - 0.012, sideSign, toDoorSpace(lockRodFraction), {
          r: 0,
        });
      let handleY = 1.02 + (lockRodFraction > 0.5 ? 0 : 0.13),
        handleSign = lockRodFraction > 0.5 ? -1 : 1;
      builder.box(steelMaterial, 0.02, 0.05, 0.05, 0.052 + 0.008, handleY, toDoorSpace(lockRodFraction), { r: 0 });
      builder.box(
        steelMaterial,
        0.011,
        0.032,
        0.36,
        0.052 + 0.016,
        handleY,
        toDoorSpace(lockRodFraction + handleSign * 0.19),
        { r: 0.004 },
      );
      builder.box(
        containerBodyKey,
        0.03,
        0.07,
        0.05,
        0.052 - 0.008,
        handleY,
        toDoorSpace(lockRodFraction + handleSign * 0.33),
        { r: 0 },
      );
      builder.box(
        steelMaterial,
        0.012,
        0.085,
        0.012,
        0.052 + 0.012,
        handleY + 0.005,
        toDoorSpace(lockRodFraction + handleSign * 0.33),
        { r: 0 },
      );
    }
    let decalX = 0.031 + 0.0025,
      decalRotation = [0, Math.PI / 2, 0],
      placeDecal = (decal, decalHeight, posY, posZ, maxWidth) => {
        let decalWidth = decalHeight * decal.aspect;
        if (maxWidth && decalWidth > maxWidth) {
          decalHeight *= maxWidth / decalWidth;
          decalWidth = maxWidth;
        }
        builder.add(
          decal.material,
          transformGeometryInPlace(
            createPlaneGeometry(decalWidth, decalHeight),
            decalX,
            posY,
            toDoorSpace(posZ),
            decalRotation,
          ),
          null,
          true,
        );
      };
    if (doorSign < 0) {
      placeDecal(
        getCachedLabel(game, containerOwnerNumbers[variantIndex % containerOwnerNumbers.length], {
          color: 'white',
          font: 'stencil',
          distress: 0.3,
        }),
        0.115,
        rowCenterAt(rowCount - 1),
        doorLeafWidth / 2,
        doorLeafWidth - 0.24,
      );
      placeDecal(
        getCachedLabel(game, spec.type, { color: 'white', font: 'stencil', distress: 0.3 }),
        0.1,
        rowCenterAt(rowCount - 2),
        doorLeafWidth / 2 + 0.2,
        0.4,
      );
      let labelOptions = { color: 'white', font: 'sans', distress: 0.2 };
      placeDecal(
        getCachedLabel(game, 'MAX GROSS ' + spec.gross + ' KG', labelOptions),
        0.052,
        rowCenterAt(rowCount - 3) + 0.062,
        doorLeafWidth / 2 - 0.01,
        0.44,
      );
      placeDecal(
        getCachedLabel(game, 'TARE ' + spec.tare + ' KG   NET ' + spec.net + ' KG', labelOptions),
        0.045,
        rowCenterAt(rowCount - 3),
        doorLeafWidth / 2 - 0.01,
        0.44,
      );
      placeDecal(
        getCachedLabel(game, 'CU.CAP. ' + spec.cu + ' CU.M', labelOptions),
        0.045,
        rowCenterAt(rowCount - 3) - 0.062,
        doorLeafWidth / 2 - 0.01,
        0.44,
      );
    } else {
      placeDecal(
        getCachedDecal(game, shippingLogoDecals[variantIndex % 4]),
        0.2,
        rowCenterAt(rowCount - 1),
        doorLeafWidth / 2,
        doorLeafWidth - 0.36,
      );
      placeDecal(getCachedDecal(game, 'csc_plate'), 0.17, rowCenterAt(1), doorLeafWidth / 2 + 0.05, 0.36);
      if (propId === 'container40hc') {
        placeDecal(
          getCachedDecal(game, 'caution_stripes'),
          0.1,
          doorTopY - 0.04,
          doorLeafWidth / 2,
          doorLeafWidth - 0.1,
        );
      }
    }
    if ((builder.pop(), doorsOpen))
      for (let k = 0; k < 3; k++) {
        let nearZ = (doorLeafWidth * k) / 3,
          farZ = (doorLeafWidth * (k + 1)) / 3,
          nearCorner = [doorHingeX + Math.sin(doorAngle) * nearZ, hingeZ - doorSign * Math.cos(doorAngle) * nearZ],
          farCorner = [doorHingeX + Math.sin(doorAngle) * farZ, hingeZ - doorSign * Math.cos(doorAngle) * farZ];
        colliders.push({
          min: [
            Math.min(nearCorner[0], farCorner[0]) - 0.03,
            doorBottomY,
            Math.min(nearCorner[1], farCorner[1]) - 0.03,
          ],
          max: [Math.max(nearCorner[0], farCorner[0]) + 0.03, doorTopY, Math.max(nearCorner[1], farCorner[1]) + 0.03],
          surface: 'metal',
        });
      }
  }
  for (let sideSign of [1, -1])
    for (let alongFactor of [0.31, 0.83])
      for (let heightSign of [-1, 1]) {
        let fittingZ = sideSign * (innerHalfWidth - 0.058) - sideSign * alongFactor;
        builder.add(
          containerBodyKey,
          transformGeometryInPlace(
            boxGeometry(0.035, 0.05, 0.11),
            halfLength - 0.03,
            heightSign > 0 ? height - 0.07 : 0.115,
            fittingZ,
          ),
        );
      }
  let placeWallDecal = (decal, sideSign, centerX, centerY, decalHeight, maxWidth) => {
      let decalWidth = decalHeight * decal.aspect;
      if (maxWidth && decalWidth > maxWidth) {
        decalHeight *= maxWidth / decalWidth;
        decalWidth = maxWidth;
      }
      let spanStart = centerX - decalWidth / 2,
        spanEnd = centerX + decalWidth / 2,
        clipStart = sideSign > 0 ? spanStart : -spanEnd,
        clipEnd = sideSign > 0 ? spanEnd : -spanStart,
        clippedStations = corrugationStations(
          Math.max(wallStartX, clipStart),
          Math.min(wallEndX, clipEnd),
          sideWallCorrugation.P,
          sideWallCorrugation.d,
          sideWallCorrugation.fo,
          sideWallCorrugation.sl,
          wallStartX + 0.02,
        ),
        bandStart = centerY - decalHeight / 2,
        bandEnd = centerY + decalHeight / 2,
        panelGeometry = buildCorrugatedPanel(
          clippedStations,
          [bandStart, bandEnd],
          (stationX, stationDepth, level) => [
            stationX,
            level,
            sideSign * (outerWallHalfWidth + stationDepth + 0.003 - dentDepthAt(stationX, level, sideSign)),
          ],
          {
            center: [0, height / 2, 0],
          },
        ),
        positionsAttr = panelGeometry.attributes.position,
        uvAttr = panelGeometry.attributes.uv;
      for (let vertexIndex = 0; vertexIndex < positionsAttr.count; vertexIndex++) {
        let fraction = (positionsAttr.getX(vertexIndex) - clipStart) / (clipEnd - clipStart);
        uvAttr.setXY(
          vertexIndex,
          sideSign > 0 ? fraction : 1 - fraction,
          (positionsAttr.getY(vertexIndex) - bandStart) / decalHeight,
        );
      }
      return (builder.add(decal.material, panelGeometry, null, true), decalWidth);
    },
    ownerLabel = getCachedLabel(game, containerOwnerNumbers[variantIndex % containerOwnerNumbers.length], {
      color: 'white',
      font: 'stencil',
      distress: 0.3,
    }),
    typeLabel = getCachedLabel(game, spec.type, { color: 'white', font: 'stencil', distress: 0.3 }),
    logoDecal = getCachedDecal(game, shippingLogoDecals[variantIndex % 4]);
  for (let sideSign of [-1, 1]) {
    let logoHeight = Math.min(height * 0.4, 1.05),
      logoWidth = Math.min(logoHeight * logoDecal.aspect, propId === 'container20' ? 2.2 : 3.4);
    placeWallDecal(
      logoDecal,
      sideSign,
      propId === 'container20' ? -0.75 : -halfLength * 0.42,
      height * 0.52,
      logoWidth / logoDecal.aspect,
      logoWidth,
    );
    let ownerLabelWidth = Math.min(0.14 * ownerLabel.aspect, 1.9);
    placeWallDecal(ownerLabel, sideSign, halfLength - 0.3 - ownerLabelWidth / 2, height - 0.32, 0.14, 1.9);
    let typeLabelWidth = Math.min(0.11 * typeLabel.aspect, 0.6);
    placeWallDecal(typeLabel, sideSign, halfLength - 0.3 - typeLabelWidth / 2, height - 0.52, 0.11, 0.6);
    let sideStreakCount = Math.round((1 + random() * 2) * (0.4 + wear) * (length > 7 ? 1.6 : 1));
    for (let streakIndex = 0; streakIndex < sideStreakCount; streakIndex++) {
      let streakDecal = getCachedDecal(game, random() < 0.6 ? 'rust_run' : 'grime_streak'),
        streakLength = 0.5 + random() * 0.7,
        streakWidth = Math.min(0.5, Math.max(0.16, streakLength * streakDecal.aspect));
      placeWallDecal(
        { material: streakDecal.material, aspect: streakWidth / streakLength },
        sideSign,
        (random() * 2 - 1) * (halfLength - 0.6),
        topEdge - streakLength / 2 - 0.005,
        streakLength,
      );
    }
  }
  return (
    doorsOpen
      ? colliders.push(
          { min: [-halfLength, 0, -innerHalfWidth], max: [halfLength, floorHeight, innerHalfWidth], surface: 'wood' },
          {
            min: [-halfLength, height - 0.09, -innerHalfWidth],
            max: [halfLength, height, innerHalfWidth],
            surface: 'metal',
          },
          {
            min: [-halfLength, 0, -innerHalfWidth],
            max: [halfLength, height, -innerHalfWidth + 0.07],
            surface: 'metal',
          },
          { min: [-halfLength, 0, innerHalfWidth - 0.07], max: [halfLength, height, innerHalfWidth], surface: 'metal' },
          {
            min: [-halfLength, 0, -innerHalfWidth],
            max: [-halfLength + 0.07, height, innerHalfWidth],
            surface: 'metal',
          },
        )
      : colliders.push({
          min: [-halfLength, 0, -innerHalfWidth],
          max: [halfLength, height, innerHalfWidth],
          surface: 'metal',
        }),
    { parts: builder.parts(), colliders: colliders }
  );
}
export function buildShippingContainer(game, propId, options = {}) {
  let spec = shippingContainerSpecs[propId],
    seed = options.seed === undefined ? 0 : Math.abs(Math.floor(options.seed)),
    variantIndex = seed % containerVariantCount,
    doorFraction = Math.round(THREE.MathUtils.clamp(options.doors || 0, 0, 1) * 10) / 10,
    wear = Math.round(THREE.MathUtils.clamp(options.wear === undefined ? 0.5 : options.wear, 0, 1) * 2) / 2,
    cacheKey = propId + '|' + variantIndex + '|' + doorFraction + '|' + wear,
    geometryCache = containerGeometryCache.get(game.mats);
  geometryCache || ((geometryCache = new Map()), containerGeometryCache.set(game.mats, geometryCache));
  geometryCache.has(cacheKey) ||
    geometryCache.set(cacheKey, buildContainerShell(game, propId, variantIndex, doorFraction, wear));
  let shell = geometryCache.get(cacheKey),
    color = options.color;
  containerColorNames.includes(color) ||
    (color = options.seed === undefined ? spec.def : containerColorNames[(seed * 7 + 3) % containerColorNames.length]);
  let group = buildMeshGroup(
      shell.parts,
      new Map([[containerBodyKey, game.mats.get('paint_' + color, { vertexColors: true })]]),
    ),
    size = propSizes[propId];
  return (
    (group.userData.color = color),
    (group.userData.doors = doorFraction),
    tagPropGroup(
      group,
      propId,
      [size[0], size[1], size[2]],
      shell.colliders.map((collider) => ({
        min: collider.min.slice(),
        max: collider.max.slice(),
        surface: collider.surface,
      })),
    )
  );
}

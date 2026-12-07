// gloved-hand builders, markings atlas, reflex sight and muzzle flash
import * as THREE from 'three';
import { mergeGeometriesList, skyColors, sunLight } from '../core/game-core.js';

export var countTriangles = (geometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
var vector3Alias = THREE.Vector3,
  quaternionAlias = THREE.Quaternion,
  matrix4Alias = THREE.Matrix4,
  palmTopColor = [31, 21.5, 12.5],
  padHighlightColor = [5.6, 5.3, 5],
  guardBarColor = [3.2, 3.1, 3],
  palmShadowColor = [12.5, 10, 7.6],
  palmMidColor = [16, 11, 6.6],
  grooveColor = [3, 2.6, 2.2],
  stitchColor = [36, 27, 16],
  ribKnitColor = [20, 14, 8.4],
  cuffRimColor = [4.8, 4.5, 4.2],
  pullTabColor = [30, 9.5, 2.2],
  wristBandDarkColor = [5, 6.9, 9],
  wristBandLightColor = [30, 9.5, 2.2],
  wristBandMidColor = [26, 26, 25],
  unitClamp = (value) => (value < 0 ? 0 : value > 1 ? 1 : value),
  smoothstep01 = (edgeStart, edgeEnd, value) => (
    (value = unitClamp((value - edgeStart) / (edgeEnd - edgeStart))), value * value * (3 - 2 * value)
  ),
  signedPower = (value, exponent) => Math.sign(value) * Math.pow(Math.abs(value), exponent),
  sleeveNoiseHash = (seed) => {
    let noiseValue = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return noiseValue - Math.floor(noiseValue);
  },
  scratchVec3 = new vector3Alias(),
  weaponForwardAxis = new vector3Alias(0, 0, -1),
  RingTubeBuilder = class {
    constructor(ringCount) {
      this.N = ringCount;
      this.P = [];
      this.C = [];
      this.weld = [];
    }
    v(position, color, brightness = 1) {
      this.P.push(position.x, position.y, position.z);
      this.C.push(color[0] * brightness, color[1] * brightness, color[2] * brightness);
    }
    rings() {
      return this.P.length / 3 / this.N;
    }
    collapse() {
      this.weld.push(this.rings() - 1);
    }
    geo(reverseWinding = false) {
      let verticesPerRing = this.N,
        ringCount = this.rings(),
        indices = [];
      for (let ringIndex = 0; ringIndex < ringCount - 1; ringIndex++)
        for (let vertexIndex = 0; vertexIndex < verticesPerRing; vertexIndex++) {
          let currentVertex = ringIndex * verticesPerRing + vertexIndex,
            ringNextVertex = ringIndex * verticesPerRing + ((vertexIndex + 1) % verticesPerRing),
            nextRingVertex = currentVertex + verticesPerRing,
            nextRingNextVertex = ringNextVertex + verticesPerRing;
          if (reverseWinding) {
            indices.push(
              currentVertex,
              ringNextVertex,
              nextRingVertex,
              ringNextVertex,
              nextRingNextVertex,
              nextRingVertex,
            );
          } else {
            indices.push(
              currentVertex,
              nextRingVertex,
              ringNextVertex,
              ringNextVertex,
              nextRingVertex,
              nextRingNextVertex,
            );
          }
        }
      let geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.P.length / 3) * 2), 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      let normals = geometry.attributes.normal;
      for (let weldedRing of this.weld) {
        let sumX = 0,
          sumY = 0,
          sumZ = 0;
        for (let vertexIndex = 0; vertexIndex < verticesPerRing; vertexIndex++) {
          sumX += normals.getX(weldedRing * verticesPerRing + vertexIndex);
          sumY += normals.getY(weldedRing * verticesPerRing + vertexIndex);
          sumZ += normals.getZ(weldedRing * verticesPerRing + vertexIndex);
        }
        let normalLength = Math.hypot(sumX, sumY, sumZ) || 1;
        for (let vertexIndex = 0; vertexIndex < verticesPerRing; vertexIndex++)
          normals.setXYZ(
            weldedRing * verticesPerRing + vertexIndex,
            sumX / normalLength,
            sumY / normalLength,
            sumZ / normalLength,
          );
      }
      return geometry;
    }
  };
function buildParametricSurface(uStations, vStations, surfacePoint) {
  let positions = [],
    colors = [],
    indices = [],
    uCount = uStations.length,
    vCount = vStations.length;
  for (let vIndex = 0; vIndex < vCount; vIndex++)
    for (let uIndex = 0; uIndex < uCount; uIndex++) {
      let vertexColor = surfacePoint(uStations[uIndex], vStations[vIndex], scratchVec3);
      positions.push(scratchVec3.x, scratchVec3.y, scratchVec3.z);
      colors.push(vertexColor[0], vertexColor[1], vertexColor[2]);
    }
  for (let vIndex = 0; vIndex < vCount - 1; vIndex++)
    for (let uIndex = 0; uIndex < uCount - 1; uIndex++) {
      let vertexIndex = vIndex * uCount + uIndex,
        rightVertex = vertexIndex + 1,
        belowVertex = vertexIndex + uCount,
        diagonalVertex = belowVertex + 1;
      indices.push(vertexIndex, rightVertex, belowVertex, rightVertex, diagonalVertex, belowVertex);
    }
  let geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)),
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2)),
    geometry.setIndex(indices),
    geometry.computeVertexNormals(),
    geometry
  );
}
var tubeStationOffsets = [-1, -0.9, -0.5, 0, 0.5, 0.9, 1],
  edgeDarkeningFactor = (station) => (Math.abs(station) > 0.95 ? -1 : Math.abs(station) > 0.8 ? 0.82 : 1);
function buildDomeSurfacePatch(
  centerX,
  centerZ,
  widthScale,
  depthScale,
  heightScale,
  baseColor,
  heightAt,
  deformPoint = null,
  flipVertical = false,
  uStations = tubeStationOffsets,
  vStations = tubeStationOffsets,
) {
  return buildParametricSurface(uStations, vStations, (lateralStation, heightStation, point) => {
    let positionX = centerX + lateralStation * widthScale,
      positionZ = centerZ + (flipVertical ? heightStation : -heightStation) * depthScale,
      edgeShade = Math.min(edgeDarkeningFactor(lateralStation), edgeDarkeningFactor(heightStation)),
      surfaceHeight = heightAt(positionX, positionZ) + (edgeShade < 0 ? -0.0022 : heightScale * edgeShade);
    point.set(positionX, flipVertical ? -surfaceHeight : surfaceHeight, positionZ);
    if (deformPoint) {
      deformPoint(point);
    }
    let vertexColor = typeof baseColor == 'function' ? baseColor(lateralStation, heightStation) : baseColor,
      colorScale = edgeShade < 0 ? 0.5 : edgeShade < 1 ? 0.8 : 1;
    return [vertexColor[0] * colorScale, vertexColor[1] * colorScale, vertexColor[2] * colorScale];
  });
}
var fingerRootSpecs = [
    { base: [-0.031, 0, -0.094], len: [0.044, 0.026, 0.022], rad: [0.0096, 0.009, 0.0083, 0.0076] },
    { base: [-0.0105, 0.001, -0.099], len: [0.049, 0.03, 0.023], rad: [0.0097, 0.0091, 0.0084, 0.0077] },
    { base: [0.0105, 0, -0.095], len: [0.045, 0.028, 0.022], rad: [0.0094, 0.0088, 0.0081, 0.0074] },
    { base: [0.03, -0.002, -0.086], len: [0.035, 0.021, 0.02], rad: [0.0084, 0.0078, 0.0072, 0.0066] },
  ],
  fingerRingAngles = [12, 34, 44, 68, 90, 112, 136, 146, 168, 192, 220, 245, 270, 295, 320, 348].map(
    (degrees) => (degrees * Math.PI) / 180,
  ),
  fingerRingCount = fingerRingAngles.length,
  knucklePadOffset = 0.0012,
  fingerJointStations = [0.14, 0.22, 0.27, 0.73, 0.78, 0.88],
  knuckleBumpProfile = [0.1, 0.17, 0.1];
function buildFingerTube(fingerSpec) {
  let tube = new RingTubeBuilder(fingerRingCount),
    { base: basePosition, qs: jointQuaternions, len: segmentLengths, rad: segmentRadii } = fingerSpec,
    padFlags = fingerSpec.pads || [1, 1, 0],
    patchSegment = fingerSpec.patchJ ?? 1,
    bumpProfile = fingerSpec.bump || knuckleBumpProfile,
    tipWidthScale = fingerSpec.tipW || 1,
    tipHeightScale = fingerSpec.tipH || 1,
    jointPositions = [],
    jointAxes = [],
    cursor = basePosition.clone();
  for (let segmentIndex = 0; segmentIndex < 3; segmentIndex++) {
    jointPositions.push(cursor.clone());
    jointAxes.push(weaponForwardAxis.clone().applyQuaternion(jointQuaternions[segmentIndex + 1]));
    cursor.addScaledVector(jointAxes[segmentIndex], segmentLengths[segmentIndex]);
  }
  let rootAxis = weaponForwardAxis.clone().applyQuaternion(jointQuaternions[0]),
    axisBeforeSegment = (segmentIndex) => (segmentIndex ? jointAxes[segmentIndex - 1] : rootAxis),
    bisectorAxes = [0, 1, 2].map((segmentIndex) =>
      new vector3Alias().addVectors(axisBeforeSegment(segmentIndex), jointAxes[segmentIndex]).normalize(),
    ),
    bisectorOffset = (point, axisIndex) =>
      (point.x - jointPositions[axisIndex].x) * bisectorAxes[axisIndex].x +
      (point.y - jointPositions[axisIndex].y) * bisectorAxes[axisIndex].y +
      (point.z - jointPositions[axisIndex].z) * bisectorAxes[axisIndex].z,
    clampToPreviousAxis = (point, axisIndex) => {
      let axisDistance = bisectorOffset(point, axisIndex);
      if (axisDistance > 0) {
        point.addScaledVector(
          axisBeforeSegment(axisIndex),
          -axisDistance / axisBeforeSegment(axisIndex).dot(bisectorAxes[axisIndex]),
        );
      }
    },
    clampToForwardAxis = (point, axisIndex) => {
      let axisDistance = bisectorOffset(point, axisIndex);
      if (axisDistance < 0) {
        point.addScaledVector(jointAxes[axisIndex], -axisDistance / jointAxes[axisIndex].dot(bisectorAxes[axisIndex]));
      }
    },
    scratchPoint = new vector3Alias(),
    ringQuaternion = new quaternionAlias(),
    emitRing = (orientation, ringCenter, ringRadius, ringOptions) => {
      let depthScale = ringOptions.kD || 1,
        palmScale = ringOptions.kP || 1,
        ambientScale = ringOptions.ao || 1;
      for (let ringIndex = 0; ringIndex < fingerRingCount; ringIndex++) {
        let cosAngle = Math.cos(fingerRingAngles[ringIndex]),
          sinAngle = Math.sin(fingerRingAngles[ringIndex]),
          isTopRing = ringIndex >= 1 && ringIndex <= 7,
          isPadRing = ringIndex >= 2 && ringIndex <= 6,
          ringX = ringRadius * cosAngle,
          ringY =
            sinAngle > 0
              ? ringRadius * 0.96 * sinAngle * (isPadRing ? depthScale : 1 + (depthScale - 1) * 0.4)
              : ringRadius * 0.98 * sinAngle * palmScale;
        if (ringOptions.pad && isPadRing) {
          ringX += cosAngle * knucklePadOffset;
          ringY += sinAngle * knucklePadOffset;
        }
        ringX *= ringOptions.wx || 1;
        ringY *= ringOptions.wy || 1;
        scratchPoint.set(ringX, ringY, 0).applyQuaternion(orientation).add(ringCenter);
        if (ringOptions.a >= 0) {
          clampToPreviousAxis(scratchPoint, ringOptions.a);
        }
        if (ringOptions.b >= 0) {
          clampToForwardAxis(scratchPoint, ringOptions.b);
        }
        let ringColor = isTopRing ? palmTopColor : ringIndex >= 10 && ringIndex <= 14 ? palmShadowColor : palmMidColor,
          brightness = ambientScale;
        if (ringOptions.pad && isPadRing) {
          ringColor = padHighlightColor;
        } else if (ringOptions.patch && isPadRing) {
          ringColor = palmMidColor;
          brightness *= 0.9;
        }
        if ((ringOptions.pad && isTopRing && !isPadRing) || (ringOptions.edge && isTopRing)) {
          ringColor = grooveColor;
        }
        if (ringOptions.saddle && ringIndex >= 8) {
          ringColor = palmShadowColor;
          brightness *= 0.9;
        }
        if (ringOptions.stitch && isTopRing) {
          ringColor = stitchColor;
          brightness *= 0.8;
        }
        if (ringIndex === 0 || ringIndex === 8 || ringIndex === 9 || ringIndex === 15) {
          brightness *= 0.72;
        }
        if (ringIndex >= 9) {
          brightness *= ringOptions.aoP || 1;
        }
        tube.v(scratchPoint, ringColor, brightness);
      }
    };
  emitRing(
    jointQuaternions[0],
    scratchVec3.copy(jointPositions[0]).addScaledVector(rootAxis, -(fingerSpec.rootBack || 0.012) - 0.002),
    1e-5,
    {
      a: 0,
      b: -1,
      ao: fingerSpec.rootAo || 0.5,
    },
  );
  tube.collapse();
  emitRing(
    jointQuaternions[0],
    scratchVec3.copy(jointPositions[0]).addScaledVector(rootAxis, -(fingerSpec.rootBack || 0.012)),
    segmentRadii[0] * (fingerSpec.rootK || 1),
    {
      a: 0,
      b: -1,
      ao: fingerSpec.rootAo || 0.5,
      saddle: fingerSpec.saddle,
    },
  );
  for (let segmentIndex = 0; segmentIndex < 3; segmentIndex++) {
    for (let stationIndex = 0; stationIndex < 4; stationIndex++) {
      let stationFraction = stationIndex / 3;
      ringQuaternion.slerpQuaternions(
        jointQuaternions[segmentIndex],
        jointQuaternions[segmentIndex + 1],
        stationFraction,
      );
      emitRing(
        ringQuaternion,
        scratchVec3
          .copy(jointPositions[segmentIndex])
          .addScaledVector(
            stationIndex < 2 ? axisBeforeSegment(segmentIndex) : jointAxes[segmentIndex],
            (stationIndex - 1.5) * 4e-4,
          ),
        segmentRadii[segmentIndex],
        {
          a: stationFraction < 0.5 ? segmentIndex : -1,
          b: stationFraction < 0.5 ? -1 : segmentIndex,
          kD: 1 + bumpProfile[segmentIndex] * (stationIndex === 0 || stationIndex === 3 ? 0.55 : 1),
          patch: segmentIndex === patchSegment,
          saddle: fingerSpec.saddle && segmentIndex < 2,
          wx: segmentIndex === 2 ? 1 + (tipWidthScale - 1) * 0.5 : 1,
          wy: segmentIndex === 2 ? 1 + (tipHeightScale - 1) * 0.5 : 1,
          ao: segmentIndex === 0 && !fingerSpec.rootAo ? 0.62 + 0.1 * stationIndex : 1,
          aoP: stationIndex === 1 || stationIndex === 2 ? 0.55 : 0.8,
        },
      );
    }
    if (segmentIndex < 2)
      for (let jointIndex = 0; jointIndex < fingerJointStations.length; jointIndex++) {
        let jointStation = fingerJointStations[jointIndex],
          jointRadius =
            (segmentRadii[segmentIndex] +
              (segmentRadii[segmentIndex + 1] - segmentRadii[segmentIndex]) * jointStation) *
            (1 - 0.06 * Math.sin(Math.PI * jointStation));
        emitRing(
          jointQuaternions[segmentIndex + 1],
          scratchVec3
            .copy(jointPositions[segmentIndex])
            .addScaledVector(jointAxes[segmentIndex], segmentLengths[segmentIndex] * jointStation),
          jointRadius,
          {
            a: segmentIndex + 1,
            b: segmentIndex,
            pad: padFlags[segmentIndex] && (jointIndex === 2 || jointIndex === 3),
            edge: padFlags[segmentIndex] && (jointIndex === 1 || jointIndex === 4),
            saddle: fingerSpec.saddle && segmentIndex === 0,
            ao: segmentIndex === 0 && !fingerSpec.rootAo ? 0.86 + 0.14 * smoothstep01(0, 0.5, jointStation) : 1,
          },
        );
      }
    else {
      let tipRadius = segmentRadii[3],
        tipCapStart = segmentLengths[2] - tipRadius;
      emitRing(
        jointQuaternions[3],
        scratchVec3.copy(jointPositions[2]).addScaledVector(jointAxes[2], segmentLengths[2] * 0.2),
        segmentRadii[2] * 0.97,
        {
          a: -1,
          b: 2,
          stitch: 1,
          wx: tipWidthScale,
          wy: tipHeightScale,
        },
      );
      emitRing(
        jointQuaternions[3],
        scratchVec3.copy(jointPositions[2]).addScaledVector(jointAxes[2], segmentLengths[2] * 0.42),
        (segmentRadii[2] + tipRadius) * 0.5,
        {
          a: -1,
          b: 2,
          kP: 1.08,
          wx: tipWidthScale,
          wy: tipHeightScale,
        },
      );
      for (let capAngle of [0, 0.6, 1.05, 1.36])
        emitRing(
          jointQuaternions[3],
          scratchVec3
            .copy(jointPositions[2])
            .addScaledVector(jointAxes[2], tipCapStart + tipRadius * 1.08 * Math.sin(capAngle)),
          tipRadius * Math.cos(capAngle),
          {
            a: -1,
            b: -1,
            kP: 1.06,
            wx: tipWidthScale,
            wy: tipHeightScale,
          },
        );
      emitRing(
        jointQuaternions[3],
        scratchVec3.copy(jointPositions[2]).addScaledVector(jointAxes[2], tipCapStart + tipRadius * 1.08),
        1e-5,
        { a: -1, b: -1 },
      );
      tube.collapse();
    }
  }
  return tube.geo();
}
var yawQuaternion = (yaw) => new quaternionAlias().setFromAxisAngle(new vector3Alias(0, 1, 0), yaw),
  pitchQuaternion = (pitch) => new quaternionAlias().setFromAxisAngle(new vector3Alias(1, 0, 0), pitch);
function buildFingerFromSpec(fingerRoot, jointAngles) {
  let jointQuaternions = [yawQuaternion(jointAngles[3] || 0)];
  for (let jointIndex = 0; jointIndex < 3; jointIndex++)
    jointQuaternions.push(jointQuaternions[jointIndex].clone().multiply(pitchQuaternion(-jointAngles[jointIndex])));
  return buildFingerTube({
    base: new vector3Alias(fingerRoot.base[0], fingerRoot.base[1], fingerRoot.base[2]),
    qs: jointQuaternions,
    len: fingerRoot.len,
    rad: fingerRoot.rad,
  });
}
function segmentOrientationQuaternion(segmentDirection, referenceUp) {
  let backwardAxis = segmentDirection.clone().negate(),
    rightAxis = new vector3Alias().crossVectors(referenceUp, backwardAxis);
  if (rightAxis.lengthSq() < 1e-6) {
    rightAxis.set(1, 0, 0);
  }
  rightAxis.normalize();
  let upAxis = new vector3Alias().crossVectors(backwardAxis, rightAxis);
  return new quaternionAlias().setFromRotationMatrix(new matrix4Alias().makeBasis(rightAxis, upAxis, backwardAxis));
}
function buildThumbTube(thumbDirections) {
  let directions = thumbDirections.map((direction) =>
      new vector3Alias(direction[0], direction[1], direction[2]).normalize(),
    ),
    referenceUp = new vector3Alias(-0.72, 0.69, 0),
    jointQuaternions = [],
    spreadAxis = directions[2].clone().sub(directions[0]);
  if (spreadAxis.length() > 0.12) {
    referenceUp.multiplyScalar(0.25).addScaledVector(spreadAxis.normalize(), -1);
  }
  for (let segmentIndex = 0; segmentIndex < 3; segmentIndex++)
    jointQuaternions.push(segmentOrientationQuaternion(directions[segmentIndex], referenceUp));
  return (
    jointQuaternions.unshift(jointQuaternions[0].clone()),
    buildFingerTube({
      base: new vector3Alias(-0.028, -0.007, -0.014),
      qs: jointQuaternions,
      len: [0.044, 0.031, 0.026],
      rad: [0.0165, 0.0118, 0.011, 0.01],
      pads: [0, 1, 0],
      patchJ: 2,
      bump: [0, 0.2, 0.2],
      tipW: 1.12,
      tipH: 0.86,
      saddle: 1,
      rootBack: 0.01,
      rootK: 0.72,
      rootAo: 0.9,
    })
  );
}
var fingerRootCenterHeight = 0.006,
  palmCrestHeightAt = (lateralPosition) => -0.0975 + 0.0125 * Math.pow((lateralPosition + 0.008) / 0.04, 2),
  palmTopHeightAt = (lateralPosition) => palmCrestHeightAt(lateralPosition) + 0.006,
  palmHalfWidthAt = (station) => 0.029 + 0.014 * smoothstep01(0.05, 0.85, station),
  palmUpperHalfHeightAt = (station) => 0.0185 - 0.0065 * smoothstep01(0.1, 1, station),
  palmLowerHalfHeightAt = (station) =>
    0.0185 + 0.003 * Math.sin(Math.PI * unitClamp(station * 1.6)) - 0.0055 * smoothstep01(0.3, 1, station);
function fingerTopSurfaceHeightAt(lateralPosition, surfaceHeight) {
  let station = unitClamp(
      (fingerRootCenterHeight - surfaceHeight) / (fingerRootCenterHeight - palmTopHeightAt(lateralPosition)),
    ),
    normalizedLateral = Math.min(0.999, Math.abs(lateralPosition / palmHalfWidthAt(station)));
  return palmUpperHalfHeightAt(station) * Math.pow(1 - Math.pow(normalizedLateral, 2.5), 0.4);
}
function fingerPadSurfaceHeightAt(lateralPosition, surfaceHeight) {
  let station = unitClamp(
      (fingerRootCenterHeight - surfaceHeight) / (fingerRootCenterHeight - palmTopHeightAt(lateralPosition)),
    ),
    halfWidth = palmHalfWidthAt(station),
    normalizedLateral = Math.min(0.999, Math.abs(lateralPosition / halfWidth));
  return (
    palmLowerHalfHeightAt(station) *
    Math.pow(1 - Math.pow(normalizedLateral, 2.5), 0.4) *
    (1 + 0.14 * Math.max(0, lateralPosition / halfWidth) * Math.sin(Math.PI * station))
  );
}
function buildPalmGeometry() {
  let tube = new RingTubeBuilder(24),
    vertexPosition = new vector3Alias(),
    stationRows = [
      [0, 0, 1, 1],
      [0.1, 0, 1, 1],
      [0.22, 0, 1, 1],
      [0.36, 0, 1, 1],
      [0.5, 0, 1, 1],
      [0.64, 0, 1, 1],
      [0.77, 0, 1, 1],
      [0.89, 0, 1, 1],
      [1, 0, 1, 1],
      [1, -0.005, 0.8, 1],
      [1, -0.009, 0.45, 0.985],
      [1, -0.0105, 0.04, 0.97],
    ];
  for (let [station, heightOffset, heightScale, widthScale] of stationRows) {
    let halfWidth = palmHalfWidthAt(station) * widthScale,
      upperHalfHeight = palmUpperHalfHeightAt(station) * heightScale,
      lowerHalfHeight = palmLowerHalfHeightAt(station) * heightScale;
    for (let ringIndex = 0; ringIndex < 24; ringIndex++) {
      let ringAngle = ((ringIndex + 0.5) / 24) * Math.PI * 2,
        cosAngle = Math.cos(ringAngle),
        sinAngle = Math.sin(ringAngle),
        positionX = halfWidth * signedPower(cosAngle, 0.8),
        positionY =
          sinAngle >= 0
            ? upperHalfHeight * signedPower(sinAngle, 0.8)
            : lowerHalfHeight *
              signedPower(sinAngle, 0.8) *
              (1 + 0.14 * Math.max(0, positionX / halfWidth) * Math.sin(Math.PI * station));
      vertexPosition.set(
        positionX,
        positionY,
        fingerRootCenterHeight + (palmTopHeightAt(positionX) - fingerRootCenterHeight) * station + heightOffset,
      );
      let vertexColor = sinAngle > 0.3 ? palmTopColor : sinAngle < -0.3 ? palmShadowColor : palmMidColor,
        brightness = 1;
      if (station === 0.1 && sinAngle > 0.3) {
        vertexColor = stitchColor;
        brightness = 0.75;
      }
      if (heightOffset < 0) {
        vertexColor = palmMidColor;
        brightness = 0.7 + heightOffset * 30;
      }
      if (sinAngle < -0.3) {
        brightness *= 0.82 + 0.18 * Math.abs(cosAngle);
      }
      tube.v(vertexPosition, vertexColor, brightness);
    }
  }
  return tube.geo();
}
function buildThumbWebGeometry(thumbDirection) {
  let tube = new RingTubeBuilder(12),
    webVertex = new vector3Alias(),
    rootPoint = new vector3Alias(),
    tipPoint = new vector3Alias(),
    spanAxis = new vector3Alias(),
    sideAxis = new vector3Alias(),
    downAxis = new vector3Alias(thumbDirection.x, thumbDirection.y, thumbDirection.z - 1).normalize(),
    stationValues = [-0.12, 0, 0.2, 0.4, 0.6, 0.78, 0.9];
  for (let stationIndex = 0; stationIndex < stationValues.length; stationIndex++) {
    let station = stationValues[stationIndex],
      isEndStation = stationIndex === 0 || stationIndex === stationValues.length - 1;
    rootPoint.set(-0.028, -0.007, -0.014).addScaledVector(thumbDirection, 0.044 * station);
    tipPoint.set(-0.03, -0.003, -0.022 - 0.06 * station);
    spanAxis.subVectors(rootPoint, tipPoint);
    let halfSpan = spanAxis.length() * 0.5 + 0.005;
    spanAxis.normalize();
    sideAxis.crossVectors(spanAxis, downAxis).normalize();
    let halfThickness = isEndStation ? 1e-5 : 0.0085 * (1 - 0.55 * station),
      halfWidth = isEndStation ? 1e-5 : halfSpan * (1 - 0.3 * station * station);
    for (let ringIndex = 0; ringIndex < 12; ringIndex++) {
      let ringAngle = ((ringIndex + 0.5) / 12) * Math.PI * 2,
        cosAngle = Math.cos(ringAngle),
        sinAngle = Math.sin(ringAngle);
      webVertex
        .copy(rootPoint)
        .add(tipPoint)
        .multiplyScalar(0.5)
        .addScaledVector(spanAxis, cosAngle * halfWidth)
        .addScaledVector(sideAxis, sinAngle * halfThickness);
      let isUnderside = sideAxis.y * sinAngle < 0;
      tube.v(webVertex, isUnderside ? palmShadowColor : palmTopColor, isUnderside ? 0.85 : 0.92);
    }
    if (isEndStation) {
      tube.collapse();
    }
  }
  let webGeometry = tube.geo(),
    positions = webGeometry.attributes.position,
    triangleIndices = webGeometry.index.array,
    signedVolume = 0;
  for (let triangleIndex = 0; triangleIndex < triangleIndices.length; triangleIndex += 3) {
    rootPoint.fromBufferAttribute(positions, triangleIndices[triangleIndex]);
    tipPoint.fromBufferAttribute(positions, triangleIndices[triangleIndex + 1]);
    webVertex.fromBufferAttribute(positions, triangleIndices[triangleIndex + 2]);
    signedVolume += rootPoint.dot(tipPoint.cross(webVertex));
  }
  if (signedVolume < 0) {
    for (let triangleIndex = 0; triangleIndex < triangleIndices.length; triangleIndex += 3) {
      let swappedIndex = triangleIndices[triangleIndex + 1];
      triangleIndices[triangleIndex + 1] = triangleIndices[triangleIndex + 2];
      triangleIndices[triangleIndex + 2] = swappedIndex;
    }
    webGeometry.computeVertexNormals();
  }
  return webGeometry;
}
function mirrorGeometryX(geometry) {
  if ((geometry.scale(-1, 1, 1), !geometry.index)) {
    let vertexCount = geometry.attributes.position.count,
      identityIndices = new Uint32Array(vertexCount);
    for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) identityIndices[vertexIndex] = vertexIndex;
    geometry.setIndex(new THREE.BufferAttribute(identityIndices, 1));
  }
  let indices = geometry.index.array;
  for (let triangleIndex = 0; triangleIndex < indices.length; triangleIndex += 3) {
    let secondIndex = indices[triangleIndex + 1];
    indices[triangleIndex + 1] = indices[triangleIndex + 2];
    indices[triangleIndex + 2] = secondIndex;
  }
  return geometry;
}
export function buildGlovedHand(handSpec) {
  let fabricGeometries = [],
    debugParts = handSpec.debugParts || null,
    addPart = (partName, geometry) => (
      fabricGeometries.push(geometry), debugParts && debugParts.push([partName, geometry]), geometry
    );
  addPart('palm', buildPalmGeometry());
  {
    let guardStations = [];
    for (let stationIndex = 0; stationIndex <= 30; stationIndex++) guardStations.push(-1 + stationIndex / 15);
    addPart(
      'guard',
      buildParametricSurface(
        guardStations,
        [-1, -0.9, -0.5, 0, 0.5, 0.9, 1],
        (lateralStation, heightStation, point) => {
          let lateralPosition = -5e-4 + lateralStation * 0.0405,
            surfaceHeight = palmCrestHeightAt(lateralPosition) + 0.0045 - heightStation * 0.011,
            edgeShade = Math.min(edgeDarkeningFactor(lateralStation), edgeDarkeningFactor(heightStation)),
            knuckleSum = 0;
          for (let fingerIndex = 0; fingerIndex < 4; fingerIndex++) {
            let knuckleOffset = (lateralPosition - fingerRootSpecs[fingerIndex].base[0]) / 0.0058;
            knuckleSum += (fingerIndex === 3 ? 0.8 : 1) * Math.exp(-knuckleOffset * knuckleOffset);
          }
          knuckleSum = Math.min(1, knuckleSum) * (1 - 0.55 * heightStation * heightStation);
          point.set(
            lateralPosition,
            fingerTopSurfaceHeightAt(lateralPosition, surfaceHeight) +
              (edgeShade < 0 ? (heightStation > 0.95 ? -0.008 : -0.003) : (0.0016 + 0.006 * knuckleSum) * edgeShade),
            surfaceHeight,
          );
          let shadeScale = edgeShade < 0 ? 0.6 : 0.85 + 1.3 * knuckleSum;
          return [guardBarColor[0] * shadeScale, guardBarColor[1] * shadeScale, guardBarColor[2] * shadeScale];
        },
      ),
    );
  }
  for (let padIndex = 0; padIndex < 3; padIndex++)
    addPart(
      'bar',
      buildDomeSurfacePatch(
        0.001,
        -0.034 - padIndex * 0.015,
        0.023 + padIndex * 0.0025,
        0.0052,
        0.0019,
        padHighlightColor,
        fingerTopSurfaceHeightAt,
      ),
    );
  addPart(
    'seam',
    buildDomeSurfacePatch(
      0,
      -0.0225,
      0.027,
      0.0013,
      9e-4,
      stitchColor.map((channelValue) => channelValue * 0.8),
      fingerTopSurfaceHeightAt,
      null,
      false,
      tubeStationOffsets,
      [-1, 0, 1].map((stationValue) => stationValue * 0.9),
    ),
  );
  addPart(
    'heelPad',
    buildDomeSurfacePatch(0.013, -0.03, 0.0135, 0.017, 0.0017, padHighlightColor, fingerPadSurfaceHeightAt, null, true),
  );
  let fingerGeometries = [];
  for (let fingerIndex = 0; fingerIndex < 4; fingerIndex++) {
    if (fingerIndex === 0 && handSpec.indexPoses) {
      for (let fingerPose of handSpec.indexPoses)
        fingerGeometries.push(buildFingerFromSpec(fingerRootSpecs[0], fingerPose));
      continue;
    }
    addPart('finger' + fingerIndex, buildFingerFromSpec(fingerRootSpecs[fingerIndex], handSpec.fingers[fingerIndex]));
  }
  addPart('thumb', buildThumbTube(handSpec.thumb));
  addPart(
    'web',
    buildThumbWebGeometry(
      new vector3Alias(handSpec.thumb[0][0], handSpec.thumb[0][1], handSpec.thumb[0][2]).normalize(),
    ),
  );
  let forearmDirection = new vector3Alias(handSpec.forearm[0], handSpec.forearm[1], handSpec.forearm[2]).normalize(),
    sleeveLength = handSpec.sleeve || 0.36,
    sleevePivotOffset = 0.022,
    forearmOrientation = new quaternionAlias().setFromUnitVectors(new vector3Alias(0, 0, 1), forearmDirection),
    identityQuaternion = new quaternionAlias(),
    scratchQuaternion = new quaternionAlias(),
    bendAlongForearm = (point) => (
      scratchQuaternion.slerpQuaternions(identityQuaternion, forearmOrientation, smoothstep01(0.002, 0.042, point.z)),
      (point.z -= sleevePivotOffset),
      point.applyQuaternion(scratchQuaternion),
      (point.z += sleevePivotOffset),
      point
    );
  {
    let cuffTube = new RingTubeBuilder(24),
      cuffVertex = new vector3Alias(),
      cuffRings = [
        [-0.0085, -0.0015, cuffRimColor, 0.6],
        [-0.009, 0.0022, cuffRimColor, 1.3],
        [-0.006, 0.0026, cuffRimColor, 1.3],
        [-0.0052, 0.002, ribKnitColor, 0.75],
        [0.004, 0.0014, ribKnitColor, 1],
        [0.011, 0.0016, ribKnitColor, 0.7],
        [0.0122, 0.003, cuffRimColor, 1.2],
        [0.0305, 0.0032, cuffRimColor, 1.2],
        [0.0317, 0.0018, ribKnitColor, 0.7],
        [0.04, 0.002, ribKnitColor, 1],
        [0.054, 0.0024, ribKnitColor, 1],
        [0.058, 0.0026, stitchColor, 0.7],
        [0.058, -0.004, ribKnitColor, 0.4],
      ];
    for (let [ringPosition, ringOffset, ringColor, brightness] of cuffRings)
      for (let ringIndex = 0; ringIndex < 24; ringIndex++) {
        let ringAngle = ((ringIndex + 0.5) / 24) * Math.PI * 2,
          sinAngle = Math.sin(ringAngle);
        cuffTube.v(
          bendAlongForearm(
            cuffVertex.set(
              (0.0296 + ringOffset) * signedPower(Math.cos(ringAngle), 0.8),
              (sinAngle >= 0 ? 0.0185 + ringOffset : 0.0204 + ringOffset) * signedPower(sinAngle, 0.8),
              ringPosition,
            ),
          ),
          ringColor,
          brightness,
        );
      }
    addPart('cuff', cuffTube.geo(true));
  }
  addPart(
    'strapTab',
    buildDomeSurfacePatch(
      0.009,
      0.0215,
      0.0135,
      0.0076,
      0.0017,
      (uStation) => (uStation > 0.55 ? stitchColor.map((channelValue) => channelValue * 0.75) : [9, 9, 9.6]),
      (lateralPosition) =>
        0.0217 * Math.pow(1 - Math.pow(Math.min(0.999, Math.abs(lateralPosition / 0.0328)), 2.5), 0.4),
      bendAlongForearm,
    ),
  );
  addPart(
    'pullTab',
    buildDomeSurfacePatch(0.003, 0.004, 0.0065, 0.0115, 0.0022, pullTabColor, () => 0.022, bendAlongForearm, true),
  );
  {
    let sleeveAngles = [];
    for (let angleIndex = 0; angleIndex < 24; angleIndex++) {
      sleeveAngles.push(angleIndex * 15);
      if (angleIndex === 4 || angleIndex === 16) {
        sleeveAngles.push(angleIndex * 15 + 11.5);
      }
      if (angleIndex === 5 || angleIndex === 17) {
        sleeveAngles.push(angleIndex * 15 + 3.5);
      }
    }
    sleeveAngles.sort((firstAngle, secondAngle) => firstAngle - secondAngle);
    let ringCount = sleeveAngles.length,
      firstSeamIndex = sleeveAngles.indexOf(75),
      secondSeamIndex = sleeveAngles.indexOf(255),
      sleeveTube = new RingTubeBuilder(ringCount),
      sleeveVertex = new vector3Alias(),
      sleeveEnd = 0.04 + sleeveLength,
      sleeveProfile = [
        [0.0415, 0],
        [0.04, 1],
        [0.044, 2],
        [0.049, 3],
        [0.055, 3],
        [0.061, 3],
        [0.0655, 4],
        [0.0685, 5],
      ],
      profileStations = [0.1415, 0.143, 0.157, 0.1582, 0.1662, 0.1674, 0.181, 0.1825],
      ringStations = profileStations.slice(),
      // Ring spacing along the sleeve in hand space. The rifle keeps the default; a hand built for a scaled
      // group (the pistol's) passes a wider step so its sleeve keeps the rifle's on-screen ring density.
      extraRingCount = Math.ceil((sleeveEnd - 0.074) / (handSpec.sleeveRingStep || 0.0052));
    for (let ringIndex = 0; ringIndex <= extraRingCount; ringIndex++) {
      let ringStation = 0.074 + ((sleeveEnd - 0.074) * ringIndex) / extraRingCount;
      profileStations.some((existingStation) => Math.abs(existingStation - ringStation) < 0.0016) ||
        ringStations.push(ringStation);
    }
    ringStations.sort((firstStation, secondStation) => firstStation - secondStation);
    for (let station of ringStations) sleeveProfile.push([station, 6]);
    let vertexCount = 0;
    for (let [station, profileKind] of sleeveProfile)
      for (let ringIndex = 0; ringIndex < ringCount; ringIndex++) {
        let ringAngle = (sleeveAngles[ringIndex] * Math.PI) / 180,
          ringRadius,
          brightness = 1,
          ringColor = wristBandDarkColor;
        if (profileKind === 0) {
          ringRadius = 0.0292;
          brightness = 0.4;
        } else if (profileKind === 1) {
          ringRadius = 0.0372;
          brightness = 1.15;
        } else if (profileKind === 2) {
          ringRadius = 0.0377;
          brightness = 1.1;
        } else if (profileKind === 3) {
          let ribWave = Math.cos(ringAngle * 12);
          ringRadius = 0.0368 + 0.0012 * ribWave;
          brightness = 0.62 + 0.26 * ribWave;
        } else if (profileKind === 4) {
          ringRadius = 0.0356;
          brightness = 0.55;
        } else if (profileKind === 5) {
          ringRadius = 0.038;
          brightness = 0.9;
        } else {
          let cuffFade = (station - 0.0685) / (sleeveEnd - 0.0685),
            cuffBulge = 0.0048 * Math.exp(-Math.pow((cuffFade - 0.13) / 0.11, 2)),
            cuffTaper = 0.0048 * smoothstep01(0.62, 0.85, cuffFade),
            knitPattern =
              Math.pow(
                Math.abs(
                  Math.sin(
                    (Math.PI * station) / 0.027 + 1.7 * Math.sin(ringAngle + 0.5) + 0.8 * Math.sin(2 * ringAngle + 1.3),
                  ),
                ),
                0.6,
              ) *
                2 -
              1.25,
            knitPatternSecondary =
              Math.pow(
                Math.abs(
                  Math.sin(
                    (Math.PI * station) / 0.034 + 1.9 * Math.sin(ringAngle - 0.8) + 0.7 * Math.sin(2 * ringAngle),
                  ),
                ),
                0.6,
              ) *
                2 -
              1.25,
            wrinklePattern =
              Math.sin(station * 40 + 2 * Math.sin(ringAngle * 2 + 1)) + 0.6 * Math.sin(3 * ringAngle + station * 25);
          ringRadius =
            0.0405 +
            0.012 * Math.pow(cuffFade, 0.85) +
            0.0025 * Math.exp(-Math.pow((station - 0.082) / 0.012, 2)) +
            cuffBulge * knitPattern +
            cuffTaper * knitPatternSecondary +
            0.0016 * wrinklePattern;
          brightness =
            0.78 +
            0.26 *
              smoothstep01(
                -1.1,
                0.5,
                (cuffBulge * knitPattern + cuffTaper * knitPatternSecondary) / (cuffBulge + cuffTaper + 8e-4),
              ) +
            0.04 * wrinklePattern;
          let noiseSample = sleeveNoiseHash(vertexCount);
          if (station > 0.1575 && station < 0.167) {
            ringColor = wristBandMidColor;
            brightness *= 0.85 + 0.25 * noiseSample;
          } else if (station > 0.1425 && station < 0.1815) {
            ringColor = wristBandLightColor;
            brightness *= 0.78 + 0.3 * noiseSample;
          }
        }
        if (profileKind > 0) {
          if (ringIndex === firstSeamIndex || ringIndex === secondSeamIndex) {
            ringRadius += 0.0019;
            brightness *= 1.3;
          } else if (Math.abs(ringIndex - firstSeamIndex) === 1 || Math.abs(ringIndex - secondSeamIndex) === 1) {
            brightness *= 0.52;
          }
        }
        sleeveVertex.set(Math.cos(ringAngle) * ringRadius, Math.sin(ringAngle) * ringRadius * 0.84, station);
        sleeveTube.v(sleeveVertex, ringColor, brightness);
        vertexCount++;
      }
    for (let ringIndex = 0; ringIndex < ringCount; ringIndex++)
      sleeveTube.v(sleeveVertex.set(0, 0, sleeveEnd + 0.006), wristBandDarkColor, 0.3);
    sleeveTube.collapse();
    let sleeveGeometry = sleeveTube.geo(true);
    sleeveGeometry.applyMatrix4(
      new matrix4Alias()
        .makeTranslation(0, 0, sleevePivotOffset)
        .multiply(new matrix4Alias().makeRotationFromQuaternion(forearmOrientation))
        .multiply(new matrix4Alias().makeTranslation(0, 0, -sleevePivotOffset)),
    );
    addPart('sleeve', sleeveGeometry);
  }
  let handParts = {
    fabric: mergeGeometriesList(fabricGeometries),
    rubber: null,
    index: fingerGeometries.length ? fingerGeometries : null,
    knuckle: fingerRootSpecs[0].base.slice(),
  };
  return (
    handSpec.mirror &&
      (mirrorGeometryX(handParts.fabric),
      handParts.index && handParts.index.forEach(mirrorGeometryX),
      (handParts.knuckle[0] *= -1)),
    handParts
  );
}
var weaponMarkingRects = {
    model: [8, 8, 330, 84],
    maker: [8, 100, 560, 40],
    cal: [8, 146, 560, 40],
    prop: [8, 192, 700, 40],
    safe: [8, 240, 90, 34],
    semi: [110, 240, 90, 34],
    auto: [212, 240, 90, 34],
    rack: [8, 290, 300, 110],
    warn: [330, 290, 420, 110],
    optic: [580, 8, 300, 60],
    light: [580, 76, 300, 60],
    dots: [320, 240, 60, 34],
    r2: [8, 420, 56, 40],
    r4: [72, 420, 56, 40],
    r6: [136, 420, 56, 40],
    r8: [200, 420, 56, 40],
    r10: [264, 420, 56, 40],
    r12: [328, 420, 56, 40],
  },
  markingsCanvasWidth = 1024,
  markingsCanvasHeight = 512;
function drawWeaponMarkingsAtlas() {
  let atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = markingsCanvasWidth;
  atlasCanvas.height = markingsCanvasHeight;
  let context = atlasCanvas.getContext('2d');
  context.clearRect(0, 0, markingsCanvasWidth, markingsCanvasHeight);
  context.textBaseline = 'middle';
  let drawMarking = (markingKey, text, font, fillColor, textAlign = 'left') => {
      let [rectX, rectY, rectWidth, rectHeight] = weaponMarkingRects[markingKey];
      context.font = font;
      context.fillStyle = fillColor;
      context.textAlign = textAlign;
      context.fillText(
        text,
        textAlign === 'left' ? rectX + 2 : rectX + rectWidth / 2,
        rectY + rectHeight / 2 + 1,
        rectWidth - 4,
      );
    },
    displayFont = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif',
    monoFont = '"IBM Plex Mono", "Courier New", monospace',
    headingFont = '"Big Shoulders Display", "Barlow Condensed", Impact, sans-serif',
    markingColor = 'rgba(196,198,194,0.92)';
  drawMarking('model', 'PAC-9', `700 78px ${headingFont}`, markingColor);
  drawMarking('maker', 'LONGSHORE ARMS WORKS  \xB7  SALTLINE', `600 30px ${displayFont}`, markingColor);
  drawMarking('cal', 'CAL 5.8\xD740   SN PA-004217', `500 27px ${monoFont}`, markingColor);
  drawMarking('prop', 'PROPERTY OF PORT AUTHORITY \u2014 BERTH 4 ARMOURY', `600 28px ${displayFont}`, markingColor);
  drawMarking('safe', 'S', `700 30px ${displayFont}`, markingColor, 'center');
  drawMarking('semi', '1', `700 30px ${displayFont}`, markingColor, 'center');
  drawMarking('auto', 'A', `700 30px ${displayFont}`, 'rgba(205,60,40,0.95)', 'center');
  drawMarking('rack', 'B4-07', `800 104px ${headingFont}`, 'rgba(214,206,170,0.9)', 'center');
  for (let railNumber of [2, 4, 6, 8, 10, 12])
    drawMarking('r' + railNumber, 'T' + railNumber, `600 30px ${monoFont}`, 'rgba(190,192,188,0.85)', 'center');
  drawMarking('optic', 'HX-2 REFLEX', `700 44px ${displayFont}`, markingColor, 'center');
  drawMarking('light', '900 LM  IPX8', `600 40px ${displayFont}`, markingColor, 'center');
  {
    let [rectX, rectY] = weaponMarkingRects.warn;
    context.fillStyle = markingColor;
    context.textAlign = 'left';
    context.font = `600 24px ${displayFont}`;
    ['WARNING \u2014 CLEAR CHAMBER BEFORE', 'STOWAGE. AUTHORISED BREACH', 'PERSONNEL ONLY. PA-REG 44/7'].forEach(
      (warningLine, lineIndex) => context.fillText(warningLine, rectX + 2, rectY + 20 + lineIndex * 34),
    );
  }
  {
    // No effect today: the dots rect's width is destructured beside its x, y and height but never read;
    // both indicator dots are placed from the rect's left edge (kept by
    // DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    let [rectX, rectY, rectWidth, rectHeight] = weaponMarkingRects.dots;
    context.fillStyle = markingColor;
    context.beginPath();
    context.arc(rectX + 12, rectY + rectHeight / 2, 7, 0, 7);
    context.fill();
    context.fillStyle = 'rgba(205,60,40,0.95)';
    context.beginPath();
    context.arc(rectX + 40, rectY + rectHeight / 2, 7, 0, 7);
    context.fill();
  }
  context.globalCompositeOperation = 'destination-out';
  let randomSeed = 7,
    nextRandom = () => ((randomSeed = (randomSeed * 16807) % 2147483647), randomSeed / 2147483647);
  for (let speckIndex = 0; speckIndex < 2600; speckIndex++) {
    context.fillStyle = `rgba(0,0,0,${0.25 + nextRandom() * 0.6})`;
    let speckSize = nextRandom() < 0.9 ? 1 + nextRandom() * 1.5 : 2 + nextRandom() * 5;
    context.fillRect(
      nextRandom() * markingsCanvasWidth,
      nextRandom() * markingsCanvasHeight,
      speckSize,
      speckSize * (0.4 + nextRandom()),
    );
  }
  let markingsTexture = new THREE.CanvasTexture(atlasCanvas);
  return (
    (markingsTexture.colorSpace = THREE.SRGBColorSpace),
    (markingsTexture.anisotropy = 8),
    (markingsTexture.generateMipmaps = true),
    (markingsTexture.minFilter = THREE.LinearMipmapLinearFilter),
    markingsTexture
  );
}
export function createWeaponMarkingsMesh(markingSpecs) {
  let positions = [],
    textureCoordinates = [],
    normals = [],
    indices = [];
  for (let [markingKey, positionX, positionY, positionZ, markingHeight, side, rotation = 0] of markingSpecs) {
    let [rectX, rectY, rectWidth, rectHeight] = weaponMarkingRects[markingKey],
      markingWidth = (markingHeight * rectWidth) / rectHeight,
      textureLeft = rectX / markingsCanvasWidth,
      textureRight = (rectX + rectWidth) / markingsCanvasWidth,
      textureTop = 1 - rectY / markingsCanvasHeight,
      textureBottom = 1 - (rectY + rectHeight) / markingsCanvasHeight,
      firstVertexIndex = positions.length / 3,
      quadCorners;
    if (
      (side === 'L'
        ? (quadCorners = [
            [positionX, positionY - markingHeight / 2, -(positionZ + markingWidth / 2)],
            [positionX, positionY - markingHeight / 2, -(positionZ - markingWidth / 2)],
            [positionX, positionY + markingHeight / 2, -(positionZ - markingWidth / 2)],
            [positionX, positionY + markingHeight / 2, -(positionZ + markingWidth / 2)],
          ])
        : side === 'R'
          ? (quadCorners = [
              [positionX, positionY - markingHeight / 2, -(positionZ - markingWidth / 2)],
              [positionX, positionY - markingHeight / 2, -(positionZ + markingWidth / 2)],
              [positionX, positionY + markingHeight / 2, -(positionZ + markingWidth / 2)],
              [positionX, positionY + markingHeight / 2, -(positionZ - markingWidth / 2)],
            ])
          : (quadCorners = [
              [positionX - markingWidth / 2, positionY, -(positionZ - markingHeight / 2)],
              [positionX + markingWidth / 2, positionY, -(positionZ - markingHeight / 2)],
              [positionX + markingWidth / 2, positionY, -(positionZ + markingHeight / 2)],
              [positionX - markingWidth / 2, positionY, -(positionZ + markingHeight / 2)],
            ]),
      rotation)
    ) {
      let cosRotation = Math.cos(rotation),
        sinRotation = Math.sin(rotation),
        pivotY = positionY,
        pivotZ = -positionZ;
      for (let corner of quadCorners) {
        let deltaY = corner[1] - pivotY,
          deltaZ = corner[2] - pivotZ;
        corner[1] = pivotY + deltaY * cosRotation - deltaZ * sinRotation;
        corner[2] = pivotZ + deltaY * sinRotation + deltaZ * cosRotation;
      }
    }
    for (let corner of quadCorners) positions.push(corner[0], corner[1], corner[2]);
    textureCoordinates.push(
      textureLeft,
      textureBottom,
      textureRight,
      textureBottom,
      textureRight,
      textureTop,
      textureLeft,
      textureTop,
    );
    let faceNormal = side === 'L' ? [-1, 0, 0] : side === 'R' ? [1, 0, 0] : [0, 1, 0];
    for (let vertexIndex = 0; vertexIndex < 4; vertexIndex++) normals.push(faceNormal[0], faceNormal[1], faceNormal[2]);
    indices.push(
      firstVertexIndex,
      firstVertexIndex + 1,
      firstVertexIndex + 2,
      firstVertexIndex,
      firstVertexIndex + 2,
      firstVertexIndex + 3,
    );
  }
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(textureCoordinates, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  let markingsMaterial = new THREE.MeshStandardMaterial({
      map: drawWeaponMarkingsAtlas(),
      transparent: true,
      roughness: 0.62,
      metalness: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide,
    }),
    markingsMesh = new THREE.Mesh(geometry, markingsMaterial);
  return ((markingsMesh.renderOrder = 2), markingsMesh);
}
export function createReflexSightLens(windowOutline, lensOffset) {
  let shape = new THREE.Shape();
  windowOutline.forEach((point, pointIndex) =>
    pointIndex ? shape.lineTo(point[0], point[1]) : shape.moveTo(point[0], point[1]),
  );
  shape.closePath();
  let lensGeometry = new THREE.ShapeGeometry(shape);
  lensGeometry.translate(0, 0, -lensOffset);
  {
    let minX = 1e9,
      maxX = -1e9,
      minY = 1e9,
      maxY = -1e9;
    for (let point of windowOutline) {
      minX = Math.min(minX, point[0]);
      maxX = Math.max(maxX, point[0]);
      minY = Math.min(minY, point[1]);
      maxY = Math.max(maxY, point[1]);
    }
    let positions = lensGeometry.attributes.position,
      textureCoordinates = lensGeometry.attributes.uv;
    for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++)
      textureCoordinates.setXY(
        vertexIndex,
        (positions.getX(vertexIndex) - minX) / (maxX - minX),
        (positions.getY(vertexIndex) - minY) / (maxY - minY),
      );
  }
  let lensMaterial = new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uBright: { value: 7 },
        uSun: { value: sunLight.dir.clone() },
        uSunCol: { value: sunLight.color.clone() },
        uZen: { value: skyColors.zenith.clone() },
        uHor: { value: skyColors.horizonAway.clone() },
        uTilt: { value: 0.1 },
      },
      vertexShader: `
      varying vec3 vView, vFwd, vRight, vUp, vWPos, vWN; varying vec2 vUv;
      uniform float uTilt;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = mv.xyz;
        vFwd = (modelViewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz; vRight = (modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz; vUp = (modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vWN = normalize(mat3(modelMatrix) * normalize(vec3(0.0, -uTilt, 1.0)));   // real sights tilt the glass a few degrees
        gl_Position = projectionMatrix * mv;
      }`,
      fragmentShader: `
      varying vec3 vView, vFwd, vRight, vUp, vWPos, vWN; varying vec2 vUv;
      uniform float uBright; uniform vec3 uSun, uSunCol, uZen, uHor;
      void main(){
        vec3 d = normalize(vView), fw = normalize(vFwd);
        float k = max(dot(d, fw), 1e-3);
        vec2 a = vec2(dot(d, normalize(vRight)), dot(d, normalize(vUp))) / k;      // tangent of the angle off the bore axis
        float r = length(a), px = max(fwidth(r), 1e-5);
        float dotR = max(0.0011, px * 0.9), ringW = max(0.00045, px * 0.6);
        float dotI = 1.0 - smoothstep(dotR - px, dotR + px, r);
        float ring = 1.0 - smoothstep(ringW - px * 0.5, ringW + px, abs(r - 0.0128));
        float ang = atan(a.y, a.x);
        float tick = (1.0 - smoothstep(0.0, px * 1.2 + 0.0004, min(abs(a.x), abs(a.y)))) * step(0.0128, r) * (1.0 - smoothstep(0.0165, 0.0175, r));
        float ret = clamp(dotI + ring * 0.8 + tick * 0.8, 0.0, 1.0);
        // faint halo so the bloom has something to hold on to
        ret += 0.05 * exp(-r * r / 0.00002);
        vec3 retCol = vec3(1.0, 0.11, 0.045) * ret * uBright;
        // coated glass: sky/sun reflection through a ruby-teal dichroic coating, stronger at grazing angles
        vec3 wv = normalize(vWPos - cameraPosition); vec3 n = normalize(vWN); if (dot(n, wv) > 0.0) n = -n;
        vec3 rf = reflect(wv, n);
        float fres = pow(1.0 - abs(dot(wv, n)), 3.0);
        vec3 sky = mix(uHor, uZen, clamp(rf.y * 1.4 + 0.2, 0.0, 1.0));
        float sd = max(dot(rf, uSun), 0.0);
        sky += uSunCol * (pow(sd, 6.0) * 0.6 + pow(sd, 90.0) * 6.0);
        // blue -> amber dichroic coating across the glass, a soft diagonal sheen band, and a thin dark edge
        float band = smoothstep(0.25, 0.5, vUv.x * 0.6 + vUv.y) * (1.0 - smoothstep(0.62, 0.95, vUv.x * 0.6 + vUv.y));
        vec3 coat = mix(vec3(0.30, 0.50, 0.95), vec3(1.0, 0.62, 0.28), clamp(fres * 2.2 + vUv.y * 0.75 - 0.15, 0.0, 1.0));
        vec2 e = abs(vUv - 0.5) * 2.0; float edge = smoothstep(0.90, 1.0, max(e.x, e.y));
        float refl = 0.12 + 0.60 * fres + 0.07 * band;
        // faint emitter glow that stays visible off-axis (what you see of a powered sight from the hip)
        vec2 eg = (vUv - vec2(0.5, 0.16)) * vec2(1.0, 1.6); retCol += vec3(1.0, 0.10, 0.04) * 0.20 * exp(-dot(eg, eg) * 60.0) * (1.0 - smoothstep(0.985, 0.9995, k));
        vec3 col = (sky * 1.5 + vec3(0.03, 0.035, 0.045)) * coat * refl * (1.0 - edge) + retCol;
        float alpha = clamp(0.20 + 0.32 * fres + 0.05 * band + 0.6 * edge, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
    lensMesh = new THREE.Mesh(lensGeometry, lensMaterial);
  return ((lensMesh.renderOrder = 5), lensMesh);
}
export function createMuzzleFlashMesh() {
  let positions = [],
    textureCoordinates = [],
    quadTypes = [],
    indices = [],
    addQuad = (cornerOne, cornerTwo, cornerThree, cornerFour, quadType) => {
      let firstVertexIndex = positions.length / 3;
      for (let corner of [cornerOne, cornerTwo, cornerThree, cornerFour])
        positions.push(corner[0], corner[1], corner[2]);
      textureCoordinates.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let vertexIndex = 0; vertexIndex < 4; vertexIndex++) quadTypes.push(quadType);
      indices.push(
        firstVertexIndex,
        firstVertexIndex + 1,
        firstVertexIndex + 2,
        firstVertexIndex,
        firstVertexIndex + 2,
        firstVertexIndex + 3,
      );
    };
  addQuad([-0.13, -0.13, -0.03], [0.13, -0.13, -0.03], [0.13, 0.13, -0.03], [-0.13, 0.13, -0.03], 0);
  addQuad(
    [-0.13 * 0.7, -0.13 * 0.7, -0.09],
    [0.13 * 0.7, -0.13 * 0.7, -0.09],
    [0.13 * 0.7, 0.13 * 0.7, -0.09],
    [-0.13 * 0.7, 0.13 * 0.7, -0.09],
    0,
  );
  let crossHalfSize = 0.065,
    spikeLength = 0.34;
  addQuad(
    [-crossHalfSize, 0, 0.01],
    [crossHalfSize, 0, 0.01],
    [crossHalfSize, 0, -spikeLength],
    [-crossHalfSize, 0, -spikeLength],
    1,
  );
  addQuad(
    [0, -crossHalfSize, 0.01],
    [0, crossHalfSize, 0.01],
    [0, crossHalfSize, -spikeLength],
    [0, -crossHalfSize, -spikeLength],
    1,
  );
  let petalHalfWidth = 0.17,
    petalHalfHeight = 0.05,
    petalDepth = 0.035;
  addQuad(
    [-petalHalfWidth, -petalHalfHeight, petalDepth],
    [petalHalfWidth, -petalHalfHeight, petalDepth],
    [petalHalfWidth, petalHalfHeight, petalDepth],
    [-petalHalfWidth, petalHalfHeight, petalDepth],
    2,
  );
  addQuad(
    [-petalHalfWidth, 0, petalDepth + petalHalfHeight],
    [petalHalfWidth, 0, petalDepth + petalHalfHeight],
    [petalHalfWidth, 0, petalDepth - petalHalfHeight],
    [-petalHalfWidth, 0, petalDepth - petalHalfHeight],
    2,
  );
  addQuad([-0.05, -0.05, -0.01], [0.05, -0.05, -0.01], [0.05, 0.05, -0.01], [-0.05, 0.05, -0.01], 3);
  addQuad([-0.03, -0.03, 0.02], [0.03, -0.03, 0.02], [0.03, 0.03, 0.02], [-0.03, 0.03, 0.02], 4);
  let flashGeometry = new THREE.BufferGeometry();
  flashGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  flashGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(textureCoordinates, 2));
  flashGeometry.setAttribute('aType', new THREE.Float32BufferAttribute(quadTypes, 1));
  flashGeometry.setIndex(indices);
  let flashMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uSeed: { value: 0 }, uInt: { value: 0 }, uHeat: { value: 0 }, uJet: { value: 1 } },
      vertexShader: `attribute float aType; varying vec2 vUv; varying float vType;
      void main(){ vUv = uv; vType = aType; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; varying float vType; uniform float uSeed, uInt, uHeat, uJet;
      float h1(float n){ return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x); float I = 0.0; vec3 tintc = vec3(1.0, 0.50, 0.16);
        if (vType < 0.5) {
          float n1 = 3.0 + floor(h1(1.0) * 3.0), n2 = 5.0 + floor(h1(2.0) * 4.0);
          float pet = pow(abs(cos(a * n1 * 0.5 + h1(3.0) * 6.283)), 5.0) * (0.55 + 0.45 * h1(4.0));
          pet += pow(abs(cos(a * n2 * 0.5 + h1(5.0) * 6.283)), 14.0) * 0.55;
          float reach = 0.35 + 0.65 * pet;
          I = (0.25 + pet) * smoothstep(reach, reach * 0.15, r) * (0.75 + 0.25 * sin(r * 26.0 + h1(6.0) * 20.0));
        } else if (vType < 1.5) {
          float y = vUv.y, x = p.x * (1.0 + 0.5 * sin(y * 17.0 + h1(7.0) * 30.0) * y);
          float wdt = mix(0.20, 0.75, smoothstep(0.0, 0.35, y)) * (1.0 - y * 0.75);
          I = exp(-x * x / (wdt * wdt * 0.35)) * pow(1.0 - y, 1.4) * (0.7 + 0.3 * sin(y * 31.0 + h1(8.0) * 9.0)) * 0.9;
        } else if (vType < 2.5) {
          float u = abs(p.x), len = 0.55 + 0.45 * h1(9.0 + step(0.0, p.x));
          float wv = p.y * (1.0 + u * 3.0) + 0.12 * sin(u * 14.0 + h1(10.0) * 20.0) * u;
          I = exp(-wv * wv * 22.0) * smoothstep(len, 0.06, u) * smoothstep(0.02, 0.10, u) * 0.85 * uJet;
        } else if (vType < 3.5) {
          I = exp(-r * r * 5.0) * 2.4 * smoothstep(1.0, 0.6, r); tintc = vec3(1.0, 0.82, 0.58);
        } else {
          gl_FragColor = vec4(vec3(1.0, 0.28, 0.06) * exp(-r * r * 4.0) * smoothstep(1.0, 0.5, r) * uHeat, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        vec3 col = mix(tintc, vec3(1.0, 0.90, 0.70), clamp(I * I * 0.7, 0.0, 1.0)) * I * uInt;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
    flashMesh = new THREE.Mesh(flashGeometry, flashMaterial);
  return ((flashMesh.renderOrder = 10), (flashMesh.frustumCulled = false), flashMesh);
}

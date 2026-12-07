// backdrop module: geometry batch, weathered materials and blinking lamps
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import {
  applyVertexColors,
  beveledBoxGeometry,
  boxGeometry,
  cylinderGeometry,
  mergeGeometriesList,
} from '../core/game-core.js';
import { createBackdrop, showcaseBackdrop } from './harbour-skyline.js';

export var backdropExports = {};
defineExportGetters(backdropExports, { create: () => createBackdrop, showcase: () => showcaseBackdrop });
export var backdropVector3 = (x, y, z) => new THREE.Vector3(x, y, z),
  asVector3 = (vectorLike) =>
    vectorLike.isVector3 ? vectorLike : new THREE.Vector3(vectorLike[0], vectorLike[1], vectorLike[2]),
  worldUpVector = new THREE.Vector3(0, 1, 0),
  unitScaleVector = new THREE.Vector3(1, 1, 1),
  orientScratchQuaternion = new THREE.Quaternion(),
  transformScratchMatrix = new THREE.Matrix4();
function hashInt3(x, y, z) {
  let hashBits = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  return (
    (hashBits = Math.imul(hashBits ^ (hashBits >>> 13), 1274126177)),
    ((hashBits ^ (hashBits >>> 16)) >>> 0) / 4294967295
  );
}
export function lerpNoise3D(x, y, z) {
  let cellX = Math.floor(x),
    cellY = Math.floor(y),
    cellZ = Math.floor(z),
    fracX = x - cellX,
    fracY = y - cellY,
    fracZ = z - cellZ;
  fracX = fracX * fracX * (3 - 2 * fracX);
  fracY = fracY * fracY * (3 - 2 * fracY);
  fracZ = fracZ * fracZ * (3 - 2 * fracZ);
  let blend = (startValue, endValue, blendFactor) => startValue + (endValue - startValue) * blendFactor;
  return blend(
    blend(
      blend(hashInt3(cellX, cellY, cellZ), hashInt3(cellX + 1, cellY, cellZ), fracX),
      blend(hashInt3(cellX, cellY + 1, cellZ), hashInt3(cellX + 1, cellY + 1, cellZ), fracX),
      fracY,
    ),
    blend(
      blend(hashInt3(cellX, cellY, cellZ + 1), hashInt3(cellX + 1, cellY, cellZ + 1), fracX),
      blend(hashInt3(cellX, cellY + 1, cellZ + 1), hashInt3(cellX + 1, cellY + 1, cellZ + 1), fracX),
      fracY,
    ),
    fracZ,
  );
}
export function seededRandomGenerator(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0), state / 4294967296);
}
var weatherTintScratch = [1, 1, 1],
  neutralWeatherTint = [1, 1, 1];
export function computeVertexWeatheringTint(x, y, z, tintColor = neutralWeatherTint, weatherStrength = 1) {
  let baseNoise = lerpNoise3D(x * 0.31 + 11.3, y * 0.23 + 5.1, z * 0.31 + 3.7),
    rustNoise = lerpNoise3D(x * 1.7 + 40.2, 9.5, z * 1.7 + 17.9),
    shade = 1 - weatherStrength * (0.3 - 0.36 * baseNoise),
    redTint = tintColor[0] * shade,
    greenTint = tintColor[1] * shade,
    blueTint = tintColor[2] * shade;
  if (rustNoise > 0.68) {
    let rustAmount =
      Math.min(1, (rustNoise - 0.68) / 0.3) *
      0.6 *
      weatherStrength *
      (0.35 + 0.65 * lerpNoise3D(x * 0.9, y * 0.45, z * 0.9));
    redTint *= 1 + 0.45 * rustAmount;
    greenTint *= 1 - 0.3 * rustAmount;
    blueTint *= 1 - 0.6 * rustAmount;
  }
  return (
    (weatherTintScratch[0] = redTint),
    (weatherTintScratch[1] = greenTint),
    (weatherTintScratch[2] = blueTint),
    weatherTintScratch
  );
}
var vertexColorMaterials = new WeakSet();
export function getWeatheredMaterial(gameCore, materialName, materialOverrides = {}) {
  let material = gameCore.mats.get(materialName, { vertexColors: true, ...materialOverrides });
  return (vertexColorMaterials.add(material), material);
}
export var GeometryBatch = class {
  constructor() {
    this.b = new Map();
    this.tris = 0;
    this.remap = null;
    this.dz = 0;
    this.minSize = 0;
  }
  add(material, geometry, weatherTint) {
    if (!geometry) return;
    if (Array.isArray(geometry)) {
      for (let childGeometry of geometry) this.add(material, childGeometry, weatherTint);
      return;
    }
    if (this.remap) {
      let remapped = this.remap(material, weatherTint);
      if (!remapped) return;
      if (this.minSize) {
        geometry.computeBoundingBox();
        let bounds = geometry.boundingBox;
        if (
          Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z) < this.minSize
        )
          return;
      }
      material = remapped[0];
      weatherTint = remapped[1];
      if (this.dz) {
        geometry.translate(0, 0, this.dz);
      }
    }
    if (vertexColorMaterials.has(material) && !geometry.attributes.color) {
      applyVertexColors(geometry, (vertexX, vertexY, vertexZ) =>
        computeVertexWeatheringTint(vertexX, vertexY, vertexZ, weatherTint || neutralWeatherTint),
      );
    }
    let batch = this.b.get(material.uuid);
    batch || ((batch = { mat: material, geos: [] }), this.b.set(material.uuid, batch));
    batch.geos.push(geometry);
    this.tris += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
  }
  build({ cast: castShadow = true, recv: receiveShadow = true } = {}) {
    let group = new THREE.Group();
    for (let batchEntry of this.b.values()) {
      let mergedGeometry = mergeGeometriesList(batchEntry.geos),
        mesh = new THREE.Mesh(mergedGeometry, batchEntry.mat),
        isUnlit = batchEntry.mat.isMeshBasicMaterial || batchEntry.mat.transparent;
      mesh.castShadow = castShadow && !isUnlit;
      mesh.receiveShadow = receiveShadow && !isUnlit;
      group.add(mesh);
    }
    return (this.b.clear(), group);
  }
};
export function boxBetweenBoundsGeometry(minX, minY, minZ, maxX, maxY, maxZ, bevelSize = 0) {
  let width = Math.abs(maxX - minX),
    height = Math.abs(maxY - minY),
    depth = Math.abs(maxZ - minZ),
    geometry = bevelSize > 0 ? beveledBoxGeometry(width, height, depth, bevelSize) : boxGeometry(width, height, depth);
  return (geometry.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2), geometry);
}
export function orientedCylinderGeometry(
  radiusTop,
  radiusBottom,
  height,
  axis,
  positionX,
  positionY,
  positionZ,
  radialSegments = 12,
  openEnded = false,
) {
  let cylinder = cylinderGeometry(radiusTop, radiusBottom, height, radialSegments, openEnded);
  return (
    axis === 'x' ? cylinder.rotateZ(Math.PI / 2) : axis === 'z' && cylinder.rotateX(Math.PI / 2),
    cylinder.translate(positionX, positionY, positionZ),
    cylinder
  );
}
export function cylinderBetweenPointsGeometry(startPoint, endPoint, radius = 0.03, radialSegments = 5, capped = false) {
  startPoint = asVector3(startPoint);
  endPoint = asVector3(endPoint);
  let direction = new THREE.Vector3().subVectors(endPoint, startPoint),
    length = direction.length();
  if (length < 1e-5) return null;
  let geometry = cylinderGeometry(radius, radius, length, radialSegments, !capped);
  return (
    orientScratchQuaternion.setFromUnitVectors(worldUpVector, direction.multiplyScalar(1 / length)),
    transformScratchMatrix.compose(
      new THREE.Vector3().addVectors(startPoint, endPoint).multiplyScalar(0.5),
      orientScratchQuaternion,
      unitScaleVector,
    ),
    geometry.applyMatrix4(transformScratchMatrix),
    geometry
  );
}
export function rectBeamBetweenPointsGeometry(startPoint, endPoint, width = 0.3, depth = 0.3, bevelSize = 0) {
  startPoint = asVector3(startPoint);
  endPoint = asVector3(endPoint);
  let direction = new THREE.Vector3().subVectors(endPoint, startPoint),
    length = direction.length();
  direction.multiplyScalar(1 / length);
  let sideAxis = new THREE.Vector3().crossVectors(direction, worldUpVector);
  if (sideAxis.lengthSq() < 1e-6) {
    sideAxis.set(1, 0, 0);
  } else {
    sideAxis.normalize();
  }
  let crossAxis = new THREE.Vector3().crossVectors(sideAxis, direction),
    beamGeometry =
      bevelSize > 0 ? beveledBoxGeometry(width, length, depth, bevelSize) : boxGeometry(width, length, depth);
  return (
    transformScratchMatrix
      .makeBasis(sideAxis, direction, crossAxis)
      .setPosition((startPoint.x + endPoint.x) / 2, (startPoint.y + endPoint.y) / 2, (startPoint.z + endPoint.z) / 2),
    beamGeometry.applyMatrix4(transformScratchMatrix),
    beamGeometry
  );
}
export function cylindersAlongPolylineGeometry(polyline, radius = 0.03, radialSegments = 5) {
  let cylinders = [];
  for (let segmentIndex = 0; segmentIndex < polyline.length - 1; segmentIndex++) {
    let cylinder = cylinderBetweenPointsGeometry(
      polyline[segmentIndex],
      polyline[segmentIndex + 1],
      radius,
      radialSegments,
    );
    if (cylinder) {
      cylinders.push(cylinder);
    }
  }
  return cylinders;
}
export function sagPointsBetween(startPoint, endPoint, sag = 1, segments = 10) {
  startPoint = asVector3(startPoint);
  endPoint = asVector3(endPoint);
  let points = [];
  for (let sampleIndex = 0; sampleIndex <= segments; sampleIndex++) {
    let fraction = sampleIndex / segments,
      point = new THREE.Vector3().lerpVectors(startPoint, endPoint, fraction);
    point.y -= sag * 4 * fraction * (1 - fraction);
    points.push(point);
  }
  return points;
}
export function positionedPlaneGeometry(width, height, positionX, positionY, positionZ, rotationY = 0, rotationX = 0) {
  let plane = new THREE.PlaneGeometry(width, height);
  return (
    rotationX && plane.rotateX(rotationX),
    rotationY && plane.rotateY(rotationY),
    plane.translate(positionX, positionY, positionZ),
    plane
  );
}
export function addHandrailsToBatch(
  batch,
  material,
  points,
  { h: railHeight = 1.1, post: postSpacing = 2.2, r: railRadius = 0.022, tint: railTint, mid: addMidRail = true } = {},
) {
  points = points.map(asVector3);
  for (let segmentIndex = 0; segmentIndex < points.length - 1; segmentIndex++) {
    let fromPoint = points[segmentIndex],
      toPoint = points[segmentIndex + 1],
      segmentLength = fromPoint.distanceTo(toPoint),
      postCount = Math.max(1, Math.round(segmentLength / postSpacing));
    for (let postIndex = segmentIndex === 0 ? 0 : 1; postIndex <= postCount; postIndex++) {
      let postPosition = new THREE.Vector3().lerpVectors(fromPoint, toPoint, postIndex / postCount);
      batch.add(
        material,
        cylinderBetweenPointsGeometry(
          postPosition,
          backdropVector3(postPosition.x, postPosition.y + railHeight, postPosition.z),
          railRadius,
          4,
        ),
        railTint,
      );
    }
    batch.add(
      material,
      cylinderBetweenPointsGeometry(
        backdropVector3(fromPoint.x, fromPoint.y + railHeight, fromPoint.z),
        backdropVector3(toPoint.x, toPoint.y + railHeight, toPoint.z),
        railRadius * 1.15,
        5,
      ),
      railTint,
    );
    if (addMidRail) {
      batch.add(
        material,
        cylinderBetweenPointsGeometry(
          backdropVector3(fromPoint.x, fromPoint.y + railHeight * 0.5, fromPoint.z),
          backdropVector3(toPoint.x, toPoint.y + railHeight * 0.5, toPoint.z),
          railRadius * 0.9,
          4,
        ),
        railTint,
      );
    }
  }
}
export function createBlinkingLampMaterial() {
  let blinkTimeUniform = { value: 0 },
    lampMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  lampMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = blinkTimeUniform;
    shader.vertexShader =
      `attribute vec3 blink;
uniform float uTime;
varying float vBlink;
` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 float bph = fract(uTime / max(blink.x, 0.001) + blink.y);
 vBlink = blink.x <= 0.0 ? 1.0 : mix(0.02, 1.0, smoothstep(0.0, 0.06, bph) * (1.0 - smoothstep(blink.z, blink.z + 0.12, bph)));`,
      );
    shader.fragmentShader =
      `varying float vBlink;
` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 diffuseColor.rgb *= vBlink;`,
      );
  };
  lampMaterial.customProgramCacheKey = () => 'saltline-blink';
  let lampGeometries = [];
  return {
    uTime: blinkTimeUniform,
    mat: lampMaterial,
    add(geometry, vertexColor, blinkPeriod = 0, blinkPhase = 0, blinkOnThreshold = 0.5) {
      if (!geometry) return;
      let sourceGeometry = geometry.index ? geometry.toNonIndexed() : geometry,
        vertexCount = sourceGeometry.attributes.position.count,
        colorArray = new Float32Array(vertexCount * 3),
        blinkArray = new Float32Array(vertexCount * 3);
      for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
        colorArray[vertexIndex * 3] = vertexColor[0];
        colorArray[vertexIndex * 3 + 1] = vertexColor[1];
        colorArray[vertexIndex * 3 + 2] = vertexColor[2];
        blinkArray[vertexIndex * 3] = blinkPeriod;
        blinkArray[vertexIndex * 3 + 1] = blinkPhase;
        blinkArray[vertexIndex * 3 + 2] = blinkOnThreshold;
      }
      let lampGeometry = new THREE.BufferGeometry();
      lampGeometry.setAttribute('position', sourceGeometry.attributes.position);
      lampGeometry.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
      lampGeometry.setAttribute('blink', new THREE.BufferAttribute(blinkArray, 3));
      lampGeometries.push(lampGeometry);
    },
    build() {
      if (!lampGeometries.length) return null;
      let lampMesh = new THREE.Mesh(mergeGeometries(lampGeometries.splice(0), false), lampMaterial);
      return ((lampMesh.castShadow = false), (lampMesh.receiveShadow = false), lampMesh);
    },
  };
}
export var makeBeaconGeometry = (positionX, positionY, positionZ, radius = 0.12) => {
  let beaconGeometry = new THREE.OctahedronGeometry(radius, 0);
  return (beaconGeometry.translate(positionX, positionY, positionZ), beaconGeometry);
};

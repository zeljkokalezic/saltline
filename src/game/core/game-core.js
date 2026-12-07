// world settings, quality presets, event emitter, seeded random, maths helpers and mesh builders
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export var worldBounds = {
    min: new THREE.Vector3(-40, 0, -30),
    max: new THREE.Vector3(40, 30, 30),
    groundY: 0,
    seaY: -1.6,
    quayX: 30,
  },
  sunLight = {
    dir: new THREE.Vector3(0.916, 0.225, 0.331).normalize(),
    color: new THREE.Color(1, 0.72, 0.42),
    intensity: 9,
  },
  skyColors = {
    zenith: new THREE.Color(0.055, 0.085, 0.13),
    horizon: new THREE.Color(0.95, 0.55, 0.28),
    horizonAway: new THREE.Color(0.16, 0.22, 0.3),
    fog: new THREE.Color(0.42, 0.47, 0.52),
  },
  playerMetrics = { eye: 1.68, crouchEye: 1.05, radius: 0.32, height: 1.8, fov: 74, viewFov: 54 },
  worldLayer = 0,
  cameraLayer = 1,
  qualityPresets = {
    test: {
      name: 'test',
      scale: 1,
      msaa: 0,
      shadow: 1024,
      tex: 256,
      volSteps: 10,
      ao: true,
      planar: 0.5,
      bloom: true,
      motionBlur: false,
      rain: 0.4,
    },
    low: {
      name: 'low',
      scale: 0.7,
      msaa: 0,
      shadow: 2048,
      tex: 512,
      volSteps: 12,
      ao: false,
      planar: 0,
      bloom: true,
      motionBlur: false,
      rain: 0.5,
    },
    medium: {
      name: 'medium',
      scale: 0.85,
      msaa: 2,
      shadow: 2048,
      tex: 1024,
      volSteps: 16,
      ao: true,
      planar: 0.5,
      bloom: true,
      motionBlur: false,
      rain: 0.8,
    },
    high: {
      name: 'high',
      scale: 1,
      msaa: 4,
      shadow: 4096,
      tex: 1024,
      volSteps: 24,
      ao: true,
      planar: 0.5,
      bloom: true,
      motionBlur: true,
      rain: 1,
    },
    ultra: {
      name: 'ultra',
      scale: 1,
      msaa: 4,
      shadow: 4096,
      tex: 2048,
      volSteps: 40,
      ao: true,
      planar: 1,
      bloom: true,
      motionBlur: true,
      rain: 1,
    },
  };
export function resolveQualityPreset(presetName) {
  if (presetName && qualityPresets[presetName]) return { ...qualityPresets[presetName] };
  if (
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900)
  )
    return { ...qualityPresets.low };
  let rendererName = '';
  try {
    let canvas = document.createElement('canvas'),
      gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      let debugRendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
      rendererName = String(
        debugRendererInfo ? gl.getParameter(debugRendererInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      );
      let loseContextExtension = gl.getExtension('WEBGL_lose_context');
      if (loseContextExtension) {
        loseContextExtension.loseContext();
      }
    }
  } catch {}
  return {
    ...(/SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR/i.test(rendererName) ||
    (/Intel/i.test(rendererName) && !/Arc/i.test(rendererName))
      ? qualityPresets.medium
      : qualityPresets.high),
  };
}
export function createEventEmitter() {
  let listeners = new Map();
  return {
    on(eventName, handler) {
      return (
        listeners.has(eventName) || listeners.set(eventName, []),
        listeners.get(eventName).push(handler),
        () => this.off(eventName, handler)
      );
    },
    off(eventName, handler) {
      let handlerList = listeners.get(eventName);
      if (handlerList) {
        let handlerIndex = handlerList.indexOf(handler);
        if (handlerIndex >= 0) {
          handlerList.splice(handlerIndex, 1);
        }
      }
    },
    emit(eventName, payload) {
      let handlerList = listeners.get(eventName);
      if (handlerList)
        for (let i = 0; i < handlerList.length; i++)
          try {
            handlerList[i](payload);
          } catch (error) {
            console.error(`[events] handler for "${eventName}" threw`, error);
          }
    },
  };
}
export function createSeededRandom(seed = 1337) {
  let state = seed >>> 0,
    random = () => {
      state |= 0;
      state = (state + 1831565813) | 0;
      let hash = Math.imul(state ^ (state >>> 15), 1 | state);
      return (
        (hash = (hash + Math.imul(hash ^ (hash >>> 7), 61 | hash)) ^ hash), ((hash ^ (hash >>> 14)) >>> 0) / 4294967296
      );
    };
  return (
    (random.range = (min, max) => min + (max - min) * random()),
    (random.int = (min, max) => Math.floor(min + (max - min + 1) * random())),
    (random.pick = (items) => items[Math.floor(random() * items.length)]),
    (random.sign = () => (random() < 0.5 ? -1 : 1)),
    (random.fork = () => createSeededRandom(Math.floor(random() * 4294967296))),
    random
  );
}
export var clamp = (value, min, max) => Math.min(max, Math.max(min, value)),
  lerp = (start, end, t) => start + (end - start) * t,
  clamp01 = (value) => Math.min(1, Math.max(0, value)),
  smoothstep = (edge0, edge1, x) => {
    let blendFactor = clamp01((x - edge0) / (edge1 - edge0));
    return blendFactor * blendFactor * (3 - 2 * blendFactor);
  },
  exponentialDamp = (current, target, lambda, dt) => target + (current - target) * Math.exp(-lambda * dt);
export var noop = () => {},
  stubSubsystems = {
    ground: () => ({ stub: true, update: noop, wetnessAt: () => 0.5, isPuddle: () => false }),
    backdrop: () => ({ stub: true, update: noop }),
    fx: () => ({
      stub: true,
      update: noop,
      muzzleFlash: noop,
      tracer: noop,
      impact: noop,
      sparks: noop,
      smoke: noop,
      explosion: noop,
      debris: noop,
      shell: noop,
      decal: noop,
      dust: noop,
      clear: noop,
      splash: noop,
      addEmitter: () => ({ stop: noop, setPos: noop }),
    }),
    audio: () => {
      let stubVoice = { setPos: noop, setGain: noop, setPitch: noop, stop: noop };
      return {
        stub: true,
        update: noop,
        resume: noop,
        play: noop,
        loop: () => stubVoice,
        setIntensity: noop,
        setInterior: noop,
        setVolume: noop,
        setPaused: noop,
      };
    },
    weapon: () => ({
      stub: true,
      update: noop,
      reset: noop,
      setVisible: noop,
      ammo: 30,
      magSize: 30,
      reserve: 120,
      state: 'idle',
      name: 'KR-7',
      ads: 0,
      spread: 0.01,
    }),
    enemies: () => ({
      stub: true,
      list: [],
      update: noop,
      spawn: () => null,
      raycast: () => null,
      aliveCount: () => 0,
      clear: noop,
      alert: noop,
    }),
    hud: () => ({ stub: true, update: noop, show: noop, setObjective: noop, message: noop, hitmarker: noop }),
    mats: () => {
      let stubMaterials = new Map();
      return {
        stub: true,
        get: (materialName) => (
          stubMaterials.has(materialName) ||
            stubMaterials.set(materialName, new THREE.MeshStandardMaterial({ color: 7829367, roughness: 0.7 })),
          stubMaterials.get(materialName)
        ),
        emissive: (color = 16777215, intensity = 4) =>
          new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }),
        names: [],
        decal: () => ({ material: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }), aspect: 1 }),
        label: () => ({ material: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }), aspect: 4 }),
        uniforms: { wet: { value: 1 } },
        update: noop,
      };
    },
  };
var bevelScratchVector = new THREE.Vector3();
export function boxGeometry(width, height, depth, anchor = 'center') {
  let geometry = new THREE.BoxGeometry(width, height, depth),
    uv = geometry.attributes.uv,
    positions = geometry.attributes.position,
    normals = geometry.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    let absNormalX = Math.abs(normals.getX(i)),
      absNormalY = Math.abs(normals.getY(i)),
      vertexX = positions.getX(i),
      vertexY = positions.getY(i),
      vertexZ = positions.getZ(i);
    if (absNormalX > 0.5) {
      uv.setXY(i, vertexZ, vertexY);
    } else if (absNormalY > 0.5) {
      uv.setXY(i, vertexX, vertexZ);
    } else {
      uv.setXY(i, vertexX, vertexY);
    }
  }
  return (anchor === 'bottom' && geometry.translate(0, height / 2, 0), geometry);
}
export function beveledBoxGeometry(width, height, depth, bevelSize = 0.02, anchor = 'center') {
  bevelSize = Math.min(bevelSize, width / 2 - 1e-4, height / 2 - 1e-4, depth / 2 - 1e-4);
  let geometry = new THREE.BoxGeometry(width, height, depth, 3, 3, 3),
    positions = geometry.attributes.position,
    normals = geometry.attributes.normal,
    uv = geometry.attributes.uv,
    halfWidth = width / 2,
    halfHeight = height / 2,
    halfDepth = depth / 2,
    beveledAxis = (coordinate, halfExtent) => {
      let absCoordinate = Math.abs(coordinate),
        sign = Math.sign(coordinate);
      return absCoordinate > halfExtent - 1e-5 ? sign * halfExtent : sign * (halfExtent - bevelSize);
    };
  for (let i = 0; i < positions.count; i++) {
    let axisX = beveledAxis(positions.getX(i), halfWidth),
      axisY = beveledAxis(positions.getY(i), halfHeight),
      axisZ = beveledAxis(positions.getZ(i), halfDepth),
      flatX = Math.max(-(halfWidth - bevelSize), Math.min(halfWidth - bevelSize, axisX)),
      flatY = Math.max(-(halfHeight - bevelSize), Math.min(halfHeight - bevelSize, axisY)),
      flatZ = Math.max(-(halfDepth - bevelSize), Math.min(halfDepth - bevelSize, axisZ));
    if ((bevelScratchVector.set(axisX - flatX, axisY - flatY, axisZ - flatZ), bevelScratchVector.lengthSq() > 1e-10)) {
      bevelScratchVector.normalize();
      let originalNormalX = normals.getX(i),
        originalNormalY = normals.getY(i),
        originalNormalZ = normals.getZ(i);
      if (
        (Math.abs(axisX) > halfWidth - 1e-5 ? 1 : 0) +
          (Math.abs(axisY) > halfHeight - 1e-5 ? 1 : 0) +
          (Math.abs(axisZ) > halfDepth - 1e-5 ? 1 : 0) >=
        2
      ) {
        axisX = flatX + bevelScratchVector.x * bevelSize;
        axisY = flatY + bevelScratchVector.y * bevelSize;
        axisZ = flatZ + bevelScratchVector.z * bevelSize;
        normals.setXYZ(i, bevelScratchVector.x, bevelScratchVector.y, bevelScratchVector.z);
      } else {
        normals.setXYZ(i, originalNormalX, originalNormalY, originalNormalZ);
      }
    }
    positions.setXYZ(i, axisX, axisY, axisZ);
    let absNormalX = Math.abs(normals.getX(i)),
      absNormalY = Math.abs(normals.getY(i)),
      absNormalZ = Math.abs(normals.getZ(i));
    if (absNormalX >= absNormalY && absNormalX >= absNormalZ) {
      uv.setXY(i, axisZ, axisY);
    } else if (absNormalY >= absNormalX && absNormalY >= absNormalZ) {
      uv.setXY(i, axisX, axisZ);
    } else {
      uv.setXY(i, axisX, axisY);
    }
  }
  return (anchor === 'bottom' && geometry.translate(0, height / 2, 0), geometry);
}
export function cylinderGeometry(
  radiusTop,
  radiusBottom,
  height,
  radialSegments = 16,
  openEnded = false,
  anchor = 'center',
) {
  let geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, 1, openEnded),
    uv = geometry.attributes.uv,
    positions = geometry.attributes.position,
    normals = geometry.attributes.normal,
    circumference = Math.PI * (radiusTop + radiusBottom);
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(normals.getY(i)) > 0.9) {
      uv.setXY(i, positions.getX(i), positions.getZ(i));
    } else {
      uv.setXY(i, uv.getX(i) * circumference, positions.getY(i));
    }
  }
  return (anchor === 'bottom' && geometry.translate(0, height / 2, 0), geometry);
}
export function tubeGeometry(points, radius = 0.03, radialSegments = 8, closed = false, tension = 0) {
  let curvePoints = points.map((point) => (point.isVector3 ? point : new THREE.Vector3(point[0], point[1], point[2]))),
    curve = new THREE.CatmullRomCurve3(curvePoints, closed, 'catmullrom', tension),
    curveLength = curve.getLength(),
    segmentCount = Math.max(2, Math.ceil(curveLength / Math.max(0.08, radius * 3))),
    geometry = new THREE.TubeGeometry(curve, Math.min(segmentCount, 400), radius, radialSegments, closed),
    uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * curveLength, uv.getY(i) * Math.PI * 2 * radius);
  return geometry;
}
var transformMatrix = new THREE.Matrix4(),
  transformQuaternion = new THREE.Quaternion(),
  transformEuler = new THREE.Euler(),
  transformPosition = new THREE.Vector3(),
  transformScale = new THREE.Vector3();
export function transformGeometry(geometry, { p: position = [0, 0, 0], r: rotation = [0, 0, 0], s: scale = 1 } = {}) {
  return (
    transformEuler.set(rotation[0], rotation[1], rotation[2]),
    transformQuaternion.setFromEuler(transformEuler),
    transformPosition.set(position[0], position[1], position[2]),
    typeof scale == 'number'
      ? transformScale.set(scale, scale, scale)
      : transformScale.set(scale[0], scale[1], scale[2]),
    transformMatrix.compose(transformPosition, transformQuaternion, transformScale),
    geometry.applyMatrix4(transformMatrix),
    geometry
  );
}
export function applyVertexColors(geometry, colorAt) {
  let positions = geometry.attributes.position,
    vertexCount = positions.count,
    colors = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    let rgb = typeof colorAt == 'function' ? colorAt(positions.getX(i), positions.getY(i), positions.getZ(i)) : colorAt;
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
  }
  return (geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)), geometry);
}
export function mergeGeometriesList(geometries) {
  let prepared = geometries
    .filter(Boolean)
    .map(
      (geometry) => (
        geometry.attributes.uv ||
          geometry.setAttribute(
            'uv',
            new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2),
          ),
        geometry.attributes.normal || geometry.computeVertexNormals(),
        geometry
      ),
    );
  if (!prepared.length) return new THREE.BufferGeometry();
  let anyHasColor = prepared.some((geometry) => geometry.attributes.color),
    stripped = prepared.map((geometry) => {
      let strippedGeometry = (geometry.index, geometry);
      if (anyHasColor && !strippedGeometry.attributes.color) {
        let whiteColors = new Float32Array(strippedGeometry.attributes.position.count * 3).fill(1);
        strippedGeometry.setAttribute('color', new THREE.BufferAttribute(whiteColors, 3));
      }
      for (let attributeName of Object.keys(strippedGeometry.attributes))
        ['position', 'normal', 'uv', 'color'].includes(attributeName) ||
          strippedGeometry.deleteAttribute(attributeName);
      return strippedGeometry;
    }),
    allIndexed = stripped.every((geometry) => geometry.index),
    allNonIndexed = stripped.every((geometry) => !geometry.index),
    toMerge =
      allIndexed || allNonIndexed
        ? stripped
        : stripped.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry));
  return mergeGeometries(toMerge, false) || new THREE.BufferGeometry();
}
export function mergeMeshesByMaterial(root, { castShadow = true, receiveShadow = true } = {}) {
  root.updateMatrixWorld(true);
  let materialGroups = new Map(),
    unmergedMeshes = [];
  root.traverse((child) => {
    if (!child.isMesh) return;
    let ancestor = child,
      isExcluded = false;
    for (; ancestor; ) {
      if (ancestor.userData && ancestor.userData.noMerge) {
        isExcluded = true;
        break;
      }
      ancestor = ancestor.parent;
    }
    if (isExcluded || child.isSkinnedMesh || child.isInstancedMesh || Array.isArray(child.material)) {
      unmergedMeshes.push(child);
      return;
    }
    let groupKey =
      child.material.uuid +
      (child.castShadow ? 'c' : 'n') +
      (child.receiveShadow ? 'r' : 'n') +
      ':' +
      child.layers.mask;
    materialGroups.has(groupKey) ||
      materialGroups.set(groupKey, {
        mat: child.material,
        geos: [],
        cast: child.castShadow,
        recv: child.receiveShadow,
        layers: child.layers.mask,
      });
    let worldGeometry = child.geometry.clone();
    worldGeometry.applyMatrix4(child.matrixWorld);
    materialGroups.get(groupKey).geos.push(worldGeometry);
  });
  let mergedGroup = new THREE.Group();
  for (let group of materialGroups.values()) {
    let mergedMesh = new THREE.Mesh(mergeGeometriesList(group.geos), group.mat);
    mergedMesh.castShadow = group.cast && castShadow;
    mergedMesh.receiveShadow = group.recv && receiveShadow;
    mergedMesh.layers.mask = group.layers;
    mergedGroup.add(mergedMesh);
  }
  for (let mesh of unmergedMeshes) {
    mesh.updateMatrixWorld(true);
    let worldMatrix = mesh.matrixWorld.clone();
    mergedGroup.add(mesh);
    mesh.matrix.copy(worldMatrix);
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
  }
  return mergedGroup;
}
export function createMesh(geometry, material, { cast: castShadow = true, recv: receiveShadow = true } = {}) {
  let mesh = new THREE.Mesh(geometry, material);
  return ((mesh.castShadow = castShadow), (mesh.receiveShadow = receiveShadow), mesh);
}

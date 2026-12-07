// rifle surface shaders, weapon tuning, springs, createWeaponViewmodel and showcaseWeapon
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import { rifleViewmodelGeometry, weaponSpec } from './viewmodel-geometry.js';
import {
  buildGlovedHand,
  countTriangles,
  createMuzzleFlashMesh,
  createReflexSightLens,
  createWeaponMarkingsMesh,
} from './gloved-hands.js';
import { cameraLayer, clamp, clamp01, exponentialDamp, lerp, worldLayer } from '../core/game-core.js';

var rainWetnessUniform = { value: 1 },
  weaponSurfaceDetailGLSL = `
varying vec3 vObjP; varying vec3 vWNrm; varying vec3 vONrm; uniform float uKind; uniform float uRain;
float dh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh3(i), dh3(i + vec3(1,0,0)), f.x), mix(dh3(i + vec3(0,1,0)), dh3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dh3(i + vec3(0,0,1)), dh3(i + vec3(1,0,1)), f.x), mix(dh3(i + vec3(0,1,1)), dh3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 dh2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
vec2 dDrops(vec2 uv, float cell, float seed){ vec2 g = uv / cell, i = floor(g), f = fract(g); float best = 0.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = vec2(float(a), float(b)); vec2 r = dh2(i + o + seed);
    float keep = step(0.70, fract(r.x * 7.31 + r.y * 3.17)); vec2 c = o + 0.2 + 0.6 * r; float rad = (0.16 + 0.22 * fract(r.x * 13.7)) * keep;
    float d = length(f - c); best = max(best, sqrt(max(rad * rad - d * d, 0.0))); }
  return vec2(best * cell, step(1e-6, best)); }
vec3 dBump(vec3 N, float h){ vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx); float det = dot(dpdx, r1); vec3 g = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - g); }
`,
  weaponSurfaceRoughnessGLSL = `
vec3 dP = vObjP; vec3 dAn = abs(vONrm);
vec2 dUV = (dAn.y > dAn.x && dAn.y > dAn.z) ? dP.xz : (dAn.x > dAn.z ? dP.zy : dP.xy);
float dSm = dn3(dP * 36.0), dSm2 = dn3(dP * 150.0 + 7.0), dFine = dn3(dP * 2400.0);
float dHt = 0.0, dR = 0.0;
if (uKind < 0.5) {
  float scuff = smoothstep(0.70, 0.9, dn3(dP * vec3(420.0, 420.0, 26.0) + 3.0));
  float smudge = smoothstep(0.55, 0.8, dn3(dP * 55.0 + 11.0));
  dR = (dSm - 0.5) * 0.20 + (dSm2 - 0.5) * 0.10 + (dFine - 0.5) * 0.08 + scuff * 0.18 - smudge * 0.12;
  dHt = dFine * 0.000010 - scuff * 0.000015;
} else if (uKind < 1.5) {
  float ring = sin(dP.z * 5200.0) * 0.5 + 0.5, streak = dn3(vec3(dP.z * 950.0, 1.0, 2.0));
  dR = (streak - 0.5) * 0.26 + (dSm - 0.5) * 0.14 + (dFine - 0.5) * 0.10;
  dHt = ring * 0.000014 + dFine * 0.000010;
} else {
  float st = dn3(dP * 1500.0) * 0.6 + dn3(dP * 3100.0 + 5.0) * 0.4;
  dR = (dSm - 0.5) * 0.18 + (st - 0.5) * 0.14 - smoothstep(0.6, 0.85, dSm2) * 0.10;
  dHt = st * 0.000075;
}
float dUp = smoothstep(0.30, 0.75, vWNrm.y) * uRain;
vec2 dD1 = dDrops(dUV, 0.0046, 3.0), dD2 = dDrops(dUV + 0.31, 0.0023, 9.0);
float dDrop = max(dD1.y, dD2.y) * dUp, dDropH = max(dD1.x, dD2.x) * dUp;
float dWet = dUp * (0.5 + 0.5 * smoothstep(0.3, 0.7, dSm));
roughnessFactor = clamp(roughnessFactor + dR, 0.10, 1.0);
roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.5, dWet);
roughnessFactor = mix(roughnessFactor, 0.10, dDrop);
diffuseColor.rgb *= 1.0 - 0.18 * dWet;
`,
  weaponSurfaceNormalGLSL = `
normal = dBump(normal, dHt + dDropH * 0.32);
`;
export function patchRifleMaterial(material, surfaceKind) {
  return (
    (material.onBeforeCompile = (shader) => {
      shader.uniforms.uKind = { value: surfaceKind };
      shader.uniforms.uRain = rainWetnessUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vObjP; varying vec3 vWNrm; varying vec3 vONrm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vObjP = position; vONrm = normal; vWNrm = normalize(mat3(modelMatrix) * normal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
` + weaponSurfaceDetailGLSL,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
` + weaponSurfaceRoughnessGLSL,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
` + weaponSurfaceNormalGLSL,
        );
    }),
    (material.customProgramCacheKey = () => 'pac9-detail-' + surfaceKind),
    material
  );
}
// Exported for the pistol module (WP04): the pose/animation helpers it reuses instead of declaring its own.
export var poseVector3Alias = THREE.Vector3,
  poseQuaternionAlias = THREE.Quaternion,
  magazineCapacity = 30,
  reserveAmmo = 150,
  rpmFireRate = 720,
  shotDamage = 26,
  shotRange = 300,
  hipHoldPose = { p: [0.118, -0.122, -0.275], r: [0.034, 0.085, -0.03] },
  sightHoldPose = { p: [0, -weaponSpec.sightY, -0.135], r: [0, 0, 0] },
  sprintHoldPose = { p: [-0.035, 0.004, 0.03], r: [-0.04, 0.62, 0.26] },
  reloadHoldPose = { p: [-0.03, 0.1, -0.02], r: [0.46, 0.22, -0.8] },
  tacticalReloadSeconds = 2.1,
  emptyReloadSeconds = 2.72,
  quinticSmoothstep = (value) => ((value = clamp01(value)), value * value * value * (value * (6 * value - 15) + 10)),
  createSpring = (stiffness, damping) => ({ x: 0, v: 0, k: stiffness, c: damping });
export function springStep(spring, target, deltaTime) {
  let substepCount = deltaTime > 0.012 ? Math.ceil(deltaTime / 0.008) : 1,
    substepDuration = deltaTime / substepCount;
  for (let substepIndex = 0; substepIndex < substepCount; substepIndex++) {
    spring.v += ((target - spring.x) * spring.k - spring.v * spring.c) * substepDuration;
    spring.x += spring.v * substepDuration;
  }
  return spring.x;
}
export var quaternionFromEuler = (eulerX, eulerY, eulerZ, eulerOrder = 'XYZ') =>
  new poseQuaternionAlias().setFromEuler(new THREE.Euler(eulerX, eulerY, eulerZ, eulerOrder));
export async function createWeaponViewmodel(game) {
  let viewmodelRoot = new THREE.Group();
  viewmodelRoot.name = 'viewmodel-pac9';
  let partGeometries = rifleViewmodelGeometry(),
    triangleScaleByMaterial = { anodized_black: 2, gunmetal: 2, brass: 4, glove_fabric: 3, rubber: 4 },
    materialFor = (materialName) =>
      game.mats.get(materialName, {
        triplanar: true,
        vertexColors: true,
        scale: triangleScaleByMaterial[materialName] || 1,
      }),
    makeMesh = (geometry, material) => {
      let mesh = new THREE.Mesh(geometry, material);
      return ((mesh.castShadow = false), (mesh.receiveShadow = true), (mesh.frustumCulled = false), mesh);
    },
    anodizedMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.0085, 0.009, 0.0105),
      roughness: 0.4,
      metalness: 0.45,
      vertexColors: true,
    });
  anodizedMaterial.name = 'pac9_anodised';
  patchRifleMaterial(anodizedMaterial, 0);
  let matteMaterial = new THREE.MeshStandardMaterial({
    color: 16777215,
    roughness: 0.92,
    metalness: 0,
    vertexColors: true,
  });
  matteMaterial.name = 'pac9_matte';
  let phosphateMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.016, 0.016, 0.0165),
    roughness: 0.5,
    metalness: 0.7,
    vertexColors: true,
  });
  phosphateMaterial.name = 'pac9_phosphate';
  patchRifleMaterial(phosphateMaterial, 1);
  let polymerMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.0125, 0.0128, 0.0135),
    roughness: 0.62,
    metalness: 0,
    vertexColors: true,
  });
  polymerMaterial.name = 'pac9_polymer';
  patchRifleMaterial(polymerMaterial, 2);
  let tanPolymerMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.105, 0.08, 0.05),
    roughness: 0.62,
    metalness: 0,
    vertexColors: true,
  });
  tanPolymerMaterial.name = 'pac9_polymer_tan';
  patchRifleMaterial(tanPolymerMaterial, 2);
  viewmodelRoot.add(
    makeMesh(partGeometries.ano, anodizedMaterial),
    makeMesh(partGeometries.gun, phosphateMaterial),
    makeMesh(partGeometries.poly, polymerMaterial),
    makeMesh(partGeometries.plain, matteMaterial),
  );
  let boltMesh = makeMesh(partGeometries.bolt, phosphateMaterial);
  viewmodelRoot.add(boltMesh);
  let magazineGroup = new THREE.Group(),
    magazinePosition = new poseVector3Alias().fromArray(weaponSpec.magPos);
  magazineGroup.position.copy(magazinePosition);
  let cartridgeMesh = makeMesh(partGeometries.round, materialFor('brass'));
  magazineGroup.add(makeMesh(partGeometries.mag, tanPolymerMaterial), cartridgeMesh);
  viewmodelRoot.add(magazineGroup);
  let markingsMesh = null,
    sightLens = null,
    muzzleFlash = null;
  try {
    markingsMesh = createWeaponMarkingsMesh([
      ['model', -0.0168, -0.0315, 0.064, 0.0095, 'L'],
      ['maker', -0.0168, -0.042, 0.064, 0.003, 'L'],
      ['cal', -0.0168, -0.0465, 0.064, 0.0028, 'L'],
      ['prop', -0.0168, -0.071, 0.066, 0.0026, 'L'],
      ['auto', -0.0168, -0.027, -0.0335, 0.0036, 'L'],
      ['semi', -0.0168, -0.0262, -0.049, 0.0036, 'L'],
      ['safe', -0.0168, -0.0362, -0.062, 0.0036, 'L'],
      ['rack', -0.0168, -0.004, -0.205, 0.02, 'L'],
      ['warn', -0.0181, -0.01, 0.03, 0.0062, 'L'],
      ['optic', -0.0195, 0.0735, 0.021, 0.0024, 'L'],
      ['model', 0.0168, -0.0315, 0.068, 0.0095, 'R'],
      ['warn', 0.0168, -0.066, 0.066, 0.0075, 'R'],
      ['rack', 0.0168, -0.004, -0.205, 0.02, 'R'],
      ['auto', 0.0168, -0.027, -0.0335, 0.0036, 'R'],
      ['safe', 0.0168, -0.0362, -0.062, 0.0036, 'R'],
      ['optic', 0.0195, 0.0735, 0.021, 0.0024, 'R'],
      ['cal', 0.0181, 0.0245, -0.055, 0.0026, 'R'],
      ['r2', 0, 0.04365, -0.0816, 0.003, 'T'],
      ['r4', 0, 0.04365, -0.0616, 0.003, 'T'],
      ['r6', 0, 0.04365, 0.0584, 0.003, 'T'],
      ['r8', 0, 0.04365, 0.0784, 0.003, 'T'],
      ['r10', 0, 0.04365, 0.0984, 0.003, 'T'],
      ['r12', 0, 0.04365, 0.1184, 0.003, 'T'],
    ]);
    markingsMesh.castShadow = false;
    markingsMesh.receiveShadow = true;
    markingsMesh.frustumCulled = false;
    viewmodelRoot.add(markingsMesh);
  } catch (markingError) {
    console.warn('[weapon] markings skipped: ' + markingError);
  }
  sightLens = createReflexSightLens(
    weaponSpec.window.map((windowPoint) => [
      windowPoint[0] * 1.01,
      (windowPoint[1] - weaponSpec.sightY) * 1.01 + weaponSpec.sightY,
    ]),
    weaponSpec.lensF + 0.0025,
  );
  sightLens.frustumCulled = false;
  viewmodelRoot.add(sightLens);
  muzzleFlash = createMuzzleFlashMesh();
  muzzleFlash.position.fromArray(weaponSpec.muzzle);
  muzzleFlash.visible = false;
  viewmodelRoot.add(muzzleFlash);
  let toHandSpace = (handOrientation, worldDirection, mirrorX) => {
      let localDirection = new poseVector3Alias(worldDirection[0], worldDirection[1], worldDirection[2])
        .normalize()
        .applyQuaternion(handOrientation.clone().invert());
      return (mirrorX && (localDirection.x *= -1), [localDirection.x, localDirection.y, localDirection.z]);
    },
    gripHandOrientation = quaternionFromEuler(-0.24, 0, 0).multiply(quaternionFromEuler(0, 0, -Math.PI / 2)),
    gripHand = buildGlovedHand({
      mirror: false,
      fingers: [null, [0.62, 1.72, 0.8, 0], [0.68, 1.7, 0.8, -0.03], [0.74, 1.66, 0.8, -0.09]],
      indexPoses: [
        [0.1, 0.16, 0.1, 0.05],
        [0.46, 1.15, 0.5, 0],
      ],
      thumb: [
        toHandSpace(gripHandOrientation, [-0.85, 0.05, -0.5]),
        toHandSpace(gripHandOrientation, [-0.6, -0.05, -0.8]),
        toHandSpace(gripHandOrientation, [-0.05, -0.2, -0.97]),
      ],
      forearm: toHandSpace(gripHandOrientation, [0.27, -0.44, 0.86]),
      sleeve: 0.34,
    }),
    gripHandGroup = new THREE.Group();
  gripHandGroup.quaternion.copy(gripHandOrientation);
  gripHandGroup.position
    .fromArray(weaponSpec.grip)
    .sub(new poseVector3Alias(0.006, -0.031, -0.085).applyQuaternion(gripHandOrientation));
  let gloveMaterial = materialFor('glove_fabric');
  gripHandGroup.add(makeMesh(gripHand.fabric, gloveMaterial));
  let indexFingerMesh = makeMesh(gripHand.index[0].clone(), gloveMaterial);
  gripHandGroup.add(indexFingerMesh);
  viewmodelRoot.add(gripHandGroup);
  let indexBaseAttributes = gripHand.index[0].attributes,
    indexTipAttributes = gripHand.index[1].attributes,
    lastFingerCurl = -1;
  function setFingerCurl(curlAmount) {
    if (Math.abs(curlAmount - lastFingerCurl) < 0.004) return;
    lastFingerCurl = curlAmount;
    let targetPositions = indexFingerMesh.geometry.attributes.position,
      targetNormals = indexFingerMesh.geometry.attributes.normal,
      basePositions = indexBaseAttributes.position.array,
      tipPositions = indexTipAttributes.position.array,
      baseNormals = indexBaseAttributes.normal.array,
      tipNormals = indexTipAttributes.normal.array;
    for (let componentIndex = 0; componentIndex < basePositions.length; componentIndex++) {
      targetPositions.array[componentIndex] =
        basePositions[componentIndex] + (tipPositions[componentIndex] - basePositions[componentIndex]) * curlAmount;
      targetNormals.array[componentIndex] =
        baseNormals[componentIndex] + (tipNormals[componentIndex] - baseNormals[componentIndex]) * curlAmount;
    }
    targetPositions.needsUpdate = true;
    targetNormals.needsUpdate = true;
  }
  let supportHandOrientation = quaternionFromEuler(0, 0, Math.PI / 2).multiply(quaternionFromEuler(0.06, 0, 0)),
    supportHand = buildGlovedHand({
      mirror: true,
      fingers: [
        [1.27, 1.42, 0.75, 0.02],
        [1.3, 1.45, 0.75, 0],
        [1.3, 1.45, 0.75, -0.02],
        [1.33, 1.45, 0.75, -0.05],
      ],
      thumb: [
        toHandSpace(supportHandOrientation, [0, 0.25, -0.97], true),
        toHandSpace(supportHandOrientation, [0.05, 0.1, -0.99], true),
        toHandSpace(supportHandOrientation, [0, 0, -1], true),
      ],
      forearm: toHandSpace(supportHandOrientation, [-0.5, -0.35, 0.79], true),
      sleeve: 0.34,
    }),
    supportHandGroup = new THREE.Group();
  supportHandGroup.add(makeMesh(supportHand.fabric, gloveMaterial));
  viewmodelRoot.add(supportHandGroup);
  let defaultGripPoint = new poseVector3Alias(0, -0.015, -0.055),
    handPose = (orientation, position, gripPoint = defaultGripPoint) => ({
      q: orientation.clone(),
      p: new poseVector3Alias(position[0], position[1], position[2]).sub(
        gripPoint.clone().applyQuaternion(orientation),
      ),
    }),
    offsetPose = (basePose, offsetX, offsetY, offsetZ, overrideOrientation = null) => ({
      q: overrideOrientation ? overrideOrientation.clone() : basePose.q.clone(),
      p: basePose.p.clone().add(new poseVector3Alias(offsetX, offsetY, offsetZ)),
    }),
    reloadHandOrientation = quaternionFromEuler(0, 0, Math.PI / 2).multiply(quaternionFromEuler(0.12, 0, 0)),
    restHandPose = handPose(supportHandOrientation, [-0.015, -0.062, -0.236]),
    reloadStartPose = handPose(reloadHandOrientation, [-0.0135, -0.15, -0.0745]),
    magOutPose = offsetPose(reloadStartPose, -0.035, -0.02, 0.01),
    magAwayPose = offsetPose(
      reloadStartPose,
      -0.06,
      -0.3,
      0.13,
      reloadHandOrientation.clone().multiply(quaternionFromEuler(-0.5, 0, 0.25)),
    ),
    magInPose = offsetPose(reloadStartPose, 0, -0.035, 0.004),
    reloadSettlePose = offsetPose(reloadStartPose, -0.004, -0.06, 0),
    handReleasePose = offsetPose(reloadStartPose, 0, -0.012, 0),
    chargingHandleOrientation = quaternionFromEuler(-0.6, 0, 0).multiply(
      new poseQuaternionAlias().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(
          new poseVector3Alias(0, 0, 1),
          new poseVector3Alias(-1, 0, 0),
          new poseVector3Alias(0, -1, 0),
        ),
      ),
    ),
    chargingHandlePose = handPose(
      chargingHandleOrientation,
      [weaponSpec.handlePos[0] - 0.004, weaponSpec.handlePos[1], weaponSpec.handlePos[2]],
      new poseVector3Alias(0, -0.024, -0.118),
    ),
    boltRackPose = offsetPose(chargingHandlePose, 0, 0, weaponSpec.boltTravel),
    tacticalReloadTrack = [
      [0, restHandPose],
      [0.1, restHandPose],
      [0.36, magOutPose],
      [0.44, reloadStartPose],
      [0.5, reloadStartPose],
      [0.8, magAwayPose],
      [0.98, magAwayPose],
      [1.28, magInPose],
      [1.35, reloadStartPose],
      [1.45, reloadSettlePose],
      [1.52, handReleasePose],
      [1.62, reloadStartPose],
      [1.7, magOutPose],
      [2.02, restHandPose],
      [9, restHandPose],
    ],
    emptyReloadTrack = [
      ...tacticalReloadTrack.slice(0, 12),
      [1.7, magOutPose],
      [1.96, chargingHandlePose],
      [2.02, chargingHandlePose],
      [2.14, boltRackPose],
      [2.19, boltRackPose],
      [2.26, chargingHandlePose],
      [2.36, chargingHandlePose],
      [2.66, restHandPose],
      [9, restHandPose],
    ],
    magOutTime = 0.47,
    magInTime = 1.345,
    boltLockTime = 2.02,
    boltReleaseTime = 2.14,
    boltRackTime = 2.19,
    sampledHandPosition = new poseVector3Alias(),
    sampledHandOrientation = new poseQuaternionAlias(),
    magazineRotation = new poseQuaternionAlias(),
    // No effect today: three scratch vectors allocated beside the reload scratches but never read
    // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    unusedScratchPosition = new poseVector3Alias(),
    unusedScratchOffset = new poseVector3Alias(),
    unusedScratchDirection = new poseVector3Alias();
  function sampleReloadTrack(track, trackTime) {
    let segmentIndex = 0;
    for (; segmentIndex < track.length - 2 && trackTime > track[segmentIndex + 1][0]; ) segmentIndex++;
    let fromKeyframe = track[segmentIndex],
      toKeyframe = track[segmentIndex + 1],
      keyframeBlend = quinticSmoothstep(
        (trackTime - fromKeyframe[0]) / Math.max(1e-4, toKeyframe[0] - fromKeyframe[0]),
      );
    sampledHandPosition.copy(fromKeyframe[1].p).lerp(toKeyframe[1].p, keyframeBlend);
    sampledHandOrientation.copy(fromKeyframe[1].q).slerp(toKeyframe[1].q, keyframeBlend);
  }
  supportHandGroup.position.copy(restHandPose.p);
  supportHandGroup.quaternion.copy(restHandPose.q);
  let reloadHandInverse = reloadHandOrientation.clone().invert();
  viewmodelRoot.traverse((child) => {
    child.layers.set(cameraLayer);
  });
  game.camera.add(viewmodelRoot);
  let triangleCount =
      Object.values(partGeometries).reduce((runningTotal, geometry) => runningTotal + countTriangles(geometry), 0) +
      countTriangles(gripHand.fabric) +
      countTriangles(gripHand.index[0]) +
      countTriangles(supportHand.fabric) +
      (markingsMesh ? countTriangles(markingsMesh.geometry) : 0) +
      2,
    meshCount = 0;
  viewmodelRoot.traverse((child) => {
    if (child.isMesh) {
      meshCount++;
    }
  });
  console.log(
    `[weapon] ${weaponSpec.name}: ${Math.round(triangleCount)} tris, ${meshCount} meshes (flash only while firing)`,
  );
  let shotRandom = game.rng && game.rng.fork ? game.rng.fork() : Math.random,
    motionState = {
      t: 0,
      cooldown: 0,
      prevFire: false,
      dryDone: false,
      autoReload: -1,
      reload: null,
      burst: 0,
      lastShot: -9,
      bloom: 0,
      heat: 0,
      smoke: 0,
      smokeTick: 0,
      adsLin: 0,
      adsE: 0,
      sprintT: 0,
      reloadW: 0,
      rackW: 0,
      bobPhase: 0,
      bobAmt: 0,
      finger: 0,
      boltT: 9,
      boltLocked: false,
      flashT: 0,
      flashDur: 0.05,
      recPhase: 0,
      wasGround: true,
      lastVy: 0,
      spreadS: 0.0125,
      idleT: 0,
      inspect: -1,
      kZ: createSpring(520, 30),
      kP: createSpring(380, 26),
      kY: createSpring(300, 22),
      kR: createSpring(300, 20),
      swY: createSpring(110, 15),
      swP: createSpring(110, 15),
      jY: createSpring(140, 13),
      jP: createSpring(140, 13),
      bump: createSpring(600, 30),
    },
    debugFlags = { freeze: false, reloadT: null, empty: false, flash: false, noFire: false },
    // Set by the arsenal (WP03) while a weapon is being drawn: the trigger then reads as released.
    rifleFireBlocked = false,
    weaponApi = {
      name: weaponSpec.name,
      ammo: magazineCapacity,
      magSize: magazineCapacity,
      reserve: reserveAmmo,
      state: 'idle',
      ads: 0,
      spread: 0.0125,
      damage: shotDamage,
      rpm: rpmFireRate,
      root: viewmodelRoot,
      debug: debugFlags,
      info: { tris: Math.round(triangleCount), meshes: meshCount },
      update: updateWeapon,
      reset: resetWeapon,
      cancelReload: cancelRifleReload,
      setFireBlocked(blocked) {
        rifleFireBlocked = !!blocked;
      },
      setVisible(visible) {
        viewmodelRoot.visible = !!visible;
      },
      muzzleWorld: muzzleWorldPosition,
      reloadNow: startReload,
      addAmmo(amount) {
        weaponApi.reserve += amount;
      },
      setWetness(wetness) {
        rainWetnessUniform.value = Math.max(0, Math.min(1, +wetness || 0));
      },
      snap() {
        motionState.adsLin = game.input.ads ? 1 : 0;
        for (let springName of ['kZ', 'kP', 'kY', 'kR', 'swY', 'swP', 'jY', 'jP', 'bump']) {
          motionState[springName].x = 0;
          motionState[springName].v = 0;
        }
        motionState.sprintT = game.player.sprinting ? 1 : 0;
      },
    };
  function resetWeapon() {
    weaponApi.ammo = magazineCapacity;
    weaponApi.reserve = reserveAmmo;
    weaponApi.state = 'idle';
    weaponApi.ads = 0;
    Object.assign(motionState, {
      cooldown: 0,
      prevFire: false,
      dryDone: false,
      autoReload: -1,
      reload: null,
      burst: 0,
      lastShot: -9,
      bloom: 0,
      heat: 0,
      smoke: 0,
      adsLin: 0,
      adsE: 0,
      sprintT: 0,
      reloadW: 0,
      boltT: 9,
      boltLocked: false,
      flashT: 0,
      idleT: 0,
      inspect: -1,
    });
    for (let springName of ['kZ', 'kP', 'kY', 'kR', 'swY', 'swP', 'jY', 'jP', 'bump']) {
      motionState[springName].x = 0;
      motionState[springName].v = 0;
    }
    cartridgeMesh.visible = true;
    magazineGroup.visible = true;
    magazineGroup.position.copy(magazinePosition);
    magazineGroup.quaternion.identity();
    supportHandGroup.position.copy(restHandPose.p);
    supportHandGroup.quaternion.copy(restHandPose.q);
  }
  // FR-014: the arsenal cancels a reload in progress when the player switches weapon. Rounds move only at
  // the 'magin' phase, so before it nothing moved and after it the transfer is complete: the counts are
  // already correct and are never touched here. Returns whether a reload was cancelled.
  function cancelRifleReload() {
    if (!motionState.reload) return false;
    // The developer showcase pose (debug.reloadT) is re-applied from the outside every frame, so cancelling
    // it here would be undone on the next update; the debug reload is left alone.
    if (debugFlags.reloadT != null) return false;
    let cancelledWasEmpty = motionState.reload.empty;
    motionState.reload = null;
    motionState.reloadW = 0;
    motionState.rackW = 0;
    motionState.autoReload = -1;
    supportHandGroup.position.copy(restHandPose.p);
    supportHandGroup.quaternion.copy(restHandPose.q);
    magazineGroup.position.copy(magazinePosition);
    magazineGroup.quaternion.identity();
    cartridgeMesh.visible = weaponApi.ammo > 0;
    motionState.boltLocked = weaponApi.ammo <= 0;
    game.events.emit('weapon:reload', { phase: 'cancel', empty: cancelledWasEmpty, weapon: 'rifle' });
    return true;
  }
  // No effect today: a transform matrix declared beside the world-space helpers but never read
  // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  let unusedTransformMatrix = new THREE.Matrix4();
  function viewModelPointToWorld(localPoint, worldPoint) {
    viewmodelRoot.updateMatrix();
    worldPoint.fromArray(localPoint).applyMatrix4(viewmodelRoot.matrix);
    let camera = game.camera,
      fieldOfViewRatio = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((game.viewCamera.fov * Math.PI) / 360);
    return (
      (worldPoint.x *= fieldOfViewRatio),
      (worldPoint.y *= fieldOfViewRatio),
      worldPoint.applyQuaternion(camera.quaternion).add(camera.position)
    );
  }
  function muzzleWorldPosition(target = new poseVector3Alias()) {
    return viewModelPointToWorld(weaponSpec.muzzle, target);
  }
  function startReload() {
    if (motionState.reload || weaponApi.ammo >= weaponApi.magSize || weaponApi.reserve <= 0) return false;
    let isEmpty = weaponApi.ammo <= 0;
    return (
      (motionState.reload = { t: 0, T: isEmpty ? emptyReloadSeconds : tacticalReloadSeconds, empty: isEmpty, f: {} }),
      (motionState.autoReload = -1),
      game.events.emit('weapon:reload', { phase: 'start', empty: isEmpty, weapon: 'rifle' }),
      true
    );
  }
  let shotDirection = new poseVector3Alias(),
    muzzlePosition = new poseVector3Alias(),
    impactPoint = new poseVector3Alias(),
    ejectionPosition = new poseVector3Alias(),
    ejectionVelocity = new poseVector3Alias(),
    shotOrigin = new poseVector3Alias();
  function fireShot() {
    let player = game.player,
      camera = game.camera;
    weaponApi.ammo--;
    motionState.burst++;
    motionState.lastShot = motionState.t;
    motionState.heat = Math.min(1.3, motionState.heat + 0.05);
    let spreadRadians = weaponApi.spread,
      scatterAngle = shotRandom() * Math.PI * 2,
      scatterRadius = Math.tan(spreadRadians) * Math.sqrt(shotRandom());
    shotDirection
      .set(Math.cos(scatterAngle) * scatterRadius, Math.sin(scatterAngle) * scatterRadius, -1)
      .normalize()
      .applyQuaternion(camera.quaternion);
    shotOrigin.copy(player.eye || camera.position);
    let shotHit = null;
    try {
      shotHit = game.combat.playerShot(shotOrigin, shotDirection, { damage: shotDamage, range: shotRange });
    } catch {}
    if (shotHit && shotHit.point) {
      impactPoint.copy(shotHit.point);
    } else {
      impactPoint.copy(shotOrigin).addScaledVector(shotDirection, shotRange);
    }
    muzzleWorldPosition(muzzlePosition);
    let effects = game.fx;
    if (effects) {
      if (effects.tracer) {
        effects.tracer(muzzlePosition, impactPoint);
      }
      if (effects.shell) {
        viewModelPointToWorld(weaponSpec.eject, ejectionPosition);
        ejectionVelocity
          .set(2 + shotRandom() * 1.2, 1.2 + shotRandom() * 0.8, 0.5 - shotRandom() * 0.6)
          .applyQuaternion(camera.quaternion);
        if (player.vel) {
          ejectionVelocity.add(player.vel);
        }
        effects.shell(ejectionPosition, ejectionVelocity);
      }
    }
    if (game.render && game.render.lightPool) {
      game.render.lightPool.flash(muzzlePosition, 16756832, 45, 9, 0.05);
    }
    game.events.emit('weapon:fire', {
      origin: shotOrigin,
      dir: shotDirection,
      muzzle: muzzlePosition,
      ads: motionState.adsE,
      weapon: 'rifle',
    });
    let recoilScale = lerp(1, 0.55, motionState.adsE) * (player.crouching ? 0.85 : 1),
      shotsInBurst = motionState.burst,
      burstRecoilScale = shotsInBurst <= 9 ? 1 : 0.38,
      yawKick =
        (shotsInBurst < 4
          ? (shotRandom() - 0.5) * 0.0022
          : Math.sin(shotsInBurst * 0.57 + motionState.recPhase) * 0.0042 + (shotRandom() - 0.5) * 0.002) * recoilScale;
    if (player.addRecoil) {
      player.addRecoil(0.0068 * burstRecoilScale * recoilScale * (0.85 + shotRandom() * 0.3), yawKick);
    }
    if (player.addShake) {
      player.addShake(0.12 * recoilScale);
    }
    motionState.kZ.v += 1.5 * lerp(1, 0.6, motionState.adsE);
    motionState.kP.v += 1.5 * recoilScale;
    motionState.kY.v += (shotRandom() - 0.5) * 1 * recoilScale;
    motionState.kR.v += (shotRandom() - 0.5) * 1.8 * recoilScale;
    motionState.bloom = Math.min(1, motionState.bloom + 0.17);
    motionState.flashT = motionState.flashDur = 0.036 + shotRandom() * 0.02;
    let flashUniforms = muzzleFlash.material.uniforms;
    flashUniforms.uSeed.value = shotRandom() * 100;
    flashUniforms.uJet.value = 0.6 + shotRandom() * 0.6;
    muzzleFlash.rotation.z = (shotRandom() - 0.5) * 0.4;
    let flashScale = (0.8 + shotRandom() * 0.5) * lerp(1, 0.62, motionState.adsE);
    muzzleFlash.scale.set(flashScale, flashScale, flashScale * (0.8 + shotRandom() * 0.5));
    motionState.boltT = 0;
    if (weaponApi.ammo <= 0) {
      motionState.boltLocked = true;
      cartridgeMesh.visible = false;
    }
  }
  function updateWeapon(deltaTime) {
    let player = game.player,
      input = game.input;
    if (!player || !input || !player.alive) {
      motionState.prevFire = false;
      if (muzzleFlash) {
        muzzleFlash.visible = false;
      }
      return;
    }
    motionState.t += deltaTime;
    let fireHeld = !!input.fire && viewmodelRoot.visible && !debugFlags.noFire && !rifleFireBlocked,
      // No effect today: the rising-edge test for a fresh trigger pull is computed every frame but never
      // read — full-auto fire only needs the held state (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal
      // is a later decision).
      firePressed = fireHeld && !motionState.prevFire;
    motionState.prevFire = fireHeld;
    fireHeld || (motionState.dryDone = false);
    let isSprinting = !!player.sprinting && !fireHeld && !input.ads && !motionState.reload;
    motionState.sprintT = exponentialDamp(motionState.sprintT, isSprinting ? 1 : 0, 9, deltaTime);
    if (input.pressed && input.pressed('reload')) {
      startReload();
    }
    if (motionState.autoReload >= 0) {
      motionState.autoReload -= deltaTime;
      if (motionState.autoReload < 0) {
        startReload();
      }
    }
    let manualBoltPull = 0;
    if (
      (debugFlags.reloadT != null &&
        !motionState.reload &&
        (motionState.reload = {
          t: 0,
          T: debugFlags.empty ? emptyReloadSeconds : tacticalReloadSeconds,
          empty: debugFlags.empty,
          f: {},
        }),
      motionState.reload)
    ) {
      let reloadState = motionState.reload;
      if (debugFlags.reloadT != null) {
        reloadState.t = debugFlags.reloadT;
      } else {
        reloadState.t += deltaTime;
      }
      let reloadTime = reloadState.t,
        emitReloadPhase = (phaseName, phaseTime) =>
          reloadTime >= phaseTime && !reloadState.f[phaseName]
            ? ((reloadState.f[phaseName] = 1),
              game.events.emit('weapon:reload', {
                phase: phaseName,
                empty: reloadState.empty,
                weapon: 'rifle',
              }),
              true)
            : false;
      if (
        (emitReloadPhase('magout', magOutTime) && (motionState.bump.v -= 0.25),
        reloadTime > 0.86 && !reloadState.f.fresh && ((reloadState.f.fresh = 1), (cartridgeMesh.visible = true)),
        emitReloadPhase('magin', magInTime))
      ) {
        motionState.bump.v += 0.55;
        let roundsToLoad = Math.min(weaponApi.magSize - weaponApi.ammo, weaponApi.reserve);
        weaponApi.ammo += roundsToLoad;
        weaponApi.reserve -= roundsToLoad;
        reloadState.empty || (motionState.boltLocked = false);
      }
      if (reloadTime >= 1.5 && !reloadState.f.tap) {
        reloadState.f.tap = 1;
        motionState.bump.v += 0.4;
      }
      if (reloadState.empty) {
        if (reloadTime >= boltLockTime) {
          manualBoltPull =
            reloadTime < boltReleaseTime
              ? quinticSmoothstep((reloadTime - boltLockTime) / (boltReleaseTime - boltLockTime))
              : reloadTime < boltRackTime
                ? 1
                : Math.max(0, 1 - (reloadTime - boltRackTime) / 0.035);
        }
        if (emitReloadPhase('bolt', boltRackTime)) {
          motionState.boltLocked = false;
          motionState.bump.v += 0.3;
          motionState.kZ.v -= 0.5;
        }
      }
      sampleReloadTrack(reloadState.empty ? emptyReloadTrack : tacticalReloadTrack, reloadTime);
      supportHandGroup.position.copy(sampledHandPosition);
      supportHandGroup.quaternion.copy(sampledHandOrientation);
      if (reloadTime >= magOutTime && reloadTime < magInTime) {
        magazineRotation.copy(sampledHandOrientation).multiply(reloadHandInverse);
        magazineGroup.quaternion.copy(magazineRotation);
        magazineGroup.position
          .copy(magazinePosition)
          .sub(reloadStartPose.p)
          .applyQuaternion(magazineRotation)
          .add(sampledHandPosition);
      } else {
        magazineGroup.quaternion.identity();
        magazineGroup.position.copy(magazinePosition);
      }
      let reloadInWeight = quinticSmoothstep(reloadTime / 0.3),
        reloadOutWeight = 1 - quinticSmoothstep((reloadTime - (reloadState.T - 0.46)) / 0.4);
      motionState.reloadW = Math.min(reloadInWeight, reloadOutWeight);
      motionState.rackW = reloadState.empty ? quinticSmoothstep((reloadTime - 1.62) / 0.3) * reloadOutWeight : 0;
      if (reloadTime >= reloadState.T && debugFlags.reloadT == null) {
        motionState.reload = null;
        motionState.reloadW = 0;
        motionState.rackW = 0;
        game.events.emit('weapon:reload', { phase: 'done', weapon: 'rifle' });
        supportHandGroup.position.copy(restHandPose.p);
        supportHandGroup.quaternion.copy(restHandPose.q);
      }
    }
    motionState.cooldown -= deltaTime;
    let canFire = !motionState.reload && motionState.sprintT < 0.45;
    if (fireHeld && canFire)
      if (weaponApi.ammo > 0) {
        let shotsFired = 0;
        for (; motionState.cooldown <= 0 && weaponApi.ammo > 0 && shotsFired < 3; ) {
          fireShot();
          motionState.cooldown += 60 / rpmFireRate;
          shotsFired++;
        }
      } else
        motionState.dryDone ||
          ((motionState.dryDone = true),
          game.events.emit('weapon:dry', { weapon: 'rifle' }),
          (motionState.bump.v -= 0.08),
          weaponApi.reserve > 0 && (motionState.autoReload = 0.32));
    if (motionState.cooldown < 0) {
      motionState.cooldown = Math.max(motionState.cooldown, -0.001);
    }
    if (motionState.t - motionState.lastShot > 0.24) {
      if (motionState.burst > 0) {
        motionState.recPhase = shotRandom() * 6.28;
      }
      motionState.burst = 0;
    }
    motionState.bloom = Math.max(0, motionState.bloom - deltaTime * 1.5);
    if (
      motionState.t - motionState.lastShot > 0.11 &&
      motionState.t - motionState.lastShot < 0.11 + deltaTime * 1.5 &&
      motionState.heat > 0.4
    ) {
      motionState.smoke = Math.min(1.6, motionState.heat * 1.3);
    }
    if (motionState.smoke > 0) {
      motionState.smoke -= deltaTime;
      motionState.smokeTick -= deltaTime;
      if (motionState.smokeTick <= 0 && game.fx && game.fx.smoke) {
        motionState.smokeTick = 0.085;
        muzzleWorldPosition(muzzlePosition);
        game.fx.smoke(muzzlePosition, {
          size: 0.1 + motionState.smoke * 0.06,
          life: 1.3,
          rise: 0.5,
          count: 1,
          alpha: 0.22,
        });
      }
    }
    motionState.heat = Math.max(0, motionState.heat - deltaTime * 0.2);
    // The fire-blocked draw also releases aim (research R7); aim resumes on its own once the draw ends and
    // the trigger is still held, because this reads input.ads every frame.
    let isAiming = !!input.ads && !rifleFireBlocked && !motionState.reload && motionState.sprintT < 0.35;
    motionState.adsLin = clamp(motionState.adsLin + (isAiming ? deltaTime : -deltaTime) / 0.18, 0, 1);
    motionState.adsE = quinticSmoothstep(motionState.adsLin);
    weaponApi.ads = motionState.adsE;
    let moveSpeed = player.speed || 0,
      speedFraction = clamp01(moveSpeed / 6),
      targetSpread =
        lerp(0.0125, 0.0012, motionState.adsE) +
        speedFraction * lerp(0.013, 0.004, motionState.adsE) +
        motionState.bloom * lerp(0.0065, 0.0022, motionState.adsE) +
        (player.onGround === false ? 0.022 : 0) -
        (player.crouching ? 0.002 * (1 - motionState.adsE) : 0);
    motionState.spreadS = exponentialDamp(motionState.spreadS, targetSpread, 18, deltaTime);
    weaponApi.spread = motionState.spreadS;
    if (
      fireHeld ||
      !!input.ads ||
      !!motionState.reload ||
      moveSpeed > 0.2 ||
      (input.look && Math.abs(input.look.dx) + Math.abs(input.look.dy) > 0.002) ||
      motionState.sprintT > 0.1
    ) {
      motionState.idleT = 0;
      if (motionState.inspect >= 0) {
        motionState.inspect = Math.max(motionState.inspect, 2.9);
      }
    } else {
      motionState.idleT += deltaTime;
    }
    if (motionState.inspect < 0 && motionState.idleT > 24) {
      motionState.inspect = 0;
    }
    let inspectCantWeight = 0,
      inspectYawWeight = 0,
      inspectLiftWeight = 0;
    if (motionState.inspect >= 0) {
      let inspectTime = (motionState.inspect += deltaTime);
      inspectCantWeight = quinticSmoothstep(inspectTime / 0.5) * (1 - quinticSmoothstep((inspectTime - 1.4) / 0.5));
      inspectYawWeight =
        quinticSmoothstep((inspectTime - 1.5) / 0.5) * (1 - quinticSmoothstep((inspectTime - 2.8) / 0.5));
      inspectLiftWeight = quinticSmoothstep(inspectTime / 0.5) * (1 - quinticSmoothstep((inspectTime - 2.9) / 0.5));
      if (inspectTime > 3.5) {
        motionState.inspect = -1;
        motionState.idleT = 0;
      }
    }
    weaponApi.state = motionState.reload
      ? 'reloading'
      : motionState.inspect >= 0
        ? 'inspect'
        : motionState.sprintT > 0.5
          ? 'sprinting'
          : motionState.t - motionState.lastShot < 0.14
            ? 'firing'
            : 'idle';
    motionState.boltT += deltaTime;
    let boltCycleDuration = 0.072,
      boltAnimation =
        motionState.boltT < boltCycleDuration ? Math.sin((Math.PI * motionState.boltT) / boltCycleDuration) : 0;
    if (motionState.boltLocked && motionState.boltT > boltCycleDuration * 0.5) {
      boltAnimation = Math.max(boltAnimation, 0.86);
    }
    boltMesh.position.z = weaponSpec.boltTravel * Math.max(boltAnimation * 0.95, manualBoltPull);
    motionState.finger = exponentialDamp(
      motionState.finger,
      (fireHeld && canFire) || debugFlags.flash ? 1 : 0,
      30,
      deltaTime,
    );
    setFingerCurl(motionState.finger);
    let flashUniforms = muzzleFlash.material.uniforms;
    if (
      (debugFlags.flash && ((motionState.flashT = motionState.flashDur = 0.05), (flashUniforms.uSeed.value = 3.7)),
      (motionState.flashT -= deltaTime),
      (flashUniforms.uInt.value =
        motionState.flashT > 0 ? 9.5 * Math.sqrt(Math.max(0, motionState.flashT / motionState.flashDur)) : 0),
      (flashUniforms.uHeat.value = clamp01((motionState.heat - 0.45) / 0.8) * 2.2),
      (muzzleFlash.visible = flashUniforms.uInt.value > 0 || flashUniforms.uHeat.value > 0.02),
      debugFlags.freeze)
    )
      return;
    let isGrounded = player.onGround !== false,
      verticalVelocity = player.vel ? player.vel.y : 0;
    motionState.bobAmt = exponentialDamp(motionState.bobAmt, isGrounded ? clamp01(moveSpeed / 3.6) : 0, 8, deltaTime);
    motionState.bobPhase += deltaTime * (moveSpeed > 0.3 && isGrounded ? 5.2 + moveSpeed * 1.55 : 0);
    let bobAngle = motionState.bobPhase,
      bobScale = motionState.bobAmt * lerp(1, 0.12, motionState.adsE) * (1 + motionState.sprintT * 1.4),
      sideBobOffset = Math.sin(bobAngle) * 0.006 * bobScale,
      verticalBobOffset =
        (Math.sin(2 * bobAngle) * 0.0042 - Math.pow(0.5 + 0.5 * Math.cos(2 * bobAngle + 0.6), 4) * 0.0048) * bobScale,
      idleMotionScale = lerp(1, 0.3, motionState.adsE),
      idleTime = motionState.t,
      lookSwayScale = lerp(1, 0.4, motionState.adsE);
    if (
      ((motionState.swY.v += clamp(input.look ? input.look.dx : 0, -0.2, 0.2) * 3.2 * lookSwayScale),
      (motionState.swP.v += clamp(input.look ? input.look.dy : 0, -0.2, 0.2) * 2.6 * lookSwayScale),
      springStep(motionState.swY, 0, deltaTime),
      springStep(motionState.swP, 0, deltaTime),
      (motionState.swY.x = clamp(motionState.swY.x, -0.09, 0.09)),
      (motionState.swP.x = clamp(motionState.swP.x, -0.07, 0.07)),
      motionState.wasGround &&
        !isGrounded &&
        verticalVelocity > 1 &&
        ((motionState.jY.v -= 0.22), (motionState.jP.v += 0.7)),
      !motionState.wasGround && isGrounded)
    ) {
      let landingImpulse = clamp(-motionState.lastVy * 0.06, 0, 0.6);
      motionState.jY.v -= landingImpulse;
      motionState.jP.v -= landingImpulse * 3.2;
      motionState.kR.v += (shotRandom() - 0.5) * landingImpulse * 2;
    }
    motionState.wasGround = isGrounded;
    isGrounded || (motionState.lastVy = verticalVelocity);
    springStep(motionState.jY, isGrounded ? 0 : clamp(-verticalVelocity * 0.0045, -0.02, 0.024), deltaTime);
    springStep(motionState.jP, isGrounded ? 0 : clamp(verticalVelocity * 0.012, -0.06, 0.06), deltaTime);
    springStep(motionState.kZ, 0, deltaTime);
    springStep(motionState.kP, 0, deltaTime);
    springStep(motionState.kY, 0, deltaTime);
    springStep(motionState.kR, 0, deltaTime);
    springStep(motionState.bump, 0, deltaTime);
    let moveX = input.move ? input.move.x : 0,
      moveY = input.move ? input.move.y : 0,
      hipWeight = 1 - motionState.adsE,
      aimWeight = motionState.adsE,
      sprintWeight = motionState.sprintT,
      reloadWeight = motionState.reloadW,
      rackWeight = motionState.rackW,
      holdPositionX =
        lerp(hipHoldPose.p[0], sightHoldPose.p[0], aimWeight) +
        sprintHoldPose.p[0] * sprintWeight +
        reloadHoldPose.p[0] * reloadWeight +
        sideBobOffset +
        Math.sin(idleTime * 0.85 + 1) * 0.0012 * idleMotionScale -
        motionState.swY.x * 0.06 -
        moveX * 0.004 * hipWeight -
        0.035 * inspectLiftWeight,
      holdPositionY =
        lerp(hipHoldPose.p[1], sightHoldPose.p[1], aimWeight) +
        sprintHoldPose.p[1] * sprintWeight +
        reloadHoldPose.p[1] * reloadWeight +
        verticalBobOffset +
        Math.sin(idleTime * 1.7) * 0.0016 * idleMotionScale +
        motionState.swP.x * 0.05 +
        motionState.jY.x +
        motionState.bump.x * 0.6 +
        0.045 * inspectLiftWeight,
      holdPositionZ =
        lerp(hipHoldPose.p[2], sightHoldPose.p[2], aimWeight) +
        sprintHoldPose.p[2] * sprintWeight +
        reloadHoldPose.p[2] * reloadWeight +
        motionState.kZ.x * 0.55 +
        moveY * 0.004 * hipWeight * (1 - sprintWeight),
      holdPitch =
        hipHoldPose.r[0] * hipWeight +
        sprintHoldPose.r[0] * sprintWeight +
        reloadHoldPose.r[0] * reloadWeight -
        0.16 * rackWeight +
        Math.sin(idleTime * 1.7 + 0.8) * 0.0035 * idleMotionScale +
        Math.sin(2 * bobAngle + 0.5) * 0.008 * bobScale +
        motionState.swP.x +
        motionState.jP.x +
        motionState.kP.x +
        motionState.bump.x * 1.5 +
        0.3 * inspectLiftWeight,
      holdYaw =
        hipHoldPose.r[1] * hipWeight +
        sprintHoldPose.r[1] * sprintWeight +
        reloadHoldPose.r[1] * reloadWeight +
        Math.sin(idleTime * 0.6) * 0.002 * idleMotionScale +
        Math.sin(bobAngle) * 0.01 * bobScale +
        motionState.swY.x +
        motionState.kY.x +
        0.18 * inspectLiftWeight +
        0.25 * inspectYawWeight,
      holdRoll =
        hipHoldPose.r[2] * hipWeight +
        sprintHoldPose.r[2] * sprintWeight +
        reloadHoldPose.r[2] * reloadWeight +
        0.62 * rackWeight +
        Math.sin(bobAngle) * 0.014 * bobScale +
        motionState.swY.x * 0.7 -
        moveX * 0.035 * hipWeight +
        motionState.kR.x -
        0.75 * inspectCantWeight +
        0.55 * inspectYawWeight +
        Math.sin(idleTime * 0.5) * 0.004 * idleMotionScale;
    viewmodelRoot.position.set(holdPositionX, holdPositionY, holdPositionZ);
    viewmodelRoot.rotation.set(holdPitch, holdYaw, holdRoll, 'YXZ');
  }
  return (resetWeapon(), weaponApi);
}
export async function showcaseWeapon(game) {
  let weapon = await createWeaponViewmodel(game);
  game.weapon = weapon;
  let viewmodelRoot = weapon.root,
    displayCameraPosition = new poseVector3Alias(0, 1.68, 4),
    displayLookDirections = {
      south: [0.28, -0.01, 1],
      east: [1, 0, 0.25],
      north: [-0.2, -0.01, -1],
      west: [-1, 0, 0.1],
      nw: [-0.75, -0.01, -0.65],
    },
    showcaseShots = {
      side: [Math.PI, [1.12, 1.3, 0.11], [0, 1.235, 0.11], 30],
      right: [0, [1.12, 1.3, -0.11], [0, 1.235, -0.11], 30],
      top: [Math.PI * 0.86, [0.62, 1.8, -0.42], [0, 1.24, 0.12], 32],
      hands: [Math.PI, [0.4, 1.4, 0.02], [0.02, 1.215, 0.25], 30],
      rhand: [0, [0.36, 1.22, 0.27], [0.03, 1.16, 0.09], 30],
      muzzle: [Math.PI, [0.26, 1.37, 0.98], [0, 1.262, 0.44], 30],
      optic: [Math.PI, [0.2, 1.4, -0.26], [0, 1.31, 0.02], 30],
      lower: [Math.PI, [0.34, 1.26, 0.04], [0, 1.2, 0.03], 30],
    },
    outerSetShot = window.__setShot,
    activePoseName = null;
  // Developer-only URL settings read through the shot options: wpose names the pose to stage (hip, ads,
  // sprint, fire, reload, empty, or one of the showcaseShots keys); wt forces the reload clock in seconds;
  // wempty stages the empty-reload variant; wlook picks the display camera's look direction; wads aims the
  // fired shot. cam, fov and exposure are the shared shot overrides documented in the entry module.
  function applyShot(poseName, shotOptions = {}) {
    activePoseName = poseName;
    let shotDefinition = showcaseShots[poseName],
      input = game.input,
      player = game.player;
    input.ads = false;
    input.fire = false;
    player.sprinting = false;
    player.speed = 0;
    weapon.debug.reloadT = null;
    weapon.debug.flash = false;
    weapon.debug.empty = false;
    weapon.debug.freeze = !!shotDefinition;
    weapon.reset();
    let cameraPosition, lookTarget, fieldOfView;
    if (shotDefinition) {
      game.scene.add(viewmodelRoot);
      viewmodelRoot.position.set(0, 1.25, 0);
      viewmodelRoot.rotation.set(0, shotDefinition[0], 0, 'YXZ');
      viewmodelRoot.traverse((child) => child.layers.set(worldLayer));
      cameraPosition = shotDefinition[1];
      lookTarget = shotDefinition[2];
      fieldOfView = shotDefinition[3];
      if (shotOptions.wt != null) {
        weapon.debug.reloadT = +shotOptions.wt;
        weapon.debug.empty = !!shotOptions.wempty;
      }
    } else {
      game.camera.add(viewmodelRoot);
      viewmodelRoot.traverse((child) => child.layers.set(cameraLayer));
      let lookDirection = displayLookDirections[shotOptions.wlook] || displayLookDirections.south;
      cameraPosition = [displayCameraPosition.x, displayCameraPosition.y, displayCameraPosition.z];
      lookTarget = [
        displayCameraPosition.x + lookDirection[0] * 50,
        displayCameraPosition.y + lookDirection[1] * 50,
        displayCameraPosition.z + lookDirection[2] * 50,
      ];
      fieldOfView = 74;
      if (poseName === 'ads') {
        input.ads = true;
        fieldOfView = 52;
      }
      if (poseName === 'sprint') {
        player.sprinting = true;
        player.speed = 6;
      }
      if (poseName === 'fire') {
        weapon.debug.flash = true;
        if (shotOptions.wads) {
          input.ads = true;
          fieldOfView = 52;
        }
      }
      if (poseName === 'reload' || poseName === 'empty') {
        weapon.debug.reloadT = shotOptions.wt != null ? +shotOptions.wt : 0.62;
        weapon.debug.empty = poseName === 'empty';
      }
      if (poseName === 'empty') {
        weapon.ammo = 0;
      }
    }
    return (
      weapon.snap(),
      weapon.update(0.016),
      weapon.snap(),
      outerSetShot &&
        outerSetShot({
          cam: shotOptions.cam || [...cameraPosition, ...lookTarget].join(','),
          fov: shotOptions.fov || fieldOfView,
          exposure: shotOptions.exposure,
        }),
      { cam: cameraPosition, target: lookTarget }
    );
  }
  window.__setShot = (shotRequest) => {
    if (shotRequest && shotRequest.wpose) {
      applyShot(shotRequest.wpose, shotRequest);
    } else if (outerSetShot) {
      outerSetShot(shotRequest);
    }
  };
  // Developer-only URL setting: wpose names the weapon pose the view model opens in (default hip).
  let initialShot = applyShot(game.params.wpose || 'hip', game.params);
  return {
    cam: initialShot.cam,
    target: initialShot.target,
    update(deltaTime) {
      weapon.update(deltaTime);
      if (activePoseName === 'fire') {
        weapon.debug.flash = true;
      }
    },
  };
}

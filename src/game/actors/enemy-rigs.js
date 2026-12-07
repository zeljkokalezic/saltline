// enemies module: rig builder, skinned mesh, leg IK, gull and hound rigs
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import { beveledBoxGeometry, cylinderGeometry, transformGeometry, tubeGeometry } from '../core/game-core.js';
import { createEnemies, enemyTuning, showcaseEnemies } from './create-enemies.js';

export var enemiesExports = {};
defineExportGetters(enemiesExports, {
  TUNE: () => enemyTuning,
  create: () => createEnemies,
  showcase: () => showcaseEnemies,
});
var EnemyRigBuilder = class {
  constructor() {
    this.bones = [];
    this.index = {};
    this.slots = {};
    this.order = [];
  }
  bone(boneName, parentBoneName, localX = 0, localY = 0, localZ = 0) {
    let parentBone = parentBoneName ? this.bones[this.index[parentBoneName]] : null;
    if (parentBoneName && !parentBone) throw new Error('rig: unknown parent bone ' + parentBoneName);
    let boneDefinition = {
      name: boneName,
      parent: parentBone ? parentBone.i : -1,
      local: [localX, localY, localZ],
      world: [
        localX + (parentBone ? parentBone.world[0] : 0),
        localY + (parentBone ? parentBone.world[1] : 0),
        localZ + (parentBone ? parentBone.world[2] : 0),
      ],
      i: this.bones.length,
    };
    return ((this.index[boneName] = boneDefinition.i), this.bones.push(boneDefinition), boneDefinition);
  }
  add(slotName, parentBoneName, geometry, vertexTint = [1, 1, 1], shadeByNormal = true) {
    let parentBone = this.bones[this.index[parentBoneName]];
    if (!parentBone) throw new Error('rig: unknown bone ' + parentBoneName);
    let slotGeometry = geometry;
    slotGeometry.attributes.normal || slotGeometry.computeVertexNormals();
    for (let attributeName of Object.keys(slotGeometry.attributes)) {
      if (attributeName !== 'position' && attributeName !== 'normal' && attributeName !== 'uv') {
        slotGeometry.deleteAttribute(attributeName);
      }
    }
    let vertexCount = slotGeometry.attributes.position.count;
    slotGeometry.attributes.uv ||
      slotGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2));
    slotGeometry.translate(parentBone.world[0], parentBone.world[1], parentBone.world[2]);
    let colorArray = new Float32Array(vertexCount * 3),
      skinIndexArray = new Uint16Array(vertexCount * 4),
      skinWeightArray = new Float32Array(vertexCount * 4),
      normalAttribute = slotGeometry.attributes.normal;
    for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
      let shadeFactor = shadeByNormal ? 0.74 + 0.26 * (normalAttribute.getY(vertexIndex) * 0.5 + 0.5) : 1;
      colorArray[vertexIndex * 3] = vertexTint[0] * shadeFactor;
      colorArray[vertexIndex * 3 + 1] = vertexTint[1] * shadeFactor;
      colorArray[vertexIndex * 3 + 2] = vertexTint[2] * shadeFactor;
      skinIndexArray[vertexIndex * 4] = parentBone.i;
      skinWeightArray[vertexIndex * 4] = 1;
    }
    return (
      slotGeometry.setAttribute('color', new THREE.BufferAttribute(colorArray, 3)),
      slotGeometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndexArray, 4)),
      slotGeometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeightArray, 4)),
      this.slots[slotName] || ((this.slots[slotName] = []), this.order.push(slotName)),
      this.slots[slotName].push(slotGeometry),
      this
    );
  }
  build(slotNames) {
    let activeSlots = (slotNames || this.order).filter(
        (slotName) => this.slots[slotName] && this.slots[slotName].length,
      ),
      slotGeometries = activeSlots.map((slotName) => {
        let slotGeometry = this.slots[slotName],
          mergeableGeometries = slotGeometry.some((partGeometry) => !partGeometry.index)
            ? slotGeometry.map((partGeometry) => (partGeometry.index ? partGeometry.toNonIndexed() : partGeometry))
            : slotGeometry,
          mergedSlotGeometry = mergeGeometries(mergeableGeometries, false);
        return mergedSlotGeometry.index ? mergedSlotGeometry.toNonIndexed() : mergedSlotGeometry;
      }),
      rigGeometry = mergeGeometries(slotGeometries, true);
    return (
      rigGeometry.computeBoundingSphere(),
      rigGeometry.computeBoundingBox(),
      { geometry: rigGeometry, slots: activeSlots, bones: this.bones, tris: rigGeometry.attributes.position.count / 3 }
    );
  }
};
export function buildEnemySkinnedMesh(
  rigDefinition,
  materials,
  {
    castShadow: castShadow = true,
    receiveShadow: receiveShadow = true,
    radius: boundingRadius = 1.5,
    center: center = [0, 0.5, 0],
    extra: extra = null,
  } = {},
) {
  let rigBones = rigDefinition.bones.map((boneDefinition) => {
    let bone = new THREE.Bone();
    return (
      (bone.name = boneDefinition.name),
      bone.position.set(boneDefinition.local[0], boneDefinition.local[1], boneDefinition.local[2]),
      bone
    );
  });
  rigDefinition.bones.forEach((boneDefinition, boneIndex) => {
    if (boneDefinition.parent >= 0) {
      rigBones[boneDefinition.parent].add(rigBones[boneIndex]);
    }
  });
  let rigGroup = new THREE.Group(),
    skinnedMesh = new THREE.SkinnedMesh(
      rigDefinition.geometry,
      rigDefinition.slots.map((slotName) => materials[slotName]),
    );
  skinnedMesh.castShadow = castShadow;
  skinnedMesh.receiveShadow = receiveShadow;
  rigGroup.add(skinnedMesh);
  rigDefinition.bones.forEach((boneDefinition, boneIndex) => {
    if (boneDefinition.parent < 0) {
      skinnedMesh.add(rigBones[boneIndex]);
    }
  });
  rigGroup.updateMatrixWorld(true);
  let skeleton = new THREE.Skeleton(rigBones);
  skinnedMesh.bind(skeleton);
  skinnedMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(center[0], center[1], center[2]), boundingRadius);
  skinnedMesh.boundingBox = new THREE.Box3(
    new THREE.Vector3(center[0] - boundingRadius, center[1] - boundingRadius, center[2] - boundingRadius),
    new THREE.Vector3(center[0] + boundingRadius, center[1] + boundingRadius, center[2] + boundingRadius),
  );
  let bonesByName = {};
  rigBones.forEach((bone) => {
    bonesByName[bone.name] = bone;
  });
  let rig = { group: rigGroup, mesh: skinnedMesh, bones: bonesByName, skeleton: skeleton, extraMesh: null };
  if (extra) {
    let extraMesh = new THREE.SkinnedMesh(
      extra.def.geometry,
      extra.def.slots.map((slotName) => materials[slotName]),
    );
    extraMesh.castShadow = false;
    extraMesh.receiveShadow = false;
    extraMesh.renderOrder = 5;
    rigGroup.add(extraMesh);
    extraMesh.updateMatrixWorld(true);
    extraMesh.bind(skeleton, skinnedMesh.bindMatrix);
    extraMesh.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(center[0], center[1], center[2]),
      extra.radius || boundingRadius,
    );
    extraMesh.boundingBox = new THREE.Box3().setFromCenterAndSize(
      extraMesh.boundingSphere.center,
      new THREE.Vector3(1, 1, 1).multiplyScalar(2 * (extra.radius || boundingRadius)),
    );
    rig.extraMesh = extraMesh;
  }
  return rig;
}
export function solveLegJointAngles(angles, targetX, targetY, targetZ, sideSign, hipOffset, thighLength, shinLength) {
  let planeDistanceSquared = targetX * targetX + targetY * targetY,
    effectiveReach = Math.sqrt(Math.max(planeDistanceSquared - hipOffset * hipOffset, 1e-6));
  angles.abd = Math.atan2(targetY, targetX) - Math.atan2(-effectiveReach, sideSign * hipOffset);
  if (angles.abd > Math.PI) {
    angles.abd -= 2 * Math.PI;
  } else if (angles.abd < -Math.PI) {
    angles.abd += 2 * Math.PI;
  }
  let reachDistance = Math.hypot(effectiveReach, targetZ),
    maxReach = (thighLength + shinLength) * 0.995,
    minReach = Math.abs(thighLength - shinLength) + 0.03;
  angles.reach = reachDistance / (thighLength + shinLength);
  if (reachDistance > maxReach) {
    reachDistance = maxReach;
  } else if (reachDistance < minReach) {
    reachDistance = minReach;
  }
  let baseAngle = Math.atan2(targetZ, effectiveReach),
    hipAngleCosine =
      (thighLength * thighLength + reachDistance * reachDistance - shinLength * shinLength) /
      (2 * thighLength * reachDistance),
    kneeAngleCosine =
      (thighLength * thighLength + shinLength * shinLength - reachDistance * reachDistance) /
      (2 * thighLength * shinLength),
    hipAngle = Math.acos(hipAngleCosine < -1 ? -1 : hipAngleCosine > 1 ? 1 : hipAngleCosine),
    kneeAngle = Math.acos(kneeAngleCosine < -1 ? -1 : kneeAngleCosine > 1 ? 1 : kneeAngleCosine);
  return ((angles.hip = hipAngle - baseAngle), (angles.knee = -(Math.PI - kneeAngle)), angles);
}
var enemyShellWhiteVertexTint = [1.15, 1.15, 1.15],
  enemyShellLightGrayVertexTint = [0.95, 0.96, 0.97],
  enemyHazardOrangeVertexTint = [1, 0.34, 0.08],
  enemyDarkPanelVertexTint = [0.1, 0.11, 0.12],
  enemyCableRubberVertexTint = [0.035, 0.035, 0.038],
  enemyMarkerAmberVertexTint = [1, 0.7, 0.07],
  enemyBareMetalVertexTint = [1, 1, 1],
  enemyBrightMetalVertexTint = [2.4, 2.5, 2.6],
  enemyDarkMetalVertexTint = [0.45, 0.46, 0.48],
  enemyPistonSteelVertexTint = [9, 9, 9.6],
  enemyLaunchTubeVertexTint = [5.5, 4, 1.6],
  enemyQuarterTurnRadians = Math.PI / 2,
  enemyBeveledBoxGeometry = (width, height, depth, bevelSize = 0.008) =>
    beveledBoxGeometry(width, height, depth, bevelSize),
  enemyTransformedGeometry = (geometry, posX, posY, posZ, rotX = 0, rotY = 0, rotZ = 0, scale = 1) =>
    transformGeometry(geometry, { p: [posX, posY, posZ], r: [rotX, rotY, rotZ], s: scale }),
  enemyYAxisCylinderGeometry = (radiusTop, radiusBottom, height, radialSegments = 12) =>
    cylinderGeometry(radiusTop, radiusBottom, height, radialSegments),
  enemyXAxisCylinderGeometry = (radiusTop, radiusBottom, height, radialSegments = 12) =>
    transformGeometry(cylinderGeometry(radiusTop, radiusBottom, height, radialSegments), {
      r: [0, 0, -enemyQuarterTurnRadians],
    }),
  enemyZAxisCylinderGeometry = (radiusTop, radiusBottom, height, radialSegments = 12) =>
    transformGeometry(cylinderGeometry(radiusTop, radiusBottom, height, radialSegments), {
      r: [enemyQuarterTurnRadians, 0, 0],
    }),
  enemyCylinderStartVector = new THREE.Vector3(),
  enemyCylinderEndVector = new THREE.Vector3(),
  enemyCylinderOrientationQuaternion = new THREE.Quaternion(),
  enemyCylinderAxisVector = new THREE.Vector3(0, 1, 0),
  enemyCylinderPlacementMatrix = new THREE.Matrix4(),
  enemyCylinderUnitScaleVector = new THREE.Vector3(1, 1, 1);
function buildCylinderBetweenPoints(startPoint, endPoint, radiusBottom, radiusTop = radiusBottom, radialSegments = 8) {
  enemyCylinderStartVector.set(startPoint[0], startPoint[1], startPoint[2]);
  enemyCylinderEndVector.set(endPoint[0], endPoint[1], endPoint[2]);
  let cylinderLength = enemyCylinderStartVector.distanceTo(enemyCylinderEndVector),
    builtCylinderGeometry = cylinderGeometry(radiusTop, radiusBottom, cylinderLength, radialSegments);
  return (
    enemyCylinderOrientationQuaternion.setFromUnitVectors(
      enemyCylinderAxisVector,
      enemyCylinderEndVector.clone().sub(enemyCylinderStartVector).normalize(),
    ),
    enemyCylinderPlacementMatrix.compose(
      enemyCylinderStartVector.clone().add(enemyCylinderEndVector).multiplyScalar(0.5),
      enemyCylinderOrientationQuaternion,
      enemyCylinderUnitScaleVector,
    ),
    builtCylinderGeometry.applyMatrix4(enemyCylinderPlacementMatrix),
    builtCylinderGeometry
  );
}
export var enemySphereGeometry = (
    radius,
    widthSegments = 14,
    heightSegments = 10,
    scaleX = 1,
    scaleY = 1,
    scaleZ = 1,
  ) => {
    let sphereGeometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
    return (sphereGeometry.scale(scaleX, scaleY, scaleZ), sphereGeometry);
  },
  enemyXAxisRivetGeometry = (posX, posY, posZ) =>
    enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.0075, 0.0075, 0.006, 6), posX, posY, posZ),
  enemyYAxisRivetGeometry = (posX, posY, posZ) =>
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.0075, 0.0075, 0.006, 6), posX, posY, posZ),
  enemyZAxisRivetGeometry = (posX, posY, posZ) =>
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.0075, 0.0075, 0.006, 6), posX, posY, posZ),
  houndRigDimensions = {
    stand: 0.72,
    L1: 0.4,
    L2: 0.42,
    l0: 0.075,
    hipX: 0.165,
    hipY: -0.01,
    hipZ: 0.4,
    footX: 0.275,
    footZ: [0.37, 0.37, -0.42, -0.42],
    legs: ['FL', 'FR', 'RL', 'RR'],
    side: [1, -1, 1, -1],
    fore: [1, 1, -1, -1],
    muzzle: [0, 0, 0.43],
    eye: [0, 0, 0.14],
    footR: 0.046,
  };
export function buildHoundRig() {
  let dimensions = houndRigDimensions,
    rigBuilder = new EnemyRigBuilder();
  rigBuilder.bone('root', null, 0, 0, 0);
  rigBuilder.bone('body', 'root', 0, dimensions.stand, 0);
  rigBuilder.bone('neck', 'body', 0, 0.06, 0.49);
  rigBuilder.bone('head', 'neck', 0, 0.13, 0.12);
  rigBuilder.bone('turret', 'body', 0, 0.152, -0.03);
  rigBuilder.bone('gun', 'turret', 0, 0.095, 0.02);
  rigBuilder.bone('antenna', 'body', -0.105, 0.15, -0.46);
  rigBuilder.bone('beacon', 'body', 0.105, 0.2, -0.455);
  for (let legIndex = 0; legIndex < 4; legIndex++) {
    let legName = dimensions.legs[legIndex],
      sideSign = dimensions.side[legIndex];
    rigBuilder.bone(
      'abd' + legName,
      'body',
      sideSign * dimensions.hipX,
      dimensions.hipY,
      dimensions.fore[legIndex] * dimensions.hipZ,
    );
    rigBuilder.bone('thigh' + legName, 'abd' + legName, sideSign * dimensions.l0, 0, 0);
    rigBuilder.bone('shin' + legName, 'thigh' + legName, 0, -dimensions.L1, 0);
  }
  let addRigPart = (slotName, parentBoneName, geometry, vertexTint, shadeByNormal) =>
    rigBuilder.add(slotName, parentBoneName, geometry, vertexTint, shadeByNormal);
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.27, 0.2, 0.98, 0.02), 0, -0.01, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.35, 0.05, 0.3, 0.014), 0, 0.125, 0.33),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.35, 0.05, 0.36, 0.014), 0, 0.125, -0.012),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.1, 0.052, 0.36, 0.01), 0, 0.126, -0.012 + 0),
    enemyShellLightGrayVertexTint,
  );
  for (let rivetX of [-0.15, 0.15])
    for (let rivetZ of [0.21, 0.45, -0.17, 0.145])
      addRigPart('metal', 'body', enemyYAxisRivetGeometry(rivetX, 0.152, rivetZ), enemyBrightMetalVertexTint);
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.31, 0.03, 0.25, 0.006), 0, 0.112, -0.335),
    enemyBareMetalVertexTint,
  );
  for (let ventIndex = 0; ventIndex < 10; ventIndex++)
    addRigPart(
      'metal',
      'body',
      enemyTransformedGeometry(
        enemyBeveledBoxGeometry(0.007, 0.062, 0.225, 0.002),
        -0.126 + ventIndex * 0.028,
        0.155,
        -0.335,
      ),
      enemyBrightMetalVertexTint,
    );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.3, 0.012, 0.02, 0.003), 0, 0.186, -0.24),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.3, 0.012, 0.02, 0.003), 0, 0.186, -0.43),
    enemyDarkMetalVertexTint,
  );
  for (let sideSign of [1, -1]) {
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.032, 0.15, 0.31, 0.012), sideSign * 0.15, 0.022, -0.075),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.032, 0.15, 0.135, 0.012), sideSign * 0.15, 0.022, 0.1625),
      enemyShellLightGrayVertexTint,
    );
    addRigPart(
      'metal',
      'body',
      tubeGeometry(
        [
          [sideSign * 0.168, 0.06, 0.125],
          [sideSign * 0.182, 0.06, 0.135],
          [sideSign * 0.182, 0.06, 0.19],
          [sideSign * 0.168, 0.06, 0.2],
        ],
        0.005,
        5,
      ),
      enemyBrightMetalVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.034, 0.016, 0.135, 0.004), sideSign * 0.151, -0.035, 0.1625),
      enemyMarkerAmberVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.034, 0.042, 0.46, 0.008), sideSign * 0.151, -0.078, 0),
      enemyHazardOrangeVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.028, 0.1, 0.11, 0.008), sideSign * 0.146, 0.01, 0.305),
      enemyDarkPanelVertexTint,
    );
    for (let finIndex = 0; finIndex < 4; finIndex++)
      addRigPart(
        'metal',
        'body',
        enemyTransformedGeometry(
          enemyBeveledBoxGeometry(0.004, 0.012, 0.085, 0.001),
          sideSign * 0.161,
          -0.02 + finIndex * 0.022,
          0.305,
        ),
        enemyDarkMetalVertexTint,
      );
    for (let rivetY of [-0.035, 0.08])
      for (let rivetZ of [-0.21, 0.06, 0.115, 0.21])
        addRigPart(
          'metal',
          'body',
          enemyXAxisRivetGeometry(sideSign * 0.167, rivetY, rivetZ),
          enemyBrightMetalVertexTint,
        );
    addRigPart(
      'metal',
      'body',
      tubeGeometry(
        [
          [sideSign * 0.135, 0.148, -0.19],
          [sideSign * 0.135, 0.205, -0.16],
          [sideSign * 0.135, 0.212, 0],
          [sideSign * 0.135, 0.205, 0.43],
          [sideSign * 0.135, 0.148, 0.465],
        ],
        0.0105,
        6,
      ),
      enemyBrightMetalVertexTint,
    );
    for (let posZ of [0, 0.26])
      addRigPart(
        'metal',
        'body',
        enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.008, 0.008, 0.06, 6), sideSign * 0.135, 0.178, posZ),
        enemyBrightMetalVertexTint,
      );
    addRigPart(
      'shell',
      'body',
      tubeGeometry(
        [
          [sideSign * 0.118, -0.105, -0.36],
          [sideSign * 0.132, -0.118, -0.2],
          [sideSign * 0.13, -0.112, 0.1],
          [sideSign * 0.118, -0.1, 0.36],
        ],
        0.009,
        5,
      ),
      enemyCableRubberVertexTint,
    );
    addRigPart(
      'metal',
      'body',
      enemyTransformedGeometry(
        new THREE.TorusGeometry(0.02, 0.005, 5, 10),
        sideSign * 0.17,
        0.085,
        -0.335,
        0,
        enemyQuarterTurnRadians,
        0,
      ),
      enemyBrightMetalVertexTint,
    );
  }
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.3, 0.15, 0.075, 0.018), 0, -0.005, 0.505),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.2, 0.07, 0.02, 0.006), 0, 0.012, 0.545),
    enemyDarkPanelVertexTint,
  );
  for (let stripeIndex = 0; stripeIndex < 6; stripeIndex++)
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(
        enemyBeveledBoxGeometry(0.05, 0.034, 0.014, 0.003),
        -0.125 + stripeIndex * 0.05,
        -0.098,
        0.538,
        0,
        0,
        0,
      ),
      stripeIndex % 2 ? enemyDarkPanelVertexTint : enemyMarkerAmberVertexTint,
    );
  for (let posX of [-0.115, 0.115]) {
    addRigPart(
      'metal',
      'body',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.021, 0.021, 0.014, 10), posX, 0.012, 0.547),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'glow',
      'body',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.015, 0.015, 0.004, 10), posX, 0.012, 0.556),
      [6.5, 4.6, 2.2],
      false,
    );
  }
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.24, 0.095, 0.56, 0.02), 0, -0.145, 0),
    enemyBareMetalVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.246, 0.03, 0.09, 0.006), 0, -0.14, 0.12),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.246, 0.03, 0.09, 0.006), 0, -0.14, -0.12),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.29, 0.15, 0.05, 0.014), 0, 0, -0.495),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.17, 0.05, 0.012, 0.004), 0, 0.03, -0.523),
    enemyDarkPanelVertexTint,
  );
  addRigPart(
    'glow',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.13, 0.012, 0.004, 0.001), 0, 0.03, -0.531),
    [5, 0.3, 0.1],
    false,
  );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.022, 0.022, 0.02, 10), 0.085, -0.035, -0.525),
    enemyBrightMetalVertexTint,
  );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(
      new THREE.TorusGeometry(0.024, 0.006, 5, 10),
      -0.07,
      -0.05,
      -0.528,
      enemyQuarterTurnRadians,
      0,
      0,
    ),
    enemyBrightMetalVertexTint,
  );
  for (let rivetX of [-0.125, 0.125])
    for (let rivetY of [-0.055, 0.055])
      addRigPart('metal', 'body', enemyZAxisRivetGeometry(rivetX, rivetY, -0.523), enemyBrightMetalVertexTint);
  addRigPart(
    'shell',
    'body',
    tubeGeometry(
      [
        [0.09, 0.15, -0.2],
        [0.13, 0.2, -0.16],
        [0.12, 0.2, -0.08],
        [0.09, 0.165, -0.05],
      ],
      0.009,
      5,
    ),
    enemyCableRubberVertexTint,
  );
  addRigPart(
    'metal',
    'neck',
    buildCylinderBetweenPoints([0, -0.02, -0.02], [0, 0.11, 0.1], 0.045, 0.036, 10),
    enemyDarkMetalVertexTint,
  );
  for (let neckRingIndex = 0; neckRingIndex < 3; neckRingIndex++) {
    let ringOffset = 0.2 + neckRingIndex * 0.28;
    addRigPart(
      'shell',
      'neck',
      buildCylinderBetweenPoints(
        [0, -0.02 + 0.13 * ringOffset - 0.008, -0.02 + 0.12 * ringOffset - 0.0075],
        [0, -0.02 + 0.13 * ringOffset + 0.008, -0.02 + 0.12 * ringOffset + 0.0075],
        0.052,
        0.052,
        10,
      ),
      enemyCableRubberVertexTint,
    );
  }
  addRigPart(
    'shell',
    'neck',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.13, 0.05, 0.1, 0.012), 0, -0.01, -0.03),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'neck',
    tubeGeometry(
      [
        [0.05, -0.02, -0.04],
        [0.07, 0.05, 0.02],
        [0.06, 0.11, 0.07],
        [0.045, 0.12, 0.1],
      ],
      0.007,
      5,
    ),
    enemyCableRubberVertexTint,
  );
  addRigPart(
    'shell',
    'head',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.19, 0.118, 0.25, 0.03), 0, 0, 0),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'head',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.168, 0.074, 0.03, 0.012), 0, -0.004, 0.118),
    enemyDarkPanelVertexTint,
  );
  addRigPart(
    'lens',
    'head',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.128, 0.024, 0.006, 0.002), 0, 0.006, 0.1345),
    [1, 1, 1],
    false,
  );
  for (let sensorX of [-0.056, 0.056]) {
    addRigPart(
      'metal',
      'head',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.015, 0.015, 0.012, 10), sensorX, -0.022, 0.132),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'metal',
      'head',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.009, 0.009, 0.004, 8), sensorX, -0.022, 0.139),
      [0.1, 0.12, 0.2],
    );
  }
  addRigPart(
    'shell',
    'head',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.062, 0.008, 0.2, 0.003), 0, 0.06, -0.005),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'metal',
    'head',
    enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.032, 0.032, 0.214, 12), 0, 0, -0.055),
    enemyDarkMetalVertexTint,
  );
  for (let sideSign of [1, -1])
    addRigPart(
      'shell',
      'head',
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.022, 0.022, 0.006, 10), sideSign * 0.108, 0, -0.055),
      enemyHazardOrangeVertexTint,
    );
  addRigPart(
    'metal',
    'head',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.036, 0.036, 0.026, 14), 0, 0.072, -0.05),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'head',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.037, 0.037, 0.006, 14), 0, 0.074, -0.05),
    [0.2, 0.3, 0.5],
  );
  addRigPart(
    'metal',
    'head',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.12, 0.03, 0.13, 0.008), 0, -0.068, 0.02),
    enemyBareMetalVertexTint,
  );
  for (let rivetX of [-0.08, 0.08])
    for (let rivetZ of [-0.09, 0.07])
      addRigPart('metal', 'head', enemyYAxisRivetGeometry(rivetX, 0.061, rivetZ), enemyBrightMetalVertexTint);
  addRigPart(
    'metal',
    'turret',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.105, 0.118, 0.034, 18), 0, 0, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'turret',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.18, 0.02, 0.16, 0.005), 0, 0.026, 0),
    enemyBareMetalVertexTint,
  );
  for (let sideSign of [1, -1]) {
    addRigPart(
      'shell',
      'turret',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.028, 0.115, 0.15, 0.012), sideSign * 0.078, 0.085, 0.005),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'metal',
      'turret',
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.022, 0.022, 0.008, 10), sideSign * 0.094, 0.095, 0.02),
      enemyBrightMetalVertexTint,
    );
  }
  addRigPart(
    'shell',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.108, 0.086, 0.21, 0.016), 0, 0, -0.012),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.11, 0.02, 0.212, 0.006), 0, -0.022, -0.012),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.035, 0.035, 0.11, 12), 0, 0, 0.145),
    enemyDarkMetalVertexTint,
  );
  for (let ringIndex = 0; ringIndex < 4; ringIndex++)
    addRigPart(
      'metal',
      'gun',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.039, 0.039, 0.008, 12), 0, 0, 0.105 + ringIndex * 0.026),
      enemyBareMetalVertexTint,
    );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.022, 0.024, 0.3, 12), 0, 0, 0.25),
    enemyBareMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.036, 0.036, 0.06, 10), 0, 0, 0.395),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.08, 0.012, 0.025, 0.003), 0, 0, 0.395),
    [0.15, 0.15, 0.15],
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.056, 0.056, 0.06, 14), 0.084, -0.004, -0.045),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.02, 0.02, 0.066, 8), 0.084, -0.004, -0.045),
    enemyLaunchTubeVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.036, 0.036, 0.095, 0.008), -0.03, 0.06, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'glow',
    'gun',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.011, 0.011, 0.003, 8), -0.03, 0.06, 0.049),
    [1.6, 0.12, 0.05],
    false,
  );
  addRigPart(
    'shell',
    'gun',
    tubeGeometry(
      [
        [0.05, -0.03, -0.11],
        [0.06, -0.07, -0.13],
        [0.04, -0.09, -0.1],
      ],
      0.008,
      5,
    ),
    enemyCableRubberVertexTint,
  );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.022, 0.026, 0.05, 10), 0.105, 0.175, -0.455),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'glow',
    'beacon',
    enemyTransformedGeometry(enemySphereGeometry(0.02, 10, 6, 1, 1.25, 1), 0, 0.012, 0),
    [14, 5.5, 0.5],
    false,
  );
  addRigPart(
    'metal',
    'antenna',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.011, 0.014, 0.05, 8), 0, 0.025, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'antenna',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.0028, 0.005, 0.62, 5), 0, 0.36, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'shell',
    'antenna',
    enemyTransformedGeometry(enemySphereGeometry(0.009, 6, 4), 0, 0.67, 0),
    enemyHazardOrangeVertexTint,
  );
  for (let legIndex = 0; legIndex < 4; legIndex++) {
    let legName = dimensions.legs[legIndex],
      sideSign = dimensions.side[legIndex],
      abdBoneName = 'abd' + legName,
      thighBoneName = 'thigh' + legName,
      shinBoneName = 'shin' + legName;
    addRigPart(
      'metal',
      abdBoneName,
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.06, 0.06, 0.17, 14), -sideSign * 0.02, 0, 0),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'shell',
      abdBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.11, 0.05, 0.155, 0.014), sideSign * 0, 0.058, 0),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'metal',
      abdBoneName,
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.03, 0.03, 0.18, 8), -sideSign * 0.02, 0, 0),
      enemyBrightMetalVertexTint,
    );
    addRigPart(
      'shell',
      thighBoneName,
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.078, 0.078, 0.07, 18), 0, 0, 0),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'shell',
      thighBoneName,
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.081, 0.081, 0.016, 18), sideSign * 0.012, 0, 0),
      enemyHazardOrangeVertexTint,
    );
    addRigPart(
      'metal',
      thighBoneName,
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.048, 0.048, 0.082, 12), 0, 0, 0),
      enemyDarkMetalVertexTint,
    );
    for (let rivetIndex = 0; rivetIndex < 5; rivetIndex++) {
      let rivetAngle = rivetIndex * 1.2566;
      addRigPart(
        'metal',
        thighBoneName,
        enemyXAxisRivetGeometry(sideSign * 0.039, Math.cos(rivetAngle) * 0.062, Math.sin(rivetAngle) * 0.062),
        enemyBrightMetalVertexTint,
      );
    }
    addRigPart(
      'shell',
      thighBoneName,
      enemyTransformedGeometry(
        enemyBeveledBoxGeometry(0.062, dimensions.L1 - 0.07, 0.1, 0.022),
        0,
        -dimensions.L1 * 0.5 - 0.005,
        0.004,
      ),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'metal',
      thighBoneName,
      enemyTransformedGeometry(
        enemyBeveledBoxGeometry(0.044, dimensions.L1 - 0.04, 0.06, 0.012),
        0,
        -dimensions.L1 * 0.5,
        -0.035,
      ),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'shell',
      thighBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.065, 0.045, 0.103, 0.01), 0, -0.145, 0.004),
      enemyHazardOrangeVertexTint,
    );
    addRigPart(
      'shell',
      thighBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.064, 0.012, 0.102, 0.004), 0, -0.26, 0.004),
      enemyDarkPanelVertexTint,
    );
    addRigPart(
      'metal',
      thighBoneName,
      buildCylinderBetweenPoints([0, -0.06, -0.082], [0, -dimensions.L1 * 0.62, -0.078], 0.021, 0.021, 10),
      enemyBrightMetalVertexTint,
    );
    addRigPart(
      'metal',
      thighBoneName,
      buildCylinderBetweenPoints(
        [0, -dimensions.L1 * 0.62, -0.078],
        [0, -dimensions.L1 + 0.025, -0.058],
        0.009,
        0.009,
        6,
      ),
      enemyPistonSteelVertexTint,
    );
    addRigPart(
      'metal',
      thighBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.05, 0.03, 0.035, 0.006), 0, -0.055, -0.07),
      enemyBareMetalVertexTint,
    );
    addRigPart(
      'shell',
      thighBoneName,
      tubeGeometry(
        [
          [sideSign * 0.036, -0.02, 0.05],
          [sideSign * 0.044, -0.13, 0.062],
          [sideSign * 0.042, -0.28, 0.058],
          [sideSign * 0.034, -dimensions.L1 + 0.03, 0.035],
        ],
        0.0065,
        5,
      ),
      enemyCableRubberVertexTint,
    );
    addRigPart(
      'metal',
      thighBoneName,
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.05, 0.05, 0.086, 14), 0, -dimensions.L1, 0),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'shell',
      thighBoneName,
      enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.036, 0.036, 0.092, 12), 0, -dimensions.L1, 0),
      enemyShellLightGrayVertexTint,
    );
    addRigPart(
      'metal',
      shinBoneName,
      enemyTransformedGeometry(
        enemyYAxisCylinderGeometry(0.03, 0.021, dimensions.L2 - 0.08, 10),
        0,
        -(dimensions.L2 - 0.08) / 2 - 0.01,
        0,
      ),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'shell',
      shinBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.052, 0.21, 0.04, 0.014), 0, -0.14, 0.02),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'shell',
      shinBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.054, 0.02, 0.042, 0.006), 0, -0.215, 0.02),
      enemyHazardOrangeVertexTint,
    );
    addRigPart(
      'metal',
      shinBoneName,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.03, 0.06, 0.05, 0.008), 0, -0.02, -0.03),
      enemyBareMetalVertexTint,
    );
    addRigPart(
      'metal',
      shinBoneName,
      enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.024, 0.03, 0.03, 10), 0, -dimensions.L2 + 0.085, 0),
      enemyBrightMetalVertexTint,
    );
    addRigPart(
      'shell',
      shinBoneName,
      enemyTransformedGeometry(
        enemySphereGeometry(dimensions.footR + 0.002, 12, 8, 1, 0.86, 1.08),
        0,
        -dimensions.L2 + dimensions.footR * 0.86,
        0.004,
      ),
      enemyCableRubberVertexTint,
    );
  }
  return rigBuilder.build(['shell', 'metal', 'glow', 'lens']);
}
export var gullRigLayout = {
  rotors: [
    [0.33, 0.035, 0.3],
    [-0.33, 0.035, 0.3],
    [0.33, 0.035, -0.3],
    [-0.33, 0.035, -0.3],
  ],
  gimbal: [0, -0.095, 0.275],
  ball: [0, -0.072, 0],
  gun: [0, -0.085, -0.1],
  muzzle: [0, -0.032, 0.27],
  lamp: [0, -0.066, 0.025],
};
function buildGullNacelleGeometry() {
  let profilePoints = [
    [0.176, -0.036],
    [0.196, -0.032],
    [0.206, 0],
    [0.202, 0.03],
    [0.19, 0.04],
    [0.178, 0.032],
    [0.173, 0],
    [0.176, -0.036],
  ].map((profilePoint) => new THREE.Vector2(profilePoint[0], profilePoint[1]));
  return new THREE.LatheGeometry(profilePoints, 28);
}
export function buildGullRig() {
  let rigLayout = gullRigLayout,
    bodyRigBuilder = new EnemyRigBuilder(),
    detailRigBuilder = new EnemyRigBuilder(),
    addBonePair = (boneName, parentBoneName, localX, localY, localZ) => {
      bodyRigBuilder.bone(boneName, parentBoneName, localX, localY, localZ);
      detailRigBuilder.bone(boneName, parentBoneName, localX, localY, localZ);
    };
  addBonePair('root', null, 0, 0, 0);
  addBonePair('body', 'root', 0, 0, 0);
  for (let rotorIndex = 0; rotorIndex < 4; rotorIndex++)
    addBonePair(
      'rotor' + rotorIndex,
      'body',
      rigLayout.rotors[rotorIndex][0],
      rigLayout.rotors[rotorIndex][1],
      rigLayout.rotors[rotorIndex][2],
    );
  addBonePair('gimbalYaw', 'body', rigLayout.gimbal[0], rigLayout.gimbal[1], rigLayout.gimbal[2]);
  addBonePair('ball', 'gimbalYaw', rigLayout.ball[0], rigLayout.ball[1], rigLayout.ball[2]);
  addBonePair('lamp', 'ball', rigLayout.lamp[0], rigLayout.lamp[1], rigLayout.lamp[2]);
  addBonePair('gun', 'body', rigLayout.gun[0], rigLayout.gun[1], rigLayout.gun[2]);
  addBonePair('strobeG', 'body', 0, 0, 0);
  addBonePair('strobeR', 'body', 0, 0, 0);
  addBonePair('strobeW', 'body', 0, 0, 0);
  let addRigPart = (slotName, parentBoneName, geometry, vertexTint, shadeByNormal) =>
    bodyRigBuilder.add(slotName, parentBoneName, geometry, vertexTint, shadeByNormal);
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemySphereGeometry(1, 20, 12, 0.118, 0.074, 0.27), 0, 0.02, 0),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(
      cylinderGeometry(1, 0.9, 1, 20),
      0,
      0.02,
      0.165,
      enemyQuarterTurnRadians,
      0,
      0,
      [0.094, 0.05, 0.06],
    ),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(
      cylinderGeometry(1, 1, 1, 20),
      0,
      0.02,
      -0.02,
      enemyQuarterTurnRadians,
      0,
      0,
      [0.121, 0.012, 0.0765],
    ),
    enemyDarkPanelVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.118, 0.014, 0.2, 0.005), 0, 0.089, -0.03),
    enemyShellLightGrayVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.03, 0.006, 0.2, 0.002), 0, 0.0975, -0.03),
    enemyHazardOrangeVertexTint,
  );
  for (let rivetX of [-0.05, 0.05])
    for (let rivetZ of [-0.12, 0.06])
      addRigPart('metal', 'body', enemyYAxisRivetGeometry(rivetX, 0.097, rivetZ), enemyBrightMetalVertexTint);
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.175, 0.06, 0.37, 0.016), 0, -0.035, -0.005),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.12, 0.075, 0.11, 0.014), 0, 0.005, -0.265),
    enemyBareMetalVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.124, 0.02, 0.03, 0.005), 0, 0.03, -0.3),
    enemyHazardOrangeVertexTint,
  );
  addRigPart(
    'glow',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.05, 0.006, 0.003, 0.001), 0, 0, -0.321),
    [0.3, 1.6, 0.4],
    false,
  );
  for (let sideSign of [1, -1]) {
    for (let ventIndex = 0; ventIndex < 4; ventIndex++)
      addRigPart(
        'metal',
        'body',
        enemyTransformedGeometry(
          enemyBeveledBoxGeometry(0.004, 0.01, 0.06, 0.001),
          sideSign * 0.0885,
          -0.045 + ventIndex * 0.016,
          -0.06,
        ),
        [0.2, 0.2, 0.2],
      );
    addRigPart(
      'metal',
      'body',
      tubeGeometry(
        [
          [sideSign * 0.075, -0.055, 0.13],
          [sideSign * 0.135, -0.175, 0.16],
          [sideSign * 0.135, -0.192, 0.11],
          [sideSign * 0.135, -0.192, -0.14],
          [sideSign * 0.135, -0.175, -0.19],
          [sideSign * 0.075, -0.055, -0.15],
        ],
        0.0085,
        6,
        false,
        0.5,
      ),
      enemyBrightMetalVertexTint,
    );
    for (let pylonZ of [0.07, -0.1])
      addRigPart(
        'shell',
        'body',
        enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.0135, 0.0135, 0.07, 8), sideSign * 0.135, -0.192, pylonZ),
        enemyCableRubberVertexTint,
      );
    addRigPart(
      'metal',
      'body',
      buildCylinderBetweenPoints([sideSign * 0.04, 0.07, -0.17], [sideSign * 0.085, 0.37, -0.27], 0.004, 0.002, 5),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'metal',
      'body',
      enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.008, 0.01, 0.025, 6), sideSign * 0.04, 0.078, -0.17),
      enemyBrightMetalVertexTint,
    );
  }
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.007, 0.007, 0.04, 6), 0, 0.105, 0.1),
    enemyBrightMetalVertexTint,
  );
  addRigPart(
    'shell',
    'body',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.034, 0.036, 0.018, 14), 0, 0.132, 0.1),
    enemyShellWhiteVertexTint,
  );
  addRigPart(
    'metal',
    'body',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.07, 0.03, 0.09, 0.008), 0, -0.075, 0.235),
    enemyBareMetalVertexTint,
  );
  let nacelleGeometry = buildGullNacelleGeometry();
  for (let rotorIndex = 0; rotorIndex < 4; rotorIndex++) {
    let [rotorX, rotorY, rotorZ] = rigLayout.rotors[rotorIndex],
      rotorXSign = Math.sign(rotorX),
      rotorZSign = Math.sign(rotorZ);
    addRigPart(
      'metal',
      'body',
      buildCylinderBetweenPoints(
        [rotorXSign * 0.07, 0, rotorZSign * 0.09],
        [rotorX, rotorY - 0.05, rotorZ],
        0.017,
        0.015,
        8,
      ),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(
        enemyBeveledBoxGeometry(0.07, 0.045, 0.07, 0.014),
        rotorXSign * 0.085,
        0,
        rotorZSign * 0.1,
        0,
        rotorXSign * rotorZSign * 0.74,
        0,
      ),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      tubeGeometry(
        [
          [rotorXSign * 0.09, 0.02, rotorZSign * 0.12],
          [rotorXSign * 0.18, 0.012, rotorZSign * 0.19],
          [rotorX - rotorXSign * 0.05, rotorY - 0.03, rotorZ - rotorZSign * 0.04],
        ],
        0.005,
        5,
      ),
      enemyCableRubberVertexTint,
    );
    addRigPart(
      'metal',
      'body',
      enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.04, 0.03, 0.075, 12), rotorX, rotorY - 0.05, rotorZ),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'metal',
      'body',
      enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.042, 0.042, 0.012, 12), rotorX, rotorY - 0.02, rotorZ),
      enemyBrightMetalVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(nacelleGeometry.clone(), rotorX, rotorY, rotorZ),
      enemyShellWhiteVertexTint,
    );
    addRigPart(
      'shell',
      'body',
      enemyTransformedGeometry(
        new THREE.TorusGeometry(0.196, 0.0085, 6, 28),
        rotorX,
        rotorY + 0.036,
        rotorZ,
        enemyQuarterTurnRadians,
        0,
        0,
      ),
      enemyHazardOrangeVertexTint,
    );
    for (let bladeIndex = 0; bladeIndex < 3; bladeIndex++) {
      let bladeAngle = bladeIndex * 2.094 + 0.5 + rotorIndex;
      addRigPart(
        'metal',
        'body',
        enemyTransformedGeometry(
          enemyBeveledBoxGeometry(0.145, 0.007, 0.016, 0.002),
          rotorX + Math.cos(bladeAngle) * 0.105,
          rotorY - 0.022,
          rotorZ - Math.sin(bladeAngle) * 0.105,
          0,
          bladeAngle,
          0,
        ),
        enemyDarkMetalVertexTint,
      );
    }
    for (let markerIndex = -1; markerIndex <= 1; markerIndex++) {
      let markerAngle = Math.atan2(rotorZSign, rotorXSign) + markerIndex * 0.2;
      addRigPart(
        'shell',
        'body',
        enemyTransformedGeometry(
          enemyBeveledBoxGeometry(0.012, 0.05, 0.036, 0.003),
          rotorX + Math.cos(markerAngle) * 0.205,
          rotorY,
          rotorZ + Math.sin(markerAngle) * 0.205,
          0,
          -markerAngle,
          0,
        ),
        markerIndex === 0 ? enemyDarkPanelVertexTint : enemyMarkerAmberVertexTint,
      );
    }
    addRigPart(
      'metal',
      'rotor' + rotorIndex,
      enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.017, 0.02, 0.03, 8), 0, -0.002, 0),
      enemyBrightMetalVertexTint,
    );
    addRigPart(
      'metal',
      'rotor' + rotorIndex,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.158, 0.0035, 0.03, 0.001), 0.088, 0.008, 0, 0.22, 0, 0),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'metal',
      'rotor' + rotorIndex,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.158, 0.0035, 0.03, 0.001), -0.088, 0.008, 0, -0.22, 0, 0),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'shell',
      'rotor' + rotorIndex,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.02, 0.004, 0.031, 0.001), 0.158, 0.008, 0, 0.22, 0, 0),
      enemyMarkerAmberVertexTint,
    );
    addRigPart(
      'shell',
      'rotor' + rotorIndex,
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.02, 0.004, 0.031, 0.001), -0.158, 0.008, 0, -0.22, 0, 0),
      enemyMarkerAmberVertexTint,
    );
    let rotorDiscGeometry = new THREE.RingGeometry(0.03, 0.168, 24, 1);
    rotorDiscGeometry.rotateX(-enemyQuarterTurnRadians);
    detailRigBuilder.add(
      'disc',
      'body',
      enemyTransformedGeometry(rotorDiscGeometry, rotorX, rotorY + 0.008, rotorZ),
      [1, 1, 1],
      false,
    );
  }
  addRigPart(
    'glow',
    'strobeR',
    enemyTransformedGeometry(enemySphereGeometry(0.012, 8, 6), 0.33 + 0.215, 0.035, 0.3),
    [10, 0.4, 0.2],
    false,
  );
  addRigPart(
    'glow',
    'strobeR',
    enemyTransformedGeometry(enemySphereGeometry(0.012, 8, 6), 0.33 + 0.215, 0.035, -0.3),
    [10, 0.4, 0.2],
    false,
  );
  addRigPart(
    'glow',
    'strobeG',
    enemyTransformedGeometry(enemySphereGeometry(0.012, 8, 6), -0.33 - 0.215, 0.035, 0.3),
    [0.3, 9, 1],
    false,
  );
  addRigPart(
    'glow',
    'strobeG',
    enemyTransformedGeometry(enemySphereGeometry(0.012, 8, 6), -0.33 - 0.215, 0.035, -0.3),
    [0.3, 9, 1],
    false,
  );
  addRigPart(
    'glow',
    'strobeW',
    enemyTransformedGeometry(enemySphereGeometry(0.011, 8, 6), 0, 0.05, -0.325),
    [9, 9, 9],
    false,
  );
  addRigPart(
    'metal',
    'gimbalYaw',
    enemyTransformedGeometry(enemyYAxisCylinderGeometry(0.036, 0.036, 0.014, 12), 0, -0.004, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gimbalYaw',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.156, 0.01, 0.03, 0.003), 0, -0.014, 0),
    enemyBareMetalVertexTint,
  );
  for (let sideSign of [1, -1])
    addRigPart(
      'metal',
      'gimbalYaw',
      enemyTransformedGeometry(enemyBeveledBoxGeometry(0.009, 0.075, 0.03, 0.003), sideSign * 0.0735, -0.05, 0),
      enemyBareMetalVertexTint,
    );
  addRigPart(
    'metal',
    'ball',
    enemyTransformedGeometry(enemySphereGeometry(0.06, 18, 12), 0, 0, 0),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'metal',
    'ball',
    enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.013, 0.013, 0.142, 8), 0, 0, 0),
    enemyBrightMetalVertexTint,
  );
  addRigPart(
    'metal',
    'ball',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.031, 0.036, 0.03, 14), 0, 0.004, 0.048),
    enemyBareMetalVertexTint,
  );
  addRigPart(
    'lens',
    'ball',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.025, 0.025, 0.004, 14), 0, 0.004, 0.0645),
    [1, 1, 1],
    false,
  );
  addRigPart(
    'metal',
    'ball',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.012, 0.012, 0.01, 8), 0.03, 0.036, 0.04),
    [0.1, 0.12, 0.2],
  );
  addRigPart(
    'metal',
    'ball',
    enemyTransformedGeometry(
      enemyZAxisCylinderGeometry(0.019, 0.023, 0.045, 10),
      rigLayout.lamp[0],
      rigLayout.lamp[1],
      rigLayout.lamp[2] - 0.022,
    ),
    enemyDarkMetalVertexTint,
  );
  addRigPart(
    'glow',
    'lamp',
    enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.016, 0.016, 0.003, 10), 0, 0, 0.001),
    [11, 9.8, 7.6],
    false,
  );
  {
    let coneGeometry = new THREE.ConeGeometry(1.25, 9, 20, 6, true);
    coneGeometry.translate(0, -9 / 2, 0);
    coneGeometry.rotateX(-enemyQuarterTurnRadians);
    detailRigBuilder.add('cone', 'lamp', coneGeometry, [1, 1, 1], false);
  }
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.05, 0.03, 0.05, 0.006), 0, 0.012, 0),
    enemyBareMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyXAxisCylinderGeometry(0.012, 0.012, 0.07, 8), 0, -0.005, 0),
    enemyBrightMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.052, 0.046, 0.13, 0.008), 0, -0.032, 0),
    enemyBareMetalVertexTint,
  );
  addRigPart(
    'shell',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.054, 0.012, 0.05, 0.003), 0, -0.02, -0.03),
    enemyHazardOrangeVertexTint,
  );
  for (let barrelOffsetX of [-0.014, 0.014]) {
    addRigPart(
      'metal',
      'gun',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.0085, 0.0085, 0.2, 8), barrelOffsetX, -0.032, 0.16),
      enemyDarkMetalVertexTint,
    );
    addRigPart(
      'metal',
      'gun',
      enemyTransformedGeometry(enemyZAxisCylinderGeometry(0.012, 0.012, 0.03, 8), barrelOffsetX, -0.032, 0.255),
      enemyBareMetalVertexTint,
    );
  }
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.045, 0.012, 0.012, 0.002), 0, -0.032, 0.2),
    enemyBrightMetalVertexTint,
  );
  addRigPart(
    'metal',
    'gun',
    enemyTransformedGeometry(enemyBeveledBoxGeometry(0.03, 0.05, 0.05, 0.006), 0.04, -0.035, -0.02),
    enemyDarkMetalVertexTint,
  );
  let bodyRig = bodyRigBuilder.build(['shell', 'metal', 'glow', 'lens']),
    detailRig = detailRigBuilder.build(['disc', 'cone']);
  return ((bodyRig.extra = detailRig), bodyRig);
}

// forklift, generator, dumpster, toolbox cart and machinery registrations
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import { registerProp } from './quayside-props.js';
import { registerLooseCargoProps, registerYardClutterProps } from './yard-clutter.js';
import { boxGeometry, cylinderGeometry, tubeGeometry } from '../core/game-core.js';
import {
  ClutterPropBuilder,
  chamferedBoxGeometry,
  computeSmoothVertexNormals,
  cylinderBetweenPoints,
  doubleSidedRibbonGeometry,
  duplicateClamp,
  extrudePolygonGeometry,
  halfPiRadians,
  latheGeometryFromProfile,
  piRadians,
  planeGeometry,
  resolvePaintMaterial,
  roundedBoxGeometry,
  transformVertexPositions,
  valueNoise3D,
  worldUvSphereGeometry,
  worldUvTorusGeometry,
} from './clutter-geometry.js';

export function tireGeometry(outerRadius, width, boreRadius, radialSegments = 20) {
  let radialThickness = outerRadius - boreRadius,
    grooveChamfer = Math.min(0.011, radialThickness * 0.08),
    profile = [
      [boreRadius, width * 0.18],
      [boreRadius + radialThickness * 0.45, width * 0.035],
      [outerRadius - radialThickness * 0.2, width * 0.02],
      [outerRadius - radialThickness * 0.06, width * 0.07],
      [outerRadius, width * 0.17],
      [outerRadius, width * 0.17],
      [outerRadius, width * 0.355],
      [outerRadius - grooveChamfer, width * 0.385],
      [outerRadius, width * 0.415],
      [outerRadius, width * 0.585],
      [outerRadius - grooveChamfer, width * 0.615],
      [outerRadius, width * 0.645],
      [outerRadius, width * 0.83],
      [outerRadius, width * 0.83],
      [outerRadius - radialThickness * 0.06, width * 0.93],
      [outerRadius - radialThickness * 0.2, width * 0.98],
      [boreRadius + radialThickness * 0.45, width * 0.965],
      [boreRadius, width * 0.82],
      [boreRadius, width * 0.82],
      [boreRadius, width * 0.18],
    ],
    tireShape = latheGeometryFromProfile(profile, radialSegments),
    uvAttr = tireShape.attributes.uv,
    pointCount = profile.length,
    arcLengths = [0];
  for (let segmentIndex = 1; segmentIndex < pointCount; segmentIndex++)
    arcLengths.push(
      arcLengths[segmentIndex - 1] +
        Math.hypot(
          profile[segmentIndex][0] - profile[segmentIndex - 1][0],
          profile[segmentIndex][1] - profile[segmentIndex - 1][1],
        ),
    );
  let centerArcLength = (arcLengths[8] + arcLengths[9]) / 2,
    treadArcLength = centerArcLength - arcLengths[4],
    shoulderArcLength = arcLengths[4] - arcLengths[0],
    uvRepeat = Math.max(1, Math.round((2 * piRadians * outerRadius) / 0.5)) * 0.5;
  for (let rowIndex = 0; rowIndex < pointCount; rowIndex++) {
    let arcOffset =
        rowIndex >= pointCount - 2 ? -(treadArcLength + shoulderArcLength) : arcLengths[rowIndex] - centerArcLength,
      absOffset = Math.abs(arcOffset),
      grooveUv =
        Math.sign(arcOffset) *
        (absOffset <= treadArcLength + 1e-6
          ? (absOffset / treadArcLength) * 0.126
          : 0.126 + Math.min(1, (absOffset - treadArcLength) / shoulderArcLength) * 0.022);
    for (let radialIndex = 0; radialIndex <= radialSegments; radialIndex++)
      uvAttr.setXY(rowIndex * (radialSegments + 1) + radialIndex, (radialIndex / radialSegments) * uvRepeat, grooveUv);
  }
  return tireShape;
}
var boxAlignQuaternion = new THREE.Quaternion(),
  boxAlignUpAxis = new THREE.Vector3(0, 1, 0),
  boxAlignDirection = new THREE.Vector3(),
  boxAlignMatrix = new THREE.Matrix4();
function boxBetweenPoints(fromPoint, toPoint, width, depth, chamfer = 0.006, sharp = false) {
  boxAlignDirection.set(toPoint[0] - fromPoint[0], toPoint[1] - fromPoint[1], toPoint[2] - fromPoint[2]);
  let length = boxAlignDirection.length();
  boxAlignDirection.normalize();
  let boxShape = sharp ? boxGeometry(width, length, depth) : chamferedBoxGeometry(width, length, depth, chamfer);
  return (
    boxAlignQuaternion.setFromUnitVectors(boxAlignUpAxis, boxAlignDirection),
    boxAlignMatrix.compose(
      new THREE.Vector3(
        (fromPoint[0] + toPoint[0]) / 2,
        (fromPoint[1] + toPoint[1]) / 2,
        (fromPoint[2] + toPoint[2]) / 2,
      ),
      boxAlignQuaternion,
      new THREE.Vector3(1, 1, 1),
    ),
    boxShape.applyMatrix4(boxAlignMatrix),
    boxShape
  );
}
var ensureCounterClockwiseWinding = (points) => {
  let signedArea = 0;
  for (let pointIndex = 0; pointIndex < points.length; pointIndex++) {
    let point = points[pointIndex],
      nextPoint = points[(pointIndex + 1) % points.length];
    signedArea += point[0] * nextPoint[1] - nextPoint[0] * point[1];
  }
  return signedArea < 0 ? points.slice().reverse() : points;
};
function addVehicleWheel(builder, posX, posY, tireWidth, zOffset, sideSign, radius, radialSegments, unusedSpin, rng) {
  let tireShape = tireGeometry(posY, tireWidth, radius, radialSegments);
  builder.push({
    p: [posX, posY, sideSign > 0 ? zOffset - tireWidth / 2 : -(zOffset - tireWidth / 2)],
    r: [sideSign > 0 ? halfPiRadians : -halfPiRadians, 0, 0],
  });
  builder.push({ r: [0, rng() * 6, 0] });
  let noiseSeed = rng() * 20;
  builder.add('tire', tireShape, null, (posX, posY, posZ) => {
    let radialDistance = Math.hypot(posX, posZ);
    return radialDistance < radius + 0.01
      ? 0.45
      : 0.78 + 0.22 * valueNoise3D(Math.atan2(posZ, posX) * 3 + noiseSeed, radialDistance * 30);
  });
  let rimOffset = tireWidth * 0.8;
  builder.add(
    'paint_yellow',
    latheGeometryFromProfile(
      [
        [radius + 0.006, rimOffset + 0.012],
        [radius - 0.012, rimOffset + 0.016],
        [radius - 0.03, rimOffset - 0.02],
        [radius * 0.62, rimOffset - 0.05],
        [radius * 0.5, rimOffset - 0.02],
        [radius * 0.42, rimOffset - 0.012],
        [0, rimOffset - 0.012],
      ],
      14,
    ),
    null,
    (posX, posY, posZ) => (Math.hypot(posX, posZ) > radius * 0.7 ? [0.55, 0.5, 0.42] : [0.8, 0.78, 0.7]),
  );
  builder.add(
    'steel_dark',
    latheGeometryFromProfile(
      [
        [0, tireWidth * 0.2],
        [radius + 0.004, tireWidth * 0.2],
      ],
      10,
    ),
    null,
    0.4,
  );
  builder.add('steel_dark', cylinderGeometry(radius * 0.2, radius * 0.24, 0.035, 8), { p: [0, rimOffset, 0] }, 0.7);
  for (let boltIndex = 0; boltIndex < 6; boltIndex++) {
    let boltAngle = (boltIndex * piRadians) / 3;
    builder.add(
      'steel_galv',
      cylinderGeometry(0.011, 0.012, 0.016, 6),
      { p: [Math.cos(boltAngle) * radius * 0.33, rimOffset - 0.006, Math.sin(boltAngle) * radius * 0.33] },
      rng.range(0.5, 0.8),
    );
  }
  builder.pop();
  builder.pop();
}
function createForklift(game, options) {
  let builder = new ClutterPropBuilder(game, 'forklift', options.seed || 0),
    rng = builder.rng,
    liftFraction = duplicateClamp(+options.forksUp || 0, 0, 1),
    liftOffset = liftFraction * 1.5,
    halfLiftOffset = liftOffset / 2,
    [paintKey, paintTint] = resolvePaintMaterial(options.color, 'yellow'),
    scaleTint = (tintScale = 1) =>
      typeof paintTint == 'number'
        ? paintTint * tintScale
        : paintTint.map((tintComponent) => tintComponent * tintScale),
    framePaint = 'steel_dark',
    randomTint = () => rng.range(0.68, 0.95),
    fleetNumber = options.number || ['04', '07', '12', '22'][builder.seed % 4],
    frontAxleY = 0.33,
    frontTireWidth = 0.23,
    frontAxleX = 0.22,
    frontHubOffset = 0.47,
    rearAxleY = 0.27,
    rearTireWidth = 0.18,
    rearAxleX = -1.1,
    rearHubOffset = 0.46;
  for (let sideSign of [1, -1]) {
    addVehicleWheel(builder, frontAxleX, frontAxleY, frontTireWidth, frontHubOffset, sideSign, 0.195, 24, 0, rng);
    addVehicleWheel(builder, rearAxleX, rearAxleY, rearTireWidth, rearHubOffset, sideSign, 0.155, 20, 0, rng);
  }
  builder.add(
    framePaint,
    cylinderBetweenPoints([frontAxleX, frontAxleY, -0.4], [frontAxleX, frontAxleY, 0.4], 0.07, 8),
    null,
    0.5,
  );
  builder.add(framePaint, chamferedBoxGeometry(0.12, 0.1, 0.78, 0.01), { p: [rearAxleX, rearAxleY, 0] }, 0.5);
  builder.add(framePaint, chamferedBoxGeometry(1.95, 0.34, 0.68, 0.02), { p: [-0.425, 0.37, 0] }, 0.55);
  for (let sideSign of [1, -1]) {
    builder.add(
      paintKey,
      chamferedBoxGeometry(0.6, 0.3, 0.17, 0.02),
      { p: [-0.47, 0.4, sideSign * 0.42] },
      scaleTint(0.92),
    );
    builder.add(
      'diamond_plate',
      chamferedBoxGeometry(0.3, 0.012, 0.16, 0.003),
      { p: [-0.32, 0.556, sideSign * 0.42] },
      0.7,
    );
    builder.add(framePaint, cylinderGeometry(0.03, 0.03, 0.02, 8), { p: [-0.62, 0.56, sideSign * 0.42] }, 0.6);
    let fenderPoints = [],
      fenderInnerRadius = frontAxleY + 0.035,
      fenderOuterRadius = frontAxleY + 0.06;
    for (let arcStepIndex = 0; arcStepIndex <= 7; arcStepIndex++) {
      let arcAngle = 0.12 + ((piRadians - 0.5) * arcStepIndex) / 7;
      fenderPoints.push([
        frontAxleX + Math.cos(arcAngle) * fenderOuterRadius,
        frontAxleY + Math.sin(arcAngle) * fenderOuterRadius,
      ]);
    }
    for (let arcStepIndex = 7; arcStepIndex >= 0; arcStepIndex--) {
      let arcAngle = 0.12 + ((piRadians - 0.5) * arcStepIndex) / 7;
      fenderPoints.push([
        frontAxleX + Math.cos(arcAngle) * fenderInnerRadius,
        frontAxleY + Math.sin(arcAngle) * fenderInnerRadius,
      ]);
    }
    builder.add(
      paintKey,
      extrudePolygonGeometry(fenderPoints, 0.27, { soft: 0.7 }),
      { p: [0, 0, sideSign * 0.475] },
      scaleTint(0.95),
    );
  }
  builder.add('diamond_plate', boxGeometry(0.66, 0.016, 0.68), { p: [0.2, 0.548, 0] }, 0.6);
  for (let padZ of [-0.12, 0.1])
    builder.add('rubber', chamferedBoxGeometry(0.1, 0.02, 0.07, 0.006), { p: [0.33, 0.6, padZ], r: [0, 0, 0.5] }, 0.8);
  let bodyGeometry = roundedBoxGeometry(0.62, 0.63, 1.12, 0.12, 3, 3, 3);
  transformVertexPositions(bodyGeometry, (vertex) => {
    if (vertex.y > 0.1) {
      let shearFactor = (vertex.y - 0.1) / 0.215;
      vertex.x += 0.03 * shearFactor * (vertex.x < 0 ? 1 : 0);
    }
  });
  builder.add(paintKey, computeSmoothVertexNormals(bodyGeometry), { p: [-1.39, 0.915, 0] }, scaleTint(0.97));
  builder.add(paintKey, chamferedBoxGeometry(0.56, 0.37, 0.64, 0.05), { p: [-1.4, 0.43, 0] }, scaleTint(0.85));
  builder.add('hazard_stripes', chamferedBoxGeometry(0.014, 0.085, 0.84, 0.004), { p: [-1.702, 0.77, 0] }, 0.95);
  builder.label(fleetNumber, { color: 'black', font: 'stencil', distress: 0.35 }, 0.4, 0.2, {
    p: [-1.703, 0.96, 0],
    r: [0, -halfPiRadians, 0],
  });
  for (let sideSign of [1, -1]) {
    builder.add(
      game.mats.emissive(16722450, 0.16),
      chamferedBoxGeometry(0.012, 0.05, 0.11, 0.004),
      { p: [-1.69, 1.1, sideSign * 0.37] },
      1,
      {
        raw: true,
      },
    );
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.016, 0.066, 0.126, 0.004),
      { p: [-1.684, 1.1, sideSign * 0.37] },
      0.4,
    );
    builder.label('SALTLINE', { color: 'black', font: 'sans', distress: 0.3 }, 0.42, 0.085, {
      p: [-1.39, 0.99, sideSign * 0.5625],
      r: [0, sideSign > 0 ? 0 : piRadians, 0],
    });
    builder.add(framePaint, chamferedBoxGeometry(0.06, 0.05, 0.02, 0.004), { p: [-1.67, 0.44, sideSign * 0.05] }, 0.5);
  }
  builder.add('steel_worn', cylinderGeometry(0.02, 0.02, 0.13, 8), { p: [-1.68, 0.44, 0] }, 0.7);
  builder.add(paintKey, chamferedBoxGeometry(0.98, 0.46, 0.94, 0.04), { p: [-0.59, 0.79, 0] }, scaleTint());
  for (let sideSign of [1, -1]) {
    builder.label(fleetNumber, { color: 'black', font: 'stencil', distress: 0.35 }, 0.3, 0.19, {
      p: [-0.84, 0.8, sideSign * 0.4715],
      r: [0, sideSign > 0 ? 0 : piRadians, 0],
    });
    builder.add(framePaint, boxGeometry(0.34, 0.2, 0.004), { p: [-0.36, 0.8, sideSign * 0.47] }, 0.2);
    for (let louverIndex = 0; louverIndex < 5; louverIndex++)
      builder.add(
        paintKey,
        boxGeometry(0.34, 0.03, 0.006),
        { p: [-0.36, 0.72 + louverIndex * 0.04, sideSign * 0.474], r: [sideSign * 0.5, 0, 0] },
        scaleTint(0.85),
      );
  }
  builder.add(framePaint, chamferedBoxGeometry(0.4, 0.05, 0.4, 0.01), { p: [-0.54, 1.045, 0] }, 0.5);
  let seatGeometry = roundedBoxGeometry(0.46, 0.1, 0.46, 0.04, 3, 3, 3);
  transformVertexPositions(seatGeometry, (vertex) => {
    if (vertex.y > 0) {
      vertex.y -= 0.018 * Math.cos(vertex.x * 5) * Math.cos(vertex.z * 5);
    }
  });
  builder.add('rubber', computeSmoothVertexNormals(seatGeometry), { p: [-0.53, 1.115, 0] }, 1);
  let backrestGeometry = roundedBoxGeometry(0.1, 0.5, 0.44, 0.04, 3, 4, 3);
  transformVertexPositions(backrestGeometry, (vertex) => {
    if (vertex.x > 0) {
      vertex.x -= 0.02 * Math.cos(vertex.z * 5.5);
    }
  });
  builder.add('rubber', computeSmoothVertexNormals(backrestGeometry), { p: [-0.8, 1.39, 0], r: [0, 0, 0.16] }, 1);
  for (let sideSign of [1, -1])
    builder.add(
      framePaint,
      boxBetweenPoints([-0.78, 1.08, sideSign * 0.24], [-0.82, 1.3, sideSign * 0.24], 0.03, 0.012, 0.004),
      null,
      0.5,
    );
  builder.add(
    paintKey,
    extrudePolygonGeometry(
      [
        [0.2, 0.55],
        [0.54, 0.55],
        [0.54, 1],
        [0.46, 1.12],
        [0.3, 1.14],
        [0.21, 1.02],
      ],
      0.7,
      { soft: 0.5 },
    ),
    null,
    scaleTint(),
  );
  let columnTilt = Math.atan2(0.12, 0.09);
  builder.push({ p: [0.253, 1.082, 0], r: [0, 0, columnTilt] });
  builder.add(framePaint, chamferedBoxGeometry(0.012, 0.13, 0.44, 0.004), { p: [-0.006, 0, 0] }, 0.45);
  builder.add(
    game.mats.emissive(9429168, 0.3),
    planeGeometry(0.09, 0.05),
    { p: [-0.0135, 0.01, 0.1], r: [0, -halfPiRadians, 0] },
    1,
    {
      raw: true,
      cast: false,
    },
  );
  builder.decal(game.mats.decal('csc_plate'), 0.09, { p: [-0.0135, 0, -0.12], r: [0, -halfPiRadians, 0] });
  builder.add(
    'plastic_red',
    cylinderGeometry(0.016, 0.016, 0.02, 8),
    { p: [-0.02, 0, 0.19], r: [0, 0, halfPiRadians] },
    0.9,
  );
  builder.add(
    'steel_bare',
    cylinderGeometry(0.009, 0.009, 0.02, 6),
    { p: [-0.018, -0.03, -0.01], r: [0, 0, halfPiRadians] },
    0.9,
  );
  builder.pop();
  let columnBase = [0.3, 1.1, 0.04],
    columnTop = [0.1, 1.31, 0.04];
  builder.add(framePaint, cylinderBetweenPoints(columnBase, columnTop, 0.024, 8), null, 0.5);
  builder.push({ p: columnTop, r: [0, 0, Math.atan2(columnTop[1] - columnBase[1], columnTop[0] - columnBase[0])] });
  builder.add('rubber', worldUvTorusGeometry(0.165, 0.014, 6, 18), { r: [0, halfPiRadians, 0] }, 1);
  for (let spokeIndex = 0; spokeIndex < 3; spokeIndex++) {
    let spokeAngle = (spokeIndex * piRadians * 2) / 3 + 0.5;
    builder.add(
      framePaint,
      cylinderBetweenPoints([-0.01, 0, 0], [0, Math.cos(spokeAngle) * 0.16, Math.sin(spokeAngle) * 0.16], 0.009, 5),
      null,
      0.5,
    );
  }
  builder.add(
    framePaint,
    cylinderGeometry(0.035, 0.04, 0.03, 10),
    { p: [-0.005, 0, 0], r: [0, 0, halfPiRadians] },
    0.5,
  );
  builder.add(
    'rubber',
    cylinderGeometry(0.016, 0.014, 0.045, 8),
    { p: [0.03, 0.16, 0.02], r: [0, 0, halfPiRadians] },
    1,
  );
  builder.pop();
  for (let leverIndex = 0; leverIndex < 3; leverIndex++) {
    let leverRowZ = -0.2 - leverIndex * 0.055,
      leverBase = [0.33, 1.12, leverRowZ],
      leverTip = [0.25 - leverIndex * 0.012, 1.3 - leverIndex * 0.01, leverRowZ - 0.01];
    builder.add('steel_bare', cylinderBetweenPoints(leverBase, leverTip, 0.007, 5), null, 0.8);
    builder.add('rubber', worldUvSphereGeometry(0.02, 7, 5), { p: leverTip }, 1);
  }
  {
    let mirrorArmBase = [0.3, 1.1, 0.27],
      mirrorArmTip = [0.2, 1.24, 0.29];
    builder.add('steel_bare', cylinderBetweenPoints(mirrorArmBase, mirrorArmTip, 0.008, 5), null, 0.8);
    builder.add('plastic_red', cylinderGeometry(0.016, 0.016, 0.07, 7), { p: mirrorArmTip, r: [0, 0, 0.6] }, 0.9);
  }
  let guardY = 2.045,
    extraColliders = [];
  for (let sideSign of [1, -1]) {
    let frontPostBase = [0.47, 1.08, sideSign * 0.4],
      frontPostTop = [0.27, guardY, sideSign * 0.46],
      rearPostBase = [-1, 1, sideSign * 0.44],
      rearPostTop = [-0.95, guardY, sideSign * 0.46];
    builder.add(framePaint, boxBetweenPoints(frontPostBase, frontPostTop, 0.06, 0.05, 0.01), null, randomTint());
    builder.add(framePaint, boxBetweenPoints(rearPostBase, rearPostTop, 0.06, 0.05, 0.01), null, randomTint());
    builder.add(
      framePaint,
      boxBetweenPoints([0.3, guardY, sideSign * 0.46], [-0.98, guardY, sideSign * 0.46], 0.05, 0.06, 0.01),
      null,
      randomTint(),
    );
    builder.add(framePaint, chamferedBoxGeometry(0.09, 0.012, 0.08, 0.003), { p: [0.47, 1.085, sideSign * 0.4] }, 0.5);
    builder.add(framePaint, chamferedBoxGeometry(0.09, 0.012, 0.08, 0.003), { p: [-1, 1.024, sideSign * 0.44] }, 0.5);
    let beaconX = 0.36,
      beaconY = 1.66;
    builder.add(
      framePaint,
      roundedBoxGeometry(0.085, 0.1, 0.13, 0.02, 3, 3, 3),
      { p: [beaconX + 0.045, beaconY, sideSign * 0.47] },
      0.45,
    );
    builder.add(
      game.mats.emissive(16773330, 0.7),
      chamferedBoxGeometry(0.006, 0.075, 0.105, 0.002),
      { p: [beaconX + 0.089, beaconY, sideSign * 0.47] },
      1,
      {
        raw: true,
      },
    );
    builder.add(
      framePaint,
      cylinderBetweenPoints([0.385, 1.5, sideSign * 0.42], [0.42, 1.52, sideSign * 0.57], 0.008, 5),
      null,
      0.5,
    );
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.022, 0.17, 0.1, 0.006),
      { p: [0.42, 1.52, sideSign * 0.573], r: [0, sideSign * 0.25, 0] },
      0.5,
    );
    builder.add(
      'steel_bare',
      boxGeometry(0.002, 0.15, 0.084),
      { p: [0.408, 1.52, sideSign * 0.57], r: [0, sideSign * 0.25, 0] },
      1,
    );
    extraColliders.push(
      {
        min: [-1.03, 1, sideSign > 0 ? 0.41 : -0.5],
        max: [-0.92, guardY, sideSign > 0 ? 0.5 : -0.41],
        surface: 'metal',
      },
      {
        min: [0.24, 1.08, sideSign > 0 ? 0.37 : -0.5],
        max: [0.5, guardY, sideSign > 0 ? 0.5 : -0.37],
        surface: 'metal',
      },
    );
  }
  for (let postX of [0.28, -0.96])
    builder.add(framePaint, chamferedBoxGeometry(0.05, 0.06, 0.92, 0.01), { p: [postX, guardY, 0] }, randomTint());
  for (let slatIndex = 0; slatIndex < 8; slatIndex++)
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.03, 0.028, 0.9, 0.006),
      { p: [-0.83 + slatIndex * 0.139, guardY + 0.012, 0] },
      randomTint(),
    );
  builder.add(
    framePaint,
    tubeGeometry(
      [
        [0.44, 1.2, 0.44],
        [0.47, 1.25, 0.49],
        [0.41, 1.55, 0.5],
        [0.36, 1.6, 0.455],
      ],
      0.011,
      5,
      false,
      0.5,
    ),
    null,
    0.5,
  );
  builder.add(framePaint, cylinderGeometry(0.045, 0.05, 0.03, 10), { p: [-0.86, guardY + 0.045, 0.3] }, 0.5);
  builder.add(
    game.mats.emissive(16747026, 0.9),
    latheGeometryFromProfile(
      [
        [0.04, 0],
        [0.04, 0.06],
        [0.03, 0.082],
        [0, 0.09],
      ],
      10,
    ),
    { p: [-0.86, guardY + 0.06, 0.3] },
    1,
    { raw: true },
  );
  let tankCenterX = -1.4,
    tankCenterY = 1.23 + 0.05 + 0.155;
  for (let strapZ of [-0.2, 0.2]) {
    builder.add(framePaint, chamferedBoxGeometry(0.3, 0.07, 0.04, 0.008), { p: [tankCenterX, 1.262, strapZ] }, 0.5);
    builder.add(
      framePaint,
      cylinderGeometry(0.159, 0.159, 0.035, 16, true),
      { p: [tankCenterX, tankCenterY, strapZ], r: [halfPiRadians, 0, 0] },
      0.35,
    );
  }
  builder.add(
    'steel_galv',
    latheGeometryFromProfile(
      [
        [0, -0.37],
        [0.08, -0.36],
        [0.132, -0.33],
        [0.155, -0.27],
        [0.155, 0.27],
        [0.132, 0.33],
        [0.08, 0.36],
        [0, 0.37],
      ],
      16,
    ),
    { p: [tankCenterX, tankCenterY, 0], r: [halfPiRadians, 0, 0] },
    (posX, posY, posZ) => 0.8 + 0.2 * valueNoise3D(posX * 8, posY * 8, posZ * 8),
  );
  builder.add(
    'steel_galv',
    cylinderGeometry(0.09, 0.09, 0.07, 12, true),
    { p: [tankCenterX, tankCenterY, 0.39], r: [halfPiRadians, 0, 0] },
    0.7,
  );
  builder.add(
    'steel_galv',
    cylinderGeometry(0.02, 0.02, 0.05, 8),
    { p: [tankCenterX, tankCenterY, 0.39], r: [halfPiRadians, 0, 0] },
    0.9,
  );
  builder.add(
    'rubber',
    tubeGeometry(
      [
        [tankCenterX, tankCenterY, 0.41],
        [tankCenterX + 0.05, tankCenterY - 0.02, 0.46],
        [tankCenterX + 0.2, tankCenterY - 0.15, 0.44],
        [-1.07, 1.1, 0.38],
        [-1, 0.98, 0.36],
      ],
      0.012,
      5,
      false,
      0.5,
    ),
    null,
    1,
  );
  builder.push({ p: [tankCenterX, tankCenterY, 0], r: [0, 0, 0.7] });
  builder.cdecal(game.mats.decal('hazard_flammable'), 0.157, 0.12, { p: [0, 0, -0.05], r: [-halfPiRadians, 0, 0] });
  builder.cdecal(game.mats.label('LPG', { color: 'red', font: 'stencil', distress: 0.3 }), 0.157, 0.16, {
    p: [0, 0, 0.14],
    r: [-halfPiRadians, 0, 0],
  });
  builder.pop();
  let frameBackX = 0.6,
    frameFrontX = 0.73,
    frameHalfDepth = 0.375,
    frameBottomY = 0.08,
    frameTopY = 2.02;
  for (let sideSign of [1, -1]) {
    let sideZ = sideSign * frameHalfDepth,
      carriageProfile = [
        [frameBackX, sideZ],
        [frameFrontX, sideZ],
        [frameFrontX, sideZ - sideSign * 0.065],
        [frameFrontX - 0.014, sideZ - sideSign * 0.065],
        [frameFrontX - 0.014, sideZ - sideSign * 0.014],
        [frameBackX + 0.014, sideZ - sideSign * 0.014],
        [frameBackX + 0.014, sideZ - sideSign * 0.065],
        [frameBackX, sideZ - sideSign * 0.065],
      ];
    builder.add(
      framePaint,
      extrudePolygonGeometry(
        ensureCounterClockwiseWinding(carriageProfile.map((point) => [point[0], -point[1]])),
        frameTopY - frameBottomY,
        { soft: 0 },
      ),
      { p: [0, (frameBottomY + frameTopY) / 2, 0], r: [-halfPiRadians, 0, 0] },
      randomTint(),
    );
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.085, 1.86, 0.036, 0.006),
      { p: [0.665, 0.13 + halfLiftOffset + 0.93, sideSign * 0.335] },
      randomTint() * 1.25,
    );
    builder.decal(game.mats.decal('hazard_general'), 0.1, {
      p: [0.665, 1.3, sideSign * (frameHalfDepth + 0.002)],
      r: [0, sideSign > 0 ? 0 : piRadians, 0],
    });
    let ramBase = [0.36, 0.66, sideSign * 0.3],
      ramTip = [0.6, 0.86, sideSign * 0.33],
      ramMid = [0.5, 0.777, sideSign * 0.317];
    builder.add(framePaint, cylinderBetweenPoints(ramBase, ramMid, 0.034, 8, true), null, 0.55);
    builder.add('steel_bare', cylinderBetweenPoints(ramMid, ramTip, 0.018, 6), null, 1);
    let railZ = sideSign * 0.13,
      railTopY = 1.9 + halfLiftOffset,
      curveRadius = 0.055,
      guardRailPath = [
        [0.725, 0.5 + liftOffset, railZ],
        [0.725, railTopY, railZ],
      ];
    for (let curveAngle = 0.5; curveAngle < piRadians; curveAngle += 0.55)
      guardRailPath.push([
        0.67 + Math.cos(curveAngle) * curveRadius,
        railTopY + Math.sin(curveAngle) * curveRadius,
        railZ,
      ]);
    guardRailPath.push([0.615, railTopY, railZ], [0.615, 1, railZ]);
    let slatIndex = 0;
    for (let pathIndex = 0; pathIndex < guardRailPath.length - 1; pathIndex++) {
      let segmentStart = guardRailPath[pathIndex],
        segmentEnd = guardRailPath[pathIndex + 1],
        segmentLength = Math.hypot(segmentEnd[0] - segmentStart[0], segmentEnd[1] - segmentStart[1]),
        slatCount = Math.max(1, Math.round(segmentLength / 0.058));
      for (let slatSubIndex = 0; slatSubIndex < slatCount; slatSubIndex++, slatIndex++) {
        let startFraction = slatSubIndex / slatCount,
          endFraction = (slatSubIndex + 0.86) / slatCount,
          pointAt = (fraction) => [
            segmentStart[0] + (segmentEnd[0] - segmentStart[0]) * fraction,
            segmentStart[1] + (segmentEnd[1] - segmentStart[1]) * fraction,
            railZ,
          ];
        builder.add(
          'steel_worn',
          boxBetweenPoints(pointAt(startFraction), pointAt(endFraction), 0.011, slatIndex % 2 ? 0.034 : 0.022, 0, true),
          null,
          slatIndex % 2 ? 0.55 : 0.75,
        );
      }
    }
    builder.add(
      framePaint,
      cylinderGeometry(curveRadius - 0.006, curveRadius - 0.006, 0.04, 12),
      { p: [0.67, railTopY, railZ], r: [halfPiRadians, 0, 0] },
      0.7,
    );
  }
  builder.add(
    framePaint,
    chamferedBoxGeometry(0.04, 0.09, 0.78, 0.008),
    { p: [frameBackX - 0.012, 1.96, 0] },
    randomTint(),
  );
  builder.add(
    framePaint,
    chamferedBoxGeometry(0.04, 0.12, 0.78, 0.008),
    { p: [frameBackX - 0.012, 0.42, 0] },
    randomTint(),
  );
  builder.add(
    framePaint,
    chamferedBoxGeometry(0.07, 0.09, 0.66, 0.008),
    { p: [0.665, 1.99 + halfLiftOffset, 0] },
    randomTint(),
  );
  builder.add(framePaint, cylinderGeometry(0.048, 0.048, 1.15, 10), { p: [0.645, 0.72, 0] }, 0.6);
  builder.add(framePaint, cylinderGeometry(0.055, 0.055, 0.05, 10), { p: [0.645, 1.3, 0] }, 0.5);
  builder.add(
    'steel_bare',
    cylinderGeometry(0.027, 0.027, 0.64 + halfLiftOffset, 8, true),
    { p: [0.645, 1.31 + (0.64 + halfLiftOffset) / 2, 0] },
    1,
  );
  builder.label('MAX 2500 kg', { color: 'yellow', font: 'stencil', distress: 0.3 }, 0.5, 0.05, {
    p: [frameBackX - 0.033, 0.42, 0],
    r: [0, -halfPiRadians, 0],
  });
  for (let hoseZ of [0.21, 0.245])
    builder.add(
      'rubber',
      tubeGeometry(
        [
          [0.6, 1.25, hoseZ],
          [0.59, 1.65 + halfLiftOffset * 0.6, hoseZ],
          [0.655, 1.86 + halfLiftOffset, hoseZ + 0.005],
          [0.735, 1.6 + halfLiftOffset * 1.2, hoseZ],
          [0.74, 0.56 + liftOffset, hoseZ],
        ],
        0.011,
        5,
        false,
        0.5,
      ),
      null,
      1,
    );
  builder.push({ p: [0, liftOffset, 0] });
  let carriageBaseY = 0.06;
  for (let barY of [carriageBaseY + 0.12, carriageBaseY + 0.5])
    builder.add(framePaint, chamferedBoxGeometry(0.04, 0.1, 1.02, 0.008), { p: [0.755, barY, 0] }, randomTint());
  builder.add('hazard_stripes', boxGeometry(0.003, 0.06, 0.4), { p: [0.7765, carriageBaseY + 0.5, 0] }, 0.9);
  for (let sideSign of [1, -1]) {
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.03, 0.5, 0.06, 0.006),
      { p: [0.745, carriageBaseY + 0.31, sideSign * 0.3] },
      randomTint(),
    );
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.11, 0.36, 0.022, 0.005),
      { p: [0.685, carriageBaseY + 0.31, sideSign * 0.305] },
      randomTint(),
    );
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.03, 0.78, 0.04, 0.006),
      { p: [0.755, carriageBaseY + 0.94, sideSign * 0.5] },
      randomTint(),
    );
    builder.add(
      'steel_worn',
      cylinderGeometry(0.04, 0.04, 0.03, 10),
      { p: [0.67, carriageBaseY + 0.2, sideSign * 0.325], r: [halfPiRadians, 0, 0] },
      0.7,
    );
  }
  builder.add(
    framePaint,
    chamferedBoxGeometry(0.03, 0.04, 1.04, 0.006),
    { p: [0.755, carriageBaseY + 1.33, 0] },
    randomTint(),
  );
  builder.add(
    framePaint,
    chamferedBoxGeometry(0.02, 0.03, 1, 0.004),
    { p: [0.755, carriageBaseY + 0.94, 0] },
    randomTint(),
  );
  for (let barIndex = -2; barIndex <= 2; barIndex++)
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.02, 0.76, 0.02, 0.004),
      { p: [0.755, carriageBaseY + 0.94, barIndex * 0.165] },
      randomTint(),
    );
  let bladeBaseY = 0.035;
  for (let sideSign of [1, -1]) {
    let forkGeometry = extrudePolygonGeometry(
      [
        [0.777, bladeBaseY],
        [1.45, bladeBaseY],
        [1.7, bladeBaseY + 0.006],
        [1.7, bladeBaseY + 0.016],
        [0.87, bladeBaseY + 0.046],
        [0.826, bladeBaseY + 0.075],
        [0.822, bladeBaseY + 0.62],
        [0.777, bladeBaseY + 0.62],
      ],
      0.1,
      { soft: 0.45 },
    );
    builder.add('steel_worn', forkGeometry, { p: [0, 0, sideSign * 0.26] }, (posX, posY, posZ) => {
      let lengthFactor = duplicateClamp((posX - 0.8) / 0.9, 0, 1),
        noiseValue = valueNoise3D(posX * 14, posZ * 30 + sideSign);
      return (0.5 + 0.5 * lengthFactor) * (0.8 + 0.2 * noiseValue);
    });
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.075, 0.05, 0.112, 0.006),
      { p: [0.772, carriageBaseY + 0.575, sideSign * 0.26] },
      0.55,
    );
    builder.add(
      framePaint,
      chamferedBoxGeometry(0.03, 0.04, 0.112, 0.006),
      { p: [0.79, carriageBaseY + 0.07, sideSign * 0.26] },
      0.55,
    );
  }
  builder.pop();
  let overallHeight = Math.max(2.2, 0.06 + liftOffset + 1.36, 2.04 + halfLiftOffset);
  return builder.finish({
    size: [3.4, overallHeight, 1.25],
    colliders: [
      { min: [-1.7, 0, -0.6], max: [0.58, 1.24, 0.6], surface: 'metal' },
      { min: [-1.56, 1.24, -0.4], max: [-1.22, 1.6, 0.4], surface: 'metal' },
      { min: [-0.88, 1.24, -0.24], max: [-0.7, 1.66, 0.24], surface: 'rubber' },
      { min: [0.56, 0, -0.42], max: [0.78, 2.04 + halfLiftOffset, 0.42], surface: 'metal' },
      { min: [0.72, liftOffset, -0.53], max: [0.8, liftOffset + 1.42, 0.53], surface: 'metal' },
      { min: [0.8, liftOffset, -0.33], max: [1.7, liftOffset + 0.1, 0.33], surface: 'metal' },
      { min: [-1.02, 2, -0.5], max: [0.32, 2.1, 0.5], surface: 'metal' },
      ...extraColliders,
    ],
  });
}
function createGenerator(game, options) {
  let builder = new ClutterPropBuilder(game, 'generator', options.seed || 0),
    rng = builder.rng,
    [paintKey, paintTint] = resolvePaintMaterial(options.color, 'yellow'),
    scaleTint = (tintScale = 1) =>
      typeof paintTint == 'number'
        ? paintTint * tintScale
        : paintTint.map((tintComponent) => tintComponent * tintScale),
    framePaint = 'steel_dark',
    halfDepth = 0.46,
    halfWidth = 1.03,
    housingBottomY = 0.3,
    housingTopY = 1.16,
    housingCenterY = (housingBottomY + housingTopY) / 2;
  for (let sideSign of [1, -1]) {
    builder.add(framePaint, chamferedBoxGeometry(2.2, 0.14, 0.1, 0.012), { p: [0, 0.07, sideSign * 0.4] }, 0.6);
    for (let plateX of [-0.45, 0.45])
      builder.add(framePaint, boxGeometry(0.22, 0.075, 0.004), { p: [plateX, 0.075, sideSign * 0.451] }, 0.12);
  }
  for (let skidX of [-0.85, 0, 0.85])
    builder.add(framePaint, boxGeometry(0.1, 0.1, 0.72), { p: [skidX, 0.07, 0] }, 0.55);
  builder.add(framePaint, chamferedBoxGeometry(2.1, 0.17, 0.94, 0.012), { p: [0, 0.215, 0] }, 0.8);
  builder.add(
    paintKey,
    chamferedBoxGeometry(2.06, housingTopY - housingBottomY, halfDepth * 2, 0.025),
    { p: [0, housingCenterY, 0] },
    scaleTint(),
  );
  builder.add(
    paintKey,
    chamferedBoxGeometry(2.13, 0.045, 0.99, 0.014),
    { p: [0, housingTopY + 0.02, 0] },
    scaleTint(0.9),
  );
  for (let roofRibX of [-0.52, 0.52])
    builder.add(paintKey, boxGeometry(0.04, 0.012, 0.95), { p: [roofRibX, housingTopY + 0.046, 0] }, scaleTint(0.85));
  for (let sideSign of [1, -1]) {
    let faceYaw = sideSign > 0 ? 0 : piRadians;
    [-0.66, 0, 0.66].forEach((panelX, panelIndex) => {
      builder.add(
        paintKey,
        chamferedBoxGeometry(0.62, 0.72, 0.012, 0.006),
        { p: [panelX, housingCenterY + 0.01, sideSign * (halfDepth + 0.004)] },
        scaleTint(rng.range(0.9, 1)),
      );
      builder.add(
        framePaint,
        boxGeometry(0.03, 0.11, 0.016),
        { p: [panelX + 0.27, housingCenterY, sideSign * (halfDepth + 0.012)] },
        0.6,
      );
      builder.add(
        'steel_galv',
        boxGeometry(0.012, 0.03, 0.006),
        { p: [panelX + 0.27, housingCenterY + 0.03, sideSign * (halfDepth + 0.022)] },
        0.8,
      );
      for (let latchY of [-0.25, 0.25])
        builder.add(
          'steel_galv',
          cylinderGeometry(0.009, 0.009, 0.06, 5, true),
          { p: [panelX - 0.305, housingCenterY + latchY, sideSign * (halfDepth + 0.012)] },
          0.7,
        );
      if (panelIndex > 0) {
        let slatCount = panelIndex === 2 ? 8 : 5,
          louverWidth = 0.42,
          louverCenterY = panelIndex === 2 ? housingCenterY + 0.14 : housingCenterY - 0.16;
        builder.add(
          framePaint,
          boxGeometry(louverWidth, slatCount * 0.05, 0.004),
          { p: [panelX - 0.03, louverCenterY, sideSign * (halfDepth + 0.0105)] },
          0.12,
        );
        for (let slatIndex = 0; slatIndex < slatCount; slatIndex++)
          builder.add(
            paintKey,
            boxGeometry(louverWidth, 0.04, 0.005),
            {
              p: [
                panelX - 0.03,
                louverCenterY + (slatIndex - (slatCount - 1) / 2) * 0.05,
                sideSign * (halfDepth + 0.018),
              ],
              r: [sideSign * 0.6, 0, 0],
            },
            scaleTint(0.82),
          );
        if (panelIndex === 2) {
          builder.decal(game.mats.decal('rust_run'), 0.3, {
            p: [panelX - 0.03, louverCenterY - 0.36, sideSign * (halfDepth + 0.011)],
            r: [0, faceYaw, 0],
          });
        }
      }
    });
    builder.label(
      options.label || 'GEN-0' + (1 + (builder.seed % 2)),
      { color: 'black', font: 'stencil', distress: 0.35 },
      0.5,
      0.13,
      {
        p: [-0.66 * sideSign, housingCenterY + 0.17, sideSign * (halfDepth + 0.0108)],
        r: [0, faceYaw, 0],
      },
    );
    builder.decal(game.mats.decal('hazard_voltage'), 0.15, {
      p: [-0.66 * sideSign - sideSign * 0.18, housingCenterY - 0.17, sideSign * (halfDepth + 0.0108)],
      r: [0, faceYaw, 0],
    });
  }
  builder.add(framePaint, boxGeometry(0.004, 0.66, 0.74), { p: [halfWidth + 0.001, housingCenterY, 0] }, 0.1);
  for (let finIndex = 0; finIndex < 11; finIndex++)
    builder.add(
      paintKey,
      boxGeometry(0.006, 0.046, 0.74),
      { p: [halfWidth + 0.012, housingCenterY - 0.3 + finIndex * 0.06, 0], r: [0, 0, -0.6] },
      scaleTint(0.8),
    );
  for (let sideSign of [1, -1]) {
    builder.add(
      paintKey,
      boxGeometry(0.03, 0.72, 0.03),
      { p: [halfWidth + 0.012, housingCenterY, sideSign * 0.385] },
      scaleTint(0.9),
    );
    builder.add(
      paintKey,
      boxGeometry(0.03, 0.03, 0.8),
      { p: [halfWidth + 0.012, housingCenterY + sideSign * 0.345, 0] },
      scaleTint(0.9),
    );
  }
  let endPanelX = -halfWidth - 0.004,
    doorCenterZ = 0.14;
  builder.add(framePaint, chamferedBoxGeometry(0.01, 0.44, 0.52, 0.004), { p: [endPanelX, 0.87, doorCenterZ] }, 0.45);
  builder.add(
    paintKey,
    chamferedBoxGeometry(0.075, 0.014, 0.56, 0.004),
    { p: [endPanelX - 0.03, 1.1, doorCenterZ], r: [0, 0, 0.12] },
    scaleTint(0.9),
  );
  for (let sideSign of [1, -1])
    builder.add(
      paintKey,
      boxGeometry(0.06, 0.44, 0.012),
      { p: [endPanelX - 0.025, 0.87, doorCenterZ + sideSign * 0.268] },
      scaleTint(0.9),
    );
  let doorFaceX = endPanelX - 0.0055,
    faceRotation = [0, -halfPiRadians, 0];
  builder.add(
    game.mats.emissive(8840104, 0.32),
    planeGeometry(0.13, 0.07),
    { p: [doorFaceX - 0.001, 0.99, doorCenterZ - 0.12], r: faceRotation },
    1,
    {
      raw: true,
      cast: false,
    },
  );
  builder.add(
    framePaint,
    chamferedBoxGeometry(0.008, 0.09, 0.15, 0.003),
    { p: [doorFaceX + 0.003, 0.99, doorCenterZ - 0.12] },
    0.3,
  );
  builder.add(
    'steel_galv',
    cylinderGeometry(0.02, 0.02, 0.012, 10),
    { p: [doorFaceX - 0.004, 1, doorCenterZ + 0.19], r: [0, 0, halfPiRadians] },
    0.7,
  );
  builder.add(
    game.mats.emissive(4063082, 3.2),
    cylinderGeometry(0.013, 0.013, 0.014, 10),
    { p: [doorFaceX - 0.009, 1, doorCenterZ + 0.19], r: [0, 0, halfPiRadians] },
    1,
    { raw: true },
  );
  builder.add(
    paintKey,
    cylinderGeometry(0.042, 0.042, 0.006, 12),
    { p: [doorFaceX - 0.003, 0.8, doorCenterZ + 0.17], r: [0, 0, halfPiRadians] },
    1,
  );
  builder.add(
    'plastic_red',
    latheGeometryFromProfile(
      [
        [0, 0],
        [0.018, 0],
        [0.018, 0.018],
        [0.03, 0.02],
        [0.03, 0.034],
        [0.02, 0.042],
        [0, 0.044],
      ],
      10,
    ),
    { p: [doorFaceX - 0.004, 0.8, doorCenterZ + 0.17], r: [0, 0, halfPiRadians] },
    0.95,
  );
  for (let outletIndex = 0; outletIndex < 3; outletIndex++) {
    let outletZ = doorCenterZ - 0.2 + outletIndex * 0.105;
    builder.add(
      'aluminium',
      cylinderGeometry(0.04, 0.042, 0.012, 10),
      { p: [doorFaceX - 0.004, 0.86, outletZ], r: [0, 0, halfPiRadians] },
      0.8,
    );
    builder.add(
      'aluminium',
      cylinderGeometry(0.034, 0.034, 0.002, 10),
      { p: [doorFaceX - 0.0105, 0.86, outletZ], r: [0, 0, halfPiRadians] },
      1,
    );
    builder.add(
      framePaint,
      boxGeometry(0.002, 0.028, 0.004),
      { p: [doorFaceX - 0.0125, 0.868, outletZ + 0.005], r: [rng.range(-1, 1), 0, 0] },
      0.3,
    );
  }
  for (let switchIndex = 0; switchIndex < 5; switchIndex++)
    builder.add(
      switchIndex === 0 ? 'plastic_red' : framePaint,
      boxGeometry(0.014, 0.04, 0.022),
      { p: [doorFaceX - 0.006, 0.74, doorCenterZ - 0.2 + switchIndex * 0.03], r: [0, 0, rng() < 0.5 ? 0.25 : -0.25] },
      0.8,
    );
  builder.decal(game.mats.decal('hazard_voltage'), 0.13, { p: [-halfWidth - 0.002, 0.95, -0.28], r: faceRotation });
  builder.label('DANGER', { color: 'red', font: 'stencil', distress: 0.3 }, 0.22, 0.05, {
    p: [-halfWidth - 0.002, 0.82, -0.28],
    r: faceRotation,
  });
  let plugSpecs = [
    ['plastic_red', 0.02],
    ['plastic_blue', 0.2],
    ['plastic_blue', -0.25],
  ];
  for (let [plugMaterial, plugZ] of plugSpecs) {
    builder.add(framePaint, chamferedBoxGeometry(0.02, 0.12, 0.1, 0.006), { p: [-halfWidth - 0.008, 0.5, plugZ] }, 0.4);
    builder.add(
      plugMaterial,
      cylinderBetweenPoints([-halfWidth - 0.01, 0.5, plugZ], [-halfWidth - 0.06, 0.47, plugZ], 0.036, 10, true),
      null,
      0.9,
    );
  }
  builder.add(
    'plastic_blue',
    cylinderBetweenPoints([-halfWidth - 0.06, 0.47, 0.2], [-halfWidth - 0.068, 0.39, 0.2], 0.03, 8, true, 0.02),
    null,
    0.85,
  );
  builder.add(
    'rubber',
    tubeGeometry(
      [
        [-halfWidth - 0.066, 0.4, 0.2],
        [-halfWidth - 0.064, 0.25, 0.21],
        [-halfWidth - 0.05, 0.06, 0.26],
        [-halfWidth + 0.05, 0.016, 0.4],
        [-halfWidth + 0.3, 0.016, 0.478],
        [-0.35, 0.016, 0.486],
      ],
      0.014,
      5,
      false,
      0.5,
    ),
    null,
    1,
  );
  let lidY = housingTopY + 0.0425;
  builder.add(framePaint, chamferedBoxGeometry(0.2, 0.012, 0.14, 0.004), { p: [0, lidY + 0.004, 0] }, 0.6);
  builder.add('steel_galv', worldUvTorusGeometry(0.045, 0.014, 5, 10), { p: [0, lidY + 0.058, 0] }, 0.7);
  let stackBase = [0.72, lidY, 0.24];
  return (
    builder.add(
      'steel_rust',
      cylinderGeometry(0.062, 0.066, 0.025, 12),
      { p: [stackBase[0], lidY + 0.012, stackBase[2]] },
      0.6,
    ),
    builder.add(
      'steel_rust',
      cylinderGeometry(0.04, 0.04, 0.17, 12, true),
      { p: [stackBase[0], lidY + 0.085, stackBase[2]] },
      (posX, posY) => 0.45 + 0.55 * duplicateClamp((lidY + 0.17 - posY) / 0.17, 0, 1),
    ),
    builder.add(
      'steel_rust',
      cylinderGeometry(0.034, 0.034, 0.002, 10),
      { p: [stackBase[0], lidY + 0.15, stackBase[2]] },
      0.08,
    ),
    builder.add(
      'steel_rust',
      cylinderGeometry(0.046, 0.046, 0.005, 12),
      { p: [stackBase[0] - 0.012, lidY + 0.186, stackBase[2]], r: [0, 0, 0.5] },
      0.6,
    ),
    builder.decal(game.mats.decal('scorch'), 0.3, {
      p: [stackBase[0], lidY + 0.001, stackBase[2]],
      r: [-halfPiRadians, 0, 0],
    }),
    builder.add(framePaint, cylinderBetweenPoints([-0.72, 0.25, 0.46], [-0.72, 0.32, 0.5], 0.03, 8, true), null, 0.6),
    builder.add(
      'plastic_red',
      cylinderBetweenPoints([-0.72, 0.32, 0.5], [-0.72, 0.338, 0.51], 0.037, 10, true),
      null,
      0.9,
    ),
    builder.decal(game.mats.decal('hazard_flammable'), 0.11, { p: [-0.52, 0.215, 0.4712] }),
    builder.label('DIESEL', { color: 'white', font: 'stencil', distress: 0.4 }, 0.2, 0.05, {
      p: [-0.34, 0.215, 0.4712],
    }),
    builder.finish({ colliders: [{ min: [-1.1, 0, -0.5], max: [1.1, 1.21, 0.5], surface: 'metal' }] })
  );
}
function createDumpster(game, options) {
  let builder = new ClutterPropBuilder(game, 'dumpster', options.seed || 0),
    rng = builder.rng,
    [paintKey, paintTint] = resolvePaintMaterial(options.color, 'green'),
    scaleTint = (tintScale = 1) =>
      typeof paintTint == 'number'
        ? paintTint * tintScale
        : paintTint.map((tintComponent) => tintComponent * tintScale),
    halfLength = 0.89,
    floorY = 0.2,
    rimY = 1.12,
    floorEdgeZ = 0.3,
    rimEdgeZ = 0.5,
    farFloorZ = -0.44,
    farRimZ = -0.5,
    wallThickness = 0.022,
    shellProfile = [
      [-rimEdgeZ, rimY],
      [-floorEdgeZ, floorY],
      [-farFloorZ, floorY],
      [-farRimZ, rimY],
      [-farRimZ - wallThickness, rimY],
      [-farFloorZ - wallThickness * 0.8, floorY + wallThickness],
      [-floorEdgeZ + wallThickness * 0.8, floorY + wallThickness],
      [-rimEdgeZ + wallThickness, rimY],
    ],
    noiseSeed = builder.seed * 2.3;
  builder.add(
    paintKey,
    extrudePolygonGeometry(shellProfile, halfLength * 2, { soft: 0 }),
    { r: [0, halfPiRadians, 0] },
    (posX, posY, posZ) => {
      // No effect today: an interior mask computed for the dumpster shell tint but never read; the
      // returned tint ignores it (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
      let unusedInteriorCheck =
        Math.abs(posZ) < 0.4 && posY > floorY + 0.01 && posY < rimY - 0.01 && Math.abs(posX) < halfLength - 0.01;
      return scaleTint(0.9 + 0.1 * valueNoise3D(posX * 3 + noiseSeed, posY * 3));
    },
  );
  for (let sideSign of [1, -1]) {
    builder.add(
      paintKey,
      extrudePolygonGeometry(
        [
          [-rimEdgeZ, rimY],
          [-floorEdgeZ, floorY],
          [-farFloorZ, floorY],
          [-farRimZ, rimY],
        ],
        wallThickness,
        { soft: 0 },
      ),
      { p: [sideSign * (halfLength - wallThickness / 2), 0, 0], r: [0, halfPiRadians, 0] },
      scaleTint(0.95),
    );
    builder.add(
      paintKey,
      chamferedBoxGeometry(0.05, 0.045, rimEdgeZ - farRimZ + 0.04, 0.008),
      { p: [sideSign * halfLength, rimY, 0] },
      scaleTint(0.9),
    );
    for (let ribZ of [-0.22, 0.14])
      builder.add(
        paintKey,
        chamferedBoxGeometry(0.03, 0.84, 0.05, 0.006),
        { p: [sideSign * (halfLength + 0.012), 0.66, ribZ] },
        scaleTint(0.9),
      );
    builder.add(
      paintKey,
      chamferedBoxGeometry(0.035, 0.1, 0.84, 0.008),
      { p: [sideSign * (halfLength + 0.014), 0.93, 0] },
      scaleTint(0.85),
    );
    builder.add(
      'steel_worn',
      cylinderBetweenPoints(
        [sideSign * (halfLength + 0.01), 0.93, 0.3],
        [sideSign * (halfLength + 0.065), 0.93, 0.3],
        0.03,
        10,
        true,
      ),
      null,
      0.7,
    );
    builder.add(
      'steel_worn',
      cylinderGeometry(0.042, 0.042, 0.008, 10),
      { p: [sideSign * (halfLength + 0.064), 0.93, 0.3], r: [0, 0, halfPiRadians] },
      0.6,
    );
  }
  builder.add(
    paintKey,
    chamferedBoxGeometry(halfLength * 2 + 0.04, 0.045, 0.05, 0.008),
    { p: [0, rimY, rimEdgeZ] },
    scaleTint(0.9),
  );
  builder.add(
    paintKey,
    chamferedBoxGeometry(halfLength * 2 + 0.04, 0.045, 0.05, 0.008),
    { p: [0, rimY, farRimZ] },
    scaleTint(0.9),
  );
  let nearSlopeAngle = Math.atan2(rimEdgeZ - floorEdgeZ, rimY - floorY),
    // No effect today: the dumpster's far wall slope angle, computed beside nearSlopeAngle but
    // never read (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    unusedFarSlopeAngle = Math.atan2(farRimZ - farFloorZ, rimY - floorY);
  for (let ribX of [-0.6, -0.2, 0.2, 0.6]) {
    builder.add(
      paintKey,
      boxBetweenPoints(
        [ribX, floorY + 0.03, floorEdgeZ + 0.022],
        [ribX, rimY - 0.04, rimEdgeZ + 0.012],
        0.055,
        0.03,
        0.006,
      ),
      null,
      scaleTint(0.9),
    );
    builder.add(
      paintKey,
      boxBetweenPoints(
        [ribX, floorY + 0.03, farFloorZ - 0.016],
        [ribX, rimY - 0.04, farRimZ - 0.012],
        0.055,
        0.03,
        0.006,
      ),
      null,
      scaleTint(0.9),
    );
  }
  builder.add(
    paintKey,
    boxBetweenPoints(
      [-halfLength, floorY + 0.5, floorEdgeZ + 0.022 + (0.5 * (rimEdgeZ - floorEdgeZ)) / (rimY - floorY)],
      [halfLength, floorY + 0.5, floorEdgeZ + 0.022 + (0.5 * (rimEdgeZ - floorEdgeZ)) / (rimY - floorY)],
      0.03,
      0.06,
      0.006,
    ),
    { r: [0, 0, 0] },
    scaleTint(0.88),
  );
  let depthAtHeight = (height) => floorEdgeZ + ((height - floorY) * (rimEdgeZ - floorEdgeZ)) / (rimY - floorY) + 0.003;
  builder.label(
    options.label || 'B4 WASTE ' + (11 + (builder.seed % 2)),
    { color: 'white', font: 'stencil', distress: 0.5 },
    0.36,
    0.09,
    { p: [-0.4, 0.93, depthAtHeight(0.93)], r: [-nearSlopeAngle, 0, 0] },
  );
  builder.decal(game.mats.decal('grime_streak'), 0.36, {
    p: [0.4, 0.82, depthAtHeight(0.82)],
    r: [-nearSlopeAngle, 0, 0],
  });
  builder.decal(game.mats.decal('rust_run'), 0.3, { p: [0, 0.5, depthAtHeight(0.5)], r: [-nearSlopeAngle, 0, 0] });
  builder.decal(game.mats.decal('logo_c'), 0.26, { p: [0.4, 0.42, depthAtHeight(0.42)], r: [-nearSlopeAngle, 0, 0] });
  builder.decal(game.mats.decal('leak_stain'), 0.34, {
    p: [-0.4, 0.45, depthAtHeight(0.45)],
    r: [-nearSlopeAngle, 0, 0],
  });
  let railY = rimY + 0.045,
    hingeZ = farRimZ - 0.02;
  builder.add(
    'steel_galv',
    cylinderBetweenPoints([-halfLength - 0.02, railY, hingeZ], [halfLength + 0.02, railY, hingeZ], 0.013, 6, true),
    null,
    0.7,
  );
  let addLid = (lidX, lidYaw) => {
    builder.push({ p: [lidX, railY, hingeZ], r: [lidYaw, 0, 0] });
    let lidDepth = 1.07,
      lidGeometry = roundedBoxGeometry(0.885, 0.04, lidDepth, 0.016, 3, 3, 4);
    transformVertexPositions(lidGeometry, (vertex) => {
      if (vertex.y > 0) {
        vertex.y += 0.018 * Math.cos((vertex.z / lidDepth) * piRadians) * Math.cos((vertex.x / 0.885) * piRadians);
      }
    });
    lidGeometry.computeVertexNormals();
    let lidTint = rng.range(0.75, 0.95);
    builder.add('plastic_grey', lidGeometry, { p: [0, 0.005, lidDepth / 2] }, lidTint);
    for (let ribX of [-0.26, 0.26])
      builder.add(
        'plastic_grey',
        chamferedBoxGeometry(0.07, 0.016, lidDepth - 0.16, 0.006),
        { p: [ribX, 0.036, lidDepth / 2] },
        lidTint * 0.9,
      );
    builder.add(
      'plastic_grey',
      chamferedBoxGeometry(0.3, 0.035, 0.05, 0.01),
      { p: [0, 0.02, lidDepth + 0.01] },
      lidTint * 0.8,
    );
    for (let padX of [-0.3, 0.3])
      builder.add(
        'plastic_grey',
        chamferedBoxGeometry(0.08, 0.03, 0.09, 0.008),
        { p: [padX, 0.005, 0.03] },
        lidTint * 0.8,
      );
    builder.pop();
  };
  addLid(-0.45, 0);
  addLid(0.45, halfPiRadians + 0.07 + rng.range(0, 0.05));
  for (let [trashX, trashY, trashZ, trashScale] of [
    [0.45, 0.93, 0.05, 1],
    [0.66, 0.9, -0.24, 0.8],
    [0.22, 0.86, -0.2, 0.85],
  ]) {
    let trashGeometry = roundedBoxGeometry(
        0.46 * trashScale,
        0.4 * trashScale,
        0.42 * trashScale,
        0.17 * trashScale,
        3,
        3,
        3,
      ),
      noiseSeed = rng() * 20;
    transformVertexPositions(trashGeometry, (vertex) => {
      let noiseValue = valueNoise3D(vertex.x * 9 + noiseSeed, vertex.y * 9, vertex.z * 9) - 0.5;
      vertex.x += noiseValue * 0.06;
      vertex.z += noiseValue * 0.06;
      vertex.y += noiseValue * 0.04;
    });
    builder.add(
      'polymer_black',
      computeSmoothVertexNormals(trashGeometry),
      { p: [trashX, trashY, trashZ], r: [rng() * 0.5, rng() * 6, 0] },
      0.8,
    );
  }
  builder.add(
    'cardboard',
    doubleSidedRibbonGeometry(
      [
        [0.2, 0.9, 0.2],
        [0.24, 1.14, 0.26],
        [0.3, 1.2, 0.33],
      ],
      [0.16, 0, -0.05],
    ),
    null,
    0.7,
  );
  for (let casterX of [-0.7, 0.7])
    for (let casterZ of [-0.3, 0.17]) {
      builder.push({ p: [casterX, 0, casterZ], r: [0, rng() * 6, 0] });
      builder.add('steel_galv', chamferedBoxGeometry(0.13, 0.012, 0.11, 0.003), { p: [0, 0.194, 0] }, 0.7);
      for (let bracketSide of [1, -1])
        builder.add(
          'steel_galv',
          boxBetweenPoints([0, 0.19, bracketSide * 0.034], [0.035, 0.08, bracketSide * 0.034], 0.05, 0.006, 0, true),
          null,
          0.65,
        );
      builder.add(
        'rubber',
        cylinderGeometry(0.08, 0.08, 0.045, 14),
        { p: [0.035, 0.08, 0], r: [halfPiRadians, 0, 0] },
        0.9,
      );
      builder.add(
        'steel_galv',
        cylinderGeometry(0.035, 0.035, 0.05, 8),
        { p: [0.035, 0.08, 0], r: [halfPiRadians, 0, 0] },
        0.6,
      );
      builder.pop();
    }
  return builder.finish({ colliders: [{ min: [-0.95, 0.05, -0.56], max: [0.95, 1.2, 0.55], surface: 'metal' }] });
}
function createToolboxCart(game, options) {
  let builder = new ClutterPropBuilder(game, 'toolbox_cart', options.seed || 0),
    rng = builder.rng,
    [paintKey, paintTint] = resolvePaintMaterial(options.color, 'red'),
    scaleTint = (tintScale = 1) =>
      typeof paintTint == 'number'
        ? paintTint * tintScale
        : paintTint.map((tintComponent) => tintComponent * tintScale),
    bodyCenterX = 0.04,
    bodyLength = 0.74,
    bodyBottomY = 0.125,
    bodyTopY = 0.785,
    halfDepth = 0.23;
  builder.add(
    paintKey,
    chamferedBoxGeometry(bodyLength, bodyTopY - bodyBottomY, halfDepth * 2, 0.012),
    { p: [bodyCenterX, (bodyBottomY + bodyTopY) / 2, 0] },
    scaleTint(),
  );
  builder.add(
    'steel_dark',
    chamferedBoxGeometry(bodyLength + 0.01, 0.02, halfDepth * 2 + 0.01, 0.006),
    { p: [bodyCenterX, bodyBottomY + 0.004, 0] },
    0.5,
  );
  let drawerHeights = [0.075, 0.075, 0.1, 0.13, 0.19],
    openDrawerIndex = 1 + (builder.seed % 3),
    drawerCursorY = bodyTopY - 0.03;
  drawerHeights.forEach((drawerHeight, drawerIndex) => {
    let drawerPullOut = drawerIndex === openDrawerIndex ? 0.05 : rng() < 0.3 ? 0.004 : 0,
      drawerCenterY = drawerCursorY - drawerHeight / 2;
    if (
      (builder.add(
        paintKey,
        chamferedBoxGeometry(bodyLength - 0.05, drawerHeight - 0.01, 0.014, 0.004),
        { p: [bodyCenterX, drawerCenterY, halfDepth + 0.005 + drawerPullOut] },
        scaleTint(rng.range(0.9, 1)),
      ),
      builder.add(
        'aluminium',
        chamferedBoxGeometry(bodyLength - 0.09, 0.016, 0.016, 0.004),
        { p: [bodyCenterX, drawerCenterY + drawerHeight / 2 - 0.02, halfDepth + 0.019 + drawerPullOut] },
        0.85,
      ),
      drawerPullOut > 0.01)
    ) {
      builder.add(
        'steel_dark',
        boxGeometry(bodyLength - 0.07, drawerHeight - 0.02, drawerPullOut),
        { p: [bodyCenterX, drawerCenterY, halfDepth + drawerPullOut / 2] },
        0.4,
      );
      builder.add(
        'polymer_black',
        boxGeometry(bodyLength - 0.08, 0.004, drawerPullOut),
        { p: [bodyCenterX, drawerCenterY + drawerHeight / 2 - 0.012, halfDepth + drawerPullOut / 2] },
        0.3,
      );
      for (let studIndex = 0; studIndex < 4; studIndex++)
        builder.add(
          'steel_bare',
          cylinderBetweenPoints(
            [bodyCenterX - 0.25 + studIndex * 0.15, drawerCenterY + drawerHeight / 2 - 0.016, halfDepth + 0.008],
            [
              bodyCenterX - 0.23 + studIndex * 0.15,
              drawerCenterY + drawerHeight / 2 - 0.014,
              halfDepth + drawerPullOut - 0.012,
            ],
            0.007,
            5,
            true,
          ),
          null,
          0.8,
        );
    }
    drawerCursorY -= drawerHeight;
  });
  builder.add(
    'steel_bare',
    cylinderGeometry(0.011, 0.011, 0.008, 8),
    { p: [bodyCenterX + bodyLength / 2 - 0.06, bodyTopY - 0.016, halfDepth + 0.004], r: [halfPiRadians, 0, 0] },
    0.8,
  );
  builder.add(
    'rubber',
    boxGeometry(bodyLength - 0.04, 0.006, halfDepth * 2 - 0.04),
    { p: [bodyCenterX, bodyTopY + 0.003, 0] },
    0.9,
  );
  builder.add(
    paintKey,
    chamferedBoxGeometry(bodyLength, 0.03, 0.014, 0.004),
    { p: [bodyCenterX, bodyTopY + 0.013, -halfDepth + 0.007] },
    scaleTint(0.95),
  );
  for (let endSign of [1, -1])
    builder.add(
      paintKey,
      chamferedBoxGeometry(0.014, 0.03, halfDepth * 2, 0.004),
      { p: [bodyCenterX + endSign * (bodyLength / 2 - 0.007), bodyTopY + 0.013, 0] },
      scaleTint(0.95),
    );
  builder.add(
    'aluminium',
    tubeGeometry(
      [
        [bodyCenterX - bodyLength / 2, 0.56, -0.17],
        [-0.41, 0.6, -0.17],
        [-0.435, 0.73, -0.17],
        [-0.435, 0.73, 0.17],
        [-0.41, 0.6, 0.17],
        [bodyCenterX - bodyLength / 2, 0.56, 0.17],
      ],
      0.012,
      6,
      false,
      0.2,
    ),
    null,
    0.85,
  );
  for (let xSign of [1, -1])
    for (let zSign of [1, -1]) {
      builder.push({
        p: [bodyCenterX + xSign * (bodyLength / 2 - 0.07), 0, zSign * (halfDepth - 0.06)],
        r: [0, xSign > 0 ? rng() * 6 : 0, 0],
      });
      builder.add('steel_galv', chamferedBoxGeometry(0.08, 0.008, 0.07, 0.002), { p: [0, 0.119, 0] }, 0.7);
      for (let sideSign of [1, -1])
        builder.add(
          'steel_galv',
          boxBetweenPoints([0, 0.117, sideSign * 0.022], [0.02, 0.05, sideSign * 0.022], 0.035, 0.004, 0, true),
          null,
          0.65,
        );
      builder.add(
        'rubber',
        cylinderGeometry(0.05, 0.05, 0.03, 12),
        { p: [0.02, 0.05, 0], r: [halfPiRadians, 0, 0] },
        0.9,
      );
      builder.add(
        'steel_galv',
        cylinderGeometry(0.02, 0.02, 0.034, 6),
        { p: [0.02, 0.05, 0], r: [halfPiRadians, 0, 0] },
        0.6,
      );
      builder.pop();
    }
  builder.label(
    options.label || 'MAINT ' + (1 + (builder.seed % 2)),
    { color: 'white', font: 'stencil', distress: 0.4 },
    0.3,
    0.07,
    {
      p: [bodyCenterX + bodyLength / 2 + 0.002, 0.6, 0],
      r: [0, halfPiRadians, 0],
    },
  );
  builder.decal(game.mats.decal('logo_d'), 0.2, {
    p: [bodyCenterX + bodyLength / 2 + 0.002, 0.42, 0],
    r: [0, halfPiRadians, 0],
  });
  builder.decal(game.mats.decal('grime_streak'), 0.3, {
    p: [bodyCenterX, 0.45, -halfDepth - 0.002],
    r: [0, piRadians, 0],
  });
  let cartTopY = bodyTopY + 0.006;
  builder.push({ p: [bodyCenterX - 0.18, cartTopY, 0.08], r: [0, 0.5, 0] });
  builder.add('steel_bare', chamferedBoxGeometry(0.2, 0.006, 0.02, 0.002), { p: [0, 0.004, 0] }, 0.9);
  builder.add(
    'steel_bare',
    worldUvTorusGeometry(0.016, 0.006, 4, 10),
    { p: [0.11, 0.005, 0], r: [halfPiRadians, 0, 0] },
    0.9,
  );
  builder.add(
    'steel_bare',
    worldUvTorusGeometry(0.017, 0.006, 4, 7, piRadians * 1.4),
    { p: [-0.112, 0.005, 0], r: [halfPiRadians, 0, 2.2] },
    0.9,
  );
  builder.pop();
  builder.push({ p: [bodyCenterX + 0.02, cartTopY, -0.1], r: [0, -0.3, 0] });
  builder.add(
    'wood_pallet',
    cylinderBetweenPoints([-0.14, 0.014, 0], [0.12, 0.016, 0], 0.012, 6, true, 0.01),
    null,
    0.9,
  );
  builder.add('steel_dark', chamferedBoxGeometry(0.032, 0.03, 0.1, 0.006), { p: [0.125, 0.017, 0.005] }, 0.8);
  builder.pop();
  builder.push({ p: [bodyCenterX + 0.2, cartTopY, 0.1], r: [0, 0.12, 0] });
  builder.add('polymer_black', chamferedBoxGeometry(0.22, 0.014, 0.05, 0.004), { p: [0, 0.007, 0] }, 0.6);
  for (let socketIndex = 0; socketIndex < 6; socketIndex++)
    builder.add(
      'steel_bare',
      cylinderGeometry(0.008 + socketIndex * 0.0014, 0.008 + socketIndex * 0.0014, 0.03, 8),
      { p: [-0.085 + socketIndex * 0.034, 0.029, 0] },
      0.9,
    );
  builder.pop();
  builder.add(
    'plastic_blue',
    cylinderGeometry(0.032, 0.032, 0.13, 12),
    { p: [bodyCenterX + 0.28, cartTopY + 0.065, -0.12] },
    0.9,
  );
  builder.add(
    'steel_bare',
    latheGeometryFromProfile(
      [
        [0.032, 0],
        [0.028, 0.012],
        [0.014, 0.018],
        [0.014, 0.018],
        [0.014, 0.03],
        [0, 0.03],
      ],
      10,
    ),
    { p: [bodyCenterX + 0.28, cartTopY + 0.13, -0.12] },
    0.9,
  );
  builder.add(
    'plastic_red',
    cylinderGeometry(0.012, 0.012, 0.014, 8),
    { p: [bodyCenterX + 0.28, cartTopY + 0.165, -0.12] },
    0.95,
  );
  builder.add(
    'paint_yellow',
    cylinderBetweenPoints(
      [bodyCenterX - 0.3, cartTopY + 0.012, -0.13],
      [bodyCenterX - 0.2, cartTopY + 0.012, -0.16],
      0.014,
      7,
      true,
    ),
    null,
    0.9,
  );
  builder.add(
    'steel_bare',
    cylinderBetweenPoints(
      [bodyCenterX - 0.2, cartTopY + 0.012, -0.16],
      [bodyCenterX - 0.08, cartTopY + 0.01, -0.196],
      0.004,
      5,
      true,
    ),
    null,
    0.9,
  );
  let gloveGeometry = roundedBoxGeometry(0.2, 0.02, 0.15, 0.009, 4, 3, 4),
    noiseSeed = rng() * 9;
  return (
    transformVertexPositions(gloveGeometry, (vertex) => {
      vertex.y += 0.012 * valueNoise3D(vertex.x * 30 + noiseSeed, vertex.z * 30) * (vertex.y > 0 ? 1 : 0);
      vertex.x += 0.012 * (valueNoise3D(vertex.z * 20, noiseSeed) - 0.5);
    }),
    builder.add(
      builder.mat('glove_fabric', { color: 8203044 }),
      computeSmoothVertexNormals(gloveGeometry),
      { p: [bodyCenterX - 0.26, cartTopY + 0.01, 0.12], r: [0, 0.8, 0] },
      0.9,
    ),
    builder.finish()
  );
}
function registerMachineryProps(registerProp) {
  registerProp('forklift', (game, options = {}) => createForklift(game, options));
  registerProp('generator', (game, options = {}) => createGenerator(game, options));
  registerProp('dumpster', (game, options = {}) => createDumpster(game, options));
  registerProp('toolbox_cart', (game, options = {}) => createToolboxCart(game, options));
}
registerYardClutterProps(registerProp);
registerLooseCargoProps(registerProp);
registerMachineryProps(registerProp);

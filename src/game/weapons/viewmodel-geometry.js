// weapon module: rifle viewmodel geometry helpers
import * as THREE from 'three';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import { beveledBoxGeometry, mergeGeometriesList, tubeGeometry } from '../core/game-core.js';
import { createWeaponViewmodel, showcaseWeapon } from './weapon-viewmodel.js';

export var weaponExports = {};
defineExportGetters(weaponExports, { create: () => createWeaponViewmodel, showcase: () => showcaseWeapon });
var weaponSpecHash = (hashX, hashY, hashZ) => {
    let hashValue = Math.sin(hashX * 12.9898 + hashY * 78.233 + hashZ * 37.719) * 43758.5453;
    return hashValue - Math.floor(hashValue);
  },
  isInteriorSurface = (normalX, normalY, normalZ) =>
    Math.max(Math.abs(normalX), Math.abs(normalY), Math.abs(normalZ)) < 0.95,
  isSideCapSurface = (normalX, normalY, normalZ) => {
    let absNormalZ = Math.abs(normalZ);
    return absNormalZ > 0.15 && absNormalZ < 0.95;
  };
function applyVertexColorJitter(geometry, baseColor, jitterStrength = 0, surfaceTest = null) {
  let positions = geometry.attributes.position,
    normals = geometry.attributes.normal,
    vertexCount = positions.count,
    jitteredColors = new Float32Array(vertexCount * 3);
  for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
    let positionX = positions.getX(vertexIndex),
      positionY = positions.getY(vertexIndex),
      positionZ = positions.getZ(vertexIndex),
      vertexShade =
        0.9 + 0.2 * weaponSpecHash(Math.round(positionX * 70), Math.round(positionY * 70), Math.round(positionZ * 70));
    if (
      jitterStrength > 0 &&
      surfaceTest &&
      surfaceTest(normals.getX(vertexIndex), normals.getY(vertexIndex), normals.getZ(vertexIndex))
    ) {
      let wearHash = weaponSpecHash(
        Math.round(positionX * 300),
        Math.round(positionY * 300),
        Math.round(positionZ * 300),
      );
      {
        let wearBlend = Math.max(0, wearHash - 0.84) / 0.16;
        vertexShade *= 1 + jitterStrength * 1.6 * wearBlend * wearBlend;
      }
    }
    jitteredColors[vertexIndex * 3] = baseColor[0] * vertexShade;
    jitteredColors[vertexIndex * 3 + 1] = baseColor[1] * vertexShade;
    jitteredColors[vertexIndex * 3 + 2] = baseColor[2] * vertexShade;
  }
  return (geometry.setAttribute('color', new THREE.BufferAttribute(jitteredColors, 3)), geometry);
}
var scratchEulerForWeaponBox = new THREE.Euler(),
  scratchRotationMatrix = new THREE.Matrix4();
function weaponBeveledBoxGeometry(
  width,
  height,
  depth,
  bevelSize,
  offsetX,
  offsetY,
  offsetZ,
  baseColor,
  jitterStrength = 0,
  rotationEuler = null,
) {
  let boxGeometry = beveledBoxGeometry(width, height, depth, bevelSize);
  return (
    applyVertexColorJitter(boxGeometry, baseColor, jitterStrength, isInteriorSurface),
    rotationEuler &&
      (scratchEulerForWeaponBox.set(rotationEuler[0], rotationEuler[1], rotationEuler[2]),
      boxGeometry.applyMatrix4(scratchRotationMatrix.makeRotationFromEuler(scratchEulerForWeaponBox))),
    boxGeometry.translate(offsetX, offsetY, -offsetZ),
    boxGeometry
  );
}
function shapeFromOutlineWithHoles(outline, holes) {
  let shape = new THREE.Shape();
  if (
    (outline.forEach((point, pointIndex) =>
      pointIndex ? shape.lineTo(point[0], point[1]) : shape.moveTo(point[0], point[1]),
    ),
    shape.closePath(),
    holes)
  )
    for (let holeOutline of holes)
      shape.holes.push(new THREE.Path(holeOutline.map((point) => new THREE.Vector2(point[0], point[1]))));
  return shape;
}
function weaponExtrudedShape(outline, depth, bevelSize, holes) {
  return new THREE.ExtrudeGeometry(shapeFromOutlineWithHoles(outline, holes), {
    depth: Math.max(1e-4, depth - 2 * bevelSize),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize: bevelSize,
    bevelOffset: -bevelSize,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 6,
  });
}
function flattenWeaponExtrudeNormals(geometry) {
  geometry.computeBoundingBox();
  let minDepth = geometry.boundingBox.min.z,
    maxDepth = geometry.boundingBox.max.z,
    positions = geometry.attributes.position,
    normals = geometry.attributes.normal;
  for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
    let normalZ = normals.getZ(vertexIndex),
      absNormalZ = Math.abs(normalZ);
    if (absNormalZ < 0.15 || absNormalZ > 0.95) continue;
    let positionZ = positions.getZ(vertexIndex);
    if (Math.abs(positionZ - minDepth) < 1e-6 || Math.abs(positionZ - maxDepth) < 1e-6)
      normals.setXYZ(vertexIndex, 0, 0, Math.sign(normalZ));
    else {
      let sideLength = Math.hypot(normals.getX(vertexIndex), normals.getY(vertexIndex)) || 1;
      normals.setXYZ(vertexIndex, normals.getX(vertexIndex) / sideLength, normals.getY(vertexIndex) / sideLength, 0);
    }
  }
  return geometry;
}
function extrudeOutlineAlongX(outline, startDepth, endDepth, bevelSize, baseColor, jitterStrength = 0, holes = null) {
  let extrusion = weaponExtrudedShape(outline, endDepth - startDepth, bevelSize, holes);
  return (
    applyVertexColorJitter(extrusion, baseColor, jitterStrength, isSideCapSurface),
    flattenWeaponExtrudeNormals(extrusion),
    extrusion.translate(0, 0, startDepth + bevelSize),
    extrusion.rotateY(Math.PI / 2),
    extrusion
  );
}
function extrudeOutlineAlongZ(outline, startDepth, endDepth, bevelSize, baseColor, jitterStrength = 0, holes = null) {
  let extrusion = weaponExtrudedShape(outline, endDepth - startDepth, bevelSize, holes);
  return (
    applyVertexColorJitter(extrusion, baseColor, jitterStrength, isSideCapSurface),
    flattenWeaponExtrudeNormals(extrusion),
    extrusion.translate(0, 0, -endDepth + bevelSize),
    extrusion
  );
}
function outlineTubeGeometry(
  profile,
  radialSegments,
  baseColor,
  jitterStrength = 0,
  centerX = 0,
  centerY = 0,
  colorAt = null,
) {
  let positions = [],
    normals = [],
    colors = [],
    indices = [],
    verticesWritten = 0;
  for (let segmentIndex = 0; segmentIndex < profile.length - 1; segmentIndex++) {
    let [fromRadius, fromAxial] = profile[segmentIndex],
      [toRadius, toAxial] = profile[segmentIndex + 1],
      radiusDelta = toRadius - fromRadius,
      axialDelta = toAxial - fromAxial,
      segmentLength = Math.hypot(radiusDelta, axialDelta);
    if (segmentLength < 1e-7) continue;
    let normalRadius = axialDelta / segmentLength,
      normalAxial = -radiusDelta / segmentLength,
      isCorner = Math.abs(normalRadius) > 0.25 && Math.abs(normalAxial) > 0.25;
    for (let radialIndex = 0; radialIndex <= radialSegments; radialIndex++) {
      let ringAngle = (radialIndex / radialSegments) * Math.PI * 2,
        cosAngle = Math.cos(ringAngle),
        sinAngle = Math.sin(ringAngle);
      for (let endIndex = 0; endIndex < 2; endIndex++) {
        let profileRadius = endIndex ? toRadius : fromRadius,
          profileAxial = endIndex ? toAxial : fromAxial,
          positionX = centerX + profileRadius * cosAngle,
          positionY = centerY + profileRadius * sinAngle,
          positionZ = -profileAxial;
        positions.push(positionX, positionY, positionZ);
        normals.push(normalRadius * cosAngle, normalRadius * sinAngle, -normalAxial);
        let vertexShade =
          0.9 + 0.2 * weaponSpecHash(Math.round(profileAxial * 150), Math.round(ringAngle * 3), segmentIndex);
        if (isCorner && jitterStrength > 0) {
          let wearHash = weaponSpecHash(radialIndex * 7.1, segmentIndex * 3.3, profileAxial * 100);
          {
            let wearBlend = Math.max(0, wearHash - 0.84) / 0.16;
            vertexShade *= 1 + jitterStrength * 1.6 * wearBlend * wearBlend;
          }
        }
        let vertexColor = colorAt ? colorAt(profileRadius, profileAxial, baseColor) : baseColor;
        colors.push(vertexColor[0] * vertexShade, vertexColor[1] * vertexShade, vertexColor[2] * vertexShade);
      }
    }
    for (let quadIndex = 0; quadIndex < radialSegments; quadIndex++) {
      let vertexZero = verticesWritten + quadIndex * 2,
        vertexTwo = vertexZero + 2,
        vertexOne = vertexZero + 1,
        vertexThree = vertexZero + 3;
      indices.push(vertexZero, vertexOne, vertexTwo, vertexTwo, vertexOne, vertexThree);
    }
    verticesWritten += (radialSegments + 1) * 2;
  }
  let geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)),
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)),
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2)),
    geometry.setIndex(indices),
    geometry
  );
}
function chamferedPrismGeometry(
  width,
  height,
  offsetX,
  offsetY,
  offsetZ,
  baseColor,
  radialSegments = 12,
  jitterStrength = 0,
) {
  let chamferSize = Math.min(width * 0.25, height * 0.25),
    halfHeight = height / 2,
    prism = outlineTubeGeometry(
      [
        [0, -halfHeight],
        [width - chamferSize, -halfHeight],
        [width, -halfHeight + chamferSize],
        [width, halfHeight - chamferSize],
        [width - chamferSize, halfHeight],
        [0, halfHeight],
      ],
      radialSegments,
      baseColor,
      jitterStrength,
    );
  return (prism.rotateY(Math.PI / 2), prism.translate(offsetX, offsetY, -offsetZ), prism);
}
function stadiumHoleOutline(centerX, centerY, length, width, arcSegments = 4) {
  let points = [],
    radius = width / 2,
    straightHalfLength = length / 2 - radius;
  for (let arcIndex = 0; arcIndex <= arcSegments; arcIndex++) {
    let arcAngle = -Math.PI / 2 + (arcIndex / arcSegments) * Math.PI;
    points.push([centerX + straightHalfLength + Math.cos(arcAngle) * radius, centerY + Math.sin(arcAngle) * radius]);
  }
  for (let arcIndex = 0; arcIndex <= arcSegments; arcIndex++) {
    let arcAngle = Math.PI / 2 + (arcIndex / arcSegments) * Math.PI;
    points.push([centerX - straightHalfLength + Math.cos(arcAngle) * radius, centerY + Math.sin(arcAngle) * radius]);
  }
  return points;
}
export var roundedRectHoleOutline = (leftEdge, bottomEdge, rightEdge, topEdge, cornerRadius) => [
    [leftEdge + cornerRadius, bottomEdge],
    [rightEdge - cornerRadius, bottomEdge],
    [rightEdge, bottomEdge + cornerRadius],
    [rightEdge, topEdge - cornerRadius],
    [rightEdge - cornerRadius, topEdge],
    [leftEdge + cornerRadius, topEdge],
    [leftEdge, topEdge - cornerRadius],
    [leftEdge, bottomEdge + cornerRadius],
  ],
  weaponSpec = {
    name: 'PAC-9 Longshore',
    muzzle: [0, 0, -0.531],
    eject: [0.023, 0.004, -0.028],
    sightY: 0.069,
    lensF: 0.0285,
    window: [
      [-0.016, 0.057],
      [0.016, 0.057],
      [0.016, 0.0772],
      [0.0122, 0.081],
      [-0.0122, 0.081],
      [-0.016, 0.0772],
    ],
    magPos: [0, -0.02, -0.0665],
    boltTravel: 0.062,
    railTop: 0.0435,
    grip: [0, -0.1, 0.073],
    handguard: [0, 0, -0.255],
    handguardR: 0.021,
    handlePos: [-0.026, 0.007, -0.078],
    squeeze: 0.86,
  };
export function rifleViewmodelGeometry() {
  let anodizedColor = [1, 1, 1],
    gunmetalColor = [1, 1, 1],
    brightAccentColor = [5.5, 5.5, 5.7],
    darkAccentColor = [0.4, 0.4, 0.42],
    polymerColor = [1, 1, 1],
    plainColor = [0.022, 0.022, 0.023],
    anodizedGeometries = [],
    gunmetalGeometries = [],
    polymerGeometries = [],
    boltGeometries = [],
    magazineGeometries = [],
    cartridgeGeometries = [],
    plainGeometries = [],
    anodizedJitter = 9,
    gunmetalJitter = 5,
    polymerJitter = 0.6,
    receiverOutline = [
      [-0.1, -0.02],
      [0.1, -0.02],
      [0.1, 0.027],
      [0.093, 0.034],
      [-0.088, 0.034],
      [-0.1, 0.024],
    ];
  anodizedGeometries.push(
    extrudeOutlineAlongX(receiverOutline, 0, 0.0205, 0.0014, anodizedColor, anodizedJitter, [
      roundedRectHoleOutline(-0.012, -0.01, 0.06, 0.012, 0.003),
    ]),
  );
  anodizedGeometries.push(
    extrudeOutlineAlongX(receiverOutline, -0.0205, 0, 0.0014, anodizedColor, anodizedJitter, [
      stadiumHoleOutline(0.032, 0.007, 0.112, 0.0075, 4),
    ]),
  );
  gunmetalGeometries.push(weaponBeveledBoxGeometry(0.004, 0.036, 0.19, 5e-4, -0.0135, 0.006, 0, darkAccentColor));
  gunmetalGeometries.push(weaponBeveledBoxGeometry(0.004, 0.012, 0.19, 5e-4, 0.0145, 0.022, 0, darkAccentColor));
  gunmetalGeometries.push(weaponBeveledBoxGeometry(0.004, 0.008, 0.19, 5e-4, 0.0145, -0.014, 0, darkAccentColor));
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0, 0.058],
        [0.0128, 0.058],
        [0.0128, 0.099],
        [0, 0.099],
      ],
      16,
      [0.8, 0.8, 0.82],
    ),
  );
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(
      0.009,
      0.02,
      0.018,
      0.003,
      0.0225,
      0.004,
      -0.026,
      anodizedColor,
      anodizedJitter,
      [0, -0.35, 0],
    ),
  );
  anodizedGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.086],
        [0.0062, -0.086],
        [0.0072, -0.084],
        [0.0072, -0.06],
        [0.0045, -0.057],
        [0, -0.057],
      ],
      12,
      anodizedColor,
      anodizedJitter,
      0.0215,
      0.012,
    ),
  );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.094],
        [0.0048, -0.094],
        [0.0055, -0.092],
        [0.0055, -0.086],
        [0, -0.086],
      ],
      12,
      brightAccentColor,
      0,
      0.0215,
      0.012,
    ),
  );
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(0.004, 0.012, 0.05, 0.0015, -0.0212, -0.006, -0.055, anodizedColor, anodizedJitter),
  );
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(0.004, 0.006, 0.15, 0.0015, -0.0212, 0.0215, 0.012, anodizedColor, anodizedJitter),
  );
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(0.003, 0.01, 0.03, 0.001, 0.0212, 0.022, 0.075, anodizedColor, anodizedJitter),
  );
  anodizedGeometries.push(
    extrudeOutlineAlongZ(
      [
        [-0.0078, 0.0335],
        [0.0078, 0.0335],
        [0.0106, 0.0402],
        [-0.0106, 0.0402],
      ],
      -0.096,
      0.397,
      5e-4,
      anodizedColor,
      0,
    ),
  );
  let railProfile = [
    [-0.0102, 0.0398],
    [0.0102, 0.0398],
    [0.0106, 0.0408],
    [0.0084, 0.0435],
    [-0.0084, 0.0435],
    [-0.0106, 0.0408],
  ];
  for (let toothIndex = 0; toothIndex < 49; toothIndex++) {
    let toothPosition = -0.094 + toothIndex * 0.01;
    anodizedGeometries.push(
      extrudeOutlineAlongZ(railProfile, toothPosition, toothPosition + 0.0048, 8e-4, anodizedColor, anodizedJitter),
    );
  }
  let lowerReceiverOutline = [
    [-0.1, -0.021],
    [0.099, -0.021],
    [0.101, -0.03],
    [0.098, -0.088],
    [0.036, -0.082],
    [0.031, -0.058],
    [-0.03, -0.058],
    [-0.04, -0.066],
    [-0.078, -0.055],
    [-0.1, -0.044],
  ];
  polymerGeometries.push(
    extrudeOutlineAlongX(lowerReceiverOutline, -0.019, 0.019, 0.0014, polymerColor, polymerJitter),
  );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(
      0.043,
      0.01,
      0.066,
      0.002,
      0,
      -0.0835,
      0.0668,
      polymerColor,
      polymerJitter,
      [-0.095, 0, 0],
    ),
  );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.0405, 0.052, 0.005, 8e-4, 0, -0.052, 0.0975, polymerColor, polymerJitter),
  );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.0405, 0.04, 0.005, 8e-4, 0, -0.048, 0.0345, polymerColor, polymerJitter),
  );
  gunmetalGeometries.push(chamferedPrismGeometry(0.0038, 0.0396, 0, -0.031, -0.086, brightAccentColor, 12));
  gunmetalGeometries.push(chamferedPrismGeometry(0.0038, 0.0396, 0, -0.029, 0.087, brightAccentColor, 12));
  gunmetalGeometries.push(chamferedPrismGeometry(0.0022, 0.0392, 0, -0.04, -0.012, brightAccentColor, 8));
  gunmetalGeometries.push(chamferedPrismGeometry(0.0022, 0.0392, 0, -0.032, -0.032, brightAccentColor, 8));
  for (let sideSign of [-1, 1]) {
    gunmetalGeometries.push(
      chamferedPrismGeometry(0.0068, 0.004, sideSign * 0.0205, -0.036, -0.048, gunmetalColor, 14, gunmetalJitter),
    );
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.004,
        0.006,
        0.024,
        0.0015,
        sideSign * 0.0228,
        -0.036,
        -0.036,
        gunmetalColor,
        gunmetalJitter,
        [0.5, 0, 0],
      ),
    );
  }
  gunmetalGeometries.push(
    weaponBeveledBoxGeometry(0.0045, 0.024, 0.013, 0.0015, -0.0212, -0.03, 0.022, gunmetalColor, gunmetalJitter),
  );
  for (let slotIndex = 0; slotIndex < 4; slotIndex++)
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.0012,
        0.002,
        0.012,
        5e-4,
        -0.0238,
        -0.021 - slotIndex * 0.0045,
        0.022,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
  gunmetalGeometries.push(
    chamferedPrismGeometry(0.0058, 0.005, 0.0205, -0.042, 0.016, gunmetalColor, 12, gunmetalJitter),
  );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.004, 0.004, 0.026, 8e-4, 0.0205, -0.051, 0.016, polymerColor, polymerJitter),
  );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.004, 0.02, 0.004, 8e-4, 0.0205, -0.043, 0.027, polymerColor, polymerJitter),
  );
  polymerGeometries.push(
    extrudeOutlineAlongX(
      [
        [0.033, -0.056],
        [0.033, -0.093],
        [0.024, -0.1005],
        [-0.031, -0.1005],
        [-0.041, -0.09],
        [-0.041, -0.06],
      ],
      -0.0085,
      0.0085,
      8e-4,
      polymerColor,
      polymerJitter,
      [
        [
          [0.028, -0.059],
          [0.028, -0.091],
          [0.022, -0.096],
          [-0.029, -0.096],
          [-0.036, -0.088],
          [-0.036, -0.061],
        ],
      ],
    ),
  );
  gunmetalGeometries.push(
    extrudeOutlineAlongX(
      [
        [-0.006, -0.057],
        [0.004, -0.057],
        [0.003, -0.069],
        [0.0065, -0.079],
        [0.01, -0.086],
        [0.0065, -0.088],
        [0.001, -0.081],
        [-0.004, -0.07],
      ],
      -0.0032,
      0.0032,
      8e-4,
      brightAccentColor,
      0,
    ),
  );
  polymerGeometries.push(
    extrudeOutlineAlongX(
      [
        [-0.038, -0.05],
        [-0.045, -0.074],
        [-0.049, -0.086],
        [-0.049, -0.1],
        [-0.054, -0.112],
        [-0.057, -0.13],
        [-0.064, -0.158],
        [-0.11, -0.152],
        [-0.102, -0.112],
        [-0.096, -0.082],
        [-0.095, -0.064],
        [-0.103, -0.046],
        [-0.08, -0.044],
      ],
      -0.0165,
      0.0165,
      0.005,
      polymerColor,
      polymerJitter,
    ),
  );
  for (let checkeringIndex = 0; checkeringIndex < 9; checkeringIndex++) {
    let checkeringPosition = -0.078 - checkeringIndex * 0.0082,
      checkeringOffset = -0.073 + (checkeringPosition + 0.078) * 0.26;
    polymerGeometries.push(
      weaponBeveledBoxGeometry(
        0.0345,
        0.0028,
        0.03,
        0.001,
        0,
        checkeringPosition,
        checkeringOffset,
        polymerColor,
        polymerJitter,
        [-0.25, 0, 0],
      ),
    );
  }
  for (let grooveIndex = 0; grooveIndex < 7; grooveIndex++) {
    let groovePosition = -0.078 - grooveIndex * 0.01,
      grooveOffset = -0.098 + (groovePosition + 0.078) * 0.14;
    polymerGeometries.push(
      weaponBeveledBoxGeometry(
        0.022,
        0.0045,
        0.006,
        0.0015,
        0,
        groovePosition,
        grooveOffset,
        polymerColor,
        polymerJitter,
        [-0.14, 0, 0],
      ),
    );
  }
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.035, 0.006, 0.05, 0.002, 0, -0.157, -0.087, polymerColor, polymerJitter, [0.13, 0, 0]),
  );
  gunmetalGeometries.push(chamferedPrismGeometry(0.003, 0.034, 0, -0.15, -0.085, brightAccentColor, 8));
  let handguardRadius = weaponSpec.handguardR,
    handguardHalfWidth = 0.00885,
    handguardInset = 0.0028,
    handguardStart = 0.101,
    handguardEnd = 0.398,
    handguardProfile = [
      [handguardStart, -handguardHalfWidth],
      [handguardEnd, -handguardHalfWidth],
      [handguardEnd, handguardHalfWidth],
      [handguardStart, handguardHalfWidth],
    ];
  for (let sectionIndex = 0; sectionIndex < 8; sectionIndex++) {
    let ventHoles = [];
    if (sectionIndex === 0 || sectionIndex === 4 || sectionIndex === 6)
      for (let holeIndex = 0; holeIndex < 6; holeIndex++)
        ventHoles.push(stadiumHoleOutline(0.13 + holeIndex * 0.047, 0, 0.032, 0.007, 4));
    else if (sectionIndex !== 2)
      for (let holeIndex = 0; holeIndex < 10; holeIndex++) {
        let holePosition = 0.124 + holeIndex * 0.027;
        (sectionIndex === 3 && holePosition > 0.3) ||
          ventHoles.push(stadiumHoleOutline(holePosition, 0, 0.013, 0.0052, 3));
      }
    let handguardSection = extrudeOutlineAlongX(
      handguardProfile,
      handguardRadius - handguardInset,
      handguardRadius,
      9e-4,
      anodizedColor,
      anodizedJitter,
      ventHoles,
    );
    handguardSection.rotateZ((sectionIndex * Math.PI) / 4);
    anodizedGeometries.push(handguardSection);
    let sectionAngle = ((sectionIndex + 0.5) * Math.PI) / 4;
    anodizedGeometries.push(
      outlineTubeGeometry(
        [
          [0, handguardStart],
          [0.003, handguardStart],
          [0.003, handguardEnd],
          [0, handguardEnd],
        ],
        8,
        anodizedColor,
        0,
        Math.cos(sectionAngle) * 0.0197,
        Math.sin(sectionAngle) * 0.0197,
      ),
    );
  }
  anodizedGeometries.push(
    extrudeOutlineAlongZ(
      [
        [-0.0088, 0.02],
        [0.0088, 0.02],
        [0.0106, 0.029],
        [0.0082, 0.0338],
        [-0.0082, 0.0338],
        [-0.0106, 0.029],
      ],
      0.1012,
      0.3978,
      0.0012,
      anodizedColor,
      anodizedJitter,
    ),
  );
  anodizedGeometries.push(
    outlineTubeGeometry(
      [
        [0.016, 0.096],
        [0.0238, 0.096],
        [0.0243, 0.0966],
        [0.0243, 0.106],
        [0.0232, 0.1075],
        [0.016, 0.1075],
      ],
      24,
      anodizedColor,
      anodizedJitter,
    ),
  );
  anodizedGeometries.push(
    outlineTubeGeometry(
      [
        [0.018, 0.3985],
        [0.0224, 0.3985],
        [0.0224, 0.4003],
        [0.0218, 0.401],
        [0.018, 0.401],
        [0.018, 0.3985],
      ],
      8,
      anodizedColor,
      anodizedJitter,
    ),
  );
  for (let sideSign of [-1, 1])
    for (let depthPosition of [0.112, 0.126])
      gunmetalGeometries.push(
        chamferedPrismGeometry(0.0024, 0.0024, sideSign * 0.0212, -0.004, depthPosition, brightAccentColor, 10),
      );
  for (let mountPosition of [0.115, 0.215, 0.3, 0.385])
    for (let sideSign of [-1, 1])
      gunmetalGeometries.push(
        outlineTubeGeometry(
          [
            [0, -8e-4],
            [0.0017, -8e-4],
            [0.002, -4e-4],
            [0.002, 6e-4],
            [0, 6e-4],
          ],
          8,
          brightAccentColor,
          0,
          0,
          0,
        )
          .rotateX(Math.PI / 2)
          .translate(sideSign * 0.0098, 0.0312, -mountPosition),
      );
  {
    let diamondRailGeometries = [
      extrudeOutlineAlongZ(
        [
          [-0.0078, 0.0206],
          [0.0078, 0.0206],
          [0.0106, 0.0242],
          [-0.0106, 0.0242],
        ],
        0.318,
        0.396,
        5e-4,
        anodizedColor,
        0,
      ),
    ];
    for (let railIndex = 0; railIndex < 8; railIndex++) {
      let railPosition = 0.319 + railIndex * 0.01;
      diamondRailGeometries.push(
        extrudeOutlineAlongZ(
          railProfile.map((point) => [point[0], point[1] - 0.016]),
          railPosition,
          railPosition + 0.0048,
          5e-4,
          anodizedColor,
          anodizedJitter,
        ),
      );
    }
    for (let railGeometry of diamondRailGeometries) {
      railGeometry.rotateZ(Math.PI / 4);
      anodizedGeometries.push(railGeometry);
    }
  }
  {
    let invertedRailGeometries = [];
    for (let railIndex = 0; railIndex < 4; railIndex++) {
      let railPosition = 0.352 + railIndex * 0.01;
      invertedRailGeometries.push(
        extrudeOutlineAlongZ(
          railProfile.map((point) => [point[0], point[1] - 0.016]),
          railPosition,
          railPosition + 0.0048,
          5e-4,
          anodizedColor,
          anodizedJitter,
        ),
      );
    }
    invertedRailGeometries.push(
      extrudeOutlineAlongZ(
        [
          [-0.0078, 0.0206],
          [0.0078, 0.0206],
          [0.0106, 0.0242],
          [-0.0106, 0.0242],
        ],
        0.35,
        0.392,
        5e-4,
        anodizedColor,
        0,
      ),
    );
    for (let railGeometry of invertedRailGeometries) {
      railGeometry.rotateZ(Math.PI);
      anodizedGeometries.push(railGeometry);
    }
  }
  polymerGeometries.push(
    extrudeOutlineAlongX(
      [
        [0.35, -0.026],
        [0.392, -0.026],
        [0.388, -0.036],
        [0.372, -0.05],
        [0.362, -0.05],
        [0.354, -0.036],
      ],
      -0.011,
      0.011,
      0.003,
      polymerColor,
      polymerJitter,
    ),
  );
  polymerGeometries.push(
    extrudeOutlineAlongX(
      [
        [0.2395, -0.0215],
        [0.2725, -0.0215],
        [0.2725, -0.03],
        [0.27, -0.092],
        [0.2665, -0.0965],
        [0.2455, -0.0975],
        [0.242, -0.093],
        [0.2395, -0.03],
      ],
      -0.014,
      0.014,
      0.0045,
      polymerColor,
      polymerJitter,
    ),
  );
  for (let ribIndex = 0; ribIndex < 6; ribIndex++)
    polymerGeometries.push(
      weaponBeveledBoxGeometry(
        0.0292,
        0.0022,
        0.0315,
        8e-4,
        0,
        -0.04 - ribIndex * 0.0085,
        0.256 - ribIndex * 3e-4,
        polymerColor,
        polymerJitter,
      ),
    );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.03, 0.005, 0.04, 0.0015, 0, -0.024, 0.256, polymerColor, polymerJitter),
  );
  gunmetalGeometries.push(chamferedPrismGeometry(0.003, 0.031, 0, -0.025, 0.256, brightAccentColor, 10));
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0115, 0.095],
        [0.0115, 0.15],
        [0.0095, 0.153],
        [0.0095, 0.285],
        [0.009, 0.288],
        [0.009, 0.322],
        [0.0086, 0.326],
        [0.0086, 0.435],
        [0.0092, 0.437],
        [0.0092, 0.453],
        [0.0075, 0.455],
        [0.0075, 0.461],
      ],
      20,
      gunmetalColor,
      gunmetalJitter,
    ),
  );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0092, 0.286],
        [0.0135, 0.286],
        [0.0142, 0.2875],
        [0.0142, 0.3165],
        [0.0135, 0.318],
        [0.0092, 0.318],
      ],
      16,
      gunmetalColor,
      gunmetalJitter,
    ),
  );
  gunmetalGeometries.push(
    weaponBeveledBoxGeometry(0.014, 0.009, 0.03, 0.002, 0, 0.0145, 0.302, gunmetalColor, gunmetalJitter),
  );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0, 0.1],
        [0.0026, 0.1],
        [0.0026, 0.3],
        [0, 0.3],
      ],
      8,
      brightAccentColor,
      0,
      0,
      0.0172,
    ),
  );
  gunmetalGeometries.push(chamferedPrismGeometry(0.002, 0.0145, 0, 0.012, 0.308, brightAccentColor, 6));
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0075, 0.459],
        [0.0108, 0.459],
        [0.0116, 0.4605],
        [0.0116, 0.477],
        [0.011, 0.478],
        [0.0052, 0.478],
      ],
      20,
      gunmetalColor,
      gunmetalJitter,
    ),
  );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0052, 0.477],
        [0.0052, 0.517],
      ],
      12,
      darkAccentColor,
    ),
  );
  for (let ringPosition of [0.4865, 0.4965, 0.5065])
    gunmetalGeometries.push(
      outlineTubeGeometry(
        [
          [0.0052, ringPosition - 0.0019],
          [0.011, ringPosition - 0.0019],
          [0.0116, ringPosition - 0.0012],
          [0.0116, ringPosition + 0.0012],
          [0.011, ringPosition + 0.0019],
          [0.0052, ringPosition + 0.0019],
        ],
        20,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0052, 0.5145],
        [0.011, 0.5145],
        [0.0116, 0.5155],
        [0.0116, 0.527],
        [0.0102, 0.5305],
        [0.0048, 0.5305],
        [0.0036, 0.526],
        [0.0036, 0.495],
      ],
      20,
      gunmetalColor,
      gunmetalJitter,
      0,
      0,
      (profileRadius, profileAxial, baseColor) => (profileRadius < 0.0047 ? [0.25, 0.25, 0.25] : baseColor),
    ),
  );
  for (let sideSign of [-1, 1])
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.0125,
        0.0042,
        0.042,
        0.0012,
        0,
        sideSign * 0.0096,
        0.496,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
  for (let finIndex = 0; finIndex < 3; finIndex++)
    gunmetalGeometries.push(
      chamferedPrismGeometry(0.0016, 0.0236, 0, 0, 0.4675 + finIndex * 0.0035, darkAccentColor, 6),
    );
  anodizedGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.292],
        [0.0142, -0.292],
        [0.0148, -0.2905],
        [0.0148, -0.1],
      ],
      20,
      anodizedColor,
      anodizedJitter,
    ),
  );
  anodizedGeometries.push(
    outlineTubeGeometry(
      [
        [0.0148, -0.122],
        [0.0185, -0.122],
        [0.0195, -0.1205],
        [0.0195, -0.1115],
        [0.0185, -0.11],
        [0.0148, -0.11],
      ],
      12,
      anodizedColor,
      anodizedJitter * 1.5,
    ),
  );
  {
    let handleOutline = [
        [-0.019, -0.024],
        [0.019, -0.024],
        [0.021, -0.018],
        [0.021, 0.018],
        [0.016, 0.024],
        [-0.016, 0.024],
        [-0.021, 0.018],
        [-0.021, 0.006],
        [-0.036, 0.004],
        [-0.04, -0.002],
        [-0.04, -0.014],
        [-0.034, -0.02],
        [-0.021, -0.02],
      ],
      handleSlotOutline = [
        [-0.025, -0.014],
        [-0.025, -0.002],
        [-0.033, -5e-4],
        [-0.036, -0.004],
        [-0.036, -0.012],
        [-0.032, -0.016],
      ];
    gunmetalGeometries.push(
      extrudeOutlineAlongZ(handleOutline, -0.1095, -0.1045, 8e-4, [1.6, 1.6, 1.65], gunmetalJitter, [
        handleSlotOutline,
      ]),
    );
  }
  polymerGeometries.push(
    extrudeOutlineAlongX(
      [
        [-0.146, 0.024],
        [-0.3, 0.024],
        [-0.331, 0.014],
        [-0.334, -0.086],
        [-0.318, -0.101],
        [-0.29, -0.096],
        [-0.232, -0.04],
        [-0.146, -0.024],
      ],
      -0.019,
      0.019,
      0.004,
      polymerColor,
      polymerJitter,
      [
        [
          [-0.262, -0.036],
          [-0.306, -0.036],
          [-0.306, -0.074],
          [-0.292, -0.074],
        ],
      ],
    ),
  );
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.033, 0.016, 0.118, 0.006, 0, 0.031, -0.232, polymerColor, polymerJitter),
  );
  for (let fastenerPosition of [-0.196, -0.268])
    gunmetalGeometries.push(chamferedPrismGeometry(0.0032, 0.035, 0, 0.03, fastenerPosition, brightAccentColor, 8));
  polymerGeometries.push(
    weaponBeveledBoxGeometry(0.012, 0.012, 0.04, 0.003, 0, -0.033, -0.19, polymerColor, polymerJitter, [0.2, 0, 0]),
  );
  plainGeometries.push(weaponBeveledBoxGeometry(0.037, 0.12, 0.011, 0.004, 0, -0.04, -0.3395, plainColor, 0));
  for (let grooveIndex = 0; grooveIndex < 9; grooveIndex++)
    plainGeometries.push(
      weaponBeveledBoxGeometry(0.031, 0.004, 0.003, 0.001, 0, 0.004 - grooveIndex * 0.011, -0.3455, plainColor, 0),
    );
  for (let sideSign of [-1, 1])
    gunmetalGeometries.push(
      chamferedPrismGeometry(0.0065, 0.003, sideSign * 0.0195, -0.06, -0.318, brightAccentColor, 12),
    );
  let sightHeight = weaponSpec.sightY,
    sightWindow = weaponSpec.window,
    plainDetailColor = [0.012, 0.012, 0.013];
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(0.03, 0.0092, 0.04, 0.0016, 0, 0.048, 0.021, anodizedColor, anodizedJitter),
  );
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(0.0045, 0.0085, 0.034, 0.001, -0.0162, 0.0452, 0.021, anodizedColor, anodizedJitter),
  );
  for (let screwPosition of [0.009, 0.033]) {
    gunmetalGeometries.push(chamferedPrismGeometry(0.004, 0.0042, -0.02, 0.0452, screwPosition, brightAccentColor, 6));
    gunmetalGeometries.push(chamferedPrismGeometry(0.003, 0.0022, 0.016, 0.0452, screwPosition, brightAccentColor, 10));
  }
  let sightHousingOutline = [
    [-0.0192, 0.0525],
    [0.0192, 0.0525],
    [0.0192, 0.0788],
    [0.0138, 0.0842],
    [-0.0138, 0.0842],
    [-0.0192, 0.0788],
  ];
  anodizedGeometries.push(
    extrudeOutlineAlongZ(sightHousingOutline, 0.008, 0.034, 0.001, anodizedColor, anodizedJitter, [sightWindow]),
  );
  plainGeometries.push(
    extrudeOutlineAlongZ(
      sightWindow.map((windowPoint) => [windowPoint[0] * 1.004, (windowPoint[1] - sightHeight) * 1.004 + sightHeight]),
      0.0078,
      0.0342,
      0,
      plainDetailColor,
      0,
      [
        sightWindow.map((windowPoint) => [
          windowPoint[0] * 0.982,
          (windowPoint[1] - sightHeight) * 0.982 + sightHeight,
        ]),
      ],
    ),
  );
  let sightRingOutline = [
    [-0.0204, 0.06],
    [-0.0204, 0.0792],
    [-0.0143, 0.0854],
    [0.0143, 0.0854],
    [0.0204, 0.0792],
    [0.0204, 0.06],
    [0.0193, 0.06],
    [0.0193, 0.0788],
    [0.0138, 0.0843],
    [-0.0138, 0.0843],
    [-0.0193, 0.0788],
    [-0.0193, 0.06],
  ];
  anodizedGeometries.push(extrudeOutlineAlongZ(sightRingOutline, 0.029, 0.038, 3e-4, anodizedColor, anodizedJitter));
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.006],
        [0.0052, -0.006],
        [0.0058, -0.0054],
        [0.0058, 0.0036],
        [0.0052, 0.0042],
        [0, 0.0042],
      ],
      14,
      gunmetalColor,
      gunmetalJitter,
      0,
      0,
    )
      .rotateY(Math.PI / 2)
      .translate(0.0222, 0.0625, -0.021),
  );
  for (let postPosition of [0.0165, 0.0245])
    plainGeometries.push(
      weaponBeveledBoxGeometry(0.0022, 0.0055, 0.0055, 9e-4, -0.0196, 0.064, postPosition, plainColor, 0),
    );
  for (let mountPosition of [0.012, 0.03])
    for (let sideSign of [-1, 1])
      gunmetalGeometries.push(
        chamferedPrismGeometry(0.0016, 0.0012, sideSign * 0.0195, 0.0555, mountPosition, brightAccentColor, 8),
      );
  plainGeometries.push(weaponBeveledBoxGeometry(0.009, 0.0026, 0.006, 6e-4, 0, 0.058, 0.0115, plainDetailColor));
  for (let [centerOffsetX, centerOffsetY] of [
    [0.0128, 0.0548],
    [-0.0128, 0.0548],
  ])
    gunmetalGeometries.push(
      outlineTubeGeometry(
        [
          [0, -6e-4],
          [0.0019, -6e-4],
          [0.0022, -2e-4],
          [0.0022, 7e-4],
          [0, 7e-4],
        ],
        10,
        brightAccentColor,
        0,
        centerOffsetX,
        centerOffsetY,
      )
        .translate(0, 0, -0.008 + 1e-4)
        .rotateY(0),
    );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.001],
        [0.0026, -0.001],
        [0.003, -5e-4],
        [0.003, 0.0012],
        [0, 0.0012],
      ],
      12,
      brightAccentColor,
      0,
      0,
      0,
    )
      .rotateX(Math.PI / 2)
      .translate(0.009, 0.0842, -0.014),
  );
  plainGeometries.push(weaponBeveledBoxGeometry(0.0012, 2e-4, 0.0044, 5e-5, 0.009, 0.0855, 0.014, plainDetailColor));
  plainGeometries.push(
    extrudeOutlineAlongZ(sightWindow, 0.0304, 0.0318, 0, plainDetailColor, 0, [
      sightWindow.map((windowPoint) => [windowPoint[0] * 0.955, (windowPoint[1] - sightHeight) * 0.955 + sightHeight]),
    ]),
  );
  for (let [mountPosition, sideSign] of [
    [-0.03, 1],
    [0.372, -1],
  ]) {
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(0.021, 0.0075, 0.03, 0.0015, 0, 0.0472, mountPosition, gunmetalColor, gunmetalJitter),
    );
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.0125,
        0.004,
        0.036,
        0.001,
        0,
        0.0527,
        mountPosition + sideSign * 0.004,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
    gunmetalGeometries.push(
      chamferedPrismGeometry(0.0028, 0.024, 0, 0.0505, mountPosition - sideSign * 0.013, gunmetalColor, 8),
    );
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.004,
        0.006,
        0.006,
        0.001,
        sideSign * 0.0125,
        0.0475,
        mountPosition,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
    gunmetalGeometries.push(
      chamferedPrismGeometry(0.0042, 0.0045, -0.0125, 0.0475, mountPosition + 0.006, brightAccentColor, 8),
    );
  }
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0016, -0.0012],
        [0.0034, -0.0012],
        [0.0038, -8e-4],
        [0.0038, 8e-4],
        [0.0034, 0.0012],
        [0.0016, 0.0012],
        [0.0016, -0.0012],
      ],
      12,
      gunmetalColor,
      gunmetalJitter,
      0,
      0,
    )
      .rotateX(Math.PI / 2)
      .translate(0, 0.0553, 0.016),
  );
  gunmetalGeometries.push(
    chamferedPrismGeometry(0.0048, 0.005, 0.015, 0.049, -0.036, gunmetalColor, 12, gunmetalJitter),
  );
  for (let detentIndex = 0; detentIndex < 6; detentIndex++)
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.0044,
        0.001,
        0.001,
        3e-4,
        0.015,
        0.049 + Math.sin(detentIndex * 1.047) * 0.0046,
        -0.036 + Math.cos(detentIndex * 1.047) * 0.0046,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
  anodizedGeometries.push(
    weaponBeveledBoxGeometry(0.016, 0.005, 0.02, 0.0012, 0, 0.0355, -0.098, anodizedColor, anodizedJitter),
  );
  gunmetalGeometries.push(
    weaponBeveledBoxGeometry(0.01, 0.003, 0.008, 8e-4, 0, 0.0392, -0.0985, gunmetalColor, gunmetalJitter),
  );
  for (let grooveIndex = 0; grooveIndex < 4; grooveIndex++)
    gunmetalGeometries.push(
      weaponBeveledBoxGeometry(
        0.0092,
        8e-4,
        0.001,
        3e-4,
        0,
        0.0409,
        -0.0958 - grooveIndex * 0.0018,
        gunmetalColor,
        gunmetalJitter,
      ),
    );
  let tubeOffsetX = -0.0267,
    tubeOffsetY = 0.0267;
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0, 0.308],
        [0.0095, 0.308],
        [0.0108, 0.3095],
        [0.0108, 0.322],
        [0.0118, 0.323],
        [0.0118, 0.378],
        [0.0128, 0.38],
        [0.0142, 0.382],
        [0.0142, 0.404],
        [0.0136, 0.406],
        [0.0142, 0.408],
        [0.0142, 0.412],
        [0.0128, 0.4135],
        [0.0118, 0.4135],
        [0.0112, 0.409],
      ],
      18,
      gunmetalColor,
      gunmetalJitter,
      tubeOffsetX,
      tubeOffsetY,
    ),
  );
  gunmetalGeometries.push(
    outlineTubeGeometry(
      [
        [0.0112, 0.409],
        [0, 0.409],
      ],
      18,
      [0.35, 0.4, 0.45],
      0,
      tubeOffsetX,
      tubeOffsetY,
    ),
  );
  for (let ringIndex = 0; ringIndex < 5; ringIndex++)
    gunmetalGeometries.push(
      outlineTubeGeometry(
        [
          [0.0118, 0.33 + ringIndex * 0.008],
          [0.0124, 0.3305 + ringIndex * 0.008],
          [0.0124, 0.3335 + ringIndex * 0.008],
          [0.0118, 0.334 + ringIndex * 0.008],
        ],
        18,
        gunmetalColor,
        gunmetalJitter,
        tubeOffsetX,
        tubeOffsetY,
      ),
    );
  {
    let diamondBlock = weaponBeveledBoxGeometry(
      0.02,
      0.008,
      0.04,
      0.0012,
      0,
      0.028,
      0.352,
      gunmetalColor,
      gunmetalJitter,
    );
    diamondBlock.rotateZ(Math.PI / 4);
    gunmetalGeometries.push(diamondBlock);
  }
  {
    let diamondPrism = chamferedPrismGeometry(0.004, 0.006, 0.0135, 0.028, 0.352, brightAccentColor, 8);
    diamondPrism.rotateZ(Math.PI / 4);
    gunmetalGeometries.push(diamondPrism);
  }
  plainGeometries.push(weaponBeveledBoxGeometry(0.0185, 0.0065, 0.07, 0.0025, 0, 0.0468, 0.214, plainColor, 0));
  for (let grooveIndex = 0; grooveIndex < 6; grooveIndex++)
    plainGeometries.push(
      weaponBeveledBoxGeometry(0.014, 0.0012, 0.004, 5e-4, 0, 0.0503, 0.192 + grooveIndex * 0.009, plainColor, 0),
    );
  let curvedTubeGeometry = tubeGeometry(
    [
      [tubeOffsetX, tubeOffsetY, -0.308],
      [tubeOffsetX - 0.001, tubeOffsetY + 0.002, -0.296],
      [-0.0265, 0.0235, -0.284],
      [-0.0255, 0.0215, -0.272],
      [-0.0235, 0.027, -0.262],
      [-0.016, 0.04, -0.256],
      [-0.007, 0.0465, -0.252],
      [-0.002, 0.047, -0.247],
    ],
    0.0018,
    6,
  );
  applyVertexColorJitter(curvedTubeGeometry, plainColor, 0);
  plainGeometries.push(curvedTubeGeometry);
  for (let markerPosition of [
    [-0.0262, 0.0228, 0.28],
    [-0.0242, 0.0255, 0.265],
  ]) {
    let markerBlock = weaponBeveledBoxGeometry(0.0065, 0.0026, 0.0035, 8e-4, 0, 0, 0, [0.03, 0.03, 0.03], 0);
    markerBlock.rotateZ(Math.PI / 4);
    markerBlock.translate(markerPosition[0], markerPosition[1], -markerPosition[2]);
    plainGeometries.push(markerBlock);
  }
  boltGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.058],
        [0.0118, -0.058],
        [0.0124, -0.057],
        [0.0124, -0.01],
        [0.0116, -0.008],
        [0.0116, -0.002],
        [0.0124, 0],
        [0.0124, 0.046],
        [0.0105, 0.048],
        [0.0105, 0.056],
        [0.0062, 0.056],
        [0.0062, 0.06],
        [0, 0.06],
      ],
      16,
      [7, 7, 7.2],
      0,
      0,
      0.001,
    ),
  );
  for (let toothIndex = 0; toothIndex < 5; toothIndex++)
    boltGeometries.push(
      weaponBeveledBoxGeometry(
        0.0015,
        0.008,
        0.003,
        5e-4,
        0.0122,
        0.001,
        0.01 + toothIndex * 0.007,
        [1.2, 1.2, 1.2],
        0,
      ),
    );
  boltGeometries.push(
    weaponBeveledBoxGeometry(0.012, 0.0055, 0.014, 0.0015, -0.0165, 0.007, 0.078, gunmetalColor, gunmetalJitter),
  );
  {
    let boltHandleGeometry = outlineTubeGeometry(
      [
        [0, -0.009],
        [0.0045, -0.009],
        [0.0056, -0.0078],
        [0.0056, -0.003],
        [0.0048, -0.002],
        [0.0048, 0.002],
        [0.0056, 0.003],
        [0.0056, 0.0078],
        [0.0045, 0.009],
        [0, 0.009],
      ],
      12,
      gunmetalColor,
      gunmetalJitter,
    );
    boltHandleGeometry.rotateY(Math.PI / 2);
    boltHandleGeometry.translate(-0.031, 0.007, -0.078);
    boltGeometries.push(boltHandleGeometry);
  }
  let magazineCurveAt = (distance) => 1.5 * Math.pow(Math.max(0, distance - 0.07), 2),
    magazineSlopeAt = (distance) => 3 * Math.max(0, distance - 0.07),
    magazineColor = [1, 1, 1],
    magazineOutline = [],
    magazineLength = 0.212,
    magazineSegmentCount = 12;
  for (let segmentIndex = 0; segmentIndex <= magazineSegmentCount; segmentIndex++) {
    let segmentPosition = -0.004 + ((magazineLength + 0.004) * segmentIndex) / magazineSegmentCount;
    magazineOutline.push([magazineCurveAt(segmentPosition) + 0.0298, -segmentPosition]);
  }
  for (let segmentIndex = magazineSegmentCount; segmentIndex >= 0; segmentIndex--) {
    let segmentPosition = -0.004 + ((magazineLength + 0.004) * segmentIndex) / magazineSegmentCount;
    magazineOutline.push([magazineCurveAt(segmentPosition) - 0.0298, -segmentPosition]);
  }
  magazineGeometries.push(extrudeOutlineAlongX(magazineOutline, -0.0113, 0.0113, 0.002, magazineColor, 0.25));
  for (let ribIndex = 0; ribIndex < 8; ribIndex++) {
    let ribPosition = 0.082 + ribIndex * 0.0155;
    magazineGeometries.push(
      weaponBeveledBoxGeometry(
        0.0246,
        0.0058,
        0.05,
        0.0016,
        0,
        -ribPosition,
        magazineCurveAt(ribPosition),
        magazineColor,
        0.3,
        [Math.atan(magazineSlopeAt(ribPosition)), 0, 0],
      ),
    );
  }
  for (let toothIndex = 0; toothIndex < 10; toothIndex++) {
    let toothPosition = 0.078 + toothIndex * 0.013;
    magazineGeometries.push(
      weaponBeveledBoxGeometry(
        0.012,
        0.011,
        0.004,
        0.001,
        0,
        -toothPosition,
        magazineCurveAt(toothPosition) + 0.0302,
        magazineColor,
        0.3,
        [Math.atan(magazineSlopeAt(toothPosition)), 0, 0],
      ),
    );
  }
  magazineGeometries.push(
    weaponBeveledBoxGeometry(
      0.027,
      0.009,
      0.068,
      0.003,
      0,
      -magazineLength - 0.003,
      magazineCurveAt(magazineLength) + 0.001,
      magazineColor,
      0.3,
      [Math.atan(magazineSlopeAt(magazineLength)), 0, 0],
    ),
  );
  magazineGeometries.push(
    weaponBeveledBoxGeometry(
      0.01,
      0.004,
      0.012,
      0.001,
      0,
      -magazineLength - 0.008,
      magazineCurveAt(magazineLength) - 0.01,
      [0.6, 0.6, 0.6],
      0,
      [Math.atan(magazineSlopeAt(magazineLength)), 0, 0],
    ),
  );
  magazineGeometries.push(
    weaponBeveledBoxGeometry(0.003, 0.006, 0.04, 0.001, -0.0085, 0.0045, 0.004, magazineColor, 0.3),
  );
  magazineGeometries.push(
    weaponBeveledBoxGeometry(0.003, 0.006, 0.04, 0.001, 0.0085, 0.0045, 0.004, magazineColor, 0.3),
  );
  let cartridgeColor = [1.25, 0.72, 0.5];
  cartridgeGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.02],
        [0.004, -0.02],
        [0.0047, -0.019],
        [0.0047, 0.01],
        [0.0034, 0.014],
        [0.0034, 0.018],
      ],
      12,
      [1, 1, 1],
      0,
      0.002,
      0.0062,
    ),
  );
  cartridgeGeometries.push(
    outlineTubeGeometry(
      [
        [0.003, 0.018],
        [0.0029, 0.024],
        [0.0022, 0.03],
        [0.001, 0.0345],
        [0, 0.0352],
      ],
      12,
      cartridgeColor,
      0,
      0.002,
      0.0062,
    ),
  );
  cartridgeGeometries.push(
    outlineTubeGeometry(
      [
        [0, -0.02],
        [0.004, -0.02],
        [0.0047, -0.019],
        [0.0047, 0.01],
      ],
      10,
      [0.8, 0.8, 0.8],
      0,
      -0.003,
      5e-4,
    ),
  );
  let partGeometries = {
    ano: mergeGeometriesList(anodizedGeometries),
    gun: mergeGeometriesList(gunmetalGeometries),
    poly: mergeGeometriesList(polymerGeometries),
    plain: mergeGeometriesList(plainGeometries),
    bolt: mergeGeometriesList(boltGeometries),
    mag: mergeGeometriesList(magazineGeometries),
    round: mergeGeometriesList(cartridgeGeometries),
  };
  for (let partName of ['ano', 'gun', 'poly', 'plain', 'bolt']) {
    let positions = partGeometries[partName].attributes.position;
    for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
      if (positions.getZ(vertexIndex) > -0.1002 && positions.getY(vertexIndex) < 0.0341) {
        positions.setX(vertexIndex, positions.getX(vertexIndex) * weaponSpec.squeeze);
      }
    }
  }
  for (let partName in partGeometries) partGeometries[partName].computeBoundingSphere();
  return partGeometries;
}

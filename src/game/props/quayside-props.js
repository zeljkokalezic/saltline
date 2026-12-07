// quayside prop builders and their registrations
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  PropBuilder,
  buildCorrugatedPanel,
  buildRoundedRectFace,
  buildShippingContainer,
  composeTransformMatrix,
  createPlaneGeometry,
  duplicateWorldScaledPlane,
  getCachedDecal,
  getCachedLabel,
  latheGeometry,
  lerpVec3,
  noise2D,
  propBuilders,
  propSizes,
  seededRandom,
  smootherstep,
  sphereGeometry,
  tagPropGroup,
  transformGeometryInPlace,
} from './registry-and-builders.js';
import { boxGeometry, cylinderGeometry, mergeGeometriesList } from '../core/game-core.js';

export function registerProp(propId, builder) {
  propBuilders[propId] = builder;
}
var propSize = (propId) => propSizes[propId].slice(0, 3),
  quaysidePiAngle = Math.PI;
function buildJerseyBarrier(game, options = {}) {
  let builder = new PropBuilder(game),
    seed = options.seed | 0,
    random = seededRandom(seed + 11),
    noiseSeed = seed * 3.7,
    concreteMaterial = builder.M('concrete', { vertexColors: true }),
    crossSection = [
      [-0.3, 0],
      [0.3, 0],
      [0.3, 0.076],
      [0.127, 0.33],
      [0.1, 0.57],
      [0.077, 0.79],
      [0.06, 0.81],
      [-0.06, 0.81],
      [-0.077, 0.79],
      [-0.1, 0.57],
      [-0.127, 0.33],
      [-0.3, 0.076],
    ],
    levels = [-1.5, -1.47];
  for (let position = -1.25; position <= 1.26; position += 0.25) levels.push(position);
  levels.push(1.47, 1.5);
  let chipMarks = [];
  for (let chipIndex = 0; chipIndex < 7; chipIndex++)
    chipMarks.push([(random() * 2 - 1) * 1.5, random() * 0.8, 0.08 + random() * 0.14, random() < 0.5 ? 1 : -1]);
  let barrierGeometry = buildCorrugatedPanel(
    crossSection,
    levels,
    (crossX, crossY, level) => {
      let edgeTaper = Math.abs(level) > 1.49 ? 1 : 0;
      return [level, crossY - edgeTaper * 0.022 * (crossY / 0.81), crossX * (1 - edgeTaper * 0.09)];
    },
    { closed: true, caps: true },
  );
  builder.add(concreteMaterial, barrierGeometry, (crossX, crossY, level) => {
    let shade =
        0.86 +
        0.2 * noise2D(crossX * 1.3 + noiseSeed, crossY * 3 + level * 2) +
        0.08 * noise2D(crossX * 7, crossY * 9 + noiseSeed),
      rgb = [shade, shade * 0.99, shade * 0.97];
    rgb = lerpVec3(rgb, [shade * 0.5, shade * 0.48, shade * 0.44], smootherstep(0.3, 0, crossY) * 0.8);
    let stainFactor = smootherstep(0.55, 0.8, noise2D(crossX * 4.5 + noiseSeed, 3.3)) * smootherstep(0.25, 0.8, crossY);
    rgb = lerpVec3(rgb, [shade * 0.62, shade * 0.6, shade * 0.56], stainFactor * 0.6);
    let grimeFactor =
      smootherstep(0.6, 0.85, noise2D(crossX * 2.1 + noiseSeed * 2, level * 3)) *
      smootherstep(0.2, 0.33, crossY) *
      smootherstep(0.62, 0.4, crossY);
    rgb = lerpVec3(rgb, [0.22, 0.22, 0.22], grimeFactor * 0.65);
    for (let chip of chipMarks)
      if (Math.sign(level || 1) === chip[3]) {
        let chipProximity = Math.hypot(crossX - chip[0], crossY - chip[1]) / chip[2];
        if (chipProximity < 1) {
          rgb = lerpVec3(rgb, [1.12, 1.1, 1.05], (1 - chipProximity) * 0.7);
        }
      }
    return (
      Math.abs(crossX) > 1.4 &&
        (rgb = lerpVec3(rgb, [1.08, 1.06, 1.02], 0.4 * noise2D(crossY * 9, level * 9 + noiseSeed))),
      rgb
    );
  });
  let detailColor = [0.05, 0.05, 0.05];
  for (let sideSign of [-1, 1])
    for (let plateX of [-0.85, 0.85]) {
      builder.add(
        concreteMaterial,
        transformGeometryInPlace(createPlaneGeometry(0.3, 0.058), plateX, 0.03, sideSign * 0.3008, [
          0,
          sideSign > 0 ? 0 : quaysidePiAngle,
          0,
        ]),
        detailColor,
      );
      builder.box(concreteMaterial, 0.34, 0.012, 0.012, plateX, 0.064, sideSign * 0.3, {
        r: 0.003,
        col: [0.7, 0.7, 0.68],
      });
    }
  for (let ringX of [-0.9, 0.9])
    builder.tube(
      builder.M('steel_rust'),
      [
        [ringX - 0.05, 0.8, 0],
        [ringX - 0.04, 0.85, 0],
        [ringX + 0.04, 0.85, 0],
        [ringX + 0.05, 0.8, 0],
      ],
      0.008,
      { seg: 5 },
    );
  if (options.stripe) {
    let stripeMaterial = builder.M('hazard_stripes');
    builder.add(
      stripeMaterial,
      transformGeometryInPlace(duplicateWorldScaledPlane(2.9, 0.118), 0, 0.8125, 0, [-quaysidePiAngle / 2, 0, 0]),
    );
    for (let sideSign of [-1, 1])
      builder.add(
        stripeMaterial,
        transformGeometryInPlace(duplicateWorldScaledPlane(2.9, 0.2), 0, 0.68, sideSign * 0.0905, [
          sideSign > 0 ? -0.108 : 0.108,
          sideSign > 0 ? 0 : quaysidePiAngle,
          0,
        ]),
      );
  }
  return tagPropGroup(builder.group(), 'jersey_barrier', propSize('jersey_barrier'), [
    { min: [-1.5, 0, -0.3], max: [1.5, 0.33, 0.3], surface: 'concrete' },
    { min: [-1.5, 0.33, -0.13], max: [1.5, 0.81, 0.13], surface: 'concrete' },
  ]);
}
function buildMastLampHead(builder, armMaterial, housingMaterial, lensMaterial, posX, posY, posZ, yaw, tilt) {
  builder.push(composeTransformMatrix(posX, posY, posZ, [0, yaw, 0]));
  builder.push(composeTransformMatrix(0, 0, 0, [0, 0, tilt]));
  builder.box(housingMaterial, 0.1, 0.34, 0.46, 0.09, 0, 0, { r: 0.014 });
  builder.add(
    lensMaterial,
    transformGeometryInPlace(createPlaneGeometry(0.4, 0.28), 0.1415, 0, 0, [0, quaysidePiAngle / 2, 0]),
    null,
    true,
  );
  builder.box(housingMaterial, 0.012, 0.018, 0.47, 0.146, 0.156, 0, { r: 0 });
  builder.box(housingMaterial, 0.012, 0.018, 0.47, 0.146, -0.156, 0, { r: 0 });
  builder.box(housingMaterial, 0.012, 0.33, 0.018, 0.146, 0, 0.222, { r: 0 });
  builder.box(housingMaterial, 0.012, 0.33, 0.018, 0.146, 0, -0.222, { r: 0 });
  builder.box(housingMaterial, 0.09, 0.008, 0.48, 0.17, 0.175, 0, { r: 0, rot: [0, 0, -0.12] });
  for (let louverIndex = -3; louverIndex <= 3; louverIndex++)
    builder.add(
      housingMaterial,
      transformGeometryInPlace(boxGeometry(0.045, 0.3, 0.008), 0.02, 0, louverIndex * 0.062),
    );
  builder.pop();
  builder.box(armMaterial, 0.03, 0.05, 0.56, 0.02, -0.02, 0, { r: 0.004 });
  for (let sideSign of [-1, 1])
    builder.box(armMaterial, 0.1, 0.05, 0.012, 0.05, -0.02, sideSign * 0.275, { r: 0, rot: [0, 0, tilt * 0.5] });
  builder.pop();
}
function buildLightMast(game, options = {}) {
  let builder = new PropBuilder(game),
    galvanizedMaterial = builder.M('steel_galv'),
    concreteMaterial = builder.M('concrete', { vertexColors: true }),
    darkSteelMaterial = builder.M('steel_dark'),
    lampMaterial = game.mats.emissive(16769981, options.on === false ? 0.02 : 8);
  builder.box(concreteMaterial, 0.8, 0.32, 0.8, 0, 0.16, 0, {
    r: 0.03,
    col: (posX, posY, posZ) => {
      let shade = 0.62 + 0.36 * smootherstep(0, 0.3, posY) + 0.1 * noise2D(posX * 5, posZ * 5);
      return [shade, shade, shade * 0.97];
    },
  });
  builder.box(galvanizedMaterial, 0.5, 0.03, 0.5, 0, 0.335, 0, { r: 0.006 });
  for (let boltIndex = 0; boltIndex < 8; boltIndex++) {
    let angle = ((boltIndex + 0.5) * quaysidePiAngle) / 4,
      boltX = Math.cos(angle) * 0.215,
      boltZ = Math.sin(angle) * 0.215;
    builder.cyl(galvanizedMaterial, 0.014, 0.014, 0.1, boltX, 0.38, boltZ, { seg: 6 });
    builder.cyl(galvanizedMaterial, 0.027, 0.027, 0.024, boltX, 0.362, boltZ, { seg: 6, flat: true });
  }
  let baseY = 0.35,
    mastHeight = 13.3,
    baseRadius = 0.168,
    topRadius = 0.07,
    radiusAt = (height) => baseRadius + ((topRadius - baseRadius) * (height - baseY)) / (mastHeight - baseY),
    sectionRanges = [
      [baseY, 4.75, 0],
      [4.6, 9.15, 0.007],
      [9, mastHeight, 0.014],
    ];
  for (let [startY, endY, radiusOffset] of sectionRanges)
    builder.cyl(
      galvanizedMaterial,
      radiusAt(endY) + radiusOffset,
      radiusAt(startY) + radiusOffset,
      endY - startY,
      0,
      (startY + endY) / 2,
      0,
      {
        seg: 8,
        flat: true,
        open: true,
        rot: [0, quaysidePiAngle / 8, 0],
      },
    );
  for (let lugIndex = 0; lugIndex < 4; lugIndex++) {
    let angle = (lugIndex * quaysidePiAngle) / 2;
    builder.box(galvanizedMaterial, 0.012, 0.2, 0.12, Math.cos(angle) * 0.2, 0.45, -Math.sin(angle) * 0.2, {
      r: 0,
      rot: [0, angle + quaysidePiAngle / 2, 0],
    });
  }
  builder.cyl(galvanizedMaterial, 0.2, 0.2, 0.02, 0, 0.36, 0, { seg: 8, rot: [0, quaysidePiAngle / 8, 0] });
  builder.cyl(galvanizedMaterial, 0.09, 0.09, 0.03, 0, mastHeight, 0, { seg: 8, rot: [0, quaysidePiAngle / 8, 0] });
  let plateZ = radiusAt(1.05) * 0.924;
  builder.box(galvanizedMaterial, 0.13, 0.52, 0.012, 0, 1.05, plateZ + 0.005, { r: 0.004 });
  builder.box(darkSteelMaterial, 0.03, 0.045, 0.012, 0.04, 1.05, plateZ + 0.013, { r: 0.003 });
  builder.decal(getCachedDecal(game, 'hazard_voltage'), 0.09, -0.01, 1.2, plateZ + 0.0125, null);
  builder.tube(
    darkSteelMaterial,
    [
      [-0.3, 0.3, 0.28],
      [-0.3, 0.52, 0.28],
      [-0.24, 0.72, 0.2],
      [-0.1, 0.8, 0.1],
    ],
    0.024,
    { seg: 6 },
  );
  builder.cyl(darkSteelMaterial, 0.034, 0.034, 0.03, -0.3, 0.335, 0.28, { seg: 8 });
  builder.bar(galvanizedMaterial, [0.1, 3, -0.13], [0.42, 3, -0.13], 0.012);
  builder.bar(galvanizedMaterial, [0.1, 3, 0.13], [0.42, 3, 0.13], 0.012);
  builder.bar(galvanizedMaterial, [0.42, 3, -0.16], [0.42, 3, 0.16], 0.012, { caps: true });
  builder.bar(galvanizedMaterial, [0.42, 3, -0.13], [0.42, 3.09, -0.13], 0.012, { caps: true });
  builder.bar(galvanizedMaterial, [0.42, 3, 0.13], [0.42, 3.09, 0.13], 0.012, { caps: true });
  builder.cyl(galvanizedMaterial, radiusAt(3) + 0.012, radiusAt(3) + 0.012, 0.05, 0, 3, 0, {
    seg: 8,
    rot: [0, quaysidePiAngle / 8, 0],
  });
  let rungIndex = 0;
  for (let rungHeight = 3.45; rungHeight < 12.9; rungHeight += 0.38, rungIndex++) {
    let sideSign = rungIndex % 2 ? 1 : -1;
    builder.bar(
      galvanizedMaterial,
      [0, rungHeight, sideSign * radiusAt(rungHeight) * 0.8],
      [0, rungHeight, sideSign * (radiusAt(rungHeight) + 0.15)],
      0.009,
      { seg: 5, caps: true },
    );
  }
  let crossarmY = mastHeight + 0.12;
  builder.box(galvanizedMaterial, 0.1, 0.1, 1.9, 0, crossarmY, 0, { r: 0.012 });
  builder.box(galvanizedMaterial, 0.5, 0.07, 0.07, 0, crossarmY + 0.085, 0.55, { r: 0.01 });
  builder.box(galvanizedMaterial, 0.5, 0.07, 0.07, 0, crossarmY + 0.085, -0.55, { r: 0.01 });
  builder.beam(galvanizedMaterial, [0, mastHeight - 0.5, 0.08], [0, crossarmY - 0.03, 0.7], 0.04, 0.04);
  builder.beam(galvanizedMaterial, [0, mastHeight - 0.5, -0.08], [0, crossarmY - 0.03, -0.7], 0.04, 0.04);
  for (let mountZ of [-0.55, 0.55]) {
    buildMastLampHead(
      builder,
      galvanizedMaterial,
      darkSteelMaterial,
      lampMaterial,
      0.22,
      crossarmY - 0.14,
      mountZ,
      0,
      -0.62,
    );
    buildMastLampHead(
      builder,
      galvanizedMaterial,
      darkSteelMaterial,
      lampMaterial,
      -0.22,
      crossarmY - 0.14,
      mountZ,
      quaysidePiAngle,
      -0.62,
    );
  }
  builder.box(darkSteelMaterial, 0.16, 0.2, 0.12, 0, mastHeight - 0.25, -0.14, { r: 0.01 });
  builder.bar(galvanizedMaterial, [0, crossarmY, 0], [0, 14, 0], 0.012, { r2: 0.003, seg: 5, caps: true });
  let group = builder.group();
  group.userData.lamps = [];
  for (let mountZ of [-0.55, 0.55])
    for (let sideSign of [-1, 1])
      group.userData.lamps.push({
        pos: [sideSign * 0.34, crossarmY - 0.22, mountZ],
        dir: [sideSign * 0.81, -0.58, 0],
        color: 16769981,
      });
  return tagPropGroup(group, 'light_mast', propSize('light_mast'), [
    { min: [-0.4, 0, -0.4], max: [0.4, 0.32, 0.4], surface: 'concrete' },
    { min: [-0.17, 0.32, -0.17], max: [0.17, 14, 0.17], surface: 'metal' },
  ]);
}
function buildFencePanel(game, options = {}) {
  let builder = new PropBuilder(game),
    random = seededRandom((options.seed | 0) + 5),
    galvanizedMaterial = builder.M('steel_galv'),
    concreteMaterial = builder.M('concrete', { vertexColors: true }),
    chainlinkMaterial = builder.M('chainlink', { doubleSide: true }),
    postOption = options.posts || 'both',
    leanSign = options.lean === 1 ? 1 : -1,
    postPositions =
      postOption === 'both' ? [-1.5, 1.5] : postOption === 'left' ? [-1.5] : postOption === 'right' ? [1.5] : [];
  for (let postX of postPositions) {
    builder.box(concreteMaterial, 0.32, 0.09, 0.32, postX, 0.035, 0, {
      r: 0.02,
      col: (posX, posY) => {
        let shade = 0.6 + 0.4 * smootherstep(0, 0.08, posY);
        return [shade, shade, shade];
      },
    });
    builder.cyl(galvanizedMaterial, 0.03, 0.03, 2.02, postX, 1.05, 0, { seg: 8, open: true });
    builder.cyl(galvanizedMaterial, 0.05, 0.05, 0.012, postX, 0.086, 0, { seg: 8 });
    builder.bar(galvanizedMaterial, [postX, 2.02, 0], [postX, 2.4 - 0.02, leanSign * 0.36], 0.019, {
      seg: 6,
      caps: true,
    });
    builder.cyl(galvanizedMaterial, 0.034, 0.034, 0.05, postX, 2.03, 0, { seg: 8 });
    for (let collarY of [0.2, 1.05, 1.9])
      builder.cyl(galvanizedMaterial, 0.034, 0.034, 0.03, postX, collarY, 0, { seg: 8, open: true });
  }
  builder.bar(galvanizedMaterial, [-1.5, 2, 0.036], [1.5, 2, 0.036], 0.021, { seg: 7 });
  for (let railY of [0.09, 1.02])
    builder.bar(galvanizedMaterial, [-1.5, railY, 0.012], [1.5, railY, 0.012], 0.0035, { seg: 4 });
  builder.box(galvanizedMaterial, 0.008, 1.9, 0.02, -1.462, 1.03, 0.012, { r: 0 });
  builder.box(galvanizedMaterial, 0.008, 1.9, 0.02, 1.462, 1.03, 0.012, { r: 0 });
  let fencePlane = new THREE.PlaneGeometry(2.92, 1.93, 6, 3),
    positionAttr = fencePlane.attributes.position,
    uvAttr = fencePlane.attributes.uv;
  for (let vertexIndex = 0; vertexIndex < positionAttr.count; vertexIndex++) {
    let posX = positionAttr.getX(vertexIndex),
      posY = positionAttr.getY(vertexIndex);
    uvAttr.setXY(vertexIndex, posX + 1.5, posY + 1);
    positionAttr.setZ(
      vertexIndex,
      0.012 + 0.02 * (noise2D(posX * 1.3 + (options.seed | 0), posY * 1.5) - 0.5) * (1 - Math.abs(posX) / 1.46),
    );
  }
  fencePlane.computeVertexNormals();
  builder.add(chainlinkMaterial, transformGeometryInPlace(fencePlane, 0, 1.025, 0));
  for (let strandIndex = 0; strandIndex < 3; strandIndex++) {
    let strandRise = 0.3 + strandIndex * 0.33,
      strandY = 2.02 + strandRise * 0.36,
      strandZ = leanSign * strandRise * 0.36;
    builder.bar(galvanizedMaterial, [-1.5, strandY, strandZ], [1.5, strandY, strandZ], 0.0032, { seg: 4 });
    for (let barbX = -1.42 + (strandIndex % 2) * 0.09; barbX < 1.45; barbX += 0.18)
      builder.add(
        galvanizedMaterial,
        transformGeometryInPlace(boxGeometry(0.004, 0.032, 0.004), barbX, strandY, strandZ, [
          random() * 3,
          0,
          0.8 + random(),
        ]),
      );
  }
  for (let clampIndex = 0; clampIndex < 5; clampIndex++)
    builder.add(
      galvanizedMaterial,
      transformGeometryInPlace(boxGeometry(0.012, 0.012, 0.03), -1.2 + clampIndex * 0.6, 2, 0.02),
    );
  return tagPropGroup(builder.group(), 'fence_panel', propSize('fence_panel'), [
    { min: [-1.5, 0, -0.04], max: [1.5, 2.4, 0.04], surface: 'metal' },
  ]);
}
function buildGuardBooth(game, options = {}) {
  let builder = new PropBuilder(game),
    seed = options.seed | 0,
    noiseSeed = seed * 1.3,
    boothWidth = 2.6,
    boothDepth = 2.2,
    halfWidth = boothWidth / 2,
    halfDepth = boothDepth / 2,
    wallMaterial = builder.M('paint_' + (['white', 'grey', 'teal'].includes(options.color) ? options.color : 'white'), {
      vertexColors: true,
    }),
    darkSteelMaterial = builder.M('steel_dark'),
    galvanizedMaterial = builder.M('steel_galv'),
    glassMaterial = builder.M('glass', { doubleSide: true }),
    darkWoodMaterial = builder.M('wood_dark'),
    blackPolymerMaterial = builder.M('polymer_black'),
    wallColorAt = (posX, posY, posZ) => {
      let shade =
        (0.9 + 0.14 * noise2D(posX * 2 + noiseSeed, posY * 2 + posZ)) *
        (0.6 + 0.4 * smootherstep(0.1, 0.7, posY)) *
        (1 - 0.25 * smootherstep(2.25, 2.45, posY));
      return [shade, shade * 0.985, shade * 0.96];
    };
  builder.defCol.set(wallMaterial, wallColorAt);
  let baseY = 0.12,
    sillY = 1,
    windowTopY = 2.08,
    wallTopY = 2.42;
  builder.box(darkSteelMaterial, boothWidth, 0.12, boothDepth, 0, 0.06, 0, { r: 0.015 });
  for (let skidZ of [-0.7, 0.7])
    builder.box(darkSteelMaterial, boothWidth + 0.06, 0.06, 0.1, 0, 0.03, skidZ, { r: 0.01 });
  for (let xSign of [-1, 1])
    for (let zSign of [-1, 1])
      builder.box(
        wallMaterial,
        0.09,
        wallTopY - baseY,
        0.09,
        xSign * (halfWidth - 0.045),
        (wallTopY + baseY) / 2,
        zSign * (halfDepth - 0.045),
        { r: 0.012 },
      );
  let frameStartX = 0.3,
    frameEndX = 1.12,
    buildWallSide = (wallZ, outwardSign) => {
      let spans = outwardSign > 0 ? [[-halfWidth + 0.09, frameStartX - 0.04]] : [[-halfWidth + 0.09, halfWidth - 0.09]];
      for (let [spanStart, spanEnd] of spans) {
        builder.box(
          wallMaterial,
          spanEnd - spanStart,
          sillY - baseY,
          0.05,
          (spanStart + spanEnd) / 2,
          (sillY + baseY) / 2,
          wallZ,
          { r: 0.006 },
        );
        builder.box(
          wallMaterial,
          spanEnd - spanStart,
          0.05,
          0.075,
          (spanStart + spanEnd) / 2,
          sillY + 0.01,
          wallZ + outwardSign * 0.005,
          { r: 0.008 },
        );
        builder.box(
          glassMaterial,
          spanEnd - spanStart,
          windowTopY - sillY - 0.03,
          0.008,
          (spanStart + spanEnd) / 2,
          (sillY + windowTopY) / 2 + 0.01,
          wallZ,
          { r: 0 },
        );
        let dividerCount = spanEnd - spanStart > 1.6 ? 2 : 1;
        for (let dividerIndex = 1; dividerIndex <= dividerCount; dividerIndex++)
          builder.box(
            wallMaterial,
            0.04,
            windowTopY - sillY,
            0.05,
            spanStart + ((spanEnd - spanStart) * dividerIndex) / (dividerCount + 1),
            (sillY + windowTopY) / 2,
            wallZ,
            { r: 0.006 },
          );
        for (let railIndex = 1; railIndex < 3; railIndex++)
          builder.box(
            wallMaterial,
            0.006,
            sillY - baseY - 0.04,
            0.056,
            spanStart + ((spanEnd - spanStart) * railIndex) / 3,
            (sillY + baseY) / 2,
            wallZ,
            { r: 0 },
          );
      }
      builder.box(wallMaterial, boothWidth - 0.18, wallTopY - windowTopY, 0.05, 0, (wallTopY + windowTopY) / 2, wallZ, {
        r: 0.006,
      });
    };
  buildWallSide(halfDepth - 0.03, 1);
  buildWallSide(-halfDepth + 0.03, -1);
  for (let sideSign of [-1, 1]) {
    let wallX = sideSign * (halfWidth - 0.03);
    builder.box(wallMaterial, 0.05, sillY - baseY, boothDepth - 0.18, wallX, (sillY + baseY) / 2, 0, { r: 0.006 });
    builder.box(wallMaterial, 0.075, 0.05, boothDepth - 0.18, wallX + sideSign * 0.005, sillY + 0.01, 0, { r: 0.008 });
    builder.box(
      glassMaterial,
      0.008,
      windowTopY - sillY - 0.03,
      boothDepth - 0.18,
      wallX,
      (sillY + windowTopY) / 2 + 0.01,
      0,
      { r: 0 },
    );
    builder.box(wallMaterial, 0.05, windowTopY - sillY, 0.04, wallX, (sillY + windowTopY) / 2, 0, { r: 0.006 });
    builder.box(wallMaterial, 0.05, wallTopY - windowTopY, boothDepth - 0.18, wallX, (wallTopY + windowTopY) / 2, 0, {
      r: 0.006,
    });
  }
  let frontWallZ = halfDepth - 0.03;
  builder.box(wallMaterial, 0.05, windowTopY - baseY, 0.07, frameStartX - 0.015, (windowTopY + baseY) / 2, frontWallZ, {
    r: 0.006,
  });
  builder.box(wallMaterial, 0.05, windowTopY - baseY, 0.07, frameEndX + 0.015, (windowTopY + baseY) / 2, frontWallZ, {
    r: 0.006,
  });
  builder.box(
    wallMaterial,
    halfWidth - 0.09 - frameEndX - 0.04,
    windowTopY - baseY,
    0.05,
    (halfWidth - 0.09 + frameEndX + 0.04) / 2,
    (windowTopY + baseY) / 2,
    frontWallZ,
    { r: 0.006 },
  );
  let openingWidth = frameEndX - frameStartX - 0.02,
    openingCenterX = (frameStartX + frameEndX) / 2;
  builder.box(
    wallMaterial,
    openingWidth,
    sillY - baseY - 0.01,
    0.04,
    openingCenterX,
    (sillY + baseY) / 2,
    frontWallZ + 0.005,
    { r: 0.006 },
  );
  builder.box(wallMaterial, openingWidth, 0.07, 0.04, openingCenterX, windowTopY - 0.04, frontWallZ + 0.005, {
    r: 0.006,
  });
  for (let sideSign of [-1, 1])
    builder.box(
      wallMaterial,
      0.07,
      windowTopY - sillY,
      0.04,
      openingCenterX + sideSign * (openingWidth / 2 - 0.035),
      (sillY + windowTopY) / 2,
      frontWallZ + 0.005,
      { r: 0.006 },
    );
  builder.box(
    glassMaterial,
    openingWidth - 0.12,
    windowTopY - sillY - 0.08,
    0.008,
    openingCenterX,
    (sillY + windowTopY) / 2 - 0.02,
    frontWallZ + 0.005,
    { r: 0 },
  );
  builder.box(galvanizedMaterial, openingWidth - 0.06, 0.22, 0.004, openingCenterX, baseY + 0.14, frontWallZ + 0.027, {
    r: 0,
  });
  builder.box(galvanizedMaterial, 0.03, 0.14, 0.02, frameStartX + 0.09, 1.05, frontWallZ + 0.035, { r: 0.004 });
  builder.bar(
    galvanizedMaterial,
    [frameStartX + 0.09, 1, frontWallZ + 0.06],
    [frameStartX + 0.2, 1, frontWallZ + 0.06],
    0.009,
    { caps: true },
  );
  for (let hingeY of [0.4, 1.75])
    builder.cyl(galvanizedMaterial, 0.012, 0.012, 0.1, frameEndX + 0.002, hingeY, frontWallZ + 0.03, { seg: 6 });
  builder.box(darkSteelMaterial, 0.9, 0.03, 0.3, openingCenterX, 0.105, halfDepth + 0.15, { r: 0.006 });
  builder.box(wallMaterial, boothWidth + 0.36, 0.1, boothDepth + 0.4, 0, wallTopY + 0.05, 0, {
    r: 0.02,
    col: (posX, posY, posZ) => {
      let shade = 0.72 + 0.2 * noise2D(posX * 1.5, posZ * 1.5 + noiseSeed);
      return [shade, shade, shade * 0.97];
    },
  });
  builder.box(darkSteelMaterial, boothWidth + 0.3, 0.03, boothDepth + 0.34, 0, wallTopY + 0.112, 0, { r: 0.01 });
  for (let sideSign of [-1, 1])
    builder.box(
      galvanizedMaterial,
      boothWidth + 0.36,
      0.06,
      0.08,
      0,
      wallTopY - 0.005,
      sideSign * (halfDepth + 0.2 + 0.03),
      { r: 0.012 },
    );
  builder.tube(
    galvanizedMaterial,
    [
      [-halfWidth - 0.16, wallTopY - 0.03, halfDepth + 0.23],
      [-halfWidth - 0.1, wallTopY - 0.2, halfDepth + 0.1],
      [-halfWidth - 0.03, wallTopY - 0.4, halfDepth + 0.03],
      [-halfWidth - 0.03, 0.2, halfDepth + 0.03],
      [-halfWidth - 0.1, 0.06, halfDepth + 0.1],
    ],
    0.03,
    { seg: 6, tension: 0.2 },
  );
  let cabinetX = -halfWidth - 0.17;
  builder.box(wallMaterial, 0.3, 0.52, 0.78, cabinetX, 0.62, -0.25, { r: 0.02 });
  builder.add(
    wallMaterial,
    transformGeometryInPlace(buildRoundedRectFace(0.44, 0.44, 6), cabinetX - 0.151, 0.62, -0.14, [
      0,
      -quaysidePiAngle / 2,
      0,
    ]),
    [0.06, 0.06, 0.06],
  );
  for (let slatIndex = -3; slatIndex <= 3; slatIndex++)
    builder.add(
      darkSteelMaterial,
      transformGeometryInPlace(
        boxGeometry(0.006, 0.008, Math.sqrt(0.22 * 0.22 - (slatIndex * 0.06) ** 2) * 2),
        cabinetX - 0.154,
        0.62 + slatIndex * 0.06,
        -0.14,
      ),
    );
  builder.cyl(darkSteelMaterial, 0.05, 0.05, 0.012, cabinetX - 0.156, 0.62, -0.14, {
    seg: 8,
    rot: [0, 0, quaysidePiAngle / 2],
  });
  for (let beamZ of [-0.55, 0.05])
    builder.beam(darkSteelMaterial, [-halfWidth, 0.32, beamZ], [cabinetX - 0.1, 0.34, beamZ], 0.03, 0.03, { r: 0 });
  builder.tube(
    builder.M('rubber'),
    [
      [cabinetX + 0.05, 0.86, 0.14],
      [cabinetX + 0.06, 1, 0.2],
      [-halfWidth - 0.02, 1.25, 0.24],
      [-halfWidth - 0.02, 2.2, 0.24],
    ],
    0.014,
    { seg: 5 },
  );
  builder.add(
    builder.M('floor_epoxy'),
    transformGeometryInPlace(duplicateWorldScaledPlane(boothWidth - 0.1, boothDepth - 0.1), 0, 0.122, 0, [
      -quaysidePiAngle / 2,
      0,
      0,
    ]),
  );
  builder.box(darkWoodMaterial, 0.6, 0.04, boothDepth - 0.3, -halfWidth + 0.4, 0.76, 0, { r: 0.008 });
  for (let legZ of [-0.85, 0.85])
    builder.box(darkSteelMaterial, 0.5, 0.64, 0.03, -halfWidth + 0.4, 0.44, legZ, { r: 0.005 });
  builder.box(blackPolymerMaterial, 0.05, 0.32, 0.5, -halfWidth + 0.3, 1.02, -0.3, { r: 0.01, rot: [0, 0.25, 0] });
  builder.add(
    game.mats.emissive(9418984, 1.6),
    transformGeometryInPlace(createPlaneGeometry(0.45, 0.27), -halfWidth + 0.3 + 0.027, 1.02, -0.3 - 0.007, [
      0,
      quaysidePiAngle / 2 + 0.25,
      0,
    ]),
    null,
    true,
  );
  builder.box(blackPolymerMaterial, 0.05, 0.1, 0.06, -halfWidth + 0.28, 0.83, -0.3, { r: 0.008 });
  builder.box(blackPolymerMaterial, 0.18, 0.015, 0.22, -halfWidth + 0.28, 0.787, -0.3, { r: 0.004 });
  builder.box(blackPolymerMaterial, 0.14, 0.02, 0.42, -halfWidth + 0.52, 0.79, -0.25, { r: 0.004 });
  builder.box(blackPolymerMaterial, 0.46, 0.07, 0.46, -halfWidth + 1, 0.5, -0.2, { r: 0.02, rot: [0, 0.3, 0] });
  builder.box(blackPolymerMaterial, 0.07, 0.55, 0.42, -halfWidth + 1.22, 0.86, -0.13, {
    r: 0.02,
    rot: [0, 0.3, -0.12],
  });
  builder.cyl(darkSteelMaterial, 0.025, 0.025, 0.36, -halfWidth + 1, 0.3, -0.2, { seg: 6 });
  for (let spokeIndex = 0; spokeIndex < 5; spokeIndex++) {
    let spokeAngle = spokeIndex * quaysidePiAngle * 0.4;
    builder.beam(
      darkSteelMaterial,
      [-halfWidth + 1, 0.16, -0.2],
      [-halfWidth + 1 + Math.cos(spokeAngle) * 0.26, 0.14, -0.2 + Math.sin(spokeAngle) * 0.26],
      0.03,
      0.025,
      {
        r: 0,
      },
    );
  }
  builder.box(darkSteelMaterial, 0.2, 0.07, 0.1, openingCenterX, windowTopY + 0.19, halfDepth + 0.03, { r: 0.012 });
  builder.add(
    game.mats.emissive(16767398, options.on === false ? 0.02 : 5),
    transformGeometryInPlace(createPlaneGeometry(0.17, 0.05), openingCenterX, windowTopY + 0.152, halfDepth + 0.035, [
      quaysidePiAngle / 2,
      0,
      0,
    ]),
    null,
    true,
  );
  builder.decal(
    getCachedLabel(game, 'GATE CONTROL', { color: 'black', font: 'stencil', distress: 0.2 }),
    0.1,
    -0.45,
    (wallTopY + windowTopY) / 2,
    halfDepth - 0.003,
    null,
    0.9,
  );
  builder.decal(getCachedDecal(game, 'berth4'), 0.34, halfWidth - 0.003, 0.56, 0.3, [0, quaysidePiAngle / 2, 0]);
  builder.decal(getCachedDecal(game, 'no_entry'), 0.2, openingCenterX, 0.72, frontWallZ + 0.0265, null);
  builder.decal(getCachedDecal(game, 'grime_streak'), 0.7, -0.6, 0.55, halfDepth - 0.003, null, 0.3);
  builder.decal(
    getCachedDecal(game, 'rust_run'),
    0.6,
    -halfWidth + 0.003 - 0,
    0.6,
    0.55,
    [0, -quaysidePiAngle / 2, 0],
    0.25,
  );
  let group = builder.group();
  return (
    (group.userData.lamps = [
      { pos: [openingCenterX, windowTopY + 0.14, halfDepth + 0.04], dir: [0, -1, 0.2], color: 16767398 },
    ]),
    tagPropGroup(group, 'guard_booth', propSize('guard_booth'), [
      { min: [-halfWidth, 0, -halfDepth], max: [halfWidth, 2.54, halfDepth], surface: 'metal' },
    ])
  );
}
function buildGateArm(game, options = {}) {
  let builder = new PropBuilder(game),
    openFraction = THREE.MathUtils.clamp(options.open || 0, 0, 1),
    orangePaintMaterial = builder.M('paint_orange', { vertexColors: true }),
    whitePaintMaterial = builder.M('paint_white'),
    redPaintMaterial = builder.M('paint_red'),
    darkSteelMaterial = builder.M('steel_dark'),
    galvanizedMaterial = builder.M('steel_galv'),
    yellowPaintMaterial = builder.M('paint_yellow'),
    motorX = -2.5 + 0.19,
    pivotHeight = 0.92;
  builder.box(builder.M('concrete'), 0.5, 0.06, 0.46, motorX, 0.03, 0, { r: 0.015 });
  builder.box(orangePaintMaterial, 0.36, 1, 0.3, motorX, 0.56, 0, {
    r: 0.02,
    col: (posX, posY) => {
      let shade = 0.6 + 0.4 * smootherstep(0.05, 0.5, posY);
      return [shade, shade, shade];
    },
  });
  builder.box(darkSteelMaterial, 0.4, 0.04, 0.34, motorX, 1.075, 0, { r: 0.012 });
  builder.box(orangePaintMaterial, 0.3, 0.6, 0.012, motorX, 0.5, 0.151, { r: 0.004, col: [0.9, 0.9, 0.9] });
  builder.cyl(galvanizedMaterial, 0.012, 0.012, 0.016, motorX + 0.1, 0.5, 0.16, {
    seg: 6,
    rot: [quaysidePiAngle / 2, 0, 0],
  });
  builder.decal(getCachedDecal(game, 'hazard_general'), 0.14, motorX, 0.9, 0.153, null);
  builder.decal(getCachedDecal(game, 'caution_stripes'), 0.08, motorX, 0.12, 0.153, null, 0.34);
  builder.cyl(darkSteelMaterial, 0.03, 0.03, 0.05, motorX, 1.12, 0, { seg: 8 });
  builder.add(
    game.mats.emissive(16734750, 2.2),
    transformGeometryInPlace(cylinderGeometry(0.026, 0.026, 0.045, 8), motorX, 1.165, 0),
    null,
    true,
  );
  builder.push(composeTransformMatrix(motorX, pivotHeight, 0, [0, 0, openFraction * 1.48]));
  builder.cyl(darkSteelMaterial, 0.075, 0.075, 0.36, 0, 0, 0, { seg: 10, rot: [quaysidePiAngle / 2, 0, 0] });
  for (let sideSign of [-1, 1])
    builder.box(darkSteelMaterial, 0.62, 0.11, 0.012, 0.05, 0, sideSign * 0.175, { r: 0.004 });
  builder.box(darkSteelMaterial, 0.3, 0.16, 0.3, -0.33, -0.02, 0, { r: 0.02 });
  let armLength = 4.62,
    stripeOffsetX = 0.12,
    stripeCount = 9,
    stripeSegmentLength = armLength / stripeCount;
  for (let stripeIndex = 0; stripeIndex < stripeCount; stripeIndex++)
    builder.box(
      stripeIndex % 2 ? whitePaintMaterial : redPaintMaterial,
      stripeSegmentLength + 0.001,
      0.1 - stripeIndex * 0.003,
      0.05,
      stripeOffsetX + stripeSegmentLength * (stripeIndex + 0.5),
      0,
      0,
      { r: 0.008 },
    );
  builder.box(darkSteelMaterial, 0.03, 0.11, 0.06, stripeOffsetX + armLength + 0.012, 0, 0, { r: 0.008 });
  builder.add(
    game.mats.emissive(16722450, 1.5),
    transformGeometryInPlace(boxGeometry(0.05, 0.03, 0.054), stripeOffsetX + armLength - 0.5, 0.058, 0),
    null,
    true,
  );
  builder.pop();
  let counterweightX = 2.5 - 0.1;
  builder.box(builder.M('concrete'), 0.3, 0.05, 0.3, counterweightX, 0.025, 0, { r: 0.012 });
  builder.cyl(yellowPaintMaterial, 0.04, 0.04, 0.8, counterweightX, 0.45, 0, { seg: 8 });
  builder.box(yellowPaintMaterial, 0.14, 0.02, 0.16, counterweightX, 0.855, 0, { r: 0.005 });
  for (let sideSign of [-1, 1])
    builder.box(yellowPaintMaterial, 0.14, 0.14, 0.014, counterweightX, 0.93, sideSign * 0.073, { r: 0.004 });
  builder.cyl(galvanizedMaterial, 0.07, 0.07, 0.01, counterweightX, 0.055, 0, { seg: 8 });
  let colliders = [
    { min: [motorX - 0.2, 0, -0.17], max: [motorX + 0.2, 1.1, 0.17], surface: 'metal' },
    { min: [counterweightX - 0.07, 0, -0.08], max: [counterweightX + 0.07, 1, 0.08], surface: 'metal' },
  ];
  return (
    openFraction < 0.5 &&
      colliders.push({
        min: [motorX, pivotHeight - 0.07, -0.04],
        max: [counterweightX, pivotHeight + 0.07, 0.04],
        surface: 'metal',
      }),
    tagPropGroup(builder.group(), 'gate_arm', propSize('gate_arm'), colliders)
  );
}
function buildMooringBollard(game, options = {}) {
  let builder = new PropBuilder(game),
    noiseSeed = (options.seed | 0) * 2.1,
    darkSteelMaterial = builder.M('steel_dark', { vertexColors: true }),
    rustySteelMaterial = builder.M('steel_rust'),
    bollardColorAt = (posX, posY, posZ) => {
      let bandFactor = smootherstep(0.3, 0.4, posY) * smootherstep(0.47, 0.4, posY),
        shade = 0.75 + 0.4 * noise2D(posX * 6 + noiseSeed, posZ * 6 + posY * 4) + bandFactor * 0.9;
      return [shade, shade * 0.97, shade * 0.93];
    };
  builder.defCol.set(darkSteelMaterial, bollardColorAt);
  builder.cyl(darkSteelMaterial, 0.34, 0.35, 0.045, 0, 0.0225, 0, { seg: 20 });
  builder.cyl(rustySteelMaterial, 0.37, 0.37, 0.006, 0, 0.003, 0, { seg: 20 });
  for (let boltIndex = 0; boltIndex < 6; boltIndex++) {
    let boltAngle = (boltIndex * quaysidePiAngle) / 3 + 0.3;
    builder.cyl(
      rustySteelMaterial,
      0.026,
      0.026,
      0.03,
      Math.cos(boltAngle) * 0.285,
      0.058,
      Math.sin(boltAngle) * 0.285,
      { seg: 6, flat: true },
    );
    builder.cyl(
      rustySteelMaterial,
      0.013,
      0.013,
      0.022,
      Math.cos(boltAngle) * 0.285,
      0.08,
      Math.sin(boltAngle) * 0.285,
      { seg: 6 },
    );
  }
  builder.add(
    darkSteelMaterial,
    latheGeometry(
      [
        [0.25, 0.045],
        [0.21, 0.08],
        [0.165, 0.16],
        [0.145, 0.27],
        [0.15, 0.36],
        [0.17, 0.43],
        [0.19, 0.5],
        [0.17, 0.57],
        [0.1, 0.6],
        [0, 0.602],
      ],
      18,
    ),
  );
  builder.cyl(darkSteelMaterial, 0.105, 0.115, 0.5, 0, 0.485, 0, {
    seg: 14,
    open: true,
    rot: [0, 0, quaysidePiAngle / 2],
  });
  for (let sideSign of [-1, 1]) {
    let endCap = sphereGeometry(0.108, 14, 8);
    endCap.scale(0.55, 1, 1);
    builder.add(darkSteelMaterial, transformGeometryInPlace(endCap, sideSign * 0.25, 0.485, 0));
    builder.cyl(darkSteelMaterial, 0.125, 0.125, 0.03, sideSign * 0.235, 0.485, 0, {
      seg: 14,
      rot: [0, 0, quaysidePiAngle / 2],
    });
  }
  return tagPropGroup(builder.group(), 'bollard_mooring', propSize('bollard_mooring'), [
    { min: [-0.3, 0, -0.22], max: [0.3, 0.6, 0.22], surface: 'metal' },
  ]);
}
function buildBollardPost(game, options = {}) {
  let builder = new PropBuilder(game),
    noiseSeed = (options.seed | 0) * 1.7,
    yellowPaintMaterial = builder.M('paint_yellow', { vertexColors: true }),
    galvanizedMaterial = builder.M('steel_galv'),
    postRadius = 0.083,
    isBandAt = (heightFraction) =>
      (heightFraction > 0.6 && heightFraction < 0.69) || (heightFraction > 0.78 && heightFraction < 0.87),
    stationHeights = [0.012, 0.3, 0.6, 0.6001, 0.69, 0.6901, 0.78, 0.7801, 0.87, 0.8701, 0.955];
  for (let stationIndex = 0; stationIndex < stationHeights.length - 1; stationIndex++) {
    let stationY = stationHeights[stationIndex],
      nextStationY = stationHeights[stationIndex + 1];
    if (nextStationY - stationY < 0.001) continue;
    let isBlackBand = isBandAt((stationY + nextStationY) / 2);
    builder.cyl(
      yellowPaintMaterial,
      postRadius,
      postRadius,
      nextStationY - stationY,
      0,
      (stationY + nextStationY) / 2,
      0,
      {
        seg: 14,
        open: true,
        col: (posX, posY, posZ) => {
          if (isBlackBand) return [0.05, 0.05, 0.05];
          let shade =
            (0.55 + 0.45 * smootherstep(0, 0.35, posY)) *
            (0.9 + 0.2 * noise2D(posX * 30 + noiseSeed, posY * 6 + posZ * 30));
          return [shade, shade * 0.97, shade * 0.9];
        },
      },
    );
  }
  let capGeometry = sphereGeometry(postRadius, 14, 5, quaysidePiAngle * 2, 0, quaysidePiAngle / 2);
  capGeometry.scale(1, 0.55, 1);
  builder.add(yellowPaintMaterial, transformGeometryInPlace(capGeometry, 0, 0.955, 0), [0.95, 0.93, 0.88]);
  builder.cyl(galvanizedMaterial, 0.085, 0.085, 0.012, 0, 0.006, 0, { seg: 4, rot: [0, quaysidePiAngle / 4, 0] });
  builder.box(galvanizedMaterial, 0.17, 0.012, 0.17, 0, 0.006, 0, { r: 0.004 });
  for (let xSign of [-1, 1])
    for (let zSign of [-1, 1])
      builder.cyl(galvanizedMaterial, 0.011, 0.011, 0.012, xSign * 0.066, 0.017, zSign * 0.066, { seg: 6 });
  return (
    builder.cyl(yellowPaintMaterial, postRadius + 0.006, postRadius + 0.006, 0.02, 0, 0.022, 0, {
      seg: 14,
      open: true,
      col: [0.5, 0.48, 0.42],
    }),
    tagPropGroup(builder.group(), 'bollard_post', propSize('bollard_post'), [
      { min: [-0.085, 0, -0.085], max: [0.085, 1, 0.085], surface: 'metal' },
    ])
  );
}
var signPostSymbolDecals = ['hazard_general', 'no_entry', 'hazard_voltage', 'berth4', 'arrow', 'hazard_flammable'],
  signPostTextMessages = [
    'AUTHORISED PERSONNEL ONLY',
    'NO PEDESTRIANS',
    'HI-VIS AND HELMET',
    'AUTOMATED VEHICLES',
    'KEEP CLEAR',
  ];
function buildSignPost(game, options = {}) {
  let builder = new PropBuilder(game),
    seed = options.seed | 0,
    galvanizedMaterial = builder.M('steel_galv'),
    plateMaterial = builder.M('aluminium'),
    whitePaintMaterial = builder.M('paint_white'),
    yellowPaintMaterial = builder.M('paint_yellow'),
    symbolDecalId = signPostSymbolDecals.includes(options.sign)
      ? options.sign
      : signPostSymbolDecals[seed % signPostSymbolDecals.length];
  builder.box(builder.M('concrete'), 0.3, 0.07, 0.3, 0, 0.03, 0, { r: 0.015 });
  builder.box(galvanizedMaterial, 0.05, 2.38, 0.05, 0, 1.2, 0, { r: 0.006 });
  builder.box(galvanizedMaterial, 0.058, 0.012, 0.058, 0, 2.395, 0, { r: 0.004 });
  builder.box(galvanizedMaterial, 0.13, 0.012, 0.13, 0, 0.07, 0, { r: 0.003 });
  let tiltAngle = ((seed % 5) - 2) * 0.006;
  builder.push(composeTransformMatrix(0, 0, 0, [0, 0, tiltAngle]));
  builder.box(plateMaterial, 0.6, 0.6, 0.004, 0, 2.02, 0.031, { r: 0.0015 });
  builder.box(
    symbolDecalId.startsWith('hazard') ? yellowPaintMaterial : whitePaintMaterial,
    0.58,
    0.58,
    0.002,
    0,
    2.02,
    0.034,
    { r: 8e-4 },
  );
  builder.decal(getCachedDecal(game, symbolDecalId), 0.5, 0, 2.02, 0.0362, null, 0.5);
  builder.box(plateMaterial, 0.6, 0.22, 0.004, 0, 1.56, 0.031, { r: 0.0015 });
  builder.box(whitePaintMaterial, 0.58, 0.2, 0.002, 0, 1.56, 0.034, { r: 8e-4 });
  builder.decal(
    getCachedLabel(game, options.text || signPostTextMessages[seed % signPostTextMessages.length], {
      color: 'black',
      font: 'sans',
      distress: 0.15,
    }),
    0.07,
    0,
    1.56,
    0.0362,
    null,
    0.52,
  );
  for (let bracketY of [1.85, 2.2, 1.56]) {
    builder.box(galvanizedMaterial, 0.5, 0.03, 0.012, 0, bracketY, 0.024, { r: 0 });
    builder.box(galvanizedMaterial, 0.09, 0.04, 0.07, 0, bracketY, -0.002, { r: 0.004 });
  }
  for (let [boltX, boltY] of [
    [-0.26, 2.28],
    [0.26, 2.28],
    [-0.26, 1.76],
    [0.26, 1.76],
  ])
    builder.cyl(galvanizedMaterial, 0.008, 0.008, 0.004, boltX, boltY, 0.0365, {
      seg: 6,
      rot: [quaysidePiAngle / 2, 0, 0],
    });
  return (
    builder.pop(),
    tagPropGroup(builder.group(), 'sign_post', propSize('sign_post'), [
      { min: [-0.03, 0, -0.03], max: [0.03, 2.4, 0.03], surface: 'metal' },
      { min: [-0.3, 1.44, 0.02], max: [0.3, 2.33, 0.04], surface: 'metal', bulletOnly: true },
    ])
  );
}
function buildFloodlightStand(game, options = {}) {
  let builder = new PropBuilder(game),
    seed = options.seed | 0,
    random = seededRandom(seed + 3),
    yellowPaintMaterial = builder.M('paint_yellow'),
    darkSteelMaterial = builder.M('steel_dark'),
    aluminiumMaterial = builder.M('aluminium'),
    rubberMaterial = builder.M('rubber'),
    lampMaterial = game.mats.emissive(16773596, options.on === false ? 0.02 : 10);
  builder.cyl(aluminiumMaterial, 0.021, 0.021, 1.1, 0, 0.75, 0, { seg: 8, open: true });
  builder.cyl(aluminiumMaterial, 0.016, 0.016, 0.9, 0, 1.6, 0, { seg: 8, open: true });
  builder.cyl(darkSteelMaterial, 0.03, 0.03, 0.06, 0, 1.3, 0, { seg: 8 });
  builder.bar(darkSteelMaterial, [0.03, 1.3, 0], [0.085, 1.3, 0], 0.008, { caps: true });
  builder.box(darkSteelMaterial, 0.02, 0.03, 0.05, 0.09, 1.3, 0, { r: 0.005 });
  builder.cyl(darkSteelMaterial, 0.032, 0.032, 0.07, 0, 0.82, 0, { seg: 8 });
  builder.cyl(darkSteelMaterial, 0.03, 0.03, 0.05, 0, 0.36, 0, { seg: 8 });
  for (let legIndex = 0; legIndex < 3; legIndex++) {
    let legAngle = (legIndex * quaysidePiAngle * 2) / 3 + 0.5,
      cosAngle = Math.cos(legAngle),
      sinAngle = Math.sin(legAngle);
    builder.bar(
      aluminiumMaterial,
      [cosAngle * 0.035, 0.82, sinAngle * 0.035],
      [cosAngle * 0.5, 0.025, sinAngle * 0.5],
      0.013,
      { seg: 6 },
    );
    builder.bar(
      aluminiumMaterial,
      [cosAngle * 0.03, 0.36, sinAngle * 0.03],
      [cosAngle * 0.3, 0.37, sinAngle * 0.3],
      0.008,
      { seg: 5 },
    );
    builder.add(
      rubberMaterial,
      transformGeometryInPlace(sphereGeometry(0.028, 8, 5), cosAngle * 0.5, 0.02, sinAngle * 0.5),
    );
  }
  builder.box(darkSteelMaterial, 0.05, 0.04, 0.72, 0, 2.03, 0, { r: 0.008 });
  for (let sideSign of [-1, 1]) {
    builder.push(composeTransformMatrix(0.03, 2.03, sideSign * 0.2, [0, sideSign * -0.12, 0]));
    builder.push(composeTransformMatrix(0, 0, 0, [0, 0, -0.22]));
    builder.box(yellowPaintMaterial, 0.075, 0.24, 0.32, 0.06, 0.02, 0, { r: 0.012 });
    builder.add(
      lampMaterial,
      transformGeometryInPlace(createPlaneGeometry(0.28, 0.2), 0.0985, 0.02, 0, [0, quaysidePiAngle / 2, 0]),
      null,
      true,
    );
    builder.box(darkSteelMaterial, 0.012, 0.25, 0.012, 0.1, 0.02, 0.157, { r: 0 });
    builder.box(darkSteelMaterial, 0.012, 0.25, 0.012, 0.1, 0.02, -0.157, { r: 0 });
    builder.box(darkSteelMaterial, 0.012, 0.012, 0.33, 0.1, 0.143, 0, { r: 0 });
    builder.box(darkSteelMaterial, 0.012, 0.012, 0.33, 0.1, -0.103, 0, { r: 0 });
    for (let louverIndex = -3; louverIndex <= 3; louverIndex++)
      builder.add(
        darkSteelMaterial,
        transformGeometryInPlace(boxGeometry(0.035, 0.2, 0.006), 0.008, 0.02, louverIndex * 0.043),
      );
    builder.tube(
      yellowPaintMaterial,
      [
        [0.05, 0.14, -0.1],
        [0.05, 0.2, -0.06],
        [0.05, 0.2, 0.06],
        [0.05, 0.14, 0.1],
      ],
      0.008,
      { seg: 5 },
    );
    builder.pop();
    builder.pop();
  }
  let cableAngle = random() * quaysidePiAngle * 2,
    cosAngle = Math.cos(cableAngle),
    sinAngle = Math.sin(cableAngle);
  builder.tube(
    rubberMaterial,
    [
      [0, 2, 0.03],
      [-0.03, 1.7, 0.04],
      [0.035, 1.25, 0.02],
      [-0.03, 0.9, 0.03],
      [0.05, 0.5, 0.06],
      [0.12, 0.08, 0.1],
      [0.25, 0.012, 0.16],
      [0.3 + cosAngle * 0.3, 0.012, 0.2 + sinAngle * 0.3],
      [0.2 + cosAngle * 0.75 - sinAngle * 0.2, 0.012, 0.1 + sinAngle * 0.75 + cosAngle * 0.2],
      [cosAngle * 1.2, 0.012, sinAngle * 1.2],
    ],
    0.011,
    { seg: 5 },
  );
  builder.box(yellowPaintMaterial, 0.09, 0.05, 0.06, cosAngle * 1.24, 0.026, sinAngle * 1.24, {
    r: 0.01,
    rot: [0, -cableAngle, 0],
  });
  let group = builder.group();
  return (
    (group.userData.lamps = [{ pos: [0.14, 2.03, 0], dir: [0.976, -0.218, 0], color: 16773596 }]),
    tagPropGroup(group, 'floodlight_stand', propSize('floodlight_stand'), [
      { min: [-0.12, 0, -0.12], max: [0.12, 2.2, 0.12], surface: 'metal' },
    ])
  );
}
var duplicatePropSize = (propId) => propSizes[propId].slice(0, 3),
  yardPiAngle = Math.PI;
function buildMetalStairs(
  game,
  // No effect today: the options bag is accepted from the prop registry but never read inside
  // buildMetalStairs (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  options = {},
) {
  let builder = new PropBuilder(game),
    diamondPlateMaterial = builder.M('diamond_plate'),
    darkSteelMaterial = builder.M('steel_dark'),
    yellowPaintMaterial = builder.M('paint_yellow'),
    galvanizedMaterial = builder.M('steel_galv'),
    stepCount = 12,
    riserHeight = 0.2,
    treadDepth = 0.2,
    runStartX = -1.5,
    halfWidth = 0.5,
    stairEndX = runStartX + stepCount * treadDepth,
    colliders = [];
  for (let stepIndex = 0; stepIndex < stepCount; stepIndex++) {
    let treadHeight = (stepIndex + 1) * riserHeight,
      stepX = runStartX + stepIndex * treadDepth;
    builder.box(diamondPlateMaterial, 0.25, 0.03, 0.9, stepX + 0.125, treadHeight - 0.015, 0, { r: 0.005 });
    builder.box(yellowPaintMaterial, 0.035, 0.034, 0.9, stepX + 0.016, treadHeight - 0.015, 0, { r: 0.006 });
    for (let sideSign of [-1, 1])
      builder.box(darkSteelMaterial, 0.2, 0.05, 0.01, stepX + 0.13, treadHeight - 0.05, sideSign * 0.452, { r: 0 });
    colliders.push({
      min: [stepX, 0, -halfWidth],
      max: [stepX + treadDepth, treadHeight, halfWidth],
      surface: 'metal',
    });
  }
  for (let sideSign of [-1, 1]) {
    builder.beam(
      darkSteelMaterial,
      [runStartX + 0.07, 0.13, sideSign * 0.465],
      [stairEndX + 0.04, 2.5, sideSign * 0.465],
      0.24,
      0.014,
      { r: 0.004 },
    );
    builder.box(galvanizedMaterial, 0.3, 0.012, 0.12, runStartX + 0.06, 0.006, sideSign * 0.465, { r: 0 });
    for (let boltOffset of [-0.08, 0.1])
      builder.cyl(galvanizedMaterial, 0.012, 0.012, 0.02, runStartX + 0.06 + boltOffset, 0.02, sideSign * 0.5, {
        seg: 6,
      });
  }
  let landingHeight = (stepCount + 1) * riserHeight;
  builder.box(diamondPlateMaterial, 0.64, 0.035, 0.96, stairEndX + 0.3, landingHeight - 0.0175, 0, { r: 0.005 });
  builder.box(yellowPaintMaterial, 0.035, 0.038, 0.96, stairEndX + 0.016, landingHeight - 0.0175, 0, { r: 0.006 });
  for (let sideSign of [-1, 1])
    builder.box(darkSteelMaterial, 0.66, 0.16, 0.06, stairEndX + 0.3, landingHeight - 0.115, sideSign * 0.47, {
      r: 0.008,
    });
  builder.box(darkSteelMaterial, 0.06, 0.16, 0.96, 1.47, landingHeight - 0.115, 0, { r: 0.008 });
  builder.box(darkSteelMaterial, 0.06, 0.12, 0.9, stairEndX + 0.02, landingHeight - 0.1, 0, { r: 0.008 });
  for (let sideSign of [-1, 1]) {
    builder.box(
      darkSteelMaterial,
      0.08,
      landingHeight - 0.19,
      0.08,
      1.44,
      (landingHeight - 0.19) / 2,
      sideSign * 0.45,
      { r: 0.008 },
    );
    builder.box(galvanizedMaterial, 0.18, 0.012, 0.18, 1.44, 0.006, sideSign * 0.45, { r: 0 });
    builder.beam(
      darkSteelMaterial,
      [1.44, 1.5, sideSign * 0.45],
      [stairEndX + 0.1, landingHeight - 0.2, sideSign * 0.45],
      0.05,
      0.05,
      { r: 0.006 },
    );
  }
  builder.beam(darkSteelMaterial, [1.44, 0.15, -0.42], [1.44, 2.2, 0.42], 0.045, 0.008, { r: 0 });
  builder.beam(darkSteelMaterial, [1.44, 0.15, 0.42], [1.44, 2.2, -0.42], 0.045, 0.008, { r: 0 });
  builder.box(darkSteelMaterial, 0.06, 0.06, 0.82, 1.44, 1.2, 0, { r: 0.006 });
  colliders.push({
    min: [stairEndX, landingHeight - 0.2, -halfWidth],
    max: [1.5, landingHeight, halfWidth],
    surface: 'metal',
  });
  for (let sideSign of [-1, 1])
    colliders.push({
      min: [1.4, 0, sideSign * 0.45 - 0.04],
      max: [1.48, landingHeight - 0.2, sideSign * 0.45 + 0.04],
      surface: 'metal',
    });
  let handrailHeightAt = (positionX) => ((positionX - runStartX) / treadDepth) * riserHeight + riserHeight;
  for (let sideSign of [-1, 1]) {
    let railZ = sideSign * 0.485,
      postStations = [
        [runStartX + 0.1, handrailHeightAt(runStartX + 0.1)],
        [runStartX + 0.9, handrailHeightAt(runStartX + 0.9) - 0.1],
        [runStartX + 1.7, handrailHeightAt(runStartX + 1.7) - 0.1],
        [stairEndX + 0.03, landingHeight],
        [1.47, landingHeight],
      ];
    for (let [postX, postY] of postStations) {
      builder.bar(yellowPaintMaterial, [postX, postY - 0.12, railZ], [postX, postY + 1, railZ], 0.019, { seg: 7 });
      builder.box(darkSteelMaterial, 0.07, 0.1, 0.012, postX, postY - 0.1, railZ - sideSign * 0.012, { r: 0 });
    }
    for (let railLevel of [1, 0.52]) {
      let railRadius = railLevel === 1 ? 0.021 : 0.016;
      builder.bar(
        yellowPaintMaterial,
        [postStations[0][0], postStations[0][1] + railLevel, railZ],
        [postStations[3][0], postStations[3][1] + railLevel, railZ],
        railRadius,
        { seg: 7 },
      );
      builder.bar(
        yellowPaintMaterial,
        [postStations[3][0], postStations[3][1] + railLevel, railZ],
        [postStations[4][0], postStations[4][1] + railLevel, railZ],
        railRadius,
        { seg: 7 },
      );
      builder.add(
        yellowPaintMaterial,
        transformGeometryInPlace(
          sphereGeometry(railRadius * 1.05, 7, 5),
          postStations[3][0],
          postStations[3][1] + railLevel,
          railZ,
        ),
      );
      builder.add(
        yellowPaintMaterial,
        transformGeometryInPlace(
          sphereGeometry(railRadius * 1.05, 7, 5),
          postStations[0][0],
          postStations[0][1] + railLevel,
          railZ,
        ),
      );
      builder.add(
        yellowPaintMaterial,
        transformGeometryInPlace(
          sphereGeometry(railRadius * 1.05, 7, 5),
          postStations[4][0],
          postStations[4][1] + railLevel,
          railZ,
        ),
      );
    }
    builder.box(darkSteelMaterial, 0.6, 0.1, 0.008, stairEndX + 0.3, landingHeight + 0.05, sideSign * 0.476, { r: 0 });
    colliders.push({
      min: [stairEndX, landingHeight, railZ - 0.03],
      max: [1.5, landingHeight + 1.02, railZ + 0.03],
      surface: 'metal',
    });
  }
  return tagPropGroup(builder.group(), 'stairs_metal', duplicatePropSize('stairs_metal'), colliders);
}
function buildCatwalk(game, options = {}) {
  let builder = new PropBuilder(game),
    darkSteelMaterial = builder.M('steel_dark'),
    yellowPaintMaterial = builder.M('paint_yellow'),
    galvanizedMaterial = builder.M('steel_galv'),
    railOption = options.rails || 'both',
    railSides = railOption === 'both' ? [-1, 1] : railOption === 'left' ? [-1] : railOption === 'right' ? [1] : [],
    deckHeight = 0.05;
  for (let grateZ = -0.51; grateZ <= 0.511; grateZ += 0.034)
    builder.add(
      galvanizedMaterial,
      transformGeometryInPlace(boxGeometry(2.98, 0.03, 0.004), 0, deckHeight - 0.015, grateZ),
    );
  for (let grateX = -1.45; grateX <= 1.451; grateX += 0.1)
    builder.add(
      galvanizedMaterial,
      transformGeometryInPlace(boxGeometry(0.006, 0.006, 1.04), grateX, deckHeight - 0.004, 0),
    );
  for (let sideSign of [-1, 1]) {
    builder.add(
      galvanizedMaterial,
      transformGeometryInPlace(boxGeometry(2.99, 0.032, 0.005), 0, deckHeight - 0.016, sideSign * 0.525),
    );
    builder.add(
      galvanizedMaterial,
      transformGeometryInPlace(boxGeometry(0.005, 0.032, 1.05), sideSign * 1.493, deckHeight - 0.016, 0),
    );
  }
  for (let sideSign of [-1, 1])
    builder.box(darkSteelMaterial, 3, 0.18, 0.06, 0, deckHeight - 0.09, sideSign * 0.565, { r: 0.008 });
  for (let joistX of [-1.45, -0.5, 0.5, 1.45])
    builder.box(darkSteelMaterial, 0.05, 0.1, 1.08, joistX, deckHeight - 0.085, 0, { r: 0.006 });
  let colliders = [{ min: [-1.5, deckHeight - 0.08, -0.6], max: [1.5, deckHeight, 0.6], surface: 'metal' }];
  for (let sideSign of railSides) {
    let railZ = sideSign * 0.565;
    builder.box(darkSteelMaterial, 3, 0.1, 0.008, 0, deckHeight + 0.05, sideSign * 0.535, { r: 0 });
    for (let postX of [-1.42, 0, 1.42]) {
      builder.box(yellowPaintMaterial, 0.045, 1.07, 0.045, postX, deckHeight + 0.52, railZ, { r: 0.006 });
      builder.box(darkSteelMaterial, 0.09, 0.012, 0.09, postX, deckHeight + 0.006, railZ, { r: 0 });
    }
    builder.bar(yellowPaintMaterial, [-1.5, deckHeight + 1.05, railZ], [1.5, deckHeight + 1.05, railZ], 0.021, {
      seg: 7,
      caps: true,
    });
    builder.bar(yellowPaintMaterial, [-1.5, deckHeight + 0.55, railZ], [1.5, deckHeight + 0.55, railZ], 0.016, {
      seg: 6,
      caps: true,
    });
    colliders.push({
      min: [-1.5, deckHeight, railZ - 0.035],
      max: [1.5, deckHeight + 1.05, railZ + 0.035],
      surface: 'metal',
    });
  }
  return tagPropGroup(builder.group(), 'catwalk', duplicatePropSize('catwalk'), colliders);
}
function buildWoodenPallet(builder, woodMaterial, centerX, baseY, centerZ) {
  for (let plankIndex = -2; plankIndex <= 2; plankIndex++)
    builder.add(
      woodMaterial,
      transformGeometryInPlace(
        boxGeometry(0.14 + (plankIndex === 0 ? 0.02 : 0), 0.022, 1),
        centerX + plankIndex * 0.2525,
        baseY + 0.133,
        centerZ,
      ),
    );
  for (let boardIndex of [-1, 0, 1])
    builder.add(
      woodMaterial,
      transformGeometryInPlace(boxGeometry(1.15, 0.022, 0.1), centerX, baseY + 0.111, centerZ + boardIndex * 0.45),
    );
  for (let boardIndex of [-1, 0, 1])
    for (let blockIndex of [-1, 0, 1])
      builder.add(
        woodMaterial,
        transformGeometryInPlace(
          boxGeometry(0.14, 0.078, 0.1),
          centerX + blockIndex * 0.505,
          baseY + 0.061,
          centerZ + boardIndex * 0.45,
        ),
      );
  for (let boardIndex of [-1, 0, 1])
    builder.add(
      woodMaterial,
      transformGeometryInPlace(boxGeometry(1.15, 0.022, 0.1), centerX, baseY + 0.011, centerZ + boardIndex * 0.45),
    );
}
function addPalletLoad(builder, materials, loadKind, centerX, baseY, centerZ, random) {
  buildWoodenPallet(builder, materials.wood, centerX, baseY, centerZ);
  let loadBaseY = baseY + 0.144;
  if (loadKind === 'cartons') {
    let layerCount = 2 + Math.floor(random() * 2),
      cartonHeight = 0.36;
    for (let layerIndex = 0; layerIndex < layerCount; layerIndex++)
      for (let xSign of [-1, 1])
        for (let zSign of [-1, 1])
          (layerIndex === layerCount - 1 && random() < 0.25) ||
            (builder.box(
              materials.card,
              0.53,
              cartonHeight - 0.006,
              0.46,
              centerX + xSign * 0.272 + (random() - 0.5) * 0.02,
              loadBaseY + cartonHeight * (layerIndex + 0.5),
              centerZ + zSign * 0.237 + (random() - 0.5) * 0.02,
              { r: 0.008, rot: [0, (random() - 0.5) * 0.05, 0] },
            ),
            builder.add(
              materials.tape,
              transformGeometryInPlace(
                boxGeometry(0.535, 0.002, 0.05),
                centerX + xSign * 0.272,
                loadBaseY + cartonHeight * (layerIndex + 1) - 0.004,
                centerZ + zSign * 0.237,
              ),
            ));
    for (let strapX of [-0.3, 0.3]) {
      builder.add(
        materials.poly,
        transformGeometryInPlace(
          boxGeometry(0.016, layerCount * cartonHeight + 0.004, 0.002),
          centerX + strapX,
          loadBaseY + (layerCount * cartonHeight) / 2,
          centerZ + 0.475,
        ),
      );
      builder.add(
        materials.poly,
        transformGeometryInPlace(
          boxGeometry(0.016, layerCount * cartonHeight + 0.004, 0.002),
          centerX + strapX,
          loadBaseY + (layerCount * cartonHeight) / 2,
          centerZ - 0.475,
        ),
      );
    }
  } else if (loadKind === 'wrapped') {
    let wrapHeight = 0.9 + random() * 0.25;
    builder.box(materials.card, 1.08, wrapHeight, 0.92, centerX, loadBaseY + wrapHeight / 2, centerZ, { r: 0.012 });
    builder.box(materials.wrap, 1.1, wrapHeight + 0.012, 0.94, centerX, loadBaseY + wrapHeight / 2 + 0.002, centerZ, {
      r: 0.03,
    });
    for (let xSign of [-1, 1])
      for (let zSign of [-1, 1])
        builder.box(
          materials.card,
          0.05,
          wrapHeight * 0.96,
          0.05,
          centerX + xSign * 0.535,
          loadBaseY + wrapHeight / 2,
          centerZ + zSign * 0.455,
          { r: 0.004 },
        );
    builder.decal(
      getCachedLabel(builder.G, 'LOT ' + (1e3 + Math.floor(random() * 8999)), {
        color: 'black',
        font: 'sans',
        distress: 0.1,
      }),
      0.06,
      centerX + 0.2,
      loadBaseY + wrapHeight * 0.7,
      centerZ + 0.474,
      null,
      0.3,
    );
  } else if (loadKind === 'drums') {
    for (let xSign of [-1, 1])
      for (let zSign of [-1, 1]) {
        let drumX = centerX + xSign * 0.285,
          drumZ = centerZ + zSign * 0.24,
          drumMaterial = random() < 0.3 ? materials.drum2 : materials.drum;
        builder.cyl(drumMaterial, 0.225, 0.225, 0.86, drumX, loadBaseY + 0.43, drumZ, { seg: 14, open: true });
        for (let hoopY of [0.29, 0.58])
          builder.cyl(drumMaterial, 0.233, 0.233, 0.022, drumX, loadBaseY + hoopY, drumZ, { seg: 14, open: true });
        builder.cyl(drumMaterial, 0.232, 0.232, 0.02, drumX, loadBaseY + 0.85, drumZ, { seg: 14, open: true });
        builder.cyl(drumMaterial, 0.232, 0.232, 0.02, drumX, loadBaseY + 0.01, drumZ, { seg: 14, open: true });
        builder.add(
          materials.dark,
          transformGeometryInPlace(buildRoundedRectFace(0.44, 0.44, 4), drumX, loadBaseY + 0.845, drumZ, [
            -yardPiAngle / 2,
            0,
            0,
          ]),
        );
        builder.cyl(materials.dark, 0.03, 0.03, 0.02, drumX + 0.13, loadBaseY + 0.855, drumZ, { seg: 6 });
      }
    builder.add(
      materials.poly,
      transformGeometryInPlace(boxGeometry(1.04, 0.03, 0.002), centerX, loadBaseY + 0.6, centerZ + 0.468),
    );
    builder.add(
      materials.poly,
      transformGeometryInPlace(boxGeometry(1.04, 0.03, 0.002), centerX, loadBaseY + 0.6, centerZ - 0.468),
    );
  } else if (loadKind === 'pallets') {
    let palletCount = 2 + Math.floor(random() * 4);
    for (let palletIndex = 0; palletIndex < palletCount; palletIndex++)
      buildWoodenPallet(
        builder,
        materials.wood,
        centerX + (random() - 0.5) * 0.04,
        loadBaseY + palletIndex * 0.146,
        centerZ + (random() - 0.5) * 0.04,
      );
  }
}
function buildShelfRack(game, options = {}) {
  let builder = new PropBuilder(game),
    seed = options.seed | 0,
    random = seededRandom(seed + 21),
    bluePaintMaterial = builder.M('paint_blue', { vertexColors: true }),
    orangePaintMaterial = builder.M('paint_orange'),
    galvanizedMaterial = builder.M('steel_galv'),
    loadMaterials = {
      wood: builder.M('wood_pallet'),
      card: builder.M('cardboard'),
      tape: builder.M('polymer_tan'),
      poly: builder.M('polymer_black'),
      wrap: builder.M('glass_dirty'),
      drum: builder.M('plastic_blue'),
      drum2: builder.M('paint_red'),
      dark: builder.M('steel_dark'),
    },
    rackHeight = 4.2,
    halfWidth = 1.305,
    halfDepth = 0.5,
    detailColor = [0.04, 0.04, 0.05];
  for (let sideSign of [-1, 1]) {
    for (let depthSign of [-1, 1]) {
      builder.box(
        bluePaintMaterial,
        0.09,
        rackHeight,
        0.07,
        sideSign * halfWidth,
        rackHeight / 2,
        depthSign * halfDepth,
        {
          r: 0.008,
          col: (posX, posY) => {
            let shade = 0.7 + 0.3 * smootherstep(0, 0.5, posY);
            return [shade, shade, shade];
          },
        },
      );
      builder.box(galvanizedMaterial, 0.14, 0.01, 0.12, sideSign * halfWidth, 0.005, depthSign * halfDepth, { r: 0 });
      for (let boltOffset of [-0.05, 0.05])
        builder.cyl(
          galvanizedMaterial,
          0.01,
          0.01,
          0.02,
          sideSign * halfWidth + boltOffset,
          0.016,
          depthSign * halfDepth,
          { seg: 6 },
        );
      for (let slotY = 0.12; slotY < rackHeight - 0.05; slotY += 0.1)
        for (let sideOffset of [-0.022, 0.022])
          builder.add(
            bluePaintMaterial,
            transformGeometryInPlace(
              createPlaneGeometry(0.014, 0.034),
              sideSign * halfWidth + sideOffset,
              slotY,
              depthSign * (halfDepth + 0.0356),
              [0, depthSign > 0 ? 0 : yardPiAngle, 0],
            ),
            detailColor,
          );
    }
    let beamHeights = [0.2, 1.1, 2, 2.9, 3.8];
    for (let beamIndex = 0; beamIndex < beamHeights.length; beamIndex++) {
      builder.box(
        bluePaintMaterial,
        0.03,
        0.03,
        2 * halfDepth - 0.07,
        sideSign * halfWidth,
        beamHeights[beamIndex],
        0,
        { r: 0 },
      );
      if (beamIndex < beamHeights.length - 1) {
        builder.beam(
          bluePaintMaterial,
          [sideSign * halfWidth, beamHeights[beamIndex], beamIndex % 2 ? halfDepth - 0.04 : -halfDepth + 0.04],
          [sideSign * halfWidth, beamHeights[beamIndex + 1], beamIndex % 2 ? -halfDepth + 0.04 : halfDepth - 0.04],
          0.03,
          0.03,
          { r: 0 },
        );
      }
    }
    builder.box(builder.M('paint_yellow'), 0.14, 0.4, 0.02, sideSign * halfWidth, 0.2, halfDepth + 0.06, { r: 0.006 });
  }
  let shelfHeights = [1.45, 2.86];
  for (let shelfY of shelfHeights) {
    for (let sideSign of [-1, 1]) {
      builder.box(orangePaintMaterial, 2 * halfWidth - 0.09, 0.12, 0.05, 0, shelfY, sideSign * (halfDepth + 0.01), {
        r: 0.008,
      });
      for (let endSign of [-1, 1])
        builder.box(
          orangePaintMaterial,
          0.012,
          0.2,
          0.065,
          endSign * (halfWidth - 0.051),
          shelfY - 0.02,
          sideSign * (halfDepth + 0.005),
          { r: 0 },
        );
    }
    for (let joistX of [-0.85, 0, 0.85])
      builder.add(
        galvanizedMaterial,
        transformGeometryInPlace(boxGeometry(0.04, 0.025, 2 * halfDepth), joistX, shelfY + 0.045, 0),
      );
    for (let rodZ = -0.45; rodZ <= 0.451; rodZ += 0.1)
      builder.add(
        galvanizedMaterial,
        transformGeometryInPlace(boxGeometry(2 * halfWidth - 0.1, 0.005, 0.005), 0, shelfY + 0.062, rodZ),
      );
    for (let rodX = -1.2; rodX <= 1.201; rodX += 0.2)
      builder.add(
        galvanizedMaterial,
        transformGeometryInPlace(boxGeometry(0.005, 0.005, 2 * halfDepth + 0.04), rodX, shelfY + 0.066, 0),
      );
  }
  builder.decal(
    getCachedLabel(game, 'BAY ' + String.fromCharCode(65 + (seed % 6)) + '-' + (10 + (seed % 40)), {
      color: 'black',
      font: 'sans',
      distress: 0.1,
    }),
    0.07,
    0,
    shelfHeights[0],
    halfDepth + 0.0365,
    null,
    0.34,
  );
  builder.decal(
    getCachedLabel(game, 'MAX 2000 KG / LEVEL', { color: 'black', font: 'sans', distress: 0.1 }),
    0.045,
    0.6,
    shelfHeights[1],
    halfDepth + 0.0365,
    null,
    0.5,
  );
  let loadKinds = ['cartons', 'wrapped', 'drums', 'cartons', 'wrapped', 'pallets', 'none'];
  return (
    [0, shelfHeights[0] + 0.068, shelfHeights[1] + 0.068].forEach((shelfY, shelfIndex) => {
      for (let sideSign of [-1, 1]) {
        let loadKind = loadKinds[Math.floor(random() * loadKinds.length)];
        if (shelfIndex === 2 && loadKind === 'drums') {
          loadKind = 'wrapped';
        }
        if (loadKind !== 'none') {
          addPalletLoad(
            builder,
            loadMaterials,
            loadKind,
            sideSign * 0.615 + (random() - 0.5) * 0.03,
            shelfY,
            (random() - 0.5) * 0.05,
            random,
          );
        }
      }
    }),
    tagPropGroup(builder.group(), 'shelf_rack', duplicatePropSize('shelf_rack'), [
      { min: [-1.35, 0, -0.55], max: [1.35, 4.2, 0.55], surface: 'metal' },
    ])
  );
}
function buildReeferUnit(game, options = {}) {
  let builder = new PropBuilder(game),
    seed = options.seed | 0,
    noiseSeed = seed * 2.3,
    whitePaintMaterial = builder.M('paint_white', { vertexColors: true }),
    darkSteelMaterial = builder.M('steel_dark'),
    galvanizedMaterial = builder.M('steel_galv'),
    greyPaintMaterial = builder.M('paint_grey'),
    brassMaterial = builder.M('brass'),
    rubberMaterial = builder.M('rubber'),
    aluminiumMaterial = builder.M('aluminium'),
    wallColorAt = (posX, posY, posZ) => {
      let shade = (0.86 + 0.18 * noise2D(posZ * 2 + noiseSeed, posY * 2)) * (0.62 + 0.38 * smootherstep(0, 0.6, posY));
      return [shade, shade * 0.985, shade * 0.955];
    };
  builder.defCol.set(whitePaintMaterial, wallColorAt);
  let detailColor = [0.05, 0.05, 0.055];
  options.flip || builder.push(composeTransformMatrix(0, 0, 0, [0, yardPiAngle, 0]));
  let frontFaceX = 0.13;
  builder.box(whitePaintMaterial, 0.38, 2.3, 2.3, -0.06, 1.15, 0, { r: 0.012 });
  for (let sideSign of [-1, 1])
    builder.box(whitePaintMaterial, 0.12, 2.3, 0.09, 0.19, 1.15, sideSign * 1.105, { r: 0.012 });
  builder.box(whitePaintMaterial, 0.12, 0.09, 2.12, 0.19, 2.255, 0, { r: 0.012 });
  builder.box(whitePaintMaterial, 0.12, 0.1, 2.12, 0.19, 0.05, 0, { r: 0.012 });
  builder.box(whitePaintMaterial, 0.1, 0.06, 2.12, 0.18, 1.42, 0, { r: 0.01 });
  builder.box(whitePaintMaterial, 0.1, 0.06, 2.12, 0.18, 0.9, 0, { r: 0.01 });
  for (let boltY of [0.3, 0.9, 1.5, 2.1])
    for (let sideSign of [-1, 1])
      builder.cyl(galvanizedMaterial, 0.014, 0.014, 0.012, 0.255, boltY, sideSign * 1.105, {
        seg: 6,
        rot: [0, 0, yardPiAngle / 2],
      });
  for (let boltZ of [-0.8, -0.3, 0.3, 0.8])
    for (let boltHeight of [0.05, 2.255])
      builder.cyl(galvanizedMaterial, 0.014, 0.014, 0.012, 0.255, boltHeight, boltZ, {
        seg: 6,
        rot: [0, 0, yardPiAngle / 2],
      });
  for (let sideSign of [-1, 1]) {
    let fanZ = sideSign * 0.53,
      fanCenterY = 1.83;
    builder.add(
      whitePaintMaterial,
      transformGeometryInPlace(buildRoundedRectFace(0.66, 0.66, 6), frontFaceX + 0.004, fanCenterY, fanZ, [
        0,
        yardPiAngle / 2,
        0,
      ]),
      detailColor,
    );
    builder.cyl(whitePaintMaterial, 0.335, 0.345, 0.1, frontFaceX + 0.05, fanCenterY, fanZ, {
      seg: 20,
      open: true,
      rot: [0, 0, yardPiAngle / 2],
    });
    builder.cyl(whitePaintMaterial, 0.36, 0.36, 0.014, frontFaceX + 0.006, fanCenterY, fanZ, {
      seg: 20,
      open: true,
      rot: [0, 0, yardPiAngle / 2],
    });
    for (let bladeIndex = 0; bladeIndex < 3; bladeIndex++)
      builder.add(
        darkSteelMaterial,
        transformGeometryInPlace(boxGeometry(0.012, 0.6, 0.12), frontFaceX + 0.04, fanCenterY, fanZ, [
          (bladeIndex * yardPiAngle) / 3 + sideSign * 0.4,
          0.5,
          0,
        ]),
      );
    builder.cyl(darkSteelMaterial, 0.07, 0.07, 0.06, frontFaceX + 0.05, fanCenterY, fanZ, {
      seg: 10,
      rot: [0, 0, yardPiAngle / 2],
    });
    for (let barIndex = 0; barIndex < 8; barIndex++) {
      let barAngle = (barIndex * yardPiAngle) / 4;
      builder.add(
        galvanizedMaterial,
        transformGeometryInPlace(boxGeometry(0.005, 0.66, 0.005), frontFaceX + 0.098, fanCenterY, fanZ, [
          barAngle,
          0,
          0,
        ]),
      );
    }
    for (let ringRadius of [0.12, 0.22, 0.32])
      builder.cyl(galvanizedMaterial, ringRadius, ringRadius, 0.006, frontFaceX + 0.1, fanCenterY, fanZ, {
        seg: 20,
        open: true,
        rot: [0, 0, yardPiAngle / 2],
      });
  }
  builder.decal(
    getCachedLabel(game, 'KELVAR  MARINE  REFRIGERATION', { color: 'black', font: 'sans', distress: 0.2 }),
    0.05,
    0.2505,
    2.255,
    0,
    [0, yardPiAngle / 2, 0],
    1.2,
  );
  for (let sideSign of [-1, 1]) {
    builder.add(
      whitePaintMaterial,
      transformGeometryInPlace(createPlaneGeometry(0.98, 0.44), frontFaceX + 0.004, 1.16, sideSign * 0.53, [
        0,
        yardPiAngle / 2,
        0,
      ]),
      detailColor,
    );
    for (let louverIndex = 0; louverIndex < 9; louverIndex++)
      builder.box(
        whitePaintMaterial,
        0.06,
        0.006,
        0.98,
        frontFaceX + 0.035,
        0.965 + louverIndex * 0.049,
        sideSign * 0.53,
        { r: 0, rot: [0, 0, -0.75] },
      );
    builder.box(whitePaintMaterial, 0.05, 0.46, 0.03, frontFaceX + 0.03, 1.16, sideSign * 0.53, { r: 0.005 });
  }
  builder.add(
    whitePaintMaterial,
    transformGeometryInPlace(createPlaneGeometry(1, 0.76), frontFaceX + 0.004, 0.49, -0.53, [0, yardPiAngle / 2, 0]),
    detailColor,
  );
  builder.cyl(darkSteelMaterial, 0.15, 0.15, 0.46, frontFaceX + 0.1, 0.36, -0.58, {
    seg: 14,
    open: true,
    rot: [yardPiAngle / 2, 0, 0],
  });
  for (let sideSign of [-1, 1]) {
    let endCap = sphereGeometry(0.15, 14, 6);
    endCap.scale(1, 1, 0.45);
    builder.add(darkSteelMaterial, transformGeometryInPlace(endCap, frontFaceX + 0.1, 0.36, -0.58 + sideSign * 0.23));
  }
  builder.box(darkSteelMaterial, 0.26, 0.03, 0.5, frontFaceX + 0.1, 0.19, -0.58, { r: 0.006 });
  builder.cyl(aluminiumMaterial, 0.07, 0.07, 0.4, frontFaceX + 0.07, 0.5, -0.17, { seg: 10 });
  builder.tube(
    brassMaterial,
    [
      [frontFaceX + 0.1, 0.5, -0.5],
      [frontFaceX + 0.1, 0.68, -0.5],
      [frontFaceX + 0.08, 0.78, -0.4],
      [frontFaceX + 0.08, 0.8, -0.2],
      [frontFaceX + 0.07, 0.72, -0.17],
    ],
    0.012,
    { seg: 6 },
  );
  builder.tube(
    brassMaterial,
    [
      [frontFaceX + 0.12, 0.42, -0.36],
      [frontFaceX + 0.14, 0.6, -0.33],
      [frontFaceX + 0.1, 0.84, -0.34],
      [frontFaceX + 0.06, 0.88, -0.6],
      [frontFaceX + 0.03, 0.88, -0.9],
    ],
    0.009,
    { seg: 6 },
  );
  builder.tube(
    brassMaterial,
    [
      [frontFaceX + 0.1, 0.36, -0.82],
      [frontFaceX + 0.1, 0.36, -0.93],
      [frontFaceX + 0.06, 0.6, -0.96],
      [frontFaceX + 0.04, 0.86, -0.96],
    ],
    0.012,
    { seg: 6 },
  );
  builder.box(builder.M('paint_red'), 0.04, 0.05, 0.05, frontFaceX + 0.12, 0.6, -0.33, { r: 0.008 });
  let panelZ = 0.55;
  builder.box(greyPaintMaterial, 0.11, 0.56, 0.74, frontFaceX + 0.055, 0.5, panelZ, { r: 0.012 });
  builder.box(greyPaintMaterial, 0.012, 0.5, 0.68, frontFaceX + 0.114, 0.5, panelZ, { r: 0.004 });
  builder.add(
    darkSteelMaterial,
    transformGeometryInPlace(createPlaneGeometry(0.26, 0.11), frontFaceX + 0.1215, 0.66, panelZ - 0.1, [
      0,
      yardPiAngle / 2,
      0,
    ]),
  );
  builder.add(
    game.mats.emissive(16757850, 2.4),
    transformGeometryInPlace(createPlaneGeometry(0.15, 0.05), frontFaceX + 0.122, 0.665, panelZ - 0.06, [
      0,
      yardPiAngle / 2,
      0,
    ]),
    null,
    true,
  );
  builder.add(
    game.mats.emissive(5832570, 3),
    transformGeometryInPlace(createPlaneGeometry(0.014, 0.014), frontFaceX + 0.122, 0.66, panelZ - 0.2, [
      0,
      yardPiAngle / 2,
      0,
    ]),
    null,
    true,
  );
  for (let slotIndex = 0; slotIndex < 4; slotIndex++)
    for (let rowIndex = 0; rowIndex < 2; rowIndex++)
      builder.box(
        darkSteelMaterial,
        0.008,
        0.03,
        0.03,
        frontFaceX + 0.122,
        0.5 - rowIndex * 0.045,
        panelZ - 0.04 - slotIndex * 0.045,
        { r: 0.003 },
      );
  return (
    builder.box(builder.M('paint_red'), 0.03, 0.09, 0.03, frontFaceX + 0.13, 0.42, panelZ + 0.22, { r: 0.006 }),
    builder.cyl(galvanizedMaterial, 0.012, 0.012, 0.1, frontFaceX + 0.124, 0.5, panelZ + 0.325, { seg: 6 }),
    builder.decal(getCachedDecal(game, 'hazard_voltage'), 0.11, frontFaceX + 0.1215, 0.64, panelZ + 0.2, [
      0,
      yardPiAngle / 2,
      0,
    ]),
    builder.tube(
      rubberMaterial,
      [
        [frontFaceX + 0.06, 0.78, panelZ + 0.2],
        [frontFaceX + 0.06, 0.95, panelZ + 0.25],
        [frontFaceX + 0.05, 1.4, panelZ + 0.5],
        [frontFaceX + 0.05, 1.5, panelZ - 0],
      ],
      0.012,
      { seg: 5 },
    ),
    builder.tube(
      rubberMaterial,
      [
        [frontFaceX + 0.06, 0.78, panelZ - 0.2],
        [frontFaceX + 0.06, 0.92, panelZ - 0.3],
        [frontFaceX + 0.05, 0.93, -0.1],
      ],
      0.01,
      { seg: 5 },
    ),
    builder.cyl(galvanizedMaterial, 0.022, 0.022, 0.04, frontFaceX + 0.06, 0.2, panelZ + 0.2, { seg: 8 }),
    builder.tube(
      rubberMaterial,
      [
        [frontFaceX + 0.06, 0.2, panelZ + 0.2],
        [frontFaceX + 0.08, 0.12, panelZ + 0.1],
        [frontFaceX + 0.1, 0.16, panelZ - 0.15],
        [frontFaceX + 0.1, 0.2, panelZ - 0.3],
        [frontFaceX + 0.1, 0.13, panelZ - 0.36],
        [frontFaceX + 0.09, 0.12, panelZ - 0.1],
        [frontFaceX + 0.09, 0.14, panelZ + 0.05],
      ],
      0.016,
      { seg: 6 },
    ),
    builder.box(builder.M('paint_blue'), 0.07, 0.07, 0.12, frontFaceX + 0.09, 0.14, panelZ + 0.1, { r: 0.015 }),
    builder.decal(getCachedDecal(game, 'grime_streak'), 0.8, 0.2512, 0.5, -1.105, [0, yardPiAngle / 2, 0], 0.08),
    options.flip || builder.pop(),
    tagPropGroup(builder.group(), 'reefer_unit', duplicatePropSize('reefer_unit'), [
      { min: [-0.25, 0, -1.15], max: [0.25, 2.3, 1.15], surface: 'metal' },
    ])
  );
}
var relayPiAngle = Math.PI,
  relayLiveAmber = new THREE.Color(16752680),
  relayCutAmber = new THREE.Color(16721940),
  relayCuttingRed = new THREE.Color(16767392);
function buildRelayNode(game, options = {}) {
  let seed = options.seed | 0,
    noiseSeed = seed * 1.9,
    nodeId = options.id || options.label || 'ABC'[seed % 3],
    cabinetBuilder = new PropBuilder(game),
    panelBuilder = new PropBuilder(game),
    emissiveBuilder = new PropBuilder(game),
    rotorBuilder = new PropBuilder(game),
    greyPaintMaterial = cabinetBuilder.M('paint_grey', { vertexColors: true }),
    darkSteelMaterial = cabinetBuilder.M('steel_dark'),
    galvanizedMaterial = cabinetBuilder.M('steel_galv'),
    aluminiumMaterial = cabinetBuilder.M('aluminium'),
    rubberMaterial = cabinetBuilder.M('rubber'),
    concreteMaterial = cabinetBuilder.M('concrete', { vertexColors: true }),
    cabinetColorAt = (posX, posY, posZ) => {
      let shade =
        (0.88 + 0.2 * noise2D(posX * 3 + noiseSeed, posY * 3 + posZ * 2)) * (0.6 + 0.4 * smootherstep(0.16, 0.7, posY));
      return [shade, shade, shade * 0.98];
    };
  cabinetBuilder.defCol.set(greyPaintMaterial, cabinetColorAt);
  panelBuilder.defCol.set(greyPaintMaterial, (posX, posY, posZ) => {
    let shade = 0.9 + 0.14 * noise2D(posX * 4 + noiseSeed, posY * 3);
    return [shade, shade, shade];
  });
  let detailColor = [0.035, 0.035, 0.04],
    emissiveKey = { em: true };
  cabinetBuilder.box(concreteMaterial, 1.36, 0.16, 0.96, 0, 0.08, 0, {
    r: 0.025,
    col: (posX, posY, posZ) => {
      let shade = 0.6 + 0.38 * smootherstep(0, 0.15, posY) + 0.1 * noise2D(posX * 5, posZ * 5);
      return [shade, shade, shade * 0.97];
    },
  });
  cabinetBuilder.decal(getCachedDecal(game, 'caution_stripes'), 0.1, 0, 0.085, 0.4815, null, 1.2);
  for (let xSign of [-1, 1])
    for (let zSign of [-1, 1]) {
      cabinetBuilder.cyl(galvanizedMaterial, 0.016, 0.016, 0.03, xSign * 0.44, 0.185, zSign * 0.36, { seg: 6 });
      cabinetBuilder.box(galvanizedMaterial, 0.1, 0.012, 0.1, xSign * 0.44, 0.166, zSign * 0.36, { r: 0 });
    }
  let leftEdgeX = -0.5,
    // No effect today: the relay cabinet's right edge X, declared beside leftEdgeX but never read
    // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    rightEdgeX = 0.5,
    frameBottomY = 0.18,
    frameTopY = 1.62,
    backEdgeZ = -0.3,
    frontEdgeZ = 0.3,
    frameThickness = 0.025,
    frameCenterY = (frameBottomY + frameTopY) / 2,
    frameHeight = frameTopY - frameBottomY;
  cabinetBuilder.box(
    greyPaintMaterial,
    1,
    frameHeight,
    frameThickness,
    0,
    frameCenterY,
    backEdgeZ + frameThickness / 2,
    { r: 0.006 },
  );
  for (let sideSign of [-1, 1])
    cabinetBuilder.box(
      greyPaintMaterial,
      frameThickness,
      frameHeight,
      0.6,
      sideSign * (0.5 - frameThickness / 2),
      frameCenterY,
      0,
      { r: 0.006 },
    );
  cabinetBuilder.box(greyPaintMaterial, 1, frameThickness, 0.6, 0, frameBottomY + frameThickness / 2, 0, { r: 0.006 });
  cabinetBuilder.box(greyPaintMaterial, 1, frameThickness, 0.6, 0, frameTopY - frameThickness / 2, 0, { r: 0.006 });
  cabinetBuilder.box(greyPaintMaterial, frameThickness, frameHeight, 0.58, 0, frameCenterY, 0, { r: 0.004 });
  cabinetBuilder.box(greyPaintMaterial, 1, 0.12, frameThickness, 0, frameTopY - 0.06, frontEdgeZ - frameThickness / 2, {
    r: 0.006,
  });
  cabinetBuilder.box(
    greyPaintMaterial,
    1,
    0.07,
    frameThickness,
    0,
    frameBottomY + 0.035,
    frontEdgeZ - frameThickness / 2,
    { r: 0.006 },
  );
  cabinetBuilder.box(darkSteelMaterial, 1.04, 0.04, 0.64, 0, frameBottomY - 0.01, 0, { r: 0.008 });
  cabinetBuilder.box(greyPaintMaterial, 1.12, 0.05, 0.74, 0, frameTopY + 0.025, 0.01, { r: 0.012 });
  for (let sideSign of [-1, 1])
    cabinetBuilder.tube(
      galvanizedMaterial,
      [
        [sideSign * 0.4 - 0.04, frameTopY + 0.05, 0.2],
        [sideSign * 0.4 - 0.03, frameTopY + 0.1, 0.2],
        [sideSign * 0.4 + 0.03, frameTopY + 0.1, 0.2],
        [sideSign * 0.4 + 0.04, frameTopY + 0.05, 0.2],
      ],
      0.008,
      { seg: 5 },
    );
  let panelColor = (posX, posY, posZ) => [0.16, 0.16, 0.17];
  cabinetBuilder.add(
    greyPaintMaterial,
    transformGeometryInPlace(
      createPlaneGeometry(0.45, frameHeight - 0.06),
      -0.25,
      frameCenterY,
      backEdgeZ + frameThickness + 0.002,
    ),
    panelColor,
  );
  cabinetBuilder.add(
    greyPaintMaterial,
    transformGeometryInPlace(
      createPlaneGeometry(0.55, frameHeight - 0.06),
      leftEdgeX + frameThickness + 0.002,
      frameCenterY,
      0,
      [0, relayPiAngle / 2, 0],
    ),
    panelColor,
  );
  cabinetBuilder.add(
    greyPaintMaterial,
    transformGeometryInPlace(
      createPlaneGeometry(0.55, frameHeight - 0.06),
      -frameThickness / 2 - 0.002,
      frameCenterY,
      0,
      [0, -relayPiAngle / 2, 0],
    ),
    panelColor,
  );
  for (let rowIndex = 0; rowIndex < 5; rowIndex++) {
    let rowY = 0.42 + rowIndex * 0.22;
    cabinetBuilder.box(darkSteelMaterial, 0.42, 0.17, 0.4, -0.25, rowY, -0.05, { r: 0.008 });
    cabinetBuilder.box(aluminiumMaterial, 0.4, 0.02, 0.012, -0.25, rowY + 0.06, 0.152, { r: 0 });
    for (let indicatorIndex = 0; indicatorIndex < 4; indicatorIndex++)
      emissiveBuilder.add(
        emissiveKey,
        transformGeometryInPlace(
          createPlaneGeometry(0.012, 0.012),
          -0.41 + indicatorIndex * 0.035,
          rowY - 0.04,
          0.1512,
        ),
      );
    for (let slotIndex = 0; slotIndex < 3; slotIndex++)
      cabinetBuilder.add(
        darkSteelMaterial,
        transformGeometryInPlace(buildRoundedRectFace(0.03, 0.022, 2), -0.2 + slotIndex * 0.06, rowY - 0.03, 0.1512),
        detailColor,
      );
  }
  let cableMaterials = [rubberMaterial, rubberMaterial, rubberMaterial];
  for (let cableIndex = 0; cableIndex < 4; cableIndex++)
    cabinetBuilder.tube(
      cableMaterials[cableIndex % 3],
      [
        [-0.2 + (cableIndex % 3) * 0.06, 0.39 + cableIndex * 0.22, 0.15],
        [-0.14 + (cableIndex % 3) * 0.05, 0.36 + cableIndex * 0.22, 0.24],
        [-0.07, 0.55 + cableIndex * 0.22, 0.22],
        [-0.2 + ((cableIndex + 1) % 3) * 0.06, 0.61 + cableIndex * 0.22, 0.15],
      ],
      0.007,
      { seg: 5 },
    );
  let panelWidth = 0.474,
    panelHeight = 1.3,
    panelCenterY = 0.9,
    buildDoorPanel = (builder, leftEdgeX, frontPanel) => {
      let panelCenterX = leftEdgeX + panelWidth / 2,
        faceZ = 0;
      builder.box(greyPaintMaterial, panelWidth, panelHeight, 0.024, panelCenterX, panelCenterY, faceZ, { r: 0.006 });
      builder.box(
        greyPaintMaterial,
        panelWidth - 0.07,
        panelHeight - 0.07,
        0.006,
        panelCenterX,
        panelCenterY,
        faceZ + 0.013,
        { r: 0.003 },
      );
      for (let ventY of [panelCenterY + 0.36, panelCenterY - 0.4]) {
        builder.add(
          greyPaintMaterial,
          transformGeometryInPlace(createPlaneGeometry(panelWidth - 0.14, 0.3), panelCenterX, ventY, faceZ + 0.0165),
          detailColor,
        );
        for (let slatIndex = 0; slatIndex < 7; slatIndex++)
          builder.box(
            greyPaintMaterial,
            panelWidth - 0.13,
            0.034,
            0.005,
            panelCenterX,
            ventY - 0.125 + slatIndex * 0.042,
            faceZ + 0.027,
            { r: 0, rot: [0.75, 0, 0] },
          );
        builder.box(greyPaintMaterial, 0.02, 0.31, 0.02, panelCenterX - (panelWidth - 0.13) / 2, ventY, faceZ + 0.022, {
          r: 0.003,
        });
        builder.box(greyPaintMaterial, 0.02, 0.31, 0.02, panelCenterX + (panelWidth - 0.13) / 2, ventY, faceZ + 0.022, {
          r: 0.003,
        });
      }
      let handleX = frontPanel ? leftEdgeX + 0.07 : leftEdgeX + panelWidth - 0.07;
      builder.box(darkSteelMaterial, 0.045, 0.2, 0.02, handleX, panelCenterY - 0.02, faceZ + 0.026, { r: 0.006 });
      builder.box(galvanizedMaterial, 0.028, 0.13, 0.018, handleX, panelCenterY + 0, faceZ + 0.042, { r: 0.006 });
      builder.cyl(galvanizedMaterial, 0.012, 0.012, 0.012, handleX, panelCenterY - 0.09, faceZ + 0.04, {
        seg: 8,
        rot: [relayPiAngle / 2, 0, 0],
      });
      let insulatorX = frontPanel ? leftEdgeX + panelWidth : leftEdgeX;
      for (let insulatorY of [panelCenterY - 0.5, panelCenterY, panelCenterY + 0.5])
        builder.cyl(galvanizedMaterial, 0.011, 0.011, 0.09, insulatorX, insulatorY, faceZ + 0.016, { seg: 6 });
    };
  cabinetBuilder.push(composeTransformMatrix(0, 0, frontEdgeZ - 0.004));
  buildDoorPanel(cabinetBuilder, 0.013, true);
  cabinetBuilder.decal(
    getCachedLabel(game, 'RELAY ' + nodeId, { color: 'yellow', font: 'stencil', distress: 0.15 }),
    0.12,
    0.013 + panelWidth / 2,
    panelCenterY + 0.02,
    0.018,
    null,
    panelWidth - 0.1,
  );
  cabinetBuilder.decal(
    getCachedLabel(game, 'HARBORMASTER UPLINK', { color: 'white', font: 'sans', distress: 0.15 }),
    0.034,
    0.013 + panelWidth / 2,
    panelCenterY - 0.1,
    0.018,
    null,
    panelWidth - 0.1,
  );
  cabinetBuilder.decal(
    getCachedDecal(game, 'hazard_voltage'),
    0.13,
    0.013 + panelWidth / 2 + 0.1,
    panelCenterY + 0.14,
    0.018,
    null,
  );
  cabinetBuilder.pop();
  let panelPosition = [-0.487, 0, frontEdgeZ - 0.004];
  buildDoorPanel(panelBuilder, 0, false);
  panelBuilder.decal(getCachedDecal(game, 'hazard_general'), 0.13, panelWidth / 2, panelCenterY + 0.1, 0.018, null);
  panelBuilder.box(greyPaintMaterial, panelWidth - 0.1, 0.03, 0.014, panelWidth / 2, panelCenterY + 0.55, -0.018, {
    r: 0.003,
  });
  panelBuilder.box(greyPaintMaterial, panelWidth - 0.1, 0.03, 0.014, panelWidth / 2, panelCenterY - 0.55, -0.018, {
    r: 0.003,
  });
  panelBuilder.box(greyPaintMaterial, 0.03, 1.1, 0.014, 0.07, panelCenterY, -0.018, { r: 0.003 });
  panelBuilder.box(greyPaintMaterial, 0.03, 1.1, 0.014, panelWidth - 0.07, panelCenterY, -0.018, { r: 0.003 });
  panelBuilder.box(darkSteelMaterial, 0.24, 0.3, 0.02, panelWidth / 2, panelCenterY - 0.05, -0.02, { r: 0.004 });
  panelBuilder.add(
    getCachedLabel(game, 'WIRING DIAGRAM  SLT-R4', { color: 'white', font: 'sans', distress: 0.1 }).material,
    transformGeometryInPlace(createPlaneGeometry(0.2, 0.03), panelWidth / 2, panelCenterY + 0.03, -0.0305, [
      0,
      relayPiAngle,
      0,
    ]),
    null,
    true,
  );
  for (let ventY of [panelCenterY + 0.36, panelCenterY - 0.4])
    panelBuilder.add(
      greyPaintMaterial,
      transformGeometryInPlace(createPlaneGeometry(panelWidth - 0.14, 0.3), panelWidth / 2, ventY, -0.0125, [
        0,
        relayPiAngle,
        0,
      ]),
      detailColor,
    );
  panelBuilder.decal(
    getCachedLabel(game, 'ISOLATE BEFORE SERVICE', { color: 'white', font: 'sans', distress: 0.15 }),
    0.03,
    panelWidth / 2,
    panelCenterY - 0.03,
    0.018,
    null,
    panelWidth - 0.1,
  );
  for (let sideSign of [-1, 1]) {
    cabinetBuilder.box(aluminiumMaterial, 0.012, 0.98, 0.5, sideSign * 0.506, 1.06, 0, { r: 0.003 });
    for (let finIndex = -6; finIndex <= 6; finIndex++)
      cabinetBuilder.add(
        aluminiumMaterial,
        transformGeometryInPlace(boxGeometry(0.06, 0.94, 0.007), sideSign * 0.54, 1.06, finIndex * 0.038),
      );
    cabinetBuilder.box(greyPaintMaterial, 0.075, 0.03, 0.52, sideSign * 0.54, 1.56, 0, { r: 0.006 });
  }
  for (let cableIndex = 0; cableIndex < 3; cableIndex++) {
    let cableRowZ = -0.17 + cableIndex * 0.17,
      cableY = 0.44 - cableIndex * 0.02,
      cableEndX = 0.86 + cableIndex * 0.07;
    cabinetBuilder.tube(
      rubberMaterial,
      [
        [0.5, cableY, cableRowZ],
        [0.6, cableY, cableRowZ],
        [0.72 + cableIndex * 0.04, cableY - 0.06, cableRowZ],
        [cableEndX - 0.02, 0.16, cableRowZ + 0.02],
        [cableEndX, -0.03, cableRowZ + 0.02],
      ],
      0.04,
      { seg: 8, tension: 0.4 },
    );
    cabinetBuilder.cyl(galvanizedMaterial, 0.055, 0.055, 0.05, 0.515, cableY, cableRowZ, {
      seg: 8,
      flat: true,
      rot: [0, 0, relayPiAngle / 2],
    });
    cabinetBuilder.cyl(galvanizedMaterial, 0.06, 0.066, 0.03, cableEndX, 0.015, cableRowZ + 0.02, { seg: 8 });
  }
  cabinetBuilder.tube(
    rubberMaterial,
    [
      [-0.3, 0.35, backEdgeZ],
      [-0.3, 0.33, backEdgeZ - 0.1],
      [-0.34, 0.2, backEdgeZ - 0.2],
      [-0.5, 0.165, backEdgeZ - 0.3],
      [-0.9, 0.02, backEdgeZ - 0.36],
      [-1.5, 0.018, backEdgeZ - 0.2],
    ],
    0.022,
    { seg: 6 },
  );
  cabinetBuilder.box(darkSteelMaterial, 0.3, 0.22, 0.1, 0.2, 0.75, backEdgeZ - 0.05, { r: 0.012 });
  cabinetBuilder.tube(
    rubberMaterial,
    [
      [0.2, 0.86, backEdgeZ - 0.06],
      [0.2, 1.2, backEdgeZ - 0.04],
      [-0.1, 1.55, backEdgeZ - 0.03],
      [-0.3, 1.66, -0.16],
    ],
    0.012,
    { seg: 5 },
  );
  let mastBaseX = -0.3,
    mastBaseZ = -0.14,
    mastBaseY = frameTopY + 0.05,
    mastTopY = 2.5,
    tripodLegs = [0, 1, 2].map((legIndex) => [
      mastBaseX + Math.cos(legIndex * 2.094 + 0.52) * 0.085,
      mastBaseZ + Math.sin(legIndex * 2.094 + 0.52) * 0.085,
    ]);
  cabinetBuilder.box(galvanizedMaterial, 0.24, 0.012, 0.24, mastBaseX, mastBaseY + 0.006, mastBaseZ, { r: 0 });
  for (let legIndex = 0; legIndex < 3; legIndex++) {
    let legA = tripodLegs[legIndex],
      legB = tripodLegs[(legIndex + 1) % 3];
    cabinetBuilder.bar(galvanizedMaterial, [legA[0], mastBaseY, legA[1]], [legA[0], mastTopY, legA[1]], 0.011, {
      seg: 6,
    });
    let rungCount = 5,
      rungSpacing = (mastTopY - mastBaseY) / rungCount;
    for (let k = 0; k < rungCount; k++) {
      cabinetBuilder.bar(
        galvanizedMaterial,
        [legA[0], mastBaseY + k * rungSpacing, legA[1]],
        [legB[0], mastBaseY + (k + 1) * rungSpacing, legB[1]],
        0.005,
        { seg: 4 },
      );
      cabinetBuilder.bar(
        galvanizedMaterial,
        [legA[0], mastBaseY + (k + 1) * rungSpacing, legA[1]],
        [legB[0], mastBaseY + (k + 1) * rungSpacing, legB[1]],
        0.005,
        { seg: 4 },
      );
    }
  }
  cabinetBuilder.cyl(galvanizedMaterial, 0.11, 0.11, 0.014, mastBaseX, mastTopY + 0.007, mastBaseZ, { seg: 10 });
  cabinetBuilder.cyl(darkSteelMaterial, 0.05, 0.06, 0.1, mastBaseX, mastTopY + 0.06, mastBaseZ, { seg: 10 });
  let addAntenna = (posX, posZ, tipY) => {
    cabinetBuilder.cyl(darkSteelMaterial, 0.016, 0.02, 0.07, posX, frameTopY + 0.085, posZ, { seg: 8 });
    cabinetBuilder.cyl(galvanizedMaterial, 0.011, 0.011, 0.06, posX, frameTopY + 0.15, posZ, { seg: 6 });
    cabinetBuilder.bar(darkSteelMaterial, [posX, frameTopY + 0.17, posZ], [posX + 0.02, tipY, posZ - 0.015], 0.005, {
      r2: 0.0018,
      seg: 5,
      caps: true,
    });
  };
  addAntenna(0.4, -0.24, 3.15);
  addAntenna(0.26, -0.24, 2.72);
  cabinetBuilder.cyl(darkSteelMaterial, 0.03, 0.03, 0.26, 0.42, frameTopY + 0.18, 0.18, { seg: 8 });
  cabinetBuilder.add(
    darkSteelMaterial,
    transformGeometryInPlace(
      sphereGeometry(0.03, 8, 4, relayPiAngle * 2, 0, relayPiAngle / 2),
      0.42,
      frameTopY + 0.31,
      0.18,
    ),
  );
  let dishGeometry = latheGeometry(
    [
      [0, 0],
      [0.06, 0.006],
      [0.12, 0.024],
      [0.18, 0.054],
      [0.215, 0.078],
      [0.222, 0.078],
      [0.185, 0.05],
      [0.12, 0.016],
      [0.06, -0.003],
      [0, -0.01],
    ],
    18,
  );
  dishGeometry.computeVertexNormals();
  rotorBuilder.add(
    aluminiumMaterial,
    transformGeometryInPlace(dishGeometry, 0, 0.3, 0.02, [relayPiAngle / 2 - 0.12, 0, 0]),
  );
  rotorBuilder.cyl(aluminiumMaterial, 0.022, 0.03, 0.2, 0, 0.1, 0, { seg: 8 });
  rotorBuilder.box(aluminiumMaterial, 0.07, 0.1, 0.06, 0, 0.26, -0.02, { r: 0.01 });
  for (let spokeAngle of [0.5, 2.6, 4.7])
    rotorBuilder.bar(
      aluminiumMaterial,
      [Math.cos(spokeAngle) * 0.2, 0.3 + Math.sin(spokeAngle) * 0.2, 0.09],
      [0, 0.325, 0.25],
      0.0045,
      { seg: 4 },
    );
  rotorBuilder.cyl(aluminiumMaterial, 0.022, 0.016, 0.05, 0, 0.325, 0.25, { seg: 8, rot: [relayPiAngle / 2, 0, 0] });
  let rotorPosition = [mastBaseX, mastTopY + 0.11, mastBaseZ];
  cabinetBuilder.box(darkSteelMaterial, 0.9, 0.07, 0.03, 0, frameTopY - 0.06, frontEdgeZ + 0.012, { r: 0.008 });
  emissiveBuilder.add(
    emissiveKey,
    transformGeometryInPlace(createPlaneGeometry(0.84, 0.036), 0, frameTopY - 0.06, frontEdgeZ + 0.0275),
  );
  for (let tickIndex = 1; tickIndex < 6; tickIndex++)
    cabinetBuilder.add(
      darkSteelMaterial,
      transformGeometryInPlace(
        boxGeometry(0.008, 0.05, 0.006),
        -0.42 + tickIndex * 0.14,
        frameTopY - 0.06,
        frontEdgeZ + 0.028,
      ),
    );
  cabinetBuilder.box(darkSteelMaterial, 0.6, 0.06, 0.03, 0, frameTopY - 0.06, backEdgeZ - 0.012, { r: 0.008 });
  emissiveBuilder.add(
    emissiveKey,
    transformGeometryInPlace(createPlaneGeometry(0.54, 0.03), 0, frameTopY - 0.06, backEdgeZ - 0.0275, [
      0,
      relayPiAngle,
      0,
    ]),
  );
  for (let sideSign of [-1, 1]) {
    cabinetBuilder.box(darkSteelMaterial, 0.03, 1.2, 0.03, sideSign * 0.5, 0.86, frontEdgeZ, {
      r: 0.008,
      rot: [0, relayPiAngle / 4, 0],
    });
    emissiveBuilder.add(
      emissiveKey,
      transformGeometryInPlace(createPlaneGeometry(0.014, 1.14), sideSign * 0.5, 0.86, frontEdgeZ + 0.0215, [
        0,
        (sideSign * relayPiAngle) / 4,
        0,
      ]).translate(sideSign * 0.0152, 0, 0),
    );
    emissiveBuilder.add(
      emissiveKey,
      transformGeometryInPlace(createPlaneGeometry(0.014, 0.9), sideSign * 0.5715, 1.06, 0.262, [
        0,
        (sideSign * relayPiAngle) / 2,
        0,
      ]),
    );
  }
  for (let sideSign of [-1, 1]) {
    cabinetBuilder.box(darkSteelMaterial, 0.03, 0.06, 0.46, sideSign * 0.587, frameTopY - 0.01, 0, { r: 0.008 });
    emissiveBuilder.add(
      emissiveKey,
      transformGeometryInPlace(createPlaneGeometry(0.4, 0.032), sideSign * 0.6025, frameTopY - 0.01, 0, [
        0,
        (sideSign * relayPiAngle) / 2,
        0,
      ]),
    );
  }
  cabinetBuilder.cyl(darkSteelMaterial, 0.028, 0.028, 0.02, mastBaseX + 0.2, frameTopY + 0.06, mastBaseZ, { seg: 8 });
  cabinetBuilder.bar(
    galvanizedMaterial,
    [mastBaseX + 0.2, frameTopY + 0.06, mastBaseZ],
    [mastBaseX + 0.2, 2.64, mastBaseZ],
    0.009,
    { seg: 6 },
  );
  emissiveBuilder.add(
    emissiveKey,
    transformGeometryInPlace(cylinderGeometry(0.045, 0.045, 0.1, 10), mastBaseX + 0.2, 2.69, mastBaseZ),
  );
  cabinetBuilder.cyl(darkSteelMaterial, 0.05, 0.05, 0.014, mastBaseX + 0.2, 2.747, mastBaseZ, { seg: 10 });
  cabinetBuilder.cyl(darkSteelMaterial, 0.05, 0.05, 0.014, mastBaseX + 0.2, 2.633, mastBaseZ, { seg: 10 });
  cabinetBuilder.decal(getCachedDecal(game, 'rust_run'), 0.5, 0.5135, 0.3, 0.2, [0, relayPiAngle / 2, 0], 0.14);
  cabinetBuilder.decal(
    getCachedDecal(game, 'grime_streak'),
    0.6,
    -0.2,
    1.2,
    backEdgeZ - 0.001,
    [0, relayPiAngle, 0],
    0.2,
  );
  let group = cabinetBuilder.group(),
    dynamicGroup = new THREE.Group();
  dynamicGroup.userData.noMerge = true;
  dynamicGroup.name = 'relay_dynamic';
  group.add(dynamicGroup);
  let beaconMaterial = game.mats.emissive(16752680, 4);
  beaconMaterial = beaconMaterial.clone();
  let indicatorMesh = new THREE.Mesh(
    mergeGeometriesList(emissiveBuilder.buckets.get(emissiveKey).geos),
    beaconMaterial,
  );
  indicatorMesh.userData.noMerge = true;
  dynamicGroup.add(indicatorMesh);
  let panelChildren = panelBuilder.group().children.slice();
  for (let panelChild of panelChildren) {
    panelChild.position.set(panelPosition[0], panelPosition[1], panelPosition[2]);
    panelChild.userData.noMerge = true;
    dynamicGroup.add(panelChild);
  }
  let rotorChildren = rotorBuilder.group().children.slice();
  for (let rotorChild of rotorChildren) {
    rotorChild.position.set(rotorPosition[0], rotorPosition[1], rotorPosition[2]);
    rotorChild.userData.noMerge = true;
    dynamicGroup.add(rotorChild);
  }
  let scratchColor = new THREE.Color(),
    setBeaconEmissive = (color, intensity) => {
      if (beaconMaterial.userData && typeof beaconMaterial.userData.setEmissive == 'function') {
        beaconMaterial.userData.setEmissive(color, intensity);
        return;
      }
      if (beaconMaterial.emissive && beaconMaterial.emissive.isColor && beaconMaterial.isMeshStandardMaterial) {
        beaconMaterial.emissive.copy(color);
        beaconMaterial.emissiveIntensity = intensity;
      } else if (
        beaconMaterial.uniforms &&
        beaconMaterial.uniforms.color &&
        beaconMaterial.uniforms.color.value &&
        beaconMaterial.uniforms.color.value.isColor
      ) {
        beaconMaterial.uniforms.color.value.copy(color).multiplyScalar(intensity);
        if (beaconMaterial.uniforms.intensity) {
          beaconMaterial.uniforms.intensity.value = 1;
        }
      } else if (beaconMaterial.color && beaconMaterial.color.isColor) {
        beaconMaterial.color.copy(color).multiplyScalar(intensity);
      }
    },
    state = 'live',
    elapsedTime = (seed % 7) * 0.9,
    cutElapsed = 0,
    spinRate = 0.7,
    panelAngle = 0,
    panelVelocity = 0,
    panelTargetAngle = 0,
    propUserData = group.userData;
  if (
    ((propUserData.state = state),
    (propUserData.beacon = [mastBaseX + 0.2, 2.68, mastBaseZ]),
    (propUserData.interact = [0, 1, 0.75]),
    (propUserData.emissiveMaterial = beaconMaterial),
    (propUserData.level = 0),
    (propUserData.setState = (nextState) => {
      (nextState !== 'live' && nextState !== 'cutting' && nextState !== 'cut') ||
        (nextState !== state &&
          ((state = nextState),
          (propUserData.state = nextState),
          nextState === 'cut' && ((cutElapsed = 0), (panelTargetAngle = 1.32), (panelVelocity = 2.5)),
          nextState === 'live' && (panelTargetAngle = 0)));
    }),
    (propUserData.update = (deltaTime) => {
      deltaTime = Math.min(deltaTime || 0, 0.1);
      elapsedTime += deltaTime;
      let glowLevel = 0,
        glowColor = relayLiveAmber,
        targetSpin = 0.7;
      if (state === 'live') glowLevel = 5.5 + 3 * Math.sin(elapsedTime * 2.2);
      else if (state === 'cutting') {
        let flashOn = Math.sin(elapsedTime * 2 * relayPiAngle * 5.5) > 0;
        glowLevel = flashOn ? 9 : 0.5;
        glowColor = flashOn ? relayCuttingRed : relayLiveAmber;
        targetSpin = 2.6 + Math.sin(elapsedTime * 9) * 1.5;
      } else if (((cutElapsed += deltaTime), (glowColor = relayCutAmber), (targetSpin = 0), cutElapsed < 0.3))
        glowLevel = 9;
      else if (cutElapsed < 2.6) {
        let fadeFactor = 1 - (cutElapsed - 0.3) / 2.3;
        glowLevel =
          7 * fadeFactor * fadeFactor * (Math.sin(cutElapsed * 37) * Math.sin(cutElapsed * 13.3) > -0.2 ? 1 : 0.08);
      } else glowLevel = 0;
      if (
        ((propUserData.level = glowLevel),
        setBeaconEmissive(scratchColor.copy(glowColor), glowLevel),
        (spinRate += (targetSpin - spinRate) * Math.min(1, deltaTime * (state === 'cut' ? 1.6 : 3))),
        Math.abs(spinRate) > 0.001)
      )
        for (let rotorChild of rotorChildren) rotorChild.rotateY(spinRate * deltaTime);
      if (Math.abs(panelTargetAngle - panelAngle) > 1e-4 || Math.abs(panelVelocity) > 0.001) {
        panelVelocity += (-(panelAngle - panelTargetAngle) * 30 - panelVelocity * 3.2) * deltaTime;
        let nextAngle = panelAngle + panelVelocity * deltaTime;
        if (nextAngle < 0) {
          nextAngle = 0;
          panelVelocity = Math.abs(panelVelocity) * 0.3;
        }
        if (nextAngle > 1.9) {
          nextAngle = 1.9;
          panelVelocity = -Math.abs(panelVelocity) * 0.4;
        }
        let angleDelta = nextAngle - panelAngle;
        panelAngle = nextAngle;
        for (let panelChild of panelChildren) panelChild.rotateY(-angleDelta);
      }
    }),
    options.state === 'cut')
  ) {
    propUserData.setState('cut');
    for (let warmupStep = 0; warmupStep < 80; warmupStep++) propUserData.update(0.05);
  } else {
    if (options.state === 'cutting') {
      propUserData.setState('cutting');
    }
    propUserData.update(0);
    if (state === 'live') {
      setBeaconEmissive(scratchColor.copy(relayLiveAmber), 6);
    }
  }
  return tagPropGroup(group, 'relay_node', propSizes.relay_node.slice(0, 3), [
    { min: [-0.68, 0, -0.48], max: [0.68, 0.16, 0.48], surface: 'concrete' },
    { min: [-0.57, 0.16, -0.32], max: [0.57, 1.67, 0.33], surface: 'metal' },
    { min: [-0.42, 1.67, -0.26], max: [-0.18, 2.5, -0.02], surface: 'metal', bulletOnly: true },
  ]);
}
for (let propId of ['container20', 'container40', 'container40hc'])
  registerProp(propId, (game, options) => buildShippingContainer(game, propId, options));
registerProp('jersey_barrier', buildJerseyBarrier);
registerProp('light_mast', buildLightMast);
registerProp('fence_panel', buildFencePanel);
registerProp('guard_booth', buildGuardBooth);
registerProp('gate_arm', buildGateArm);
registerProp('bollard_mooring', buildMooringBollard);
registerProp('bollard_post', buildBollardPost);
registerProp('sign_post', buildSignPost);
registerProp('floodlight_stand', buildFloodlightStand);
registerProp('stairs_metal', buildMetalStairs);
registerProp('catwalk', buildCatwalk);
registerProp('shelf_rack', buildShelfRack);
registerProp('reefer_unit', buildReeferUnit);
registerProp('relay_node', buildRelayNode);

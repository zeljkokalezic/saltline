// yard clutter and loose cargo builders and registrations
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  ClutterPropBuilder,
  cachedGeometryClone,
  chamferedBoxGeometry,
  computeSmoothVertexNormals,
  cylinderBetweenPoints,
  doubleSidedRibbonGeometry,
  duplicateClamp,
  extrudePolygonGeometry,
  facingYawRotations,
  halfPiRadians,
  invertGeometryWinding,
  latheGeometryFromProfile,
  piRadians,
  removeGeometryGroup,
  resolvePaintMaterial,
  roundedBoxGeometry,
  smoothstepBetween,
  transformVertexPositions,
  uvOffsetPlaneGeometry,
  valueNoise3D,
  worldUvTorusGeometry,
} from './clutter-geometry.js';
import { boxGeometry, cylinderGeometry, tubeGeometry } from '../core/game-core.js';
import { tireGeometry } from './machinery.js';

function barrelBodyProfile(isOpen) {
  let profile = [
    [0, 0.016],
    [0.262, 0.016],
    [0.262, 0.016],
    [0.268, 0.002],
    [0.288, 0],
    [0.295, 0.008],
    [0.295, 0.022],
    [0.284, 0.034],
  ];
  for (let hoopY of [0.305, 0.595])
    profile.push(
      [0.283, hoopY - 0.03],
      [0.291, hoopY - 0.018],
      [0.297, hoopY],
      [0.291, hoopY + 0.018],
      [0.283, hoopY + 0.03],
    );
  return (
    profile.push([0.284, 0.866], [0.295, 0.878], [0.295, 0.892], [0.288, 0.9], [0.268, 0.898]),
    isOpen
      ? profile.push([0.268, 0.898], [0.272, 0.888], [0.272, 0.03], [0.272, 0.03], [0, 0.03])
      : profile.push([0.262, 0.884], [0.262, 0.884], [0, 0.884]),
    profile
  );
}
function createBarrel(game, options, variant) {
  let builder = new ClutterPropBuilder(game, 'barrel', variant),
    rng = builder.rng,
    radialSegments = 22,
    [paintKey, paintTint] = resolvePaintMaterial(options.color, 'blue');
  if (options.lying) {
    builder.push({ p: [-0.45, 0.297, 0], r: [0, 0, -halfPiRadians] });
  }
  let bodyGeometry = latheGeometryFromProfile(barrelBodyProfile(!!options.open), radialSegments),
    dentMarks = [];
  for (let dentIndex = 0; dentIndex < 2 + (variant % 2); dentIndex++)
    dentMarks.push([rng() * piRadians * 2, rng.range(0.12, 0.78), rng.range(0.07, 0.13), rng.range(0.006, 0.014)]);
  transformVertexPositions(bodyGeometry, (vertex) => {
    let radialDistance = Math.hypot(vertex.x, vertex.z);
    if (radialDistance < 0.27) return;
    let vertexAngle = Math.atan2(vertex.z, vertex.x);
    for (let dent of dentMarks) {
      let angleDelta = Math.abs(vertexAngle - dent[0]) % (piRadians * 2);
      if (angleDelta > piRadians) {
        angleDelta = piRadians * 2 - angleDelta;
      }
      let dentDistance = Math.hypot(angleDelta * 0.285, vertex.y - dent[1]);
      if (dentDistance < dent[2]) {
        let dentFactor = 1 - (dent[3] * (0.5 + 0.5 * Math.cos((piRadians * dentDistance) / dent[2]))) / radialDistance;
        vertex.x *= dentFactor;
        vertex.z *= dentFactor;
      }
    }
  });
  bodyGeometry.computeVertexNormals();
  let normalAttr = bodyGeometry.attributes.normal,
    vertexPairCount = bodyGeometry.attributes.position.count / (radialSegments + 1);
  for (let pairIndex = 0; pairIndex < vertexPairCount; pairIndex++) {
    let startIndex = pairIndex * (radialSegments + 1),
      endIndex = startIndex + radialSegments,
      sumX = normalAttr.getX(startIndex) + normalAttr.getX(endIndex),
      sumY = normalAttr.getY(startIndex) + normalAttr.getY(endIndex),
      sumZ = normalAttr.getZ(startIndex) + normalAttr.getZ(endIndex),
      magnitude = Math.hypot(sumX, sumY, sumZ) || 1;
    normalAttr.setXYZ(startIndex, sumX / magnitude, sumY / magnitude, sumZ / magnitude);
    normalAttr.setXYZ(endIndex, sumX / magnitude, sumY / magnitude, sumZ / magnitude);
  }
  let noiseSeed = variant * 2.37,
    isRusty = options.color === 'rust';
  return (
    builder.add(paintKey, bodyGeometry, null, (posX, posY, posZ) => {
      let radialDistance = Math.hypot(posX, posZ),
        angle = Math.atan2(posZ, posX);
      if (radialDistance < 0.27) {
        let capShade = posY > 0.5 ? 0.62 + 0.3 * valueNoise3D(posX * 9 + noiseSeed, posZ * 9) : 0.6;
        return [capShade, capShade, capShade];
      }
      let rustAmount = Math.pow(valueNoise3D(angle * 2.6 + noiseSeed, 3.1), 2.2),
        bandFactor = posY > 0.6 ? (0.88 - posY) / 0.28 : posY > 0.31 ? (0.6 - posY) / 0.29 : (0.31 - posY) / 0.31,
        shade = 1 - 0.55 * rustAmount * (1 - 0.6 * duplicateClamp(bandFactor, 0, 1)),
        hoopMask = (radialDistance > 0.289 ? 1 : 0) * (0.35 + 0.65 * valueNoise3D(angle * 7 + noiseSeed, posY * 20)),
        rgb = [shade * (1 - 0.25 * hoopMask), shade * (1 - 0.42 * hoopMask), shade * (1 - 0.55 * hoopMask)];
      return (
        typeof paintTint != 'number' && ((rgb[0] *= paintTint[0]), (rgb[1] *= paintTint[1]), (rgb[2] *= paintTint[2])),
        rgb
      );
    }),
    options.open ||
      (builder.add('steel_galv', cylinderGeometry(0.036, 0.038, 0.016, 8), { p: [0.17, 0.891, 0.02] }, 0.8),
      builder.add('steel_galv', cylinderGeometry(0.017, 0.018, 0.014, 8), { p: [-0.16, 0.89, -0.08] }, 0.8)),
    !isRusty &&
      variant % 3 !== 2 &&
      builder.cdecal(game.mats.decal('hazard_flammable'), 0.2855, 0.15, { p: [0, 0.455, 0], r: [0, 0.9 + variant, 0] }),
    variant % 2 === 0 &&
      builder.cdecal(
        game.mats.label('UN 1202', {
          color: isRusty || options.color === 'white' || options.color === 'yellow' ? 'black' : 'white',
          font: 'stencil',
          distress: 0.5,
        }),
        0.2855,
        0.2,
        { p: [0, 0.74, 0], r: [0, 2.6 + variant, 0] },
      ),
    builder.finish(options.lying ? { size: [0.9, 0.6, 0.6] } : {})
  );
}
function addPalletGeometry(builder, rng, { broken: broken = false, stamp: stamp = true, bevel: bevel = false } = {}) {
  let makeBox = bevel
      ? (width, height, depth) => chamferedBoxGeometry(width, height, depth, 0.004)
      : (width, height, depth) => boxGeometry(width, height, depth),
    randomTint = () => {
      let baseTint = rng.range(0.62, 1),
        variation = rng.range(0.9, 1);
      return [baseTint, baseTint * (0.93 + 0.07 * variation), baseTint * (0.82 + 0.18 * variation)];
    },
    jitter = (spread = 0.003) => rng.range(-spread, spread);
  for (let [plankX, plankDepth] of [
    [-0.45, 0.1],
    [0, 0.145],
    [0.45, 0.1],
  ])
    builder.add(
      'wood_pallet',
      makeBox(1.2, 0.022, plankDepth),
      { p: [jitter(), 0.011, plankX + jitter()], r: [0, jitter(0.006), 0] },
      randomTint(),
    );
  let roundedRectPoints = (width, height, bevel = 0.012) => [
    [-width / 2 + bevel, -height / 2],
    [width / 2 - bevel, -height / 2],
    [width / 2, -height / 2 + bevel],
    [width / 2, height / 2 - bevel],
    [width / 2 - bevel, height / 2],
    [-width / 2 + bevel, height / 2],
    [-width / 2, height / 2 - bevel],
    [-width / 2, -height / 2 + bevel],
  ];
  for (let blockX of [-0.5275, 0, 0.5275])
    for (let blockZ of [-0.45, 0, 0.45])
      builder.add(
        'wood_pallet',
        extrudePolygonGeometry(roundedRectPoints(0.145, blockZ === 0 ? 0.145 : 0.1), 0.078, { caps: false, soft: 0 }),
        { p: [blockX + jitter(), 0.061, blockZ + jitter()], r: [-halfPiRadians, jitter(0.03), 0] },
        randomTint().map((tintValue) => tintValue * 0.8),
      );
  for (let boardX of [-0.5275, 0, 0.5275])
    builder.add(
      'wood_pallet',
      makeBox(0.145, 0.022, 1),
      { p: [boardX + jitter(), 0.111, jitter()], r: [0, jitter(0.006), 0] },
      randomTint(),
    );
  if (
    ([
      [-0.4275, 0.145],
      [-0.215, 0.1],
      [0, 0.145],
      [0.215, 0.1],
      [0.4275, 0.145],
    ].forEach(([plankX, plankDepth], plankIndex) => {
      (broken && plankIndex === 3) ||
        builder.add(
          'wood_pallet',
          makeBox(1.2, 0.022, plankDepth),
          { p: [jitter(), 0.133, plankX + jitter(0.006)], r: [jitter(0.004), jitter(0.008), 0] },
          randomTint(),
        );
    }),
    stamp)
  ) {
    let stampLabel = builder.G.mats.label('EUR', { color: 'black', font: 'sans', distress: 0.6 });
    builder.decal(stampLabel, 0.085, { p: [-0.5275, 0.062, 0.5015] });
    builder.decal(stampLabel, 0.085, { p: [0.5275, 0.062, -0.5015], r: [0, piRadians, 0] });
  }
}
function createPallet(game, options, variant) {
  let builder = new ClutterPropBuilder(game, 'pallet', variant);
  return (addPalletGeometry(builder, builder.rng, { broken: !!options.broken, bevel: true }), builder.finish());
}
function createPalletStack(game, options) {
  let builder = new ClutterPropBuilder(game, 'pallet_stack', options.seed || 0),
    rng = builder.rng,
    palletCount = duplicateClamp(options.count | 0 || 8, 1, 12);
  for (let palletIndex = 0; palletIndex < palletCount; palletIndex++) {
    let isTop = palletIndex === palletCount - 1;
    builder.push({
      p: [palletIndex ? rng.range(-0.028, 0.028) : 0, palletIndex * 0.144, palletIndex ? rng.range(-0.022, 0.022) : 0],
      r: [0, rng.range(-0.035, 0.035) + (rng() < 0.3 ? piRadians : 0) + (isTop ? rng.range(-0.06, 0.06) : 0), 0],
    });
    addPalletGeometry(builder, rng, { broken: !isTop && rng() < 0.2, stamp: palletIndex % 3 === 0, bevel: isTop });
    builder.pop();
  }
  return builder.finish({ size: [1.2, palletCount * 0.144, 1] });
}
function addWoodenCrateGeometry(
  builder,
  width,
  height,
  depth,
  { detail: detail = true, label: labelText = 'FRAGILE', code: codeText = 'B4-117', skids: skids = true } = {},
) {
  let rng = builder.rng,
    game = builder.G,
    slatThickness = 0.022,
    frameWidth = 0.07,
    skidHeight = skids ? 0.07 : 0,
    bodyHeight = height - skidHeight,
    bodyCenterY = skidHeight + bodyHeight / 2,
    tintFn = (scale = 1) => {
      let baseTint = rng.range(0.7, 1) * scale;
      return [baseTint, baseTint * rng.range(0.92, 1), baseTint * rng.range(0.82, 0.95)];
    },
    makeBox = detail
      ? (width, height, depth) => chamferedBoxGeometry(width, height, depth, 0.004)
      : (width, height, depth) => boxGeometry(width, height, depth);
  if (skids)
    for (let skidX of [-(width / 2 - 0.13), 0, width / 2 - 0.13])
      builder.add(
        'wood_pallet',
        chamferedBoxGeometry(0.09, skidHeight, depth - 0.02, 0.006),
        { p: [skidX, skidHeight / 2, 0] },
        tintFn(0.6),
      );
  builder.add(
    'wood_dark',
    boxGeometry(
      width - 2 * slatThickness - 0.012,
      bodyHeight - slatThickness - 0.012,
      depth - 2 * slatThickness - 0.012,
    ),
    { p: [0, skidHeight + (bodyHeight - slatThickness - 0.012) / 2 + 0.002, 0] },
    0.25,
  );
  let sideSlatCount = Math.max(3, Math.round(bodyHeight / 0.125)),
    slatHeight = bodyHeight / sideSlatCount;
  for (let slatIndex = 0; slatIndex < sideSlatCount; slatIndex++) {
    let slatCenterY = skidHeight + slatHeight * (slatIndex + 0.5);
    for (let [faceKey, panelWidth, faceDistance] of [
      ['pz', width, depth / 2 - slatThickness],
      ['nz', width, depth / 2 - slatThickness],
      ['px', depth, width / 2 - slatThickness],
      ['nx', depth, width / 2 - slatThickness],
    ]) {
      let slatDistance = faceDistance - rng.range(0, 0.004),
        slatPosition =
          faceKey === 'pz'
            ? [0, slatCenterY, slatDistance]
            : faceKey === 'nz'
              ? [0, slatCenterY, -slatDistance]
              : faceKey === 'px'
                ? [slatDistance, slatCenterY, 0]
                : [-slatDistance, slatCenterY, 0];
      builder.add(
        'wood_pallet',
        uvOffsetPlaneGeometry(panelWidth - 0.03, slatHeight - 0.005, rng() * 3, rng() * 3),
        { p: slatPosition, r: facingYawRotations[faceKey] },
        tintFn(),
      );
    }
  }
  let topSlatCount = Math.max(3, Math.round(depth / 0.13)),
    topSlatDepth = (depth - 0.02) / topSlatCount;
  for (let topSlatIndex = 0; topSlatIndex < topSlatCount; topSlatIndex++)
    builder.add(
      'wood_pallet',
      uvOffsetPlaneGeometry(width - 0.03, topSlatDepth - 0.005, rng() * 3, rng() * 3),
      {
        p: [0, height - slatThickness - rng.range(0, 0.003), -depth / 2 + 0.01 + topSlatDepth * (topSlatIndex + 0.5)],
        r: [-halfPiRadians, 0, 0],
      },
      tintFn(),
    );
  let braceAngle = Math.atan2(bodyHeight - 2 * frameWidth, width - 2 * frameWidth),
    braceLength = Math.hypot(width - 2 * frameWidth, bodyHeight - 2 * frameWidth);
  for (let sideSign of [1, -1]) {
    let edgeZ = sideSign * (depth / 2 - slatThickness / 2);
    builder.add(
      'wood_pallet',
      makeBox(width, frameWidth, slatThickness),
      { p: [0, skidHeight + frameWidth / 2, edgeZ] },
      tintFn(0.85),
    );
    builder.add(
      'wood_pallet',
      makeBox(width, frameWidth, slatThickness),
      { p: [0, height - frameWidth / 2, edgeZ] },
      tintFn(0.85),
    );
    for (let xSign of [1, -1])
      builder.add(
        'wood_pallet',
        makeBox(frameWidth, bodyHeight - 2 * frameWidth, slatThickness),
        { p: [xSign * (width / 2 - frameWidth / 2), bodyCenterY, edgeZ] },
        tintFn(0.85),
      );
    if (detail) {
      builder.add(
        'wood_pallet',
        chamferedBoxGeometry(braceLength, frameWidth * 0.85, slatThickness * 0.8, 0.004),
        { p: [0, bodyCenterY, sideSign * (depth / 2 - slatThickness * 0.6)], r: [0, 0, sideSign * braceAngle] },
        tintFn(0.8),
      );
    }
    let edgeX = sideSign * (width / 2 - slatThickness / 2),
      innerDepth = depth - 2 * slatThickness;
    for (let zSign of [1, -1])
      builder.add(
        'wood_pallet',
        makeBox(slatThickness, bodyHeight, frameWidth),
        { p: [edgeX, bodyCenterY, zSign * (innerDepth / 2 - frameWidth / 2)] },
        tintFn(0.85),
      );
    builder.add(
      'wood_pallet',
      makeBox(slatThickness, frameWidth, innerDepth - 2 * frameWidth),
      { p: [edgeX, skidHeight + frameWidth / 2, 0] },
      tintFn(0.85),
    );
    builder.add(
      'wood_pallet',
      makeBox(slatThickness, frameWidth, innerDepth - 2 * frameWidth),
      { p: [edgeX, height - frameWidth / 2, 0] },
      tintFn(0.85),
    );
    builder.add(
      'wood_pallet',
      makeBox(width, slatThickness, frameWidth),
      { p: [0, height - slatThickness / 2, sideSign * (depth / 2 - frameWidth / 2)] },
      tintFn(0.85),
    );
    builder.add(
      'wood_pallet',
      makeBox(frameWidth, slatThickness, depth - 2 * frameWidth),
      { p: [sideSign * (width / 2 - frameWidth / 2), height - slatThickness / 2, 0] },
      tintFn(0.85),
    );
  }
  if (detail) {
    builder.add(
      'wood_pallet',
      chamferedBoxGeometry(frameWidth, slatThickness, depth - 2 * frameWidth, 0.004),
      { p: [0, height - slatThickness / 2, 0] },
      tintFn(0.85),
    );
  }
  let cornerPlateSize = 0.085,
    randomTint = () => {
      let tintValue = rng.range(0.55, 0.9);
      return [tintValue, tintValue * 0.9, tintValue * 0.8];
    };
  for (let xSign of [1, -1])
    for (let zSign of [1, -1])
      for (let isTop of detail ? [1, 0] : [1]) {
        let cornerY = isTop ? height - cornerPlateSize / 2 : skidHeight + cornerPlateSize / 2,
          tint = randomTint();
        builder.add(
          'steel_galv',
          boxGeometry(cornerPlateSize, cornerPlateSize, 0.003),
          { p: [xSign * (width / 2 - cornerPlateSize / 2), cornerY, zSign * (depth / 2 + 0.0015)] },
          tint,
        );
        builder.add(
          'steel_galv',
          boxGeometry(0.003, cornerPlateSize, cornerPlateSize),
          { p: [xSign * (width / 2 + 0.0015), cornerY, zSign * (depth / 2 - cornerPlateSize / 2)] },
          tint,
        );
        if (isTop) {
          builder.add(
            'steel_galv',
            boxGeometry(cornerPlateSize, 0.003, cornerPlateSize),
            {
              p: [
                xSign * (width / 2 - cornerPlateSize / 2),
                height + 0.0015,
                zSign * (depth / 2 - cornerPlateSize / 2),
              ],
            },
            tint,
          );
        }
      }
  let faceZ = depth / 2 - slatThickness + 0.003,
    labelHeight = Math.min(0.11, bodyHeight * 0.15);
  if (labelText) {
    builder.label(labelText, { color: 'black', font: 'stencil', distress: 0.25 }, width * 0.4, labelHeight, {
      p: [-width * 0.2, height - frameWidth - labelHeight * 0.95, faceZ],
    });
    builder.label(labelText, { color: 'black', font: 'stencil', distress: 0.25 }, width * 0.4, labelHeight, {
      p: [width * 0.2, height - frameWidth - labelHeight * 0.95, -faceZ],
      r: [0, piRadians, 0],
    });
    builder.decal(game.mats.decal('arrow'), Math.min(0.14, bodyHeight * 0.2), {
      p: [width * 0.27, skidHeight + frameWidth + bodyHeight * 0.16, faceZ],
      r: [0, 0, halfPiRadians],
    });
  }
  if (codeText) {
    builder.label(codeText, { color: 'black', font: 'stencil', distress: 0.3 }, depth * 0.5, labelHeight * 0.9, {
      p: [width / 2 - slatThickness + 0.003, bodyCenterY + bodyHeight * 0.12, 0],
      r: facingYawRotations.px,
    });
  }
  if (detail) {
    builder.decal(game.mats.decal('logo_b'), Math.min(0.2, bodyHeight * 0.25), {
      p: [-(width / 2 - slatThickness + 0.003), bodyCenterY - bodyHeight * 0.05, 0],
      r: facingYawRotations.nx,
    });
  }
}
function createWoodenCrate(game, options) {
  let builder = new ClutterPropBuilder(game, 'crate_wood', options.seed || 0);
  return (
    addWoodenCrateGeometry(builder, 1.1, 1, 0.9, {
      label:
        options.label === undefined
          ? ['FRAGILE', 'THIS SIDE UP', 'KEEP DRY', 'MACHINE PARTS'][builder.seed % 4]
          : options.label,
      code: options.code || 'B4-' + [117, 204, 318][builder.seed % 3],
    }),
    builder.finish()
  );
}
function createCrateStack(game, options) {
  let builder = new ClutterPropBuilder(game, 'crate_stack', options.seed || 0),
    rng = builder.rng;
  addWoodenCrateGeometry(builder, 1.2, 0.95, 1, { label: 'HEAVY', code: 'SLT 04' + (builder.seed % 2) });
  let bottomCrate = {
    x: rng.range(-0.1, 0.02),
    z: rng.range(-0.05, 0.05),
    th: (rng() < 0.5 ? -1 : 1) * rng.range(0.1, 0.16),
    L: 0.86,
    W: 0.72,
  };
  builder.push({ p: [bottomCrate.x, 0.95, bottomCrate.z], r: [0, bottomCrate.th, 0] });
  addWoodenCrateGeometry(builder, bottomCrate.L, 0.6, bottomCrate.W, {
    detail: false,
    skids: false,
    label: 'FRAGILE',
    code: 'B4-204',
  });
  builder.pop();
  let topCrate = {
    x: bottomCrate.x + rng.range(-0.05, 0.05),
    z: bottomCrate.z + rng.range(-0.04, 0.04),
    th: rng.range(-0.12, 0.12),
  };
  builder.push({ p: [topCrate.x, 1.55, topCrate.z], r: [0, topCrate.th, 0] });
  addWoodenCrateGeometry(builder, 0.55, 0.35, 0.45, { detail: false, skids: false, label: '', code: '' });
  builder.pop();
  let depthAt = (worldX, crate, angle, offset, height) => {
    let localDepth = (worldX - crate.x - height * offset * Math.sin(angle)) / Math.cos(angle);
    return crate.z - localDepth * Math.sin(angle) + height * offset * Math.cos(angle);
  };
  for (let strapX of [-0.2, 0.17]) {
    let strapPoints = [],
      sidePoints = (sideSign) => [
        [strapX, 0.09, sideSign * 0.506],
        [strapX, 0.956, sideSign * 0.506],
        [strapX, 1.556, depthAt(strapX, bottomCrate, bottomCrate.th, bottomCrate.W / 2, sideSign) + sideSign * 0.006],
        [strapX, 1.906, depthAt(strapX, topCrate, topCrate.th, 0.225, sideSign) + sideSign * 0.006],
      ];
    strapPoints.push(...sidePoints(1), ...sidePoints(-1).reverse());
    builder.add('paint_orange', doubleSidedRibbonGeometry(strapPoints, [0.02, 0, 0]), null, [1, 0.8, 0.5]);
    builder.add('steel_worn', chamferedBoxGeometry(0.06, 0.09, 0.025, 0.006), { p: [strapX, 0.62, 0.5 + 0.016] }, 0.8);
    builder.add(
      'steel_dark',
      cylinderBetweenPoints([strapX - 0.035, 0.66, 0.53], [strapX + 0.035, 0.66, 0.53], 0.008, 6, true),
      null,
      0.8,
    );
  }
  return builder.finish();
}
function createIbcTote(game, options) {
  let builder = new ClutterPropBuilder(game, 'ibc_tote', options.seed || 0),
    rng = builder.rng,
    randomTint = () => rng.range(0.75, 1);
  for (let skidZ of [-0.44, 0, 0.44])
    builder.add('steel_galv', boxGeometry(1.2, 0.028, 0.1), { p: [0, 0.014, skidZ] }, randomTint());
  for (let blockX of [-0.54, 0, 0.54])
    for (let blockZ of [-0.44, 0, 0.44])
      builder.add(
        'steel_galv',
        chamferedBoxGeometry(0.12, 0.074, 0.1, 0.008),
        { p: [blockX, 0.065, blockZ] },
        randomTint() * 0.85,
      );
  for (let railZ of [-0.48, 0.48])
    builder.add('steel_galv', chamferedBoxGeometry(1.2, 0.03, 0.04, 0.006), { p: [0, 0.115, railZ] }, randomTint());
  for (let railX of [-0.58, 0.58])
    builder.add('steel_galv', chamferedBoxGeometry(0.04, 0.03, 0.92, 0.006), { p: [railX, 0.115, 0] }, randomTint());
  builder.add('steel_galv', boxGeometry(1.12, 0.012, 0.92), { p: [0, 0.124, 0] }, 0.6);
  let tankWidth = 1.1,
    tankHeight = 0.95,
    tankDepth = 0.9,
    tankCenterY = 0.13 + tankHeight / 2,
    tankGeometry = roundedBoxGeometry(tankWidth, tankHeight, tankDepth, 0.07, 8, 6, 8);
  transformVertexPositions(tankGeometry, (vertex) => {
    let normX = vertex.x / (tankWidth / 2),
      normY = vertex.y / (tankHeight / 2),
      normZ = vertex.z / (tankDepth / 2),
      bulgeYZ = Math.cos(halfPiRadians * normY) * Math.cos(halfPiRadians * normZ),
      bulgeXZ = Math.cos(halfPiRadians * normX) * Math.cos(halfPiRadians * normZ),
      bulgeXY = Math.cos(halfPiRadians * normX) * Math.cos(halfPiRadians * normY);
    if (Math.abs(normX) > 0.9) {
      vertex.x +=
        Math.sign(normX) * (0.016 * bulgeYZ + 0.004 * Math.abs(Math.sin((vertex.y * piRadians) / 0.22)) * bulgeYZ);
    }
    if (Math.abs(normZ) > 0.9) {
      vertex.z +=
        Math.sign(normZ) * (0.016 * bulgeXY + 0.004 * Math.abs(Math.sin((vertex.y * piRadians) / 0.22)) * bulgeXY);
    }
    if (normY > 0.9) {
      vertex.y += 0.012 * bulgeXZ - 0.01 * Math.max(0, 1 - Math.hypot(vertex.x, vertex.z) / 0.3);
    }
  });
  computeSmoothVertexNormals(tankGeometry);
  let fillLevelY = 0.13 + tankHeight * rng.range(0.45, 0.8),
    noiseSeed = builder.seed * 1.3,
    tankMaterial = builder.mat('plastic_grey', { color: 14278096 });
  builder.add(tankMaterial, tankGeometry, { p: [0, tankCenterY, 0] }, (posX, posY, posZ) => {
    let fillFactor = smoothstepBetween(
        fillLevelY - 0.03,
        fillLevelY + 0.03,
        posY + 0.02 * valueNoise3D(posX * 3 + noiseSeed, posZ * 3),
      ),
      shade = 0.9 + 0.1 * valueNoise3D(posX * 6, posY * 6 + noiseSeed, posZ * 6);
    return [shade * (0.52 + 0.48 * fillFactor), shade * (0.6 + 0.4 * fillFactor), shade * (0.66 + 0.34 * fillFactor)];
  });
  builder.add(tankMaterial, cylinderGeometry(0.12, 0.125, 0.03, 14), { p: [0, 0.13 + tankHeight + 0.005, 0] }, 0.9);
  builder.add(
    'plastic_red',
    latheGeometryFromProfile(
      [
        [0.105, 0],
        [0.105, 0.042],
        [0.105, 0.042],
        [0.09, 0.05],
        [0, 0.05],
      ],
      14,
    ),
    { p: [0, 0.13 + tankHeight + 0.015, 0] },
    0.9,
  );
  for (let ribIndex = 0; ribIndex < 8; ribIndex++) {
    let ribAngle = (ribIndex * piRadians) / 4;
    builder.add(
      'plastic_red',
      boxGeometry(0.012, 0.04, 0.02),
      { p: [Math.cos(ribAngle) * 0.108, 0.13 + tankHeight + 0.036, Math.sin(ribAngle) * 0.108], r: [0, -ribAngle, 0] },
      0.8,
    );
  }
  let cageHalfWidth = 0.575,
    cageHalfDepth = 0.475,
    cageBaseY = 0.13,
    cageTopY = 1.1,
    cageBarRadius = 0.011;
  for (let barY of [0.2, 0.42, 0.64, 0.86, cageTopY]) {
    let barRadius = barY === cageTopY ? 0.014 : cageBarRadius;
    for (let sideSign of [1, -1]) {
      builder.add(
        'steel_galv',
        cylinderBetweenPoints(
          [-cageHalfWidth, barY, sideSign * cageHalfDepth],
          [cageHalfWidth, barY, sideSign * cageHalfDepth],
          barRadius,
          5,
        ),
        null,
        randomTint(),
      );
      builder.add(
        'steel_galv',
        cylinderBetweenPoints(
          [sideSign * cageHalfWidth, barY, -cageHalfDepth],
          [sideSign * cageHalfWidth, barY, cageHalfDepth],
          barRadius,
          5,
        ),
        null,
        randomTint(),
      );
    }
  }
  for (let sideSign of [1, -1]) {
    for (let uprightX = -0.46; uprightX <= 0.461; uprightX += 0.184)
      builder.add(
        'steel_galv',
        cylinderBetweenPoints(
          [uprightX, cageBaseY, sideSign * (cageHalfDepth - 0.012)],
          [uprightX, cageTopY, sideSign * (cageHalfDepth - 0.012)],
          cageBarRadius,
          5,
        ),
        null,
        randomTint(),
      );
    for (let uprightZ = -0.36; uprightZ <= 0.361; uprightZ += 0.18)
      builder.add(
        'steel_galv',
        cylinderBetweenPoints(
          [sideSign * (cageHalfWidth - 0.012), cageBaseY, uprightZ],
          [sideSign * (cageHalfWidth - 0.012), cageTopY, uprightZ],
          cageBarRadius,
          5,
        ),
        null,
        randomTint(),
      );
    builder.add(
      'steel_galv',
      cylinderBetweenPoints(
        [sideSign * 0.28, cageTopY + 0.01, -cageHalfDepth],
        [sideSign * 0.28, cageTopY + 0.01, cageHalfDepth],
        0.013,
        5,
      ),
      null,
      randomTint(),
    );
  }
  return (
    builder.add(
      'aluminium',
      chamferedBoxGeometry(0.42, 0.3, 0.004, 0.0015),
      { p: [-0.1, 0.72, cageHalfDepth + 0.014] },
      0.85,
    ),
    builder.label('IBC 1000 L', { color: 'black', font: 'sans', distress: 0.2 }, 0.36, 0.06, {
      p: [-0.1, 0.8, cageHalfDepth + 0.0175],
    }),
    builder.decal(game.mats.decal(['hazard_flammable', 'hazard_general'][builder.seed % 2]), 0.15, {
      p: [-0.19, 0.67, cageHalfDepth + 0.0175],
    }),
    builder.decal(game.mats.decal('numbers_0_9'), 0.2, { p: [0, 0.66, cageHalfDepth + 0.0175] }),
    builder.decal(game.mats.decal('leak_stain'), 0.3, {
      p: [cageHalfWidth + 0.004, 0.3, 0.02],
      r: facingYawRotations.px,
    }),
    builder.add('polymer_black', cylinderBetweenPoints([0.52, 0.2, 0], [0.575, 0.2, 0], 0.05, 10, true), null, 1),
    builder.add('plastic_red', cylinderBetweenPoints([0.575, 0.2, 0], [0.598, 0.2, 0], 0.045, 10, true), null, 0.9),
    builder.add(
      'plastic_red',
      chamferedBoxGeometry(0.02, 0.022, 0.13, 0.005),
      { p: [0.55, 0.262, 0.02], r: [0, 0.4, 0] },
      0.9,
    ),
    builder.add('polymer_black', cylinderGeometry(0.012, 0.012, 0.03, 6), { p: [0.55, 0.245, 0] }),
    builder.finish()
  );
}
function discPlankSliceGeometries(
  radius,
  plankCount,
  random,
  // No effect today: a leftover random source parameter; both call sites pass three arguments and
  // nothing reads it (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  unusedRandom = 0,
) {
  let sliceGeometries = [],
    plankWidth = (2 * radius) / plankCount;
  for (let plankIndex = 0; plankIndex < plankCount; plankIndex++) {
    let plankStartX = -radius + plankIndex * plankWidth + 0.003,
      plankEndX = -radius + (plankIndex + 1) * plankWidth - 0.003,
      sliceColumns = [plankStartX, (plankStartX + plankEndX) / 2, plankEndX],
      positions = [],
      normals = [],
      uvs = [],
      indices = [],
      halfHeightAt = (columnX) => Math.sqrt(Math.max(0, radius * radius - columnX * columnX)),
      uvShiftU = random() * 2,
      uvShiftV = random() * 2;
    for (let columnX of sliceColumns) {
      positions.push(columnX, -halfHeightAt(columnX), 0, columnX, halfHeightAt(columnX), 0);
      normals.push(0, 0, 1, 0, 0, 1);
      uvs.push(
        -halfHeightAt(columnX) + uvShiftU,
        columnX + uvShiftV,
        halfHeightAt(columnX) + uvShiftU,
        columnX + uvShiftV,
      );
    }
    indices.push(0, 2, 3, 0, 3, 1, 2, 4, 5, 2, 5, 3);
    let geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(indices);
    sliceGeometries.push(geometry);
  }
  return sliceGeometries;
}
function createCableReel(game, options) {
  let builder = new ClutterPropBuilder(game, 'cable_reel', options.seed || 0),
    rng = builder.rng,
    flangeRadius = 0.65,
    reelCenterY = flangeRadius,
    flangeSpacing = 0.4,
    flangeThickness = 0.045,
    randomTint = (scale = 1) => {
      let tintValue = rng.range(0.7, 1) * scale;
      return [tintValue, tintValue * rng.range(0.93, 1), tintValue * rng.range(0.85, 0.97)];
    },
    leanAngle = rng.range(-0.5, 0.5);
  builder.push({ p: [0, reelCenterY, 0], r: [0, 0, leanAngle] });
  for (let sideSign of [1, -1]) {
    for (let plankGeometry of discPlankSliceGeometries(flangeRadius - 0.004, 9, rng))
      builder.add(
        'wood_dark',
        plankGeometry,
        { p: [0, 0, sideSign * (flangeSpacing + rng.range(0, 0.003))], r: [0, sideSign > 0 ? 0 : piRadians, 0] },
        randomTint(),
      );
    for (let plankGeometry of discPlankSliceGeometries(flangeRadius - 0.004, 9, rng))
      builder.add(
        'wood_dark',
        plankGeometry,
        {
          p: [0, 0, sideSign * (flangeSpacing - flangeThickness)],
          r: [0, sideSign > 0 ? piRadians : 0, halfPiRadians],
        },
        randomTint(0.8),
      );
    builder.add(
      'wood_dark',
      cylinderGeometry(flangeRadius, flangeRadius, flangeThickness, 24, true),
      { p: [0, 0, sideSign * (flangeSpacing - flangeThickness / 2)], r: [halfPiRadians, 0, 0] },
      randomTint(0.75),
    );
    builder.add(
      'steel_dark',
      cylinderGeometry(0.105, 0.105, 0.008, 12),
      { p: [0, 0, sideSign * (flangeSpacing + 0.006)], r: [halfPiRadians, 0, 0] },
      0.9,
    );
    builder.add(
      'polymer_black',
      cylinderGeometry(0.04, 0.04, 0.004, 10),
      { p: [0, 0, sideSign * (flangeSpacing + 0.0105)], r: [halfPiRadians, 0, 0] },
      0.3,
    );
    for (let boltIndex = 0; boltIndex < 6; boltIndex++) {
      let boltAngle = (boltIndex * piRadians) / 3 + 0.3;
      builder.add(
        'steel_galv',
        cylinderGeometry(0.017, 0.017, 0.014, 6),
        {
          p: [Math.cos(boltAngle) * 0.3, Math.sin(boltAngle) * 0.3, sideSign * (flangeSpacing + 0.006)],
          r: [halfPiRadians, 0, 0],
        },
        rng.range(0.5, 0.9),
      );
    }
    builder.label(
      sideSign > 0 ? 'NYY-J 4x95 mm2  500 m' : 'SALTLINE TERMINAL',
      { color: 'white', font: 'stencil', distress: 0.45 },
      0.7,
      0.085,
      { p: [0, 0.4, sideSign * (flangeSpacing + 0.006)], r: [0, sideSign > 0 ? 0 : piRadians, 0] },
    );
    if (sideSign > 0) {
      builder.decal(game.mats.decal('arrow'), 0.2, { p: [0.36, -0.2, flangeSpacing + 0.006], r: [0, 0, -1.2] });
    }
  }
  let coilSegmentCount = 16,
    drumHalfWidth = flangeSpacing - flangeThickness,
    segmentSpacing = (2 * drumHalfWidth) / coilSegmentCount,
    coilRadius = 0.47,
    coilProfile = [];
  for (let segmentIndex = 0; segmentIndex <= coilSegmentCount; segmentIndex++) {
    coilProfile.push([coilRadius - 0.017, -drumHalfWidth + segmentIndex * segmentSpacing]);
    if (segmentIndex < coilSegmentCount) {
      coilProfile.push([coilRadius, -drumHalfWidth + (segmentIndex + 0.5) * segmentSpacing]);
    }
  }
  let noiseSeed = builder.seed * 0.7;
  builder.add(
    'rubber',
    latheGeometryFromProfile(coilProfile, 20),
    { r: [halfPiRadians, 0, 0] },
    (posX, posY, posZ) => 0.7 + 0.5 * valueNoise3D(Math.atan2(posY, posX) * 2 + noiseSeed, posZ * 30),
  );
  builder.pop();
  let cableBaseZ = 0.2,
    cablePoints = [];
  for (let wrapAngle = 1.9; wrapAngle >= -0.25; wrapAngle -= 0.36)
    cablePoints.push([
      Math.cos(wrapAngle) * (coilRadius + 0.012),
      reelCenterY + Math.sin(wrapAngle) * (coilRadius + 0.012),
      cableBaseZ + (1.9 - wrapAngle) * 0.02,
    ]);
  cablePoints.push(
    [0.53, 0.3, cableBaseZ + 0.05],
    [0.56, 0.08, cableBaseZ + 0.06],
    [0.5, 0.024, cableBaseZ + 0.02],
    [0.3, 0.022, cableBaseZ - 0.1],
    [0.05, 0.022, cableBaseZ - 0.02],
    [-0.2, 0.022, cableBaseZ + 0.06],
    [-0.38, 0.022, cableBaseZ - 0.05],
  );
  builder.add('rubber', tubeGeometry(cablePoints, 0.02, 6, false, 0.5), null, 0.9);
  builder.add(
    'brass',
    cylinderBetweenPoints([-0.38, 0.022, cableBaseZ - 0.05], [-0.41, 0.022, cableBaseZ - 0.07], 0.014, 6, true),
    null,
    0.9,
  );
  for (let flangeZ of [flangeSpacing - flangeThickness / 2, -(flangeSpacing - flangeThickness / 2)]) {
    builder.add(
      'wood_pallet',
      extrudePolygonGeometry(
        [
          [0.14, 0],
          [0.37, 0],
          [0.37, 0.1],
        ],
        0.1,
        { soft: 0 },
      ),
      { p: [0, 0, flangeZ] },
      randomTint(0.8),
    );
    builder.add(
      'wood_pallet',
      extrudePolygonGeometry(
        [
          [-0.37, 0],
          [-0.14, 0],
          [-0.37, 0.1],
        ],
        0.1,
        { soft: 0 },
      ),
      { p: [0, 0, flangeZ] },
      randomTint(0.8),
    );
  }
  return builder.finish();
}
function createTireStack(game, options) {
  let builder = new ClutterPropBuilder(game, 'tire_stack', options.seed || 0),
    rng = builder.rng,
    tireCount = duplicateClamp(options.count | 0 || 4, 1, 5);
  for (let tireIndex = 0; tireIndex < tireCount; tireIndex++) {
    let tireShape = tireGeometry(0.39, 0.25, 0.215, tireCount > 4 ? 16 : 20),
      placement = {
        p: [
          tireIndex ? rng.range(-0.022, 0.022) : 0,
          tireIndex * 0.25 - (tireIndex ? 0.004 : 0),
          tireIndex ? rng.range(-0.022, 0.022) : 0,
        ],
        r: [0, rng() * 6, 0],
      },
      tint = rng.range(0.75, 1),
      noiseSeed = tireIndex * 3.1;
    builder.add('tire', tireShape, placement, (posX, posY, posZ) => {
      let radialDistance = Math.hypot(posX - placement.p[0], posZ - placement.p[2]);
      return (
        tint *
        (radialDistance < 0.23
          ? 0.5
          : 0.8 + 0.2 * valueNoise3D(Math.atan2(posZ, posX) * 3 + noiseSeed, radialDistance * 30))
      );
    });
  }
  return builder.finish({ size: [0.8, tireCount * 0.25, 0.8] });
}
function createJerryCan(game, options, variant) {
  let builder = new ClutterPropBuilder(game, 'jerry_can', variant),
    [paintKey, paintTint] = resolvePaintMaterial(options.color, 'olive'),
    bodyGeometry = roundedBoxGeometry(0.336, 0.36, 0.156, 0.022, 3, 3, 3, 'bottom'),
    slantedTopAt = (posX, posY) => (posY > 0.3 && posX > 0.04 ? posY - (posX - 0.04) * 0.5 : posY);
  transformVertexPositions(bodyGeometry, (vertex) => {
    vertex.y = slantedTopAt(vertex.x, vertex.y);
    if (Math.abs(vertex.z) > 0.07 && Math.abs(vertex.x) < 0.14 && vertex.y > 0.04 && vertex.y < 0.3) {
      vertex.z *= 1.02;
    }
  });
  bodyGeometry.computeVertexNormals();
  builder.add(paintKey, bodyGeometry, null, paintTint);
  builder.add(
    paintKey,
    extrudePolygonGeometry(
      [
        [-0.172, 0],
        [0.172, 0],
        [0.172, 0.297],
        [0.045, 0.364],
        [-0.172, 0.364],
      ],
      0.007,
      { soft: 0 },
    ),
    null,
    typeof paintTint == 'number' ? 0.8 : paintTint.map((tintComponent) => tintComponent * 0.8),
  );
  let ribLength = 0.24,
    ribHeight = 0.2,
    ribCenterX = -0.025,
    ribCenterY = 0.165,
    braceLength = Math.hypot(ribLength, ribHeight) - 0.02,
    braceAngle = Math.atan2(ribHeight, ribLength);
  for (let sideSign of [1, -1]) {
    let faceZ = sideSign * 0.079;
    for (let ySign of [1, -1])
      builder.add(
        paintKey,
        chamferedBoxGeometry(ribLength, 0.016, 0.007, 0.003),
        { p: [ribCenterX, ribCenterY + (ySign * ribHeight) / 2, faceZ] },
        paintTint,
      );
    for (let xSign of [1, -1])
      builder.add(
        paintKey,
        chamferedBoxGeometry(0.016, ribHeight, 0.007, 0.003),
        { p: [ribCenterX + (xSign * ribLength) / 2, ribCenterY, faceZ] },
        paintTint,
      );
    for (let braceSign of [1, -1])
      builder.add(
        paintKey,
        chamferedBoxGeometry(braceLength, 0.018, 0.008, 0.003),
        { p: [ribCenterX, ribCenterY, faceZ], r: [0, 0, braceSign * braceAngle] },
        paintTint,
      );
  }
  for (let handleZ of [-0.042, 0, 0.042])
    builder.add(
      paintKey,
      tubeGeometry(
        [
          [-0.135, 0.35, handleZ],
          [-0.125, 0.42, handleZ],
          [-0.09, 0.44, handleZ],
          [-0.02, 0.44, handleZ],
          [0.01, 0.42, handleZ],
          [0.02, 0.35, handleZ],
        ],
        0.0105,
        5,
        false,
        0.5,
      ),
      null,
      paintTint,
    );
  let spoutStart = [0.1, 0.33, 0],
    spoutDirection = [0.42, 0.9, 0],
    spoutPointAt = (along) => [spoutStart[0] + spoutDirection[0] * along, spoutStart[1] + spoutDirection[1] * along, 0];
  return (
    builder.add(
      paintKey,
      cylinderBetweenPoints(spoutPointAt(-0.02), spoutPointAt(0.07), 0.03, 8, true),
      null,
      paintTint,
    ),
    builder.add('steel_dark', cylinderBetweenPoints(spoutPointAt(0.07), spoutPointAt(0.1), 0.036, 8, true), null, 0.9),
    builder.add(
      'steel_galv',
      chamferedBoxGeometry(0.07, 0.008, 0.02, 0.002),
      { p: spoutPointAt(0.108), r: [0, 0, -0.44] },
      0.8,
    ),
    builder.decal(game.mats.decal('hazard_flammable'), 0.055, { p: [0.125, 0.25, 0.0795] }),
    builder.decal(game.mats.decal('hazard_flammable'), 0.055, { p: [-0.125, 0.25, -0.0795], r: [0, piRadians, 0] }),
    builder.finish()
  );
}
function createTrafficCone(game, options, variant) {
  let builder = new ClutterPropBuilder(game, 'traffic_cone', variant),
    rng = builder.rng,
    noiseSeed = variant * 4.1;
  if (options.lying) {
    builder.push({ p: [-0.34, 0.18, 0], r: [0, rng() * 6, 0] });
    builder.push({ r: [0, 0, -halfPiRadians + 0.16] });
  }
  let radiusAt = (height) => 0.128 + ((0.031 - 0.128) * (height - 0.05)) / (0.685 - 0.05);
  builder.add('rubber', chamferedBoxGeometry(0.36, 0.03, 0.36, 0.008, 'bottom'), null, 0.9);
  let shadeAt = (posX, posY, posZ) => {
      let noiseValue = valueNoise3D(Math.atan2(posZ, posX) * 3 + noiseSeed, posY * 14);
      return noiseValue > 0.68 ? 0.45 : 0.85 + 0.15 * noiseValue;
    },
    sectionGeometry = (lowerY, upperY, lowerProfile = [], upperProfile = []) =>
      latheGeometryFromProfile(
        [...lowerProfile, [radiusAt(lowerY), lowerY], [radiusAt(upperY), upperY], ...upperProfile],
        16,
      ),
    redPlasticMaterial = builder.mat('plastic_red', { color: 12734234 }),
    greyPlasticMaterial = builder.mat('plastic_grey', { color: 13224386 });
  return (
    builder.add(
      redPlasticMaterial,
      sectionGeometry(0.05, 0.36, [
        [0.165, 0.03],
        [0.15, 0.04],
        [0.136, 0.05],
      ]),
      null,
      shadeAt,
    ),
    builder.add(
      greyPlasticMaterial,
      sectionGeometry(0.36, 0.5),
      null,
      (posX, posY, posZ) => 0.85 * shadeAt(posX, posY, posZ),
    ),
    builder.add(redPlasticMaterial, sectionGeometry(0.5, 0.56), null, shadeAt),
    builder.add(
      greyPlasticMaterial,
      sectionGeometry(0.56, 0.61),
      null,
      (posX, posY, posZ) => 0.85 * shadeAt(posX, posY, posZ),
    ),
    builder.add(
      redPlasticMaterial,
      sectionGeometry(
        0.61,
        0.685,
        [],
        [
          [0.028, 0.696],
          [0.018, 0.7],
          [0.018, 0.7],
          [0, 0.7],
        ],
      ),
      null,
      shadeAt,
    ),
    options.lying && (builder.pop(), builder.pop()),
    builder.finish(options.lying ? { size: [0.72, 0.36, 0.36] } : {})
  );
}
function createGasCylinders(game, options) {
  let builder = new ClutterPropBuilder(game, 'gas_cylinders', options.seed || 0),
    rng = builder.rng,
    radialSegments = 12,
    randomTint = () => rng.range(0.6, 0.9);
  builder.add('diamond_plate', chamferedBoxGeometry(0.9, 0.016, 0.5, 0.004, 'bottom'), null, 0.8);
  for (let rackPostX of [-0.43, 0.43]) {
    builder.add(
      'steel_dark',
      chamferedBoxGeometry(0.04, 1.14, 0.04, 0.005),
      { p: [rackPostX, 0.585, -0.225] },
      randomTint(),
    );
    builder.add(
      'steel_dark',
      chamferedBoxGeometry(0.036, 0.036, 0.43, 0.005),
      { p: [rackPostX, 1.06, -0.01] },
      randomTint(),
    );
    builder.add(
      'steel_dark',
      chamferedBoxGeometry(0.036, 0.036, 0.43, 0.005),
      { p: [rackPostX, 0.3, -0.01] },
      randomTint(),
    );
    builder.add(
      'steel_dark',
      chamferedBoxGeometry(0.036, 0.32, 0.036, 0.005),
      { p: [rackPostX, 0.16, 0.19] },
      randomTint(),
    );
    builder.add(
      'steel_galv',
      worldUvTorusGeometry(0.016, 0.004, 4, 8),
      { p: [rackPostX - Math.sign(rackPostX) * 0, 1.06, 0.215], r: [0, halfPiRadians, 0] },
      0.8,
    );
  }
  for (let rackRailY of [0.45, 1.06])
    builder.add(
      'steel_dark',
      chamferedBoxGeometry(0.9, 0.04, 0.036, 0.005),
      { p: [0, rackRailY, -0.225] },
      randomTint(),
    );
  builder.add('paint_yellow', chamferedBoxGeometry(0.3, 0.2, 0.004, 0.001), { p: [0, 0.76, -0.245] }, 0.9);
  builder.decal(game.mats.decal('hazard_flammable'), 0.15, { p: [0, 0.76, -0.2475], r: [0, piRadians, 0] });
  let bodyColorOptions = [
      ['paint_red', 1],
      ['paint_white', 1],
      ['paint_blue', 1],
      ['paint_yellow', 1],
      ['paint_grey', 0.5],
    ],
    capColorOptions = [
      ['paint_grey', 0.75],
      ['paint_grey', 0.55],
      ['paint_red', [0.55, 0.4, 0.4]],
      ['paint_blue', 0.8],
    ];
  for (let cylinderIndex = 0; cylinderIndex < 3; cylinderIndex++) {
    let slotX = (cylinderIndex - 1) * 0.272,
      heightScale = 1 - rng.range(0, 0.05),
      bodyRadius = 0.115,
      bodyPaint = bodyColorOptions[(builder.seed + cylinderIndex * 2) % bodyColorOptions.length],
      capPaint = capColorOptions[(builder.seed + cylinderIndex) % capColorOptions.length],
      noiseSeed = cylinderIndex * 5.3 + builder.seed,
      baseYaw = rng() * 6;
    builder.push({ p: [slotX, 0.016, 0.015 + rng.range(-0.01, 0.01)], r: [0, baseYaw, 0], s: [1, heightScale, 1] });
    builder.add(
      capPaint[0],
      latheGeometryFromProfile(
        [
          [0, 0.012],
          [0.095, 0.012],
          [0.095, 0.012],
          [0.1, 0],
          [0.111, 0],
          [bodyRadius, 0.008],
          [bodyRadius, 0.4],
          [bodyRadius, 0.8],
          [bodyRadius, 1.22],
        ],
        radialSegments,
      ),
      null,
      (posX, posY, posZ) => {
        let noiseValue = valueNoise3D(Math.atan2(posZ, posX) * 3 + noiseSeed, posY * 5),
          bandShade = noiseValue > 0.7 ? 0.55 : 1,
          capTint = typeof capPaint[1] == 'number' ? [capPaint[1], capPaint[1], capPaint[1]] : capPaint[1];
        return [
          capTint[0] * bandShade,
          capTint[1] * bandShade * (noiseValue > 0.7 ? 0.85 : 1),
          capTint[2] * bandShade * (noiseValue > 0.7 ? 0.7 : 1),
        ];
      },
    );
    builder.add(
      bodyPaint[0],
      latheGeometryFromProfile(
        [
          [bodyRadius, 1.22],
          [0.111, 1.285],
          [0.098, 1.34],
          [0.075, 1.385],
          [0.052, 1.41],
          [0.04, 1.42],
        ],
        radialSegments,
      ),
      null,
      bodyPaint[1],
    );
    builder.add(
      'steel_dark',
      latheGeometryFromProfile(
        [
          [0.04, 1.42],
          [0.057, 1.42],
          [0.057, 1.42],
          [0.057, 1.448],
          [0.057, 1.448],
          [0.05, 1.452],
          [0.053, 1.53],
          [0.046, 1.565],
          [0.026, 1.585],
          [0, 1.588],
        ],
        radialSegments,
      ),
      null,
      0.8,
    );
    for (let valveAngle of [0, piRadians])
      builder.add(
        'polymer_black',
        cylinderGeometry(0.016, 0.016, 0.004, 6),
        { p: [Math.cos(valveAngle) * 0.052, 1.5, Math.sin(valveAngle) * 0.052], r: [0, -valveAngle, halfPiRadians] },
        0.2,
      );
    if (cylinderIndex !== 1) {
      builder.cdecal(game.mats.decal(cylinderIndex ? 'hazard_general' : 'hazard_flammable'), bodyRadius + 0.0015, 0.1, {
        p: [0, 1.08, 0],
        r: [0, rng.range(-0.5, 0.5) - baseYaw, 0],
      });
    }
    builder.cdecal(
      game.mats.label(['ACETYLENE', 'OXYGEN', 'ARGON', 'PROPANE'][(builder.seed + cylinderIndex) % 4], {
        color: 'white',
        font: 'stencil',
        distress: 0.4,
      }),
      bodyRadius + 0.0015,
      0.2,
      { p: [0, 0.86, 0], r: [0, rng.range(-0.4, 0.4) - baseYaw, 0] },
    );
    builder.pop();
  }
  let clipCount = 19,
    clearanceAt = (posX) => {
      let clearance = 0.215;
      for (let neighborIndex = -1; neighborIndex <= 1; neighborIndex++) {
        let offsetToNeighbor = posX - neighborIndex * 0.272;
        if (Math.abs(offsetToNeighbor) < 0.115) {
          clearance = Math.max(clearance, 0.015 + Math.sqrt(0.123 * 0.123 - offsetToNeighbor * offsetToNeighbor) + 0);
        }
      }
      return Math.max(clearance, 0.1);
    };
  for (let clipIndex = 0; clipIndex < clipCount; clipIndex++) {
    let fraction = clipIndex / (clipCount - 1),
      clipX = -0.425 + 0.85 * fraction,
      clipZ = Math.max(clearanceAt(clipX), clearanceAt(clipX - 0.03), clearanceAt(clipX + 0.03)) + 0.004,
      clipY = 1.05 - 0.035 * Math.sin(piRadians * ((fraction * 3) % 1)) - 0.01;
    builder.add(
      'steel_galv',
      worldUvTorusGeometry(0.017, 0.0045, 3, 6),
      { p: [clipX, clipY, clipZ], r: [clipIndex % 2 ? halfPiRadians : 0.15, 0, 0], s: [1.35, 1, 1] },
      rng.range(0.6, 0.95),
    );
  }
  return builder.finish();
}
function createPipeStack(game, options) {
  let builder = new ClutterPropBuilder(game, 'pipe_stack', options.seed || 0),
    rng = builder.rng,
    pipeRadius = 0.1365,
    wallThickness = 0.012,
    sleeperHeight = 0.08,
    radialSegments = 14,
    randomTint = (scale = 1) => {
      let tintValue = rng.range(0.6, 0.95) * scale;
      return [tintValue, tintValue * 0.95, tintValue * 0.86];
    };
  for (let sleeperX of [-2.2, 0, 2.2]) {
    builder.add(
      'wood_dark',
      chamferedBoxGeometry(0.11, sleeperHeight, 1.2, 0.008),
      { p: [sleeperX + rng.range(-0.1, 0.1), sleeperHeight / 2, 0], r: [0, rng.range(-0.03, 0.03), 0] },
      randomTint(),
    );
    for (let sideSign of [1, -1])
      builder.add(
        'wood_pallet',
        extrudePolygonGeometry(
          sideSign > 0
            ? [
                [0, 0],
                [0.158, 0],
                [0.158, 0.1],
              ]
            : [
                [-0.158, 0],
                [0, 0],
                [-0.158, 0.1],
              ],
          0.1,
          { soft: 0 },
        ),
        { p: [sleeperX, sleeperHeight, sideSign * 0.44], r: [0, -halfPiRadians, 0] },
        randomTint(0.9),
      );
  }
  let rowCounts = [4, 3, 2],
    rowSpacing = 2 * pipeRadius * Math.sin(piRadians / 3);
  rowCounts.forEach((pipeCount, rowIndex) => {
    for (let pipeIndex = 0; pipeIndex < pipeCount; pipeIndex++) {
      let rowZ = (pipeIndex - (pipeCount - 1) / 2) * 2 * pipeRadius,
        rowY = sleeperHeight + pipeRadius + rowIndex * rowSpacing,
        pipeLength = rng.range(5.78, 5.92),
        randomCenterX = rng.range(-3, 3 - pipeLength) * 0.999 + 0,
        pipeCenterX = Math.max(-3, Math.min(3 - pipeLength, randomCenterX)) + pipeLength / 2,
        pipePaint = rng() < 0.7 ? 'steel_rust' : 'steel_dark',
        noiseOffset = rng() * 50,
        tint = rng.range(0.75, 1),
        pipeGeometry = new THREE.CylinderGeometry(pipeRadius, pipeRadius, pipeLength, radialSegments, 4, true);
      {
        let uvAttr = pipeGeometry.attributes.uv,
          positionAttr = pipeGeometry.attributes.position;
        for (let vertexIndex = 0; vertexIndex < uvAttr.count; vertexIndex++)
          uvAttr.setXY(
            vertexIndex,
            uvAttr.getX(vertexIndex) * 2 * piRadians * pipeRadius,
            positionAttr.getY(vertexIndex),
          );
      }
      let placement = { p: [pipeCenterX, rowY, rowZ], r: [rng() * 6, 0, halfPiRadians] };
      builder.add(
        pipePaint,
        pipeGeometry,
        placement,
        (posX, posY, posZ) => tint * (0.75 + 0.35 * valueNoise3D(posX * 1.3 + noiseOffset, posZ * 9, posY * 9)),
      );
      let linerGeometry = invertGeometryWinding(
        cylinderGeometry(
          pipeRadius - wallThickness,
          pipeRadius - wallThickness,
          pipeLength - 0.002,
          radialSegments,
          true,
        ),
      );
      builder.add(
        'steel_rust',
        linerGeometry,
        placement,
        (posX) =>
          0.16 +
          0.5 *
            smoothstepBetween(
              pipeLength / 2 + Math.abs(pipeCenterX) - 0.9,
              pipeLength / 2 + Math.abs(pipeCenterX) + 0.2,
              Math.abs(posX - pipeCenterX) + Math.abs(pipeCenterX),
            ),
      );
      for (let sideSign of [1, -1])
        builder.add(
          pipePaint,
          latheGeometryFromProfile(
            sideSign > 0
              ? [
                  [pipeRadius, 0],
                  [pipeRadius - wallThickness, 0],
                ]
              : [
                  [pipeRadius - wallThickness, 0],
                  [pipeRadius, 0],
                ],
            radialSegments,
          ),
          { p: [pipeCenterX + (sideSign * pipeLength) / 2, rowY, rowZ], r: [0, 0, -halfPiRadians] },
          tint * 1.1,
        );
    }
  });
  for (let cradleX of [-1.35, 1.5]) {
    let pipeDiameter = 2 * pipeRadius,
      cradlePeakY = sleeperHeight + pipeRadius + 2 * rowSpacing + pipeRadius + 0.004,
      cradlePoints = [],
      cradleOutline = [
        [-(1.5 * pipeDiameter + pipeRadius + 0.004), sleeperHeight + pipeRadius],
        [
          -(0.5 * pipeDiameter + pipeRadius * 0.5 + 0.004),
          sleeperHeight + pipeRadius + 2 * rowSpacing + pipeRadius * 0.87,
        ],
        [-0.5 * pipeDiameter, cradlePeakY],
        [0.5 * pipeDiameter, cradlePeakY],
        [
          0.5 * pipeDiameter + pipeRadius * 0.5 + 0.004,
          sleeperHeight + pipeRadius + 2 * rowSpacing + pipeRadius * 0.87,
        ],
        [1.5 * pipeDiameter + pipeRadius + 0.004, sleeperHeight + pipeRadius],
        [1.5 * pipeDiameter, sleeperHeight - 0.004],
        [-1.5 * pipeDiameter, sleeperHeight - 0.004],
        [-(1.5 * pipeDiameter + pipeRadius + 0.004), sleeperHeight + pipeRadius],
      ];
    for (let profilePoint of cradleOutline) cradlePoints.push([cradleX, profilePoint[1], profilePoint[0]]);
    builder.add('steel_dark', doubleSidedRibbonGeometry(cradlePoints, [0.016, 0, 0]), null, 0.7);
    builder.add(
      'steel_galv',
      chamferedBoxGeometry(0.04, 0.012, 0.05, 0.003),
      { p: [cradleX, cradlePeakY + 0.005, 0.03] },
      0.8,
    );
  }
  return (
    builder.cdecal(
      game.mats.label('API 5L X52  273.1 x 12.5  HEAT 40719', { color: 'white', font: 'stencil', distress: 0.5 }),
      pipeRadius + 0.002,
      0.2,
      {
        p: [0.9, sleeperHeight + pipeRadius + 2 * rowSpacing, pipeRadius],
        r: [-halfPiRadians + 0.9, 0, halfPiRadians],
      },
      1.6,
    ),
    builder.finish()
  );
}
export function registerYardClutterProps(registerProp) {
  registerProp('barrel', (game, options = {}) => {
    let variant = Math.abs(options.seed | 0) % 4;
    return cachedGeometryClone(`barrel|${options.color}|${!!options.lying}|${!!options.open}|${variant}`, () =>
      createBarrel(game, options, variant),
    );
  });
  registerProp('pallet', (game, options = {}) => {
    let variant = Math.abs(options.seed | 0) % 4;
    return cachedGeometryClone(`pallet|${!!options.broken}|${variant}`, () => createPallet(game, options, variant));
  });
  registerProp('pallet_stack', (game, options = {}) => createPalletStack(game, options));
  registerProp('crate_wood', (game, options = {}) => createWoodenCrate(game, options));
  registerProp('crate_stack', (game, options = {}) => createCrateStack(game, options));
  registerProp('ibc_tote', (game, options = {}) => createIbcTote(game, options));
  registerProp('cable_reel', (game, options = {}) => createCableReel(game, options));
  registerProp('tire_stack', (game, options = {}) => createTireStack(game, options));
  registerProp('jerry_can', (game, options = {}) => {
    let variant = Math.abs(options.seed | 0) % 2;
    return cachedGeometryClone(`jerry|${options.color}|${variant}`, () => createJerryCan(game, options, variant));
  });
  registerProp('traffic_cone', (game, options = {}) => {
    let variant = Math.abs(options.seed | 0) % 3;
    return cachedGeometryClone(`cone|${!!options.lying}|${variant}`, () => createTrafficCone(game, options, variant));
  });
  registerProp('gas_cylinders', (game, options = {}) => createGasCylinders(game, options));
  registerProp('pipe_stack', (game, options = {}) => createPipeStack(game, options));
}
var duplicateSmoothstep = (edgeStart, edgeEnd, value) => {
  let normalized = duplicateClamp((value - edgeStart) / (edgeEnd - edgeStart), 0, 1);
  return normalized * normalized * (3 - 2 * normalized);
};
function duplicateUvOffsetPlane(width, height, offsetX = 0, offsetY = 0) {
  let planeGeometry = new THREE.PlaneGeometry(width, height),
    uvAttr = planeGeometry.attributes.uv,
    positionAttr = planeGeometry.attributes.position;
  for (let vertexIndex = 0; vertexIndex < uvAttr.count; vertexIndex++)
    uvAttr.setXY(vertexIndex, positionAttr.getX(vertexIndex) + offsetX, positionAttr.getY(vertexIndex) + offsetY);
  return planeGeometry;
}
function createTarpCargo(game, options) {
  let builder = new ClutterPropBuilder(game, 'tarp_cargo', options.seed || 0),
    rng = builder.rng,
    noiseSeed = builder.seed * 1.7,
    palletHeight = 0.144,
    cargoSpecs = [
      [-1.06, -0.12, -0.58, 0.58, rng.range(0.98, 1.12)],
      [-0.06, 1.06, -0.58, 0.12, rng.range(1.32, 1.42)],
      [0.02, 0.62, 0.16, 0.58, rng.range(0.72, 0.86)],
      [0.66, 1.06, 0.18, 0.56, rng.range(0.5, 0.62)],
    ];
  for (let palletX of [-0.6, 0.6]) {
    builder.push({ p: [palletX, 0, 0], r: [0, 0, 0] });
    addPalletGeometry(builder, rng, { stamp: false });
    builder.pop();
  }
  for (let spec of cargoSpecs) {
    let width = spec[1] - spec[0],
      depth = spec[3] - spec[2],
      crateHeight = spec[4] - palletHeight,
      centerX = (spec[0] + spec[1]) / 2,
      centerZ = (spec[2] + spec[3]) / 2,
      tint = rng.range(0.7, 0.95);
    builder.add(
      'wood_pallet',
      chamferedBoxGeometry(width, crateHeight, depth, 0.006),
      { p: [centerX, palletHeight + crateHeight / 2, centerZ] },
      [tint, tint * 0.95, tint * 0.88],
    );
    builder.add(
      'wood_pallet',
      boxGeometry(width + 0.012, 0.07, depth + 0.012),
      { p: [centerX, palletHeight + 0.04, centerZ] },
      tint * 0.75,
    );
  }
  let uvScale = 1.9,
    zSegments = 22,
    xSegments = 14,
    zMin = -1.125,
    zMax = 1.125,
    xMin = -0.645,
    xMax = 0.645,
    skirtRows = 5,
    tarpHeightAt = (posX, posZ) => {
      let supportedHeight = 0.3;
      for (let cargo of cargoSpecs) {
        let distanceX = Math.max(cargo[0] - posX, 0, posX - cargo[1]),
          distanceZ = Math.max(cargo[2] - posZ, 0, posZ - cargo[3]),
          distance = Math.hypot(distanceX, distanceZ);
        supportedHeight = Math.max(supportedHeight, cargo[4] - 0.95 * distance - 0.9 * distance * distance);
      }
      return (
        supportedHeight +
        0.016 +
        0.022 * valueNoise3D(posX * 5 + noiseSeed, posZ * 5) +
        0.008 * Math.sin(posX * 23 + posZ * 7 + noiseSeed) +
        0.006 * Math.sin(posZ * 31 - posX * 5)
      );
    },
    positions = [],
    uvs = [],
    indices = [],
    gridIndexAt = (xIndex, zIndex) => zIndex * (zSegments + 1) + xIndex;
  for (let xIndex = 0; xIndex <= xSegments; xIndex++)
    for (let zIndex = 0; zIndex <= zSegments; zIndex++) {
      let zPosition = zMin + ((zMax - zMin) * zIndex) / zSegments,
        xPosition = xMin + ((xMax - xMin) * xIndex) / xSegments;
      positions.push(zPosition, tarpHeightAt(zPosition, xPosition), xPosition);
      uvs.push(zPosition * uvScale, xPosition * uvScale);
    }
  for (let xIndex = 0; xIndex < xSegments; xIndex++)
    for (let zIndex = 0; zIndex < zSegments; zIndex++) {
      let indexA = gridIndexAt(zIndex, xIndex),
        indexC = gridIndexAt(zIndex + 1, xIndex),
        indexD = gridIndexAt(zIndex + 1, xIndex + 1),
        indexB = gridIndexAt(zIndex, xIndex + 1);
      indices.push(indexA, indexB, indexC, indexC, indexB, indexD);
    }
  let borderEdges = [];
  for (let edgeIndex = 0; edgeIndex < zSegments; edgeIndex++) borderEdges.push([edgeIndex, 0, 0, -1]);
  for (let edgeIndex = 0; edgeIndex < xSegments; edgeIndex++) borderEdges.push([zSegments, edgeIndex, 1, 0]);
  for (let edgeIndex = zSegments; edgeIndex > 0; edgeIndex--) borderEdges.push([edgeIndex, xSegments, 0, 1]);
  for (let edgeIndex = xSegments; edgeIndex > 0; edgeIndex--) borderEdges.push([0, edgeIndex, -1, 0]);
  let edgeCount = borderEdges.length,
    gridVertexCount = (zSegments + 1) * (xSegments + 1),
    edgeIndexByKey = new Map(),
    seamEdgeIndex = rng() * edgeCount;
  borderEdges.forEach((edge, edgeIndex) => {
    edgeIndexByKey.set(edge[0] + ',' + edge[1], edgeIndex);
    let isCorner = (edge[0] === 0 || edge[0] === zSegments) && (edge[1] === 0 || edge[1] === xSegments),
      normalX = edge[2],
      normalZ = edge[3];
    if (isCorner) {
      normalX = edge[0] === 0 ? -0.707 : 0.707;
      normalZ = edge[1] === 0 ? -0.707 : 0.707;
    }
    let baseVertexIndex = gridIndexAt(edge[0], edge[1]),
      baseX = positions[baseVertexIndex * 3],
      baseY = positions[baseVertexIndex * 3 + 1],
      baseZ = positions[baseVertexIndex * 3 + 2],
      seamDistance = Math.abs(edgeIndex - seamEdgeIndex);
    seamDistance = Math.min(seamDistance, edgeCount - seamDistance);
    let skirtHeight =
        0.17 +
        0.07 * Math.sin(edgeIndex * 0.55 + noiseSeed) +
        0.07 * valueNoise3D(edgeIndex * 0.31 + noiseSeed, 2.2) +
        0.3 * Math.exp((-seamDistance * seamDistance) / 14),
      noiseOffset = rng() * 6;
    for (let skirtRowIndex = 1; skirtRowIndex <= skirtRows; skirtRowIndex++) {
      let dropFraction = skirtRowIndex / skirtRows,
        rowY =
          baseY +
          (skirtHeight - baseY) * (0.25 * dropFraction + 0.75 * dropFraction * dropFraction) -
          (skirtRowIndex === 1 ? 0.02 : 0),
        foldAmount = (edge[0] === 5 || edge[0] === 16) && edge[2] === 0 ? 0.035 * Math.sin(Math.PI * dropFraction) : 0,
        wrinkleOffset =
          dropFraction *
            (0.04 * Math.sin(edgeIndex * 1.7 + noiseOffset * 0.2) +
              0.028 * Math.sin(edgeIndex * 0.83 + 1.3 + noiseSeed)) +
          0.02 * dropFraction * valueNoise3D(edgeIndex * 0.8, skirtRowIndex * 0.9 + noiseSeed) -
          foldAmount,
        edgeOutset =
          (skirtRowIndex === 1 ? 0.028 : 0.04 + 0.03 * dropFraction) +
          wrinkleOffset +
          (isCorner ? 0.012 * dropFraction : 0),
        nextX = duplicateClamp(baseX + normalX * edgeOutset, -1.2, 1.2),
        nextZ = duplicateClamp(baseZ + normalZ * edgeOutset, -0.7, 0.7),
        rowRise = baseY - rowY;
      positions.push(nextX, rowY, nextZ);
      uvs.push(
        (baseX + normalX * (edgeOutset + rowRise)) * uvScale,
        (baseZ + normalZ * (edgeOutset + rowRise)) * uvScale,
      );
    }
  });
  let skirtIndexAt = (edgeIndex, rowIndex) =>
    rowIndex === 0
      ? gridIndexAt(borderEdges[edgeIndex][0], borderEdges[edgeIndex][1])
      : gridVertexCount + edgeIndex * skirtRows + (rowIndex - 1);
  for (let edgeIndex = 0; edgeIndex < edgeCount; edgeIndex++)
    for (let rowIndex = 0; rowIndex < skirtRows; rowIndex++) {
      let nextEdgeIndex = (edgeIndex + 1) % edgeCount,
        indexA = skirtIndexAt(edgeIndex, rowIndex),
        indexB = skirtIndexAt(nextEdgeIndex, rowIndex),
        indexC = skirtIndexAt(nextEdgeIndex, rowIndex + 1),
        indexD = skirtIndexAt(edgeIndex, rowIndex + 1);
      indices.push(indexA, indexB, indexD, indexB, indexC, indexD);
    }
  let tarpGeometry = new THREE.BufferGeometry();
  tarpGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  tarpGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  tarpGeometry.setIndex(indices);
  tarpGeometry.computeVertexNormals();
  let normalAttr = tarpGeometry.attributes.normal,
    positionAttr = tarpGeometry.attributes.position,
    inflateAt = (vertexIndex, offset) => [
      positionAttr.getX(vertexIndex) + normalAttr.getX(vertexIndex) * offset,
      positionAttr.getY(vertexIndex) + normalAttr.getY(vertexIndex) * offset,
      positionAttr.getZ(vertexIndex) + normalAttr.getZ(vertexIndex) * offset,
    ],
    strapPaths = [];
  for (let seamColumn of [5, 16]) {
    let strapPoints = [],
      nearEdgeIndex = edgeIndexByKey.get(seamColumn + ',0'),
      farEdgeIndex = edgeIndexByKey.get(seamColumn + ',' + xSegments);
    strapPoints.push([positionAttr.getX(skirtIndexAt(nearEdgeIndex, skirtRows)), 0.11, -0.52]);
    for (let skirtRow = skirtRows; skirtRow >= 1; skirtRow--)
      strapPoints.push(inflateAt(skirtIndexAt(nearEdgeIndex, skirtRow), 0.007));
    for (let seamRow = 0; seamRow <= xSegments; seamRow++)
      strapPoints.push(inflateAt(gridIndexAt(seamColumn, seamRow), 0.007));
    for (let skirtRow = 1; skirtRow <= skirtRows; skirtRow++)
      strapPoints.push(inflateAt(skirtIndexAt(farEdgeIndex, skirtRow), 0.007));
    strapPoints.push([positionAttr.getX(skirtIndexAt(farEdgeIndex, skirtRows)), 0.11, 0.52]);
    strapPaths.push(strapPoints);
  }
  let ropeColumn = 6,
    ropePoints = [],
    startEdgeIndex = edgeIndexByKey.get('0,' + ropeColumn),
    endEdgeIndex = edgeIndexByKey.get(zSegments + ',' + ropeColumn);
  ropePoints.push([-1.1, 0.1, positionAttr.getZ(skirtIndexAt(startEdgeIndex, skirtRows))]);
  for (let ropeRow = skirtRows; ropeRow >= 1; ropeRow -= 2)
    ropePoints.push(inflateAt(skirtIndexAt(startEdgeIndex, ropeRow), 0.012));
  for (let gridColumn = 0; gridColumn <= zSegments; gridColumn += 2)
    ropePoints.push(inflateAt(gridIndexAt(gridColumn, ropeColumn), 0.012));
  for (let ropeRow = 1; ropeRow <= skirtRows; ropeRow += 2)
    ropePoints.push(inflateAt(skirtIndexAt(endEdgeIndex, ropeRow), 0.012));
  ropePoints.push([1.1, 0.1, positionAttr.getZ(skirtIndexAt(endEdgeIndex, skirtRows))]);
  builder.add(builder.mat('tarp', { doubleSide: true }), tarpGeometry, null, (posX, posY, posZ) => {
    let noiseValue = valueNoise3D(posX * 2.3 + noiseSeed, posY * 2.3, posZ * 2.3),
      fineNoise = valueNoise3D(posX * 11, posY * 11, posZ * 11 + noiseSeed);
    return (0.72 + 0.28 * noiseValue) * (0.9 + 0.1 * fineNoise) * (0.8 + 0.2 * duplicateSmoothstep(0.15, 0.6, posY));
  });
  for (let strapPath of strapPaths) {
    builder.add('paint_orange', doubleSidedRibbonGeometry(strapPath, [0.024, 0, 0]), null, [1, 0.82, 0.5]);
    let bucklePoint = strapPath[strapPath.length - 4];
    builder.add(
      'steel_worn',
      chamferedBoxGeometry(0.065, 0.1, 0.03, 0.006),
      { p: [bucklePoint[0], bucklePoint[1], bucklePoint[2] + 0.014], r: [0.25, 0, 0] },
      0.8,
    );
    builder.add(
      'steel_dark',
      chamferedBoxGeometry(0.02, 0.09, 0.012, 0.003),
      { p: [bucklePoint[0] + 0.03, bucklePoint[1] + 0.06, bucklePoint[2] + 0.04], r: [0.9, 0, 0] },
      0.8,
    );
  }
  builder.add('rope', tubeGeometry(ropePoints, 0.009, 4, false, 0.5), null, 0.85);
  let size = [2.4, 1.5, 1.4],
    cargoTop = Math.max(...cargoSpecs.map((spec) => spec[4])) + 0.04;
  return builder.finish({
    size: size,
    colliders: [{ min: [-1.2, 0, -0.7], max: [1.2, cargoTop, 0.7], surface: 'dirt' }],
  });
}
function slumpedSandbagGeometry(width, height, depth, rng) {
  let bagGeometry = removeGeometryGroup(
      roundedBoxGeometry(width, height, depth, Math.min(height * 0.46, 0.075), 3, 3, 3),
      3,
    ),
    noiseSeed = rng() * 9,
    leanAmount = rng.range(-0.05, 0.05),
    sag = rng.range(0.4, 1);
  return (
    transformVertexPositions(bagGeometry, (vertex) => {
      let normX = vertex.x / (width / 2),
        normZ = vertex.z / (depth / 2),
        normY = vertex.y / (height / 2),
        taper = 1 - 0.22 * Math.pow(Math.abs(normX), 2.5);
      vertex.z *= taper * (normY < 0 ? 1.05 : 1);
      vertex.y = (vertex.y + height / 2) * (1 - 0.3 * Math.pow(Math.abs(normX), 3)) - height / 2;
      if (normY > 0) {
        vertex.y += 0.016 * Math.cos(halfPiRadians * normX) * Math.cos(halfPiRadians * normZ);
      }
      vertex.y -=
        sag * 0.018 * Math.abs(normX) * Math.abs(normX) * (normY > -0.9 ? 1 : 0) + leanAmount * vertex.x * 0.3;
      let noiseValue = valueNoise3D(vertex.x * 9 + noiseSeed, vertex.y * 9, vertex.z * 9 + noiseSeed) - 0.5;
      vertex.x += noiseValue * 0.014;
      vertex.z += noiseValue * 0.016;
      if (normY > -0.9) {
        vertex.y += noiseValue * 0.014;
      }
    }),
    computeSmoothVertexNormals(bagGeometry)
  );
}
function createSandbags(game, options) {
  let builder = new ClutterPropBuilder(game, 'sandbags', options.seed || 0),
    rng = builder.rng,
    courseHeight = 0.18,
    courseCount = duplicateClamp(options.courses | 0 || 5, 1, 7),
    bagMaterial = builder.mat(sandbagFabricSpec[0], sandbagFabricSpec[1]),
    addBag = (bagLength, bagDepth, position, yaw) => {
      let bagHeight = courseHeight * rng.range(1.02, 1.12),
        shade = rng() < 0.3 ? rng.range(0.55, 0.75) : rng.range(0.82, 1),
        noiseSeed = rng() * 30,
        placement = {
          p: [
            position[0] + rng.range(-0.012, 0.012),
            position[1] + bagHeight / 2 - 0.004,
            position[2] + rng.range(-0.012, 0.012),
          ],
          r: [rng.range(-0.03, 0.03), yaw + rng.range(-0.06, 0.06), 0],
        };
      builder.add(
        bagMaterial,
        slumpedSandbagGeometry(bagLength, bagHeight, bagDepth, rng),
        placement,
        (posX, posY, posZ) => {
          let noiseValue = valueNoise3D(posX * 7 + noiseSeed, posY * 7, posZ * 7);
          return [
            shade * (0.85 + 0.15 * noiseValue),
            shade * (0.84 + 0.15 * noiseValue),
            shade * (0.8 + 0.16 * noiseValue),
          ];
        },
      );
      for (let endSign of [1, -1])
        builder.add(
          bagMaterial,
          doubleSidedRibbonGeometry(
            [
              [endSign * (bagLength / 2 - 0.004), rng.range(-0.008, 0.008), -bagDepth * 0.27],
              [endSign * (bagLength / 2 - 0.002), rng.range(-0.008, 0.008), bagDepth * 0.27],
            ],
            [endSign * 0.009, 0.001, 0],
          ),
          placement,
          shade * 0.9,
        );
    };
  for (let courseIndex = 0; courseIndex < courseCount; courseIndex++) {
    let courseBaseY = courseIndex * courseHeight,
      isTop = courseIndex === courseCount - 1;
    if (courseIndex % 2 === 0)
      for (let bagIndex = 0; bagIndex < 3; bagIndex++)
        for (let sideSign of [1, -1])
          (isTop && bagIndex === 2 && sideSign === 1 && courseCount > 2) ||
            addBag(0.655, 0.3, [(bagIndex - 1) * 0.655, courseBaseY, sideSign * 0.148], 0);
    else
      for (let bagIndex = 0; bagIndex < 5; bagIndex++)
        (isTop && bagIndex === 0 && courseCount > 2) ||
          addBag(0.585, 0.385, [(bagIndex - 2) * 0.392, courseBaseY, 0], halfPiRadians);
  }
  return builder.finish({ size: [2, courseCount * courseHeight, 0.6], surface: 'dirt' });
}
var sandbagFabricSpec = ['glove_fabric', { color: 9207134 }];
function addCardboardBox(
  builder,
  width,
  height,
  depth,
  placement,
  {
    crush: crush = 0,
    damp: damp = 0.3,
    open: open = false,
    tape: withTape = true,
    label: labelText = '',
    arrow: withArrow = false,
    tint: tint = 1,
  } = {},
) {
  let rng = builder.rng,
    game = builder.G,
    noiseSeed = rng() * 40;
  builder.push(placement);
  let crushVertex = (vertex) => {
      if (!crush) return;
      let heightFraction = duplicateClamp(vertex.y / height, 0, 1),
        squaredFraction = heightFraction * heightFraction;
      vertex.y -=
        crush *
        height *
        0.32 *
        squaredFraction *
        (0.55 + 0.45 * Math.cos(((piRadians * vertex.x) / width) * 0.9 + 0.5)) *
        (0.8 + 0.2 * Math.cos((piRadians * vertex.z) / depth));
      vertex.z *= 1 + 0.1 * crush * Math.sin(piRadians * heightFraction);
      vertex.x +=
        0.12 * crush * height * heightFraction +
        0.02 * crush * Math.sin(piRadians * heightFraction) * Math.sign(vertex.x);
    },
    cartonGeometry = roundedBoxGeometry(width, height, depth, 0.007, 4, 5, 4, 'bottom');
  if (open) {
    removeGeometryGroup(cartonGeometry, 2);
  }
  if (crush) {
    transformVertexPositions(cartonGeometry, crushVertex);
    computeSmoothVertexNormals(cartonGeometry);
  }
  let dampHeight = damp * height,
    cardColorAt = (posX, posY, posZ) => {
      let noiseValue = valueNoise3D(posX * 6 + noiseSeed, posY * 3, posZ * 6 + noiseSeed),
        dampFactor = duplicateSmoothstep(dampHeight - 0.03, dampHeight + 0.04, posY + 0.08 * (noiseValue - 0.5)),
        shade = (0.86 + 0.14 * valueNoise3D(posX * 13, posY * 13 + noiseSeed, posZ * 13)) * tint;
      return [shade * (0.5 + 0.5 * dampFactor), shade * (0.47 + 0.53 * dampFactor), shade * (0.42 + 0.58 * dampFactor)];
    };
  {
    let positionAttr = cartonGeometry.attributes.position,
      colorBuffer = new Float32Array(positionAttr.count * 3);
    for (let vertexIndex = 0; vertexIndex < positionAttr.count; vertexIndex++) {
      let rgb = cardColorAt(
        positionAttr.getX(vertexIndex),
        positionAttr.getY(vertexIndex),
        positionAttr.getZ(vertexIndex),
      );
      colorBuffer[vertexIndex * 3] = rgb[0];
      colorBuffer[vertexIndex * 3 + 1] = rgb[1];
      colorBuffer[vertexIndex * 3 + 2] = rgb[2];
    }
    cartonGeometry.setAttribute('color', new THREE.BufferAttribute(colorBuffer, 3));
  }
  builder.add('cardboard', cartonGeometry);
  let margin = 0.0025;
  if (open) {
    let flapHeight = Math.min(0.16, height * 0.6);
    builder.add(
      'cardboard',
      duplicateUvOffsetPlane(width - 0.012, depth - 0.012),
      { p: [0, height - flapHeight, 0], r: [-halfPiRadians, 0, 0] },
      0.45 * tint,
    );
    for (let [flapYaw, flapWidth, flapOffset] of [
      [0, width, depth / 2],
      [piRadians, width, depth / 2],
      [halfPiRadians, depth, width / 2],
      [-halfPiRadians, depth, width / 2],
    ])
      builder.add(
        'cardboard',
        invertGeometryWinding(duplicateUvOffsetPlane(flapWidth - 0.012, flapHeight)),
        {
          p: [
            Math.sin(flapYaw) * (flapOffset - 0.006),
            height - flapHeight / 2,
            Math.cos(flapYaw) * (flapOffset - 0.006),
          ],
          r: [0, flapYaw, 0],
        },
        0.55 * tint,
      );
    // No effect today: a strap-corner trig helper defined in addCardboardBox but never called
    // (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    let strapCornerTrig = (posX, posY, angle) => {
      let sinAngle = Math.sin(angle),
        cosAngle = Math.cos(angle);
      return [posX, posY, sinAngle, cosAngle];
    };
    for (let sideSign of [1, -1]) {
      let flapCurve = rng.range(0.3, 1.9),
        flapSpan = depth / 2 - 0.01;
      builder.add(
        'cardboard',
        doubleSidedRibbonGeometry(
          [
            [0, height, (sideSign * depth) / 2],
            [
              0,
              height + Math.sin(flapCurve) * flapSpan * 0.5,
              sideSign * (depth / 2 + Math.cos(flapCurve) * flapSpan * 0.5),
            ],
            [
              0,
              height + Math.sin(flapCurve) * flapSpan,
              sideSign * (depth / 2 + Math.cos(flapCurve) * flapSpan + 0.01),
            ],
          ],
          [width / 2 - 0.004, 0, 0],
        ),
        null,
        0.9 * tint,
      );
    }
    for (let sideSign of [1, -1]) {
      let flapCurve = rng.range(0.9, 2.3),
        flapSpan = depth / 2 - 0.02;
      builder.add(
        'cardboard',
        doubleSidedRibbonGeometry(
          [
            [(sideSign * width) / 2, height, 0],
            [sideSign * (width / 2 + Math.cos(flapCurve) * flapSpan), height + Math.sin(flapCurve) * flapSpan, 0],
          ],
          [0, 0, depth / 2 - 0.004],
        ),
        null,
        0.82 * tint,
      );
    }
  } else if (withTape) {
    let tapePath = [];
    tapePath.push([-width / 2 - margin, height - 0.075, 0]);
    for (let stepIndex = 0; stepIndex <= 8; stepIndex++)
      tapePath.push([(-0.5 + stepIndex / 8) * (width + 2 * margin), height + margin, 0]);
    tapePath.push([width / 2 + margin, height - 0.075, 0]);
    let scratchPoint = new THREE.Vector3();
    for (let tapePoint of tapePath) {
      scratchPoint.set(tapePoint[0], tapePoint[1], tapePoint[2]);
      crushVertex(scratchPoint);
      tapePoint[0] = scratchPoint.x;
      tapePoint[1] = scratchPoint.y + (crush ? 0.004 : 0);
      tapePoint[2] = scratchPoint.z;
    }
    builder.add('polymer_tan', doubleSidedRibbonGeometry(tapePath, [0, 0, 0.025], false), null, 0.9);
  }
  let faceZ = depth / 2 + margin,
    labelHeight = Math.min(0.055, height * 0.2);
  if (
    (labelText &&
      !crush &&
      (builder.label(labelText, { color: 'black', font: 'sans', distress: 0.3 }, width * 0.6, labelHeight, {
        p: [-width * 0.1, height * 0.62, faceZ],
      }),
      builder.add(
        'paint_white',
        duplicateUvOffsetPlane(0.11, 0.075),
        { p: [width * 0.26, height * 0.3, faceZ - 0.001] },
        0.9,
        {
          cast: false,
        },
      ),
      builder.decal(game.mats.decal('numbers_0_9'), 0.095, { p: [width * 0.26, height * 0.3, faceZ + 6e-4] })),
    withArrow && !crush)
  )
    for (let sideSign of [1, -1])
      builder.decal(game.mats.decal('arrow'), Math.min(0.09, height * 0.3), {
        p: [sideSign * (width / 2 + margin), height * 0.55, sideSign * depth * 0.2],
        r: [0, sideSign * halfPiRadians, halfPiRadians],
      });
  builder.pop();
}
function createCardboardBoxes(game, options) {
  let builder = new ClutterPropBuilder(game, 'cardboard_boxes', options.seed || 0),
    rng = builder.rng,
    positionJitter = () => rng.range(-0.015, 0.015),
    randomTint = () => rng.range(0.82, 1);
  return (
    addCardboardBox(
      builder,
      0.5,
      0.38,
      0.44,
      { p: [-0.23 + positionJitter(), 0, -0.16 + positionJitter()], r: [0, rng.range(-0.05, 0.05), 0] },
      { damp: 0.45, label: 'FRAGILE', arrow: true, tint: randomTint() },
    ),
    addCardboardBox(
      builder,
      0.42,
      0.33,
      0.4,
      { p: [0.26 + positionJitter(), 0, -0.17 + positionJitter()], r: [0, rng.range(-0.08, 0.08), 0] },
      { damp: 0.5, label: 'KEEP DRY', tint: randomTint() },
    ),
    addCardboardBox(
      builder,
      0.46,
      0.28,
      0.4,
      { p: [-0.24 + positionJitter(), 0.38, -0.15 + positionJitter()], r: [0, rng.range(-0.2, 0.2), 0] },
      { crush: 1, damp: 0.75, tint: randomTint() * 0.92 },
    ),
    addCardboardBox(
      builder,
      0.33,
      0.26,
      0.32,
      { p: [0.27 + positionJitter(), 0.33, -0.18 + positionJitter()], r: [0, rng.range(-0.3, 0.3), 0] },
      { open: true, damp: 0.1, label: '', arrow: true, tint: randomTint() },
    ),
    addCardboardBox(
      builder,
      0.3,
      0.16,
      0.24,
      { p: [-0.26 + positionJitter(), 0.565, -0.16 + positionJitter()], r: [0.03, rng.range(-0.5, 0.5), -0.09] },
      { damp: 0.2, label: 'HX-2291', tint: randomTint() },
    ),
    addCardboardBox(
      builder,
      0.36,
      0.26,
      0.3,
      { p: [0.06 + positionJitter(), 0.105, 0.2], r: [0.62, rng.range(-0.25, 0.25), 0] },
      { damp: 0.9, crush: 0.25, tint: randomTint() * 0.85 },
    ),
    builder.finish()
  );
}
export function registerLooseCargoProps(registerProp) {
  registerProp('tarp_cargo', (game, options = {}) => createTarpCargo(game, options));
  registerProp('sandbags', (game, options = {}) => createSandbags(game, options));
  registerProp('cardboard_boxes', (game, options = {}) => createCardboardBoxes(game, options));
}

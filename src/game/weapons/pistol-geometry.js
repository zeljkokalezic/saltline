// weapon module: procedural P-12 pistol viewmodel geometry
// Everything here is built once at load (research R11): boxes, bevelled boxes and extruded side profiles,
// merged per material exactly like the rifle, with the same per-vertex `color` attribute the rifle's
// materials expect (vertexColors: true — a part without it renders black).
import * as THREE from 'three';
import { beveledBoxGeometry, cylinderGeometry, mergeGeometriesList } from '../core/game-core.js';

// P-12 anchor points and tuning, in viewmodel metres: muzzle along -Z, bore axis at y = boreY.
// magAxis is the direction the magazine leaves the grip (the reload track moves the magazine along it),
// slideTravel is how far the slide cycles back on a shot and locks back on the last round.
export var pistolSpec = {
  name: 'P-12 Pistol',
  boreY: 0.024,
  muzzle: [0, 0.024, -0.166],
  eject: [0.017, 0.026, -0.02],
  grip: [0, -0.019, 0.0],
  magPos: [0, -0.002, -0.006],
  magAxis: [0, -0.982, 0.189],
  magTiltRadians: -0.19,
  // The notch and post height, not the rear sight wall's top: the cycle 3 review found the sight picture
  // sitting 6-11 px below the screen centre on the wall's height. The work package asks for the sights on
  // the centre.
  sightY: 0.0372,
  slideTravel: 0.026,
};

// Vertex colours multiply the material colour, so steel and polymer stay at white and only the small
// parts carry a colour of their own — the same palette and the same values as the rifle (C-001).
var pistolSteelColor = [1, 1, 1],
  pistolPolymerColor = [1, 1, 1],
  pistolSmallPartColor = [0.022, 0.022, 0.023],
  // The rifle's bright small-steel accent (viewmodel-geometry.js brightAccentColor), mirrored here the same
  // way the other tokens above are: the cycle 3 review found the pistol has no bright accent at all, so its
  // steel parts have nothing to read against. Reusing the existing value keeps C-001 intact.
  pistolBrightAccentColor = [5.5, 5.5, 5.7],
  pistolSlideJitter = 5,
  pistolPolymerJitter = 0.6;

function pistolShadeHash(hashX, hashY, hashZ) {
  let hashValue = Math.sin(hashX * 12.9898 + hashY * 78.233 + hashZ * 37.719) * 43758.5453;
  return hashValue - Math.floor(hashValue);
}

// The rifle's shade jitter, kept local: a per-vertex brightness break-up plus a little edge wear, so the
// pistol reads as the same dark anodised/phosphate family instead of flat plastic.
function pistolVertexShade(geometry, baseColor, jitterStrength = 0) {
  let positions = geometry.attributes.position,
    vertexCount = positions.count,
    shadedColors = new Float32Array(vertexCount * 3);
  for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
    let positionX = positions.getX(vertexIndex),
      positionY = positions.getY(vertexIndex),
      positionZ = positions.getZ(vertexIndex),
      vertexShade =
        0.9 + 0.2 * pistolShadeHash(Math.round(positionX * 70), Math.round(positionY * 70), Math.round(positionZ * 70));
    if (jitterStrength > 0) {
      let wearHash = pistolShadeHash(
          Math.round(positionX * 300),
          Math.round(positionY * 300),
          Math.round(positionZ * 300),
        ),
        wearBlend = Math.max(0, wearHash - 0.84) / 0.16;
      vertexShade *= 1 + jitterStrength * 1.6 * wearBlend * wearBlend;
    }
    shadedColors[vertexIndex * 3] = baseColor[0] * vertexShade;
    shadedColors[vertexIndex * 3 + 1] = baseColor[1] * vertexShade;
    shadedColors[vertexIndex * 3 + 2] = baseColor[2] * vertexShade;
  }
  return (geometry.setAttribute('color', new THREE.BufferAttribute(shadedColors, 3)), geometry);
}

// A box part at a model-space position (Z is the model axis, not flipped like the rifle's helper).
function pistolPartBox(width, height, depth, bevelSize, offsetX, offsetY, offsetZ, color, jitter = 0, tiltX = 0) {
  let boxGeometry = beveledBoxGeometry(width, height, depth, bevelSize);
  return (
    pistolVertexShade(boxGeometry, color, jitter),
    tiltX && boxGeometry.rotateX(tiltX),
    boxGeometry.translate(offsetX, offsetY, offsetZ),
    boxGeometry
  );
}

// A side-profile part: the outline is [forward, up] and is extruded across the weapon's width, centred on
// X. Outlines are written counter-clockwise so the extrusion's normals face out.
function pistolProfileGeometry(outline, width, bevelSize, color, jitter = 0, holes = null) {
  let pistolShape = new THREE.Shape();
  for (let pointIndex = 0; pointIndex < outline.length; pointIndex++) {
    let point = outline[pointIndex];
    pointIndex ? pistolShape.lineTo(point[0], point[1]) : pistolShape.moveTo(point[0], point[1]);
  }
  pistolShape.closePath();
  if (holes)
    for (let holeOutline of holes)
      pistolShape.holes.push(new THREE.Path(holeOutline.map((point) => new THREE.Vector2(point[0], point[1]))));
  let extrusion = new THREE.ExtrudeGeometry(pistolShape, {
    depth: Math.max(1e-4, width - 2 * bevelSize),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelOffset: -bevelSize,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 6,
  });
  pistolVertexShade(extrusion, color, jitter);
  extrusion.computeBoundingBox();
  extrusion.translate(0, 0, -(extrusion.boundingBox.min.z + extrusion.boundingBox.max.z) / 2);
  return extrusion.rotateY(Math.PI / 2);
}

/**
 * The P-12's parts, keyed by the material they are drawn with: `slide` (phosphate, cycles on every shot),
 * `frame` (polymer: dust cover, trigger guard and grip in one mesh), `sights` (matte small parts, trigger
 * included), `barrel` (phosphate) and `mag` (polymer, its own mesh so a reload can move it). There is no
 * exposed cartridge like the rifle's: the pistol's magazine sits inside the frame, so nothing brass shows.
 */
export function pistolViewmodelGeometry() {
  let slideGeometries = [
      pistolProfileGeometry(
        [
          [-0.02, 0.0149],
          [0.152, 0.0149],
          [0.154, 0.017],
          [0.154, 0.031],
          [0.15, 0.034],
          [-0.0138, 0.034],
          [-0.02, 0.0294],
        ],
        0.0265,
        0.0012,
        pistolSteelColor,
        pistolSlideJitter,
      ),
    ],
    // Owner review, cycle 6: the frame is one moulding traced from the owner's reference image
    // (a long-slide service pistol, side on), not five overlapping solids. The earlier grip raked back ~25°
    // and hung 6 cm behind the slide, so the weapon read as an L with a missing middle; the reference's grip
    // sits under the slide's rear with a ~12° rake and the beavertail barely past the slide. Coordinates are
    // the reference's pixels mapped onto this slide (rear at forward -0.02, front at 0.154, top at 0.034):
    // dust cover, squared trigger guard and grip in one outline, the guard's opening as a hole, so no seam
    // between parts can open onto the background.
    frameGeometries = [
      pistolProfileGeometry(
        [
          [-0.0276, -0.0649],
          [0.0154, -0.0649],
          [0.0223, -0.0316],
          [0.0278, -0.0149],
          [0.0306, -0.0156],
          [0.0777, -0.0194],
          [0.0833, -0.0136],
          [0.0854, 0.0037],
          [0.147, 0.0037],
          [0.1512, 0.008],
          [0.1512, 0.0155],
          [-0.018, 0.0155],
          [-0.0221, 0.0125],
          [-0.0262, 0.0072],
          [-0.0225, 0.0035],
          [-0.0218, -0.0039],
          [-0.0249, -0.0316],
        ],
        0.024,
        0.0012,
        pistolPolymerColor,
        pistolPolymerJitter,
        [
          [
            [0.0327, 0.0017],
            [0.0327, -0.011],
            [0.0362, -0.0133],
            [0.075, -0.0149],
            [0.0802, -0.0108],
            [0.0802, 0.0017],
          ],
        ],
      ),
      // Grip panels: one plate through the grip, 2.5 mm proud of the moulding a side, so their bevelled
      // edges outline the panel the way the reference's textured panel does.
      pistolProfileGeometry(
        [
          [-0.0232, -0.06],
          [0.0138, -0.06],
          [0.0196, -0.032],
          [0.0242, -0.013],
          [0.0215, -0.002],
          [-0.0188, -0.002],
          [-0.0212, -0.03],
        ],
        0.029,
        0.0008,
        pistolPolymerColor,
        pistolPolymerJitter,
      ),
    ],
    sightsGeometries = [
      // front post
      pistolPartBox(0.0018, 0.0075, 0.0045, 5e-4, 0, 0.0372, -0.142, pistolSmallPartColor),
      // rear sight body and the two walls of its notch
      pistolPartBox(0.015, 0.005, 0.008, 6e-4, 0, 0.0362, 0.002, pistolSmallPartColor),
      pistolPartBox(0.003, 0.0065, 0.007, 5e-4, -0.006, 0.0372, 0.002, pistolSmallPartColor),
      pistolPartBox(0.003, 0.0065, 0.007, 5e-4, 0.006, 0.0372, 0.002, pistolSmallPartColor),
      // trigger, raked back inside the guard
      pistolPartBox(0.005, 0.016, 0.005, 0.001, 0, -0.004, -0.053, pistolSmallPartColor, 0, 0.3),
    ],
    // Rear detail (owner review, cycle 3): the weapon had no hammer, no beavertail and no grip panels, so
    // its back read as incomplete. The hammer rides with the barrel because both are static phosphate
    // steel; the beavertail and the panels belong to the frame's moulding.
    barrelGeometries = (() => {
      let barrelGeometry = cylinderGeometry(0.0072, 0.0072, 0.052, 12, false);
      return [
        pistolVertexShade(barrelGeometry.rotateX(Math.PI / 2), pistolSteelColor, pistolSlideJitter).translate(
          0,
          pistolSpec.boreY,
          -0.144,
        ),
        // Barrel bushing and guide-rod plug at the muzzle (owner review, cycle 4): the barrel was a bare
        // cylinder running out of the slide's front, so the weapon's nose read as unfinished. Both are small
        // steel parts and carry the bright accent so they read at the weapon's on-screen size.
        pistolVertexShade(
          cylinderGeometry(0.0088, 0.0088, 0.013, 12, false).rotateX(Math.PI / 2),
          pistolBrightAccentColor,
          pistolSlideJitter,
        ).translate(0, pistolSpec.boreY, -0.1585),
        pistolVertexShade(
          cylinderGeometry(0.0042, 0.0042, 0.006, 10, false).rotateX(Math.PI / 2),
          pistolBrightAccentColor,
          pistolSlideJitter,
        ).translate(0, pistolSpec.boreY, -0.1695),
        // Hammer: body behind the slide's rear face, spur angled up and back over the beavertail. Two
        // corrections from the cycle 3 review. It carried pistolSteelColor, the slide's own value, so it
        // read as part of the slide rather than as a part; it now carries the rifle's bright small-steel
        // accent, the same token the rifle's rail teeth use (viewmodel-geometry.js brightAccentColor), so
        // no new colour is introduced. Its spur also reached model y 0.0394, above the slide's top at 0.034
        // and above the rear sight walls, so at aim it projected over the notch and the front post; it is
        // capped below the slide's top now.
        pistolPartBox(0.0068, 0.014, 0.0058, 6e-4, 0, 0.0215, 0.0225, pistolBrightAccentColor, pistolSlideJitter, -0.1),
        pistolPartBox(0.0086, 0.004, 0.009, 5e-4, 0, 0.0275, 0.0265, pistolBrightAccentColor, pistolSlideJitter, 0.3),
      ];
    })(),
    slideSerrationGeometries = [],
    magazineGeometries = [
      pistolPartBox(0.0215, 0.062, 0.026, 0.0015, 0, -0.031, 0, pistolPolymerColor, pistolPolymerJitter),
      pistolPartBox(0.028, 0.0075, 0.045, 0.002, 0, -0.0665, 0, pistolPolymerColor, pistolPolymerJitter),
    ];
  // Slide stop / takedown lever (owner review, cycle 4), moved onto the new frame above the trigger guard
  // where the reference carries it. The cycle 4 checkering ribs are gone: they followed the old grip's rake
  // and the reference reads its grip by the panel outline, not by ribs.
  for (let sideSign of [-1, 1])
    frameGeometries.push(
      pistolPartBox(
        0.0022,
        0.0045,
        0.03,
        4e-4,
        sideSign * 0.0126,
        0.0095,
        -0.044,
        pistolBrightAccentColor,
        pistolSlideJitter,
      ),
    );
  // Serrations on both sides of the rear of the slide: six shallow grooves a side, where the reference has them.
  for (let sideSign of [-1, 1])
    for (let grooveIndex = 0; grooveIndex < 6; grooveIndex++)
      slideSerrationGeometries.push(
        pistolPartBox(
          0.0014,
          0.013,
          0.0026,
          4e-4,
          sideSign * 0.0132,
          0.0245,
          -0.026 + grooveIndex * 0.0062,
          pistolSteelColor,
          pistolSlideJitter,
        ),
      );
  let partGeometries = {
    slide: mergeGeometriesList(slideGeometries.concat(slideSerrationGeometries)),
    frame: mergeGeometriesList(frameGeometries),
    sights: mergeGeometriesList(sightsGeometries),
    barrel: mergeGeometriesList(barrelGeometries),
    mag: mergeGeometriesList(magazineGeometries).rotateX(pistolSpec.magTiltRadians),
  };
  for (let partName in partGeometries) partGeometries[partName].computeBoundingSphere();
  return partGeometries;
}

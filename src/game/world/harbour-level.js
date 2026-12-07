// quay wall, container yard placement and createHarbourLevel
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  buildHarbourShed,
  buildHazardPedestalBox,
  buildLaneSignPost,
  buildMeshBin,
  buildMeshCage,
  buildSteelSheetStack,
  buildTimberAndPoleStack,
  buildWheelChock,
  createLevelBuildKit,
  layGroundCable,
  packLabelAtlas,
  shedLayout,
} from './level-build-kit.js';
import { mergeMeshesByMaterial } from '../core/game-core.js';

var quayWallLayout = { X: 30, LADDER_Z: 20, RAILS: [18.5, 28.5], Z0: -30, Z1: 28 };
function buildQuayWall(kit) {
  let {
      M: material,
      box: box,
      slab: slab,
      cyl: cylinder,
      rod: rod,
      tube: tube,
      col: addCollisionBox,
      add: addProp,
      place: place,
    } = kit,
    { X: wallX, LADDER_Z: ladderZ, Z0: wallStartZ, Z1: wallEndZ } = quayWallLayout,
    concreteMaterial = material('concrete'),
    dirtyConcreteMaterial = material('concrete_dirty'),
    wornSteelMaterial = material('steel_worn'),
    darkSteelMaterial = material('steel_dark'),
    galvanisedSteelMaterial = material('steel_galv'),
    yellowPaintMaterial = material('paint_yellow'),
    ladderBottomZ = ladderZ - 0.42,
    ladderTopZ = ladderZ + 0.42;
  for (let [spanStartZ, spanEndZ] of [
    [wallStartZ - 1, ladderBottomZ],
    [ladderTopZ, wallEndZ + 1],
  ]) {
    slab(concreteMaterial, wallX - 0.65, -0.7, spanStartZ, wallX, 0.028, spanEndZ, { bevel: 0.03 });
    slab(wornSteelMaterial, wallX - 0.07, -0.16, spanStartZ, wallX + 0.022, 0.036, spanEndZ, { bevel: 0.012 });
    slab(yellowPaintMaterial, wallX - 0.66, 0, spanStartZ, wallX - 0.5, 0.032, spanEndZ);
    slab(dirtyConcreteMaterial, wallX - 0.55, -4.2, spanStartZ, wallX - 0.02, -0.7, spanEndZ);
  }
  slab(concreteMaterial, wallX - 0.65, -0.7, ladderBottomZ, wallX - 0.38, 0.028, ladderTopZ);
  slab(dirtyConcreteMaterial, wallX - 0.55, -4.2, ladderBottomZ, wallX - 0.38, -0.7, ladderTopZ);
  for (let ladderEdgeZ of [ladderBottomZ, ladderTopZ])
    slab(wornSteelMaterial, wallX - 0.38, -0.16, ladderEdgeZ - 0.02, wallX + 0.02, 0.034, ladderEdgeZ + 0.02);
  for (let segmentZ = wallStartZ + 4; segmentZ < wallEndZ; segmentZ += 6)
    Math.abs(segmentZ - ladderZ) < 1 ||
      (slab(darkSteelMaterial, wallX - 0.03, -4.2, segmentZ - 0.02, wallX - 0.012, -0.2, segmentZ + 0.02, {
        cast: false,
      }),
      kit.decal('rust_run', 0.7, wallX - 0.015, -1.3, segmentZ + 1.4, 'x+'));
  addCollisionBox(wallX - 0.65, -4.2, wallStartZ - 1, wallX, 0.028, wallEndZ + 1, 'concrete', { noNav: true });
  addCollisionBox(wallX + 0.03, -5, wallStartZ - 2, wallX + 0.7, 8, wallEndZ + 2, 'concrete', { playerOnly: true });
  {
    let handrailX = wallX - 0.12;
    for (let sideSign of [-1, 1]) {
      let railZ = ladderZ + sideSign * 0.26;
      tube(
        material('paint_yellow'),
        [
          [handrailX, -3.9, railZ],
          [handrailX, 0.2, railZ],
          [handrailX, 0.95, railZ],
          [handrailX - 0.12, 1.12, railZ],
          [handrailX - 0.5, 1.12, railZ],
          [handrailX - 0.62, 0.95, railZ],
          [handrailX - 0.62, 0.03, railZ],
        ],
        0.024,
        { radial: 7, tension: 0.2 },
      );
      box(darkSteelMaterial, 0.12, 0.012, 0.12, handrailX - 0.62, 0.034, railZ);
    }
    for (let rungY = -3.7; rungY < 0; rungY += 0.3)
      rod(galvanisedSteelMaterial, [handrailX, rungY, ladderZ - 0.26], [handrailX, rungY, ladderZ + 0.26], 0.014, {
        seg: 6,
      });
    for (let tieY of [-3, -1.6, -0.3])
      for (let sideSign of [-1, 1])
        rod(
          galvanisedSteelMaterial,
          [handrailX, tieY, ladderZ + sideSign * 0.26],
          [wallX - 0.38, tieY, ladderZ + sideSign * 0.26],
          0.012,
        );
    let postZPositions = [[ladderZ - 2.6], [ladderZ - 0.9], [ladderZ + 0.9], [ladderZ + 2.6]];
    for (let [postZ] of postZPositions) {
      cylinder(yellowPaintMaterial, 0.032, 1.05, wallX - 0.82, 0.525, postZ, { seg: 8 });
      cylinder(darkSteelMaterial, 0.09, 0.02, wallX - 0.82, 0.01, postZ, { seg: 10 });
      cylinder(darkSteelMaterial, 0.045, 0.03, wallX - 0.82, 1.06, postZ, { seg: 8 });
    }
    for (let [spanStartZ, spanEndZ] of [
      [ladderZ - 2.6, ladderZ - 0.9],
      [ladderZ + 0.9, ladderZ + 2.6],
    ])
      for (let handleHeight of [0.98, 0.55])
        tube(
          galvanisedSteelMaterial,
          [
            [wallX - 0.82, handleHeight, spanStartZ],
            [wallX - 0.82, handleHeight - 0.1, (spanStartZ + spanEndZ) / 2 - 0.3],
            [wallX - 0.82, handleHeight - 0.12, (spanStartZ + spanEndZ) / 2 + 0.3],
            [wallX - 0.82, handleHeight, spanEndZ],
          ],
          0.012,
          { radial: 5 },
        );
    kit.label('BOAT STN 4', 0.2, wallX - 1.3, 0.006, ladderZ - 1.4, 'y+', {
      color: 'yellow',
      font: 'stencil',
      distress: 0.4,
    });
  }
  let tireGeometry = new THREE.TorusGeometry(0.4, 0.16, 8, 16);
  tireGeometry.rotateY(Math.PI / 2);
  for (let stationZ = wallStartZ + 2.5, stationIndex = 0; stationZ < wallEndZ; stationZ += 5, stationIndex++) {
    if (Math.abs(stationZ - ladderZ) < 2) continue;
    slab(material('wood_dark'), wallX + 0, -3.9, stationZ - 0.16, wallX + 0.2, -0.25, stationZ + 0.16, { bevel: 0.02 });
    slab(darkSteelMaterial, wallX - 0.01, -0.5, stationZ - 0.2, wallX + 0.215, -0.42, stationZ + 0.2);
    slab(darkSteelMaterial, wallX - 0.01, -2.4, stationZ - 0.2, wallX + 0.215, -2.32, stationZ + 0.2);
    let extraTireZ = stationZ + 2.4;
    if (Math.abs(extraTireZ - ladderZ) < 1.6 || extraTireZ > wallEndZ - 0.5) continue;
    let tireY = -0.85 - (stationIndex % 3) * 0.18;
    addProp(tireGeometry.clone(), material('tire'), { p: [wallX + 0.17, tireY, extraTireZ] });
    if (stationIndex % 2) {
      addProp(tireGeometry.clone(), material('tire'), { p: [wallX + 0.17, tireY - 0.86, extraTireZ + 0.05] });
    }
    for (let sideSign of [-1, 1])
      rod(
        galvanisedSteelMaterial,
        [wallX - 0.02, 0.02, extraTireZ + sideSign * 0.3],
        [wallX + 0.17, tireY + 0.36, extraTireZ + sideSign * 0.16],
        0.011,
        { seg: 5 },
      );
    box(darkSteelMaterial, 0.1, 0.03, 0.8, wallX - 0.06, 0.04, extraTireZ);
  }
  let bollardZPositions = [-22, -12, -2, 9, 16.4, 25.6];
  for (let bollardZ of bollardZPositions)
    place('bollard_mooring', 29.2, bollardZ, 0, { seed: Math.round(bollardZ + 40) });
  {
    let paintedSpanList = [
        ...bollardZPositions.map((bollardZ) => [bollardZ - 1.1, bollardZ + 1.1]),
        [ladderZ - 3, ladderZ + 3],
      ].sort((spanA, spanB) => spanA[0] - spanB[0]),
      paintedEndZ = wallStartZ + 0.3;
    for (let [spanStartZ, spanEndZ] of [...paintedSpanList, [wallEndZ - 0.3, wallEndZ]]) {
      if (spanStartZ - paintedEndZ > 1) {
        slab(yellowPaintMaterial, wallX - 0.4, 0.12, paintedEndZ, wallX - 0.2, 0.3, spanStartZ, { bevel: 0.02 });
        for (let studZ = paintedEndZ + 0.3; studZ < spanStartZ; studZ += 1.6)
          slab(darkSteelMaterial, wallX - 0.42, 0.028, studZ - 0.12, wallX - 0.18, 0.12, studZ + 0.12);
      }
      paintedEndZ = Math.max(paintedEndZ, spanEndZ);
    }
  }
  for (let railX of quayWallLayout.RAILS) {
    slab(darkSteelMaterial, railX - 0.19, 0, wallStartZ + 0.4, railX + 0.19, 0.007, wallEndZ - 0.4, { cast: false });
    slab(material('steel_rust'), railX - 0.075, 0, wallStartZ + 0.4, railX + 0.075, 0.018, wallEndZ - 0.4, {
      cast: false,
    });
    slab(wornSteelMaterial, railX - 0.037, 0, wallStartZ + 0.4, railX + 0.037, 0.034, wallEndZ - 0.4, {
      bevel: 0.008,
      cast: false,
    });
    for (let fastenerZ = wallStartZ + 0.8; fastenerZ < wallEndZ - 0.5; fastenerZ += 0.9)
      for (let sideSign of [-1, 1])
        box(darkSteelMaterial, 0.07, 0.022, 0.1, railX + sideSign * 0.115, 0.012, fastenerZ, { cast: false });
    for (let [railEndZ, inwardDirection] of [
      [wallStartZ + 0.75, 1],
      [wallEndZ - 0.75, -1],
    ]) {
      slab(yellowPaintMaterial, railX - 0.28, 0, railEndZ - 0.3, railX + 0.28, 0.75, railEndZ + 0.3, { bevel: 0.03 });
      slab(
        material('rubber'),
        railX - 0.16,
        0.3,
        railEndZ + inwardDirection * 0.3,
        railX + 0.16,
        0.62,
        railEndZ + inwardDirection * 0.42,
        { bevel: 0.03 },
      );
      slab(darkSteelMaterial, railX - 0.34, 0, railEndZ - 0.38, railX + 0.34, 0.04, railEndZ + 0.38);
      addCollisionBox(railX - 0.28, 0, railEndZ - 0.36, railX + 0.28, 0.75, railEndZ + 0.36, 'metal');
    }
  }
  return (
    buildSteelSheetStack(kit, 23.3, -15.4, 2, true, 0.02),
    buildSteelSheetStack(kit, 23.7, 14.4, 2, true, -0.025),
    place('jersey_barrier', 20.5, -4.7, Math.PI / 2 + 0.12, { seed: 31 }),
    place('jersey_barrier', 25.3, 3.1, -0.2, { seed: 32 }),
    buildMeshCage(kit, 25.7, -3.3, 0.08, 'paint_blue', 2),
    place('sandbags', 20.6, 3, 1.25, { seed: 33 }),
    place('barrel', 26.5, -1.7, 0, { seed: 34, color: 'red' }),
    place('barrel', 26.9, -1.05, 0.5, { seed: 35 }),
    buildMeshBin(kit, 20.55, 1.35, 0.12),
    place('traffic_cone', 22, -1.9, 0, { seed: 36 }),
    place('traffic_cone', 24.2, 1.7, 0, { seed: 37 }),
    kit.stack(23.2, -28.6, [
      [20, 'white', { reefer: true }],
      [20, 'white', { reefer: true }],
    ]),
    kit.stack(23, -25.95, [[20, 'grey', { reefer: true }]]),
    place('generator', 15, -26.6, 0.06, { seed: 41 }),
    place('floodlight_stand', 16.4, -23.6, 0.3, { seed: 42 }),
    layGroundCable(
      kit,
      [
        [16.1, -26.6],
        [18, -27.6],
        [19.2, -27.2],
        [19.6, -26.4],
      ],
      0.028,
    ),
    layGroundCable(
      kit,
      [
        [15.6, -26],
        [16.2, -24.6],
        [16.4, -23.9],
      ],
      0.018,
    ),
    buildMeshCage(kit, 27, -18.1, Math.PI / 2 + 0.05, 'paint_orange', 5),
    place('tire_stack', 24.1, -9.5, 0, { seed: 43 }),
    place('tire_stack', 25.05, -9.6, 0.5, { seed: 44 }),
    place('cable_reel', 14.3, -12.9, 0.4, { seed: 45 }),
    place('cable_reel', 15.6, -14.3, 1.9, { seed: 46 }),
    place('pallet_stack', 20.3, -9.3, 0.1, { seed: 47 }),
    place('crate_wood', 19.9, -22.6, 0.3, { seed: 48 }),
    place('barrel', 12.75, -23.3, 0, { seed: 49, color: 'blue' }),
    place('barrel', 12.9, -24.1, 0, { seed: 50, color: 'blue' }),
    place('light_mast', 26.6, -28.7, 0, { seed: 51 }),
    place('light_mast', 26.6, 26.7, 0, { seed: 52 }),
    buildMeshCage(kit, 20.6, 22.4, 0.04, 'paint_blue', 7),
    buildMeshCage(kit, 20.7, 24.2, -0.06, 'paint_orange', 9),
    buildMeshBin(kit, 26.6, 5.5, 0.1),
    buildMeshBin(kit, 26.7, 6.45, -0.15, 'paint_blue'),
    place('crate_stack', 26.4, 23.6, 0.2, { seed: 53 }),
    place('ibc_tote', 22.6, 26.3, 0.05, { seed: 54 }),
    place('pallet_stack', 24, 26.2, 0.2, { seed: 55 }),
    place('barrel', 22.6, 20.3, 0, { seed: 56, color: 'yellow' }),
    place('barrel', 23.4, 20.4, 0, { seed: 57 }),
    place('tarp_cargo', 20.3, 12.6, Math.PI / 2, { seed: 59 }),
    buildTimberAndPoleStack(kit, 19.6, 17.5, Math.PI / 2 + 0.05),
    buildWheelChock(kit, 19.6, 10.4, 0.4),
    buildWheelChock(kit, 20.5, 16.1, -2.6),
    place('traffic_cone', 28.2, 18.2, 0, { seed: 60 }),
    place('traffic_cone', 28.3, 21.8, 0, { seed: 61 }),
    layGroundCable(
      kit,
      [
        [28.9, 6.2],
        [28.6, 9.5],
        [28.95, 13],
        [28.7, 16.6],
        [28.3, 17.4],
        [28.6, 17.9],
        [28.9, 17.3],
      ],
      0.022,
    ),
    { relayPos: new THREE.Vector3(23, 0, 0), extraction: new THREE.Vector3(29, 0, ladderZ) }
  );
}
var fullTurnRadians = Math.PI,
  halfTurn = fullTurnRadians / 2,
  forkliftPalletHeight = 0.535,
  makeVector3 = (x, y, z) => new THREE.Vector3(x, y, z);
function populateContainerYard(kit) {
  let place = kit.place,
    stackContainers = kit.stack;
  stackContainers(-19.45, -5.12, [
    [20, 'green'],
    [20, 'grey'],
    [20, 'orange'],
  ]);
  stackContainers(-13.3, -5.12, [[20, 'white', { reefer: true, flip: true }]]);
  stackContainers(3.7, -5.12, [
    [20, 'blue', { doors: 0.8, flip: true }],
    [20, 'white'],
  ]);
  stackContainers(13.53, -5.12, [
    [20, 'teal'],
    [20, 'grey'],
  ]);
  stackContainers(-19.45, 2.08, [[20, 'blue']]);
  stackContainers(-13.35, 2.08, [[20, 'red']]);
  stackContainers(0.8, 2.08, [
    [40, 'orange'],
    [40, 'teal'],
    [20, 'blue', { dx: 3 }],
  ]);
  stackContainers(12.3, 2.08, [
    [20, 'red'],
    [20, 'yellow'],
  ]);
  stackContainers(-21.1, 9.92, [[20, 'yellow']], 0, 0.3);
  stackContainers(
    -13.6,
    9.92,
    [
      [20, 'green'],
      [20, 'blue'],
      [20, 'orange'],
    ],
    0,
    0.3,
  );
  stackContainers(
    -21.6,
    12.42,
    [
      [20, 'red'],
      [20, 'white'],
      [20, 'teal'],
    ],
    0,
    0.3,
  );
  stackContainers(-15.4, 12.42, [[20, 'grey', { doors: 0.6 }]], 0, 0.3);
  stackContainers(4.43, 12.42, [[20, 'blue']], 0, 0);
  stackContainers(13.53, 12.42, [[20, 'green']], 0, 0);
  kit.stairs(-0.1, 12.42, 0, 0, { seed: 9 });
  kit.catwalk(8.98, 12.42, 0, 2.54, { seed: 10 });
  for (let postX of [7.6, 10.36])
    for (let postZ of [11.86, 12.98]) kit.rod('steel_galv', [postX, 0, postZ], [postX, 2.5, postZ], 0.035);
  place('sandbags', 15.95, 12.42, halfTurn, { seed: 61 }, 2.59);
  place('crate_wood', 14.3, 11.75, 0.1, { seed: 62 }, 2.59);
  place('sandbags', 2.3, 11.75, 0, { seed: 63 }, 2.59);
  stackContainers(-16.4, 20.12, [
    [40, 'grey'],
    [40, 'green'],
  ]);
  stackContainers(-2.25, 20.12, [[20, 'red']]);
  stackContainers(3.85, 20.12, [
    [20, 'white'],
    [20, 'blue'],
  ]);
  stackContainers(13.53, 20.12, [
    [20, 'orange'],
    [20, 'teal'],
    [20, 'red'],
  ]);
  stackContainers(-16.4, 22.62, [
    ['hc', 'teal'],
    [40, 'yellow'],
    [40, 'blue'],
  ]);
  stackContainers(0.8, 22.62, [
    [40, 'green'],
    ['hc', 'orange'],
  ]);
  stackContainers(13.53, 22.62, [[20, 'grey', { doors: 0.4 }]]);
  stackContainers(
    -22.6,
    -19.2,
    [
      [40, 'red'],
      [40, 'white'],
    ],
    halfTurn,
  );
  stackContainers(-30.2, -18.4, [[20, 'yellow', { doors: 0.5 }]], 0.35, 0);
  stackContainers(-31.2, 24.7, [
    [40, 'teal'],
    [40, 'orange'],
  ]);
  for (let [mastX, mastZ] of [
    [-23.4, 0.5],
    [-23.4, 21.4],
    [17, -8.7],
    [17, 18.6],
    [-20.6, -11.6],
  ])
    place('light_mast', mastX, mastZ, 0, { seed: Math.round(mastX * 3 + mastZ) });
  let laySaggingCable = (startPoint, endPoint, sag, cableRadius = 0.018) => {
    let cablePoints = [];
    for (let sampleIndex = 0; sampleIndex <= 8; sampleIndex++) {
      let fraction = sampleIndex / 8;
      cablePoints.push([
        startPoint[0] + (endPoint[0] - startPoint[0]) * fraction,
        startPoint[1] + (endPoint[1] - startPoint[1]) * fraction - sag * 4 * fraction * (1 - fraction),
        startPoint[2] + (endPoint[2] - startPoint[2]) * fraction,
      ]);
    }
    kit.tube('rubber', cablePoints, cableRadius, { radial: 5, tension: 0.5 });
  };
  laySaggingCable([-23.4, 12.4, 0.5], [-20.6, 12.4, -11.6], 1.3);
  laySaggingCable([-20.6, 11.8, -11.6], [-16.2, 7.25, -11.4], 0.9);
  laySaggingCable([-23.4, 12, 0.5], [-27.6, 12.2, -0.9], 0.5);
  laySaggingCable([17, 12.4, -8.7], [12.3, 7.3, -11.3], 1);
  buildTimberAndPoleStack(kit, -20.9, 8.3, 0.02);
  buildWheelChock(kit, -18.6, 3.75, 1.7);
  buildWheelChock(kit, 0.4, 13.3, 0.3);
  place('barrel', -19.6, 3.85, 0, { seed: 1, color: 'blue' });
  place('barrel', -18.9, 3.95, 0.7, { seed: 2, color: 'blue' });
  place('pallet_stack', -17.4, 4, 0.08, { seed: 3 });
  place('crate_stack', -14.3, 8.05, 0.04, { seed: 4 });
  place('ibc_tote', -12.95, 7.95, -0.05, { seed: 5 });
  {
    let headingCosine = Math.cos(-0.22),
      headingSine = -Math.sin(-0.22);
    place('forklift', -8.6, 4.5, -0.22, { seed: 6, forksUp: 0.3 });
    let palletX = -8.6 + headingCosine * 1.42,
      palletZ = 4.5 + headingSine * 1.42;
    place('pallet', palletX, palletZ, -0.22, { seed: 7 }, forkliftPalletHeight, { noCol: true });
    place('crate_wood', palletX, palletZ, -0.22 + 0.05, { seed: 8 }, forkliftPalletHeight + 0.144, { noCol: true });
    kit.col(
      palletX - 0.62,
      forkliftPalletHeight - 0.1,
      palletZ - 0.62,
      palletX + 0.62,
      forkliftPalletHeight + 1.15,
      palletZ + 0.62,
      'wood',
    );
    buildWheelChock(kit, -8.6 - 1, 4.5 + 0.78, 0.2);
    buildWheelChock(kit, -11.9, 3.6, 2.4);
  }
  place('jersey_barrier', -2.9, 5.3, 0.12, { seed: 11 });
  place('jersey_barrier', 5.6, 5, -0.1, { seed: 12 });
  place('sandbags', -1.7, 9.7, 0.5, { seed: 13 });
  place('ibc_tote', 5.9, 8.9, 0.1, { seed: 14 });
  place('ibc_tote', 5.95, 10.05, -0.05, { seed: 15 });
  place('barrel', 4.9, 9.7, 0, { seed: 16, color: 'red' });
  place('crate_stack', -3.9, 10.5, 0.1, { seed: 17 });
  place('crate_wood', -3.8, 9.35, -0.2, { seed: 18 });
  place('pallet_stack', -4.4, 11.8, 0.02, { seed: 19 });
  place('cable_reel', 4.2, 10.5, 0.3, { seed: 20 });
  place('tarp_cargo', 12.9, 10, 0.04, { seed: 21 });
  place('jersey_barrier', 11.6, 3.95, 0.03, { seed: 81 });
  place('ibc_tote', 15.2, 10.2, 0.1, { seed: 82 });
  for (let [coneX, coneZ] of [
    [0.2, 6.3],
    [2.9, 6.4],
    [2.9, 8.8],
    [0.1, 8.7],
  ])
    place('traffic_cone', coneX, coneZ, 0, { seed: Math.round(coneX * 9 + coneZ * 5) });
  buildMeshBin(kit, -9.55, 9.3, 0.04);
  buildTimberAndPoleStack(kit, -7.6, 11.9, halfTurn + 0.06);
  buildMeshBin(kit, 9.9, 12.9, halfTurn, 'paint_blue');
  place('sign_post', -4.8, 3.72, halfTurn, { seed: 22, sign: 'hazard_voltage' });
  buildHazardPedestalBox(kit, 0.9, 3.62, 0);
  layGroundCable(
    kit,
    [
      [0.9, 3.9],
      [1.2, 5.2],
      [0.8, 6.2],
      [1.5, 7.1],
    ],
    0.03,
  );
  place('tarp_cargo', -13.5, -3.1, 0.05, { seed: 23 });
  place('pallet_stack', -20.6, -0.1, 0.2, { seed: 24 });
  place('tire_stack', -9.6, 0.2, 0, { seed: 25 });
  place('barrel', 4.5, 0.35, 0, { seed: 26, color: 'yellow' });
  place('barrel', 5.2, 0.3, 0.4, { seed: 27 });
  place('jersey_barrier', 12.2, 0.4, 0.03, { seed: 28 });
  place('crate_wood', 11.2, -3.3, 0.3, { seed: 29 });
  place('cardboard_boxes', -2, 0.3, 0.2, { seed: 30 });
  buildMeshCage(kit, -4.2, -3.2, 0.03, 'paint_orange', 3);
  place('jersey_barrier', -0.9, -7.5, 0.1, { seed: 31 });
  place('sandbags', -6.7, -7.8, -0.1, { seed: 32 });
  place('dumpster', -12.3, -7.05, 0, { seed: 33 });
  place('gas_cylinders', 9.6, -10.45, 0, { seed: 34 });
  place('pallet_stack', 1.2, -9.9, 0.1, { seed: 35 });
  place('barrel', 2.2, -10.3, 0, { seed: 36, color: 'green' });
  place('cable_reel', -18.2, -8, 0.2, { seed: 37 });
  place('traffic_cone', -6.5, -9.9, 0, { seed: 38 });
  place('traffic_cone', -0.5, -9.9, 0, { seed: 39 });
  layGroundCable(
    kit,
    [
      [4.6, -10.9, 0.5],
      [4.7, -10.6, 0.05],
      [4.2, -9.2],
      [1, -8.4],
      [-2.6, -9.1],
      [-4.6, -6.4],
      [-5.9, -5.9],
    ],
    0.024,
  );
  place('pipe_stack', -16, 14.4, 0, { seed: 41 });
  place('crate_stack', -10.95, 18.25, 0.06, { seed: 42 });
  place('barrel', -3, 18.35, 0, { seed: 43, color: 'blue' });
  place('dumpster', 4.2, 14.55, 0.02, { seed: 44 });
  place('tire_stack', 10.95, 18.3, 0, { seed: 45 });
  place('ibc_tote', 12, 18.25, 0, { seed: 46 });
  place('pallet_stack', -12.3, 18.2, 0.1, { seed: 47 });
  place('tarp_cargo', -20.5, 18.05, 0.03, { seed: 48 });
  place('jersey_barrier', 0.6, 15.5, 0.12, { seed: 49 });
  place('tire_stack', -8, 26.9, 0, { seed: 51 });
  place('pallet_stack', 8.7, 27, 0.3, { seed: 52 });
  place('crate_wood', -2, 27, 0.2, { seed: 53 });
  place('barrel', 11.2, 27.1, 0, { seed: 54 });
  place('cardboard_boxes', -21, 26.9, 0.4, { seed: 55 });
  buildMeshBin(kit, 16, 26.9, 0.1);
  place('pipe_stack', -30.5, -27, 0.03, { seed: 56 });
  place('pipe_stack', -30.2, -25.4, -0.02, { seed: 57 });
  place('dumpster', -17, -14, halfTurn, { seed: 58 });
  place('tarp_cargo', -27.5, -11.6, 0.3, { seed: 59 });
  place('tarp_cargo', -29.9, -11, -0.2, { seed: 60 });
  place('cable_reel', -34.6, -22.5, 1, { seed: 64 });
  place('tire_stack', -25.4, -26.9, 0, { seed: 65 });
  place('gas_cylinders', -16.9, -20.4, halfTurn, { seed: 66 });
  place('crate_stack', -34.8, -13.5, 0.2, { seed: 67 });
  place('barrel', -33.6, -13, 0, { seed: 68 });
  buildMeshCage(kit, -36.6, -26, halfTurn, 'paint_blue', 4);
  place('generator', -34.2, 14.2, 0.15, { seed: 71 });
  place('floodlight_stand', -31.4, 12.7, 0.55, { seed: 72 });
  layGroundCable(
    kit,
    [
      [-33.2, 14],
      [-32.4, 13.2],
      [-31.6, 12.9],
    ],
    0.02,
  );
  place('tire_stack', -36.6, 17.2, 0, { seed: 73 });
  place('tire_stack', -36.5, 18.3, 0.6, { seed: 74 });
  place('dumpster', -36.4, 21, halfTurn, { seed: 75 });
  place('pallet_stack', -27.8, 16.6, 0.4, { seed: 76 });
  place('jerry_can', -33, 15.2, 0.4, { seed: 77 });
  place('jerry_can', -33.3, 15.35, 1.9, { seed: 78 });
  place('crate_wood', -28.6, 20.6, 0.1, { seed: 79 });
  place('ibc_tote', -26.6, 21.2, 0, { seed: 80 });
  buildLaneSignPost(kit, -22.9, -3.62, 'LANE 1', 'x-');
  buildLaneSignPost(kit, -22.95, 3.62, 'LANE 2', 'x-');
  buildLaneSignPost(kit, -25, 14, 'LANE 3', 'x-');
  buildLaneSignPost(kit, 16.9, 9.5, 'LANE 2', 'x+');
  kit.label('BERTH 4 WORKSHOP', 0.55, 4.2, 4.3, shedLayout.Z1 + 0.064, 'z+', {
    color: 'white',
    font: 'stencil',
    distress: 0.45,
  });
  kit.decal('berth4', 3.2, -12, 3.4, shedLayout.Z1 + 0.064, 'z+');
  kit.decal('rust_run', 1, 9, 3.2, shedLayout.Z1 + 0.064, 'z+');
  kit.decal('grime_streak', 1.2, -14, 3.9, shedLayout.Z1 + 0.064, 'z+');
}
function buildFencePerimeterAndSignage(kit) {
  let place = kit.place,
    westFenceX = -38,
    eastFenceX = 30,
    southFenceZ = -30,
    northFenceZ = 28,
    gateStartZ = 2,
    gateEndZ = 8;
  function buildFenceRun(startX, startZ, endX, endZ, seedBase) {
    let runLength = Math.hypot(endX - startX, endZ - startZ),
      panelCount = Math.max(1, Math.round(runLength / 3.35)),
      panelStretch = runLength / (panelCount * 3),
      runsAlongX = Math.abs(endX - startX) > Math.abs(endZ - startZ);
    for (let panelIndex = 0; panelIndex < panelCount; panelIndex++) {
      let panelFraction = (panelIndex + 0.5) / panelCount,
        fencePanel = place(
          'fence_panel',
          startX + (endX - startX) * panelFraction,
          startZ + (endZ - startZ) * panelFraction,
          runsAlongX ? 0 : halfTurn,
          { seed: seedBase + panelIndex, posts: panelIndex === panelCount - 1 ? 'both' : 'left' },
          0,
          { noCol: true },
        );
      fencePanel.scale.x = panelStretch;
    }
    kit.col(
      Math.min(startX, endX) - 0.05,
      0,
      Math.min(startZ, endZ) - 0.05,
      Math.max(startX, endX) + 0.05,
      2.4,
      Math.max(startZ, endZ) + 0.05,
      'metal',
    );
    kit.col(
      Math.min(startX, endX) - 0.3,
      0,
      Math.min(startZ, endZ) - 0.3,
      Math.max(startX, endX) + 0.3,
      7,
      Math.max(startZ, endZ) + 0.3,
      'metal',
      {
        playerOnly: true,
      },
    );
  }
  buildFenceRun(westFenceX, southFenceZ, eastFenceX, southFenceZ, 100);
  buildFenceRun(westFenceX, northFenceZ, eastFenceX, northFenceZ, 200);
  buildFenceRun(westFenceX, southFenceZ, westFenceX, gateStartZ, 300);
  buildFenceRun(westFenceX, gateEndZ, westFenceX, northFenceZ, 400);
  for (let gatePostZ of [gateStartZ - 0.1, gateEndZ + 0.1]) {
    kit.box('steel_dark', 0.22, 3.4, 0.22, westFenceX, 1.7, gatePostZ, { bevel: 0.02 });
    kit.box('hazard_stripes', 0.26, 1.2, 0.26, westFenceX, 0.6, gatePostZ, { bevel: 0.02 });
    kit.col(westFenceX - 0.13, 0, gatePostZ - 0.13, westFenceX + 0.13, 3.4, gatePostZ + 0.13, 'metal');
  }
  {
    let gateSignZ = gateEndZ + 3.3,
      gateSignX = westFenceX + 0.28;
    kit.box('chainlink', 0.012, 2.1, 6, gateSignX, 1.25, gateSignZ);
    for (let postZ of [gateSignZ - 3, gateSignZ, gateSignZ + 3])
      kit.box('steel_galv', 0.06, 2.2, 0.06, gateSignX, 1.25, postZ);
    for (let railHeight of [0.18, 2.32, 1.25])
      kit.box('steel_galv', 0.06, 0.06, 6.06, gateSignX, railHeight, gateSignZ);
    kit.rod('steel_galv', [gateSignX, 0.2, gateSignZ - 3], [gateSignX, 2.3, gateSignZ], 0.018);
    kit.rod('steel_galv', [gateSignX, 0.2, gateSignZ + 3], [gateSignX, 2.3, gateSignZ], 0.018);
    kit.slab('steel_dark', gateSignX - 0.05, 0, gateStartZ - 0.3, gateSignX + 0.05, 0.03, gateSignZ + 3.2, {
      cast: false,
    });
    for (let bumperZ of [gateSignZ - 2.4, gateSignZ + 2.4])
      kit.cyl('rubber', 0.09, 0.05, gateSignX, 0.1, bumperZ, { axis: 'x', seg: 10 });
  }
  kit.col(westFenceX - 0.4, 0, gateStartZ, westFenceX - 0.1, 7, gateEndZ, 'metal', { playerOnly: true });
  place('guard_booth', -35.2, 0.35, 0, { seed: 1 });
  place('gate_arm', -36.3, 5, halfTurn, { seed: 2 });
  for (let [bollardX, bollardZ] of [
    [-37, 1.75],
    [-34.4, 2.3],
    [-37, 8.3],
    [-35.6, 8.9],
    [-34.4, 9.9],
    [-33.5, -1.1],
  ])
    place('bollard_post', bollardX, bollardZ, 0, { seed: Math.round(bollardX * 11 + bollardZ * 7) });
  place('jersey_barrier', -34.7, 3.75, halfTurn + 0.08, { seed: 3 });
  place('jersey_barrier', -33.3, 8.3, halfTurn - 0.06, { seed: 4 });
  place('jersey_barrier', -30.6, 10.4, 0.03, { seed: 5 });
  place('jersey_barrier', -27.3, 1.45, 0.05, { seed: 6 });
  place('jersey_barrier', -32.2, 1.45, -0.04, { seed: 7 });
  place('sign_post', -33.2, 9.6, halfTurn, { seed: 8, sign: 'no_entry' });
  place('sign_post', -25.3, 1.1, halfTurn, { seed: 9, sign: 'berth4' });
  place('sign_post', -36.6, -1.6, halfTurn, { seed: 10, sign: 'hazard_general' });
  for (let [coneX, coneZ] of [
    [-34.6, 5.6],
    [-28.3, 2],
    [-33.2, 6.5],
    [-26.6, 9.8],
    [-31.8, 9.9],
  ])
    place('traffic_cone', coneX, coneZ, 0, { seed: Math.round(coneX * 5 + coneZ * 3) });
  place('light_mast', -27.6, -0.9, 0, { seed: 11 });
  place('light_mast', -36.3, 12.4, 0, { seed: 12 });
  place('barrel', -33.9, 2, 0, { seed: 13, color: 'yellow' });
  place('pallet_stack', -36.4, 10.3, 0.2, { seed: 14 });
  kit.decal('no_entry', 0.7, westFenceX + 0.34, 1.5, gateEndZ + 3.3, 'x+');
  kit.decal('arrow', 2.2, -30.5, 0.006, 6, 'y+', 0);
}
export async function createHarbourLevel(game) {
  let levelGroup = new THREE.Group();
  levelGroup.name = 'level';
  game.scene.add(levelGroup);
  let kit = createLevelBuildKit(game);
  populateContainerYard(kit);
  buildFencePerimeterAndSignage(kit);
  let shed = buildHarbourShed(kit),
    quayWall = buildQuayWall(kit),
    yardRelay = kit.place('relay_node', 1.5, 7.5, 0.35, { seed: 1 }, 0),
    shedRelay = kit.place(
      'relay_node',
      shed.relayPos.x,
      shed.relayPos.z,
      halfTurn * 0.9,
      { seed: 2 },
      shedLayout.FLOOR,
    ),
    quayRelay = kit.place('relay_node', quayWall.relayPos.x, quayWall.relayPos.z, -0.2, { seed: 3 }, 0);
  layGroundCable(
    kit,
    [
      [-2, -27.5, 1.2],
      [-2, -27.55, 0.08],
      [-1.4, -25.6],
      [-2.4, -23],
      [-1.9, -20.3],
    ],
    0.03,
    kit.MI('rubber'),
    shedLayout.FLOOR + 0.028,
  );
  buildHazardPedestalBox(kit, 20.4, -7.3, 0.2);
  layGroundCable(
    kit,
    [
      [20.5, -7],
      [21.4, -4.9],
      [22.4, -2.6],
      [22.9, -0.7],
    ],
    0.03,
  );
  kit.staticRoot.updateMatrixWorld(true);
  let dynamicMeshes = [];
  kit.staticRoot.traverse((child) => {
    if (
      child.userData &&
      child.userData.noMerge &&
      !(child.parent && hasNoMergeAncestor(child.parent, kit.staticRoot))
    ) {
      dynamicMeshes.push(child);
    }
  });
  for (let child of dynamicMeshes) kit.dynRoot.attach(child);
  let staticMaterials = new Set();
  kit.staticRoot.traverse((child) => {
    if (child.isMesh && !Array.isArray(child.material)) {
      staticMaterials.add(child.material);
    }
  });
  let vertexColorMaterialSwaps = new Map();
  for (let material of staticMaterials)
    if (
      !(
        !material.isMeshStandardMaterial ||
        material.vertexColors ||
        material.transparent ||
        !material.name ||
        !(game.mats.names || []).includes(material.name)
      )
    )
      try {
        let materialOptions = material.userData && material.userData.interior ? { interior: true } : {};
        if (game.mats.get(material.name, materialOptions) !== material) continue;
        let vertexColorMaterial = game.mats.get(material.name, { ...materialOptions, vertexColors: true });
        if (vertexColorMaterial !== material && staticMaterials.has(vertexColorMaterial)) {
          vertexColorMaterialSwaps.set(material, vertexColorMaterial);
        }
      } catch {}
  kit.staticRoot.traverse((child) => {
    if (!child.isMesh || Array.isArray(child.material)) return;
    let swappedMaterial = vertexColorMaterialSwaps.get(child.material);
    if (swappedMaterial) {
      child.material = swappedMaterial;
    }
    let castsShadow = !child.material.transparent && !child.material.isMeshBasicMaterial;
    child.castShadow = castsShadow;
    child.receiveShadow = !child.material.isMeshBasicMaterial;
  });
  let labelAtlas = { count: 0, update() {} };
  try {
    labelAtlas = packLabelAtlas(kit.staticRoot);
  } catch (error) {
    console.error('[level] label atlas failed', error);
  }
  let mergedMeshes = mergeMeshesByMaterial(kit.staticRoot);
  mergedMeshes.name = 'level-merged';
  levelGroup.add(mergedMeshes);
  levelGroup.add(kit.dynRoot);
  for (let relay of [yardRelay, shedRelay, quayRelay]) {
    for (let childIndex = relay.children.length - 1; childIndex >= 0; childIndex--)
      relay.remove(relay.children[childIndex]);
    kit.dynRoot.add(relay);
  }
  let triangleCount = 0;
  mergedMeshes.traverse((child) => {
    if (child.isMesh) {
      let geometry = child.geometry;
      triangleCount += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    }
  });
  let playerStart = { pos: makeVector3(-32, 0, 6), yaw: -halfTurn },
    objectives = [
      { id: 'relay_a', label: 'Relay A \u2014 Yard', zone: 'yard', pos: makeVector3(1.5, 0, 7.5), object: yardRelay },
      {
        id: 'relay_b',
        label: 'Relay B \u2014 Shed',
        zone: 'shed',
        pos: makeVector3(shed.relayPos.x, shedLayout.FLOOR, shed.relayPos.z),
        object: shedRelay,
      },
      {
        id: 'relay_c',
        label: 'Relay C \u2014 Quay',
        zone: 'quay',
        pos: makeVector3(quayWall.relayPos.x, 0, quayWall.relayPos.z),
        object: quayRelay,
      },
    ],
    groundSpawn = (positionX, positionZ, zone) => ({
      pos: makeVector3(positionX, 0, positionZ),
      zone: zone,
      type: 'ground',
    }),
    airSpawn = (positionX, positionY, positionZ, zone) => ({
      pos: makeVector3(positionX, positionY, positionZ),
      zone: zone,
      type: 'air',
    }),
    enemySpawns = [
      groundSpawn(-19, -1.4, 'yard'),
      groundSpawn(3.5, -1.6, 'yard'),
      groundSpawn(14.2, 16.4, 'yard'),
      groundSpawn(-3.2, 16.6, 'yard'),
      groundSpawn(-16, 26, 'yard'),
      groundSpawn(6, 26, 'yard'),
      groundSpawn(4.2, -5.12, 'yard'),
      groundSpawn(-7.8, 21.4, 'yard'),
      groundSpawn(-11.3, 12.5, 'yard'),
      groundSpawn(17.5, 22.2, 'yard'),
      airSpawn(10, 11, 23.5, 'yard'),
      airSpawn(2, 11, 21.5, 'yard'),
      airSpawn(13, 9, 11, 'yard'),
      airSpawn(-4, 12.5, -4.5, 'yard'),
      airSpawn(9, 10, 1.5, 'yard'),
      airSpawn(-10, 12, 24.5, 'yard'),
      groundSpawn(-12.4, -24.8, 'shed'),
      groundSpawn(9.6, -25.3, 'shed'),
      groundSpawn(-13.4, -19.6, 'shed'),
      groundSpawn(4.6, -13.8, 'shed'),
      groundSpawn(-21, -27.2, 'shed'),
      groundSpawn(-18.6, -22, 'shed'),
      groundSpawn(13.6, -24, 'shed'),
      groundSpawn(-26.6, -15, 'shed'),
      airSpawn(-8, 5.4, -20.5, 'shed'),
      airSpawn(5, 5.2, -18, 'shed'),
      airSpawn(-20, 10.5, -20, 'shed'),
      airSpawn(14.5, 10, -22, 'shed'),
      airSpawn(-2, 12.5, -8.5, 'shed'),
      groundSpawn(27.7, -24.2, 'quay'),
      groundSpawn(18.3, -25.4, 'quay'),
      groundSpawn(27.2, -12.6, 'quay'),
      groundSpawn(20.2, 14, 'quay'),
      groundSpawn(23.4, 23.2, 'quay'),
      groundSpawn(18, 24.4, 'quay'),
      groundSpawn(27.4, 11.6, 'quay'),
      airSpawn(36, 9, 4, 'quay'),
      airSpawn(38, 11, -6, 'quay'),
      airSpawn(35, 8.5, 16, 'quay'),
      airSpawn(24, 12.5, 10.5, 'quay'),
      airSpawn(33.5, 10, 24.5, 'quay'),
      airSpawn(22, 13, -14, 'quay'),
    ],
    zones = [
      { name: 'gate', min: [-40, -30], max: [-24, 30] },
      { name: 'yard', min: [-24, -10], max: [16, 30] },
      { name: 'shed', min: [-24, -30], max: [16, -10] },
      { name: 'quay', min: [16, -30], max: [40, 30] },
    ],
    interiorBoxes = [
      {
        min: makeVector3(shedLayout.X0, 0, shedLayout.Z0),
        max: makeVector3(shedLayout.X1, shedLayout.RIDGE, shedLayout.Z1),
      },
    ],
    cinematicPath = [
      { pos: [-34, 1.6, 6.2], look: [-12, 2.6, 6.6] },
      { pos: [-20, 1.3, 5.6], look: [0, 2.2, 7] },
      { pos: [-6.2, 2.1, 7.9], look: [2, 1.6, 7.6] },
      { pos: [-6.6, 2.5, 0.4], look: [-4, 2.6, -12] },
      { pos: [-4.4, 1.9, -8.6], look: [-2.4, 2.8, -19.5] },
      { pos: [-3.2, 2.2, -15], look: [-2, 2.2, -20.5] },
      { pos: [4.2, 2.6, -19.6], look: [12, 3.2, -19.5] },
      { pos: [15, 2, -19.5], look: [24, 3.5, -6] },
      { pos: [20.2, 1.7, -9], look: [23, 1.6, 0] },
      { pos: [25.9, 1.8, 1.5], look: [27.5, 1.2, 12] },
      { pos: [27.3, 1.8, 12], look: [29.6, 0.4, 20] },
      { pos: [28.4, 1.9, 17.2], look: [31.5, -0.8, 21] },
    ],
    coverPoints = [
      makeVector3(-33.9, 0, 3.8),
      makeVector3(-27.3, 0, 2.3),
      makeVector3(-19.2, 0, 4.7),
      makeVector3(-17.4, 0, 4.9),
      makeVector3(-12.5, 0, 7.2),
      makeVector3(-9.3, 0, 6.4),
      makeVector3(-6.3, 0, 7.3),
      makeVector3(-2.9, 0, 6.1),
      makeVector3(-2.9, 0, 4.5),
      makeVector3(5.6, 0, 5.8),
      makeVector3(5.6, 0, 4.2),
      makeVector3(-2.2, 0, 10.4),
      makeVector3(5, 0, 8.9),
      makeVector3(-4.8, 0, 10.6),
      makeVector3(7.5, 0, 7.7),
      makeVector3(9.2, 0, 4.4),
      makeVector3(-1, 0, 13.6),
      makeVector3(-13.5, 0, -1.5),
      makeVector3(-9.6, 0, -0.7),
      makeVector3(7.8, 0, -1.5),
      makeVector3(-4.2, 0, -2.2),
      makeVector3(-0.9, 0, -6.7),
      makeVector3(-6.7, 0, -7),
      makeVector3(1.2, 0, -8.9),
      makeVector3(-8.1, 0, 15.4),
      makeVector3(0.6, 0, 16.9),
      makeVector3(4.2, 0, 15.7),
      makeVector3(-16, 0, 15.6),
      makeVector3(12, 0, 17.2),
      makeVector3(2.9, 0, -17),
      makeVector3(4.2, 0, -15.3),
      makeVector3(6.9, 0, -20.6),
      makeVector3(-7.6, 0, -17.4),
      makeVector3(-8.3, 0, -14.3),
      makeVector3(9.6, 0, -21.9),
      makeVector3(-13.2, 0, -14.4),
      makeVector3(-11.6, 0, -18.6),
      makeVector3(0, 0, -25.8),
      makeVector3(-12.4, 0, -25.8),
      makeVector3(21.4, 0, -4.7),
      makeVector3(25.3, 0, 3.9),
      makeVector3(25.7, 0, -4.4),
      makeVector3(20.2, 0, -15.4),
      makeVector3(26.4, 0, -15.4),
      makeVector3(20.6, 0, 14.4),
      makeVector3(26.8, 0, 14.4),
      makeVector3(20.6, 0, 21.2),
      makeVector3(27.4, 0, 22.4),
      makeVector3(19.6, 0, -21.4),
      makeVector3(27, 0, -16.2),
      makeVector3(25.6, 0, 6),
      makeVector3(13.5, 2.59, 12.4),
      makeVector3(4.4, 2.59, 12.4),
      makeVector3(12.9, 0, 8.8),
      makeVector3(11.6, 0, 4.9),
    ],
    navGrid = game.physics.nav,
    snapToWalkable = (position) => {
      if (!(!navGrid || !navGrid.isWalkable || position.y > 0.2 || navGrid.isWalkable(position.x, position.z)))
        for (let searchRadius of [0.5, 1, 1.5, 2])
          for (let directionIndex = 0; directionIndex < 8; directionIndex++) {
            let candidateX = position.x + Math.cos(directionIndex * 0.7854) * searchRadius,
              candidateZ = position.z + Math.sin(directionIndex * 0.7854) * searchRadius;
            if (navGrid.isWalkable(candidateX, candidateZ)) {
              position.x = candidateX;
              position.z = candidateZ;
              return;
            }
          }
    };
  coverPoints.forEach(snapToWalkable);
  enemySpawns.forEach((spawn) => {
    if (spawn.type === 'ground') {
      snapToWalkable(spawn.pos);
    }
  });
  let updateErrorLogged = false;
  return {
    root: levelGroup,
    playerStart: playerStart,
    objectives: objectives,
    extraction: { pos: quayWall.extraction.clone(), radius: 2.5 },
    enemySpawns: enemySpawns,
    zones: zones,
    interiorBoxes: interiorBoxes,
    cinematicPath: cinematicPath,
    coverPoints: coverPoints,
    skylights: shed.skylights,
    shedLights: shed.lights,
    vantage: { stairsFoot: makeVector3(-2.2, 0, 12.4), roof: makeVector3(13.5, 2.59, 12.4) },
    stats: {
      labelsAtlased: labelAtlas.count,
      containers: kit.placed.filter((placedProp) => placedProp.name.startsWith('container')).length,
      props: kit.placed.length,
      tris: Math.round(triangleCount),
      meshes: mergedMeshes.children.length + countMeshes(kit.dynRoot),
    },
    placed: kit.placed,
    groundSurfaceAt(positionX, positionZ) {
      return kit.isMetal(positionX, positionZ) ? 'metal' : 'concrete';
    },
    update(time) {
      shed.update(time);
      labelAtlas.update(time);
      for (let updaterIndex = 0; updaterIndex < kit.updaters.length; updaterIndex++)
        try {
          kit.updaters[updaterIndex](time);
        } catch (error) {
          updateErrorLogged || ((updateErrorLogged = true), console.error('[level] prop update threw', error));
        }
    },
  };
}
function hasNoMergeAncestor(object, root) {
  for (; object && object !== root; ) {
    if (object.userData && object.userData.noMerge) return true;
    object = object.parent;
  }
  return false;
}
function countMeshes(root) {
  let meshCount = 0;
  return (
    root.traverse((child) => {
      if (child.isMesh) {
        meshCount++;
      }
    }),
    meshCount
  );
}
export async function showcaseHarbourLevel(game) {
  let level = await createHarbourLevel(game);
  return { cam: [-32, 1.7, 6], target: [0, 2.4, 6.4], update: (time) => level.update(time) };
}

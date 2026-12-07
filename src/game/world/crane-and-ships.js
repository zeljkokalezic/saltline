// gantry crane, moored cargo ship and harbour boat
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  GeometryBatch,
  addHandrailsToBatch,
  backdropVector3,
  boxBetweenBoundsGeometry,
  computeVertexWeatheringTint,
  cylinderBetweenPointsGeometry,
  cylindersAlongPolylineGeometry,
  getWeatheredMaterial,
  makeBeaconGeometry,
  orientedCylinderGeometry,
  positionedPlaneGeometry,
  rectBeamBetweenPointsGeometry,
  sagPointsBetween,
} from './backdrop-geometry.js';

var gantryLegX = 18.5,
  gantryLegFarX = 28.5,
  gantryLegZ = 5.4,
  gantryDeckY = 21.2,
  gantryWalkwayY = 22.8,
  gantryWalkwayHalfWidth = 1.8,
  gantryBoomStartX = 12,
  gantryBoomEndX = 62,
  gantryMachineryX = 41,
  gantryStructureTint = [0.82, 0.95, 1.12],
  gantryPanelSeamTint = [0.6, 0.72, 0.86],
  gantrySafetyYellowTint = [1, 0.95, 0.85],
  gantryCabWallTint = [0.95, 0.96, 0.97];
export function buildGantryCrane(gameCore, lampBatch, options = {}) {
  let hasTargetBatch = !!options.into,
    zOffset = options.dz || 0,
    geometryBatch = options.into || new GeometryBatch(),
    beaconAdder = hasTargetBatch
      ? {
          add(beaconGeometry, vertexColor, blinkPeriod, blinkPhase, blinkOnThreshold) {
            beaconGeometry.translate(0, 0, zOffset);
            lampBatch.add(beaconGeometry, vertexColor, blinkPeriod, blinkPhase, blinkOnThreshold);
          },
        }
      : lampBatch,
    greyPaintMaterial = getWeatheredMaterial(gameCore, 'paint_grey'),
    yellowPaintMaterial = getWeatheredMaterial(gameCore, 'paint_yellow'),
    whitePaintMaterial = getWeatheredMaterial(gameCore, 'paint_white'),
    redPaintMaterial = getWeatheredMaterial(gameCore, 'paint_red'),
    galvanizedSteelMaterial = gameCore.mats.get('steel_galv'),
    darkSteelMaterial = gameCore.mats.get('steel_dark'),
    hazardStripeMaterial = gameCore.mats.get('hazard_stripes'),
    glassMaterial = gameCore.mats.get('glass'),
    emissiveMaterial = gameCore.mats.emissive(16769716, 6),
    addPart = (material, partGeometry, weatherTint) => geometryBatch.add(material, partGeometry, weatherTint),
    colliders = [];
  if (hasTargetBatch) {
    let remapTints = new Map([
        [greyPaintMaterial.uuid, [0.2, 0.25, 0.31]],
        [yellowPaintMaterial.uuid, [0.72, 0.52, 0.12]],
        [whitePaintMaterial.uuid, [0.78, 0.78, 0.76]],
        [redPaintMaterial.uuid, [0.5, 0.14, 0.1]],
        [galvanizedSteelMaterial.uuid, [0.5, 0.52, 0.54]],
        [darkSteelMaterial.uuid, [0.1, 0.1, 0.11]],
        [hazardStripeMaterial.uuid, [0.7, 0.5, 0.1]],
      ]),
      overrideMaterial = options.mat;
    geometryBatch.remap = (sourceMaterial, sourceTint) => {
      let baseTint = remapTints.get(sourceMaterial.uuid);
      return baseTint
        ? [
            overrideMaterial,
            sourceTint
              ? [baseTint[0] * sourceTint[0], baseTint[1] * sourceTint[1], baseTint[2] * sourceTint[2]]
              : baseTint,
          ]
        : null;
    };
    geometryBatch.dz = zOffset;
    geometryBatch.minSize = 2.6;
  }
  function addLegBase(legX, legZ) {
    let facingSign = legX < 23.5 ? 1 : -1;
    for (let bogieOffset of [-1.12, 1.12]) {
      let bogieZ = legZ + bogieOffset;
      addPart(
        yellowPaintMaterial,
        boxBetweenBoundsGeometry(legX - 0.3, 0.36, bogieZ - 0.98, legX + 0.3, 0.84, bogieZ + 0.98, 0.04),
        gantrySafetyYellowTint,
      );
      for (let wheelOffset of [-0.56, 0.56]) {
        addPart(
          darkSteelMaterial,
          orientedCylinderGeometry(0.33, 0.33, 0.14, 'x', legX, 0.33, bogieZ + wheelOffset, 16),
        );
        addPart(
          darkSteelMaterial,
          orientedCylinderGeometry(0.37, 0.37, 0.025, 'x', legX - 0.085, 0.33, bogieZ + wheelOffset, 16),
        );
        addPart(
          darkSteelMaterial,
          orientedCylinderGeometry(0.37, 0.37, 0.025, 'x', legX + 0.085, 0.33, bogieZ + wheelOffset, 16),
        );
        addPart(
          galvanizedSteelMaterial,
          orientedCylinderGeometry(0.11, 0.11, 0.7, 'x', legX, 0.33, bogieZ + wheelOffset, 8),
        );
      }
      addPart(
        darkSteelMaterial,
        orientedCylinderGeometry(0.16, 0.16, 0.5, 'z', legX + facingSign * 0.5, 0.6, bogieZ, 10),
      );
      addPart(
        yellowPaintMaterial,
        boxBetweenBoundsGeometry(
          legX + facingSign * 0.3,
          0.42,
          bogieZ - 0.56 - 0.16,
          legX + facingSign * 0.62,
          0.8,
          bogieZ - 0.3,
          0.03,
        ),
        gantrySafetyYellowTint,
      );
    }
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(legX - 0.2, 0.1, legZ - 0.22, legX + 0.2, 0.9, legZ + 0.22, 0.03),
    );
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(legX - 0.34, 0.9, legZ - 1.8, legX + 0.34, 1.42, legZ + 1.8, 0.05),
      gantryStructureTint,
    );
    for (let crossBraceOffset of [-1.12, 0, 1.12])
      addPart(
        galvanizedSteelMaterial,
        orientedCylinderGeometry(
          0.14,
          0.14,
          0.8,
          'x',
          legX,
          crossBraceOffset ? 1.08 : 1.22,
          legZ + crossBraceOffset,
          10,
        ),
      );
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(legX - 0.54, 1.42, legZ - 0.54, legX + 0.54, 1.6, legZ + 0.54, 0.03),
      gantryPanelSeamTint,
    );
    for (let endOffset of [-1, 1]) {
      let endStopZ = legZ + endOffset * 2.1;
      addPart(
        yellowPaintMaterial,
        boxBetweenBoundsGeometry(legX - 0.16, 0.44, endStopZ - 0.12, legX + 0.16, 0.8, endStopZ + 0.12, 0.02),
        gantrySafetyYellowTint,
      );
      addPart(
        galvanizedSteelMaterial,
        orientedCylinderGeometry(0.08, 0.08, 0.34, 'z', legX, 0.62, endStopZ + endOffset * 0.28, 8),
      );
      addPart(
        darkSteelMaterial,
        orientedCylinderGeometry(0.17, 0.15, 0.12, 'z', legX, 0.62, endStopZ + endOffset * 0.5, 12),
      );
      addPart(
        hazardStripeMaterial,
        boxBetweenBoundsGeometry(
          legX - 0.28,
          0.04,
          endStopZ + endOffset * 0.13,
          legX + 0.28,
          0.4,
          endStopZ + endOffset * 0.16,
        ),
      );
    }
    colliders.push({ min: [legX - 0.5, 0, legZ - 2.7], max: [legX + 0.5, 1.5, legZ + 2.7] });
    colliders.push({ min: [legX - 0.62, 0, legZ - 0.62], max: [legX + 0.62, 24, legZ + 0.62] });
  }
  let legPanelLevels = [3.6, 7.6, 11.2, 12.5, 13.5, 17.2, 20.6, 23.8];
  for (let legX of [gantryLegX, gantryLegFarX])
    for (let legZ of [-gantryLegZ, gantryLegZ]) {
      addLegBase(legX, legZ);
      addPart(
        hazardStripeMaterial,
        boxBetweenBoundsGeometry(legX - 0.6, 1.6, legZ - 0.6, legX + 0.6, 3.6, legZ + 0.6, 0.04),
      );
      for (let bandIndex = 0; bandIndex < legPanelLevels.length - 1; bandIndex++) {
        addPart(
          greyPaintMaterial,
          boxBetweenBoundsGeometry(
            legX - 0.6,
            legPanelLevels[bandIndex],
            legZ - 0.6,
            legX + 0.6,
            legPanelLevels[bandIndex + 1],
            legZ + 0.6,
            0.05,
          ),
          gantryStructureTint,
        );
        if (bandIndex === 0 || bandIndex === 1 || bandIndex === 5) {
          addPart(
            greyPaintMaterial,
            boxBetweenBoundsGeometry(
              legX - 0.64,
              legPanelLevels[bandIndex] - 0.05,
              legZ - 0.64,
              legX + 0.64,
              legPanelLevels[bandIndex] + 0.05,
              legZ + 0.64,
            ),
            gantryPanelSeamTint,
          );
        }
      }
    }
  let voltageDecal = gameCore.mats.decal('hazard_voltage');
  for (let legZ of [-gantryLegZ, gantryLegZ]) {
    let signFaceX = gantryLegX - 0.6;
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.035, 1.72, legZ - 0.36, signFaceX, 3.48, legZ + 0.36, 0.012),
      [0.62, 0.66, 0.7],
    );
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.05, 1.66, legZ - 0.42, signFaceX - 0.005, 1.72, legZ + 0.42),
    );
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.05, 3.48, legZ - 0.42, signFaceX - 0.005, 3.54, legZ + 0.42),
    );
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.05, 1.66, legZ - 0.42, signFaceX - 0.005, 3.54, legZ - 0.36),
    );
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.05, 1.66, legZ + 0.36, signFaceX - 0.005, 3.54, legZ + 0.42),
    );
    addPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry(
        [signFaceX - 0.08, 2.45, legZ + 0.26],
        [signFaceX - 0.08, 2.75, legZ + 0.26],
        0.014,
        5,
      ),
    );
    for (let bracketY of [2, 3.2])
      addPart(
        darkSteelMaterial,
        boxBetweenBoundsGeometry(
          signFaceX - 0.06,
          bracketY - 0.07,
          legZ - 0.37,
          signFaceX - 0.03,
          bracketY + 0.07,
          legZ - 0.33,
        ),
      );
    addPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.3, 1.5, legZ - 0.4, signFaceX, 1.56, legZ + 0.4),
    );
    addPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(signFaceX - 0.3, 1, legZ - 0.4, signFaceX - 0.02, 1.05, legZ + 0.4),
    );
    addPart(voltageDecal.material, positionedPlaneGeometry(0.3, 0.3, signFaceX - 0.04, 3.1, legZ, -Math.PI / 2));
  }
  for (let legX of [gantryLegX, gantryLegFarX]) {
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(legX - 0.45, 3.6, -gantryLegZ + 0.6, legX + 0.45, 4.6, gantryLegZ - 0.6, 0.05),
      gantryStructureTint,
    );
    for (let seamZ of [-2.4, 0, 2.4])
      addPart(
        greyPaintMaterial,
        boxBetweenBoundsGeometry(legX - 0.48, 3.58, seamZ - 0.03, legX + 0.48, 4.62, seamZ + 0.03),
        gantryPanelSeamTint,
      );
  }
  addPart(
    yellowPaintMaterial,
    orientedCylinderGeometry(1.15, 1.15, 0.06, 'x', gantryLegX - 0.62, 5.85, -2.2, 24),
    gantrySafetyYellowTint,
  );
  addPart(
    yellowPaintMaterial,
    orientedCylinderGeometry(1.15, 1.15, 0.06, 'x', gantryLegX - 1.02, 5.85, -2.2, 24),
    gantrySafetyYellowTint,
  );
  addPart(darkSteelMaterial, orientedCylinderGeometry(0.7, 0.7, 0.36, 'x', gantryLegX - 0.82, 5.85, -2.2, 20));
  addPart(galvanizedSteelMaterial, orientedCylinderGeometry(0.12, 0.12, 0.9, 'x', gantryLegX - 0.6, 5.85, -2.2, 8));
  addPart(
    greyPaintMaterial,
    boxBetweenBoundsGeometry(gantryLegX - 0.5, 4.6, -2.5, gantryLegX + 0.3, 5.9, -1.9, 0.03),
    gantryPanelSeamTint,
  );
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry([gantryLegX - 0.82, 4.75, -2.2 + 1], [gantryLegX - 0.82, 0.02, -1.2 + 0.3], 0.035, 6),
  );
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(gantryLegX - 1, 0, -1.15, gantryLegX - 0.64, 0.5, -0.65, 0.02),
  );
  colliders.push({ min: [gantryLegX - 1, 0, -1.15], max: [gantryLegX - 0.64, 0.5, -0.65] });
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(gantryLegX - 0.42, 4.6, 1, gantryLegX + 0.42, 6.3, 3.6, 0.03),
    gantryCabWallTint,
  );
  for (let mullionZ of [1.65, 2.3, 2.95])
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(gantryLegX - 0.44, 4.7, mullionZ - 0.01, gantryLegX - 0.42, 6.2, mullionZ + 0.01),
    );
  addPart(galvanizedSteelMaterial, boxBetweenBoundsGeometry(gantryLegX - 0.47, 5.6, 1.2, gantryLegX - 0.42, 6.1, 1.55));
  for (let legZ of [-gantryLegZ, gantryLegZ]) {
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(gantryLegX + 0.6, 12.5, legZ - 0.45, gantryLegFarX - 0.6, 13.5, legZ + 0.45, 0.05),
      gantryStructureTint,
    );
    for (let seamX of [21, 23.5, 26])
      addPart(
        greyPaintMaterial,
        boxBetweenBoundsGeometry(seamX - 0.03, 12.48, legZ - 0.48, seamX + 0.03, 13.52, legZ + 0.48),
        gantryPanelSeamTint,
      );
    let sideSign = Math.sign(legZ);
    addPart(
      greyPaintMaterial,
      rectBeamBetweenPointsGeometry([gantryLegX + 0.5, 9.6, legZ], [gantryLegX + 3.4, 12.6, legZ], 0.4, 0.4, 0.03),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      rectBeamBetweenPointsGeometry(
        [gantryLegFarX - 0.5, 9.6, legZ],
        [gantryLegFarX - 3.4, 12.6, legZ],
        0.4,
        0.4,
        0.03,
      ),
      gantryStructureTint,
    );
    for (let legX of [gantryLegX, gantryLegFarX])
      addPart(
        greyPaintMaterial,
        rectBeamBetweenPointsGeometry(
          [legX, 9.6, legZ - sideSign * 0.5],
          [legX, 12.6, legZ - sideSign * 3.4],
          0.4,
          0.4,
          0.03,
        ),
        gantryStructureTint,
      );
    addPart(
      greyPaintMaterial,
      cylinderBetweenPointsGeometry([gantryLegFarX - 0.4, 13.7, legZ], [gantryLegX + 0.4, 22.7, legZ], 0.2, 10),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      cylinderBetweenPointsGeometry([gantryLegX + 0.4, 13.7, legZ], [gantryLegFarX - 0.4, 22.7, legZ], 0.2, 10),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(23.5 - 0.5, 17.7, legZ - 0.24, 23.5 + 0.5, 18.7, legZ + 0.24, 0.03),
      gantryPanelSeamTint,
    );
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(gantryLegX + 0.6, 22.95, legZ - 0.35, gantryLegFarX - 0.6, 23.7, legZ + 0.35, 0.04),
      gantryStructureTint,
    );
  }
  for (let legX of [gantryLegX, gantryLegFarX]) {
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(legX - 0.45, 12.5, -gantryLegZ + 0.6, legX + 0.45, 13.5, gantryLegZ - 0.6, 0.05),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(legX - 0.45, 22.8, -gantryLegZ + 0.6, legX + 0.45, 23.8, gantryLegZ - 0.6, 0.05),
      gantryStructureTint,
    );
    for (let sideSign of [-1, 1])
      addPart(
        greyPaintMaterial,
        rectBeamBetweenPointsGeometry(
          [legX, 20.2, sideSign * (gantryLegZ - 0.5)],
          [legX, 22.8, sideSign * (gantryWalkwayHalfWidth + 1.2)],
          0.36,
          0.36,
          0.03,
        ),
        gantryStructureTint,
      );
  }
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(gantryLegX + 0.9, 13.5, 4.05, gantryLegFarX - 0.9, 13.55, 4.95),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [gantryLegX + 0.9, 13.55, 4.08],
      [gantryLegFarX - 0.9, 13.55, 4.08],
    ],
    { tint: gantrySafetyYellowTint },
  );
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(gantryLegX + 0.45, 13.45, -4.6, gantryLegX + 1.25, 13.5, 4.05),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [gantryLegX + 1.22, 13.5, -4.6],
      [gantryLegX + 1.22, 13.5, 4.05],
    ],
    { tint: gantrySafetyYellowTint },
  );
  let supportBeamX = gantryLegFarX + 1.3;
  for (let sideSign of [-1, 1]) {
    let walkwayEdgeZ = sideSign * gantryWalkwayHalfWidth,
      deckBreakpoints = [
        gantryBoomStartX,
        15.4,
        gantryLegX,
        22,
        25.2,
        gantryLegFarX,
        supportBeamX - 0.15,
        supportBeamX + 0.15,
        34.6,
        39.2,
        43.8,
        48.4,
        53,
        57.6,
        gantryBoomEndX,
      ];
    for (let segmentIndex = 0; segmentIndex < deckBreakpoints.length - 1; segmentIndex++) {
      if (segmentIndex !== 6) {
        addPart(
          greyPaintMaterial,
          boxBetweenBoundsGeometry(
            deckBreakpoints[segmentIndex],
            gantryDeckY,
            walkwayEdgeZ - 0.45,
            deckBreakpoints[segmentIndex + 1],
            gantryWalkwayY,
            walkwayEdgeZ + 0.45,
            0.05,
          ),
          gantryStructureTint,
        );
        if (segmentIndex > 0 && segmentIndex !== 7) {
          addPart(
            greyPaintMaterial,
            boxBetweenBoundsGeometry(
              deckBreakpoints[segmentIndex] - 0.035,
              gantryDeckY - 0.05,
              walkwayEdgeZ - 0.5,
              deckBreakpoints[segmentIndex] + 0.035,
              gantryWalkwayY + 0.05,
              walkwayEdgeZ + 0.5,
            ),
            gantryPanelSeamTint,
          );
        }
      }
    }
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(
        supportBeamX - 0.7,
        gantryWalkwayY - 0.1,
        walkwayEdgeZ - 0.52,
        supportBeamX + 0.7,
        gantryWalkwayY + 0.55,
        walkwayEdgeZ - 0.4,
        0.03,
      ),
      gantryPanelSeamTint,
    );
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(
        supportBeamX - 0.7,
        gantryWalkwayY - 0.1,
        walkwayEdgeZ + 0.4,
        supportBeamX + 0.7,
        gantryWalkwayY + 0.55,
        walkwayEdgeZ + 0.52,
        0.03,
      ),
      gantryPanelSeamTint,
    );
    addPart(
      galvanizedSteelMaterial,
      orientedCylinderGeometry(0.16, 0.16, 1.2, 'z', supportBeamX, gantryWalkwayY + 0.22, walkwayEdgeZ, 12),
    );
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        gantryBoomStartX + 0.3,
        gantryWalkwayY,
        walkwayEdgeZ - sideSign * 0.32 - 0.05,
        gantryBoomEndX - 0.3,
        gantryWalkwayY + 0.09,
        walkwayEdgeZ - sideSign * 0.32 + 0.05,
      ),
    );
    let deckEdgeZ = walkwayEdgeZ + sideSign * 0.45,
      handrailZ = walkwayEdgeZ + sideSign * 1.35;
    addPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(
        gantryBoomStartX + 0.2,
        21.86,
        Math.min(deckEdgeZ, handrailZ),
        gantryBoomEndX - 0.2,
        21.9,
        Math.max(deckEdgeZ, handrailZ),
      ),
    );
    for (let stanchionX = gantryBoomStartX + 0.6; stanchionX < gantryBoomEndX; stanchionX += 2.45) {
      addPart(
        greyPaintMaterial,
        rectBeamBetweenPointsGeometry([stanchionX, 21.84, deckEdgeZ], [stanchionX, 21.3, deckEdgeZ], 0.07, 0.07),
        gantryPanelSeamTint,
      );
      addPart(
        greyPaintMaterial,
        rectBeamBetweenPointsGeometry([stanchionX, 21.82, handrailZ], [stanchionX, 21.36, deckEdgeZ], 0.06, 0.08),
        gantryPanelSeamTint,
      );
    }
    addHandrailsToBatch(
      geometryBatch,
      yellowPaintMaterial,
      [
        [gantryBoomStartX + 0.2, 21.9, handrailZ - sideSign * 0.03],
        [gantryBoomEndX - 0.2, 21.9, handrailZ - sideSign * 0.03],
      ],
      { post: 2.45, tint: gantrySafetyYellowTint },
    );
    addPart(
      yellowPaintMaterial,
      boxBetweenBoundsGeometry(
        gantryBoomStartX + 0.2,
        21.9,
        handrailZ - sideSign * 0.03 - 0.008,
        gantryBoomEndX - 0.2,
        22.02,
        handrailZ - sideSign * 0.03 + 0.008,
      ),
      gantrySafetyYellowTint,
    );
    for (let supportPostX of [44, 58])
      addPart(
        greyPaintMaterial,
        boxBetweenBoundsGeometry(
          supportPostX - 0.18,
          gantryWalkwayY,
          walkwayEdgeZ - 0.2,
          supportPostX + 0.18,
          gantryWalkwayY + 1.5,
          walkwayEdgeZ + 0.2,
          0.03,
        ),
        gantryStructureTint,
      );
  }
  for (let supportPostX of [44, 58])
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(
        supportPostX - 0.2,
        gantryWalkwayY + 1.2,
        -gantryWalkwayHalfWidth - 0.3,
        supportPostX + 0.2,
        gantryWalkwayY + 1.6,
        gantryWalkwayHalfWidth + 0.3,
        0.04,
      ),
      gantryStructureTint,
    );
  for (let endSupportX of [gantryBoomStartX + 0.25, gantryBoomEndX - 0.25]) {
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(
        endSupportX - 0.25,
        gantryDeckY + 0.1,
        -gantryWalkwayHalfWidth + 0.45,
        endSupportX + 0.25,
        gantryWalkwayY - 0.1,
        gantryWalkwayHalfWidth - 0.45,
        0.05,
      ),
      gantryStructureTint,
    );
    let directionSign = endSupportX < 30 ? 1 : -1;
    for (let rollerOffsetZ of [-0.8, 0.8])
      addPart(
        darkSteelMaterial,
        orientedCylinderGeometry(0.14, 0.14, 0.4, 'x', endSupportX + directionSign * 0.45, 22, rollerOffsetZ, 10),
      );
  }
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(
      gantryBoomEndX - 0.1,
      21.86,
      -gantryWalkwayHalfWidth - 1.35,
      gantryBoomEndX + 0.9,
      21.9,
      gantryWalkwayHalfWidth + 1.35,
    ),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [gantryBoomEndX - 0.1, 21.9, -gantryWalkwayHalfWidth - 1.32],
      [gantryBoomEndX + 0.87, 21.9, -gantryWalkwayHalfWidth - 1.32],
      [gantryBoomEndX + 0.87, 21.9, gantryWalkwayHalfWidth + 1.32],
      [gantryBoomEndX - 0.1, 21.9, gantryWalkwayHalfWidth + 1.32],
    ],
    { post: 1.4, tint: gantrySafetyYellowTint },
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry([gantryBoomEndX + 0.6, 21.9, 0], [gantryBoomEndX + 0.6, 25.2, 0], 0.035, 6),
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry([gantryBoomEndX + 0.6, 24.8, -0.45], [gantryBoomEndX + 0.6, 24.8, 0.45], 0.015, 4),
  );
  beaconAdder.add(makeBeaconGeometry(gantryBoomEndX + 0.6, 25.32, 0, 0.13), [9, 0.5, 0.25], 2.6, 0.5, 0.45);
  addPart(darkSteelMaterial, orientedCylinderGeometry(0.1, 0.12, 0.1, 'y', gantryBoomEndX + 0.6, 25.2, 0, 8));
  let apexX = 27.6,
    apexY = 30,
    apexHalfWidth = 1.5;
  for (let sideSign of [-1, 1]) {
    addPart(
      greyPaintMaterial,
      rectBeamBetweenPointsGeometry(
        [gantryLegFarX, 23.8, sideSign * gantryLegZ],
        [apexX, apexY, sideSign * apexHalfWidth],
        0.55,
        0.55,
        0.04,
      ),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      rectBeamBetweenPointsGeometry(
        [gantryLegX, 23.8, sideSign * gantryLegZ],
        [apexX, apexY, sideSign * apexHalfWidth],
        0.5,
        0.5,
        0.04,
      ),
      gantryStructureTint,
    );
    for (let [stayAnchorX, stayRadius] of [
      [44, 0.1],
      [58, 0.1],
    ]) {
      let stayTop = backdropVector3(apexX + 0.3, apexY, sideSign * apexHalfWidth),
        stayBottom = backdropVector3(stayAnchorX, gantryWalkwayY + 1.45, sideSign * gantryWalkwayHalfWidth);
      addPart(
        greyPaintMaterial,
        cylinderBetweenPointsGeometry(stayTop, stayBottom, stayRadius, 8),
        gantryStructureTint,
      );
      let stayMidpoint = stayTop.clone().lerp(stayBottom, 0.5);
      addPart(
        greyPaintMaterial,
        boxBetweenBoundsGeometry(
          stayMidpoint.x - 0.3,
          stayMidpoint.y - 0.16,
          stayMidpoint.z - 0.14,
          stayMidpoint.x + 0.3,
          stayMidpoint.y + 0.16,
          stayMidpoint.z + 0.14,
          0.03,
        ),
        gantryPanelSeamTint,
      );
    }
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [apexX + 0.2, apexY + 0.35, sideSign * 0.9],
        [50, gantryWalkwayY + 0.2, sideSign * 1],
        0.022,
        5,
      ),
    );
    addPart(darkSteelMaterial, orientedCylinderGeometry(0.5, 0.5, 0.18, 'z', apexX, apexY + 0.25, sideSign * 0.9, 16));
  }
  addPart(
    greyPaintMaterial,
    boxBetweenBoundsGeometry(
      apexX - 0.45,
      apexY - 0.35,
      -apexHalfWidth - 0.5,
      apexX + 0.45,
      apexY + 0.3,
      apexHalfWidth + 0.5,
      0.05,
    ),
    gantryStructureTint,
  );
  {
    let farEdgePoint = (frameFraction, frameSide) =>
        backdropVector3(
          gantryLegFarX + (apexX - gantryLegFarX) * frameFraction,
          23.8 + (apexY - 23.8) * frameFraction,
          frameSide * (gantryLegZ + (apexHalfWidth - gantryLegZ) * frameFraction),
        ),
      nearEdgePoint = (frameFraction, frameSide) =>
        backdropVector3(
          gantryLegX + (apexX - gantryLegX) * frameFraction,
          23.8 + (apexY - 23.8) * frameFraction,
          frameSide * (gantryLegZ + (apexHalfWidth - gantryLegZ) * frameFraction),
        );
    addPart(
      greyPaintMaterial,
      rectBeamBetweenPointsGeometry(farEdgePoint(0.5, -1), farEdgePoint(0.5, 1), 0.3, 0.3, 0.02),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      rectBeamBetweenPointsGeometry(nearEdgePoint(0.55, -1), nearEdgePoint(0.55, 1), 0.3, 0.3, 0.02),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      cylinderBetweenPointsGeometry(nearEdgePoint(0.55, -1), farEdgePoint(0.5, -1), 0.09, 6),
      gantryStructureTint,
    );
    addPart(
      greyPaintMaterial,
      cylinderBetweenPointsGeometry(nearEdgePoint(0.55, 1), farEdgePoint(0.5, 1), 0.09, 6),
      gantryStructureTint,
    );
    let ladderBase = farEdgePoint(0.02, 1),
      ladderTop = farEdgePoint(0.97, 1);
    for (let stringerOffset of [-0.22, 0.22])
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry(
          [ladderBase.x - 0.42, ladderBase.y, ladderBase.z + stringerOffset],
          [ladderTop.x - 0.42, ladderTop.y, ladderTop.z + stringerOffset],
          0.02,
          4,
        ),
      );
    for (let k = 0.03; k < 1; k += 0.045) {
      let rungPoint = ladderBase.clone().lerp(ladderTop, k);
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry(
          [rungPoint.x - 0.42, rungPoint.y, rungPoint.z - 0.22],
          [rungPoint.x - 0.42, rungPoint.y, rungPoint.z + 0.22],
          0.012,
          4,
        ),
      );
    }
  }
  addPart(
    greyPaintMaterial,
    boxBetweenBoundsGeometry(
      gantryBoomStartX + 0.05,
      gantryWalkwayY,
      -3.6,
      gantryBoomStartX + 0.55,
      gantryWalkwayY + 0.4,
      3.6,
      0.04,
    ),
    gantryStructureTint,
  );
  for (let sideSign of [-1, 1]) {
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(
        gantryBoomStartX + 0.08,
        gantryWalkwayY + 0.4,
        sideSign * 3.3 - 0.2,
        gantryBoomStartX + 0.52,
        gantryWalkwayY + 1,
        sideSign * 3.3 + 0.2,
        0.03,
      ),
      gantryPanelSeamTint,
    );
    addPart(
      greyPaintMaterial,
      cylinderBetweenPointsGeometry(
        [apexX - 0.3, apexY, sideSign * apexHalfWidth],
        [gantryBoomStartX + 0.3, gantryWalkwayY + 0.8, sideSign * 3.3],
        0.1,
        8,
      ),
      gantryStructureTint,
    );
    addPart(
      galvanizedSteelMaterial,
      orientedCylinderGeometry(0.12, 0.12, 0.6, 'z', gantryBoomStartX + 0.3, gantryWalkwayY + 0.8, sideSign * 3.3, 10),
    );
  }
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(
      apexX - 1,
      apexY + 0.3,
      -apexHalfWidth - 0.6,
      apexX + 1,
      apexY + 0.34,
      apexHalfWidth + 0.6,
    ),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [apexX - 0.98, apexY + 0.34, -apexHalfWidth - 0.58],
      [apexX + 0.98, apexY + 0.34, -apexHalfWidth - 0.58],
      [apexX + 0.98, apexY + 0.34, apexHalfWidth + 0.58],
      [apexX - 0.98, apexY + 0.34, apexHalfWidth + 0.58],
      [apexX - 0.98, apexY + 0.34, -apexHalfWidth - 0.58],
    ],
    { post: 1.2, tint: gantrySafetyYellowTint },
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry([apexX, apexY + 0.34, 0], [apexX, apexY + 2, 0], 0.045, 6),
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry([apexX, apexY + 2, 0], [apexX, apexY + 3.6, 0], 0.016, 4),
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry([apexX - 0.5, apexY + 1.5, 0], [apexX + 0.5, apexY + 1.5, 0], 0.018, 4),
  );
  for (let beaconOffsetX of [-0.5, 0.5]) {
    addPart(
      darkSteelMaterial,
      orientedCylinderGeometry(0.1, 0.12, 0.1, 'y', apexX + beaconOffsetX, apexY + 1.56, 0, 8),
    );
    beaconAdder.add(makeBeaconGeometry(apexX + beaconOffsetX, apexY + 1.72, 0, 0.15), [10, 0.5, 0.25], 2.6, 0, 0.45);
  }
  let machineryHouseMinX = 20.4,
    machineryHouseMaxX = 27.9,
    machineryHouseFloorY = gantryWalkwayY,
    machineryHouseRoofY = 26,
    machineryHouseHalfWidth = 2.9;
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      machineryHouseMinX,
      machineryHouseFloorY,
      -machineryHouseHalfWidth,
      machineryHouseMaxX,
      machineryHouseRoofY,
      machineryHouseHalfWidth,
      0.06,
    ),
    gantryCabWallTint,
  );
  addPart(
    greyPaintMaterial,
    boxBetweenBoundsGeometry(
      machineryHouseMinX - 0.15,
      machineryHouseFloorY - 0.12,
      -machineryHouseHalfWidth - 0.15,
      machineryHouseMaxX + 0.15,
      machineryHouseFloorY + 0.1,
      machineryHouseHalfWidth + 0.15,
      0.03,
    ),
    gantryPanelSeamTint,
  );
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(
      machineryHouseMinX - 0.2,
      machineryHouseRoofY,
      -machineryHouseHalfWidth - 0.2,
      machineryHouseMaxX + 0.2,
      machineryHouseRoofY + 0.12,
      machineryHouseHalfWidth + 0.2,
      0.03,
    ),
  );
  for (let ribX = machineryHouseMinX + 1.3; ribX < machineryHouseMaxX; ribX += 1.3)
    for (let sideSign of [-1, 1])
      addPart(
        whitePaintMaterial,
        boxBetweenBoundsGeometry(
          ribX - 0.02,
          machineryHouseFloorY + 0.1,
          sideSign * machineryHouseHalfWidth - 0.015,
          ribX + 0.02,
          machineryHouseRoofY,
          sideSign * machineryHouseHalfWidth + 0.015,
        ),
        [0.7, 0.72, 0.74],
      );
  function addLadder(ladderX, ladderY, ladderZ, ladderWidth, ladderLength, ladderYaw) {
    let ladderParts = [
        boxBetweenBoundsGeometry(-ladderWidth / 2, -ladderLength / 2, 0, ladderWidth / 2, ladderLength / 2, 0.02),
      ],
      rungCount = Math.round(ladderLength / 0.12);
    for (let rungIndex = 0; rungIndex < rungCount; rungIndex++) {
      let rungGeometry = boxBetweenBoundsGeometry(
        -ladderWidth / 2 + 0.03,
        -0.012,
        0,
        ladderWidth / 2 - 0.03,
        0.012,
        0.11,
      );
      rungGeometry.rotateX(0.7);
      rungGeometry.translate(0, -ladderLength / 2 + (rungIndex + 0.5) * (ladderLength / rungCount), 0.03);
      ladderParts.push(rungGeometry);
    }
    for (let ladderPart of ladderParts) {
      ladderPart.rotateY(ladderYaw);
      ladderPart.translate(ladderX, ladderY, ladderZ);
    }
    addPart(darkSteelMaterial, ladderParts.shift());
    addPart(galvanizedSteelMaterial, ladderParts);
  }
  for (let mountSide of [-1, 1])
    for (let mountX of [machineryHouseMinX + 1.4, machineryHouseMinX + 3.9, machineryHouseMinX + 6.1])
      addLadder(mountX, 24.5, mountSide * (machineryHouseHalfWidth + 0.005), 1.5, 1.3, mountSide > 0 ? 0 : Math.PI);
  addLadder(machineryHouseMinX - 0.005, 23.75, -1.9, 1.4, 1.1, -Math.PI / 2);
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      machineryHouseMinX - 0.03,
      machineryHouseFloorY + 0.15,
      0.8,
      machineryHouseMinX,
      machineryHouseFloorY + 2.15,
      1.7,
      0.01,
    ),
    [0.6, 0.64, 0.68],
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry(
      [machineryHouseMinX - 0.06, machineryHouseFloorY + 1, 1.55],
      [machineryHouseMinX - 0.06, machineryHouseFloorY + 1.3, 1.55],
      0.014,
      5,
    ),
  );
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(
      machineryHouseMinX - 0.9,
      machineryHouseFloorY + 0.05,
      0.3,
      machineryHouseMinX,
      machineryHouseFloorY + 0.1,
      2.2,
    ),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [machineryHouseMinX, machineryHouseFloorY + 0.1, 0.32],
      [machineryHouseMinX - 0.88, machineryHouseFloorY + 0.1, 0.32],
      [machineryHouseMinX - 0.88, machineryHouseFloorY + 0.1, 2.18],
      [machineryHouseMinX, machineryHouseFloorY + 0.1, 2.18],
    ],
    { post: 1, tint: gantrySafetyYellowTint },
  );
  let craneLogoDecal = gameCore.mats.decal('logo_a');
  addPart(
    craneLogoDecal.material,
    positionedPlaneGeometry(
      1.1 * Math.min(3, craneLogoDecal.aspect || 1),
      1.1,
      machineryHouseMinX - 0.012,
      25.2,
      0,
      -Math.PI / 2,
    ),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [machineryHouseMinX, machineryHouseRoofY + 0.12, -machineryHouseHalfWidth],
      [machineryHouseMaxX, machineryHouseRoofY + 0.12, -machineryHouseHalfWidth],
      [machineryHouseMaxX, machineryHouseRoofY + 0.12, machineryHouseHalfWidth],
      [machineryHouseMinX, machineryHouseRoofY + 0.12, machineryHouseHalfWidth],
      [machineryHouseMinX, machineryHouseRoofY + 0.12, -machineryHouseHalfWidth],
    ],
    { post: 1.95, tint: gantrySafetyYellowTint },
  );
  for (let ventX of [machineryHouseMinX + 1.9, machineryHouseMinX + 5.6]) {
    addPart(
      galvanizedSteelMaterial,
      orientedCylinderGeometry(0.28, 0.28, 0.5, 'y', ventX, machineryHouseRoofY + 0.37, -1.2, 10),
    );
    addPart(
      galvanizedSteelMaterial,
      orientedCylinderGeometry(0.1, 0.5, 0.22, 'y', ventX, machineryHouseRoofY + 0.72, -1.2, 10),
    );
  }
  addPart(
    darkSteelMaterial,
    orientedCylinderGeometry(0.13, 0.13, 1.6, 'y', machineryHouseMinX + 3.7, machineryHouseRoofY + 0.9, 1.9, 8),
  );
  addPart(
    darkSteelMaterial,
    orientedCylinderGeometry(0.2, 0.14, 0.2, 'y', machineryHouseMinX + 3.7, machineryHouseRoofY + 1.75, 1.9, 8),
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      machineryHouseMinX + 5.4,
      machineryHouseRoofY + 0.12,
      0.4,
      machineryHouseMinX + 6.7,
      machineryHouseRoofY + 0.85,
      1.8,
      0.03,
    ),
    [0.7, 0.72, 0.75],
  );
  addPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry(
      [machineryHouseMinX + 0.3, machineryHouseRoofY + 0.12, 2.5],
      [machineryHouseMinX + 0.3, machineryHouseRoofY + 1.9, 2.5],
      0.03,
      5,
    ),
  );
  beaconAdder.add(
    makeBeaconGeometry(machineryHouseMinX + 0.3, machineryHouseRoofY + 2.02, 2.5, 0.13),
    [9, 0.5, 0.25],
    2.6,
    0.25,
    0.45,
  );
  let stairLowY = 6.15,
    stairMidY = 6.97,
    stairHighY = 7.8,
    southStairXRange = [19.4, 20.6],
    northStairXRange = [26.4, 27.6];
  function addStairFlight(startX, bottomY, endX, topY, nearZ, farZ) {
    let flightRise = topY - bottomY,
      treadCount = Math.max(2, Math.round(flightRise / 0.21));
    for (let stringerZ of [nearZ + 0.03, farZ - 0.03]) {
      addPart(
        galvanizedSteelMaterial,
        rectBeamBetweenPointsGeometry([startX, bottomY - 0.12, stringerZ], [endX, topY - 0.12, stringerZ], 0.05, 0.24),
      );
      addPart(
        yellowPaintMaterial,
        cylinderBetweenPointsGeometry([startX, bottomY + 1, stringerZ], [endX, topY + 1, stringerZ], 0.024, 5),
        gantrySafetyYellowTint,
      );
      addPart(
        yellowPaintMaterial,
        cylinderBetweenPointsGeometry([startX, bottomY + 0.5, stringerZ], [endX, topY + 0.5, stringerZ], 0.018, 4),
        gantrySafetyYellowTint,
      );
      for (let postStep = 0; postStep <= 4; postStep++) {
        let postFraction = postStep / 4,
          postX = startX + (endX - startX) * postFraction,
          postY = bottomY + flightRise * postFraction;
        addPart(
          yellowPaintMaterial,
          cylinderBetweenPointsGeometry([postX, postY - 0.05, stringerZ], [postX, postY + 1, stringerZ], 0.02, 4),
          gantrySafetyYellowTint,
        );
      }
    }
    for (let treadNumber = 1; treadNumber <= treadCount; treadNumber++) {
      let treadFraction = (treadNumber - 0.5) / treadCount,
        treadX = startX + (endX - startX) * treadFraction,
        treadY = bottomY + flightRise * (treadNumber / treadCount);
      addPart(
        galvanizedSteelMaterial,
        boxBetweenBoundsGeometry(treadX - 0.13, treadY - 0.03, nearZ + 0.06, treadX + 0.13, treadY, farZ - 0.06),
      );
    }
  }
  function addStairLanding(minX, maxX, landingY, openSide) {
    addPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(minX, landingY - 0.05, stairLowY, maxX, landingY, stairHighY),
    );
    addPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(minX, landingY - 0.2, stairLowY, maxX, landingY - 0.05, stairLowY + 0.06),
    );
    addPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(minX, landingY - 0.2, stairHighY - 0.06, maxX, landingY - 0.05, stairHighY),
    );
    let handrailX = openSide > 0 ? maxX - 0.03 : minX + 0.03,
      openEdgeZ = openSide > 0 ? minX : maxX;
    addHandrailsToBatch(
      geometryBatch,
      yellowPaintMaterial,
      [
        [openEdgeZ, landingY, stairHighY - 0.03],
        [handrailX, landingY, stairHighY - 0.03],
        [handrailX, landingY, stairLowY + 0.03],
      ],
      { post: 0.9, tint: gantrySafetyYellowTint },
    );
  }
  let landingYLevels = [3.6, 6.9, 10.2, 13.5, 16.8, 20.1];
  for (let flightIndex = 0; flightIndex < 5; flightIndex++) {
    if (flightIndex % 2 === 0) {
      addStairLanding(southStairXRange[0], southStairXRange[1], landingYLevels[flightIndex], -1);
      addStairFlight(
        southStairXRange[1],
        landingYLevels[flightIndex],
        northStairXRange[0],
        landingYLevels[flightIndex + 1],
        stairLowY,
        stairMidY,
      );
    } else {
      addStairLanding(northStairXRange[0], northStairXRange[1], landingYLevels[flightIndex], 1);
      addStairFlight(
        northStairXRange[0],
        landingYLevels[flightIndex],
        southStairXRange[1],
        landingYLevels[flightIndex + 1],
        stairMidY,
        stairHighY,
      );
    }
  }
  addStairLanding(northStairXRange[0], northStairXRange[1], landingYLevels[5], 1);
  addStairFlight(northStairXRange[0], landingYLevels[5], 23.4, 21.9, stairMidY, stairHighY);
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(22.5, 21.85, gantryWalkwayHalfWidth + 1.35, 23.4, 21.9, stairHighY),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [22.53, 21.9, gantryWalkwayHalfWidth + 1.4],
      [22.53, 21.9, stairHighY - 0.03],
      [23.37, 21.9, stairHighY - 0.03],
    ],
    { post: 1.3, tint: gantrySafetyYellowTint },
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [23.37, 21.9, gantryWalkwayHalfWidth + 1.4],
      [23.37, 21.9, stairMidY],
    ],
    { post: 1.3, tint: gantrySafetyYellowTint },
  );
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(northStairXRange[0], 13.45, 4.95, northStairXRange[1], 13.5, stairLowY),
  );
  for (let cornerX of [southStairXRange[0], northStairXRange[1]])
    for (let cornerZ of [stairLowY - 0.05, stairHighY + 0.05])
      addPart(
        greyPaintMaterial,
        boxBetweenBoundsGeometry(cornerX - 0.07, 3.3, cornerZ - 0.07, cornerX + 0.07, 21.4, cornerZ + 0.07),
        gantryStructureTint,
      );
  for (let landingIndex = 0; landingIndex < landingYLevels.length; landingIndex++) {
    let seamY = landingYLevels[landingIndex] - 0.25;
    addPart(
      greyPaintMaterial,
      boxBetweenBoundsGeometry(
        southStairXRange[0],
        seamY - 0.06,
        stairHighY + 0,
        northStairXRange[1],
        seamY + 0.06,
        stairHighY + 0.1,
      ),
      gantryPanelSeamTint,
    );
    for (let cornerZ of [southStairXRange[0], northStairXRange[1]])
      addPart(
        greyPaintMaterial,
        boxBetweenBoundsGeometry(cornerZ - 0.05, seamY - 0.06, 5.9, cornerZ + 0.05, seamY + 0.06, stairHighY + 0.1),
        gantryPanelSeamTint,
      );
    if (landingIndex < landingYLevels.length - 1) {
      let nextSeamY = landingYLevels[landingIndex + 1] - 0.25;
      addPart(
        greyPaintMaterial,
        cylinderBetweenPointsGeometry(
          [southStairXRange[0], seamY, stairHighY + 0.05],
          [northStairXRange[1], nextSeamY, stairHighY + 0.05],
          0.03,
          5,
        ),
        gantryStructureTint,
      );
      addPart(
        greyPaintMaterial,
        cylinderBetweenPointsGeometry(
          [northStairXRange[1], seamY, stairHighY + 0.05],
          [southStairXRange[0], nextSeamY, stairHighY + 0.05],
          0.03,
          5,
        ),
        gantryStructureTint,
      );
    }
  }
  {
    let cageX = southStairXRange[0] - 0.05,
      cageZ = 7.35;
    for (let stringerOffset of [-0.22, 0.22])
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry(
          [cageX, 0.05, cageZ + stringerOffset],
          [cageX, 4.75, cageZ + stringerOffset],
          0.022,
          5,
        ),
      );
    for (let rungY = 0.3; rungY < 4.7; rungY += 0.3)
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry([cageX, rungY, cageZ - 0.22], [cageX, rungY, cageZ + 0.22], 0.012, 4),
      );
    let hoopPointsAt = (hoopY) => {
      let hoopPointList = [];
      for (let hoopStep = 0; hoopStep <= 8; hoopStep++) {
        let hoopAngle = (Math.PI * hoopStep) / 8;
        hoopPointList.push(
          backdropVector3(cageX - Math.sin(hoopAngle) * 0.7, hoopY, cageZ - Math.cos(hoopAngle) * 0.36),
        );
      }
      return hoopPointList;
    };
    for (let hoopY = 2.3; hoopY <= 4.75; hoopY += 0.6)
      addPart(galvanizedSteelMaterial, cylindersAlongPolylineGeometry(hoopPointsAt(hoopY), 0.012, 4));
    for (let strandStep = 1; strandStep < 8; strandStep += 1.5) {
      let strandAngle = (Math.PI * strandStep) / 8;
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry(
          [cageX - Math.sin(strandAngle) * 0.7, 2.3, cageZ - Math.cos(strandAngle) * 0.36],
          [cageX - Math.sin(strandAngle) * 0.7, 4.75, cageZ - Math.cos(strandAngle) * 0.36],
          0.01,
          4,
        ),
      );
    }
    colliders.push({ min: [cageX - 0.72, 0, cageZ - 0.4], max: [cageX + 0.05, 4.7, cageZ + 0.4], bulletOnly: false });
  }
  addPart(
    darkSteelMaterial,
    boxBetweenBoundsGeometry(
      13,
      21.02,
      -gantryWalkwayHalfWidth - 0.95,
      gantryMachineryX - 1.2,
      21.12,
      -gantryWalkwayHalfWidth - 0.85,
    ),
  );
  for (let stanchionX = 13.5; stanchionX < gantryMachineryX - 1.2; stanchionX += 3.3)
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        stanchionX - 0.03,
        21.1,
        -gantryWalkwayHalfWidth - 0.93,
        stanchionX + 0.03,
        21.86,
        -gantryWalkwayHalfWidth - 0.87,
      ),
    );
  {
    let cableBayWidth = (gantryMachineryX - 1.6 - 13.6) / 15;
    for (let cableIndex = 0; cableIndex < 15; cableIndex++) {
      let cableX = 13.6 + cableIndex * cableBayWidth,
        cableSag = 1.1 + 0.25 * Math.sin(cableIndex * 2.1);
      addPart(
        darkSteelMaterial,
        boxBetweenBoundsGeometry(
          cableX - 0.1,
          20.9,
          -gantryWalkwayHalfWidth - 0.98,
          cableX + 0.1,
          21.02,
          -gantryWalkwayHalfWidth - 0.82,
        ),
      );
      for (let cableSideOffset of [-0.05, 0.05]) {
        let cablePoints = [];
        for (let curveStep = 0; curveStep <= 7; curveStep++) {
          let curveFraction = curveStep / 7;
          cablePoints.push(
            backdropVector3(
              cableX + cableBayWidth * curveFraction,
              20.92 - cableSag * (1 - (2 * curveFraction - 1) ** 2),
              -gantryWalkwayHalfWidth - 0.9 + cableSideOffset,
            ),
          );
        }
        addPart(darkSteelMaterial, cylindersAlongPolylineGeometry(cablePoints, 0.03, 4));
      }
    }
  }
  function addLightFixture(fixtureX, fixtureY, fixtureZ, fixtureCount, runAxis = 'z') {
    let fixtureSpan = fixtureCount * 0.46;
    if (runAxis === 'z') {
      addPart(
        darkSteelMaterial,
        boxBetweenBoundsGeometry(
          fixtureX - 0.03,
          fixtureY,
          fixtureZ - fixtureSpan / 2,
          fixtureX + 0.03,
          fixtureY + 0.06,
          fixtureZ + fixtureSpan / 2,
        ),
      );
    } else {
      addPart(
        darkSteelMaterial,
        boxBetweenBoundsGeometry(
          fixtureX - fixtureSpan / 2,
          fixtureY,
          fixtureZ - 0.03,
          fixtureX + fixtureSpan / 2,
          fixtureY + 0.06,
          fixtureZ + 0.03,
        ),
      );
    }
    for (let fixtureIndex = 0; fixtureIndex < fixtureCount; fixtureIndex++) {
      let fixtureOffset = (fixtureIndex - (fixtureCount - 1) / 2) * 0.46,
        fixtureCenterX = runAxis === 'z' ? fixtureX : fixtureX + fixtureOffset,
        fixtureCenterZ = runAxis === 'z' ? fixtureZ + fixtureOffset : fixtureZ;
      addPart(
        darkSteelMaterial,
        boxBetweenBoundsGeometry(
          fixtureCenterX - 0.17,
          fixtureY - 0.2,
          fixtureCenterZ - 0.17,
          fixtureCenterX + 0.17,
          fixtureY,
          fixtureCenterZ + 0.17,
          0.02,
        ),
      );
      addPart(
        emissiveMaterial,
        boxBetweenBoundsGeometry(
          fixtureCenterX - 0.14,
          fixtureY - 0.215,
          fixtureCenterZ - 0.14,
          fixtureCenterX + 0.14,
          fixtureY - 0.2,
          fixtureCenterZ + 0.14,
        ),
      );
    }
  }
  for (let boomFixtureX of [33, 47.5, 59.5])
    for (let sideSign of [-1, 1])
      addLightFixture(boomFixtureX, 21.3, sideSign * (gantryWalkwayHalfWidth + 1.3), 3, 'x');
  for (let sideSign of [-1, 1]) {
    addLightFixture(23.5, 12.28, sideSign * (gantryLegZ - 0.2), 4, 'x');
    addLightFixture(15, 21.3, sideSign * (gantryWalkwayHalfWidth + 1.3), 2, 'x');
  }
  addLightFixture(gantryLegFarX + 0.1, 12.28, 0, 3, 'z');
  addLightFixture(gantryLegX - 0.1, 12.28, 0, 3, 'z');
  addLightFixture(apexX + 0.6, apexY - 0.55, 0, 3, 'z');
  addPart(
    yellowPaintMaterial,
    boxBetweenBoundsGeometry(gantryMachineryX - 2.3, 21.35, -1.25, gantryMachineryX + 2.3, 22.2, 1.25, 0.06),
    gantrySafetyYellowTint,
  );
  addPart(
    yellowPaintMaterial,
    boxBetweenBoundsGeometry(gantryMachineryX - 1.6, 20.7, -1.1, gantryMachineryX + 1.6, 21.35, 1.1, 0.05),
    gantrySafetyYellowTint,
  );
  for (let drumOffsetX of [-1.8, 1.8])
    for (let sideSign of [-1, 1]) {
      addPart(
        darkSteelMaterial,
        orientedCylinderGeometry(0.24, 0.24, 0.16, 'z', gantryMachineryX + drumOffsetX, 22.42, sideSign * 1.3, 12),
      );
      addPart(
        yellowPaintMaterial,
        boxBetweenBoundsGeometry(
          gantryMachineryX + drumOffsetX - 0.35,
          22.1,
          sideSign * 1.3 - 0.14,
          gantryMachineryX + drumOffsetX + 0.35,
          22.5,
          sideSign * 1.3 + 0.14,
          0.03,
        ),
        gantrySafetyYellowTint,
      );
    }
  addPart(darkSteelMaterial, orientedCylinderGeometry(0.42, 0.42, 1.5, 'z', gantryMachineryX - 0.9, 22.35, 0, 14));
  addPart(darkSteelMaterial, orientedCylinderGeometry(0.42, 0.42, 1.5, 'z', gantryMachineryX + 0.9, 22.35, 0, 14));
  let cabMinX = gantryMachineryX + 0.25,
    cabMaxX = gantryMachineryX + 2.65,
    cabMinZ = 2.35,
    cabMaxZ = 4.4,
    cabFloorY = 18.3,
    cabCeilingY = 20.7;
  for (let skidX of [cabMinX + 0.12, cabMaxX - 0.3]) {
    addPart(
      yellowPaintMaterial,
      boxBetweenBoundsGeometry(skidX - 0.12, 20.88, -1, skidX + 0.12, 21.16, cabMaxZ, 0.03),
      gantrySafetyYellowTint,
    );
    for (let skidZ of [cabMinZ + 0.1, cabMaxZ - 0.1])
      addPart(
        yellowPaintMaterial,
        boxBetweenBoundsGeometry(skidX - 0.06, cabCeilingY, skidZ - 0.06, skidX + 0.06, 20.9, skidZ + 0.06),
        gantrySafetyYellowTint,
      );
  }
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(cabMinX, cabFloorY, cabMinZ, cabMaxX, cabFloorY + 0.14, cabMaxZ, 0.03),
    gantryCabWallTint,
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      cabMinX - 0.08,
      cabCeilingY - 0.02,
      cabMinZ - 0.08,
      cabMaxX + 0.12,
      cabCeilingY + 0.12,
      cabMaxZ + 0.08,
      0.03,
    ),
    gantryCabWallTint,
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(cabMinX, cabFloorY + 0.14, cabMinZ, cabMinX + 0.08, cabCeilingY, cabMaxZ),
    gantryCabWallTint,
  );
  for (let wallZ of [cabMinZ, cabMaxZ - 0.06]) {
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(cabMinX, cabFloorY + 0.14, wallZ, cabMaxX - 0.5, cabFloorY + 0.95, wallZ + 0.06),
      gantryCabWallTint,
    );
    addPart(
      glassMaterial,
      boxBetweenBoundsGeometry(
        cabMinX + 0.08,
        cabFloorY + 0.95,
        wallZ + 0.02,
        cabMaxX - 0.06,
        cabCeilingY,
        wallZ + 0.04,
      ),
    );
    addPart(
      glassMaterial,
      boxBetweenBoundsGeometry(
        cabMaxX - 0.5,
        cabFloorY + 0.14,
        wallZ + 0.02,
        cabMaxX - 0.06,
        cabFloorY + 0.95,
        wallZ + 0.04,
      ),
    );
  }
  for (let frameX of [cabMaxX - 0.06])
    for (let frameZ of [cabMinZ, cabMaxZ - 0.06, (cabMinZ + cabMaxZ) / 2 - 0.03])
      addPart(
        whitePaintMaterial,
        boxBetweenBoundsGeometry(frameX, cabFloorY + 0.14, frameZ, frameX + 0.06, cabCeilingY, frameZ + 0.06),
        gantryCabWallTint,
      );
  addPart(
    glassMaterial,
    boxBetweenBoundsGeometry(
      cabMaxX - 0.04,
      cabFloorY + 0.14,
      cabMinZ + 0.06,
      cabMaxX - 0.02,
      cabCeilingY,
      cabMaxZ - 0.06,
    ),
  );
  addPart(
    glassMaterial,
    boxBetweenBoundsGeometry(
      cabMaxX - 0.9,
      cabFloorY + 0.02,
      cabMinZ + 0.3,
      cabMaxX - 0.1,
      cabFloorY + 0.04,
      cabMaxZ - 0.3,
    ),
  );
  addPart(
    darkSteelMaterial,
    boxBetweenBoundsGeometry(cabMinX + 0.9, cabFloorY + 0.14, 3.1, cabMinX + 1.45, cabFloorY + 0.6, 3.65, 0.04),
  );
  addPart(
    darkSteelMaterial,
    boxBetweenBoundsGeometry(cabMinX + 0.82, cabFloorY + 0.6, 3.1, cabMinX + 0.96, cabFloorY + 1.35, 3.65, 0.04),
  );
  for (let seatZ of [2.75, 4]) {
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        cabMinX + 1.2,
        cabFloorY + 0.14,
        seatZ - 0.16,
        cabMinX + 1.75,
        cabFloorY + 0.85,
        seatZ + 0.16,
        0.03,
      ),
    );
    beaconAdder.add(
      boxBetweenBoundsGeometry(
        cabMinX + 1.3,
        cabFloorY + 0.855,
        seatZ - 0.1,
        cabMinX + 1.6,
        cabFloorY + 0.865,
        seatZ + 0.1,
      ),
      [0.75, 0.5, 0.26],
      0,
    );
  }
  beaconAdder.add(
    boxBetweenBoundsGeometry(cabMinX + 0.5, cabCeilingY - 0.045, 3, cabMinX + 1.5, cabCeilingY - 0.03, 3.2),
    [0.75, 0.5, 0.26],
    0,
  );
  addLightFixture(cabMaxX + 0.15, cabFloorY + 0.1, 3.37, 2, 'z');
  addPart(
    galvanizedSteelMaterial,
    boxBetweenBoundsGeometry(cabMinX - 0.9, cabFloorY + 0.1, cabMinZ, cabMinX, cabFloorY + 0.14, cabMaxZ),
  );
  addHandrailsToBatch(
    geometryBatch,
    yellowPaintMaterial,
    [
      [cabMinX, cabFloorY + 0.14, cabMinZ + 0.03],
      [cabMinX - 0.87, cabFloorY + 0.14, cabMinZ + 0.03],
      [cabMinX - 0.87, cabFloorY + 0.14, cabMaxZ - 0.03],
      [cabMinX, cabFloorY + 0.14, cabMaxZ - 0.03],
    ],
    { post: 1, tint: gantrySafetyYellowTint },
  );
  let craneNameLabel = gameCore.mats.label('SALTLINE 04', { color: 'white', font: 'stencil', distress: 0.35 }),
    craneNameAspect = Math.max(1, craneNameLabel.aspect || 6);
  {
    let deckNameHeight = Math.min(1.15, 8.6 / craneNameAspect);
    for (let sideSign of [-1, 1])
      addPart(
        craneNameLabel.material,
        positionedPlaneGeometry(
          deckNameHeight * craneNameAspect,
          deckNameHeight,
          36.9,
          22,
          sideSign * (gantryWalkwayHalfWidth + 0.453),
          sideSign > 0 ? 0 : Math.PI,
        ),
      );
  }
  {
    let legNameHeight = Math.min(0.86, 9.4 / craneNameAspect);
    addPart(
      craneNameLabel.material,
      positionedPlaneGeometry(legNameHeight * craneNameAspect, legNameHeight, gantryLegX - 0.453, 13, 0, -Math.PI / 2),
    );
  }
  if (hasTargetBatch) return ((geometryBatch.remap = null), (geometryBatch.dz = 0), (geometryBatch.minSize = 0), null);
  let craneRoot = geometryBatch.build({ cast: true, recv: true });
  craneRoot.name = 'crane';
  let spreaderBatch = new GeometryBatch(),
    addSpreaderPart = (partMaterial, partGeometry, partTint) => spreaderBatch.add(partMaterial, partGeometry, partTint),
    hoistRopeLength = 8.3;
  for (let ropeTopX of [-0.9, 0.9])
    for (let ropeTopZ of [-0.8, 0.8])
      addSpreaderPart(
        darkSteelMaterial,
        cylinderBetweenPointsGeometry(
          [ropeTopX, 0, ropeTopZ],
          [ropeTopX * 0.8, -hoistRopeLength, ropeTopZ * 0.7],
          0.022,
          5,
        ),
      );
  addSpreaderPart(
    yellowPaintMaterial,
    boxBetweenBoundsGeometry(-0.95, -hoistRopeLength - 0.55, -0.75, 0.95, -hoistRopeLength, 0.75, 0.05),
    gantrySafetyYellowTint,
  );
  for (let sheaveZ of [-0.45, 0.45])
    addSpreaderPart(
      darkSteelMaterial,
      orientedCylinderGeometry(0.3, 0.3, 0.12, 'z', 0, -hoistRopeLength + 0.12, sheaveZ, 12),
    );
  let frameTopY = -hoistRopeLength - 0.55,
    containerTopY = frameTopY - 0.34;
  for (let sideRailX of [-0.6, 0.6])
    addSpreaderPart(
      yellowPaintMaterial,
      boxBetweenBoundsGeometry(sideRailX - 0.16, containerTopY, -6.02, sideRailX + 0.16, frameTopY, 6.02, 0.03),
      gantrySafetyYellowTint,
    );
  for (let endRailZ of [-5.92, 5.92])
    addSpreaderPart(
      yellowPaintMaterial,
      boxBetweenBoundsGeometry(-1.22, containerTopY, endRailZ - 0.14, 1.22, frameTopY, endRailZ + 0.14, 0.03),
      gantrySafetyYellowTint,
    );
  addSpreaderPart(
    yellowPaintMaterial,
    boxBetweenBoundsGeometry(-0.9, containerTopY - 0.02, -1.3, 0.9, frameTopY + 0.1, 1.3, 0.04),
    gantrySafetyYellowTint,
  );
  for (let cornerX of [-1.2, 1.2])
    for (let cornerZ of [-6, 6]) {
      addSpreaderPart(
        darkSteelMaterial,
        boxBetweenBoundsGeometry(
          cornerX - 0.1,
          containerTopY - 0.1,
          cornerZ - 0.1,
          cornerX + 0.1,
          containerTopY + 0.05,
          cornerZ + 0.1,
        ),
      );
      addSpreaderPart(
        yellowPaintMaterial,
        rectBeamBetweenPointsGeometry(
          [cornerX * 1.02, containerTopY, cornerZ * 1.01],
          [cornerX * 1.22, containerTopY - 0.55, cornerZ * 1.04],
          0.28,
          0.03,
        ),
        gantrySafetyYellowTint,
      );
    }
  let containerBottomY = containerTopY - 0.08,
    containerRibBottomY = containerBottomY - 2.59,
    containerRedTint = [0.9, 0.82, 0.8];
  addSpreaderPart(
    redPaintMaterial,
    boxBetweenBoundsGeometry(-1.2, containerRibBottomY, -6.08, 1.2, containerBottomY, 6.08, 0.03),
    containerRedTint,
  );
  for (let ribX of [-1.22, 1.22])
    for (let ribZ = -5.7; ribZ <= 5.71; ribZ += 0.57)
      addSpreaderPart(
        redPaintMaterial,
        boxBetweenBoundsGeometry(
          ribX - 0.02,
          containerRibBottomY + 0.16,
          ribZ - 0.1,
          ribX + 0.02,
          containerBottomY - 0.12,
          ribZ + 0.1,
        ),
        containerRedTint,
      );
  for (let endRibZ of [-6.095, 6.095])
    for (let endRibX of [-1.22, 1.22])
      addSpreaderPart(
        redPaintMaterial,
        boxBetweenBoundsGeometry(
          endRibX - 0.08,
          containerRibBottomY,
          endRibZ - 0.08,
          endRibX + 0.08,
          containerBottomY,
          endRibZ + 0.08,
        ),
        [0.7, 0.62, 0.6],
      );
  for (let barX of [-0.8, -0.3, 0.3, 0.8])
    addSpreaderPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [barX, containerRibBottomY + 0.08, 6.1],
        [barX, containerBottomY - 0.08, 6.1],
        0.02,
        5,
      ),
    );
  let spreaderGroup = spreaderBatch.build({ cast: true, recv: true });
  return (
    spreaderGroup.position.set(gantryMachineryX, 20.7, 0),
    (spreaderGroup.userData.noMerge = true),
    (spreaderGroup.name = 'crane-spreader'),
    craneRoot.add(spreaderGroup),
    { root: craneRoot, spreader: spreaderGroup, colliders: colliders, tris: geometryBatch.tris + spreaderBatch.tris }
  );
}
export function stampDistantGantryCrane(
  skylineBatch,
  craneMaterial,
  craneX,
  craneZ,
  { s: craneScale = 1, up: jibRaised = false, tint: craneTint = [0.3, 0.36, 0.44] } = {},
) {
  let craneGeometries = [],
    addCraneBox = (minX, minY, minZ, maxX, maxY, maxZ) =>
      craneGeometries.push(boxBetweenBoundsGeometry(minX, minY, minZ, maxX, maxY, maxZ));
  for (let legX of [-5, 5])
    for (let legZ of [-5.4, 5.4]) addCraneBox(legX - 0.6, 0, legZ - 0.6, legX + 0.6, 24, legZ + 0.6);
  for (let portalZ of [-5.4, 5.4]) {
    addCraneBox(-5, 12.5, portalZ - 0.45, 5, 13.5, portalZ + 0.45);
    addCraneBox(-5, 23, portalZ - 0.4, 5, 23.8, portalZ + 0.4);
    craneGeometries.push(rectBeamBetweenPointsGeometry([-5, 13.5, portalZ], [5, 23, portalZ], 0.4, 0.4));
  }
  for (let legX of [-5, 5]) {
    addCraneBox(legX - 0.45, 12.5, -5.4, legX + 0.45, 13.5, 5.4);
    addCraneBox(legX - 0.45, 22.8, -5.4, legX + 0.45, 23.8, 5.4);
    addCraneBox(legX - 0.45, 3.6, -5.4, legX + 0.45, 4.6, 5.4);
  }
  addCraneBox(-11.5, 21.2, -2.3, 6.3, 22.8, 2.3);
  addCraneBox(-10.9, 22.8, -2.9, -3.1, 26, 2.9);
  for (let sideSign of [-1, 1]) {
    craneGeometries.push(rectBeamBetweenPointsGeometry([5, 23.8, sideSign * 5.4], [4.1, 30, sideSign * 1.5], 0.6, 0.6));
    craneGeometries.push(
      rectBeamBetweenPointsGeometry([-5, 23.8, sideSign * 5.4], [4.1, 30, sideSign * 1.5], 0.5, 0.5),
    );
  }
  addCraneBox(3.6, 29.6, -2, 4.6, 30.4, 2);
  if (jibRaised) {
    craneGeometries.push(rectBeamBetweenPointsGeometry([6.6, 22, 0], [10.5, 52, 0], 4.6, 1.6));
    craneGeometries.push(rectBeamBetweenPointsGeometry([4.1, 30, 0], [9.4, 44, 0], 0.3, 0.3));
  } else {
    addCraneBox(6.6, 21.2, -2.3, 38.5, 22.8, 2.3);
    craneGeometries.push(rectBeamBetweenPointsGeometry([4.1, 30, 0], [20.5, 24.3, 0], 0.3, 0.3));
    craneGeometries.push(rectBeamBetweenPointsGeometry([4.1, 30, 0], [34.5, 24.3, 0], 0.3, 0.3));
    addCraneBox(15, 18.3, 2.4, 19.5, 22.2, 4.4);
  }
  for (let craneGeometry of craneGeometries) {
    craneGeometry.scale(craneScale, craneScale, craneScale);
    craneGeometry.translate(craneX, 0, craneZ);
    skylineBatch.add(craneMaterial, craneGeometry, craneTint);
  }
  return jibRaised
    ? [craneX + 10.5 * craneScale, 52.6 * craneScale, craneZ]
    : [craneX + 4.1 * craneScale, 31 * craneScale, craneZ];
}
var shipCenterlineX = 41,
  shipMaxHalfBeam = 8,
  shipBowZ = -9,
  shipHullLength = 63,
  shipHullKeelX = -4.4,
  shipDeckY = 13,
  shipWaterlineY = -1.6,
  smoothstepRange = (startValue, endValue, value) => {
    let progress = Math.min(1, Math.max(0, (value - startValue) / (endValue - startValue)));
    return progress * progress * (3 - 2 * progress);
  },
  shipSheerRise = (alongHull) =>
    1.7 * Math.pow(Math.max(0, 1 - alongHull / 20), 2) +
    0.5 * Math.pow(Math.max(0, (alongHull - (shipHullLength - 12)) / 12), 2),
  shipDeckHeightAt = (alongHull) => shipDeckY + shipSheerRise(alongHull),
  shipHullFlareAt = (alongHull) =>
    1.15 *
    (1 - smoothstepRange(14.5, 18, alongHull) + smoothstepRange(shipHullLength - 10.5, shipHullLength - 8, alongHull)),
  shipHullTopYAt = (alongHull) => shipDeckHeightAt(alongHull) + shipHullFlareAt(alongHull),
  shipBowTopHeight = shipHullTopYAt(0);
function hullSurfacePointAt(alongHull, heightY, sideSign) {
  let bowTuck = (shipBowTopHeight - heightY) * 0.22,
    bowTaper = Math.max(0, 1 - alongHull / 22),
    surfaceZ = shipBowZ - alongHull - bowTuck * bowTaper,
    depthFraction = Math.min(1, Math.max(0, (heightY - shipWaterlineY) / (shipDeckY - shipWaterlineY))),
    runLength = 17 - 8.5 * Math.pow(depthFraction, 1.3),
    runFraction = alongHull / runLength,
    fullness = runFraction >= 1 ? 1 : Math.pow(Math.sin((runFraction * Math.PI) / 2), 0.72),
    halfBeam = 0.2 + (shipMaxHalfBeam - 0.2) * fullness,
    sternTaper = (alongHull - (shipHullLength - 10)) / 10;
  return (
    sternTaper > 0 && (halfBeam *= 1 - 0.24 * sternTaper * sternTaper * (1 - 0.6 * depthFraction)),
    new THREE.Vector3(shipCenterlineX + sideSign * halfBeam, heightY, surfaceZ)
  );
}
function hullSurfaceNormalAt(alongHull, heightY, sideSign) {
  let foreAftTangent = hullSurfacePointAt(alongHull + 0.05, heightY, sideSign).sub(
      hullSurfacePointAt(Math.max(0, alongHull - 0.05), heightY, sideSign),
    ),
    verticalTangent = hullSurfacePointAt(alongHull, heightY + 0.05, sideSign).sub(
      hullSurfacePointAt(alongHull, heightY - 0.05, sideSign),
    ),
    surfaceNormal = foreAftTangent.cross(verticalTangent).normalize();
  return (surfaceNormal.x * sideSign + surfaceNormal.z * 0.25 < 0 && surfaceNormal.negate(), surfaceNormal);
}
function hullPlatingGeometry(
  minAlongHull,
  maxAlongHull,
  minHeightY,
  maxHeightY,
  sideSign,
  plateOffset = 0.012,
  heightSteps = 6,
  lengthSteps = 1,
) {
  let positions = [],
    textureCoords = [],
    normals = [],
    indices = [];
  for (let lengthStep = 0; lengthStep <= lengthSteps; lengthStep++)
    for (let heightStep = 0; heightStep <= heightSteps; heightStep++) {
      let sampleAlong = minAlongHull + ((maxAlongHull - minAlongHull) * heightStep) / heightSteps,
        sampleHeight = minHeightY + ((maxHeightY - minHeightY) * lengthStep) / lengthSteps,
        sampleNormal = hullSurfaceNormalAt(sampleAlong, sampleHeight, sideSign),
        samplePoint = hullSurfacePointAt(sampleAlong, sampleHeight, sideSign).addScaledVector(
          sampleNormal,
          plateOffset,
        );
      positions.push(samplePoint.x, samplePoint.y, samplePoint.z);
      normals.push(sampleNormal.x, sampleNormal.y, sampleNormal.z);
      textureCoords.push(
        sideSign < 0 ? 1 - heightStep / heightSteps : heightStep / heightSteps,
        lengthStep / lengthSteps,
      );
    }
  let rowStride = heightSteps + 1;
  for (let lengthStep = 0; lengthStep < lengthSteps; lengthStep++)
    for (let heightStep = 0; heightStep < heightSteps; heightStep++) {
      let bottomLeftIndex = lengthStep * rowStride + heightStep,
        bottomRightIndex = bottomLeftIndex + 1,
        topRightIndex = bottomLeftIndex + rowStride + 1,
        topLeftIndex = bottomLeftIndex + rowStride;
      if (sideSign > 0) {
        indices.push(bottomLeftIndex, bottomRightIndex, topRightIndex, bottomLeftIndex, topRightIndex, topLeftIndex);
      } else {
        indices.push(bottomLeftIndex, topRightIndex, bottomRightIndex, bottomLeftIndex, topLeftIndex, topRightIndex);
      }
    }
  let platingGeometry = new THREE.BufferGeometry();
  return (
    platingGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
    platingGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)),
    platingGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(textureCoords, 2)),
    platingGeometry.setIndex(indices),
    platingGeometry
  );
}
var VertexQuadMeshBuilder = class {
    constructor() {
      this.p = [];
      this.n = [];
      this.u = [];
      this.c = [];
    }
    v(position, normal, textureU, textureV, color) {
      this.p.push(position.x, position.y, position.z);
      this.n.push(normal.x, normal.y, normal.z);
      this.u.push(textureU, textureV);
      this.c.push(color[0], color[1], color[2]);
    }
    quad(corners, cornerNormals, cornerUvs, cornerColors) {
      let edgeAlongZ = corners[1].clone().sub(corners[0]),
        edgeAlongX = corners[3].clone().sub(corners[0]),
        triangleOrder =
          edgeAlongZ.cross(edgeAlongX).dot(cornerNormals[0]) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (let cornerIndex of triangleOrder)
        this.v(
          corners[cornerIndex],
          cornerNormals[cornerIndex],
          cornerUvs[cornerIndex][0],
          cornerUvs[cornerIndex][1],
          cornerColors[cornerIndex],
        );
    }
    geo() {
      let quadGeometry = new THREE.BufferGeometry();
      return (
        quadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)),
        quadGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)),
        quadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)),
        quadGeometry.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)),
        quadGeometry
      );
    }
  },
  hashPair = (hashA, hashB) => {
    let mixedHash = Math.imul(hashA + 31, 374761393) ^ Math.imul(hashB + 17, 668265263);
    return (
      (mixedHash = Math.imul(mixedHash ^ (mixedHash >>> 13), 1274126177)),
      ((mixedHash ^ (mixedHash >>> 16)) >>> 0) / 4294967295
    );
  };
export function buildMooredCargoShip(gameCore, lampBatch) {
  let geometryBatch = new GeometryBatch(),
    hullPaintMaterial = getWeatheredMaterial(gameCore, 'hull_paint'),
    hullRedMaterial = getWeatheredMaterial(gameCore, 'hull_red'),
    whitePaintMaterial = getWeatheredMaterial(gameCore, 'paint_white'),
    darkSteelMaterial = gameCore.mats.get('steel_dark'),
    galvanizedSteelMaterial = gameCore.mats.get('steel_galv'),
    ropeMaterial = gameCore.mats.get('rope'),
    rubberMaterial = gameCore.mats.get('rubber'),
    navigationLightColor = [2.6, 1.75, 0.95],
    addNavigationLight = (lightGeometry) => lampBatch.add(lightGeometry, navigationLightColor, 0),
    addPart = (partMaterial, partGeometry, partTint) => geometryBatch.add(partMaterial, partGeometry, partTint),
    hullSectionStations = [0, 0.35, 0.9, 1.8, 3, 4.5, 6, 8, 10, 12, 14.5, 17, 20];
  for (let stationX = 23; stationX < shipHullLength - 0.5; stationX += 3) hullSectionStations.push(stationX);
  hullSectionStations.push(shipHullLength);
  let sectionLevelFractions = [0, 0.17, 0.34, 0.5, 0.66, 0.83, 1],
    sectionLevelsAt = (stationX) => {
      let deckY = shipDeckHeightAt(stationX),
        levelHeights = [shipHullKeelX, -2.3, -0.4, 1];
      for (let levelIndex = 1; levelIndex < sectionLevelFractions.length; levelIndex++)
        levelHeights.push(1 + (deckY - 1) * sectionLevelFractions[levelIndex]);
      return (levelHeights.push(shipHullTopYAt(stationX)), levelHeights);
    },
    hullBandCount = 10,
    topsideBandCount = 3,
    topsideMeshBuilder = new VertexQuadMeshBuilder(),
    hullMeshBuilder = new VertexQuadMeshBuilder(),
    hullVertexTint = (position, bandIndex, isTopside, tintIntensity) => {
      let baseTint = computeVertexWeatheringTint(position.x * 0.6, position.y, position.z * 0.6, undefined, 0.8),
        vertexTint = [baseTint[0] * tintIntensity, baseTint[1] * tintIntensity, baseTint[2] * tintIntensity];
      return (
        bandIndex < topsideBandCount
          ? position.y < -0.2
            ? ((vertexTint[0] *= 0.55), (vertexTint[1] *= 0.72), (vertexTint[2] *= 0.55))
            : isTopside && ((vertexTint[0] *= 1.12), (vertexTint[1] *= 1), (vertexTint[2] *= 0.92))
          : position.y < 1.1 && ((vertexTint[0] *= 1.7), (vertexTint[1] *= 1.62), (vertexTint[2] *= 1.45)),
        vertexTint
      );
    };
  for (let sideSign of [-1, 1])
    for (let sectionIndex = 0; sectionIndex < hullSectionStations.length - 1; sectionIndex++) {
      let stationX = hullSectionStations[sectionIndex],
        nextStationX = hullSectionStations[sectionIndex + 1],
        sectionLevels = sectionLevelsAt(stationX),
        nextSectionLevels = sectionLevelsAt(nextStationX);
      for (let bandIndex = 0; bandIndex < hullBandCount; bandIndex++) {
        if (bandIndex === hullBandCount - 1 && shipHullFlareAt(stationX) < 0.02 && shipHullFlareAt(nextStationX) < 0.02)
          continue;
        let panelTintIntensity =
            (bandIndex < topsideBandCount ? 0.8 : 0.58) +
            0.36 * hashPair(sectionIndex * 7 + (sideSign > 0 ? 100 : 0), bandIndex),
          panelCorners = [
            hullSurfacePointAt(stationX, sectionLevels[bandIndex], sideSign),
            hullSurfacePointAt(nextStationX, nextSectionLevels[bandIndex], sideSign),
            hullSurfacePointAt(nextStationX, nextSectionLevels[bandIndex + 1], sideSign),
            hullSurfacePointAt(stationX, sectionLevels[bandIndex + 1], sideSign),
          ],
          panelNormals = [
            hullSurfaceNormalAt(stationX, sectionLevels[bandIndex], sideSign),
            hullSurfaceNormalAt(nextStationX, nextSectionLevels[bandIndex], sideSign),
            hullSurfaceNormalAt(nextStationX, nextSectionLevels[bandIndex + 1], sideSign),
            hullSurfaceNormalAt(stationX, sectionLevels[bandIndex + 1], sideSign),
          ],
          panelUvs = [
            [stationX, sectionLevels[bandIndex]],
            [nextStationX, nextSectionLevels[bandIndex]],
            [nextStationX, nextSectionLevels[bandIndex + 1]],
            [stationX, sectionLevels[bandIndex + 1]],
          ],
          panelVertexTints = [
            hullVertexTint(panelCorners[0], bandIndex, false, panelTintIntensity),
            hullVertexTint(panelCorners[1], bandIndex, false, panelTintIntensity),
            hullVertexTint(panelCorners[2], bandIndex, true, panelTintIntensity),
            hullVertexTint(panelCorners[3], bandIndex, true, panelTintIntensity),
          ];
        if (stationX > 1.5 && bandIndex >= 2 && bandIndex < hullBandCount - 1) {
          let panelCenter = panelCorners[0]
            .clone()
            .add(panelCorners[1])
            .add(panelCorners[2])
            .add(panelCorners[3])
            .multiplyScalar(0.25);
          for (let cornerIndex = 0; cornerIndex < 4; cornerIndex++)
            panelNormals[cornerIndex]
              .addScaledVector(panelCenter.clone().sub(panelCorners[cornerIndex]).normalize(), 0.075)
              .normalize();
        }
        (bandIndex < topsideBandCount ? topsideMeshBuilder : hullMeshBuilder).quad(
          panelCorners,
          panelNormals,
          panelUvs,
          panelVertexTints,
        );
      }
    }
  {
    let bowLevels = sectionLevelsAt(0),
      sternLevels = sectionLevelsAt(shipHullLength),
      bowNormal = backdropVector3(0, 0.2, 1).normalize(),
      sternNormal = backdropVector3(0, 0, -1),
      deckNormal = backdropVector3(0, 1, 0);
    for (let bandIndex = 0; bandIndex < hullBandCount; bandIndex++) {
      let capTint = bandIndex < topsideBandCount ? [0.8, 0.8, 0.8] : [0.9, 0.9, 0.9];
      (bandIndex < topsideBandCount ? topsideMeshBuilder : hullMeshBuilder).quad(
        [
          hullSurfacePointAt(0, bowLevels[bandIndex], -1),
          hullSurfacePointAt(0, bowLevels[bandIndex], 1),
          hullSurfacePointAt(0, bowLevels[bandIndex + 1], 1),
          hullSurfacePointAt(0, bowLevels[bandIndex + 1], -1),
        ],
        [bowNormal, bowNormal, bowNormal, bowNormal],
        [
          [0, bowLevels[bandIndex]],
          [0.4, bowLevels[bandIndex]],
          [0.4, bowLevels[bandIndex + 1]],
          [0, bowLevels[bandIndex + 1]],
        ],
        [capTint, capTint, capTint, capTint],
      );
      (bandIndex < topsideBandCount ? topsideMeshBuilder : hullMeshBuilder).quad(
        [
          hullSurfacePointAt(shipHullLength, sternLevels[bandIndex], -1),
          hullSurfacePointAt(shipHullLength, sternLevels[bandIndex], 1),
          hullSurfacePointAt(shipHullLength, sternLevels[bandIndex + 1], 1),
          hullSurfacePointAt(shipHullLength, sternLevels[bandIndex + 1], -1),
        ],
        [sternNormal, sternNormal, sternNormal, sternNormal],
        [
          [0, sternLevels[bandIndex]],
          [14, sternLevels[bandIndex]],
          [14, sternLevels[bandIndex + 1]],
          [0, sternLevels[bandIndex + 1]],
        ],
        [capTint, capTint, capTint, capTint],
      );
    }
    for (let sectionIndex = 0; sectionIndex < hullSectionStations.length - 1; sectionIndex++) {
      let deckPortCorner = hullSurfacePointAt(
          hullSectionStations[sectionIndex],
          shipDeckHeightAt(hullSectionStations[sectionIndex]),
          -1,
        ),
        deckStarboardCorner = hullSurfacePointAt(
          hullSectionStations[sectionIndex],
          shipDeckHeightAt(hullSectionStations[sectionIndex]),
          1,
        ),
        nextDeckStarboardCorner = hullSurfacePointAt(
          hullSectionStations[sectionIndex + 1],
          shipDeckHeightAt(hullSectionStations[sectionIndex + 1]),
          1,
        ),
        nextDeckPortCorner = hullSurfacePointAt(
          hullSectionStations[sectionIndex + 1],
          shipDeckHeightAt(hullSectionStations[sectionIndex + 1]),
          -1,
        ),
        deckEdgeTint = [0.75, 0.72, 0.7];
      topsideMeshBuilder.quad(
        [deckPortCorner, deckStarboardCorner, nextDeckStarboardCorner, nextDeckPortCorner],
        [deckNormal, deckNormal, deckNormal, deckNormal],
        [
          [deckPortCorner.x, deckPortCorner.z],
          [deckStarboardCorner.x, deckStarboardCorner.z],
          [nextDeckStarboardCorner.x, nextDeckStarboardCorner.z],
          [nextDeckPortCorner.x, nextDeckPortCorner.z],
        ],
        [deckEdgeTint, deckEdgeTint, deckEdgeTint, deckEdgeTint],
      );
    }
  }
  addPart(hullRedMaterial, topsideMeshBuilder.geo());
  addPart(hullPaintMaterial, hullMeshBuilder.geo());
  {
    let platingPointOn = (alongHull, heightY) =>
        hullSurfacePointAt(alongHull, heightY, -1).addScaledVector(hullSurfaceNormalAt(alongHull, heightY, -1), 0.012),
      rubbingStrakeTint = [1.05, 0.92, 0.8];
    for (let sectionIndex = 2; sectionIndex < hullSectionStations.length - 1; sectionIndex++) {
      let sectionLevels = sectionLevelsAt(hullSectionStations[sectionIndex]),
        nextSectionLevels = sectionLevelsAt(hullSectionStations[sectionIndex + 1]);
      for (let strakeIndex = 4; strakeIndex <= 9; strakeIndex++)
        addPart(
          hullPaintMaterial,
          rectBeamBetweenPointsGeometry(
            platingPointOn(hullSectionStations[sectionIndex], sectionLevels[strakeIndex]),
            platingPointOn(hullSectionStations[sectionIndex + 1], nextSectionLevels[strakeIndex]),
            0.03,
            0.045,
          ),
          rubbingStrakeTint,
        );
      for (let straitIndex = 3; straitIndex < 9; straitIndex++) {
        if ((sectionIndex + straitIndex) % 2 === 0) {
          addPart(
            hullPaintMaterial,
            rectBeamBetweenPointsGeometry(
              platingPointOn(hullSectionStations[sectionIndex], sectionLevels[straitIndex]),
              platingPointOn(hullSectionStations[sectionIndex], sectionLevels[straitIndex + 1]),
              0.035,
              0.03,
            ),
            rubbingStrakeTint,
          );
        }
      }
    }
  }
  for (let sideSign of [-1, 1]) {
    for (let sectionIndex = 3; sectionIndex < hullSectionStations.length - 1; sectionIndex++) {
      let offsetSurfacePoint = (alongHull, heightY) =>
        hullSurfacePointAt(alongHull, heightY, sideSign).addScaledVector(
          hullSurfaceNormalAt(alongHull, heightY, sideSign),
          0.07,
        );
      addPart(
        hullPaintMaterial,
        rectBeamBetweenPointsGeometry(
          offsetSurfacePoint(hullSectionStations[sectionIndex], 9.6),
          offsetSurfacePoint(hullSectionStations[sectionIndex + 1], 9.6),
          0.16,
          0.3,
        ),
        [0.55, 0.55, 0.55],
      );
      if (
        shipHullFlareAt(hullSectionStations[sectionIndex]) > 0.6 &&
        shipHullFlareAt(hullSectionStations[sectionIndex + 1]) > 0.6
      ) {
        addPart(
          darkSteelMaterial,
          cylinderBetweenPointsGeometry(
            hullSurfacePointAt(
              hullSectionStations[sectionIndex],
              shipHullTopYAt(hullSectionStations[sectionIndex]),
              sideSign,
            ),
            hullSurfacePointAt(
              hullSectionStations[sectionIndex + 1],
              shipHullTopYAt(hullSectionStations[sectionIndex + 1]),
              sideSign,
            ),
            0.07,
            6,
          ),
        );
      }
    }
    for (let sectionIndex = 0; sectionIndex < 3; sectionIndex++)
      addPart(
        darkSteelMaterial,
        cylinderBetweenPointsGeometry(
          hullSurfacePointAt(
            hullSectionStations[sectionIndex],
            shipHullTopYAt(hullSectionStations[sectionIndex]),
            sideSign,
          ),
          hullSurfacePointAt(
            hullSectionStations[sectionIndex + 1],
            shipHullTopYAt(hullSectionStations[sectionIndex + 1]),
            sideSign,
          ),
          0.07,
          6,
        ),
      );
    let handrailPoints = [];
    for (let stationX = 18; stationX <= shipHullLength - 10.4; stationX += 3)
      handrailPoints.push(
        hullSurfacePointAt(stationX, shipDeckHeightAt(stationX), sideSign).add(backdropVector3(-sideSign * 0.12, 0, 0)),
      );
    addHandrailsToBatch(geometryBatch, darkSteelMaterial, handrailPoints, { h: 1.05, post: 1.5, r: 0.028 });
    let hawsePipeAlong = 4.6,
      hawsePipeY = shipDeckHeightAt(hawsePipeAlong) - 2.3,
      hawsePipePoint = hullSurfacePointAt(hawsePipeAlong, hawsePipeY, sideSign),
      hawsePipeNormal = hullSurfaceNormalAt(hawsePipeAlong, hawsePipeY, sideSign);
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        hawsePipePoint.clone().addScaledVector(hawsePipeNormal, -0.3),
        hawsePipePoint.clone().addScaledVector(hawsePipeNormal, 0.22),
        0.5,
        12,
        true,
      ),
    );
    let surfacePointAt = (alongHull, heightY, normalOffset) =>
      hullSurfacePointAt(alongHull, heightY, sideSign).addScaledVector(
        hullSurfaceNormalAt(alongHull, heightY, sideSign),
        normalOffset,
      );
    addPart(
      darkSteelMaterial,
      rectBeamBetweenPointsGeometry(
        surfacePointAt(hawsePipeAlong, hawsePipeY - 0.1, 0.34),
        surfacePointAt(hawsePipeAlong, hawsePipeY - 2.3, 0.3),
        0.22,
        0.22,
        0.03,
      ),
    );
    addPart(
      darkSteelMaterial,
      rectBeamBetweenPointsGeometry(
        surfacePointAt(hawsePipeAlong - 0.95, hawsePipeY - 2.45, 0.34),
        surfacePointAt(hawsePipeAlong + 0.95, hawsePipeY - 2.45, 0.34),
        0.42,
        0.42,
        0.05,
      ),
    );
    for (let cradleOffset of [-0.8, 0.8])
      addPart(
        darkSteelMaterial,
        rectBeamBetweenPointsGeometry(
          surfacePointAt(hawsePipeAlong + cradleOffset, hawsePipeY - 2.4, 0.3),
          surfacePointAt(hawsePipeAlong + cradleOffset * 1.1, hawsePipeY - 1.1, 0.34),
          0.5,
          0.12,
          0.02,
        ),
      );
  }
  let shipNameLabel = gameCore.mats.label('KITTIWAKE', { color: 'white', font: 'sans', distress: 0.3 });
  {
    let nameWidth = Math.min(12, 1.7 * Math.max(2, shipNameLabel.aspect || 6));
    addPart(shipNameLabel.material, hullPlatingGeometry(7.6, 7.6 + nameWidth, 10.25, 10.25 + 1.7, -1, 0.014, 10, 1));
    addPart(shipNameLabel.material, hullPlatingGeometry(7.6, 7.6 + nameWidth, 10.25, 10.25 + 1.7, 1, 0.014, 10, 1));
  }
  let rustDecal = gameCore.mats.decal('rust_run');
  addPart(
    rustDecal.material,
    hullPlatingGeometry(
      4.6 - 0.8,
      4.6 + 0.8,
      shipDeckHeightAt(4.6) - 9.5,
      shipDeckHeightAt(4.6) - 2.6,
      -1,
      0.012,
      2,
      3,
    ),
  );
  for (let scupperX = 21.5; scupperX < shipHullLength - 11; scupperX += 5.5) {
    let scupperPoint = hullSurfacePointAt(scupperX, shipDeckY - 0.45, -1);
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        scupperPoint.x - 0.04,
        scupperPoint.y - 0.09,
        scupperPoint.z - 0.3,
        scupperPoint.x + 0.01,
        scupperPoint.y + 0.09,
        scupperPoint.z + 0.3,
      ),
    );
    let rustStreakLength = 2.6 + 3.2 * hashPair(Math.round(scupperX * 10), 5);
    addPart(
      rustDecal.material,
      hullPlatingGeometry(
        scupperX - 0.45,
        scupperX + 0.45,
        shipDeckY - 0.5 - rustStreakLength,
        shipDeckY - 0.5,
        -1,
        0.012,
        1,
        1,
      ),
    );
  }
  for (let draftMarkX of [6.4, shipHullLength - 7])
    for (let draftMarkIndex = 0; draftMarkIndex < 9; draftMarkIndex++) {
      let draftMarkY = 1.6 + draftMarkIndex * 0.62;
      addPart(
        whitePaintMaterial,
        hullPlatingGeometry(
          draftMarkX,
          draftMarkX + (draftMarkIndex % 2 ? 0.28 : 0.5),
          draftMarkY,
          draftMarkY + 0.13,
          -1,
          0.01,
          1,
          1,
        ),
        [1.1, 1.1, 1.05],
      );
    }
  addPart(whitePaintMaterial, hullPlatingGeometry(33, 33.9, 3.2, 3.3, -1, 0.01, 1, 1), [1.1, 1.1, 1.05]);
  addPart(whitePaintMaterial, hullPlatingGeometry(33.4, 33.5, 2.4, 4.1, -1, 0.01, 1, 1), [1.1, 1.1, 1.05]);
  let forecastleDeckY = shipDeckHeightAt(7);
  for (let sideSign of [-1, 1]) {
    addPart(
      darkSteelMaterial,
      orientedCylinderGeometry(
        0.55,
        0.55,
        0.9,
        'x',
        shipCenterlineX + sideSign * 1.5,
        forecastleDeckY + 0.75,
        shipBowZ - 6.2,
        12,
      ),
    );
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX + sideSign * 0.5,
        forecastleDeckY,
        shipBowZ - 6.9,
        shipCenterlineX + sideSign * 2.6,
        forecastleDeckY + 0.5,
        shipBowZ - 5.5,
        0.04,
      ),
    );
    for (let ventStagger of [0, 0.7])
      addPart(
        darkSteelMaterial,
        orientedCylinderGeometry(
          0.16,
          0.16,
          0.7,
          'y',
          shipCenterlineX + sideSign * 4.2,
          forecastleDeckY + 0.35,
          shipBowZ - 8.5 - ventStagger,
          8,
        ),
      );
  }
  let mastZ = shipBowZ - 10.5,
    mastTopY = forecastleDeckY + 15;
  addPart(
    whitePaintMaterial,
    orientedCylinderGeometry(0.26, 0.42, 15, 'y', shipCenterlineX, forecastleDeckY + 7.5, mastZ, 10),
    [0.85, 0.8, 0.7],
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      shipCenterlineX - 2.6,
      forecastleDeckY + 10,
      mastZ - 0.12,
      shipCenterlineX + 2.6,
      forecastleDeckY + 10.24,
      mastZ + 0.12,
    ),
    [0.85, 0.8, 0.7],
  );
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(
      [shipCenterlineX, mastTopY, mastZ],
      [shipCenterlineX, mastTopY + 2.4, mastZ],
      0.03,
      5,
    ),
  );
  for (let sideSign of [-1, 1]) {
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [shipCenterlineX + sideSign * 2.5, forecastleDeckY + 10.2, mastZ],
        [shipCenterlineX + sideSign * 5.6, forecastleDeckY + 0.6, mastZ - 1.2],
        0.022,
        4,
      ),
    );
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [shipCenterlineX + sideSign * 2.5, forecastleDeckY + 10.2, mastZ],
        [shipCenterlineX, mastTopY, mastZ],
        0.02,
        4,
      ),
    );
  }
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(
      [shipCenterlineX, mastTopY, mastZ],
      [shipCenterlineX, shipHullTopYAt(0) + 0.3, shipBowZ - 0.4],
      0.022,
      4,
    ),
  );
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(
      [shipCenterlineX, shipHullTopYAt(0), shipBowZ - 0.3],
      [shipCenterlineX, shipHullTopYAt(0) + 2.6, shipBowZ - 0.15],
      0.03,
      5,
    ),
  );
  let funnelBase = backdropVector3(shipCenterlineX, forecastleDeckY + 2.2, mastZ - 0.5),
    funnelTop = backdropVector3(shipCenterlineX + 1.2, forecastleDeckY + 9.5, mastZ - 11.5);
  addPart(whitePaintMaterial, cylinderBetweenPointsGeometry(funnelBase, funnelTop, 0.2, 8, true), [0.85, 0.8, 0.7]);
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(funnelTop, [shipCenterlineX, mastTopY - 0.4, mastZ], 0.022, 4),
  );
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(funnelTop, [funnelTop.x, shipDeckY + 4, funnelTop.z], 0.018, 4),
  );
  addPart(
    darkSteelMaterial,
    boxBetweenBoundsGeometry(
      funnelTop.x - 0.18,
      shipDeckY + 3.4,
      funnelTop.z - 0.18,
      funnelTop.x + 0.18,
      shipDeckY + 4,
      funnelTop.z + 0.18,
      0.04,
    ),
  );
  lampBatch.add(makeBeaconGeometry(shipCenterlineX, mastTopY - 0.6, mastZ + 0.5, 0.14), [5, 4.6, 3.8], 0);
  let containerPaintPalette = [
    [0.62, 0.17, 0.13],
    [0.17, 0.29, 0.5],
    [0.2, 0.42, 0.3],
    [0.78, 0.36, 0.12],
    [0.8, 0.62, 0.16],
    [0.82, 0.83, 0.8],
    [0.4, 0.43, 0.47],
    [0.16, 0.42, 0.45],
  ];
  [
    [-45.6, 12.19],
    [-32.7, 12.19],
    [-22.8, 6.06],
  ].forEach(([containerCenterZ, containerWidth], containerIndex) => {
    addPart(
      hullRedMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX - 7.7,
        shipDeckY,
        containerCenterZ - containerWidth / 2 - 0.2,
        shipCenterlineX + 7.7,
        shipDeckY + 0.42,
        containerCenterZ + containerWidth / 2 + 0.2,
        0.04,
      ),
      [0.6, 0.6, 0.62],
    );
    for (let bayIndex = 0; bayIndex < 6; bayIndex++) {
      let bayCenterX = shipCenterlineX + (bayIndex - 2.5) * 2.52,
        tierCount = containerIndex === 2 ? 2 : 2 + (hashPair(bayIndex * 3 + containerIndex, 9) > 0.4 ? 1 : 0);
      for (let tierIndex = 0; tierIndex < tierCount; tierIndex++) {
        let tierBottomY = shipDeckY + 0.44 + tierIndex * 2.61,
          containerTint =
            containerPaintPalette[
              Math.floor(
                hashPair(bayIndex * 5 + tierIndex * 13 + containerIndex * 29, 2) * containerPaintPalette.length,
              )
            ];
        if (
          (addPart(
            whitePaintMaterial,
            boxBetweenBoundsGeometry(
              bayCenterX - 1.22,
              tierBottomY,
              containerCenterZ - containerWidth / 2,
              bayCenterX + 1.22,
              tierBottomY + 2.59,
              containerCenterZ + containerWidth / 2,
              0.035,
            ),
            containerTint,
          ),
          bayIndex === 0)
        )
          for (
            let ribZ = containerCenterZ - containerWidth / 2 + 0.5;
            ribZ < containerCenterZ + containerWidth / 2 - 0.3;
            ribZ += 0.58
          )
            addPart(
              whitePaintMaterial,
              boxBetweenBoundsGeometry(
                bayCenterX - 1.24,
                tierBottomY + 0.15,
                ribZ - 0.1,
                bayCenterX - 1.21,
                tierBottomY + 2.45,
                ribZ + 0.1,
              ),
              containerTint,
            );
      }
    }
    for (let sideEdgeZ of [
      containerCenterZ - containerWidth / 2 - 0.45,
      containerCenterZ + containerWidth / 2 + 0.45,
    ]) {
      for (let stanchionIndex = 0; stanchionIndex <= 6; stanchionIndex++)
        addPart(
          darkSteelMaterial,
          boxBetweenBoundsGeometry(
            shipCenterlineX + (stanchionIndex - 3) * 2.52 - 0.05,
            shipDeckY,
            sideEdgeZ - 0.05,
            shipCenterlineX + (stanchionIndex - 3) * 2.52 + 0.05,
            shipDeckY + 5.6,
            sideEdgeZ + 0.05,
          ),
        );
      for (let railY of [shipDeckY + 2.9, shipDeckY + 5.6])
        addPart(
          darkSteelMaterial,
          boxBetweenBoundsGeometry(
            shipCenterlineX - 7.6,
            railY - 0.05,
            sideEdgeZ - 0.12,
            shipCenterlineX + 7.6,
            railY + 0.05,
            sideEdgeZ + 0.12,
          ),
        );
    }
  });
  let superstructureWhiteTint = [0.92, 0.93, 0.92],
    superstructureTopZ = -53,
    superstructureAftZ = -66.5;
  [
    [7.2, 13, 15.9, 0],
    [6.7, 15.9, 18.7, 0.5],
    [6.3, 18.7, 21.5, 1],
    [6.5, 21.5, 24.4, 1.5],
  ].forEach(([tierHalfWidth, tierBottomY, tierTopY, tierSetback], tierIndex) => {
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX - tierHalfWidth,
        tierBottomY,
        superstructureAftZ + tierSetback * 0.4,
        shipCenterlineX + tierHalfWidth,
        tierTopY,
        superstructureTopZ - tierSetback,
        0.08,
      ),
      superstructureWhiteTint,
    );
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX - tierHalfWidth - 0.7,
        tierTopY - 0.06,
        superstructureAftZ + tierSetback * 0.4 - 0.3,
        shipCenterlineX + tierHalfWidth + 0.7,
        tierTopY + 0.06,
        superstructureTopZ - tierSetback + 1,
      ),
      [0.7, 0.72, 0.72],
    );
    let handrailY = tierTopY + 0.06,
      handrailMinX = shipCenterlineX - tierHalfWidth - 0.67,
      handrailMaxX = shipCenterlineX + tierHalfWidth + 0.67,
      handrailMaxZ = superstructureTopZ - tierSetback + 0.97,
      handrailMinZ = superstructureAftZ + tierSetback * 0.4 - 0.27;
    if (
      (addHandrailsToBatch(
        geometryBatch,
        galvanizedSteelMaterial,
        [
          [handrailMinX, handrailY, handrailMinZ],
          [handrailMinX, handrailY, handrailMaxZ],
          [handrailMaxX, handrailY, handrailMaxZ],
          [handrailMaxX, handrailY, handrailMinZ],
        ],
        { h: 1.05, post: 1.6, r: 0.026 },
      ),
      tierIndex < 3)
    )
      for (
        let sideLightZ = superstructureTopZ - tierSetback - 1.2, sideLightIndex = 0;
        sideLightZ > superstructureAftZ + 1.5;
        sideLightZ -= 1.45, sideLightIndex++
      ) {
        let sideLightLit = hashPair(sideLightIndex * 3 + tierIndex * 11, 4) > 0.8;
        for (let sideSign of [-1, 1]) {
          let sideLightGeometry = boxBetweenBoundsGeometry(
            shipCenterlineX + sideSign * (tierHalfWidth + 0.012) - 0.012,
            tierBottomY + 1.25,
            sideLightZ - 0.33,
            shipCenterlineX + sideSign * (tierHalfWidth + 0.012) + 0.012,
            tierBottomY + 1.85,
            sideLightZ + 0.33,
          );
          if (sideLightLit && sideSign < 0) {
            addNavigationLight(sideLightGeometry);
          } else {
            addPart(darkSteelMaterial, sideLightGeometry);
          }
        }
      }
    if (tierIndex < 3)
      for (
        let frontLightX = shipCenterlineX - tierHalfWidth + 1, frontLightIndex = 0;
        frontLightX < shipCenterlineX + tierHalfWidth - 0.6;
        frontLightX += 1.5, frontLightIndex++
      ) {
        let frontLightGeometry = boxBetweenBoundsGeometry(
          frontLightX - 0.33,
          tierBottomY + 1.25,
          superstructureTopZ - tierSetback - 0.01,
          frontLightX + 0.33,
          tierBottomY + 1.85,
          superstructureTopZ - tierSetback + 0.014,
        );
        if (hashPair(frontLightIndex + tierIndex * 7, 8) > 0.84) {
          addNavigationLight(frontLightGeometry);
        } else {
          addPart(darkSteelMaterial, frontLightGeometry);
        }
      }
  });
  let bridgeTopY = 21.5,
    bridgeFrontZ = superstructureTopZ - 1.5,
    bridgeHalfWidth = 6.5;
  addPart(
    darkSteelMaterial,
    boxBetweenBoundsGeometry(
      shipCenterlineX - bridgeHalfWidth + 0.2,
      bridgeTopY + 1.3,
      bridgeFrontZ - 0.01,
      shipCenterlineX + bridgeHalfWidth - 0.2,
      bridgeTopY + 2.25,
      bridgeFrontZ + 0.02,
    ),
  );
  for (
    let bridgeLightX = shipCenterlineX - bridgeHalfWidth + 0.75, bridgeLightIndex = 0;
    bridgeLightX < shipCenterlineX + bridgeHalfWidth - 0.4;
    bridgeLightX += 1.05, bridgeLightIndex++
  ) {
    if (hashPair(bridgeLightIndex, 21) > 0.62) {
      addNavigationLight(
        boxBetweenBoundsGeometry(
          bridgeLightX - 0.44,
          bridgeTopY + 1.36,
          bridgeFrontZ + 0.02,
          bridgeLightX + 0.44,
          bridgeTopY + 2.19,
          bridgeFrontZ + 0.03,
        ),
      );
    }
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        bridgeLightX + 0.48,
        bridgeTopY + 1.3,
        bridgeFrontZ,
        bridgeLightX + 0.57,
        bridgeTopY + 2.25,
        bridgeFrontZ + 0.04,
      ),
      superstructureWhiteTint,
    );
  }
  for (let sideSign of [-1, 1]) {
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX + sideSign * bridgeHalfWidth - 0.02,
        bridgeTopY + 1.3,
        bridgeFrontZ - 5,
        shipCenterlineX + sideSign * bridgeHalfWidth + 0.02,
        bridgeTopY + 2.25,
        bridgeFrontZ - 0.2,
      ),
    );
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX + sideSign * 6.4,
        bridgeTopY - 0.12,
        bridgeFrontZ - 3.4,
        shipCenterlineX + sideSign * 8.3,
        bridgeTopY + 0.02,
        bridgeFrontZ + 0.9,
        0.03,
      ),
      superstructureWhiteTint,
    );
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX + sideSign * 8.22,
        bridgeTopY,
        bridgeFrontZ - 3.4,
        shipCenterlineX + sideSign * 8.3,
        bridgeTopY + 1.1,
        bridgeFrontZ + 0.9,
      ),
      superstructureWhiteTint,
    );
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        shipCenterlineX + sideSign * 6.5,
        bridgeTopY,
        bridgeFrontZ + 0.82,
        shipCenterlineX + sideSign * 8.3,
        bridgeTopY + 1.1,
        bridgeFrontZ + 0.9,
      ),
      superstructureWhiteTint,
    );
    addPart(
      darkSteelMaterial,
      rectBeamBetweenPointsGeometry(
        [shipCenterlineX + sideSign * 6.6, bridgeTopY - 2.6, bridgeFrontZ - 1.2],
        [shipCenterlineX + sideSign * 8.1, bridgeTopY - 0.1, bridgeFrontZ - 1.2],
        0.12,
        0.12,
      ),
    );
    lampBatch.add(
      makeBeaconGeometry(shipCenterlineX + sideSign * 8.25, bridgeTopY + 1.35, bridgeFrontZ - 0.4, 0.13),
      sideSign < 0 ? [0.3, 5, 1.6] : [6, 0.4, 0.3],
      0,
    );
  }
  addNavigationLight(
    boxBetweenBoundsGeometry(
      shipCenterlineX - 2.2,
      24.42,
      bridgeFrontZ + 0.6,
      shipCenterlineX - 1.6,
      24.52,
      bridgeFrontZ + 0.9,
    ),
  );
  addNavigationLight(
    boxBetweenBoundsGeometry(
      shipCenterlineX + 1.6,
      24.42,
      bridgeFrontZ + 0.6,
      shipCenterlineX + 2.2,
      24.52,
      bridgeFrontZ + 0.9,
    ),
  );
  let radarMastBase = backdropVector3(shipCenterlineX, 24.46, -57.5);
  addPart(
    whitePaintMaterial,
    orientedCylinderGeometry(0.16, 0.28, 8.5, 'y', radarMastBase.x, radarMastBase.y + 4.25, radarMastBase.z, 8),
    superstructureWhiteTint,
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      radarMastBase.x - 2.4,
      radarMastBase.y + 5.2,
      radarMastBase.z - 0.08,
      radarMastBase.x + 2.4,
      radarMastBase.y + 5.36,
      radarMastBase.z + 0.08,
    ),
    superstructureWhiteTint,
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      radarMastBase.x - 1.3,
      radarMastBase.y + 7.3,
      radarMastBase.z - 0.06,
      radarMastBase.x + 1.3,
      radarMastBase.y + 7.42,
      radarMastBase.z + 0.06,
    ),
    superstructureWhiteTint,
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      radarMastBase.x - 0.5,
      radarMastBase.y + 3.2,
      radarMastBase.z,
      radarMastBase.x + 0.5,
      radarMastBase.y + 3.3,
      radarMastBase.z + 1.2,
    ),
    superstructureWhiteTint,
  );
  for (let mastAntennaOffsetX of [-2.3, -1.2, 1.2, 2.3])
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [radarMastBase.x + mastAntennaOffsetX, radarMastBase.y + 5.36, radarMastBase.z],
        [
          radarMastBase.x + mastAntennaOffsetX,
          radarMastBase.y + 5.36 + (Math.abs(mastAntennaOffsetX) > 2 ? 3.2 : 1.2),
          radarMastBase.z,
        ],
        0.012,
        4,
      ),
    );
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(
      [radarMastBase.x, radarMastBase.y + 8.5, radarMastBase.z],
      [radarMastBase.x, radarMastBase.y + 10.8, radarMastBase.z],
      0.015,
      4,
    ),
  );
  for (let sideSign of [-1, 1])
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [radarMastBase.x + sideSign * 2.3, radarMastBase.y + 5.3, radarMastBase.z],
        [shipCenterlineX + sideSign * 6, 24.5, superstructureAftZ + 2],
        0.014,
        4,
      ),
    );
  lampBatch.add(
    makeBeaconGeometry(radarMastBase.x, radarMastBase.y + 8.7, radarMastBase.z + 0.3, 0.14),
    [5, 4.6, 3.8],
    0,
  );
  lampBatch.add(
    makeBeaconGeometry(radarMastBase.x, radarMastBase.y + 7.6, radarMastBase.z, 0.12),
    [8, 0.4, 0.25],
    3.4,
    0.6,
    0.4,
  );
  let funnelCenterZ = -62.6;
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      shipCenterlineX - 1.7,
      24.4,
      funnelCenterZ - 2.3,
      shipCenterlineX + 1.7,
      29.3,
      funnelCenterZ + 2.1,
      0.25,
    ),
    [0.2, 0.34, 0.5],
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      shipCenterlineX - 1.72,
      27.2,
      funnelCenterZ - 2.32,
      shipCenterlineX + 1.72,
      28.1,
      funnelCenterZ + 2.12,
      0.1,
    ),
    [0.9, 0.88, 0.8],
  );
  addPart(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(
      shipCenterlineX - 1.75,
      29.3,
      funnelCenterZ - 2.35,
      shipCenterlineX + 1.75,
      30.3,
      funnelCenterZ + 2.15,
      0.2,
    ),
    [0.07, 0.07, 0.08],
  );
  for (let funnelVentOffsetZ of [-0.9, 0.5])
    addPart(
      darkSteelMaterial,
      orientedCylinderGeometry(0.28, 0.28, 1.1, 'y', shipCenterlineX, 30.7, funnelCenterZ + funnelVentOffsetZ, 10),
    );
  let funnelLogoDecal = gameCore.mats.decal('logo_b');
  addPart(
    funnelLogoDecal.material,
    positionedPlaneGeometry(
      2.6,
      2.6 / Math.max(1, funnelLogoDecal.aspect || 1),
      shipCenterlineX - 1.705,
      26.1,
      funnelCenterZ - 0.1,
      -Math.PI / 2,
    ),
  );
  {
    let lifeboatX = shipCenterlineX - 7.9,
      lifeboatY = 17.5,
      lifeboatZ = -61,
      lifeboatTint = [1.25, 0.42, 0.1],
      lifeboatHullGeometry = new THREE.CapsuleGeometry(1.15, 3.6, 4, 12);
    lifeboatHullGeometry.rotateX(Math.PI / 2);
    lifeboatHullGeometry.scale(0.95, 0.82, 1);
    lifeboatHullGeometry.translate(lifeboatX, lifeboatY, lifeboatZ);
    addPart(whitePaintMaterial, lifeboatHullGeometry, lifeboatTint);
    addPart(
      whitePaintMaterial,
      boxBetweenBoundsGeometry(
        lifeboatX - 0.6,
        lifeboatY + 0.7,
        lifeboatZ - 1.2,
        lifeboatX + 0.6,
        lifeboatY + 1.25,
        lifeboatZ + 0.9,
        0.12,
      ),
      lifeboatTint,
    );
    for (let davitOffsetZ of [-2.1, 2.1]) {
      addPart(
        darkSteelMaterial,
        rectBeamBetweenPointsGeometry(
          [shipCenterlineX - 6.9, 15.9, lifeboatZ + davitOffsetZ],
          [lifeboatX - 0.2, lifeboatY + 2.3, lifeboatZ + davitOffsetZ],
          0.16,
          0.22,
        ),
      );
      addPart(
        darkSteelMaterial,
        cylinderBetweenPointsGeometry(
          [lifeboatX - 0.2, lifeboatY + 2.2, lifeboatZ + davitOffsetZ],
          [lifeboatX, lifeboatY + 0.9, lifeboatZ + davitOffsetZ * 0.8],
          0.02,
          4,
        ),
      );
    }
  }
  addPart(
    darkSteelMaterial,
    cylinderBetweenPointsGeometry(
      [shipCenterlineX, shipHullTopYAt(shipHullLength), shipBowZ - shipHullLength + 0.4],
      [shipCenterlineX, shipHullTopYAt(shipHullLength) + 3.4, shipBowZ - shipHullLength - 0.3],
      0.03,
      5,
    ),
  );
  lampBatch.add(
    makeBeaconGeometry(shipCenterlineX, shipHullTopYAt(shipHullLength) + 0.6, shipBowZ - shipHullLength - 0.1, 0.1),
    [4, 3.7, 3],
    0,
  );
  {
    let gangwayTop = backdropVector3(32.55, 13, -51.5),
      gangwayFoot = backdropVector3(31.4, 1.25, -38.5);
    for (let gangwaySideOffset of [-0.4, 0.4]) {
      addPart(
        galvanizedSteelMaterial,
        rectBeamBetweenPointsGeometry(
          [gangwayTop.x + gangwaySideOffset, gangwayTop.y - 0.1, gangwayTop.z],
          [gangwayFoot.x + gangwaySideOffset, gangwayFoot.y - 0.1, gangwayFoot.z],
          0.05,
          0.3,
        ),
      );
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry(
          [gangwayTop.x + gangwaySideOffset, gangwayTop.y + 1, gangwayTop.z],
          [gangwayFoot.x + gangwaySideOffset, gangwayFoot.y + 1, gangwayFoot.z],
          0.025,
          5,
        ),
      );
      addPart(
        galvanizedSteelMaterial,
        cylinderBetweenPointsGeometry(
          [gangwayTop.x + gangwaySideOffset, gangwayTop.y + 0.5, gangwayTop.z],
          [gangwayFoot.x + gangwaySideOffset, gangwayFoot.y + 0.5, gangwayFoot.z],
          0.02,
          4,
        ),
      );
    }
    for (let gangwayStringerStep = 0; gangwayStringerStep <= 8; gangwayStringerStep++) {
      let gangwayPoint = gangwayTop.clone().lerp(gangwayFoot, gangwayStringerStep / 8);
      for (let gangwayPostSide of [-0.4, 0.4])
        addPart(
          galvanizedSteelMaterial,
          cylinderBetweenPointsGeometry(
            [gangwayPoint.x + gangwayPostSide, gangwayPoint.y - 0.1, gangwayPoint.z],
            [gangwayPoint.x + gangwayPostSide, gangwayPoint.y + 1, gangwayPoint.z],
            0.02,
            4,
          ),
        );
    }
    for (let gangwayTreadStep = 1; gangwayTreadStep < 44; gangwayTreadStep++) {
      let gangwayTreadPoint = gangwayTop.clone().lerp(gangwayFoot, gangwayTreadStep / 44);
      addPart(
        galvanizedSteelMaterial,
        boxBetweenBoundsGeometry(
          gangwayTreadPoint.x - 0.38,
          gangwayTreadPoint.y - 0.02,
          gangwayTreadPoint.z - 0.12,
          gangwayTreadPoint.x + 0.38,
          gangwayTreadPoint.y,
          gangwayTreadPoint.z + 0.12,
        ),
      );
    }
    addPart(galvanizedSteelMaterial, boxBetweenBoundsGeometry(31, 1.15, -38.5, 32, 1.2, -37.3));
    addPart(galvanizedSteelMaterial, rectBeamBetweenPointsGeometry([31.2, 1.2, -37.9], [29.2, 0.12, -37.9], 0.8, 0.06));
    addHandrailsToBatch(
      geometryBatch,
      galvanizedSteelMaterial,
      [
        [31, 1.2, -37.32],
        [32, 1.2, -37.32],
        [32, 1.2, -38.5],
      ],
      { post: 1.1 },
    );
    addPart(
      darkSteelMaterial,
      cylinderBetweenPointsGeometry(
        [gangwayTop.x, gangwayTop.y + 3.2, gangwayTop.z + 4],
        [gangwayFoot.x, gangwayFoot.y + 1.2, gangwayFoot.z + 0.3],
        0.014,
        4,
      ),
    );
    addPart(
      darkSteelMaterial,
      rectBeamBetweenPointsGeometry([33.2, 13.2, gangwayTop.z + 4], [32.2, 16.4, gangwayTop.z + 4], 0.14, 0.14),
    );
  }
  let addMooringLine = (mooringAlongHull, mooringHeight, quayAnchor, quayBollardOffset) => {
    let mooringStart = hullSurfacePointAt(mooringAlongHull, mooringHeight, -1);
    mooringStart.x -= 0.1;
    addPart(
      ropeMaterial,
      cylindersAlongPolylineGeometry(sagPointsBetween(mooringStart, quayAnchor, quayBollardOffset, 12), 0.042, 5),
    );
    let mooringDirection = sagPointsBetween(mooringStart, quayAnchor, quayBollardOffset, 12)[3],
      mooringCollarGeometry = sagPointsBetween(mooringStart, quayAnchor, quayBollardOffset, 12)[4]
        .clone()
        .sub(mooringDirection)
        .normalize(),
      mooringCollarDirection = orientedCylinderGeometry(0.42, 0.42, 0.012, 'y', 0, 0, 0, 12);
    mooringCollarDirection.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(backdropVector3(0, 1, 0), mooringCollarGeometry),
    );
    mooringCollarDirection.translate(mooringDirection.x, mooringDirection.y, mooringDirection.z);
    addPart(galvanizedSteelMaterial, mooringCollarDirection);
    addPart(
      darkSteelMaterial,
      boxBetweenBoundsGeometry(
        mooringStart.x - 0.12,
        mooringStart.y - 0.28,
        mooringStart.z - 0.35,
        mooringStart.x + 0.12,
        mooringStart.y + 0.28,
        mooringStart.z + 0.35,
        0.05,
      ),
    );
  };
  addMooringLine(4.4, shipDeckHeightAt(4.4) + 0.55, backdropVector3(29.2, 0.5, -12), 1.3);
  addMooringLine(4.9, shipDeckHeightAt(4.9) + 0.55, backdropVector3(29.2, 0.36, -12.1), 1.7);
  addMooringLine(1.6, shipDeckHeightAt(1.6) + 0.6, backdropVector3(29.2, 0.5, -2), 1.6);
  addMooringLine(2.2, shipDeckHeightAt(2.2) + 0.6, backdropVector3(29.2, 0.36, -2.1), 2.2);
  addMooringLine(shipHullLength - 5, shipDeckHeightAt(shipHullLength - 5) + 0.6, backdropVector3(29.2, 0.5, -82), 1.6);
  addMooringLine(shipHullLength - 9, shipDeckHeightAt(shipHullLength - 9) + 0.6, backdropVector3(29.2, 0.45, -58), 1.2);
  for (let quayFenderZ of [-82, -58]) {
    addPart(darkSteelMaterial, orientedCylinderGeometry(0.2, 0.26, 0.55, 'y', 29.2, 0.27, quayFenderZ, 10));
    addPart(darkSteelMaterial, orientedCylinderGeometry(0.34, 0.3, 0.14, 'y', 29.2, 0.6, quayFenderZ, 10));
  }
  for (let quayCleatZ of [-17.6, -37, -54]) {
    addPart(
      rubberMaterial,
      orientedCylinderGeometry(1.25, 1.25, 2.2, 'z', 31.55, shipWaterlineY + 0.35, quayCleatZ, 14),
    );
    addPart(
      rubberMaterial,
      orientedCylinderGeometry(0.45, 1.25, 0.5, 'z', 31.55, shipWaterlineY + 0.35, quayCleatZ + 1.35, 14),
    );
    addPart(
      rubberMaterial,
      orientedCylinderGeometry(1.25, 0.45, 0.5, 'z', 31.55, shipWaterlineY + 0.35, quayCleatZ - 1.35, 14),
    );
    addPart(
      ropeMaterial,
      cylinderBetweenPointsGeometry([31.55, shipWaterlineY + 1.6, quayCleatZ], [29.9, 0.1, quayCleatZ + 0.6], 0.03, 4),
    );
  }
  let shipRoot = geometryBatch.build({ cast: true, recv: true });
  shipRoot.name = 'ship';
  let radarBatch = new GeometryBatch();
  radarBatch.add(
    whitePaintMaterial,
    boxBetweenBoundsGeometry(-1.25, -0.07, -0.1, 1.25, 0.07, 0.1, 0.02),
    superstructureWhiteTint,
  );
  radarBatch.add(
    whitePaintMaterial,
    orientedCylinderGeometry(0.1, 0.12, 0.25, 'y', 0, -0.18, 0, 8),
    superstructureWhiteTint,
  );
  let radarGroup = radarBatch.build({ cast: false });
  radarGroup.position.set(radarMastBase.x, radarMastBase.y + 3.62, radarMastBase.z + 0.8);
  radarGroup.userData.noMerge = true;
  shipRoot.add(radarGroup);
  let shipColliders = [
    { min: [33, -5, shipBowZ - shipHullLength], max: [49, 15, -17.5] },
    { min: [34.9, -5, -17.5], max: [47.1, 15.5, -13] },
    { min: [37.7, -5, -13], max: [44.3, 16, -9.3] },
    { min: [shipCenterlineX - 7.2, 13, superstructureAftZ], max: [shipCenterlineX + 7.2, 24.4, superstructureTopZ] },
  ];
  return { root: shipRoot, radar: radarGroup, colliders: shipColliders, tris: geometryBatch.tris, name: 'KITTIWAKE' };
}
export function buildHarbourBoat(gameCore, lampBatch) {
  let geometryBatch = new GeometryBatch(),
    greyPlasticMaterial = getWeatheredMaterial(gameCore, 'plastic_grey'),
    orangePaintMaterial = getWeatheredMaterial(gameCore, 'paint_orange'),
    blackPolymerMaterial = gameCore.mats.get('polymer_black'),
    galvanizedSteelMaterial = gameCore.mats.get('steel_galv'),
    glassMaterial = gameCore.mats.get('glass'),
    addBoatPart = (partMaterial, partGeometry, partTint) => geometryBatch.add(partMaterial, partGeometry, partTint),
    inflatableTubeTint = [2, 2.02, 2.08],
    deckGreyTint = [0.5, 0.5, 0.52],
    orangeAccentTint = [1.9, 1.7, 1.2],
    gunwaleOutline = [
      [-3.35, 0.5, 1.03],
      [-1.6, 0.5, 1.06],
      [0.5, 0.52, 1.05],
      [1.8, 0.58, 0.93],
      [2.75, 0.68, 0.6],
      [3.3, 0.78, 0.22],
    ],
    hullTubeCurve = [
      ...gunwaleOutline.map((outlineSidePoint) =>
        backdropVector3(outlineSidePoint[0], outlineSidePoint[1], outlineSidePoint[2]),
      ),
      backdropVector3(3.43, 0.8, 0),
      ...gunwaleOutline
        .slice()
        .reverse()
        .map((outlineSideSign) => backdropVector3(outlineSideSign[0], outlineSideSign[1], -outlineSideSign[2])),
    ],
    hullTubeGeometry = new THREE.CatmullRomCurve3(hullTubeCurve, false, 'centripetal'),
    hullTubeSurface = new THREE.TubeGeometry(hullTubeGeometry, 60, 0.27, 12, false);
  {
    let tubeUv = hullTubeSurface.attributes.uv,
      tubeLength = hullTubeGeometry.getLength();
    for (let uvVertexIndex = 0; uvVertexIndex < tubeUv.count; uvVertexIndex++)
      tubeUv.setXY(uvVertexIndex, tubeUv.getX(uvVertexIndex) * tubeLength, tubeUv.getY(uvVertexIndex) * 1.7);
  }
  addBoatPart(greyPlasticMaterial, hullTubeSurface, inflatableTubeTint);
  for (let boatSideSign of [-1, 1])
    addBoatPart(
      greyPlasticMaterial,
      orientedCylinderGeometry(0.07, 0.27, 0.42, 'x', -3.56, 0.5, boatSideSign * 1.03, 12),
      inflatableTubeTint,
    );
  let hoopCount = 11,
    grablineAnchors = [];
  for (let hoopIndex = 0; hoopIndex < hoopCount; hoopIndex++) {
    let hoopU = 0.04 + (0.92 * hoopIndex) / (hoopCount - 1),
      hoopCenter = hullTubeGeometry.getPointAt(hoopU),
      hoopTangent = hullTubeGeometry.getTangentAt(hoopU),
      hoopGeometry = new THREE.TorusGeometry(0.276, 0.016, 5, 14);
    hoopGeometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(backdropVector3(0, 0, 1), hoopTangent));
    hoopGeometry.translate(hoopCenter.x, hoopCenter.y, hoopCenter.z);
    addBoatPart(greyPlasticMaterial, hoopGeometry, deckGreyTint);
    let inboardDirection = backdropVector3(hoopCenter.x, 0, hoopCenter.z)
      .sub(backdropVector3(Math.min(hoopCenter.x, 2.2), 0, 0))
      .normalize();
    grablineAnchors.push(
      hoopCenter
        .clone()
        .addScaledVector(inboardDirection, 0.2)
        .add(backdropVector3(0, 0.2, 0)),
    );
  }
  for (let hoopIndex = 0; hoopIndex < hoopCount - 1; hoopIndex++)
    addBoatPart(
      greyPlasticMaterial,
      cylindersAlongPolylineGeometry(
        sagPointsBetween(grablineAnchors[hoopIndex], grablineAnchors[hoopIndex + 1], 0.1, 4),
        0.012,
        4,
      ),
      orangeAccentTint,
    );
  let hullStationX = [-3.4, -2, -0.5, 1, 2, 2.8, 3.3],
    hullHalfWidth = [0.9, 0.93, 0.93, 0.85, 0.62, 0.34, 0.08],
    sheerHeights = [0.22, 0.22, 0.24, 0.3, 0.42, 0.56, 0.7],
    deckEdgeY = [-0.3, -0.32, -0.33, -0.3, -0.15, 0.15, 0.62],
    hullPositions = [],
    addHullTriangle = (pointOne, pointTwo, pointThree) => {
      let faceNormal = pointTwo.clone().sub(pointOne).cross(pointThree.clone().sub(pointOne)),
        faceCentroid = pointOne
          .clone()
          .add(pointTwo)
          .add(pointThree)
          .multiplyScalar(1 / 3),
        outward = backdropVector3(0, faceCentroid.y - 0.45, faceCentroid.z);
      if (Math.abs(faceCentroid.x) > 3.39) {
        outward.set(faceCentroid.x, 0, 0);
      }
      if (faceNormal.dot(outward) < 0) {
        hullPositions.push(
          pointOne.x,
          pointOne.y,
          pointOne.z,
          pointThree.x,
          pointThree.y,
          pointThree.z,
          pointTwo.x,
          pointTwo.y,
          pointTwo.z,
        );
      } else {
        hullPositions.push(
          pointOne.x,
          pointOne.y,
          pointOne.z,
          pointTwo.x,
          pointTwo.y,
          pointTwo.z,
          pointThree.x,
          pointThree.y,
          pointThree.z,
        );
      }
    };
  for (let boatSideSign of [-1, 1]) {
    for (let stationIndex = 0; stationIndex < hullStationX.length - 1; stationIndex++) {
      let keelPoint = backdropVector3(hullStationX[stationIndex], deckEdgeY[stationIndex], 0),
        nextKeelPoint = backdropVector3(hullStationX[stationIndex + 1], deckEdgeY[stationIndex + 1], 0),
        deckPoint = backdropVector3(
          hullStationX[stationIndex],
          sheerHeights[stationIndex],
          boatSideSign * hullHalfWidth[stationIndex],
        ),
        nextDeckPoint = backdropVector3(
          hullStationX[stationIndex + 1],
          sheerHeights[stationIndex + 1],
          boatSideSign * hullHalfWidth[stationIndex + 1],
        ),
        gunwalePoint = backdropVector3(
          hullStationX[stationIndex],
          0.5 + Math.max(0, sheerHeights[stationIndex] - 0.22) * 0.6,
          boatSideSign * (hullHalfWidth[stationIndex] + 0.1),
        ),
        nextGunwalePoint = backdropVector3(
          hullStationX[stationIndex + 1],
          0.5 + Math.max(0, sheerHeights[stationIndex + 1] - 0.22) * 0.6,
          boatSideSign * (hullHalfWidth[stationIndex + 1] + 0.1),
        );
      addHullTriangle(keelPoint, nextKeelPoint, nextDeckPoint);
      addHullTriangle(keelPoint, nextDeckPoint, deckPoint);
      addHullTriangle(deckPoint, nextDeckPoint, nextGunwalePoint);
      addHullTriangle(deckPoint, nextGunwalePoint, gunwalePoint);
    }
    addHullTriangle(
      backdropVector3(-3.4, deckEdgeY[0], 0),
      backdropVector3(-3.4, sheerHeights[0], boatSideSign * hullHalfWidth[0]),
      backdropVector3(-3.4, 0.78, boatSideSign * (hullHalfWidth[0] + 0.1)),
    );
    addHullTriangle(
      backdropVector3(-3.4, deckEdgeY[0], 0),
      backdropVector3(-3.4, 0.78, boatSideSign * (hullHalfWidth[0] + 0.1)),
      backdropVector3(-3.4, 0.78, 0),
    );
  }
  let hullGeometry = new THREE.BufferGeometry();
  hullGeometry.setAttribute('position', new THREE.Float32BufferAttribute(hullPositions, 3));
  hullGeometry.computeVertexNormals();
  addBoatPart(blackPolymerMaterial, hullGeometry);
  addBoatPart(greyPlasticMaterial, boxBetweenBoundsGeometry(-3.38, 0.2, -0.86, 2.1, 0.26, 0.86), deckGreyTint);
  addBoatPart(greyPlasticMaterial, boxBetweenBoundsGeometry(2, 0.26, -0.62, 2.85, 0.56, 0.62, 0.05), deckGreyTint);
  addBoatPart(blackPolymerMaterial, boxBetweenBoundsGeometry(-3.46, 0.1, -0.92, -3.34, 0.8, 0.92, 0.02));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([3.2, 0.95, -0.12], [3.2, 0.95, 0.12], 0.02, 5));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([3.2, 0.8, 0], [3.2, 0.95, 0], 0.018, 5));
  addBoatPart(orangePaintMaterial, boxBetweenBoundsGeometry(0.3, 0.26, -0.4, 1, 1.12, 0.4, 0.05), [1, 0.9, 0.85]);
  addBoatPart(blackPolymerMaterial, rectBeamBetweenPointsGeometry([0.28, 1.14, 0], [0.86, 1.3, 0], 0.76, 0.05));
  let windshieldGeometry = boxBetweenBoundsGeometry(-0.012, 0, -0.42, 0.012, 0.5, 0.42);
  windshieldGeometry.rotateZ(0.42);
  windshieldGeometry.translate(0.95, 1.2, 0);
  addBoatPart(glassMaterial, windshieldGeometry);
  for (let windshieldPostZ of [-0.43, 0.43])
    addBoatPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry(
        [0.95, 1.2, windshieldPostZ],
        [0.95 - Math.sin(0.42) * 0.52, 1.2 + Math.cos(0.42) * 0.52, windshieldPostZ],
        0.016,
        5,
      ),
    );
  addBoatPart(
    galvanizedSteelMaterial,
    cylinderBetweenPointsGeometry(
      [0.95 - Math.sin(0.42) * 0.52, 1.2 + Math.cos(0.42) * 0.52, -0.43],
      [0.95 - Math.sin(0.42) * 0.52, 1.2 + Math.cos(0.42) * 0.52, 0.43],
      0.016,
      5,
    ),
  );
  let steeringWheelRim = new THREE.TorusGeometry(0.18, 0.017, 6, 18);
  steeringWheelRim.rotateY(Math.PI / 2);
  steeringWheelRim.rotateZ(-0.5);
  steeringWheelRim.translate(0.2, 1.12, -0.12);
  addBoatPart(blackPolymerMaterial, steeringWheelRim);
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([0.2, 1.12, -0.12], [0.36, 1.03, -0.12], 0.02, 5));
  for (let spokeAngle of [0, 2.1, 4.2])
    addBoatPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry(
        [0.2, 1.12, -0.12],
        [
          0.2 + Math.sin(-0.5) * Math.cos(spokeAngle) * -0.17,
          1.12 + Math.cos(-0.5) * Math.cos(spokeAngle) * 0.17,
          -0.12 + Math.sin(spokeAngle) * 0.17,
        ],
        0.01,
        4,
      ),
    );
  addBoatPart(blackPolymerMaterial, boxBetweenBoundsGeometry(0.34, 1.16, 0.16, 0.5, 1.34, 0.3, 0.02));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([0.42, 1.34, 0.23], [0.36, 1.48, 0.23], 0.012, 4));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([0.35, 0.3, -0.46], [0.35, 1, -0.46], 0.02, 5));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([0.35, 1, -0.46], [0.95, 1, -0.46], 0.02, 5));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([0.35, 0.3, 0.46], [0.35, 1, 0.46], 0.02, 5));
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([0.35, 1, 0.46], [0.95, 1, 0.46], 0.02, 5));
  for (let seatZ of [-0.75, -1.75]) {
    addBoatPart(
      orangePaintMaterial,
      boxBetweenBoundsGeometry(seatZ - 0.28, 0.26, -0.2, seatZ + 0.28, 0.82, 0.2, 0.05),
      [1, 0.9, 0.85],
    );
    addBoatPart(
      blackPolymerMaterial,
      boxBetweenBoundsGeometry(seatZ - 0.3, 0.82, -0.22, seatZ + 0.3, 0.93, 0.22, 0.04),
    );
    addBoatPart(blackPolymerMaterial, boxBetweenBoundsGeometry(seatZ - 0.34, 0.93, -0.2, seatZ - 0.26, 1.2, 0.2, 0.03));
    addBoatPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry([seatZ + 0.3, 0.6, -0.22], [seatZ + 0.3, 1.02, 0], 0.014, 4),
    );
    addBoatPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry([seatZ + 0.3, 0.6, 0.22], [seatZ + 0.3, 1.02, 0], 0.014, 4),
    );
  }
  addBoatPart(orangePaintMaterial, boxBetweenBoundsGeometry(-2.9, 0.26, -0.3, -2.45, 0.58, 0.3, 0.04), [1.1, 0.5, 0.4]);
  for (let outboardPostSide of [-1, 1]) {
    addBoatPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry(
        [-2.95, 0.55, outboardPostSide * 0.9],
        [-2.75, 2, outboardPostSide * 0.55],
        0.03,
        6,
      ),
    );
    addBoatPart(
      galvanizedSteelMaterial,
      cylinderBetweenPointsGeometry(
        [-2.3, 0.55, outboardPostSide * 0.9],
        [-2.75, 1.3, outboardPostSide * 0.7],
        0.022,
        5,
      ),
    );
  }
  addBoatPart(galvanizedSteelMaterial, cylinderBetweenPointsGeometry([-2.75, 2, -0.55], [-2.75, 2, 0.55], 0.03, 6));
  addBoatPart(galvanizedSteelMaterial, boxBetweenBoundsGeometry(-2.88, 2, -0.2, -2.62, 2.04, 0.2));
  addBoatPart(blackPolymerMaterial, orientedCylinderGeometry(0.05, 0.06, 0.1, 'y', -2.75, 2.09, 0, 8));
  addBoatPart(blackPolymerMaterial, cylinderBetweenPointsGeometry([-2.75, 2, 0.42], [-2.9, 3.7, 0.46], 0.011, 5));
  addBoatPart(blackPolymerMaterial, orientedCylinderGeometry(0.16, 0.16, 0.07, 'y', -2.75, 2.1, -0.36, 10));
  for (let outboardMotorSide of [-0.36, 0.36]) {
    addBoatPart(
      galvanizedSteelMaterial,
      boxBetweenBoundsGeometry(-3.6, 0.42, outboardMotorSide - 0.16, -3.44, 0.78, outboardMotorSide + 0.16, 0.02),
    );
    addBoatPart(
      blackPolymerMaterial,
      boxBetweenBoundsGeometry(-4.1, 0.78, outboardMotorSide - 0.23, -3.48, 1.4, outboardMotorSide + 0.23, 0.09),
    );
    addBoatPart(
      greyPlasticMaterial,
      boxBetweenBoundsGeometry(-4.11, 1, outboardMotorSide - 0.235, -3.47, 1.05, outboardMotorSide + 0.235),
      [1.4, 1.4, 1.4],
    );
    addBoatPart(
      blackPolymerMaterial,
      boxBetweenBoundsGeometry(-3.92, -0.05, outboardMotorSide - 0.085, -3.62, 0.8, outboardMotorSide + 0.085, 0.03),
    );
    addBoatPart(
      blackPolymerMaterial,
      boxBetweenBoundsGeometry(-4.02, -0.52, outboardMotorSide - 0.04, -3.6, -0.05, outboardMotorSide + 0.04, 0.015),
    );
    addBoatPart(
      blackPolymerMaterial,
      orientedCylinderGeometry(0.07, 0.03, 0.42, 'x', -3.9, -0.3, outboardMotorSide, 8),
    );
  }
  for (let cleatZ of [-1.8, 0.4, 1.7]) {
    addBoatPart(
      orangePaintMaterial,
      orientedCylinderGeometry(0.11, 0.11, 0.42, 'y', cleatZ, 0.42, 1.36, 10),
      [1.2, 0.8, 0.7],
    );
    addBoatPart(
      greyPlasticMaterial,
      cylinderBetweenPointsGeometry([cleatZ, 0.63, 1.36], [cleatZ, 0.78, 1.12], 0.01, 4),
      orangeAccentTint,
    );
  }
  let steeringWheel = new THREE.TorusGeometry(0.26, 0.07, 6, 16);
  steeringWheel.rotateY(Math.PI / 2);
  steeringWheel.translate(1.02, 0.72, 0);
  addBoatPart(orangePaintMaterial, steeringWheel, [1.3, 0.6, 0.45]);
  let boatRoot = geometryBatch.build({ cast: true, recv: true });
  lampBatch.add(makeBeaconGeometry(-2.75, 2.2, 0, 0.075), [1.2, 11, 3.2], 1.5, 0, 0.1);
  lampBatch.add(makeBeaconGeometry(-2.75, 2.2, 0, 0.074), [1.2, 11, 3.2], 1.5, 0.2, 0.08);
  let lampMesh = lampBatch.build();
  if (lampMesh) {
    lampMesh.frustumCulled = false;
    boatRoot.add(lampMesh);
  }
  let boatGroup = new THREE.Group();
  return (
    (boatGroup.name = 'boat'),
    boatGroup.add(boatRoot),
    (boatGroup.userData.noMerge = true),
    { root: boatGroup, hullGrp: boatRoot, tris: geometryBatch.tris }
  );
}

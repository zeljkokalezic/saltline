// level module: build kit, shed and yard prop-group builders
import * as THREE from 'three';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import { beveledBoxGeometry, boxGeometry, createMesh, cylinderGeometry, tubeGeometry } from '../core/game-core.js';
import { createHarbourLevel, showcaseHarbourLevel } from './harbour-level.js';

export var levelExports = {};
defineExportGetters(levelExports, { create: () => createHarbourLevel, showcase: () => showcaseHarbourLevel });
var colliderlessProps = new Set(['traffic_cone', 'jerry_can']);
export function createLevelBuildKit(game) {
  let staticRoot = new THREE.Group();
  staticRoot.name = 'level-static';
  let dynamicRoot = new THREE.Group();
  dynamicRoot.name = 'level-dynamic';
  let metalRects = [],
    updaters = [],
    placedProps = [],
    randomSource = game.rng && game.rng.fork ? game.rng.fork() : Math.random,
    randomInRange = (low, high) => low + (high - low) * randomSource(),
    materialFor = (materialName, materialOptions) => game.mats.get(materialName, materialOptions),
    interiorMaterialFor = (materialName, interiorOptions) =>
      game.mats.get(materialName, { interior: true, ...(interiorOptions || {}) }),
    resolveMaterial = (materialRef) => (typeof materialRef == 'string' ? materialFor(materialRef) : materialRef);
  function addMesh(geometry, material, options = {}) {
    let mesh = createMesh(geometry, resolveMaterial(material), {
      cast: options.cast !== false,
      recv: options.recv !== false,
    });
    return (
      options.p && mesh.position.set(options.p[0], options.p[1], options.p[2]),
      options.r && mesh.rotation.set(options.r[0] || 0, options.r[1] || 0, options.r[2] || 0),
      (options.parent || staticRoot).add(mesh),
      mesh
    );
  }
  function box(materialName, width, height, depth, x, y, z, options = {}) {
    let geometry = options.bevel
      ? beveledBoxGeometry(width, height, depth, options.bevel)
      : boxGeometry(width, height, depth);
    return addMesh(geometry, materialName, { ...options, p: [x, y, z] });
  }
  function slab(materialName, minX, minY, minZ, maxX, maxY, maxZ, options = {}) {
    return box(
      materialName,
      Math.abs(maxX - minX),
      Math.abs(maxY - minY),
      Math.abs(maxZ - minZ),
      (minX + maxX) / 2,
      (minY + maxY) / 2,
      (minZ + maxZ) / 2,
      options,
    );
  }
  function cylinder(materialName, radius, height, x, y, z, options = {}) {
    let geometry = cylinderGeometry(options.rTop ?? radius, radius, height, options.seg || 12, !!options.open),
      rotation =
        options.axis === 'x'
          ? [0, 0, Math.PI / 2]
          : options.axis === 'z'
            ? [Math.PI / 2, 0, 0]
            : options.r || [0, 0, 0];
    return addMesh(geometry, materialName, { ...options, p: [x, y, z], r: rotation });
  }
  function tube(materialName, points, radius = 0.03, options = {}) {
    return addMesh(
      tubeGeometry(points, radius, options.radial || 6, false, options.tension ?? 0.5),
      materialName,
      options,
    );
  }
  function rod(materialName, startPoint, endPoint, radius = 0.015, options = {}) {
    let startVector = new THREE.Vector3(...startPoint),
      endVector = new THREE.Vector3(...endPoint),
      rodLength = startVector.distanceTo(endVector),
      rodGeometry = cylinderGeometry(radius, radius, rodLength, options.seg || 6),
      rodMesh = addMesh(rodGeometry, materialName, options);
    return (
      rodMesh.position.copy(startVector).add(endVector).multiplyScalar(0.5),
      rodMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), endVector.sub(startVector).normalize()),
      rodMesh
    );
  }
  function ibeam(
    materialName,
    depthAxis,
    length,
    x,
    y,
    z,
    {
      depth: beamDepth = 0.4,
      width: beamWidth = 0.2,
      tf: flangeThickness = 0.02,
      tw: webThickness = 0.012,
      depthAxis: depthAxisOverride = null,
      r: rotation = null,
    } = {},
  ) {
    let beamGroup = new THREE.Group();
    beamGroup.position.set(x, y, z);
    if (rotation) {
      beamGroup.rotation.set(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0);
    }
    let widthAxis = depthAxisOverride || (depthAxis === 'y' ? 'z' : 'y'),
      lengthAxis = ['x', 'y', 'z'].find((axisName) => axisName !== depthAxis && axisName !== widthAxis),
      axisComponents = (depthComponent, widthComponent, lengthComponent) => {
        let components = {};
        return (
          (components[depthAxis] = depthComponent),
          (components[widthAxis] = widthComponent),
          (components[lengthAxis] = lengthComponent),
          [components.x, components.y, components.z]
        );
      },
      widthOffset = (offset) => {
        let offsets = { x: 0, y: 0, z: 0 };
        return ((offsets[widthAxis] = offset), [offsets.x, offsets.y, offsets.z]);
      },
      beamMaterial = resolveMaterial(materialName);
    for (let sideSign of [-1, 1])
      addMesh(boxGeometry(...axisComponents(length, flangeThickness, beamWidth)), beamMaterial, {
        parent: beamGroup,
        p: widthOffset(sideSign * (beamDepth / 2 - flangeThickness / 2)),
      });
    return (
      addMesh(boxGeometry(...axisComponents(length, beamDepth - 2 * flangeThickness, webThickness)), beamMaterial, {
        parent: beamGroup,
      }),
      staticRoot.add(beamGroup),
      beamGroup
    );
  }
  function quad(material, width, height, x, y, z, facing = 'z+', roll = 0) {
    let planeGeometry = new THREE.PlaneGeometry(width, height),
      planeMesh = new THREE.Mesh(planeGeometry, material);
    return (
      (planeMesh.castShadow = false),
      (planeMesh.receiveShadow = true),
      planeMesh.position.set(x, y, z),
      facing === 'z-'
        ? (planeMesh.rotation.y = Math.PI)
        : facing === 'x+'
          ? (planeMesh.rotation.y = Math.PI / 2)
          : facing === 'x-'
            ? (planeMesh.rotation.y = -Math.PI / 2)
            : facing === 'y+' && ((planeMesh.rotation.x = -Math.PI / 2), (planeMesh.rotation.z = roll)),
      staticRoot.add(planeMesh),
      planeMesh
    );
  }
  function decal(textureName, size, x, y, z, facing, rotation) {
    try {
      let decalMaterial = game.mats.decal(textureName);
      return !decalMaterial || !decalMaterial.material
        ? null
        : quad(decalMaterial.material, size, size / (decalMaterial.aspect || 1), x, y, z, facing, rotation);
    } catch {
      return null;
    }
  }
  function label(text, width, x, y, z, facing, options) {
    try {
      let labelMaterial = game.mats.label(text, options || {});
      return !labelMaterial || !labelMaterial.material
        ? null
        : quad(labelMaterial.material, width * (labelMaterial.aspect || 4), width, x, y, z, facing);
    } catch {
      return null;
    }
  }
  function addCollisionBox(minX, minY, minZ, maxX, maxY, maxZ, surface = 'concrete', options = {}) {
    return game.physics.addBox([minX, minY, minZ], [maxX, maxY, maxZ], { surface: surface, ...options });
  }
  let scratchBounds = new THREE.Box3();
  function addPropColliders(propMesh, yaw, options = {}) {
    let colliderBoxes = propMesh.userData.colliders || [],
      isYawed = Math.abs(Math.sin(2 * yaw)) > 0.2;
    for (let sourceBox of colliderBoxes) {
      let candidateBoxes = [sourceBox];
      if (isYawed) {
        let spanX = sourceBox.max[0] - sourceBox.min[0],
          spanZ = sourceBox.max[2] - sourceBox.min[2],
          longestAxis = spanX >= spanZ ? 0 : 2,
          longestSpan = Math.max(spanX, spanZ),
          shortestSpan = Math.max(0.25, Math.min(spanX, spanZ)),
          sliceCount = Math.min(10, Math.max(1, Math.round(longestSpan / shortestSpan)));
        if (sliceCount > 1) {
          candidateBoxes = [];
          for (let sliceIndex = 0; sliceIndex < sliceCount; sliceIndex++) {
            let sliceMin = sourceBox.min.slice(),
              sliceMax = sourceBox.max.slice();
            sliceMin[longestAxis] = sourceBox.min[longestAxis] + (longestSpan * sliceIndex) / sliceCount;
            sliceMax[longestAxis] = sourceBox.min[longestAxis] + (longestSpan * (sliceIndex + 1)) / sliceCount;
            candidateBoxes.push({ min: sliceMin, max: sliceMax, surface: sourceBox.surface });
          }
        }
      }
      for (let boundsBox of candidateBoxes)
        if (
          (scratchBounds.min.set(boundsBox.min[0], boundsBox.min[1], boundsBox.min[2]),
          scratchBounds.max.set(boundsBox.max[0], boundsBox.max[1], boundsBox.max[2]),
          scratchBounds.applyMatrix4(propMesh.matrixWorld),
          !(scratchBounds.max.y - scratchBounds.min.y < 0.2 && scratchBounds.max.y < 0.3))
        ) {
          if (isYawed) {
            let insetX = (scratchBounds.max.x - scratchBounds.min.x) * 0.07,
              insetZ = (scratchBounds.max.z - scratchBounds.min.z) * 0.07;
            scratchBounds.min.x += insetX;
            scratchBounds.max.x -= insetX;
            scratchBounds.min.z += insetZ;
            scratchBounds.max.z -= insetZ;
          }
          game.physics.addBox(scratchBounds.min, scratchBounds.max, {
            surface: boundsBox.surface || sourceBox.surface || 'metal',
            ...(options.colOpts || {}),
          });
        }
    }
  }
  function placeProp(propName, positionX, positionZ, yaw = 0, propOptions = {}, elevationY = 0, placementOptions = {}) {
    let prop = game.props.build(propName, propOptions);
    return (
      prop.position.set(positionX, elevationY, positionZ),
      (prop.rotation.y = yaw),
      (placementOptions.dynamic ? dynamicRoot : staticRoot).add(prop),
      prop.updateMatrixWorld(true),
      !placementOptions.noCol && !colliderlessProps.has(propName) && addPropColliders(prop, yaw, placementOptions),
      typeof prop.userData.update == 'function' && updaters.push((time) => prop.userData.update(time)),
      placedProps.push({ name: propName, x: positionX, y: elevationY, z: positionZ, yaw: yaw }),
      prop
    );
  }
  function addStairs(positionX, positionZ, yaw = 0, elevationY = 0, propOptions = {}) {
    let stairs = placeProp('stairs_metal', positionX, positionZ, yaw, propOptions, elevationY),
      alignedToX = Math.abs(Math.cos(yaw)) > 0.5;
    return (
      metalRects.push(
        alignedToX
          ? [positionX - 1.5, positionZ - 0.5, positionX + 1.5, positionZ + 0.5]
          : [positionX - 0.5, positionZ - 1.5, positionX + 0.5, positionZ + 1.5],
      ),
      stairs
    );
  }
  function addCatwalk(positionX, positionZ, yaw = 0, elevationY = 0, propOptions = {}, railSides = [true, true]) {
    let railsOption = railSides[0] && railSides[1] ? 'both' : railSides[0] ? 'left' : railSides[1] ? 'right' : 'none',
      catwalk = placeProp('catwalk', positionX, positionZ, yaw, { ...propOptions, rails: railsOption }, elevationY),
      alignedToX = Math.abs(Math.cos(yaw)) > 0.5,
      halfExtentX = alignedToX ? 1.5 : 0.6,
      halfExtentZ = alignedToX ? 0.6 : 1.5;
    return (
      metalRects.push([
        positionX - halfExtentX,
        positionZ - halfExtentZ,
        positionX + halfExtentX,
        positionZ + halfExtentZ,
      ]),
      catwalk
    );
  }
  let containerTypes = { 20: 'container20', 40: 'container40', hc: 'container40hc' },
    containerHeights = { container20: 2.59, container40: 2.59, container40hc: 2.9 },
    containerLengths = { container20: 6.06, container40: 12.19, container40hc: 12.19 };
  function stackContainers(originX, originZ, containerList, yaw = 0, jitterAmount = 1) {
    let stackElevation = 0,
      stackedProps = [];
    for (let containerIndex = 0; containerIndex < containerList.length; containerIndex++) {
      let [containerSize, containerColor, containerOptions = {}] = containerList[containerIndex],
        containerType = containerTypes[containerSize],
        offsetX = (containerOptions.dx || 0) + (containerIndex ? randomInRange(-0.05, 0.05) * jitterAmount : 0),
        offsetZ = (containerOptions.dz || 0) + (containerIndex ? randomInRange(-0.04, 0.04) * jitterAmount : 0),
        containerYaw =
          yaw +
          randomInRange(-1, 1) * 0.022 * jitterAmount * (containerIndex ? 0.6 : 1) +
          (containerOptions.flip ? Math.PI : 0),
        container = placeProp(
          containerType,
          originX + offsetX,
          originZ + offsetZ,
          containerYaw,
          {
            color: containerColor,
            seed: Math.floor(randomInRange(1, 99999)),
            wear: containerOptions.wear ?? randomInRange(0.2, 0.85),
            doors: containerOptions.doors || 0,
          },
          stackElevation,
        ),
        containerLength = containerLengths[containerType],
        containerHeight = containerHeights[containerType],
        alignedToX = Math.abs(Math.cos(yaw)) > 0.5,
        halfExtentX = (alignedToX ? containerLength : 2.44) / 2,
        halfExtentZ = (alignedToX ? 2.44 : containerLength) / 2;
      if (
        (metalRects.push([
          originX + offsetX - halfExtentX,
          originZ + offsetZ - halfExtentZ,
          originX + offsetX + halfExtentX,
          originZ + offsetZ + halfExtentZ,
        ]),
        containerOptions.reefer)
      ) {
        let reeferOffset = -(containerLength / 2 + 0.2),
          yawCosine = Math.cos(containerYaw),
          yawSine = Math.sin(containerYaw);
        placeProp(
          'reefer_unit',
          originX + offsetX + reeferOffset * yawCosine,
          originZ + offsetZ - reeferOffset * yawSine,
          containerYaw,
          { seed: containerIndex + 3 },
          stackElevation + 0.14,
        );
      }
      stackedProps.push(container);
      stackElevation += containerHeight;
    }
    return { top: stackElevation, objs: stackedProps };
  }
  function insideMetalRect(positionX, positionZ) {
    for (let metalRect of metalRects)
      if (
        positionX >= metalRect[0] &&
        positionX <= metalRect[2] &&
        positionZ >= metalRect[1] &&
        positionZ <= metalRect[3]
      )
        return true;
    return false;
  }
  return {
    G: game,
    THREE: THREE,
    staticRoot: staticRoot,
    dynRoot: dynamicRoot,
    metalRects: metalRects,
    updaters: updaters,
    placed: placedProps,
    rng: randomSource,
    rnd: randomInRange,
    M: materialFor,
    MI: interiorMaterialFor,
    add: addMesh,
    box: box,
    slab: slab,
    cyl: cylinder,
    tube: tube,
    rod: rod,
    ibeam: ibeam,
    quad: quad,
    decal: decal,
    label: label,
    col: addCollisionBox,
    place: placeProp,
    stairs: addStairs,
    catwalk: addCatwalk,
    stack: stackContainers,
    isMetal: insideMetalRect,
  };
}
var labelAtlasPadding = 4;
export function packLabelAtlas(root, { scale: textureScale = 0.5, maxW: maxWidth = 2048 } = {}) {
  let emptyAtlas = { count: 0, material: null, update() {} };
  if (typeof document > 'u') return emptyAtlas;
  let meshesByMaterial = new Map();
  if (
    (root.traverse((mesh) => {
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      let material = mesh.material;
      if (!material || material.name !== 'label' || !material.map || !material.map.image || !material.map.image.width)
        return;
      let ancestor = mesh,
        hasNoMerge = false;
      for (; ancestor; ) {
        if (ancestor.userData && ancestor.userData.noMerge) {
          hasNoMerge = true;
          break;
        }
        ancestor = ancestor.parent;
      }
      hasNoMerge ||
        (meshesByMaterial.has(material) || meshesByMaterial.set(material, []),
        meshesByMaterial.get(material).push(mesh));
    }),
    meshesByMaterial.size < 2)
  )
    return emptyAtlas;
  let atlasEntries = [...meshesByMaterial.keys()].map((material) => {
    let image = material.map.image;
    return {
      m: material,
      img: image,
      w: Math.max(4, Math.ceil(image.width * textureScale)),
      h: Math.max(4, Math.ceil(image.height * textureScale)),
    };
  });
  atlasEntries.sort((firstEntry, secondEntry) => secondEntry.h - firstEntry.h || secondEntry.w - firstEntry.w);
  let cursorX = 0,
    cursorY = 0,
    rowHeight = 0;
  for (let entry of atlasEntries) {
    let scaledWidth = Math.min(entry.w, maxWidth - 2 * labelAtlasPadding);
    if (scaledWidth < entry.w) {
      entry.h = Math.max(4, Math.round((entry.h * scaledWidth) / entry.w));
      entry.w = scaledWidth;
    }
    if (cursorX + entry.w + 2 * labelAtlasPadding > maxWidth) {
      cursorX = 0;
      cursorY += rowHeight;
      rowHeight = 0;
    }
    entry.x = cursorX + labelAtlasPadding;
    entry.y = cursorY + labelAtlasPadding;
    cursorX += entry.w + 2 * labelAtlasPadding;
    rowHeight = Math.max(rowHeight, entry.h + 2 * labelAtlasPadding);
  }
  let atlasWidth = maxWidth,
    atlasHeight = THREE.MathUtils.ceilPowerOfTwo(Math.max(16, cursorY + rowHeight));
  if (atlasHeight > 4096) return emptyAtlas;
  let canvas = document.createElement('canvas');
  canvas.width = atlasWidth;
  canvas.height = atlasHeight;
  let context = canvas.getContext('2d'),
    redrawAtlas = () => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
      context.clearRect(0, 0, atlasWidth, atlasHeight);
      for (let entry of atlasEntries) {
        context.drawImage(
          entry.img,
          entry.x - labelAtlasPadding,
          entry.y - labelAtlasPadding,
          entry.w + 2 * labelAtlasPadding,
          entry.h + 2 * labelAtlasPadding,
        );
        context.clearRect(entry.x, entry.y, entry.w, entry.h);
        context.drawImage(entry.img, entry.x, entry.y, entry.w, entry.h);
        entry.version = entry.m.map.version;
      }
    };
  redrawAtlas();
  let baseMaterial = atlasEntries[0].m,
    atlasTexture = new THREE.CanvasTexture(canvas);
  atlasTexture.colorSpace = baseMaterial.map.colorSpace;
  atlasTexture.anisotropy = baseMaterial.map.anisotropy;
  atlasTexture.generateMipmaps = true;
  atlasTexture.minFilter = THREE.LinearMipmapLinearFilter;
  let atlasMaterial = baseMaterial.clone();
  atlasMaterial.map = atlasTexture;
  atlasMaterial.name = 'label_atlas';
  let geometryCache = new Map();
  for (let entry of atlasEntries) {
    let leftU = entry.x / atlasWidth,
      rightU = (entry.x + entry.w) / atlasWidth,
      topV = 1 - entry.y / atlasHeight,
      bottomV = 1 - (entry.y + entry.h) / atlasHeight;
    for (let mesh of meshesByMaterial.get(entry.m)) {
      let cacheKey = mesh.geometry.uuid + '|' + entry.m.uuid,
        atlasGeometry = geometryCache.get(cacheKey);
      if (!atlasGeometry) {
        atlasGeometry = mesh.geometry.clone();
        let uvAttribute = atlasGeometry.attributes.uv;
        if (uvAttribute) {
          for (let vertexIndex = 0; vertexIndex < uvAttribute.count; vertexIndex++)
            uvAttribute.setXY(
              vertexIndex,
              leftU + THREE.MathUtils.clamp(uvAttribute.getX(vertexIndex), 0, 1) * (rightU - leftU),
              bottomV + THREE.MathUtils.clamp(uvAttribute.getY(vertexIndex), 0, 1) * (topV - bottomV),
            );
          uvAttribute.needsUpdate = true;
        }
        geometryCache.set(cacheKey, atlasGeometry);
      }
      mesh.geometry = atlasGeometry;
      mesh.material = atlasMaterial;
    }
  }
  let repackTimer = 0;
  return {
    count: atlasEntries.length,
    material: atlasMaterial,
    size: [atlasWidth, atlasHeight],
    update(time) {
      if (!(repackTimer > 8)) {
        repackTimer += time;
        for (let entry of atlasEntries)
          if (entry.m.map.version !== entry.version) {
            redrawAtlas();
            atlasTexture.needsUpdate = true;
            break;
          }
      }
    },
  };
}
export var shedLayout = { X0: -16, X1: 12, Z0: -28, Z1: -11, EAVE: 7, RIDGE: 9.5, ZR: -19.5, FLOOR: 0.03 },
  shedWallFrameXs = [-16, -11.1, -6.2, -0.8, 5.6, 12],
  shedSouthDoor = { x0: -6, x1: -1, h: 5 },
  shedEastOpening = { z0: -22, z1: -17, h: 4.5 },
  shedRoofLeaks = [
    ['S', 1, 4],
    ['S', 2, 5],
    ['S', 1, 11],
    ['S', 2, 15],
    ['S', 3, 8],
    ['N', 2, 7],
    ['N', 1, 13],
    ['N', 3, 17],
  ],
  shedRoofPanelFractions = [-0.04, 0.25, 0.5, 0.75, 1],
  shedRoofBays = 20;
export function buildHarbourShed(kit) {
  let {
      M: material,
      MI: interiorMaterial,
      box: addBox,
      slab: addSlab,
      cyl: addCylinder,
      rod: addRod,
      ibeam: addIbeam,
      col: addCollisionBox,
      add: addMesh,
      G: game,
    } = kit,
    {
      X0: westWallX,
      X1: eastWallX,
      Z0: northWallZ,
      Z1: southWallZ,
      EAVE: eaveHeight,
      RIDGE: ridgeHeight,
      ZR: ridgeZ,
      FLOOR: floorHeight,
    } = shedLayout,
    halfDepth = (southWallZ - northWallZ) / 2,
    roofRise = ridgeHeight - eaveHeight,
    roofPitch = Math.atan2(roofRise, halfDepth),
    roofSlopeLength = Math.hypot(halfDepth, roofRise),
    roofHeightAt = (positionZ) => eaveHeight + roofRise * (1 - Math.abs(positionZ - ridgeZ) / halfDepth),
    roofMaterial = material('corrugated_roof'),
    roofInteriorMaterial = interiorMaterial('corrugated_roof'),
    concreteMaterial = material('concrete'),
    paintedConcreteMaterial = interiorMaterial('concrete_painted'),
    greyPaintMaterial = interiorMaterial('paint_grey'),
    galvanizedSteelMaterial = interiorMaterial('steel_galv'),
    steelMaterial = material('steel_galv'),
    darkSteelMaterial = interiorMaterial('steel_dark'),
    wallThickness = 0.25;
  addSlab(interiorMaterial('floor_epoxy'), westWallX, -0.25, northWallZ, eastWallX, floorHeight, southWallZ, {
    cast: false,
  });
  addCollisionBox(westWallX, -0.5, northWallZ, eastWallX, floorHeight, southWallZ, 'concrete');
  addSlab(concreteMaterial, shedSouthDoor.x0 - 0.4, -0.2, southWallZ, shedSouthDoor.x1 + 0.4, 0.02, southWallZ + 1.4, {
    cast: false,
  });
  addSlab(
    concreteMaterial,
    eastWallX,
    -0.2,
    shedEastOpening.z0 - 0.4,
    eastWallX + 1.4,
    0.02,
    shedEastOpening.z1 + 0.4,
    { cast: false },
  );
  function buildZWallPanel(wallPosition, outwardSign, startExtent, endExtent, bottomY, topY) {
    if (endExtent - startExtent < 0.02 || topY - bottomY < 0.02) return;
    let outerFace = wallPosition,
      innerFace = wallPosition - outwardSign * wallThickness;
    if (bottomY < 1.2) {
      let midWallFace = wallPosition - outwardSign * wallThickness * 0.5;
      addSlab(
        concreteMaterial,
        startExtent,
        floorHeight - 0.2,
        Math.min(outerFace, midWallFace),
        endExtent,
        Math.min(1.2, topY),
        Math.max(outerFace, midWallFace),
        { bevel: 0.015 },
      );
      addSlab(
        paintedConcreteMaterial,
        startExtent,
        floorHeight - 0.2,
        Math.min(midWallFace, innerFace),
        endExtent,
        Math.min(1.2, topY),
        Math.max(midWallFace, innerFace),
        { bevel: 0.015 },
      );
    }
    let claddingBase = Math.max(bottomY, 1.2);
    topY <= claddingBase ||
      (addSlab(
        roofMaterial,
        startExtent,
        claddingBase - 0.03,
        Math.min(outerFace + outwardSign * 0.02, outerFace + outwardSign * 0.06),
        endExtent,
        topY,
        Math.max(outerFace + outwardSign * 0.02, outerFace + outwardSign * 0.06),
      ),
      addSlab(
        roofInteriorMaterial,
        startExtent,
        claddingBase,
        Math.min(outerFace - outwardSign * 0.1, outerFace - outwardSign * 0.13),
        endExtent,
        topY,
        Math.max(outerFace - outwardSign * 0.1, outerFace - outwardSign * 0.13),
      ));
  }
  function buildXWallPanel(wallPosition, outwardSign, startExtent, endExtent, bottomY, topY) {
    if (endExtent - startExtent < 0.02 || topY - bottomY < 0.02) return;
    let outerFace = wallPosition,
      innerFace = wallPosition - outwardSign * wallThickness;
    if (bottomY < 1.2) {
      let midWallFace = wallPosition - outwardSign * wallThickness * 0.5;
      addSlab(
        concreteMaterial,
        Math.min(outerFace, midWallFace),
        floorHeight - 0.2,
        startExtent,
        Math.max(outerFace, midWallFace),
        Math.min(1.2, topY),
        endExtent,
        { bevel: 0.015 },
      );
      addSlab(
        paintedConcreteMaterial,
        Math.min(midWallFace, innerFace),
        floorHeight - 0.2,
        startExtent,
        Math.max(midWallFace, innerFace),
        Math.min(1.2, topY),
        endExtent,
        { bevel: 0.015 },
      );
    }
    let claddingBase = Math.max(bottomY, 1.2);
    topY <= claddingBase ||
      (addSlab(
        roofMaterial,
        Math.min(outerFace + outwardSign * 0.02, outerFace + outwardSign * 0.06),
        claddingBase - 0.03,
        startExtent,
        Math.max(outerFace + outwardSign * 0.02, outerFace + outwardSign * 0.06),
        topY,
        endExtent,
      ),
      addSlab(
        roofInteriorMaterial,
        Math.min(outerFace - outwardSign * 0.1, outerFace - outwardSign * 0.13),
        claddingBase,
        startExtent,
        Math.max(outerFace - outwardSign * 0.1, outerFace - outwardSign * 0.13),
        topY,
        endExtent,
      ));
  }
  function buildZWallLouvre(
    wallPosition,
    outwardSign,
    startExtent,
    endExtent,
    bottomY,
    topY,
    slatTilt = 0.25,
    slatSpacing = 0.45,
    slatDepth = 0.26,
  ) {
    let slatCount = Math.max(1, Math.floor((topY - bottomY - 0.1) / slatSpacing));
    for (let slatIndex = 0; slatIndex <= slatCount; slatIndex++) {
      let slatY = bottomY + 0.08 + ((topY - bottomY - 0.16) * slatIndex) / slatCount;
      addBox(
        steelMaterial,
        endExtent - startExtent,
        0.018,
        slatDepth,
        (startExtent + endExtent) / 2,
        slatY,
        wallPosition - outwardSign * 0.06,
        { r: [outwardSign * slatTilt, 0, 0] },
      );
    }
    for (let postX of [startExtent + 0.03, endExtent - 0.03, (startExtent + endExtent) / 2])
      addSlab(
        steelMaterial,
        postX - 0.03,
        bottomY,
        wallPosition - outwardSign * 0.2,
        postX + 0.03,
        topY,
        wallPosition + outwardSign * 0.06,
      );
    addSlab(
      steelMaterial,
      startExtent,
      bottomY - 0.05,
      wallPosition - outwardSign * 0.2,
      endExtent,
      bottomY,
      wallPosition + outwardSign * 0.07,
    );
    addSlab(
      steelMaterial,
      startExtent,
      topY,
      wallPosition - outwardSign * 0.2,
      endExtent,
      topY + 0.05,
      wallPosition + outwardSign * 0.07,
    );
  }
  function buildXWallLouvre(
    wallPosition,
    outwardSign,
    startExtent,
    endExtent,
    bottomY,
    topY,
    slatTilt = 0.5,
    slatSpacing = 0.45,
    slatDepth = 0.26,
  ) {
    let slatCount = Math.max(1, Math.floor((topY - bottomY - 0.1) / slatSpacing));
    for (let slatIndex = 0; slatIndex <= slatCount; slatIndex++) {
      let slatY = bottomY + 0.08 + ((topY - bottomY - 0.16) * slatIndex) / slatCount;
      addBox(
        steelMaterial,
        slatDepth,
        0.018,
        endExtent - startExtent,
        wallPosition - outwardSign * 0.06,
        slatY,
        (startExtent + endExtent) / 2,
        { r: [0, 0, -outwardSign * slatTilt] },
      );
    }
    for (let postZ of [startExtent + 0.03, endExtent - 0.03, (startExtent + endExtent) / 2])
      addSlab(
        steelMaterial,
        wallPosition - outwardSign * 0.2,
        bottomY,
        postZ - 0.03,
        wallPosition + outwardSign * 0.06,
        topY,
        postZ + 0.03,
      );
    addSlab(
      steelMaterial,
      wallPosition - outwardSign * 0.2,
      bottomY - 0.05,
      startExtent,
      wallPosition + outwardSign * 0.07,
      bottomY,
      endExtent,
    );
    addSlab(
      steelMaterial,
      wallPosition - outwardSign * 0.2,
      topY,
      startExtent,
      wallPosition + outwardSign * 0.07,
      topY + 0.05,
      endExtent,
    );
  }
  let louvreBottomY = 5.45,
    louvreTopY = 6.8;
  for (let bayIndex = 0; bayIndex < shedWallFrameXs.length - 1; bayIndex++) {
    let frameX = shedWallFrameXs[bayIndex],
      nextFrameX = shedWallFrameXs[bayIndex + 1];
    if (bayIndex === 2) {
      buildZWallPanel(southWallZ, 1, frameX, shedSouthDoor.x0, 0, eaveHeight);
      buildZWallPanel(southWallZ, 1, shedSouthDoor.x1, nextFrameX, 0, eaveHeight);
      buildZWallPanel(southWallZ, 1, shedSouthDoor.x0, shedSouthDoor.x1, shedSouthDoor.h, eaveHeight);
    } else {
      buildZWallPanel(southWallZ, 1, frameX, nextFrameX, 0, louvreBottomY - 0.05);
      buildZWallPanel(southWallZ, 1, frameX, nextFrameX, louvreTopY + 0.05, eaveHeight);
      buildZWallLouvre(southWallZ, 1, frameX + 0.15, nextFrameX - 0.15, louvreBottomY, louvreTopY);
    }
  }
  buildZWallPanel(northWallZ, -1, westWallX, eastWallX, 0, eaveHeight);
  addSlab(
    interiorMaterial('paint_grey'),
    6.2,
    floorHeight,
    northWallZ + wallThickness,
    7.2,
    2.1,
    northWallZ + wallThickness + 0.04,
  );
  addSlab(material('paint_grey'), 6.2, 0, northWallZ - 0.09, 7.2, 2.1, northWallZ - 0.05);
  buildXWallPanel(westWallX, -1, northWallZ, southWallZ, 0, eaveHeight);
  buildXWallPanel(eastWallX, 1, northWallZ, shedEastOpening.z0, 0, louvreBottomY - 0.05);
  let smallWindow = { z0: -15.55, z1: -13.35, y0: 3.3 };
  buildXWallPanel(eastWallX, 1, shedEastOpening.z1, smallWindow.z0, 0, louvreBottomY - 0.05);
  buildXWallPanel(eastWallX, 1, smallWindow.z1, southWallZ, 0, louvreBottomY - 0.05);
  buildXWallPanel(eastWallX, 1, smallWindow.z0, smallWindow.z1, 0, smallWindow.y0);
  addBox(roofMaterial, 0.03, 1.5, 1.05, eastWallX + 0.2, smallWindow.y0 - 0.55, smallWindow.z0 + 0.5, {
    r: [0.25, 0.1, -0.22],
  });
  addBox(roofMaterial, 1, 0.03, 2, eastWallX + 1.3, 0.05, smallWindow.z0 + 1.6, { r: [0.02, 0.5, 0.03] });
  for (let windowEdgeZ of [smallWindow.z0, smallWindow.z1])
    addSlab(
      galvanizedSteelMaterial,
      eastWallX - 0.16,
      smallWindow.y0,
      windowEdgeZ - 0.03,
      eastWallX - 0.1,
      louvreBottomY - 0.05,
      windowEdgeZ + 0.03,
    );
  buildXWallPanel(eastWallX, 1, shedEastOpening.z0, shedEastOpening.z1, shedEastOpening.h, louvreBottomY - 0.05);
  buildXWallPanel(eastWallX, 1, northWallZ, southWallZ, louvreTopY + 0.05, eaveHeight);
  for (let [startExtent, endExtent] of [
    [northWallZ + 0.3, -22.45],
    [-22.15, -16.85],
    [-16.55, southWallZ - 0.3],
  ])
    buildXWallLouvre(eastWallX, 1, startExtent, endExtent, louvreBottomY, louvreTopY);
  let roofVentSpec = { y: 8.02, r: 0.56 };
  function buildGableWall(wallX, outwardSign, withVentHole) {
    let addRoofLayer = (layerThickness, layerMaterial, outwardOffset) => {
      let gableShape = new THREE.Shape();
      if (
        (gableShape.moveTo(-(southWallZ + 0.05), eaveHeight - 0.02),
        gableShape.lineTo(-ridgeZ, ridgeHeight),
        gableShape.lineTo(-(northWallZ - 0.05), eaveHeight - 0.02),
        gableShape.closePath(),
        withVentHole)
      ) {
        let ventHole = new THREE.Path();
        ventHole.absarc(-ridgeZ, roofVentSpec.y, roofVentSpec.r, 0, Math.PI * 2, true);
        gableShape.holes.push(ventHole);
      }
      let roofGeometry = new THREE.ExtrudeGeometry(gableShape, {
        depth: layerThickness,
        bevelEnabled: false,
        curveSegments: 20,
      });
      roofGeometry.rotateY(Math.PI / 2);
      roofGeometry.translate(wallX + outwardOffset, 0, 0);
      addMesh(roofGeometry, layerMaterial);
    };
    addRoofLayer(0.04, roofMaterial, outwardSign > 0 ? 0.02 : -0.06);
    addRoofLayer(0.03, roofInteriorMaterial, outwardSign > 0 ? -0.13 : 0.1);
  }
  buildGableWall(eastWallX, 1, true);
  buildGableWall(westWallX, -1, false);
  addCollisionBox(westWallX, 0, southWallZ - wallThickness, shedSouthDoor.x0, eaveHeight, southWallZ + 0.06, 'metal');
  addCollisionBox(shedSouthDoor.x1, 0, southWallZ - wallThickness, eastWallX, eaveHeight, southWallZ + 0.06, 'metal');
  addCollisionBox(
    shedSouthDoor.x0,
    shedSouthDoor.h - 0.5,
    southWallZ - 0.6,
    shedSouthDoor.x1,
    eaveHeight,
    southWallZ + 0.06,
    'metal',
  );
  addCollisionBox(westWallX, 0, northWallZ - 0.06, eastWallX, eaveHeight, northWallZ + wallThickness, 'metal');
  addCollisionBox(westWallX - 0.06, 0, northWallZ, westWallX + wallThickness, ridgeHeight, southWallZ, 'metal');
  addCollisionBox(eastWallX - wallThickness, 0, northWallZ, eastWallX + 0.06, ridgeHeight, shedEastOpening.z0, 'metal');
  addCollisionBox(eastWallX - wallThickness, 0, shedEastOpening.z1, eastWallX + 0.06, ridgeHeight, -15.55, 'metal');
  addCollisionBox(eastWallX - wallThickness, 0, -13.35, eastWallX + 0.06, ridgeHeight, southWallZ, 'metal');
  addCollisionBox(eastWallX - wallThickness, 0, -15.55, eastWallX + 0.06, 3.3, -13.35, 'metal');
  addCollisionBox(eastWallX - wallThickness, 5.4, -15.55, eastWallX + 0.06, ridgeHeight, -13.35, 'metal');
  addCollisionBox(
    eastWallX - wallThickness,
    shedEastOpening.h,
    shedEastOpening.z0,
    eastWallX + 0.06,
    ridgeHeight,
    shedEastOpening.z1,
    'metal',
  );
  let skylightPanels = [],
    bayWidth = (eastWallX - westWallX + 0.6) / shedRoofBays,
    westRoofEdgeX = westWallX - 0.3;
  for (let side of ['S', 'N']) {
    let slopeSign = side === 'S' ? 1 : -1,
      pitchRotation = [slopeSign * roofPitch, 0, 0],
      slopeCosine = Math.cos(roofPitch),
      slopeSineZ = slopeSign * Math.sin(roofPitch);
    for (let panelIndex = 0; panelIndex < 4; panelIndex++) {
      let startFraction = shedRoofPanelFractions[panelIndex],
        endFraction = shedRoofPanelFractions[panelIndex + 1],
        midFraction = (startFraction + endFraction) / 2,
        panelLength = (endFraction - startFraction) * roofSlopeLength,
        panelZ = ridgeZ + slopeSign * halfDepth * (1 - midFraction),
        panelY = eaveHeight + roofRise * midFraction,
        leakBayIndex = 0;
      for (; leakBayIndex < shedRoofBays; ) {
        if (shedRoofLeaks.some((leak) => leak[0] === side && leak[1] === panelIndex && leak[2] === leakBayIndex)) {
          leakBayIndex++;
          continue;
        }
        let leakRunEnd = leakBayIndex;
        for (
          ;
          leakRunEnd + 1 < shedRoofBays &&
          !shedRoofLeaks.some((leak) => leak[0] === side && leak[1] === panelIndex && leak[2] === leakRunEnd + 1);
        )
          leakRunEnd++;
        let runStartX = westRoofEdgeX + leakBayIndex * bayWidth,
          runEndX = westRoofEdgeX + (leakRunEnd + 1) * bayWidth,
          runMidX = (runStartX + runEndX) / 2;
        addBox(
          roofMaterial,
          runEndX - runStartX,
          0.04,
          panelLength + 0.02,
          runMidX,
          panelY + slopeCosine * 0.03,
          panelZ + slopeSineZ * 0.03,
          { r: pitchRotation },
        );
        addBox(
          roofInteriorMaterial,
          runEndX - runStartX,
          0.02,
          panelLength + 0.02,
          runMidX,
          panelY - slopeCosine * 0.02,
          panelZ - slopeSineZ * 0.02,
          { r: pitchRotation },
        );
        let innerEdgeZ = ridgeZ + slopeSign * halfDepth * (1 - startFraction),
          outerEdgeZ = ridgeZ + slopeSign * halfDepth * (1 - endFraction);
        addCollisionBox(
          Math.max(runStartX, westWallX - 0.3),
          eaveHeight + roofRise * Math.max(0, startFraction) - 0.05,
          Math.min(innerEdgeZ, outerEdgeZ),
          runEndX,
          eaveHeight + roofRise * endFraction + 0.08,
          Math.max(innerEdgeZ, outerEdgeZ),
          'metal',
          { noNav: true },
        );
        leakBayIndex = leakRunEnd + 1;
      }
    }
    for (let leak of shedRoofLeaks)
      if (leak[0] === side) {
        let leakStartFraction = shedRoofPanelFractions[leak[1]],
          leakEndFraction = shedRoofPanelFractions[leak[1] + 1],
          leakStartX = westRoofEdgeX + leak[2] * bayWidth,
          leakMidFraction = (leakStartFraction + leakEndFraction) / 2,
          leakZ = ridgeZ + slopeSign * halfDepth * (1 - leakMidFraction),
          leakY = eaveHeight + roofRise * leakMidFraction;
        skylightPanels.push({
          x: leakStartX + bayWidth / 2,
          y: leakY,
          z: leakZ,
          w: bayWidth,
          d: (leakEndFraction - leakStartFraction) * halfDepth,
        });
        kit.decal('leak_stain', 1.9, leakStartX + bayWidth / 2 + 0.2, floorHeight + 0.004, leakZ, 'y+', leak[2] * 1.7);
        addBox(
          galvanizedSteelMaterial,
          0.05,
          0.05,
          (leakEndFraction - leakStartFraction) * roofSlopeLength,
          leakStartX + 0.02,
          leakY - slopeCosine * 0.06,
          leakZ - slopeSineZ * 0.06,
          { r: pitchRotation },
        );
        addBox(
          galvanizedSteelMaterial,
          0.05,
          0.05,
          (leakEndFraction - leakStartFraction) * roofSlopeLength,
          leakStartX + bayWidth - 0.02,
          leakY - slopeCosine * 0.06,
          leakZ - slopeSineZ * 0.06,
          { r: pitchRotation },
        );
      }
    for (let purlinFraction of [0.03, 0.2, 0.37, 0.54, 0.71, 0.88, 0.985]) {
      let purlinZ = ridgeZ + slopeSign * halfDepth * (1 - purlinFraction),
        purlinY = eaveHeight + roofRise * purlinFraction;
      addBox(
        galvanizedSteelMaterial,
        eastWallX - westWallX - 0.3,
        0.17,
        0.06,
        (westWallX + eastWallX) / 2,
        purlinY - slopeCosine * 0.13,
        purlinZ - slopeSineZ * 0.13,
        { r: pitchRotation },
      );
    }
    let gutterZ = ridgeZ + slopeSign * (halfDepth + 0.38);
    addSlab(
      steelMaterial,
      westWallX - 0.3,
      eaveHeight - 0.22,
      Math.min(gutterZ, gutterZ + slopeSign * 0.16),
      eastWallX + 0.3,
      eaveHeight - 0.08,
      Math.max(gutterZ, gutterZ + slopeSign * 0.16),
    );
    addSlab(
      steelMaterial,
      westWallX - 0.3,
      eaveHeight - 0.22,
      Math.min(gutterZ - slopeSign * 0.05, gutterZ + slopeSign * 0.21),
      eastWallX + 0.3,
      eaveHeight - 0.19,
      Math.max(gutterZ - slopeSign * 0.05, gutterZ + slopeSign * 0.21),
    );
    for (let frameIndex = 0; frameIndex < shedWallFrameXs.length; frameIndex++) {
      if (side === 'S' && (frameIndex === 2 || frameIndex === 3)) continue;
      let postX = Math.min(eastWallX - 0.5, Math.max(westWallX + 0.5, shedWallFrameXs[frameIndex])) + 0.42,
        columnZ = ridgeZ + slopeSign * (halfDepth + 0.13);
      addCylinder(steelMaterial, 0.055, eaveHeight - 0.4, postX, (eaveHeight - 0.4) / 2 + 0.2, columnZ, { seg: 8 });
      addRod(
        steelMaterial,
        [postX, eaveHeight - 0.2, columnZ],
        [postX, eaveHeight - 0.12, gutterZ + slopeSign * 0.08],
        0.05,
      );
      for (let tieY of [1.6, 3.6, 5.6])
        addBox(steelMaterial, 0.16, 0.04, 0.14, postX, tieY, columnZ - slopeSign * 0.02);
      addRod(steelMaterial, [postX, 0.2, columnZ], [postX + 0.02, 0.06, columnZ + slopeSign * 0.22], 0.055);
    }
  }
  for (let ridgeSideSign of [-1, 1])
    addBox(
      steelMaterial,
      eastWallX - westWallX + 0.7,
      0.03,
      0.34,
      (westWallX + eastWallX) / 2,
      ridgeHeight + 0.03,
      ridgeZ + ridgeSideSign * 0.15,
      { r: [ridgeSideSign * roofPitch, 0, 0] },
    );
  for (let gableEdgeX of [westWallX - 0.31, eastWallX + 0.31])
    for (let slopeSign of [-1, 1])
      addBox(
        steelMaterial,
        0.04,
        0.22,
        roofSlopeLength + 0.4,
        gableEdgeX,
        (eaveHeight + ridgeHeight) / 2 - 0.05,
        ridgeZ + slopeSign * (halfDepth / 2 + 0.1),
        { r: [slopeSign * roofPitch, 0, 0] },
      );
  let bayFaceZs = [southWallZ - wallThickness - 0.24, northWallZ + wallThickness + 0.24];
  for (let frameIndex = 0; frameIndex < shedWallFrameXs.length; frameIndex++) {
    let frameX =
      frameIndex === 0
        ? westWallX + wallThickness + 0.12
        : frameIndex === shedWallFrameXs.length - 1
          ? eastWallX - wallThickness - 0.12
          : shedWallFrameXs[frameIndex];
    for (let faceZ of bayFaceZs) {
      addIbeam(greyPaintMaterial, 'y', eaveHeight - 0.35, frameX, floorHeight + (eaveHeight - 0.35) / 2, faceZ, {
        depth: 0.46,
        width: 0.22,
        depthAxis: 'z',
      });
      addBox(darkSteelMaterial, 0.36, 0.03, 0.62, frameX, floorHeight + 0.015, faceZ);
      addCollisionBox(frameX - 0.12, 0, faceZ - 0.24, frameX + 0.12, eaveHeight, faceZ + 0.24, 'metal');
    }
    for (let slopeSign of [1, -1]) {
      let strutZ = ridgeZ + (slopeSign * halfDepth) / 2 - slopeSign * 0.14,
        strutY = eaveHeight + roofRise / 2 - 0.42;
      addIbeam(greyPaintMaterial, 'z', roofSlopeLength - 0.5, frameX, strutY, strutZ, {
        depth: 0.4,
        width: 0.2,
        depthAxis: 'y',
        r: [slopeSign * roofPitch, 0, 0],
      });
      addBox(
        greyPaintMaterial,
        0.014,
        0.5,
        1.5,
        frameX,
        eaveHeight - 0.55,
        ridgeZ + slopeSign * (halfDepth - wallThickness - 0.9),
        {
          r: [slopeSign * (roofPitch + 0.22), 0, 0],
        },
      );
      addBox(
        greyPaintMaterial,
        0.2,
        0.02,
        1.55,
        frameX,
        eaveHeight - 0.82,
        ridgeZ + slopeSign * (halfDepth - wallThickness - 0.95),
        { r: [slopeSign * (roofPitch + 0.42), 0, 0] },
      );
    }
    addBox(greyPaintMaterial, 0.22, 0.5, 0.03, frameX, ridgeHeight - 0.55, ridgeZ);
  }
  for (let endWallX of [westWallX + wallThickness + 0.12, eastWallX - wallThickness - 0.12])
    for (let postZ of [-22.3, -16.7]) {
      let postHeight = roofHeightAt(postZ) - 0.55;
      addIbeam(greyPaintMaterial, 'y', postHeight, endWallX, floorHeight + postHeight / 2, postZ, {
        depth: 0.3,
        width: 0.18,
        depthAxis: 'x',
      });
      addCollisionBox(endWallX - 0.16, 0, postZ - 0.1, endWallX + 0.16, postHeight, postZ + 0.1, 'metal');
    }
  for (let bayFaceZ of bayFaceZs) {
    let sideSign = bayFaceZ > ridgeZ ? 1 : -1;
    for (let railY of [2.3, 3.7, 5.15]) {
      if (sideSign > 0) {
        addSlab(
          galvanizedSteelMaterial,
          westWallX + 0.3,
          railY - 0.08,
          southWallZ - 0.2,
          shedSouthDoor.x0 - 0.2,
          railY + 0.08,
          southWallZ - 0.14,
        );
        addSlab(
          galvanizedSteelMaterial,
          shedSouthDoor.x1 + 0.2,
          railY - 0.08,
          southWallZ - 0.2,
          eastWallX - 0.3,
          railY + 0.08,
          southWallZ - 0.14,
        );
      } else {
        addSlab(
          galvanizedSteelMaterial,
          westWallX + 0.3,
          railY - 0.08,
          northWallZ + 0.14,
          eastWallX - 0.3,
          railY + 0.08,
          northWallZ + 0.2,
        );
      }
    }
    addBox(
      greyPaintMaterial,
      eastWallX - westWallX - 0.6,
      0.14,
      0.14,
      (westWallX + eastWallX) / 2,
      eaveHeight - 0.25,
      bayFaceZ,
    );
  }
  for (let railX of [westWallX + 0.17, eastWallX - 0.17])
    for (let railY of [2.3, 3.7, 5.15]) {
      if (railX > 0) {
        addSlab(
          galvanizedSteelMaterial,
          railX - 0.03,
          railY - 0.08,
          northWallZ + 0.3,
          railX + 0.03,
          railY + 0.08,
          shedEastOpening.z0 - 0.2,
        );
        addSlab(
          galvanizedSteelMaterial,
          railX - 0.03,
          railY - 0.08,
          shedEastOpening.z1 + 0.2,
          railX + 0.03,
          railY + 0.08,
          southWallZ - 0.3,
        );
      } else {
        addSlab(
          galvanizedSteelMaterial,
          railX - 0.03,
          railY - 0.08,
          northWallZ + 0.3,
          railX + 0.03,
          railY + 0.08,
          southWallZ - 0.3,
        );
      }
    }
  for (let [braceStartX, braceEndX] of [
    [shedWallFrameXs[0] + 0.4, shedWallFrameXs[1]],
    [shedWallFrameXs[4], shedWallFrameXs[5] - 0.4],
  ]) {
    for (let faceZ of bayFaceZs) {
      addRod(galvanizedSteelMaterial, [braceStartX, 1.35, faceZ], [braceEndX, 5.3, faceZ], 0.016);
      addRod(galvanizedSteelMaterial, [braceEndX, 1.35, faceZ + 0.04], [braceStartX, 5.3, faceZ + 0.04], 0.016);
    }
    for (let slopeSign of [1, -1]) {
      let braceZ = ridgeZ + slopeSign * (halfDepth - 0.6),
        braceYOffset = -0.3;
      addRod(
        galvanizedSteelMaterial,
        [braceStartX, eaveHeight + braceYOffset + 0.1, braceZ],
        [braceEndX, ridgeHeight + braceYOffset - 0.1, ridgeZ + slopeSign * 0.3],
        0.014,
      );
      addRod(
        galvanizedSteelMaterial,
        [braceEndX, eaveHeight + braceYOffset + 0.1, braceZ],
        [braceStartX, ridgeHeight + braceYOffset - 0.1, ridgeZ + slopeSign * 0.3],
        0.014,
      );
    }
  }
  {
    let doorFrontZ = southWallZ - wallThickness;
    for (let jambX of [shedSouthDoor.x0 - 0.07, shedSouthDoor.x1 + 0.07]) {
      addSlab(
        darkSteelMaterial,
        jambX - 0.07,
        floorHeight,
        doorFrontZ - 0.16,
        jambX + 0.07,
        shedSouthDoor.h + 0.75,
        southWallZ + 0.07,
      );
      addSlab(
        material('hazard_stripes'),
        jambX - 0.11,
        floorHeight,
        doorFrontZ - 0.2,
        jambX + 0.11,
        1.3,
        southWallZ + 0.1,
        {
          bevel: 0.01,
        },
      );
    }
    addSlab(
      darkSteelMaterial,
      shedSouthDoor.x0 - 0.2,
      shedSouthDoor.h,
      doorFrontZ - 0.1,
      shedSouthDoor.x1 + 0.2,
      shedSouthDoor.h + 0.14,
      southWallZ + 0.08,
    );
    addSlab(
      galvanizedSteelMaterial,
      shedSouthDoor.x0 - 0.25,
      shedSouthDoor.h + 0.78,
      doorFrontZ - 0.72,
      shedSouthDoor.x1 + 0.25,
      shedSouthDoor.h + 0.81,
      doorFrontZ,
    );
    addSlab(
      galvanizedSteelMaterial,
      shedSouthDoor.x0 - 0.25,
      shedSouthDoor.h + 0.3,
      doorFrontZ - 0.72,
      shedSouthDoor.x1 + 0.25,
      shedSouthDoor.h + 0.81,
      doorFrontZ - 0.69,
    );
    for (let hoodSideX of [shedSouthDoor.x0 - 0.24, shedSouthDoor.x1 + 0.24])
      addSlab(
        galvanizedSteelMaterial,
        hoodSideX - 0.012,
        shedSouthDoor.h + 0.05,
        doorFrontZ - 0.72,
        hoodSideX + 0.012,
        shedSouthDoor.h + 0.81,
        doorFrontZ,
      );
    addCylinder(
      roofInteriorMaterial,
      0.3,
      shedSouthDoor.x1 - shedSouthDoor.x0 + 0.3,
      (shedSouthDoor.x0 + shedSouthDoor.x1) / 2,
      shedSouthDoor.h + 0.44,
      doorFrontZ - 0.36,
      { axis: 'x', seg: 18 },
    );
    addCylinder(
      darkSteelMaterial,
      0.05,
      shedSouthDoor.x1 - shedSouthDoor.x0 + 0.46,
      (shedSouthDoor.x0 + shedSouthDoor.x1) / 2,
      shedSouthDoor.h + 0.44,
      doorFrontZ - 0.36,
      { axis: 'x', seg: 8 },
    );
    addSlab(
      roofInteriorMaterial,
      shedSouthDoor.x0 + 0.02,
      shedSouthDoor.h - 0.42,
      doorFrontZ - 0.09,
      shedSouthDoor.x1 - 0.02,
      shedSouthDoor.h + 0.42,
      doorFrontZ - 0.06,
    );
    addSlab(
      material('hazard_stripes'),
      shedSouthDoor.x0 + 0.02,
      shedSouthDoor.h - 0.52,
      doorFrontZ - 0.12,
      shedSouthDoor.x1 - 0.02,
      shedSouthDoor.h - 0.42,
      doorFrontZ - 0.03,
    );
    addSlab(
      darkSteelMaterial,
      shedSouthDoor.x1 + 0.28,
      shedSouthDoor.h + 0.2,
      doorFrontZ - 0.6,
      shedSouthDoor.x1 + 0.7,
      shedSouthDoor.h + 0.7,
      doorFrontZ - 0.15,
      { bevel: 0.02 },
    );
    addRod(
      darkSteelMaterial,
      [shedSouthDoor.x1 + 0.5, shedSouthDoor.h + 0.2, doorFrontZ - 0.3],
      [shedSouthDoor.x1 + 0.5, 1.2, doorFrontZ - 0.3],
      0.008,
    );
    for (let bollardX of [shedSouthDoor.x0 - 0.45, shedSouthDoor.x1 + 0.45])
      kit.place('bollard_post', bollardX, southWallZ + 0.55, 0, { seed: 5 });
  }
  {
    let screenX = eastWallX + 0.12,
      screenStartZ = shedEastOpening.z0 - 0.25,
      screenEndZ = screenStartZ - 5.1;
    addSlab(roofMaterial, screenX, 0.12, screenEndZ, screenX + 0.05, shedEastOpening.h + 0.1, screenStartZ);
    for (let postZ of [screenEndZ, screenStartZ, (screenEndZ + screenStartZ) / 2])
      addSlab(steelMaterial, screenX - 0.02, 0.1, postZ - 0.05, screenX + 0.09, shedEastOpening.h + 0.12, postZ + 0.05);
    for (let railY of [0.14, shedEastOpening.h + 0.08, shedEastOpening.h * 0.5])
      addSlab(steelMaterial, screenX - 0.02, railY - 0.05, screenEndZ, screenX + 0.09, railY + 0.05, screenStartZ);
    addRod(
      steelMaterial,
      [screenX + 0.02, 0.2, screenEndZ + 0.1],
      [screenX + 0.02, shedEastOpening.h, (screenEndZ + screenStartZ) / 2],
      0.02,
    );
    addRod(
      steelMaterial,
      [screenX + 0.02, 0.2, screenStartZ - 0.1],
      [screenX + 0.02, shedEastOpening.h, (screenEndZ + screenStartZ) / 2],
      0.02,
    );
    addSlab(
      darkSteelMaterial,
      screenX - 0.04,
      shedEastOpening.h + 0.16,
      screenEndZ - 0.2,
      screenX + 0.12,
      shedEastOpening.h + 0.3,
      shedEastOpening.z1 + 0.3,
    );
    addSlab(
      darkSteelMaterial,
      eastWallX - wallThickness - 0.02,
      floorHeight,
      shedEastOpening.z0 - 0.12,
      eastWallX + 0.08,
      shedEastOpening.h + 0.1,
      shedEastOpening.z0,
    );
    addSlab(
      darkSteelMaterial,
      eastWallX - wallThickness - 0.02,
      floorHeight,
      shedEastOpening.z1,
      eastWallX + 0.08,
      shedEastOpening.h + 0.1,
      shedEastOpening.z1 + 0.12,
    );
    addSlab(
      darkSteelMaterial,
      eastWallX - wallThickness - 0.02,
      shedEastOpening.h,
      shedEastOpening.z0 - 0.12,
      eastWallX + 0.08,
      shedEastOpening.h + 0.12,
      shedEastOpening.z1 + 0.12,
    );
    for (let stripeZ of [shedEastOpening.z0 - 0.06, shedEastOpening.z1 + 0.06])
      addSlab(
        material('hazard_stripes'),
        eastWallX - wallThickness - 0.05,
        floorHeight,
        stripeZ - 0.1,
        eastWallX + 0.1,
        1.3,
        stripeZ + 0.1,
        { bevel: 0.01 },
      );
    addCollisionBox(screenX - 0.05, 0, screenEndZ, screenX + 0.12, shedEastOpening.h + 0.3, screenStartZ, 'metal');
    kit.place('bollard_post', eastWallX + 0.6, shedEastOpening.z0 - 0.4, 0, { seed: 6 });
  }
  let roofFan = new THREE.Group();
  roofFan.position.set(eastWallX - 0.05, roofVentSpec.y, ridgeZ);
  roofFan.userData.noMerge = true;
  {
    let outerRingGeometry = new THREE.TorusGeometry(roofVentSpec.r + 0.02, 0.05, 8, 28);
    outerRingGeometry.rotateY(Math.PI / 2);
    addMesh(outerRingGeometry, steelMaterial, { p: [eastWallX + 0.04, roofVentSpec.y, ridgeZ] });
    let innerRingGeometry = new THREE.TorusGeometry(roofVentSpec.r + 0.02, 0.035, 6, 28);
    innerRingGeometry.rotateY(Math.PI / 2);
    addMesh(innerRingGeometry, galvanizedSteelMaterial, { p: [eastWallX - 0.16, roofVentSpec.y, ridgeZ] });
    for (let bladeAngle of [0.4, 0.4 + Math.PI / 2])
      addRod(
        steelMaterial,
        [
          eastWallX + 0.1,
          roofVentSpec.y - Math.sin(bladeAngle) * roofVentSpec.r,
          ridgeZ - Math.cos(bladeAngle) * roofVentSpec.r,
        ],
        [
          eastWallX + 0.1,
          roofVentSpec.y + Math.sin(bladeAngle) * roofVentSpec.r,
          ridgeZ + Math.cos(bladeAngle) * roofVentSpec.r,
        ],
        0.012,
      );
    for (let spokeAngle of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3])
      addRod(
        galvanizedSteelMaterial,
        [
          eastWallX - 0.18,
          roofVentSpec.y + Math.sin(spokeAngle) * roofVentSpec.r,
          ridgeZ + Math.cos(spokeAngle) * roofVentSpec.r,
        ],
        [eastWallX - 0.18, roofVentSpec.y, ridgeZ],
        0.014,
      );
    addCylinder(darkSteelMaterial, 0.13, 0.26, eastWallX - 0.22, roofVentSpec.y, ridgeZ, { axis: 'x', seg: 12 });
    let bladeMaterial = interiorMaterial('steel_worn');
    for (let bladeIndex = 0; bladeIndex < 5; bladeIndex++) {
      let bladeGeometry = boxGeometry(0.012, 0.42, 0.2);
      bladeGeometry.rotateY(0.5);
      bladeGeometry.translate(0, 0.3, 0);
      bladeGeometry.rotateX((bladeIndex / 5) * Math.PI * 2);
      let bladeMesh = new THREE.Mesh(bladeGeometry, bladeMaterial);
      bladeMesh.castShadow = true;
      bladeMesh.receiveShadow = true;
      roofFan.add(bladeMesh);
    }
    let hubMesh = new THREE.Mesh(cylinderGeometry(0.1, 0.1, 0.1, 12).rotateZ(Math.PI / 2), darkSteelMaterial);
    hubMesh.castShadow = true;
    roofFan.add(hubMesh);
    kit.dynRoot.add(roofFan);
  }
  let warningLampMaterial = game.mats.emissive(16757864, 7),
    lampShadeMaterial = interiorMaterial('aluminium'),
    lampSpots = [];
  for (let lampX of [-15.4, -23.6])
    for (let lampZ of [-13.6, -8.5, -3.5, 2.6, 8.6]) (lampX < -20 && lampZ < -10) || lampSpots.push([lampZ, lampX]);
  for (let [lampX, lampZ] of lampSpots) {
    let rodTopY = roofHeightAt(lampZ) - 0.3,
      shadeBottomY = 6.05;
    addRod(darkSteelMaterial, [lampX, rodTopY, lampZ], [lampX, shadeBottomY + 0.3, lampZ], 0.012, { cast: false });
    addCylinder(lampShadeMaterial, 0.33, 0.3, lampX, shadeBottomY + 0.15, lampZ, { rTop: 0.09, seg: 14 });
    addCylinder(darkSteelMaterial, 0.09, 0.14, lampX, shadeBottomY + 0.37, lampZ, { seg: 10 });
    addCylinder(warningLampMaterial, 0.24, 0.02, lampX, shadeBottomY + 0.02, lampZ, {
      seg: 14,
      cast: false,
      recv: false,
    });
  }
  let interiorLights = [];
  for (let [lightX, lightZ] of [
    [-8.5, -15.4],
    [2.6, -15.4],
    [-3.5, -23.6],
    [8.6, -23.6],
  ]) {
    let interiorLight = new THREE.PointLight(16761994, 34, 13, 2);
    interiorLight.position.set(lightX, 5.75, lightZ);
    interiorLight.castShadow = false;
    kit.dynRoot.add(interiorLight);
    interiorLights.push(interiorLight);
  }
  {
    let officeWestX = westWallX + wallThickness + 0.02,
      officeEastX = -10.25,
      officeNorthZ = northWallZ + wallThickness + 0.02,
      officeSouthZ = -23.75;
    addSlab(interiorMaterial('diamond_plate'), officeWestX, 2.6 - 0.1, officeNorthZ, officeEastX, 2.6, officeSouthZ);
    for (let joistX of [officeWestX + 0.1, -13, officeEastX - 0.08])
      addSlab(greyPaintMaterial, joistX - 0.07, 2.6 - 0.3, officeNorthZ, joistX + 0.07, 2.6 - 0.1, officeSouthZ);
    for (let [postX, postZ] of [
      [officeEastX - 0.08, officeSouthZ - 0.08],
      [officeEastX - 0.08, officeNorthZ + 0.3],
      [-13, officeSouthZ - 0.08],
    ]) {
      addBox(greyPaintMaterial, 0.14, 2.6 - 0.1, 0.14, postX, (2.6 - 0.1) / 2, postZ, { bevel: 0.01 });
      addCollisionBox(postX - 0.08, 0, postZ - 0.08, postX + 0.08, 2.6, postZ + 0.08, 'metal', { noNav: true });
    }
    let whiteWallMaterial = interiorMaterial('paint_white'),
      glassMaterial = material('glass_dirty'),
      westFaceX = officeWestX + 0.05,
      eastFaceX = officeEastX - 0.05,
      northFaceZ = officeNorthZ + 0.05,
      southFaceZ = officeSouthZ - 0.05,
      officeRoofY = 5,
      addOfficeWallSlab = (wallX, wallTopY, wallMaterial, thickness = 0.07) => {
        addSlab(wallMaterial, westFaceX, wallX, southFaceZ - thickness, eastFaceX, wallTopY, southFaceZ);
        addSlab(wallMaterial, eastFaceX - thickness, wallX, northFaceZ, eastFaceX, wallTopY, southFaceZ - thickness);
      };
    addOfficeWallSlab(2.6, 3.5, whiteWallMaterial);
    addOfficeWallSlab(4.45, officeRoofY, whiteWallMaterial);
    addOfficeWallSlab(3.5, 4.45, glassMaterial, 0.02);
    for (let mullionZ of [westFaceX + 0.04, -14.2, -12.9, -11.75, eastFaceX - 0.04])
      addSlab(whiteWallMaterial, mullionZ - 0.04, 3.5, southFaceZ - 0.07, mullionZ + 0.04, 4.45, southFaceZ);
    for (let mullionX of [northFaceZ + 0.04, -26.3, -25, southFaceZ - 0.04])
      addSlab(whiteWallMaterial, eastFaceX - 0.07, 3.5, mullionX - 0.04, eastFaceX, 4.45, mullionX + 0.04);
    addSlab(interiorMaterial('paint_grey'), -11.65, 2.6, southFaceZ - 0.01, -10.75, 4.6, southFaceZ + 0.03);
    addSlab(
      whiteWallMaterial,
      westFaceX,
      officeRoofY,
      northFaceZ,
      eastFaceX + 0.1,
      officeRoofY + 0.08,
      southFaceZ + 0.1,
    );
    addSlab(
      interiorMaterial('wood_dark'),
      westFaceX + 0.2,
      3.3,
      northFaceZ + 0.3,
      eastFaceX - 0.3,
      3.36,
      northFaceZ + 1,
    );
    addSlab(darkSteelMaterial, -13.4, 3.36, northFaceZ + 0.5, -12.7, 3.8, northFaceZ + 0.56);
    addBox(game.mats.emissive(13624063, 2.4), 1.2, 0.04, 0.14, -13, officeRoofY - 0.05, -25.8, {
      cast: false,
      recv: false,
    });
    addBox(game.mats.emissive(10473727, 1.6), 0.6, 0.36, 0.01, -13.05, 3.6, northFaceZ + 0.59, {
      cast: false,
      recv: false,
    });
    addCollisionBox(westFaceX, 2.6 - 0.12, northFaceZ, eastFaceX, officeRoofY + 0.08, southFaceZ, 'metal', {
      noNav: true,
    });
    addCollisionBox(officeWestX, 2.6 - 0.12, officeNorthZ, officeEastX, 2.6, officeSouthZ, 'metal', { noNav: true });
    let catwalkZ = officeSouthZ + 0.6;
    kit.catwalk(-14.25, catwalkZ, 0, 2.6 - 0.05, { seed: 2 }, [false, true]);
    kit.catwalk(-11.25, catwalkZ, 0, 2.6 - 0.05, { seed: 3 }, [false, true]);
    for (let supportX of [-15.6, -12.75, -9.85])
      addBox(greyPaintMaterial, 0.1, 2.6 - 0.12, 0.1, supportX, (2.6 - 0.12) / 2, catwalkZ + 0.5, { bevel: 0.01 });
    addSlab(greyPaintMaterial, -15.75, 2.6 - 0.26, catwalkZ + 0.44, -9.75, 2.6 - 0.12, catwalkZ + 0.56);
    kit.stairs(-8.25, catwalkZ, Math.PI, 0, { seed: 4 });
    kit.metalRects.push([officeWestX, officeNorthZ, -6.7, catwalkZ + 0.6]);
  }
  {
    let benchBackZ = southWallZ - wallThickness - 0.05,
      benchFrontZ = benchBackZ - 0.75;
    addSlab(interiorMaterial('wood_dark'), 1.6, 0.88, benchFrontZ, 5, 0.94, benchBackZ, { bevel: 0.012 });
    for (let legX of [1.6 + 0.06, 5 - 0.06, (1.6 + 5) / 2])
      for (let legZ of [benchFrontZ + 0.06, benchBackZ - 0.06])
        addBox(darkSteelMaterial, 0.05, 0.86, 0.05, legX, floorHeight + 0.43, legZ);
    addSlab(darkSteelMaterial, 1.6 + 0.04, 0.2, benchFrontZ + 0.06, 5 - 0.04, 0.23, benchBackZ - 0.04);
    addSlab(interiorMaterial('paint_grey'), 1.6 + 0.1, 0.55, benchFrontZ + 0.04, 1.6 + 1.3, 0.86, benchBackZ - 0.05, {
      bevel: 0.01,
    });
    addSlab(interiorMaterial('wood_pallet'), 1.6, 1.25, benchBackZ - 0.02, 5, 2.3, benchBackZ + 0.01);
    for (let pegIndex = 0; pegIndex < 7; pegIndex++)
      addRod(
        galvanizedSteelMaterial,
        [1.6 + 0.3 + pegIndex * 0.42, 1.5 + (pegIndex % 3) * 0.12, benchBackZ - 0.04],
        [1.6 + 0.3 + pegIndex * 0.42, 2.05 + (pegIndex % 2) * 0.1, benchBackZ - 0.04],
        0.012 + (pegIndex % 2) * 0.006,
        { cast: false },
      );
    addBox(darkSteelMaterial, 0.16, 0.14, 0.3, 5 - 0.5, 1.01, benchFrontZ + 0.2, { bevel: 0.015 });
    addBox(galvanizedSteelMaterial, 0.03, 0.03, 0.34, 5 - 0.5, 1.1, benchFrontZ + 0.12);
    addBox(interiorMaterial('paint_red'), 0.45, 0.22, 0.24, 1.6 + 1.9, 1.05, benchFrontZ + 0.35, {
      bevel: 0.02,
      r: [0, 0.3, 0],
    });
    addSlab(darkSteelMaterial, 1.6, 2.5, benchBackZ - 0.3, 5, 2.53, benchBackZ);
    addBox(game.mats.emissive(16773328, 3), 5 - 1.6 - 0.4, 0.03, 0.1, (1.6 + 5) / 2, 2.48, benchBackZ - 0.18, {
      cast: false,
      recv: false,
    });
    addCollisionBox(1.6, 0, benchFrontZ, 5, 0.94, benchBackZ, 'wood');
  }
  {
    for (let sideSign of [-1, 1]) {
      let legX = -11.6 + (sideSign * 2.6) / 2;
      addRod(interiorMaterial('paint_yellow'), [legX, floorHeight, -17.6 - 0.9], [legX, 3.3, -17.6], 0.045);
      addRod(interiorMaterial('paint_yellow'), [legX, floorHeight, -17.6 + 0.9], [legX, 3.3, -17.6], 0.045);
      addRod(interiorMaterial('paint_yellow'), [legX, 1, -17.6 - 0.62], [legX, 1, -17.6 + 0.62], 0.03);
      for (let footZ of [-17.6 - 0.9, -17.6 + 0.9])
        addCylinder(darkSteelMaterial, 0.07, 0.1, legX, floorHeight + 0.05, footZ, { axis: 'x', seg: 8 });
    }
    addIbeam(interiorMaterial('paint_yellow'), 'x', 2.6 + 0.5, -11.6, 3.3 + 0.1, -17.6, { depth: 0.22, width: 0.14 });
    addBox(darkSteelMaterial, 0.3, 0.26, 0.24, -11.6 + 0.2, 3.3 - 0.14, -17.6, { bevel: 0.02 });
    addRod(galvanizedSteelMaterial, [-11.6 + 0.2, 3.3 - 0.26, -17.6], [-11.6 + 0.2, 1.75, -17.6], 0.012);
    addRod(galvanizedSteelMaterial, [-11.6 + 0.32, 3.3 - 0.26, -17.6], [-11.6 + 0.34, 2.2, -17.6 + 0.02], 0.008);
    addBox(darkSteelMaterial, 0.85, 0.5, 0.55, -11.6 + 0.2, 1.42, -17.6, { bevel: 0.03, r: [0, 0.2, 0.05] });
    addBox(interiorMaterial('steel_worn'), 0.7, 0.16, 0.42, -11.6 + 0.2, 1.74, -17.6, {
      bevel: 0.02,
      r: [0, 0.2, 0.05],
    });
    addCylinder(interiorMaterial('steel_bare'), 0.16, 0.12, -11.6 - 0.28, 1.4, -17.6 - 0.08, { axis: 'x', seg: 12 });
    addCollisionBox(-11.6 - 2.6 / 2 - 0.1, 0, -17.6 - 0.35, -11.6 + 2.6 / 2 + 0.1, 1.9, -17.6 + 0.35, 'metal');
  }
  let quarterTurn = Math.PI / 2,
    placeProp = (propName, propX, propZ, propYaw, propY, options = floorHeight, unusedOptions) =>
      kit.place(propName, propX, propZ, propYaw, propY, options, unusedOptions);
  for (let rackX of [-8.4, -5.6, -2.8, 2.8, 5.6, 8.4])
    placeProp('shelf_rack', rackX, northWallZ + wallThickness + 0.62, 0, { seed: Math.round(rackX * 7 + 90) });
  for (let rackX of [2.8, 5.6, 8.4]) placeProp('shelf_rack', rackX, -23.45, 0, { seed: Math.round(rackX * 5 + 40) });
  return (
    placeProp('pallet_stack', 0, -26.9, 0.1, { seed: 3 }),
    placeProp('cardboard_boxes', -0.05, -26.9, 0.5, { seed: 4 }, floorHeight + 1.15, { noCol: true }),
    placeProp('crate_stack', 2.9, -15.9, 0.12, { seed: 11 }),
    placeProp('crate_wood', 4.15, -16.3, -0.25, { seed: 12 }),
    placeProp('pallet_stack', 2, -17.3, 1.45, { seed: 13 }),
    placeProp('ibc_tote', 6.9, -19.6, 0.1, { seed: 14 }),
    placeProp('barrel', 7.9, -18.5, 0, { seed: 15, color: 'blue' }),
    placeProp('barrel', 6, -18.4, 0.6, { seed: 16, color: 'red' }),
    placeProp('ibc_tote', -7.6, -16.4, -0.08, { seed: 17 }),
    placeProp('barrel', -8.6, -15.3, 0, { seed: 18 }),
    placeProp('barrel', -7.9, -15, 0.9, { seed: 19, color: 'yellow' }),
    placeProp('sandbags', 10.2, -16.4, quarterTurn + 0.05, { seed: 20 }),
    placeProp('forklift', 8.3, -13.9, 2.75, { seed: 21 }),
    placeProp('toolbox_cart', 6, -12.2, 0.15, { seed: 22 }),
    placeProp('gas_cylinders', 10.9, -11.9, 0, { seed: 23 }),
    placeProp('tarp_cargo', -13.2, -13.2, 0.12, { seed: 24 }),
    placeProp('tire_stack', -15, -15.6, 0, { seed: 25 }),
    placeProp('tire_stack', -14.9, -16.6, 0.4, { seed: 26 }),
    placeProp('cardboard_boxes', -14.6, -26.6, 0.2, { seed: 27 }),
    placeProp('crate_wood', -12.4, -26.9, -0.1, { seed: 28 }),
    placeProp('barrel', -10.9, -27, 0, { seed: 29, color: 'green' }),
    placeProp('crate_wood', -14.7, -24.6, 0.3, { seed: 30 }),
    placeProp('jerry_can', -9.3, -12, 0.4, { seed: 31 }),
    placeProp('jerry_can', -9.7, -12.1, 1.2, { seed: 32 }),
    placeProp('pallet', 10.6, -13.6, 0.2, { seed: 33 }),
    placeProp('cardboard_boxes', 10.6, -13.6, 0.3, { seed: 34 }, 0.17),
    placeProp('traffic_cone', -6.6, -12.2, 0, { seed: 35 }),
    placeProp('traffic_cone', -0.4, -12.3, 0, { seed: 36 }),
    kit.tube(
      interiorMaterial('rubber'),
      [
        [1.7, 0.9, -11.9],
        [1.4, 0.4, -12.3],
        [1.2, 0.06, -13.2],
        [2.4, 0.055, -14],
        [1, 0.055, -14.9],
        [-0.8, 0.055, -14.4],
        [-1.6, 0.055, -15.6],
      ],
      0.018,
      { cast: false },
    ),
    addSlab(darkSteelMaterial, 7.2, floorHeight, -14.6, 8.4, floorHeight + 0.04, -13.6),
    kit.decal('oil_stain', 2.2, 7.6, floorHeight + 0.004, -15.2, 'y+', 0.6),
    kit.decal('oil_stain', 1.6, -3.8, floorHeight + 0.004, -13.6, 'y+', 2.1),
    kit.decal('hazard_voltage', 0.5, -1.25, 1.9, southWallZ - wallThickness - 0.142, 'z-'),
    kit.decal('caution_stripes', 2.4, -3.5, floorHeight + 0.004, -11.9, 'y+', 0),
    {
      fan: roofFan,
      lights: interiorLights,
      skylights: skylightPanels,
      relayPos: new THREE.Vector3(-2, floorHeight, -19.5),
      update(spin) {
        roofFan.rotation.x += spin * 1.7;
      },
    }
  );
}
function addYardPropGroup(kit, parent, propX, propYaw, propY = 0) {
  let group = new THREE.Group();
  return (group.position.set(parent, propY, propX), (group.rotation.y = propYaw), kit.staticRoot.add(group), group);
}
function addBoxPart(
  kit,
  parent,
  materialOrName,
  width,
  height,
  depth,
  positionX,
  positionY,
  positionZ,
  bevel = 0,
  rotation = null,
) {
  let mesh = createMesh(
    bevel ? beveledBoxGeometry(width, height, depth, bevel) : boxGeometry(width, height, depth),
    typeof materialOrName == 'string' ? kit.M(materialOrName) : materialOrName,
  );
  return (
    mesh.position.set(positionX, positionY, positionZ),
    rotation && mesh.rotation.set(rotation[0], rotation[1], rotation[2]),
    parent.add(mesh),
    mesh
  );
}
function addCylinderPart(
  kit,
  parent,
  materialOrName,
  radius,
  height,
  positionX,
  positionY,
  positionZ,
  rotation = null,
  segments = 8,
) {
  let mesh = createMesh(
    cylinderGeometry(radius, radius, height, segments),
    typeof materialOrName == 'string' ? kit.M(materialOrName) : materialOrName,
  );
  return (
    mesh.position.set(positionX, positionY, positionZ),
    rotation && mesh.rotation.set(rotation[0], rotation[1], rotation[2]),
    parent.add(mesh),
    mesh
  );
}
function addYawedCollider(kit, centerX, centerZ, yaw, width, depth, height, material = 'metal', baseY = 0) {
  let cosYaw = Math.abs(Math.cos(yaw)),
    sinYaw = Math.abs(Math.sin(yaw)),
    yawTightness = Math.abs(Math.sin(2 * yaw)) > 0.2 ? 0.9 : 1,
    halfSpanX = ((width * cosYaw + depth * sinYaw) / 2) * yawTightness,
    halfSpanZ = ((width * sinYaw + depth * cosYaw) / 2) * yawTightness;
  kit.col(
    centerX - halfSpanX,
    baseY,
    centerZ - halfSpanZ,
    centerX + halfSpanX,
    baseY + height,
    centerZ + halfSpanZ,
    material,
  );
}
export function buildMeshCage(kit, propX, propZ, propYaw = 0, paintName = 'paint_blue', variantSeed = 1) {
  let cageGroup = addYardPropGroup(kit, propX, propZ, propYaw),
    cageWidth = 2.2,
    cageDepth = 1.2,
    cageHeight = 1.25,
    paintMaterial = kit.M(paintName),
    darkSteelMaterial = kit.M('steel_dark');
  addBoxPart(kit, cageGroup, darkSteelMaterial, cageWidth, 0.05, cageDepth, 0, 0.13, 0);
  for (let sideSign of [-1, 1])
    addBoxPart(kit, cageGroup, paintMaterial, 0.1, 0.1, cageDepth, sideSign * (cageWidth / 2 - 0.25), 0.05, 0);
  for (let sideSign of [-1, 1])
    for (let cornerSign of [-1, 1])
      addBoxPart(
        kit,
        cageGroup,
        paintMaterial,
        0.07,
        cageHeight - 0.1,
        0.07,
        sideSign * (cageWidth / 2 - 0.035),
        0.1 + (cageHeight - 0.1) / 2,
        cornerSign * (cageDepth / 2 - 0.035),
        0.008,
      );
  for (let sideSign of [-1, 1]) {
    addBoxPart(
      kit,
      cageGroup,
      paintMaterial,
      cageWidth,
      0.06,
      0.06,
      0,
      cageHeight - 0.03,
      sideSign * (cageDepth / 2 - 0.03),
      0.008,
    );
    addBoxPart(kit, cageGroup, paintMaterial, cageWidth, 0.05, 0.05, 0, 0.62, sideSign * (cageDepth / 2 - 0.03));
    addBoxPart(
      kit,
      cageGroup,
      kit.M('chainlink'),
      cageWidth - 0.14,
      cageHeight - 0.25,
      0.012,
      0,
      0.15 + (cageHeight - 0.25) / 2,
      sideSign * (cageDepth / 2 - 0.035),
    );
  }
  for (let sideSign of [-1, 1]) {
    addBoxPart(
      kit,
      cageGroup,
      paintMaterial,
      0.06,
      0.06,
      cageDepth,
      sideSign * (cageWidth / 2 - 0.03),
      cageHeight - 0.03,
      0,
      0.008,
    );
    addBoxPart(
      kit,
      cageGroup,
      kit.M('chainlink'),
      0.012,
      cageHeight - 0.25,
      cageDepth - 0.14,
      sideSign * (cageWidth / 2 - 0.035),
      0.15 + (cageHeight - 0.25) / 2,
      0,
    );
  }
  let wornSteelMaterial = kit.M('steel_worn'),
    rustedSteelMaterial = kit.M('steel_rust');
  for (let slatIndex = 0; slatIndex < 14; slatIndex++) {
    let slatOffset = (slatIndex * 0.618 + variantSeed * 0.37) % 1,
      plankOffset = (slatIndex * 0.414 + variantSeed * 0.11) % 1,
      plankHeight = 1.5 + plankOffset * 0.9;
    addCylinderPart(
      kit,
      cageGroup,
      slatIndex % 3 ? wornSteelMaterial : rustedSteelMaterial,
      0.014,
      plankHeight,
      -cageWidth / 2 + 0.25 + slatOffset * (cageWidth - 0.9),
      0.16 + (plankHeight / 2) * 0.96,
      -cageDepth / 2 + 0.2 + plankOffset * (cageDepth - 0.4),
      [0.1 * (plankOffset - 0.5), 0, 0.28 * (slatOffset - 0.3)],
      5,
    );
  }
  for (let scrapIndex = 0; scrapIndex < 6; scrapIndex++) {
    let scrapOffset = (scrapIndex * 0.37 + variantSeed * 0.2) % 1;
    addCylinderPart(
      kit,
      cageGroup,
      rustedSteelMaterial,
      0.035,
      0.42,
      cageWidth / 2 - 0.45 + (scrapOffset - 0.5) * 0.3,
      0.22 + scrapIndex * 0.05,
      (scrapOffset - 0.5) * 0.7,
      [Math.PI / 2 + scrapOffset, scrapOffset * 3, 0.2],
      6,
    );
  }
  return (addYawedCollider(kit, propX, propZ, propYaw, cageWidth, cageDepth, cageHeight, 'metal'), cageGroup);
}
export function buildMeshBin(kit, propX, propZ, propYaw = 0, paintName = 'paint_red') {
  let binGroup = addYardPropGroup(kit, propX, propZ, propYaw),
    binWidth = 1.1,
    binDepth = 0.8,
    binHeight = 0.75,
    paintMaterial = kit.M(paintName);
  for (let sideSign of [-1, 1]) addBoxPart(kit, binGroup, paintMaterial, 0.09, 0.1, binDepth, sideSign * 0.36, 0.05, 0);
  addBoxPart(kit, binGroup, paintMaterial, binWidth, 0.04, binDepth, 0, 0.12, 0);
  for (let sideSign of [-1, 1])
    addBoxPart(
      kit,
      binGroup,
      paintMaterial,
      binWidth,
      binHeight - 0.1,
      0.03,
      0,
      0.1 + (binHeight - 0.1) / 2,
      sideSign * (binDepth / 2 - 0.015),
      0.006,
    );
  for (let sideSign of [-1, 1])
    addBoxPart(
      kit,
      binGroup,
      paintMaterial,
      0.03,
      binHeight - 0.1,
      binDepth,
      sideSign * (binWidth / 2 - 0.015),
      0.1 + (binHeight - 0.1) / 2,
      0,
      0.006,
    );
  for (let sideSign of [-1, 1])
    for (let cornerSign of [-1, 1])
      addBoxPart(
        kit,
        binGroup,
        paintMaterial,
        0.06,
        binHeight,
        0.06,
        sideSign * (binWidth / 2 - 0.02),
        binHeight / 2,
        cornerSign * (binDepth / 2 - 0.02),
        0.01,
      );
  addBoxPart(kit, binGroup, kit.M('steel_dark'), binWidth - 0.08, 0.04, binDepth - 0.08, 0, binHeight - 0.22, 0);
  let wornSteelMaterial = kit.M('steel_worn');
  for (let scrapIndex = 0; scrapIndex < 12; scrapIndex++) {
    let scrapX = (scrapIndex * 0.618) % 1,
      scrapZ = (scrapIndex * 0.37) % 1;
    addBoxPart(
      kit,
      binGroup,
      wornSteelMaterial,
      0.16,
      0.11,
      0.1,
      (scrapX - 0.5) * (binWidth - 0.3),
      binHeight - 0.16 + (scrapIndex % 3) * 0.03,
      (scrapZ - 0.5) * (binDepth - 0.25),
      0.012,
      [scrapZ, scrapX * 3, scrapX],
    );
  }
  return (addYawedCollider(kit, propX, propZ, propYaw, binWidth, binDepth, binHeight, 'metal'), binGroup);
}
export function buildTimberAndPoleStack(kit, propX, propZ, propYaw = 0, stackLength = 9) {
  let stackGroup = addYardPropGroup(kit, propX, propZ, propYaw),
    wornSteelMaterial = kit.M('steel_worn'),
    rustedSteelMaterial = kit.M('steel_rust');
  for (let sleeperX of [-1.1, 1.1]) addBoxPart(kit, stackGroup, 'wood_dark', 0.1, 0.08, 0.7, sleeperX, 0.04, 0, 0.008);
  for (let poleIndex = 0; poleIndex < stackLength; poleIndex++) {
    let layerIndex = poleIndex < 5 ? 0 : 1,
      layerPoleIndex = layerIndex ? poleIndex - 5 : poleIndex;
    addCylinderPart(
      kit,
      stackGroup,
      poleIndex % 2 ? wornSteelMaterial : rustedSteelMaterial,
      0.016,
      3.4 + (poleIndex % 3) * 0.12,
      ((poleIndex % 3) - 1) * 0.06,
      0.1 + layerIndex * 0.03,
      (layerPoleIndex - (layerIndex ? 1.5 : 2)) * 0.045 + layerIndex * 0.02,
      [0, 0.01 * (poleIndex - 4), Math.PI / 2],
      5,
    );
  }
  for (let strapIndex = 0; strapIndex < stackLength; strapIndex += 3)
    addBoxPart(kit, stackGroup, rustedSteelMaterial, 0.07, 0.05, 0.03, 1.72, 0.11, (strapIndex - 4) * 0.02);
  return stackGroup;
}
export function buildWheelChock(kit, propX, propZ, propYaw = 0) {
  let chockGroup = addYardPropGroup(kit, propX, propZ, propYaw),
    chockShape = new THREE.Shape();
  chockShape.moveTo(-0.16, 0);
  chockShape.lineTo(0.16, 0);
  chockShape.lineTo(0.16, 0.05);
  chockShape.lineTo(-0.1, 0.19);
  chockShape.lineTo(-0.16, 0.19);
  chockShape.closePath();
  let chockGeometry = new THREE.ExtrudeGeometry(chockShape, { depth: 0.2, bevelEnabled: false });
  return (
    chockGeometry.translate(0, 0, -0.1),
    chockGroup.add(createMesh(chockGeometry, kit.M('rubber'))),
    addBoxPart(kit, chockGroup, 'paint_yellow', 0.012, 0.16, 0.18, -0.166, 0.1, 0),
    chockGroup
  );
}
export function buildLaneSignPost(kit, propX, propZ, laneLabel, facing = 'x-', postHeight = 3.2) {
  let isXFacing = facing[0] === 'x';
  kit.cyl('steel_galv', 0.045, postHeight, propX, postHeight / 2, propZ, { seg: 8 });
  kit.box('steel_dark', 0.3, 0.02, 0.3, propX, 0.01, propZ);
  let boardWidth = 1.1,
    boardHeight = 0.62,
    boardThickness = 0.03;
  kit.box(
    'paint_yellow',
    isXFacing ? boardThickness : boardWidth,
    boardHeight,
    isXFacing ? boardWidth : boardThickness,
    propX,
    postHeight - boardHeight / 2 - 0.05,
    propZ,
    { bevel: 0.01 },
  );
  let labelX = facing[1] === '+' ? 1 : -1,
    labelY = isXFacing ? propX + labelX * (boardThickness / 2 + 0.003) : propX,
    labelZ = isXFacing ? propZ : propZ + labelX * (boardThickness / 2 + 0.003);
  kit.label(laneLabel, 0.4, labelY, postHeight - boardHeight / 2 - 0.05, labelZ, facing, {
    color: 'black',
    font: 'stencil',
    distress: 0.35,
  });
  kit.col(propX - 0.06, 0, propZ - 0.06, propX + 0.06, postHeight, propZ + 0.06, 'metal', { noNav: true });
}
export function buildSteelSheetStack(kit, stackX, stackZ, stackCount = 2, crosswise = true, yawJitter = 0.02) {
  let sheetPaintNames = ['paint_grey', 'paint_teal', 'paint_grey', 'steel_rust'];
  for (let stackIndex = 0; stackIndex < stackCount; stackIndex++) {
    let sheetStackGroup = addYardPropGroup(
        kit,
        stackX + (stackIndex ? 0.12 * Math.sin(stackIndex * 2.1) : 0),
        stackZ + (stackIndex ? 0.18 * Math.cos(stackIndex * 1.7) : 0),
        (crosswise ? Math.PI / 2 : 0) + yawJitter * (stackIndex % 2 ? -1 : 1.3),
        0,
      ),
      sleeperTopY = 0.1 + stackIndex * (0.5 + 0.1);
    for (let sleeperX of [-3.6, 0, 3.6])
      addBoxPart(kit, sheetStackGroup, 'wood_dark', 0.14, 0.1, 4.2 - 0.2, sleeperX, sleeperTopY - 0.1 / 2, 0, 0.01);
    let sheetMaterial = kit.M(sheetPaintNames[stackIndex % sheetPaintNames.length]);
    addBoxPart(kit, sheetStackGroup, sheetMaterial, 10.4, 0.5 - 0.08, 4.2, 0, sleeperTopY + (0.5 - 0.08) / 2, 0, 0.03);
    addBoxPart(kit, sheetStackGroup, sheetMaterial, 10.4 - 0.5, 0.08, 4.2 - 0.5, 0, sleeperTopY + 0.5 - 0.04, 0, 0.02);
    for (let ribZ of [-1.4, -0.7, 0, 0.7, 1.4])
      addBoxPart(kit, sheetStackGroup, sheetMaterial, 10.4 - 0.9, 0.05, 0.09, 0, sleeperTopY + 0.5 + 0.02, ribZ, 0.01);
    for (let endSign of [-1, 1])
      for (let sideSign of [-1, 1]) {
        addBoxPart(
          kit,
          sheetStackGroup,
          'steel_dark',
          0.32,
          0.12,
          0.32,
          endSign * (10.4 / 2 - 0.35),
          sleeperTopY + 0.5 - 0.02,
          sideSign * (4.2 / 2 - 0.35),
          0.02,
        );
        addBoxPart(
          kit,
          sheetStackGroup,
          'paint_yellow',
          0.5,
          0.5 - 0.1,
          0.02,
          endSign * (10.4 / 2 - 0.5),
          sleeperTopY + (0.5 - 0.08) / 2,
          sideSign * (4.2 / 2 + 0.006),
        );
      }
    for (let endSign of [-1, 1])
      addBoxPart(
        kit,
        sheetStackGroup,
        'rubber',
        0.04,
        0.12,
        4.2 - 0.4,
        endSign * (10.4 / 2 + 0.01),
        sleeperTopY + 0.1,
        0,
      );
  }
  let stackTopY = 0.1 + stackCount * (0.5 + 0.1),
    halfExtentX = (crosswise ? 4.2 : 10.4) / 2 + 0.05,
    halfExtentZ = (crosswise ? 10.4 : 4.2) / 2 + 0.05;
  return (
    kit.col(
      stackX - halfExtentX,
      0,
      stackZ - halfExtentZ,
      stackX + halfExtentX,
      stackTopY,
      stackZ + halfExtentZ,
      'metal',
    ),
    kit.metalRects.push([stackX - halfExtentX, stackZ - halfExtentZ, stackX + halfExtentX, stackZ + halfExtentZ]),
    stackTopY
  );
}
export function layGroundCable(kit, waypoints, cableRadius = 0.025, materialName = 'rubber', defaultCableY = null) {
  let tubePoints = [];
  for (let waypointIndex = 0; waypointIndex < waypoints.length; waypointIndex++) {
    let waypoint = waypoints[waypointIndex];
    if (
      (tubePoints.push([
        waypoint[0],
        waypoint.length > 2 ? waypoint[2] : (defaultCableY ?? cableRadius * 0.9),
        waypoint[1],
      ]),
      waypointIndex < waypoints.length - 1)
    ) {
      let nextWaypoint = waypoints[waypointIndex + 1],
        deltaX = nextWaypoint[0] - waypoint[0],
        deltaZ = nextWaypoint[1] - waypoint[1],
        segmentLength = Math.hypot(deltaX, deltaZ);
      if (segmentLength > 2.2 && waypoint.length < 3 && nextWaypoint.length < 3) {
        let sagCount = Math.floor(segmentLength / 1.6);
        for (let sagIndex = 1; sagIndex < sagCount; sagIndex++) {
          let fraction = sagIndex / sagCount,
            sagOffset = Math.sin((waypointIndex * 3.1 + sagIndex) * 2.3) * Math.min(0.28, segmentLength * 0.04);
          tubePoints.push([
            waypoint[0] + deltaX * fraction - (deltaZ / segmentLength) * sagOffset,
            defaultCableY ?? cableRadius * 0.9,
            waypoint[1] + deltaZ * fraction + (deltaX / segmentLength) * sagOffset,
          ]);
        }
      }
    }
  }
  return kit.tube(materialName, tubePoints, cableRadius, { radial: 6, cast: false });
}
export function buildHazardPedestalBox(kit, propX, propZ, propYaw = 0) {
  let pedestalGroup = addYardPropGroup(kit, propX, propZ, propYaw);
  return (
    addBoxPart(kit, pedestalGroup, 'concrete', 0.7, 0.12, 0.5, 0, 0.06, 0, 0.015),
    addBoxPart(kit, pedestalGroup, 'paint_grey', 0.55, 0.9, 0.3, 0, 0.57, 0, 0.015),
    addBoxPart(kit, pedestalGroup, 'steel_dark', 0.5, 0.03, 0.34, 0, 1.03, 0),
    addBoxPart(kit, pedestalGroup, 'hazard_stripes', 0.3, 0.12, 0.01, 0, 0.8, 0.156),
    addYawedCollider(kit, propX, propZ, propYaw, 0.7, 0.5, 1.05, 'metal'),
    pedestalGroup
  );
}

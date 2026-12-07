// weapon module: the P-12 pistol viewmodel — semi-automatic fire, ammunition, reload, aim, own seeded RNG
// Created by the arsenal after the rifle (research R3) and hidden while holstered, so with the rifle drawn
// the game renders exactly what it rendered before (NFR-003). Nothing here is created per shot, per reload
// or per switch (NFR-002): every geometry and material exists after load and `dispose()` releases them.
import * as THREE from 'three';
import { cameraLayer, clamp, clamp01, createSeededRandom, exponentialDamp, lerp } from '../core/game-core.js';
import { buildGlovedHand, countTriangles, createMuzzleFlashMesh } from './gloved-hands.js';
import { pistolSpec, pistolViewmodelGeometry } from './pistol-geometry.js';
import {
  createSpring,
  patchRifleMaterial,
  poseQuaternionAlias,
  poseVector3Alias,
  quaternionFromEuler,
  quinticSmoothstep,
  springStep,
} from './weapon-viewmodel.js';

// Pistol tuning (spec: damage 34, range 200, 12 + 48 rounds, 1 / 6 s minimum shot interval, tactical
// reload 1.5 s, empty reload 1.9 s, auto-reload 0.32 s after a dry click). The damage stays tunable
// between 32 and 36 after the owner playtest and must stay above 26 (the rifle's).
var pistolMagSize = 12,
  pistolReserveAmmo = 48,
  pistolShotDamage = 34,
  pistolShotRange = 200,
  pistolRpmFireRate = 360,
  pistolShotIntervalSeconds = 1 / 6,
  pistolTacticalReloadSeconds = 1.5,
  pistolEmptyReloadSeconds = 1.9,
  pistolAutoReloadDelay = 0.32;
// Hold poses, in the same shape as the rifle's: position and Euler rotation of the weapon root. The sight
// pose puts the sights on the screen centre; the rest are tuning values for the owner playtest.
// Hip yaw (owner review, cycle 6): 0.62 rad canted the muzzle 35° across the screen, so at idle the pistol
// pointed at the left wall instead of downrange. It now carries the rifle's own small inward yaw.
var pistolHipHoldPose = { p: [0.115, -0.092, -0.33], r: [0.03, 0.085, -0.02] },
  pistolSightHoldPose = { p: [0, -pistolSpec.sightY, -0.19], r: [0, 0, 0] },
  pistolSprintHoldPose = { p: [-0.03, 0.006, 0.028], r: [-0.05, 0.55, 0.22] },
  pistolReloadHoldPose = { p: [-0.028, 0.085, -0.02], r: [0.42, 0.2, -0.75] },
  pistolSlideCycleSeconds = 0.075;
// Hand scale (owner review, cycle 4): buildGlovedHand is the rifle's builder at the rifle's scale, and on
// the rifle that is right because the rifle is 0.883 m long. On a 0.261 m pistol the same fists measured
// 157-167% of the weapon's length against the rifle's 49-67%, which is why the grip never read inside one:
// the hands were larger than the gun. Both hand groups are scaled here and every hand-space offset below is
// multiplied by the same factor, so the fists stay anchored on the grip at the smaller size.
var pistolHandScale = 0.55;
// Sleeve length (owner playtest, cycle 7): 0.22 in hand space is 0.12 m once the group is scaled by
// pistolHandScale, so on a reload, when the weapon comes up, both forearms ended on screen with an open cut
// end. 0.62 is 0.34 m, the rifle's forearm length (its default 0.36 at scale 1), which runs off screen in
// every reload frame. The ring step is the rifle's 0.0052 divided by the scale, so the rings land at the
// rifle's spacing on screen instead of twice as dense.
var pistolSleeveLength = 0.62,
  pistolSleeveRingStep = 0.0052 / pistolHandScale;

/**
 * The P-12 Pistol. Same API shape as `createWeaponViewmodel` (contracts/arsenal-api.md), with
 * semi-automatic fire on the trigger's rising edge (research R6): one shot per press, never faster than
 * 1 / 6 s, a press inside the interval dropped rather than queued. It never touches `game.rng` — the
 * pistol has its own seeded stream, so enemy seeds and the replays stay exact (research R3).
 */
export async function createPistolViewmodel(game) {
  let pistolRoot = new THREE.Group();
  pistolRoot.name = 'viewmodel-p12';
  // Holstered at boot: the arsenal shows it only when it is the drawn weapon, so the pistol adds no draw
  // call while the rifle is out (NFR-003, the stats fixture proves it).
  pistolRoot.visible = false;
  let partGeometries = pistolViewmodelGeometry(),
    // The pistol's own materials: the rifle's colours and roughness, so both weapons read as the same
    // family (C-001), patched with the rifle's surface shader so wetness and surface detail match.
    pistolMakeMesh = (geometry, material) => {
      let mesh = new THREE.Mesh(geometry, material);
      return ((mesh.castShadow = false), (mesh.receiveShadow = true), (mesh.frustumCulled = false), mesh);
    },
    pistolPhosphateMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.016, 0.016, 0.0165),
      roughness: 0.5,
      metalness: 0.7,
      vertexColors: true,
    }),
    pistolPolymerMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.0125, 0.0128, 0.0135),
      roughness: 0.62,
      metalness: 0,
      vertexColors: true,
    }),
    pistolMatteMaterial = new THREE.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.92,
      metalness: 0,
      vertexColors: true,
    });
  pistolPhosphateMaterial.name = 'p12_phosphate';
  pistolPolymerMaterial.name = 'p12_polymer';
  pistolMatteMaterial.name = 'p12_matte';
  patchRifleMaterial(pistolPhosphateMaterial, 1);
  patchRifleMaterial(pistolPolymerMaterial, 2);
  // The rifle's glove material is shared through game.mats: used, never disposed here.
  let pistolGloveMaterial = game.mats.get('glove_fabric', { triplanar: true, vertexColors: true, scale: 3 }),
    pistolSlideMesh = pistolMakeMesh(partGeometries.slide, pistolPhosphateMaterial),
    pistolFrameMesh = pistolMakeMesh(partGeometries.frame, pistolPolymerMaterial),
    pistolSightsMesh = pistolMakeMesh(partGeometries.sights, pistolMatteMaterial),
    pistolBarrelMesh = pistolMakeMesh(partGeometries.barrel, pistolPhosphateMaterial);
  pistolRoot.add(pistolSlideMesh, pistolFrameMesh, pistolSightsMesh, pistolBarrelMesh);
  // The magazine is its own mesh so a reload can move it out of the grip.
  let pistolMagazineGroup = new THREE.Group(),
    pistolMagazinePosition = new poseVector3Alias().fromArray(pistolSpec.magPos),
    pistolMagazineAxis = new poseVector3Alias().fromArray(pistolSpec.magAxis).normalize();
  pistolMagazineGroup.position.copy(pistolMagazinePosition);
  pistolMagazineGroup.add(pistolMakeMesh(partGeometries.mag, pistolPolymerMaterial));
  pistolRoot.add(pistolMagazineGroup);
  let pistolMuzzleFlash = createMuzzleFlashMesh();
  pistolMuzzleFlash.position.fromArray(pistolSpec.muzzle);
  pistolMuzzleFlash.visible = false;
  pistolRoot.add(pistolMuzzleFlash);

  // Hands: a firing hand on the grip and a support hand cupping it, both from buildGlovedHand. The
  // firing hand's index finger curls with the trigger by lerping between a straight and a curled pose,
  // the rifle's technique (its own geometries, pistol-prefixed names).
  let pistolToHandSpace = (handOrientation, worldDirection, mirrorX) => {
      let localDirection = new poseVector3Alias(worldDirection[0], worldDirection[1], worldDirection[2])
        .normalize()
        .applyQuaternion(handOrientation.clone().invert());
      return (mirrorX && (localDirection.x *= -1), [localDirection.x, localDirection.y, localDirection.z]);
    },
    pistolGripHandOrientation = quaternionFromEuler(-0.2, 0, 0).multiply(quaternionFromEuler(0, 0, -Math.PI / 2)),
    pistolGripHand = buildGlovedHand({
      mirror: false,
      fingers: [null, [0.95, 1.7, 0.8, 0], [1.0, 1.68, 0.8, -0.03], [1.05, 1.64, 0.8, -0.09]],
      indexPoses: [
        [0.3, 0.5, 0.3, 0.05],
        [0.4, 1.05, 0.5, 0],
      ],
      thumb: [
        pistolToHandSpace(pistolGripHandOrientation, [-0.85, 0.1, -0.45]),
        pistolToHandSpace(pistolGripHandOrientation, [-0.6, -0.02, -0.8]),
        pistolToHandSpace(pistolGripHandOrientation, [-0.05, -0.18, -0.98]),
      ],
      // Forearms run back toward the camera along the rifle's own directions (owner playtest, cycle 7: "the arms
      // are crooked"). Straight down bent each wrist about 90°. Cycle 2 had them straight down because the
      // full-size hands sent a +Z sleeve into the lens; at pistolHandScale they pass below the view instead.
      forearm: pistolToHandSpace(pistolGripHandOrientation, [0.27, -0.44, 0.86]),
      sleeve: pistolSleeveLength,
      sleeveRingStep: pistolSleeveRingStep,
    }),
    pistolGripHandGroup = new THREE.Group();
  pistolGripHandGroup.quaternion.copy(pistolGripHandOrientation);
  pistolGripHandGroup.scale.setScalar(pistolHandScale);
  // The wrist offset is a tuning value from the owner playtest: it puts the fist around the grip with the
  // index finger on the trigger, the same relationship the rifle's grip hand has to its grip point.
  // It is a weapon-space vector, not a hand-space one: a group's scale scales its children, never its own
  // position. Cycle 4 scaled the fist by pistolHandScale and left this offset at full size, which made it
  // 1.8x larger relative to the hand and pushed the fist off the grip (owner review, cycle 5).
  pistolGripHandGroup.position
    .fromArray(pistolSpec.grip)
    .add(new poseVector3Alias(-0.012, 0.0, 0.02).multiplyScalar(pistolHandScale))
    .sub(
      new poseVector3Alias(0.006, -0.024, -0.04)
        .multiplyScalar(pistolHandScale)
        .applyQuaternion(pistolGripHandOrientation),
    );
  pistolGripHandGroup.add(pistolMakeMesh(pistolGripHand.fabric, pistolGloveMaterial));
  let pistolIndexFingerMesh = pistolMakeMesh(pistolGripHand.index[0].clone(), pistolGloveMaterial);
  pistolGripHandGroup.add(pistolIndexFingerMesh);
  pistolRoot.add(pistolGripHandGroup);
  let pistolIndexBaseAttributes = pistolGripHand.index[0].attributes,
    pistolIndexTipAttributes = pistolGripHand.index[1].attributes,
    pistolLastFingerCurl = -1;
  function pistolSetFingerCurl(curlAmount) {
    if (Math.abs(curlAmount - pistolLastFingerCurl) < 0.004) return;
    pistolLastFingerCurl = curlAmount;
    let targetPositions = pistolIndexFingerMesh.geometry.attributes.position,
      targetNormals = pistolIndexFingerMesh.geometry.attributes.normal,
      basePositions = pistolIndexBaseAttributes.position.array,
      tipPositions = pistolIndexTipAttributes.position.array,
      baseNormals = pistolIndexBaseAttributes.normal.array,
      tipNormals = pistolIndexTipAttributes.normal.array;
    for (let componentIndex = 0; componentIndex < basePositions.length; componentIndex++) {
      targetPositions.array[componentIndex] =
        basePositions[componentIndex] + (tipPositions[componentIndex] - basePositions[componentIndex]) * curlAmount;
      targetNormals.array[componentIndex] =
        baseNormals[componentIndex] + (tipNormals[componentIndex] - baseNormals[componentIndex]) * curlAmount;
    }
    targetPositions.needsUpdate = true;
    targetNormals.needsUpdate = true;
  }
  // The support hand cups the firing hand from the left, wrist under the grip's backstrap.
  let pistolSupportHandOrientation = quaternionFromEuler(0.1, 0, Math.PI / 2).multiply(quaternionFromEuler(0.18, 0, 0)),
    pistolSupportHand = buildGlovedHand({
      mirror: true,
      fingers: [
        [1.2, 1.36, 0.75, 0.02],
        [1.24, 1.4, 0.75, 0],
        [1.26, 1.42, 0.75, -0.02],
        [1.3, 1.42, 0.75, -0.05],
      ],
      thumb: [
        pistolToHandSpace(pistolSupportHandOrientation, [0, 0.3, -0.95], true),
        pistolToHandSpace(pistolSupportHandOrientation, [0.05, 0.12, -0.99], true),
        pistolToHandSpace(pistolSupportHandOrientation, [0, 0, -1], true),
      ],
      forearm: pistolToHandSpace(pistolSupportHandOrientation, [-0.5, -0.35, 0.79], true),
      sleeve: pistolSleeveLength,
      sleeveRingStep: pistolSleeveRingStep,
    }),
    pistolSupportHandGroup = new THREE.Group();
  pistolSupportHandGroup.scale.setScalar(pistolHandScale);
  pistolSupportHandGroup.add(pistolMakeMesh(pistolSupportHand.fabric, pistolGloveMaterial));
  pistolRoot.add(pistolSupportHandGroup);
  // A hand pose places the hand so that its grip point (the spot the weapon is held at, in hand space)
  // lands on `position`; with no grip point given the hand origin lands there.
  let pistolHandPose = (orientation, position, gripPoint = new poseVector3Alias()) => ({
      q: orientation.clone(),
      // The grip point is a hand-space vector and the hand groups are scaled by pistolHandScale, so the
      // distance it covers in root space is scaled with them (owner review, cycle 4).
      p: new poseVector3Alias(position[0], position[1], position[2]).sub(
        gripPoint.clone().multiplyScalar(pistolHandScale).applyQuaternion(orientation),
      ),
    }),
    pistolReloadHandOrientation = quaternionFromEuler(0, 0, Math.PI / 2).multiply(quaternionFromEuler(0.16, 0, 0)),
    // The support hand rests cupping the firing hand from the left; both placements are playtest values.
    // The rifle's hand space puts the held spot 0.055 m forward of the wrist (its defaultGripPoint); the
    // pistol's zero default placed the wrist on the grip instead, which left the fist hanging forward and
    // below the weapon gripping nothing (owner review, cycle 3). Name the grip point here rather than
    // changing pistolHandPose's default: the reload track below is tuned against that default.
    pistolRestHandPose = pistolHandPose(
      pistolSupportHandOrientation,
      [-0.016, -0.031, -0.001],
      new poseVector3Alias(0, -0.015, -0.055),
    ),
    pistolReloadStartPose = pistolHandPose(pistolReloadHandOrientation, [-0.05, -0.059, 0.095]),
    pistolMagOutPose = {
      q: pistolReloadStartPose.q.clone(),
      p: pistolReloadStartPose.p.clone().add(new poseVector3Alias(-0.02, -0.03, 0.02)),
    },
    pistolMagAwayPose = {
      q: pistolReloadHandOrientation.clone().multiply(quaternionFromEuler(-0.45, 0, 0.2)),
      p: pistolReloadStartPose.p.clone().add(new poseVector3Alias(-0.05, -0.24, 0.1)),
    },
    pistolMagInPose = {
      q: pistolReloadStartPose.q.clone(),
      p: pistolReloadStartPose.p.clone().add(new poseVector3Alias(0, -0.02, 0.004)),
    },
    pistolSlideReleasePose = pistolHandPose(
      quaternionFromEuler(-0.35, 0, Math.PI / 2),
      [0.026, -0.03, 0.012],
      new poseVector3Alias(0.014, 0.02, -0.006),
    ),
    pistolHandReleasePose = {
      q: pistolReloadStartPose.q.clone(),
      p: pistolReloadStartPose.p.clone().add(new poseVector3Alias(0, -0.012, 0)),
    };
  // One track, three channels: time → support-hand pose and the magazine's offset along its axis.
  // Magout 0.35 s, magin 0.95 s (the only moment rounds move), slide release 1.45 s on an empty reload.
  let pistolTacticalReloadTrack = [
      [0, pistolRestHandPose, 0],
      [0.12, pistolRestHandPose, 0],
      [0.35, pistolMagOutPose, 0.05],
      [0.55, pistolReloadStartPose, 0.02],
      [0.8, pistolMagAwayPose, 0.14],
      [0.95, pistolMagInPose, 0],
      [1.08, pistolHandReleasePose, 0],
      [1.2, pistolReloadStartPose, 0],
      [1.5, pistolRestHandPose, 0],
      [9, pistolRestHandPose, 0],
    ],
    pistolEmptyReloadTrack = [
      ...pistolTacticalReloadTrack.slice(0, 6),
      [1.15, pistolHandReleasePose, 0],
      [1.4, pistolSlideReleasePose, 0],
      [1.5, pistolSlideReleasePose, 0],
      [1.62, pistolHandReleasePose, 0],
      [1.85, pistolRestHandPose, 0],
      [9, pistolRestHandPose, 0],
    ],
    pistolMagOutTime = 0.35,
    pistolMagInTime = 0.95,
    pistolSlideReleaseTime = 1.45,
    pistolSampledHandPosition = new poseVector3Alias(),
    pistolSampledHandOrientation = new poseQuaternionAlias(),
    pistolSampledMagazineOffset = 0;
  function pistolSampleReloadTrack(track, trackTime) {
    let segmentIndex = 0;
    for (; segmentIndex < track.length - 2 && trackTime > track[segmentIndex + 1][0]; ) segmentIndex++;
    let fromKeyframe = track[segmentIndex],
      toKeyframe = track[segmentIndex + 1],
      keyframeBlend = quinticSmoothstep(
        (trackTime - fromKeyframe[0]) / Math.max(1e-4, toKeyframe[0] - fromKeyframe[0]),
      );
    pistolSampledHandPosition.copy(fromKeyframe[1].p).lerp(toKeyframe[1].p, keyframeBlend);
    pistolSampledHandOrientation.copy(fromKeyframe[1].q).slerp(toKeyframe[1].q, keyframeBlend);
    pistolSampledMagazineOffset = fromKeyframe[2] + (toKeyframe[2] - fromKeyframe[2]) * keyframeBlend;
  }
  pistolSupportHandGroup.position.copy(pistolRestHandPose.p);
  pistolSupportHandGroup.quaternion.copy(pistolRestHandPose.q);
  // The viewmodel lives on the camera layer, like the rifle's.
  pistolRoot.traverse((child) => {
    child.layers.set(cameraLayer);
  });
  game.camera.add(pistolRoot);
  // Research R3: the constant decorrelates the pistol's stream from the game's. The pistol never touches
  // game.rng, so enemy seeds and the recorded replays stay exact.
  let pistolShotRandom = createSeededRandom((+(game.params.seed || 4207) ^ 0x9e3779b9) >>> 0),
    pistolMotion = {
      t: 0,
      prevTrigger: false,
      dryDone: false,
      autoReload: -1,
      reload: null,
      lastShot: -9,
      bloom: 0,
      heat: 0,
      adsLin: 0,
      adsE: 0,
      sprintT: 0,
      reloadW: 0,
      bobPhase: 0,
      bobAmt: 0,
      finger: 0,
      slideT: 9,
      slideLocked: false,
      flashT: 0,
      flashDur: 0.05,
      wasGround: true,
      lastVy: 0,
      spreadS: 0.016,
      kZ: createSpring(560, 30),
      kP: createSpring(420, 26),
      kY: createSpring(320, 22),
      kR: createSpring(320, 20),
      swY: createSpring(110, 15),
      swP: createSpring(110, 15),
      jY: createSpring(140, 13),
      jP: createSpring(140, 13),
      bump: createSpring(600, 30),
    },
    pistolDebugFlags = { noFire: false },
    // Set by the arsenal (WP03) while the weapon is being drawn: the trigger then reads as released.
    pistolFireBlocked = false,
    pistolApi = {
      name: pistolSpec.name,
      ammo: pistolMagSize,
      magSize: pistolMagSize,
      reserve: pistolReserveAmmo,
      state: 'idle',
      ads: 0,
      spread: 0.016,
      damage: pistolShotDamage,
      rpm: pistolRpmFireRate,
      root: pistolRoot,
      debug: pistolDebugFlags,
      info: null,
      update: updatePistol,
      reset: resetPistol,
      cancelReload: cancelPistolReload,
      setFireBlocked(blocked) {
        pistolFireBlocked = !!blocked;
      },
      setVisible(visible) {
        pistolRoot.visible = !!visible;
      },
      muzzleWorld: pistolMuzzleWorld,
      reloadNow: startPistolReload,
      addAmmo(amount) {
        pistolApi.reserve += amount;
      },
      // The pistol's materials are patched with the rifle's shared wetness uniform, so the rifle's
      // setWetness already drives them; this only keeps the API shape whole.
      setWetness() {},
      snap() {
        pistolMotion.adsLin = game.input.ads ? 1 : 0;
        for (let springName of ['kZ', 'kP', 'kY', 'kR', 'swY', 'swP', 'jY', 'jP', 'bump']) {
          pistolMotion[springName].x = 0;
          pistolMotion[springName].v = 0;
        }
        pistolMotion.sprintT = game.player.sprinting ? 1 : 0;
      },
      dispose: disposePistol,
    };
  let pistolTriangleCount =
      Object.values(partGeometries).reduce((runningTotal, geometry) => runningTotal + countTriangles(geometry), 0) +
      countTriangles(pistolGripHand.fabric) +
      countTriangles(pistolGripHand.index[0]) +
      countTriangles(pistolSupportHand.fabric) +
      2,
    pistolMeshCount = 0;
  pistolRoot.traverse((child) => {
    if (child.isMesh) pistolMeshCount += 1;
  });
  pistolApi.info = { tris: Math.round(pistolTriangleCount), meshes: pistolMeshCount };
  console.log(
    `[weapon] ${pistolSpec.name}: ${Math.round(pistolTriangleCount)} tris, ${pistolMeshCount} meshes (hidden while holstered)`,
  );

  function resetPistol() {
    pistolApi.ammo = pistolMagSize;
    pistolApi.reserve = pistolReserveAmmo;
    pistolApi.state = 'idle';
    pistolApi.ads = 0;
    Object.assign(pistolMotion, {
      prevTrigger: false,
      dryDone: false,
      autoReload: -1,
      reload: null,
      lastShot: -9,
      bloom: 0,
      heat: 0,
      adsLin: 0,
      adsE: 0,
      sprintT: 0,
      reloadW: 0,
      finger: 0,
      slideT: 9,
      slideLocked: false,
      flashT: 0,
    });
    for (let springName of ['kZ', 'kP', 'kY', 'kR', 'swY', 'swP', 'jY', 'jP', 'bump']) {
      pistolMotion[springName].x = 0;
      pistolMotion[springName].v = 0;
    }
    pistolSlideMesh.position.z = 0;
    pistolMagazineGroup.position.copy(pistolMagazinePosition);
    pistolSupportHandGroup.position.copy(pistolRestHandPose.p);
    pistolSupportHandGroup.quaternion.copy(pistolRestHandPose.q);
  }
  // FR-014: the arsenal cancels a reload when the player switches weapon. Rounds move only at the 'magin'
  // phase, so the counts are already correct and are never touched here. Returns whether one was cancelled.
  function cancelPistolReload() {
    if (!pistolMotion.reload) return false;
    let cancelledWasEmpty = pistolMotion.reload.empty;
    pistolMotion.reload = null;
    pistolMotion.reloadW = 0;
    pistolMotion.autoReload = -1;
    pistolSupportHandGroup.position.copy(pistolRestHandPose.p);
    pistolSupportHandGroup.quaternion.copy(pistolRestHandPose.q);
    pistolMagazineGroup.position.copy(pistolMagazinePosition);
    pistolSlideMesh.position.z = pistolSpec.slideTravel * (pistolApi.ammo <= 0 ? 1 : 0);
    pistolMotion.slideLocked = pistolApi.ammo <= 0;
    game.events.emit('weapon:reload', { phase: 'cancel', empty: cancelledWasEmpty, weapon: 'pistol' });
    return true;
  }
  let pistolShotDirection = new poseVector3Alias(),
    pistolMuzzlePosition = new poseVector3Alias(),
    pistolImpactPoint = new poseVector3Alias(),
    pistolEjectionPosition = new poseVector3Alias(),
    pistolEjectionVelocity = new poseVector3Alias(),
    pistolShotOrigin = new poseVector3Alias();
  function pistolViewModelPointToWorld(localPoint, worldPoint) {
    pistolRoot.updateMatrix();
    worldPoint.fromArray(localPoint).applyMatrix4(pistolRoot.matrix);
    let camera = game.camera,
      fieldOfViewRatio = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((game.viewCamera.fov * Math.PI) / 360);
    return (
      (worldPoint.x *= fieldOfViewRatio),
      (worldPoint.y *= fieldOfViewRatio),
      worldPoint.applyQuaternion(camera.quaternion).add(camera.position)
    );
  }
  function pistolMuzzleWorld(target = new poseVector3Alias()) {
    return pistolViewModelPointToWorld(pistolSpec.muzzle, target);
  }
  function startPistolReload() {
    if (pistolMotion.reload || pistolApi.ammo >= pistolApi.magSize || pistolApi.reserve <= 0) return false;
    let isEmpty = pistolApi.ammo <= 0;
    return (
      (pistolMotion.reload = {
        t: 0,
        T: isEmpty ? pistolEmptyReloadSeconds : pistolTacticalReloadSeconds,
        empty: isEmpty,
        flags: {},
      }),
      (pistolMotion.autoReload = -1),
      game.events.emit('weapon:reload', { phase: 'start', empty: isEmpty, weapon: 'pistol' }),
      true
    );
  }
  // Semi-automatic: one shot per press (research R6). Damage 34, range 200, through the shared combat path.
  function firePistolShot() {
    let player = game.player,
      camera = game.camera;
    pistolApi.ammo--;
    pistolMotion.lastShot = pistolMotion.t;
    pistolMotion.heat = Math.min(1.3, pistolMotion.heat + 0.08);
    let spreadRadians = pistolApi.spread,
      scatterAngle = pistolShotRandom() * Math.PI * 2,
      scatterRadius = Math.tan(spreadRadians) * Math.sqrt(pistolShotRandom());
    pistolShotDirection
      .set(Math.cos(scatterAngle) * scatterRadius, Math.sin(scatterAngle) * scatterRadius, -1)
      .normalize()
      .applyQuaternion(camera.quaternion);
    pistolShotOrigin.copy(player.eye || camera.position);
    let shotHit = null;
    try {
      shotHit = game.combat.playerShot(pistolShotOrigin, pistolShotDirection, {
        damage: pistolShotDamage,
        range: pistolShotRange,
      });
    } catch {}
    if (shotHit && shotHit.point) pistolImpactPoint.copy(shotHit.point);
    else pistolImpactPoint.copy(pistolShotOrigin).addScaledVector(pistolShotDirection, pistolShotRange);
    pistolMuzzleWorld(pistolMuzzlePosition);
    let effects = game.fx;
    if (effects) {
      if (effects.tracer) effects.tracer(pistolMuzzlePosition, pistolImpactPoint);
      if (effects.shell) {
        pistolViewModelPointToWorld(pistolSpec.eject, pistolEjectionPosition);
        pistolEjectionVelocity
          .set(1.8 + pistolShotRandom() * 1.2, 1.3 + pistolShotRandom() * 0.8, 0.4 - pistolShotRandom() * 0.6)
          .applyQuaternion(camera.quaternion);
        if (player.vel) pistolEjectionVelocity.add(player.vel);
        effects.shell(pistolEjectionPosition, pistolEjectionVelocity);
      }
    }
    if (game.render && game.render.lightPool) {
      game.render.lightPool.flash(pistolMuzzlePosition, 16756832, 40, 8, 0.045);
    }
    game.events.emit('weapon:fire', {
      origin: pistolShotOrigin,
      dir: pistolShotDirection,
      muzzle: pistolMuzzlePosition,
      ads: pistolMotion.adsE,
      weapon: 'pistol',
    });
    // A sharper, shorter kick than the rifle's: one heavy push per shot instead of a climbing burst.
    let recoilScale = lerp(1, 0.55, pistolMotion.adsE) * (player.crouching ? 0.85 : 1),
      yawKick = (pistolShotRandom() - 0.5) * 0.0032 * recoilScale;
    if (player.addRecoil) player.addRecoil(0.0082 * recoilScale * (0.85 + pistolShotRandom() * 0.3), yawKick);
    if (player.addShake) player.addShake(0.15 * recoilScale);
    pistolMotion.kZ.v += 1.9 * lerp(1, 0.6, pistolMotion.adsE);
    pistolMotion.kP.v += 1.7 * recoilScale;
    pistolMotion.kY.v += (pistolShotRandom() - 0.5) * 0.8 * recoilScale;
    pistolMotion.kR.v += (pistolShotRandom() - 0.5) * 1.4 * recoilScale;
    pistolMotion.bloom = Math.min(1, pistolMotion.bloom + 0.24);
    pistolMotion.flashT = pistolMotion.flashDur = 0.032 + pistolShotRandom() * 0.018;
    let flashUniforms = pistolMuzzleFlash.material.uniforms;
    flashUniforms.uSeed.value = pistolShotRandom() * 100;
    flashUniforms.uJet.value = 0.5 + pistolShotRandom() * 0.5;
    pistolMuzzleFlash.rotation.z = (pistolShotRandom() - 0.5) * 0.4;
    let flashScale = (0.7 + pistolShotRandom() * 0.45) * lerp(1, 0.62, pistolMotion.adsE);
    pistolMuzzleFlash.scale.set(flashScale, flashScale, flashScale * (0.8 + pistolShotRandom() * 0.5));
    pistolMotion.slideT = 0;
    if (pistolApi.ammo <= 0) pistolMotion.slideLocked = true;
  }
  function updatePistol(deltaTime) {
    let player = game.player,
      input = game.input;
    if (!player || !input || !player.alive) {
      pistolMotion.prevTrigger = false;
      pistolMuzzleFlash.visible = false;
      return;
    }
    pistolMotion.t += deltaTime;
    let triggerHeld = !!input.fire && pistolRoot.visible && !pistolDebugFlags.noFire && !pistolFireBlocked,
      // FR-003: the shot happens on the rising edge only. Holding the trigger never fires again.
      triggerPulled = triggerHeld && !pistolMotion.prevTrigger;
    pistolMotion.prevTrigger = triggerHeld;
    triggerHeld || (pistolMotion.dryDone = false);
    let isSprinting = !!player.sprinting && !triggerHeld && !input.ads && !pistolMotion.reload;
    pistolMotion.sprintT = exponentialDamp(pistolMotion.sprintT, isSprinting ? 1 : 0, 9, deltaTime);
    if (input.pressed && input.pressed('reload')) startPistolReload();
    if (pistolMotion.autoReload >= 0) {
      pistolMotion.autoReload -= deltaTime;
      if (pistolMotion.autoReload < 0) startPistolReload();
    }
    if (pistolMotion.reload) {
      let reloadState = pistolMotion.reload;
      reloadState.t += deltaTime;
      let reloadTime = reloadState.t,
        emitReloadPhase = (phaseName, phaseTime) =>
          reloadTime >= phaseTime && !reloadState.flags[phaseName]
            ? ((reloadState.flags[phaseName] = 1),
              game.events.emit('weapon:reload', { phase: phaseName, empty: reloadState.empty, weapon: 'pistol' }),
              true)
            : false;
      if (emitReloadPhase('magout', pistolMagOutTime)) pistolMotion.bump.v -= 0.25;
      // FR-006: rounds move here and only here.
      if (emitReloadPhase('magin', pistolMagInTime)) {
        pistolMotion.bump.v += 0.5;
        let roundsToLoad = Math.min(pistolApi.magSize - pistolApi.ammo, pistolApi.reserve);
        pistolApi.ammo += roundsToLoad;
        pistolApi.reserve -= roundsToLoad;
        reloadState.empty || (pistolMotion.slideLocked = false);
      }
      if (reloadState.empty && emitReloadPhase('slide', pistolSlideReleaseTime)) {
        pistolMotion.slideLocked = false;
        pistolMotion.bump.v += 0.3;
        pistolMotion.kZ.v -= 0.4;
      }
      pistolSampleReloadTrack(reloadState.empty ? pistolEmptyReloadTrack : pistolTacticalReloadTrack, reloadTime);
      pistolSupportHandGroup.position.copy(pistolSampledHandPosition);
      pistolSupportHandGroup.quaternion.copy(pistolSampledHandOrientation);
      pistolMagazineGroup.position
        .copy(pistolMagazinePosition)
        .addScaledVector(pistolMagazineAxis, pistolSampledMagazineOffset);
      let reloadInWeight = quinticSmoothstep(reloadTime / 0.3),
        reloadOutWeight = 1 - quinticSmoothstep((reloadTime - (reloadState.T - 0.4)) / 0.35);
      pistolMotion.reloadW = Math.min(reloadInWeight, reloadOutWeight);
      if (reloadTime >= reloadState.T) {
        pistolMotion.reload = null;
        pistolMotion.reloadW = 0;
        game.events.emit('weapon:reload', { phase: 'done', weapon: 'pistol' });
        pistolSupportHandGroup.position.copy(pistolRestHandPose.p);
        pistolSupportHandGroup.quaternion.copy(pistolRestHandPose.q);
        pistolMagazineGroup.position.copy(pistolMagazinePosition);
      }
    } else {
      pistolMagazineGroup.position.copy(pistolMagazinePosition);
    }
    let canFire = !pistolMotion.reload && pistolMotion.sprintT < 0.45;
    if (triggerPulled && canFire)
      if (pistolApi.ammo > 0) {
        // FR-005: a press inside the minimum interval is dropped, not queued (epsilon so a press exactly
        // ten frames apart at 60 fps counts as the interval).
        if (pistolMotion.t - pistolMotion.lastShot >= pistolShotIntervalSeconds - 1e-6) firePistolShot();
      } else
        pistolMotion.dryDone ||
          ((pistolMotion.dryDone = true),
          game.events.emit('weapon:dry', { weapon: 'pistol' }),
          (pistolMotion.bump.v -= 0.08),
          pistolApi.reserve > 0 && (pistolMotion.autoReload = pistolAutoReloadDelay));
    pistolMotion.bloom = Math.max(0, pistolMotion.bloom - deltaTime * 1.8);
    pistolMotion.heat = Math.max(0, pistolMotion.heat - deltaTime * 0.25);
    // FR-008: aim down the sights with the shared aim input; a blocked draw also releases aim (research R7).
    let isAiming = !!input.ads && !pistolFireBlocked && !pistolMotion.reload && pistolMotion.sprintT < 0.35;
    pistolMotion.adsLin = clamp(pistolMotion.adsLin + (isAiming ? deltaTime : -deltaTime) / 0.15, 0, 1);
    pistolMotion.adsE = quinticSmoothstep(pistolMotion.adsLin);
    pistolApi.ads = pistolMotion.adsE;
    let moveSpeed = player.speed || 0,
      speedFraction = clamp01(moveSpeed / 6),
      targetSpread =
        lerp(0.016, 0.002, pistolMotion.adsE) +
        speedFraction * lerp(0.014, 0.004, pistolMotion.adsE) +
        pistolMotion.bloom * lerp(0.008, 0.0025, pistolMotion.adsE) +
        (player.onGround === false ? 0.024 : 0) -
        (player.crouching ? 0.002 * (1 - pistolMotion.adsE) : 0);
    pistolMotion.spreadS = exponentialDamp(pistolMotion.spreadS, targetSpread, 18, deltaTime);
    pistolApi.spread = pistolMotion.spreadS;
    pistolApi.state = pistolMotion.reload
      ? 'reloading'
      : pistolMotion.sprintT > 0.5
        ? 'sprinting'
        : pistolMotion.t - pistolMotion.lastShot < 0.14
          ? 'firing'
          : 'idle';
    // The slide cycles back on every shot and locks back on the last round.
    pistolMotion.slideT += deltaTime;
    let slideAmount =
      pistolMotion.slideT < pistolSlideCycleSeconds
        ? Math.sin((Math.PI * pistolMotion.slideT) / pistolSlideCycleSeconds)
        : 0;
    if (pistolMotion.slideLocked && pistolMotion.slideT > pistolSlideCycleSeconds * 0.5)
      slideAmount = Math.max(slideAmount, 1);
    pistolSlideMesh.position.z = pistolSpec.slideTravel * slideAmount;
    pistolMotion.finger = exponentialDamp(pistolMotion.finger, triggerHeld && canFire ? 1 : 0, 30, deltaTime);
    pistolSetFingerCurl(pistolMotion.finger);
    let flashUniforms = pistolMuzzleFlash.material.uniforms;
    pistolMotion.flashT -= deltaTime;
    flashUniforms.uInt.value =
      pistolMotion.flashT > 0 ? 9.5 * Math.sqrt(Math.max(0, pistolMotion.flashT / pistolMotion.flashDur)) : 0;
    flashUniforms.uHeat.value = clamp01((pistolMotion.heat - 0.45) / 0.8) * 2.2;
    pistolMuzzleFlash.visible = flashUniforms.uInt.value > 0 || flashUniforms.uHeat.value > 0.02;
    // Pose: bob, sway, landing response, springs and the hold poses, in the rifle's order.
    let isGrounded = player.onGround !== false,
      verticalVelocity = player.vel ? player.vel.y : 0;
    pistolMotion.bobAmt = exponentialDamp(pistolMotion.bobAmt, isGrounded ? clamp01(moveSpeed / 3.6) : 0, 8, deltaTime);
    pistolMotion.bobPhase += deltaTime * (moveSpeed > 0.3 && isGrounded ? 5.2 + moveSpeed * 1.55 : 0);
    let bobAngle = pistolMotion.bobPhase,
      bobScale = pistolMotion.bobAmt * lerp(1, 0.12, pistolMotion.adsE) * (1 + pistolMotion.sprintT * 1.4),
      sideBobOffset = Math.sin(bobAngle) * 0.006 * bobScale,
      verticalBobOffset =
        (Math.sin(2 * bobAngle) * 0.0042 - Math.pow(0.5 + 0.5 * Math.cos(2 * bobAngle + 0.6), 4) * 0.0048) * bobScale,
      idleMotionScale = lerp(1, 0.3, pistolMotion.adsE),
      idleTime = pistolMotion.t,
      lookSwayScale = lerp(1, 0.4, pistolMotion.adsE);
    pistolMotion.swY.v += clamp(input.look ? input.look.dx : 0, -0.2, 0.2) * 3.2 * lookSwayScale;
    pistolMotion.swP.v += clamp(input.look ? input.look.dy : 0, -0.2, 0.2) * 2.6 * lookSwayScale;
    springStep(pistolMotion.swY, 0, deltaTime);
    springStep(pistolMotion.swP, 0, deltaTime);
    pistolMotion.swY.x = clamp(pistolMotion.swY.x, -0.09, 0.09);
    pistolMotion.swP.x = clamp(pistolMotion.swP.x, -0.07, 0.07);
    if (pistolMotion.wasGround && !isGrounded && verticalVelocity > 1) {
      pistolMotion.jY.v -= 0.22;
      pistolMotion.jP.v += 0.7;
    }
    if (!pistolMotion.wasGround && isGrounded) {
      let landingImpulse = clamp(-pistolMotion.lastVy * 0.06, 0, 0.6);
      pistolMotion.jY.v -= landingImpulse;
      pistolMotion.jP.v -= landingImpulse * 3.2;
      pistolMotion.kR.v += (pistolShotRandom() - 0.5) * landingImpulse * 2;
    }
    pistolMotion.wasGround = isGrounded;
    isGrounded || (pistolMotion.lastVy = verticalVelocity);
    springStep(pistolMotion.jY, isGrounded ? 0 : clamp(-verticalVelocity * 0.0045, -0.02, 0.024), deltaTime);
    springStep(pistolMotion.jP, isGrounded ? 0 : clamp(verticalVelocity * 0.012, -0.06, 0.06), deltaTime);
    springStep(pistolMotion.kZ, 0, deltaTime);
    springStep(pistolMotion.kP, 0, deltaTime);
    springStep(pistolMotion.kY, 0, deltaTime);
    springStep(pistolMotion.kR, 0, deltaTime);
    springStep(pistolMotion.bump, 0, deltaTime);
    let moveX = input.move ? input.move.x : 0,
      moveY = input.move ? input.move.y : 0,
      hipWeight = 1 - pistolMotion.adsE,
      aimWeight = pistolMotion.adsE,
      sprintWeight = pistolMotion.sprintT,
      reloadWeight = pistolMotion.reloadW,
      holdPositionX =
        lerp(pistolHipHoldPose.p[0], pistolSightHoldPose.p[0], aimWeight) +
        pistolSprintHoldPose.p[0] * sprintWeight +
        pistolReloadHoldPose.p[0] * reloadWeight +
        sideBobOffset +
        Math.sin(idleTime * 0.85 + 1) * 0.0012 * idleMotionScale -
        pistolMotion.swY.x * 0.06 -
        moveX * 0.004 * hipWeight,
      holdPositionY =
        lerp(pistolHipHoldPose.p[1], pistolSightHoldPose.p[1], aimWeight) +
        pistolSprintHoldPose.p[1] * sprintWeight +
        pistolReloadHoldPose.p[1] * reloadWeight +
        verticalBobOffset +
        Math.sin(idleTime * 1.7) * 0.0016 * idleMotionScale +
        pistolMotion.swP.x * 0.05 +
        pistolMotion.jY.x +
        pistolMotion.bump.x * 0.6,
      holdPositionZ =
        lerp(pistolHipHoldPose.p[2], pistolSightHoldPose.p[2], aimWeight) +
        pistolSprintHoldPose.p[2] * sprintWeight +
        pistolReloadHoldPose.p[2] * reloadWeight +
        pistolMotion.kZ.x * 0.5 +
        moveY * 0.004 * hipWeight * (1 - sprintWeight),
      holdPitch =
        pistolHipHoldPose.r[0] * hipWeight +
        pistolSprintHoldPose.r[0] * sprintWeight +
        pistolReloadHoldPose.r[0] * reloadWeight +
        Math.sin(idleTime * 1.7 + 0.8) * 0.0035 * idleMotionScale +
        Math.sin(2 * bobAngle + 0.5) * 0.008 * bobScale +
        pistolMotion.swP.x +
        pistolMotion.jP.x +
        pistolMotion.kP.x +
        pistolMotion.bump.x * 1.5,
      holdYaw =
        pistolHipHoldPose.r[1] * hipWeight +
        pistolSprintHoldPose.r[1] * sprintWeight +
        pistolReloadHoldPose.r[1] * reloadWeight +
        Math.sin(idleTime * 0.6) * 0.002 * idleMotionScale +
        Math.sin(bobAngle) * 0.01 * bobScale +
        pistolMotion.swY.x +
        pistolMotion.kY.x,
      holdRoll =
        pistolHipHoldPose.r[2] * hipWeight +
        pistolSprintHoldPose.r[2] * sprintWeight +
        pistolReloadHoldPose.r[2] * reloadWeight +
        Math.sin(bobAngle) * 0.014 * bobScale +
        pistolMotion.swY.x * 0.7 -
        moveX * 0.035 * hipWeight +
        pistolMotion.kR.x +
        Math.sin(idleTime * 0.5) * 0.004 * idleMotionScale;
    pistolRoot.position.set(holdPositionX, holdPositionY, holdPositionZ);
    pistolRoot.rotation.set(holdPitch, holdYaw, holdRoll, 'YXZ');
  }
  // NFR-002: release everything this module created. The shared game.mats glove material is not ours.
  function disposePistol() {
    let disposedGeometries = new Set(),
      disposedMaterials = new Set();
    pistolRoot.traverse((child) => {
      if (!child.isMesh) return;
      if (child.geometry && !disposedGeometries.has(child.geometry)) {
        disposedGeometries.add(child.geometry);
        child.geometry.dispose();
      }
      let meshMaterials = Array.isArray(child.material) ? child.material : [child.material];
      for (let meshMaterial of meshMaterials)
        if (meshMaterial && !disposedMaterials.has(meshMaterial) && meshMaterial !== pistolGloveMaterial) {
          disposedMaterials.add(meshMaterial);
          meshMaterial.dispose();
        }
    });
    // The two index-finger poses never reach the scene (the mesh carries a clone of the straight one).
    for (let indexGeometry of pistolGripHand.index) if (!disposedGeometries.has(indexGeometry)) indexGeometry.dispose();
    game.camera.remove(pistolRoot);
    pistolRoot.visible = false;
  }
  return (resetPistol(), pistolApi);
}

// createRender and showcaseRender
// biome-ignore assist/source/organizeImports: imports stay in evaluation order (research R4); sorting them would change which module runs first
import * as THREE from 'three';
import {
  applySoftShadowPatch,
  createNoiseTexture,
  createPostProcessing,
  createSky,
  createSkyEnvironmentMap,
  fitShadowCamera,
  interiorEnvironmentIntensity,
  outdoorEnvironmentIntensity,
  postShaderMarker,
  restoreShadowChunk,
  shadowPatchMarkerCopy,
} from './sky-and-post.js';
import {
  beveledBoxGeometry,
  boxGeometry,
  cameraLayer,
  createMesh,
  playerMetrics,
  qualityPresets,
  sunLight,
  worldLayer,
} from '../core/game-core.js';

export async function createRender(game) {
  let params = game.params || {},
    canvas = document.getElementById('view'),
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
      depth: true,
      stencil: false,
    });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0, 1);
  let gl = renderer.getContext(),
    shaderErrorStats = { post: false, shadow: false, sky: false, other: 0 };
  renderer.debug.onShaderError = (glRenderer, glProgram, glVertexShader, glShader) => {
    let shaderSource = '',
      shaderLog = '';
    try {
      shaderSource = glRenderer.getShaderSource(glShader) || '';
      shaderLog =
        (glRenderer.getShaderInfoLog(glShader) || '') +
        ' ' +
        (glRenderer.getShaderInfoLog(glVertexShader) || '') +
        ' ' +
        (glRenderer.getProgramInfoLog(glProgram) || '');
    } catch {}
    let shaderLabel = 'material';
    if (shaderSource.includes(postShaderMarker)) {
      shaderErrorStats.post = true;
      shaderLabel = 'post pass ' + (shaderSource.match(/SALTLINE_POST (\S+)/) || [])[1];
    } else if (shaderSource.includes('SALTLINE_SKY')) {
      shaderErrorStats.sky = true;
      shaderLabel = 'sky';
    } else if (shaderSource.includes(shadowPatchMarkerCopy)) {
      shaderErrorStats.shadow = true;
      shaderLabel = 'material (soft shadow chunk active)';
    } else {
      shaderErrorStats.other++;
    }
    console.error(`[render] shader error in ${shaderLabel}: ${shaderLog.trim().slice(0, 700)}`);
  };
  let scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(playerMetrics.fov, 16 / 9, 0.08, 900);
  camera.layers.set(worldLayer);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  let viewCamera = new THREE.PerspectiveCamera(playerMetrics.viewFov, 16 / 9, 0.01, 10);
  viewCamera.layers.set(cameraLayer);
  let noiseTexture = createNoiseTexture(),
    sky = createSky(noiseTexture);
  scene.add(sky.mesh);
  let sun = new THREE.DirectionalLight(sunLight.color, sunLight.intensity);
  sun.name = 'sun';
  sun.castShadow = true;
  let shadowFit = fitShadowCamera(
      sun,
      new THREE.Vector3(-41, -0.2, -33),
      new THREE.Vector3(37, 32, 31),
      new THREE.Vector3(-41, -3, -64),
      new THREE.Vector3(72, 36, 34),
    ),
    shadowMapSize = () => Math.min(game.quality.shadow || 2048, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(shadowMapSize(), shadowMapSize());
  sun.shadow.bias = -12e-5;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 1;
  sun.shadow.autoUpdate = true;
  scene.add(sun, sun.target);
  let softShadowPatched = false;
  try {
    softShadowPatched = applySoftShadowPatch(shadowFit, { taps: game.quality.name === 'low' ? 10 : 16, searchTaps: 8 });
  } catch (error) {
    console.warn('[render] soft shadows unavailable: ' + error);
  }
  let pointLightCount = 6,
    pointLights = [];
  for (let index = 0; index < pointLightCount; index++) {
    let pointLight = new THREE.PointLight(16777215, 0, 12, 2);
    pointLight.userData = { busy: false, ttl: 0, dur: 0, peak: 0, persistent: false };
    scene.add(pointLight);
    pointLights.push(pointLight);
  }
  let lightPool = {
      flash(position, color = 16763008, intensity = 30, distance = 10, duration = 0.06) {
        let freeLight =
          pointLights.find((light) => !light.userData.busy) ||
          pointLights
            .filter((light) => !light.userData.persistent)
            .sort((light, otherLight) => light.userData.ttl - otherLight.userData.ttl)[0];
        if (freeLight) {
          freeLight.position.copy(position);
          freeLight.color.set(color);
          freeLight.distance = distance;
          freeLight.intensity = intensity;
          Object.assign(freeLight.userData, {
            busy: true,
            ttl: duration,
            dur: duration,
            peak: intensity,
            persistent: false,
          });
        }
      },
      acquire() {
        let freeLight = pointLights.find((light) => !light.userData.busy);
        return freeLight
          ? ((freeLight.userData.busy = true),
            (freeLight.userData.persistent = true),
            (freeLight.intensity = 0),
            {
              light: freeLight,
              release() {
                freeLight.userData.busy = false;
                freeLight.userData.persistent = false;
                freeLight.intensity = 0;
              },
            })
          : null;
      },
      update(deltaTime) {
        for (let light of pointLights) {
          let userData = light.userData;
          if (userData.busy && !userData.persistent) {
            userData.ttl -= deltaTime;
            if (userData.ttl <= 0) {
              userData.busy = false;
              light.intensity = 0;
            } else {
              light.intensity = userData.peak * (userData.ttl / userData.dur);
            }
          }
        }
      },
    },
    skyEnvironment = null;
  try {
    skyEnvironment = createSkyEnvironmentMap(renderer, sky);
    scene.environment = skyEnvironment.texture;
    scene.environmentIntensity = outdoorEnvironmentIntensity;
  } catch (error) {
    console.error('[render] environment capture failed: ' + ((error && error.stack) || error));
  }
  let depthTexture = new THREE.DepthTexture(4, 4);
  depthTexture.type = THREE.UnsignedIntType;
  depthTexture.minFilter = depthTexture.magFilter = THREE.NearestFilter;
  let sceneTarget = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: depthTexture,
      samples: game.quality.msaa | 0,
      generateMipmaps: false,
    }),
    post = null,
    // Developer-only URL setting: post=0 boots without the post-processing chain.
    advanced = params.post !== '0';
  if (
    // Developer-only URL setting: ao=0, vol=0, bloom=0 and mb=1 toggle quality flags from the URL.
    (params.ao === '0' && (game.quality.ao = false),
    params.vol === '0' && (game.quality.volSteps = 0),
    params.bloom === '0' && (game.quality.bloom = false),
    params.mb === '1' && (game.quality.motionBlur = true),
    advanced)
  )
    try {
      post = createPostProcessing(renderer, game, { noiseTex: noiseTexture });
    } catch (error) {
      advanced = false;
      console.error(
        '[render] post chain failed to initialise, using forward fallback: ' + ((error && error.stack) || error),
      );
    }
  // Developer-only URL setting: shot or show boots the fixed development shot camera.
  let fast = !!(params.shot || params.show),
    depthCopyRequested = false,
    thunderFlash = { t: 99, power: 0, value: 0 };
  if (game.events && game.events.on) {
    game.events.on('thunder', (thunder) => {
      thunderFlash.t = 0;
      thunderFlash.power = Math.min(1, (thunder && thunder.intensity) || 0.6);
      let flashAngle = Math.PI * (0.55 + Math.random() * 0.9);
      sky.material.uniforms.uFlashDir.value
        .set(Math.cos(flashAngle), 0.35 + Math.random() * 0.3, Math.sin(flashAngle) * (Math.random() < 0.5 ? -1 : 1))
        .normalize();
    });
  }
  let dynamicResolution = {
    scale: 1,
    // Developer-only URL setting: dynres=0 disables dynamic resolution.
    enabled: !(params.shot || params.show || params.dynres === '0'),
    acc: 0,
    n: 0,
    settle: 3.5,
    upWait: 4,
    upDelay: 4,
  };
  function adaptDynamicResolution(frameMillis) {
    if (!dynamicResolution.enabled || !advanced || frameMillis > 1500) return;
    if (
      ((dynamicResolution.settle -= frameMillis / 1e3),
      (dynamicResolution.upWait -= frameMillis / 1e3),
      dynamicResolution.settle > 0)
    ) {
      dynamicResolution.acc = 0;
      dynamicResolution.n = 0;
      return;
    }
    if (
      ((dynamicResolution.acc += frameMillis),
      dynamicResolution.n++,
      dynamicResolution.n < 45 && dynamicResolution.acc < 900)
    )
      return;
    let averageFrameMillis = dynamicResolution.acc / dynamicResolution.n;
    dynamicResolution.acc = 0;
    dynamicResolution.n = 0;
    let scale = dynamicResolution.scale;
    if (
      (averageFrameMillis > 21.5 && scale > 0.6
        ? ((scale = averageFrameMillis > 45 ? 0.6 : Math.max(0.6, scale - (averageFrameMillis > 30 ? 0.2 : 0.1))),
          (dynamicResolution.upDelay = Math.min(60, dynamicResolution.upDelay * 2)),
          (dynamicResolution.upWait = dynamicResolution.upDelay))
        : averageFrameMillis < 17.4 && scale < 1 && dynamicResolution.upWait <= 0
          ? ((scale = Math.min(1, scale + 0.1)), (dynamicResolution.upWait = 2))
          : averageFrameMillis < 17.4 && scale >= 1 && (dynamicResolution.upDelay = 4),
      (scale = Math.round(scale * 10) / 10),
      scale <= 0.6 && averageFrameMillis > 26)
    ) {
      dynamicResolution.floorHits = (dynamicResolution.floorHits || 0) + 1;
      let lowerQualityName = { ultra: 'high', high: 'medium', medium: 'low' }[game.quality.name];
      if (dynamicResolution.floorHits >= 2 && lowerQualityName && qualityPresets[lowerQualityName]) {
        dynamicResolution.floorHits = 0;
        dynamicResolution.scale = 0.8;
        dynamicResolution.settle = 2;
        dynamicResolution.upDelay = 4;
        console.log(
          '[render] frame time ' +
            averageFrameMillis.toFixed(0) +
            ' ms at minimum scale: dropping quality to ' +
            lowerQualityName,
        );
        try {
          renderApi.setQuality({ ...qualityPresets[lowerQualityName] });
          game.events.emit('quality:auto', { name: lowerQualityName });
        } catch {}
        return;
      }
    } else dynamicResolution.floorHits = 0;
    if (scale !== dynamicResolution.scale) {
      dynamicResolution.scale = scale;
      dynamicResolution.settle = 1;
      renderApi.resize();
    }
  }
  let prePasses = [],
    onceReported = {},
    reportOnce = (key, message) => {
      onceReported[key] || ((onceReported[key] = 1), console.error(message));
    },
    drawStats = { calls: 0, tris: 0 },
    frameCount = 0,
    lastFrameTime = 0;
  function syncViewCamera() {
    camera.updateMatrixWorld(true);
    viewCamera.matrixAutoUpdate = false;
    viewCamera.matrixWorldAutoUpdate = false;
    viewCamera.matrixWorld.copy(camera.matrixWorld);
    viewCamera.matrixWorldInverse.copy(viewCamera.matrixWorld).invert();
  }
  function renderForwardFrame() {
    if (renderer.toneMapping !== THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
    renderer.toneMappingExposure = 0.6 * renderApi.exposure * (1 - Math.min(1, Math.max(0, renderApi.post.fade)));
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(scene, viewCamera);
  }
  function renderAdvancedFrame(deltaTime) {
    if (renderer.toneMapping !== THREE.NoToneMapping) {
      renderer.toneMapping = THREE.NoToneMapping;
    }
    renderer.toneMappingExposure = 1;
    renderer.setRenderTarget(sceneTarget);
    renderer.clear(true, true, false);
    if (game.quality.name === 'ultra' || params.shot || (frameCount & 1) === 0 || !sun.shadow.map) {
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    if (depthCopyRequested) {
      post.copyDepth(depthTexture);
      renderer.setRenderTarget(sceneTarget);
    }
    gl.depthRange(0, 0.05);
    let baseEnvironmentIntensity = scene.environmentIntensity,
      savedEnvironment = scene.environment,
      interiorBox = renderApi.interiorEnv && game.level && game.level.interiorBoxes && game.level.interiorBoxes[0],
      insideInteriorBox = !!(
        interiorBox &&
        interiorBox.min &&
        camera.position.x > interiorBox.min.x &&
        camera.position.x < interiorBox.max.x &&
        camera.position.z > interiorBox.min.z &&
        camera.position.z < interiorBox.max.z &&
        camera.position.y < interiorBox.max.y
      );
    if (insideInteriorBox) {
      scene.environment = renderApi.interiorEnv;
    }
    scene.environmentIntensity =
      baseEnvironmentIntensity *
      (insideInteriorBox ? interiorEnvironmentIntensity / outdoorEnvironmentIntensity : 1) *
      (renderApi.viewFill || 1.35);
    try {
      renderer.render(scene, viewCamera);
    } finally {
      gl.depthRange(0, 1);
      scene.environmentIntensity = baseEnvironmentIntensity;
      scene.environment = savedEnvironment;
    }
    if (
      (post.run({
        hdr: sceneTarget,
        camera: camera,
        sun: sun,
        dt: deltaTime,
        post: renderApi.post,
        exposure: renderApi.exposure,
        time: game.time ? game.time.t : frameCount / 60,
        fast: fast,
        thunder: thunderFlash.value,
      }),
      renderer.setRenderTarget(null),
      shaderErrorStats.post)
    )
      throw new Error('a post shader failed to compile');
  }
  let renderApi = {
      renderer: renderer,
      scene: scene,
      camera: camera,
      viewCamera: viewCamera,
      sun: sun,
      sky: sky.mesh,
      sunDir: sunLight.dir.clone(),
      lightPool: lightPool,
      post: { damage: 0, lowHealth: 0, ads: 0, flash: 0, fade: 0, saturation: 1, focusDist: 0, shake: 0, wet: 1 },
      exposure: 1,
      env: skyEnvironment ? skyEnvironment.texture : null,
      interiorEnv: null,
      resolution: new THREE.Vector2(4, 4),
      depthTextureIsLive: false,
      tune: post ? post.TUNE : {},
      get advanced() {
        return advanced;
      },
      get autoExposure() {
        return post ? post.autoExposure : false;
      },
      set autoExposure(enabled) {
        if (post) {
          post.autoExposure = !!enabled;
        }
      },
      get depthTexture() {
        if (!post) return null;
        depthCopyRequested = true;
        try {
          return post.ensureDepthCopy();
        } catch {
          return null;
        }
      },
      addPrePass(prePass) {
        prePasses.push(prePass);
      },
      renderWorld(camera, target) {
        let previousRenderTarget = renderer.getRenderTarget(),
          shadowNeedsUpdate = renderer.shadowMap.needsUpdate,
          previousToneMapping = renderer.toneMapping,
          previousExposure = renderer.toneMappingExposure,
          layerMask = camera.layers.mask;
        camera.layers.disable(cameraLayer);
        renderer.shadowMap.needsUpdate = false;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.toneMappingExposure = 1;
        try {
          renderer.setRenderTarget(target);
          renderer.clear();
          renderer.render(scene, camera);
        } finally {
          camera.layers.mask = layerMask;
          renderer.setRenderTarget(previousRenderTarget);
          renderer.shadowMap.needsUpdate = shadowNeedsUpdate;
          renderer.toneMapping = previousToneMapping;
          renderer.toneMappingExposure = previousExposure;
        }
      },
      async onLevelReady() {
        renderer.shadowMap.needsUpdate = true;
        try {
          captureInteriorProbe();
        } catch (error) {
          console.error('[render] interior probe failed: ' + ((error && error.stack) || error));
        }
        try {
          if (
            (advanced && renderer.setRenderTarget(sceneTarget),
            await renderer.compileAsync(scene, camera),
            renderApi.interiorEnv)
          ) {
            let outdoorEnvironment = scene.environment;
            scene.environment = renderApi.interiorEnv;
            try {
              renderer.compile(scene, viewCamera);
            } finally {
              scene.environment = outdoorEnvironment;
            }
          }
        } catch {}
        renderer.setRenderTarget(null);
        dynamicResolution.settle = 3.5;
        dynamicResolution.acc = 0;
        dynamicResolution.n = 0;
      },
      setQuality(quality) {
        game.quality = quality;
        let mapSize = shadowMapSize();
        if (sun.shadow.mapSize.x !== mapSize) {
          sun.shadow.mapSize.set(mapSize, mapSize);
          if (sun.shadow.map) {
            sun.shadow.map.dispose();
            sun.shadow.map = null;
          }
        }
        let samples = quality.msaa | 0;
        if (sceneTarget.samples !== samples) {
          sceneTarget.samples = samples;
          sceneTarget.dispose();
        }
        if (post) {
          post.applyQuality();
        }
        renderApi.resize();
      },
      resize() {
        let width = Math.max(2, canvas.clientWidth || window.innerWidth),
          height = Math.max(2, canvas.clientHeight || window.innerHeight),
          pixelRatio = Math.min(window.devicePixelRatio || 1, 2),
          qualityScale = game.quality.scale || 1;
        if (advanced) {
          renderer.setPixelRatio(pixelRatio);
          renderer.setSize(width, height, false);
          let renderScale = qualityScale * dynamicResolution.scale,
            pixelBudget = { low: 1e6, medium: 15e5, high: 23e5, ultra: 37e5 }[game.quality.name] || 23e5,
            pixelCount = width * pixelRatio * height * pixelRatio * renderScale * renderScale;
          if (pixelCount > pixelBudget) {
            renderScale *= Math.sqrt(pixelBudget / pixelCount);
          }
          let targetWidth = Math.max(16, Math.round(width * pixelRatio * renderScale)),
            targetHeight = Math.max(16, Math.round(height * pixelRatio * renderScale));
          sceneTarget.setSize(targetWidth, targetHeight);
          if (depthTexture.image.width !== targetWidth || depthTexture.image.height !== targetHeight) {
            depthTexture.image.width = targetWidth;
            depthTexture.image.height = targetHeight;
            depthTexture.needsUpdate = true;
          }
          if (post) {
            post.resize(targetWidth, targetHeight);
          }
          renderApi.resolution.set(targetWidth, targetHeight);
        } else {
          renderer.setPixelRatio(pixelRatio * qualityScale);
          renderer.setSize(width, height, false);
          renderApi.resolution.set(
            Math.round(width * pixelRatio * qualityScale),
            Math.round(height * pixelRatio * qualityScale),
          );
        }
        camera.aspect = viewCamera.aspect = width / height;
        camera.updateProjectionMatrix();
        viewCamera.updateProjectionMatrix();
      },
      frame(deltaTime) {
        let now = performance.now();
        if (lastFrameTime) {
          adaptDynamicResolution(now - lastFrameTime);
        }
        lastFrameTime = now;
        frameCount++;
        renderer.info.reset();
        lightPool.update(deltaTime);
        let timeSeconds = game.time ? game.time.t : frameCount / 60;
        sky.material.uniforms.uTime.value = timeSeconds;
        thunderFlash.t += deltaTime;
        thunderFlash.value =
          thunderFlash.t < 0.9
            ? thunderFlash.power *
              Math.exp(-thunderFlash.t * 5) *
              (0.55 + 0.45 * Math.sin(thunderFlash.t * 47) * Math.sin(thunderFlash.t * 13 + 1)) *
              0.35
            : 0;
        sky.material.uniforms.uFlash.value = Math.max(0, thunderFlash.value);
        syncViewCamera();
        for (let prePass of prePasses)
          try {
            prePass(renderer, scene, camera);
          } catch (error) {
            reportOnce('pre', '[render] pre-pass threw: ' + ((error && error.stack) || error));
          }
        if (advanced)
          try {
            renderAdvancedFrame(deltaTime);
          } catch (error) {
            advanced = false;
            try {
              gl.depthRange(0, 1);
              renderer.setRenderTarget(null);
            } catch {}
            console.error(
              '[render] advanced pipeline disabled, falling back to forward rendering: ' +
                ((error && error.stack) || error),
            );
            renderApi.resize();
          }
        advanced || renderForwardFrame();
        drawStats = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      },
      stats() {
        let info = renderer.info;
        return {
          calls: drawStats.calls,
          tris: drawStats.tris,
          geos: info.memory.geometries,
          tex: info.memory.textures,
          programs: info.programs ? info.programs.length : 0,
          res: [renderApi.resolution.x, renderApi.resolution.y],
          scale: dynamicResolution.scale,
          advanced: advanced,
          softShadows: softShadowPatched,
          adapt: post && params.shot ? post.readAdapt() : undefined,
        };
      },
    },
    interiorProbe = null;
  function captureInteriorProbe() {
    let interiorBoxes = game.level && game.level.interiorBoxes;
    if (!interiorBoxes || !interiorBoxes.length) return;
    let box = interiorBoxes[0],
      centerX = (box.min.x + box.max.x) / 2,
      centerZ = (box.min.z + box.max.z) / 2,
      probeHeight = box.min.y + Math.min(2.4, (box.max.y - box.min.y) * 0.4);
    if (!interiorProbe) {
      let cubeRenderTarget = new THREE.WebGLCubeRenderTarget(128, {
        type: THREE.HalfFloatType,
        generateMipmaps: false,
      });
      interiorProbe = {
        cubeRT: cubeRenderTarget,
        cam: new THREE.CubeCamera(0.15, 300, cubeRenderTarget),
        pmrem: new THREE.PMREMGenerator(renderer),
        out: null,
      };
      interiorProbe.cam.layers.set(worldLayer);
    }
    interiorProbe.cam.position.set(centerX, probeHeight, centerZ);
    interiorProbe.cam.updateMatrixWorld(true);
    let previousToneMapping = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    sky.material.uniforms.uEnv.value = 1;
    renderer.shadowMap.needsUpdate = true;
    try {
      interiorProbe.cam.update(renderer, scene);
    } finally {
      sky.material.uniforms.uEnv.value = 0;
      renderer.toneMapping = previousToneMapping;
      renderer.setRenderTarget(null);
    }
    if (interiorProbe.out) {
      interiorProbe.out.dispose();
    }
    interiorProbe.out = interiorProbe.pmrem.fromCubemap(interiorProbe.cubeRT.texture);
    renderApi.interiorEnv = interiorProbe.out.texture;
    let assignedCount = 0,
      visitedMaterials = new Set();
    scene.traverse((object) => {
      let materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : null;
      if (materials)
        for (let material of materials)
          !material ||
            visitedMaterials.has(material) ||
            !material.userData ||
            material.userData.interior !== true ||
            !('envMap' in material) ||
            (visitedMaterials.add(material),
            (material.envMap = renderApi.interiorEnv),
            material.userData.keepEnvIntensity || (material.envMapIntensity = interiorEnvironmentIntensity),
            (material.needsUpdate = true),
            assignedCount++);
    });
    if (assignedCount) {
      console.log(`[render] interior probe assigned to ${assignedCount} material(s)`);
    }
  }
  renderApi.captureInteriorProbe = captureInteriorProbe;
  renderApi.resize();
  window.addEventListener('resize', () => renderApi.resize());
  try {
    let probeMaterial = new THREE.MeshStandardMaterial({ color: 8421504 }),
      probeMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), probeMaterial);
    probeMesh.castShadow = probeMesh.receiveShadow = true;
    probeMesh.position.set(0, 0.5, -3);
    scene.add(probeMesh);
    let renderSelfTestFrame = () => {
      syncViewCamera();
      if (advanced) {
        renderAdvancedFrame(0.016);
      } else {
        renderForwardFrame();
      }
    };
    try {
      renderSelfTestFrame();
    } catch (error) {
      if (advanced) {
        advanced = false;
        console.error(
          '[render] advanced pipeline failed its self test, using forward fallback: ' +
            ((error && error.message) || error),
        );
      }
    }
    if (shaderErrorStats.shadow && softShadowPatched) {
      restoreShadowChunk();
      softShadowPatched = false;
      shaderErrorStats.shadow = false;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      sun.shadow.radius = 2;
      probeMaterial.dispose();
      probeMesh.material = new THREE.MeshStandardMaterial({ color: 8421505 });
      console.warn('[render] soft shadow chunk rejected by the driver, using stock PCF');
      try {
        renderSelfTestFrame();
      } catch {
        advanced = false;
      }
    }
    if (
      (shaderErrorStats.sky && console.error('[render] sky shader failed to compile'),
      scene.remove(probeMesh),
      probeMesh.geometry.dispose(),
      probeMaterial.dispose(),
      probeMesh.material.dispose(),
      !advanced)
    ) {
      try {
        gl.depthRange(0, 1);
        renderer.setRenderTarget(null);
      } catch {}
      renderApi.resize();
    }
    frameCount = 0;
  } catch (error) {
    console.error('[render] self test threw: ' + ((error && error.stack) || error));
  }
  return renderApi;
}
export function showcaseRender(game) {
  let group = new THREE.Group();
  group.name = 'render-showcase';
  let addToGroup = (child) => (group.add(child), child),
    sphereGeometry = new THREE.SphereGeometry(0.42, 48, 24);
  for (let row = 0; row < 2; row++)
    for (let column = 0; column < 7; column++) {
      let material = new THREE.MeshStandardMaterial({
          color: row ? 12170408 : 8006172,
          roughness: 0.06 + column * 0.15,
          metalness: row ? 1 : 0,
        }),
        sphere = new THREE.Mesh(sphereGeometry, material);
      sphere.position.set(-3.6 + column * 1.2, 0.42 + row * 1.05, row * -1.1);
      sphere.castShadow = sphere.receiveShadow = true;
      addToGroup(sphere);
    }
  let crateLayout = [
    ['paint_orange', -5.2, 1.4, 1.3, 1.2, 2.2],
    ['steel_worn', 4.6, 1, 0.9, 1, 1.6],
    ['paint_teal', 5.6, 0.6, 2.4, 0.9, 3.6],
    ['concrete', -2.2, 0.5, 0.5, 2.6, 3.2],
  ];
  for (let [materialName, x, width, height, depth, z] of crateLayout) {
    let crate = createMesh(beveledBoxGeometry(width, height, depth, 0.03, 'bottom'), game.mats.get(materialName));
    crate.position.set(x, 0, z);
    crate.rotation.y = x * 0.2;
    addToGroup(crate);
  }
  for (let index = 0; index < 5; index++) {
    let pallet = createMesh(beveledBoxGeometry(0.5, 0.5, 0.5, 0.02, 'bottom'), game.mats.get('wood_pallet'));
    pallet.position.set(0.5 + index * 0.52, 0, 3.4 + (index % 2) * 0.04);
    addToGroup(pallet);
  }
  {
    let pallet = createMesh(beveledBoxGeometry(0.5, 0.5, 0.5, 0.02, 'bottom'), game.mats.get('wood_pallet'));
    pallet.position.set(1.3, 0.5, 3.42);
    pallet.rotation.y = 0.3;
    addToGroup(pallet);
  }
  let concreteMaterial = game.mats.get('concrete_dirty'),
    wallX = 9,
    wallHeight = 7.5,
    wallSpans = [
      [-14, -5.2],
      [-4.7, -1.6],
      [-1.1, 1.9],
      [2.4, 5.6],
      [6.3, 14],
    ];
  for (let [spanStart, spanEnd] of wallSpans) {
    let wall = createMesh(boxGeometry(0.4, wallHeight, spanEnd - spanStart, 'bottom'), concreteMaterial);
    wall.position.set(wallX, 0, (spanStart + spanEnd) / 2);
    addToGroup(wall);
  }
  {
    let wall = createMesh(boxGeometry(0.4, 1.2, 28, 'bottom'), concreteMaterial);
    wall.position.set(wallX, wallHeight, 0);
    addToGroup(wall);
  }
  let beamLayout = [
    [-12, 0, -9, 6, 4, 0.3],
    [-12, 0, -3, 6, 4, 0.3],
    [-15, 0, -6, 0.3, 4, 6.3],
    [-12, 4, -6, 6.6, 0.3, 6.6],
  ];
  for (let [x, y, z, width, height, depth] of beamLayout) {
    let beam = createMesh(boxGeometry(width, height, depth, 'bottom'), game.mats.get('steel_dark'));
    beam.position.set(x, y, z);
    addToGroup(beam);
  }
  {
    let strip = new THREE.Mesh(boxGeometry(2.4, 0.06, 0.06), game.mats.emissive(16756832, 14));
    strip.position.set(-12, 3.6, -6);
    addToGroup(strip);
  }
  {
    let lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), game.mats.emissive(16726560, 30));
    lamp.position.set(4.6, 1.02, 1.6);
    addToGroup(lamp);
  }
  return (
    game.scene.add(group),
    {
      cam: [-8.5, 1.7, 4.2],
      target: [3, 1.5, 0.4],
      update: () => {
        let postState = game.render.post,
          cycle = Math.round(game.camera.position.y * 1e3) % 10;
        postState.damage = cycle === 1 ? 0.8 : 0;
        postState.lowHealth = cycle === 2 ? 0.85 : 0;
        postState.ads = cycle === 3 ? 1 : 0;
        postState.flash = cycle === 4 ? 0.35 : 0;
        postState.fade = cycle === 5 ? 0.5 : 0;
      },
    }
  );
}

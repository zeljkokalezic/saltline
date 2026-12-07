// render module: sky, soft-shadow patch and post-processing shaders
import * as THREE from 'three';
import { defineExportGetters } from '../core/esbuild-helpers.js';
import { skyColors, sunLight } from '../core/game-core.js';
import { createRender, showcaseRender } from './create-render.js';

export var renderExports = {};
defineExportGetters(renderExports, { create: () => createRender, showcase: () => showcaseRender });
var noiseShaderPrelude = `
uniform sampler2D tNoise;
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return texture2D(tNoise, (i + f + 0.5) / 256.0).r; }
float fbm5(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s / 0.96875; }
float fbm3(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s / 0.875; }
`,
  skyShaderPrelude = `
uniform vec3 uSunDir, uZen, uHor, uHorAway, uSunCol;
float skyToSun(vec3 d){ return clamp(dot(normalize(d.xz + vec2(1e-5)), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0, 1.0); }
vec3 horizonColor(vec3 d){
  float ts = skyToSun(d);
  vec3 c = mix(uHorAway, uHorAway * 1.25 + vec3(0.05, 0.03, 0.02), smoothstep(0.2, 0.75, ts));
  c = mix(c, uHor * vec3(1.9, 1.55, 1.2), pow(ts, 6.0));
  c = mix(c, vec3(1.0, 0.60, 0.24) * 3.4, pow(ts, 34.0));
  return c;
}
`;
export function createNoiseTexture() {
  let pixels = new Uint8Array(262144),
    xorshiftState = 2654435769,
    nextRandom = () => (
      (xorshiftState ^= xorshiftState << 13),
      (xorshiftState >>>= 0),
      (xorshiftState ^= xorshiftState >>> 17),
      (xorshiftState ^= xorshiftState << 5),
      (xorshiftState >>>= 0),
      xorshiftState / 4294967296
    );
  for (let pixelIndex = 0; pixelIndex < 256 * 256; pixelIndex++) {
    pixels[pixelIndex * 4] = nextRandom() * 256;
    pixels[pixelIndex * 4 + 1] = nextRandom() * 256;
    pixels[pixelIndex * 4 + 2] = nextRandom() * 256;
    pixels[pixelIndex * 4 + 3] = 255;
  }
  let noiseTexture = new THREE.DataTexture(pixels, 256, 256, THREE.RGBAFormat, THREE.UnsignedByteType);
  return (
    (noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping),
    (noiseTexture.magFilter = noiseTexture.minFilter = THREE.LinearFilter),
    (noiseTexture.generateMipmaps = false),
    (noiseTexture.colorSpace = THREE.NoColorSpace),
    (noiseTexture.needsUpdate = true),
    noiseTexture
  );
}
var skyFragmentShader = `
// SALTLINE_SKY
precision highp float;
varying vec3 vDir;
uniform float uTime, uEnv, uFlash;
uniform vec3 uFlashDir;
${noiseShaderPrelude}
${skyShaderPrelude}

void main(){
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  float mu = dot(d, uSunDir);
  float s = max(mu, 0.0);
  float ts = skyToSun(d);

  // ---- clear sky behind / below the deck ----
  vec3 hc = horizonColor(d);
  vec3 midC = mix(vec3(0.15, 0.24, 0.36), vec3(0.72, 0.50, 0.34), pow(ts, 3.0));   // pale band above the fire
  vec3 clearC = mix(hc, midC, smoothstep(0.0, 0.17, h));
  clearC = mix(clearC, vec3(0.085, 0.145, 0.24), smoothstep(0.10, 0.5, h));
  // aureole (mie glow round the sun)
  clearC += uSunCol * vec3(1.0, 0.86, 0.68) * (pow(s, 8.0) * 0.14 + pow(s, 64.0) * 0.55 + pow(s, 600.0) * 2.2 + pow(s, 6000.0) * 14.0);

  // ---- cloud deck ----
  vec2 cuv = d.xz / (h + 0.10) * vec2(0.62, 0.95);          // rolls of cloud run roughly east-west
  vec2 wind = vec2(-0.012, 0.004) * uTime;
  vec2 q = cuv + wind;
  float warp = fbm3(q * 0.45 + 7.1);
  vec2 qq = q + (warp - 0.5) * 1.3;
  float dens = fbm5(qq);
  // rippled underside (ridged detail), fading with distance so the horizon does not alias
  float ridg = 1.0 - abs(2.0 * fbm3(qq * 3.1 + 5.0) - 1.0);
  dens = dens * 0.86 + (ridg - 0.6) * 0.16 * smoothstep(0.03, 0.25, h);
  float big = n2(q * 0.19 + 3.7);
  float body = dens * 0.74 + big * 0.36;
  float cov = smoothstep(0.31, 0.50, body);
  // the deck ends above the eastern horizon: clear, burning gap toward the sun; almost down to the sea elsewhere
  float edge = mix(0.030, 0.285, pow(ts, 1.7));
  float rag = (n2(q * 0.9 + 11.0) - 0.5) * 0.16 + (dens - 0.5) * 0.10;
  float deck = smoothstep(edge - 0.035, edge + 0.11, h + rag * (0.35 + ts));
  cov *= deck;
  // the sun always burns through a ragged hole in the gap, never sits behind solid cloud
  float hole = smoothstep(0.972, 0.9985, mu + (dens - 0.5) * 0.012);
  cov *= 1.0 - 0.93 * hole;
  // thin scud drifting in the gap (veils the sun a little, catches fire)
  float scud = smoothstep(0.55, 0.85, fbm3(q * vec2(0.55, 1.9) + 31.0)) * (1.0 - deck) * smoothstep(0.02, 0.10, h) * 0.55 * (1.0 - 0.8 * hole);

  // lighting: density gradient toward the sun = self shadowing of the underside relief
  vec2 sd = normalize(uSunDir.xz);
  float densS = fbm5(qq + sd * 0.22);
  float relief = clamp((dens - densS) * 4.5 + 0.5, 0.0, 1.0);
  float thick = smoothstep(0.40, 0.72, body);
  vec3 cool = mix(vec3(0.155, 0.195, 0.255), vec3(0.030, 0.042, 0.064), thick);       // slate, darker where the deck is thick
  cool *= 0.55 + 0.9 * relief * relief;
  cool += vec3(0.07, 0.10, 0.15) * pow(1.0 - thick, 3.0);                             // thin spots let cold light through
  // warm light raking the underside from the gap: strongest near the sun and near the deck edge
  float nearSun = pow(ts, 5.0) * exp(-max(h - edge, 0.0) * 4.5) * 0.9 + pow(s, 7.0) * 0.9;
  vec3 warm = (uHor * vec3(1.30, 0.66, 0.40)) * nearSun * (0.05 + 2.2 * relief * relief * relief) * 1.15;
  // burning rim where cloud thins at the edge of the gap
  float rim = cov * (1.0 - cov) * 4.0;
  warm += uSunCol * rim * pow(ts, 4.0) * (0.5 + 1.6 * pow(s, 6.0)) * (1.0 - 0.85 * hole);
  vec3 cloudC = cool + warm;
  // sheet lightning inside the deck
  float fl = uFlash * pow(max(dot(d, uFlashDir), 0.0), 5.0);
  cloudC += vec3(0.55, 0.68, 1.0) * fl * (0.4 + 2.2 * dens * dens);
  // aerial perspective: far cloud melts into the horizon colour
  cloudC = mix(cloudC, hc * 0.55 + cloudC * 0.45, exp(-h * 11.0));

  vec3 col = mix(clearC, cloudC, cov * 0.985);
  vec3 scudC = mix(vec3(0.10, 0.11, 0.14), uHor * 1.5, pow(ts, 3.0)) + uSunCol * pow(s, 24.0) * 2.0;
  col = mix(col, scudC, scud);

  // sun disk (not in the environment capture: the directional light is the sun there)
  float veil = (1.0 - cov * 0.92) * (1.0 - scud * 0.7);
  float disk = smoothstep(0.999905, 0.999955, mu);
  col += vec3(1.0, 0.80, 0.52) * disk * 110.0 * veil * (1.0 - uEnv);

  // below the horizon: sea haze / ground bounce (mostly hidden by geometry)
  if (d.y < 0.0) {
    float t = clamp(-d.y * 5.0, 0.0, 1.0);
    vec3 low = mix(uHorAway * 0.42, vec3(0.060, 0.064, 0.070), uEnv);
    low += uHor * 0.55 * pow(ts, 6.0) * exp(d.y * 7.0);
    col = mix(hc + uSunCol * pow(s, 48.0) * 1.5, low, smoothstep(0.0, 1.0, t));
  }
  // keep the PMREM free of fireflies
  col = mix(col, min(col, vec3(6.0)), uEnv);
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}`,
  skyVertexShader = `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`;
function createSkyUniforms(noiseTexture) {
  return {
    tNoise: { value: noiseTexture },
    uTime: { value: 0 },
    uEnv: { value: 0 },
    uFlash: { value: 0 },
    uFlashDir: { value: new THREE.Vector3(-0.5, 0.5, -0.7).normalize() },
    uSunDir: { value: sunLight.dir.clone() },
    uZen: { value: skyColors.zenith.clone() },
    uHor: { value: skyColors.horizon.clone() },
    uHorAway: { value: skyColors.horizonAway.clone() },
    uSunCol: { value: sunLight.color.clone() },
  };
}
export function createSky(noiseTexture) {
  let skyMaterial = new THREE.ShaderMaterial({
      name: 'saltline-sky',
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
      uniforms: createSkyUniforms(noiseTexture),
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
    }),
    skyGeometry = new THREE.BoxGeometry(2, 2, 2),
    skyMesh = new THREE.Mesh(skyGeometry, skyMaterial);
  return (
    (skyMesh.name = 'sky'),
    (skyMesh.frustumCulled = false),
    (skyMesh.renderOrder = -1e3),
    (skyMesh.castShadow = false),
    (skyMesh.receiveShadow = false),
    (skyMesh.matrixAutoUpdate = false),
    { mesh: skyMesh, material: skyMaterial, geometry: skyGeometry }
  );
}
export function createSkyEnvironmentMap(renderer, sky) {
  let pmremGenerator = new THREE.PMREMGenerator(renderer),
    environmentMaterial = sky.material.clone();
  environmentMaterial.uniforms.tNoise.value = sky.material.uniforms.tNoise.value;
  environmentMaterial.uniforms.uEnv.value = 1;
  let scene = new THREE.Scene(),
    skyMesh = new THREE.Mesh(sky.geometry, environmentMaterial);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
  let environmentMap = pmremGenerator.fromScene(scene, 0, 0.1, 100);
  return (environmentMaterial.dispose(), pmremGenerator.dispose(), environmentMap);
}
var shadowPatchMarker = '// SALTLINE_SHADOW',
  stockShadowChunk = null;
export function fitShadowCamera(light, areaMin, areaMax, otherMin, otherMax) {
  let sunDirection = sunLight.dir.clone().normalize(),
    center = areaMin.clone().add(areaMax).multiplyScalar(0.5);
  light.target.position.copy(center);
  light.position.copy(center).addScaledVector(sunDirection, 200);
  light.updateMatrixWorld(true);
  light.target.updateMatrixWorld(true);
  let shadowViewMatrix = new THREE.Matrix4().lookAt(light.position, center, new THREE.Vector3(0, 1, 0));
  shadowViewMatrix.setPosition(light.position);
  shadowViewMatrix.invert();
  let point = new THREE.Vector3(),
    minX = 1 / 0,
    maxX = -1 / 0,
    minY = 1 / 0,
    maxY = -1 / 0,
    nearDepth = 1 / 0,
    farDepth = -1 / 0,
    forEachShadowCorner = (boxMin, boxMax, visitCorner) => {
      for (let cornerIndex = 0; cornerIndex < 8; cornerIndex++) {
        point
          .set(
            cornerIndex & 1 ? boxMax.x : boxMin.x,
            cornerIndex & 2 ? boxMax.y : boxMin.y,
            cornerIndex & 4 ? boxMax.z : boxMin.z,
          )
          .applyMatrix4(shadowViewMatrix);
        visitCorner(point);
      }
    };
  forEachShadowCorner(areaMin, areaMax, (corner) => {
    minX = Math.min(minX, corner.x);
    maxX = Math.max(maxX, corner.x);
    minY = Math.min(minY, corner.y);
    maxY = Math.max(maxY, corner.y);
    nearDepth = Math.min(nearDepth, -corner.z);
    farDepth = Math.max(farDepth, -corner.z);
  });
  forEachShadowCorner(otherMin, otherMax, (corner) => {
    nearDepth = Math.min(nearDepth, -corner.z);
  });
  let shadowCamera = light.shadow.camera,
    margin = 1;
  return (
    (shadowCamera.left = minX - margin),
    (shadowCamera.right = maxX + margin),
    (shadowCamera.bottom = minY - margin),
    (shadowCamera.top = maxY + margin),
    (shadowCamera.near = Math.max(1, nearDepth - 4)),
    (shadowCamera.far = farDepth + 4),
    shadowCamera.updateProjectionMatrix(),
    {
      width: shadowCamera.right - shadowCamera.left,
      height: shadowCamera.top - shadowCamera.bottom,
      depth: shadowCamera.far - shadowCamera.near,
    }
  );
}
export function applySoftShadowPatch(shadowFrustum, { taps: taps = 16, searchTaps: searchTaps = 8 } = {}) {
  let chunkText = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (stockShadowChunk === null) {
    stockShadowChunk = chunkText;
  }
  let shadowChunkSource = stockShadowChunk,
    getShadowIndex = shadowChunkSource.indexOf('float getShadow('),
    cubeToUVIndex = shadowChunkSource.indexOf('vec2 cubeToUV'),
    getShadowCommentIndex = shadowChunkSource.lastIndexOf('// cubeToUV()', cubeToUVIndex);
  if (
    (getShadowCommentIndex < getShadowIndex && (getShadowCommentIndex = cubeToUVIndex),
    getShadowIndex < 0 || cubeToUVIndex < 0 || cubeToUVIndex < getShadowIndex)
  )
    return (console.warn('[render] soft shadows: unexpected Three shader chunk layout, keeping stock PCF'), false);
  let patch = `
	${shadowPatchMarker}
	const vec2 SL_FRUSTUM = vec2( ${shadowFrustum.width.toFixed(3)}, ${shadowFrustum.height.toFixed(3)} );   // metres across the shadow map
	const float SL_DEPTH = ${shadowFrustum.depth.toFixed(3)};                                       // metres across the depth range
	float slIGN( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	vec2 slVogel( int i, int n, float phi ) {
		float r = sqrt( ( float( i ) + 0.5 ) / float( n ) );
		float th = float( i ) * 2.39996323 + phi;
		return r * vec2( cos( th ), sin( th ) );
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		vec3 sc = shadowCoord.xyz;
		vec3 dx = dFdx( sc ), dy = dFdy( sc );
		bool inFrustum = sc.x >= 0.0 && sc.x <= 1.0 && sc.y >= 0.0 && sc.y <= 1.0;
		if ( ! ( inFrustum && sc.z <= 1.0 ) ) return 1.0;
		// receiver plane depth bias: depth gradient of the receiver in shadow-map uv space
		float det = dx.x * dy.y - dx.y * dy.x;
		vec2 dz = vec2( 0.0 );
		if ( abs( det ) > 1e-12 ) dz = vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det;
		vec2 texel = 1.0 / shadowMapSize;
		float maxSlope = 0.0030 / max( texel.x, texel.y );      // never bias more than ~0.6 m per kernel
		dz = clamp( dz, vec2( - maxSlope ), vec2( maxSlope ) );
		float zr = sc.z + shadowBias - ( abs( dz.x ) * texel.x + abs( dz.y ) * texel.y ) * 0.35;
		float phi = slIGN( gl_FragCoord.xy ) * 6.2831853;
		// --- blocker search ---
		vec2 searchR = ( 0.55 * shadowRadius ) / SL_FRUSTUM;     // metres -> uv
		float blk = 0.0, nb = 0.0;
		for ( int i = 0; i < ${searchTaps}; i ++ ) {
			vec2 o = slVogel( i, ${searchTaps}, phi ) * searchR;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) );
			float z = zr + dot( o, dz );
			if ( d < z ) { blk += d; nb += 1.0; }
		}
		if ( nb < 0.5 ) return 1.0;
		float avg = blk / nb;
		// --- penumbra: grows with blocker distance (sun half-angle scaled up for look) ---
		float distM = max( zr - avg, 0.0 ) * SL_DEPTH;
		float penM = clamp( distM * 0.022 * shadowRadius, 0.012 * shadowRadius, 0.60 * shadowRadius );
		vec2 filtR = max( vec2( penM ) / SL_FRUSTUM, texel * 1.25 );
		float lit = 0.0;
		for ( int i = 0; i < ${taps}; i ++ ) {
			vec2 o = slVogel( i, ${taps}, phi + 1.7 ) * filtR;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) );
			lit += step( zr + dot( o, dz ), d );
		}
		lit /= float( ${taps} );
		// fade to lit at the very edge of the map so the frustum border never shows
		vec2 e = min( sc.xy, 1.0 - sc.xy );
		lit = mix( 1.0, lit, smoothstep( 0.0, 0.02, min( e.x, e.y ) ) );
		return mix( 1.0, lit, shadowIntensity );
	}

	`;
  return (
    (THREE.ShaderChunk.shadowmap_pars_fragment =
      shadowChunkSource.slice(0, getShadowIndex) + patch + shadowChunkSource.slice(getShadowCommentIndex)),
    true
  );
}
export function restoreShadowChunk() {
  if (stockShadowChunk !== null) {
    THREE.ShaderChunk.shadowmap_pars_fragment = stockShadowChunk;
  }
}
export var shadowPatchMarkerCopy = shadowPatchMarker;
export var postShaderMarker = '// SALTLINE_POST',
  postNearDepthCutoff = '0.05',
  effectNearDepthCutoff = '0.05',
  fullscreenQuadVertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  postShaderPrelude = `
varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`,
  postExposurePrelude = `
uniform sampler2D tAdapt; uniform float uExposure, uKey, uMinE, uMaxE, uAuto;
float slExposure(){ float a = texture2D(tAdapt, vec2(0.5)).r; return uExposure * mix(1.0, clamp(pow(uKey / max(a, 1e-4), 0.85), uMinE, uMaxE), uAuto); }
`,
  depthCopyFragmentShader = `${postShaderPrelude}
uniform sampler2D tDepth;
void main(){ gl_FragDepth = texture2D(tDepth, vUv).r; gl_FragColor = vec4(0.0); }`,
  halfDepthFragmentShader = `${postShaderPrelude}
uniform sampler2D tDepth; uniform float uNear, uFar;
void main(){
  // exact texel fetch: sampling at a texel corner would pick rows unpredictably and band the AO on grazing floors
  ivec2 p = min(ivec2(gl_FragCoord.xy) * 2, textureSize(tDepth, 0) - 1);
  float d = texelFetch(tDepth, p, 0).r;
  float z = d < ${postNearDepthCutoff} ? 0.01 : (uNear * uFar) / (uFar - d * (uFar - uNear));
  gl_FragColor = vec4(z, 0.0, 0.0, 1.0);
}`,
  ambientOcclusionFragmentShader = `${postShaderPrelude}
uniform sampler2D tDepthHalf; uniform vec2 uTanHalf, uTexel; uniform float uRadius, uIntensity, uAspect;
vec3 vpos(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0) * uTanHalf * z, -z); }
void main(){
  float z0 = texture2D(tDepthHalf, vUv).r;
  if (z0 < ${effectNearDepthCutoff} || z0 > 140.0) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vpos(vUv, z0);
  vec2 ox = vec2(uTexel.x, 0.0), oy = vec2(0.0, uTexel.y);
  float zl = texture2D(tDepthHalf, vUv - ox).r, zr = texture2D(tDepthHalf, vUv + ox).r;
  float zd = texture2D(tDepthHalf, vUv - oy).r, zu = texture2D(tDepthHalf, vUv + oy).r;
  vec3 dx = abs(zl - z0) < abs(zr - z0) ? P - vpos(vUv - ox, zl) : vpos(vUv + ox, zr) - P;
  vec3 dy = abs(zd - z0) < abs(zu - z0) ? P - vpos(vUv - oy, zd) : vpos(vUv + oy, zu) - P;
  vec3 n = normalize(cross(dx, dy));
  float R = uRadius * (0.6 + 0.4 * clamp(z0 / 12.0, 0.0, 1.0));
  float rUv = clamp(R / (2.0 * z0 * uTanHalf.y), 3.0 * uTexel.y, 0.14);
  float R2 = R * R;
  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  float sum = 0.0;
  for (int i = 0; i < AO_TAPS; i++) {
    float a = (float(i) + 0.5) / float(AO_TAPS);
    float th = a * 6.2831853 * 3.0 + rot;
    vec2 o = vec2(cos(th), sin(th)) * a * rUv; o.x /= uAspect;
    vec2 uv2 = vUv + o;
    float z2 = texture2D(tDepthHalf, uv2).r;
    vec3 v = vpos(uv2, z2) - P;
    float vv = dot(v, v), vn = dot(v, n);
    float f = max(R2 - vv, 0.0);
    sum += f * f * f * max((vn - (0.015 + 0.004 * z0)) / (vv + 0.004), 0.0);
  }
  float ao = max(0.0, 1.0 - uIntensity * sum * 5.0 / (R2 * R2 * R2 * float(AO_TAPS)));
  ao = mix(ao, 1.0, smoothstep(70.0, 140.0, z0));
  gl_FragColor = vec4(ao, ao, ao, 1.0);
}`,
  volumetricFogFragmentShader = `${postShaderPrelude}
uniform sampler2D tDepthHalf, tShadow;
uniform mat4 uShadowMatrix, uCamWorld;
uniform vec3 uCamPos, uSunRad, uAmb;
uniform vec2 uTanHalf;
uniform float uHasShadow, uMaxDist, uSigma, uFarZ, uFarHaze, uFlicker, uBoxDust;
uniform vec3 uBoxMin, uBoxMax;
${skyShaderPrelude}
float shape(float h){ return 0.30 + 0.70 * exp(-max(h, 0.0) / 5.5); }
float hg(float mu, float g){ float g2 = g * g; return (1.0 - g2) / (12.566371 * pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5)); }
float sunVis(vec3 p){
  vec4 sc = uShadowMatrix * vec4(p, 1.0);
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0 || sc.z < 0.0) return 1.0;
  float d = dot(texture2D(tShadow, sc.xy), vec4(0.99609375, 0.99609375 / 256.0, 0.99609375 / 65536.0, 1.0 / 16777216.0));
  return step(sc.z - 0.0006, d);
}
void main(){
  float z = texture2D(tDepthHalf, vUv).r;
  if (z < ${effectNearDepthCutoff}) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 vd = vec3((vUv * 2.0 - 1.0) * uTanHalf, -1.0);
  float rl = length(vd);
  vec3 rd = normalize(mat3(uCamWorld) * vd);
  float dist = z * rl;
  bool isSky = z > uFarZ * 0.97;
  float maxD = min(dist, isSky ? uMaxDist * 0.55 : uMaxDist);
  float mu = dot(rd, uSunDir);
  // two-lobe phase: tight forward lobe for the gold glow toward the sun + a broad lobe so side-lit shafts stay visible
  float ph = min(hg(mu, 0.78) * 0.55 + hg(mu, 0.25) * 0.45, 1.15);
  float j = ign(gl_FragCoord.xy);
  vec3 acc = vec3(0.0); float T = 1.0; float tPrev = 0.0;
  for (int i = 0; i < VOL_STEPS; i++) {
    float f = (float(i) + 1.0) / float(VOL_STEPS);
    float t1 = maxD * f * (0.35 + 0.65 * f);              // denser sampling near the eye
    float ds = t1 - tPrev;
    vec3 p = uCamPos + rd * (tPrev + ds * j);
    float sh = uHasShadow > 0.5 ? sunVis(p) : 1.0;
    // dusty interior (the shed): thicker air so sun shafts through doors, louvres and roof holes read; less sky ambient
    vec3 bq = step(uBoxMin, p) * step(p, uBoxMax); float inb = bq.x * bq.y * bq.z;
    float ext = uSigma * shape(p.y) * (1.0 + uBoxDust * inb);
    float Ti = exp(-ext * ds);
    // art direction: beams near the eye read strongly (shafts between stacks), the far field stays a restrained veil
    float nearW = mix(2.3, 0.55, smoothstep(4.0, 85.0, tPrev + ds * j));
    vec3 src = uSunRad * (ph * sh * mix(nearW, 1.6, inb)) + uAmb * (0.40 + 0.60 * sh) * mix(1.0, 0.22, inb);
    acc += T * src * (1.0 - Ti);
    T *= Ti; tPrev = t1;
  }
  // analytic continuation for far geometry (ship, cranes, skyline): fades into the horizon colour of that direction
  if (!isSky && dist > uMaxDist) {
    float h1 = uCamPos.y + rd.y * uMaxDist, h2 = uCamPos.y + rd.y * dist;
    float tau = uSigma * uFarHaze * (dist - uMaxDist) * 0.5 * (shape(h1) + shape(h2));
    float Tf = exp(-tau);
    vec3 hc = horizonColor(rd) * 0.50 + uAmb * 0.6;
    acc += T * hc * (1.0 - Tf);
    T *= Tf;
  }
  gl_FragColor = vec4(acc, T);
}`,
  bilateralBlurFragmentShader = `${postShaderPrelude}
uniform sampler2D tSrc, tDepthHalf; uniform vec2 uDir;
void main(){
  float z0 = texture2D(tDepthHalf, vUv).r;
  float zc = min(z0, 300.0);
  vec4 acc = vec4(0.0); float ws = 0.0;
  for (int i = -3; i <= 3; i++) {
    vec2 uv = vUv + uDir * float(i);
    float z = min(texture2D(tDepthHalf, uv).r, 300.0);
    float w = (1.0 - abs(float(i)) * 0.22) * max(0.0, 1.0 - abs(z - zc) / (BLUR_TOL * zc + 0.02));
    acc += texture2D(tSrc, uv) * w; ws += w;
  }
  gl_FragColor = ws > 1e-4 ? acc / ws : texture2D(tSrc, vUv);
}`,
  compositeFragmentShader = `${postShaderPrelude}
uniform sampler2D tColor, tDepth, tDepthHalf, tAO, tVol;
uniform vec2 uHalfRes; uniform float uNear, uFar, uAoOn, uVolOn, uAoStrength;
${postExposurePrelude}
void main(){
  vec3 col = max(texture2D(tColor, vUv).rgb, vec3(0.0));
  float d = texture2D(tDepth, vUv).r;
  if (d >= ${postNearDepthCutoff}) {
    float z = (uNear * uFar) / (uFar - d * (uFar - uNear));
    // joint bilateral upsample of the half-res buffers
    vec2 hp = vUv * uHalfRes - 0.5; vec2 f = fract(hp); vec2 base = (floor(hp) + 0.5) / uHalfRes; vec2 tx = 1.0 / uHalfRes;
    float ao = 0.0; vec4 vol = vec4(0.0); float ws = 0.0;
    float zc = min(z, 300.0);
    for (int k = 0; k < 4; k++) {
      vec2 o = vec2(float(k & 1), float(k >> 1));
      vec2 uv = base + o * tx;
      float zh = min(texture2D(tDepthHalf, uv).r, 300.0);
      float w = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y);
      w *= 1.0 / (0.015 + abs(zh - zc) / zc) ;
      w = max(w, 1e-5);
      ao += texture2D(tAO, uv).r * w; vol += texture2D(tVol, uv) * w; ws += w;
    }
    ao /= ws; vol /= ws;
    if (uAoOn > 0.5 && d < 0.99999) {
      // occlusion belongs to ambient light: fade it out on brightly lit pixels so sunlit surfaces never get dirty halos
      float lit = smoothstep(0.16, 0.85, luma(col) * slExposure());
      float a = mix(1.0, ao, uAoStrength * (1.0 - 0.8 * lit));
      col *= mix(vec3(a), vec3(1.0), vec3(0.0, 0.03, 0.07));      // faintly cool occlusion
    }
    if (uVolOn > 0.5) col = col * vol.a + vol.rgb;
  }
  gl_FragColor = vec4(col, 1.0);
}`,
  motionBlurFragmentShader = `${postShaderPrelude}
uniform sampler2D tColor, tDepth; uniform mat4 uInvViewProj, uPrevViewProj; uniform float uShutter; uniform vec2 uRes;
void main(){
  vec4 c0 = texture2D(tColor, vUv);
  float d = texture2D(tDepth, vUv).r;
  if (d < ${postNearDepthCutoff}) { gl_FragColor = c0; return; }
  vec4 wp = uInvViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); wp /= wp.w;
  vec4 pc = uPrevViewProj * wp;
  vec2 puv = pc.xy / max(pc.w, 1e-4) * 0.5 + 0.5;
  vec2 vel = (vUv - puv) * uShutter;
  float len = length(vel);
  if (pc.w <= 0.0 || len * uRes.y < 0.75) { gl_FragColor = c0; return; }
  vel *= min(1.0, 0.018 / len);
  float j = ign(gl_FragCoord.xy) - 0.5;
  vec3 acc = c0.rgb; float ws = 1.0;
  for (int i = 0; i < 9; i++) {
    vec2 uv = vUv + vel * ((float(i) + 0.5 + j) / 9.0 - 0.5);
    float w = texture2D(tDepth, uv).r < ${postNearDepthCutoff} ? 0.0 : 1.0;
    acc += texture2D(tColor, uv).rgb * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`,
  bloomDownsampleFragmentShader = `${postShaderPrelude}
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 o){ return min(max(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(0.0)), vec3(400.0)); }
float kw(vec3 c){ return 1.0 / (1.0 + luma(c) * 0.08); }
void main(){
  vec3 a = s(vec2(-2.0, 2.0)), b = s(vec2(0.0, 2.0)), c = s(vec2(2.0, 2.0));
  vec3 d = s(vec2(-2.0, 0.0)), e = s(vec2(0.0, 0.0)), f = s(vec2(2.0, 0.0));
  vec3 g = s(vec2(-2.0, -2.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(2.0, -2.0));
  vec3 j = s(vec2(-1.0, 1.0)), k = s(vec2(1.0, 1.0)), l = s(vec2(-1.0, -1.0)), m = s(vec2(1.0, -1.0));
  vec3 col;
  if (uFirst > 0.5) {
    // partial Karis average on the first downsample: tames fireflies without killing the sun
    vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
    float w0 = kw(g0) * 0.125, w1 = kw(g1) * 0.125, w2 = kw(g2) * 0.125, w3 = kw(g3) * 0.125, w4 = kw(g4) * 0.5;
    col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else {
    col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  }
  gl_FragColor = vec4(col, 1.0);
}`,
  bloomUpsampleFragmentShader = `${postShaderPrelude}
uniform sampler2D tLow, tHigh; uniform vec2 uTexel; uniform float uMix;
void main(){
  vec2 o = uTexel;
  vec3 t = texture2D(tLow, vUv).rgb * 4.0;
  t += (texture2D(tLow, vUv + vec2(o.x, 0.0)).rgb + texture2D(tLow, vUv - vec2(o.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(0.0, o.y)).rgb + texture2D(tLow, vUv - vec2(0.0, o.y)).rgb) * 2.0;
  t += texture2D(tLow, vUv + o).rgb + texture2D(tLow, vUv - o).rgb + texture2D(tLow, vUv + vec2(o.x, -o.y)).rgb + texture2D(tLow, vUv + vec2(-o.x, o.y)).rgb;
  t *= 1.0 / 16.0;
  gl_FragColor = vec4(mix(texture2D(tHigh, vUv).rgb, t, uMix), 1.0);
}`,
  lensStreakFragmentShader = `${postShaderPrelude}
uniform sampler2D tSrc; uniform vec2 uDir; uniform float uThreshold;
${postExposurePrelude}
void main(){
  float thr = uThreshold / max(slExposure(), 0.2);
  vec3 acc = vec3(0.0); float ws = 0.0;
  for (int i = -7; i <= 7; i++) {
    float x = float(i); float w = exp(-x * x / 18.0);
    vec3 c = texture2D(tSrc, vUv + uDir * x).rgb;
    c = max(c - vec3(thr), vec3(0.0));
    acc += c * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`,
  exposureAdaptFragmentShader = `${postShaderPrelude}
uniform sampler2D tPrev, tLum, tDepth; uniform vec2 uSunUv; uniform float uSunOn, uRate, uVisRate, uAspect;
void main(){
  float ls = 0.0, ws = 0.0;
  for (int y = 0; y < 5; y++) for (int x = 0; x < 7; x++) {
    vec2 uv = (vec2(float(x), float(y)) + 0.5) / vec2(7.0, 5.0);
    vec2 c = uv - 0.5;
    float w = 1.0 - 0.75 * smoothstep(0.1, 0.55, length(c));       // centre-weighted metering
    float l = luma(texture2D(tLum, uv).rgb);
    ls += log(max(l, 1e-4)) * w; ws += w;
  }
  float avg = clamp(exp(ls / ws), 0.002, 40.0);
  float vis = 0.0;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + 0.5) / 12.0) * 0.011; float th = float(i) * 2.39996323;
    vec2 uv = uSunUv + vec2(cos(th) / uAspect, sin(th)) * r;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) vis += 1.0;
    else vis += step(0.99999, texture2D(tDepth, uv).r);
  }
  vis = vis / 12.0 * uSunOn;
  vec4 prev = texture2D(tPrev, vec2(0.5));
  float a = mix(prev.r, avg, uRate);
  if (!(a > 0.0) || a > 1e4) a = avg;                                 // NaN / first-frame guard
  float v = mix(prev.g, vis, uVisRate);
  if (!(v >= 0.0)) v = vis;
  gl_FragColor = vec4(a, v, 0.0, 1.0);
}`,
  lensDirtFragmentShader = `${postShaderPrelude}
${noiseShaderPrelude}
uniform float uAspect;
void main(){
  vec2 p = vUv * vec2(uAspect, 1.0);
  float acc = 0.0;
  for (int i = 0; i < 70; i++) {
    float fi = float(i);
    vec2 c = vec2(hash12(vec2(fi, 1.7)), hash12(vec2(fi, 9.2))) * vec2(uAspect, 1.0);
    float sz = mix(0.012, 0.085, pow(hash12(vec2(fi, 4.4)), 3.0));
    float r = length(p - c) / sz;
    float disc = smoothstep(1.0, 0.86, r) * (0.35 + 0.65 * smoothstep(0.35, 0.98, r));
    acc += disc * mix(0.15, 0.7, hash12(vec2(fi, 6.1)));
  }
  float smudge = fbm5(vUv * vec2(5.0, 9.0) + 3.0) * fbm3(vUv * 2.3 + 9.0);
  float streaks = pow(n2(vec2(vUv.x * 90.0, vUv.y * 2.0)), 4.0) * 0.25;
  float v = acc * 0.55 + smudge * 0.9 + streaks;
  v *= 0.45 + 0.9 * smoothstep(0.15, 0.75, length(vUv - 0.5));
  gl_FragColor = vec4(vec3(v) * vec3(1.0, 0.96, 0.9), 1.0);
}`,
  colorGradeFragmentShader = `${postShaderPrelude}
uniform sampler2D tScene, tBloom, tBlur, tStreak, tDirt;
${postExposurePrelude}
uniform vec3 uSunCol;
uniform vec2 uSunUv;
uniform float uTime, uAspect, uBloom, uDirt, uStreak, uFlare, uCA, uVignette;
uniform float uDamage, uLowHealth, uAds, uFlash, uFade, uSaturation, uSunOn, uThunder, uAgxMix;

// ---- AgX (Filament/Blender fit, as in three.js) ----
const mat3 SL_REC2020_TO_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 SL_SRGB_TO_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
vec3 slAgxContrast(vec3 x){ vec3 x2 = x * x; vec3 x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 slAgx(vec3 color){
  const mat3 inset = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float minEv = -12.47393, maxEv = 4.026069;
  color = inset * (SL_SRGB_TO_REC2020 * color);
  color = clamp((log2(max(color, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
  color = slAgxContrast(color);
  // "punchy"-style look: a little more contrast and chroma than the base AgX rendering
  float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = pow(max(color, vec3(0.0)), vec3(LOOK_POWER));
  color = l + (color - l) * LOOK_SAT;
  color = outset * color;
  color = pow(max(color, vec3(0.0)), vec3(2.2));
  return clamp(SL_REC2020_TO_SRGB * color, 0.0, 1.0);
}
vec3 slRRTODT(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 slAces(vec3 c){
  const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(outM * slRRTODT(inM * (c * 1.3)), 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }

vec3 flare(vec2 uv, vec2 sun, float vis){
  vec2 asp = vec2(uAspect, 1.0);
  vec2 p = (uv - 0.5) * asp, s = (sun - 0.5) * asp;
  vec2 dv = p - s; float r = length(dv);
  vec3 c = vec3(0.0);
  // veiling glare + a few soft diffraction spikes
  float ang = atan(dv.y, dv.x);
  float spikes = pow(abs(cos(ang * 3.0 + 0.4)), 24.0) + 0.6 * pow(abs(cos(ang * 4.0 - 1.1)), 40.0);
  c += uSunCol * (0.020 / (r * r * 9.0 + 0.010) + 0.10 * exp(-r * 3.2));
  c += uSunCol * spikes * 0.30 * exp(-r * 5.5);
  // ghosts along the sun -> centre axis
  vec3 g = vec3(0.0);
  float k0 = length(p + s * 0.38);  g += vec3(0.30, 0.75, 0.55) * smoothstep(0.085, 0.06, k0) * 0.050;
  float k1 = length(p + s * 0.82);  g += vec3(0.85, 0.45, 0.25) * smoothstep(0.045, 0.030, k1) * 0.075;
  float k2 = length(p + s * 1.35);  g += vec3(0.35, 0.50, 0.95) * smoothstep(0.17, 0.12, k2) * (0.4 + 0.6 * smoothstep(0.05, 0.16, k2)) * 0.040;
  float k3 = length(p - s * 0.45);  g += vec3(0.80, 0.70, 0.35) * smoothstep(0.030, 0.018, k3) * 0.060;
  // halo ring opposite the sun
  float hr = length(p + s * 0.15);
  g += vec3(0.45, 0.55, 0.85) * exp(-pow((hr - 0.52) * 16.0, 2.0)) * 0.035 * smoothstep(0.1, 0.5, length(s));
  c += g * uSunCol * 2.4;
  return c * vis;
}

void main(){
  vec2 c = vUv - 0.5;
  float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0)) / (0.25 * (uAspect * uAspect + 1.0));   // 0 centre .. 1 corner
  vec4 ad = texture2D(tAdapt, vec2(0.5));
  // radial chromatic aberration (tiny; grows a little when hurt)
  vec2 off = c * r2 * (uCA + uDamage * 0.006);
  vec3 col = vec3(texture2D(tScene, vUv + off).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - off).b);
  // ADS: soften the periphery
  vec3 soft = texture2D(tBlur, vUv).rgb;
  col = mix(col, soft, uAds * 0.75 * smoothstep(0.22, 0.85, r2));
  // bloom (energy conserving mix), lens dirt, anamorphic streak
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  vec3 dirt = texture2D(tDirt, vUv).rgb;
  col = mix(col, bloom, uBloom);
  col += bloom * dirt * uDirt;
  col += texture2D(tStreak, vUv).rgb * vec3(0.45, 0.62, 1.0) * uStreak;
  // sun glare + flare (occlusion-tested)
  float vis = ad.g * uSunOn;
  if (vis > 0.002) { vec3 fl = flare(vUv, uSunUv, vis) * uFlare; col += fl * (1.0 + dirt * 1.5); }
  // exposure: manual * eye adaptation
  col *= slExposure();
  col += vec3(1.0, 0.97, 0.9) * uFlash * 2.5;
  // filmic curve: ACES (Hill fit) for punch and burning oranges, pulled toward AgX so highlights roll off to white
  col = mix(slAces(col), slAgx(col), uAgxMix);

  // ---- grade (display-linear) ----
  float l = luma(col);
  // split tone: teal shadows, warm highlights
  vec3 sh = vec3(0.80, 1.01, 1.13), hi = vec3(1.07, 1.0, 0.90);
  col *= mix(sh, hi, smoothstep(0.03, 0.55, l));
  // gentle S-curve
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
  // lifted, slightly teal blacks
  col = col * 0.988 + vec3(0.006, 0.0085, 0.011);
  // saturation (gameplay driven)
  float sat = uSaturation * (1.0 - 0.65 * uLowHealth) * (1.0 - 0.5 * uDamage);
  l = luma(col);
  col = mix(vec3(l), col, sat);
  // vignette: base + low health + ADS tightening
  float vig = uVignette + uLowHealth * 0.55 + uAds * 0.22;
  float vr = smoothstep(0.15 - uAds * 0.08, 1.05, r2);
  col *= 1.0 - vig * vr * vr * (3.0 - 2.0 * vr) ;
  // damage: red-edged pulse
  float edge = smoothstep(0.18, 1.0, r2);
  col = mix(col, vec3(0.55, 0.02, 0.01) * (0.35 + l), clamp(uDamage * edge * 0.85 + uLowHealth * edge * edge * 0.25 * (0.75 + 0.25 * sin(uTime * 5.0)), 0.0, 1.0));
  col *= 1.0 - uFade;
  col = toSRGB(clamp(col, 0.0, 1.0));
  gl_FragColor = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}`,
  finalFragmentShader = `${postShaderPrelude}
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uTime, uGrain, uSharpen, uFxaa;
void main(){
  vec4 M = texture2D(tSrc, vUv);
  vec3 col = M.rgb;
  vec4 NW = texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uTexel), NE = texture2D(tSrc, vUv + vec2(1.0, -1.0) * uTexel);
  vec4 SW = texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uTexel), SE = texture2D(tSrc, vUv + vec2(1.0, 1.0) * uTexel);
  float lMin = min(M.a, min(min(NW.a, NE.a), min(SW.a, SE.a)));
  float lMax = max(M.a, max(max(NW.a, NE.a), max(SW.a, SE.a)));
  float contrast = lMax - lMin;
  if (uFxaa > 0.5 && contrast > max(0.0312, lMax * 0.10)) {
    vec2 dir = vec2(-((NW.a + NE.a) - (SW.a + SE.a)), (NW.a + SW.a) - (NE.a + SE.a));
    float dirReduce = max((NW.a + NE.a + SW.a + SE.a) * 0.03125, 0.0078125);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * uTexel;
    vec4 A = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)) + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)));
    vec4 B = A * 0.5 + 0.25 * (texture2D(tSrc, vUv - dir * 0.5) + texture2D(tSrc, vUv + dir * 0.5));
    col = (B.a < lMin || B.a > lMax) ? A.rgb : B.rgb;
  }
  // light unsharp mask, backed off on strong edges (those belong to FXAA)
  vec3 blur = (NW.rgb + NE.rgb + SW.rgb + SE.rgb) * 0.25;
  col += (M.rgb - blur) * uSharpen * (1.0 - smoothstep(0.04, 0.22, contrast));
  // animated, luminance-weighted film grain
  vec2 seed = gl_FragCoord.xy + fract(uTime * vec2(7.31, 3.17)) * vec2(311.7, 173.3);
  float g = hash12(seed) + hash12(seed + 57.3) - 1.0;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col += g * uGrain * mix(1.0, 0.30, smoothstep(0.25, 0.9, l)) * (0.35 + 0.65 * smoothstep(0.0, 0.08, l));
  // dither against banding in the sky gradients
  col += (hash12(gl_FragCoord.xy * 1.37 + 11.0) + hash12(gl_FragCoord.xy * 0.71 + 3.0) - 1.0) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;
export function createPostProcessing(renderer, game, { noiseTex: noiseTexture }) {
  let quadGeometry = new THREE.BufferGeometry();
  quadGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  );
  quadGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  let quadMesh = new THREE.Mesh(quadGeometry, null);
  quadMesh.frustumCulled = false;
  let fullscreenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    materials = [],
    makePassMaterial = (passName, fragmentShader, uniforms, overrides = {}) => {
      let material = new THREE.ShaderMaterial({
        name: 'post-' + passName,
        vertexShader: fullscreenQuadVertexShader,
        fragmentShader: `${postShaderMarker} ${passName}
${fragmentShader}`,
        uniforms: uniforms,
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        toneMapped: false,
        ...overrides,
      });
      return (materials.push(material), material);
    };
  function renderPass(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadMesh, fullscreenCamera);
  }
  let halfFloatType = THREE.HalfFloatType,
    unsignedByteType = THREE.UnsignedByteType,
    linearFilter = THREE.LinearFilter,
    nearestFilter = THREE.NearestFilter,
    makeRenderTarget = (type = halfFloatType, filter = linearFilter, options = {}) => {
      let target = new THREE.WebGLRenderTarget(4, 4, {
        type: type,
        format: THREE.RGBAFormat,
        minFilter: filter,
        magFilter: filter,
        depthBuffer: false,
        stencilBuffer: false,
        generateMipmaps: false,
        ...options,
      });
      return ((target.texture.generateMipmaps = false), target);
    },
    quality = () => game.quality,
    skyUniforms = () => ({
      uSunDir: { value: sunLight.dir.clone() },
      uZen: { value: skyColors.zenith.clone() },
      uHor: { value: skyColors.horizon.clone() },
      uHorAway: { value: skyColors.horizonAway.clone() },
      uSunCol: { value: sunLight.color.clone() },
    }),
    tuning = {
      volSunScale: 0.85,
      volAmbient: 0.2,
      volSigma: 0.0034,
      volMaxDist: 170,
      volFarHaze: 0.42,
      volInteriorDust: 6,
      aoRadius: 0.9,
      aoIntensity: 1.6,
      aoStrength: 0.95,
      bloom: 0.065,
      bloomMix: 0.62,
      dirt: 0.1,
      streak: 0.03,
      streakThreshold: 2.2,
      flare: 0.16,
      key: 0.12,
      minExposure: 0.6,
      maxExposure: 2,
      adaptTau: 1.5,
      agxMix: 0.25,
      ca: 0.0013,
      vignette: 0.3,
      grain: 0.02,
      sharpen: 0.3,
      lookPower: 1.18,
      lookSat: 1.22,
    },
    floatColorBuffer = false;
  try {
    floatColorBuffer = !!renderer.extensions.has('EXT_color_buffer_float');
  } catch {
    floatColorBuffer = false;
  }
  let targets = {
      scene: makeRenderTarget(halfFloatType, linearFilter),
      motion: makeRenderTarget(halfFloatType, linearFilter),
      ldr: makeRenderTarget(unsignedByteType, linearFilter),
      depthHalf: floatColorBuffer
        ? makeRenderTarget(THREE.FloatType, nearestFilter, { format: THREE.RedFormat })
        : makeRenderTarget(halfFloatType, nearestFilter),
      aoA: makeRenderTarget(unsignedByteType, nearestFilter),
      aoB: makeRenderTarget(unsignedByteType, nearestFilter),
      volA: makeRenderTarget(halfFloatType, nearestFilter),
      volB: makeRenderTarget(halfFloatType, nearestFilter),
      down: [],
      up: [],
      streakA: makeRenderTarget(halfFloatType, linearFilter),
      streakB: makeRenderTarget(halfFloatType, linearFilter),
      adapt: [makeRenderTarget(halfFloatType, nearestFilter), makeRenderTarget(halfFloatType, nearestFilter)],
      dirt: makeRenderTarget(unsignedByteType, linearFilter),
      depthCopy: null,
    },
    bloomLevels = 6;
  for (let level = 0; level < bloomLevels; level++) targets.down.push(makeRenderTarget(halfFloatType, linearFilter));
  for (let level = 0; level < bloomLevels - 1; level++) targets.up.push(makeRenderTarget(halfFloatType, linearFilter));
  targets.adapt[0].setSize(1, 1);
  targets.adapt[1].setSize(1, 1);
  targets.dirt.setSize(512, 288);
  let adaptIndex = 0,
    adaptFrames = 0,
    dirtRendered = false,
    size = { w: 4, h: 4, hw: 2, hh: 2 },
    exposureUniforms = {
      tAdapt: { value: null },
      uExposure: { value: 1 },
      uKey: { value: tuning.key },
      uMinE: { value: tuning.minExposure },
      uMaxE: { value: tuning.maxExposure },
      uAuto: { value: 1 },
    },
    depthCopyPass = makePassMaterial(
      'depthcopy',
      depthCopyFragmentShader,
      { tDepth: { value: null } },
      { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, colorWrite: false },
    ),
    halfDepthPass = makePassMaterial('depthhalf', halfDepthFragmentShader, {
      tDepth: { value: null },
      uNear: { value: 0.08 },
      uFar: { value: 900 },
    }),
    aoPass = makePassMaterial(
      'ao',
      ambientOcclusionFragmentShader,
      {
        tDepthHalf: { value: targets.depthHalf.texture },
        uTanHalf: { value: new THREE.Vector2() },
        uTexel: { value: new THREE.Vector2() },
        uRadius: { value: tuning.aoRadius },
        uIntensity: { value: tuning.aoIntensity },
        uAspect: { value: 1 },
      },
      { defines: { AO_TAPS: 12 } },
    ),
    volumetricFogPass = makePassMaterial(
      'vol',
      volumetricFogFragmentShader,
      {
        tDepthHalf: { value: targets.depthHalf.texture },
        tShadow: { value: null },
        uShadowMatrix: { value: new THREE.Matrix4() },
        uCamWorld: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uSunRad: { value: new THREE.Vector3() },
        uAmb: { value: new THREE.Vector3() },
        uTanHalf: { value: new THREE.Vector2() },
        uHasShadow: { value: 0 },
        uMaxDist: { value: tuning.volMaxDist },
        uSigma: { value: tuning.volSigma },
        uFarZ: { value: 900 },
        uFarHaze: { value: tuning.volFarHaze },
        uFlicker: { value: 0 },
        uBoxDust: { value: 0 },
        uBoxMin: { value: new THREE.Vector3(1e6, 1e6, 1e6) },
        uBoxMax: { value: new THREE.Vector3(-1e6, -1e6, -1e6) },
        ...skyUniforms(),
      },
      { defines: { VOL_STEPS: 16 } },
    ),
    blurAoPass = makePassMaterial(
      'blur-ao',
      bilateralBlurFragmentShader,
      { tSrc: { value: null }, tDepthHalf: { value: targets.depthHalf.texture }, uDir: { value: new THREE.Vector2() } },
      { defines: { BLUR_TOL: '0.04' } },
    ),
    blurVolPass = makePassMaterial(
      'blur-vol',
      bilateralBlurFragmentShader,
      { tSrc: { value: null }, tDepthHalf: { value: targets.depthHalf.texture }, uDir: { value: new THREE.Vector2() } },
      { defines: { BLUR_TOL: '0.30' } },
    ),
    compositePass = makePassMaterial('composite', compositeFragmentShader, {
      tColor: { value: null },
      tDepth: { value: null },
      tDepthHalf: { value: targets.depthHalf.texture },
      tAO: { value: targets.aoA.texture },
      tVol: { value: targets.volA.texture },
      uHalfRes: { value: new THREE.Vector2() },
      uNear: { value: 0.08 },
      uFar: { value: 900 },
      uAoOn: { value: 1 },
      uVolOn: { value: 1 },
      uAoStrength: { value: tuning.aoStrength },
      ...exposureUniforms,
    }),
    motionPass = makePassMaterial('motion', motionBlurFragmentShader, {
      tColor: { value: targets.scene.texture },
      tDepth: { value: null },
      uInvViewProj: { value: new THREE.Matrix4() },
      uPrevViewProj: { value: new THREE.Matrix4() },
      uShutter: { value: 0.5 },
      uRes: { value: new THREE.Vector2() },
    }),
    bloomDownPass = makePassMaterial('down', bloomDownsampleFragmentShader, {
      tSrc: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uFirst: { value: 0 },
    }),
    bloomUpPass = makePassMaterial('up', bloomUpsampleFragmentShader, {
      tLow: { value: null },
      tHigh: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uMix: { value: tuning.bloomMix },
    }),
    streakPass = makePassMaterial('streak', lensStreakFragmentShader, {
      tSrc: { value: null },
      uDir: { value: new THREE.Vector2() },
      uThreshold: { value: 0 },
      ...exposureUniforms,
    }),
    adaptPass = makePassMaterial('adapt', exposureAdaptFragmentShader, {
      tPrev: { value: null },
      tLum: { value: null },
      tDepth: { value: null },
      uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
      uSunOn: { value: 0 },
      uRate: { value: 1 },
      uVisRate: { value: 1 },
      uAspect: { value: 1 },
    }),
    dirtPass = makePassMaterial('dirt', lensDirtFragmentShader, {
      tNoise: { value: noiseTexture },
      uAspect: { value: 16 / 9 },
    }),
    gradePass = makePassMaterial(
      'grade',
      colorGradeFragmentShader,
      {
        tScene: { value: null },
        tBloom: { value: targets.up[0].texture },
        tBlur: { value: targets.down[1].texture },
        tStreak: { value: targets.streakB.texture },
        tDirt: { value: targets.dirt.texture },
        ...exposureUniforms,
        uSunCol: { value: sunLight.color.clone() },
        uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
        uTime: { value: 0 },
        uAspect: { value: 1 },
        uBloom: { value: tuning.bloom },
        uDirt: { value: tuning.dirt },
        uStreak: { value: tuning.streak },
        uFlare: { value: tuning.flare },
        uCA: { value: tuning.ca },
        uVignette: { value: tuning.vignette },
        uDamage: { value: 0 },
        uLowHealth: { value: 0 },
        uAds: { value: 0 },
        uFlash: { value: 0 },
        uFade: { value: 0 },
        uSaturation: { value: 1 },
        uSunOn: { value: 0 },
        uThunder: { value: 0 },
        uAgxMix: { value: tuning.agxMix },
      },
      { defines: { LOOK_POWER: tuning.lookPower.toFixed(3), LOOK_SAT: tuning.lookSat.toFixed(3) } },
    ),
    finalPass = makePassMaterial('final', finalFragmentShader, {
      tSrc: { value: targets.ldr.texture },
      uTexel: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uGrain: { value: tuning.grain },
      uSharpen: { value: tuning.sharpen },
      uFxaa: { value: 1 },
    }),
    currentViewProjection = new THREE.Matrix4(),
    previousViewProjection = new THREE.Matrix4(),
    inverseViewProjection = new THREE.Matrix4(),
    sunNdc = new THREE.Vector3(),
    scratchDirection = new THREE.Vector3(),
    motionHistoryValid = false;
  function applyQualityDefines() {
    let volSteps = Math.max(6, quality().volSteps | 0),
      aoTaps = quality().name === 'test' || quality().name === 'low' ? 8 : quality().name === 'ultra' ? 16 : 12;
    if (volumetricFogPass.defines.VOL_STEPS !== volSteps) {
      volumetricFogPass.defines.VOL_STEPS = volSteps;
      volumetricFogPass.needsUpdate = true;
    }
    if (aoPass.defines.AO_TAPS !== aoTaps) {
      aoPass.defines.AO_TAPS = aoTaps;
      aoPass.needsUpdate = true;
    }
  }
  function resize(width, height) {
    if (
      ((width = Math.max(8, width | 0)),
      (height = Math.max(8, height | 0)),
      (size.w = width),
      (size.h = height),
      (size.hw = Math.max(4, Math.ceil(width / 2))),
      (size.hh = Math.max(4, Math.ceil(height / 2))),
      targets.scene.setSize(width, height),
      targets.motion.setSize(width, height),
      targets.ldr.setSize(width, height),
      targets.depthCopy)
    ) {
      targets.depthCopy.setSize(width, height);
      let depthImage = targets.depthCopy.depthTexture.image;
      if (depthImage.width !== width || depthImage.height !== height) {
        depthImage.width = width;
        depthImage.height = height;
        targets.depthCopy.depthTexture.needsUpdate = true;
      }
    }
    for (let target of [targets.depthHalf, targets.aoA, targets.aoB, targets.volA, targets.volB])
      target.setSize(size.hw, size.hh);
    let levelWidth = size.hw,
      levelHeight = size.hh;
    for (let level = 0; level < bloomLevels; level++) {
      targets.down[level].setSize(levelWidth, levelHeight);
      if (level < bloomLevels - 1) {
        targets.up[level].setSize(levelWidth, levelHeight);
      }
      levelWidth = Math.max(2, levelWidth >> 1);
      levelHeight = Math.max(2, levelHeight >> 1);
    }
    targets.streakA.setSize(targets.down[2].width, targets.down[2].height);
    targets.streakB.setSize(targets.down[2].width, targets.down[2].height);
    motionHistoryValid = false;
    applyQualityDefines();
  }
  function ensureDepthCopy() {
    if (!targets.depthCopy) {
      let depthTexture = new THREE.DepthTexture(size.w, size.h);
      depthTexture.type = THREE.UnsignedIntType;
      depthTexture.minFilter = depthTexture.magFilter = nearestFilter;
      targets.depthCopy = new THREE.WebGLRenderTarget(size.w, size.h, {
        type: unsignedByteType,
        format: THREE.RGBAFormat,
        minFilter: nearestFilter,
        magFilter: nearestFilter,
        depthBuffer: true,
        stencilBuffer: false,
        depthTexture: depthTexture,
        generateMipmaps: false,
      });
      renderer.setRenderTarget(targets.depthCopy);
      renderer.setClearColor(0, 1);
      renderer.clear(true, true, false);
      renderer.setRenderTarget(null);
    }
    return targets.depthCopy.depthTexture;
  }
  function copyDepth(depthTexture) {
    if (targets.depthCopy) {
      depthCopyPass.uniforms.tDepth.value = depthTexture;
      renderPass(depthCopyPass, targets.depthCopy);
    }
  }
  function run({
    hdr: hdr,
    camera: camera,
    sun: sun,
    dt: dt,
    post: post,
    exposure: exposure,
    time: time,
    fast: fast,
    thunder: thunder,
  }) {
    let qualityPreset = quality(),
      projectionElements = camera.projectionMatrix.elements,
      tanHalfFovY = 1 / projectionElements[0],
      tanHalfFovX = 1 / projectionElements[5],
      aspect = tanHalfFovY / tanHalfFovX,
      depthTexture = hdr.depthTexture;
    exposureUniforms.tAdapt.value = targets.adapt[adaptIndex].texture;
    exposureUniforms.uExposure.value = exposure;
    exposureUniforms.uAuto.value = postProcessingApi.autoExposure ? 1 : 0;
    exposureUniforms.uKey.value = tuning.key;
    exposureUniforms.uMinE.value = tuning.minExposure;
    exposureUniforms.uMaxE.value = tuning.maxExposure;
    dirtRendered ||
      ((dirtPass.uniforms.uAspect.value = 16 / 9), renderPass(dirtPass, targets.dirt), (dirtRendered = true));
    halfDepthPass.uniforms.tDepth.value = depthTexture;
    halfDepthPass.uniforms.uNear.value = camera.near;
    halfDepthPass.uniforms.uFar.value = camera.far;
    renderPass(halfDepthPass, targets.depthHalf);
    let texelX = 1 / size.hw,
      texelY = 1 / size.hh,
      aoEnabled = !!qualityPreset.ao;
    if (aoEnabled) {
      aoPass.uniforms.uTanHalf.value.set(tanHalfFovY, tanHalfFovX);
      aoPass.uniforms.uTexel.value.set(texelX, texelY);
      aoPass.uniforms.uAspect.value = aspect;
      renderPass(aoPass, targets.aoA);
      blurAoPass.uniforms.tSrc.value = targets.aoA.texture;
      blurAoPass.uniforms.uDir.value.set(texelX, 0);
      renderPass(blurAoPass, targets.aoB);
      blurAoPass.uniforms.tSrc.value = targets.aoB.texture;
      blurAoPass.uniforms.uDir.value.set(0, texelY);
      renderPass(blurAoPass, targets.aoA);
    }
    let volumetricEnabled = (qualityPreset.volSteps | 0) > 0;
    if (volumetricEnabled) {
      let uniforms = volumetricFogPass.uniforms,
        interiorBox = game.level && game.level.interiorBoxes && game.level.interiorBoxes[0];
      if (interiorBox) {
        uniforms.uBoxMin.value.copy(interiorBox.min);
        uniforms.uBoxMax.value.copy(interiorBox.max);
        uniforms.uBoxDust.value = tuning.volInteriorDust;
      } else {
        uniforms.uBoxDust.value = 0;
      }
      let shadowTexture = sun.shadow && sun.shadow.map ? sun.shadow.map.texture : null;
      uniforms.tShadow.value = shadowTexture;
      uniforms.uHasShadow.value = shadowTexture ? 1 : 0;
      if (shadowTexture) {
        uniforms.uShadowMatrix.value.copy(sun.shadow.matrix);
      }
      uniforms.uCamWorld.value.copy(camera.matrixWorld);
      uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      uniforms.uTanHalf.value.set(tanHalfFovY, tanHalfFovX);
      uniforms.uFarZ.value = camera.far;
      let sunScale = sun.intensity * tuning.volSunScale;
      uniforms.uSunRad.value.set(sun.color.r * sunScale, sun.color.g * sunScale, sun.color.b * sunScale);
      let ambientScale = tuning.volAmbient * (1 + thunder * 1.5);
      uniforms.uAmb.value.set(
        skyColors.fog.r * ambientScale,
        skyColors.fog.g * ambientScale,
        skyColors.fog.b * ambientScale,
      );
      renderPass(volumetricFogPass, targets.volA);
      blurVolPass.uniforms.tSrc.value = targets.volA.texture;
      blurVolPass.uniforms.uDir.value.set(texelX, 0);
      renderPass(blurVolPass, targets.volB);
      blurVolPass.uniforms.tSrc.value = targets.volB.texture;
      blurVolPass.uniforms.uDir.value.set(0, texelY);
      renderPass(blurVolPass, targets.volA);
    }
    {
      let uniforms = compositePass.uniforms;
      uniforms.tColor.value = hdr.texture;
      uniforms.tDepth.value = depthTexture;
      uniforms.uHalfRes.value.set(size.hw, size.hh);
      uniforms.uNear.value = camera.near;
      uniforms.uFar.value = camera.far;
      uniforms.uAoOn.value = aoEnabled ? 1 : 0;
      uniforms.uVolOn.value = volumetricEnabled ? 1 : 0;
      renderPass(compositePass, targets.scene);
    }
    let colorTexture = targets.scene.texture;
    if (
      (currentViewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      qualityPreset.motionBlur && motionHistoryValid && dt > 0)
    ) {
      let uniforms = motionPass.uniforms;
      uniforms.tDepth.value = depthTexture;
      uniforms.uInvViewProj.value.copy(inverseViewProjection.copy(currentViewProjection).invert());
      uniforms.uPrevViewProj.value.copy(previousViewProjection);
      uniforms.uShutter.value = Math.min(0.5, 1 / 190 / Math.max(dt, 0.001));
      uniforms.uRes.value.set(size.w, size.h);
      renderPass(motionPass, targets.motion);
      colorTexture = targets.motion.texture;
    }
    if ((previousViewProjection.copy(currentViewProjection), (motionHistoryValid = true), qualityPreset.bloom)) {
      let uniforms = colorTexture,
        sourceWidth = size.w,
        sourceHeight = size.h;
      for (let level = 0; level < bloomLevels; level++) {
        bloomDownPass.uniforms.tSrc.value = uniforms;
        bloomDownPass.uniforms.uTexel.value.set(1 / sourceWidth, 1 / sourceHeight);
        bloomDownPass.uniforms.uFirst.value = level === 0 ? 1 : 0;
        renderPass(bloomDownPass, targets.down[level]);
        uniforms = targets.down[level].texture;
        sourceWidth = targets.down[level].width;
        sourceHeight = targets.down[level].height;
      }
      let lowTextureTarget = targets.down[bloomLevels - 1];
      for (let level = bloomLevels - 2; level >= 0; level--) {
        bloomUpPass.uniforms.tLow.value = lowTextureTarget.texture;
        bloomUpPass.uniforms.tHigh.value = targets.down[level].texture;
        bloomUpPass.uniforms.uTexel.value.set(1 / lowTextureTarget.width, 1 / lowTextureTarget.height);
        renderPass(bloomUpPass, targets.up[level]);
        lowTextureTarget = targets.up[level];
      }
      let texelSize = 1 / targets.streakA.width;
      streakPass.uniforms.tSrc.value = targets.down[2].texture;
      streakPass.uniforms.uDir.value.set(texelSize * 1.5, 0);
      streakPass.uniforms.uThreshold.value = tuning.streakThreshold;
      renderPass(streakPass, targets.streakA);
      streakPass.uniforms.tSrc.value = targets.streakA.texture;
      streakPass.uniforms.uDir.value.set(texelSize * 5, 0);
      streakPass.uniforms.uThreshold.value = 0;
      renderPass(streakPass, targets.streakB);
    }
    sunNdc
      .copy(sunLight.dir)
      .multiplyScalar(500)
      .add(scratchDirection.setFromMatrixPosition(camera.matrixWorld))
      .project(camera);
    camera.getWorldDirection(scratchDirection);
    let sunInFront = scratchDirection.dot(sunLight.dir) > 0.05,
      sunOffScreen = Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y)),
      sunVisibility = sunInFront ? 1 - Math.min(1, Math.max(0, (sunOffScreen - 1) / 0.3)) : 0,
      sunU = sunNdc.x * 0.5 + 0.5,
      sunV = sunNdc.y * 0.5 + 0.5;
    {
      let uniforms = adaptPass.uniforms,
        currentAdaptTarget = targets.adapt[adaptIndex],
        nextAdaptTarget = targets.adapt[1 - adaptIndex];
      uniforms.tPrev.value = currentAdaptTarget.texture;
      uniforms.tLum.value = qualityPreset.bloom ? targets.down[bloomLevels - 1].texture : colorTexture;
      uniforms.tDepth.value = depthTexture;
      uniforms.uSunUv.value.set(sunU, sunV);
      uniforms.uSunOn.value = sunVisibility;
      uniforms.uAspect.value = aspect;
      let adaptationRamping = adaptFrames < 2 || fast;
      uniforms.uRate.value = adaptationRamping ? (adaptFrames < 2 ? 1 : 0.6) : 1 - Math.exp(-dt / tuning.adaptTau);
      uniforms.uVisRate.value = adaptationRamping ? 1 : 1 - Math.exp(-dt / 0.12);
      renderPass(adaptPass, nextAdaptTarget);
      adaptIndex = 1 - adaptIndex;
      adaptFrames++;
    }
    {
      let uniforms = gradePass.uniforms;
      uniforms.tScene.value = colorTexture;
      exposureUniforms.tAdapt.value = targets.adapt[adaptIndex].texture;
      uniforms.uSunUv.value.set(sunU, sunV);
      uniforms.uSunOn.value = sunVisibility;
      uniforms.uAspect.value = aspect;
      uniforms.uTime.value = time;
      uniforms.uBloom.value = qualityPreset.bloom ? tuning.bloom : 0;
      uniforms.uDirt.value = qualityPreset.bloom ? tuning.dirt : 0;
      uniforms.uStreak.value = qualityPreset.bloom ? tuning.streak : 0;
      uniforms.uFlare.value = tuning.flare;
      uniforms.uAgxMix.value = tuning.agxMix;
      uniforms.uCA.value = tuning.ca;
      uniforms.uVignette.value = tuning.vignette;
      uniforms.uDamage.value = clamp01(post.damage);
      uniforms.uLowHealth.value = clamp01(post.lowHealth);
      uniforms.uAds.value = clamp01(post.ads);
      uniforms.uFlash.value = clamp01(post.flash);
      uniforms.uFade.value = clamp01(post.fade);
      uniforms.uSaturation.value = Number.isFinite(post.saturation) ? post.saturation : 1;
      renderPass(gradePass, targets.ldr);
    }
    {
      let uniforms = finalPass.uniforms;
      uniforms.uTexel.value.set(1 / size.w, 1 / size.h);
      uniforms.uTime.value = time;
      uniforms.uGrain.value = tuning.grain;
      uniforms.uSharpen.value = tuning.sharpen;
      renderPass(finalPass, null);
    }
  }
  let clamp01 = (value) => (value > 0 ? (value < 1 ? value : 1) : 0);
  function dispose() {
    for (let material of materials) material.dispose();
    let disposables = [
      targets.scene,
      targets.motion,
      targets.ldr,
      targets.depthHalf,
      targets.aoA,
      targets.aoB,
      targets.volA,
      targets.volB,
      targets.streakA,
      targets.streakB,
      targets.dirt,
      ...targets.down,
      ...targets.up,
      ...targets.adapt,
    ];
    if (targets.depthCopy) {
      disposables.push(targets.depthCopy);
    }
    for (let disposable of disposables) disposable.dispose();
  }
  let adaptPixels = new Uint16Array(4);
  function readAdapt() {
    try {
      renderer.readRenderTargetPixels(targets.adapt[adaptIndex], 0, 0, 1, 1, adaptPixels);
      let averageLuminance = THREE.DataUtils.fromHalfFloat(adaptPixels[0]),
        autoExposure = Math.min(
          tuning.maxExposure,
          Math.max(tuning.minExposure, Math.pow(tuning.key / Math.max(averageLuminance, 1e-4), 0.85)),
        );
      return {
        lum: +averageLuminance.toFixed(4),
        auto: +autoExposure.toFixed(3),
        sunVis: +THREE.DataUtils.fromHalfFloat(adaptPixels[1]).toFixed(2),
      };
    } catch {
      return null;
    }
  }
  let postProcessingApi = {
    readAdapt: readAdapt,
    run: run,
    resize: resize,
    copyDepth: copyDepth,
    ensureDepthCopy: ensureDepthCopy,
    applyQuality: applyQualityDefines,
    dispose: dispose,
    materials: materials,
    rt: targets,
    size: size,
    TUNE: tuning,
    autoExposure: true,
    pass: renderPass,
    quad: quadMesh,
    fsCam: fullscreenCamera,
  };
  return postProcessingApi;
}
export var outdoorEnvironmentIntensity = 2,
  interiorEnvironmentIntensity = 1;

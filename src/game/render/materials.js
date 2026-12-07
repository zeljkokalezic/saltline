// bake shaders, signage library, material library and createMaterials
import * as THREE from 'three';
import {
  surfaceBakeVertexShader,
  surfaceShaderMain,
  surfaceShaderPrelude,
  surfaceShaders,
} from './material-shaders.js';

var normalFromHeightShader = `
precision highp float;
uniform sampler2D tH; uniform vec2 uK; uniform float uTexel; in vec2 vUv; out vec4 o;
float H(vec2 uv){ vec4 t = texture(tH, uv); return t.r + t.g / 255.0; }
void main(){
  vec2 e = vec2(uTexel, 0.0);
  float l = H(vUv - e.xy), r = H(vUv + e.xy), d = H(vUv - e.yx), u = H(vUv + e.yx);
  float ld = H(vUv - e.xx), rd = H(vUv + vec2(e.x, -e.x)), lu = H(vUv + vec2(-e.x, e.x)), ru = H(vUv + e.xx);
  float gx = (r - l) * 0.5 + (ru + rd - lu - ld) * 0.25, gy = (u - d) * 0.5 + (ru + lu - rd - ld) * 0.25;
  vec3 n = normalize(vec3(-gx * uK.x, -gy * uK.y, 1.0));
  o = vec4(n * 0.5 + 0.5, 1.0);
}`,
  squaredCopyShader = `
precision highp float;
uniform sampler2D tA; uniform float uSq; in vec2 vUv; out vec4 o;
void main(){ vec4 t = texture(tA, vUv); o = uSq > 0.5 ? vec4(t.rgb * t.rgb, t.a) : t; }`;
var condensedFontStack =
    '"Big Shoulders Display", "Barlow Condensed", "Arial Narrow", Impact, "Helvetica Neue", Arial, sans-serif',
  sansFontStack = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif',
  monoFontStack = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace',
  signageColors = {
    white: [226, 223, 213],
    black: [24, 24, 26],
    yellow: [222, 172, 30],
    red: [168, 36, 28],
    navy: [24, 38, 58],
    orange: [206, 100, 30],
  },
  rgbaColorString = (rgb, alpha = 1) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`,
  charactersWithoutStencilBridges = new Set(['I', '1', ' ', '-', '.', '/', ':', ',', "'", '!', '\xB7']);
function createDecalRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 1831565813) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    return (
      (value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value),
      ((value ^ (value >>> 14)) >>> 0) / 4294967296
    );
  };
}
function hashString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function createCanvas(width, height) {
  let canvas = document.createElement('canvas');
  return ((canvas.width = width), (canvas.height = height), canvas);
}
function traceWornBlobPath(ctx, centerX, centerY, radius, random, wobble = 0.35, segments = 9) {
  ctx.beginPath();
  for (let segmentIndex = 0; segmentIndex < segments; segmentIndex++) {
    let angle = (segmentIndex / segments) * Math.PI * 2,
      segmentRadius = radius * (1 - wobble + random() * wobble * 2),
      pointX = centerX + Math.cos(angle) * segmentRadius,
      pointY = centerY + Math.sin(angle) * segmentRadius;
    if (segmentIndex) {
      ctx.lineTo(pointX, pointY);
    } else {
      ctx.moveTo(pointX, pointY);
    }
  }
  ctx.closePath();
}
function weatherCanvas(ctx, width, height, intensity, random) {
  if (intensity <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  let blobCount = Math.floor((intensity * width * height) / 700);
  for (let index = 0; index < blobCount; index++) {
    let blobRadius = Math.pow(random(), 3) * height * 0.09 + 0.6;
    ctx.globalAlpha = 0.45 + random() * 0.55;
    traceWornBlobPath(ctx, random() * width, random() * height, blobRadius, random, 0.5, 7);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  for (let index = 0; index < intensity * 16; index++) {
    let scratchX = random() * width,
      scratchY = random() * height,
      angle = (random() - 0.5) * 0.7,
      length = (0.1 + random() * 0.5) * width;
    ctx.globalAlpha = 0.5 + random() * 0.5;
    ctx.lineWidth = 0.5 + random() * random() * 3;
    ctx.beginPath();
    ctx.moveTo(scratchX, scratchY);
    ctx.lineTo(scratchX + Math.cos(angle) * length, scratchY + Math.sin(angle) * length);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.8;
  for (let chipIndex = 0; chipIndex < (intensity * width * height) / 60; chipIndex++)
    ctx.fillRect(random() * width, random() * height, 1 + random(), 1 + random());
  for (let index = 0; index < intensity * 6; index++) {
    let spotX = random() * width,
      spotY = random() * height,
      spotRadius = (0.1 + random() * 0.25) * height,
      gradient = ctx.createRadialGradient(spotX, spotY, 0, spotX, spotY, spotRadius);
    gradient.addColorStop(0, 'rgba(0,0,0,' + (0.25 + random() * 0.4) + ')');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = gradient;
    ctx.fillRect(spotX - spotRadius, spotY - spotRadius, spotRadius * 2, spotRadius * 2);
  }
  ctx.restore();
}
function measureSpacedText(ctx, characters, fontSize, fontStack, weight, spacing) {
  ctx.font = `${weight} ${fontSize}px ${fontStack}`;
  let width = 0;
  for (let character of characters) width += ctx.measureText(character).width + spacing;
  return width - spacing;
}
function drawSpacedText(ctx, text, rightX, baselineY, fontSize, color, options = {}) {
  let fontStack =
      options.font === 'sans' ? sansFontStack : options.font === 'mono' ? monoFontStack : condensedFontStack,
    weight = options.weight || 700,
    spacing = options.spacing !== undefined ? options.spacing : fontSize * 0.06,
    drawBridges = options.font !== 'sans' && options.font !== 'mono' && options.bridges !== false,
    textWidth = measureSpacedText(ctx, text, fontSize, fontStack, weight, spacing),
    scale =
      options.maxW && textWidth > options.maxW ? options.maxW / textWidth : options.fitW ? options.fitW / textWidth : 1,
    canvas = createCanvas(Math.ceil(textWidth * scale) + 8, Math.ceil(fontSize * 1.4)),
    ctx2d = canvas.getContext('2d');
  ctx2d.font = `${weight} ${fontSize}px ${fontStack}`;
  ctx2d.textBaseline = 'alphabetic';
  ctx2d.fillStyle = color;
  ctx2d.scale(scale, 1);
  let penX = 4 / scale,
    glyphBaseline = fontSize * 1.08;
  for (let character of text) {
    let characterWidth = ctx2d.measureText(character).width;
    ctx2d.fillText(character, penX, glyphBaseline);
    if (drawBridges && !charactersWithoutStencilBridges.has(character)) {
      ctx2d.save();
      ctx2d.globalCompositeOperation = 'destination-out';
      ctx2d.fillRect(penX + characterWidth * 0.5 - fontSize * 0.032, 0, fontSize * 0.064, fontSize * 1.4);
      ctx2d.restore();
    }
    penX += characterWidth + spacing;
  }
  let drawX =
    options.align === 'center'
      ? rightX - (textWidth * scale) / 2
      : options.align === 'right'
        ? rightX - textWidth * scale
        : rightX;
  return (ctx.drawImage(canvas, drawX - 4, baselineY - glyphBaseline), textWidth * scale);
}
function createSignageLibrary(game, anisotropy = 4) {
  let cache = new Map(),
    redrawCallbacks = [],
    bytes = 0;
  function createSignageMaterial(canvas, options = {}) {
    let texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    bytes += canvas.width * canvas.height * 4 * 1.34;
    let material = new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      roughness: options.rough !== undefined ? options.rough : 0.7,
      metalness: options.metal || 0,
      opacity: options.opacity !== undefined ? options.opacity : 1,
    });
    return (
      (material.name = 'decal'),
      options.doubleSide && (material.side = THREE.DoubleSide),
      { material: material, aspect: canvas.width / canvas.height, texture: texture }
    );
  }
  function createSignageDecal(decalName, width, height, options, decalOptions = {}) {
    let canvas = createCanvas(width, height),
      ctx = canvas.getContext('2d'),
      redraw = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        if (decalOptions.bleed) {
          ctx.fillStyle = rgbaColorString(decalOptions.bleed, 0.012);
          ctx.fillRect(0, 0, width, height);
        }
        options(ctx, width, height, createDecalRandom(hashString(decalName) + 17));
      };
    redraw();
    let decal = createSignageMaterial(canvas, decalOptions);
    return (
      decalOptions.text &&
        redrawCallbacks.push(() => {
          redraw();
          decal.texture.needsUpdate = true;
        }),
      decal
    );
  }
  function drawWarningTriangle(ctx, size, topY, fillColor) {
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(size / 2, topY * 0.12);
    ctx.lineTo(size * 0.9, topY * 0.84);
    ctx.lineTo(size * 0.1, topY * 0.84);
    ctx.closePath();
    ctx.lineWidth = size * 0.11;
    ctx.strokeStyle = rgbaColorString(signageColors.black);
    ctx.stroke();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineWidth = size * 0.035;
    ctx.strokeStyle = rgbaColorString(signageColors.black);
    ctx.stroke();
  }
  function drawLogo(ctx, width, height, textColor, drawMark, headline, subline, markColor) {
    ctx.fillStyle = ctx.strokeStyle = rgbaColorString(textColor);
    let markSize = height;
    ctx.save();
    ctx.translate(markSize * 0.5, markSize * 0.5);
    drawMark(ctx, markSize * 0.38, rgbaColorString(markColor || textColor));
    ctx.restore();
    drawSpacedText(ctx, headline, markSize * 1, height * 0.6, height * 0.42, rgbaColorString(textColor), {
      weight: 900,
      bridges: false,
      maxW: width - markSize * 1.05,
      spacing: height * 0.012,
    });
    ctx.fillStyle = rgbaColorString(markColor || textColor);
    ctx.fillRect(markSize * 1, height * 0.67, width - markSize * 1.12, height * 0.022);
    drawSpacedText(ctx, subline, markSize * 1, height * 0.84, height * 0.115, rgbaColorString(textColor), {
      font: 'sans',
      weight: 600,
      spacing: height * 0.035,
      maxW: width - markSize * 1.1,
    });
  }
  let decalDrawers = {
      hazard_flammable: () =>
        createSignageDecal(
          'hazard_flammable',
          256,
          256,
          (ctx, width, height, random) => {
            ctx.save();
            ctx.translate(width / 2, height / 2);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = rgbaColorString(signageColors.red);
            ctx.fillRect(-86, -86, 172, 172);
            ctx.strokeStyle = rgbaColorString(signageColors.white);
            ctx.lineWidth = 5;
            ctx.strokeRect(-76, -76, 152, 152);
            ctx.restore();
            ctx.save();
            ctx.translate(width / 2, height / 2 - 8);
            ctx.fillStyle = rgbaColorString(signageColors.white);
            ctx.beginPath();
            ctx.moveTo(2, -64);
            ctx.bezierCurveTo(34, -28, 40, 6, 24, 28);
            ctx.bezierCurveTo(12, 44, -12, 44, -24, 28);
            ctx.bezierCurveTo(-40, 6, -20, -12, -15, -34);
            ctx.bezierCurveTo(-6, -28, 0, -44, 2, -64);
            ctx.fill();
            ctx.fillStyle = rgbaColorString(signageColors.red);
            ctx.beginPath();
            ctx.moveTo(1, -10);
            ctx.bezierCurveTo(15, 6, 15, 24, 0, 31);
            ctx.bezierCurveTo(-15, 24, -13, 8, 1, -10);
            ctx.fill();
            ctx.fillStyle = rgbaColorString(signageColors.white);
            ctx.fillRect(-34, 50, 68, 6);
            ctx.restore();
            drawSpacedText(ctx, '3', width / 2, height * 0.9, 34, rgbaColorString(signageColors.white), {
              align: 'center',
              weight: 900,
              bridges: false,
            });
            weatherCanvas(ctx, width, height, 0.3, random);
          },
          { bleed: signageColors.red, text: true },
        ),
      hazard_voltage: () =>
        createSignageDecal(
          'hazard_voltage',
          256,
          256,
          (ctx, width, height, random) => {
            drawWarningTriangle(ctx, width, height, rgbaColorString(signageColors.yellow));
            ctx.fillStyle = rgbaColorString(signageColors.black);
            ctx.save();
            ctx.translate(width / 2, height * 0.56);
            ctx.beginPath();
            [
              [12, -58],
              [-24, 4],
              [-3, 4],
              [-16, 50],
              [26, -14],
              [5, -14],
              [22, -58],
            ].forEach((point, index) => (index ? ctx.lineTo(point[0], point[1]) : ctx.moveTo(point[0], point[1])));
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            weatherCanvas(ctx, width, height, 0.3, random);
          },
          { bleed: signageColors.yellow },
        ),
      hazard_general: () =>
        createSignageDecal(
          'hazard_general',
          256,
          256,
          (ctx, width, height, random) => {
            drawWarningTriangle(ctx, width, height, rgbaColorString(signageColors.yellow));
            ctx.fillStyle = rgbaColorString(signageColors.black);
            ctx.beginPath();
            ctx.moveTo(width / 2 - 13, height * 0.34);
            ctx.lineTo(width / 2 + 13, height * 0.34);
            ctx.lineTo(width / 2 + 7, height * 0.62);
            ctx.lineTo(width / 2 - 7, height * 0.62);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.arc(width / 2, height * 0.715, 11, 0, 7);
            ctx.fill();
            weatherCanvas(ctx, width, height, 0.3, random);
          },
          { bleed: signageColors.yellow },
        ),
      arrow: () =>
        createSignageDecal(
          'arrow',
          384,
          192,
          (ctx, width, height, random) => {
            ctx.fillStyle = rgbaColorString(signageColors.white);
            ctx.beginPath();
            [
              [20, 68],
              [226, 68],
              [226, 22],
              [364, 96],
              [226, 170],
              [226, 124],
              [20, 124],
            ].forEach((point, index) => (index ? ctx.lineTo(point[0], point[1]) : ctx.moveTo(point[0], point[1])));
            ctx.closePath();
            ctx.fill();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillRect(118, 0, 9, height);
            ctx.fillRect(232, 0, 7, height);
            ctx.globalCompositeOperation = 'source-over';
            weatherCanvas(ctx, width, height, 0.5, random);
          },
          { bleed: signageColors.white },
        ),
      no_entry: () =>
        createSignageDecal(
          'no_entry',
          256,
          256,
          (ctx, width, height, random) => {
            ctx.fillStyle = rgbaColorString(signageColors.white);
            ctx.beginPath();
            ctx.arc(128, 128, 112, 0, 7);
            ctx.fill();
            ctx.fillStyle = rgbaColorString(signageColors.red);
            ctx.beginPath();
            ctx.arc(128, 128, 102, 0, 7);
            ctx.fill();
            ctx.fillStyle = rgbaColorString(signageColors.white);
            ctx.fillRect(52, 106, 152, 44);
            weatherCanvas(ctx, width, height, 0.3, random);
          },
          { bleed: signageColors.red },
        ),
      logo_a: () =>
        createSignageDecal(
          'logo_a',
          640,
          192,
          (ctx, width, height, random) => {
            drawLogo(
              ctx,
              width,
              height,
              signageColors.white,
              (ctx, markSize, markColor) => {
                ctx.lineWidth = markSize * 0.13;
                ctx.beginPath();
                ctx.arc(0, 0, markSize * 0.92, 0.25 * Math.PI, 1.75 * Math.PI);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(0, -markSize * 1.08);
                ctx.lineTo(markSize * 0.26, 0);
                ctx.lineTo(0, markSize * 0.62);
                ctx.lineTo(-markSize * 0.26, 0);
                ctx.closePath();
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(markSize * 0.5, 0);
                ctx.lineTo(markSize * 1.12, -markSize * 0.1);
                ctx.lineTo(markSize * 1.12, markSize * 0.1);
                ctx.closePath();
                ctx.fill();
              },
              'NORDKAP LINE',
              'ARCTIC  \xB7  ATLANTIC  \xB7  FEEDER',
            );
            weatherCanvas(ctx, width, height, 0.35, random);
          },
          { bleed: signageColors.white, text: true },
        ),
      logo_b: () =>
        createSignageDecal(
          'logo_b',
          640,
          192,
          (ctx, width, height, random) => {
            drawLogo(
              ctx,
              width,
              height,
              signageColors.white,
              (ctx, markSize, markColor) => {
                ctx.fillStyle = markColor;
                for (let waveIndex = 0; waveIndex < 2; waveIndex++) {
                  let waveY = -markSize * 0.35 + waveIndex * markSize * 0.55,
                    waveHeight = markSize * (0.3 - waveIndex * 0.06);
                  ctx.beginPath();
                  ctx.moveTo(-markSize * 1.05, waveY - markSize * 0.25);
                  ctx.quadraticCurveTo(-markSize * 0.3, waveY - markSize * 0.2, 0, waveY + markSize * 0.35);
                  ctx.quadraticCurveTo(
                    markSize * 0.3,
                    waveY - markSize * 0.2,
                    markSize * 1.05,
                    waveY - markSize * 0.25,
                  );
                  ctx.quadraticCurveTo(
                    markSize * 0.35,
                    waveY + waveHeight * 0.2,
                    0,
                    waveY + markSize * 0.35 + waveHeight,
                  );
                  ctx.quadraticCurveTo(
                    -markSize * 0.35,
                    waveY + waveHeight * 0.2,
                    -markSize * 1.05,
                    waveY - markSize * 0.25,
                  );
                  ctx.fill();
                }
              },
              'TERN OCEANIC',
              'CONTAINER SERVICES',
              signageColors.orange,
            );
            weatherCanvas(ctx, width, height, 0.35, random);
          },
          { bleed: signageColors.white, text: true },
        ),
      logo_c: () =>
        createSignageDecal(
          'logo_c',
          640,
          192,
          (ctx, width, height, random) => {
            drawLogo(
              ctx,
              width,
              height,
              signageColors.navy,
              (ctx, markSize, markColor) => {
                ctx.beginPath();
                ctx.arc(0, markSize * 0.25, markSize * 0.55, Math.PI, 0);
                ctx.closePath();
                ctx.fill();
                ctx.lineWidth = markSize * 0.1;
                ctx.lineCap = 'butt';
                for (let rayIndex = 0; rayIndex < 7; rayIndex++) {
                  let rayAngle = Math.PI + ((rayIndex + 0.5) / 7) * Math.PI;
                  ctx.beginPath();
                  ctx.moveTo(
                    Math.cos(rayAngle) * markSize * 0.7,
                    markSize * 0.25 + Math.sin(rayAngle) * markSize * 0.7,
                  );
                  ctx.lineTo(
                    Math.cos(rayAngle) * markSize * 1.05,
                    markSize * 0.25 + Math.sin(rayAngle) * markSize * 1.05,
                  );
                  ctx.stroke();
                }
                ctx.fillRect(-markSize * 1.05, markSize * 0.42, markSize * 2.1, markSize * 0.13);
                ctx.fillRect(-markSize * 0.8, markSize * 0.68, markSize * 1.6, markSize * 0.1);
              },
              'AUREL PACIFIC',
              'DEEP SEA  \xB7  REEFER  \xB7  BULK',
            );
            weatherCanvas(ctx, width, height, 0.35, random);
          },
          { bleed: signageColors.navy, text: true },
        ),
      logo_d: () =>
        createSignageDecal(
          'logo_d',
          640,
          192,
          (ctx, width, height, random) => {
            drawLogo(
              ctx,
              width,
              height,
              signageColors.white,
              (ctx, markSize, markColor) => {
                ctx.fillRect(-markSize, -markSize, markSize * 0.5, markSize * 2);
                ctx.fillRect(markSize * 0.5, -markSize, markSize * 0.5, markSize * 2);
                ctx.fillRect(-markSize, -markSize * 0.2, markSize * 2, markSize * 0.4);
                ctx.fillStyle = markColor;
                ctx.fillRect(-markSize * 0.32, -markSize, markSize * 0.64, markSize * 0.5);
                ctx.fillRect(-markSize * 0.32, markSize * 0.5, markSize * 0.64, markSize * 0.5);
              },
              'HOLMGARD',
              'INTERMODAL  FREIGHT',
              signageColors.yellow,
            );
            weatherCanvas(ctx, width, height, 0.35, random);
          },
          { bleed: signageColors.white, text: true },
        ),
      berth4: () =>
        createSignageDecal(
          'berth4',
          640,
          224,
          (ctx, width, height, random) => {
            ctx.strokeStyle = rgbaColorString(signageColors.yellow);
            ctx.lineWidth = 12;
            ctx.strokeRect(14, 14, width - 28, height - 28);
            ctx.globalCompositeOperation = 'destination-out';
            for (let stripeX of [width * 0.25, width * 0.75]) ctx.fillRect(stripeX - 6, 0, 12, height);
            ctx.globalCompositeOperation = 'source-over';
            drawSpacedText(
              ctx,
              'BERTH 4',
              width / 2,
              height * 0.76,
              height * 0.66,
              rgbaColorString(signageColors.yellow),
              {
                align: 'center',
                weight: 900,
                maxW: width - 80,
              },
            );
            weatherCanvas(ctx, width, height, 0.55, random);
          },
          { bleed: signageColors.yellow, text: true },
        ),
      caution_stripes: () =>
        createSignageDecal(
          'caution_stripes',
          512,
          128,
          (ctx, width, height, random) => {
            ctx.fillStyle = rgbaColorString(signageColors.black);
            ctx.fillRect(0, 8, width, height - 16);
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 8, width, height - 16);
            ctx.clip();
            ctx.fillStyle = rgbaColorString(signageColors.yellow);
            for (let stripeX = -height; stripeX < width + height; stripeX += 64) {
              ctx.beginPath();
              ctx.moveTo(stripeX, height);
              ctx.lineTo(stripeX + 32, height);
              ctx.lineTo(stripeX + 32 + height, 0);
              ctx.lineTo(stripeX + height, 0);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
            weatherCanvas(ctx, width, height, 0.5, random);
          },
          { bleed: signageColors.black },
        ),
      grime_streak: () =>
        createSignageDecal(
          'grime_streak',
          128,
          256,
          (ctx, width, height, random) => {
            for (let index = 0; index < 46; index++) {
              let streakX = width * (0.12 + 0.76 * (random() * 0.5 + random() * 0.5)),
                streakLength = height * (0.25 + random() * 0.7),
                streakWidth = 1.5 + random() * random() * 12,
                streakAlpha = 0.05 + random() * 0.16,
                gradient = ctx.createLinearGradient(0, 0, 0, streakLength);
              gradient.addColorStop(0, `rgba(26,23,19,${streakAlpha})`);
              gradient.addColorStop(0.15, `rgba(26,23,19,${streakAlpha * 1.3})`);
              gradient.addColorStop(1, 'rgba(26,23,19,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(streakX - streakWidth / 2 + (random() - 0.5) * 2, 0, streakWidth, streakLength);
            }
          },
          { rough: 0.85, bleed: [26, 23, 19] },
        ),
      rust_run: () =>
        createSignageDecal(
          'rust_run',
          128,
          256,
          (ctx, width, height, random) => {
            for (let index = 0; index < 40; index++) {
              let runX = width * (0.2 + 0.6 * (random() * 0.5 + random() * 0.5)),
                runLength = height * (0.2 + random() * 0.75),
                runWidth = 1.2 + random() * random() * 9,
                runAlpha = 0.08 + random() * 0.22,
                color = random() < 0.5 ? '118,52,18' : '150,78,26',
                gradient = ctx.createLinearGradient(0, 8, 0, runLength);
              gradient.addColorStop(0, `rgba(${color},${runAlpha * 1.4})`);
              gradient.addColorStop(0.3, `rgba(${color},${runAlpha})`);
              gradient.addColorStop(1, `rgba(${color},0)`);
              ctx.fillStyle = gradient;
              ctx.fillRect(runX - runWidth / 2, 8, runWidth, runLength);
            }
            for (let index = 0; index < 9; index++) {
              ctx.fillStyle = `rgba(${random() < 0.5 ? '70,30,14' : '104,44,16'},${0.5 + random() * 0.4})`;
              traceWornBlobPath(
                ctx,
                width * (0.3 + random() * 0.4),
                6 + random() * 12,
                3 + random() * 8,
                random,
                0.5,
                7,
              );
              ctx.fill();
            }
          },
          { rough: 0.9, bleed: [118, 52, 18] },
        ),
      oil_stain: () =>
        createSignageDecal(
          'oil_stain',
          256,
          256,
          (ctx, width, height, random) => {
            for (let index = 0; index < 26; index++) {
              let angle = random() * 7,
                distance = Math.pow(random(), 1.5) * width * 0.26,
                centerX = width / 2 + Math.cos(angle) * distance,
                centerY = height / 2 + Math.sin(angle) * distance * 0.8,
                blobRadius = width * (0.06 + random() * 0.16),
                gradient = ctx.createRadialGradient(centerX, centerY, blobRadius * 0.2, centerX, centerY, blobRadius);
              gradient.addColorStop(0, `rgba(10,10,11,${0.35 + random() * 0.3})`);
              gradient.addColorStop(0.75, 'rgba(12,11,10,0.22)');
              gradient.addColorStop(1, 'rgba(12,11,10,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(centerX - blobRadius, centerY - blobRadius, blobRadius * 2, blobRadius * 2);
            }
            for (let index = 0; index < 30; index++) {
              ctx.fillStyle = `rgba(10,10,11,${0.3 + random() * 0.4})`;
              let angle = random() * 7,
                radius = width * (0.25 + random() * 0.2);
              ctx.beginPath();
              ctx.arc(
                width / 2 + Math.cos(angle) * radius,
                height / 2 + Math.sin(angle) * radius,
                1 + random() * 4,
                0,
                7,
              );
              ctx.fill();
            }
          },
          { rough: 0.12, bleed: [10, 10, 11] },
        ),
      leak_stain: () =>
        createSignageDecal(
          'leak_stain',
          192,
          256,
          (ctx, width, height, random) => {
            for (let index = 0; index < 18; index++) {
              let stainX = width * (0.3 + random() * 0.4),
                stainY = height * (0.12 + random() * 0.2),
                stainRadius = width * (0.1 + random() * 0.2),
                gradient = ctx.createRadialGradient(stainX, stainY, stainRadius * 0.5, stainX, stainY, stainRadius);
              gradient.addColorStop(0, 'rgba(150,146,130,0.0)');
              gradient.addColorStop(0.8, `rgba(168,162,140,${0.18 + random() * 0.2})`);
              gradient.addColorStop(1, 'rgba(168,162,140,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(stainX - stainRadius, stainY - stainRadius, stainRadius * 2, stainRadius * 2);
            }
            for (let index = 0; index < 22; index++) {
              let streakX = width * (0.25 + 0.5 * random()),
                streakLength = height * (0.3 + random() * 0.6),
                streakWidth = 2 + random() * 9,
                streakAlpha = 0.08 + random() * 0.16,
                color = random() < 0.6 ? '160,154,132' : '60,66,52',
                gradient = ctx.createLinearGradient(0, height * 0.2, 0, height * 0.2 + streakLength);
              gradient.addColorStop(0, `rgba(${color},${streakAlpha})`);
              gradient.addColorStop(1, `rgba(${color},0)`);
              ctx.fillStyle = gradient;
              ctx.fillRect(streakX, height * 0.2, streakWidth, streakLength);
            }
          },
          { rough: 0.8, bleed: [160, 154, 132] },
        ),
      bullet_metal: () =>
        createSignageDecal(
          'bullet_metal',
          128,
          128,
          (ctx, width, height, random) => {
            ctx.fillStyle = 'rgba(96,52,40,0.9)';
            traceWornBlobPath(ctx, 64, 64, 30, random, 0.4, 11);
            ctx.fill();
            ctx.fillStyle = 'rgba(150,152,156,0.95)';
            traceWornBlobPath(ctx, 64, 64, 22, random, 0.3, 12);
            ctx.fill();
            ctx.strokeStyle = 'rgba(205,207,210,0.9)';
            ctx.lineWidth = 1;
            for (let index = 0; index < 14; index++) {
              let angle = random() * 7;
              ctx.beginPath();
              ctx.moveTo(64 + Math.cos(angle) * 9, 64 + Math.sin(angle) * 9);
              ctx.lineTo(64 + Math.cos(angle) * (16 + random() * 10), 64 + Math.sin(angle) * (16 + random() * 10));
              ctx.stroke();
            }
            let gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 12);
            gradient.addColorStop(0, 'rgba(4,4,5,1)');
            gradient.addColorStop(0.75, 'rgba(10,10,12,1)');
            gradient.addColorStop(1, 'rgba(70,72,76,0.9)');
            ctx.fillStyle = gradient;
            traceWornBlobPath(ctx, 64, 64, 12, random, 0.15, 12);
            ctx.fill();
            ctx.strokeStyle = 'rgba(230,232,235,0.85)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(64, 64, 12.5, 3.6, 5.6);
            ctx.stroke();
          },
          { rough: 0.4, metal: 0.8, bleed: [96, 52, 40] },
        ),
      bullet_concrete: () =>
        createSignageDecal(
          'bullet_concrete',
          128,
          128,
          (ctx, width, height, random) => {
            let gradient = ctx.createRadialGradient(64, 64, 20, 64, 64, 60);
            gradient.addColorStop(0, 'rgba(176,172,162,0.5)');
            gradient.addColorStop(1, 'rgba(176,172,162,0)');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = 'rgba(168,164,154,0.95)';
            traceWornBlobPath(ctx, 64, 64, 32, random, 0.35, 13);
            ctx.fill();
            ctx.fillStyle = 'rgba(120,116,108,0.95)';
            traceWornBlobPath(ctx, 65, 66, 20, random, 0.35, 11);
            ctx.fill();
            ctx.strokeStyle = 'rgba(40,38,36,0.8)';
            ctx.lineWidth = 1;
            for (let crackIndex = 0; crackIndex < 6; crackIndex++) {
              let angle = random() * 7,
                pointX = 64 + Math.cos(angle) * 14,
                pointY = 64 + Math.sin(angle) * 14;
              ctx.beginPath();
              ctx.moveTo(pointX, pointY);
              for (let step = 0; step < 5; step++) {
                angle += (random() - 0.5) * 0.9;
                pointX += Math.cos(angle) * 8;
                pointY += Math.sin(angle) * 8;
                ctx.lineTo(pointX, pointY);
              }
              ctx.stroke();
            }
            let craterGradient = ctx.createRadialGradient(64, 64, 1, 64, 64, 11);
            craterGradient.addColorStop(0, 'rgba(18,17,16,1)');
            craterGradient.addColorStop(1, 'rgba(60,58,54,0.95)');
            ctx.fillStyle = craterGradient;
            traceWornBlobPath(ctx, 64, 64, 10, random, 0.3, 9);
            ctx.fill();
            for (let index = 0; index < 40; index++) {
              ctx.fillStyle = `rgba(${random() < 0.5 ? '90,86,80' : '190,186,176'},0.8)`;
              let angle = random() * 7,
                radius = 10 + random() * 24;
              ctx.fillRect(
                64 + Math.cos(angle) * radius,
                64 + Math.sin(angle) * radius,
                1 + random() * 2,
                1 + random() * 2,
              );
            }
          },
          { rough: 0.95, bleed: [168, 164, 154] },
        ),
      scorch: () =>
        createSignageDecal(
          'scorch',
          256,
          256,
          (ctx, width, height, random) => {
            for (let index = 0; index < 40; index++) {
              let scatterAngle = random() * 7,
                distance = Math.pow(random(), 1.2) * width * 0.3,
                pointX = width / 2 + Math.cos(scatterAngle) * distance,
                centerY = height / 2 + Math.sin(scatterAngle) * distance,
                blobRadius = width * (0.07 + random() * 0.15) * (1.2 - distance / (width * 0.4)),
                gradient = ctx.createRadialGradient(pointX, centerY, 0, pointX, centerY, Math.max(4, blobRadius));
              gradient.addColorStop(0, `rgba(8,7,6,${0.3 + random() * 0.3})`);
              gradient.addColorStop(1, 'rgba(8,7,6,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(0, 0, width, height);
            }
            ctx.strokeStyle = 'rgba(8,7,6,0.25)';
            for (let index = 0; index < 50; index++) {
              let scatterAngle = random() * 7,
                innerRadius = width * 0.1,
                outerRadius = width * (0.25 + random() * 0.22);
              ctx.lineWidth = 1 + random() * 3;
              ctx.beginPath();
              ctx.moveTo(
                width / 2 + Math.cos(scatterAngle) * innerRadius,
                height / 2 + Math.sin(scatterAngle) * innerRadius,
              );
              ctx.lineTo(
                width / 2 + Math.cos(scatterAngle) * outerRadius,
                height / 2 + Math.sin(scatterAngle) * outerRadius,
              );
              ctx.stroke();
            }
          },
          { rough: 0.95, bleed: [8, 7, 6] },
        ),
      crack: () =>
        createSignageDecal(
          'crack',
          256,
          256,
          (ctx, width, height, random) => {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            let drawCrackBranch = (startX, startY, angle, length, width, depth) => {
              ctx.strokeStyle = `rgba(20,19,18,${0.6 + 0.35 * Math.min(1, width / 2.5)})`;
              ctx.lineWidth = width;
              ctx.beginPath();
              ctx.moveTo(startX, startY);
              let segmentCount = Math.floor(length / 9);
              for (let segment = 0; segment < segmentCount; segment++) {
                angle += (random() - 0.5) * 0.8;
                startX += Math.cos(angle) * 9;
                startY += Math.sin(angle) * 9;
                ctx.lineTo(startX, startY);
                if (depth > 0 && random() < 0.22) {
                  ctx.stroke();
                  drawCrackBranch(
                    startX,
                    startY,
                    angle + (random() < 0.5 ? 1 : -1) * (0.5 + random() * 0.7),
                    length * (0.3 + random() * 0.3),
                    width * 0.6,
                    depth - 1,
                  );
                  ctx.strokeStyle = `rgba(20,19,18,${0.6 + 0.35 * Math.min(1, width / 2.5)})`;
                  ctx.lineWidth = width;
                  ctx.beginPath();
                  ctx.moveTo(startX, startY);
                }
              }
              ctx.stroke();
            };
            drawCrackBranch(width * 0.5, height * 0.5, random() * 7, width * 0.42, 2.6, 3);
            drawCrackBranch(width * 0.5, height * 0.5, random() * 7 + 2, width * 0.4, 2.2, 3);
            drawCrackBranch(width * 0.5, height * 0.5, random() * 7 + 4, width * 0.36, 1.8, 2);
          },
          { rough: 0.95, bleed: [20, 19, 18] },
        ),
      graffiti_tag: () =>
        createSignageDecal(
          'graffiti_tag',
          384,
          256,
          (ctx, width, height, random) => {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            let drawStrokes = (points, width, color) => {
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.beginPath();
                ctx.moveTo(points[0][0], points[0][1]);
                for (let index = 1; index < points.length - 1; index += 2)
                  ctx.quadraticCurveTo(points[index][0], points[index][1], points[index + 1][0], points[index + 1][1]);
                ctx.stroke();
              },
              tagColor = 'rgba(206,214,208,0.92)',
              letterStrokes = [
                [
                  [40, 60],
                  [36, 130],
                  [48, 200],
                  [70, 150],
                  [44, 128],
                  [80, 110],
                  [104, 70],
                ],
                [
                  [104, 70],
                  [76, 140],
                  [108, 190],
                  [150, 200],
                  [150, 110],
                  [140, 60],
                  [112, 84],
                ],
                [
                  [168, 196],
                  [172, 120],
                  [186, 62],
                  [200, 110],
                  [226, 92],
                  [214, 150],
                  [236, 196],
                ],
                [
                  [250, 76],
                  [300, 60],
                  [318, 66],
                  [282, 110],
                  [262, 178],
                  [300, 200],
                  [334, 176],
                ],
              ];
            for (let strokes of letterStrokes) {
              drawStrokes(strokes, 12, 'rgba(206,214,208,0.25)');
              drawStrokes(strokes, 7, tagColor);
            }
            drawStrokes(
              [
                [30, 222],
                [180, 236],
                [352, 206],
              ],
              5,
              tagColor,
            );
            drawStrokes(
              [
                [330, 40],
                [344, 30],
                [356, 44],
              ],
              5,
              tagColor,
            );
            for (let index = 0; index < 7; index++) {
              let dripX = 50 + random() * 290,
                dripY = 150 + random() * 50,
                dripLength = 12 + random() * 46,
                gradient = ctx.createLinearGradient(0, dripY, 0, dripY + dripLength);
              gradient.addColorStop(0, tagColor);
              gradient.addColorStop(1, 'rgba(206,214,208,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(dripX, dripY, 2 + random() * 2, dripLength);
            }
            for (let index = 0; index < 260; index++) {
              ctx.fillStyle = `rgba(206,214,208,${random() * 0.5})`;
              ctx.fillRect(30 + random() * 330, 40 + random() * 190, 1.2, 1.2);
            }
            weatherCanvas(ctx, width, height, 0.25, random);
          },
          { rough: 0.6, bleed: [206, 214, 208] },
        ),
      csc_plate: () =>
        createSignageDecal(
          'csc_plate',
          288,
          200,
          (ctx, width, height, random) => {
            let gradient = ctx.createLinearGradient(0, 0, width, height);
            gradient.addColorStop(0, 'rgb(150,152,150)');
            gradient.addColorStop(0.5, 'rgb(176,178,176)');
            gradient.addColorStop(1, 'rgb(138,140,138)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(3, 3, width - 6, height - 6, 8);
            } else {
              ctx.rect(3, 3, width - 6, height - 6);
            }
            ctx.fill();
            ctx.strokeStyle = 'rgba(40,42,44,0.8)';
            ctx.lineWidth = 2;
            ctx.strokeRect(11, 11, width - 22, height - 22);
            for (let [boltPosition, boltCoordinate] of [
              [20, 20],
              [width - 20, 20],
              [20, height - 20],
              [width - 20, height - 20],
            ]) {
              ctx.fillStyle = 'rgb(96,98,98)';
              ctx.beginPath();
              ctx.arc(boltPosition, boltCoordinate, 5, 0, 7);
              ctx.fill();
              ctx.fillStyle = 'rgba(230,232,232,0.7)';
              ctx.beginPath();
              ctx.arc(boltPosition - 1.2, boltCoordinate - 1.2, 2, 0, 7);
              ctx.fill();
            }
            let textColor = 'rgba(28,30,32,0.92)';
            drawSpacedText(ctx, 'SAFETY APPROVAL PLATE', width / 2, 46, 19, textColor, {
              font: 'sans',
              weight: 600,
              align: 'center',
              spacing: 1.5,
              maxW: width - 60,
            });
            [
              'APPROVAL REF   SL/PA-4207/19',
              'DATE MANUFACTURED   03/2019',
              'IDENT NO   SLTU 402719 6',
              'MAX GROSS   30 480 KG',
              'STACKING LOAD   192 000 KG',
              'RACKING TEST   150 KN',
              'NEXT EXAM   09/2027',
            ].forEach((line, index) => {
              drawSpacedText(ctx, line, 30, 70 + index * 16.5, 11, textColor, {
                font: 'mono',
                weight: 500,
                spacing: 0,
                maxW: width - 60,
              });
              ctx.fillStyle = 'rgba(28,30,32,0.35)';
              ctx.fillRect(30, 73 + index * 16.5, width - 60, 1);
            });
            ctx.fillStyle = 'rgba(60,40,24,0.25)';
            for (let index = 0; index < 30; index++) {
              traceWornBlobPath(ctx, random() * width, random() * height, 2 + random() * 9, random, 0.5, 7);
              ctx.fill();
            }
          },
          { rough: 0.45, metal: 0.75, text: true },
        ),
      numbers_0_9: () =>
        createSignageDecal(
          'numbers_0_9',
          640,
          128,
          (ctx, width, height, random) => {
            for (let digit = 0; digit < 10; digit++)
              drawSpacedText(
                ctx,
                String(digit),
                digit * 64 + 32,
                height * 0.86,
                height * 0.92,
                rgbaColorString(signageColors.white),
                {
                  align: 'center',
                  weight: 900,
                  maxW: 54,
                },
              );
            weatherCanvas(ctx, width, height, 0.3, random);
          },
          { bleed: signageColors.white, text: true },
        ),
    },
    names = Object.keys(decalDrawers),
    warnedNames = new Set();
  function getDecal(decalName) {
    let decal = cache.get('d:' + decalName);
    if (decal) return decal;
    let drawer = decalDrawers[decalName];
    if (!drawer) {
      warnedNames.has(decalName) || (warnedNames.add(decalName), console.warn(`[mats] unknown decal "${decalName}"`));
      decal = getDecal('grime_streak');
    } else {
      let drawn = drawer();
      decal = { material: drawn.material, aspect: drawn.aspect };
      decal.material.name = 'decal_' + decalName;
    }
    return (cache.set('d:' + decalName, decal), decal);
  }
  function getNumber(value) {
    let cacheKey = 'n:' + value,
      cached = cache.get(cacheKey);
    if (cached) return cached;
    let numbersMaterial = getDecal('numbers_0_9').material,
      map = numbersMaterial.map.clone();
    map.repeat.set(0.1, 1);
    map.offset.set((Math.abs(value | 0) % 10) / 10, 0);
    map.needsUpdate = true;
    let material = numbersMaterial.clone();
    return (
      (material.map = map),
      redrawCallbacks.push(() => {
        map.needsUpdate = true;
      }),
      (cached = { material: material, aspect: 0.5 }),
      cache.set(cacheKey, cached),
      cached
    );
  }
  function getLabel(text, options = {}) {
    text = String(text === undefined ? '' : text).toUpperCase() || ' ';
    let colorName = signageColors[options.color] ? options.color : 'white',
      font = options.font === 'sans' ? 'sans' : 'stencil',
      distress = options.distress !== undefined ? +options.distress : 0.35,
      cacheKey = `l:${text}|${colorName}|${font}|${distress}`,
      cached = cache.get(cacheKey);
    if (cached) return cached;
    let logicalWidth = 128,
      logicalHeight = 100,
      measureCtx = createCanvas(4, 4).getContext('2d'),
      fontStack = font === 'sans' ? sansFontStack : condensedFontStack,
      weight = font === 'sans' ? 600 : 700,
      spacing = logicalHeight * 0.06,
      textWidth = measureSpacedText(measureCtx, text, logicalHeight, fontStack, weight, spacing),
      fitScale = Math.min(1, 2e3 / (textWidth + 32)),
      canvasWidth = Math.max(48, Math.ceil((textWidth + 32) * fitScale)),
      canvasHeight = Math.ceil(logicalWidth * fitScale),
      decal = createSignageDecal(
        cacheKey,
        canvasWidth,
        canvasHeight,
        (ctx, width, height, random) => {
          ctx.save();
          ctx.scale(fitScale, fitScale);
          drawSpacedText(ctx, text, 16, logicalWidth * 0.84, logicalHeight, rgbaColorString(signageColors[colorName]), {
            font: font,
            weight: weight,
            spacing: spacing,
            fitW: textWidth,
          });
          ctx.restore();
          weatherCanvas(ctx, width, height, distress, random);
        },
        { bleed: signageColors[colorName], text: true, rough: 0.65 },
      );
    return (
      (cached = { material: decal.material, aspect: decal.aspect }),
      (cached.material.name = 'label'),
      cache.set(cacheKey, cached),
      cached
    );
  }
  try {
    if (typeof document < 'u' && document.fonts && document.fonts.load) {
      let timeoutHandle = 0,
        redrawAll = () => {
          timeoutHandle = 0;
          for (let redraw of redrawCallbacks)
            try {
              redraw();
            } catch {}
        };
      for (let fontSpec of [
        '700 20px "Big Shoulders Display"',
        '900 20px "Big Shoulders Display"',
        '600 20px "Barlow Condensed"',
        '500 20px "IBM Plex Mono"',
      ])
        document.fonts.load(fontSpec).then(
          (fontFaces) => {
            if (fontFaces && fontFaces.length && !timeoutHandle) {
              timeoutHandle = setTimeout(redrawAll, 120);
            }
          },
          () => {},
        );
    }
  } catch {}
  return { decal: getDecal, label: getLabel, number: getNumber, names: names, bytes: () => bytes };
}
var surfaceBakeSettings = {
    asphalt: { fn: 'asphalt', size: 1, tile: 2, bump: 1.6, hero: true },
    concrete: { fn: 'concrete', size: 1, tile: 3, bump: 2.5 },
    brick: { fn: 'brick', size: 0.5, tile: 1.8, bump: 6 },
    epoxy: { fn: 'epoxy', size: 0.5, tile: 4, bump: 3 },
    paint: { fn: 'paint', size: 1, tile: 2.5, bump: 2.5, p: [0.5] },
    hull: { fn: 'hull', size: 0.5, tile: 4, bump: 12 },
    galv: { fn: 'galv', size: 0.5, tile: 1, bump: 0.8 },
    metal: { fn: 'metal', size: 0.5, tile: 1, bump: 0.5, p: [1] },
    brushed: { fn: 'brushed', size: 0.5, tile: 0.5, bump: 0.4 },
    rust: { fn: 'rust', size: 0.5, tile: 1.2, bump: 3 },
    diamond: { fn: 'diamond', size: 0.5, tile: 0.5, bump: 2 },
    corrugated: { fn: 'corrugated', size: 0.5, tile: [0.762, 2.286], bump: 19 },
    chainlink: { fn: 'chainlink', size: 0.5, tile: 0.5, bump: 5 },
    hazard: { fn: 'hazard', size: 0.5, tile: 1, bump: 2.5 },
    gunmetal: { fn: 'gunmetal', size: 0.5, tile: 0.25, bump: 0.3, p: [0.6] },
    anodized: { fn: 'gunmetal', size: 0.5, tile: 0.25, bump: 0.25, p: [0.2], seed: 11 },
    polymer: { fn: 'polymer', size: 0.25, tile: 0.1, bump: 0.4 },
    carbon: { fn: 'carbon', size: 0.25, tile: 0.05, bump: 0.5 },
    fabric: { fn: 'fabric', size: 0.25, tile: 0.05, bump: 0.4 },
    armor: { fn: 'armor', size: 0.5, tile: 0.5, bump: 0.8 },
    wood: { fn: 'wood', size: 0.5, tile: 1.2, bump: 2.6 },
    plastic: { fn: 'plastic', size: 0.5, tile: 1, bump: 1 },
    tarp: { fn: 'tarp', size: 0.5, tile: 1.5, bump: 20 },
    cardboard: { fn: 'cardboard', size: 0.5, tile: 1, bump: 0.8 },
    rope: { fn: 'rope', size: 0.25, tile: 0.1, bump: 4 },
    tire: { fn: 'tire', size: 0.5, tile: [0.5, 0.3], bump: 7 },
    glass: { fn: 'glass', size: 0.5, tile: 1.5, bump: 1.5, p: [0.3] },
    glass_dirty: { fn: 'glass', size: 0.5, tile: 1.5, bump: 1.5, p: [1], seed: 40 },
    water: { fn: 'water', size: 0.25, tile: 4, bump: 30 },
  },
  defaultWetnessParams = [0.42, 0.38, 0.5, 0],
  paintedWetnessParams = [0.05, 0.62, 0.65, 0.7],
  metalWetnessParams = [0, 0.7, 0.55, 0.5],
  rustedSteelWetnessParams = [0.3, 0.6, 0.55, 0],
  plasticWetnessParams = [0.08, 0.62, 0.6, 0.5],
  woodWetnessParams = [0.4, 0.5, 0.6, 0],
  transparentWetnessParams = [0, 1, 0, 0],
  concreteMacroParams = [0.22, 0.12, 0.35, 0.35],
  defaultMacroParams = [0.14, 0.1, 0.8, 0.2],
  fineDetailMacroParams = [0.07, 0.06, 3, 0],
  transparentMacroParams = [0, 0, 1, 0],
  defineMaterial = (set, overrides = {}) => ({
    set: set,
    tint: 0,
    color: 16777215,
    rough: 1,
    metal: 1,
    wet: defaultWetnessParams,
    macro: defaultMacroParams,
    nrm: 1,
    ...overrides,
  }),
  definePaintMaterial = (color) =>
    defineMaterial('paint', { tint: 1, color: color, wet: paintedWetnessParams, macro: [0.2, 0.16, 0.4, 0.45] }),
  materialDefinitions = {
    asphalt: defineMaterial('asphalt', { wet: [0.45, 0.3, 0.5, 0], macro: concreteMacroParams }),
    concrete: defineMaterial('concrete', { macro: concreteMacroParams }),
    concrete_dirty: defineMaterial('concrete', { color: 13616822, macro: [0.3, 0.15, 0.35, 0.9] }),
    concrete_painted: defineMaterial('concrete', {
      tint: 2,
      color: 9343638,
      rough: 0.9,
      wet: [0.15, 0.55, 0.6, 0.3],
      macro: [0.14, 0.1, 0.5, 0.3],
    }),
    brick: defineMaterial('brick'),
    floor_epoxy: defineMaterial('epoxy', { wet: [0.04, 0.75, 0.4, 0], macro: [0.12, 0.2, 0.45, 0.25] }),
    paint_red: definePaintMaterial(8200729),
    paint_blue: definePaintMaterial(2047846),
    paint_green: definePaintMaterial(2906692),
    paint_yellow: definePaintMaterial(12159516),
    paint_orange: definePaintMaterial(11751962),
    paint_white: definePaintMaterial(12172214),
    paint_grey: definePaintMaterial(5922920),
    paint_teal: definePaintMaterial(2055523),
    steel_galv: defineMaterial('galv', { wet: metalWetnessParams }),
    steel_dark: defineMaterial('metal', { tint: 1, color: 4014406, rough: 1.15, wet: metalWetnessParams }),
    steel_worn: defineMaterial('metal', { tint: 1, color: 9080466, rough: 0.9, wet: metalWetnessParams }),
    steel_bare: defineMaterial('brushed', {
      tint: 1,
      color: 11843771,
      wet: metalWetnessParams,
      macro: fineDetailMacroParams,
    }),
    steel_rust: defineMaterial('rust', { wet: rustedSteelWetnessParams }),
    diamond_plate: defineMaterial('diamond', { wet: metalWetnessParams }),
    corrugated_roof: defineMaterial('corrugated', { wet: metalWetnessParams }),
    chainlink: defineMaterial('chainlink', {
      tint: 3,
      alphaCut: true,
      side: 2,
      wet: transparentWetnessParams,
      macro: transparentMacroParams,
    }),
    aluminium: defineMaterial('brushed', {
      tint: 1,
      color: 12896459,
      rough: 1.15,
      wet: metalWetnessParams,
      macro: fineDetailMacroParams,
    }),
    brass: defineMaterial('brushed', {
      tint: 1,
      color: 12753477,
      rough: 0.9,
      wet: metalWetnessParams,
      macro: [0.1, 0.08, 20, 0],
    }),
    hazard_stripes: defineMaterial('hazard', { wet: paintedWetnessParams }),
    gunmetal: defineMaterial('gunmetal', {
      tint: 1,
      color: 2764081,
      wet: [0, 0.75, 0.6, 0.5],
      macro: [0.08, 0.06, 6, 0],
    }),
    anodized_black: defineMaterial('anodized', {
      tint: 1,
      color: 1184790,
      rough: 0.72,
      metal: 0.9,
      wet: [0, 0.75, 0.6, 0.5],
      macro: [0.06, 0.05, 6, 0],
    }),
    polymer_black: defineMaterial('polymer', {
      tint: 1,
      color: 1513498,
      wet: [0, 0.7, 0.6, 0.5],
      macro: [0.06, 0.06, 6, 0],
    }),
    polymer_tan: defineMaterial('polymer', {
      tint: 1,
      color: 7299144,
      wet: [0, 0.7, 0.6, 0.5],
      macro: [0.06, 0.06, 6, 0],
    }),
    rubber: defineMaterial('polymer', {
      tint: 1,
      color: 1052688,
      rough: 1.4,
      wet: [0.05, 0.6, 0.6, 0.4],
      macro: [0.06, 0.06, 6, 0],
    }),
    carbon: defineMaterial('carbon', { wet: [0, 0.8, 0.6, 0.5], macro: [0.05, 0.05, 6, 0] }),
    glove_fabric: defineMaterial('fabric', {
      tint: 1,
      color: 2303530,
      wet: [0.3, 0.7, 0.6, 0],
      macro: [0.08, 0.04, 8, 0],
    }),
    armor_white: defineMaterial('armor', {
      tint: 1,
      color: 11449528,
      wet: paintedWetnessParams,
      macro: [0.08, 0.08, 2.5, 0.15],
    }),
    armor_orange: defineMaterial('armor', {
      tint: 1,
      color: 12670234,
      wet: paintedWetnessParams,
      macro: [0.08, 0.08, 2.5, 0.15],
    }),
    wood_pallet: defineMaterial('wood', { wet: woodWetnessParams, macro: [0.2, 0.1, 0.9, 0.4] }),
    wood_dark: defineMaterial('wood', { color: 9074794, wet: woodWetnessParams, macro: [0.2, 0.1, 0.9, 0.4] }),
    plastic_blue: defineMaterial('plastic', { tint: 1, color: 1920134, wet: plasticWetnessParams }),
    plastic_red: defineMaterial('plastic', { tint: 1, color: 9314074, wet: plasticWetnessParams }),
    plastic_grey: defineMaterial('plastic', { tint: 1, color: 4935508, wet: plasticWetnessParams }),
    tarp: defineMaterial('tarp', { tint: 1, color: 3885626, wet: plasticWetnessParams, macro: [0.1, 0.1, 1.2, 0.2] }),
    cardboard: defineMaterial('cardboard', { wet: [0.4, 0.75, 0.6, 0] }),
    rope: defineMaterial('rope', { macro: fineDetailMacroParams }),
    tire: defineMaterial('tire', { wet: [0.1, 0.6, 0.6, 0.3], macro: fineDetailMacroParams }),
    glass: defineMaterial('glass', {
      tint: 3,
      transparent: true,
      wet: transparentWetnessParams,
      macro: transparentMacroParams,
    }),
    glass_dirty: defineMaterial('glass_dirty', {
      tint: 3,
      transparent: true,
      wet: transparentWetnessParams,
      macro: transparentMacroParams,
    }),
    hull_paint: defineMaterial('hull', {
      tint: 1,
      color: 1778219,
      wet: paintedWetnessParams,
      macro: concreteMacroParams,
    }),
    hull_red: defineMaterial('hull', {
      tint: 1,
      color: 6233880,
      wet: paintedWetnessParams,
      macro: concreteMacroParams,
    }),
    water_dark: defineMaterial('water', { wet: transparentWetnessParams, macro: transparentMacroParams }),
  },
  fallbackMaterialDefinition = defineMaterial('metal', { tint: 1, color: 8027520, wet: metalWetnessParams }),
  vertexVaryingsPatch = `
varying vec3 vSlPos;
#ifdef SL_TRIPLANAR
varying vec3 vSlONrm; varying vec3 vSlAx; varying vec3 vSlAy;
#endif
`,
  vertexPositionPatch = `
#ifdef SL_TRIPLANAR
  vSlPos = position; vSlONrm = normal;
  vec3 slAx = vec3(1.0, 0.0, 0.0), slAy = vec3(0.0, 1.0, 0.0);
  #ifdef USE_SKINNING
    slAx = (skinMatrix * vec4(slAx, 0.0)).xyz; slAy = (skinMatrix * vec4(slAy, 0.0)).xyz;
  #endif
  #ifdef USE_INSTANCING
    slAx = mat3(instanceMatrix) * slAx; slAy = mat3(instanceMatrix) * slAy;
  #endif
  vSlAx = normalize(mat3(modelViewMatrix) * slAx); vSlAy = normalize(mat3(modelViewMatrix) * slAy);
#else
  vec4 slWP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    slWP = instanceMatrix * slWP;
  #endif
  vSlPos = (modelMatrix * slWP).xyz;
#endif
`,
  fragmentCommonPatch = `
uniform float uSlWet; uniform vec4 uSlWetP; uniform vec4 uSlMacro; uniform vec3 uSlUv; uniform vec2 uSlX;
varying vec3 vSlPos;
#ifdef SL_TRIPLANAR
varying vec3 vSlONrm; varying vec3 vSlAx; varying vec3 vSlAy;
vec3 slTw; vec2 slUx; vec2 slUy; vec2 slUz;
vec4 slTri(sampler2D t){ return texture2D(t, slUx) * slTw.x + texture2D(t, slUy) * slTw.y + texture2D(t, slUz) * slTw.z; }
#endif
vec4 slORM; vec2 slUv; float slWetK = 0.0; float slUp = 0.0; float slMac = 0.5; float slMac2 = 0.5; float slBead = 0.0;
float slH(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float slN3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(slH(i), slH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(slH(i + vec3(0.0, 1.0, 0.0)), slH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(slH(i + vec3(0.0, 0.0, 1.0)), slH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(slH(i + vec3(0.0, 1.0, 1.0)), slH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
`,
  albedoPatch = `
#ifdef SL_TRIPLANAR
  { vec3 slOn = normalize(vSlONrm); vec3 slW3 = pow(abs(slOn), vec3(6.0)); slTw = slW3 / (slW3.x + slW3.y + slW3.z);
    vec3 slQ = vSlPos * uSlUv.z; slUx = slQ.zy; slUy = slQ.xz; slUz = slQ.xy; }
  vec4 sampledDiffuseColor = slTri(map);
  slORM = slTri(roughnessMap);
#else
  slUv = vMapUv * uSlUv.xy;
  vec4 sampledDiffuseColor = texture2D(map, slUv);
  slORM = texture2D(roughnessMap, slUv);
#endif
#ifdef SL_FX
  {
    #ifdef FLAT_SHADED
      vec3 slVN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    #else
      vec3 slVN = normalize(vNormal);
      #ifdef DOUBLE_SIDED
        slVN *= gl_FrontFacing ? 1.0 : -1.0;
      #endif
    #endif
    vec3 slWN = inverseTransformDirection(slVN, viewMatrix);
    vec3 slMp = vSlPos * uSlMacro.z;
    slMac = slN3(slMp); slMac2 = slN3(slMp * 3.7 + 11.3);
    float slM = slMac * 0.65 + slMac2 * 0.35 - 0.5;
    sampledDiffuseColor.rgb *= 1.0 + uSlMacro.x * slM * 2.0;
    float slGr = smoothstep(0.5, 0.85, slMac * 0.6 + slMac2 * 0.4 + (1.0 - slORM.r) * 0.3) * uSlMacro.w;
    sampledDiffuseColor.rgb *= 1.0 - slGr * 0.35;
    #if SL_TINT == 1
      sampledDiffuseColor.a *= 1.0 - slGr * 0.2;
    #endif
    // rain wetness: strongest on up-facing faces, streaky on verticals, none underneath
    slUp = smoothstep(0.15, 0.85, slWN.y);
    float slExpo = smoothstep(-0.4, -0.05, slWN.y);
    float slStreak = 0.0;
    #ifndef SL_TRIPLANAR
      float slSc = vSlPos.x + vSlPos.z;
      slStreak = slN3(vec3(slSc * 9.0, vSlPos.y * 0.55, slSc * 0.7 + 3.0)) * slN3(vec3(slSc * 29.0, vSlPos.y * 1.1, 7.0));
      slStreak = smoothstep(0.12, 0.42, slStreak) * smoothstep(0.3, 0.7, slN3(vec3(slSc * 1.1, vSlPos.y * 0.25, 1.7)));
    #endif
    float slW = uSlWet * uSlX.x * slExpo;
    slWetK = slW * mix(uSlWetP.z * (0.55 + 0.9 * slStreak), 0.75 + 0.5 * slMac, slUp);
    #ifndef SL_TRIPLANAR
      { float slLow = smoothstep(0.5, 0.0, vSlPos.y) * (1.0 - slUp) * slExpo;        // damp, splashed band where things meet the ground
        slWetK += slW * slLow * 0.6;
        float slLg = 1.0 - slLow * min(uSlMacro.w, 0.5) * 0.45;
        sampledDiffuseColor.rgb *= slLg;
        #if SL_TINT == 1
          sampledDiffuseColor.a *= slLg;
        #endif
      }
    #endif
    slWetK = clamp(slWetK, 0.0, 1.0);
    float slBf = clamp(1.0 - length(fwidth(vSlPos)) * 120.0, 0.0, 1.0);
    if (uSlWetP.w > 0.0 && slBf > 0.0) {
      float slB = slN3(vSlPos * 170.0) * 0.6 + slN3(vSlPos * 410.0 + 5.0) * 0.4;
      slBead = smoothstep(0.6, 0.68, slB) * uSlWetP.w * slW * slBf * (0.4 + 0.6 * slUp + 0.5 * slStreak);
    }
  }
#endif
#if SL_TINT == 1
  diffuseColor.rgb = sampledDiffuseColor.rgb + diffuse * sampledDiffuseColor.a;
#elif SL_TINT == 2
  { float slL = clamp(dot(sampledDiffuseColor.rgb, vec3(0.3333)) / 0.19, 0.55, 1.35);
    diffuseColor.rgb = mix(sampledDiffuseColor.rgb, diffuse * slL, sampledDiffuseColor.a * 0.96); }
#elif SL_TINT == 3
  diffuseColor *= sampledDiffuseColor;
#else
  diffuseColor.rgb *= sampledDiffuseColor.rgb;
#endif
#ifdef SL_FX
  { float slLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = mix(vec3(slLum), diffuseColor.rgb, 1.0 + 0.25 * slWetK * uSlWetP.x * 2.0);
    diffuseColor.rgb *= 1.0 - uSlWetP.x * slWetK; }
#endif
#ifdef SL_ACUT
  // alpha-tested wire mesh that survives distance: wires stay ~1 px wide through the mips (lowered threshold),
  // then dissolve into a stable ~1/3-coverage dither veil once the diamonds themselves are sub-pixel.
  { vec2 slFw = fwidth(slUv) * 512.0; float slLod = log2(max(max(slFw.x, slFw.y), 1e-4));
    float slThC = 0.5 * exp2(-clamp(slLod - 1.0, 0.0, 4.0));
    float slIgn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float slTh = mix(slThC, 0.05 + slIgn * 0.80, smoothstep(3.5, 5.5, slLod));
    diffuseColor.a = sampledDiffuseColor.a > slTh ? 1.0 : 0.0;
    // sub-pixel wires: the surviving fragments stand in for a much thinner wire, so dim them (no white sheets in the sun)
    diffuseColor.rgb *= mix(1.0, 0.45, smoothstep(1.5, 4.5, slLod)); }
#endif
`,
  roughnessPatch = `
float roughnessFactor = roughness * slORM.g;
#ifdef SL_FX
  roughnessFactor += uSlMacro.y * ((slMac2 - 0.5) * 1.4 + (slMac - 0.5) * 0.8);
  roughnessFactor = mix(roughnessFactor, roughnessFactor * uSlWetP.y, slWetK);
  roughnessFactor = mix(roughnessFactor, 0.05, slBead);
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) && !defined( SL_TRIPLANAR )
  { float slNl = length(texture2D(normalMap, slUv).xyz * 2.0 - 1.0);
    roughnessFactor = sqrt(roughnessFactor * roughnessFactor + clamp(1.0 - slNl, 0.0, 1.0) * 0.6); }
#endif
roughnessFactor = clamp(roughnessFactor, 0.045, 1.0);
`,
  metalnessPatch = `
float metalnessFactor = metalness * slORM.b;
`,
  normalPatch = `
#ifdef SL_TRIPLANAR
  { vec3 slOn = normalize(vSlONrm);
    vec3 slTx = texture2D(normalMap, slUx).xyz * 2.0 - 1.0, slTy = texture2D(normalMap, slUy).xyz * 2.0 - 1.0, slTz = texture2D(normalMap, slUz).xyz * 2.0 - 1.0;
    slTx.xy *= normalScale; slTy.xy *= normalScale; slTz.xy *= normalScale;
    slTx = vec3(slTx.xy + slOn.zy, abs(slTx.z) * slOn.x); slTy = vec3(slTy.xy + slOn.xz, abs(slTy.z) * slOn.y); slTz = vec3(slTz.xy + slOn.xy, abs(slTz.z) * slOn.z);
    vec3 slNo = normalize(slTx.zyx * slTw.x + slTy.xzy * slTw.y + slTz.xyz * slTw.z);
    vec3 slA = normalize(vSlAx), slB = normalize(vSlAy); vec3 slC = cross(slA, slB);
    normal = normalize(slA * slNo.x + slB * slNo.y + slC * slNo.z);
    #ifdef DOUBLE_SIDED
      normal *= faceDirection;
    #endif
  }
#elif defined( USE_NORMALMAP_TANGENTSPACE )
  { vec3 mapN = texture2D(normalMap, slUv).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale * (1.0 - 0.45 * slWetK * slUp);
    normal = normalize(tbn * mapN); }
#endif
`,
  ambientOcclusionPatch = THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'slORM.r');
export function patchStandardMaterial(material, uniforms) {
  Object.assign(material.uniforms, uniforms);
  material.vertexShader = material.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
` + vertexVaryingsPatch,
    )
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
` + vertexPositionPatch,
    );
  material.fragmentShader = material.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
` + fragmentCommonPatch,
    )
    .replace('#include <map_fragment>', albedoPatch)
    .replace('#include <roughnessmap_fragment>', roughnessPatch)
    .replace('#include <metalnessmap_fragment>', metalnessPatch)
    .replace('#include <normal_fragment_maps>', normalPatch)
    .replace('#include <aomap_fragment>', ambientOcclusionPatch);
}
export async function createMaterials(game) {
  let renderer = game.renderer || (game.render && game.render.renderer),
    params = game.params || {},
    // Developer-only URL setting: tex overrides the baked texture size.
    textureSize = +(params.tex || 0) || (game.quality && game.quality.tex) || 1024,
    bakeSize = Math.min(textureSize, 1024),
    maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1),
    // Developer-only URL setting: wet sets the initial surface wetness uniform (0-1).
    uniforms = { wet: { value: params.wet !== undefined ? +params.wet : 1 } },
    stats = { sets: 0, bytes: 0, ms: 0 },
    bakeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    bakeScene = new THREE.Scene(),
    bakeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  bakeQuad.frustumCulled = false;
  bakeScene.add(bakeQuad);
  let heightMapsBySize = new Map(),
    surfaceMaterialsByFunction = new Map(),
    textureSets = new Map(),
    lastBakeTime = 0,
    bakeHelpers = null,
    makeBakeMaterial = (fragmentShader, uniforms) =>
      new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: surfaceBakeVertexShader,
        fragmentShader: fragmentShader,
        uniforms: uniforms,
        depthTest: false,
        depthWrite: false,
      });
  function getBakeHelpers() {
    return (
      bakeHelpers ||
        (bakeHelpers = {
          normal: makeBakeMaterial(normalFromHeightShader, {
            tH: { value: null },
            uK: { value: new THREE.Vector2() },
            uTexel: { value: 0 },
          }),
          copy: makeBakeMaterial(squaredCopyShader, { tA: { value: null }, uSq: { value: 0 } }),
        }),
      bakeHelpers
    );
  }
  function renderBakePass(target, material) {
    bakeQuad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(bakeScene, bakeCamera);
  }
  function createRenderTarget(size, isColor) {
    let target = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: maxAnisotropy,
      colorSpace: isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    return ((stats.bytes += size * size * 4 * 1.34), target);
  }
  function bakeSizeFor(settings) {
    let size = Math.round(bakeSize * settings.size);
    return (settings.hero && textureSize >= 2048 && (size = 2048), Math.max(32, size));
  }
  function getTextureSet(surfaceName) {
    let cached = textureSets.get(surfaceName);
    if (cached) return cached;
    let settings = surfaceBakeSettings[surfaceName],
      startTime = performance.now(),
      size = bakeSizeFor(settings),
      tile = Array.isArray(settings.tile) ? settings.tile : [settings.tile, settings.tile],
      heightMaps = heightMapsBySize.get(size);
    heightMaps ||
      ((heightMaps = new THREE.WebGLRenderTarget(size, size, {
        count: 3,
        depthBuffer: false,
        generateMipmaps: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      })),
      heightMapsBySize.set(size, heightMaps));
    let surfaceMaterial = surfaceMaterialsByFunction.get(settings.fn);
    surfaceMaterial ||
      ((surfaceMaterial = makeBakeMaterial(surfaceShaderPrelude + surfaceShaders[settings.fn] + surfaceShaderMain, {
        uP: { value: new THREE.Vector4() },
        uSeed: { value: 0 },
        uTexel: { value: 0 },
      })),
      surfaceMaterialsByFunction.set(settings.fn, surfaceMaterial));
    let params = settings.p || [];
    surfaceMaterial.uniforms.uP.value.set(params[0] || 0, params[1] || 0, params[2] || 0, params[3] || 0);
    surfaceMaterial.uniforms.uSeed.value = settings.seed || 0;
    surfaceMaterial.uniforms.uTexel.value = 1 / size;
    let bakeHelpers = getBakeHelpers(),
      previousRenderTarget = renderer.getRenderTarget(),
      previousAutoClear = renderer.autoClear,
      previousXrEnabled = renderer.xr.enabled,
      previousShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    renderer.autoClear = true;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderBakePass(heightMaps, surfaceMaterial);
    let albedoTarget = createRenderTarget(size, true),
      ormTarget = createRenderTarget(size, false),
      normalTarget = createRenderTarget(size, false);
    bakeHelpers.copy.uniforms.tA.value = heightMaps.textures[0];
    bakeHelpers.copy.uniforms.uSq.value = 1;
    renderBakePass(albedoTarget, bakeHelpers.copy);
    bakeHelpers.copy.uniforms.tA.value = heightMaps.textures[1];
    bakeHelpers.copy.uniforms.uSq.value = 0;
    renderBakePass(ormTarget, bakeHelpers.copy);
    bakeHelpers.normal.uniforms.tH.value = heightMaps.textures[2];
    bakeHelpers.normal.uniforms.uTexel.value = 1 / size;
    bakeHelpers.normal.uniforms.uK.value.set(
      (settings.bump * 0.001 * size) / tile[0],
      (settings.bump * 0.001 * size) / tile[1],
    );
    renderBakePass(normalTarget, bakeHelpers.normal);
    renderer.setRenderTarget(previousRenderTarget);
    renderer.autoClear = previousAutoClear;
    renderer.xr.enabled = previousXrEnabled;
    renderer.shadowMap.autoUpdate = previousShadowAutoUpdate;
    for (let target of [albedoTarget, ormTarget, normalTarget]) {
      target.texture.repeat.set(1 / tile[0], 1 / tile[1]);
      target.texture.name = 'sl_' + surfaceName;
    }
    return (
      (cached = {
        key: surfaceName,
        albedo: albedoTarget.texture,
        orm: ormTarget.texture,
        normal: normalTarget.texture,
        tile: tile,
        size: size,
        targets: [albedoTarget, ormTarget, normalTarget],
      }),
      textureSets.set(surfaceName, cached),
      stats.sets++,
      (stats.ms += performance.now() - startTime),
      (lastBakeTime = performance.now()),
      cached
    );
  }
  function disposeSharedBakeResources() {
    for (let target of heightMapsBySize.values()) target.dispose();
    heightMapsBySize.clear();
    for (let material of surfaceMaterialsByFunction.values()) material.dispose();
    surfaceMaterialsByFunction.clear();
  }
  let materials = new Map(),
    warnedKeys = new Set();
  function getMaterial(materialName, options = {}) {
    let cacheKey =
        materialName +
        '|' +
        (options.vertexColors ? 'v' : '') +
        (options.triplanar ? 't' + (options.scale || 1) : '') +
        (options.doubleSide ? 'd' : '') +
        (options.interior ? 'i' : '') +
        (options.color !== undefined ? 'c' + options.color : ''),
      material = materials.get(cacheKey);
    if (material) return material;
    let definition = materialDefinitions[materialName];
    definition ||
      (warnedKeys.has(materialName) ||
        (warnedKeys.add(materialName), console.warn(`[mats] unknown material "${materialName}" \u2014 using fallback`)),
      (definition = fallbackMaterialDefinition));
    let textureSet;
    try {
      textureSet = getTextureSet(definition.set);
    } catch (error) {
      return (
        warnedKeys.has('gen:' + definition.set) ||
          (warnedKeys.add('gen:' + definition.set),
          console.error(`[mats] texture set "${definition.set}" failed: ${(error && error.message) || error}`)),
        (material = new THREE.MeshStandardMaterial({
          color: options.color !== undefined ? options.color : definition.tint ? definition.color : 8421504,
          roughness: 0.6,
          metalness: 0,
          vertexColors: !!options.vertexColors,
        })),
        (material.name = materialName),
        materials.set(cacheKey, material),
        material
      );
    }
    let triplanar = !!options.triplanar,
      surfaceEffects = !definition.transparent && !definition.alphaCut;
    material = new THREE.MeshStandardMaterial({
      map: textureSet.albedo,
      normalMap: textureSet.normal,
      roughnessMap: textureSet.orm,
      metalnessMap: textureSet.orm,
      aoMap: textureSet.orm,
      color: options.color !== undefined ? options.color : definition.color,
      roughness: definition.rough,
      metalness: definition.metal,
      vertexColors: !!options.vertexColors,
    });
    material.normalScale.set(definition.nrm, definition.nrm);
    material.name = materialName;
    if (options.doubleSide || definition.side === 2) {
      material.side = THREE.DoubleSide;
    }
    if (definition.transparent) {
      material.transparent = true;
      material.depthWrite = false;
      material.envMapIntensity = 1.4;
    }
    if (definition.alphaCut) {
      material.alphaTest = 0.5;
    }
    material.defines = { ...material.defines, SL_TINT: definition.tint };
    if (triplanar) {
      material.defines.SL_TRIPLANAR = '';
    }
    if (surfaceEffects) {
      material.defines.SL_FX = '';
    }
    if (definition.alphaCut && !triplanar) {
      material.defines.SL_ACUT = '';
    }
    let surfaceUniforms = {
      uSlWet: uniforms.wet,
      uSlWetP: { value: new THREE.Vector4(...definition.wet) },
      uSlMacro: { value: new THREE.Vector4(...definition.macro) },
      uSlUv: {
        value: new THREE.Vector3(1, 1, triplanar ? (options.scale || 1) / textureSet.tile[0] : textureSet.size),
      },
      uSlX: { value: new THREE.Vector2(options.interior ? 0.12 : 1, 0) },
    };
    material.userData.sl = surfaceUniforms;
    material.userData.set = textureSet.key;
    material.userData.tile = textureSet.tile;
    if (options.interior) {
      material.userData.interior = true;
    }
    material.onBeforeCompile = (shader) => patchStandardMaterial(shader, surfaceUniforms);
    let programKey =
      'sl2|' +
      definition.tint +
      (triplanar ? 't' : '') +
      (surfaceEffects ? 'f' : '') +
      (definition.alphaCut ? 'a' : '');
    return ((material.customProgramCacheKey = () => programKey), materials.set(cacheKey, material), material);
  }
  function getEmissiveMaterial(color = 16777215, intensity = 4) {
    let cacheKey = 'em|' + color + '|' + intensity;
    if (materials.has(cacheKey)) return materials.get(cacheKey);
    let material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      toneMapped: true,
    });
    return ((material.name = 'emissive'), materials.set(cacheKey, material), material);
  }
  let signage = createSignageLibrary(game, maxAnisotropy);
  return {
    get: getMaterial,
    emissive: getEmissiveMaterial,
    decal: signage.decal,
    label: signage.label,
    number: signage.number,
    names: Object.keys(materialDefinitions),
    decalNames: signage.names,
    uniforms: uniforms,
    update(now) {
      if (heightMapsBySize.size && performance.now() - lastBakeTime > 4e3) {
        disposeSharedBakeResources();
      }
    },
    prewarm(names) {
      for (let materialName of names || Object.keys(materialDefinitions)) getMaterial(materialName);
    },
    stats() {
      return {
        sets: stats.sets,
        textureMB: +(stats.bytes / 1048576).toFixed(1),
        genMs: +stats.ms.toFixed(0),
        decalMB: +(signage.bytes() / 1048576).toFixed(1),
      };
    },
    tileOf(materialName) {
      let definition = materialDefinitions[materialName];
      return definition ? surfaceBakeSettings[definition.set].tile : 1;
    },
  };
}
var showcaseTriplanarMaterials = new Set([
  'gunmetal',
  'anodized_black',
  'polymer_black',
  'polymer_tan',
  'rubber',
  'carbon',
  'glove_fabric',
  'armor_white',
  'armor_orange',
]);
function worldScaledSphereGeometry(radius) {
  let geometry = new THREE.SphereGeometry(radius, 48, 32),
    uvs = geometry.attributes.uv;
  for (let index = 0; index < uvs.count; index++)
    uvs.setXY(index, uvs.getX(index) * 2 * Math.PI * radius, uvs.getY(index) * Math.PI * radius);
  return geometry;
}
function worldScaledPlaneGeometry(width, height) {
  let geometry = new THREE.PlaneGeometry(width, height),
    uvs = geometry.attributes.uv;
  for (let index = 0; index < uvs.count; index++) uvs.setXY(index, uvs.getX(index) * width, uvs.getY(index) * height);
  return geometry;
}
export function showcaseMaterials(game) {
  let mats = game.mats,
    group = new THREE.Group();
  game.scene.add(group);
  // Developer-only URL setting: only lists the material-showcase samples to show (comma-separated).
  let onlyFilter = game.params.only ? String(game.params.only).split(',').filter(Boolean) : null,
    showDecals = !onlyFilter || onlyFilter.includes('decals'),
    materialNames = onlyFilter ? onlyFilter.filter((sampleName) => sampleName !== 'decals') : mats.names,
    columns = onlyFilter ? Math.max(1, materialNames.length) : 10,
    columnSpacing = 1.9,
    rowSpacing = 3.6,
    sphereGeometry = worldScaledSphereGeometry(0.42),
    planeGeometry = worldScaledPlaneGeometry(1.5, 1.5),
    floorPlaneGeometry = worldScaledPlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2),
    addSample = (geometry, material, x, z, unused) => {
      let mesh = new THREE.Mesh(geometry, material);
      return (mesh.position.set(x, z, unused), (mesh.castShadow = mesh.receiveShadow = true), group.add(mesh), mesh);
    };
  materialNames.forEach((materialName, index) => {
    let positionX = ((index % columns) - (columns - 1) / 2) * columnSpacing,
      positionZ = -Math.floor(index / columns) * rowSpacing,
      material = mats.get(
        materialName,
        materialName.startsWith('glass') || materialName === 'chainlink' ? { doubleSide: true } : {},
      );
    addSample(planeGeometry, material, positionX, 0.76, positionZ);
    addSample(floorPlaneGeometry, material, positionX, 0.012, positionZ + 1.1);
    addSample(
      sphereGeometry,
      showcaseTriplanarMaterials.has(materialName) ? mats.get(materialName, { triplanar: true }) : material,
      positionX,
      0.46,
      positionZ + 1.25,
    );
  });
  let cameraPosition,
    cameraTarget,
    gridWidth = columns * columnSpacing;
  if (
    (onlyFilter && materialNames.length
      ? ((cameraPosition = [0.25 * gridWidth, 1.5, 2.6 + gridWidth * 0.42]), (cameraTarget = [0, 0.62, 0.5]))
      : ((cameraPosition = [0, 9.5, 12]), (cameraTarget = [0, 0, -7])),
    showDecals)
  ) {
    let wallX = onlyFilter && !materialNames.length ? 0 : gridWidth / 2 + 5.5,
      wallWidth = 8.4,
      wallHeight = 3.3,
      // No effect today: the blueWall alias holds the sample mesh but is never read; addSample keeps the mesh in the scene (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
      blueWall = addSample(
        worldScaledPlaneGeometry(wallWidth, wallHeight),
        mats.get('paint_blue'),
        wallX,
        wallHeight / 2,
        -1,
      ),
      concreteWall = addSample(
        worldScaledPlaneGeometry(wallWidth, wallHeight),
        mats.get('concrete'),
        wallX,
        wallHeight / 2,
        -1.01,
      );
    concreteWall.position.x += wallWidth;
    let decalNames = mats.decalNames,
      penX = -wallWidth / 2 + 0.25,
      rowY = wallHeight - 0.75,
      decalHeight = 0.62,
      placeDecal = (decal, unused, height) => {
        let decalWidth = unused * decal.aspect;
        if (penX + decalWidth > wallWidth * 1.5 - 0.2) return;
        if (penX < wallWidth / 2 && penX + decalWidth > wallWidth / 2 - 0.15) {
          penX = wallWidth / 2 + 0.25;
        }
        let decalMesh = new THREE.Mesh(new THREE.PlaneGeometry(decalWidth, unused), decal.material);
        decalMesh.position.set(wallX + penX + decalWidth / 2, rowY + unused / 2, -0.996);
        decalMesh.renderOrder = 2;
        group.add(decalMesh);
        penX += decalWidth + 0.14;
      };
    [decalNames.slice(0, 9), decalNames.slice(9, 17), decalNames.slice(17)].forEach((decals, rowIndex) => {
      penX = -wallWidth / 2 + 0.25;
      rowY = wallHeight - 0.75 - rowIndex * 0.78;
      decals.forEach((decalName) => placeDecal(mats.decal(decalName), decalHeight));
    });
    penX = -wallWidth / 2 + 0.25;
    rowY = wallHeight - 0.75 - 3 * 0.78 - 0.05;
    placeDecal(mats.label('SALTLINE TERMINAL  B4-0271', { color: 'white' }), 0.3);
    placeDecal(mats.label('MAX GROSS 30480 KG', { color: 'yellow', distress: 0.6 }), 0.22);
    placeDecal(mats.label('DANGER', { color: 'red', distress: 0.2 }), 0.3);
    placeDecal(mats.label('KEEP CLEAR', { color: 'black', font: 'sans' }), 0.25);
    placeDecal(mats.number(4), 0.3);
    placeDecal(mats.number(7), 0.3);
    if (onlyFilter && !materialNames.length) {
      cameraPosition = [wallWidth / 2, 1.7, 7.2];
      cameraTarget = [wallWidth / 2, 1.6, -1];
    }
  }
  return (
    // Developer-only URL setting: wet overrides the surface wetness uniform for the showcase.
    game.params.wet !== undefined && (mats.uniforms.wet.value = +game.params.wet),
    console.log('[mats] ' + JSON.stringify(mats.stats())),
    { cam: cameraPosition, target: cameraTarget, update() {} }
  );
}

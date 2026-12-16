/**
 * The Systems Atlas - Dense Luminous Multi-Ring Solar-System Galaxy (Three.js WebGL + Canvas2D Fallback)
 *
 * Central golden Core Sun ("Muneeb Ur Rehman") at (0, 0, 0) surrounded by
 * 23 radiant multi-ring 3D project solar systems in an XY-facing elliptical cosmos:
 * - Tier 1: 23 incandescent glowing 3D planets with Fresnel atmospheres, aura halos & 5-7 orbital rings
 * - Tier 2: 290 orbiting glowing 3D directory moons in one GPU InstancedMesh + halo glow points
 * - Tier 3: 13,666 real graph nodes (1 particle = 1 node) in one GPU Points ShaderMaterial
 * - Deep space: 6,800 twinkling stars + 16 ultra-subtle nebula dust sprites + 2-pass GPU bloom
 *
 * Exports:
 * - mountAtlasHeroAndSky(options)
 * - mountConstellationViewer(options)
 * - renderAtlasStaticSVG (re-exported from ./atlas-fallback.js)
 */

import {
  PALETTE,
  clamp,
  lerp,
  smoothstep,
  createSeededRng,
  rotateDiskXY,
  prefersReducedMotion,
  hasFinePointer,
  getCappedDpr,
  hexToRgb,
  normalizeAtlasData,
  normalizeConstellationData,
  measureHeroViewportBox,
  computeCameraPose,
  buildCameraBasis,
  projectPoint,
  computeRevealStats,
  drawRadialUniverseOverlay2D,
  prepareAtlasContainer,
  revealMountedAtlas,
  restoreAtlasPosters,
  drawConstellationLabels2D,
  createFallbackAtlasSky,
  createFallbackConstellationViewer,
  renderAtlasStaticSVG,
} from './atlas-fallback.js';
import { createOriginBigBangController } from './origin-bigbang.js';
import { createWormholeController } from './wormhole-tunnel.js';

export { renderAtlasStaticSVG };

let cachedThreePromise = null;

function loadThree() {
  if (!cachedThreePromise) {
    cachedThreePromise = import('./vendor/three.module.min.js').catch((err) => {
      cachedThreePromise = null;
      throw err;
    });
  }
  return cachedThreePromise;
}

function isPosterCaptureQuery() {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('poster') === '1';
  } catch {
    return false;
  }
}

function probeWebGLSupport() {
  if (typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { alpha: true, antialias: true }) ||
      testCanvas.getContext('webgl', { alpha: true, antialias: true }) ||
      testCanvas.getContext('experimental-webgl', { alpha: true });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*  GLSL Shaders: Deep Sky, Solar Core, Incandescent Planets, Particle Cloud  */
/* -------------------------------------------------------------------------- */

const BG_STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uPixelRatio;
  uniform float uTime;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float twinkle = 0.68 + 0.32 * sin(uTime * 1.15 + aPhase * 6.28318);
    vAlpha = clamp(aAlpha * 1.45 * twinkle, 0.0, 1.0);
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 36.0);
    gl_PointSize = clamp(aSize * (360.0 / dist) * uPixelRatio, 1.0 * uPixelRatio, 6.4 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BG_STAR_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 11.0) * 1.40;
    float halo = exp(-d * d * 2.6) * 0.28;
    float lum = clamp((core + halo) * vAlpha, 0.0, 1.0);
    vec3 col = mix(vColor, vec3(1.0), clamp(core * 0.55, 0.0, 1.0));
    gl_FragColor = vec4(col, lum);
  }
`;

const CORE_SUN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CORE_SUN_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
    float plasma = 0.5 + 0.5 * sin(vUv.x * 18.8495 + uTime * 1.4) * cos(vUv.y * 12.5663 - uTime * 1.1);
    vec3 whiteHot = vec3(1.0, 0.992, 0.94);
    vec3 warmGold = vec3(1.0, 0.84, 0.42);
    vec3 amberRim = vec3(1.0, 0.54, 0.16);
    vec3 col = mix(amberRim, warmGold, smoothstep(0.0, 0.48, ndotv));
    col = mix(col, whiteHot, smoothstep(0.28, 0.88, ndotv) + plasma * 0.12);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const INCANDESCENT_PLANET_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const INCANDESCENT_PLANET_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform vec3 uSecondary;
  uniform float uBoost;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
    vec3 texCol = texture2D(uMap, vUv + vec2(uTime * 0.008, 0.0)).rgb;
    float lum = dot(texCol, vec3(0.299, 0.587, 0.114));
    vec3 baseTint = mix(uSecondary, uAccent, smoothstep(0.20, 0.80, lum));
    vec3 hotCore = mix(baseTint, vec3(1.0, 0.98, 0.93), pow(ndotv, 1.85) * 0.56);
    float rim = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.8);
    vec3 col = hotCore * (0.90 + lum * 0.42) + uAccent * rim * 0.72;
    col *= (1.0 + uBoost * 0.28);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const ORBIT_RING_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ORBIT_RING_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uRadius;
  uniform float uHalfWidth;
  uniform float uOpacity;
  varying vec3 vLocalPos;

  void main() {
    float d = abs(length(vLocalPos.xy) - uRadius) / max(uHalfWidth, 0.001);
    float band = exp(-d * d * 3.8);
    float alpha = band * uOpacity;
    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), band * 0.28), alpha);
  }
`;

const MOON_HALO_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;

  uniform float uPixelRatio;
  uniform float uRefDist;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    if (aAlpha <= 0.01) {
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 10.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.8);
    gl_PointSize = clamp(aSize * scale * uPixelRatio, 3.0 * uPixelRatio, 26.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MOON_HALO_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 12.0);
    float glow = exp(-d * d * 3.4) * 0.65;
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.96), core * 0.72);
    gl_FragColor = vec4(col, clamp((core + glow) * vAlpha, 0.0, 0.95));
  }
`;

const PARTICLE_CLOUD_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aAnchor;
  attribute vec2 aDiskTilt;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aRevealAt;
  attribute float aSeed;
  attribute float aSwirlSpeed;
  attribute float aGalaxyIdx;
  attribute float aProjectIdx;

  uniform float uReveal;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;
  uniform float uFilterGalaxy;
  uniform float uSelectedProject;

  varying float vAlpha;
  varying float vFlare;
  varying vec3 vColor;

  void main() {
    if (uReveal < aRevealAt - 0.0005) {
      vAlpha = 0.0;
      vFlare = 0.0;
      vColor = aColor;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float localT = clamp((uReveal - aRevealAt) / 0.018, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - localT, 3.0);
    float flare = sin(localT * 3.14159265) * (1.0 - localT * 0.35);

    float r = position.x * ease;
    float theta = position.y + uTime * aSwirlSpeed;
    float yOff = position.z * ease + sin(uTime * 0.9 + aSeed * 6.28318) * 0.09 * ease;

    float px = cos(theta) * r;
    float py = sin(theta) * r;
    float pz = yOff;

    float cosX = cos(aDiskTilt.x);
    float sinX = sin(aDiskTilt.x);
    float y1 = py * cosX - pz * sinX;
    float z1 = py * sinX + pz * cosX;
    float cosY = cos(aDiskTilt.y);
    float sinY = sin(aDiskTilt.y);
    float x2 = px * cosY + z1 * sinY;
    float z2 = -px * sinY + z1 * cosY;

    vec3 worldPos = aAnchor + vec3(x2, y1, z2);

    float galMatch = (uFilterGalaxy < -0.5 || abs(aGalaxyIdx - uFilterGalaxy) < 0.25) ? 1.0 : 0.12;
    float projMatch = (uSelectedProject < -0.5 || abs(aProjectIdx - uSelectedProject) < 0.25) ? 1.0 : 0.60;
    float dim = galMatch * projMatch;

    float twinkle = 0.72 + 0.28 * sin(uTime * 1.85 + aSeed * 12.566);
    vAlpha = clamp((0.76 + flare * 0.34) * twinkle * dim, 0.0, 1.0);
    vFlare = flare;
    vColor = mix(aColor, vec3(1.0, 0.99, 0.95), flare * 0.45);

    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    float dist = max(-mvPos.z, 12.0);
    float scale = clamp(uRefDist / dist, 0.52, 2.75);
    float sizeBoost = 1.0 + flare * 0.85;
    gl_PointSize = clamp(aSize * scale * sizeBoost * uPixelRatio, 1.6 * uPixelRatio, 18.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_CLOUD_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying float vFlare;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 24.0);
    float halo = exp(-d * d * 4.2) * 0.64;
    float intensity = clamp(core + halo, 0.0, 1.25);
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.96), clamp(core * 0.84 + vFlare * 0.22, 0.0, 1.0));
    float finalAlpha = clamp(intensity * vAlpha, 0.0, 0.96);
    if (finalAlpha <= 0.01) discard;
    gl_FragColor = vec4(col, finalAlpha);
  }
`;

const DIFFRACTION_CORE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d >= 0.95) discard;
    float edgeMask = smoothstep(0.95, 0.18, d);
    float pulse = 0.96 + 0.04 * sin(uTime * 2.2);
    float core = exp(-d * d * 26.0);
    float innerCorona = exp(-d * d * 7.2) * 0.80;
    float outerCorona = exp(-d * d * 3.0) * 0.38;
    float sx = exp(-abs(p.x) * 2.6) * exp(-abs(p.y) * 28.0);
    float sy = exp(-abs(p.y) * 3.0) * exp(-abs(p.x) * 28.0);
    float diag = exp(-abs(p.x - p.y) * 22.0) * exp(-abs(p.x + p.y) * 6.8) * 0.22
               + exp(-abs(p.x + p.y) * 22.0) * exp(-abs(p.x - p.y) * 6.8) * 0.22;
    float lum = clamp((core + innerCorona + outerCorona + sx * 1.05 + sy * 0.88 + diag) * edgeMask * pulse, 0.0, 1.35);
    vec3 col = mix(uColor, vec3(1.0, 0.99, 0.95), clamp(core * 0.92 + innerCorona * 0.45 + (sx + sy) * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(lum, 0.0, 0.98));
  }
`;

const BLOOM_BLUR_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;
  uniform vec2 uTexelSize;
  uniform float uThreshold;
  varying vec2 vUv;

  vec3 sampleBright(vec2 uv) {
    vec3 c = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
    if (uThreshold <= 0.001) return c;
    float br = max(c.r, max(c.g, c.b));
    float soft = clamp((br - uThreshold) / max(1.0 - uThreshold, 0.05), 0.0, 1.0);
    return c * soft;
  }

  void main() {
    vec2 stepUv = uDirection * uTexelSize * 1.45;
    vec3 acc = sampleBright(vUv) * 0.227027;
    acc += sampleBright(vUv + stepUv * 1.0) * 0.194595;
    acc += sampleBright(vUv - stepUv * 1.0) * 0.194595;
    acc += sampleBright(vUv + stepUv * 2.0) * 0.121622;
    acc += sampleBright(vUv - stepUv * 2.0) * 0.121622;
    acc += sampleBright(vUv + stepUv * 3.0) * 0.054054;
    acc += sampleBright(vUv - stepUv * 3.0) * 0.054054;
    acc += sampleBright(vUv + stepUv * 4.0) * 0.016216;
    acc += sampleBright(vUv - stepUv * 4.0) * 0.016216;
    gl_FragColor = vec4(acc, 1.0);
  }
`;

const BLOOM_COMPOSITE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform sampler2D tDiffuse;
  uniform sampler2D tBloom;
  uniform float uBloomStrength;
  varying vec2 vUv;

  void main() {
    vec3 base = texture2D(tDiffuse, vUv).rgb;
    vec3 bloom = texture2D(tBloom, vUv).rgb;
    vec3 col = base + bloom * uBloomStrength;
    // Soft highlight roll-off to keep glowing planet & sun cores rich without harsh clipping
    col = col / (vec3(1.0) + col * 0.18);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const PLANE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const EDGE_VERTEX_SHADER = /* glsl */ `
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const EDGE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

const ATMO_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMO_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uGlowColor;
  uniform float uOpacity;
  uniform float uIntensity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalWorld), -normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.2) * smoothstep(0.0, 0.45, 1.0 - ndotv);
    float alpha = rim * uOpacity * uIntensity;
    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(uGlowColor, clamp(alpha, 0.0, 0.92));
  }
`;

/* -------------------------------------------------------------------------- */
/*  Procedural Planet Textures & Reusable Solar Assemblies                    */
/* -------------------------------------------------------------------------- */

function setupDarkCosmosLighting(
  THREE,
  scene,
  { fogDensity = 0.0024, pointDistance = 120, pointIntensity = 2.6 } = {},
) {
  scene.fog = new THREE.FogExp2(0x060609, fogDensity);
  const hemi = new THREE.HemisphereLight(0xf3efe6, 0x1a2030, 1.15);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.25);
  keyLight.position.set(110, 160, 120);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xd99b66, 1.05);
  rimLight.position.set(-120, -65, -95);
  scene.add(rimLight);
  const focusLight = new THREE.PointLight(0xe85b3f, pointIntensity, pointDistance, 1.25);
  focusLight.position.set(0, 0, 0);
  scene.add(focusLight);
  return { hemi, keyLight, rimLight, focusLight };
}

function makePeriodicNoiseGrid(seed, gw, gh) {
  const rng = createSeededRng(seed);
  const g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i += 1) g[i] = rng();
  return function sample(u, v) {
    const x = ((u % 1) + 1) % 1 * gw;
    const y = clamp(v, 0, 0.9999) * (gh - 1);
    const x0 = Math.floor(x) % gw;
    const x1 = (x0 + 1) % gw;
    const y0 = Math.floor(y);
    const y1 = Math.min(y0 + 1, gh - 1);
    const fx = x - Math.floor(x);
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = g[y0 * gw + x0];
    const n10 = g[y0 * gw + x1];
    const n01 = g[y1 * gw + x0];
    const n11 = g[y1 * gw + x1];
    return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
  };
}

function createProceduralTextureCache(THREE) {
  const packs = new Map();
  const ringTextures = new Map();
  const createdTextures = [];

  function buildCanvasTexture(canvas, srgb = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    createdTextures.push(tex);
    return tex;
  }

  function getPlanetPackByColor(accentHex = '#f5c26b', secondaryHex = '#ff8c42', seedIdx = 0) {
    const variant = seedIdx % 2;
    const key = `${accentHex}:${variant}`;
    if (packs.has(key)) return packs.get(key);

    const W = 256;
    const H = 128;
    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = W;
    mapCanvas.height = H;
    const mapCtx = mapCanvas.getContext('2d');
    const mapImg = mapCtx.createImageData(W, H);

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = W;
    bumpCanvas.height = H;
    const bumpCtx = bumpCanvas.getContext('2d');
    const bumpImg = bumpCtx.createImageData(W, H);

    const emCanvas = document.createElement('canvas');
    emCanvas.width = W;
    emCanvas.height = H;
    const emCtx = emCanvas.getContext('2d');
    const emImg = emCtx.createImageData(W, H);

    const acc = hexToRgb(accentHex, [245, 194, 107]);
    const sec = hexToRgb(secondaryHex, acc);

    let hash = 0x9E3779B9;
    for (let i = 0; i < key.length; i += 1) hash = ((hash * 33) ^ key.charCodeAt(i)) >>> 0;
    const nLow = makePeriodicNoiseGrid(hash, 16, 8);
    const nMid = makePeriodicNoiseGrid(hash + 31, 32, 16);
    const nHigh = makePeriodicNoiseGrid(hash + 79, 64, 32);

    const mp = mapImg.data;
    const bp = bumpImg.data;
    const ep = emImg.data;

    for (let y = 0; y < H; y += 1) {
      const v = y / (H - 1);
      const lat = Math.abs(v - 0.5) * 2;
      for (let x = 0; x < W; x += 1) {
        const u = x / W;
        const idx = (y * W + x) * 4;
        const fbm = nLow(u, v) * 0.54 + nMid(u, v) * 0.30 + nHigh(u, v) * 0.16;
        const swirl = nMid(u + Math.sin(v * 6.28) * 0.08, v);
        const ridge = Math.abs(swirl - 0.5) * 2;

        const isLand = fbm > 0.49;
        let r;
        let g;
        let b;
        let hVal = Math.round(fbm * 255);
        let er = 0;
        let eg = 0;
        let eb = 0;

        if (lat > 0.86 - fbm * 0.08) {
          const cap = smoothstep(0.84, 1.0, lat);
          r = Math.round(lerp(acc[0] * 0.65, 245, cap * 0.8));
          g = Math.round(lerp(acc[1] * 0.65, 244, cap * 0.8));
          b = Math.round(lerp(acc[2] * 0.65, 248, cap * 0.8));
          er = Math.round(r * 0.18);
          eg = Math.round(g * 0.18);
          eb = Math.round(b * 0.18);
        } else if (isLand) {
          const elev = smoothstep(0.49, 0.84, fbm);
          r = Math.round(lerp(acc[0] * 0.68, Math.min(255, acc[0] * 1.18 + 30), elev));
          g = Math.round(lerp(acc[1] * 0.68, Math.min(255, acc[1] * 1.18 + 30), elev));
          b = Math.round(lerp(acc[2] * 0.68, Math.min(255, acc[2] * 1.18 + 30), elev));
          er = Math.round(acc[0] * elev * 0.42);
          eg = Math.round(acc[1] * elev * 0.42);
          eb = Math.round(acc[2] * elev * 0.42);
          hVal = Math.round(lerp(130, 250, elev));
        } else {
          const depth = smoothstep(0.16, 0.49, fbm);
          r = Math.round(lerp(14, sec[0] * 0.46, depth));
          g = Math.round(lerp(18, sec[1] * 0.46, depth));
          b = Math.round(lerp(28, sec[2] * 0.46, depth));
          er = Math.round(sec[0] * depth * 0.14);
          eg = Math.round(sec[1] * depth * 0.14);
          eb = Math.round(sec[2] * depth * 0.14);
          hVal = Math.round(lerp(35, 110, depth));
        }

        if (ridge < 0.06 && fbm > 0.38) {
          const glow = 1 - ridge / 0.06;
          er = Math.min(255, Math.round(er + acc[0] * glow * 0.55));
          eg = Math.min(255, Math.round(eg + acc[1] * glow * 0.55));
          eb = Math.min(255, Math.round(eb + acc[2] * glow * 0.55));
        }

        mp[idx] = r;
        mp[idx + 1] = g;
        mp[idx + 2] = b;
        mp[idx + 3] = 255;
        bp[idx] = hVal;
        bp[idx + 1] = hVal;
        bp[idx + 2] = hVal;
        bp[idx + 3] = 255;
        ep[idx] = er;
        ep[idx + 1] = eg;
        ep[idx + 2] = eb;
        ep[idx + 3] = 255;
      }
    }

    mapCtx.putImageData(mapImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
    emCtx.putImageData(emImg, 0, 0);

    const pack = {
      map: buildCanvasTexture(mapCanvas, true),
      bumpMap: buildCanvasTexture(bumpCanvas, false),
      emissiveMap: buildCanvasTexture(emCanvas, true),
    };
    packs.set(key, pack);
    return pack;
  }

  function getPlanetPack(galaxyId, seedIdx = 0) {
    const acc = galaxyId === 'axovion' ? '#f5c26b' : galaxyId === 'institutions' ? '#38bdf8' : galaxyId === 'record' ? '#34d399' : '#d946ef';
    const sec = galaxyId === 'axovion' ? '#ff8c42' : galaxyId === 'institutions' ? '#818cf8' : galaxyId === 'record' ? '#f5c26b' : '#38bdf8';
    return getPlanetPackByColor(acc, sec, seedIdx);
  }

  function getRingTexture(galaxyId) {
    if (ringTextures.has(galaxyId)) return ringTextures.get(galaxyId);
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const cx = S * 0.5;
    const cy = S * 0.5;
    ctx.clearRect(0, 0, S, S);

    const baseRgb =
      galaxyId === 'axovion'
        ? '245, 194, 107'
        : galaxyId === 'institutions'
          ? '56, 189, 248'
          : galaxyId === 'record'
            ? '52, 211, 153'
            : '217, 70, 239';

    const inner = S * 0.25;
    const outer = S * 0.495;
    for (let r = inner; r <= outer; r += 1.4) {
      const t = (r - inner) / (outer - inner);
      const wave = 0.5 + 0.5 * Math.sin(t * Math.PI * 14);
      const gap = t > 0.46 && t < 0.53 ? 0.14 : 1.0;
      const edgeFade = Math.sin(t * Math.PI);
      const alpha = clamp(edgeFade * (0.18 + wave * 0.42) * gap, 0.02, 0.65);
      ctx.strokeStyle = `rgba(${baseRgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    createdTextures.push(tex);
    ringTextures.set(galaxyId, tex);
    return tex;
  }

  return {
    getPlanetPack,
    getPlanetPackByColor,
    getRingTexture,
    dispose() {
      for (let i = 0; i < createdTextures.length; i += 1) createdTextures[i].dispose();
      packs.clear();
      ringTextures.clear();
    },
  };
}

function createUniverseCoreAssembly(THREE, galaxyId, planetR = 1.8, hasRingDisk = true, seedIdx = 0, texPack = null, ringTex = null) {
  const group = new THREE.Group();
  const axialGroup = new THREE.Group();
  const phase = seedIdx * 0.72;
  axialGroup.rotation.set(0.18 + Math.sin(phase) * 0.14, 0, -0.22 + Math.cos(phase) * 0.12);
  group.add(axialGroup);

  const disposables = [];
  const rings = [];
  const isAxovion = galaxyId === 'axovion';
  const isInstitutions = galaxyId === 'institutions';
  const isRecord = galaxyId === 'record';

  const glowColor = isRecord ? 0x34d399 : isAxovion ? 0xf5c26b : isInstitutions ? 0x38bdf8 : 0xd946ef;
  const emissiveTint = isRecord ? 0x34d399 : isAxovion ? 0xff8c42 : isInstitutions ? 0x38bdf8 : 0xd946ef;

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texPack ? texPack.map : null,
    bumpMap: texPack ? texPack.bumpMap : null,
    bumpScale: 0.085 * planetR,
    emissiveMap: texPack ? texPack.emissiveMap : null,
    emissive: new THREE.Color(emissiveTint),
    emissiveIntensity: 0.55,
    metalness: 0.16,
    roughness: 0.58,
    transparent: false,
    depthWrite: true,
    opacity: 1.0,
  });
  disposables.push(coreMat);

  const coreGeo = new THREE.SphereGeometry(planetR, 36, 26);
  disposables.push(coreGeo);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  axialGroup.add(coreMesh);

  const atmoGeo = new THREE.SphereGeometry(planetR * 1.18, 28, 20);
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERTEX_SHADER,
    fragmentShader: ATMO_FRAGMENT_SHADER,
    uniforms: {
      uGlowColor: { value: new THREE.Color(glowColor) },
      uOpacity: { value: 1.0 },
      uIntensity: { value: 0.78 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  axialGroup.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  let diskMat = null;
  let diskMesh = null;
  if (hasRingDisk && ringTex) {
    const diskGeo = new THREE.RingGeometry(planetR * 1.44, planetR * 2.34, 64);
    diskMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    diskMesh = new THREE.Mesh(diskGeo, diskMat);
    diskMesh.rotation.x = Math.PI * 0.46;
    axialGroup.add(diskMesh);
    disposables.push(diskGeo, diskMat);
  }

  return {
    group,
    axialGroup,
    coreMesh,
    coreMat,
    atmoMat,
    diskMesh,
    diskMat,
    rings,
    planetR,
    dispose() {
      for (let i = 0; i < disposables.length; i += 1) disposables[i].dispose();
    },
  };
}

function buildSurveyReticleMesh(THREE) {
  const group = new THREE.Group();
  group.visible = false;
  group.renderOrder = 12;

  const outerPos = [];
  const segs = 48;
  for (let i = 0; i < segs; i += 2) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    outerPos.push(Math.cos(a0) * 1.38, Math.sin(a0) * 1.38, 0, Math.cos(a1) * 1.38, Math.sin(a1) * 1.38, 0);
  }
  outerPos.push(-1.74, 0, 0, -1.28, 0, 0, 1.28, 0, 0, 1.74, 0, 0, 0, -1.74, 0, 0, -1.28, 0, 0, 1.28, 0, 0, 1.74, 0);
  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
  const outerMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0xf5c26b),
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    depthWrite: false,
  });
  const outerRing = new THREE.LineSegments(outerGeo, outerMat);
  outerRing.renderOrder = 12;
  group.add(outerRing);

  const innerPos = [];
  const inSegs = 40;
  for (let i = 0; i < inSegs; i += 1) {
    if (i % 5 === 0) continue;
    const a0 = (i / inSegs) * Math.PI * 2;
    const a1 = ((i + 1) / inSegs) * Math.PI * 2;
    innerPos.push(Math.cos(a0) * 1.06, Math.sin(a0) * 1.06, 0, Math.cos(a1) * 1.06, Math.sin(a1) * 1.06, 0);
  }
  const innerGeo = new THREE.BufferGeometry();
  innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerPos, 3));
  const innerMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0xfff5dc),
    transparent: true,
    opacity: 0.85,
    depthTest: false,
    depthWrite: false,
  });
  const innerRing = new THREE.LineSegments(innerGeo, innerMat);
  innerRing.renderOrder = 12;
  group.add(innerRing);

  group.userData = { outerRing, innerRing, disposables: [outerGeo, outerMat, innerGeo, innerMat] };
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Export 1: mountAtlasHeroAndSky (Radial 3D Solar-System Galaxy)            */
/* -------------------------------------------------------------------------- */

export function mountAtlasHeroAndSky(options = {}) {
  const {
    container,
    dataUrl = null,
    data = null,
    viewportEl = null,
    initialFocusSlug = null,
    portraitUrl = './assets/muneeb.webp',
    onSelectProject = null,
    onSelectCore = null,
    onClearSelection = null,
    onHoverStar = null,
    onSelectRecord = null,
    onFlightChange = null,
    onOrbitChange = null,
    onScrollFocusChange = null,
    onRevealProgress = null,
    onActStateChange = null,
    onReady = null,
    initialPhase = 'peak',
    initialDormant = false,
    forceFallback = false,
  } = options;

  if (!container) {
    throw new Error('mountAtlasHeroAndSky requires a DOM container element.');
  }

  const reduced = prefersReducedMotion();
  if (forceFallback || reduced || !probeWebGLSupport()) {
    return createFallbackAtlasSky(options);
  }

  const finePtr = hasFinePointer();
  let activeViewportEl = viewportEl;
  let isDormant = Boolean(initialDormant);
  const TOUR_DURATION_SEC = 24.0;

  if (isDormant) container.classList.add('is-dormant');
  prepareAtlasContainer(container, 'webgl');

  let destroyed = false;
  let delegateFallback = null;
  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let canvas = null;
  let labelCanvas = null;
  let labelCtx = null;
  let texCache = null;
  let model = null;

  let bgStarPoints = null;
  let bgStarMat = null;
  let bgStarCount = 0;
  let nebulaSprites = [];
  let universeGroup = null;
  let originCtrl = null;
  let wormholeCtrl = null;
  let coreSunMesh = null;
  let coreSunMat = null;
  let coreFlareMesh = null;
  let coreFlareMat = null;

  let planetEntries = [];
  let moonsInstanced = null;
  let moonMetaList = [];
  let moonHaloPoints = null;
  let moonHaloMat = null;
  let moonHaloPosAttr = null;
  let moonHaloAlphaAttr = null;
  let swarmPoints = null;
  let swarmMat = null;
  let totalParticleCount = 0;
  let spotlightGroup = null;
  let reticleRingGroup = null;

  // Self-contained 2-pass half-res Gaussian bloom pipeline
  let bloomActive = false;
  let rtScene = null;
  let rtBlurA = null;
  let rtBlurB = null;
  let bloomCam = null;
  let bloomBlurScene = null;
  let bloomBlurMat = null;
  let bloomCompScene = null;
  let bloomCompMat = null;

  let dummyObj = null;
  let tempColor = null;

  let width = 1;
  let height = 1;
  let dpr = getCappedDpr();
  let isVisible = true;
  let rafId = 0;
  let lastTickTime = 0;
  let lastVerifySig = '';
  let lastProgressEmit = -1;
  let lastWaveSlug = null;

  const startInUniverse = Boolean(reduced || initialFocusSlug || isPosterCaptureQuery());
  let actState = startInUniverse ? 'universe' : 'origin';
  let originWheelAccum = 0;
  let touchStartY = null;

  let isPaused = false;
  let revealProgress = startInUniverse ? 1.0 : 0.0;
  let tourTracking = startInUniverse && !reduced;

  let cycleIdx = -1;
  let hoveredPick = null;
  let coreHovered = false;
  let coreSelected = false;
  let focusedPick = null;
  let selectedProject = null;
  let selectedPickId = -1;
  let projectedCoords = null;
  let coreScreenPt = null;

  let isDragging = false;
  let downPtrX = 0;
  let downPtrY = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let draggedDist = 0;

  let resizeObserver = null;
  let intersectionObserver = null;
  const disposables = [];

  const targetState = {
    phase: initialPhase || 'peak',
    progress: 0,
    revealProgress: 0.0,
    tourTracking: true,
    scrollProgress: null,
    focusGalaxy: null,
    focusSlug: initialFocusSlug || null,
    focusStarId: null,
    focusCore: false,
    flightSlug: null,
    pointerX: 0,
    pointerY: 0,
    userOrbitYaw: 0,
    userOrbitPitch: 0,
    userZoom: 1.0,
    elapsed: 0,
    isPointerHover: false,
  };

  const currentCam = {
    initialized: false,
    pos: [-8, 19, 212],
    target: [-8, 0, 0],
    fov: 46,
    offsetX: 0,
    offsetY: 0,
  };

  function emitOrbitState() {
    if (typeof onOrbitChange !== 'function') return;
    const dirty =
      Math.abs(targetState.userOrbitYaw) > 0.015 ||
      Math.abs(targetState.userOrbitPitch) > 0.015 ||
      Math.abs(targetState.userZoom - 1) > 0.05;
    onOrbitChange({
      yaw: targetState.userOrbitYaw,
      pitch: targetState.userOrbitPitch,
      zoom: targetState.userZoom,
      isOrbitDirty: dirty,
    });
  }

  function getActivePick() {
    return hoveredPick || focusedPick;
  }

  function findProjectHubPick(proj) {
    if (!model || !proj) return null;
    return (
      model.pickableStars.find(
        (pk) => pk.kind === 'project' && pk.projectIdx === proj.index && pk.starIdx === proj.hubIdx,
      ) || null
    );
  }

  function findStarPick(proj, starId) {
    if (!model || !proj || starId == null) return null;
    const sId = String(starId);
    return (
      model.pickableStars.find(
        (pk) => pk.kind === 'project' && pk.projectIdx === proj.index && pk.star?.id === sId,
      ) || null
    );
  }

  function disposeSceneAssets() {
    for (let i = 0; i < disposables.length; i += 1) {
      try {
        disposables[i].dispose();
      } catch {
        // Ignore already-disposed GPU handle
      }
    }
    disposables.length = 0;
    texCache?.dispose();
    texCache = null;
    if (spotlightGroup?.userData?.disposables) {
      spotlightGroup.userData.disposables.forEach((d) => d.dispose());
    }
    if (reticleRingGroup?.userData?.disposables) {
      reticleRingGroup.userData.disposables.forEach((d) => d.dispose());
    }
    originCtrl?.dispose();
    originCtrl = null;
    wormholeCtrl?.dispose();
    wormholeCtrl = null;
    if (rtScene) {
      rtScene.dispose();
      rtScene = null;
    }
    if (rtBlurA) {
      rtBlurA.dispose();
      rtBlurA = null;
    }
    if (rtBlurB) {
      rtBlurB.dispose();
      rtBlurB = null;
    }
    bloomActive = false;
  }

  function disposeWebGL() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    container.classList.remove('is-dragging');
    container.classList.remove('is-dormant');
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.remove();
      canvas = null;
    }
    if (labelCanvas) {
      labelCanvas.remove();
      labelCanvas = null;
      labelCtx = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onWindowResize);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
    disposeSceneAssets();
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
  }

  function activateFallback(reason) {
    if (destroyed || delegateFallback) return null;
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[atlas-canvas] falling back to Canvas2D:', reason);
    }
    disposeWebGL();
    delegateFallback = createFallbackAtlasSky({
      ...options,
      initialDormant: isDormant,
    });
    return delegateFallback.ready;
  }

  function measure() {
    if (!container) return;
    const rect = container.getBoundingClientRect();
    width = Math.max(Math.round(rect.width), 1);
    height = Math.max(Math.round(rect.height), 1);
    dpr = getCappedDpr();
    if (renderer && camera) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (bloomActive && rtScene && rtBlurA && rtBlurB) {
        const fw = Math.max(Math.round(width * dpr), 2);
        const fh = Math.max(Math.round(height * dpr), 2);
        const hw = Math.max(Math.round(fw * 0.5), 2);
        const hh = Math.max(Math.round(fh * 0.5), 2);
        rtScene.setSize(fw, fh);
        rtBlurA.setSize(hw, hh);
        rtBlurB.setSize(hw, hh);
      }
    }
    if (labelCanvas) {
      const tw = Math.round(width * dpr);
      const th = Math.round(height * dpr);
      if (labelCanvas.width !== tw || labelCanvas.height !== th) {
        labelCanvas.width = tw;
        labelCanvas.height = th;
      }
    }
  }

  function createSoftGlowSpriteTexture(hexColor = '#ffffff') {
    const S = 128;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const rgb = hexToRgb(hexColor, [255, 255, 255]);
    const half = S * 0.5;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, 'rgba(255, 252, 245, 0.95)');
    g.addColorStop(0.22, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.70)`);
    g.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.16)`);
    g.addColorStop(0.86, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    disposables.push(tex);
    return tex;
  }

  function createNebulaDustTexture(rgb, seedRng) {
    const S = 192;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const half = S * 0.5;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half * 0.85);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.65)`);
    g.addColorStop(0.40, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.32)`);
    g.addColorStop(0.75, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.08)`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    for (let l = 0; l < 3; l += 1) {
      const a = (l / 3) * Math.PI * 2 + seedRng() * 1.1;
      const ox = half + Math.cos(a) * half * (0.14 + seedRng() * 0.14);
      const oy = half + Math.sin(a) * half * (0.14 + seedRng() * 0.14);
      const lr = half * (0.36 + seedRng() * 0.14);
      const lg = ctx.createRadialGradient(ox, oy, 0, ox, oy, lr);
      lg.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.38)`);
      lg.addColorStop(0.6, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.10)`);
      lg.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, S, S);
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    disposables.push(tex);
    return tex;
  }

  function initBloomPipeline() {
    try {
      const fw = Math.max(Math.round(width * dpr), 2);
      const fh = Math.max(Math.round(height * dpr), 2);
      const hw = Math.max(Math.round(fw * 0.5), 2);
      const hh = Math.max(Math.round(fh * 0.5), 2);
      const texType = renderer.capabilities?.isWebGL2 && THREE.HalfFloatType ? THREE.HalfFloatType : THREE.UnsignedByteType;
      const rtOpts = {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: texType,
        depthBuffer: true,
      };
      rtScene = new THREE.WebGLRenderTarget(fw, fh, rtOpts);
      rtBlurA = new THREE.WebGLRenderTarget(hw, hh, { ...rtOpts, depthBuffer: false });
      rtBlurB = new THREE.WebGLRenderTarget(hw, hh, { ...rtOpts, depthBuffer: false });

      bloomCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quadGeo = new THREE.PlaneGeometry(2, 2);
      disposables.push(quadGeo);

      bloomBlurMat = new THREE.ShaderMaterial({
        vertexShader: PLANE_VERTEX_SHADER,
        fragmentShader: BLOOM_BLUR_FRAGMENT_SHADER,
        uniforms: {
          tDiffuse: { value: null },
          uDirection: { value: new THREE.Vector2(1, 0) },
          uTexelSize: { value: new THREE.Vector2(1 / hw, 1 / hh) },
          uThreshold: { value: 0.42 },
        },
        depthTest: false,
        depthWrite: false,
      });
      bloomBlurScene = new THREE.Scene();
      bloomBlurScene.add(new THREE.Mesh(quadGeo, bloomBlurMat));

      bloomCompMat = new THREE.ShaderMaterial({
        vertexShader: PLANE_VERTEX_SHADER,
        fragmentShader: BLOOM_COMPOSITE_FRAGMENT_SHADER,
        uniforms: {
          tDiffuse: { value: rtScene.texture },
          tBloom: { value: rtBlurB.texture },
          uBloomStrength: { value: 0.54 },
        },
        depthTest: false,
        depthWrite: false,
      });
      bloomCompScene = new THREE.Scene();
      bloomCompScene.add(new THREE.Mesh(quadGeo, bloomCompMat));
      disposables.push(bloomBlurMat, bloomCompMat);
      bloomActive = true;
    } catch {
      bloomActive = false;
    }
  }

  function buildScene() {
    if (!THREE || !scene || !model) return;
    dummyObj = new THREE.Object3D();
    tempColor = new THREE.Color();
    texCache = createProceduralTextureCache(THREE);

    // 1. Multi-layer Deep-Space Background Starfield (22,000 3D stars across 3 shells)
    bgStarCount = 22000;
    const rng = createSeededRng(0x5A1C05);
    const bgPos = new Float32Array(bgStarCount * 3);
    const bgSize = new Float32Array(bgStarCount);
    const bgAlpha = new Float32Array(bgStarCount);
    const bgPhase = new Float32Array(bgStarCount);
    const bgCol = new Float32Array(bgStarCount * 3);
    for (let i = 0; i < bgStarCount; i += 1) {
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(2 * rng() - 1);
      const shellRoll = rng();
      const r = shellRoll < 0.35
        ? 210 + rng() * 130
        : shellRoll < 0.75
          ? 340 + rng() * 200
          : 540 + rng() * 300;
      bgPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      bgPos[i * 3 + 1] = r * Math.cos(ph);
      bgPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      bgSize[i] = 0.85 + Math.pow(rng(), 2.8) * 3.8;
      bgAlpha[i] = 0.16 + Math.pow(rng(), 1.35) * 0.78;
      bgPhase[i] = rng();
      const tint = rng();
      if (tint < 0.18) {
        // Warm gold / soft amber
        bgCol[i * 3] = 1.0;
        bgCol[i * 3 + 1] = 0.85;
        bgCol[i * 3 + 2] = 0.60;
      } else if (tint < 0.42) {
        // Faint ice-blue
        bgCol[i * 3] = 0.68;
        bgCol[i * 3 + 1] = 0.86;
        bgCol[i * 3 + 2] = 1.0;
      } else if (tint < 0.56) {
        // Pale sapphire
        bgCol[i * 3] = 0.56;
        bgCol[i * 3 + 1] = 0.72;
        bgCol[i * 3 + 2] = 1.0;
      } else {
        // Crisp cool white
        bgCol[i * 3] = 0.94;
        bgCol[i * 3 + 1] = 0.96;
        bgCol[i * 3 + 2] = 1.0;
      }
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSize, 1));
    bgGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bgAlpha, 1));
    bgGeo.setAttribute('aPhase', new THREE.BufferAttribute(bgPhase, 1));
    bgGeo.setAttribute('aColor', new THREE.BufferAttribute(bgCol, 3));
    bgStarMat = new THREE.ShaderMaterial({
      vertexShader: BG_STAR_VERTEX_SHADER,
      fragmentShader: BG_STAR_FRAGMENT_SHADER,
      uniforms: { uPixelRatio: { value: dpr }, uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    bgStarPoints = new THREE.Points(bgGeo, bgStarMat);
    bgStarPoints.renderOrder = 0;
    scene.add(bgStarPoints);
    disposables.push(bgGeo, bgStarMat);

    // 2. 28 Large Ultra-Subtle Deep-Space Cosmic Dust / Nebula Clouds
    nebulaSprites = [];
    const nebPalettes = [
      [34, 62, 145],
      [68, 42, 138],
      [22, 92, 128],
      [114, 68, 38],
      [48, 44, 112],
    ];
    const nebTextures = nebPalettes.map((rgb) => createNebulaDustTexture(rgb, rng));
    for (let i = 0; i < 28; i += 1) {
      const spMat = new THREE.SpriteMaterial({
        map: nebTextures[i % nebTextures.length],
        transparent: true,
        opacity: 0.032 + rng() * 0.040,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sp = new THREE.Sprite(spMat);
      sp.position.set(
        (rng() - 0.5) * 480,
        (rng() - 0.5) * 300,
        -190 - rng() * 170,
      );
      const sz = 220 + rng() * 240;
      sp.scale.set(sz * (1.2 + rng() * 0.45), sz, 1);
      sp.renderOrder = 0;
      scene.add(sp);
      nebulaSprites.push(sp);
      disposables.push(spMat);
    }

    universeGroup = new THREE.Group();
    universeGroup.name = 'solar-universe-group';
    universeGroup.visible = actState === 'universe';
    scene.add(universeGroup);

    // 3. Blazing Central Core Sun ("Muneeb Ur Rehman") at (0, 0, 0)
    const sunGeo = new THREE.SphereGeometry(5.8, 36, 26);
    coreSunMat = new THREE.ShaderMaterial({
      vertexShader: CORE_SUN_VERTEX_SHADER,
      fragmentShader: CORE_SUN_FRAGMENT_SHADER,
      uniforms: { uTime: { value: 0 } },
    });
    coreSunMesh = new THREE.Mesh(sunGeo, coreSunMat);
    coreSunMesh.position.set(0, 0, 0);
    coreSunMesh.renderOrder = 4;
    universeGroup.add(coreSunMesh);
    disposables.push(sunGeo, coreSunMat);

    const flareGeo = new THREE.PlaneGeometry(82, 82);
    coreFlareMat = new THREE.ShaderMaterial({
      vertexShader: PLANE_VERTEX_SHADER,
      fragmentShader: DIFFRACTION_CORE_FRAGMENT_SHADER,
      uniforms: { uColor: { value: new THREE.Color(0xffc95c) }, uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    coreFlareMesh = new THREE.Mesh(flareGeo, coreFlareMat);
    coreFlareMesh.position.set(0, 0, 0);
    coreFlareMesh.renderOrder = 9;
    universeGroup.add(coreFlareMesh);
    disposables.push(flareGeo, coreFlareMat);

    // 4. Tier 1: 23 Incandescent Glowing 3D Planets + Aura Halos + 5-7 Orbital Ring Tracks (NO straight lines!)
    const projCount = model.projects.length;
    planetEntries = [];
    const sphereGeoShared = new THREE.SphereGeometry(1, 32, 24);
    const atmoGeoShared = new THREE.SphereGeometry(1.24, 24, 18);
    disposables.push(sphereGeoShared, atmoGeoShared);
    const glowSpriteTexCache = new Map();

    for (let pIdx = 0; pIdx < projCount; pIdx += 1) {
      const proj = model.projects[pIdx];
      const group = new THREE.Group();
      group.position.set(proj.anchor[0], proj.anchor[1], proj.anchor[2]);
      group.scale.setScalar(0.0001);

      const texPack = texCache.getPlanetPackByColor(proj.accentHex, proj.secondaryHex, pIdx);
      const pRadius = proj.planetRadius || 3.8;
      const accentCol = new THREE.Color(proj.accentHex);
      const secondaryCol = new THREE.Color(proj.secondaryHex || proj.accentHex);

      const mat = new THREE.ShaderMaterial({
        vertexShader: INCANDESCENT_PLANET_VERTEX_SHADER,
        fragmentShader: INCANDESCENT_PLANET_FRAGMENT_SHADER,
        uniforms: {
          uMap: { value: texPack.map },
          uAccent: { value: accentCol },
          uSecondary: { value: secondaryCol },
          uBoost: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const globe = new THREE.Mesh(sphereGeoShared, mat);
      globe.scale.setScalar(pRadius);
      globe.rotation.z = (pIdx % 2 === 0 ? 1 : -1) * 0.22;
      group.add(globe);
      disposables.push(mat);

      const atmoMat = new THREE.ShaderMaterial({
        vertexShader: ATMO_VERTEX_SHADER,
        fragmentShader: ATMO_FRAGMENT_SHADER,
        uniforms: {
          uGlowColor: { value: accentCol },
          uOpacity: { value: 1.0 },
          uIntensity: { value: 1.35 },
        },
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
      const atmoMesh = new THREE.Mesh(atmoGeoShared, atmoMat);
      atmoMesh.scale.setScalar(pRadius * 1.24);
      group.add(atmoMesh);
      disposables.push(atmoMat);

      if (!glowSpriteTexCache.has(proj.accentHex)) {
        glowSpriteTexCache.set(proj.accentHex, createSoftGlowSpriteTexture(proj.accentHex));
      }
      const auraMat = new THREE.SpriteMaterial({
        map: glowSpriteTexCache.get(proj.accentHex),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const auraSprite = new THREE.Sprite(auraMat);
      auraSprite.scale.setScalar(pRadius * 5.0);
      group.add(auraSprite);
      disposables.push(auraMat);

      // 5-7 razor-thin glowing concentric circular orbital tracks in diskTilt [tiltX, tiltY] plane
      const diskGroup = new THREE.Group();
      diskGroup.rotation.order = 'YXZ';
      const [tiltX, tiltY] = proj.diskTilt || [0.18, -0.16];
      diskGroup.rotation.set(tiltX, tiltY, 0);
      group.add(diskGroup);

      const radii = Array.isArray(proj.orbitalRings) && proj.orbitalRings.length
        ? proj.orbitalRings
        : [5.4, 7.6, 9.8, 12.0, 14.2];
      const ringMats = [];
      for (let r = 0; r < radii.length; r += 1) {
        const rad = radii[r];
        const halfW = 0.14;
        const rGeo = new THREE.RingGeometry(Math.max(rad - halfW, 0.2), rad + halfW, 96);
        const rMat = new THREE.ShaderMaterial({
          vertexShader: ORBIT_RING_VERTEX_SHADER,
          fragmentShader: ORBIT_RING_FRAGMENT_SHADER,
          uniforms: {
            uColor: { value: r % 3 === 2 ? secondaryCol : accentCol },
            uRadius: { value: rad },
            uHalfWidth: { value: halfW },
            uOpacity: { value: 0.28 },
          },
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.renderOrder = 2;
        diskGroup.add(rMesh);
        ringMats.push(rMat);
        disposables.push(rGeo, rMat);
      }

      universeGroup.add(group);
      planetEntries.push({
        proj,
        group,
        globe,
        mat,
        atmoMat,
        auraMat,
        ringMats,
        spinSpeed: 0.18 + (pIdx % 5) * 0.04,
      });
    }

    // 5. Tier 2: 290 Glowing Orbiting 3D Moons in ONE GPU InstancedMesh + Synced Additive Halo Points
    moonMetaList = [];
    for (let pIdx = 0; pIdx < projCount; pIdx += 1) {
      const proj = model.projects[pIdx];
      for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
        const st = proj.stars[sIdx];
        if (st.kind === 'dir') {
          moonMetaList.push({ proj, st, sIdx });
        }
      }
    }
    if (moonMetaList.length) {
      const mCount = moonMetaList.length;
      const mGeo = new THREE.SphereGeometry(1, 14, 10);
      const mMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      moonsInstanced = new THREE.InstancedMesh(mGeo, mMat, mCount);
      moonsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      const mhPos = new Float32Array(mCount * 3);
      const mhCol = new Float32Array(mCount * 3);
      const mhSize = new Float32Array(mCount);
      const mhAlpha = new Float32Array(mCount);

      for (let i = 0; i < mCount; i += 1) {
        const { proj, st } = moonMetaList[i];
        tempColor.set(proj.accentHex || '#ffd166').lerp(new THREE.Color(0xffffff), 0.55);
        moonsInstanced.setColorAt(i, tempColor);
        dummyObj.position.set(0, 0, 0);
        dummyObj.scale.setScalar(0.0001);
        dummyObj.updateMatrix();
        moonsInstanced.setMatrixAt(i, dummyObj.matrix);

        mhCol[i * 3] = proj.accentRgb[0] / 255;
        mhCol[i * 3 + 1] = proj.accentRgb[1] / 255;
        mhCol[i * 3 + 2] = proj.accentRgb[2] / 255;
        mhSize[i] = 10.5 + st.weight * 5.0;
        mhAlpha[i] = 0;
      }
      moonsInstanced.instanceMatrix.needsUpdate = true;
      if (moonsInstanced.instanceColor) moonsInstanced.instanceColor.needsUpdate = true;
      universeGroup.add(moonsInstanced);
      disposables.push(mGeo, mMat);

      const mhGeo = new THREE.BufferGeometry();
      moonHaloPosAttr = new THREE.BufferAttribute(mhPos, 3);
      moonHaloPosAttr.setUsage(THREE.DynamicDrawUsage);
      moonHaloAlphaAttr = new THREE.BufferAttribute(mhAlpha, 1);
      moonHaloAlphaAttr.setUsage(THREE.DynamicDrawUsage);
      mhGeo.setAttribute('position', moonHaloPosAttr);
      mhGeo.setAttribute('aColor', new THREE.BufferAttribute(mhCol, 3));
      mhGeo.setAttribute('aSize', new THREE.BufferAttribute(mhSize, 1));
      mhGeo.setAttribute('aAlpha', moonHaloAlphaAttr);

      moonHaloMat = new THREE.ShaderMaterial({
        vertexShader: MOON_HALO_VERTEX_SHADER,
        fragmentShader: MOON_HALO_FRAGMENT_SHADER,
        uniforms: { uPixelRatio: { value: dpr }, uRefDist: { value: 160 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      moonHaloPoints = new THREE.Points(mhGeo, moonHaloMat);
      moonHaloPoints.renderOrder = 7;
      universeGroup.add(moonHaloPoints);
      disposables.push(mhGeo, moonHaloMat);
    }

    // 6. Tier 3: ALL 13,666 Real Nodes (1 particle = 1 node) in ONE GPU Points ShaderMaterial
    totalParticleCount = model.totalParticleCount || 0;
    const swPos = new Float32Array(totalParticleCount * 3);
    const swAnch = new Float32Array(totalParticleCount * 3);
    const swTilt = new Float32Array(totalParticleCount * 2);
    const swCol = new Float32Array(totalParticleCount * 3);
    const swSize = new Float32Array(totalParticleCount);
    const swRev = new Float32Array(totalParticleCount);
    const swSeed = new Float32Array(totalParticleCount);
    const swSwirl = new Float32Array(totalParticleCount);
    const swGal = new Float32Array(totalParticleCount);
    const swProj = new Float32Array(totalParticleCount);

    let cursor = 0;
    for (let pIdx = 0; pIdx < projCount; pIdx += 1) {
      const proj = model.projects[pIdx];
      const pc = proj.particleCloud;
      const pCount = proj.particleCount || 0;
      const [tiltX, tiltY] = proj.diskTilt || [0.18, -0.16];
      const solarR = Math.max(proj.solarRadius || 16, 10);
      const swirlDir = pIdx % 2 === 0 ? 1 : -1;
      const rAcc = proj.accentRgb[0] / 255;
      const gAcc = proj.accentRgb[1] / 255;
      const bAcc = proj.accentRgb[2] / 255;
      const sec = proj.secondaryRgb || proj.accentRgb;
      const rSec = sec[0] / 255;
      const gSec = sec[1] / 255;
      const bSec = sec[2] / 255;

      for (let k = 0; k < pCount; k += 1) {
        const k5 = k * 5;
        const r = pc[k5];
        const theta = pc[k5 + 1];
        const yOff = pc[k5 + 2];
        const weight = pc[k5 + 4];
        const i3 = cursor * 3;
        const i2 = cursor * 2;

        swPos[i3] = r;
        swPos[i3 + 1] = theta;
        swPos[i3 + 2] = yOff;
        swAnch[i3] = proj.anchor[0];
        swAnch[i3 + 1] = proj.anchor[1];
        swAnch[i3 + 2] = proj.anchor[2];
        swTilt[i2] = tiltX;
        swTilt[i2 + 1] = tiltY;

        // Subtle blend of accent, secondary, and starlight warmth across orbital bands
        const mixSec = (k % 5 === 0) ? 0.65 : (k % 3 === 0) ? 0.30 : 0.0;
        const starWhite = weight > 0.82 ? 0.25 : 0.06;
        swCol[i3] = lerp(lerp(rAcc, rSec, mixSec), 1.0, starWhite);
        swCol[i3 + 1] = lerp(lerp(gAcc, gSec, mixSec), 0.99, starWhite);
        swCol[i3 + 2] = lerp(lerp(bAcc, bSec, mixSec), 0.96, starWhite);

        swSize[cursor] = 2.6 + weight * 4.2;
        swRev[cursor] = proj.particleRevealTimes[k] ?? proj.swarmRevealStart;
        swSeed[cursor] = (cursor * 0.6180339887) % 1;
        swSwirl[cursor] = swirlDir * (0.045 / (0.4 + r / solarR));
        swGal[cursor] = proj.galaxyIdx;
        swProj[cursor] = proj.index;
        cursor += 1;
      }
    }

    const swGeo = new THREE.BufferGeometry();
    swGeo.setAttribute('position', new THREE.BufferAttribute(swPos, 3));
    swGeo.setAttribute('aAnchor', new THREE.BufferAttribute(swAnch, 3));
    swGeo.setAttribute('aDiskTilt', new THREE.BufferAttribute(swTilt, 2));
    swGeo.setAttribute('aColor', new THREE.BufferAttribute(swCol, 3));
    swGeo.setAttribute('aSize', new THREE.BufferAttribute(swSize, 1));
    swGeo.setAttribute('aRevealAt', new THREE.BufferAttribute(swRev, 1));
    swGeo.setAttribute('aSeed', new THREE.BufferAttribute(swSeed, 1));
    swGeo.setAttribute('aSwirlSpeed', new THREE.BufferAttribute(swSwirl, 1));
    swGeo.setAttribute('aGalaxyIdx', new THREE.BufferAttribute(swGal, 1));
    swGeo.setAttribute('aProjectIdx', new THREE.BufferAttribute(swProj, 1));

    swarmMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_CLOUD_VERTEX_SHADER,
      fragmentShader: PARTICLE_CLOUD_FRAGMENT_SHADER,
      uniforms: {
        uReveal: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uRefDist: { value: 165 },
        uFilterGalaxy: { value: -1 },
        uSelectedProject: { value: -1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    swarmPoints = new THREE.Points(swGeo, swarmMat);
    swarmPoints.renderOrder = 6;
    universeGroup.add(swarmPoints);
    disposables.push(swGeo, swarmMat);

    // 7. Smooth Additive Spotlight & Selection Target Halo Rings (NO straight wireframe lines)
    spotlightGroup = new THREE.Group();
    spotlightGroup.visible = false;
    spotlightGroup.renderOrder = 11;
    const spotDisposables = [];
    const ringMats = [];
    const ringMeshes = [];
    [1.0, 1.55].forEach((scaleR, idx) => {
      const rg = new THREE.RingGeometry(scaleR * 0.90, scaleR, 48);
      const rm = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffd166),
        transparent: true,
        opacity: idx === 0 ? 0.85 : 0.45,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(rg, rm);
      spotlightGroup.add(mesh);
      ringMats.push(rm);
      ringMeshes.push(mesh);
      spotDisposables.push(rg, rm);
    });
    spotlightGroup.userData = { ringMats, ringMeshes, disposables: spotDisposables };
    universeGroup.add(spotlightGroup);

    reticleRingGroup = new THREE.Group();
    reticleRingGroup.visible = false;
    reticleRingGroup.renderOrder = 12;
    const retGeo = new THREE.RingGeometry(1.18, 1.32, 64);
    const retMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd166),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const retMesh = new THREE.Mesh(retGeo, retMat);
    reticleRingGroup.add(retMesh);
    reticleRingGroup.userData = { mat: retMat, disposables: [retGeo, retMat] };
    universeGroup.add(reticleRingGroup);

    // 8. Act 0 Origin & Act 1 Big Bang + Act 2 Code-Walled Wormhole controllers
    originCtrl = createOriginBigBangController({
      THREE,
      scene,
      portraitUrl,
      onPortraitReady: () => {
        if (!destroyed && actState === 'origin') requestRender(true);
      },
      onBigBangPeak: () => {
        if (destroyed || actState !== 'bigbang') return;
        universeGroup.visible = true;
        revealProgress = 0.0;
        tourTracking = true;
        lastWaveSlug = null;
        lastProgressEmit = -1;
        if (typeof onActStateChange === 'function') onActStateChange('universe');
      },
      onBigBangComplete: () => {
        if (destroyed) return;
        if (actState === 'bigbang') {
          actState = 'universe';
          if (originCtrl) originCtrl.setVisible(false);
        }
      },
    });
    originCtrl.setVisible(actState === 'origin');

    wormholeCtrl = createWormholeController({ THREE, scene });

    projectedCoords = new Float32Array((model.pickableStars?.length || 0) * 3);
    initBloomPipeline();
  }

  function renderFrame(snap = false, dt = 0) {
    if (destroyed || !renderer || !scene || !camera || !model) return;
    if (width <= 1 || height <= 1) measure();

    targetState.elapsed += dt;
    targetState.revealProgress = revealProgress;
    targetState.tourTracking = tourTracking;

    const elapsed = targetState.elapsed;
    const activeGalaxyFilter = targetState.focusGalaxy && targetState.focusGalaxy !== 'all' ? targetState.focusGalaxy : null;

    if (bgStarMat) {
      bgStarMat.uniforms.uTime.value = elapsed;
      bgStarMat.uniforms.uPixelRatio.value = dpr;
    }

    let originUpdate = null;
    if (originCtrl && (actState === 'origin' || actState === 'bigbang')) {
      originUpdate = originCtrl.update(dt, elapsed, width, height);
    }

    const heroBox = activeViewportEl ? measureHeroViewportBox(container, activeViewportEl) : null;
    const renderUniverse = actState === 'universe' || actState === 'wormhole' || (actState === 'bigbang' && universeGroup && universeGroup.visible);
    let pose = null;
    let revealStats = computeRevealStats(model, revealProgress, targetState.focusGalaxy, isPaused);

    if (renderUniverse) {
      // 1. Step 290 glowing orbiting directory moons along diskTilt orbitalRings
      if (moonsInstanced && moonMetaList.length) {
        const mhPosArr = moonHaloPosAttr ? moonHaloPosAttr.array : null;
        const mhAlphaArr = moonHaloAlphaAttr ? moonHaloAlphaAttr.array : null;
        for (let i = 0; i < moonMetaList.length; i += 1) {
          const { proj, st } = moonMetaList[i];
          const [ax, ay, az] = proj.anchor;
          const [tiltX, tiltY] = proj.diskTilt || [0.18, -0.16];
          const ang = (st.orbitAngle || 0) + elapsed * (st.orbitSpeed || 0.22) * 0.65;
          const r = st.orbitRadius || 6.4;
          const [rx, ry, rz] = rotateDiskXY(Math.cos(ang) * r, Math.sin(ang) * r, 0, tiltX, tiltY);
          st.wx = ax + rx;
          st.wy = ay + ry;
          st.wz = az + rz;
          if (st.pickEntry) {
            st.pickEntry.wx = st.wx;
            st.pickEntry.wy = st.wy;
            st.pickEntry.wz = st.wz;
          }
          const popT = revealProgress >= st.revealAt - 0.0005
            ? clamp((revealProgress - st.revealAt) / 0.012, 0, 1)
            : 0;
          const ease = 1 - Math.pow(1 - popT, 3);
          const galDim = !activeGalaxyFilter || proj.galaxy === activeGalaxyFilter ? 1.0 : 0.14;
          const moonR = (0.48 + st.weight * 0.44) * ease;
          dummyObj.position.set(st.wx, st.wy, st.wz);
          dummyObj.scale.setScalar(Math.max(moonR, 0.0001));
          dummyObj.updateMatrix();
          moonsInstanced.setMatrixAt(i, dummyObj.matrix);

          if (mhPosArr && mhAlphaArr) {
            mhPosArr[i * 3] = st.wx;
            mhPosArr[i * 3 + 1] = st.wy;
            mhPosArr[i * 3 + 2] = st.wz;
            mhAlphaArr[i] = ease * 0.85 * galDim;
          }
        }
        moonsInstanced.instanceMatrix.needsUpdate = true;
        if (moonHaloPosAttr) moonHaloPosAttr.needsUpdate = true;
        if (moonHaloAlphaAttr) moonHaloAlphaAttr.needsUpdate = true;
      }

      // 2. Sync interactive file/symbol pick coords in diskTilt plane for crisp raycast picking
      for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
        const proj = model.projects[pIdx];
        const swirl = (pIdx % 2 === 0 ? 1 : -1) * 0.032;
        const ang = elapsed * swirl;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const [ax, ay] = proj.anchor;
        for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
          const st = proj.stars[sIdx];
          if (st.kind !== 'repo' && st.kind !== 'dir') {
            const rx = st.baseWx - ax;
            const ry = st.baseWy - ay;
            st.wx = ax + rx * ca - ry * sa;
            st.wy = ay + rx * sa + ry * ca;
            st.wz = st.baseWz;
            if (st.pickEntry) {
              st.pickEntry.wx = st.wx;
              st.pickEntry.wy = st.wy;
              st.pickEntry.wz = st.wz;
            }
          }
        }
      }

      pose = computeCameraPose(
        model,
        { ...targetState, isPointerHover: Boolean(hoveredPick || coreHovered) },
        { width, height, heroBox },
      );

      if (revealStats.activeProject && revealStats.activeProject.slug !== lastWaveSlug) {
        lastWaveSlug = revealStats.activeProject.slug;
        if (typeof onScrollFocusChange === 'function') {
          const hub = revealStats.activeProject.stars[revealStats.activeProject.hubIdx] || revealStats.activeProject.stars[0];
          onScrollFocusChange(revealStats.activeProject, hub);
        }
      }
    }

    if (actState === 'origin' && originCtrl) {
      const op = originCtrl.getCameraPose(width, height);
      currentCam.pos = [...op.pos];
      currentCam.target = [...op.target];
      currentCam.fov = op.fov;
      currentCam.offsetX = 0;
      currentCam.offsetY = 0;
      currentCam.initialized = true;
    } else if (actState === 'bigbang' && originCtrl) {
      const op = originCtrl.getCameraPose(width, height);
      if (!renderUniverse || !pose) {
        currentCam.pos = [...op.pos];
        currentCam.target = [...op.target];
        currentCam.fov = op.fov;
        currentCam.offsetX = 0;
        currentCam.offsetY = 0;
        currentCam.initialized = true;
      } else {
        const tCam = snap ? 1 : 1 - Math.pow(1 - 0.065, dt * 60);
        for (let i = 0; i < 3; i += 1) {
          currentCam.pos[i] = lerp(currentCam.pos[i], pose.pos[i], tCam);
          currentCam.target[i] = lerp(currentCam.target[i], pose.target[i], tCam);
        }
        currentCam.fov = Math.max(lerp(currentCam.fov, pose.fov, tCam), op.fov);
        currentCam.offsetX = lerp(currentCam.offsetX, pose.viewOffsetX || 0, tCam);
        currentCam.offsetY = lerp(currentCam.offsetY, pose.viewOffsetY || 0, tCam);
      }
    } else if (pose) {
      const immediate = snap || !currentCam.initialized;
      const t = immediate ? 1 : 1 - Math.pow(1 - 0.135, dt * 60);
      for (let i = 0; i < 3; i += 1) {
        currentCam.pos[i] = lerp(currentCam.pos[i], pose.pos[i], t);
        currentCam.target[i] = lerp(currentCam.target[i], pose.target[i], t);
      }
      currentCam.fov = lerp(currentCam.fov, pose.fov, t);
      currentCam.offsetX = lerp(currentCam.offsetX, pose.viewOffsetX || 0, t);
      currentCam.offsetY = lerp(currentCam.offsetY, pose.viewOffsetY || 0, t);
      currentCam.initialized = true;
    }

    camera.fov = currentCam.fov;
    camera.aspect = width / height;
    if (Math.abs(currentCam.offsetX) > 0.5 || Math.abs(currentCam.offsetY) > 0.5) {
      camera.setViewOffset(width, height, currentCam.offsetX, currentCam.offsetY, width, height);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    camera.position.set(currentCam.pos[0], currentCam.pos[1], currentCam.pos[2]);
    camera.lookAt(currentCam.target[0], currentCam.target[1], currentCam.target[2]);
    camera.updateMatrixWorld();

    let whUpdate = null;
    if (wormholeCtrl && wormholeCtrl.isActive()) {
      whUpdate = wormholeCtrl.update(dt, elapsed, camera);
      if (whUpdate && whUpdate.active) {
        camera.fov = whUpdate.fov;
        currentCam.fov = whUpdate.fov;
        camera.updateProjectionMatrix();
        if (Math.abs(whUpdate.rollOffset) > 1e-5) {
          camera.rotateZ(whUpdate.rollOffset);
          camera.updateMatrixWorld();
        }
      }
    }

    if (universeGroup) {
      if (whUpdate && whUpdate.active) {
        universeGroup.visible = !whUpdate.hideUniverse;
      } else if (actState === 'universe' || actState === 'wormhole') {
        universeGroup.visible = true;
      }
    }

    const filterGalIdx = activeGalaxyFilter ? (model.galaxyIndexMap.get(activeGalaxyFilter) ?? -1) : -1;
    const selectedProjIdx = selectedProject ? selectedProject.index : -1;
    const hoveredProjIdx = hoveredPick?.kind === 'project' && hoveredPick.project ? hoveredPick.project.index : -1;
    const activeProjIdx = hoveredProjIdx >= 0 ? hoveredProjIdx : selectedProjIdx;

    if (renderUniverse) {
      if (coreSunMat) {
        coreSunMat.uniforms.uTime.value = elapsed;
      }
      if (coreFlareMesh && coreFlareMat) {
        coreFlareMesh.quaternion.copy(camera.quaternion);
        coreFlareMat.uniforms.uTime.value = elapsed;
      }
      if (moonHaloMat) {
        moonHaloMat.uniforms.uPixelRatio.value = dpr;
        moonHaloMat.uniforms.uRefDist.value = Math.max((pose ? pose.dist : 180) * 0.90, 60);
      }

      // Update Tier 1 incandescent planets, aura sprites & glowing orbital tracks
      for (let i = 0; i < planetEntries.length; i += 1) {
        const pe = planetEntries[i];
        pe.globe.rotation.y += dt * pe.spinSpeed;
        pe.mat.uniforms.uTime.value = elapsed;
        const pPop = revealProgress >= pe.proj.planetRevealAt - 0.0005
          ? clamp((revealProgress - pe.proj.planetRevealAt) / 0.015, 0, 1)
          : 0;
        // Keep orbit and spin time intact, skip draw calls until the first visible frame.
        pe.group.visible = pPop > 0;
        if (!pe.group.visible) continue;
        const ease = 1 - Math.pow(1 - pPop, 3);
        pe.group.scale.setScalar(Math.max(ease, 0.0001));
        const galDim = !activeGalaxyFilter || pe.proj.galaxy === activeGalaxyFilter ? 1.0 : 0.16;
        const isFocusedOrHover = activeProjIdx === pe.proj.index;
        const isSpawning = revealStats.activeProject?.index === pe.proj.index && !revealStats.complete;
        pe.mat.uniforms.uBoost.value = isFocusedOrHover ? 1.0 : isSpawning ? 0.65 : 0.0;
        pe.atmoMat.uniforms.uOpacity.value = galDim * (isFocusedOrHover ? 1.25 : 1.0);
        pe.auraMat.opacity = (isFocusedOrHover ? 0.92 : 0.68) * galDim;
        const ringAlpha = (isFocusedOrHover ? 0.42 : isSpawning ? 0.36 : 0.24) * galDim;
        for (let r = 0; r < pe.ringMats.length; r += 1) {
          pe.ringMats[r].uniforms.uOpacity.value = ringAlpha;
        }
      }

      if (swarmMat) {
        swarmMat.uniforms.uReveal.value = revealProgress;
        swarmMat.uniforms.uTime.value = elapsed;
        swarmMat.uniforms.uPixelRatio.value = dpr;
        swarmMat.uniforms.uRefDist.value = Math.max((pose ? pose.dist : 180) * 0.92, 60);
        swarmMat.uniforms.uFilterGalaxy.value = filterGalIdx;
        swarmMat.uniforms.uSelectedProject.value = selectedProjIdx;
      }

      const activePick = getActivePick();
      if (reticleRingGroup) {
        if (coreHovered || coreSelected) {
          reticleRingGroup.visible = true;
          reticleRingGroup.position.set(0, 0, 0);
          reticleRingGroup.quaternion.copy(camera.quaternion);
          reticleRingGroup.scale.setScalar(7.0);
          reticleRingGroup.userData.mat.color.set('#ffd166');
        } else if (activePick) {
          reticleRingGroup.visible = true;
          reticleRingGroup.position.set(activePick.wx, activePick.wy, activePick.wz);
          reticleRingGroup.quaternion.copy(camera.quaternion);
          const camD = camera.position.distanceTo(reticleRingGroup.position);
          const rScale = activePick.isHub
            ? (activePick.project?.planetRadius || 3.8) * 1.38
            : clamp(camD * 0.016, 0.95, 2.8);
          reticleRingGroup.scale.setScalar(rScale);
          const accent = activePick.project?.accentHex || activePick.star?.accentHex || '#ffd166';
          reticleRingGroup.userData.mat.color.set(accent);
        } else {
          reticleRingGroup.visible = false;
        }
      }

      if (spotlightGroup) {
        if (!activePick && !coreSelected && revealStats.activeNode && revealStats.activeProject && !revealStats.complete) {
          const sn = revealStats.activeNode;
          const sp = revealStats.activeProject;
          spotlightGroup.visible = true;
          spotlightGroup.position.set(sn.wx, sn.wy, sn.wz);
          spotlightGroup.quaternion.copy(camera.quaternion);
          const baseScale = sn.kind === 'repo' ? (sp.planetRadius || 3.8) * 1.35 : 2.2;
          const wave = ((elapsed * 1.65) % 1 + 1) % 1;
          const { ringMats, ringMeshes } = spotlightGroup.userData;
          ringMeshes[0].scale.setScalar(baseScale * (0.85 + wave * 1.4));
          ringMats[0].color.set(sp.accentHex);
          ringMats[0].opacity = (1 - wave) * 0.9;
          const wave2 = (wave + 0.45) % 1;
          ringMeshes[1].scale.setScalar(baseScale * (0.75 + wave2 * 1.3));
          ringMats[1].color.set(sp.accentHex);
          ringMats[1].opacity = (1 - wave2) * 0.55;
        } else {
          spotlightGroup.visible = false;
        }
      }
    }

    if (bloomActive && rtScene && rtBlurA && rtBlurB && bloomBlurScene && bloomCompScene) {
      try {
        const extraBloom = (originUpdate?.bloomBoost || 0) * 0.40 + (whUpdate?.bloomBoost || 0) * 0.45;
        const baseStrength = actState === 'origin' ? 0.44 : 0.54;
        bloomCompMat.uniforms.uBloomStrength.value = baseStrength + extraBloom;

        renderer.setRenderTarget(rtScene);
        renderer.clear();
        renderer.render(scene, camera);

        const hw = rtBlurA.width;
        const hh = rtBlurA.height;
        bloomBlurMat.uniforms.uTexelSize.value.set(1 / Math.max(hw, 1), 1 / Math.max(hh, 1));

        bloomBlurMat.uniforms.tDiffuse.value = rtScene.texture;
        bloomBlurMat.uniforms.uDirection.value.set(1, 0);
        bloomBlurMat.uniforms.uThreshold.value = actState === 'origin' ? 0.56 : 0.40;
        renderer.setRenderTarget(rtBlurA);
        renderer.render(bloomBlurScene, bloomCam);

        bloomBlurMat.uniforms.tDiffuse.value = rtBlurA.texture;
        bloomBlurMat.uniforms.uDirection.value.set(0, 1);
        bloomBlurMat.uniforms.uThreshold.value = 0.0;
        renderer.setRenderTarget(rtBlurB);
        renderer.render(bloomBlurScene, bloomCam);

        renderer.setRenderTarget(null);
        renderer.render(bloomCompScene, bloomCam);
      } catch {
        bloomActive = false;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    const basis = buildCameraBasis(
      currentCam.pos,
      currentCam.target,
      currentCam.fov,
      width,
      height,
      currentCam.offsetX,
      currentCam.offsetY,
    );
    const oNode = model.originNode || { wx: 0, wy: 0, wz: 0 };
    coreScreenPt = projectPoint(oNode.wx, oNode.wy, oNode.wz, basis);

    if (actState === 'universe' && !(whUpdate && whUpdate.active) && projectedCoords && model.pickableStars) {
      const pks = model.pickableStars;
      for (let i = 0; i < pks.length; i += 1) {
        const pk = pks[i];
        const i3 = i * 3;
        const isRev = pk.kind === 'project'
          ? revealProgress >= pk.star.revealAt - 0.0005
          : activeGalaxyFilter === 'record' || revealProgress >= 0.72;
        if (!isRev || (activeGalaxyFilter && pk.galaxyId !== activeGalaxyFilter)) {
          projectedCoords[i3] = -99999;
          projectedCoords[i3 + 1] = -99999;
          projectedCoords[i3 + 2] = -1;
          continue;
        }
        const pr = projectPoint(pk.wx, pk.wy, pk.wz, basis);
        if (!pr) {
          projectedCoords[i3] = -99999;
          projectedCoords[i3 + 1] = -99999;
          projectedCoords[i3 + 2] = -1;
        } else {
          projectedCoords[i3] = pr.sx;
          projectedCoords[i3 + 1] = pr.sy;
          projectedCoords[i3 + 2] = pr.depth;
        }
      }
    }

    if (labelCtx) {
      labelCtx.save();
      labelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      labelCtx.clearRect(0, 0, width, height);
      if (actState === 'origin' || (actState === 'bigbang' && !renderUniverse)) {
        originCtrl?.drawOverlay2D(labelCtx, basis, width, height, elapsed);
      } else if (actState === 'universe' && !(whUpdate && whUpdate.active)) {
        drawRadialUniverseOverlay2D(labelCtx, {
          model,
          basis,
          width,
          height,
          revealProgress,
          paused: isPaused,
          elapsed,
          revealStats,
          hoveredPick,
          selectedPick: focusedPick,
          coreHovered,
          coreSelected,
          focusedSlug: targetState.focusSlug,
          cameraDist: Math.hypot(currentCam.pos[0], currentCam.pos[1], currentCam.pos[2]),
          activeGalaxy: activeGalaxyFilter,
          safeBox: heroBox,
        });
      }
      labelCtx.restore();
    }

    const oStats = originCtrl ? originCtrl.getStats() : null;
    const wStats = wormholeCtrl ? wormholeCtrl.getStats() : null;

    if (typeof window !== 'undefined') {
      window.__ATLAS_DEBUG__ = {
        renderMode: 'webgl',
        particleCount: totalParticleCount,
        planetCount: model.projects.length,
        moonCount: moonMetaList.length,
        bgStarCount,
        wireframeLineCount: 0,
        bloomActive: Boolean(bloomActive),
        revealProgress,
        actState,
        originParticleCount: oStats ? oStats.portraitParticleCount : 0,
        identityClusterCount: oStats ? oStats.identityClusterCount : 0,
        ambientParticleCount: oStats ? oStats.ambientParticleCount : 0,
        wormholeActive: Boolean(wStats && wStats.active),
        wormholePhase: wStats ? wStats.phase : 'idle',
        wormholeTextureProject: wStats ? wStats.projectSlug : null,
        wormholeSampleLabels: wStats ? wStats.sampleLabels : [],
        fov: currentCam.fov,
      };
    }

    const sig = actState === 'origin'
      ? `origin:p=${oStats?.portraitParticleCount || 0}:c=${oStats?.identityClusterCount || 0}`
      : actState === 'bigbang'
        ? `bigbang:${originUpdate?.phase || 'blast'}:p=${revealStats.projectsRevealed}`
        : actState === 'wormhole' || (wStats && wStats.active)
          ? `wormhole:${wStats?.phase || 'tunnel'}:${wStats?.projectSlug || ''}`
          : `${revealStats.phase}:p=${revealStats.projectsRevealed}:n=${revealStats.nodesRevealed}:cam=${Math.round(currentCam.pos[0])},${Math.round(currentCam.pos[1])},${Math.round(currentCam.pos[2])}`;
    if (sig !== lastVerifySig) {
      lastVerifySig = sig;
      container.setAttribute('data-sc-verify-state', sig);
    }

    if (actState === 'universe' && typeof onRevealProgress === 'function' && revealProgress !== lastProgressEmit && (Math.abs(revealProgress - lastProgressEmit) >= 0.002 || revealProgress === 1 || revealProgress === 0)) {
      lastProgressEmit = revealProgress;
      onRevealProgress(revealStats);
    }

    revealMountedAtlas(container);
  }

  function startAnimationLoop() {
    if (destroyed || isDormant || !renderer || !model || rafId || !isVisible || (typeof document !== 'undefined' && document.hidden)) {
      return;
    }
    lastTickTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now) => {
      rafId = 0;
      if (destroyed || isDormant || !isVisible || (typeof document !== 'undefined' && document.hidden)) return;
      const cur = typeof now === 'number' ? now : Date.now();
      const dt = Math.min(Math.max((cur - lastTickTime) * 0.001, 0), 0.05);
      lastTickTime = cur;
      if (!isPaused && revealProgress < 1 && (actState === 'universe' || (actState === 'bigbang' && universeGroup && universeGroup.visible))) {
        revealProgress = Math.min(1, revealProgress + dt / TOUR_DURATION_SEC);
      }
      renderFrame(false, dt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  }

  function requestRender(snap = false) {
    if (destroyed || isDormant || !renderer || !model) return;
    if (snap) renderFrame(true, 0);
    startAnimationLoop();
  }

  function pickAtLocal(localX, localY, maxRadius = 22) {
    if (coreScreenPt) {
      const cd = Math.hypot(coreScreenPt.sx - localX, coreScreenPt.sy - localY);
      if (cd <= 28) return { isCore: true, sx: coreScreenPt.sx, sy: coreScreenPt.sy, depth: coreScreenPt.depth };
    }
    if (!model || !projectedCoords) return null;
    const pks = model.pickableStars;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < pks.length; i += 1) {
      const i3 = i * 3;
      const sx = projectedCoords[i3];
      const sy = projectedCoords[i3 + 1];
      const depth = projectedCoords[i3 + 2];
      if (depth <= 0) continue;
      const dx = sx - localX;
      const dy = sy - localY;
      const d = Math.hypot(dx, dy);
      const pk = pks[i];
      const isRepo = pk.isHub || pk.star?.kind === 'repo';
      const hitR = isRepo ? Math.max(maxRadius, 30) : pk.star?.kind === 'dir' ? Math.max(maxRadius, 24) : maxRadius;
      if (d <= hitR) {
        const bias = isRepo ? 0.65 : pk.star?.kind === 'dir' ? 0.82 : 1.0;
        const score = d * bias;
        if (score < bestScore) {
          bestScore = score;
          best = { pick: pk, sx, sy, depth };
        }
      }
    }
    return best;
  }

  function emitHover(hit, clientX, clientY) {
    const nextCore = Boolean(hit && hit.isCore);
    const nextPick = hit && !hit.isCore ? hit.pick : null;
    const prevId = hoveredPick ? hoveredPick.pickId : -1;
    const nextId = nextPick ? nextPick.pickId : -1;
    if (prevId === nextId && coreHovered === nextCore && !hit) return;

    coreHovered = nextCore;
    hoveredPick = nextPick;
    if (canvas && !isDragging) {
      canvas.style.cursor = hoveredPick || coreHovered ? 'pointer' : 'grab';
    }
    if (typeof onHoverStar === 'function') {
      if (nextCore) {
        onHoverStar({ project: null, star: model?.originNode, isCore: true, screenX: hit.sx, screenY: hit.sy, clientX, clientY });
      } else if (nextPick) {
        onHoverStar({
          project: nextPick.project,
          star: nextPick.star,
          isRecord: nextPick.kind === 'record',
          screenX: hit.sx,
          screenY: hit.sy,
          clientX,
          clientY,
        });
      } else {
        onHoverStar(null);
      }
    }
    if (prevId !== nextId || coreHovered) requestRender(false);
  }

  function igniteBigBang() {
    if (delegateFallback) return delegateFallback.igniteBigBang();
    if (destroyed || !model || actState !== 'origin') return;
    if (reduced || !originCtrl) {
      skipIntro();
      return;
    }
    originWheelAccum = 0;
    actState = 'bigbang';
    hoveredPick = null;
    coreHovered = false;
    if (canvas) canvas.style.cursor = 'default';
    if (typeof onActStateChange === 'function') onActStateChange('bigbang');
    originCtrl.triggerBigBang();
    requestRender(false);
  }

  function applyDirectProjectFocus(proj, targetStar = null) {
    revealProgress = Math.max(revealProgress, proj.revealEnd);
    tourTracking = false;
    coreSelected = false;
    targetState.focusCore = false;
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    selectedProject = proj;
    targetState.focusSlug = proj.slug;
    const starId = targetStar && targetStar.kind !== 'repo' ? String(targetStar.id) : null;
    targetState.focusStarId = starId;
    const idx = model.cycleOrder.findIndex((p) => p.slug === proj.slug);
    if (idx >= 0) cycleIdx = idx;
    const pick = starId ? (findStarPick(proj, starId) || findProjectHubPick(proj)) : findProjectHubPick(proj);
    focusedPick = pick;
    selectedPickId = pick ? pick.pickId : -1;
    hoveredPick = null;
    return pick;
  }

  function enterProjectWithWarp(proj, targetStar = null, { warp = true, notifySelectOnDirect = false } = {}) {
    const resolvedStar = targetStar || proj.stars[proj.hubIdx] || proj.stars[0];
    const shouldWarp = Boolean(
      actState === 'universe' &&
      !reduced &&
      warp !== false &&
      wormholeCtrl &&
      targetState.focusSlug !== proj.slug,
    );

    if (!shouldWarp) {
      const pick = applyDirectProjectFocus(proj, resolvedStar);
      requestRender(false);
      const outStar = pick ? pick.star : resolvedStar;
      if (notifySelectOnDirect && typeof onSelectProject === 'function') {
        onSelectProject(proj, outStar);
      }
      return { project: proj, star: outStar, warping: false };
    }

    actState = 'wormhole';
    hoveredPick = null;
    coreHovered = false;
    if (canvas) canvas.style.cursor = 'default';
    if (typeof onActStateChange === 'function') onActStateChange('wormhole');

    wormholeCtrl.startWarp(proj, {
      duration: 1.55,
      mode: 'project',
      onMidSwap: () => {
        if (destroyed) return;
        applyDirectProjectFocus(proj, resolvedStar);
        const heroBox = activeViewportEl ? measureHeroViewportBox(container, activeViewportEl) : null;
        const snapPose = computeCameraPose(
          model,
          { ...targetState, isPointerHover: false },
          { width, height, heroBox },
        );
        currentCam.pos = [...snapPose.pos];
        currentCam.target = [...snapPose.target];
        currentCam.fov = snapPose.fov;
        currentCam.offsetX = snapPose.viewOffsetX || 0;
        currentCam.offsetY = snapPose.viewOffsetY || 0;
        currentCam.initialized = true;
      },
      onArrive: () => {
        if (destroyed) return;
        actState = 'universe';
        if (typeof onActStateChange === 'function') onActStateChange('universe');
        if (typeof onSelectProject === 'function') onSelectProject(proj, resolvedStar);
      },
    });
    requestRender(false);
    return { project: proj, star: resolvedStar, warping: true };
  }

  function warpToCaseStudy(slug, onComplete) {
    if (delegateFallback) return delegateFallback.warpToCaseStudy(slug, onComplete);
    const proj = (slug && model?.projectBySlug.get(slug)) || selectedProject || model?.projects?.[0] || null;
    if (destroyed || reduced || !wormholeCtrl || !proj) {
      if (typeof onComplete === 'function') onComplete();
      return { warping: false };
    }
    actState = 'wormhole';
    hoveredPick = null;
    coreHovered = false;
    if (typeof onActStateChange === 'function') onActStateChange('wormhole');
    wormholeCtrl.startWarp(proj, {
      duration: 0.60,
      mode: 'case-study',
      onArrive: () => {
        if (destroyed) return;
        actState = 'universe';
        if (typeof onActStateChange === 'function') onActStateChange('universe');
        if (typeof onComplete === 'function') onComplete();
      },
    });
    requestRender(false);
    return { warping: true };
  }

  function onPointerDown(e) {
    if (destroyed || isDormant || !model || actState !== 'universe') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    downPtrX = e.clientX;
    downPtrY = e.clientY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    draggedDist = 0;
  }

  function onPointerMove(e) {
    if (destroyed || isDormant || !model || !canvas || isDragging) return;
    const rect = container.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    if (actState === 'origin') {
      if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
        const ndcX = (lx / Math.max(rect.width, 1)) * 2 - 1;
        const ndcY = -((ly / Math.max(rect.height, 1)) * 2 - 1);
        originCtrl?.setPointer(ndcX, ndcY, width, height, true);
        canvas.style.cursor = 'default';
      } else {
        originCtrl?.setPointer(0, 0, width, height, false);
      }
      return;
    }
    if (actState !== 'universe') return;
    if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
      const hit = pickAtLocal(lx, ly, 22);
      emitHover(hit, e.clientX, e.clientY);
    } else if (hoveredPick || coreHovered) {
      emitHover(null, e.clientX, e.clientY);
    }
  }

  function onWindowPointerMove(e) {
    if (destroyed || isDormant || !model) return;
    if (actState === 'origin') {
      const rect = container.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
        const ndcX = (lx / Math.max(rect.width, 1)) * 2 - 1;
        const ndcY = -((ly / Math.max(rect.height, 1)) * 2 - 1);
        originCtrl?.setPointer(ndcX, ndcY, width, height, true);
      }
      return;
    }
    if (actState !== 'universe') return;
    if (isDragging) {
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      draggedDist = Math.hypot(e.clientX - downPtrX, e.clientY - downPtrY);
      if (draggedDist > 4) {
        tourTracking = false;
        container.classList.add('is-dragging');
        if (canvas) canvas.style.cursor = 'grabbing';
      }
      targetState.userOrbitYaw -= dx * 0.0055;
      targetState.userOrbitPitch = clamp(targetState.userOrbitPitch + dy * 0.0045, -0.82, 0.82);
      emitOrbitState();
      requestRender(false);
      return;
    }
    if (!finePtr) return;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    targetState.pointerX = clamp((e.clientX / vw) * 2 - 1, -1, 1);
    targetState.pointerY = clamp((e.clientY / vh) * 2 - 1, -1, 1);
  }

  function onWindowPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    container.classList.remove('is-dragging');
    if (canvas) canvas.style.cursor = actState === 'universe' ? (hoveredPick || coreHovered ? 'pointer' : 'grab') : 'default';
  }

  function onPointerLeave() {
    if (actState === 'origin') {
      originCtrl?.setPointer(0, 0, width, height, false);
      return;
    }
    if ((hoveredPick || coreHovered) && !isDragging) emitHover(null, 0, 0);
  }

  function onWheel(e) {
    if (destroyed || isDormant || !model) return;
    if (actState === 'origin') {
      e.preventDefault();
      if (e.deltaY > 0) {
        originWheelAccum += e.deltaY;
        if (originWheelAccum >= 24) {
          igniteBigBang();
        }
      }
      return;
    }
    if (actState === 'bigbang' || actState === 'wormhole') {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const factor = clamp(1 + e.deltaY * 0.001, 0.78, 1.28);
    zoomBy(factor);
  }

  let pinchDistance = 0;
  const span = ([a,b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  function onTouchStart(e) {
    pinchDistance = 0;
    if (actState === 'universe' && e.touches.length === 2) {
      onWindowPointerUp();
      draggedDist = 12;
      pinchDistance = span(e.touches);
      return;
    }
    if (destroyed || isDormant || !model || !e.touches || !e.touches.length) return;
    const t = e.touches[0];
    touchStartY = t.clientY;
    if (actState === 'origin') {
      const rect = container.getBoundingClientRect();
      const ndcX = ((t.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ndcY = -(((t.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
      originCtrl?.setPointer(ndcX, ndcY, width, height, true);
    }
  }

  function onTouchMove(e) {
    if (pinchDistance && actState === 'universe' && e.touches.length === 2) {
      e.preventDefault();
      const next = Math.max(1,span(e.touches));
      zoomBy(pinchDistance / next);
      pinchDistance = next;
      return;
    }
    if (destroyed || isDormant || !model || !e.touches || !e.touches.length) return;
    if (actState === 'origin') {
      const t = e.touches[0];
      const rect = container.getBoundingClientRect();
      const ndcX = ((t.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ndcY = -(((t.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
      originCtrl?.setPointer(ndcX, ndcY, width, height, true);
      if (touchStartY !== null && touchStartY - t.clientY >= 36) {
        e.preventDefault();
        touchStartY = null;
        igniteBigBang();
      }
    }
  }

  function onTouchEnd() {
    touchStartY = null;
    if (actState === 'origin') {
      originCtrl?.setPointer(0, 0, width, height, false);
    }
  }

  function onKeyDown(e) {
    if (destroyed || isDormant || !model || actState !== 'origin') return;
    const tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(tag)) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      igniteBigBang();
    }
  }

  function clearSelectionInternal(notify = true) {
    const hadSelection = Boolean(selectedProject || focusedPick || coreSelected || targetState.focusSlug || targetState.focusCore || targetState.flightSlug);
    selectedProject = null;
    focusedPick = null;
    coreSelected = false;
    selectedPickId = -1;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = false;
    targetState.flightSlug = null;
    if (hadSelection) requestRender(false);
    if (notify && typeof onClearSelection === 'function') onClearSelection();
  }

  function onClick(e) {
    if (destroyed || isDormant || !model || draggedDist > 6 || actState !== 'universe') return;
    const rect = container.getBoundingClientRect();
    const hit = pickAtLocal(e.clientX - rect.left, e.clientY - rect.top, 26);
    if (!hit) {
      clearSelectionInternal(true);
      return;
    }
    if (hit.isCore) {
      if (coreSelected) {
        clearSelectionInternal(true);
        return;
      }
      focusCore();
      if (typeof onSelectCore === 'function') onSelectCore();
      return;
    }
    if (hit.pick.pickId === selectedPickId) {
      clearSelectionInternal(true);
      return;
    }
    if (hit.pick.kind === 'project' && hit.pick.project) {
      enterProjectWithWarp(hit.pick.project, hit.pick.star, { warp: true, notifySelectOnDirect: true });
    } else if (hit.pick.kind === 'record' && typeof onSelectRecord === 'function') {
      focusedPick = hit.pick;
      selectedPickId = hit.pick.pickId;
      requestRender(false);
      onSelectRecord(hit.pick.star);
    }
  }

  function onContextLost(e) {
    e.preventDefault();
    activateFallback('WebGL context lost');
  }

  const onVisibilityChange = () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && isVisible && !isDormant) {
      startAnimationLoop();
    }
  };

  const onWindowResize = () => {
    measure();
    if (!isDormant) requestRender(true);
  };

  const ready = (async () => {
    try {
      const [threeMod, rawData] = await Promise.all([
        loadThree(),
        data
          ? Promise.resolve(data)
          : dataUrl
            ? fetch(dataUrl).then((r) => {
                if (!r.ok) throw new Error(`Failed to fetch atlas data (${r.status})`);
                return r.json();
              })
            : Promise.reject(new Error('No data or dataUrl supplied')),
      ]);
      if (destroyed) return null;

      THREE = threeMod;
      model = normalizeAtlasData(rawData);

      canvas = document.createElement('canvas');
      canvas.className = 'atlas-canvas-el';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'absolute';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.pointerEvents = 'auto';
      canvas.style.touchAction = 'none';
      canvas.style.cursor = 'grab';
      container.insertBefore(canvas, container.firstChild);

      labelCanvas = document.createElement('canvas');
      labelCanvas.className = 'atlas-canvas-el';
      labelCanvas.setAttribute('aria-hidden', 'true');
      labelCanvas.style.position = 'absolute';
      labelCanvas.style.inset = '0';
      labelCanvas.style.width = '100%';
      labelCanvas.style.height = '100%';
      labelCanvas.style.display = 'block';
      labelCanvas.style.pointerEvents = 'none';
      container.insertBefore(labelCanvas, canvas.nextSibling);
      labelCtx = labelCanvas.getContext ? labelCanvas.getContext('2d') : null;

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isPosterCaptureQuery(),
      });
      renderer.setClearColor(0x03050c, 1);
      renderer.setPixelRatio(getCappedDpr());

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(46, 1.5, 0.5, 1100);

      measure();
      buildScene();

      if (initialFocusSlug && model.projectBySlug.has(initialFocusSlug)) {
        const initProj = model.projectBySlug.get(initialFocusSlug);
        selectedProject = initProj;
        targetState.focusSlug = initProj.slug;
        focusedPick = findProjectHubPick(initProj);
        selectedPickId = focusedPick ? focusedPick.pickId : -1;
        revealProgress = 1.0;
        tourTracking = false;
      }

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove, { passive: true });
      canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
      canvas.addEventListener('click', onClick);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('touchstart', onTouchStart, { passive: true });
      canvas.addEventListener('touchmove', onTouchMove, { passive: false });
      canvas.addEventListener('touchend', onTouchEnd, { passive: true });
      canvas.addEventListener('webglcontextlost', onContextLost, false);
      if (typeof window !== 'undefined') {
        window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
        window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
        window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('resize', onWindowResize, { passive: true });
      }
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          measure();
          if (!isDormant) requestRender(true);
        });
        resizeObserver.observe(container);
        if (activeViewportEl) resizeObserver.observe(activeViewportEl);
      }
      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            isVisible = Boolean(entry && entry.isIntersecting);
            if (!isVisible && rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            } else if (isVisible && !isDormant) {
              startAnimationLoop();
            }
          },
          { threshold: 0 },
        );
        intersectionObserver.observe(container);
      }

      renderFrame(true, 0);
      if (!isDormant) startAnimationLoop();
      if (typeof onActStateChange === 'function') onActStateChange(actState);

      const info = {
        mode: 'webgl',
        totals: model.totals,
        totalProjects: model.projects.length,
        totalNodes: model.totalParticleCount || model.totalProjectStars,
        totalParticles: model.totalParticleCount || model.totalProjectStars,
        totalLinks: model.totals?.totalLinks || model.totalProjectEdges,
        projects: model.projects,
        galaxies: model.galaxies,
        originNode: model.originNode,
        initialProject: selectedProject,
        initialStar: focusedPick ? focusedPick.star : null,
      };
      if (typeof onReady === 'function') onReady(info);
      return info;
    } catch (err) {
      if (destroyed) return null;
      return activateFallback(err);
    }
  })();

  function replay() {
    if (delegateFallback) return delegateFallback.replay();
    if (destroyed || !model) return;
    wormholeCtrl?.cancel();
    isPaused = false;
    originWheelAccum = 0;
    targetState.focusGalaxy = null;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = false;
    targetState.flightSlug = null;
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    selectedProject = null;
    focusedPick = null;
    coreSelected = false;
    selectedPickId = -1;
    lastWaveSlug = null;
    lastProgressEmit = -1;
    emitOrbitState();
    if (!reduced && originCtrl) {
      actState = 'origin';
      revealProgress = 0.0;
      tourTracking = false;
      if (universeGroup) universeGroup.visible = false;
      originCtrl.resetToOrigin();
      if (canvas) canvas.style.cursor = 'default';
      if (typeof onActStateChange === 'function') onActStateChange('origin');
    } else {
      actState = 'universe';
      revealProgress = 1.0;
      tourTracking = false;
      if (universeGroup) universeGroup.visible = true;
      if (typeof onActStateChange === 'function') onActStateChange('universe');
    }
    requestRender(true);
  }

  function togglePause() {
    if (delegateFallback) return delegateFallback.togglePause();
    if (destroyed) return isPaused;
    isPaused = !isPaused;
    if (model && typeof onRevealProgress === 'function') {
      onRevealProgress(computeRevealStats(model, revealProgress, targetState.focusGalaxy, isPaused));
    }
    return isPaused;
  }

  function skipIntro() {
    if (delegateFallback) return delegateFallback.skipIntro();
    if (destroyed || !model) return;
    wormholeCtrl?.cancel();
    originCtrl?.setVisible(false);
    actState = 'universe';
    if (universeGroup) universeGroup.visible = true;
    revealProgress = 1.0;
    isPaused = false;
    tourTracking = false;
    targetState.focusGalaxy = null;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = false;
    targetState.flightSlug = null;
    lastProgressEmit = -1;
    if (canvas) canvas.style.cursor = 'grab';
    if (typeof onActStateChange === 'function') onActStateChange('universe');
    requestRender(true);
  }

  function setGalaxyFilter(galaxy = null) {
    if (delegateFallback) return delegateFallback.setGalaxyFilter(galaxy);
    if (destroyed || !model) return;
    wormholeCtrl?.cancel();
    originCtrl?.setVisible(false);
    actState = 'universe';
    if (universeGroup) universeGroup.visible = true;
    const nextGal = !galaxy || galaxy === 'all' ? null : galaxy;
    targetState.focusGalaxy = nextGal;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = false;
    targetState.flightSlug = null;
    if (nextGal) {
      revealProgress = 1.0;
      tourTracking = false;
    }
    lastProgressEmit = -1;
    requestRender(true);
  }

  function focusProject(slug, opts = {}) {
    if (delegateFallback) return delegateFallback.focusProject(slug, opts);
    if (destroyed || !model) return null;
    if (!slug) {
      clearSelectionInternal(false);
      return null;
    }
    const proj = model.projectBySlug.get(slug);
    if (!proj) return null;
    const hubStar = proj.stars[proj.hubIdx] || proj.stars[0];
    return enterProjectWithWarp(proj, hubStar, { warp: opts?.warp, notifySelectOnDirect: false });
  }

  function focusNode(projectSlug, starId, opts = {}) {
    if (delegateFallback) return delegateFallback.focusNode(projectSlug, starId, opts);
    if (destroyed || !model) return null;
    const proj = model.projectBySlug.get(projectSlug);
    if (!proj) return null;
    const pick = findStarPick(proj, starId) || findProjectHubPick(proj);
    return enterProjectWithWarp(proj, pick ? pick.star : proj.stars[0], { warp: opts?.warp, notifySelectOnDirect: false });
  }

  function focusCore() {
    if (delegateFallback) return delegateFallback.focusCore();
    if (destroyed || !model) return;
    tourTracking = false;
    selectedProject = null;
    focusedPick = null;
    selectedPickId = -1;
    coreSelected = true;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = true;
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    requestRender(false);
  }

  function clearSelection() {
    if (delegateFallback) return delegateFallback.clearSelection();
    if (destroyed) return;
    clearSelectionInternal(true);
  }

  function zoomBy(factor = 1) {
    if (delegateFallback) return delegateFallback.zoomBy(factor);
    if (destroyed) return;
    tourTracking = false;
    const f = typeof factor === 'number' && Number.isFinite(factor) && factor > 0 ? factor : 1;
    targetState.userZoom = clamp(targetState.userZoom * f, 0.25, 2.5);
    emitOrbitState();
    requestRender(false);
  }

  function resetView() {
    if (delegateFallback) return delegateFallback.resetView();
    if (destroyed) return;
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    targetState.focusGalaxy = null;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = false;
    targetState.flightSlug = null;
    coreSelected = false;
    tourTracking = revealProgress < 0.992;
    emitOrbitState();
    requestRender(false);
  }

  function setDormant(dormant) {
    if (delegateFallback) return delegateFallback.setDormant(dormant);
    if (destroyed) return;
    const next = Boolean(dormant);
    if (next === isDormant) return;
    isDormant = next;
    if (isDormant) {
      container.classList.add('is-dormant');
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (hoveredPick || coreHovered) emitHover(null, 0, 0);
    } else {
      container.classList.remove('is-dormant');
      if (model) {
        measure();
        requestRender(true);
      }
    }
  }

  function setAtlasTarget({ phase, progress, scrollProgress, focusGalaxy, focusSlug, instant, viewportEl: nextViewportEl } = {}) {
    if (delegateFallback) {
      return delegateFallback.setAtlasTarget({ phase, progress, scrollProgress, focusGalaxy, focusSlug, instant, viewportEl: nextViewportEl });
    }
    if (destroyed) return;
    if (nextViewportEl !== undefined && nextViewportEl !== activeViewportEl) {
      activeViewportEl = nextViewportEl;
      if (resizeObserver && activeViewportEl) resizeObserver.observe(activeViewportEl);
    }
    if (phase !== undefined) targetState.phase = phase;
    if (progress !== undefined && Number.isFinite(progress)) targetState.progress = clamp(progress, 0, 1);
    if (scrollProgress !== undefined) {
      targetState.scrollProgress = Number.isFinite(scrollProgress) ? clamp(scrollProgress, 0, 1) : null;
    }
    if (focusGalaxy !== undefined) {
      targetState.focusGalaxy = !focusGalaxy || focusGalaxy === 'all' ? null : focusGalaxy;
      if (targetState.focusGalaxy) {
        revealProgress = 1.0;
        tourTracking = false;
      }
    }
    if (focusSlug !== undefined) {
      if (focusSlug) focusProject(focusSlug);
      else clearSelectionInternal(false);
    }
    requestRender(Boolean(instant));
  }

  function flyToProject(slug) {
    if (delegateFallback) return delegateFallback.flyToProject(slug);
    const res = focusProject(slug);
    if (res && res.project) {
      targetState.flightSlug = res.project.slug;
      if (typeof onFlightChange === 'function') onFlightChange(res.project);
    }
    return res;
  }

  function exitProjectFlight() {
    if (delegateFallback) return delegateFallback.exitProjectFlight();
    if (destroyed) return;
    const wasFlying = Boolean(targetState.flightSlug);
    targetState.flightSlug = null;
    if (wasFlying) {
      requestRender(false);
      if (typeof onFlightChange === 'function') onFlightChange(null);
    }
  }

  function cycleFocusProject(dir = 1) {
    if (delegateFallback) return delegateFallback.cycleFocusProject(dir);
    if (destroyed || !model || !model.cycleOrder.length) return null;
    const step = dir < 0 ? -1 : 1;
    const len = model.cycleOrder.length;
    if (cycleIdx < 0 && selectedProject) {
      cycleIdx = model.cycleOrder.findIndex((p) => p.slug === selectedProject.slug);
    }
    cycleIdx = ((cycleIdx + step) % len + len) % len;
    return focusProject(model.cycleOrder[cycleIdx].slug);
  }

  function hitTestClientPoint(clientX, clientY, maxRadius = 26) {
    if (delegateFallback) return delegateFallback.hitTestClientPoint(clientX, clientY, maxRadius);
    if (destroyed || !model) return null;
    const rect = container.getBoundingClientRect();
    const hit = pickAtLocal(clientX - rect.left, clientY - rect.top, maxRadius);
    if (!hit) return null;
    if (hit.isCore) return { project: null, star: model.originNode, isCore: true, screenX: hit.sx, screenY: hit.sy };
    return {
      project: hit.pick.project,
      star: hit.pick.star,
      isRecord: hit.pick.kind === 'record',
      screenX: hit.sx,
      screenY: hit.sy,
    };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (delegateFallback) {
      delegateFallback.destroy();
      delegateFallback = null;
      return;
    }
    disposeWebGL();
    restoreAtlasPosters(container);
  }

  return {
    ready,
    igniteBigBang,
    warpToCaseStudy,
    replay,
    skipIntro,
    showAll: skipIntro,
    togglePause,
    setGalaxyFilter,
    focusProject,
    focusNode,
    focusCore,
    clearSelection,
    zoomBy,
    resetView,
    resetOrbit: resetView,
    setDormant,
    setAtlasTarget,
    cycleFocusProject,
    flyToProject,
    exitProjectFlight,
    hitTestClientPoint,
    getProjects: () => (delegateFallback ? delegateFallback.getProjects() : model ? model.projects : []),
    getSelectedProject: () => (delegateFallback ? delegateFallback.getSelectedProject() : selectedProject),
    getFlightProject: () => {
      if (delegateFallback) return delegateFallback.getFlightProject();
      return targetState.flightSlug && model ? model.projectBySlug.get(targetState.flightSlug) || null : null;
    },
    getFocusedStar: () => {
      if (delegateFallback) return delegateFallback.getFocusedStar();
      const active = getActivePick();
      return active ? active.star : null;
    },
    getOrbitState: () => {
      if (delegateFallback) return delegateFallback.getOrbitState();
      return {
        yaw: targetState.userOrbitYaw,
        pitch: targetState.userOrbitPitch,
        zoom: targetState.userZoom,
        isOrbitDirty:
          Math.abs(targetState.userOrbitYaw) > 0.015 ||
          Math.abs(targetState.userOrbitPitch) > 0.015 ||
          Math.abs(targetState.userZoom - 1) > 0.05,
      };
    },
    getState: () =>
      delegateFallback
        ? delegateFallback.getState()
        : {
            mode: 'webgl',
            actState,
            dormant: isDormant,
            paused: isPaused,
            revealProgress,
            phase: targetState.phase,
            progress: targetState.progress,
            focusGalaxy: targetState.focusGalaxy,
            focusSlug: targetState.focusSlug,
            focusStarId: targetState.focusStarId,
            focusCore: targetState.focusCore,
            flightSlug: targetState.flightSlug,
            userOrbitYaw: targetState.userOrbitYaw,
            userOrbitPitch: targetState.userOrbitPitch,
            zoom: targetState.userZoom,
            hovered: hoveredPick,
            focused: focusedPick,
            selected: selectedProject,
            verifyState: lastVerifySig,
          },
    resize: () => {
      if (delegateFallback) {
        delegateFallback.resize();
        return;
      }
      measure();
      if (!isDormant) requestRender(true);
    },
    destroy,
  };
}

/* -------------------------------------------------------------------------- */
/*  Export 2: mountConstellationViewer (Case Studies & Archive Drawer)        */
/* -------------------------------------------------------------------------- */

export function mountConstellationViewer(options = {}) {
  const {
    container,
    project = null,
    detailUrl = null,
    data = null,
    onHoverStar = null,
    onSelectStar = null,
    interactive = true,
    forceFallback = false,
  } = options;

  if (!container) {
    throw new Error('mountConstellationViewer requires a DOM container element.');
  }

  const reduced = prefersReducedMotion();
  if (forceFallback || reduced || !probeWebGLSupport()) {
    return createFallbackConstellationViewer(options);
  }

  let destroyed = false;
  let delegateFallback = null;
  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let canvas = null;
  let labelCanvas = null;
  let labelCtx = null;
  let texCache = null;
  let model = null;

  let focusLight = null;
  let ringMesh = null;
  let hubAssembly = null;
  let edgesLine = null;
  let highlightLine = null;
  let starsInstanced = null;
  let reticleMesh = null;
  let edgeAlphaAttr = null;
  let highlightPositions = null;
  let dummyObj = null;
  let tempColor = null;

  let width = 1;
  let height = 1;
  let dpr = getCappedDpr();
  let isVisible = true;
  let rafId = 0;
  let lastTickTime = 0;

  let yaw = 0.42;
  let pitch = 0.24;
  let targetYaw = 0.42;
  let targetPitch = 0.24;
  let zoomScale = 1.0;
  let targetZoom = 1.0;
  let isDragging = false;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let draggedDist = 0;
  let hoveredIdx = -1;
  let selectedIdx = -1;
  let projectedCache = [];

  let resizeObserver = null;
  let intersectionObserver = null;

  function disposeCurrentConstellation() {
    if (ringMesh) {
      scene?.remove(ringMesh);
      ringMesh.geometry.dispose();
      ringMesh.material.dispose();
      ringMesh = null;
    }
    if (hubAssembly) {
      scene?.remove(hubAssembly.group);
      hubAssembly.dispose();
      hubAssembly = null;
    }
    if (edgesLine) {
      scene?.remove(edgesLine);
      edgesLine.geometry.dispose();
      edgesLine.material.dispose();
      edgesLine = null;
    }
    if (highlightLine) {
      scene?.remove(highlightLine);
      highlightLine.geometry.dispose();
      highlightLine.material.dispose();
      highlightLine = null;
    }
    if (starsInstanced) {
      scene?.remove(starsInstanced);
      starsInstanced.geometry.dispose();
      starsInstanced.material.dispose();
      starsInstanced = null;
    }
    if (reticleMesh) {
      scene?.remove(reticleMesh);
      if (reticleMesh.userData?.disposables) {
        reticleMesh.userData.disposables.forEach((d) => d.dispose());
      } else {
        reticleMesh.geometry?.dispose?.();
        reticleMesh.material?.dispose?.();
      }
      reticleMesh = null;
    }
  }

  function disposeWebGL() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    container.classList.remove('is-dragging');
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerleave', onCanvasPointerLeave);
      canvas.removeEventListener('click', onCanvasClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.remove();
      canvas = null;
    }
    if (labelCanvas) {
      labelCanvas.remove();
      labelCanvas = null;
      labelCtx = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
    disposeCurrentConstellation();
    texCache?.dispose();
    texCache = null;
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
  }

  function activateFallback(nextOpts = options) {
    if (destroyed || delegateFallback) return null;
    disposeWebGL();
    delegateFallback = createFallbackConstellationViewer(nextOpts);
    return delegateFallback.ready;
  }

  function measure() {
    if (!container) return;
    const rect = container.getBoundingClientRect();
    width = Math.max(Math.round(rect.width), 1);
    height = Math.max(Math.round(rect.height), 1);
    dpr = getCappedDpr();
    if (renderer && camera) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (bloomActive && rtScene && rtBlurA && rtBlurB) {
        const fw = Math.max(Math.round(width * dpr), 2);
        const fh = Math.max(Math.round(height * dpr), 2);
        const hw = Math.max(Math.round(fw * 0.5), 2);
        const hh = Math.max(Math.round(fh * 0.5), 2);
        rtScene.setSize(fw, fh);
        rtBlurA.setSize(hw, hh);
        rtBlurB.setSize(hw, hh);
      }
    }
    if (labelCanvas) {
      const tw = Math.round(width * dpr);
      const th = Math.round(height * dpr);
      if (labelCanvas.width !== tw || labelCanvas.height !== th) {
        labelCanvas.width = tw;
        labelCanvas.height = th;
      }
    }
  }

  function buildConstellationMeshes() {
    disposeCurrentConstellation();
    if (!model || !THREE || !scene) return;
    if (!dummyObj) dummyObj = new THREE.Object3D();
    if (!tempColor) tempColor = new THREE.Color();
    if (!texCache) texCache = createProceduralTextureCache(THREE);

    const ringPos = [];
    const radii = [model.radius * 0.55, model.radius * 0.96];
    const segs = 72;
    for (let r = 0; r < radii.length; r += 1) {
      for (let s = 0; s < segs; s += 1) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        ringPos.push(
          Math.cos(a0) * radii[r], 0, Math.sin(a0) * radii[r],
          Math.cos(a1) * radii[r], 0, Math.sin(a1) * radii[r],
        );
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(PALETTE.sepia),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    ringMesh = new THREE.LineSegments(rGeo, rMat);
    scene.add(ringMesh);

    const gId = model.project?.galaxy || 'systems';
    const texPack = model.project?.accentHex
      ? texCache.getPlanetPackByColor(model.project.accentHex, model.project.secondaryHex, 0)
      : texCache.getPlanetPack(gId, 0);
    const ringTex = texCache.getRingTexture(gId);
    hubAssembly = createUniverseCoreAssembly(THREE, gId, 1.55, true, 0, texPack, ringTex);
    scene.add(hubAssembly.group);

    if (model.isUnmapped || !model.stars.length) {
      return;
    }

    const ePos = [];
    const eCols = [];
    const colBranch = new THREE.Color(0x636f85);
    const colDep = new THREE.Color(0xdccfb8);
    for (let e = 0; e < model.edges.length; e += 1) {
      const [i, j, , edgeKind = 1] = model.edges[e];
      const a = model.stars[i];
      const b = model.stars[j];
      ePos.push(a.wx, a.wy, a.wz, b.wx, b.wy, b.wz);
      const c = edgeKind === 0 ? colBranch : colDep;
      eCols.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.Float32BufferAttribute(ePos, 3));
    eGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(eCols, 3));
    edgeAlphaAttr = new THREE.BufferAttribute(new Float32Array(model.edges.length * 2), 1);
    eGeo.setAttribute('aAlpha', edgeAlphaAttr);
    const eMat = new THREE.ShaderMaterial({
      vertexShader: EDGE_VERTEX_SHADER,
      fragmentShader: EDGE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    edgesLine = new THREE.LineSegments(eGeo, eMat);
    edgesLine.renderOrder = 2;
    scene.add(edgesLine);

    const maxHl = Math.max(model.stars.length * 2, 128);
    highlightPositions = new Float32Array(maxHl * 3);
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(highlightPositions, 3));
    hGeo.setDrawRange(0, 0);
    const hMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(PALETTE.accent),
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false,
    });
    highlightLine = new THREE.LineSegments(hGeo, hMat);
    highlightLine.renderOrder = 10;
    scene.add(highlightLine);

    const n = model.stars.length;
    const landmarks = new Set(model.landmarkIndices || []);
    const sGeo = new THREE.IcosahedronGeometry(1, 1);
    const sMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x161c28),
      emissiveIntensity: 0.25,
      roughness: 0.34,
      metalness: 0.22,
    });
    starsInstanced = new THREE.InstancedMesh(sGeo, sMat, n);
    starsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < n; i += 1) {
      const st = model.stars[i];
      const isRepo = st.kind === 'repo';
      const isDir = st.kind === 'dir';
      const isLandmark = landmarks.has(i);
      const rad = isRepo
        ? 0.0001
        : isDir
          ? 0.40 + st.weight * 0.22
          : (isLandmark ? 0.30 : 0.18) + st.weight * 0.18;
      dummyObj.position.set(st.wx, st.wy, st.wz);
      dummyObj.rotation.set(0, 0, 0);
      dummyObj.scale.setScalar(rad);
      dummyObj.updateMatrix();
      starsInstanced.setMatrixAt(i, dummyObj.matrix);
      starsInstanced.setColorAt(i, tempColor.set(isDir || isLandmark ? PALETTE.warmMetal : PALETTE.ink));
    }
    starsInstanced.instanceMatrix.needsUpdate = true;
    if (starsInstanced.instanceColor) starsInstanced.instanceColor.needsUpdate = true;
    scene.add(starsInstanced);

    reticleMesh = buildSurveyReticleMesh(THREE);
    scene.add(reticleMesh);
  }

  function renderLabels2D(basis, activeIdx) {
    if (!labelCtx || !model) return;
    labelCtx.save();
    labelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    labelCtx.clearRect(0, 0, width, height);

    if (model.isUnmapped || !model.stars.length) {
      const cx = width * 0.5;
      const cy = height * 0.5;
      labelCtx.fillStyle = PALETTE.ink2;
      labelCtx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
      labelCtx.textAlign = 'center';
      labelCtx.fillText('External / unmapped codebase', cx, cy + Math.min(width, height) * 0.22);
      labelCtx.restore();
      return;
    }

    const pts = model.stars.map((st) => projectPoint(st.wx, st.wy, st.wz, basis));
    drawConstellationLabels2D(labelCtx, model, pts, activeIdx, width, height);
    labelCtx.restore();
  }

  function renderFrame(snap = false, dt = 0) {
    if (destroyed || !renderer || !model) return true;
    if (width <= 1 || height <= 1) measure();

    if (dt > 0) {
      if (interactive && !isDragging && hoveredIdx < 0) targetYaw += dt * 0.14;
      if (hubAssembly) {
        hubAssembly.coreMesh.rotation.y += dt * 0.24;
        if (hubAssembly.diskMesh) hubAssembly.diskMesh.rotation.z += dt * 0.08;
      }
    }

    const t = snap ? 1 : 0.12;
    yaw = lerp(yaw, targetYaw, t);
    pitch = lerp(pitch, clamp(targetPitch, -1.08, 1.08), t);
    zoomScale = lerp(zoomScale, clamp(targetZoom, 0.65, 1.85), t);

    const aspect = width / height;
    const fov = 40;
    const halfFov = ((fov * 0.5) * Math.PI) / 180;
    const tanV = Math.tan(halfFov);
    const tanH = tanV * Math.max(aspect, 0.5);
    const fitDist = Math.max(model.radius / (tanV * 0.66), model.radius / (tanH * 0.66));
    const dist = fitDist / zoomScale;

    const cosP = Math.cos(pitch);
    const camPos = [
      Math.sin(yaw) * cosP * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * cosP * dist,
    ];
    camera.fov = fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.position.set(camPos[0], camPos[1], camPos[2]);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const basis = buildCameraBasis(camPos, [0, 0, 0], fov, width, height);
    const activeIdx = hoveredIdx >= 0 ? hoveredIdx : selectedIdx;

    if (focusLight) {
      if (activeIdx >= 0 && model.stars[activeIdx]) {
        const s = model.stars[activeIdx];
        focusLight.position.set(s.wx, s.wy + 1.5, s.wz + 1.5);
        focusLight.intensity = 2.6;
      } else {
        focusLight.position.set(0, 3, 3);
        focusLight.intensity = 1.4;
      }
    }

    if (!model.isUnmapped && model.stars.length && edgeAlphaAttr && starsInstanced) {
      const nbSet = new Set();
      let hlCount = 0;
      if (activeIdx >= 0) {
        const src = model.stars[activeIdx];
        const adj = model.adjacency[activeIdx] || [];
        for (let k = 0; k < adj.length; k += 1) {
          const nb = adj[k].neighbor;
          nbSet.add(nb);
          if (hlCount + 2 <= highlightPositions.length / 3) {
            const dst = model.stars[nb];
            const b = hlCount * 3;
            highlightPositions[b] = src.wx;
            highlightPositions[b + 1] = src.wy;
            highlightPositions[b + 2] = src.wz;
            highlightPositions[b + 3] = dst.wx;
            highlightPositions[b + 4] = dst.wy;
            highlightPositions[b + 5] = dst.wz;
            hlCount += 2;
          }
        }
      }
      highlightLine.geometry.attributes.position.needsUpdate = true;
      highlightLine.geometry.setDrawRange(0, hlCount);

      const eArr = edgeAlphaAttr.array;
      for (let e = 0; e < model.edges.length; e += 1) {
        const [i, j, strength, edgeKind = 1] = model.edges[e];
        const isDirect = activeIdx >= 0 && (i === activeIdx || j === activeIdx);
        const baseA = edgeKind === 0 ? 0.14 : 0.24;
        const a = isDirect
          ? 0.0
          : clamp((activeIdx >= 0 ? baseA * 0.65 : baseA) + strength * (activeIdx >= 0 ? 0.16 : 0.34), 0.08, 0.62);
        eArr[e * 2] = a;
        eArr[e * 2 + 1] = a;
      }
      edgeAlphaAttr.needsUpdate = true;

      const landmarks = new Set(model.landmarkIndices || []);
      const colAccent = new THREE.Color(PALETTE.accent);
      const colNeighbor = new THREE.Color(0xeb8463);
      const colWarm = new THREE.Color(PALETTE.warmMetal);
      const colIvory = new THREE.Color(PALETTE.ink);
      const colSteel = new THREE.Color(PALETTE.slateMetal);

      projectedCache = [];
      for (let i = 0; i < model.stars.length; i += 1) {
        const st = model.stars[i];
        const isRepo = st.kind === 'repo';
        const isDir = st.kind === 'dir';
        const isAct = i === activeIdx;
        const isNb = nbSet.has(i);
        const isLandmark = landmarks.has(i);
        const baseR = isRepo
          ? 0.0001
          : isDir
            ? 0.38 + st.weight * 0.20
            : (isLandmark ? 0.30 : 0.18) + st.weight * 0.18;
        const mult = isRepo ? 1.0 : isAct ? 1.32 : isNb ? 1.14 : activeIdx >= 0 ? 0.86 : 1.0;

        dummyObj.position.set(st.wx, st.wy, st.wz);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.setScalar(baseR * mult);
        dummyObj.updateMatrix();
        starsInstanced.setMatrixAt(i, dummyObj.matrix);

        if (isAct) starsInstanced.setColorAt(i, colAccent);
        else if (isNb) starsInstanced.setColorAt(i, colNeighbor);
        else if (isDir || isLandmark) starsInstanced.setColorAt(i, colWarm);
        else if (activeIdx >= 0) starsInstanced.setColorAt(i, colSteel);
        else starsInstanced.setColorAt(i, colIvory);

        const pr = projectPoint(st.wx, st.wy, st.wz, basis);
        if (pr) projectedCache.push({ idx: i, sx: pr.sx, sy: pr.sy, depth: pr.depth });
      }
      starsInstanced.instanceMatrix.needsUpdate = true;
      if (starsInstanced.instanceColor) starsInstanced.instanceColor.needsUpdate = true;

      if (activeIdx >= 0) {
        const st = model.stars[activeIdx];
        reticleMesh.visible = true;
        reticleMesh.position.set(st.wx, st.wy, st.wz);
        reticleMesh.quaternion.copy(camera.quaternion);
        reticleMesh.scale.setScalar(st.kind === 'repo' ? 2.15 : clamp(dist * 0.017, 0.4, 1.5));
      } else {
        reticleMesh.visible = false;
      }
    } else {
      projectedCache = [];
    }

    renderer.render(scene, camera);
    renderLabels2D(basis, activeIdx);
    revealMountedAtlas(container);
    return false;
  }

  function startAnimationLoop() {
    if (destroyed || !renderer || !model || rafId || !isVisible || (typeof document !== 'undefined' && document.hidden)) {
      return;
    }
    lastTickTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now) => {
      rafId = 0;
      if (destroyed || !isVisible || (typeof document !== 'undefined' && document.hidden)) return;
      const cur = typeof now === 'number' ? now : Date.now();
      const dt = Math.min(Math.max((cur - lastTickTime) * 0.001, 0), 0.05);
      lastTickTime = cur;
      renderFrame(false, dt);
      if (interactive || Math.abs(yaw - targetYaw) > 0.002 || Math.abs(pitch - targetPitch) > 0.002) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
  }

  function requestRender(snap = false) {
    if (destroyed || !renderer || !model) return;
    if (snap) renderFrame(true, 0);
    startAnimationLoop();
  }

  function pickAt(lx, ly, maxRadius = 22) {
    let best = null;
    let bestD2 = maxRadius * maxRadius;
    for (let i = 0; i < projectedCache.length; i += 1) {
      const c = projectedCache[i];
      const dx = c.sx - lx;
      const dy = c.sy - ly;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = c;
      }
    }
    return best;
  }

  function emitStarHover(idx, sx, sy, clientX, clientY) {
    if (typeof onHoverStar !== 'function') return;
    if (idx < 0 || !model || !model.stars[idx]) {
      onHoverStar(null);
      return;
    }
    onHoverStar({
      project: model.project,
      star: model.stars[idx],
      screenX: sx,
      screenY: sy,
      clientX,
      clientY,
    });
  }

  function onPointerDown(e) {
    if (!interactive || destroyed || !model || model.isUnmapped) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    draggedDist = 0;
    container.classList.add('is-dragging');
    if (canvas) canvas.style.cursor = 'grabbing';
  }

  function onWindowPointerMove(e) {
    if (!isDragging || destroyed) return;
    const dx = e.clientX - lastPtrX;
    const dy = e.clientY - lastPtrY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    draggedDist += Math.hypot(dx, dy);
    targetYaw -= dx * 0.008;
    targetPitch = clamp(targetPitch + dy * 0.006, -1.05, 1.05);
    requestRender(false);
  }

  function onWindowPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    container.classList.remove('is-dragging');
    if (canvas) canvas.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'grab';
  }

  function onCanvasPointerMove(e) {
    if (!interactive || isDragging || destroyed || !model || model.isUnmapped) return;
    const rect = container.getBoundingClientRect();
    const hit = pickAt(e.clientX - rect.left, e.clientY - rect.top, 22);
    const nextIdx = hit ? hit.idx : -1;
    if (nextIdx !== hoveredIdx) {
      hoveredIdx = nextIdx;
      if (canvas) canvas.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'grab';
      emitStarHover(hoveredIdx, hit ? hit.sx : 0, hit ? hit.sy : 0, e.clientX, e.clientY);
      requestRender(false);
    } else if (hit && hoveredIdx >= 0) {
      emitStarHover(hoveredIdx, hit.sx, hit.sy, e.clientX, e.clientY);
    }
  }

  function onCanvasPointerLeave() {
    if (hoveredIdx >= 0) {
      hoveredIdx = -1;
      emitStarHover(-1, 0, 0, 0, 0);
      requestRender(false);
    }
  }

  function onCanvasClick(e) {
    if (!interactive || draggedDist > 6 || destroyed || !model || model.isUnmapped) return;
    const rect = container.getBoundingClientRect();
    const hit = pickAt(e.clientX - rect.left, e.clientY - rect.top, 26);
    selectedIdx = hit ? hit.idx : -1;
    requestRender(false);
    if (hit && typeof onSelectStar === 'function') {
      onSelectStar({ project: model.project, star: model.stars[hit.idx] });
    }
  }

  function onContextLost(e) {
    e.preventDefault();
    activateFallback({
      container,
      project: model?.project || project,
      detailUrl: null,
      data: model || data,
      onHoverStar,
      onSelectStar,
      interactive,
    });
  }

  const onVisibilityChange = () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && isVisible) {
      startAnimationLoop();
    }
  };

  async function loadProject({ project: nextProj = null, detailUrl: nextUrl = null, data: nextData = null } = {}) {
    if (delegateFallback) {
      return delegateFallback.setProject({ project: nextProj, detailUrl: nextUrl, data: nextData });
    }
    let payload = nextData;
    const resolvedUrl = nextUrl || nextProj?.detailUrl || null;
    if (!payload && resolvedUrl) {
      try {
        const resp = await fetch(resolvedUrl);
        if (resp.ok) payload = await resp.json();
      } catch {
        payload = null;
      }
    }
    if (destroyed) return null;
    model = normalizeConstellationData(payload, nextProj);
    hoveredIdx = -1;
    selectedIdx = -1;
    targetYaw = 0.42;
    targetPitch = 0.24;
    targetZoom = 1.0;
    if (THREE && scene) {
      buildConstellationMeshes();
      measure();
      renderFrame(true, 0);
      startAnimationLoop();
    }
    return { mode: 'webgl', project: model.project, starCount: model.stars.length };
  }

  const ready = (async () => {
    try {
      const initialUrl = detailUrl || project?.detailUrl || null;
      const [threeMod, payload] = await Promise.all([
        loadThree(),
        !data && initialUrl
          ? fetch(initialUrl)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          : Promise.resolve(data),
      ]);
      if (destroyed) return null;
      THREE = threeMod;
      model = normalizeConstellationData(payload, project);

      prepareAtlasContainer(container, 'webgl');
      canvas = document.createElement('canvas');
      canvas.className = 'atlas-canvas-el';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'absolute';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'pan-y';
      if (interactive) canvas.style.cursor = 'grab';
      container.insertBefore(canvas, container.firstChild);

      labelCanvas = document.createElement('canvas');
      labelCanvas.className = 'atlas-canvas-el';
      labelCanvas.setAttribute('aria-hidden', 'true');
      labelCanvas.style.position = 'absolute';
      labelCanvas.style.inset = '0';
      labelCanvas.style.width = '100%';
      labelCanvas.style.height = '100%';
      labelCanvas.style.display = 'block';
      labelCanvas.style.pointerEvents = 'none';
      container.insertBefore(labelCanvas, canvas.nextSibling);
      labelCtx = labelCanvas.getContext ? labelCanvas.getContext('2d') : null;

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isPosterCaptureQuery(),
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(getCappedDpr());

      scene = new THREE.Scene();
      setupDarkCosmosLighting(THREE, scene, {
        fogDensity: 0.004,
        pointDistance: 52,
        pointIntensity: 2.4,
      });
      focusLight = scene.children.find((c) => c.isPointLight) || null;
      camera = new THREE.PerspectiveCamera(40, 1.5, 0.2, 420);

      measure();
      buildConstellationMeshes();

      if (interactive) {
        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('pointermove', onCanvasPointerMove, { passive: true });
        canvas.addEventListener('pointerleave', onCanvasPointerLeave, { passive: true });
        canvas.addEventListener('click', onCanvasClick);
        window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
        window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
        window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });
      }
      canvas.addEventListener('webglcontextlost', onContextLost, false);
      document.addEventListener('visibilitychange', onVisibilityChange);

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          measure();
          requestRender(true);
        });
        resizeObserver.observe(container);
      }
      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            isVisible = Boolean(entry && entry.isIntersecting);
            if (!isVisible && rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            } else if (isVisible) {
              startAnimationLoop();
            }
          },
          { threshold: 0 },
        );
        intersectionObserver.observe(container);
      }

      renderFrame(true, 0);
      startAnimationLoop();
      return { mode: 'webgl', project: model.project, starCount: model.stars.length };
    } catch (err) {
      if (destroyed) return null;
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[atlas-canvas] constellation viewer fallback:', err);
      }
      return activateFallback(options);
    }
  })();

  function selectStar(starId) {
    if (delegateFallback) return delegateFallback.selectStar(starId);
    if (!model || !model.stars.length) return null;
    if (starId == null) {
      selectedIdx = -1;
      requestRender(true);
      return null;
    }
    const idx = model.stars.findIndex((s) => String(s.id) === String(starId));
    selectedIdx = idx;
    requestRender(true);
    if (idx >= 0) {
      const c = projectedCache.find((p) => p.idx === idx);
      emitStarHover(idx, c ? c.sx : width * 0.5, c ? c.sy : height * 0.5, 0, 0);
      return model.stars[idx];
    }
    return null;
  }

  function cycleStar(dir = 1) {
    if (delegateFallback) return delegateFallback.cycleStar(dir);
    if (!model || !model.stars.length) return null;
    const step = dir < 0 ? -1 : 1;
    const len = model.stars.length;
    selectedIdx = ((selectedIdx + step) % len + len) % len;
    requestRender(true);
    const c = projectedCache.find((p) => p.idx === selectedIdx);
    emitStarHover(selectedIdx, c ? c.sx : width * 0.5, c ? c.sy : height * 0.5, 0, 0);
    return model.stars[selectedIdx];
  }

  function orbitBy(dYaw = 0, dPitch = 0) {
    if (delegateFallback) return delegateFallback.orbitBy(dYaw, dPitch);
    targetYaw += dYaw;
    targetPitch = clamp(targetPitch + dPitch, -1.05, 1.05);
    requestRender(false);
  }

  function zoom(factor = 1) {
    if (delegateFallback) return delegateFallback.zoom(factor);
    targetZoom = clamp(targetZoom * factor, 0.65, 1.85);
    requestRender(false);
  }

  function resetView() {
    if (delegateFallback) return delegateFallback.resetView();
    targetYaw = 0.42;
    targetPitch = 0.24;
    targetZoom = 1.0;
    selectedIdx = -1;
    hoveredIdx = -1;
    emitStarHover(-1, 0, 0, 0, 0);
    requestRender(false);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (delegateFallback) {
      delegateFallback.destroy();
      delegateFallback = null;
      return;
    }
    disposeWebGL();
    restoreAtlasPosters(container);
  }

  return {
    ready,
    setProject: loadProject,
    selectStar,
    cycleStar,
    orbitBy,
    zoom,
    resetView,
    resize: () => {
      if (delegateFallback) {
        delegateFallback.resize();
        return;
      }
      measure();
      requestRender(true);
    },
    destroy,
  };
}

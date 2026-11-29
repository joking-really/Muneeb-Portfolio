/**
 * The Systems Atlas - Dark-Cosmos 3D Solar Observatory (Three.js)
 *
 * Procedurally textured rotating 3D repository planets, volumetric Fresnel atmospheres,
 * banded planetary ring disks, revolving directory moons & source file stars,
 * GPU-animated telemetry pulse streams across real Graphify links, 1,600-star
 * deep-space backdrop, drag-to-orbit + zoomBy navigation, and fly-inside solar
 * exploration built on locally vendored Three.js (./vendor/three.module.min.js)
 * with seamless Dark-Cosmos Canvas2D/SVG fallback (./atlas-fallback.js).
 *
 * Exports:
 * - mountAtlasHeroAndSky({ container, dataUrl, data, viewportEl, initialFocusSlug, onSelectProject, onHoverStar, onSelectRecord, onFlightChange, onOrbitChange, onReady, initialPhase, initialDormant, forceFallback })
 * - mountConstellationViewer({ container, project, detailUrl, data, onHoverStar, onSelectStar, interactive, forceFallback })
 * - renderAtlasStaticSVG (re-exported from ./atlas-fallback.js)
 */

import {
  PALETTE,
  clamp,
  lerp,
  smoothstep,
  createSeededRng,
  prefersReducedMotion,
  hasFinePointer,
  getCappedDpr,
  normalizeAtlasData,
  normalizeConstellationData,
  measureHeroViewportBox,
  computeCameraPose,
  buildCameraBasis,
  projectPoint,
  computeVerifySignature,
  computeConstellationAlpha,
  computeRecordAlpha,
  computeProjectBloom,
  computeQuadArcPoint,
  stepAtlasOrbits,
  computePlanetRadius,
  prepareAtlasContainer,
  revealMountedAtlas,
  restoreAtlasPosters,
  createCartographicLabelOverlay,
  drawConstellationLabels2D,
  createFallbackAtlasSky,
  createFallbackConstellationViewer,
  renderAtlasStaticSVG,
} from './atlas-fallback.js';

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
/*  GLSL Shaders - Starfield, Per-Edge Colors, Fresnel Rim & Data Pulses      */
/* -------------------------------------------------------------------------- */

const DEEP_STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aShape;
  attribute float aAlpha;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uPixelRatio;
  uniform float uRefDist;
  uniform float uTime;

  varying float vShape;
  varying float vAlpha;
  varying float vPhase;
  varying vec3 vColor;

  void main() {
    vShape = aShape;
    vAlpha = aAlpha;
    vPhase = aPhase;
    vColor = aColor;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 18.0);
    float perspectiveScale = clamp(uRefDist / dist, 0.45, 1.55);
    float shimmer = 0.78 + 0.22 * sin(uTime * 1.15 + aPhase * 6.28318);
    vAlpha = aAlpha * shimmer;
    gl_PointSize = clamp(aSize * perspectiveScale * uPixelRatio, 1.6 * uPixelRatio, 14.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DEEP_STAR_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying float vShape;
  varying float vAlpha;
  varying float vPhase;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;

    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;

    float mask = 0.0;
    if (vShape > 0.5) {
      float ring = smoothstep(0.46, 0.60, d) * (1.0 - smoothstep(0.74, 0.90, d));
      float pinpoint = (1.0 - smoothstep(0.08, 0.26, d)) * 0.55;
      mask = max(ring * 0.74, pinpoint);
    } else {
      float core = 1.0 - smoothstep(0.08, 0.48, d);
      float halo = (1.0 - smoothstep(0.18, 0.95, d)) * 0.34;
      mask = max(core, halo);
    }

    float finalAlpha = mask * vAlpha;
    if (finalAlpha <= 0.01) discard;
    gl_FragColor = vec4(vColor, finalAlpha);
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
    float rim = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.35) * smoothstep(0.0, 0.45, 1.0 - ndotv);
    float alpha = rim * uOpacity * uIntensity;
    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(uGlowColor, clamp(alpha, 0.0, 0.92));
  }
`;

const PULSE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aCtrl;
  attribute vec3 aEnd;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aAlpha;
  attribute float aColorMix;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;

  varying float vAlpha;
  varying float vColorMix;

  void main() {
    float t = fract(uTime * aSpeed + aPhase);
    float omt = 1.0 - t;
    vec3 worldPos = (omt * omt) * aStart + (2.0 * omt * t) * aCtrl + (t * t) * aEnd;
    float arcEnvelope = sin(t * 3.14159265);
    vAlpha = aAlpha * (0.28 + 0.72 * arcEnvelope);
    vColorMix = aColorMix;

    vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
    float dist = max(-mvPosition.z, 10.0);
    float scale = clamp(uRefDist / dist, 0.72, 2.4);
    gl_PointSize = clamp(4.2 * scale * uPixelRatio, 2.6 * uPixelRatio, 15.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PULSE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying float vAlpha;
  varying float vColorMix;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float glow = exp(-d * d * 3.6);
    vec3 col = mix(uColorA, uColorB, vColorMix);
    float alpha = glow * vAlpha;
    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  }
`;

const STAR_HALO_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;

  uniform float uPixelRatio;
  uniform float uRefDist;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 8.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.4);
    gl_PointSize = clamp(aSize * scale * uPixelRatio, 2.0 * uPixelRatio, 46.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_HALO_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float corona = exp(-d * d * 3.8) * 0.72 + (1.0 - smoothstep(0.0, 0.35, d)) * 0.45;
    float alpha = corona * vAlpha;
    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(vColor, clamp(alpha, 0.0, 0.92));
  }
`;

/* -------------------------------------------------------------------------- */
/*  Procedural Equirectangular Planet Textures & Atmospheric Assemblies       */
/* -------------------------------------------------------------------------- */

function setupDarkCosmosLighting(
  THREE,
  scene,
  { fogDensity = 0.0024, pointDistance = 120, pointIntensity = 2.6 } = {},
) {
  scene.fog = new THREE.FogExp2(0x12161f, fogDensity);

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
    if (srgb && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    createdTextures.push(tex);
    return tex;
  }

  function getPlanetPack(galaxyId, seedIdx = 0) {
    const variant = galaxyId === 'record' ? 0 : (seedIdx % 3);
    const key = `${galaxyId}:${variant}`;
    if (packs.has(key)) return packs.get(key);

    const W = 512;
    const H = 256;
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

    const baseSeed =
      (galaxyId === 'axovion' ? 0xA401 : galaxyId === 'institutions' ? 0xB802 : galaxyId === 'record' ? 0xC904 : 0xD703) +
      variant * 997;
    const nLow = makePeriodicNoiseGrid(baseSeed, 16, 8);
    const nMid = makePeriodicNoiseGrid(baseSeed + 31, 32, 16);
    const nHigh = makePeriodicNoiseGrid(baseSeed + 79, 64, 32);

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
        const ridge = Math.abs(nMid(u * 1.5, v) - 0.5) * 2;

        let r = 30;
        let g = 36;
        let b = 48;
        let hVal = Math.round(fbm * 255);
        let er = 0;
        let eg = 0;
        let eb = 0;

        if (galaxyId === 'axovion') {
          // Dark obsidian-basalt tectonic crust with ember circuit fissures
          const crust = smoothstep(0.24, 0.78, fbm);
          r = Math.round(lerp(18, 52, crust));
          g = Math.round(lerp(22, 58, crust));
          b = Math.round(lerp(32, 74, crust));
          const vein = ridge < 0.075 && fbm > 0.36 ? 1 - ridge / 0.075 : 0;
          if (vein > 0) {
            r = Math.round(lerp(r, 240, vein));
            g = Math.round(lerp(g, 98, vein));
            b = Math.round(lerp(b, 58, vein));
            er = Math.round(238 * vein);
            eg = Math.round(92 * vein);
            eb = Math.round(52 * vein);
            hVal = Math.max(0, Math.round(hVal - vein * 110));
          }
          if (lat > 0.88) {
            const cap = smoothstep(0.88, 1.0, lat);
            r = Math.round(lerp(r, 95, cap * 0.5));
            g = Math.round(lerp(g, 102, cap * 0.5));
            b = Math.round(lerp(b, 120, cap * 0.5));
          }
        } else if (galaxyId === 'institutions') {
          // Carved alabaster/parchment continental strata on midnight slate-cobalt oceans
          const isLand = fbm > 0.50;
          const isPolar = lat > 0.84 - fbm * 0.08;
          if (isPolar) {
            r = 232;
            g = 228;
            b = 220;
            hVal = 195;
          } else if (isLand) {
            const elev = smoothstep(0.50, 0.82, fbm);
            r = Math.round(lerp(184, 244, elev));
            g = Math.round(lerp(178, 239, elev));
            b = Math.round(lerp(168, 228, elev));
            hVal = Math.round(lerp(145, 250, elev));
            if (fbm > 0.50 && fbm < 0.53) {
              er = 42;
              eg = 36;
              eb = 28;
            }
          } else {
            const depth = smoothstep(0.18, 0.50, fbm);
            r = Math.round(lerp(20, 44, depth));
            g = Math.round(lerp(32, 66, depth));
            b = Math.round(lerp(54, 98, depth));
            hVal = Math.round(lerp(40, 110, depth));
          }
          // Fine cartographic parallel survey arc
          if (y % 42 === 0 && (x % 6 < 4)) {
            r = Math.min(255, r + 28);
            g = Math.min(255, g + 26);
            b = Math.min(255, b + 24);
          }
        } else if (galaxyId === 'record') {
          // Radiant molten amber & gold chronograph photosphere
          const cell = smoothstep(0.22, 0.84, fbm);
          const meridian = x % 64 === 0 || y % 64 === 0 ? 1 : 0;
          r = Math.round(lerp(156, 250, cell));
          g = Math.round(lerp(96, 202, cell));
          b = Math.round(lerp(32, 112, cell));
          er = Math.round(lerp(120, 230, cell));
          eg = Math.round(lerp(72, 165, cell));
          eb = Math.round(lerp(20, 68, cell));
          if (meridian) {
            r = Math.max(70, r - 64);
            g = Math.max(40, g - 52);
            b = Math.max(20, b - 24);
          }
          hVal = Math.round(lerp(90, 240, cell));
        } else {
          // Brushed titanium gunmetal plates with bronze tectonic ridges
          const plateBand = Math.sin(v * Math.PI * 10 + variant) * 0.5 + 0.5;
          const metal = smoothstep(0.24, 0.78, fbm * 0.75 + plateBand * 0.25);
          r = Math.round(lerp(68, 146, metal));
          g = Math.round(lerp(76, 156, metal));
          b = Math.round(lerp(92, 178, metal));
          hVal = Math.round(lerp(75, 220, metal));
          const seam = ridge < 0.068;
          if (seam) {
            r = 217;
            g = 164;
            b = 91;
            er = 128;
            eg = 88;
            eb = 42;
            hVal = 240;
          }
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
        ? '232, 118, 86'
        : galaxyId === 'institutions'
          ? '235, 229, 218'
          : galaxyId === 'record'
            ? '217, 164, 91'
            : '165, 178, 200';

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
    getRingTexture,
    dispose() {
      for (let i = 0; i < createdTextures.length; i += 1) {
        createdTextures[i].dispose();
      }
      packs.clear();
      ringTextures.clear();
    },
  };
}

function createUniverseCoreAssembly(
  THREE,
  galaxyId,
  planetR = 1.8,
  hasRingDisk = true,
  seedIdx = 0,
  texPack = null,
  ringTex = null,
) {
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

  const glowColor = isRecord
    ? 0xf0be6f
    : isAxovion
      ? 0xe86b4a
      : isInstitutions
        ? 0xdce6f7
        : 0x8ea3c4;

  const emissiveTint = isRecord
    ? 0xffa640
    : isAxovion
      ? 0xff5a36
      : isInstitutions
        ? 0x7c8ea8
        : 0xd9a45b;

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texPack ? texPack.map : null,
    bumpMap: texPack ? texPack.bumpMap : null,
    bumpScale: 0.085 * planetR,
    emissiveMap: texPack ? texPack.emissiveMap : null,
    emissive: new THREE.Color(emissiveTint),
    emissiveIntensity: isRecord ? 0.92 : isAxovion ? 0.88 : isInstitutions ? 0.25 : 0.42,
    metalness: isAxovion ? 0.18 : isInstitutions ? 0.12 : isRecord ? 0.34 : 0.56,
    roughness: isAxovion ? 0.62 : isInstitutions ? 0.66 : isRecord ? 0.36 : 0.36,
    transparent: false,
    depthWrite: true,
    opacity: 1.0,
  });
  disposables.push(coreMat);

  const coreGeo = new THREE.SphereGeometry(planetR, 36, 26);
  disposables.push(coreGeo);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  axialGroup.add(coreMesh);

  // Volumetric atmospheric Fresnel rim halo
  const atmoGeo = new THREE.SphereGeometry(planetR * 1.18, 28, 20);
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERTEX_SHADER,
    fragmentShader: ATMO_FRAGMENT_SHADER,
    uniforms: {
      uGlowColor: { value: new THREE.Color(glowColor) },
      uOpacity: { value: 1.0 },
      uIntensity: { value: isRecord ? 0.88 : isAxovion ? 0.82 : 0.68 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  axialGroup.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // Banded planetary ring disk on major & flagship repositories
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

  // Slim metallic orbital gimbal tracks
  const ringSpecs = [];
  if (isAxovion) {
    ringSpecs.push({
      radius: planetR * 1.72,
      tube: 0.032,
      tiltX: 1.02 + Math.sin(phase) * 0.12,
      tiltZ: 0.34,
      color: 0x8b95a8,
      speed: 0.16,
    });
  } else if (isInstitutions) {
    ringSpecs.push(
      { radius: planetR * 1.76, tube: 0.032, tiltX: 1.06, tiltZ: 0.32, color: 0xc2bdb3, speed: 0.14 },
      { radius: planetR * 1.48, tube: 0.026, tiltX: 0.44, tiltZ: -0.72, color: 0xd9a45b, speed: -0.18 },
    );
  } else if (isRecord) {
    ringSpecs.push(
      { radius: planetR * 1.92, tube: 0.04, tiltX: 1.08, tiltZ: 0.22, color: 0xd9a45b, speed: 0.14 },
      { radius: planetR * 1.54, tube: 0.03, tiltX: 0.42, tiltZ: -0.66, color: 0xc2bdb3, speed: -0.16 },
    );
  } else {
    ringSpecs.push(
      { radius: planetR * 1.78, tube: 0.032, tiltX: 1.14, tiltZ: 0.22, color: 0x8b95a8, speed: 0.15 },
      { radius: planetR * 1.48, tube: 0.026, tiltX: 0.34, tiltZ: 0.88, color: 0xd9a45b, speed: -0.19 },
    );
  }

  for (let i = 0; i < ringSpecs.length; i += 1) {
    const sp = ringSpecs[i];
    const rGeo = new THREE.TorusGeometry(sp.radius, sp.tube, 8, 56);
    const rMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(sp.color),
      emissive: new THREE.Color(0x141923),
      emissiveIntensity: 0.3,
      metalness: 0.62,
      roughness: 0.28,
      transparent: true,
      opacity: 0.72,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.rotation.set(sp.tiltX, 0, sp.tiltZ);
    group.add(rMesh);
    rings.push({ mesh: rMesh, mat: rMat, speed: sp.speed, baseColor: sp.color });
    disposables.push(rGeo, rMat);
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
      for (let i = 0; i < disposables.length; i += 1) {
        disposables[i].dispose();
      }
    },
  };
}

function buildGraticuleMesh(THREE, model) {
  const center = model.rig.worldBounds.center;
  const R = model.rig.skyRadius;
  const positions = [];

  const ringRadii = [R * 0.48, R * 0.86, R * 1.18];
  const segments = 96;
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx += 1) {
    const rad = ringRadii[rIdx];
    for (let s = 0; s < segments; s += 1) {
      const a0 = (s / segments) * Math.PI * 2;
      const a1 = ((s + 1) / segments) * Math.PI * 2;
      positions.push(
        center[0] + Math.cos(a0) * rad, center[1] + Math.sin(a0) * rad, center[2],
        center[0] + Math.cos(a1) * rad, center[1] + Math.sin(a1) * rad, center[2],
      );
    }
  }

  const outerR = R * 1.18;
  for (let deg = 0; deg < 360; deg += 15) {
    const a = (deg * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const tickIn = outerR - (isCardinal ? R * 0.065 : R * 0.03);
    positions.push(
      center[0] + Math.cos(a) * tickIn, center[1] + Math.sin(a) * tickIn, center[2],
      center[0] + Math.cos(a) * outerR, center[1] + Math.sin(a) * outerR, center[2],
    );
  }

  const axisR = R * 1.24;
  positions.push(
    center[0] - axisR, center[1], center[2], center[0] + axisR, center[1], center[2],
    center[0], center[1] - axisR, center[2], center[0], center[1] + axisR, center[2],
  );

  const merR = R * 1.14;
  const merSeg = 80;
  for (let s = 0; s < merSeg; s += 1) {
    const a0 = (s / merSeg) * Math.PI * 2;
    const a1 = ((s + 1) / merSeg) * Math.PI * 2;
    positions.push(
      center[0] + Math.cos(a0) * merR, center[1], center[2] + Math.sin(a0) * merR,
      center[0] + Math.cos(a1) * merR, center[1], center[2] + Math.sin(a1) * merR,
    );
    positions.push(
      center[0], center[1] + Math.sin(a0) * merR, center[2] + Math.cos(a0) * merR,
      center[0], center[1] + Math.sin(a1) * merR, center[2] + Math.cos(a1) * merR,
    );
  }

  const tickLen = Math.max(R * 0.045, 2.2);
  const tickGap = Math.max(R * 0.02, 1.0);
  for (let i = 0; i < model.galaxies.length; i += 1) {
    const gb = model.rig.galaxyBounds[model.galaxies[i].id];
    if (!gb) continue;
    const [gx, gy, gz] = gb.center;
    const gRad = Math.max(gb.radius * 0.92, 18);
    const localRings = [gRad * 0.55, gRad * 1.02];
    const lSegs = 64;
    for (let r = 0; r < localRings.length; r += 1) {
      const rad = localRings[r];
      for (let s = 0; s < lSegs; s += 1) {
        const a0 = (s / lSegs) * Math.PI * 2;
        const a1 = ((s + 1) / lSegs) * Math.PI * 2;
        positions.push(
          gx + Math.cos(a0) * rad, gy + Math.sin(a0) * rad, gz,
          gx + Math.cos(a1) * rad, gy + Math.sin(a1) * rad, gz,
        );
      }
    }
    for (let deg = 0; deg < 360; deg += 30) {
      const a = (deg * Math.PI) / 180;
      const tIn = localRings[1] - (deg % 90 === 0 ? gRad * 0.09 : gRad * 0.045);
      positions.push(
        gx + Math.cos(a) * tIn, gy + Math.sin(a) * tIn, gz,
        gx + Math.cos(a) * localRings[1], gy + Math.sin(a) * localRings[1], gz,
      );
    }
    positions.push(
      gx - tickGap - tickLen, gy, gz, gx - tickGap, gy, gz,
      gx + tickGap, gy, gz, gx + tickGap + tickLen, gy, gz,
      gx, gy - tickGap - tickLen, gz, gx, gy - tickGap, gz,
      gx, gy + tickGap, gz, gx, gy + tickGap + tickLen, gz,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color(PALETTE.sepia),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  return new THREE.LineSegments(geo, mat);
}

function buildTransitArcsGroup(THREE, model) {
  const group = new THREE.Group();
  const entries = [];
  for (let i = 0; i < model.transitArcs.length; i += 1) {
    const arc = model.transitArcs[i];
    const positions = [];
    for (let s = 0; s < arc.points.length - 1; s += 2) {
      const a = arc.points[s];
      const b = arc.points[s + 1];
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(PALETTE.sepia),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const line = new THREE.LineSegments(geo, mat);
    group.add(line);
    entries.push({ line, mat, fromGalaxy: arc.fromGalaxy, toGalaxy: arc.toGalaxy });
  }
  return { group, entries };
}

function buildSurveyReticleMesh(THREE) {
  const group = new THREE.Group();
  group.visible = false;
  group.renderOrder = 12;

  // Outer dashed precision targeting dial + cardinal optical ticks
  const outerPos = [];
  const segs = 48;
  for (let i = 0; i < segs; i += 2) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    outerPos.push(Math.cos(a0) * 1.38, Math.sin(a0) * 1.38, 0, Math.cos(a1) * 1.38, Math.sin(a1) * 1.38, 0);
  }
  outerPos.push(
    -1.74, 0, 0, -1.28, 0, 0,
    1.28, 0, 0, 1.74, 0, 0,
    0, -1.74, 0, 0, -1.28, 0,
    0, 1.28, 0, 0, 1.74, 0,
  );
  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
  const outerMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(PALETTE.accent),
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    depthWrite: false,
  });
  const outerRing = new THREE.LineSegments(outerGeo, outerMat);
  outerRing.renderOrder = 12;
  group.add(outerRing);

  // Inner counter-rotating luminous amber orbital gauge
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
    color: new THREE.Color(PALETTE.warmMetal),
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

function createOriginCoreGroup(THREE, model) {
  const group = new THREE.Group();
  const c = model.rig.worldBounds.center;
  group.position.set(c[0], c[1], c[2]);
  const disposables = [];

  const starGeo = new THREE.SphereGeometry(0.68, 24, 18);
  const starMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfff5dc),
    transparent: true,
    opacity: 0.98,
  });
  const coreMesh = new THREE.Mesh(starGeo, starMat);
  group.add(coreMesh);
  disposables.push(starGeo, starMat);

  const coronaGeo = new THREE.SphereGeometry(2.6, 24, 18);
  const coronaMat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERTEX_SHADER,
    fragmentShader: ATMO_FRAGMENT_SHADER,
    uniforms: {
      uGlowColor: { value: new THREE.Color(0xf6d48f) },
      uOpacity: { value: 1.0 },
      uIntensity: { value: 1.45 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  group.add(coronaMesh);
  disposables.push(coronaGeo, coronaMat);

  const outerAuraGeo = new THREE.SphereGeometry(4.8, 24, 18);
  const outerAuraMat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERTEX_SHADER,
    fragmentShader: ATMO_FRAGMENT_SHADER,
    uniforms: {
      uGlowColor: { value: new THREE.Color(0xe88a55) },
      uOpacity: { value: 0.65 },
      uIntensity: { value: 0.95 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const outerAuraMesh = new THREE.Mesh(outerAuraGeo, outerAuraMat);
  group.add(outerAuraMesh);
  disposables.push(outerAuraGeo, outerAuraMat);

  const ringPts = [];
  for (let i = 0; i < 48; i += 1) {
    const a0 = (i / 48) * Math.PI * 2;
    const a1 = ((i + 1) / 48) * Math.PI * 2;
    ringPts.push(Math.cos(a0) * 3.8, Math.sin(a0) * 3.8, 0, Math.cos(a1) * 3.8, Math.sin(a1) * 3.8, 0);
  }
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
  const ringMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0xd9a45b),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const ringMesh = new THREE.LineSegments(ringGeo, ringMat);
  ringMesh.rotation.set(0.82, 0.25, 0);
  group.add(ringMesh);
  disposables.push(ringGeo, ringMat);

  const carrierEntries = [];
  const galaxyIds = ['axovion', 'institutions', 'systems', 'record'];
  for (let g = 0; g < galaxyIds.length; g += 1) {
    const gId = galaxyIds[g];
    const gb = model.rig.galaxyBounds[gId];
    if (!gb) continue;
    const ctrl = computeQuadArcPoint(c[0], c[1], c[2], gb.center[0], gb.center[1], gb.center[2], g + 1);
    const arcPos = [];
    const arcAlphas = [];
    const segs = 24;
    for (let s = 0; s < segs; s += 1) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const omt0 = 1 - t0;
      const omt1 = 1 - t1;
      arcPos.push(
        omt0 * omt0 * c[0] + 2 * omt0 * t0 * ctrl[0] + t0 * t0 * gb.center[0],
        omt0 * omt0 * c[1] + 2 * omt0 * t0 * ctrl[1] + t0 * t0 * gb.center[1],
        omt0 * omt0 * c[2] + 2 * omt0 * t0 * ctrl[2] + t0 * t0 * gb.center[2],
        omt1 * omt1 * c[0] + 2 * omt1 * t1 * ctrl[0] + t1 * t1 * gb.center[0],
        omt1 * omt1 * c[1] + 2 * omt1 * t1 * ctrl[1] + t1 * t1 * gb.center[1],
        omt1 * omt1 * c[2] + 2 * omt1 * t1 * ctrl[2] + t1 * t1 * gb.center[2],
      );
      arcAlphas.push(Math.sin(t0 * Math.PI) * 0.9, Math.sin(t1 * Math.PI) * 0.9);
    }
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(arcPos, 3));
    const colArr = new Float32Array((arcPos.length / 3) * 3);
    const colObj = new THREE.Color(gId === 'axovion' || gId === 'record' ? 0xd9a45b : 0x9db4d8);
    for (let k = 0; k < arcPos.length / 3; k += 1) {
      colArr[k * 3] = colObj.r;
      colArr[k * 3 + 1] = colObj.g;
      colArr[k * 3 + 2] = colObj.b;
    }
    arcGeo.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));
    const alphaAttr = new THREE.Float32BufferAttribute(arcAlphas, 1);
    arcGeo.setAttribute('aAlpha', alphaAttr);
    const arcMat = new THREE.ShaderMaterial({
      vertexShader: EDGE_VERTEX_SHADER,
      fragmentShader: EDGE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    const arcLine = new THREE.LineSegments(arcGeo, arcMat);
    arcLine.renderOrder = 1;
    disposables.push(arcGeo, arcMat);
    carrierEntries.push({ galaxyId: gId, line: arcLine, baseAlphas: arcAlphas, alphaAttr });
  }

  return { group, coreMesh, ringMesh, carrierEntries, disposables };
}

/* -------------------------------------------------------------------------- */
/*  Export 1: mountAtlasHeroAndSky                                            */
/* -------------------------------------------------------------------------- */

export function mountAtlasHeroAndSky(options = {}) {
  const {
    container,
    dataUrl = null,
    data = null,
    viewportEl = null,
    initialFocusSlug = 'axovion-crm',
    onSelectProject = null,
    onHoverStar = null,
    onSelectRecord = null,
    onFlightChange = null,
    onOrbitChange = null,
    onScrollFocusChange = null,
    onReady = null,
    initialPhase = 'hero',
    initialDormant = false,
    forceFallback = false,
  } = options;

  if (!container) {
    throw new Error('mountAtlasHeroAndSky requires a DOM container element.');
  }

  const reduced = prefersReducedMotion();
  if (forceFallback || reduced || !probeWebGLSupport()) {
    return createFallbackAtlasSky({ ...options, viewportEl, initialFocusSlug, initialDormant });
  }

  let destroyed = false;
  let delegateFallback = null;
  let activeViewportEl = viewportEl;
  let isDormant = Boolean(initialDormant);
  let wakeSameTick = false;

  if (isDormant) {
    container.classList.add('is-dormant');
  }

  const targetState = {
    phase: initialPhase || 'hero',
    progress: 0,
    scrollProgress: null,
    focusGalaxy: null,
    focusSlug: initialFocusSlug || null,
    flightSlug: null,
    pointerX: 0,
    pointerY: 0,
    userOrbitYaw: 0,
    userOrbitPitch: 0,
    userZoom: 1.0,
    elapsed: 0,
    isPointerHover: false,
  };

  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let model = null;
  let canvas = null;
  let labelOverlay = null;
  let texCache = null;
  let focusLight = null;
  let graticuleMesh = null;
  let originCoreBundle = null;
  let transitBundle = null;
  let universeAssemblies = [];
  let recordOrreryAssembly = null;
  let projectStarsMesh = null;
  let starHaloPoints = null;
  let recordCrystalsMesh = null;
  let deepStarsPoints = null;
  let baseEdgesLine = null;
  let highlightEdgesLine = null;
  let pulsePoints = null;
  let reticleMesh = null;

  let projectPickEntries = [];
  let recordPickEntries = [];
  let deepStarAlphaAttr = null;
  let edgePosAttr = null;
  let edgeAlphaAttr = null;
  let edgeMeta = [];
  let highlightPositions = null;
  let haloPosAttr = null;
  let haloSizeAttr = null;
  let haloAlphaAttr = null;
  let haloColorAttr = null;
  let pulseMeta = [];
  let pulseStartAttr = null;
  let pulseCtrlAttr = null;
  let pulseEndAttr = null;
  let pulseAlphaAttr = null;
  let lastWaveSlug = null;

  let dummyObj = null;
  let tempColor = null;

  let width = 1;
  let height = 1;
  let dpr = getCappedDpr();
  let isVisible = true;
  let rafId = 0;
  let lastTickTime = 0;
  let lastVerifySig = '';
  let cycleIdx = -1;
  let hoveredPick = null;
  let focusedPick = null;
  let selectedProject = null;
  let flightEntryPhase = null;
  let flightEntryGalaxy = null;
  let projectedPickCache = [];
  let cachedBasis = null;

  let isDragging = false;
  let downPtrX = 0;
  let downPtrY = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let draggedDist = 0;

  const currentCam = {
    initialized: false,
    pos: [0, 35, 160],
    target: [0, 0, 0],
    fov: 42,
    offsetX: 0,
    offsetY: 0,
    inkOpacity: 0.94,
    graticuleOpacity: 0.24,
    transitOpacity: 0.26,
    unchartedOpacity: 0.24,
  };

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

  const finePtr = hasFinePointer();
  let resizeObserver = null;
  let intersectionObserver = null;
  let disposeSceneResources = () => {};

  function activateFallback(reason) {
    if (destroyed || delegateFallback) return null;
    disposeWebGL();
    if (reason && typeof console !== 'undefined' && console.warn) {
      console.warn('[atlas-canvas] Falling back to Canvas2D renderer:', reason);
    }
    delegateFallback = createFallbackAtlasSky({
      container,
      dataUrl: model ? null : dataUrl,
      data: model || data,
      viewportEl: activeViewportEl,
      initialFocusSlug: targetState.focusSlug,
      onSelectProject,
      onHoverStar,
      onSelectRecord,
      onFlightChange,
      onOrbitChange,
      onScrollFocusChange,
      onReady,
      initialPhase: targetState.phase,
      initialDormant: isDormant,
    });
    delegateFallback.setAtlasTarget({
      phase: targetState.phase,
      progress: targetState.progress,
      scrollProgress: targetState.scrollProgress,
      focusGalaxy: targetState.focusGalaxy,
      focusSlug: targetState.focusSlug,
      viewportEl: activeViewportEl,
      instant: true,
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
      if (deepStarsPoints?.material?.uniforms?.uPixelRatio) {
        deepStarsPoints.material.uniforms.uPixelRatio.value = dpr;
      }
      if (pulsePoints?.material?.uniforms?.uPixelRatio) {
        pulsePoints.material.uniforms.uPixelRatio.value = dpr;
      }
      if (starHaloPoints?.material?.uniforms?.uPixelRatio) {
        starHaloPoints.material.uniforms.uPixelRatio.value = dpr;
      }
    }
  }

  function buildScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, width / height, 0.4, Math.max(model.rig.skyRadius * 18, 1400));
    dummyObj = new THREE.Object3D();
    tempColor = new THREE.Color();
    texCache = createProceduralTextureCache(THREE);

    // 1. Studio lighting + Dark Cosmos exponential fog scaled for wide cosmos
    const lights = setupDarkCosmosLighting(THREE, scene, {
      fogDensity: 0.0022,
      pointDistance: 110,
      pointIntensity: 2.6,
    });
    focusLight = lights.focusLight;

    // 2. Origin Star Pulsar Core + subtle curved galactic carrier arcs + dimmed sky frame
    graticuleMesh = buildGraticuleMesh(THREE, model);
    scene.add(graticuleMesh);

    originCoreBundle = createOriginCoreGroup(THREE, model);
    scene.add(originCoreBundle.group);
    for (let cIdx = 0; cIdx < originCoreBundle.carrierEntries.length; cIdx += 1) {
      scene.add(originCoreBundle.carrierEntries[cIdx].line);
    }

    transitBundle = buildTransitArcsGroup(THREE, model);
    scene.add(transitBundle.group);

    // 3. Textured rotating 3D planets + Fresnel atmospheres + banded rings at all 23 repo centers
    universeAssemblies = [];
    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      const proj = model.projects[pIdx];
      const planetR = proj.planetRadius || computePlanetRadius(proj);
      const hasDisk = proj.isFlagship || proj.stars.length >= 24;
      const texPack = texCache.getPlanetPack(proj.galaxy, pIdx);
      const ringTex = hasDisk ? texCache.getRingTexture(proj.galaxy) : null;
      const assembly = createUniverseCoreAssembly(THREE, proj.galaxy, planetR, hasDisk, pIdx, texPack, ringTex);
      assembly.group.position.set(proj.anchor[0], proj.anchor[1], proj.anchor[2]);
      scene.add(assembly.group);
      universeAssemblies.push(assembly);
    }

    const recordCenter = model.rig.galaxyBounds.record?.center;
    if (recordCenter) {
      const recPack = texCache.getPlanetPack('record', 0);
      const recRing = texCache.getRingTexture('record');
      recordOrreryAssembly = createUniverseCoreAssembly(THREE, 'record', 2.85, true, 99, recPack, recRing);
      recordOrreryAssembly.group.position.set(recordCenter[0], recordCenter[1], recordCenter[2]);
      scene.add(recordOrreryAssembly.group);
    }

    // 4. Silky 4-segment curved orbital light arcs (zero spiky wireframe polygon cages)
    const EDGE_SEGS = 4;
    const tmpCtrl = [0, 0, 0];
    edgeMeta = [];
    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      const proj = model.projects[pIdx];
      for (let eIdx = 0; eIdx < proj.edges.length; eIdx += 1) {
        const [i, j, strength, edgeKind = 1] = proj.edges[eIdx];
        const a = proj.stars[i];
        const b = proj.stars[j];
        edgeMeta.push({
          kind: 'project',
          projectIdx: pIdx,
          starA: a,
          starB: b,
          strength,
          edgeKind,
          seed: pIdx * 97 + eIdx,
        });
      }
    }
    for (let rIdx = 0; rIdx < model.recordEdges.length; rIdx += 1) {
      const [i, j, strength] = model.recordEdges[rIdx];
      const a = model.recordStars[i];
      const b = model.recordStars[j];
      edgeMeta.push({
        kind: 'record',
        projectIdx: -1,
        starA: a,
        starB: b,
        strength,
        edgeKind: 1,
        seed: 4000 + rIdx,
      });
    }

    const vertsPerEdge = EDGE_SEGS * 2;
    const totalEdgeVerts = Math.max(edgeMeta.length, 1) * vertsPerEdge;
    const edgePos = new Float32Array(totalEdgeVerts * 3);
    const edgeCols = new Float32Array(totalEdgeVerts * 3);
    const edgeAlphas = new Float32Array(totalEdgeVerts);
    const colBranch = new THREE.Color(0x7c8aa3);
    const colDep = new THREE.Color(0xf0dfb9);
    const colRecord = new THREE.Color(PALETTE.warmMetal);

    for (let eIdx = 0; eIdx < edgeMeta.length; eIdx += 1) {
      const m = edgeMeta[eIdx];
      const a = m.starA;
      const b = m.starB;
      computeQuadArcPoint(a.wx, a.wy, a.wz, b.wx, b.wy, b.wz, m.seed, tmpCtrl);
      const col = m.kind === 'record' ? colRecord : m.edgeKind === 0 ? colBranch : colDep;
      for (let s = 0; s < EDGE_SEGS; s += 1) {
        const t0 = s / EDGE_SEGS;
        const t1 = (s + 1) / EDGE_SEGS;
        const omt0 = 1 - t0;
        const omt1 = 1 - t1;
        const vBase = (eIdx * vertsPerEdge + s * 2) * 3;
        edgePos[vBase] = omt0 * omt0 * a.wx + 2 * omt0 * t0 * tmpCtrl[0] + t0 * t0 * b.wx;
        edgePos[vBase + 1] = omt0 * omt0 * a.wy + 2 * omt0 * t0 * tmpCtrl[1] + t0 * t0 * b.wy;
        edgePos[vBase + 2] = omt0 * omt0 * a.wz + 2 * omt0 * t0 * tmpCtrl[2] + t0 * t0 * b.wz;
        edgePos[vBase + 3] = omt1 * omt1 * a.wx + 2 * omt1 * t1 * tmpCtrl[0] + t1 * t1 * b.wx;
        edgePos[vBase + 4] = omt1 * omt1 * a.wy + 2 * omt1 * t1 * tmpCtrl[1] + t1 * t1 * b.wy;
        edgePos[vBase + 5] = omt1 * omt1 * a.wz + 2 * omt1 * t1 * tmpCtrl[2] + t1 * t1 * b.wz;
        edgeCols[vBase] = col.r;
        edgeCols[vBase + 1] = col.g;
        edgeCols[vBase + 2] = col.b;
        edgeCols[vBase + 3] = col.r;
        edgeCols[vBase + 4] = col.g;
        edgeCols[vBase + 5] = col.b;
      }
    }

    const edgeGeo = new THREE.BufferGeometry();
    edgePosAttr = new THREE.BufferAttribute(edgePos, 3);
    edgePosAttr.setUsage(THREE.DynamicDrawUsage);
    edgeGeo.setAttribute('position', edgePosAttr);
    edgeGeo.setAttribute('aColor', new THREE.BufferAttribute(edgeCols, 3));
    edgeAlphaAttr = new THREE.BufferAttribute(edgeAlphas, 1);
    edgeGeo.setAttribute('aAlpha', edgeAlphaAttr);
    const edgeMat = new THREE.ShaderMaterial({
      vertexShader: EDGE_VERTEX_SHADER,
      fragmentShader: EDGE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    baseEdgesLine = new THREE.LineSegments(edgeGeo, edgeMat);
    baseEdgesLine.renderOrder = 2;
    scene.add(baseEdgesLine);

    // 5. GPU-animated curved Bezier telemetry pulse particles riding across orbital arcs (~880 pulses)
    const depIndices = [];
    const branchIndices = [];
    for (let eIdx = 0; eIdx < edgeMeta.length; eIdx += 1) {
      if (edgeMeta[eIdx].edgeKind === 1) depIndices.push(eIdx);
      else branchIndices.push(eIdx);
    }
    const chosenEdges = [];
    const maxPulses = Math.min(880, edgeMeta.length);
    const rngPulse = createSeededRng(0xBADC0DE);
    const depStride = Math.max(1, Math.floor(depIndices.length / 620));
    for (let k = 0; k < depIndices.length && chosenEdges.length < maxPulses; k += depStride) {
      chosenEdges.push(depIndices[k]);
    }
    const brStride = Math.max(1, Math.floor(branchIndices.length / Math.max(1, maxPulses - chosenEdges.length)));
    for (let k = 0; k < branchIndices.length && chosenEdges.length < maxPulses; k += brStride) {
      chosenEdges.push(branchIndices[k]);
    }

    const pCount = Math.max(chosenEdges.length, 1);
    const pStart = new Float32Array(pCount * 3);
    const pCtrl = new Float32Array(pCount * 3);
    const pEnd = new Float32Array(pCount * 3);
    const pDummy = new Float32Array(pCount * 3);
    const pPhase = new Float32Array(pCount);
    const pSpeed = new Float32Array(pCount);
    const pAlpha = new Float32Array(pCount);
    const pColorMix = new Float32Array(pCount);
    pulseMeta = [];
    for (let i = 0; i < chosenEdges.length; i += 1) {
      const m = edgeMeta[chosenEdges[i]];
      pulseMeta.push(m);
      pStart[i * 3] = m.starA.wx;
      pStart[i * 3 + 1] = m.starA.wy;
      pStart[i * 3 + 2] = m.starA.wz;
      computeQuadArcPoint(m.starA.wx, m.starA.wy, m.starA.wz, m.starB.wx, m.starB.wy, m.starB.wz, m.seed, tmpCtrl);
      pCtrl[i * 3] = tmpCtrl[0];
      pCtrl[i * 3 + 1] = tmpCtrl[1];
      pCtrl[i * 3 + 2] = tmpCtrl[2];
      pEnd[i * 3] = m.starB.wx;
      pEnd[i * 3 + 1] = m.starB.wy;
      pEnd[i * 3 + 2] = m.starB.wz;
      pPhase[i] = rngPulse();
      pSpeed[i] = 0.22 + rngPulse() * 0.34;
      pAlpha[i] = 0.85;
      pColorMix[i] = m.edgeKind === 0 ? 0.15 : rngPulse() > 0.65 ? 0.92 : 0.32;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pDummy, 3));
    pulseStartAttr = new THREE.BufferAttribute(pStart, 3);
    pulseStartAttr.setUsage(THREE.DynamicDrawUsage);
    pulseCtrlAttr = new THREE.BufferAttribute(pCtrl, 3);
    pulseCtrlAttr.setUsage(THREE.DynamicDrawUsage);
    pulseEndAttr = new THREE.BufferAttribute(pEnd, 3);
    pulseEndAttr.setUsage(THREE.DynamicDrawUsage);
    pulseAlphaAttr = new THREE.BufferAttribute(pAlpha, 1);
    pGeo.setAttribute('aStart', pulseStartAttr);
    pGeo.setAttribute('aCtrl', pulseCtrlAttr);
    pGeo.setAttribute('aEnd', pulseEndAttr);
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
    pGeo.setAttribute('aSpeed', new THREE.BufferAttribute(pSpeed, 1));
    pGeo.setAttribute('aAlpha', pulseAlphaAttr);
    pGeo.setAttribute('aColorMix', new THREE.BufferAttribute(pColorMix, 1));

    const pMat = new THREE.ShaderMaterial({
      vertexShader: PULSE_VERTEX_SHADER,
      fragmentShader: PULSE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uRefDist: { value: Math.max(model.rig.skyRadius * 1.1, 80) },
        uColorA: { value: new THREE.Color(0xf6ecd8) },
        uColorB: { value: new THREE.Color(PALETTE.accent) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    pulsePoints = new THREE.Points(pGeo, pMat);
    pulsePoints.frustumCulled = false;
    pulsePoints.renderOrder = 6;
    scene.add(pulsePoints);

    // 6. Luminous Survey Vermilion curved hover/active dependency rays
    const maxHighlightVerts = 1536;
    highlightPositions = new Float32Array(maxHighlightVerts * 3);
    const hlGeo = new THREE.BufferGeometry();
    hlGeo.setAttribute('position', new THREE.BufferAttribute(highlightPositions, 3));
    hlGeo.setDrawRange(0, 0);
    const hlMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(PALETTE.accent),
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      depthWrite: false,
    });
    highlightEdgesLine = new THREE.LineSegments(hlGeo, hlMat);
    highlightEdgesLine.renderOrder = 10;
    scene.add(highlightEdgesLine);

    // 7. Lit InstancedMesh directory moons & source file stars + radial starlight corona halos
    projectPickEntries = [];
    recordPickEntries = [];
    for (let i = 0; i < model.pickableStars.length; i += 1) {
      const pk = model.pickableStars[i];
      if (pk.kind === 'record') recordPickEntries.push(pk);
      else projectPickEntries.push(pk);
    }

    const starCount = Math.max(projectPickEntries.length, 1);
    const haloPos = new Float32Array(starCount * 3);
    const haloSizes = new Float32Array(starCount);
    const haloAlphas = new Float32Array(starCount);
    const haloColors = new Float32Array(starCount * 3);
    const haloGeo = new THREE.BufferGeometry();
    haloPosAttr = new THREE.BufferAttribute(haloPos, 3);
    haloPosAttr.setUsage(THREE.DynamicDrawUsage);
    haloSizeAttr = new THREE.BufferAttribute(haloSizes, 1);
    haloSizeAttr.setUsage(THREE.DynamicDrawUsage);
    haloAlphaAttr = new THREE.BufferAttribute(haloAlphas, 1);
    haloAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    haloColorAttr = new THREE.BufferAttribute(haloColors, 3);
    haloColorAttr.setUsage(THREE.DynamicDrawUsage);
    haloGeo.setAttribute('position', haloPosAttr);
    haloGeo.setAttribute('aSize', haloSizeAttr);
    haloGeo.setAttribute('aAlpha', haloAlphaAttr);
    haloGeo.setAttribute('aColor', haloColorAttr);
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: STAR_HALO_VERTEX_SHADER,
      fragmentShader: STAR_HALO_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: dpr },
        uRefDist: { value: Math.max(model.rig.skyRadius * 0.9, 65) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    starHaloPoints = new THREE.Points(haloGeo, haloMat);
    starHaloPoints.frustumCulled = false;
    starHaloPoints.renderOrder = 5;
    scene.add(starHaloPoints);

    const sphereGeo = new THREE.IcosahedronGeometry(1, 1);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x28211b),
      emissiveIntensity: 0.48,
      roughness: 0.30,
      metalness: 0.24,
    });
    projectStarsMesh = new THREE.InstancedMesh(
      sphereGeo,
      sphereMat,
      starCount,
    );
    projectStarsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < projectPickEntries.length; i += 1) {
      const pk = projectPickEntries[i];
      const kind = pk.star?.kind;
      const baseR = kind === 'repo' ? 0.0001 : kind === 'dir' ? 0.36 + pk.weight * 0.26 : 0.14 + pk.weight * 0.14;
      dummyObj.position.set(pk.wx, pk.wy, pk.wz);
      dummyObj.rotation.set(0, 0, 0);
      dummyObj.scale.setScalar(baseR);
      dummyObj.updateMatrix();
      projectStarsMesh.setMatrixAt(i, dummyObj.matrix);
      projectStarsMesh.setColorAt(i, tempColor.set(kind === 'dir' ? PALETTE.warmMetal : PALETTE.ink));
    }
    projectStarsMesh.instanceMatrix.needsUpdate = true;
    if (projectStarsMesh.instanceColor) projectStarsMesh.instanceColor.needsUpdate = true;
    scene.add(projectStarsMesh);

    // Galaxy IV Record milestone crystals
    const crystalGeo = new THREE.OctahedronGeometry(1, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x2a1d0b),
      emissiveIntensity: 0.38,
      roughness: 0.26,
      metalness: 0.60,
      flatShading: true,
    });
    recordCrystalsMesh = new THREE.InstancedMesh(
      crystalGeo,
      crystalMat,
      Math.max(recordPickEntries.length, 1),
    );
    recordCrystalsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < recordPickEntries.length; i += 1) {
      const pk = recordPickEntries[i];
      const rad = 0.56 + pk.weight * 0.44;
      dummyObj.position.set(pk.wx, pk.wy, pk.wz);
      dummyObj.rotation.set(0, 0, 0);
      dummyObj.scale.set(rad * 0.85, rad * 1.4, rad * 0.85);
      dummyObj.updateMatrix();
      recordCrystalsMesh.setMatrixAt(i, dummyObj.matrix);
      recordCrystalsMesh.setColorAt(i, tempColor.set(PALETTE.warmMetal));
    }
    recordCrystalsMesh.instanceMatrix.needsUpdate = true;
    if (recordCrystalsMesh.instanceColor) recordCrystalsMesh.instanceColor.needsUpdate = true;
    scene.add(recordCrystalsMesh);

    // 8. Expanded Deep-Space Starfield (1,600 multi-depth background stars spanning [-480..+480])
    const dsCount = 1600;
    const rngDeep = createSeededRng(0x57A9F1D);
    const center = model.rig.worldBounds.center;
    const uPos = new Float32Array(dsCount * 3);
    const uSizes = new Float32Array(dsCount);
    const uShapes = new Float32Array(dsCount);
    const uAlphas = new Float32Array(dsCount);
    const uPhases = new Float32Array(dsCount);
    const uCols = new Float32Array(dsCount * 3);
    const colIvory = new THREE.Color(0xf3efe6);
    const colGold = new THREE.Color(0xf2d6a0);
    const colCool = new THREE.Color(0x9db4d8);

    for (let i = 0; i < dsCount; i += 1) {
      let sx;
      let sy;
      let sz;
      if (i < model.unchartedStars.length) {
        const u = model.unchartedStars[i];
        sx = u.wx;
        sy = u.wy;
        sz = u.wz;
        uSizes[i] = u.size * 1.75;
        uShapes[i] = u.isRing;
      } else {
        // Multi-depth spherical/volumetric starfield across [-480..+480], avoiding inner cluster core
        const r = 135 + Math.pow(rngDeep(), 0.72) * 345;
        const theta = rngDeep() * Math.PI * 2;
        const cosPhi = rngDeep() * 2 - 1;
        const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
        sx = center[0] + r * sinPhi * Math.cos(theta);
        sy = center[1] + r * sinPhi * Math.sin(theta);
        sz = center[2] + r * cosPhi * 0.92;
        uSizes[i] = 1.6 + rngDeep() * 3.4;
        uShapes[i] = rngDeep() > 0.88 ? 1.0 : 0.0;
      }
      uPos[i * 3] = sx;
      uPos[i * 3 + 1] = sy;
      uPos[i * 3 + 2] = sz;
      uAlphas[i] = 0.0;
      uPhases[i] = rngDeep();
      const tint = rngDeep();
      const col = tint > 0.72 ? colGold : tint < 0.34 ? colCool : colIvory;
      uCols[i * 3] = col.r;
      uCols[i * 3 + 1] = col.g;
      uCols[i * 3 + 2] = col.b;
    }

    const uGeo = new THREE.BufferGeometry();
    uGeo.setAttribute('position', new THREE.BufferAttribute(uPos, 3));
    uGeo.setAttribute('aSize', new THREE.BufferAttribute(uSizes, 1));
    uGeo.setAttribute('aShape', new THREE.BufferAttribute(uShapes, 1));
    deepStarAlphaAttr = new THREE.BufferAttribute(uAlphas, 1);
    uGeo.setAttribute('aAlpha', deepStarAlphaAttr);
    uGeo.setAttribute('aPhase', new THREE.BufferAttribute(uPhases, 1));
    uGeo.setAttribute('aColor', new THREE.BufferAttribute(uCols, 3));

    const uMat = new THREE.ShaderMaterial({
      vertexShader: DEEP_STAR_VERTEX_SHADER,
      fragmentShader: DEEP_STAR_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: dpr },
        uRefDist: { value: 145.0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });
    deepStarsPoints = new THREE.Points(uGeo, uMat);
    deepStarsPoints.renderOrder = 1;
    scene.add(deepStarsPoints);

    // 9. Animated double concentric radar target lock on hovered/wavefront node
    reticleMesh = buildSurveyReticleMesh(THREE);
    scene.add(reticleMesh);

    disposeSceneResources = () => {
      texCache?.dispose();
      texCache = null;
      graticuleMesh?.geometry?.dispose();
      graticuleMesh?.material?.dispose();
      originCoreBundle?.disposables?.forEach((d) => d.dispose());
      transitBundle?.entries.forEach((e) => {
        e.line.geometry.dispose();
        e.mat.dispose();
      });
      universeAssemblies.forEach((a) => a.dispose());
      recordOrreryAssembly?.dispose();
      baseEdgesLine?.geometry?.dispose();
      baseEdgesLine?.material?.dispose();
      pulsePoints?.geometry?.dispose();
      pulsePoints?.material?.dispose();
      starHaloPoints?.geometry?.dispose();
      starHaloPoints?.material?.dispose();
      highlightEdgesLine?.geometry?.dispose();
      highlightEdgesLine?.material?.dispose();
      projectStarsMesh?.geometry?.dispose();
      projectStarsMesh?.material?.dispose();
      recordCrystalsMesh?.geometry?.dispose();
      recordCrystalsMesh?.material?.dispose();
      deepStarsPoints?.geometry?.dispose();
      deepStarsPoints?.material?.dispose();
      reticleMesh?.userData?.disposables?.forEach((d) => d.dispose());
    };
  }

  function updateVisualAttributes(pose, dt = 0) {
    if (dt > 0) {
      targetState.elapsed += dt;
    }
    const waveProj = stepAtlasOrbits(model, targetState.elapsed, pose);
    if (waveProj && waveProj.slug !== lastWaveSlug && !hoveredPick && !pose.flightSlug) {
      lastWaveSlug = waveProj.slug;
      const waveHub = waveProj.stars[waveProj.hubIdx] || waveProj.stars[0] || null;
      if (typeof onScrollFocusChange === 'function') {
        onScrollFocusChange(waveProj, waveHub);
      }
    }

    const activePick = getActivePick();
    const activeProject = activePick?.kind === 'project' ? activePick.project : null;
    const projectAlphas = new Float32Array(model.projects.length);
    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      projectAlphas[pIdx] = computeConstellationAlpha(
        model.projects[pIdx],
        { ...pose, inkOpacity: currentCam.inkOpacity },
        activeProject,
        selectedProject,
      );
    }
    const recordAlpha = computeRecordAlpha(
      { ...pose, inkOpacity: currentCam.inkOpacity },
      activePick?.kind === 'record',
    );

    if (pulsePoints?.material?.uniforms?.uTime) {
      pulsePoints.material.uniforms.uTime.value = targetState.elapsed;
    }
    if (deepStarsPoints?.material?.uniforms?.uTime) {
      deepStarsPoints.material.uniforms.uTime.value = targetState.elapsed;
    }

    if (originCoreBundle) {
      if (dt > 0) {
        originCoreBundle.ringMesh.rotation.z += dt * 0.14;
      }
      const sp = Number.isFinite(pose.scrollProgress) ? pose.scrollProgress : 1;
      for (let cIdx = 0; cIdx < originCoreBundle.carrierEntries.length; cIdx += 1) {
        const ce = originCoreBundle.carrierEntries[cIdx];
        const gate = ce.galaxyId === 'axovion' ? 1.0 : ce.galaxyId === 'institutions' ? smoothstep(0.16, 0.34, sp) : ce.galaxyId === 'systems' ? smoothstep(0.40, 0.58, sp) : smoothstep(0.60, 0.76, sp);
        const carrierGain = (pose.activeGalaxy === ce.galaxyId ? 0.28 : 0.11) * gate;
        const arr = ce.alphaAttr.array;
        for (let k = 0; k < arr.length; k += 1) {
          arr[k] = ce.baseAlphas[k] * carrierGain;
        }
        ce.alphaAttr.needsUpdate = true;
      }
    }

    // Dynamic vermilion PointLight tracks hovered, active wavefront, or flown-in planet
    const focusProj =
      (pose.flightSlug && model.projectBySlug.get(pose.flightSlug)) ||
      activeProject ||
      waveProj ||
      selectedProject ||
      null;
    if (focusLight) {
      if (focusProj) {
        const fa = focusProj.liveAnchor || focusProj.anchor;
        focusLight.position.set(fa[0], fa[1] + 5.0, fa[2] + 5.0);
        focusLight.intensity = pose.flightSlug ? 3.2 : 2.5;
      } else {
        focusLight.intensity = 0;
      }
    }

    // Update rotating textured planets with progressive scroll genesis scale & gentle upward settle
    const colAccent = new THREE.Color(PALETTE.accent);
    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      const proj = model.projects[pIdx];
      const assembly = universeAssemblies[pIdx];
      if (!assembly) continue;
      const pBloom = proj._bloom || { planet: 1, dirs: 1, files: 1, total: 1 };
      const alpha = projectAlphas[pIdx];
      if (alpha < 0.03 || pBloom.planet < 0.03) {
        assembly.group.visible = false;
        continue;
      }
      assembly.group.visible = true;
      const la = proj.liveAnchor || proj.anchor;
      assembly.group.position.set(la[0], la[1], la[2]);
      assembly.group.scale.setScalar(clamp(pBloom.planet, 0.05, 1.0));

      const isActiveProj =
        (activeProject && activeProject.slug === proj.slug) ||
        (waveProj && waveProj.slug === proj.slug) ||
        (selectedProject && selectedProject.slug === proj.slug) ||
        (pose.flightSlug && pose.flightSlug === proj.slug);

      if (dt > 0) {
        const spinMult = isActiveProj ? 1.0 : 0.45;
        assembly.coreMesh.rotation.y += dt * 0.24 * spinMult;
        if (assembly.diskMesh) {
          assembly.diskMesh.rotation.z += dt * 0.08 * spinMult;
        }
        for (let r = 0; r < assembly.rings.length; r += 1) {
          assembly.rings[r].mesh.rotation.z += dt * assembly.rings[r].speed * spinMult;
        }
      }

      const opaqueSolid = alpha >= 0.90;
      assembly.coreMat.opacity = clamp(alpha, 0.08, 1.0);
      assembly.coreMat.transparent = !opaqueSolid;
      assembly.coreMat.depthWrite = opaqueSolid;
      assembly.coreMat.emissiveIntensity =
        proj.galaxy === 'axovion'
          ? (isActiveProj ? 1.08 : 0.85)
          : proj.galaxy === 'systems'
            ? (isActiveProj ? 0.58 : 0.42)
            : (isActiveProj ? 0.45 : 0.26);

      if (assembly.atmoMat?.uniforms?.uOpacity) {
        assembly.atmoMat.uniforms.uOpacity.value = clamp(alpha * (isActiveProj ? 1.12 : 0.80), 0.05, 1.0);
      }
      if (assembly.diskMat) {
        assembly.diskMat.opacity = clamp(alpha * (isActiveProj ? 0.88 : 0.64), 0.04, 0.88);
      }
      for (let r = 0; r < assembly.rings.length; r += 1) {
        const ring = assembly.rings[r];
        ring.mat.opacity = isActiveProj ? 0.86 : clamp(alpha * 0.56, 0.06, 0.72);
        if (isActiveProj && r === 0) {
          ring.mat.color.copy(colAccent);
        } else {
          ring.mat.color.setHex(ring.baseColor);
        }
      }
    }

    if (recordOrreryAssembly) {
      recordOrreryAssembly.group.visible = recordAlpha >= 0.03;
      if (recordOrreryAssembly.group.visible) {
        if (dt > 0) {
          recordOrreryAssembly.coreMesh.rotation.y += dt * 0.20;
          if (recordOrreryAssembly.diskMesh) {
            recordOrreryAssembly.diskMesh.rotation.z += dt * 0.07;
          }
          for (let r = 0; r < recordOrreryAssembly.rings.length; r += 1) {
            recordOrreryAssembly.rings[r].mesh.rotation.z += dt * recordOrreryAssembly.rings[r].speed;
          }
        }
        const recOpaque = recordAlpha >= 0.90;
        recordOrreryAssembly.coreMat.opacity = clamp(recordAlpha, 0.08, 1.0);
        recordOrreryAssembly.coreMat.transparent = !recOpaque;
        recordOrreryAssembly.coreMat.depthWrite = recOpaque;
        if (recordOrreryAssembly.atmoMat?.uniforms?.uOpacity) {
          recordOrreryAssembly.atmoMat.uniforms.uOpacity.value = clamp(recordAlpha * 0.92, 0.05, 1.0);
        }
        if (recordOrreryAssembly.diskMat) {
          recordOrreryAssembly.diskMat.opacity = clamp(recordAlpha * 0.78, 0.05, 0.85);
        }
        for (let r = 0; r < recordOrreryAssembly.rings.length; r += 1) {
          recordOrreryAssembly.rings[r].mat.opacity = clamp(recordAlpha * 0.72, 0.06, 0.82);
        }
      }
    }

    // Highlight direct curved vermilion rays ONLY on explicit pointer hover or Fly-Inside focus
    const hoverOrFlightPick = hoveredPick || (pose.flightSlug ? activePick : null);
    const neighborKeySet = new Set();
    let hlCount = 0;
    const HL_SEGS = 6;
    const tmpHlCtrl = [0, 0, 0];
    if (hoverOrFlightPick && hoverOrFlightPick.kind === 'project') {
      const proj = hoverOrFlightPick.project;
      const src = proj.stars[hoverOrFlightPick.starIdx];
      const adj = proj.adjacency[hoverOrFlightPick.starIdx] || [];
      for (let k = 0; k < adj.length; k += 1) {
        const nbIdx = adj[k].neighbor;
        neighborKeySet.add(`${proj.index}:${nbIdx}`);
        if (hlCount + HL_SEGS * 2 <= highlightPositions.length / 3) {
          const dst = proj.stars[nbIdx];
          computeQuadArcPoint(src.wx, src.wy, src.wz, dst.wx, dst.wy, dst.wz, k + 7, tmpHlCtrl);
          for (let s = 0; s < HL_SEGS; s += 1) {
            const t0 = s / HL_SEGS;
            const t1 = (s + 1) / HL_SEGS;
            const omt0 = 1 - t0;
            const omt1 = 1 - t1;
            const base = hlCount * 3;
            highlightPositions[base] = omt0 * omt0 * src.wx + 2 * omt0 * t0 * tmpHlCtrl[0] + t0 * t0 * dst.wx;
            highlightPositions[base + 1] = omt0 * omt0 * src.wy + 2 * omt0 * t0 * tmpHlCtrl[1] + t0 * t0 * dst.wy;
            highlightPositions[base + 2] = omt0 * omt0 * src.wz + 2 * omt0 * t0 * tmpHlCtrl[2] + t0 * t0 * dst.wz;
            highlightPositions[base + 3] = omt1 * omt1 * src.wx + 2 * omt1 * t1 * tmpHlCtrl[0] + t1 * t1 * dst.wx;
            highlightPositions[base + 4] = omt1 * omt1 * src.wy + 2 * omt1 * t1 * tmpHlCtrl[1] + t1 * t1 * dst.wy;
            highlightPositions[base + 5] = omt1 * omt1 * src.wz + 2 * omt1 * t1 * tmpHlCtrl[2] + t1 * t1 * dst.wz;
            hlCount += 2;
          }
        }
      }
    } else if (hoverOrFlightPick && hoverOrFlightPick.kind === 'record') {
      const src = model.recordStars[hoverOrFlightPick.starIdx];
      const adj = model.recordAdjacency[hoverOrFlightPick.starIdx] || [];
      for (let k = 0; k < adj.length; k += 1) {
        const nbIdx = adj[k].neighbor;
        neighborKeySet.add(`record:${nbIdx}`);
        if (hlCount + HL_SEGS * 2 <= highlightPositions.length / 3) {
          const dst = model.recordStars[nbIdx];
          computeQuadArcPoint(src.wx, src.wy, src.wz, dst.wx, dst.wy, dst.wz, k + 3, tmpHlCtrl);
          for (let s = 0; s < HL_SEGS; s += 1) {
            const t0 = s / HL_SEGS;
            const t1 = (s + 1) / HL_SEGS;
            const omt0 = 1 - t0;
            const omt1 = 1 - t1;
            const base = hlCount * 3;
            highlightPositions[base] = omt0 * omt0 * src.wx + 2 * omt0 * t0 * tmpHlCtrl[0] + t0 * t0 * dst.wx;
            highlightPositions[base + 1] = omt0 * omt0 * src.wy + 2 * omt0 * t0 * tmpHlCtrl[1] + t0 * t0 * dst.wy;
            highlightPositions[base + 2] = omt0 * omt0 * src.wz + 2 * omt0 * t0 * tmpHlCtrl[2] + t0 * t0 * dst.wz;
            highlightPositions[base + 3] = omt1 * omt1 * src.wx + 2 * omt1 * t1 * tmpHlCtrl[0] + t1 * t1 * dst.wx;
            highlightPositions[base + 4] = omt1 * omt1 * src.wy + 2 * omt1 * t1 * tmpHlCtrl[1] + t1 * t1 * dst.wy;
            highlightPositions[base + 5] = omt1 * omt1 * src.wz + 2 * omt1 * t1 * tmpHlCtrl[2] + t1 * t1 * dst.wz;
            hlCount += 2;
          }
        }
      }
    }
    highlightEdgesLine.geometry.attributes.position.needsUpdate = true;
    highlightEdgesLine.geometry.setDrawRange(0, hlCount);

    // Update silky curved orbital arc positions + soft center-fading vertex alphas
    const EDGE_SEGS = 4;
    const vertsPerEdge = EDGE_SEGS * 2;
    const ARC_FADE = [0.16, 0.76, 1.0, 0.76, 0.16];
    const tmpCurveCtrl = [0, 0, 0];
    const edgePosArr = edgePosAttr.array;
    const edgeArr = edgeAlphaAttr.array;
    let movedEdges = false;

    for (let eIdx = 0; eIdx < edgeMeta.length; eIdx += 1) {
      const meta = edgeMeta[eIdx];
      let a = 0;
      if (meta.kind === 'project') {
        const proj = model.projects[meta.projectIdx];
        const pBloom = proj._bloom || { planet: 1, dirs: 1, files: 1, total: 1 };
        const cAlpha = projectAlphas[meta.projectIdx];
        const edgeGate = meta.edgeKind === 0 ? pBloom.dirs : pBloom.files;
        if (cAlpha < 0.03 || edgeGate < 0.04) {
          a = 0;
        } else {
          const sa = meta.starA;
          const sb = meta.starB;
          computeQuadArcPoint(sa.wx, sa.wy, sa.wz, sb.wx, sb.wy, sb.wz, meta.seed, tmpCurveCtrl);
          for (let s = 0; s < EDGE_SEGS; s += 1) {
            const t0 = s / EDGE_SEGS;
            const t1 = (s + 1) / EDGE_SEGS;
            const omt0 = 1 - t0;
            const omt1 = 1 - t1;
            const vBase = (eIdx * vertsPerEdge + s * 2) * 3;
            edgePosArr[vBase] = omt0 * omt0 * sa.wx + 2 * omt0 * t0 * tmpCurveCtrl[0] + t0 * t0 * sb.wx;
            edgePosArr[vBase + 1] = omt0 * omt0 * sa.wy + 2 * omt0 * t0 * tmpCurveCtrl[1] + t0 * t0 * sb.wy;
            edgePosArr[vBase + 2] = omt0 * omt0 * sa.wz + 2 * omt0 * t0 * tmpCurveCtrl[2] + t0 * t0 * sb.wz;
            edgePosArr[vBase + 3] = omt1 * omt1 * sa.wx + 2 * omt1 * t1 * tmpCurveCtrl[0] + t1 * t1 * sb.wx;
            edgePosArr[vBase + 4] = omt1 * omt1 * sa.wy + 2 * omt1 * t1 * tmpCurveCtrl[1] + t1 * t1 * sb.wy;
            edgePosArr[vBase + 5] = omt1 * omt1 * sa.wz + 2 * omt1 * t1 * tmpCurveCtrl[2] + t1 * t1 * sb.wz;
          }
          movedEdges = true;

          const isActive =
            (activeProject && activeProject.slug === proj.slug) ||
            (waveProj && waveProj.slug === proj.slug) ||
            (pose.flightSlug && pose.flightSlug === proj.slug);
          const isDep = meta.edgeKind !== 0;
          const base = isActive
            ? (isDep ? 0.30 : 0.14)
            : (pose.phase === 'peak' ? (isDep ? 0.15 : 0.05) : (isDep ? 0.18 : 0.07)) * cAlpha;
          a = clamp(base * (0.58 + meta.strength * 0.64) * edgeGate, 0.015, 0.42);
        }
      } else {
        a = recordAlpha < 0.03 ? 0 : clamp(recordAlpha * 0.30, 0.02, 0.38);
      }

      const aBase = eIdx * vertsPerEdge;
      for (let s = 0; s < EDGE_SEGS; s += 1) {
        edgeArr[aBase + s * 2] = a * ARC_FADE[s];
        edgeArr[aBase + s * 2 + 1] = a * ARC_FADE[s + 1];
      }
    }
    if (movedEdges) edgePosAttr.needsUpdate = true;
    edgeAlphaAttr.needsUpdate = true;

    // Update curved GPU telemetry pulse endpoints + Bezier midpoint controls
    const pStartArr = pulseStartAttr.array;
    const pCtrlArr = pulseCtrlAttr.array;
    const pEndArr = pulseEndAttr.array;
    const pAlphaArr = pulseAlphaAttr.array;
    for (let i = 0; i < pulseMeta.length; i += 1) {
      const m = pulseMeta[i];
      const proj = m.kind === 'project' ? model.projects[m.projectIdx] : null;
      const pBloom = proj?._bloom || { dirs: 1, files: 1 };
      const gate = m.edgeKind === 0 ? pBloom.dirs : pBloom.files;
      const pa = m.kind === 'project' ? projectAlphas[m.projectIdx] * gate : recordAlpha;
      if (pa < 0.05) {
        pAlphaArr[i] = 0;
        continue;
      }
      if (m.kind === 'project') {
        const b = i * 3;
        pStartArr[b] = m.starA.wx;
        pStartArr[b + 1] = m.starA.wy;
        pStartArr[b + 2] = m.starA.wz;
        pEndArr[b] = m.starB.wx;
        pEndArr[b + 1] = m.starB.wy;
        pEndArr[b + 2] = m.starB.wz;
        computeQuadArcPoint(m.starA.wx, m.starA.wy, m.starA.wz, m.starB.wx, m.starB.wy, m.starB.wz, m.seed, tmpCurveCtrl);
        pCtrlArr[b] = tmpCurveCtrl[0];
        pCtrlArr[b + 1] = tmpCurveCtrl[1];
        pCtrlArr[b + 2] = tmpCurveCtrl[2];
      }
      pAlphaArr[i] = clamp(pa * (m.edgeKind === 0 ? 0.56 : 0.98), 0.04, 0.96);
    }
    pulseStartAttr.needsUpdate = true;
    pulseCtrlAttr.needsUpdate = true;
    pulseEndAttr.needsUpdate = true;
    pulseAlphaAttr.needsUpdate = true;

    // Update 1,916 instanced moons (dir) & leaf stars (file) + radiant Additive aura halos
    const colNeighbor = new THREE.Color(0xeb8463);
    const colWarm = new THREE.Color(PALETTE.warmMetal);
    const colIvory = new THREE.Color(PALETTE.ink);
    const colSteel = new THREE.Color(PALETTE.slateMetal);
    const hPos = haloPosAttr.array;
    const hSize = haloSizeAttr.array;
    const hAlpha = haloAlphaAttr.array;
    const hCol = haloColorAttr.array;

    for (let i = 0; i < projectPickEntries.length; i += 1) {
      const pk = projectPickEntries[i];
      const st = pk.star;
      const proj = pk.project;
      const pBloom = proj._bloom || { dirs: 1, files: 1 };
      const starGate = st.kind === 'dir' ? pBloom.dirs : st.kind === 'file' ? pBloom.files : 1;
      const baseA = projectAlphas[pk.projectIdx];
      const isActiveStar = activePick && activePick.pickId === pk.pickId;
      const isNeighbor = neighborKeySet.has(`${pk.projectIdx}:${pk.starIdx}`);

      if (st.kind === 'repo' || starGate < 0.04 || (baseA < 0.03 && !isActiveStar && !isNeighbor)) {
        dummyObj.position.set(st.wx, st.wy, st.wz);
        dummyObj.scale.setScalar(0.0001);
        dummyObj.updateMatrix();
        projectStarsMesh.setMatrixAt(i, dummyObj.matrix);
        hAlpha[i] = 0;
        continue;
      }

      const isDir = st.kind === 'dir';
      const boost = isActiveStar ? 1.48 : isNeighbor ? 1.22 : 1.0;
      const baseR = isDir ? 0.38 + pk.weight * 0.28 : 0.14 + pk.weight * 0.15;
      const visScale = clamp(0.68 + baseA * 0.38, 0.56, 1.06) * clamp(starGate, 0.2, 1.0);
      dummyObj.position.set(st.wx, st.wy, st.wz);
      dummyObj.rotation.set(0, 0, 0);
      dummyObj.scale.setScalar(baseR * boost * visScale);
      dummyObj.updateMatrix();
      projectStarsMesh.setMatrixAt(i, dummyObj.matrix);

      const orbColor = isActiveStar
        ? colAccent
        : isNeighbor
          ? colNeighbor
          : isDir
            ? colWarm
            : baseA >= 0.45
              ? colIvory
              : colSteel;
      projectStarsMesh.setColorAt(i, orbColor);

      hPos[i * 3] = st.wx;
      hPos[i * 3 + 1] = st.wy;
      hPos[i * 3 + 2] = st.wz;
      hSize[i] = (isDir ? 22.0 + pk.weight * 14.0 : 10.5 + pk.weight * 8.0) * boost * starGate;
      hAlpha[i] = clamp(baseA * starGate * (isActiveStar ? 0.98 : isDir ? 0.78 : 0.56), 0.04, 0.96);
      hCol[i * 3] = orbColor.r;
      hCol[i * 3 + 1] = orbColor.g;
      hCol[i * 3 + 2] = orbColor.b;
    }
    projectStarsMesh.instanceMatrix.needsUpdate = true;
    if (projectStarsMesh.instanceColor) projectStarsMesh.instanceColor.needsUpdate = true;
    haloPosAttr.needsUpdate = true;
    haloSizeAttr.needsUpdate = true;
    haloAlphaAttr.needsUpdate = true;
    haloColorAttr.needsUpdate = true;

    // Update Galaxy IV Record crystal instances
    for (let i = 0; i < recordPickEntries.length; i += 1) {
      const pk = recordPickEntries[i];
      const isActiveRec = activePick && activePick.pickId === pk.pickId;
      if (recordAlpha < 0.03 && !isActiveRec) {
        dummyObj.position.set(pk.wx, pk.wy, pk.wz);
        dummyObj.scale.setScalar(0.0001);
        dummyObj.updateMatrix();
        recordCrystalsMesh.setMatrixAt(i, dummyObj.matrix);
        continue;
      }
      const rad = (0.56 + pk.weight * 0.44) * (isActiveRec ? 1.42 : 1.0);
      dummyObj.position.set(pk.wx, pk.wy, pk.wz);
      dummyObj.rotation.set(0, dt > 0 ? targetState.elapsed * 0.28 : 0, 0);
      dummyObj.scale.set(rad * 0.85, rad * 1.4, rad * 0.85);
      dummyObj.updateMatrix();
      recordCrystalsMesh.setMatrixAt(i, dummyObj.matrix);
      recordCrystalsMesh.setColorAt(i, isActiveRec ? colAccent : colWarm);
    }
    recordCrystalsMesh.instanceMatrix.needsUpdate = true;
    if (recordCrystalsMesh.instanceColor) recordCrystalsMesh.instanceColor.needsUpdate = true;

    // Update 1,600 deep-space starfield alphas
    const uArr = deepStarAlphaAttr.array;
    const baseFieldAlpha = Math.max(currentCam.unchartedOpacity, 0.52);
    for (let i = 0; i < uArr.length; i += 1) {
      uArr[i] = i < model.unchartedStars.length ? Math.max(currentCam.unchartedOpacity, 0.44) : baseFieldAlpha * 0.88;
    }
    deepStarAlphaAttr.needsUpdate = true;

    // Whisper-soft background celestial guide rings & transit arcs (avoid loud static wire clutter)
    graticuleMesh.material.opacity = currentCam.graticuleOpacity * 0.28;
    const slateCol = new THREE.Color(PALETTE.sepia);
    for (let i = 0; i < transitBundle.entries.length; i += 1) {
      const entry = transitBundle.entries[i];
      const isActive =
        pose.activeGalaxy &&
        (entry.fromGalaxy === pose.activeGalaxy || entry.toGalaxy === pose.activeGalaxy);
      entry.mat.color.copy(isActive ? colAccent : slateCol);
      entry.mat.opacity = isActive
        ? Math.min(currentCam.transitOpacity * 0.78, 0.32)
        : currentCam.transitOpacity * 0.26;
    }

    // Animated Double Concentric Radar Target Lock tracking hovered node OR active scroll wavefront Planet
    const reticleStar = hoverOrFlightPick || (waveProj ? findProjectHubPick(waveProj) : null) || (selectedProject ? findProjectHubPick(selectedProject) : null);
    if (reticleStar) {
      const rPos = reticleStar.star || reticleStar;
      reticleMesh.visible = true;
      reticleMesh.position.set(rPos.wx, rPos.wy, rPos.wz);
      reticleMesh.quaternion.copy(camera.quaternion);
      const dist = camera.position.distanceTo(reticleMesh.position);
      let reticleScale = clamp(dist * 0.018, 0.55, 3.6);
      if (rPos.kind === 'repo' && reticleStar.project) {
        const pr = reticleStar.project.planetRadius || 1.8;
        const pScale = reticleStar.project._bloom?.planet ?? 1;
        reticleScale = Math.max(reticleScale, pr * 1.56 * Math.max(pScale, 0.35));
      } else if (rPos.kind === 'dir') {
        reticleScale = Math.max(reticleScale, 1.05);
      }
      const pulseBreathe = dt > 0 ? 1 + Math.sin(targetState.elapsed * 3.0) * 0.045 : 1;
      reticleMesh.scale.setScalar(reticleScale * pulseBreathe);
      if (dt > 0 && reticleMesh.userData) {
        reticleMesh.userData.outerRing.rotation.z += dt * 0.55;
        reticleMesh.userData.innerRing.rotation.z -= dt * 0.72;
      }
    } else {
      reticleMesh.visible = false;
    }
  }

  function rebuildPickCache(pose) {
    const activePick = getActivePick();
    const activeProject = activePick?.kind === 'project' ? activePick.project : null;
    projectedPickCache = [];
    for (let i = 0; i < model.pickableStars.length; i += 1) {
      const pk = model.pickableStars[i];
      const alpha =
        pk.kind === 'project'
          ? computeConstellationAlpha(pk.project, { ...pose, inkOpacity: currentCam.inkOpacity }, activeProject, selectedProject)
          : computeRecordAlpha({ ...pose, inkOpacity: currentCam.inkOpacity }, activePick?.kind === 'record');
      if (alpha < 0.14) continue;
      const st = pk.star || pk;
      const pr = projectPoint(st.wx, st.wy, st.wz, cachedBasis);
      if (!pr || pr.sx < -32 || pr.sx > width + 32 || pr.sy < -32 || pr.sy > height + 32) continue;
      projectedPickCache.push({ pick: pk, sx: pr.sx, sy: pr.sy, depth: pr.depth });
    }
  }

  function renderFrame(snap = false, dt = 0) {
    if (destroyed || !renderer || !model) return true;
    if (width <= 1 || height <= 1) measure();

    const pPhase = targetState.phase;
    const heroBox =
      activeViewportEl &&
      (pPhase === 'hero' ||
        pPhase === 'axovion' ||
        pPhase === 'institutions' ||
        pPhase === 'systems' ||
        pPhase === 'record' ||
        pPhase === 'peak')
        ? measureHeroViewportBox(container, activeViewportEl)
        : null;
    const pose = computeCameraPose(model, { ...targetState, isPointerHover: Boolean(hoveredPick) }, { width, height, heroBox });
    const immediate = snap || !currentCam.initialized;
    const t = immediate ? 1 : 0.085;

    for (let i = 0; i < 3; i += 1) {
      currentCam.pos[i] = lerp(currentCam.pos[i], pose.pos[i], t);
      currentCam.target[i] = lerp(currentCam.target[i], pose.target[i], t);
    }
    currentCam.fov = lerp(currentCam.fov, pose.fov, t);
    currentCam.offsetX = lerp(currentCam.offsetX, pose.viewOffsetX || 0, t);
    currentCam.offsetY = lerp(currentCam.offsetY, pose.viewOffsetY || 0, t);
    currentCam.inkOpacity = lerp(currentCam.inkOpacity, pose.inkOpacity, t);
    currentCam.graticuleOpacity = lerp(currentCam.graticuleOpacity, pose.graticuleOpacity, t);
    currentCam.transitOpacity = lerp(currentCam.transitOpacity, pose.transitOpacity, t);
    currentCam.unchartedOpacity = lerp(currentCam.unchartedOpacity, pose.unchartedOpacity, t);
    currentCam.initialized = true;

    camera.fov = currentCam.fov;
    camera.aspect = width / height;
    if (Math.abs(currentCam.offsetX) > 0.25 || Math.abs(currentCam.offsetY) > 0.25) {
      camera.setViewOffset(width, height, currentCam.offsetX, currentCam.offsetY, width, height);
    } else if (camera.view && camera.view.enabled) {
      camera.clearViewOffset();
    } else {
      camera.updateProjectionMatrix();
    }

    camera.position.set(currentCam.pos[0], currentCam.pos[1], currentCam.pos[2]);
    camera.lookAt(currentCam.target[0], currentCam.target[1], currentCam.target[2]);
    camera.updateMatrixWorld();

    if (scene && scene.fog) {
      const camDist = Math.hypot(
        currentCam.pos[0] - currentCam.target[0],
        currentCam.pos[1] - currentCam.target[1],
        currentCam.pos[2] - currentCam.target[2],
      );
      scene.fog.density = clamp(0.0024 * (185 / Math.max(camDist, 185)), 0.0011, 0.0024);
    }

    cachedBasis = buildCameraBasis(
      currentCam.pos,
      currentCam.target,
      currentCam.fov,
      width,
      height,
      currentCam.offsetX,
      currentCam.offsetY,
    );
    updateVisualAttributes(pose, dt);
    rebuildPickCache(pose);

    renderer.render(scene, camera);
    labelOverlay?.update({
      model,
      pose,
      basis: cachedBasis,
      activePick: hoveredPick || (pose.flightSlug ? getActivePick() : null),
      selectedProject,
      width,
      height,
    });
    revealMountedAtlas(container);

    const activePick = getActivePick();
    const activeProject = activePick?.kind === 'project' ? activePick.project : null;
    const baseSig = computeVerifySignature(pose.phase, currentCam.pos, model.projects, cachedBasis, (p) =>
      computeConstellationAlpha(p, { ...pose, inkOpacity: currentCam.inkOpacity }, activeProject, selectedProject),
    model.recordStars);
    const sig = pose.flightSlug ? `${baseSig}:fly=${pose.flightSlug}` : baseSig;
    if (sig !== lastVerifySig) {
      lastVerifySig = sig;
      container.setAttribute('data-sc-verify-state', sig);
    }

    return false;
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
      renderFrame(false, dt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  }

  function requestRender(snap = false) {
    if (destroyed || isDormant || !renderer || !model) return;
    if (snap) {
      renderFrame(true, 0);
    }
    startAnimationLoop();
  }

  function pickAtLocal(localX, localY, maxRadius = 24) {
    let best = null;
    let bestDistSq = Infinity;
    const fSlug = targetState.flightSlug;

    // When flown inside a project solar system, prioritize its own repo, dir moons, and file stars
    if (fSlug) {
      for (let i = 0; i < projectedPickCache.length; i += 1) {
        const item = projectedPickCache[i];
        if (item.pick.kind !== 'project' || item.pick.project?.slug !== fSlug) continue;
        const dx = item.sx - localX;
        const dy = item.sy - localY;
        const d2 = dx * dx + dy * dy;
        const isRepo = item.pick.star?.kind === 'repo';
        const hitR = isRepo ? Math.max(maxRadius, 32) : item.pick.star?.kind === 'dir' ? Math.max(maxRadius, 26) : maxRadius;
        if (d2 < hitR * hitR && d2 < bestDistSq) {
          bestDistSq = d2;
          best = item;
        }
      }
      if (best) return best;
    }

    for (let i = 0; i < projectedPickCache.length; i += 1) {
      const item = projectedPickCache[i];
      const dx = item.sx - localX;
      const dy = item.sy - localY;
      const d2 = dx * dx + dy * dy;
      const hitR = item.pick.star?.kind === 'repo' ? Math.max(maxRadius, 30) : maxRadius;
      if (d2 < hitR * hitR && d2 < bestDistSq) {
        bestDistSq = d2;
        best = item;
      }
    }
    if (best) return best;

    // Fallback pass for large textured planet globes in wide view
    if (cachedBasis && model) {
      let bestCentroidD2 = Infinity;
      for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
        const proj = model.projects[pIdx];
        const assembly = universeAssemblies[pIdx];
        if (!assembly || !assembly.group.visible) continue;
        const pr = projectPoint(proj.anchor[0], proj.anchor[1], proj.anchor[2], cachedBasis);
        if (!pr) continue;
        const planetPxR = clamp(((proj.planetRadius || 1.8) * cachedBasis.f * height * 0.5) / Math.max(pr.depth, 4), 16, 60);
        const hitR = Math.max(maxRadius + 8, planetPxR + 8);
        const dx = pr.sx - localX;
        const dy = pr.sy - localY;
        const d2 = dx * dx + dy * dy;
        if (d2 < hitR * hitR && d2 < bestCentroidD2) {
          const hubPick = findProjectHubPick(proj);
          if (hubPick) {
            bestCentroidD2 = d2;
            best = { pick: hubPick, sx: pr.sx, sy: pr.sy, depth: pr.depth };
          }
        }
      }
    }
    return best;
  }

  function emitHover(hit, clientX, clientY) {
    const prevId = hoveredPick ? hoveredPick.pickId : -1;
    const nextId = hit ? hit.pick.pickId : -1;
    if (prevId === nextId && !hit) return;
    hoveredPick = hit ? hit.pick : null;
    if (canvas && !isDragging) {
      canvas.style.cursor = hoveredPick ? 'pointer' : 'grab';
    }
    if (typeof onHoverStar === 'function') {
      if (hit) {
        onHoverStar({
          project: hit.pick.project,
          star: hit.pick.star,
          isRecord: hit.pick.kind === 'record',
          screenX: hit.sx,
          screenY: hit.sy,
          clientX,
          clientY,
        });
      } else {
        onHoverStar(null);
      }
    }
    if (prevId !== nextId) {
      requestRender(false);
    }
  }

  function onPointerDown(e) {
    if (destroyed || isDormant || !model) return;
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
    if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
      const hit = pickAtLocal(lx, ly, 24);
      emitHover(hit, e.clientX, e.clientY);
    } else if (hoveredPick) {
      emitHover(null, e.clientX, e.clientY);
    }
  }

  function onWindowPointerMove(e) {
    if (destroyed || isDormant || !model) return;
    if (isDragging) {
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      draggedDist = Math.hypot(e.clientX - downPtrX, e.clientY - downPtrY);
      if (draggedDist > 4) {
        container.classList.add('is-dragging');
        if (canvas) canvas.style.cursor = 'grabbing';
      }
      targetState.userOrbitYaw -= dx * 0.0055;
      targetState.userOrbitPitch = clamp(targetState.userOrbitPitch + dy * 0.0045, -0.65, 0.65);
      emitOrbitState();
      requestRender(false);
      return;
    }
    if (!finePtr) return;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    targetState.pointerX = clamp((e.clientX / vw) * 2 - 1, -1, 1);
    targetState.pointerY = clamp((e.clientY / vh) * 2 - 1, -1, 1);
    if (isVisible && !document.hidden) {
      requestRender(false);
    }
  }

  function onWindowPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    container.classList.remove('is-dragging');
    if (canvas) {
      canvas.style.cursor = hoveredPick ? 'pointer' : 'grab';
    }
  }

  function onPointerLeave() {
    if (hoveredPick && !isDragging) emitHover(null, 0, 0);
  }

  function onClick(e) {
    if (destroyed || isDormant || !model || draggedDist > 6) return;
    const rect = container.getBoundingClientRect();
    const hit = pickAtLocal(e.clientX - rect.left, e.clientY - rect.top, 32);
    if (!hit) return;
    if (hit.pick.kind === 'project' && hit.pick.project) {
      const proj = hit.pick.project;
      if (typeof onFlightChange === 'function' && targetState.flightSlug !== proj.slug) {
        flyToProject(proj.slug);
        return;
      }
      selectedProject = proj;
      focusedPick = hit.pick;
      const idx = model.cycleOrder.findIndex((p) => p.slug === proj.slug);
      if (idx >= 0) cycleIdx = idx;
      requestRender(false);
      if (typeof onSelectProject === 'function') {
        onSelectProject(proj, hit.pick.star);
      }
    } else if (hit.pick.kind === 'record' && typeof onSelectRecord === 'function') {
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

  const onHeroScroll = () => {
    if (destroyed || isDormant || !activeViewportEl || targetState.phase !== 'hero') return;
    requestRender(false);
  };

  function disposeWebGL() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    container.classList.remove('is-dragging');
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.remove();
      canvas = null;
    }
    if (labelOverlay) {
      labelOverlay.destroy();
      labelOverlay = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('scroll', onHeroScroll);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
    disposeSceneResources();
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
  }

  const ready = (async () => {
    let rawData = data;
    try {
      const [threeMod, fetchedData] = await Promise.all([
        loadThree(),
        !rawData && dataUrl
          ? fetch(dataUrl).then((r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status} fetching ${dataUrl}`);
              return r.json();
            })
          : Promise.resolve(rawData),
      ]);
      if (destroyed) return null;
      THREE = threeMod;
      rawData = fetchedData;
      model = normalizeAtlasData(rawData);

      const initSlug = targetState.focusSlug;
      const initProj =
        (initSlug && model.projectBySlug.get(initSlug)) ||
        (initialFocusSlug !== null ? model.cycleOrder[0] : null);
      if (initProj) {
        selectedProject = initProj;
        targetState.focusSlug = initProj.slug;
        cycleIdx = model.cycleOrder.findIndex((p) => p.slug === initProj.slug);
        focusedPick = findProjectHubPick(initProj);
      }

      prepareAtlasContainer(container, 'webgl');
      canvas = document.createElement('canvas');
      canvas.className = 'atlas-canvas-el';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'absolute';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.pointerEvents = 'auto';
      canvas.style.touchAction = 'pan-y';
      canvas.style.cursor = 'grab';
      container.insertBefore(canvas, container.firstChild);

      labelOverlay = createCartographicLabelOverlay(container);

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isPosterCaptureQuery(),
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(getCappedDpr());

      measure();
      buildScene();

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove, { passive: true });
      canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
      canvas.addEventListener('click', onClick);
      canvas.addEventListener('webglcontextlost', onContextLost, false);
      window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
      window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
      window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });
      window.addEventListener('resize', onWindowResize, { passive: true });
      if (activeViewportEl) window.addEventListener('scroll', onHeroScroll, { passive: true });
      document.addEventListener('visibilitychange', onVisibilityChange);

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
      if (isDormant) {
        labelOverlay?.clear?.();
      } else {
        startAnimationLoop();
      }

      const info = {
        mode: 'webgl',
        totals: model.totals,
        projects: model.projects,
        galaxies: model.galaxies,
        initialProject: selectedProject,
        initialStar: focusedPick ? focusedPick.star : null,
      };
      if (typeof onReady === 'function') onReady(info);
      return info;
    } catch (err) {
      if (destroyed) return null;
      return activateFallback(err?.message || err);
    }
  })();

  function setDormant(dormant) {
    if (destroyed) return;
    if (delegateFallback) {
      delegateFallback.setDormant(dormant);
      return;
    }
    const next = Boolean(dormant);
    if (next === isDormant) return;
    isDormant = next;
    if (isDormant) {
      container.classList.add('is-dormant');
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (hoveredPick) {
        emitHover(null, 0, 0);
      }
      labelOverlay?.clear?.();
    } else {
      container.classList.remove('is-dormant');
      wakeSameTick = true;
      Promise.resolve().then(() => {
        wakeSameTick = false;
      });
      if (renderer && model) {
        measure();
        renderFrame(true, 0);
        startAnimationLoop();
      }
    }
  }

  function setAtlasTarget({ phase, progress, scrollProgress, focusGalaxy, focusSlug, instant, viewportEl: nextViewportEl } = {}) {
    if (destroyed) return;
    if (nextViewportEl !== undefined && nextViewportEl !== activeViewportEl) {
      activeViewportEl = nextViewportEl;
      if (resizeObserver && activeViewportEl) resizeObserver.observe(activeViewportEl);
    }
    const nextPhase = phase !== undefined ? phase : targetState.phase;
    const nextGalaxy = focusGalaxy !== undefined ? focusGalaxy : targetState.focusGalaxy;
    if (targetState.flightSlug) {
      const flightProj = model ? model.projectBySlug.get(targetState.flightSlug) : null;
      const phaseChanged = phase !== undefined && phase !== flightEntryPhase;
      const galaxyChanged = focusGalaxy !== undefined && focusGalaxy !== flightEntryGalaxy;
      const staysInSameGalaxyChip = Boolean(flightProj && nextGalaxy && nextGalaxy === flightProj.galaxy);
      if ((phaseChanged || galaxyChanged) && !staysInSameGalaxyChip) {
        exitProjectFlight();
      } else if (staysInSameGalaxyChip) {
        flightEntryPhase = nextPhase;
        flightEntryGalaxy = nextGalaxy;
      }
    }
    if (phase !== undefined) {
      targetState.phase = nextPhase;
    }
    if (progress !== undefined && Number.isFinite(progress)) targetState.progress = clamp(progress, 0, 1);
    if (scrollProgress !== undefined) {
      targetState.scrollProgress = Number.isFinite(scrollProgress) ? clamp(scrollProgress, 0, 1) : null;
    }
    if (focusGalaxy !== undefined) targetState.focusGalaxy = focusGalaxy;
    if (focusSlug !== undefined) {
      targetState.focusSlug = focusSlug;
      if (model) {
        if (focusSlug && model.projectBySlug.has(focusSlug)) {
          selectedProject = model.projectBySlug.get(focusSlug);
          focusedPick = findProjectHubPick(selectedProject);
          const idx = model.cycleOrder.findIndex((p) => p.slug === selectedProject.slug);
          if (idx >= 0) cycleIdx = idx;
        } else if (!focusSlug) {
          selectedProject = null;
          focusedPick = null;
        }
      }
    }
    if (delegateFallback) {
      delegateFallback.setAtlasTarget({ phase, progress, scrollProgress, focusGalaxy, focusSlug, instant, viewportEl: nextViewportEl });
      return;
    }
    requestRender(Boolean(instant) || wakeSameTick);
  }

  function flyToProject(slug) {
    if (destroyed) return null;
    if (delegateFallback) return delegateFallback.flyToProject(slug);
    if (!model || !slug) return null;
    const proj = model.projectBySlug.get(slug);
    if (!proj) return null;
    targetState.flightSlug = proj.slug;
    targetState.focusSlug = proj.slug;
    flightEntryPhase = targetState.phase;
    flightEntryGalaxy = targetState.focusGalaxy ?? null;
    selectedProject = proj;
    const idx = model.cycleOrder.findIndex((p) => p.slug === proj.slug);
    if (idx >= 0) cycleIdx = idx;
    const hubStar = proj.stars[proj.hubIdx] || proj.stars[0];
    const pick = findProjectHubPick(proj);
    focusedPick = pick;
    hoveredPick = null;
    requestRender(false);
    if (typeof onFlightChange === 'function') {
      onFlightChange(proj);
    }
    const cached = projectedPickCache.find((c) => c.pick === pick);
    if (typeof onHoverStar === 'function' && hubStar) {
      onHoverStar({
        project: proj,
        star: hubStar,
        isRecord: false,
        screenX: cached ? cached.sx : width * 0.5,
        screenY: cached ? cached.sy : height * 0.5,
        clientX: 0,
        clientY: 0,
      });
    }
    return { project: proj, star: hubStar };
  }

  function exitProjectFlight() {
    if (destroyed) return;
    if (delegateFallback) {
      delegateFallback.exitProjectFlight();
      return;
    }
    const wasFlying = Boolean(targetState.flightSlug);
    targetState.flightSlug = null;
    flightEntryPhase = null;
    flightEntryGalaxy = null;
    if (wasFlying) {
      requestRender(false);
      if (typeof onFlightChange === 'function') {
        onFlightChange(null);
      }
    }
  }

  function resetOrbit() {
    if (destroyed) return;
    if (delegateFallback) {
      delegateFallback.resetOrbit();
      return;
    }
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    emitOrbitState();
    requestRender(false);
  }

  function zoomBy(factor = 1) {
    if (destroyed) return;
    if (delegateFallback) {
      delegateFallback.zoomBy(factor);
      return;
    }
    const f = typeof factor === 'number' && Number.isFinite(factor) && factor > 0 ? factor : 1;
    targetState.userZoom = clamp(targetState.userZoom * f, 0.38, 2.15);
    emitOrbitState();
    requestRender(false);
  }

  function focusProject(slug) {
    if (destroyed) return null;
    if (delegateFallback) return delegateFallback.focusProject(slug);
    if (!model) return null;
    if (!slug) {
      selectedProject = null;
      focusedPick = null;
      targetState.focusSlug = null;
      emitHover(null, 0, 0);
      requestRender(false);
      return null;
    }
    const proj = model.projectBySlug.get(slug);
    if (!proj) return null;
    selectedProject = proj;
    targetState.focusSlug = proj.slug;
    if (targetState.flightSlug && targetState.flightSlug !== proj.slug) {
      targetState.flightSlug = proj.slug;
      if (typeof onFlightChange === 'function') onFlightChange(proj);
    }
    const idx = model.cycleOrder.findIndex((p) => p.slug === proj.slug);
    if (idx >= 0) cycleIdx = idx;
    const hubStar = proj.stars[proj.hubIdx] || proj.stars[0];
    const pick = findProjectHubPick(proj);
    focusedPick = pick;
    hoveredPick = null;
    requestRender(true);
    const cached = projectedPickCache.find((c) => c.pick === pick);
    if (typeof onHoverStar === 'function' && hubStar) {
      onHoverStar({
        project: proj,
        star: hubStar,
        isRecord: false,
        screenX: cached ? cached.sx : width * 0.5,
        screenY: cached ? cached.sy : height * 0.5,
        clientX: 0,
        clientY: 0,
      });
    }
    return { project: proj, star: hubStar };
  }

  function cycleFocusProject(dir = 1) {
    if (destroyed) return null;
    if (delegateFallback) return delegateFallback.cycleFocusProject(dir);
    if (!model || !model.cycleOrder.length) return null;
    const step = dir < 0 ? -1 : 1;
    const len = model.cycleOrder.length;
    if (cycleIdx < 0 && selectedProject) {
      cycleIdx = model.cycleOrder.findIndex((p) => p.slug === selectedProject.slug);
    }
    cycleIdx = ((cycleIdx + step) % len + len) % len;
    return focusProject(model.cycleOrder[cycleIdx].slug);
  }

  function hitTestClientPoint(clientX, clientY, maxRadius = 28) {
    if (destroyed) return null;
    if (delegateFallback) return delegateFallback.hitTestClientPoint(clientX, clientY, maxRadius);
    if (!model) return null;
    const rect = container.getBoundingClientRect();
    const hit = pickAtLocal(clientX - rect.left, clientY - rect.top, maxRadius);
    if (!hit) return null;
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
    container.classList.remove('is-dormant');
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
    setDormant,
    setAtlasTarget,
    focusProject,
    cycleFocusProject,
    flyToProject,
    exitProjectFlight,
    resetOrbit,
    zoomBy,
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
            dormant: isDormant,
            phase: targetState.phase,
            progress: targetState.progress,
            focusGalaxy: targetState.focusGalaxy,
            focusSlug: targetState.focusSlug,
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
/*  Export 2: mountConstellationViewer                                        */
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
      reticleMesh.geometry.dispose();
      reticleMesh.material.dispose();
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
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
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

    // Polar survey rings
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

    // Textured rotating planetary hub core + Fresnel atmosphere + banded disk
    const gId = model.project?.galaxy || 'systems';
    const texPack = texCache.getPlanetPack(gId, 0);
    const ringTex = texCache.getRingTexture(gId);
    hubAssembly = createUniverseCoreAssembly(THREE, gId, 1.55, true, 0, texPack, ringTex);
    scene.add(hubAssembly.group);

    if (model.isUnmapped || !model.stars.length) {
      return;
    }

    // Per-edge colored branches & Graphify code links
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

    // Highlight vermilion rays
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

    // Module stars as lit 3D InstancedMesh polyhedra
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
      if (interactive && !isDragging && hoveredIdx < 0) {
        targetYaw += dt * 0.14;
      }
      if (hubAssembly) {
        hubAssembly.coreMesh.rotation.y += dt * 0.24;
        if (hubAssembly.diskMesh) hubAssembly.diskMesh.rotation.z += dt * 0.08;
        for (let r = 0; r < hubAssembly.rings.length; r += 1) {
          hubAssembly.rings[r].mesh.rotation.z += dt * hubAssembly.rings[r].speed;
        }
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

        if (isAct) {
          starsInstanced.setColorAt(i, colAccent);
        } else if (isNb) {
          starsInstanced.setColorAt(i, colNeighbor);
        } else if (isDir || isLandmark) {
          starsInstanced.setColorAt(i, colWarm);
        } else if (activeIdx >= 0) {
          starsInstanced.setColorAt(i, colSteel);
        } else {
          starsInstanced.setColorAt(i, colIvory);
        }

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
    if (snap) {
      renderFrame(true, 0);
    }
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

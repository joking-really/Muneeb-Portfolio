/**
 * Act 0 Origin Screen & Act 1 Big Bang Transition Module
 *
 * Renders:
 * - Interactive 3D Particle Portrait of Muneeb Ur Rehman (~32,800 GPU Points)
 *   with sculptural luminance depth relief, elliptical + bottom suit vignette,
 *   warm-champagne rim aura, and 10-slot GPU impulse ripple disintegration trails
 * - 10 Identity Mini-Universes arranged around the perimeter (star core sprite,
 *   thin concentric RingGeometry tracks, ~110 batched orbiting micro-particles each)
 * - ~2,200 Ambient Viewport Stardust reacting to cursor ripples everywhere on screen
 * - Act 1 Big Bang (2.35s): Blast (0.00-0.90s) -> Singularity Collapse (0.90-1.65s)
 *   -> Volumetric Shockwave + 3,500 Big Bang Embers + FOV Punch (1.65-2.35s)
 *
 * Zero THREE.LineSegments, zero per-frame JS vertex loops, zero em/en dashes.
 */

export const IDENTITY_TAGLINES = [
  'Student',
  'Software Engineer',
  'Founder',
  'Full-Stack Developer',
  'Designer',
  'AI Engineer',
  'Tech Enthusiast',
  'Businessman',
  'AI Educator',
  'Systems Builder',
];

const CLUSTER_CONFIGS = [
  {
    tagline: IDENTITY_TAGLINES[0],
    colorName: 'gold',
    hex: '#ffd166',
    rgb: [255, 209, 102],
    desktop: [-46, 33, 6],
    mobile: [-26, 68, 5],
    tilt: [0.32, -0.24],
    phase: 0.2,
  },
  {
    tagline: IDENTITY_TAGLINES[1],
    colorName: 'cyan',
    hex: '#38e8ff',
    rgb: [56, 232, 255],
    desktop: [-62, 17, -7],
    mobile: [-31, 53, -6],
    tilt: [-0.28, 0.34],
    phase: 1.1,
  },
  {
    tagline: IDENTITY_TAGLINES[2],
    colorName: 'amber',
    hex: '#ff9233',
    rgb: [255, 146, 51],
    desktop: [-66, 0, 9],
    mobile: [0, 76, 7],
    tilt: [0.24, 0.38],
    phase: 2.0,
  },
  {
    tagline: IDENTITY_TAGLINES[3],
    colorName: 'cobalt',
    hex: '#4d8dff',
    rgb: [77, 141, 255],
    desktop: [-60, -18, -5],
    mobile: [-30, -42, -5],
    tilt: [-0.36, -0.22],
    phase: 2.9,
  },
  {
    tagline: IDENTITY_TAGLINES[4],
    colorName: 'magenta',
    hex: '#f455d8',
    rgb: [244, 85, 216],
    desktop: [-44, -33, 7],
    mobile: [-25, -58, 6],
    tilt: [0.40, 0.16],
    phase: 3.7,
  },
  {
    tagline: IDENTITY_TAGLINES[5],
    colorName: 'emerald',
    hex: '#34e89e',
    rgb: [52, 232, 158],
    desktop: [46, 33, -6],
    mobile: [26, 68, -5],
    tilt: [-0.30, 0.26],
    phase: 4.4,
  },
  {
    tagline: IDENTITY_TAGLINES[6],
    colorName: 'violet',
    hex: '#a76bff',
    rgb: [167, 107, 255],
    desktop: [62, 17, 8],
    mobile: [31, 53, 6],
    tilt: [0.28, -0.34],
    phase: 5.1,
  },
  {
    tagline: IDENTITY_TAGLINES[7],
    colorName: 'gold',
    hex: '#ffe082',
    rgb: [255, 224, 130],
    desktop: [66, 0, -8],
    mobile: [0, -68, -7],
    tilt: [-0.22, -0.36],
    phase: 5.9,
  },
  {
    tagline: IDENTITY_TAGLINES[8],
    colorName: 'cyan',
    hex: '#2dd4bf',
    rgb: [45, 212, 191],
    desktop: [60, -18, 6],
    mobile: [30, -42, 5],
    tilt: [0.35, 0.25],
    phase: 0.7,
  },
  {
    tagline: IDENTITY_TAGLINES[9],
    colorName: 'crimson',
    hex: '#ff4769',
    rgb: [255, 71, 105],
    desktop: [44, -33, -7],
    mobile: [25, -58, -6],
    tilt: [-0.38, 0.20],
    phase: 3.3,
  },
];

const BASE_FOV = 46;
const BANG_BLAST_END = 0.90;
const BANG_COLLAPSE_END = 1.65;
const BANG_TOTAL_DURATION = 2.35;
const PARTICLES_PER_CLUSTER = 110;
const AMBIENT_STARDUST_COUNT = 2200;
const BANG_EMBER_COUNT = 3500;
const IMPULSE_SLOTS = 10;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const span = edge1 - edge0;
  if (Math.abs(span) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / span, 0, 1);
  return t * t * (3 - 2 * t);
}

function createRng(seed = 0x51A7F00D) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getDpr() {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, 2);
}

function getCompactFactor(width, height) {
  const aspect = Math.max(width || 1440, 1) / Math.max(height || 900, 1);
  return clamp((1.15 - aspect) / 0.60, 0, 1);
}

/* -------------------------------------------------------------------------- */
/*  Shared GLSL Helpers & Shaders                                             */
/* -------------------------------------------------------------------------- */

const GLSL_NOISE_AND_IMPULSE = /* glsl */ `
  vec3 hash33(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123) * 2.0 - 1.0;
  }

  vec3 curlField(vec3 p) {
    vec3 a = sin(p.yzx * 1.7 + vec3(0.4, 1.9, 3.1));
    vec3 b = cos(p.zxy * 2.3 + vec3(2.2, 0.7, 4.4));
    return cross(a, b) + 0.45 * hash33(floor(p * 0.5) + 0.5);
  }

  vec4 evalImpulses(vec3 worldPos, vec2 pointerWorld, vec2 pointerVel, float pointerActive, vec4 impulses[${IMPULSE_SLOTS}], float radiusScale) {
    vec3 disp = vec3(0.0);
    float energy = 0.0;

    for (int i = 0; i < ${IMPULSE_SLOTS}; i++) {
      vec4 imp = impulses[i];
      float strength = imp.w;
      float age = imp.z;
      if (strength > 0.001 && age >= 0.0 && age < 2.6) {
        vec2 delta = worldPos.xy - imp.xy;
        float dist = length(delta);
        float waveR = 4.2 * radiusScale + age * 12.5;
        float band = exp(-pow(dist - age * 7.2, 2.0) / (26.0 * radiusScale * radiusScale));
        float core = exp(-(dist * dist) / (waveR * waveR * 0.72));
        float decay = exp(-age * 2.05);
        float w = (core * 0.85 + band * 0.45) * decay * strength;
        if (w > 0.002) {
          vec2 dir = dist > 0.001 ? delta / dist : vec2(0.0, 1.0);
          vec2 tang = vec2(-dir.y, dir.x);
          disp.xy += dir * (w * 7.8) + tang * (w * 3.4);
          disp.z += w * 4.6;
          energy += w;
        }
      }
    }

    if (pointerActive > 0.005) {
      vec2 pd = worldPos.xy - pointerWorld;
      float pDist = length(pd);
      float pRad = 7.4 * radiusScale;
      float pFall = exp(-(pDist * pDist) / (pRad * pRad)) * pointerActive;
      if (pFall > 0.002) {
        vec2 dir = pDist > 0.001 ? pd / pDist : vec2(0.0, 1.0);
        disp.xy += dir * (pFall * 5.2) + pointerVel * (pFall * 0.045);
        disp.z += pFall * 3.2;
        energy += pFall * 0.85;
      }
    }

    return vec4(disp, clamp(energy, 0.0, 2.5));
  }
`;

const PLANE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PORTRAIT_AURA_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uFadeIn;
  uniform float uBlast;
  uniform float uCollapse;
  uniform float uBang;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    vec2 ep = vec2(p.x * 1.12, (p.y - 0.04) * 0.96);
    float d = length(ep);
    if (d >= 0.92) discard;

    float edgeMask = 1.0 - smoothstep(0.15, 0.92, d);
    float innerHalo = exp(-d * d * 4.0);
    float outerRim = exp(-pow(d - 0.42, 2.0) * 11.0) * 0.62;
    float breathe = 0.92 + 0.08 * sin(uTime * 1.3);

    float actFade = (1.0 - smoothstep(0.0, 0.65, uBlast)) * (1.0 - uCollapse) * (1.0 - uBang);
    float alpha = (innerHalo * 0.11 + outerRim * 0.16) * edgeMask * breathe * uFadeIn * actFade;
    if (alpha <= 0.003) discard;

    vec3 warmGold = vec3(1.0, 0.82, 0.48);
    vec3 champagne = vec3(1.0, 0.93, 0.78);
    vec3 col = mix(warmGold, champagne, innerHalo * 0.45);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.32));
  }
`;

const PORTRAIT_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aLuma;
  attribute float aVig;
  attribute vec3 aSeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;
  uniform float uFadeIn;
  uniform vec2 uPointerWorld;
  uniform vec2 uPointerVel;
  uniform float uPointerActive;
  uniform vec4 uImpulses[${IMPULSE_SLOTS}];
  uniform float uBlast;
  uniform float uCollapse;
  uniform float uBang;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vEmber;

  ${GLSL_NOISE_AND_IMPULSE}

  void main() {
    float phase = aSeed.x * 6.2831853;
    float breath = sin(uTime * 1.15 + position.y * 0.09 + phase * 0.25);
    vec3 pos = position;
    pos.x += cos(uTime * 0.8 + phase) * 0.08 * (1.0 - aLuma * 0.5);
    pos.y += breath * 0.16;
    pos.z += sin(uTime * 1.1 + phase) * 0.22;

    // Cursor impulse trail disintegration + smooth elastic spring-back
    vec4 imp = evalImpulses(pos, uPointerWorld, uPointerVel, uPointerActive, uImpulses, 1.0);
    float dispEnergy = imp.w;
    if (dispEnergy > 0.002) {
      vec3 cTurb = curlField(pos * 0.11 + vec3(uTime * 0.75, aSeed.y * 4.0, 0.0));
      pos += imp.xyz * (0.85 + aSeed.z * 0.65) + cTurb * (dispEnergy * 2.1);
    }

    // Act 1.1: Blast-Like Portrait Disintegration (0.00s - 0.90s)
    vec3 blastPos = pos;
    if (uBlast > 0.0005) {
      float bEase = 1.0 - pow(1.0 - uBlast, 2.2);
      vec2 radialXY = length(pos.xy) > 0.05 ? normalize(pos.xy) : normalize(vec2(aSeed.x - 0.5, aSeed.y - 0.5) + 0.01);
      float angJitter = (aSeed.x - 0.5) * 1.65;
      float ca = cos(angJitter);
      float sa = sin(angJitter);
      vec2 rotDir = vec2(radialXY.x * ca - radialXY.y * sa, radialXY.x * sa + radialXY.y * ca);
      vec3 curlVel = curlField(pos * 0.065 + vec3(0.0, uBlast * 2.6, aSeed.z * 3.1));
      float speed = 26.0 + aSeed.y * 46.0 + aLuma * 18.0;
      float zBurst = (aSeed.z - 0.42) * 44.0;
      blastPos = pos + vec3(rotDir * speed * bEase, zBurst * bEase) + curlVel * (14.5 * sin(uBlast * 2.4));
    }

    // Act 1.2: Singularity Collapse (0.90s - 1.65s)
    vec3 simPos = blastPos;
    if (uCollapse > 0.0005) {
      float cEase = pow(uCollapse, 1.65);
      float swirlAng = cEase * (3.8 + aSeed.x * 3.2);
      float cs = cos(swirlAng);
      float sn = sin(swirlAng);
      vec3 swirled = vec3(
        blastPos.x * cs - blastPos.y * sn,
        blastPos.x * sn + blastPos.y * cs,
        blastPos.z * (1.0 - cEase * 0.85)
      );
      vec3 coreTarget = vec3(
        (aSeed.x - 0.5) * 1.4,
        (aSeed.y - 0.5) * 1.4,
        (aSeed.z - 0.5) * 1.4
      );
      simPos = mix(swirled, coreTarget, cEase);
    }

    // Act 1.3: Big Bang Detonation Expansion (1.65s - 2.35s)
    if (uBang > 0.0005) {
      float bangEase = pow(uBang, 0.58);
      float phi = aSeed.x * 6.2831853;
      float cosT = aSeed.y * 2.0 - 1.0;
      float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
      vec3 dir3 = vec3(sinT * cos(phi), cosT, sinT * sin(phi) * 0.72);
      float speedMix = fract(aSeed.x * 13.7 + aSeed.z * 29.3);
      float outR = (16.0 + pow(speedMix, 1.15) * 145.0) * bangEase;
      simPos += dir3 * outR;
    }

    // Color & ember transition (portrait -> gold/amber/cyan stardust -> white-gold singularity)
    vec3 emberGold = vec3(1.0, 0.84, 0.42);
    vec3 emberAmber = vec3(1.0, 0.55, 0.18);
    vec3 emberCyan = vec3(0.32, 0.92, 1.0);
    vec3 emberPick = aSeed.y < 0.46 ? emberGold : (aSeed.y < 0.78 ? emberAmber : emberCyan);
    vec3 dispCol = mix(aColor, emberPick, clamp(dispEnergy * 0.55, 0.0, 0.85));
    float emberMix = clamp(uBlast * 1.25, 0.0, 1.0);
    vec3 finalCol = mix(dispCol, mix(emberPick, vec3(1.0, 0.97, 0.90), 0.35), emberMix);
    finalCol = mix(finalCol, vec3(1.0, 0.98, 0.90), uCollapse * 0.82);

    float twinkle = 0.88 + 0.12 * sin(uTime * 2.3 + phase);
    float baseAlpha = clamp((0.22 + aLuma * 0.46) * aVig * twinkle * uFadeIn, 0.0, 0.80);
    float emberAlpha = mix(baseAlpha, clamp((0.46 + aLuma * 0.42) * (0.45 + 0.55 * aVig), 0.0, 0.88), emberMix);
    float bangFade = 1.0 - smoothstep(0.12, 0.88, uBang);
    vAlpha = emberAlpha * bangFade;
    vColor = finalCol;
    vEmber = clamp(dispEnergy * 0.5 + uBlast * 0.6 + uCollapse * 0.7, 0.0, 1.0);

    vec4 mvPos = modelViewMatrix * vec4(simPos, 1.0);
    float dist = max(-mvPos.z, 12.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.4);
    float sizeBoost = 1.0 + dispEnergy * 0.45 + uBlast * 0.45 - uCollapse * 0.25 + uBang * 0.55;
    gl_PointSize = clamp(aSize * scale * sizeBoost * uPixelRatio, 1.4 * uPixelRatio, 12.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PORTRAIT_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vEmber;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 8.5);
    float halo = exp(-d * d * 2.6) * 0.42;
    float intensity = clamp(core + halo, 0.0, 1.2);
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.96), clamp(core * 0.35 + vEmber * 0.22, 0.0, 1.0));
    float alpha = clamp(intensity * vAlpha, 0.0, 0.96);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const CLUSTER_RING_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLUSTER_RING_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uRadius;
  uniform float uHalfWidth;
  uniform float uOpacity;
  varying vec3 vLocalPos;

  void main() {
    float r = length(vLocalPos.xy);
    float radial = abs(r - uRadius) / max(uHalfWidth, 0.001);
    float band = exp(-radial * radial * 5.0);
    float alpha = band * uOpacity;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), band * 0.35), clamp(alpha, 0.0, 0.92));
  }
`;

const CLUSTER_PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute float aClusterIdx;
  attribute float aOrbitRadius;
  attribute float aOrbitAngle;
  attribute float aOrbitSpeed;
  attribute float aZOff;
  attribute vec2 aTilt;
  attribute vec3 aColor;
  attribute vec3 aSeed;
  attribute float aSize;

  uniform vec3 uClusterAnchors[10];
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;
  uniform vec2 uPointerWorld;
  uniform vec2 uPointerVel;
  uniform float uPointerActive;
  uniform vec4 uImpulses[${IMPULSE_SLOTS}];
  uniform float uBlast;
  uniform float uCollapse;
  uniform float uBang;

  varying vec3 vColor;
  varying float vAlpha;

  ${GLSL_NOISE_AND_IMPULSE}

  void main() {
    int cIdx = int(clamp(aClusterIdx + 0.5, 0.0, 9.0));
    vec3 anchor = uClusterAnchors[0];
    for (int k = 0; k < 10; k++) {
      if (k == cIdx) anchor = uClusterAnchors[k];
    }

    float ang = aOrbitAngle + uTime * aOrbitSpeed;
    float r = aOrbitRadius;
    if (uBlast > 0.0005) {
      r += uBlast * (10.0 + aSeed.y * 18.0);
      ang += uBlast * (2.4 + aSeed.x * 2.6);
    }

    float px = cos(ang) * r;
    float py = sin(ang) * r;
    float pz = aZOff + sin(uTime * 1.4 + aSeed.z * 6.283) * 0.14;

    float cx = cos(aTilt.x);
    float sx = sin(aTilt.x);
    float y1 = py * cx - pz * sx;
    float z1 = py * sx + pz * cx;
    float cy = cos(aTilt.y);
    float sy = sin(aTilt.y);
    float x2 = px * cy + z1 * sy;
    float z2 = -px * sy + z1 * cy;

    vec3 worldPos = anchor + vec3(x2, y1, z2);

    vec4 imp = evalImpulses(worldPos, uPointerWorld, uPointerVel, uPointerActive, uImpulses, 1.15);
    if (imp.w > 0.002) {
      worldPos += imp.xyz * 0.9;
    }

    if (uBlast > 0.0005) {
      vec3 cTurb = curlField(worldPos * 0.09 + vec3(uTime * 0.8, aClusterIdx, 0.0));
      vec2 outDir = length(anchor.xy) > 0.05 ? normalize(anchor.xy) : vec2(1.0, 0.0);
      vec2 spiral = vec2(-outDir.y, outDir.x);
      float bEase = 1.0 - pow(1.0 - uBlast, 2.0);
      worldPos += vec3((outDir * 10.0 + spiral * 22.0) * bEase, (aSeed.z - 0.5) * 18.0 * bEase) + cTurb * (8.0 * sin(uBlast * 2.8));
    }

    if (uCollapse > 0.0005) {
      float cEase = pow(uCollapse, 1.6);
      float sAng = cEase * (4.6 + aSeed.x * 2.5);
      float cs = cos(sAng);
      float sn = sin(sAng);
      vec3 swirled = vec3(
        worldPos.x * cs - worldPos.y * sn,
        worldPos.x * sn + worldPos.y * cs,
        worldPos.z * (1.0 - cEase * 0.85)
      );
      worldPos = mix(swirled, vec3(0.0), cEase);
    }

    if (uBang > 0.0005) {
      float phi = aSeed.x * 6.2831853;
      float cosT = aSeed.y * 2.0 - 1.0;
      float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
      vec3 dir3 = vec3(sinT * cos(phi), cosT, sinT * sin(phi) * 0.7);
      worldPos += dir3 * ((40.0 + aSeed.z * 95.0) * pow(uBang, 0.62));
    }

    float twinkle = 0.74 + 0.26 * sin(uTime * 2.2 + aSeed.x * 12.566);
    float bangFade = 1.0 - smoothstep(0.15, 0.92, uBang);
    vAlpha = clamp((0.82 + imp.w * 0.25) * twinkle * bangFade, 0.0, 1.0);
    vColor = mix(aColor, vec3(1.0, 0.96, 0.82), clamp(uCollapse * 0.85 + imp.w * 0.25, 0.0, 1.0));

    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    float dist = max(-mvPos.z, 12.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.4);
    gl_PointSize = clamp(aSize * scale * (1.0 + imp.w * 0.4) * uPixelRatio, 1.6 * uPixelRatio, 14.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CLUSTER_PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 18.0);
    float halo = exp(-d * d * 3.8) * 0.55;
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.72);
    float alpha = clamp((core + halo) * vAlpha, 0.0, 0.96);
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const AMBIENT_STARDUST_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aSeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;
  uniform vec2 uPointerWorld;
  uniform vec2 uPointerVel;
  uniform float uPointerActive;
  uniform vec4 uImpulses[${IMPULSE_SLOTS}];
  uniform float uBlast;
  uniform float uCollapse;
  uniform float uBang;

  varying vec3 vColor;
  varying float vAlpha;

  ${GLSL_NOISE_AND_IMPULSE}

  void main() {
    float ph = aSeed.x * 6.28318;
    vec3 pos = position;
    pos.x += sin(uTime * 0.22 + ph) * 1.1;
    pos.y += cos(uTime * 0.19 + aSeed.y * 6.28318) * 1.1;

    vec4 imp = evalImpulses(pos, uPointerWorld, uPointerVel, uPointerActive, uImpulses, 1.45);
    float dispEnergy = imp.w;
    if (dispEnergy > 0.002) {
      vec3 cTurb = curlField(pos * 0.07 + vec3(uTime * 0.6));
      pos += imp.xyz * 1.45 + cTurb * (dispEnergy * 2.4);
    }

    if (uBlast > 0.0005) {
      vec2 rDir = length(pos.xy) > 0.05 ? normalize(pos.xy) : vec2(0.0, 1.0);
      vec2 tang = vec2(-rDir.y, rDir.x);
      pos.xy += (rDir * 8.0 + tang * 14.0) * uBlast;
    }
    if (uCollapse > 0.0005) {
      float cEase = pow(uCollapse, 1.7);
      pos = mix(pos, vec3(0.0), cEase * 0.96);
    }
    if (uBang > 0.0005) {
      float phi = aSeed.x * 6.2831853;
      float cosT = aSeed.y * 2.0 - 1.0;
      float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
      vec3 outDir = vec3(sinT * cos(phi), cosT, sinT * sin(phi) * 0.65);
      pos += outDir * ((45.0 + aSeed.z * 105.0) * pow(uBang, 0.62));
    }

    float twinkle = 0.62 + 0.38 * sin(uTime * 1.65 + ph * 2.0);
    float bangFade = 1.0 - smoothstep(0.25, 0.96, uBang);
    vAlpha = clamp((aAlpha + dispEnergy * 0.45) * twinkle * bangFade, 0.0, 1.0);
    vec3 sparkCol = aSeed.z > 0.5 ? vec3(1.0, 0.85, 0.48) : vec3(0.42, 0.92, 1.0);
    vColor = mix(aColor, sparkCol, clamp(dispEnergy * 0.65 + uCollapse * 0.5, 0.0, 1.0));

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 18.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.2);
    gl_PointSize = clamp(aSize * scale * (1.0 + dispEnergy * 0.75) * uPixelRatio, 1.2 * uPixelRatio, 10.5 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AMBIENT_STARDUST_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 12.0);
    float halo = exp(-d * d * 3.0) * 0.42;
    vec3 col = mix(vColor, vec3(1.0), core * 0.55);
    float alpha = clamp((core + halo) * vAlpha, 0.0, 0.94);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const SINGULARITY_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uCollapse;
  uniform float uBang;
  varying vec2 vUv;

  void main() {
    float collapseGlow = smoothstep(0.08, 1.0, uCollapse);
    float bangFlash = 1.0 - smoothstep(0.0, 0.42, uBang);
    float strength = collapseGlow * bangFlash;
    if (strength <= 0.004) discard;

    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d >= 0.92) discard;

    float edgeMask = 1.0 - smoothstep(0.12, 0.92, d);
    float focus = mix(1.8, 0.36, pow(uCollapse, 1.4));
    float sd = d / max(focus, 0.25);
    float core = exp(-sd * sd * 24.0);
    float corona = exp(-sd * sd * 4.5) * 0.85;
    float sx = exp(-abs(p.x) * 3.2) * exp(-abs(p.y) * 26.0) * 0.9;
    float sy = exp(-abs(p.y) * 3.2) * exp(-abs(p.x) * 26.0) * 0.9;

    float lum = (core * 1.4 + corona + (sx + sy) * (0.4 + uCollapse * 0.8)) * edgeMask * strength;
    vec3 gold = vec3(1.0, 0.82, 0.38);
    vec3 whiteHot = vec3(1.0, 0.99, 0.94);
    vec3 col = mix(gold, whiteHot, clamp(core + corona * 0.55, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(lum, 0.0, 1.0));
  }
`;

const SHOCKWAVE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uBang;
  varying vec2 vUv;

  void main() {
    if (uBang <= 0.001 || uBang >= 0.995) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d >= 0.92) discard;

    float edgeMask = 1.0 - smoothstep(0.22, 0.92, d);
    float waveR = pow(uBang, 0.58) * 0.96;
    float innerR = pow(max(uBang - 0.08, 0.0), 0.65) * 0.82;
    float angle = atan(p.y, p.x);
    float plasma = 1.0 + 0.014 * sin(angle * 7.0 + uTime * 8.0) + 0.010 * cos(angle * 13.0 - uTime * 5.0);
    float dr = (d - waveR * plasma);
    float dr2 = (d - innerR);

    float mainRing = exp(-(dr * dr) / 0.0022);
    float trailingHalo = exp(-(dr * dr) / 0.014) * 0.46;
    float secondaryRing = exp(-(dr2 * dr2) / 0.0034) * 0.52;
    float centralFlash = exp(-d * d * 18.0) * (1.0 - smoothstep(0.0, 0.38, uBang)) * 1.15;

    float fadeOut = 1.0 - smoothstep(0.45, 0.99, uBang);
    float lum = (mainRing + trailingHalo + secondaryRing + centralFlash) * edgeMask * fadeOut;
    if (lum <= 0.004) discard;

    vec3 whiteGold = vec3(1.0, 0.97, 0.88);
    vec3 amber = vec3(1.0, 0.68, 0.24);
    vec3 cyanTint = vec3(0.38, 0.90, 1.0);
    vec3 col = mix(amber, whiteGold, clamp(mainRing + centralFlash, 0.0, 1.0));
    col = mix(col, cyanTint, clamp(secondaryRing * 0.45, 0.0, 0.45));
    gl_FragColor = vec4(col, clamp(lum, 0.0, 0.98));
  }
`;

const BANG_EMBER_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSpeed;
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;

  uniform float uBang;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (uBang <= 0.001 || uBang >= 0.995) {
      vAlpha = 0.0;
      vColor = aColor;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float t = pow(uBang, 0.72);
    vec3 pos = aDir * (aSpeed * t);
    pos.x += sin(uTime * 3.0 + aPhase * 6.283) * 1.8 * t;
    pos.y += cos(uTime * 2.6 + aPhase * 6.283) * 1.8 * t;

    float fadeIn = smoothstep(0.0, 0.06, uBang);
    float fadeOut = 1.0 - smoothstep(0.35, 0.99, uBang);
    vAlpha = fadeIn * fadeOut * (0.72 + 0.28 * sin(uBang * 18.0 + aPhase * 6.283));
    vColor = mix(vec3(1.0, 0.97, 0.90), aColor, smoothstep(0.05, 0.52, uBang));

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 10.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.8);
    gl_PointSize = clamp(aSize * scale * (1.2 - uBang * 0.45) * uPixelRatio, 1.6 * uPixelRatio, 15.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BANG_EMBER_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 14.0);
    float halo = exp(-d * d * 3.2) * 0.55;
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.68);
    float alpha = clamp((core + halo) * vAlpha, 0.0, 0.98);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/* -------------------------------------------------------------------------- */
/*  2D Canvas Helpers (Zero External Dependencies)                            */
/* -------------------------------------------------------------------------- */

function fillRoundRect(ctx, x, y, w, h, r, fillStyle, strokeStyle) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = strokeStyle;
    ctx.stroke();
  }
}

function boxesOverlap(a, b, pad = 4) {
  return !(
    a.x1 + pad < b.x0 ||
    a.x0 - pad > b.x1 ||
    a.y1 + pad < b.y0 ||
    a.y0 - pad > b.y1
  );
}

function projectWorldWithBasis(wx, wy, wz, basis, width, height) {
  if (!basis || !basis.pos || !basis.xAxis || !basis.yAxis || !basis.zAxis) {
    return null;
  }
  const dx = wx - basis.pos[0];
  const dy = wy - basis.pos[1];
  const dz = wz - basis.pos[2];
  const cx = dx * basis.xAxis[0] + dy * basis.xAxis[1] + dz * basis.xAxis[2];
  const cy = dx * basis.yAxis[0] + dy * basis.yAxis[1] + dz * basis.yAxis[2];
  const cz = dx * basis.zAxis[0] + dy * basis.zAxis[1] + dz * basis.zAxis[2];
  const depth = -cz;
  if (depth <= 0.25) return null;
  const w = basis.width || width;
  const h = basis.height || height;
  const aspect = basis.aspect || (w / Math.max(h, 1));
  const ndcX = (cx * (basis.f / aspect)) / depth;
  const ndcY = (cy * basis.f) / depth;
  const sx = (ndcX * 0.5 + 0.5) * w - (basis.offsetX || 0);
  const sy = (0.5 - ndcY * 0.5) * h - (basis.offsetY || 0);
  return { sx, sy, depth };
}

function createStarSpriteTexture(THREE, rgb, disposables) {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const half = S * 0.5;
  const [r, g, b] = rgb;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 253, 246, 0.98)');
  grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.82)`);
  grad.addColorStop(0.46, `rgba(${r}, ${g}, ${b}, 0.22)`);
  grad.addColorStop(0.82, `rgba(${r}, ${g}, ${b}, 0)`);
  grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  Controller Factory                                                        */
/* -------------------------------------------------------------------------- */

export function createOriginBigBangController({
  THREE,
  scene,
  portraitUrl = './assets/muneeb.webp',
  onPortraitReady,
  onBigBangPeak,
  onBigBangComplete,
} = {}) {
  if (!THREE || !scene) {
    throw new Error('createOriginBigBangController requires THREE and scene.');
  }

  const originGroup = new THREE.Group();
  originGroup.name = 'OriginBigBangGroup';
  scene.add(originGroup);

  const disposables = [];
  const rng = createRng(0xA01C1B9);

  let disposed = false;
  let portraitReady = false;
  let portraitParticleCount = 0;

  let bangPhase = 'origin'; // 'origin' | 'blast' | 'collapse' | 'bang' | 'done'
  let bangElapsed = 0;
  let peakFired = false;
  let completeFired = false;
  let fovOffset = 0;
  let bloomBoost = 0;
  let fadeInProgress = 0;

  let pointerWorld = new THREE.Vector2(0, 0);
  let pointerVel = new THREE.Vector2(0, 0);
  let pointerActive = 0;
  let targetPointerActive = 0;
  let hasPrevPointer = false;
  let prevPointerX = 0;
  let prevPointerY = 0;
  let impulseWriteIdx = 0;

  const impulseBuffer = Array.from(
    { length: IMPULSE_SLOTS },
    () => new THREE.Vector4(0, 0, 10, 0),
  );
  const clusterAnchors = CLUSTER_CONFIGS.map(
    (cfg) => new THREE.Vector3(cfg.desktop[0], cfg.desktop[1], cfg.desktop[2]),
  );

  // Shared uniform state synced across custom shaders
  const sharedUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: getDpr() },
    uRefDist: { value: 128 },
    uFadeIn: { value: 0 },
    uPointerWorld: { value: pointerWorld },
    uPointerVel: { value: pointerVel },
    uPointerActive: { value: 0 },
    uImpulses: { value: impulseBuffer },
    uClusterAnchors: { value: clusterAnchors },
    uBlast: { value: 0 },
    uCollapse: { value: 0 },
    uBang: { value: 0 },
  };

  /* ------------------------------------------------------------------------ */
  /*  1. Behind-Portrait Soft Warm-Gold Rim Aura                              */
  /* ------------------------------------------------------------------------ */

  const auraGeo = new THREE.PlaneGeometry(84, 84);
  const auraMat = new THREE.ShaderMaterial({
    vertexShader: PLANE_VERTEX_SHADER,
    fragmentShader: PORTRAIT_AURA_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uFadeIn: sharedUniforms.uFadeIn,
      uBlast: sharedUniforms.uBlast,
      uCollapse: sharedUniforms.uCollapse,
      uBang: sharedUniforms.uBang,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.set(0, 0, -6);
  auraMesh.renderOrder = 1;
  originGroup.add(auraMesh);
  disposables.push(auraGeo, auraMat);

  /* ------------------------------------------------------------------------ */
  /*  2. Center Particle Portrait (Sampled Async from portraitUrl)            */
  /* ------------------------------------------------------------------------ */

  let portraitPoints = null;
  let portraitGeo = null;
  let portraitMat = null;

  function buildPortraitFromImage(img) {
    if (disposed) return;
    const natW = Math.max(img.naturalWidth || img.width || 662, 1);
    const natH = Math.max(img.naturalHeight || img.height || 732, 1);
    const aspect = natW / natH;

    // ~228x252 scaled proportionally to 284x314 yields ~32,800 points (inside 28k-40k)
    const sampleH = 314;
    const sampleW = Math.round(sampleH * aspect);
    const offCanvas = document.createElement('canvas');
    offCanvas.width = sampleW;
    offCanvas.height = sampleH;
    const ctx = offCanvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, sampleW, sampleH);
    ctx.drawImage(img, 0, 0, sampleW, sampleH);

    const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
    const worldH = 60.0;
    const worldW = worldH * aspect;

    // First pass: collect qualifying pixels with smooth elliptical + bottom suit vignette
    const posList = [];
    const colList = [];
    const lumaList = [];
    const vigList = [];
    const seedList = [];
    const sizeList = [];

    for (let py = 0; py < sampleH; py += 1) {
      const ny = 1 - (py / (sampleH - 1)) * 2; // +1 top .. -1 bottom
      const bottomFade = smoothstep(-0.99, -0.52, ny);
      if (bottomFade <= 0.015) continue;

      for (let px = 0; px < sampleW; px += 1) {
        const idx = (py * sampleW + px) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        const a = imgData[idx + 3] / 255;
        if (a < 0.08) continue;

        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (luma < 0.042) continue;

        const nx = (px / (sampleW - 1)) * 2 - 1; // -1 left .. +1 right
        const ellipD = Math.hypot(nx * 0.96, (ny - 0.04) * 0.92);
        const ellipFade = smoothstep(1.03, 0.68, ellipD);
        const sideFade = smoothstep(0.99, 0.78, Math.abs(nx));
        const vig = ellipFade * bottomFade * sideFade * a;
        if (vig <= 0.02) continue;

        const jx = (rng() - 0.5) * 0.07;
        const jy = (rng() - 0.5) * 0.07;
        const jz = (rng() - 0.5) * 0.16;

        const wx = nx * (worldW * 0.5) + jx;
        const wy = ny * (worldH * 0.5) + jy;
        const wz = (luma - 0.35) * 6.5 + jz;

        // Preserve grayscale luminance + subtle warm-champagne rim highlight tint
        const rimBoost = smoothstep(0.54, 0.98, luma);
        const shadowCool = 1.0 - smoothstep(0.04, 0.34, luma);
        const baseLum = Math.pow(luma, 0.88);
        const cr = clamp(baseLum * (0.94 + rimBoost * 0.12 - shadowCool * 0.06), 0.06, 1.0);
        const cg = clamp(baseLum * (0.94 + rimBoost * 0.05), 0.06, 0.98);
        const cb = clamp(baseLum * (0.94 - rimBoost * 0.10 + shadowCool * 0.08), 0.06, 0.96);

        posList.push(wx, wy, wz);
        colList.push(cr, cg, cb);
        lumaList.push(luma);
        vigList.push(vig);
        seedList.push(rng(), rng(), rng());
        sizeList.push(1.65 + luma * 1.80);
      }
    }

    portraitParticleCount = lumaList.length;

    portraitGeo = new THREE.BufferGeometry();
    portraitGeo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
    portraitGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(colList, 3));
    portraitGeo.setAttribute('aLuma', new THREE.Float32BufferAttribute(lumaList, 1));
    portraitGeo.setAttribute('aVig', new THREE.Float32BufferAttribute(vigList, 1));
    portraitGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seedList, 3));
    portraitGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizeList, 1));

    portraitMat = new THREE.ShaderMaterial({
      vertexShader: PORTRAIT_VERTEX_SHADER,
      fragmentShader: PORTRAIT_FRAGMENT_SHADER,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uPixelRatio: sharedUniforms.uPixelRatio,
        uRefDist: sharedUniforms.uRefDist,
        uFadeIn: sharedUniforms.uFadeIn,
        uPointerWorld: sharedUniforms.uPointerWorld,
        uPointerVel: sharedUniforms.uPointerVel,
        uPointerActive: sharedUniforms.uPointerActive,
        uImpulses: sharedUniforms.uImpulses,
        uBlast: sharedUniforms.uBlast,
        uCollapse: sharedUniforms.uCollapse,
        uBang: sharedUniforms.uBang,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    portraitPoints = new THREE.Points(portraitGeo, portraitMat);
    portraitPoints.frustumCulled = false;
    portraitPoints.renderOrder = 4;
    originGroup.add(portraitPoints);
    disposables.push(portraitGeo, portraitMat);

    portraitReady = true;
    fadeInProgress = 0.05;
    if (typeof onPortraitReady === 'function') {
      onPortraitReady({ portraitParticleCount });
    }
  }

  function loadPortraitImage() {
    if (typeof Image === 'undefined') return;
    const primary = new Image();
    primary.crossOrigin = 'anonymous';
    primary.onload = () => buildPortraitFromImage(primary);
    primary.onerror = () => {
      if (disposed || portraitUrl === './muneeb.png') return;
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => buildPortraitFromImage(fallback);
      fallback.src = './muneeb.png';
    };
    primary.src = portraitUrl;
  }

  loadPortraitImage();

  /* ------------------------------------------------------------------------ */
  /*  3. 10 Identity Mini-Universes (Cores + RingGeometry + Batched Points)   */
  /* ------------------------------------------------------------------------ */

  const clusterGroups = [];
  const clusterSprites = [];
  const clusterRingMats = [];

  const totalClusterParticles = CLUSTER_CONFIGS.length * PARTICLES_PER_CLUSTER;
  const clIdxArr = new Float32Array(totalClusterParticles);
  const clRadArr = new Float32Array(totalClusterParticles);
  const clAngArr = new Float32Array(totalClusterParticles);
  const clSpdArr = new Float32Array(totalClusterParticles);
  const clZArr = new Float32Array(totalClusterParticles);
  const clTiltArr = new Float32Array(totalClusterParticles * 2);
  const clColArr = new Float32Array(totalClusterParticles * 3);
  const clSeedArr = new Float32Array(totalClusterParticles * 3);
  const clSizeArr = new Float32Array(totalClusterParticles);
  const clDummyPos = new Float32Array(totalClusterParticles * 3);

  let pCursor = 0;

  for (let i = 0; i < CLUSTER_CONFIGS.length; i += 1) {
    const cfg = CLUSTER_CONFIGS[i];
    const cGroup = new THREE.Group();
    cGroup.position.copy(clusterAnchors[i]);
    originGroup.add(cGroup);
    clusterGroups.push(cGroup);

    const starTex = createStarSpriteTexture(THREE, cfg.rgb, disposables);
    const spMat = new THREE.SpriteMaterial({
      map: starTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spMat);
    sprite.scale.setScalar(4.4);
    sprite.renderOrder = 5;
    cGroup.add(sprite);
    clusterSprites.push({ sprite, mat: spMat });
    disposables.push(spMat);

    // 2 thin RingGeometry concentric orbital rings per mini-universe (NO LineSegments)
    const diskGroup = new THREE.Group();
    diskGroup.rotation.order = 'YXZ';
    diskGroup.rotation.set(cfg.tilt[0], cfg.tilt[1], 0);
    cGroup.add(diskGroup);

    const ringRadii = [2.15, 3.35];
    const ringCol = new THREE.Color(cfg.hex);
    for (let rIdx = 0; rIdx < ringRadii.length; rIdx += 1) {
      const rad = ringRadii[rIdx];
      const hw = rIdx === 0 ? 0.065 : 0.055;
      const rGeo = new THREE.RingGeometry(rad - hw, rad + hw, 56);
      const rMat = new THREE.ShaderMaterial({
        vertexShader: CLUSTER_RING_VERTEX_SHADER,
        fragmentShader: CLUSTER_RING_FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: ringCol },
          uRadius: { value: rad },
          uHalfWidth: { value: hw },
          uOpacity: { value: rIdx === 0 ? 0.48 : 0.30 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.renderOrder = 3;
      diskGroup.add(rMesh);
      clusterRingMats.push({ mat: rMat, baseOpacity: rIdx === 0 ? 0.48 : 0.30 });
      disposables.push(rGeo, rMat);
    }

    // ~110 orbiting micro-particles per mini-universe packed into one batched Points mesh
    const rBase = cfg.rgb[0] / 255;
    const gBase = cfg.rgb[1] / 255;
    const bBase = cfg.rgb[2] / 255;
    const dirSign = i % 2 === 0 ? 1 : -1;

    for (let k = 0; k < PARTICLES_PER_CLUSTER; k += 1) {
      const isInner = k < 38;
      const orbR = isInner ? (0.9 + rng() * 1.4) : (1.9 + rng() * 2.35);
      const orbA = rng() * Math.PI * 2;
      const orbS = dirSign * (0.28 + (1.0 / Math.max(orbR, 0.7)) * 0.42);
      const zOff = (rng() - 0.5) * 0.55;
      const whiteMix = rng() > 0.78 ? 0.45 : 0.12;

      clIdxArr[pCursor] = i;
      clRadArr[pCursor] = orbR;
      clAngArr[pCursor] = orbA;
      clSpdArr[pCursor] = orbS;
      clZArr[pCursor] = zOff;
      clTiltArr[pCursor * 2] = cfg.tilt[0];
      clTiltArr[pCursor * 2 + 1] = cfg.tilt[1];
      clColArr[pCursor * 3] = lerp(rBase, 1.0, whiteMix);
      clColArr[pCursor * 3 + 1] = lerp(gBase, 0.98, whiteMix);
      clColArr[pCursor * 3 + 2] = lerp(bBase, 0.96, whiteMix);
      clSeedArr[pCursor * 3] = rng();
      clSeedArr[pCursor * 3 + 1] = rng();
      clSeedArr[pCursor * 3 + 2] = rng();
      clSizeArr[pCursor] = 1.9 + rng() * 2.4;
      pCursor += 1;
    }
  }

  const clusterGeo = new THREE.BufferGeometry();
  clusterGeo.setAttribute('position', new THREE.BufferAttribute(clDummyPos, 3));
  clusterGeo.setAttribute('aClusterIdx', new THREE.BufferAttribute(clIdxArr, 1));
  clusterGeo.setAttribute('aOrbitRadius', new THREE.BufferAttribute(clRadArr, 1));
  clusterGeo.setAttribute('aOrbitAngle', new THREE.BufferAttribute(clAngArr, 1));
  clusterGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(clSpdArr, 1));
  clusterGeo.setAttribute('aZOff', new THREE.BufferAttribute(clZArr, 1));
  clusterGeo.setAttribute('aTilt', new THREE.BufferAttribute(clTiltArr, 2));
  clusterGeo.setAttribute('aColor', new THREE.BufferAttribute(clColArr, 3));
  clusterGeo.setAttribute('aSeed', new THREE.BufferAttribute(clSeedArr, 3));
  clusterGeo.setAttribute('aSize', new THREE.BufferAttribute(clSizeArr, 1));

  const clusterMat = new THREE.ShaderMaterial({
    vertexShader: CLUSTER_PARTICLE_VERTEX_SHADER,
    fragmentShader: CLUSTER_PARTICLE_FRAGMENT_SHADER,
    uniforms: {
      uClusterAnchors: sharedUniforms.uClusterAnchors,
      uTime: sharedUniforms.uTime,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uRefDist: sharedUniforms.uRefDist,
      uPointerWorld: sharedUniforms.uPointerWorld,
      uPointerVel: sharedUniforms.uPointerVel,
      uPointerActive: sharedUniforms.uPointerActive,
      uImpulses: sharedUniforms.uImpulses,
      uBlast: sharedUniforms.uBlast,
      uCollapse: sharedUniforms.uCollapse,
      uBang: sharedUniforms.uBang,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const clusterPoints = new THREE.Points(clusterGeo, clusterMat);
  clusterPoints.frustumCulled = false;
  clusterPoints.renderOrder = 5;
  originGroup.add(clusterPoints);
  disposables.push(clusterGeo, clusterMat);

  /* ------------------------------------------------------------------------ */
  /*  4. Ambient Viewport Stardust (~2,200 Points reacting everywhere)        */
  /* ------------------------------------------------------------------------ */

  const ambPos = new Float32Array(AMBIENT_STARDUST_COUNT * 3);
  const ambCol = new Float32Array(AMBIENT_STARDUST_COUNT * 3);
  const ambSize = new Float32Array(AMBIENT_STARDUST_COUNT);
  const ambAlpha = new Float32Array(AMBIENT_STARDUST_COUNT);
  const ambSeed = new Float32Array(AMBIENT_STARDUST_COUNT * 3);

  for (let i = 0; i < AMBIENT_STARDUST_COUNT; i += 1) {
    ambPos[i * 3] = (rng() - 0.5) * 230;
    ambPos[i * 3 + 1] = (rng() - 0.5) * 195;
    ambPos[i * 3 + 2] = -42 + rng() * 64;

    const tint = rng();
    if (tint < 0.25) {
      ambCol[i * 3] = 1.0;
      ambCol[i * 3 + 1] = 0.84;
      ambCol[i * 3 + 2] = 0.52;
    } else if (tint < 0.55) {
      ambCol[i * 3] = 0.45;
      ambCol[i * 3 + 1] = 0.88;
      ambCol[i * 3 + 2] = 1.0;
    } else if (tint < 0.72) {
      ambCol[i * 3] = 0.72;
      ambCol[i * 3 + 1] = 0.58;
      ambCol[i * 3 + 2] = 1.0;
    } else {
      ambCol[i * 3] = 0.94;
      ambCol[i * 3 + 1] = 0.96;
      ambCol[i * 3 + 2] = 1.0;
    }

    ambSize[i] = 1.5 + Math.pow(rng(), 1.8) * 3.2;
    ambAlpha[i] = 0.20 + rng() * 0.54;
    ambSeed[i * 3] = rng();
    ambSeed[i * 3 + 1] = rng();
    ambSeed[i * 3 + 2] = rng();
  }

  const ambGeo = new THREE.BufferGeometry();
  ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
  ambGeo.setAttribute('aColor', new THREE.BufferAttribute(ambCol, 3));
  ambGeo.setAttribute('aSize', new THREE.BufferAttribute(ambSize, 1));
  ambGeo.setAttribute('aAlpha', new THREE.BufferAttribute(ambAlpha, 1));
  ambGeo.setAttribute('aSeed', new THREE.BufferAttribute(ambSeed, 3));

  const ambMat = new THREE.ShaderMaterial({
    vertexShader: AMBIENT_STARDUST_VERTEX_SHADER,
    fragmentShader: AMBIENT_STARDUST_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uRefDist: sharedUniforms.uRefDist,
      uPointerWorld: sharedUniforms.uPointerWorld,
      uPointerVel: sharedUniforms.uPointerVel,
      uPointerActive: sharedUniforms.uPointerActive,
      uImpulses: sharedUniforms.uImpulses,
      uBlast: sharedUniforms.uBlast,
      uCollapse: sharedUniforms.uCollapse,
      uBang: sharedUniforms.uBang,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const ambientPoints = new THREE.Points(ambGeo, ambMat);
  ambientPoints.frustumCulled = false;
  ambientPoints.renderOrder = 2;
  originGroup.add(ambientPoints);
  disposables.push(ambGeo, ambMat);

  /* ------------------------------------------------------------------------ */
  /*  5. Act 1 Singularity Core, Volumetric Shockwave Ring & 3,500 Embers     */
  /* ------------------------------------------------------------------------ */

  const singGeo = new THREE.PlaneGeometry(54, 54);
  const singMat = new THREE.ShaderMaterial({
    vertexShader: PLANE_VERTEX_SHADER,
    fragmentShader: SINGULARITY_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uCollapse: sharedUniforms.uCollapse,
      uBang: sharedUniforms.uBang,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const singularityMesh = new THREE.Mesh(singGeo, singMat);
  singularityMesh.position.set(0, 0, 2);
  singularityMesh.renderOrder = 8;
  singularityMesh.visible = false;
  originGroup.add(singularityMesh);
  disposables.push(singGeo, singMat);

  const shockGeo = new THREE.PlaneGeometry(240, 240);
  const shockMat = new THREE.ShaderMaterial({
    vertexShader: PLANE_VERTEX_SHADER,
    fragmentShader: SHOCKWAVE_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBang: sharedUniforms.uBang,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shockwaveMesh = new THREE.Mesh(shockGeo, shockMat);
  shockwaveMesh.position.set(0, 0, 1);
  shockwaveMesh.renderOrder = 9;
  shockwaveMesh.visible = false;
  originGroup.add(shockwaveMesh);
  disposables.push(shockGeo, shockMat);

  const emberPos = new Float32Array(BANG_EMBER_COUNT * 3);
  const emberDir = new Float32Array(BANG_EMBER_COUNT * 3);
  const emberSpeed = new Float32Array(BANG_EMBER_COUNT);
  const emberSize = new Float32Array(BANG_EMBER_COUNT);
  const emberCol = new Float32Array(BANG_EMBER_COUNT * 3);
  const emberPhase = new Float32Array(BANG_EMBER_COUNT);

  for (let i = 0; i < BANG_EMBER_COUNT; i += 1) {
    const th = rng() * Math.PI * 2;
    const ph = Math.acos(2 * rng() - 1);
    const dx = Math.sin(ph) * Math.cos(th);
    const dy = Math.cos(ph);
    const dz = Math.sin(ph) * Math.sin(th) * 0.72;
    const invLen = 1 / Math.max(Math.hypot(dx, dy, dz), 0.001);

    emberDir[i * 3] = dx * invLen;
    emberDir[i * 3 + 1] = dy * invLen;
    emberDir[i * 3 + 2] = dz * invLen;
    emberSpeed[i] = 32 + Math.pow(rng(), 0.75) * 135;
    emberSize[i] = 2.0 + Math.pow(rng(), 1.5) * 4.8;
    emberPhase[i] = rng();

    const paletteRoll = rng();
    if (paletteRoll < 0.44) {
      emberCol[i * 3] = 1.0;
      emberCol[i * 3 + 1] = 0.84;
      emberCol[i * 3 + 2] = 0.42;
    } else if (paletteRoll < 0.72) {
      emberCol[i * 3] = 1.0;
      emberCol[i * 3 + 1] = 0.56;
      emberCol[i * 3 + 2] = 0.20;
    } else if (paletteRoll < 0.90) {
      emberCol[i * 3] = 0.34;
      emberCol[i * 3 + 1] = 0.90;
      emberCol[i * 3 + 2] = 1.0;
    } else {
      emberCol[i * 3] = 0.78;
      emberCol[i * 3 + 1] = 0.58;
      emberCol[i * 3 + 2] = 1.0;
    }
  }

  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aDir', new THREE.BufferAttribute(emberDir, 3));
  emberGeo.setAttribute('aSpeed', new THREE.BufferAttribute(emberSpeed, 1));
  emberGeo.setAttribute('aSize', new THREE.BufferAttribute(emberSize, 1));
  emberGeo.setAttribute('aColor', new THREE.BufferAttribute(emberCol, 3));
  emberGeo.setAttribute('aPhase', new THREE.BufferAttribute(emberPhase, 1));

  const emberMat = new THREE.ShaderMaterial({
    vertexShader: BANG_EMBER_VERTEX_SHADER,
    fragmentShader: BANG_EMBER_FRAGMENT_SHADER,
    uniforms: {
      uBang: sharedUniforms.uBang,
      uTime: sharedUniforms.uTime,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uRefDist: sharedUniforms.uRefDist,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const bangEmberPoints = new THREE.Points(emberGeo, emberMat);
  bangEmberPoints.frustumCulled = false;
  bangEmberPoints.renderOrder = 10;
  bangEmberPoints.visible = false;
  originGroup.add(bangEmberPoints);
  disposables.push(emberGeo, emberMat);

  /* ------------------------------------------------------------------------ */
  /*  6. Public Controller Methods                                            */
  /* ------------------------------------------------------------------------ */

  function getCameraPose(width = 1440, height = 900) {
    const w = Math.max(width || 1440, 1);
    const h = Math.max(height || 900, 1);
    const aspect = w / h;
    const compactT = getCompactFactor(w, h);
    // Desktop ~128, widens smoothly on narrow portrait viewports (e.g. 390x844 -> ~224)
    const baseZ = lerp(128, 224, compactT);
    const aspectPad = aspect < 0.48 ? (0.48 - aspect) * 90 : 0;
    const z = baseZ + aspectPad;
    const fov = BASE_FOV + fovOffset;
    return {
      pos: [0, 0, z],
      target: [0, 0, 0],
      fov,
    };
  }

  function setVisible(visible) {
    if (disposed) return;
    originGroup.visible = Boolean(visible);
  }

  function setPointer(ndcX, ndcY, screenWidth, screenHeight, active) {
    if (disposed) return;
    const w = Math.max(screenWidth || 1440, 1);
    const h = Math.max(screenHeight || 900, 1);
    const pose = getCameraPose(w, h);
    const camZ = pose.pos[2];
    const halfH = camZ * Math.tan(((pose.fov * 0.5) * Math.PI) / 180);
    const halfW = halfH * (w / h);
    const wx = clamp(ndcX || 0, -1.2, 1.2) * halfW;
    const wy = clamp(ndcY || 0, -1.2, 1.2) * halfH;

    if (!active) {
      targetPointerActive = 0;
      hasPrevPointer = false;
      return;
    }

    targetPointerActive = 1;
    pointerWorld.set(wx, wy);

    if (hasPrevPointer) {
      const dx = wx - prevPointerX;
      const dy = wy - prevPointerY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.35) {
        pointerVel.set(clamp(dx * 32, -160, 160), clamp(dy * 32, -160, 160));
        impulseBuffer[impulseWriteIdx].set(
          wx,
          wy,
          0.0,
          clamp(0.42 + dist * 0.14, 0.42, 2.2),
        );
        impulseWriteIdx = (impulseWriteIdx + 1) % IMPULSE_SLOTS;
        prevPointerX = wx;
        prevPointerY = wy;
      }
    } else {
      impulseBuffer[impulseWriteIdx].set(wx, wy, 0.0, 0.65);
      impulseWriteIdx = (impulseWriteIdx + 1) % IMPULSE_SLOTS;
      prevPointerX = wx;
      prevPointerY = wy;
      hasPrevPointer = true;
    }
  }

  function triggerBigBang() {
    if (disposed) return;
    originGroup.visible = true;
    bangPhase = 'blast';
    bangElapsed = 0;
    peakFired = false;
    completeFired = false;
    fovOffset = 0;
    bloomBoost = 0;
  }

  function resetToOrigin() {
    if (disposed) return;
    bangPhase = 'origin';
    bangElapsed = 0;
    peakFired = false;
    completeFired = false;
    fovOffset = 0;
    bloomBoost = 0;
    sharedUniforms.uBlast.value = 0;
    sharedUniforms.uCollapse.value = 0;
    sharedUniforms.uBang.value = 0;
    for (let i = 0; i < IMPULSE_SLOTS; i += 1) {
      impulseBuffer[i].set(0, 0, 10, 0);
    }
    pointerVel.set(0, 0);
    targetPointerActive = 0;
    pointerActive = 0;
    hasPrevPointer = false;
    singularityMesh.visible = false;
    shockwaveMesh.visible = false;
    bangEmberPoints.visible = false;
    originGroup.visible = true;
  }

  function update(dt = 0.016, elapsed = 0, width = 1440, height = 900) {
    if (disposed) {
      return { phase: 'done', bangProgress: 1, fovOffset: 0, bloomBoost: 0 };
    }

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.05);
    const w = Math.max(width || 1440, 1);
    const h = Math.max(height || 900, 1);
    const compactT = getCompactFactor(w, h);

    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uPixelRatio.value = getDpr();
    const pose = getCameraPose(w, h);
    sharedUniforms.uRefDist.value = pose.pos[2];

    if (portraitReady && fadeInProgress < 1) {
      fadeInProgress = Math.min(1, fadeInProgress + safeDt * 2.2);
    }
    sharedUniforms.uFadeIn.value = portraitReady ? smoothstep(0, 1, fadeInProgress) : 0;

    // Advance pointer & 10-slot GPU impulse ring buffer ages
    pointerActive = lerp(pointerActive, targetPointerActive, Math.min(1, safeDt * 12));
    sharedUniforms.uPointerActive.value = pointerActive;
    pointerVel.multiplyScalar(Math.max(0, 1 - safeDt * 8));

    for (let i = 0; i < IMPULSE_SLOTS; i += 1) {
      const imp = impulseBuffer[i];
      if (imp.w > 0.001) {
        imp.z += safeDt;
        if (imp.z > 2.75) {
          imp.w = 0;
        }
      }
    }

    // Advance Act 1 Big Bang timeline
    let uBlast = 0;
    let uCollapse = 0;
    let uBang = 0;

    if (bangPhase !== 'origin') {
      bangElapsed += safeDt;
      if (bangElapsed < BANG_BLAST_END) {
        bangPhase = 'blast';
        uBlast = bangElapsed / BANG_BLAST_END;
        fovOffset = smoothstep(0, BANG_BLAST_END, bangElapsed) * 2.4;
        bloomBoost = smoothstep(0, BANG_BLAST_END, bangElapsed) * 0.35;
      } else if (bangElapsed < BANG_COLLAPSE_END) {
        bangPhase = 'collapse';
        uBlast = 1.0;
        uCollapse = (bangElapsed - BANG_BLAST_END) / (BANG_COLLAPSE_END - BANG_BLAST_END);
        fovOffset = lerp(2.4, 10.5, smoothstep(0.55, 1.0, uCollapse));
        bloomBoost = lerp(0.35, 1.05, smoothstep(0.0, 1.0, uCollapse));
      } else if (bangElapsed < BANG_TOTAL_DURATION) {
        bangPhase = 'bang';
        uBlast = 1.0;
        uCollapse = 1.0;
        uBang = (bangElapsed - BANG_COLLAPSE_END) / (BANG_TOTAL_DURATION - BANG_COLLAPSE_END);
        // Smooth FOV punch 46 -> 60 -> 46 peaking near uBang ~ 0.16
        const peakCurve = uBang < 0.18
          ? lerp(10.5, 14.0, smoothstep(0, 0.18, uBang))
          : lerp(14.0, 0.0, smoothstep(0.18, 1.0, uBang));
        fovOffset = peakCurve;
        bloomBoost = uBang < 0.22
          ? lerp(1.05, 1.65, smoothstep(0, 0.22, uBang))
          : lerp(1.65, 0.0, smoothstep(0.22, 1.0, uBang));

        if (!peakFired) {
          peakFired = true;
          if (typeof onBigBangPeak === 'function') onBigBangPeak();
        }
      } else {
        bangPhase = 'done';
        uBlast = 1.0;
        uCollapse = 1.0;
        uBang = 1.0;
        fovOffset = 0;
        bloomBoost = 0;
        if (!peakFired) {
          peakFired = true;
          if (typeof onBigBangPeak === 'function') onBigBangPeak();
        }
        if (!completeFired) {
          completeFired = true;
          if (typeof onBigBangComplete === 'function') onBigBangComplete();
        }
      }
    }

    sharedUniforms.uBlast.value = uBlast;
    sharedUniforms.uCollapse.value = uCollapse;
    sharedUniforms.uBang.value = uBang;

    singularityMesh.visible = uCollapse > 0.02 && uBang < 0.45;
    shockwaveMesh.visible = uBang > 0.001 && uBang < 0.995;
    bangEmberPoints.visible = uBang > 0.001 && uBang < 0.995;

    // Update 10 identity mini-universes: 3D float + pointer parallax + pointer deflection
    const parallaxX = pointerActive * clamp(pointerWorld.x / 85, -1, 1);
    const parallaxY = pointerActive * clamp(pointerWorld.y / 60, -1, 1);
    const clusterFade = (1.0 - smoothstep(0.0, 0.65, uBlast)) * (1.0 - uCollapse) * (1.0 - uBang);

    for (let i = 0; i < CLUSTER_CONFIGS.length; i += 1) {
      const cfg = CLUSTER_CONFIGS[i];
      const baseX = lerp(cfg.desktop[0], cfg.mobile[0], compactT);
      const baseY = lerp(cfg.desktop[1], cfg.mobile[1], compactT);
      const baseZ = lerp(cfg.desktop[2], cfg.mobile[2], compactT);

      const floatX = Math.sin(elapsed * 0.62 + cfg.phase) * 0.85;
      const floatY = Math.cos(elapsed * 0.74 + cfg.phase * 1.3) * 1.05;
      const floatZ = Math.sin(elapsed * 0.51 + cfg.phase * 0.7) * 1.25;

      const depthParallax = (baseZ + 12) * 0.11;
      let cx = baseX + floatX - parallaxX * depthParallax;
      let cy = baseY + floatY - parallaxY * depthParallax;
      let cz = baseZ + floatZ;

      // Subtle pointer deflection on mini-universe core
      if (pointerActive > 0.01) {
        const dx = cx - pointerWorld.x;
        const dy = cy - pointerWorld.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 14.0 && dist > 0.01) {
          const push = Math.exp(-(dist * dist) / 48.0) * 3.8 * pointerActive;
          cx += (dx / dist) * push;
          cy += (dy / dist) * push;
        }
      }

      // Collapse inward slightly as blast transitions to collapse
      if (uCollapse > 0.001) {
        const cEase = Math.pow(uCollapse, 1.5);
        cx = lerp(cx, 0, cEase);
        cy = lerp(cy, 0, cEase);
        cz = lerp(cz, 0, cEase);
      }

      clusterAnchors[i].set(cx, cy, cz);
      clusterGroups[i].position.set(cx, cy, cz);
      clusterGroups[i].visible = clusterFade > 0.01;
      clusterSprites[i].mat.opacity = 0.94 * clusterFade;
      clusterSprites[i].sprite.scale.setScalar((4.3 + Math.sin(elapsed * 2.2 + cfg.phase) * 0.35) * (0.4 + 0.6 * clusterFade));

      const r0 = clusterRingMats[i * 2];
      const r1 = clusterRingMats[i * 2 + 1];
      if (r0) r0.mat.uniforms.uOpacity.value = r0.baseOpacity * clusterFade;
      if (r1) r1.mat.uniforms.uOpacity.value = r1.baseOpacity * clusterFade;
    }

    return {
      phase: bangPhase,
      bangProgress: clamp(bangElapsed / BANG_TOTAL_DURATION, 0, 1),
      fovOffset,
      bloomBoost,
    };
  }

  function drawOverlay2D(ctx, basis, width = 1440, height = 900, elapsed = 0) {
    if (disposed || !ctx || !originGroup.visible) return;
    const w = Math.max(width || 1440, 1);
    const h = Math.max(height || 900, 1);

    let labelAlpha = 1.0;
    if (bangPhase === 'blast') {
      labelAlpha = 1.0 - smoothstep(0.0, 0.42, bangElapsed);
    } else if (bangPhase !== 'origin') {
      return;
    }
    if (labelAlpha <= 0.01) return;

    const isNarrow = w < 620;
    const placedBoxes = [];

    // Protect Muneeb's center portrait region so tagline pills never overlap his face/shoulders
    const pTL = projectWorldWithBasis(-23.5, 27.5, 0, basis, w, h);
    const pBR = projectWorldWithBasis(23.5, -27.5, 0, basis, w, h);
    if (pTL && pBR) {
      placedBoxes.push({
        x0: Math.min(pTL.sx, pBR.sx),
        y0: Math.min(pTL.sy, pBR.sy),
        x1: Math.max(pTL.sx, pBR.sx),
        y1: Math.max(pTL.sy, pBR.sy),
      });
    }

    ctx.save();
    ctx.globalAlpha = labelAlpha;
    ctx.font = isNarrow
      ? '500 10px "IBM Plex Sans", system-ui, sans-serif'
      : '500 11px "IBM Plex Sans", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const marginX = isNarrow ? 10 : 18;
    const marginTop = isNarrow ? 14 : 16;
    const marginBot = isNarrow ? 72 : 68;

    for (let i = 0; i < CLUSTER_CONFIGS.length; i += 1) {
      const cfg = CLUSTER_CONFIGS[i];
      const anchor = clusterAnchors[i];
      const pr = projectWorldWithBasis(anchor.x, anchor.y, anchor.z, basis, w, h);
      if (!pr) continue;

      const text = cfg.tagline;
      const tw = ctx.measureText(text).width;
      const pw = tw + 22;
      const ph = isNarrow ? 18 : 20;

      // Prefer placing pill cleanly beneath the glowing mini-universe star
      const candidates = [
        { x: pr.sx - pw * 0.5, y: pr.sy + (isNarrow ? 14 : 18) },
        { x: pr.sx - pw * 0.5, y: pr.sy - ph - (isNarrow ? 14 : 18) },
        { x: pr.sx + 16, y: pr.sy - ph * 0.5 },
        { x: pr.sx - pw - 16, y: pr.sy - ph * 0.5 },
      ];

      let chosen = null;
      for (let c = 0; c < candidates.length; c += 1) {
        const candX = clamp(candidates[c].x, marginX, Math.max(marginX, w - marginX - pw));
        const candY = clamp(candidates[c].y, marginTop, Math.max(marginTop, h - marginBot - ph));
        const box = { x0: candX, y0: candY, x1: candX + pw, y1: candY + ph };
        if (!placedBoxes.some((b) => boxesOverlap(box, b, 5))) {
          chosen = box;
          break;
        }
      }
      if (!chosen) continue;
      placedBoxes.push(chosen);

      const [r, g, b] = cfg.rgb;
      const pulse = 0.85 + 0.15 * Math.sin(elapsed * 2.0 + cfg.phase);
      fillRoundRect(
        ctx,
        chosen.x0 + 0.5,
        chosen.y0 + 0.5,
        pw - 1,
        ph - 1,
        ph * 0.5,
        'rgba(6, 9, 18, 0.74)',
        `rgba(${r}, ${g}, ${b}, ${(0.46 * pulse).toFixed(3)})`,
      );

      // Luminous jewel dot
      ctx.fillStyle = cfg.hex;
      ctx.beginPath();
      ctx.arc(chosen.x0 + 9.5, chosen.y0 + ph * 0.5, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(244, 247, 255, 0.94)';
      ctx.fillText(text, chosen.x0 + 15.5, chosen.y0 + ph * 0.52);
    }

    ctx.restore();
  }

  function getStats() {
    return {
      portraitReady,
      portraitParticleCount,
      identityClusterCount: CLUSTER_CONFIGS.length,
      ambientParticleCount: AMBIENT_STARDUST_COUNT,
      bangPhase,
      bangElapsed,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    scene.remove(originGroup);
    for (let i = 0; i < disposables.length; i += 1) {
      try {
        disposables[i].dispose();
      } catch {
        // Ignore already-disposed handle
      }
    }
    disposables.length = 0;
  }

  return {
    getCameraPose,
    setVisible,
    setPointer,
    triggerBigBang,
    resetToOrigin,
    update,
    drawOverlay2D,
    getStats,
    dispose,
  };
}

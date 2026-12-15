/**
 * Act 0 Origin Screen & Act 1 Big Bang Transition Module
 *
 * Renders:
 * - Enlarged, razor-sharp 3D Particle Portrait of Muneeb Ur Rehman (~45,949 GPU Points)
 *   using NormalBlending + luminance clamping so resting portrait details never
 *   overexpose while cursor-disintegrated sparks glow smoothly into stardust trails
 * - 20 Labeled 3D Identity Galaxies (~24,400 GPU Points across varied morphologies:
 *   spiral, barred-spiral, edge-on disc, elliptical cluster + volumetric nebula clouds)
 *   + 15 Unlabeled Distant Hubble Galaxies (~6,300 Points)
 * - ~2,400 Ambient Viewport Stardust reacting to cursor ripples everywhere on screen
 * - Act 1 Big Bang (2.35s): Blast & Spiral Unravel -> Singularity Collapse -> Shockwave
 *
 * Borderless floating typography (zero dots, zero pill boxes), zero THREE.LineSegments,
 * zero per-frame JS vertex loops, zero em/en dashes.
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
  'AI Architect',
  'Product Builder',
  'Automation Engineer',
  'Creative Technologist',
  'Entrepreneur',
  'Problem Solver',
  'Tech Strategist',
  'Deep-Tech Explorer',
  'Startup Operator',
  'Code Craftsman',
];

// 20 enlarged, dense, morphologically diverse 3D galaxies arranged around portrait
const CLUSTER_CONFIGS = [
  // Left Field (9 Galaxies)
  {
    tagline: IDENTITY_TAGLINES[0], // Student
    morphology: 'spiral',
    particleCount: 1120,
    hex: '#ffd166',
    coreRgb: [255, 224, 138],
    outerRgb: [245, 148, 52],
    arms: 3,
    radius: 12.6,
    tilt: [0.84, -0.36, 0.42],
    desktop: [-58, 46, -12],
    mobile: [-34, 96, -10],
    phase: 0.2,
  },
  {
    tagline: IDENTITY_TAGLINES[1], // Software Engineer
    morphology: 'spiral',
    particleCount: 1420,
    hex: '#38e8ff',
    coreRgb: [130, 244, 255],
    outerRgb: [58, 128, 255],
    arms: 4,
    radius: 16.4,
    tilt: [0.58, 0.48, -0.32],
    desktop: [-84, 29, 8],
    mobile: [-46, 80, 6],
    phase: 1.1,
  },
  {
    tagline: IDENTITY_TAGLINES[10], // AI Architect
    morphology: 'edge-on',
    particleCount: 1080,
    hex: '#67e8f9',
    coreRgb: [165, 243, 252],
    outerRgb: [37, 99, 235],
    arms: 2,
    radius: 12.2,
    tilt: [1.34, 0.22, 0.64],
    desktop: [-49, 24, -18],
    mobile: [-16, 84, -14],
    phase: 1.7,
  },
  {
    tagline: IDENTITY_TAGLINES[2], // Founder
    morphology: 'barred-spiral',
    particleCount: 1450,
    hex: '#ff9233',
    coreRgb: [255, 210, 120],
    outerRgb: [249, 102, 42],
    arms: 2,
    radius: 17.2,
    tilt: [0.62, -0.50, 0.28],
    desktop: [-86, 4, 12],
    mobile: [-48, 62, 10],
    phase: 2.3,
  },
  {
    tagline: IDENTITY_TAGLINES[11], // Product Builder
    morphology: 'elliptical',
    particleCount: 1140,
    hex: '#fbbf24',
    coreRgb: [254, 240, 138],
    outerRgb: [234, 88, 12],
    arms: 2,
    radius: 12.0,
    tilt: [0.92, 0.30, -0.58],
    desktop: [-52, 0, -16],
    mobile: [-26, 60, -12],
    phase: 2.9,
  },
  {
    tagline: IDENTITY_TAGLINES[3], // Full-Stack Developer
    morphology: 'spiral',
    particleCount: 1360,
    hex: '#4d8dff',
    coreRgb: [152, 200, 255],
    outerRgb: [99, 72, 245],
    arms: 3,
    radius: 15.6,
    tilt: [-0.74, -0.44, 0.52],
    desktop: [-84, -22, 4],
    mobile: [-46, -50, 5],
    phase: 3.4,
  },
  {
    tagline: IDENTITY_TAGLINES[12], // Automation Engineer
    morphology: 'edge-on',
    particleCount: 1090,
    hex: '#34d399',
    coreRgb: [134, 255, 214],
    outerRgb: [14, 165, 233],
    arms: 2,
    radius: 12.4,
    tilt: [1.28, 0.42, -0.48],
    desktop: [-51, -26, -20],
    mobile: [-18, -58, -14],
    phase: 4.0,
  },
  {
    tagline: IDENTITY_TAGLINES[4], // Designer
    morphology: 'barred-spiral',
    particleCount: 1340,
    hex: '#f455d8',
    coreRgb: [255, 168, 240],
    outerRgb: [147, 51, 234],
    arms: 2,
    radius: 15.2,
    tilt: [-0.60, 0.36, -0.48],
    desktop: [-74, -44, 7],
    mobile: [-44, -76, 6],
    phase: 4.5,
  },
  {
    tagline: IDENTITY_TAGLINES[13], // Creative Technologist
    morphology: 'elliptical',
    particleCount: 1180,
    hex: '#fb7185',
    coreRgb: [255, 186, 205],
    outerRgb: [217, 70, 239],
    arms: 3,
    radius: 13.0,
    tilt: [0.88, -0.40, -0.22],
    desktop: [-44, -47, -10],
    mobile: [-24, -66, -8],
    phase: 5.0,
  },

  // Upper Flank Galaxies (2 Galaxies cleanly above portrait crown)
  {
    tagline: IDENTITY_TAGLINES[14], // Entrepreneur
    morphology: 'edge-on',
    particleCount: 1060,
    hex: '#f59e0b',
    coreRgb: [255, 232, 160],
    outerRgb: [225, 29, 72],
    arms: 2,
    radius: 11.8,
    tilt: [1.38, 0.18, 0.32],
    desktop: [-27, 52, -16],
    mobile: [0, 98, -12],
    phase: 5.5,
  },
  {
    tagline: IDENTITY_TAGLINES[15], // Problem Solver
    morphology: 'spiral',
    particleCount: 1080,
    hex: '#38bdf8',
    coreRgb: [186, 230, 253],
    outerRgb: [129, 140, 248],
    arms: 3,
    radius: 11.6,
    tilt: [-0.82, -0.24, -0.44],
    desktop: [28, 52, -15],
    mobile: [16, 84, -13],
    phase: 0.6,
  },

  // Right Field (9 Galaxies)
  {
    tagline: IDENTITY_TAGLINES[5], // AI Engineer
    morphology: 'barred-spiral',
    particleCount: 1350,
    hex: '#34e89e',
    coreRgb: [152, 255, 208],
    outerRgb: [20, 184, 166],
    arms: 2,
    radius: 15.4,
    tilt: [-0.64, 0.42, 0.32],
    desktop: [60, 45, -7],
    mobile: [35, 96, -7],
    phase: 1.4,
  },
  {
    tagline: IDENTITY_TAGLINES[6], // Tech Enthusiast
    morphology: 'spiral',
    particleCount: 1380,
    hex: '#a76bff',
    coreRgb: [212, 180, 255],
    outerRgb: [79, 70, 229],
    arms: 4,
    radius: 16.0,
    tilt: [0.54, -0.48, -0.28],
    desktop: [86, 28, 9],
    mobile: [46, 78, 7],
    phase: 2.1,
  },
  {
    tagline: IDENTITY_TAGLINES[16], // Tech Strategist
    morphology: 'elliptical',
    particleCount: 1080,
    hex: '#22d3ee',
    coreRgb: [165, 243, 252],
    outerRgb: [16, 185, 129],
    arms: 2,
    radius: 11.8,
    tilt: [-0.94, -0.30, 0.62],
    desktop: [50, 23, -19],
    mobile: [26, 62, -13],
    phase: 2.7,
  },
  {
    tagline: IDENTITY_TAGLINES[7], // Businessman
    morphology: 'spiral',
    particleCount: 1440,
    hex: '#ffe082',
    coreRgb: [255, 240, 175],
    outerRgb: [245, 158, 11],
    arms: 3,
    radius: 17.0,
    tilt: [0.70, 0.46, 0.14],
    desktop: [86, 2, 11],
    mobile: [48, 58, 8],
    phase: 3.3,
  },
  {
    tagline: IDENTITY_TAGLINES[17], // Deep-Tech Explorer
    morphology: 'edge-on',
    particleCount: 1100,
    hex: '#818cf8',
    coreRgb: [199, 210, 254],
    outerRgb: [192, 38, 211],
    arms: 2,
    radius: 12.5,
    tilt: [-1.32, 0.34, -0.56],
    desktop: [52, -2, -16],
    mobile: [18, -58, -12],
    phase: 3.9,
  },
  {
    tagline: IDENTITY_TAGLINES[8], // AI Educator
    morphology: 'barred-spiral',
    particleCount: 1320,
    hex: '#2dd4bf',
    coreRgb: [153, 246, 228],
    outerRgb: [56, 189, 248],
    arms: 2,
    radius: 14.8,
    tilt: [0.62, -0.36, 0.48],
    desktop: [84, -23, 3],
    mobile: [46, -50, 4],
    phase: 4.6,
  },
  {
    tagline: IDENTITY_TAGLINES[18], // Startup Operator
    morphology: 'elliptical',
    particleCount: 1120,
    hex: '#fb923c',
    coreRgb: [254, 215, 170],
    outerRgb: [239, 68, 68],
    arms: 2,
    radius: 12.2,
    tilt: [0.98, -0.26, -0.38],
    desktop: [51, -27, -20],
    mobile: [0, -60, -10],
    phase: 5.2,
  },
  {
    tagline: IDENTITY_TAGLINES[9], // Systems Builder
    morphology: 'spiral',
    particleCount: 1380,
    hex: '#ff4769',
    coreRgb: [255, 166, 184],
    outerRgb: [249, 115, 22],
    arms: 3,
    radius: 15.8,
    tilt: [-0.56, -0.50, 0.24],
    desktop: [74, -45, 6],
    mobile: [44, -76, 6],
    phase: 5.8,
  },
  {
    tagline: IDENTITY_TAGLINES[19], // Code Craftsman
    morphology: 'spiral',
    particleCount: 1220,
    hex: '#c084fc',
    coreRgb: [233, 213, 255],
    outerRgb: [59, 130, 246],
    arms: 4,
    radius: 13.4,
    tilt: [0.80, 0.44, -0.52],
    desktop: [43, -47, -10],
    mobile: [24, -66, -8],
    phase: 6.1,
  },
];

const TOTAL_IDENTITY_GALAXY_PARTICLES = CLUSTER_CONFIGS.reduce((acc, c) => acc + c.particleCount, 0);

const BASE_FOV = 46;
const PORTRAIT_Y_OFFSET = 3.2;
const BANG_BLAST_END = 0.90;
const BANG_COLLAPSE_END = 1.65;
const BANG_TOTAL_DURATION = 2.35;

const IDENTITY_GALAXY_COUNT = CLUSTER_CONFIGS.length; // 20
const BG_GALAXY_COUNT = 15;
const PARTICLES_PER_BG_GALAXY = 420; // 6,300 distant Hubble galaxy stars
const AMBIENT_STARDUST_COUNT = 2400;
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
/*  Multi-Morphology Galaxy Particle Builder                                  */
/* -------------------------------------------------------------------------- */

function populateMorphologyGalaxyParticles({
  count,
  radius,
  arms,
  morphology,
  coreRgb,
  outerRgb,
  tilt,
  spinSign,
  rng,
  onParticle,
}) {
  const windTwist = 2.6 + rng() * 1.15;
  const rCore = coreRgb[0] / 255;
  const gCore = coreRgb[1] / 255;
  const bCore = coreRgb[2] / 255;
  const rOuter = outerRgb[0] / 255;
  const gOuter = outerRgb[1] / 255;
  const bOuter = outerRgb[2] / 255;

  const barAngle = rng() * Math.PI * 2;
  const subCenterA = rng() * Math.PI * 2;
  const subCenterR = radius * (0.94 + rng() * 0.18);
  const subCenter2A = subCenterA + Math.PI * (0.7 + rng() * 0.6);
  const subCenter2R = radius * (0.88 + rng() * 0.22);

  for (let k = 0; k < count; k += 1) {
    const f = k / count;
    let orbR = 0;
    let orbA = 0;
    let zOff = 0;
    let armNorm = 0;
    let size = 1.9;
    let whiteMix = 0.14;
    let gradT = 0.0;

    if (morphology === 'elliptical') {
      // Dense 3D de Vaucouleurs spheroid + orbiting globular star clusters
      if (f < 0.86) {
        const u = Math.pow(rng(), 1.65);
        orbR = u * radius * 0.96;
        orbA = rng() * Math.PI * 2;
        const ellipRatio = 0.56 + 0.16 * (1 - u);
        zOff = (rng() + rng() - 1.0) * radius * ellipRatio * 0.55;
        armNorm = clamp(u, 0, 1);
        gradT = clamp(Math.pow(u, 0.72), 0, 1);
        whiteMix = u < 0.24 ? (0.58 - u * 1.4) : (rng() > 0.86 ? 0.28 : 0.08);
        size = 1.45 + (1 - u) * 2.1 + rng() * 0.9;
      } else {
        const useFirst = k % 2 === 0;
        const scR = useFirst ? subCenterR * 0.82 : subCenter2R * 0.85;
        const scA = useFirst ? subCenterA : subCenter2A;
        const subU = Math.pow(rng(), 1.35) * radius * 0.24;
        const subTh = rng() * Math.PI * 2;
        const px = Math.cos(scA) * scR + Math.cos(subTh) * subU;
        const py = Math.sin(scA) * scR + Math.sin(subTh) * subU;
        orbR = Math.hypot(px, py);
        orbA = Math.atan2(py, px);
        zOff = (rng() - 0.5) * radius * 0.24;
        armNorm = 0.90;
        gradT = 0.78;
        whiteMix = 0.38;
        size = 1.75 + rng() * 1.45;
      }
    } else if (morphology === 'barred-spiral') {
      if (f < 0.28) {
        // Luminous central stellar bar feeding 2 opposite spiral arms
        const barAlong = (rng() - 0.5) * radius * 0.72;
        const barWidth = (rng() + rng() - 1.0) * radius * 0.11;
        const bx = Math.cos(barAngle) * barAlong - Math.sin(barAngle) * barWidth;
        const by = Math.sin(barAngle) * barAlong + Math.cos(barAngle) * barWidth;
        orbR = Math.hypot(bx, by);
        orbA = Math.atan2(by, bx);
        zOff = (rng() - 0.5) * radius * 0.12;
        armNorm = clamp(orbR / Math.max(radius, 1), 0, 1);
        gradT = clamp(armNorm * 0.45, 0, 1);
        whiteMix = clamp(0.55 - armNorm * 0.35, 0.14, 0.60);
        size = 2.0 + (1 - armNorm * 0.5) * 1.6 + rng() * 0.8;
      } else if (f < 0.82) {
        const armIdx = k % 2;
        const barTipA = barAngle + armIdx * Math.PI;
        const armT = Math.pow(rng(), 0.76);
        orbR = radius * (0.30 + armT * 0.74);
        const spiralCurve = (windTwist * 1.08) * Math.log(1.0 + armT * 3.9);
        const isKnot = rng() > 0.83;
        const scatter = ((rng() + rng() - 1.0) * 0.5) * (isKnot ? 0.09 : 0.15 + armT * 0.28) * Math.PI * 0.52;
        orbA = barTipA + spiralCurve * spinSign + scatter;
        zOff = (rng() - 0.5) * radius * 0.08 * (1 - armT * 0.4);
        armNorm = clamp(0.28 + armT * 0.72, 0, 1);
        gradT = clamp(0.22 + armT * 0.78, 0, 1);
        whiteMix = isKnot ? 0.52 : rng() > 0.84 ? 0.34 : 0.10;
        size = isKnot ? (2.5 + rng() * 1.7) : (1.55 + rng() * 1.85);
      } else {
        const ht = Math.pow(rng(), 0.70);
        orbR = radius * (0.48 + ht * 0.82);
        orbA = rng() * Math.PI * 2;
        zOff = (rng() - 0.5) * radius * 0.32;
        armNorm = clamp(0.50 + ht * 0.50, 0, 1);
        gradT = clamp(0.58 + ht * 0.42, 0, 1);
        whiteMix = 0.08;
        size = 1.3 + rng() * 1.35;
      }
    } else if (morphology === 'edge-on') {
      // Steep edge-on equatorial disc + glowing central spheroidal bulge + dust-halo sparkle
      if (f < 0.26) {
        const u = Math.pow(rng(), 1.9);
        orbR = u * radius * 0.28;
        orbA = rng() * Math.PI * 2;
        zOff = (rng() + rng() - 1.0) * radius * 0.19 * (1 - u * 0.35);
        armNorm = u * 0.22;
        gradT = u * 0.22;
        whiteMix = 0.62 - u * 0.28;
        size = 2.1 + (1 - u) * 1.8 + rng() * 0.8;
      } else if (f < 0.84) {
        const armIdx = k % 2;
        const armT = Math.pow(rng(), 0.72);
        orbR = radius * (0.16 + armT * 0.88);
        const spiralCurve = 1.8 * Math.log(1.0 + armT * 3.2);
        orbA = (armIdx * Math.PI) + spiralCurve * spinSign + ((rng() - 0.5) * 0.42);
        // Very flat disc zOff so steep edge-on inclination reads as razor-crisp star plane
        zOff = (rng() - 0.5) * radius * 0.045;
        armNorm = clamp(0.20 + armT * 0.80, 0, 1);
        gradT = clamp(0.18 + armT * 0.82, 0, 1);
        whiteMix = rng() > 0.82 ? 0.44 : 0.12;
        size = 1.55 + rng() * 1.85;
      } else {
        orbR = radius * (0.35 + rng() * 0.85);
        orbA = rng() * Math.PI * 2;
        zOff = (rng() - 0.5) * radius * 0.38;
        armNorm = 0.75;
        gradT = 0.68;
        whiteMix = 0.10;
        size = 1.25 + rng() * 1.3;
      }
    } else {
      // Grand-design logarithmic spiral with bulge, arms, halo & sub-clusters
      if (f < 0.20) {
        const u = Math.pow(rng(), 1.85);
        orbR = u * radius * 0.27;
        orbA = rng() * Math.PI * 2;
        zOff = (rng() - 0.5) * radius * 0.17 * (1 - u * 0.45);
        armNorm = u * 0.18;
        whiteMix = 0.56 - u * 0.30;
        gradT = u * 0.20;
        size = 2.15 + (1 - u) * 1.8 + rng() * 0.8;
      } else if (f < 0.78) {
        const armIdx = k % arms;
        const baseArmAngle = (armIdx / arms) * Math.PI * 2;
        const armT = Math.pow(rng(), 0.76);
        orbR = radius * (0.14 + armT * 0.90);
        const spiralCurve = windTwist * Math.log(1.0 + armT * 3.8);
        const isKnot = rng() > 0.84;
        const scatterScale = isKnot ? 0.09 : (0.15 + armT * 0.30);
        const spread = ((rng() + rng() - 1.0) * 0.5) * scatterScale * Math.PI * 0.54;
        orbA = baseArmAngle + spiralCurve * spinSign + spread;
        zOff = (rng() - 0.5) * radius * 0.09 * (1 - armT * 0.45);
        armNorm = clamp(0.18 + armT * 0.82, 0, 1);
        gradT = clamp(0.16 + armT * 0.84, 0, 1);
        whiteMix = isKnot ? 0.52 : rng() > 0.82 ? 0.34 : 0.10;
        size = isKnot ? (2.55 + rng() * 1.65) : (1.55 + rng() * 1.85);
      } else if (f < 0.93) {
        const ht = Math.pow(rng(), 0.68);
        orbR = radius * (0.45 + ht * 0.88);
        orbA = rng() * Math.PI * 2;
        zOff = (rng() - 0.5) * radius * 0.32;
        armNorm = clamp(0.45 + ht * 0.55, 0, 1);
        gradT = clamp(0.55 + ht * 0.45, 0, 1);
        whiteMix = rng() > 0.86 ? 0.35 : 0.06;
        size = 1.28 + rng() * 1.35;
      } else {
        const useFirst = k % 2 === 0;
        const scR = useFirst ? subCenterR : subCenter2R;
        const scA = useFirst ? subCenterA : subCenter2A;
        const subU = Math.pow(rng(), 1.4) * radius * 0.22;
        const subTh = rng() * Math.PI * 2;
        const px = Math.cos(scA) * scR + Math.cos(subTh) * subU;
        const py = Math.sin(scA) * scR + Math.sin(subTh) * subU;
        orbR = Math.hypot(px, py);
        orbA = Math.atan2(py, px);
        zOff = (rng() - 0.5) * radius * 0.14;
        armNorm = 0.92;
        gradT = 0.72 + rng() * 0.28;
        whiteMix = 0.38;
        size = 1.75 + rng() * 1.45;
      }
    }

    const speedMag = 0.14 + 0.32 / Math.max(orbR / Math.max(radius, 1.0) + 0.30, 0.30);
    const orbSpeed = spinSign * speedMag * 0.42;

    const rBase = lerp(rCore, rOuter, gradT);
    const gBase = lerp(gCore, gOuter, gradT);
    const bBase = lerp(bCore, bOuter, gradT);

    onParticle({
      orbR,
      orbA,
      orbSpeed,
      zOff,
      armNorm,
      tiltX: tilt[0],
      tiltY: tilt[1],
      tiltZ: tilt[2],
      rCol: lerp(rBase, 1.0, whiteMix),
      gCol: lerp(gBase, 0.99, whiteMix),
      bCol: lerp(bBase, 0.97, whiteMix),
      size,
      s0: rng(),
      s1: rng(),
      s2: rng(),
    });
  }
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

  vec3 rotateDisk3D(vec3 p, vec3 tilt) {
    float cz = cos(tilt.z);
    float sz = sin(tilt.z);
    vec3 p0 = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);

    float cx = cos(tilt.x);
    float sx = sin(tilt.x);
    vec3 p1 = vec3(p0.x, p0.y * cx - p0.z * sx, p0.y * sx + p0.z * cx);

    float cy = cos(tilt.y);
    float sy = sin(tilt.y);
    return vec3(p1.x * cy + p1.z * sy, p1.y, -p1.x * sy + p1.z * cy);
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
        float waveR = 4.6 * radiusScale + age * 13.0;
        float band = exp(-pow(dist - age * 7.5, 2.0) / (28.0 * radiusScale * radiusScale));
        float core = exp(-(dist * dist) / (waveR * waveR * 0.72));
        float decay = exp(-age * 2.05);
        float w = (core * 0.85 + band * 0.45) * decay * strength;
        if (w > 0.002) {
          vec2 dir = dist > 0.001 ? delta / dist : vec2(0.0, 1.0);
          vec2 tang = vec2(-dir.y, dir.x);
          disp.xy += dir * (w * 8.2) + tang * (w * 3.6);
          disp.z += w * 4.8;
          energy += w;
        }
      }
    }

    if (pointerActive > 0.005) {
      vec2 pd = worldPos.xy - pointerWorld;
      float pDist = length(pd);
      float pRad = 8.4 * radiusScale;
      float pFall = exp(-(pDist * pDist) / (pRad * pRad)) * pointerActive;
      if (pFall > 0.002) {
        vec2 dir = pDist > 0.001 ? pd / pDist : vec2(0.0, 1.0);
        disp.xy += dir * (pFall * 5.6) + pointerVel * (pFall * 0.045);
        disp.z += pFall * 3.4;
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
    float innerHalo = exp(-d * d * 4.2);
    float outerRim = exp(-pow(d - 0.44, 2.0) * 11.0) * 0.55;
    float breathe = 0.92 + 0.08 * sin(uTime * 1.3);

    float actFade = (1.0 - smoothstep(0.0, 0.65, uBlast)) * (1.0 - uCollapse) * (1.0 - uBang);
    float alpha = (innerHalo * 0.08 + outerRim * 0.14) * edgeMask * breathe * uFadeIn * actFade;
    if (alpha <= 0.003) discard;

    vec3 warmGold = vec3(1.0, 0.82, 0.48);
    vec3 champagne = vec3(1.0, 0.92, 0.76);
    vec3 col = mix(warmGold, champagne, innerHalo * 0.40);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.24));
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
    float breath = sin(uTime * 1.15 + position.y * 0.075 + phase * 0.25);
    vec3 pos = position;
    pos.x += cos(uTime * 0.8 + phase) * 0.08 * (1.0 - aLuma * 0.5);
    pos.y += breath * 0.18;
    pos.z += sin(uTime * 1.1 + phase) * 0.24;

    // Cursor impulse trail disintegration + smooth elastic spring-back
    vec4 imp = evalImpulses(pos, uPointerWorld, uPointerVel, uPointerActive, uImpulses, 1.15);
    float dispEnergy = imp.w;
    if (dispEnergy > 0.002) {
      vec3 cTurb = curlField(pos * 0.095 + vec3(uTime * 0.75, aSeed.y * 4.0, 0.0));
      pos += imp.xyz * (0.90 + aSeed.z * 0.68) + cTurb * (dispEnergy * 2.25);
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
      float speed = 28.0 + aSeed.y * 48.0 + aLuma * 20.0;
      float zBurst = (aSeed.z - 0.42) * 46.0;
      blastPos = pos + vec3(rotDir * speed * bEase, zBurst * bEase) + curlVel * (15.0 * sin(uBlast * 2.4));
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

    // Clamp resting portrait colors <= 0.82 so NormalBlending stays razor-sharp without bloom blowout
    vec3 emberGold = vec3(0.95, 0.78, 0.38);
    vec3 emberAmber = vec3(0.96, 0.52, 0.18);
    vec3 emberCyan = vec3(0.30, 0.88, 0.96);
    vec3 emberPick = aSeed.y < 0.46 ? emberGold : (aSeed.y < 0.78 ? emberAmber : emberCyan);
    float sparkMix = smoothstep(0.06, 0.85, dispEnergy);
    vec3 dispCol = mix(aColor, emberPick, sparkMix * 0.72);
    float emberMix = clamp(uBlast * 1.25, 0.0, 1.0);
    vec3 finalCol = mix(dispCol, mix(emberPick, vec3(1.0, 0.95, 0.86), 0.30), emberMix);
    finalCol = mix(finalCol, vec3(1.0, 0.97, 0.88), uCollapse * 0.80);

    float twinkle = 0.92 + 0.08 * sin(uTime * 2.1 + phase);
    float lumaBoost = pow(clamp(aLuma, 0.0, 1.0), 0.84);
    float baseAlpha = clamp((0.34 + lumaBoost * 0.56) * aVig * twinkle * uFadeIn, 0.0, 0.94);
    float emberAlpha = mix(baseAlpha, clamp((0.52 + aLuma * 0.42) * (0.45 + 0.55 * aVig), 0.0, 0.94), emberMix);
    float bangFade = 1.0 - smoothstep(0.12, 0.88, uBang);
    vAlpha = emberAlpha * bangFade;
    vColor = finalCol;
    vEmber = clamp(sparkMix * 0.65 + uBlast * 0.65 + uCollapse * 0.75, 0.0, 1.0);

    vec4 mvPos = modelViewMatrix * vec4(simPos, 1.0);
    float dist = max(-mvPos.z, 12.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.4);
    float sizeBoost = 1.0 + sparkMix * 0.40 + uBlast * 0.45 - uCollapse * 0.25 + uBang * 0.55;
    gl_PointSize = clamp(aSize * scale * sizeBoost * uPixelRatio, 1.35 * uPixelRatio, 10.5 * uPixelRatio);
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
    float disc = exp(-d * d * 5.2);
    float core = exp(-d * d * 12.0);
    // Clamp resting luminance well below bloom blowout; only active hover/blast sparks brighten
    vec3 restingCol = clamp(vColor * (0.92 + core * 0.10), 0.0, 0.84);
    vec3 sparkCol = clamp(mix(vColor, vec3(1.0, 0.96, 0.88), core * 0.35), 0.0, 1.08);
    vec3 col = mix(restingCol, sparkCol, vEmber);
    float alpha = clamp((disc * 0.92 + core * 0.28) * vAlpha, 0.0, 0.95);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// 20 Labeled Morphologically Diverse Identity Galaxies Shader
const IDENTITY_GALAXY_VERTEX_SHADER = /* glsl */ `
  attribute float aClusterIdx;
  attribute float aOrbitRadius;
  attribute float aOrbitAngle;
  attribute float aOrbitSpeed;
  attribute float aZOff;
  attribute float aArmNorm;
  attribute vec3 aTilt;
  attribute vec3 aColor;
  attribute vec3 aSeed;
  attribute float aSize;

  uniform vec3 uClusterAnchors[${IDENTITY_GALAXY_COUNT}];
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
    int cIdx = int(clamp(aClusterIdx + 0.5, 0.0, float(${IDENTITY_GALAXY_COUNT - 1})));
    vec3 anchor = uClusterAnchors[0];
    for (int k = 0; k < ${IDENTITY_GALAXY_COUNT}; k++) {
      if (k == cIdx) anchor = uClusterAnchors[k];
    }

    float spinSign = aOrbitSpeed >= 0.0 ? 1.0 : -1.0;
    float ang = aOrbitAngle + uTime * aOrbitSpeed;
    float r = aOrbitRadius;

    if (uBlast > 0.0005) {
      float bUnwind = pow(uBlast, 1.15);
      ang += spinSign * bUnwind * (3.6 + aArmNorm * 4.8);
      r *= 1.0 + bUnwind * (0.85 + aArmNorm * 1.55);
    }

    vec3 localPos = vec3(
      cos(ang) * r,
      sin(ang) * r,
      aZOff + sin(uTime * 1.1 + aSeed.z * 6.283) * 0.16
    );
    vec3 worldPos = anchor + rotateDisk3D(localPos, aTilt);

    vec4 imp = evalImpulses(worldPos, uPointerWorld, uPointerVel, uPointerActive, uImpulses, 1.45);
    if (imp.w > 0.002) {
      vec3 cTurb = curlField(worldPos * 0.09 + vec3(uTime * 0.7, aSeed.y * 3.0, 0.0));
      worldPos += imp.xyz * (1.10 + aSeed.z * 0.55) + cTurb * (imp.w * 2.2);
    }

    if (uBlast > 0.0005) {
      vec3 cTurb = curlField(worldPos * 0.075 + vec3(uTime * 0.75, aClusterIdx * 0.5, 0.0));
      vec2 outDir = length(anchor.xy) > 0.05 ? normalize(anchor.xy) : vec2(1.0, 0.0);
      vec2 spiralTang = vec2(-outDir.y, outDir.x);
      float riverArc = sin(uBlast * 2.35);
      float streamOffset = (0.35 + aArmNorm * 1.15) * uBlast;
      worldPos += vec3(
        (outDir * (10.0 + aSeed.y * 8.0) + spiralTang * (24.0 + aSeed.x * 16.0)) * streamOffset,
        (aSeed.z - 0.5) * 18.0 * uBlast
      ) + cTurb * (8.0 * riverArc);
    }

    if (uCollapse > 0.0005) {
      float cEase = pow(uCollapse, 1.52);
      float sAng = cEase * (5.2 + aArmNorm * 2.6 + aSeed.x * 2.2);
      float cs = cos(sAng);
      float sn = sin(sAng);
      vec3 swirled = vec3(
        worldPos.x * cs - worldPos.y * sn,
        worldPos.x * sn + worldPos.y * cs,
        worldPos.z * (1.0 - cEase * 0.88)
      );
      worldPos = mix(swirled, vec3(0.0), cEase);
    }

    if (uBang > 0.0005) {
      float phi = aSeed.x * 6.2831853;
      float cosT = aSeed.y * 2.0 - 1.0;
      float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
      vec3 dir3 = vec3(sinT * cos(phi), cosT, sinT * sin(phi) * 0.7);
      worldPos += dir3 * ((46.0 + aSeed.z * 102.0) * pow(uBang, 0.62));
    }

    float depthFade = clamp(0.76 + (anchor.z + 22.0) * 0.012, 0.54, 1.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * 2.1 + aSeed.x * 12.566);
    float bangFade = 1.0 - smoothstep(0.16, 0.92, uBang);
    vAlpha = clamp((0.82 + imp.w * 0.25) * depthFade * twinkle * bangFade, 0.0, 1.0);
    vColor = mix(
      aColor,
      vec3(1.0, 0.96, 0.84),
      clamp(uCollapse * 0.86 + uBlast * 0.28 + imp.w * 0.28, 0.0, 1.0)
    );

    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    float dist = max(-mvPos.z, 12.0);
    float scale = clamp(uRefDist / dist, 0.48, 2.4);
    gl_PointSize = clamp(aSize * scale * (1.0 + imp.w * 0.38 + uBlast * 0.25) * uPixelRatio, 1.3 * uPixelRatio, 13.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// 15 Unlabeled Distant Hubble Background Galaxies Shader
const BG_GALAXY_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aGalaxyCenter;
  attribute float aOrbitRadius;
  attribute float aOrbitAngle;
  attribute float aOrbitSpeed;
  attribute float aZOff;
  attribute float aArmNorm;
  attribute vec3 aTilt;
  attribute vec3 aColor;
  attribute vec3 aSeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRefDist;
  uniform vec2 uPointerWorld;
  uniform float uPointerActive;
  uniform float uBlast;
  uniform float uCollapse;
  uniform float uBang;

  varying vec3 vColor;
  varying float vAlpha;

  ${GLSL_NOISE_AND_IMPULSE}

  void main() {
    float spinSign = aOrbitSpeed >= 0.0 ? 1.0 : -1.0;
    float ang = aOrbitAngle + uTime * aOrbitSpeed;
    float r = aOrbitRadius;
    if (uBlast > 0.0005) {
      ang += spinSign * uBlast * (2.8 + aArmNorm * 3.4);
      r *= 1.0 + uBlast * 0.65;
    }

    vec3 localPos = vec3(cos(ang) * r, sin(ang) * r, aZOff);
    float parallax = uPointerActive * (abs(aGalaxyCenter.z) * 0.045);
    vec3 worldPos = aGalaxyCenter + rotateDisk3D(localPos, aTilt);
    worldPos.x -= clamp(uPointerWorld.x / 100.0, -1.0, 1.0) * parallax;
    worldPos.y -= clamp(uPointerWorld.y / 68.0, -1.0, 1.0) * parallax;

    if (uCollapse > 0.0005) {
      float cEase = pow(uCollapse, 1.65);
      float sAng = cEase * 4.4;
      float cs = cos(sAng);
      float sn = sin(sAng);
      vec3 swirled = vec3(
        worldPos.x * cs - worldPos.y * sn,
        worldPos.x * sn + worldPos.y * cs,
        worldPos.z * (1.0 - cEase * 0.90)
      );
      worldPos = mix(swirled, vec3(0.0), cEase);
    }
    if (uBang > 0.0005) {
      float phi = aSeed.x * 6.2831853;
      float cosT = aSeed.y * 2.0 - 1.0;
      float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
      worldPos += vec3(sinT * cos(phi), cosT, sinT * sin(phi) * 0.7) * (95.0 * pow(uBang, 0.65));
    }

    float twinkle = 0.74 + 0.26 * sin(uTime * 1.4 + aSeed.x * 12.566);
    float bangFade = 1.0 - smoothstep(0.18, 0.90, uBang);
    vAlpha = clamp((0.36 + (1.0 - aArmNorm) * 0.22) * twinkle * bangFade, 0.0, 0.62);
    vColor = mix(aColor, vec3(1.0, 0.95, 0.84), uCollapse * 0.75);

    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    float dist = max(-mvPos.z, 20.0);
    float scale = clamp(uRefDist / dist, 0.38, 1.6);
    gl_PointSize = clamp(aSize * scale * uPixelRatio, 1.1 * uPixelRatio, 8.5 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const GALAXY_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float core = exp(-d * d * 18.0);
    float halo = exp(-d * d * 3.8) * 0.50;
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.68);
    float alpha = clamp((core + halo) * vAlpha, 0.0, 0.92);
    if (alpha <= 0.004) discard;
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
    vAlpha = clamp((aAlpha + dispEnergy * 0.42) * twinkle * bangFade, 0.0, 1.0);
    vec3 sparkCol = aSeed.z > 0.5 ? vec3(1.0, 0.85, 0.48) : vec3(0.42, 0.92, 1.0);
    vColor = mix(aColor, sparkCol, clamp(dispEnergy * 0.62 + uCollapse * 0.5, 0.0, 1.0));

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 18.0);
    float scale = clamp(uRefDist / dist, 0.55, 2.2);
    gl_PointSize = clamp(aSize * scale * (1.0 + dispEnergy * 0.72) * uPixelRatio, 1.2 * uPixelRatio, 10.0 * uPixelRatio);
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
    float alpha = clamp((core + halo) * vAlpha, 0.0, 0.92);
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
/*  2D Canvas Helpers & Volumetric Galaxy Nebula Textures                     */
/* -------------------------------------------------------------------------- */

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

function createNebulaCoreTexture(THREE, coreRgb, outerRgb, disposables) {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const half = S * 0.5;
  const [cr, cg, cb] = coreRgb;
  const [or, og, ob] = outerRgb;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 253, 246, 0.94)');
  grad.addColorStop(0.14, `rgba(${cr}, ${cg}, ${cb}, 0.72)`);
  grad.addColorStop(0.36, `rgba(${or}, ${og}, ${ob}, 0.24)`);
  grad.addColorStop(0.66, `rgba(${or}, ${og}, ${ob}, 0.06)`);
  grad.addColorStop(0.86, `rgba(${or}, ${og}, ${ob}, 0)`);
  grad.addColorStop(1.0, `rgba(${or}, ${og}, ${ob}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

function createVolumetricNebulaTexture(THREE, coreRgb, outerRgb, seedRng, disposables) {
  const S = 192;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const half = S * 0.5;
  const [cr, cg, cb] = coreRgb;
  const [or, og, ob] = outerRgb;

  // Soft base cosmic cloud body fading smoothly to 0 before edge
  const baseGrad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.84);
  baseGrad.addColorStop(0.0, `rgba(${cr}, ${cg}, ${cb}, 0.34)`);
  baseGrad.addColorStop(0.45, `rgba(${or}, ${og}, ${ob}, 0.16)`);
  baseGrad.addColorStop(0.80, `rgba(${or}, ${og}, ${ob}, 0.03)`);
  baseGrad.addColorStop(1.0, `rgba(${or}, ${og}, ${ob}, 0)`);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // Offset organic cloud lobes inside safe radius so galaxies sit in volumetric nebula wisps
  for (let l = 0; l < 4; l += 1) {
    const a = (l / 4) * Math.PI * 2 + seedRng() * 0.8;
    const dist = half * (0.12 + seedRng() * 0.14);
    const lx = half + Math.cos(a) * dist;
    const ly = half + Math.sin(a) * dist;
    const lr = half * (0.38 + seedRng() * 0.14);
    const rgb = l % 2 === 0 ? outerRgb : coreRgb;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    lg.addColorStop(0.0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.18)`);
    lg.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.05)`);
    lg.addColorStop(1.0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, S, S);
  }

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

  let bangPhase = 'origin';
  let bangElapsed = 0;
  let peakFired = false;
  let completeFired = false;
  let fovOffset = 0;
  let bloomBoost = 0;
  let fadeInProgress = 0;

  const pointerWorld = new THREE.Vector2(0, 0);
  const pointerVel = new THREE.Vector2(0, 0);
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

  const sharedUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: getDpr() },
    uRefDist: { value: 146 },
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

  const auraGeo = new THREE.PlaneGeometry(122, 122);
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
  auraMesh.position.set(0, PORTRAIT_Y_OFFSET, -6);
  auraMesh.renderOrder = 1;
  originGroup.add(auraMesh);
  disposables.push(auraGeo, auraMat);

  /* ------------------------------------------------------------------------ */
  /*  2. Enlarged Center Particle Portrait (NormalBlending, Clamped Glow)     */
  /* ------------------------------------------------------------------------ */

  let portraitPoints = null;
  let portraitGeo = null;
  let portraitMat = null;

  function buildPortraitFromImage(img) {
    if (disposed) return;
    const natW = Math.max(img.naturalWidth || img.width || 662, 1);
    const natH = Math.max(img.naturalHeight || img.height || 732, 1);
    const aspect = natW / natH;

    const sampleH = 394;
    const sampleW = Math.round(sampleH * aspect);
    const offCanvas = document.createElement('canvas');
    offCanvas.width = sampleW;
    offCanvas.height = sampleH;
    const ctx = offCanvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, sampleW, sampleH);
    ctx.drawImage(img, 0, 0, sampleW, sampleH);

    const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
    const worldH = 84.0;
    const worldW = worldH * aspect;

    const posList = [];
    const colList = [];
    const lumaList = [];
    const vigList = [];
    const seedList = [];
    const sizeList = [];

    for (let py = 0; py < sampleH; py += 1) {
      const ny = 1 - (py / (sampleH - 1)) * 2;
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

        const nx = (px / (sampleW - 1)) * 2 - 1;
        const ellipD = Math.hypot(nx * 0.96, (ny - 0.04) * 0.92);
        const ellipFade = smoothstep(1.03, 0.68, ellipD);
        const sideFade = smoothstep(0.99, 0.78, Math.abs(nx));
        const vig = ellipFade * bottomFade * sideFade * a;
        if (vig <= 0.02) continue;

        const jx = (rng() - 0.5) * 0.045;
        const jy = (rng() - 0.5) * 0.045;
        const jz = (rng() - 0.5) * 0.14;

        const wx = nx * (worldW * 0.5) + jx;
        const wy = ny * (worldH * 0.5) + PORTRAIT_Y_OFFSET + jy;
        const wz = (luma - 0.35) * 8.2 + jz;

        const rimBoost = smoothstep(0.56, 0.98, luma);
        const shadowCool = 1.0 - smoothstep(0.04, 0.34, luma);
        const baseLum = Math.pow(luma, 0.86);
        const cr = clamp(baseLum * (0.86 + rimBoost * 0.08 - shadowCool * 0.05), 0.08, 0.82);
        const cg = clamp(baseLum * (0.85 + rimBoost * 0.04), 0.08, 0.80);
        const cb = clamp(baseLum * (0.83 - rimBoost * 0.06 + shadowCool * 0.06), 0.08, 0.78);

        posList.push(wx, wy, wz);
        colList.push(cr, cg, cb);
        lumaList.push(luma);
        vigList.push(vig);
        seedList.push(rng(), rng(), rng());
        sizeList.push(1.55 + luma * 1.55);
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
      blending: THREE.NormalBlending,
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
  /*  3. 20 Dense Morphologically Diverse Identity Galaxies + Volumetric Nebula*/
  /* ------------------------------------------------------------------------ */

  const clusterGroups = [];
  const clusterSprites = [];

  const glIdxArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glRadArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glAngArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glSpdArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glZArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glArmArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glTiltArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES * 3);
  const glColArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES * 3);
  const glSeedArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES * 3);
  const glSizeArr = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES);
  const glDummyPos = new Float32Array(TOTAL_IDENTITY_GALAXY_PARTICLES * 3);

  let gCursor = 0;

  for (let i = 0; i < IDENTITY_GALAXY_COUNT; i += 1) {
    const cfg = CLUSTER_CONFIGS[i];
    const cGroup = new THREE.Group();
    cGroup.position.copy(clusterAnchors[i]);
    originGroup.add(cGroup);
    clusterGroups.push(cGroup);

    // Volumetric soft cosmic nebula cloud behind each galaxy core
    const volTex = createVolumetricNebulaTexture(THREE, cfg.coreRgb, cfg.outerRgb, rng, disposables);
    const nebMat = new THREE.SpriteMaterial({
      map: volTex,
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nebSprite = new THREE.Sprite(nebMat);
    const nebBaseScale = cfg.radius * 2.25;
    nebSprite.scale.setScalar(nebBaseScale);
    nebSprite.renderOrder = 2;
    cGroup.add(nebSprite);
    disposables.push(nebMat);

    // Inner bright galactic core glow sprite
    const coreTex = createNebulaCoreTexture(THREE, cfg.coreRgb, cfg.outerRgb, disposables);
    const spMat = new THREE.SpriteMaterial({
      map: coreTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spMat);
    const baseScale = cfg.radius * 1.15;
    sprite.scale.setScalar(baseScale);
    sprite.renderOrder = 3;
    cGroup.add(sprite);
    disposables.push(spMat);

    clusterSprites.push({
      sprite,
      mat: spMat,
      baseScale,
      nebSprite,
      nebMat,
      nebBaseScale,
    });

    const spinSign = i % 2 === 0 ? 1 : -1;
    populateMorphologyGalaxyParticles({
      count: cfg.particleCount,
      radius: cfg.radius,
      arms: cfg.arms,
      morphology: cfg.morphology,
      coreRgb: cfg.coreRgb,
      outerRgb: cfg.outerRgb,
      tilt: cfg.tilt,
      spinSign,
      rng,
      onParticle: (p) => {
        glIdxArr[gCursor] = i;
        glRadArr[gCursor] = p.orbR;
        glAngArr[gCursor] = p.orbA;
        glSpdArr[gCursor] = p.orbSpeed;
        glZArr[gCursor] = p.zOff;
        glArmArr[gCursor] = p.armNorm;
        glTiltArr[gCursor * 3] = p.tiltX;
        glTiltArr[gCursor * 3 + 1] = p.tiltY;
        glTiltArr[gCursor * 3 + 2] = p.tiltZ;
        glColArr[gCursor * 3] = p.rCol;
        glColArr[gCursor * 3 + 1] = p.gCol;
        glColArr[gCursor * 3 + 2] = p.bCol;
        glSeedArr[gCursor * 3] = p.s0;
        glSeedArr[gCursor * 3 + 1] = p.s1;
        glSeedArr[gCursor * 3 + 2] = p.s2;
        glSizeArr[gCursor] = p.size;
        gCursor += 1;
      },
    });
  }

  const galaxyGeo = new THREE.BufferGeometry();
  galaxyGeo.setAttribute('position', new THREE.BufferAttribute(glDummyPos, 3));
  galaxyGeo.setAttribute('aClusterIdx', new THREE.BufferAttribute(glIdxArr, 1));
  galaxyGeo.setAttribute('aOrbitRadius', new THREE.BufferAttribute(glRadArr, 1));
  galaxyGeo.setAttribute('aOrbitAngle', new THREE.BufferAttribute(glAngArr, 1));
  galaxyGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(glSpdArr, 1));
  galaxyGeo.setAttribute('aZOff', new THREE.BufferAttribute(glZArr, 1));
  galaxyGeo.setAttribute('aArmNorm', new THREE.BufferAttribute(glArmArr, 1));
  galaxyGeo.setAttribute('aTilt', new THREE.BufferAttribute(glTiltArr, 3));
  galaxyGeo.setAttribute('aColor', new THREE.BufferAttribute(glColArr, 3));
  galaxyGeo.setAttribute('aSeed', new THREE.BufferAttribute(glSeedArr, 3));
  galaxyGeo.setAttribute('aSize', new THREE.BufferAttribute(glSizeArr, 1));

  const galaxyMat = new THREE.ShaderMaterial({
    vertexShader: IDENTITY_GALAXY_VERTEX_SHADER,
    fragmentShader: GALAXY_FRAGMENT_SHADER,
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

  const identityGalaxyPoints = new THREE.Points(galaxyGeo, galaxyMat);
  identityGalaxyPoints.frustumCulled = false;
  identityGalaxyPoints.renderOrder = 5;
  originGroup.add(identityGalaxyPoints);
  disposables.push(galaxyGeo, galaxyMat);

  /* ------------------------------------------------------------------------ */
  /*  4. 15 Unlabeled Distant Deep-Space Hubble Galaxies                      */
  /* ------------------------------------------------------------------------ */

  const BG_PALETTES = [
    [[165, 225, 255], [75, 115, 255]],
    [[255, 215, 145], [240, 120, 48]],
    [[238, 175, 255], [139, 92, 246]],
    [[145, 248, 220], [20, 184, 166]],
    [[255, 175, 195], [225, 29, 72]],
  ];

  const BG_MORPHOLOGIES = ['spiral', 'barred-spiral', 'edge-on', 'elliptical'];

  const bgGalaxyConfigs = [
    [-118, 56, -54], [120, 54, -58], [-104, -58, -50], [108, -56, -52],
    [-42, 66, -64], [42, 64, -60], [0, 72, -76], [0, -68, -70],
    [-128, -8, -46], [126, -6, -48], [-64, 30, -74], [64, -30, -72],
    [-70, -64, -56], [68, 62, -60], [-24, -62, -80],
  ];

  const bgTotalPts = BG_GALAXY_COUNT * PARTICLES_PER_BG_GALAXY;
  const bgCenArr = new Float32Array(bgTotalPts * 3);
  const bgRadArr = new Float32Array(bgTotalPts);
  const bgAngArr = new Float32Array(bgTotalPts);
  const bgSpdArr = new Float32Array(bgTotalPts);
  const bgZArr = new Float32Array(bgTotalPts);
  const bgArmArr = new Float32Array(bgTotalPts);
  const bgTiltArr = new Float32Array(bgTotalPts * 3);
  const bgColArr = new Float32Array(bgTotalPts * 3);
  const bgSeedArr = new Float32Array(bgTotalPts * 3);
  const bgSizeArr = new Float32Array(bgTotalPts);
  const bgDummyPos = new Float32Array(bgTotalPts * 3);
  const bgSprites = [];

  let bgCursor = 0;

  for (let i = 0; i < BG_GALAXY_COUNT; i += 1) {
    const [gx, gy, gz] = bgGalaxyConfigs[i];
    const [cRgb, oRgb] = BG_PALETTES[i % BG_PALETTES.length];
    const morph = BG_MORPHOLOGIES[i % BG_MORPHOLOGIES.length];
    const rad = 6.5 + rng() * 3.8;
    const arms = i % 3 === 0 ? 3 : 2;
    const tilt = morph === 'edge-on'
      ? [1.26 + rng() * 0.16, (rng() - 0.5) * 0.8, (rng() - 0.5) * 1.1]
      : [(rng() > 0.5 ? 1 : -1) * (0.45 + rng() * 0.72), (rng() - 0.5) * 0.9, (rng() - 0.5) * 1.2];
    const spinSign = i % 2 === 0 ? 1 : -1;

    const coreTex = createVolumetricNebulaTexture(THREE, cRgb, oRgb, rng, disposables);
    const spMat = new THREE.SpriteMaterial({
      map: coreTex,
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spMat);
    sprite.position.set(gx, gy, gz);
    sprite.scale.setScalar(rad * 1.9);
    sprite.renderOrder = 1;
    originGroup.add(sprite);
    bgSprites.push({ sprite, mat: spMat, baseScale: rad * 1.9, baseX: gx, baseY: gy, baseZ: gz });
    disposables.push(spMat);

    populateMorphologyGalaxyParticles({
      count: PARTICLES_PER_BG_GALAXY,
      radius: rad,
      arms,
      morphology: morph,
      coreRgb: cRgb,
      outerRgb: oRgb,
      tilt,
      spinSign,
      rng,
      onParticle: (p) => {
        bgCenArr[bgCursor * 3] = gx;
        bgCenArr[bgCursor * 3 + 1] = gy;
        bgCenArr[bgCursor * 3 + 2] = gz;
        bgRadArr[bgCursor] = p.orbR;
        bgAngArr[bgCursor] = p.orbA;
        bgSpdArr[bgCursor] = p.orbSpeed * 0.75;
        bgZArr[bgCursor] = p.zOff;
        bgArmArr[bgCursor] = p.armNorm;
        bgTiltArr[bgCursor * 3] = p.tiltX;
        bgTiltArr[bgCursor * 3 + 1] = p.tiltY;
        bgTiltArr[bgCursor * 3 + 2] = p.tiltZ;
        bgColArr[bgCursor * 3] = p.rCol;
        bgColArr[bgCursor * 3 + 1] = p.gCol;
        bgColArr[bgCursor * 3 + 2] = p.bCol;
        bgSeedArr[bgCursor * 3] = p.s0;
        bgSeedArr[bgCursor * 3 + 1] = p.s1;
        bgSeedArr[bgCursor * 3 + 2] = p.s2;
        bgSizeArr[bgCursor] = p.size * 0.88;
        bgCursor += 1;
      },
    });
  }

  const bgGalGeo = new THREE.BufferGeometry();
  bgGalGeo.setAttribute('position', new THREE.BufferAttribute(bgDummyPos, 3));
  bgGalGeo.setAttribute('aGalaxyCenter', new THREE.BufferAttribute(bgCenArr, 3));
  bgGalGeo.setAttribute('aOrbitRadius', new THREE.BufferAttribute(bgRadArr, 1));
  bgGalGeo.setAttribute('aOrbitAngle', new THREE.BufferAttribute(bgAngArr, 1));
  bgGalGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(bgSpdArr, 1));
  bgGalGeo.setAttribute('aZOff', new THREE.BufferAttribute(bgZArr, 1));
  bgGalGeo.setAttribute('aArmNorm', new THREE.BufferAttribute(bgArmArr, 1));
  bgGalGeo.setAttribute('aTilt', new THREE.BufferAttribute(bgTiltArr, 3));
  bgGalGeo.setAttribute('aColor', new THREE.BufferAttribute(bgColArr, 3));
  bgGalGeo.setAttribute('aSeed', new THREE.BufferAttribute(bgSeedArr, 3));
  bgGalGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSizeArr, 1));

  const bgGalMat = new THREE.ShaderMaterial({
    vertexShader: BG_GALAXY_VERTEX_SHADER,
    fragmentShader: GALAXY_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uRefDist: sharedUniforms.uRefDist,
      uPointerWorld: sharedUniforms.uPointerWorld,
      uPointerActive: sharedUniforms.uPointerActive,
      uBlast: sharedUniforms.uBlast,
      uCollapse: sharedUniforms.uCollapse,
      uBang: sharedUniforms.uBang,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const bgGalaxyPoints = new THREE.Points(bgGalGeo, bgGalMat);
  bgGalaxyPoints.frustumCulled = false;
  bgGalaxyPoints.renderOrder = 2;
  originGroup.add(bgGalaxyPoints);
  disposables.push(bgGalGeo, bgGalMat);

  /* ------------------------------------------------------------------------ */
  /*  5. Ambient Viewport Stardust (~2,400 Points reacting everywhere)        */
  /* ------------------------------------------------------------------------ */

  const ambPos = new Float32Array(AMBIENT_STARDUST_COUNT * 3);
  const ambCol = new Float32Array(AMBIENT_STARDUST_COUNT * 3);
  const ambSize = new Float32Array(AMBIENT_STARDUST_COUNT);
  const ambAlpha = new Float32Array(AMBIENT_STARDUST_COUNT);
  const ambSeed = new Float32Array(AMBIENT_STARDUST_COUNT * 3);

  for (let i = 0; i < AMBIENT_STARDUST_COUNT; i += 1) {
    ambPos[i * 3] = (rng() - 0.5) * 265;
    ambPos[i * 3 + 1] = (rng() - 0.5) * 220;
    ambPos[i * 3 + 2] = -48 + rng() * 72;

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

    ambSize[i] = 1.45 + Math.pow(rng(), 1.8) * 3.0;
    ambAlpha[i] = 0.16 + rng() * 0.46;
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
  /*  6. Act 1 Singularity Core, Volumetric Shockwave Ring & 3,500 Embers     */
  /* ------------------------------------------------------------------------ */

  const singGeo = new THREE.PlaneGeometry(58, 58);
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

  const shockGeo = new THREE.PlaneGeometry(250, 250);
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
  /*  7. Public Controller Methods                                            */
  /* ------------------------------------------------------------------------ */

  function getCameraPose(width = 1440, height = 900) {
    const w = Math.max(width || 1440, 1);
    const h = Math.max(height || 900, 1);
    const aspect = w / h;
    const compactT = getCompactFactor(w, h);
    const baseZ = lerp(146, 264, compactT);
    const aspectPad = aspect < 0.48 ? (0.48 - aspect) * 98 : 0;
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
          clamp(0.45 + dist * 0.14, 0.45, 2.2),
        );
        impulseWriteIdx = (impulseWriteIdx + 1) % IMPULSE_SLOTS;
        prevPointerX = wx;
        prevPointerY = wy;
      }
    } else {
      impulseBuffer[impulseWriteIdx].set(wx, wy, 0.0, 0.70);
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

    const parallaxX = pointerActive * clamp(pointerWorld.x / 96, -1, 1);
    const parallaxY = pointerActive * clamp(pointerWorld.y / 66, -1, 1);
    const clusterFade = (1.0 - smoothstep(0.0, 0.55, uBlast)) * (1.0 - uCollapse) * (1.0 - uBang);

    for (let i = 0; i < IDENTITY_GALAXY_COUNT; i += 1) {
      const cfg = CLUSTER_CONFIGS[i];
      const baseX = lerp(cfg.desktop[0], cfg.mobile[0], compactT);
      const baseY = lerp(cfg.desktop[1], cfg.mobile[1], compactT);
      const baseZ = lerp(cfg.desktop[2], cfg.mobile[2], compactT);

      const floatX = Math.sin(elapsed * 0.58 + cfg.phase) * 0.80;
      const floatY = Math.cos(elapsed * 0.68 + cfg.phase * 1.3) * 0.95;
      const floatZ = Math.sin(elapsed * 0.46 + cfg.phase * 0.7) * 1.15;

      const depthParallax = (baseZ + 22) * 0.095;
      let cx = baseX + floatX - parallaxX * depthParallax;
      let cy = baseY + floatY - parallaxY * depthParallax;
      let cz = baseZ + floatZ;

      if (pointerActive > 0.01) {
        const dx = cx - pointerWorld.x;
        const dy = cy - pointerWorld.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 18.0 && dist > 0.01) {
          const push = Math.exp(-(dist * dist) / 72.0) * 3.8 * pointerActive;
          cx += (dx / dist) * push;
          cy += (dy / dist) * push;
        }
      }

      if (uCollapse > 0.001) {
        const cEase = Math.pow(uCollapse, 1.5);
        cx = lerp(cx, 0, cEase);
        cy = lerp(cy, 0, cEase);
        cz = lerp(cz, 0, cEase);
      }

      clusterAnchors[i].set(cx, cy, cz);
      clusterGroups[i].position.set(cx, cy, cz);
      clusterGroups[i].visible = clusterFade > 0.01;
      const cs = clusterSprites[i];
      cs.mat.opacity = 0.78 * clusterFade;
      cs.sprite.scale.setScalar(
        cs.baseScale * (0.94 + Math.sin(elapsed * 2.0 + cfg.phase) * 0.06) * (0.35 + 0.65 * clusterFade),
      );
      cs.nebMat.opacity = 0.30 * clusterFade;
      cs.nebSprite.scale.setScalar(cs.nebBaseScale * (0.35 + 0.65 * clusterFade));
    }

    const bgFade = (1.0 - smoothstep(0.0, 0.70, uBlast)) * (1.0 - uCollapse) * (1.0 - uBang);
    for (let i = 0; i < bgSprites.length; i += 1) {
      const b = bgSprites[i];
      const parallax = pointerActive * (Math.abs(b.baseZ) * 0.045);
      const sx = b.baseX - clamp(pointerWorld.x / 100, -1, 1) * parallax;
      const sy = b.baseY - clamp(pointerWorld.y / 68, -1, 1) * parallax;
      b.sprite.position.set(sx, sy, b.baseZ);
      b.sprite.visible = bgFade > 0.01;
      b.mat.opacity = 0.30 * bgFade;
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
      labelAlpha = 1.0 - smoothstep(0.0, 0.38, bangElapsed);
    } else if (bangPhase !== 'origin') {
      return;
    }
    if (labelAlpha <= 0.01) return;

    const isNarrow = w < 620;
    const placedBoxes = [];

    // Protect enlarged center portrait silhouette
    const pTL = projectWorldWithBasis(-32.5, 40.5, 0, basis, w, h);
    const pBR = projectWorldWithBasis(32.5, -34.5, 0, basis, w, h);
    if (pTL && pBR) {
      placedBoxes.push({
        x0: Math.min(pTL.sx, pBR.sx),
        y0: Math.min(pTL.sy, pBR.sy),
        x1: Math.max(pTL.sx, pBR.sx),
        y1: Math.max(pTL.sy, pBR.sy),
      });
    }

    // Protect bottom-center scroll cue and bottom-right Skip pill
    if (isNarrow) {
      placedBoxes.push({ x0: w * 0.5 - 155, y0: h - 102, x1: w * 0.5 + 155, y1: h });
      placedBoxes.push({ x0: w - 96, y0: h - 78, x1: w, y1: h });
    } else {
      placedBoxes.push({ x0: w * 0.5 - 155, y0: h - 72, x1: w * 0.5 + 155, y1: h });
      placedBoxes.push({ x0: w - 110, y0: h - 68, x1: w, y1: h });
    }

    // Sort front-to-back so foreground galaxies claim clean borderless typography slots first
    const indices = Array.from({ length: IDENTITY_GALAXY_COUNT }, (_, idx) => idx);
    indices.sort((a, b) => clusterAnchors[b].z - clusterAnchors[a].z);

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const marginX = isNarrow ? 10 : 16;
    const marginTop = isNarrow ? 10 : 12;
    const marginBot = isNarrow ? 104 : 62;

    for (let k = 0; k < indices.length; k += 1) {
      const i = indices[k];
      const cfg = CLUSTER_CONFIGS[i];
      const anchor = clusterAnchors[i];
      const pr = projectWorldWithBasis(anchor.x, anchor.y, anchor.z, basis, w, h);
      if (!pr) continue;

      const depthT = clamp((anchor.z + 22) / 36, 0, 1);
      const fontSize = isNarrow ? (depthT > 0.5 ? 10 : 9.5) : (depthT > 0.55 ? 12 : 10.5);
      ctx.font = `500 ${fontSize}px "IBM Plex Sans", system-ui, sans-serif`;

      const text = cfg.tagline;
      const tw = ctx.measureText(text).width;
      const pw = tw + 8;
      const ph = isNarrow ? 15 : 18;
      const gap = isNarrow ? 12 : 16;

      const candidates = [
        { x: pr.sx - pw * 0.5, y: pr.sy + gap },
        { x: pr.sx - pw * 0.5, y: pr.sy - ph - gap },
        { x: pr.sx + gap, y: pr.sy - ph * 0.5 },
        { x: pr.sx - pw - gap, y: pr.sy - ph * 0.5 },
        { x: pr.sx - pw * 0.5, y: pr.sy + gap + 12 },
        { x: pr.sx - pw * 0.5, y: pr.sy - ph - gap - 12 },
      ];

      let chosen = null;
      for (let c = 0; c < candidates.length; c += 1) {
        const candX = clamp(candidates[c].x, marginX, Math.max(marginX, w - marginX - pw));
        const candY = clamp(candidates[c].y, marginTop, Math.max(marginTop, h - marginBot - ph));
        const box = { x0: candX, y0: candY, x1: candX + pw, y1: candY + ph };
        if (!placedBoxes.some((b) => boxesOverlap(box, b, 4))) {
          chosen = box;
          break;
        }
      }
      if (!chosen) continue;
      placedBoxes.push(chosen);

      const hoverDist = pointerActive > 0.05
        ? Math.hypot(anchor.x - pointerWorld.x, anchor.y - pointerWorld.y)
        : 999;
      const isHovered = hoverDist < cfg.radius * 1.15;

      const depthAlpha = lerp(0.76, 0.98, depthT) * labelAlpha;
      const [r, g, b] = cfg.coreRgb;
      const textX = chosen.x0 + 4;
      const textY = chosen.y0 + ph * 0.5;

      // Clean borderless floating typography: dark shadow pass + soft color glow pass
      ctx.globalAlpha = depthAlpha;
      ctx.shadowColor = 'rgba(2, 5, 14, 0.96)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = isHovered ? '#ffffff' : 'rgba(238, 244, 255, 0.92)';
      ctx.fillText(text, textX, textY);

      ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${isHovered ? 0.92 : 0.36})`;
      ctx.shadowBlur = isHovered ? 14 : 6;
      ctx.shadowOffsetY = 0;
      ctx.fillText(text, textX, textY);
    }

    ctx.restore();
  }

  function getStats() {
    return {
      portraitReady,
      portraitParticleCount,
      identityClusterCount: IDENTITY_GALAXY_COUNT,
      galaxyParticleCount: TOTAL_IDENTITY_GALAXY_PARTICLES,
      bgGalaxyCount: BG_GALAXY_COUNT,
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

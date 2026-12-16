/**
 * The Systems Atlas - Swiss-Modernist Cartographic Engine & Fallback Renderer
 *
 * Pure ES module (zero external dependencies) providing:
 * 1. Deterministic atlas data normalization, camera framing choreography, and
 *    right-handed 3D perspective projection (shared with atlas-canvas.js).
 * 2. Crisp high-DPI Canvas2D 3D star atlas (createFallbackAtlasSky) used
 *    automatically when WebGL is unavailable, under prefers-reduced-motion,
 *    or if Three.js fails to load.
 * 3. Interactive Canvas2D single-constellation viewer (createFallbackConstellationViewer)
 *    for flagship case-study pages and the archive detail drawer.
 * 4. Pure deterministic SVG cartographic generator (renderAtlasStaticSVG).
 */

export const PALETTE = Object.freeze({
  canvas: '#03050c',
  canvasRgb: [3, 5, 12],
  surface: '#0A0D18',
  surfaceRgb: [10, 13, 24],
  ink: '#F3EFE6',
  inkRgb: [243, 239, 230],
  inkSoft: '#C2BDB3',
  inkSoftRgb: [194, 189, 179],
  ink2: '#C2BDB3',
  muted: '#7A8396',
  mutedRgb: [122, 131, 150],
  sepia: '#5D6678',
  sepiaRgb: [93, 102, 120],
  accent: '#E85B3F',
  accentRgb: [232, 91, 63],
  warmMetal: '#D9A45B',
  warmMetalRgb: [217, 164, 91],
  slateMetal: '#8B95A8',
  slateMetalRgb: [139, 149, 168],
  paper: '#03050c',
});

export function rotateDiskXY(px, py, pz, tiltX, tiltY) {
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const y1 = py * cosX - pz * sinX;
  const z1 = py * sinX + pz * cosX;
  const cosY = Math.cos(tiltY);
  const sinY = Math.sin(tiltY);
  const x2 = px * cosY + z1 * sinY;
  const z2 = -px * sinY + z1 * cosY;
  return [x2, y1, z2];
}

export const GALAXY_ACCENTS = Object.freeze({
  axovion: '#f5c26b',
  institutions: '#38bdf8',
  systems: '#d946ef',
  record: '#34d399',
});

export function hexToRgb(hex, fallback = [245, 194, 107]) {
  if (typeof hex !== 'string') return [...fallback];
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  return [...fallback];
}

export const GALAXY_ORDER = Object.freeze(['axovion', 'institutions', 'systems', 'record']);

const GALAXY_VIEW_ANGLES = Object.freeze({
  hero: { az: -0.08, el: 0.08 },
  axovion: { az: -0.10, el: 0.08 },
  institutions: { az: 0.0, el: 0.08 },
  systems: { az: 0.10, el: 0.08 },
  record: { az: 0.0, el: 0.14 },
  breath: { az: 0.0, el: 0.06 },
  peak: { az: 0.0, el: 0.06 },
});

const DEFAULT_GALAXY_CENTERS = Object.freeze({
  axovion: [-72, 10, 0],
  institutions: [12, 10, 0],
  systems: [96, 10, 0],
  record: [0, -56, 8],
});

/* -------------------------------------------------------------------------- */
/*  Deterministic Math & Vector Helpers                                       */
/* -------------------------------------------------------------------------- */

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createSeededRng(seed = 0x5157e3) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function vec3Sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vec3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vec3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vec3Len(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

function vec3Norm(v) {
  const len = vec3Len(v);
  if (len < 1e-8) return [0, 0, 1];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function isFiniteCoord(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function safeVec3(arr, fallback = [0, 0, 0]) {
  if (!Array.isArray(arr) || arr.length < 3) return [...fallback];
  return [
    isFiniteCoord(arr[0]) ? arr[0] : fallback[0],
    isFiniteCoord(arr[1]) ? arr[1] : fallback[1],
    isFiniteCoord(arr[2]) ? arr[2] : fallback[2],
  ];
}

export function rgba(rgb, alpha) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(alpha, 0, 1).toFixed(3)})`;
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function hasFinePointer() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: fine)').matches;
}

export function getCappedDpr() {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, 2);
}

/* -------------------------------------------------------------------------- */
/*  Data Normalization & Deterministic Uncharted Sky Generation               */
/* -------------------------------------------------------------------------- */

function resolveEdgeList(stars, rawEdges) {
  if (!Array.isArray(rawEdges) || !stars.length) return [];
  const idToIdx = new Map();
  for (let i = 0; i < stars.length; i += 1) {
    if (stars[i].id != null) idToIdx.set(String(stars[i].id), i);
  }

  const edges = [];
  const seen = new Set();
  for (let k = 0; k < rawEdges.length; k += 1) {
    const e = rawEdges[k];
    let i = -1;
    let j = -1;
    let strength = 0.5;
    let edgeKind = 1;
    if (Array.isArray(e)) {
      i = typeof e[0] === 'number' ? e[0] : idToIdx.get(String(e[0])) ?? -1;
      j = typeof e[1] === 'number' ? e[1] : idToIdx.get(String(e[1])) ?? -1;
      strength = isFiniteCoord(e[2]) ? e[2] : 0.5;
      edgeKind = isFiniteCoord(e[3]) ? e[3] : 1;
    } else if (e && typeof e === 'object') {
      const s = e.source ?? e.from ?? e.a;
      const t = e.target ?? e.to ?? e.b;
      i = typeof s === 'number' ? s : idToIdx.get(String(s)) ?? -1;
      j = typeof t === 'number' ? t : idToIdx.get(String(t)) ?? -1;
      const rawS = e.strength ?? e.weight ?? e.count;
      strength = isFiniteCoord(rawS) ? rawS : 0.5;
      edgeKind = isFiniteCoord(e.edgeKind) ? e.edgeKind : 1;
    }
    if (i < 0 || j < 0 || i >= stars.length || j >= stars.length || i === j) continue;
    const key = i < j ? `${i}:${j}` : `${j}:${i}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push([i, j, clamp(strength > 1 ? Math.min(1, Math.log1p(strength) / 4) : strength, 0.08, 1), edgeKind]);
  }
  return edges;
}

function buildAdjacency(count, edges) {
  const adj = Array.from({ length: count }, () => []);
  for (let k = 0; k < edges.length; k += 1) {
    const [i, j, strength, edgeKind = 1] = edges[k];
    adj[i].push({ neighbor: j, edgeIdx: k, strength, edgeKind });
    adj[j].push({ neighbor: i, edgeIdx: k, strength, edgeKind });
  }
  return adj;
}

function starsAlreadyInWorldSpace(stars, anchor) {
  if (!stars.length) return false;
  const anchorLen = vec3Len(anchor);
  if (anchorLen < 2) return false;
  let mx = 0;
  let my = 0;
  let mz = 0;
  for (let i = 0; i < stars.length; i += 1) {
    mx += stars[i].x;
    my += stars[i].y;
    mz += stars[i].z;
  }
  mx /= stars.length;
  my /= stars.length;
  mz /= stars.length;
  const meanLen = Math.hypot(mx, my, mz);
  const distToAnchor = Math.hypot(mx - anchor[0], my - anchor[1], mz - anchor[2]);
  return distToAnchor < anchorLen * 0.35 && meanLen > anchorLen * 0.5;
}

function computePointsBounds(points) {
  if (!points.length) {
    return {
      min: [-12, -12, -12],
      max: [12, 12, 12],
      center: [0, 0, 0],
      radius: 18,
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[2] < minZ) minZ = p[2];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
    if (p[2] > maxZ) maxZ = p[2];
  }
  const center = [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5];
  let maxDistSq = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const dx = p[0] - center[0];
    const dy = p[1] - center[1];
    const dz = p[2] - center[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > maxDistSq) maxDistSq = d2;
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    center,
    radius: Math.max(Math.sqrt(maxDistSq), 6),
  };
}

export function generateUnchartedStars(center, skyRadius, count = 132) {
  const rng = createSeededRng(0xA71A526);
  const stars = [];
  const innerR = skyRadius * 1.02;
  const outerR = skyRadius * 1.48;
  for (let i = 0; i < count; i += 1) {
    // Oblate celestial ring around the XY galactic sky plane so uncharted marks
    // frame the 4 galaxies cleanly during the Whole Sky panoramic pull-back
    const theta = rng() * Math.PI * 2;
    const r = innerR + Math.pow(rng(), 0.72) * (outerR - innerR);
    const wx = center[0] + Math.cos(theta) * r;
    const wy = center[1] + Math.sin(theta) * r * 0.84;
    const wz = center[2] + (rng() - 0.5) * skyRadius * 0.62;
    const size = 2.6 + rng() * 2.8;
    const isRing = rng() > 0.35 ? 1 : 0;
    stars.push({ wx, wy, wz, size, isRing });
  }
  return stars;
}

function upperBoundFloat(sortedArr, val) {
  let lo = 0;
  let hi = sortedArr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedArr[mid] <= val) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function computeRevealStats(model, progress = 1, activeGalaxy = null, paused = false) {
  if (!model) {
    return {
      projectsRevealed: 0,
      totalProjects: 23,
      nodesRevealed: 0,
      totalNodes: 0,
      linksRevealed: 0,
      totalLinks: 0,
      activeProject: null,
      activeDir: null,
      activeNode: null,
      phase: 'core',
      progress: 0,
      paused: Boolean(paused),
      complete: false,
    };
  }
  const p = clamp(isFiniteCoord(progress) ? progress : 1, 0, 1);
  const totalProjects = model.projects.length;
  const totalNodes = model.totalParticleCount || model.totalProjectStars || 0;
  const totalLinks = model.totals?.totalLinks || model.totalProjectEdges || 0;

  let projectsRevealed = 0;
  let activeProject = null;
  const orderList = model.spineProjects || model.projects;
  for (let i = 0; i < orderList.length; i += 1) {
    const proj = orderList[i];
    if (activeGalaxy && activeGalaxy !== 'all' && activeGalaxy !== 'record' && proj.galaxy !== activeGalaxy) {
      continue;
    }
    if (p >= proj.planetRevealAt - 0.0005) {
      projectsRevealed += 1;
      activeProject = proj;
    }
  }

  if (activeGalaxy && activeGalaxy !== 'all' && activeGalaxy !== 'record') {
    const galProjects = orderList.filter((pr) => pr.galaxy === activeGalaxy);
    const nodesInGal = galProjects.reduce((acc, pr) => acc + (pr.particleCount || pr.stars.length), 0);
    const linksInGal = galProjects.reduce((acc, pr) => acc + (pr.stats?.links || pr.edges.length), 0);
    const gProj = activeProject || galProjects[0] || null;
    const gHub = gProj ? gProj.stars[gProj.hubIdx] || gProj.stars[0] || null : null;
    return {
      projectsRevealed: galProjects.length,
      totalProjects,
      nodesRevealed: nodesInGal,
      totalNodes,
      linksRevealed: linksInGal,
      totalLinks,
      activeProject: gProj,
      activeDir: null,
      activeNode: gHub,
      phase: activeGalaxy,
      progress: p,
      paused: Boolean(paused),
      complete: true,
    };
  }

  const complete = p >= 0.999;
  const revealTimes = model.sortedParticleRevealTimes || model.sortedStarRevealTimes || [];
  const nodesRevealed = complete ? totalNodes : upperBoundFloat(revealTimes, p);
  const linksRevealed = complete ? totalLinks : Math.round(totalLinks * (totalNodes > 0 ? nodesRevealed / totalNodes : p));

  let activeNode = null;
  let activeDir = null;
  if (activeProject) {
    const spots = activeProject.spotlightStars || activeProject.stars;
    for (let i = 0; i < spots.length; i += 1) {
      if (spots[i].revealAt <= p) activeNode = spots[i];
      else break;
    }
    if (!activeNode) activeNode = activeProject.stars[activeProject.hubIdx] || activeProject.stars[0] || null;
    if (activeNode) {
      if (activeNode.kind === 'dir') {
        activeDir = activeNode;
      } else if (activeNode.dirId && activeProject.dirById) {
        activeDir = activeProject.dirById.get(activeNode.dirId) || null;
      } else if (activeNode.dir && activeNode.dir !== '.' && activeProject.dirByName) {
        activeDir = activeProject.dirByName.get(activeNode.dir) || null;
      }
    }
  }

  const phase = complete ? 'complete' : (activeProject ? (p < activeProject.dirsRevealStart ? 'planet' : p < activeProject.swarmRevealStart ? 'moons' : 'swarm') : 'core');
  return {
    projectsRevealed,
    totalProjects,
    nodesRevealed,
    totalNodes,
    linksRevealed,
    totalLinks,
    activeProject,
    activeDir,
    activeNode,
    phase,
    progress: p,
    paused: Boolean(paused),
    complete,
  };
}

export function normalizeAtlasData(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const rawGalaxies = Array.isArray(data.galaxies) ? data.galaxies : [];
  const rawProjects = Array.isArray(data.projects) ? data.projects : [];
  const rawRecordStars = Array.isArray(data.recordStars) ? data.recordStars : [];
  const rawOrigin = data.originNode && typeof data.originNode === 'object' ? data.originNode : {};
  const rawTotalNodes = data.totals?.totalNodes || 13488;

  const originNode = {
    id: rawOrigin.id || 'muneeb-core',
    label: rawOrigin.label && !/^central core/i.test(rawOrigin.label) ? rawOrigin.label : 'Muneeb Ur Rehman',
    subtitle: rawOrigin.subtitle || `23 Repositories · ${rawTotalNodes.toLocaleString('en-US')} Indexed Nodes`,
    x: isFiniteCoord(rawOrigin.x) ? rawOrigin.x : 0,
    y: isFiniteCoord(rawOrigin.y) ? rawOrigin.y : 0,
    z: isFiniteCoord(rawOrigin.z) ? rawOrigin.z : 0,
    wx: isFiniteCoord(rawOrigin.x) ? rawOrigin.x : 0,
    wy: isFiniteCoord(rawOrigin.y) ? rawOrigin.y : 0,
    wz: isFiniteCoord(rawOrigin.z) ? rawOrigin.z : 0,
  };

  const galaxyMap = new Map();
  const galaxies = [];
  for (let i = 0; i < rawGalaxies.length; i += 1) {
    const g = rawGalaxies[i];
    if (!g || !g.id) continue;
    const gid = String(g.id);
    const norm = {
      id: gid,
      name: g.name || gid,
      subtitle: g.subtitle || '',
      accentHex: g.accentHex || GALAXY_ACCENTS[gid] || '#f5c26b',
      center: safeVec3(g.center, DEFAULT_GALAXY_CENTERS[gid] || [0, 0, 0]),
    };
    galaxyMap.set(norm.id, norm);
    galaxies.push(norm);
  }
  for (let i = 0; i < GALAXY_ORDER.length; i += 1) {
    const gid = GALAXY_ORDER[i];
    if (!galaxyMap.has(gid)) {
      const norm = {
        id: gid,
        name: gid,
        subtitle: '',
        accentHex: GALAXY_ACCENTS[gid] || '#f5c26b',
        center: [...DEFAULT_GALAXY_CENTERS[gid]],
      };
      galaxyMap.set(gid, norm);
      galaxies.push(norm);
    }
  }

  const galaxyIndexMap = new Map();
  galaxies.forEach((g, idx) => galaxyIndexMap.set(g.id, idx));

  const projects = [];
  const pickableStars = [];
  const allPoints = [[originNode.wx, originNode.wy, originNode.wz]];
  const radialPoints = [[originNode.wx, originNode.wy, originNode.wz]];
  const flagshipPoints = [];
  const galaxyPoints = {
    axovion: [],
    institutions: [],
    systems: [],
    record: [],
  };

  let totalProjectStars = 0;
  let totalProjectEdges = 0;
  let totalParticleCount = 0;

  for (let pIdx = 0; pIdx < rawProjects.length; pIdx += 1) {
    const p = rawProjects[pIdx];
    if (!p) continue;
    const galaxyId = galaxyMap.has(p.galaxy) ? p.galaxy : 'systems';
    const galaxyMeta = galaxyMap.get(galaxyId);
    const galaxyCenter = galaxyMeta.center;
    const anchor = safeVec3(p.anchor, galaxyCenter);
    const accentHex = p.accentHex || galaxyMeta.accentHex || GALAXY_ACCENTS[galaxyId] || '#f5c26b';
    const secondaryHex = p.secondaryHex || accentHex;
    const accentRgb = hexToRgb(accentHex);
    const secondaryRgb = hexToRgb(secondaryHex, accentRgb);
    const diskTilt = Array.isArray(p.diskTilt) && p.diskTilt.length >= 2
      ? [isFiniteCoord(p.diskTilt[0]) ? p.diskTilt[0] : 0.18, isFiniteCoord(p.diskTilt[1]) ? p.diskTilt[1] : -0.16]
      : [(pIdx % 2 === 0 ? 1 : -1) * 0.22, (pIdx % 3 === 0 ? -1 : 1) * 0.18];

    const rawStars = Array.isArray(p.stars) ? p.stars : [];
    const worldSpace = starsAlreadyInWorldSpace(rawStars, anchor);

    let stars = rawStars.map((s, sIdx) => {
      const lx = isFiniteCoord(s.x) ? s.x : 0;
      const ly = isFiniteCoord(s.y) ? s.y : 0;
      const lz = isFiniteCoord(s.z) ? s.z : 0;
      const wx = worldSpace ? lx : anchor[0] + lx;
      const wy = worldSpace ? ly : anchor[1] + ly;
      const wz = worldSpace ? lz : anchor[2] + lz;
      const weight = clamp(isFiniteCoord(s.weight) ? s.weight : 0.45, 0.15, 1);
      const kind = s.kind || (sIdx === 0 ? 'repo' : 'file');
      const orbitRadius = isFiniteCoord(s.orbitRadius) ? s.orbitRadius : Math.hypot(lx, lz);
      const orbitAngle = isFiniteCoord(s.orbitAngle) ? s.orbitAngle : Math.atan2(lz, lx);
      const orbitTiltX = isFiniteCoord(s.orbitTiltX) ? s.orbitTiltX : (isFiniteCoord(s.orbitTilt) ? s.orbitTilt : 0.12);
      const orbitTiltZ = isFiniteCoord(s.orbitTiltZ) ? s.orbitTiltZ : 0.06;
      const orbitSpeed = isFiniteCoord(s.orbitSpeed) ? s.orbitSpeed : (kind === 'dir' ? 0.18 : 0.04);
      return {
        id: s.id != null ? String(s.id) : `${p.slug || pIdx}-s-${sIdx}`,
        kind,
        label: s.label || p.name || `Module ${sIdx + 1}`,
        dir: s.dir || (kind === 'repo' ? '.' : '(root)'),
        dirId: s.dirId != null ? String(s.dirId) : null,
        parentIdx: Number.isInteger(s.parentIdx) ? s.parentIdx : null,
        dirCount: isFiniteCoord(s.dirCount) ? s.dirCount : null,
        fileCount: isFiniteCoord(s.fileCount) ? s.fileCount : null,
        linkCount: isFiniteCoord(s.linkCount) ? s.linkCount : null,
        symbols: Array.isArray(s.symbols) ? s.symbols : null,
        orbitRadius,
        orbitAngle,
        orbitTiltX,
        orbitTiltZ,
        orbitSpeed,
        x: lx,
        y: ly,
        z: lz,
        wx,
        wy,
        wz,
        baseWx: wx,
        baseWy: wy,
        baseWz: wz,
        relX: wx - anchor[0],
        relY: wy - anchor[1],
        relZ: wz - anchor[2],
        revealAt: 0,
        weight,
        file: s.file || '',
        nodeCount: isFiniteCoord(s.nodeCount) ? s.nodeCount : null,
        isPlaceholder: false,
      };
    });

    let isUnmapped = false;
    if (!stars.length) {
      isUnmapped = true;
      stars = [
        {
          id: `${p.slug || pIdx}-anchor`,
          kind: 'repo',
          label: p.name || 'Project Anchor',
          dir: '.',
          dirId: null,
          parentIdx: null,
          dirCount: 0,
          fileCount: 0,
          linkCount: 0,
          symbols: null,
          orbitRadius: 0,
          orbitAngle: 0,
          orbitTiltX: 0,
          orbitTiltZ: 0,
          orbitSpeed: 0,
          x: 0,
          y: 0,
          z: 0,
          wx: anchor[0],
          wy: anchor[1],
          wz: anchor[2],
          baseWx: anchor[0],
          baseWy: anchor[1],
          baseWz: anchor[2],
          relX: 0,
          relY: 0,
          relZ: 0,
          revealAt: 0,
          weight: p.isFlagship ? 0.85 : 0.55,
          file: '',
          nodeCount: null,
          isPlaceholder: true,
        },
      ];
    }

    let hubIdx = stars.findIndex((s) => s.kind === 'repo');
    if (hubIdx < 0) {
      hubIdx = 0;
      for (let sIdx = 1; sIdx < stars.length; sIdx += 1) {
        if (stars[sIdx].weight > stars[hubIdx].weight) hubIdx = sIdx;
      }
    }

    const dirById = new Map();
    const dirByName = new Map();
    const starById = new Map();
    for (let sIdx = 0; sIdx < stars.length; sIdx += 1) {
      const st = stars[sIdx];
      starById.set(st.id, st);
      if (st.kind === 'dir') {
        if (st.dirId) dirById.set(st.dirId, st);
        dirById.set(st.id, st);
        if (st.dir) dirByName.set(st.dir, st);
      }
    }

    const edges = resolveEdgeList(stars, p.edges);
    const adjacency = buildAdjacency(stars.length, edges);
    const pts = stars.map((s) => [s.wx, s.wy, s.wz]);
    const cloudBounds = computePointsBounds(pts);
    const solarRadius = isFiniteCoord(p.solarRadius) ? Math.max(p.solarRadius, cloudBounds.radius) : cloudBounds.radius;
    const planetRadius = isFiniteCoord(p.planetRadius)
      ? p.planetRadius
      : clamp(3.3 + Math.sqrt(Math.max(stars.length, 4)) * 0.08, 3.3, 5.0);
    const orbitalRings = Array.isArray(p.orbitalRings) && p.orbitalRings.length
      ? p.orbitalRings.filter((r) => isFiniteCoord(r))
      : [planetRadius * 1.48, planetRadius * 2.1, planetRadius * 2.7, planetRadius * 3.3, planetRadius * 3.9];

    let particleCloud = null;
    if (Array.isArray(p.particleCloud) && p.particleCloud.length >= 5) {
      particleCloud = new Float32Array(p.particleCloud);
    } else {
      const fallbackPts = [];
      for (let sIdx = 0; sIdx < stars.length; sIdx += 1) {
        const st = stars[sIdx];
        if (st.kind === 'repo') continue;
        const rr = clamp(Math.hypot(st.x, st.y) || (planetRadius * 1.6 + (sIdx % 5) * 1.8), planetRadius * 1.3, solarRadius);
        const th = Math.atan2(st.y, st.x);
        fallbackPts.push(rr, th < 0 ? th + Math.PI * 2 : th, (sIdx % 2 === 0 ? 1 : -1) * 0.65, sIdx % orbitalRings.length, st.weight);
      }
      particleCloud = new Float32Array(fallbackPts);
    }
    const particleCount = Math.floor(particleCloud.length / 5);

    totalProjectStars += stars.length;
    totalProjectEdges += edges.length;
    totalParticleCount += particleCount;

    const normProject = {
      ...p,
      index: pIdx,
      revealOrder: isFiniteCoord(p.revealOrder) ? p.revealOrder : pIdx,
      ringTier: p.ringTier || (p.isFlagship ? 'inner' : 'outer'),
      accentHex,
      secondaryHex,
      accentRgb,
      secondaryRgb,
      diskTilt,
      orbitalRings,
      particleCloud,
      particleCount,
      particleRevealTimes: new Float32Array(particleCount),
      slug: p.slug || p.id || `project-${pIdx}`,
      name: p.name || p.slug || `Project ${pIdx + 1}`,
      galaxy: galaxyId,
      galaxyIdx: galaxyIndexMap.get(galaxyId) ?? 0,
      isFlagship: Boolean(p.isFlagship),
      isUnmapped,
      anchor,
      liveAnchor: [...anchor],
      centroid: [...anchor],
      cloudBounds,
      radius: solarRadius,
      solarRadius,
      planetRadius,
      hubIdx,
      stars,
      starById,
      dirById,
      dirByName,
      edges,
      adjacency,
      revealStart: 0,
      planetRevealAt: 0,
      dirsRevealStart: 0,
      swarmRevealStart: 0,
      revealEnd: 1,
      spotlightStars: [],
    };

    projects.push(normProject);

    // Ensure radialBounds covers the full multi-ring solar disk halo of each project
    radialPoints.push(
      [anchor[0] - solarRadius, anchor[1] - solarRadius, anchor[2] - solarRadius * 0.36],
      [anchor[0] + solarRadius, anchor[1] + solarRadius, anchor[2] + solarRadius * 0.36],
    );

    for (let sIdx = 0; sIdx < stars.length; sIdx += 1) {
      const s = stars[sIdx];
      const pt = [s.wx, s.wy, s.wz];
      allPoints.push(pt);
      radialPoints.push(pt);
      if (galaxyPoints[galaxyId]) galaxyPoints[galaxyId].push(pt);
      if (normProject.isFlagship) flagshipPoints.push(pt);

      const isHub = sIdx === hubIdx;
      const pickEntry = {
        pickId: pickableStars.length,
        kind: 'project',
        project: normProject,
        projectIdx: pIdx,
        star: s,
        starIdx: sIdx,
        galaxyId,
        galaxyIdx: normProject.galaxyIdx,
        wx: s.wx,
        wy: s.wy,
        wz: s.wz,
        weight: s.weight,
        isFlagship: normProject.isFlagship,
        isHub,
        isPlaceholder: s.isPlaceholder,
      };
      s.pickEntry = pickEntry;
      pickableStars.push(pickEntry);
    }
  }

  // Assign 3-tier hierarchical step-by-step reveal schedule across all 23 radial galaxies (0.0 -> 1.0)
  const spineProjects = [...projects].sort((a, b) => a.revealOrder - b.revealOrder);
  const totalSlots = Math.max(spineProjects.length, 1);
  const slotSpan = 0.96 / totalSlots;
  const starRevealTimes = [];
  const edgeRevealTimes = [];
  const particleRevealTimesAll = [];

  for (let orderIdx = 0; orderIdx < spineProjects.length; orderIdx += 1) {
    const proj = spineProjects[orderIdx];
    const pStart = orderIdx * slotSpan;
    const pEnd = pStart + slotSpan;
    proj.revealStart = pStart;
    proj.planetRevealAt = pStart + slotSpan * 0.04;
    proj.dirsRevealStart = pStart + slotSpan * 0.14;
    proj.swarmRevealStart = pStart + slotSpan * 0.44;
    proj.revealEnd = pEnd;

    const hubStar = proj.stars[proj.hubIdx] || proj.stars[0];
    if (hubStar) {
      hubStar.revealAt = proj.planetRevealAt;
      starRevealTimes.push(hubStar.revealAt);
    }

    const dirIndices = [];
    const swarmIndices = [];
    for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
      if (sIdx === proj.hubIdx) continue;
      if (proj.stars[sIdx].kind === 'dir') dirIndices.push(sIdx);
      else swarmIndices.push(sIdx);
    }

    dirIndices.sort((ia, ib) => {
      const a = proj.stars[ia];
      const b = proj.stars[ib];
      if ((a.orbitRadius || 0) !== (b.orbitRadius || 0)) return (a.orbitRadius || 0) - (b.orbitRadius || 0);
      return (b.weight || 0) - (a.weight || 0);
    });
    for (let d = 0; d < dirIndices.length; d += 1) {
      const st = proj.stars[dirIndices[d]];
      const frac = dirIndices.length > 1 ? d / (dirIndices.length - 1) : 0.5;
      st.revealAt = lerp(proj.dirsRevealStart, proj.swarmRevealStart - slotSpan * 0.04, frac);
      starRevealTimes.push(st.revealAt);
    }

    swarmIndices.sort((ia, ib) => {
      const a = proj.stars[ia];
      const b = proj.stars[ib];
      const ka = a.kind === 'file' ? 0 : 1;
      const kb = b.kind === 'file' ? 0 : 1;
      if (ka !== kb) return ka - kb;
      const ra = Math.hypot(a.x || 0, a.y || 0);
      const rb = Math.hypot(b.x || 0, b.y || 0);
      return ra - rb;
    });
    for (let w = 0; w < swarmIndices.length; w += 1) {
      const st = proj.stars[swarmIndices[w]];
      const frac = swarmIndices.length > 1 ? w / (swarmIndices.length - 1) : 0.5;
      st.revealAt = lerp(proj.swarmRevealStart, pEnd - slotSpan * 0.04, frac);
      starRevealTimes.push(st.revealAt);
    }

    // Per-particle reveal timing sorted smoothly from inner orbital shells outward
    const pOrder = new Array(proj.particleCount);
    for (let k = 0; k < proj.particleCount; k += 1) pOrder[k] = k;
    pOrder.sort((ia, ib) => proj.particleCloud[ia * 5] - proj.particleCloud[ib * 5]);
    for (let r = 0; r < pOrder.length; r += 1) {
      const k = pOrder[r];
      const frac = pOrder.length > 1 ? r / (pOrder.length - 1) : 0.5;
      const tRev = lerp(proj.swarmRevealStart, pEnd - slotSpan * 0.03, frac);
      proj.particleRevealTimes[k] = tRev;
      particleRevealTimesAll.push(tRev);
    }

    const spots = [];
    if (hubStar) spots.push(hubStar);
    for (let d = 0; d < dirIndices.length && spots.length < 4; d += Math.max(1, Math.floor(dirIndices.length / 3))) {
      spots.push(proj.stars[dirIndices[d]]);
    }
    const fileSpots = swarmIndices.filter((idx) => proj.stars[idx].kind === 'file');
    if (fileSpots.length) spots.push(proj.stars[fileSpots[Math.floor(fileSpots.length * 0.3)]]);
    spots.sort((a, b) => a.revealAt - b.revealAt);
    proj.spotlightStars = spots;

    for (let eIdx = 0; eIdx < proj.edges.length; eIdx += 1) {
      const [u, v] = proj.edges[eIdx];
      const ru = proj.stars[u]?.revealAt ?? pStart;
      const rv = proj.stars[v]?.revealAt ?? pStart;
      edgeRevealTimes.push(Math.max(ru, rv));
    }
  }

  const sortedStarRevealTimes = new Float32Array(starRevealTimes.sort((a, b) => a - b));
  const sortedEdgeRevealTimes = new Float32Array(edgeRevealTimes.sort((a, b) => a - b));
  const sortedParticleRevealTimes = new Float32Array(particleRevealTimesAll.sort((a, b) => a - b));

  const recordCenter = galaxyMap.get('record')?.center || [0, -52, 0];
  const recordWorldSpace = starsAlreadyInWorldSpace(rawRecordStars, recordCenter);
  const recordStars = rawRecordStars.map((rs, idx) => {
    const lx = isFiniteCoord(rs.x) ? rs.x : Math.cos(idx * 0.9) * 8;
    const ly = isFiniteCoord(rs.y) ? rs.y : Math.sin(idx * 0.9) * 5;
    const lz = isFiniteCoord(rs.z) ? rs.z : (idx - rawRecordStars.length * 0.5) * 1.4;
    const wx = recordWorldSpace ? lx : recordCenter[0] + lx;
    const wy = recordWorldSpace ? ly : recordCenter[1] + ly;
    const wz = recordWorldSpace ? lz : recordCenter[2] + lz;
    const weight = clamp(isFiniteCoord(rs.weight) ? rs.weight : 0.68, 0.25, 1);
    const accentHex = rs.accentHex || GALAXY_ACCENTS.record;
    const norm = {
      ...rs,
      id: rs.id != null ? String(rs.id) : `record-${idx}`,
      label: rs.label || `Milestone ${idx + 1}`,
      detail: rs.detail || '',
      accentHex,
      accentRgb: hexToRgb(accentHex, [52, 211, 153]),
      x: lx,
      y: ly,
      z: lz,
      wx,
      wy,
      wz,
      weight,
    };
    const pt = [wx, wy, wz];
    galaxyPoints.record.push(pt);
    pickableStars.push({
      pickId: pickableStars.length,
      kind: 'record',
      project: null,
      projectIdx: -1,
      star: norm,
      starIdx: idx,
      galaxyId: 'record',
      galaxyIdx: galaxyIndexMap.get('record') ?? 3,
      wx,
      wy,
      wz,
      weight,
      isFlagship: false,
      isHub: weight >= 0.78,
      isPlaceholder: false,
    });
    return norm;
  });

  const rawRecordEdges = Array.isArray(data.recordEdges) ? data.recordEdges : [];
  let recordEdges = resolveEdgeList(recordStars, rawRecordEdges);
  if (!recordEdges.length && recordStars.length > 1) {
    recordEdges = [];
    for (let i = 0; i < recordStars.length - 1; i += 1) {
      recordEdges.push([i, i + 1, 0.42]);
    }
  }
  const recordAdjacency = buildAdjacency(recordStars.length, recordEdges);

  const worldBounds = computePointsBounds(allPoints);
  const spineBounds = computePointsBounds(radialPoints);
  const skyRadius = Math.max(spineBounds.radius, 28);

  const galaxyBounds = {};
  for (let i = 0; i < galaxies.length; i += 1) {
    const g = galaxies[i];
    const pts = galaxyPoints[g.id];
    if (pts && pts.length > 0) {
      galaxyBounds[g.id] = computePointsBounds(pts);
    } else {
      galaxyBounds[g.id] = {
        min: [g.center[0] - 10, g.center[1] - 10, g.center[2] - 10],
        max: [g.center[0] + 10, g.center[1] + 10, g.center[2] + 10],
        center: [...g.center],
        radius: 14,
      };
    }
  }

  const heroClusterPts = [];
  for (let i = 0; i < projects.length; i += 1) {
    const p = projects[i];
    if (p.galaxy === 'axovion' && p.isFlagship) {
      for (let s = 0; s < p.stars.length; s += 1) {
        heroClusterPts.push([p.stars[s].wx, p.stars[s].wy, p.stars[s].wz]);
      }
    }
  }
  const flagshipBounds = heroClusterPts.length
    ? computePointsBounds(heroClusterPts)
    : flagshipPoints.length
      ? computePointsBounds(flagshipPoints)
      : spineBounds;

  const projectBySlug = new Map();
  projects.forEach((p) => projectBySlug.set(p.slug, p));

  const galaxyBuckets = new Map();
  for (let i = 0; i < projects.length; i += 1) {
    const p = projects[i];
    if (!galaxyBuckets.has(p.galaxy)) galaxyBuckets.set(p.galaxy, []);
    galaxyBuckets.get(p.galaxy).push(p);
  }
  galaxyBuckets.forEach((list) => {
    list.sort((a, b) => a.revealOrder - b.revealOrder);
    for (let k = 0; k < list.length; k += 1) {
      list[k].galaxyRank = k;
      list[k].galaxyTotal = list.length;
    }
  });

  const cycleOrder = [...spineProjects];
  const unchartedStars = generateUnchartedStars(spineBounds.center, skyRadius, 148);
  const transitArcs = [];

  return {
    originNode,
    totals: {
      ...(data.totals || {}),
      mappedProjects: projects.length,
      totalStars: totalProjectStars,
      totalEdges: totalProjectEdges,
    },
    totalProjectStars,
    totalProjectEdges,
    totalParticleCount,
    sortedStarRevealTimes,
    sortedEdgeRevealTimes,
    sortedParticleRevealTimes,
    galaxies,
    galaxyMap,
    galaxyIndexMap,
    projects,
    spineProjects,
    orderedProjects: spineProjects,
    projectBySlug,
    cycleOrder,
    recordStars,
    recordEdges,
    recordAdjacency,
    pickableStars,
    unchartedStars,
    transitArcs,
    rig: {
      worldBounds,
      spineBounds,
      radialBounds: spineBounds,
      galaxyBounds,
      flagshipBounds,
      skyRadius,
    },
  };
}

export function normalizeConstellationData(raw, fallbackProject = null) {
  const src = raw && typeof raw === 'object' ? raw : fallbackProject || {};
  const projectMeta = fallbackProject
    ? { ...fallbackProject, ...src }
    : {
        slug: src.slug || src.id || 'constellation',
        name: src.name || 'Constellation',
        domain: src.domain || '',
        status: src.status || '',
        stats: src.stats || {},
      };

  const rawStars = Array.isArray(src.stars) && src.stars.length
    ? src.stars
    : Array.isArray(fallbackProject?.stars)
      ? fallbackProject.stars
      : [];

  const rawEdges = Array.isArray(src.edges) && src.edges.length
    ? src.edges
    : Array.isArray(fallbackProject?.edges)
      ? fallbackProject.edges
      : [];

  if (!rawStars.length) {
    return {
      project: projectMeta,
      stars: [],
      edges: [],
      adjacency: [],
      radius: 14,
      isUnmapped: true,
    };
  }

  // Center and scale stars into a clean normalized local coordinate sphere (radius ~14)
  const rawPts = rawStars.map((s) => [
    isFiniteCoord(s.x) ? s.x : 0,
    isFiniteCoord(s.y) ? s.y : 0,
    isFiniteCoord(s.z) ? s.z : 0,
  ]);
  const bounds = computePointsBounds(rawPts);
  const scale = bounds.radius > 1e-4 ? 13.5 / bounds.radius : 1;

  const stars = rawStars.map((s, idx) => {
    const x = ((isFiniteCoord(s.x) ? s.x : 0) - bounds.center[0]) * scale;
    const y = ((isFiniteCoord(s.y) ? s.y : 0) - bounds.center[1]) * scale;
    const z = ((isFiniteCoord(s.z) ? s.z : 0) - bounds.center[2]) * scale;
    const weight = clamp(isFiniteCoord(s.weight) ? s.weight : 0.45, 0.18, 1);
    return {
      ...s,
      id: s.id != null ? String(s.id) : `m-${idx}`,
      kind: s.kind || (idx === 0 ? 'repo' : 'file'),
      label: s.label || `Module ${idx + 1}`,
      dir: s.dir || '.',
      parentIdx: Number.isInteger(s.parentIdx) ? s.parentIdx : null,
      dirCount: isFiniteCoord(s.dirCount) ? s.dirCount : null,
      fileCount: isFiniteCoord(s.fileCount) ? s.fileCount : null,
      linkCount: isFiniteCoord(s.linkCount) ? s.linkCount : null,
      symbols: Array.isArray(s.symbols) ? s.symbols : null,
      orbitRadius: isFiniteCoord(s.orbitRadius) ? s.orbitRadius * scale : null,
      orbitAngle: isFiniteCoord(s.orbitAngle) ? s.orbitAngle : null,
      orbitTilt: isFiniteCoord(s.orbitTilt) ? s.orbitTilt : 0.25,
      orbitSpeed: isFiniteCoord(s.orbitSpeed) ? s.orbitSpeed : 0.05,
      x,
      y,
      z,
      wx: x,
      wy: y,
      wz: z,
      weight,
      file: s.file || '',
      nodeCount: isFiniteCoord(s.nodeCount) ? s.nodeCount : null,
    };
  });

  const edges = resolveEdgeList(stars, rawEdges);
  const adjacency = buildAdjacency(stars.length, edges);

  // Identify top landmark hub indices (highest degree + weight)
  const scored = stars.map((s, idx) => ({
    idx,
    score: s.weight * 2 + Math.min(adjacency[idx].length, 8) * 0.18,
  }));
  scored.sort((a, b) => b.score - a.score);
  const landmarkIndices = scored.slice(0, Math.min(4, scored.length)).map((item) => item.idx);

  return {
    project: projectMeta,
    stars,
    edges,
    adjacency,
    landmarkIndices,
    radius: 14.2,
    isUnmapped: false,
  };
}

/* -------------------------------------------------------------------------- */
/*  Camera Choreography & 3D Perspective Projection                           */
/* -------------------------------------------------------------------------- */

function fitRadiusDistance(radius, fovDeg, aspect, fillRatio = 0.72) {
  const halfFovRad = ((fovDeg * 0.5) * Math.PI) / 180;
  const tanHalfV = Math.tan(halfFovRad);
  const safeAspect = clamp(aspect || 1.5, 0.45, 2.6);
  const tanHalfH = tanHalfV * safeAspect;
  const dV = radius / Math.max(tanHalfV * fillRatio, 0.1);
  const dH = radius / Math.max(tanHalfH * fillRatio, 0.1);
  return Math.max(dV, dH);
}

function fitBoxDistance(bounds, fovDeg, aspect, fillRatio = 0.78) {
  const halfFovRad = ((fovDeg * 0.5) * Math.PI) / 180;
  const tanHalfV = Math.tan(halfFovRad);
  const safeAspect = clamp(aspect || 1.5, 0.45, 2.6);
  const tanHalfH = tanHalfV * safeAspect;
  const halfW = Math.max((bounds.max[0] - bounds.min[0]) * 0.5, 6);
  const halfH = Math.max((bounds.max[1] - bounds.min[1]) * 0.5, 6);
  const halfD = Math.max((bounds.max[2] - bounds.min[2]) * 0.5, 3);
  const dV = halfH / Math.max(tanHalfV * fillRatio, 0.1) + halfD * 0.65;
  const dH = halfW / Math.max(tanHalfH * fillRatio, 0.1) + halfD * 0.65;
  return Math.max(dV, dH);
}

function fitBoxInSafeRect(bounds, fovDeg, aspect, width, height, safeBox, targetFill = 0.76) {
  if (!safeBox) {
    return fitBoxDistance(bounds, fovDeg, aspect, targetFill);
  }
  const halfFovRad = ((fovDeg * 0.5) * Math.PI) / 180;
  const tanHalfV = Math.tan(halfFovRad);
  const safeAspect = clamp(aspect || 1.5, 0.45, 2.6);
  const tanHalfH = tanHalfV * safeAspect;
  const fillW = clamp((safeBox.width / Math.max(width, 1)) * targetFill, 0.28, 0.90);
  const fillH = clamp((safeBox.height / Math.max(height, 1)) * targetFill, 0.24, 0.88);
  const halfW = Math.max((bounds.max[0] - bounds.min[0]) * 0.5, 6);
  const halfH = Math.max((bounds.max[1] - bounds.min[1]) * 0.5, 6);
  const halfD = Math.max((bounds.max[2] - bounds.min[2]) * 0.5, 3);
  const dV = halfH / Math.max(tanHalfV * fillH, 0.08) + halfD * 0.65;
  const dH = halfW / Math.max(tanHalfH * fillW, 0.08) + halfD * 0.65;
  return Math.max(dV, dH);
}

export function measureHeroViewportBox(container, viewportEl) {
  if (!container || !viewportEl || !viewportEl.isConnected) return null;
  const cRect = container.getBoundingClientRect();
  const vRect = viewportEl.getBoundingClientRect();
  if (cRect.width < 40 || cRect.height < 40 || vRect.width < 60 || vRect.height < 60) return null;
  // Only apply framing while viewport slot is actually overlapping the stage
  if (vRect.bottom < 40 || vRect.top > cRect.height - 40) return null;

  const isNarrow = cRect.width < 960;
  const isUniversePortal =
    viewportEl.hasAttribute('data-universe-viewport') ||
    viewportEl.classList.contains('universe-portal__viewport');

  if (isUniversePortal) {
    const portalStage = viewportEl.closest('.sc-stage, #universe-portal') || viewportEl.parentElement;
    const topHud = portalStage ? portalStage.querySelector('.universe-hud__top') : null;
    const botHud = portalStage ? portalStage.querySelector('.universe-hud__bottom') : null;
    const padX = isNarrow ? 14 : 28;
    const left = clamp(vRect.left - cRect.left + padX, 8, Math.max(8, cRect.width - 150));
    const right = clamp(vRect.right - cRect.left - padX, left + 120, cRect.width - 8);

    const topHudRect = topHud ? topHud.getBoundingClientRect() : null;
    const botHudRect = botHud ? botHud.getBoundingClientRect() : null;
    let top = topHudRect && topHudRect.height > 0
      ? Math.max(16, topHudRect.bottom - cRect.top + 14)
      : (isNarrow ? 112 : 96);
    let bottom = botHudRect && botHudRect.height > 0
      ? Math.min(cRect.height - 16, botHudRect.top - cRect.top - 14)
      : cRect.height - (isNarrow ? 185 : 155);

    if (bottom - top < 120) {
      top = clamp(top, 56, Math.max(56, cRect.height - 160));
      bottom = clamp(Math.max(top + 120, bottom), top + 100, cRect.height - 20);
    }

    const bandH = Math.max(bottom - top, 100);
    return {
      left,
      right,
      top,
      bottom,
      cx: (left + right) * 0.5,
      cy: (top + bottom) * 0.5,
      width: Math.max(right - left, 120),
      height: bandH,
      isUniverse: true,
    };
  }

  const padX = isNarrow ? 16 : 28;
  const left = clamp(vRect.left - cRect.left + padX, 8, Math.max(8, cRect.width - 140));
  const right = clamp(vRect.right - cRect.left - padX, left + 120, cRect.width - 8);

  const axisEl = viewportEl.querySelector('.atlas-hero__axis');
  const inspEl = viewportEl.querySelector('.atlas-inspector');
  const topBase = vRect.top - cRect.top + (isNarrow ? 8 : 14);
  const botBase = vRect.bottom - cRect.top - (isNarrow ? 10 : 14);

  let top = axisEl
    ? Math.max(topBase, axisEl.getBoundingClientRect().bottom - cRect.top + (isNarrow ? 8 : 16))
    : topBase + 24;
  let bottom = inspEl
    ? Math.min(botBase, inspEl.getBoundingClientRect().top - cRect.top - (isNarrow ? 12 : 16))
    : botBase - 68;

  if (!inspEl && bottom - top < 110) {
    top = clamp(vRect.top - cRect.top + 36, 12, Math.max(12, cRect.height - 130));
    bottom = clamp(Math.max(top + 120, vRect.bottom - cRect.top - 84), top + 90, cRect.height - 12);
  } else if (bottom - top < 72) {
    // Keep strictly above inspector even on compact phones; tighten top padding first
    top = Math.max(vRect.top - cRect.top + 28, bottom - 96);
  }

  const bandH = Math.max(bottom - top, 72);
  // Nudge center slightly higher on narrow viewports so active reticles clear .atlas-inspector cleanly
  const cy = isNarrow && inspEl ? top + bandH * 0.44 : (top + bottom) * 0.5;

  return {
    left,
    right,
    top,
    bottom,
    cx: (left + right) * 0.5,
    cy,
    width: Math.max(right - left, 120),
    height: bandH,
    isUniverse: false,
  };
}

export function computeCameraPose(model, targetState, viewport) {
  const rig = model.rig;
  const width = Math.max(viewport.width || 1280, 1);
  const height = Math.max(viewport.height || 800, 1);
  const aspect = width / height;
  const isCompact = width < 960;
  const fov = isCompact ? 50 : 46;
  const safeBox = viewport.heroBox || null;

  const phase = targetState.phase || 'peak';
  const progress = clamp(isFiniteCoord(targetState.progress) ? targetState.progress : 0, 0, 1);
  const revealProgress = isFiniteCoord(targetState.revealProgress) ? clamp(targetState.revealProgress, 0, 1) : 1;
  const tourTracking = Boolean(targetState.tourTracking);
  const scrollProgress = isFiniteCoord(targetState.scrollProgress) ? clamp(targetState.scrollProgress, 0, 1) : null;
  const focusGalaxy = targetState.focusGalaxy || null;
  const focusSlug = targetState.focusSlug || null;
  const focusStarId = targetState.focusStarId || null;
  const focusCore = Boolean(targetState.focusCore);
  const flightSlug = targetState.flightSlug || null;
  const pointerX = clamp(targetState.pointerX || 0, -1, 1);
  const pointerY = clamp(targetState.pointerY || 0, -1, 1);
  const userOrbitYaw = isFiniteCoord(targetState.userOrbitYaw) ? targetState.userOrbitYaw : 0;
  const userOrbitPitch = clamp(isFiniteCoord(targetState.userOrbitPitch) ? targetState.userOrbitPitch : 0, -0.82, 0.82);
  const userZoom = clamp(isFiniteCoord(targetState.userZoom) ? targetState.userZoom : 1.0, 0.25, 2.5);
  const elapsed = isFiniteCoord(targetState.elapsed) ? targetState.elapsed : 0;
  const breatheAz = elapsed > 0 ? Math.sin(elapsed * 0.12) * 0.025 : 0;
  const breatheEl = elapsed > 0 ? Math.cos(elapsed * 0.09) * 0.014 : 0;

  const radialBounds = rig.radialBounds || rig.spineBounds || rig.worldBounds;
  const worldCenter = [radialBounds.center[0], 0, 0];
  const rawPeak = safeBox
    ? fitBoxInSafeRect(radialBounds, fov, aspect, width, height, safeBox, isCompact ? 0.90 : 0.92)
    : fitBoxDistance(radialBounds, fov, aspect, isCompact ? 0.88 : 0.90);
  // Fit the outermost planets inside the available width, including portrait displays.
  // Keep the original wide-screen scale, pitch and orbit controls.
  const available = Math.max(safeBox?.width || width, width * 0.55);
  const tanHalfFov = Math.tan(fov * Math.PI / 360);
  const fitPlanets = (radialBounds.max[0] - radialBounds.min[0]) * 0.45 * height / (available * tanHalfFov) + 18;
  const peakDist = Math.max(clamp(rawPeak * 0.92, 160, 216), Math.min(fitPlanets, 790));

  let lookTarget = [...worldCenter];
  let dist = peakDist;
  let az = 0.0;
  let el = 0.09;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  if (safeBox) {
    viewOffsetX = width * 0.5 - safeBox.cx;
    viewOffsetY = height * 0.5 - safeBox.cy;
  }

  let inkOpacity = 0.96;
  let graticuleOpacity = 0.14;
  let transitOpacity = 0.18;
  let unchartedOpacity = 0.55;
  let activeGalaxy = focusGalaxy;
  let activeFlightSlug = null;

  const activeFocusSlug = flightSlug || focusSlug;
  if (focusCore) {
    lookTarget = [0, 0, 0];
    dist = 46;
    az = 0.06 + pointerX * 0.04 + userOrbitYaw + breatheAz;
    el = 0.12 + pointerY * 0.025 + userOrbitPitch + breatheEl;
  } else if (activeFocusSlug && model.projectBySlug.has(activeFocusSlug)) {
    const proj = model.projectBySlug.get(activeFocusSlug);
    activeFlightSlug = flightSlug ? proj.slug : null;
    const focusStar = focusStarId && proj.starById ? proj.starById.get(String(focusStarId)) : null;
    if (focusStar && focusStar.kind !== 'repo') {
      lookTarget = [focusStar.wx, focusStar.wy, focusStar.wz];
      const availableWidth = safeBox?.width || width;
      const availableHeight = safeBox?.height || height;
      const scale = clamp(height / Math.min(availableWidth, availableHeight) * 0.85, 1, 2.1);
      dist = (focusStar.kind === 'dir' ? 28 : 22) * scale;
    } else {
      lookTarget = [...proj.anchor];
      const solarR = Math.max(proj.solarRadius || 16, 13);
      // Frame the whole orbit above a bottom sheet or between the two side panels.
      const aperture = Math.max(180, Math.min(safeBox?.width || width, safeBox?.height || height));
      const orbitDistance = solarR * height / (tanHalfFov * aperture * 0.94);
      dist = Math.max(clamp(fitRadiusDistance(solarR, fov, aspect, 0.78), 34, 58), orbitDistance);
    }
    az = clamp(proj.anchor[0] * 0.002, -0.22, 0.22) + pointerX * 0.04 + userOrbitYaw + breatheAz;
    el = 0.14 + pointerY * 0.025 + userOrbitPitch + breatheEl;
  } else if (focusGalaxy && focusGalaxy !== 'all' && rig.galaxyBounds[focusGalaxy]) {
    const gBounds = rig.galaxyBounds[focusGalaxy];
    activeGalaxy = focusGalaxy;
    lookTarget = [...gBounds.center];
    const baseDist = safeBox
      ? fitBoxInSafeRect(gBounds, fov, aspect, width, height, safeBox, isCompact ? 0.84 : 0.84)
      : fitBoxDistance(gBounds, fov, aspect, isCompact ? 0.82 : 0.80);
    dist = clamp(baseDist * 0.95, 58, peakDist * 1.05);
    az = pointerX * 0.04 + userOrbitYaw + breatheAz;
    el = 0.12 + pointerY * 0.025 + userOrbitPitch + breatheEl;
  } else if (tourTracking && revealProgress < 0.992) {
    const orderList = model.orderedProjects || model.projects;
    let activeProj = orderList[0] || null;
    for (let i = 0; i < orderList.length; i += 1) {
      if (revealProgress >= orderList[i].revealStart - 0.001) {
        activeProj = orderList[i];
      } else {
        break;
      }
    }
    const pullOut = smoothstep(0.84, 0.99, revealProgress);
    const ax = activeProj ? activeProj.anchor[0] : 0;
    const ay = activeProj ? activeProj.anchor[1] : 0;
    const azCoord = activeProj ? activeProj.anchor[2] : 0;
    const blendTarget = [ax * 0.44 + worldCenter[0] * 0.56, ay * 0.44, azCoord * 0.30];
    lookTarget = [
      lerp(blendTarget[0], worldCenter[0], pullOut),
      lerp(blendTarget[1], worldCenter[1], pullOut),
      lerp(blendTarget[2], worldCenter[2], pullOut),
    ];
    const tourDist = lerp(88, 134, smoothstep(0.05, 0.84, revealProgress));
    dist = lerp(tourDist, peakDist, pullOut);
    const camAz = clamp(ax * 0.0022, -0.20, 0.20);
    az = lerp(camAz, 0.0, pullOut) + pointerX * 0.03 + userOrbitYaw + breatheAz;
    el = lerp(0.14, 0.09, pullOut) + pointerY * 0.02 + userOrbitPitch + breatheEl;
  } else {
    lookTarget = [...worldCenter];
    dist = peakDist;
    az = pointerX * 0.035 + userOrbitYaw + breatheAz;
    el = 0.09 + pointerY * 0.02 + userOrbitPitch + breatheEl;
  }

  dist = clamp(dist * userZoom, 12, peakDist * 2.4);
  el = clamp(el, -1.15, 1.15);

  const cosEl = Math.cos(el);
  const dirX = Math.sin(az) * cosEl;
  const dirY = Math.sin(el);
  const dirZ = Math.cos(az) * cosEl;

  const finalTarget = [...lookTarget];
  const finalPos = [
    finalTarget[0] + dirX * dist,
    finalTarget[1] + dirY * dist,
    finalTarget[2] + dirZ * dist,
  ];

  return {
    pos: finalPos,
    target: finalTarget,
    fov,
    dist,
    az,
    el,
    viewOffsetX,
    viewOffsetY,
    heroBox: safeBox,
    isCompact,
    inkOpacity,
    graticuleOpacity,
    transitOpacity,
    unchartedOpacity,
    activeGalaxy,
    focusSlug,
    focusStarId,
    focusCore,
    flightSlug: activeFlightSlug,
    phase,
    progress,
    revealProgress,
    scrollProgress,
    isPointerHover: Boolean(targetState.isPointerHover),
  };
}

/**
 * Computes view-projection data matching Three.js PerspectiveCamera (right-handed),
 * including optional setViewOffset pixel shift (offsetX, offsetY).
 */
export function buildCameraBasis(pos, target, fovDeg, width, height, offsetX = 0, offsetY = 0) {
  const aspect = Math.max(width, 1) / Math.max(height, 1);
  const zAxis = vec3Norm(vec3Sub(pos, target)); // camera backward (+Z in camera space)
  const xAxis = vec3Norm(vec3Cross([0, 1, 0], zAxis)); // camera right
  const yAxis = vec3Cross(zAxis, xAxis); // camera up
  const f = 1 / Math.tan(((fovDeg * 0.5) * Math.PI) / 180);
  return { pos, target, xAxis, yAxis, zAxis, f, aspect, width, height, offsetX, offsetY };
}

export function projectPoint(wx, wy, wz, basis) {
  const dx = wx - basis.pos[0];
  const dy = wy - basis.pos[1];
  const dz = wz - basis.pos[2];

  const cx = dx * basis.xAxis[0] + dy * basis.xAxis[1] + dz * basis.xAxis[2];
  const cy = dx * basis.yAxis[0] + dy * basis.yAxis[1] + dz * basis.yAxis[2];
  const cz = dx * basis.zAxis[0] + dy * basis.zAxis[1] + dz * basis.zAxis[2];

  const depth = -cz; // positive in front of camera
  if (depth <= 0.25) return null;

  const ndcX = (cx * (basis.f / basis.aspect)) / depth;
  const ndcY = (cy * basis.f) / depth;
  const sx = (ndcX * 0.5 + 0.5) * basis.width - (basis.offsetX || 0);
  const sy = (0.5 - ndcY * 0.5) * basis.height - (basis.offsetY || 0);
  return { sx, sy, ndcX, ndcY, depth };
}

export function computeVerifySignature(phase, camPos, projects, basis, projectOpacityFn, recordStars = null) {
  let visibleCount = 0;
  for (let i = 0; i < projects.length; i += 1) {
    const p = projects[i];
    const alpha = projectOpacityFn ? projectOpacityFn(p) : 1;
    if (alpha < 0.14) continue;
    const pr = projectPoint(p.centroid[0], p.centroid[1], p.centroid[2], basis);
    if (pr && pr.sx >= -32 && pr.sx <= basis.width + 32 && pr.sy >= -32 && pr.sy <= basis.height + 32) {
      visibleCount += 1;
    }
  }
  const rx = Math.round(camPos[0]);
  const ry = Math.round(camPos[1]);
  const rz = Math.round(camPos[2]);
  if (phase === 'record' && Array.isArray(recordStars) && recordStars.length) {
    let recVis = 0;
    for (let i = 0; i < recordStars.length; i += 1) {
      const rs = recordStars[i];
      const pr = projectPoint(rs.wx, rs.wy, rs.wz, basis);
      if (pr && pr.sx >= -32 && pr.sx <= basis.width + 32 && pr.sy >= -32 && pr.sy <= basis.height + 32) recVis += 1;
    }
    return `${phase}:cam=${rx},${ry},${rz}:vis=${visibleCount}:rec=${recVis}`;
  }
  return `${phase}:cam=${rx},${ry},${rz}:vis=${visibleCount}`;
}

const GALAXY_BLOOM_WINDOWS = {
  axovion: [0.0, 0.29],
  institutions: [0.20, 0.52],
  systems: [0.44, 0.74],
  record: [0.64, 0.85],
};

export function computeProjectBloom(project, pose = null) {
  if (!pose || !isFiniteCoord(pose.scrollProgress) || pose.flightSlug || pose.phase === 'breath') {
    return { total: 1, planet: 1, dirs: 1, files: 1, driftY: 0, isWavefront: false };
  }
  if (pose.focusGalaxy && pose.phase === 'peak') {
    const active = project.galaxy === pose.focusGalaxy ? 1 : 0.25;
    return { total: active, planet: active, dirs: active, files: active, driftY: 0, isWavefront: active === 1 };
  }

  const sp = clamp(pose.scrollProgress, 0, 1);
  const [gStart, gEnd] = GALAXY_BLOOM_WINDOWS[project.galaxy] || [0.44, 0.74];
  const span = Math.max(gEnd - gStart, 0.08);
  const rank = project.galaxyRank || 0;
  const totalInGal = Math.max(project.galaxyTotal || 1, 1);
  const rankFrac = totalInGal > 1 ? rank / (totalInGal - 1) : 0;

  const pStart = gStart + rankFrac * span * 0.58;
  const pDur = span * 0.42;
  let raw = (sp - pStart) / Math.max(pDur, 0.01);

  if (project.galaxy === 'axovion' && rank === 0 && sp < 0.08) {
    raw = Math.max(raw, 0.56);
  } else if (project.galaxy === 'axovion' && rank === 1 && sp < 0.08) {
    raw = Math.max(raw, 0.34);
  }

  const total = smoothstep(0, 1, clamp(raw, 0, 1));
  const planet = smoothstep(0, 0.48, total);
  const dirs = smoothstep(0.14, 0.78, total);
  const files = smoothstep(0.38, 1.0, total);

  const past = clamp((sp - gEnd) / 0.22, 0, 1);
  const peakGather = smoothstep(0.80, 0.94, sp);
  const liftAmount = project.galaxy === 'axovion' ? 9.0 : project.galaxy === 'institutions' ? 6.0 : 4.0;
  const driftY = past * (1.0 - peakGather) * liftAmount;
  const isWavefront = raw > 0.08 && raw <= 1.18;

  return { total, planet, dirs, files, driftY, isWavefront };
}

export function getActiveWavefrontProject(model, pose) {
  if (!model || !model.projects.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < model.projects.length; i += 1) {
    const p = model.projects[i];
    const b = computeProjectBloom(p, pose);
    if (b.total < 0.08) continue;
    const score =
      (b.isWavefront ? 10 : 0) +
      (p.isFlagship ? 3.5 : 0) +
      (b.total < 0.99 ? b.total * 4.0 : 0) +
      (p.galaxyIdx || 0) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best || model.cycleOrder[0] || null;
}

export function computeQuadArcPoint(ax, ay, az, bx, by, bz, seed = 0, outCtrl = null) {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const mz = (az + bz) * 0.5;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 1;
  // Orthogonal tangent bow around Z + subtle depth bow so lines curve silkily like cosmic orbits
  const sign = (seed & 1) === 0 ? 1 : -1;
  const px = -dy / len;
  const py = dx / len;
  const bow = clamp(len * (0.18 + ((seed % 5) * 0.03)), 0.32, 4.2) * sign;
  const zBow = ((seed % 3) - 1) * clamp(len * 0.10, 0.16, 1.8);
  const cx = mx + px * bow;
  const cy = my + py * bow;
  const cz = mz + zBow;
  if (outCtrl) {
    outCtrl[0] = cx;
    outCtrl[1] = cy;
    outCtrl[2] = cz;
    return outCtrl;
  }
  return [cx, cy, cz];
}

export function computeConstellationAlpha(project, pose, hoveredProject, selectedProject) {
  const bloom = computeProjectBloom(project, pose);
  if (bloom.total <= 0.01) return 0;

  let base = pose.inkOpacity * 0.55;
  if (pose.flightSlug) {
    return pose.flightSlug === project.slug ? 1.0 : (pose.isCompact ? 0.0 : 0.06);
  }
  if (hoveredProject && hoveredProject.slug === project.slug) return 1.0;
  if (selectedProject && selectedProject.slug === project.slug) {
    base = Math.max(pose.inkOpacity, 0.94);
  } else if (pose.focusSlug && pose.focusSlug === project.slug) {
    base = Math.max(pose.inkOpacity, 0.94);
  } else if (pose.phase === 'peak') {
    if (pose.activeGalaxy) {
      base = project.galaxy === pose.activeGalaxy ? pose.inkOpacity : pose.inkOpacity * 0.22;
    } else {
      base = pose.inkOpacity;
    }
  } else if (pose.phase === 'breath') {
    base = pose.inkOpacity * (project.isFlagship ? 1.0 : 0.72);
  } else if (pose.phase === 'hero') {
    const heroG = pose.activeGalaxy || 'axovion';
    base = project.galaxy === heroG
      ? (project.isFlagship ? pose.inkOpacity : pose.inkOpacity * 0.68)
      : (pose.isCompact ? 0.0 : pose.inkOpacity * 0.14);
  } else if (pose.activeGalaxy) {
    base = project.galaxy === pose.activeGalaxy ? pose.inkOpacity : pose.inkOpacity * 0.26;
  }
  return base * (0.14 + bloom.total * 0.86);
}

export function computeRecordAlpha(pose, isHovered) {
  if (pose.flightSlug) return pose.isCompact ? 0.0 : 0.06;
  if (isHovered) return 1.0;
  let scrollMul = 1.0;
  if (isFiniteCoord(pose.scrollProgress) && !(pose.focusGalaxy === 'record' && pose.phase === 'peak') && pose.phase !== 'breath') {
    scrollMul = smoothstep(0.60, 0.82, pose.scrollProgress);
  }
  if (scrollMul <= 0.01) return 0;
  if (pose.phase === 'peak') {
    if (pose.activeGalaxy) {
      return (pose.activeGalaxy === 'record' ? 1.0 : pose.inkOpacity * 0.22) * scrollMul;
    }
    return pose.inkOpacity * 0.82 * scrollMul;
  }
  if (pose.phase === 'record' || pose.activeGalaxy === 'record') return pose.inkOpacity * scrollMul;
  if (pose.phase === 'hero') return (pose.isCompact ? 0.0 : pose.inkOpacity * 0.08) * scrollMul;
  if (pose.phase === 'breath') return pose.inkOpacity * 0.65;
  return pose.inkOpacity * 0.22 * scrollMul;
}

/* -------------------------------------------------------------------------- */
/*  DOM Mounting & Poster Handoff Helpers                                     */
/* -------------------------------------------------------------------------- */

export function prepareAtlasContainer(container, modeLabel) {
  if (!container) return null;
  if (typeof window !== 'undefined') {
    const pos = window.getComputedStyle(container).position;
    if (pos === 'static') {
      container.style.position = 'relative';
    }
  }
  // Remove any previously mounted atlas element we own without touching sibling HUD/poster nodes
  const existing = container.querySelectorAll('.atlas-canvas-el');
  existing.forEach((node) => node.remove());
  container.setAttribute('data-atlas-mode', modeLabel);
  return container;
}

export function revealMountedAtlas(container) {
  if (!container) return;
  container.setAttribute('data-atlas-ready', 'true');
  container.setAttribute('data-atlas-mounted', 'true');
  const posters = container.querySelectorAll('[data-atlas-poster], .atlas-hero__fallback');
  posters.forEach((el) => {
    el.setAttribute('data-atlas-poster-hidden', 'true');
    el.setAttribute('data-atlas-mounted', 'true');
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
  });
}

export function restoreAtlasPosters(container) {
  if (!container) return;
  container.removeAttribute('data-atlas-ready');
  container.removeAttribute('data-atlas-mounted');
  container.removeAttribute('data-atlas-mode');
  const posters = container.querySelectorAll('[data-atlas-poster-hidden="true"]');
  posters.forEach((el) => {
    el.removeAttribute('data-atlas-poster-hidden');
    el.removeAttribute('data-atlas-mounted');
    el.style.opacity = '';
    el.style.pointerEvents = '';
  });
}

/* -------------------------------------------------------------------------- */
/*  3D Orbital Geometry, Shaded Spheres & Celestial Graticule (Canvas2D)      */
/* -------------------------------------------------------------------------- */

/**
 * Computes deterministic tilted 3D orbital ellipse rings for a project universe
 * or galaxy centerpiece, shared across Canvas2D fallback and static SVG.
 */
export function stepAtlasOrbits(model, elapsedSec) {
  if (!model) return null;
  for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
    const proj = model.projects[pIdx];
    const [ax, ay, az] = proj.anchor;
    const [tiltX, tiltY] = proj.diskTilt || [0.18, -0.16];
    for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
      const st = proj.stars[sIdx];
      if (st.kind === 'dir') {
        const ang = (st.orbitAngle || 0) + elapsedSec * (st.orbitSpeed || 0.22) * 0.65;
        const r = st.orbitRadius || 6.4;
        const [rx, ry, rz] = rotateDiskXY(Math.cos(ang) * r, Math.sin(ang) * r, 0, tiltX, tiltY);
        st.wx = ax + rx;
        st.wy = ay + ry;
        st.wz = az + rz;
      }
      if (st.pickEntry) {
        st.pickEntry.wx = st.wx;
        st.pickEntry.wy = st.wy;
        st.pickEntry.wz = st.wz;
      }
    }
  }
  return null;
}

export function computePlanetRadius(proj) {
  if (isFiniteCoord(proj?.planetRadius)) return proj.planetRadius;
  const starLen = proj?.stars?.length || 4;
  return clamp(3.3 + Math.sqrt(Math.max(starLen, 4)) * 0.08, 3.3, 5.0);
}

export function getProjectOrbitalRings(proj) {
  const [cx, cy, cz] = proj.anchor || proj.centroid || [0, 0, 0];
  const radii = Array.isArray(proj.orbitalRings) && proj.orbitalRings.length
    ? proj.orbitalRings
    : [5.4, 7.6, 9.8, 12.0, 14.2];
  const [tiltX, tiltY] = proj.diskTilt || [0.18, -0.16];
  return radii.map((radius, idx) => ({
    cx,
    cy,
    cz,
    radius,
    tiltX,
    tiltY,
    tint: idx % 2 === 0 ? 'warm' : 'slate',
  }));
}

export function buildDiskRingPoints(cx, cy, cz, radius, tiltX, tiltY, segments = 56) {
  const pts = [];
  for (let s = 0; s <= segments; s += 1) {
    const a = (s / segments) * Math.PI * 2;
    const [rx, ry, rz] = rotateDiskXY(Math.cos(a) * radius, Math.sin(a) * radius, 0, tiltX, tiltY);
    pts.push([cx + rx, cy + ry, cz + rz]);
  }
  return pts;
}

export function buildTiltedRingPoints(cx, cy, cz, radius, tiltX, tiltZ, segments = 48) {
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);
  const pts = [];
  for (let s = 0; s <= segments; s += 1) {
    const a = (s / segments) * Math.PI * 2;
    const lx = Math.cos(a) * radius;
    const lz = Math.sin(a) * radius;
    const y1 = -lz * sinX;
    const z1 = lz * cosX;
    const x2 = lx * cosZ - y1 * sinZ;
    const y2 = lx * sinZ + y1 * cosZ;
    pts.push([cx + x2, cy + y2, cz + z1]);
  }
  return pts;
}

function drawShadedSphere2D(ctx, sx, sy, radius, kind, alpha) {
  if (radius <= 0.3 || alpha <= 0.02) return;
  let hi;
  let mid;
  let edge;
  if (kind === 'accent') {
    hi = '#FFB29F';
    mid = PALETTE.accent;
    edge = '#7D2212';
  } else if (kind === 'warm') {
    hi = '#FFE6BA';
    mid = PALETTE.warmMetal;
    edge = '#6E4E1F';
  } else if (kind === 'steel') {
    hi = '#D9DFEB';
    mid = PALETTE.slateMetal;
    edge = '#384152';
  } else {
    hi = '#FFFFFF';
    mid = PALETTE.inkSoft;
    edge = '#4E5668';
  }

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const g = ctx.createRadialGradient(
    sx - radius * 0.34,
    sy - radius * 0.34,
    Math.max(0.2, radius * 0.08),
    sx,
    sy,
    radius,
  );
  g.addColorStop(0, hi);
  g.addColorStop(0.56, mid);
  g.addColorStop(1, edge);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProjectCore2D(ctx, proj, pr, radius, isActive, alpha) {
  if (!pr || alpha <= 0.04) return;
  const gId = proj.galaxy || 'systems';
  const hi = isActive
    ? '#FFBBA8'
    : gId === 'axovion'
      ? '#6D768B'
      : gId === 'institutions'
        ? '#F3EFE6'
        : gId === 'record'
          ? '#FFE6BA'
          : '#B8C1D1';
  const mid = isActive
    ? '#C9442B'
    : gId === 'axovion'
      ? '#252C3D'
      : gId === 'institutions'
        ? '#455A7D'
        : gId === 'record'
          ? '#D9A45B'
          : '#5C6679';
  const dark = gId === 'record' ? '#5A3A12' : '#111622';
  const rimRgb = isActive
    ? PALETTE.accentRgb
    : gId === 'axovion'
      ? PALETTE.accentRgb
      : gId === 'institutions'
        ? PALETTE.inkRgb
        : gId === 'record'
          ? PALETTE.warmMetalRgb
          : PALETTE.slateMetalRgb;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0.08, 0.98);
  ctx.translate(pr.sx, pr.sy);

  // Soft atmospheric Fresnel halo
  const halo = ctx.createRadialGradient(0, 0, radius * 0.75, 0, 0, radius * 1.48);
  halo.addColorStop(0, rgba(rimRgb, isActive ? 0.38 : 0.22));
  halo.addColorStop(1, rgba(rimRgb, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.48, 0, Math.PI * 2);
  ctx.fill();

  // Lit planetary sphere
  const sphereGrad = ctx.createRadialGradient(-radius * 0.34, -radius * 0.34, radius * 0.08, 0, 0, radius);
  sphereGrad.addColorStop(0, hi);
  sphereGrad.addColorStop(0.55, mid);
  sphereGrad.addColorStop(1, dark);
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle continental / tectonic rim band
  ctx.strokeStyle = rgba(isActive ? PALETTE.accentRgb : rimRgb, isActive ? 0.78 : 0.42);
  ctx.lineWidth = Math.max(0.8, radius * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawProjectedPolyline2D(ctx, points3D, basis) {
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < points3D.length; i += 1) {
    const p = points3D[i];
    const pr = projectPoint(p[0], p[1], p[2], basis);
    if (!pr) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(pr.sx, pr.sy);
      started = true;
    } else {
      ctx.lineTo(pr.sx, pr.sy);
    }
  }
  ctx.stroke();
}

function drawGraticule2D(ctx, model, basis, opacity) {
  if (opacity <= 0.005) return;
  const center = model.rig.worldBounds.center;
  const R = model.rig.skyRadius;

  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.sepiaRgb, opacity);
  ctx.lineWidth = 1;

  // 3 concentric planisphere declination rings in the XY galactic sky plane
  const ringRadii = [R * 0.48, R * 0.86, R * 1.18];
  const segments = 72;
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx += 1) {
    const rad = ringRadii[rIdx];
    const pts = [];
    for (let s = 0; s <= segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      pts.push([center[0] + Math.cos(a) * rad, center[1] + Math.sin(a) * rad, center[2]]);
    }
    drawProjectedPolyline2D(ctx, pts, basis);
  }

  // Degree ticks along outer XY planisphere ring every 15 deg
  const outerR = R * 1.18;
  ctx.beginPath();
  for (let deg = 0; deg < 360; deg += 15) {
    const a = (deg * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const tickIn = outerR - (isCardinal ? R * 0.065 : R * 0.028);
    const p0 = projectPoint(center[0] + Math.cos(a) * tickIn, center[1] + Math.sin(a) * tickIn, center[2], basis);
    const p1 = projectPoint(center[0] + Math.cos(a) * outerR, center[1] + Math.sin(a) * outerR, center[2], basis);
    if (p0 && p1) {
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
    }
  }
  ctx.stroke();

  // Quadrant meridian crosshair hairlines + subtle 3D equatorial/polar depth arcs
  ctx.strokeStyle = rgba(PALETTE.sepiaRgb, opacity * 0.68);
  const axisR = R * 1.24;
  drawProjectedPolyline2D(
    ctx,
    [
      [center[0] - axisR, center[1], center[2]],
      [center[0] + axisR, center[1], center[2]],
    ],
    basis,
  );
  drawProjectedPolyline2D(
    ctx,
    [
      [center[0], center[1] - axisR, center[2]],
      [center[0], center[1] + axisR, center[2]],
    ],
    basis,
  );

  const merR = R * 1.14;
  const xzPts = [];
  const yzPts = [];
  for (let s = 0; s <= 64; s += 1) {
    const a = (s / 64) * Math.PI * 2;
    xzPts.push([center[0] + Math.cos(a) * merR, center[1], center[2] + Math.sin(a) * merR]);
    yzPts.push([center[0], center[1] + Math.sin(a) * merR, center[2] + Math.cos(a) * merR]);
  }
  ctx.strokeStyle = rgba(PALETTE.sepiaRgb, opacity * 0.48);
  drawProjectedPolyline2D(ctx, xzPts, basis);
  drawProjectedPolyline2D(ctx, yzPts, basis);

  // Galaxy local declination plates + registration hairline ticks so close-up galaxy views
  // and the Hero plate always sit inside crisp Swiss astronomical coordinate circles
  for (let i = 0; i < model.galaxies.length; i += 1) {
    const g = model.galaxies[i];
    const gb = model.rig.galaxyBounds[g.id];
    if (!gb) continue;
    const gRad = Math.max(gb.radius * 0.92, 10);
    const localRings = [gRad * 0.55, gRad * 1.02];
    ctx.strokeStyle = rgba(PALETTE.sepiaRgb, opacity * 0.82);
    for (let r = 0; r < localRings.length; r += 1) {
      const pts = [];
      for (let s = 0; s <= 56; s += 1) {
        const a = (s / 56) * Math.PI * 2;
        pts.push([gb.center[0] + Math.cos(a) * localRings[r], gb.center[1] + Math.sin(a) * localRings[r], gb.center[2]]);
      }
      drawProjectedPolyline2D(ctx, pts, basis);
    }
    ctx.beginPath();
    for (let deg = 0; deg < 360; deg += 30) {
      const a = (deg * Math.PI) / 180;
      const tIn = localRings[1] - (deg % 90 === 0 ? gRad * 0.09 : gRad * 0.045);
      const p0 = projectPoint(gb.center[0] + Math.cos(a) * tIn, gb.center[1] + Math.sin(a) * tIn, gb.center[2], basis);
      const p1 = projectPoint(gb.center[0] + Math.cos(a) * localRings[1], gb.center[1] + Math.sin(a) * localRings[1], gb.center[2], basis);
      if (p0 && p1) {
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
      }
    }
    ctx.stroke();

    const pr = projectPoint(gb.center[0], gb.center[1], gb.center[2], basis);
    if (!pr) continue;
    ctx.strokeStyle = rgba(PALETTE.sepiaRgb, opacity * 1.2);
    const tick = 8;
    const gap = 4;
    ctx.beginPath();
    ctx.moveTo(pr.sx - gap - tick, pr.sy);
    ctx.lineTo(pr.sx - gap, pr.sy);
    ctx.moveTo(pr.sx + gap, pr.sy);
    ctx.lineTo(pr.sx + gap + tick, pr.sy);
    ctx.moveTo(pr.sx, pr.sy - gap - tick);
    ctx.lineTo(pr.sx, pr.sy - gap);
    ctx.moveTo(pr.sx, pr.sy + gap);
    ctx.lineTo(pr.sx, pr.sy + gap + tick);
    ctx.stroke();
  }

  ctx.restore();
}

const SHORT_PROJECT_NAMES = Object.freeze({
  'astc-portal': 'ASTC Portal',
  'ptut-100-projects': 'PTUT 100 Projects',
  'sited-2027': 'SITED 2027',
  guidelens: 'GuideLens',
  'taxflow-ai': 'TaxFlow AI',
  'axovion-crm': 'Axovion CRM',
  'ptut-guard-ai': 'PTUT Guard AI',
  'n8n-automation-suite': 'n8n Suite',
  'ptut-timetable-manager': 'PTUT Timetable',
  '100-projects-student-portal': 'Student Portal',
  'super-ai-business-os': 'Super AI OS',
  'school-management-system': 'School System',
  pourify: 'Pourify',
  'auto-qa': 'Auto QA',
  'docaudit-studio': 'DocAudit Studio',
  'multimodal-google-agent': 'Google Agent',
  'marketintel-report': 'MarketIntel',
  'linkedin-content-generator': 'LinkedIn Studio',
  exampaperpro: 'ExamPaperPro',
  'automation-analyzer': 'Automation Analyzer',
  'ptut-lms-attendance': 'PTUT LMS',
  'aica-erp': 'AICA ERP',
  aquadrop: 'AquaDrop',
});

export function shortProjectLabel(project) {
  if (!project) return '';
  if (SHORT_PROJECT_NAMES[project.slug]) return SHORT_PROJECT_NAMES[project.slug];
  const name = String(project.name || project.slug || '');
  return name.length > 22 ? `${name.slice(0, 20)}...` : name;
}

function circleIntersectsBox(cx, cy, r, box) {
  const closestX = clamp(cx, box.x0, box.x1);
  const closestY = clamp(cy, box.y0, box.y1);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

function segmentIntersectsBox(ax, ay, bx, by, box) {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const p = [-dx, dx, -dy, dy];
  const q = [ax - box.x0, box.x1 - ax, ay - box.y0, box.y1 - ay];
  for (let i = 0; i < 4; i += 1) {
    if (Math.abs(p[i]) < 1e-6) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

function boxesOverlapPad(a, b, pad = 6) {
  return !(
    a.x1 + pad < b.x0 ||
    a.x0 - pad > b.x1 ||
    a.y1 + pad < b.y0 ||
    a.y0 - pad > b.y1
  );
}

/**
 * Shared lightweight cartographic label + vermilion leader overlay inside .atlas-stage.
 * Styled via CSS classes (.atlas-labels, .atlas-label, .atlas-label--active, .atlas-leader)
 * with zero inline literal colors or font-family overrides.
 */
export function createCartographicLabelOverlay(container) {
  if (!container || typeof document === 'undefined') {
    return { update() {}, destroy() {} };
  }

  const root = document.createElement('div');
  root.className = 'atlas-labels atlas-canvas-el';
  root.setAttribute('aria-hidden', 'true');
  root.style.position = 'absolute';
  root.style.inset = '0';
  root.style.pointerEvents = 'none';
  root.style.overflow = 'hidden';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'atlas-leader');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.style.inset = '0';
  svg.style.width = '100%';
  svg.style.height = '100%';
  svg.style.overflow = 'visible';
  svg.style.pointerEvents = 'none';

  const leader = document.createElementNS(svgNS, 'polyline');
  leader.setAttribute('class', 'atlas-leader__line');
  leader.setAttribute('fill', 'none');
  leader.setAttribute('points', '');
  svg.appendChild(leader);
  root.appendChild(svg);

  const activeEl = document.createElement('span');
  activeEl.className = 'atlas-label atlas-label--active';
  activeEl.style.position = 'absolute';
  activeEl.style.top = '0';
  activeEl.style.left = '0';
  activeEl.style.display = 'none';
  root.appendChild(activeEl);

  const POOL_SIZE = 10;
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    const el = document.createElement('span');
    el.className = 'atlas-label';
    el.style.position = 'absolute';
    el.style.top = '0';
    el.style.left = '0';
    el.style.display = 'none';
    root.appendChild(el);
    pool.push(el);
  }

  container.appendChild(root);

  function update({ model, pose, basis, activePick, selectedProject, width, height }) {
    if (!model || !pose || !basis || width < 40 || height < 40) return;

    const showLabels =
      pose.phase === 'hero' ||
      pose.phase === 'peak' ||
      pose.phase === 'axovion' ||
      pose.phase === 'institutions' ||
      pose.phase === 'systems' ||
      pose.phase === 'record';

    if (!showLabels) {
      leader.setAttribute('points', '');
      activeEl.style.display = 'none';
      for (let i = 0; i < pool.length; i += 1) pool[i].style.display = 'none';
      return;
    }

    const isPhone = width < 540;
    const clip = pose.heroBox
      ? {
          left: pose.heroBox.left + 4,
          right: pose.heroBox.right - 4,
          top: pose.heroBox.top + 4,
          bottom: pose.heroBox.bottom - 4,
        }
      : {
          left: isPhone ? 12 : 24,
          right: width - (isPhone ? 12 : 24),
          top: isPhone ? 116 : 112,
          bottom: height - (isPhone ? 185 : 155),
        };

    // Build screen-space obstacle dots & project bounding boxes cleanly without choking on 1,916 leaves
    const visibleStars = [];
    const projBoundsMap = new Map();
    const refDist = Math.max(model.rig.skyRadius * 1.65, 52);
    const flightFocusProj = pose.flightSlug && model.projectBySlug.has(pose.flightSlug)
      ? model.projectBySlug.get(pose.flightSlug)
      : null;

    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      const p = model.projects[pIdx];
      const alpha = computeConstellationAlpha(p, pose, activePick?.project, selectedProject);
      if (alpha < 0.14) continue;
      const isDetailTarget = flightFocusProj && flightFocusProj.slug === p.slug;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let count = 0;
      for (let sIdx = 0; sIdx < p.stars.length; sIdx += 1) {
        const st = p.stars[sIdx];
        if (!isDetailTarget && st.kind === 'file' && sIdx > 12) continue;
        const pr = projectPoint(st.wx, st.wy, st.wz, basis);
        if (!pr) continue;
        const depthScale = clamp(refDist / Math.max(pr.depth, 18), 0.55, 1.85);
        const isPlanetCore = sIdx === p.hubIdx || st.kind === 'repo';
        const rad = isPlanetCore
          ? clamp((p.planetRadius || 1.8) * depthScale * 1.35, 6, 22)
          : st.kind === 'dir'
            ? clamp((2.6 + st.weight * 2.4) * depthScale, 3.2, 10)
            : clamp((1.5 + st.weight * 2.0) * depthScale, 1.8, 6.2);
        visibleStars.push({ sx: pr.sx, sy: pr.sy, r: rad + 5.0, slug: p.slug });
        if (sIdx === p.hubIdx || st.kind === 'dir' || isDetailTarget) {
          if (pr.sx - rad < minX) minX = pr.sx - rad;
          if (pr.sy - rad < minY) minY = pr.sy - rad;
          if (pr.sx + rad > maxX) maxX = pr.sx + rad;
          if (pr.sy + rad > maxY) maxY = pr.sy + rad;
          count += 1;
        }
      }
      if (count > 0) {
        const repoPr = projectPoint(p.anchor[0], p.anchor[1], p.anchor[2], basis);
        projBoundsMap.set(p.slug, {
          minX,
          minY,
          maxX,
          maxY,
          cx: repoPr ? repoPr.sx : (minX + maxX) * 0.5,
          cy: repoPr ? repoPr.sy : (minY + maxY) * 0.5,
        });
      }
    }

    const placed = [];
    let activeShown = false;
    let activeSlug = null;

    // 1. Active vermilion node orthogonal leader line + callout
    if (activePick && (pose.isPointerHover || pose.flightSlug)) {
      const pr = projectPoint(activePick.wx, activePick.wy, activePick.wz, basis);
      const inClip =
        pr &&
        pr.sx >= clip.left - 8 &&
        pr.sx <= clip.right + 8 &&
        pr.sy >= clip.top - 8 &&
        pr.sy <= clip.bottom + 8;

      if (inClip) {
        let text = 'Milestone';
        if (activePick.kind === 'project' && activePick.project) {
          const title = shortProjectLabel(activePick.project);
          const star = activePick.star || {};
          if (star.kind === 'dir') {
            const dirName = String(star.dir || star.label || '');
            text = !pose.isCompact ? `${title}: ${dirName}/` : `${dirName}/`;
          } else if (star.kind === 'file') {
            const fileBase = star.file ? String(star.file).split('/').pop() : '';
            text = fileBase && !pose.isCompact ? `${star.label} (${fileBase})` : (fileBase || star.label);
          } else {
            text = title;
          }
          activeSlug = activePick.project.slug;
        } else {
          text = activePick.star?.label || 'Milestone';
          activeSlug = 'record';
        }
        activeEl.textContent = smartTruncate(text, isPhone ? 24 : 34);

        activeEl.style.display = 'inline-block';
        const measuredW = activeEl.offsetWidth || clamp(activeEl.textContent.length * 6.8 + 14, 72, 236);
        const measuredH = activeEl.offsetHeight || 22;
        const lx = clamp(pr.sx + 22, clip.left, Math.max(clip.left, clip.right - measuredW));
        const ly = clamp(pr.sy - measuredH * 0.5, clip.top, Math.max(clip.top, clip.bottom - measuredH));
        leader.setAttribute('points', '');
        activeEl.style.transform = `translate3d(${Math.round(lx)}px, ${Math.round(ly)}px, 0)`;
        activeShown = true;
      } else {
        leader.setAttribute('points', '');
        activeEl.style.display = 'none';
      }
    } else {
      leader.setAttribute('points', '');
      activeEl.style.display = 'none';
    }

    // Never scatter noisy bordered string boxes across idle space (zero string clutter)
    for (let i = 0; i < pool.length; i += 1) {
      pool[i].style.display = 'none';
    }
    return;

    // 2. Legacy placement block kept unreachable after early return above:
    const candidates = [];
    const hoveredSubStar =
      activePick?.kind === 'project' &&
      activePick.project &&
      (activePick.star?.kind === 'dir' || activePick.star?.kind === 'file')
        ? activePick.project
        : null;
    const solarFocusProj = flightFocusProj || hoveredSubStar;

    if (solarFocusProj) {
      const repoStar = solarFocusProj.stars[solarFocusProj.hubIdx] || solarFocusProj.stars[0];
      if (repoStar && !(activePick?.kind === 'project' && activePick.star?.id === repoStar.id)) {
        candidates.push({
          text: shortProjectLabel(solarFocusProj),
          pt: [repoStar.wx, repoStar.wy, repoStar.wz],
          slug: null,
          priority: 5,
        });
      }
      const dirStars = solarFocusProj.stars
        .map((st, idx) => ({
          st,
          idx,
          score: (st.kind === 'dir' ? 10 : 0) + (st.fileCount || 1) * 0.25 + st.weight * 2 + Math.min((solarFocusProj.adjacency[idx] || []).length, 8) * 0.15,
        }))
        .filter((item) => item.st.kind === 'dir')
        .sort((a, b) => b.score - a.score);
      for (let i = 0; i < dirStars.length && candidates.length < 10; i += 1) {
        const { st } = dirStars[i];
        if (activePick?.kind === 'project' && activePick.star?.id === st.id) continue;
        const dirText = smartTruncate(`${st.dir || st.label}/`, isPhone ? 18 : 24);
        candidates.push({ text: dirText, pt: [st.wx, st.wy, st.wz], slug: null, priority: 3 });
      }
    } else if (pose.phase === 'peak') {
      if (pose.activeGalaxy === 'record') {
        for (let i = 0; i < model.recordStars.length; i += 2) {
          const rs = model.recordStars[i];
          const t = rs.label.length > 22 ? `${rs.label.slice(0, 20)}...` : rs.label;
          candidates.push({ text: t, pt: [rs.wx, rs.wy, rs.wz], slug: null, priority: 2 });
        }
      } else {
        for (let i = 0; i < model.projects.length; i += 1) {
          const p = model.projects[i];
          if (p.slug === activeSlug) continue;
          if (pose.activeGalaxy && p.galaxy !== pose.activeGalaxy) continue;
          const prio = (p.isFlagship ? 4 : 1) + Math.min(p.stars.length / 80, 1.5);
          candidates.push({ text: shortProjectLabel(p), pt: p.anchor, slug: p.slug, priority: prio });
        }
        const recBounds = model.rig.galaxyBounds.record;
        if (!pose.activeGalaxy && recBounds && activeSlug !== 'record') {
          candidates.push({ text: 'The Record', pt: recBounds.center, slug: null, priority: 2.5 });
        }
      }
    } else if (pose.phase === 'hero') {
      const heroG = pose.activeGalaxy || 'axovion';
      for (let i = 0; i < model.projects.length; i += 1) {
        const p = model.projects[i];
        if (p.galaxy !== heroG || p.slug === activeSlug) continue;
        candidates.push({
          text: shortProjectLabel(p),
          pt: p.anchor,
          slug: p.slug,
          priority: p.isFlagship ? 3 : 1,
        });
      }
    } else if (pose.phase === 'record') {
      for (let i = 0; i < model.recordStars.length; i += 2) {
        const rs = model.recordStars[i];
        const t = rs.label.length > 22 ? `${rs.label.slice(0, 20)}...` : rs.label;
        candidates.push({ text: t, pt: [rs.wx, rs.wy, rs.wz], slug: null, priority: 2 });
      }
    } else {
      const gId = pose.activeGalaxy || pose.phase;
      for (let i = 0; i < model.projects.length; i += 1) {
        const p = model.projects[i];
        if (p.galaxy !== gId || p.slug === activeSlug) continue;
        candidates.push({
          text: shortProjectLabel(p),
          pt: p.anchor,
          slug: p.slug,
          priority: (p.isFlagship ? 3 : 1) + Math.min(p.stars.length / 100, 1.2),
        });
      }
    }

    candidates.sort((a, b) => b.priority - a.priority);
    const maxTotal = isPhone ? 4 : pose.isCompact ? 6 : 10;
    const maxPeripheral = Math.max(0, maxTotal - (activeShown ? 1 : 0));
    const clipCenterX = (clip.left + clip.right) * 0.5;
    const clipCenterY = (clip.top + clip.bottom) * 0.5;
    let used = 0;

    for (let i = 0; i < candidates.length && used < maxPeripheral && used < pool.length; i += 1) {
      const c = candidates[i];
      const pb = c.slug ? projBoundsMap.get(c.slug) : null;
      let b = pb;
      if (!b) {
        const pr = projectPoint(c.pt[0], c.pt[1], c.pt[2], basis);
        if (!pr) continue;
        b = { minX: pr.sx - 10, minY: pr.sy - 10, maxX: pr.sx + 10, maxY: pr.sy + 10, cx: pr.sx, cy: pr.sy };
      }
      if (b.cx < clip.left || b.cx > clip.right || b.cy < clip.top || b.cy > clip.bottom) continue;

      const el = pool[used];
      el.textContent = c.text;
      el.style.display = 'inline-block';
      const w = el.offsetWidth || clamp(c.text.length * 6.8 + 14, 58, 175);
      const h = el.offsetHeight || 22;

      const pads = [10, 18];
      let bestSpot = null;
      let bestScore = Infinity;

      for (let p = 0; p < pads.length; p += 1) {
        const pad = pads[p];
        const anchors = [
          [b.cx - w * 0.5, b.minY - pad - h], // top-center
          [b.maxX + pad, b.minY - pad * 0.5 - h], // top-right
          [b.maxX + pad, b.cy - h * 0.5], // right
          [b.maxX + pad, b.maxY + pad * 0.5], // bottom-right
          [b.cx - w * 0.5, b.maxY + pad], // bottom-center
          [b.minX - pad - w, b.maxY + pad * 0.5], // bottom-left
          [b.minX - pad - w, b.cy - h * 0.5], // left
          [b.minX - pad - w, b.minY - pad * 0.5 - h], // top-left
        ];

        for (let a = 0; a < anchors.length; a += 1) {
          const lx = anchors[a][0];
          const ly = anchors[a][1];
          const box = { x0: lx, y0: ly, x1: lx + w, y1: ly + h };
          if (box.x0 < clip.left + 4 || box.x1 > clip.right - 4 || box.y0 < clip.top + 4 || box.y1 > clip.bottom - 4) {
            continue;
          }
          if (placed.some((prev) => boxesOverlapPad(box, prev, isPhone ? 10 : 7))) {
            continue;
          }
          let starHit = false;
          let minStarClearance = 999;
          for (let s = 0; s < visibleStars.length; s += 1) {
            const st = visibleStars[s];
            if (circleIntersectsBox(st.sx, st.sy, st.r, box)) {
              starHit = true;
              break;
            }
            const cxClamp = clamp(st.sx, box.x0, box.x1);
            const cyClamp = clamp(st.sy, box.y0, box.y1);
            const d = Math.hypot(st.sx - cxClamp, st.sy - cyClamp) - st.r;
            if (d < minStarClearance) minStarClearance = d;
          }
          if (starHit) continue;

          // Prefer spots pointing outward from the chart center and generously clear of stars
          const boxCx = lx + w * 0.5;
          const boxCy = ly + h * 0.5;
          const outDot =
            (boxCx - b.cx) * (b.cx - clipCenterX) +
            (boxCy - b.cy) * (b.cy - clipCenterY);
          const outwardBonus = outDot > 0 ? -18 : 0;
          const score = p * 25 - Math.min(minStarClearance, 24) * 1.8 + outwardBonus;
          if (score < bestScore) {
            bestScore = score;
            bestSpot = { lx, ly, box };
          }
        }
      }

      if (!bestSpot) {
        el.style.display = 'none';
        continue;
      }

      placed.push(bestSpot.box);
      el.style.transform = `translate3d(${Math.round(bestSpot.lx)}px, ${Math.round(bestSpot.ly)}px, 0)`;
      used += 1;
    }

    for (let i = used; i < pool.length; i += 1) {
      pool[i].style.display = 'none';
    }
  }

  function clear() {
    leader.setAttribute('points', '');
    activeEl.style.display = 'none';
    for (let i = 0; i < pool.length; i += 1) {
      pool[i].style.display = 'none';
    }
  }

  function destroy() {
    root.remove();
  }

  return { update, clear, destroy };
}

function drawTransitArcs2D(ctx, model, basis, opacity, activeGalaxy) {
  if (opacity <= 0.005 || !model.transitArcs.length) return;
  ctx.save();
  ctx.setLineDash([3, 5]);
  for (let i = 0; i < model.transitArcs.length; i += 1) {
    const arc = model.transitArcs[i];
    const isActive =
      activeGalaxy &&
      (arc.fromGalaxy === activeGalaxy || arc.toGalaxy === activeGalaxy);
    ctx.strokeStyle = isActive
      ? rgba(PALETTE.accentRgb, Math.min(opacity * 1.15, 0.42))
      : rgba(PALETTE.sepiaRgb, opacity * 0.72);
    ctx.lineWidth = isActive ? 1.15 : 0.85;
    drawProjectedPolyline2D(ctx, arc.points, basis);
  }
  ctx.restore();
}

function drawSurveyReticle2D(ctx, x, y, radius, colorRgb, alpha) {
  ctx.save();
  ctx.strokeStyle = rgba(colorRgb, alpha);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  const tick = Math.max(4, radius * 0.42);
  ctx.beginPath();
  ctx.moveTo(x - radius - tick, y);
  ctx.lineTo(x - radius - 1.5, y);
  ctx.moveTo(x + radius + 1.5, y);
  ctx.lineTo(x + radius + tick, y);
  ctx.moveTo(x, y - radius - tick);
  ctx.lineTo(x, y - radius - 1.5);
  ctx.moveTo(x, y + radius + 1.5);
  ctx.lineTo(x, y + radius + tick);
  ctx.stroke();
  ctx.restore();
}

const GLOW_SPRITE_CACHE = new Map();

function getGlowSprite(colorRgb) {
  if (typeof document === 'undefined') return null;
  const key = `${colorRgb[0]},${colorRgb[1]},${colorRgb[2]}`;
  if (GLOW_SPRITE_CACHE.has(key)) return GLOW_SPRITE_CACHE.get(key);
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 250, 240, 1)');
  grad.addColorStop(0.24, rgba(colorRgb, 0.78));
  grad.addColorStop(0.56, rgba(colorRgb, 0.18));
  grad.addColorStop(0.86, rgba(colorRgb, 0));
  grad.addColorStop(1, rgba(colorRgb, 0));
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  GLOW_SPRITE_CACHE.set(key, c);
  return c;
}

function drawDiffractionStar2D(ctx, sx, sy, radius, colorRgb, alpha, withSpikes = true) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const haloR = radius * 3.4;
  const sprite = getGlowSprite(colorRgb);
  if (sprite) {
    ctx.drawImage(sprite, sx - haloR, sy - haloR, haloR * 2, haloR * 2);
  } else {
    ctx.fillStyle = rgba(colorRgb, 0.85);
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (withSpikes) {
    const spikeLen = radius * 4.6;
    const hGrad = ctx.createLinearGradient(sx - spikeLen, sy, sx + spikeLen, sy);
    hGrad.addColorStop(0, 'rgba(255, 240, 196, 0)');
    hGrad.addColorStop(0.35, rgba(colorRgb, 0.42));
    hGrad.addColorStop(0.5, 'rgba(255, 252, 242, 0.92)');
    hGrad.addColorStop(0.65, rgba(colorRgb, 0.42));
    hGrad.addColorStop(1, 'rgba(255, 240, 196, 0)');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(sx - spikeLen, sy);
    ctx.lineTo(sx, sy - Math.max(1.8, radius * 0.14));
    ctx.lineTo(sx + spikeLen, sy);
    ctx.lineTo(sx, sy + Math.max(1.8, radius * 0.14));
    ctx.closePath();
    ctx.fill();

    const vLen = spikeLen * 0.88;
    const vGrad = ctx.createLinearGradient(sx, sy - vLen, sx, sy + vLen);
    vGrad.addColorStop(0, 'rgba(255, 240, 196, 0)');
    vGrad.addColorStop(0.35, rgba(colorRgb, 0.40));
    vGrad.addColorStop(0.5, 'rgba(255, 252, 242, 0.90)');
    vGrad.addColorStop(0.65, rgba(colorRgb, 0.40));
    vGrad.addColorStop(1, 'rgba(255, 240, 196, 0)');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.moveTo(sx, sy - vLen);
    ctx.lineTo(sx + Math.max(1.8, radius * 0.14), sy);
    ctx.lineTo(sx, sy + vLen);
    ctx.lineTo(sx - Math.max(1.8, radius * 0.14), sy);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function fillAndStrokeRoundRect(ctx, x, y, w, h, r, fillStyle, strokeStyle) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawFloatingCanvasLabel(ctx, text, x, y, {
  font = '500 11px "IBM Plex Sans", system-ui, sans-serif',
  align = 'center',
  color = 'rgba(241, 245, 249, 0.94)',
  glowRgb = [255, 214, 102],
  isActive = false,
  alpha = 1,
} = {}) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(2, 5, 14, 0.96)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(1, 5, 15, 0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = isActive ? '#ffffff' : color;
  ctx.fillText(text, x, y);

  ctx.shadowColor = rgba(glowRgb, isActive ? 0.88 : 0.34);
  ctx.shadowBlur = isActive ? 14 : 6;
  ctx.shadowOffsetY = 0;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawMonospacePill2D(ctx, sx, sy, text, accentHex, accentRgb, clip, placedBoxes) {
  if (!text) return;
  ctx.save();
  ctx.font = '600 11.5px "IBM Plex Sans", system-ui, sans-serif';
  const cleanText = smartTruncate(text, 34);
  const tw = ctx.measureText(cleanText).width;
  const pillW = tw + 10;
  const pillH = 20;

  const candidates = [
    [sx + 20, sy - pillH * 0.5],
    [sx - pillW - 20, sy - pillH * 0.5],
    [sx - pillW * 0.5, sy - pillH - 18],
    [sx - pillW * 0.5, sy + 18],
  ];

  let lx = clamp(candidates[0][0], clip.left, Math.max(clip.left, clip.right - pillW));
  let ly = clamp(candidates[0][1], clip.top, Math.max(clip.top, clip.bottom - pillH));
  for (let i = 0; i < candidates.length; i += 1) {
    const cx = clamp(candidates[i][0], clip.left, Math.max(clip.left, clip.right - pillW));
    const cy = clamp(candidates[i][1], clip.top, Math.max(clip.top, clip.bottom - pillH));
    const box = { x0: cx, y0: cy, x1: cx + pillW, y1: cy + pillH };
    if (i === candidates.length - 1 || !placedBoxes.some((b) => boxesOverlapPad(box, b, 6))) {
      lx = cx;
      ly = cy;
      placedBoxes.push(box);
      break;
    }
  }

  drawFloatingCanvasLabel(ctx, cleanText, lx + 4, ly + pillH * 0.52, {
    font: '600 11.5px "IBM Plex Sans", system-ui, sans-serif',
    align: 'left',
    color: '#f8fafc',
    glowRgb: accentRgb || [245, 194, 107],
    isActive: true,
    alpha: 0.98,
  });
  ctx.restore();
}

export function drawRadialUniverseOverlay2D(ctx, {
  model,
  basis,
  width,
  height,
  revealProgress = 1,
  paused = false,
  elapsed = 0,
  revealStats = null,
  hoveredPick = null,
  selectedPick = null,
  coreHovered = false,
  coreSelected = false,
  focusedSlug = null,
  cameraDist = 180,
  activeGalaxy = null,
  safeBox = null,
} = {}) {
  if (!ctx || !model || !basis || width < 40 || height < 40) return;

  const isPhone = width < 580;
  const clip = safeBox
    ? {
        left: Math.max(safeBox.left, 8),
        right: Math.min(safeBox.right, width - 8),
        top: Math.max(safeBox.top, 8),
        bottom: Math.min(safeBox.bottom, height - 8),
      }
    : {
        left: isPhone ? 12 : 24,
        right: width - (isPhone ? 12 : 24),
        top: isPhone ? 24 : 20,
        bottom: height - (isPhone ? 36 : 28),
      };

  const placedBoxes = [];

  // 1. Central Core Sun pill label: Muneeb Ur Rehman
  const oNode = model.originNode || { wx: 0, wy: 0, wz: 0, label: 'Muneeb Ur Rehman' };
  const coreLabel = oNode.label && !/^central core/i.test(oNode.label) ? oNode.label : 'Muneeb Ur Rehman';
  const oPr = projectPoint(oNode.wx, oNode.wy, oNode.wz, basis);
  if (oPr && oPr.sx >= clip.left && oPr.sx <= clip.right && oPr.sy >= clip.top && oPr.sy <= clip.bottom) {
    if (coreHovered || coreSelected) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.0);
      ctx.save();
      ctx.strokeStyle = rgba([255, 224, 140], 0.92);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(oPr.sx, oPr.sy, 22 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.font = '600 12.5px "IBM Plex Sans", system-ui, sans-serif';
    const tw = ctx.measureText(coreLabel).width;
    const pw = tw + 12;
    const ph = 20;
    const sunScreenOff = clamp(23 + 3 * basis.f * height / oPr.depth, 32, 110);
    const px = clamp(oPr.sx - pw * 0.5, clip.left, Math.max(clip.left, clip.right - pw));
    const py = clamp(oPr.sy - sunScreenOff, clip.top, Math.max(clip.top, clip.bottom - ph));
    drawFloatingCanvasLabel(ctx, coreLabel, px + pw * 0.5, py + ph * 0.52, {
      font: '600 12.5px "IBM Plex Sans", system-ui, sans-serif',
      align: 'center',
      color: '#fff8e6',
      glowRgb: [255, 214, 102],
      isActive: coreHovered || coreSelected,
      alpha: 0.98,
    });
    placedBoxes.push({ x0: px, y0: py, x1: px + pw, y1: py + ph });
    ctx.restore();
  }

  // 2. Active spotlight ring + pill (hovered > selected > blooming wavefront)
  const targetPick = hoveredPick || selectedPick;
  if (targetPick) {
    const pr = projectPoint(targetPick.wx, targetPick.wy, targetPick.wz, basis);
    if (pr && pr.sx >= clip.left - 20 && pr.sx <= clip.right + 20 && pr.sy >= clip.top - 20 && pr.sy <= clip.bottom + 20) {
      const rgb = targetPick.project?.accentRgb || targetPick.star?.accentRgb || [255, 209, 102];
      const hex = targetPick.project?.accentHex || targetPick.star?.accentHex || '#ffd166';
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.0);

      ctx.save();
      ctx.strokeStyle = rgba(rgb, 0.88);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, (targetPick.isHub ? 16 : 9) + pulse * 3.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgba(rgb, 0.36 * (1 - pulse * 0.5));
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, (targetPick.isHub ? 24 : 15) + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const star = targetPick.star || {};
      const title = targetPick.project ? shortProjectLabel(targetPick.project) : 'Atlas';
      let pillText = title;
      if (star.kind === 'dir') {
        pillText = `${title}: ${star.dir || star.label}/`;
      } else if (star.kind === 'file' || star.kind === 'symbol') {
        const fBase = star.file ? String(star.file).split('/').pop() : '';
        pillText = fBase ? `${star.label} (${fBase})` : star.label;
      }
      drawMonospacePill2D(ctx, pr.sx, pr.sy, pillText, hex, rgb, clip, placedBoxes);
    }
  } else if (revealStats && revealStats.activeNode && revealStats.activeProject && !revealStats.complete) {
    const spotNode = revealStats.activeNode;
    const spotProj = revealStats.activeProject;
    const pr = projectPoint(spotNode.wx, spotNode.wy, spotNode.wz, basis);
    if (pr && pr.sx >= clip.left - 16 && pr.sx <= clip.right + 16 && pr.sy >= clip.top - 16 && pr.sy <= clip.bottom + 16) {
      const wavePhase = ((elapsed * 1.65) % 1 + 1) % 1;
      ctx.save();
      ctx.strokeStyle = rgba(spotProj.accentRgb, (1 - wavePhase) * 0.88);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, 10 + wavePhase * 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const pillLabel = spotNode.kind === 'repo'
        ? shortProjectLabel(spotProj)
        : spotNode.kind === 'dir'
          ? `${shortProjectLabel(spotProj)}: ${spotNode.dir || spotNode.label}/`
          : spotNode.label || shortProjectLabel(spotProj);
      drawMonospacePill2D(ctx, pr.sx, pr.sy, pillLabel, spotProj.accentHex, spotProj.accentRgb, clip, placedBoxes);
    }
  }

  // 3. Zoom-out LOD: borderless floating sans-serif planet labels (up to 23 on desktop, collision-culled)
  const orderList = model.orderedProjects || model.projects;
  const maxPlanetLabels = isPhone ? 9 : 23;
  const prioritized = [...orderList].sort((a, b) => {
    const aAct = (focusedSlug === a.slug || revealStats?.activeProject?.slug === a.slug) ? 1 : 0;
    const bAct = (focusedSlug === b.slug || revealStats?.activeProject?.slug === b.slug) ? 1 : 0;
    if (aAct !== bAct) return bAct - aAct;
    if (a.isFlagship !== b.isFlagship) return a.isFlagship ? -1 : 1;
    return a.revealOrder - b.revealOrder;
  });

  ctx.save();
  ctx.font = '500 11px "IBM Plex Sans", system-ui, sans-serif';

  // Reserve projected disks before placing text. Each label can move around its
  // own planet without covering a neighbor or the selected node's description.
  const hubs = new Map();
  for (const p of prioritized) {
    if (revealProgress < p.planetRevealAt - 0.001) continue;
    const pt = projectPoint(...p.anchor, basis);
    if (!pt) continue;
    const r = clamp(p.planetRadius * basis.f * height / (2 * pt.depth), 6, 160);
    hubs.set(p, { ...pt, r });
    placedBoxes.push({ x0: pt.sx - r, x1: pt.sx + r, y0: pt.sy - r, y1: pt.sy + r });
  }
  let shown = 0;
  for (let i = 0; i < prioritized.length && shown < maxPlanetLabels; i += 1) {
    const proj = prioritized[i];
    if (revealProgress < proj.planetRevealAt - 0.001) continue;
    if (activeGalaxy && activeGalaxy !== 'all' && proj.galaxy !== activeGalaxy) continue;
    if (targetPick && targetPick.kind === 'project' && targetPick.isHub && targetPick.project?.slug === proj.slug) continue;

    const pr = hubs.get(proj);
    if (!pr || pr.sx < clip.left + 14 || pr.sx > clip.right - 14 || pr.sy < clip.top + 18 || pr.sy > clip.bottom - 10) continue;

    const label = shortProjectLabel(proj);
    const tw = ctx.measureText(label).width;
    const pw = tw + 10;
    const ph = 18;
    const gap = pr.r + 6;
    const cx = pr.sx - pw / 2;
    const cy = pr.sy - ph / 2;
    let box;
    for (const [x, y] of [[cx, pr.sy - gap - ph], [cx, pr.sy + gap], [pr.sx + gap, cy], [pr.sx - gap - pw, cy]]) {
      const x0 = clamp(x, clip.left, Math.max(clip.left, clip.right - pw));
      const candidate = { x0, y0: y, x1: x0 + pw, y1: y + ph };
      if (y < clip.top || candidate.y1 > clip.bottom || placedBoxes.some(b => boxesOverlapPad(candidate,b,3))) continue;
      box = candidate;
      break;
    }
    if (!box) continue;
    const { x0: px, y0: py } = box;
    placedBoxes.push(box);

    drawFloatingCanvasLabel(ctx, label, px + pw * 0.5, py + ph * 0.52, {
      font: '500 11px "IBM Plex Sans", system-ui, sans-serif',
      align: 'center',
      color: 'rgba(241, 245, 249, 0.94)',
      glowRgb: proj.accentRgb || [255, 214, 102],
      isActive: focusedSlug === proj.slug,
      alpha: 0.96,
    });
    shown += 1;
  }

  // 4. Zoom-in / Hover LOD: crisp borderless directory moon labels when focused or zoomed close
  const detailProj = (focusedSlug && model.projectBySlug.get(focusedSlug))
    || (hoveredPick?.kind === 'project' ? hoveredPick.project : null);
  const isZoomedIn = cameraDist < 82 || Boolean(focusedSlug);
  if (detailProj && isZoomedIn) {
    const dirStars = detailProj.stars.filter((s) => s.kind === 'dir');
    ctx.font = '500 10.5px "IBM Plex Sans", system-ui, sans-serif';
    let dirShown = 0;
    for (let i = 0; i < dirStars.length && dirShown < (isPhone ? 3 : 7); i += 1) {
      const ds = dirStars[i];
      if (revealProgress < ds.revealAt - 0.001) continue;
      if (targetPick && targetPick.star?.id === ds.id) continue;
      const pr = projectPoint(ds.wx, ds.wy, ds.wz, basis);
      if (!pr || pr.sx < clip.left + 16 || pr.sx > clip.right - 16 || pr.sy < clip.top + 16 || pr.sy > clip.bottom - 16) continue;
      const text = smartTruncate(`${ds.dir || ds.label}/`, 20);
      const tw = ctx.measureText(text).width;
      const pw = tw + 8;
      const ph = 17;
      const px = clamp(pr.sx + 10, clip.left, Math.max(clip.left, clip.right - pw));
      const py = clamp(pr.sy - ph * 0.5, clip.top, Math.max(clip.top, clip.bottom - ph));
      const box = { x0: px, y0: py, x1: px + pw, y1: py + ph };
      if (placedBoxes.some((b) => boxesOverlapPad(box, b, 6))) continue;
      placedBoxes.push(box);
      drawFloatingCanvasLabel(ctx, text, px + 4, py + ph * 0.52, {
        font: '500 10.5px "IBM Plex Sans", system-ui, sans-serif',
        align: 'left',
        color: '#e2e8f0',
        glowRgb: detailProj.accentRgb || [56, 232, 255],
        isActive: false,
        alpha: 0.94,
      });
      dirShown += 1;
    }
  }

  ctx.restore();
}

export const drawSpineUniverseOverlay2D = drawRadialUniverseOverlay2D;

/* -------------------------------------------------------------------------- */
/*  Fallback 1: Radial 3D Solar-System Galaxy (Canvas2D + SVG fallback)       */
/* -------------------------------------------------------------------------- */

export function createFallbackAtlasSky({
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
} = {}) {
  if (!container) {
    throw new Error('createFallbackAtlasSky requires a DOM container element.');
  }

  const reduced = prefersReducedMotion();
  const finePtr = hasFinePointer();
  let activeViewportEl = viewportEl;
  let isDormant = Boolean(initialDormant);
  const TOUR_DURATION_SEC = 24.0;

  if (isDormant) container.classList.add('is-dormant');
  prepareAtlasContainer(container, reduced ? 'canvas2d-reduced' : 'canvas2d');

  const canvas = document.createElement('canvas');
  canvas.className = 'atlas-canvas-el';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.pointerEvents = 'auto';
  canvas.style.touchAction = 'none';

  const ctx = canvas.getContext ? canvas.getContext('2d') : null;
  let svgHost = null;
  if (ctx) {
    container.insertBefore(canvas, container.firstChild);
  } else {
    svgHost = document.createElement('div');
    svgHost.className = 'atlas-canvas-el';
    svgHost.setAttribute('aria-hidden', 'true');
    svgHost.style.position = 'absolute';
    svgHost.style.inset = '0';
    svgHost.style.width = '100%';
    svgHost.style.height = '100%';
    container.insertBefore(svgHost, container.firstChild);
    container.setAttribute('data-atlas-mode', 'svg');
  }

  let destroyed = false;
  let model = null;
  let isVisible = true;
  let rafId = 0;
  let width = 1;
  let height = 1;
  let dpr = getCappedDpr();
  let lastVerifySig = '';
  let cycleIdx = -1;
  let hoveredPick = null;
  let coreHovered = false;
  let coreSelected = false;
  let focusedPick = null;
  let selectedProject = null;
  let selectedPickId = -1;
  let projectedPickCache = [];
  let coreScreenPt = null;

  const startInUniverse = Boolean(reduced || initialFocusSlug);
  let actState = startInUniverse ? 'universe' : 'origin';
  let originWheelAccum = 0;
  let touchStartY = null;
  let fallbackPointer = { x: 0, y: 0, active: false };
  let fallbackBangElapsed = 0;
  let fallbackPortraitPts = [];
  let fallbackPortraitReady = false;
  let fallbackWormhole = { active: false, proj: null, targetStar: null, elapsed: 0, duration: 0.95, mode: 'project', labels: [], onArrive: null };

  const FALLBACK_TAGLINES = [
    ['Student', '#ffd166', -0.30, -0.35],
    ['Software Engineer', '#38e8ff', -0.41, -0.22],
    ['AI Architect', '#67e8f9', -0.26, -0.18],
    ['Founder', '#ff9233', -0.43, -0.02],
    ['Product Builder', '#fbbf24', -0.28, 0.02],
    ['Full-Stack Developer', '#4d8dff', -0.41, 0.18],
    ['Automation Engineer', '#34d399', -0.26, 0.22],
    ['Designer', '#f455d8', -0.36, 0.34],
    ['Creative Technologist', '#fb7185', -0.22, 0.37],
    ['Entrepreneur', '#f59e0b', -0.14, -0.40],
    ['Problem Solver', '#38bdf8', 0.14, -0.40],
    ['AI Engineer', '#34e89e', 0.30, -0.35],
    ['Tech Enthusiast', '#a76bff', 0.41, -0.22],
    ['Tech Strategist', '#22d3ee', 0.26, -0.18],
    ['Businessman', '#ffe082', 0.43, -0.02],
    ['Deep-Tech Explorer', '#818cf8', 0.28, 0.02],
    ['AI Educator', '#2dd4bf', 0.41, 0.18],
    ['Startup Operator', '#fb923c', 0.26, 0.22],
    ['Systems Builder', '#ff4769', 0.36, 0.34],
    ['Code Craftsman', '#c084fc', 0.22, 0.37],
  ];

  if (!reduced && typeof Image !== 'undefined' && typeof document !== 'undefined') {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (destroyed) return;
        const sw = 124;
        const sh = 138;
        const oc = document.createElement('canvas');
        oc.width = sw;
        oc.height = sh;
        const octx = oc.getContext('2d');
        if (!octx) return;
        octx.drawImage(img, 0, 0, sw, sh);
        const px = octx.getImageData(0, 0, sw, sh).data;
        const pts = [];
        for (let y = 0; y < sh; y += 2) {
          for (let x = 0; x < sw; x += 2) {
            const idx = (y * sw + x) * 4;
            const lum = (px[idx] * 0.299 + px[idx + 1] * 0.587 + px[idx + 2] * 0.114) / 255;
            if (lum < 0.05) continue;
            const nx = (x / sw) * 2 - 1;
            const ny = (y / sh) * 2 - 1;
            const ell = Math.hypot(nx / 0.92, ny / 0.96);
            if (ell > 1.0) continue;
            pts.push({ nx, ny, lum: lum * (1 - smoothstep(0.65, 1.0, ell)) });
          }
        }
        fallbackPortraitPts = pts;
        fallbackPortraitReady = true;
        if (actState === 'origin') requestRender(true);
      };
      img.src = portraitUrl;
    } catch {
      // Ignore portrait load error in headless mode
    }
  }

  let isPaused = false;
  let revealProgress = startInUniverse ? 1.0 : 0.0;
  let tourTracking = startInUniverse && !reduced;
  let bgStars = [];
  let lastProgressEmit = -1;

  let isDragging = false;
  let downPtrX = 0;
  let downPtrY = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let draggedDist = 0;

  const targetState = {
    phase: initialPhase || 'peak',
    progress: 0,
    revealProgress: reduced ? 1.0 : 0.0,
    tourTracking: !reduced,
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
  let lastTickTime = 0;
  let lastWaveSlug = null;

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

  const currentCam = {
    initialized: false,
    pos: [-8, 19, 212],
    target: [-8, 0, 0],
    fov: 46,
    offsetX: 0,
    offsetY: 0,
  };

  function buildBgStars() {
    const rng = createSeededRng(0x5A1C05);
    const out = [];
    for (let i = 0; i < 6500; i += 1) {
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(2 * rng() - 1);
      const r = 260 + rng() * 420;
      const x = r * Math.sin(ph) * Math.cos(th);
      const y = r * Math.cos(ph);
      const z = r * Math.sin(ph) * Math.sin(th);
      const size = 0.72 + Math.pow(rng(), 2.0) * 1.65;
      const phase = rng() * Math.PI * 2;
      const alpha = Math.min(1, 0.24 + rng() * 0.72);
      const tint = rng();
      const rgb = tint < 0.22 ? [255, 218, 152] : tint < 0.50 ? [174, 216, 255] : [238, 244, 255];
      out.push({ x, y, z, size, phase, alpha, rgb });
    }
    return out;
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

  function measure() {
    const rect = container.getBoundingClientRect();
    width = Math.max(Math.round(rect.width), 1);
    height = Math.max(Math.round(rect.height), 1);
    dpr = getCappedDpr();
    if (ctx) {
      const tw = Math.round(width * dpr);
      const th = Math.round(height * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    }
  }

  function drawSunLitPlanet2D(proj, pr, rad, isActive) {
    if (!pr) return;
    const rgb = proj.accentRgb || [255, 209, 102];
    const sec = proj.secondaryRgb || rgb;
    ctx.save();
    // Luminous additive aura halo (bright incandescent jewel, zero dark shadow half)
    const haloR = rad * (isActive ? 3.2 : 2.6);
    const sprite = getGlowSprite(rgb);
    if (sprite) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = isActive ? 0.88 : 0.65;
      ctx.drawImage(sprite, pr.sx - haloR, pr.sy - haloR, haloR * 2, haloR * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    const grad = ctx.createRadialGradient(
      pr.sx - rad * 0.14,
      pr.sy - rad * 0.14,
      rad * 0.06,
      pr.sx,
      pr.sy,
      rad,
    );
    grad.addColorStop(0, '#fffdf4');
    grad.addColorStop(0.42, rgba(rgb, 0.98));
    grad.addColorStop(0.84, rgba(sec, 0.94));
    grad.addColorStop(1, rgba(rgb, 0.72));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pr.sx, pr.sy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Bright Fresnel rim glow
    ctx.strokeStyle = rgba([255, 250, 240], isActive ? 0.92 : 0.52);
    ctx.lineWidth = isActive ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.arc(pr.sx, pr.sy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function renderFrame(snap = false, dt = 1 / 60) {
    if (destroyed || !model) return true;
    if (width <= 1 || height <= 1) measure();

    stepAtlasOrbits(model, reduced ? 0 : targetState.elapsed);
    targetState.revealProgress = revealProgress;
    targetState.tourTracking = tourTracking;

    const heroBox = activeViewportEl ? measureHeroViewportBox(container, activeViewportEl) : null;
    const pose = computeCameraPose(
      model,
      { ...targetState, elapsed: reduced ? 0 : targetState.elapsed, isPointerHover: Boolean(hoveredPick || coreHovered) },
      { width, height, heroBox },
    );

    const revealStats = computeRevealStats(model, revealProgress, targetState.focusGalaxy, isPaused);
    if (revealStats.activeProject && revealStats.activeProject.slug !== lastWaveSlug) {
      lastWaveSlug = revealStats.activeProject.slug;
      if (typeof onScrollFocusChange === 'function') {
        const hub = revealStats.activeProject.stars[revealStats.activeProject.hubIdx] || revealStats.activeProject.stars[0];
        onScrollFocusChange(revealStats.activeProject, hub);
      }
    }

    const immediate = snap || reduced || !currentCam.initialized;
    const t = immediate ? 1 : 1 - Math.pow(1 - 0.085, dt * 60);
    for (let i = 0; i < 3; i += 1) {
      currentCam.pos[i] = lerp(currentCam.pos[i], pose.pos[i], t);
      currentCam.target[i] = lerp(currentCam.target[i], pose.target[i], t);
    }
    currentCam.fov = lerp(currentCam.fov, pose.fov, t);
    currentCam.offsetX = lerp(currentCam.offsetX, pose.viewOffsetX || 0, t);
    currentCam.offsetY = lerp(currentCam.offsetY, pose.viewOffsetY || 0, t);
    currentCam.initialized = true;

    const basis = buildCameraBasis(
      currentCam.pos,
      currentCam.target,
      currentCam.fov,
      width,
      height,
      currentCam.offsetX,
      currentCam.offsetY,
    );

    if (!ctx && svgHost) {
      svgHost.innerHTML = renderAtlasStaticSVG(model, {
        width,
        height,
        phase: pose.phase,
        focusGalaxy: pose.activeGalaxy,
        focusSlug: pose.focusSlug,
        pose: { ...pose, pos: currentCam.pos, target: currentCam.target, fov: currentCam.fov },
      });
      revealMountedAtlas(container);
      return true;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#03050c';
    ctx.fillRect(0, 0, width, height);

    // 1. Twinkling deep-space stars (zero straight wireframe lines)
    for (let i = 0; i < bgStars.length; i += 1) {
      const bs = bgStars[i];
      const pr = projectPoint(bs.x, bs.y, bs.z, basis);
      if (!pr || pr.sx < -4 || pr.sx > width + 4 || pr.sy < -4 || pr.sy > height + 4) continue;
      const twinkle = 0.65 + 0.35 * Math.sin(targetState.elapsed * 1.4 + bs.phase);
      ctx.fillStyle = rgba(bs.rgb, bs.alpha * twinkle);
      const s = bs.size * 1.3;
      ctx.fillRect(pr.sx - s * 0.5, pr.sy - s * 0.5, s, s);
    }

    if (actState === 'origin' || actState === 'bigbang') {
      const cx = width * 0.5;
      const cy = height * 0.48;
      const scale = Math.min(width, height) * 0.45;
      const blastT = actState === 'bigbang' ? clamp(fallbackBangElapsed / 1.4, 0, 1) : 0;
      const spread = 1 + blastT * 3.8;
      const fade = actState === 'bigbang' ? 1 - smoothstep(0.45, 1.0, blastT) : 1;

      if (fade > 0.02) {
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, scale * 1.15);
        g.addColorStop(0, `rgba(255, 224, 148, ${(0.24 * fade).toFixed(3)})`);
        g.addColorStop(1, 'rgba(3, 5, 12, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, scale * 1.15, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < fallbackPortraitPts.length; i += 1) {
          const pt = fallbackPortraitPts[i];
          let sx = cx + pt.nx * scale * 0.58 * spread;
          let sy = cy + pt.ny * scale * 0.68 * spread;
          if (fallbackPointer.active && blastT < 0.05) {
            const dx = sx - fallbackPointer.x;
            const dy = sy - fallbackPointer.y;
            const d = Math.hypot(dx, dy);
            if (d < 88 && d > 0.5) {
              const push = Math.exp(-(d * d) / 1400) * 24;
              sx += (dx / d) * push;
              sy += (dy / d) * push;
            }
          }
          const a = pt.lum * fade * 0.92;
          ctx.fillStyle = `rgba(246, 236, 214, ${a.toFixed(3)})`;
          ctx.fillRect(sx - 1.1, sy - 1.1, 2.2, 2.2);
        }

        if (blastT < 0.3) {
          for (let i = 0; i < FALLBACK_TAGLINES.length; i += 1) {
            const [tag, hex, ox, oy] = FALLBACK_TAGLINES[i];
            const tx = cx + ox * width * 0.78;
            const ty = cy + oy * height * 0.78;
            const rgb = hexToRgb(hex);
            drawDiffractionStar2D(ctx, tx, ty, 3.2, rgb, fade * 0.85, false);
            drawFloatingCanvasLabel(ctx, tag, tx, ty + 18, {
              font: '500 11px "IBM Plex Sans", system-ui, sans-serif',
              align: 'center',
              color: 'rgba(240, 245, 255, 0.94)',
              glowRgb: rgb,
              isActive: false,
              alpha: fade,
            });
          }
        }
      }
      if (blastT > 0.55) {
        const flashA = Math.sin(((blastT - 0.55) / 0.45) * Math.PI);
        drawDiffractionStar2D(ctx, cx, cy, 26 + flashA * 22, [255, 224, 140], flashA, true);
      }

      ctx.restore();
      if (typeof window !== 'undefined') {
        window.__ATLAS_DEBUG__ = {
          renderMode: reduced ? 'canvas2d-reduced' : 'canvas2d',
          particleCount: model.totalParticleCount || model.totalProjectStars,
          planetCount: model.projects.length,
          moonCount: model.projects.reduce((acc, p) => acc + p.stars.filter((s) => s.kind === 'dir').length, 0),
          bgStarCount: bgStars.length,
          wireframeLineCount: 0,
          bloomActive: false,
          revealProgress,
          actState,
          originParticleCount: fallbackPortraitPts.length || 6000,
          identityClusterCount: FALLBACK_TAGLINES.length,
          ambientParticleCount: 2200,
          wormholeActive: false,
          wormholePhase: 'idle',
          wormholeTextureProject: null,
          wormholeSampleLabels: [],
          fov: currentCam.fov,
        };
      }
      const oSig = `${actState}:p=${fallbackPortraitPts.length}`;
      if (oSig !== lastVerifySig) {
        lastVerifySig = oSig;
        container.setAttribute('data-sc-verify-state', oSig);
      }
      revealMountedAtlas(container);
      return false;
    }

    if (fallbackWormhole.active) {
      const u = clamp(fallbackWormhole.elapsed / Math.max(fallbackWormhole.duration, 0.1), 0, 1);
      const cx = width * 0.5;
      const cy = height * 0.5;
      const proj = fallbackWormhole.proj;
      const rgb = proj?.accentRgb || [56, 232, 255];
      const maxR = Math.hypot(width, height) * 0.62;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let r = 0; r < 14; r += 1) {
        const phase = ((r / 14 + u * 4.5) % 1);
        const rad = 18 + Math.pow(phase, 1.8) * maxR;
        ctx.strokeStyle = rgba(rgb, (1 - phase) * 0.55);
        ctx.lineWidth = 1.2 + phase * 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = '600 13px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      const labels = fallbackWormhole.labels || [];
      for (let l = 0; l < labels.length; l += 1) {
        const ang = (l / Math.max(labels.length, 1)) * Math.PI * 2 + u * 2.2;
        const depth = ((l * 0.17 + u * 3.8) % 1);
        const rad = 42 + Math.pow(depth, 1.7) * maxR * 0.65;
        ctx.fillStyle = rgba([236, 245, 255], Math.sin(depth * Math.PI) * 0.88);
        ctx.fillText(labels[l], cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
      }
      ctx.restore();
      ctx.restore();
      if (typeof window !== 'undefined') {
        window.__ATLAS_DEBUG__ = {
          renderMode: reduced ? 'canvas2d-reduced' : 'canvas2d',
          particleCount: model.totalParticleCount || model.totalProjectStars,
          planetCount: model.projects.length,
          moonCount: model.projects.reduce((acc, p) => acc + p.stars.filter((s) => s.kind === 'dir').length, 0),
          bgStarCount: bgStars.length,
          wireframeLineCount: 0,
          bloomActive: false,
          revealProgress,
          actState,
          originParticleCount: fallbackPortraitPts.length,
          identityClusterCount: FALLBACK_TAGLINES.length,
          ambientParticleCount: 2200,
          wormholeActive: true,
          wormholePhase: u < 0.2 ? 'entry' : u < 0.84 ? 'tunnel' : 'exit',
          wormholeTextureProject: proj?.slug || null,
          wormholeSampleLabels: labels,
          fov: lerp(46, 82, Math.sin(u * Math.PI)),
        };
      }
      revealMountedAtlas(container);
      return false;
    }

    const activeGalaxyFilter = targetState.focusGalaxy && targetState.focusGalaxy !== 'all' ? targetState.focusGalaxy : null;
    const oNode = model.originNode || { wx: 0, wy: 0, wz: 0 };
    const originPr = projectPoint(oNode.wx, oNode.wy, oNode.wz, basis);
    coreScreenPt = originPr;

    // 2. Depth-sort 23 solar systems back-to-front (NO straight rays or wireframe edge tangles)
    projectedPickCache = [];
    const camDist = Math.hypot(currentCam.pos[0], currentCam.pos[1], currentCam.pos[2]);

    const sortedProjs = [...model.projects].map((proj) => {
      const d = Math.hypot(
        proj.anchor[0] - currentCam.pos[0],
        proj.anchor[1] - currentCam.pos[1],
        proj.anchor[2] - currentCam.pos[2],
      );
      return { proj, d };
    }).sort((a, b) => b.d - a.d);

    const fScale = Math.tan(((currentCam.fov * 0.5) * Math.PI) / 180);

    for (let idx = 0; idx < sortedProjs.length; idx += 1) {
      const { proj } = sortedProjs[idx];
      if (revealProgress < proj.planetRevealAt - 0.001) continue;

      const isFocusedProj = targetState.focusSlug === proj.slug || selectedProject?.slug === proj.slug;
      const isHoveredProj = hoveredPick?.kind === 'project' && hoveredPick.project?.slug === proj.slug;
      const galDim = activeGalaxyFilter && proj.galaxy !== activeGalaxyFilter ? 0.14 : 1.0;

      const pts = new Array(proj.stars.length);
      for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
        const st = proj.stars[sIdx];
        if (revealProgress < st.revealAt - 0.0005) {
          pts[sIdx] = null;
          continue;
        }
        const pr = projectPoint(st.wx, st.wy, st.wz, basis);
        pts[sIdx] = pr;
        if (pr && pr.sx >= -24 && pr.sx <= width + 24 && pr.sy >= -24 && pr.sy <= height + 24) {
          if (!activeGalaxyFilter || proj.galaxy === activeGalaxyFilter) {
            projectedPickCache.push({ pick: st.pickEntry, sx: pr.sx, sy: pr.sy, depth: pr.depth });
          }
        }
      }

      // 5-7 glowing concentric XY-facing orbital tracks tilted in diskTilt plane
      const rings = getProjectOrbitalRings(proj);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = isFocusedProj || isHoveredProj ? 1.15 : 0.78;
      ctx.strokeStyle = rgba(proj.accentRgb, (isFocusedProj || isHoveredProj ? 0.44 : 0.24) * galDim);
      for (let r = 0; r < rings.length; r += 1) {
        const ring = rings[r];
        const rPts = buildDiskRingPoints(ring.cx, ring.cy, ring.cz, ring.radius, ring.tiltX, ring.tiltY, 44);
        drawProjectedPolyline2D(ctx, rPts, basis);
      }
      ctx.restore();

      // 1 particle = 1 real node from particleCloud with differential orbital swirl
      const pc = proj.particleCloud;
      const pCount = proj.particleCount || 0;
      const [tiltX, tiltY] = proj.diskTilt || [0.18, -0.16];
      const [ax, ay, az] = proj.anchor;
      const swirlDir = proj.index % 2 === 0 ? 1 : -1;
      const secRgb = proj.secondaryRgb || proj.accentRgb;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < pCount; k += 1) {
        const revAt = proj.particleRevealTimes[k];
        if (revealProgress < revAt - 0.0005) continue;
        const k5 = k * 5;
        const r = pc[k5];
        const theta = pc[k5 + 1] + (reduced ? 0 : targetState.elapsed * swirlDir * (0.045 / (0.4 + r / Math.max(proj.solarRadius, 12))));
        const yOff = pc[k5 + 2];
        const weight = pc[k5 + 4];
        const [rx, ry, rz] = rotateDiskXY(Math.cos(theta) * r, Math.sin(theta) * r, yOff, tiltX, tiltY);
        const pr = projectPoint(ax + rx, ay + ry, az + rz, basis);
        if (!pr || pr.sx < -12 || pr.sx > width + 12 || pr.sy < -12 || pr.sy > height + 12) continue;
        const ds = clamp(160 / Math.max(pr.depth, 18), 0.55, 2.2);
        const rad = clamp((0.85 + weight * 1.1) * ds, 0.9, 3.2);
        const rgb = k % 3 === 0 ? secRgb : proj.accentRgb;
        ctx.fillStyle = rgba(rgb, (0.42 + weight * 0.48) * galDim);
        ctx.fillRect(pr.sx - rad, pr.sy - rad, rad * 2, rad * 2);
      }
      ctx.restore();

      // Tier 1 incandescent glowing 3D planet
      const pPr = pts[proj.hubIdx] || projectPoint(proj.anchor[0], proj.anchor[1], proj.anchor[2], basis);
      if (pPr && pPr.sx >= -80 && pPr.sx <= width + 80 && pPr.sy >= -80 && pPr.sy <= height + 80) {
        const pxRadius = clamp(((proj.planetRadius || 3.8) / Math.max(pPr.depth * fScale, 4)) * (height * 0.5), 5.5, 56);
        drawSunLitPlanet2D(proj, pPr, pxRadius, isFocusedProj || isHoveredProj);
      }

      // Tier 2 glowing orbiting directory moons
      for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
        const st = proj.stars[sIdx];
        if (st.kind !== 'dir') continue;
        const pr = pts[sIdx];
        if (!pr || pr.sx < -24 || pr.sx > width + 24 || pr.sy < -24 || pr.sy > height + 24) continue;
        const mRad = clamp((0.72 / Math.max(pr.depth * fScale, 4)) * (height * 0.5), 2.2, 10.5);
        drawDiffractionStar2D(ctx, pr.sx, pr.sy, mRad * 0.85, proj.accentRgb, 0.86 * galDim, false);
      }
    }

    // 3. Blazing Central Core Sun (Muneeb Ur Rehman) at (0,0,0)
    if (originPr && originPr.sx >= -140 && originPr.sx <= width + 140 && originPr.sy >= -140 && originPr.sy <= height + 140) {
      const sunPx = clamp((6.0 / Math.max(originPr.depth * fScale, 4)) * (height * 0.5), 9, 54);
      drawDiffractionStar2D(ctx, originPr.sx, originPr.sy, sunPx * 0.88, [255, 224, 138], 1.0, true);
    }

    // 4. LOD pill overlay labels
    drawRadialUniverseOverlay2D(ctx, {
      model,
      basis,
      width,
      height,
      revealProgress,
      paused: isPaused,
      elapsed: targetState.elapsed,
      revealStats,
      hoveredPick,
      selectedPick: focusedPick,
      coreHovered,
      coreSelected,
      focusedSlug: targetState.focusSlug,
      cameraDist: camDist,
      activeGalaxy: activeGalaxyFilter,
      safeBox: heroBox,
    });

    ctx.restore();

    if (typeof window !== 'undefined') {
      let totalMoons = 0;
      for (let i = 0; i < model.projects.length; i += 1) {
        totalMoons += model.projects[i].stars.filter((s) => s.kind === 'dir').length;
      }
      window.__ATLAS_DEBUG__ = {
        renderMode: reduced ? 'canvas2d-reduced' : 'canvas2d',
        particleCount: model.totalParticleCount || model.totalProjectStars,
        planetCount: model.projects.length,
        moonCount: totalMoons,
        bgStarCount: bgStars.length,
        wireframeLineCount: 0,
        bloomActive: false,
        revealProgress,
        actState,
        originParticleCount: fallbackPortraitPts.length,
        identityClusterCount: FALLBACK_TAGLINES.length,
        ambientParticleCount: 2200,
        wormholeActive: false,
        wormholePhase: 'idle',
        wormholeTextureProject: null,
        wormholeSampleLabels: [],
        fov: currentCam.fov,
      };
    }

    const sig = `${revealStats.phase}:p=${revealStats.projectsRevealed}:n=${revealStats.nodesRevealed}:cam=${Math.round(currentCam.pos[0])},${Math.round(currentCam.pos[1])},${Math.round(currentCam.pos[2])}`;
    if (sig !== lastVerifySig) {
      lastVerifySig = sig;
      container.setAttribute('data-sc-verify-state', sig);
    }

    if (typeof onRevealProgress === 'function' && revealProgress !== lastProgressEmit && (Math.abs(revealProgress - lastProgressEmit) >= 0.002 || revealProgress === 1 || revealProgress === 0)) {
      lastProgressEmit = revealProgress;
      onRevealProgress(revealStats);
    }

    revealMountedAtlas(container);
    return false;
  }

  function requestRender(snap = false) {
    if (destroyed || isDormant || !model) return;
    if (reduced || snap) {
      renderFrame(true);
      if (!reduced && isVisible && !(typeof document !== 'undefined' && document.hidden) && !rafId) {
        lastTickTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        requestRender(false);
      }
      return;
    }
    if (!isVisible || (typeof document !== 'undefined' && document.hidden)) return;
    if (rafId) return;
    lastTickTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now) => {
      rafId = 0;
      if (destroyed || isDormant || !isVisible || (typeof document !== 'undefined' && document.hidden)) return;
      const cur = typeof now === 'number' ? now : Date.now();
      const dt = Math.min(Math.max((cur - lastTickTime) * 0.001, 0), 0.05);
      lastTickTime = cur;
      targetState.elapsed += dt;
      if (actState === 'bigbang') {
        fallbackBangElapsed += dt;
        if (fallbackBangElapsed >= 1.4) {
          actState = 'universe';
          revealProgress = 0.0;
          tourTracking = true;
          if (typeof onActStateChange === 'function') onActStateChange('universe');
        }
      } else if (fallbackWormhole.active) {
        fallbackWormhole.elapsed += dt;
        if (fallbackWormhole.elapsed >= fallbackWormhole.duration) {
          const cb = fallbackWormhole.onArrive;
          fallbackWormhole.active = false;
          fallbackWormhole.onArrive = null;
          actState = 'universe';
          if (typeof onActStateChange === 'function') onActStateChange('universe');
          if (typeof cb === 'function') cb();
        }
      } else if (!isPaused && revealProgress < 1 && actState === 'universe') {
        revealProgress = Math.min(1, revealProgress + dt / TOUR_DURATION_SEC);
      }
      renderFrame(false, dt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  }

  function pickAtLocal(localX, localY, maxRadius = 22) {
    if (coreScreenPt) {
      const cd = Math.hypot(coreScreenPt.sx - localX, coreScreenPt.sy - localY);
      if (cd <= 28) return { isCore: true, sx: coreScreenPt.sx, sy: coreScreenPt.sy, depth: coreScreenPt.depth };
    }
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < projectedPickCache.length; i += 1) {
      const item = projectedPickCache[i];
      const dx = item.sx - localX;
      const dy = item.sy - localY;
      const d = Math.hypot(dx, dy);
      const isRepo = item.pick.isHub || item.pick.star?.kind === 'repo';
      const hitR = isRepo ? Math.max(maxRadius, 30) : item.pick.star?.kind === 'dir' ? Math.max(maxRadius, 24) : maxRadius;
      if (d <= hitR) {
        const bias = isRepo ? 0.65 : item.pick.star?.kind === 'dir' ? 0.82 : 1.0;
        const score = d * bias;
        if (score < bestScore) {
          bestScore = score;
          best = item;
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
    if (prevId !== nextId || coreHovered) requestRender(reduced);
  }

  function igniteBigBang() {
    if (destroyed || !model || actState !== 'origin') return;
    if (reduced) {
      skipIntro();
      return;
    }
    originWheelAccum = 0;
    actState = 'bigbang';
    fallbackBangElapsed = 0;
    if (typeof onActStateChange === 'function') onActStateChange('bigbang');
    requestRender(false);
  }

  function applyDirectFocus(proj, star = null) {
    revealProgress = Math.max(revealProgress, proj.revealEnd);
    tourTracking = false;
    coreSelected = false;
    targetState.focusCore = false;
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    selectedProject = proj;
    targetState.focusSlug = proj.slug;
    const starId = star && star.kind !== 'repo' ? String(star.id) : null;
    targetState.focusStarId = starId;
    const idx = model.cycleOrder.findIndex((p) => p.slug === proj.slug);
    if (idx >= 0) cycleIdx = idx;
    const pick = starId ? (findStarPick(proj, starId) || findProjectHubPick(proj)) : findProjectHubPick(proj);
    focusedPick = pick;
    selectedPickId = pick ? pick.pickId : -1;
    hoveredPick = null;
    return pick;
  }

  function enterProjectWithWarp(proj, star = null, { warp = true, notifySelectOnDirect = false } = {}) {
    const resolved = star || proj.stars[proj.hubIdx] || proj.stars[0];
    const shouldWarp = Boolean(actState === 'universe' && !reduced && warp !== false && targetState.focusSlug !== proj.slug);
    if (!shouldWarp) {
      const pick = applyDirectFocus(proj, resolved);
      requestRender(reduced);
      const outStar = pick ? pick.star : resolved;
      if (notifySelectOnDirect && typeof onSelectProject === 'function') onSelectProject(proj, outStar);
      return { project: proj, star: outStar, warping: false };
    }
    actState = 'wormhole';
    const labels = proj.stars.filter((s) => s.kind === 'dir' || s.kind === 'file').slice(0, 10).map((s) => s.file || s.label);
    fallbackWormhole = {
      active: true,
      proj,
      targetStar: resolved,
      elapsed: 0,
      duration: 0.95,
      mode: 'project',
      labels,
      onArrive: () => {
        applyDirectFocus(proj, resolved);
        if (typeof onSelectProject === 'function') onSelectProject(proj, resolved);
      },
    };
    if (typeof onActStateChange === 'function') onActStateChange('wormhole');
    requestRender(false);
    return { project: proj, star: resolved, warping: true };
  }

  function warpToCaseStudy(slug, onComplete) {
    const proj = (slug && model?.projectBySlug.get(slug)) || selectedProject || model?.projects?.[0] || null;
    if (destroyed || reduced || !proj) {
      if (typeof onComplete === 'function') onComplete();
      return { warping: false };
    }
    actState = 'wormhole';
    const labels = proj.stars.filter((s) => s.kind === 'dir' || s.kind === 'file').slice(0, 10).map((s) => s.file || s.label);
    fallbackWormhole = {
      active: true,
      proj,
      targetStar: null,
      elapsed: 0,
      duration: 0.60,
      mode: 'case-study',
      labels,
      onArrive: () => {
        if (destroyed) return;
        actState = 'universe';
        if (typeof onActStateChange === 'function') onActStateChange('universe');
        if (typeof onComplete === 'function') onComplete();
      },
    };
    if (typeof onActStateChange === 'function') onActStateChange('wormhole');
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
    if (destroyed || isDormant || !model || isDragging) return;
    const rect = container.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    if (actState === 'origin') {
      fallbackPointer = { x: lx, y: ly, active: lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height };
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
      fallbackPointer = { x: e.clientX - rect.left, y: e.clientY - rect.top, active: true };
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
        canvas.style.cursor = 'grabbing';
      }
      targetState.userOrbitYaw -= dx * 0.0055;
      targetState.userOrbitPitch = clamp(targetState.userOrbitPitch + dy * 0.0045, -0.82, 0.82);
      emitOrbitState();
      if (isVisible && !document.hidden) requestRender(reduced);
      return;
    }
    if (reduced || !finePtr) return;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    targetState.pointerX = clamp((e.clientX / vw) * 2 - 1, -1, 1);
    targetState.pointerY = clamp((e.clientY / vh) * 2 - 1, -1, 1);
  }

  function onWindowPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    container.classList.remove('is-dragging');
    canvas.style.cursor = hoveredPick || coreHovered ? 'pointer' : 'grab';
  }

  function onPointerLeave() {
    if (actState === 'origin') {
      fallbackPointer.active = false;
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
        if (originWheelAccum >= 24) igniteBigBang();
      }
      return;
    }
    if (actState !== 'universe') {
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
    if (destroyed || isDormant || !model || !e.touches?.length) return;
    touchStartY = e.touches[0].clientY;
  }

  function onTouchMove(e) {
    if (pinchDistance && actState === 'universe' && e.touches.length === 2) {
      e.preventDefault();
      const next = Math.max(1,span(e.touches));
      zoomBy(pinchDistance / next);
      pinchDistance = next;
      return;
    }
    if (destroyed || isDormant || !model || !e.touches?.length) return;
    if (actState === 'origin' && touchStartY !== null && touchStartY - e.touches[0].clientY >= 36) {
      e.preventDefault();
      touchStartY = null;
      igniteBigBang();
    }
  }

  function onKeyDown(e) {
    if (destroyed || isDormant || !model || actState !== 'origin') return;
    const tag = e.target?.tagName || '';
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
    if (hadSelection) requestRender(reduced);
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
      requestRender(reduced);
      onSelectRecord(hit.pick.star);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
    window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });
    window.addEventListener('keydown', onKeyDown);
  }

  const onVisibilityChange = () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && isVisible && !isDormant) {
      requestRender(reduced);
    }
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      measure();
      if (!isDormant) requestRender(true);
    });
    resizeObserver.observe(container);
    if (activeViewportEl) resizeObserver.observe(activeViewportEl);
  }
  const onWindowResize = () => {
    measure();
    if (!isDormant) requestRender(true);
  };
  if (typeof window !== 'undefined') window.addEventListener('resize', onWindowResize, { passive: true });

  let intersectionObserver = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry && entry.isIntersecting);
        if (!isVisible && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        } else if (isVisible && !isDormant) {
          requestRender(reduced);
        }
      },
      { threshold: 0 },
    );
    intersectionObserver.observe(container);
  }

  const ready = (async () => {
    let rawData = data;
    if (!rawData && dataUrl) {
      const resp = await fetch(dataUrl);
      if (!resp.ok) throw new Error(`Failed to fetch atlas data (${resp.status}) from ${dataUrl}`);
      rawData = await resp.json();
    }
    if (destroyed) return null;
    model = normalizeAtlasData(rawData);
    bgStars = buildBgStars();

    if (initialFocusSlug && model.projectBySlug.has(initialFocusSlug)) {
      const initProj = model.projectBySlug.get(initialFocusSlug);
      selectedProject = initProj;
      targetState.focusSlug = initProj.slug;
      focusedPick = findProjectHubPick(initProj);
      selectedPickId = focusedPick ? focusedPick.pickId : -1;
      revealProgress = 1.0;
      tourTracking = false;
    }

    measure();
    renderFrame(true);
    if (!isDormant && !reduced) requestRender(false);
    if (typeof onActStateChange === 'function') onActStateChange(actState);

    const info = {
      mode: ctx ? (reduced ? 'canvas2d-reduced' : 'canvas2d') : 'svg',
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
  })();

  function replay() {
    if (destroyed || !model) return;
    fallbackWormhole.active = false;
    fallbackWormhole.onArrive = null;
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
    lastProgressEmit = -1;
    emitOrbitState();
    if (!reduced) {
      actState = 'origin';
      revealProgress = 0.0;
      tourTracking = false;
      if (typeof onActStateChange === 'function') onActStateChange('origin');
    } else {
      actState = 'universe';
      revealProgress = 1.0;
      tourTracking = false;
      if (typeof onActStateChange === 'function') onActStateChange('universe');
    }
    requestRender(true);
  }

  function togglePause() {
    if (destroyed) return isPaused;
    isPaused = !isPaused;
    if (model && typeof onRevealProgress === 'function') {
      onRevealProgress(computeRevealStats(model, revealProgress, targetState.focusGalaxy, isPaused));
    }
    requestRender(reduced);
    return isPaused;
  }

  function skipIntro() {
    if (destroyed || !model) return;
    fallbackWormhole.active = false;
    fallbackWormhole.onArrive = null;
    actState = 'universe';
    revealProgress = 1.0;
    isPaused = false;
    tourTracking = false;
    targetState.focusGalaxy = null;
    targetState.focusSlug = null;
    targetState.focusStarId = null;
    targetState.focusCore = false;
    targetState.flightSlug = null;
    lastProgressEmit = -1;
    if (typeof onActStateChange === 'function') onActStateChange('universe');
    requestRender(true);
  }

  function setGalaxyFilter(galaxy = null) {
    if (destroyed || !model) return;
    actState = 'universe';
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
    requestRender(reduced);
  }

  function focusProject(slug, opts = {}) {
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
    if (destroyed || !model) return null;
    const proj = model.projectBySlug.get(projectSlug);
    if (!proj) return null;
    const pick = findStarPick(proj, starId) || findProjectHubPick(proj);
    return enterProjectWithWarp(proj, pick ? pick.star : proj.stars[0], { warp: opts?.warp, notifySelectOnDirect: false });
  }

  function focusCore() {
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
    requestRender(reduced);
  }

  function clearSelection() {
    if (destroyed) return;
    clearSelectionInternal(true);
  }

  function zoomBy(factor = 1) {
    if (destroyed) return;
    tourTracking = false;
    const f = isFiniteCoord(factor) && factor > 0 ? factor : 1;
    targetState.userZoom = clamp(targetState.userZoom * f, 0.25, 2.5);
    emitOrbitState();
    requestRender(reduced);
  }

  function resetView() {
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
    tourTracking = revealProgress < 0.992 && !reduced;
    emitOrbitState();
    requestRender(reduced);
  }

  function setDormant(dormant) {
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
    requestRender(Boolean(instant) || reduced);
  }

  function flyToProject(slug) {
    const res = focusProject(slug);
    if (res && res.project) {
      targetState.flightSlug = res.project.slug;
      if (typeof onFlightChange === 'function') onFlightChange(res.project);
    }
    return res;
  }

  function exitProjectFlight() {
    if (destroyed) return;
    const wasFlying = Boolean(targetState.flightSlug);
    targetState.flightSlug = null;
    if (wasFlying) {
      requestRender(reduced);
      if (typeof onFlightChange === 'function') onFlightChange(null);
    }
  }

  function cycleFocusProject(dir = 1) {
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
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    container.classList.remove('is-dragging');
    container.classList.remove('is-dormant');
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('click', onClick);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('touchmove', onTouchMove);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onWindowResize);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    if (resizeObserver) resizeObserver.disconnect();
    if (intersectionObserver) intersectionObserver.disconnect();
    canvas.remove();
    if (svgHost) svgHost.remove();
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
    getProjects: () => (model ? model.projects : []),
    getSelectedProject: () => selectedProject,
    getFlightProject: () =>
      targetState.flightSlug && model ? model.projectBySlug.get(targetState.flightSlug) || null : null,
    getFocusedStar: () => {
      const active = getActivePick();
      return active ? active.star : null;
    },
    getOrbitState: () => ({
      yaw: targetState.userOrbitYaw,
      pitch: targetState.userOrbitPitch,
      zoom: targetState.userZoom,
      isOrbitDirty:
        Math.abs(targetState.userOrbitYaw) > 0.015 ||
        Math.abs(targetState.userOrbitPitch) > 0.015 ||
        Math.abs(targetState.userZoom - 1) > 0.05,
    }),
    getState: () => ({
      mode: ctx ? (reduced ? 'canvas2d-reduced' : 'canvas2d') : 'svg',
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
    }),
    resize: () => {
      measure();
      if (!isDormant) requestRender(true);
    },
    destroy,
  };
}

/* -------------------------------------------------------------------------- */
/*  Fallback 2: Interactive Single-Constellation Viewer (Canvas2D)            */
/* -------------------------------------------------------------------------- */

function segmentIntersectsCircle(ax, ay, bx, by, cx, cy, r) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(cx - ax, cy - ay) <= r;
  const t = clamp(((cx - ax) * dx + (cy - ay) * dy) / lenSq, 0, 1);
  const px = ax + t * dx;
  const py = ay + t * dy;
  return (cx - px) * (cx - px) + (cy - py) * (cy - py) <= r * r;
}

function smartTruncate(label, maxChars) {
  const s = String(label || '');
  if (s.length <= maxChars) return s;
  const cut = s.slice(0, maxChars - 3);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace >= Math.floor(maxChars * 0.55) ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

/**
 * Shared cartographic module label renderer for both WebGL and Canvas2D single-constellation
 * viewers: computes radial cluster-exterior placements with bounding-box collision rejection
 * against all stars, edges, and previously placed pills, backed by warm archival paper pills.
 */
export function drawConstellationLabels2D(ctx, model, pts, activeIdx, width, height, safeRect = null) {
  if (!ctx || !model || width < 60 || height < 60) return;
  const safeTop = safeRect && Number.isFinite(safeRect.top) ? safeRect.top : 10;
  const safeBottom = safeRect && Number.isFinite(safeRect.bottom) ? safeRect.bottom : height - 10;
  const safeLeft = safeRect && Number.isFinite(safeRect.left) ? safeRect.left : 10;
  const safeRight = safeRect && Number.isFinite(safeRect.right) ? safeRect.right : width - 10;

  const labelTargets = [];
  if (activeIdx >= 0 && pts[activeIdx]) {
    labelTargets.push({ idx: activeIdx, priority: 2 });
  }
  const landmarks = model.landmarkIndices || [];
  const maxLandmarks = width < 480 ? 3 : 4;
  for (let i = 0; i < landmarks.length && labelTargets.length < maxLandmarks + (activeIdx >= 0 ? 1 : 0); i += 1) {
    const idx = landmarks[i];
    if (idx !== activeIdx && pts[idx]) labelTargets.push({ idx, priority: 1 });
  }
  if (!labelTargets.length) return;

  // Build projected star circles & edge segments for strict non-collision placement
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  const starCircles = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    if (!p) continue;
    sumX += p.sx;
    sumY += p.sy;
    count += 1;
    const st = model.stars[i];
    const r = clamp(2.4 + (st?.weight || 0.5) * 4.2, 3, 9) + 6.5;
    starCircles.push({ idx: i, sx: p.sx, sy: p.sy, r });
  }
  if (!count) return;
  const clusterCx = sumX / count;
  const clusterCy = sumY / count;

  const edgeSegs = [];
  for (let e = 0; e < model.edges.length; e += 1) {
    const [i, j] = model.edges[e];
    const a = pts[i];
    const b = pts[j];
    if (a && b) edgeSegs.push({ ax: a.sx, ay: a.sy, bx: b.sx, by: b.sy });
  }

  ctx.save();
  ctx.font = '500 11px "IBM Plex Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const maxChars = width < 460 ? 22 : 28;
  const padX = 6;
  const pillH = 20;
  const placedBoxes = [];
  const angleSteps = [0, 0.42, -0.42, 0.88, -0.88, 1.38, -1.38, 2.05, -2.05, Math.PI];
  const distSteps = [26, 44, 66, 92, 120];

  for (let i = 0; i < labelTargets.length; i += 1) {
    const { idx, priority } = labelTargets[i];
    const pt = pts[idx];
    const st = model.stars[idx];
    if (!pt || !st) continue;

    const text = smartTruncate(st.label, maxChars);
    const tw = ctx.measureText(text).width;
    const pillW = tw + padX * 2;

    const dxCenter = pt.sx - clusterCx;
    const dyCenter = pt.sy - clusterCy;
    const outwardAngle =
      Math.hypot(dxCenter, dyCenter) > 8
        ? Math.atan2(dyCenter, dxCenter)
        : (i % 2 === 0 ? -Math.PI * 0.25 : Math.PI * 0.75);

    let best = null;
    let bestScore = Infinity;

    for (let dIdx = 0; dIdx < distSteps.length; dIdx += 1) {
      const dist = distSteps[dIdx];
      for (let aIdx = 0; aIdx < angleSteps.length; aIdx += 1) {
        const angOff = angleSteps[aIdx];
        const theta = outwardAngle + angOff;
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);
        const ax = pt.sx + cosA * dist;
        const ay = pt.sy + sinA * dist;

        let x0;
        if (Math.abs(cosA) < 0.22) {
          x0 = ax - pillW * 0.5;
        } else if (cosA > 0) {
          x0 = ax;
        } else {
          x0 = ax - pillW;
        }
        const y0 = ay - pillH * 0.5 + sinA * (pillH * 0.18);
        const box = { x0, y0, x1: x0 + pillW, y1: y0 + pillH };

        if (box.x0 < safeLeft || box.x1 > safeRight || box.y0 < safeTop || box.y1 > safeBottom) {
          continue;
        }
        if (placedBoxes.some((prev) => boxesOverlapPad(box, prev, 7))) {
          continue;
        }

        let starHits = 0;
        for (let s = 0; s < starCircles.length; s += 1) {
          const sc = starCircles[s];
          if (circleIntersectsBox(sc.sx, sc.sy, sc.r, box)) starHits += 1;
        }
        let edgeHits = 0;
        for (let e = 0; e < edgeSegs.length; e += 1) {
          const es = edgeSegs[e];
          if (segmentIntersectsBox(es.ax, es.ay, es.bx, es.by, box)) edgeHits += 1;
        }

        // Penalize leader lines that slice through non-target star circles
        const tx = clamp(pt.sx, box.x0, box.x1);
        const ty = clamp(pt.sy, box.y0, box.y1);
        let leaderHits = 0;
        for (let s = 0; s < starCircles.length; s += 1) {
          const sc = starCircles[s];
          if (sc.idx === idx) continue;
          if (segmentIntersectsCircle(pt.sx, pt.sy, tx, ty, sc.sx, sc.sy, sc.r - 2)) {
            leaderHits += 1;
          }
        }

        const score =
          starHits * 1000 +
          leaderHits * 260 +
          edgeHits * 190 +
          dist * 0.42 +
          Math.abs(angOff) * 24;
        if (score < bestScore) {
          bestScore = score;
          best = { box, starHits, edgeHits, leaderHits, dist };
        }
        if (starHits === 0 && leaderHits === 0 && edgeHits === 0 && dIdx <= 1 && aIdx === 0) break;
      }
      if (best && best.starHits === 0 && best.leaderHits === 0 && best.edgeHits === 0) break;
    }

    if (!best) continue;
    if (priority < 2 && (best.starHits > 0 || best.edgeHits > 1)) continue;

    const { box, dist } = best;
    placedBoxes.push(box);

    if (dist >= 18) {
      const targetX = clamp(pt.sx, box.x0, box.x1);
      const targetY = clamp(pt.sy, box.y0, box.y1);
      const vecX = targetX - pt.sx;
      const vecY = targetY - pt.sy;
      const vecLen = Math.hypot(vecX, vecY);
      const startOff = priority === 2 ? 11 : 7;
      if (vecLen > startOff + 3) {
        const sx = pt.sx + (vecX / vecLen) * startOff;
        const sy = pt.sy + (vecY / vecLen) * startOff;
        ctx.strokeStyle =
          priority === 2
            ? rgba(PALETTE.accentRgb, 0.72)
            : rgba(PALETTE.sepiaRgb, 0.45);
        ctx.lineWidth = priority === 2 ? 1.15 : 0.85;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
      }
    }

    // Dark Cosmos label pill backing + crisp hairline border
    ctx.fillStyle = 'rgba(17, 21, 29, 0.90)';
    ctx.fillRect(box.x0, box.y0, pillW, pillH);
    ctx.strokeStyle =
      priority === 2
        ? rgba(PALETTE.accentRgb, 0.72)
        : 'rgba(93, 102, 120, 0.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x0 + 0.5, box.y0 + 0.5, pillW - 1, pillH - 1);

    ctx.fillStyle = priority === 2 ? PALETTE.accent : PALETTE.ink;
    ctx.fillText(text, box.x0 + padX, box.y0 + pillH * 0.52);
  }

  ctx.restore();
}

export function createFallbackConstellationViewer({
  container,
  project = null,
  detailUrl = null,
  data = null,
  onHoverStar = null,
  onSelectStar = null,
  interactive = true,
} = {}) {
  if (!container) {
    throw new Error('createFallbackConstellationViewer requires a DOM container element.');
  }

  const reduced = prefersReducedMotion();
  prepareAtlasContainer(container, reduced ? 'canvas2d-reduced' : 'canvas2d');

  const canvas = document.createElement('canvas');
  canvas.className = 'atlas-canvas-el';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'pan-y';
  container.insertBefore(canvas, container.firstChild);

  const ctx = canvas.getContext ? canvas.getContext('2d') : null;
  let destroyed = false;
  let model = null;
  let width = 1;
  let height = 1;
  let dpr = getCappedDpr();
  let isVisible = true;
  let rafId = 0;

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

  function measure() {
    const rect = container.getBoundingClientRect();
    width = Math.max(Math.round(rect.width), 1);
    height = Math.max(Math.round(rect.height), 1);
    dpr = getCappedDpr();
    if (ctx) {
      const tw = Math.round(width * dpr);
      const th = Math.round(height * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    }
  }

  function renderUnmappedPlate() {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const r = Math.min(width, height) * 0.34;

    ctx.strokeStyle = rgba(PALETTE.sepiaRgb, 0.18);
    ctx.lineWidth = 1;
    [r * 0.38, r * 0.72, r].forEach((rad) => {
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshair survey axes
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.15, cy);
    ctx.lineTo(cx + r * 1.15, cy);
    ctx.moveTo(cx, cy - r * 1.15);
    ctx.lineTo(cx, cy + r * 1.15);
    ctx.stroke();

    // Open center survey anchor
    drawSurveyReticle2D(ctx, cx, cy, 11, PALETTE.inkRgb, 0.72);
    ctx.fillStyle = PALETTE.ink2;
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('External / unmapped codebase', cx, cy + r * 0.58);
    ctx.restore();
    revealMountedAtlas(container);
  }

  function renderFrame(snap = false) {
    if (destroyed || !ctx || !model) return true;
    if (width <= 1 || height <= 1) measure();

    if (model.isUnmapped || !model.stars.length) {
      renderUnmappedPlate();
      return true;
    }

    const immediate = snap || reduced;
    const t = immediate ? 1 : 0.12;
    yaw = lerp(yaw, targetYaw, t);
    pitch = lerp(pitch, clamp(targetPitch, -1.1, 1.1), t);
    zoomScale = lerp(zoomScale, clamp(targetZoom, 0.62, 1.85), t);

    const aspect = width / height;
    const fov = 40;
    const dist = fitRadiusDistance(model.radius, fov, aspect, 0.66) / zoomScale;
    const cosP = Math.cos(pitch);
    const camPos = [
      Math.sin(yaw) * cosP * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * cosP * dist,
    ];
    const basis = buildCameraBasis(camPos, [0, 0, 0], fov, width, height);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Subtle local polar declination rings + tilted 3D planetary gyroscope ellipses
    const ringR = [model.radius * 0.55, model.radius * 0.96];
    ctx.strokeStyle = rgba(PALETTE.sepiaRgb, 0.24);
    ctx.lineWidth = 0.95;
    for (let r = 0; r < ringR.length; r += 1) {
      drawProjectedPolyline2D(ctx, buildTiltedRingPoints(0, 0, 0, ringR[r], 0, 0, 64), basis);
    }
    ctx.strokeStyle = rgba(PALETTE.warmMetalRgb, 0.28);
    drawProjectedPolyline2D(ctx, buildTiltedRingPoints(0, 0, 0, model.radius * 0.62, 0.78, 0.38, 56), basis);
    ctx.strokeStyle = rgba(PALETTE.slateMetalRgb, 0.26);
    drawProjectedPolyline2D(ctx, buildTiltedRingPoints(0, 0, 0, model.radius * 0.48, -0.62, -0.45, 48), basis);

    const activeIdx = hoveredIdx >= 0 ? hoveredIdx : selectedIdx;

    // Central faceted geometric core at origin
    const centerPr = projectPoint(0, 0, 0, basis);
    if (centerPr) {
      drawProjectCore2D(ctx, { galaxy: model.project?.galaxy || 'systems' }, centerPr, 8.5, activeIdx >= 0, 0.92);
    }

    // Project all module stars
    const pts = model.stars.map((s) => projectPoint(s.wx, s.wy, s.wz, basis));
    projectedCache = [];
    for (let i = 0; i < pts.length; i += 1) {
      if (pts[i]) projectedCache.push({ idx: i, sx: pts[i].sx, sy: pts[i].sy, depth: pts[i].depth });
    }

    const neighborSet = new Set();
    if (activeIdx >= 0) {
      const adj = model.adjacency[activeIdx] || [];
      for (let k = 0; k < adj.length; k += 1) neighborSet.add(adj[k].neighbor);
    }

    // Draw silver-ivory dependency beams
    ctx.lineWidth = 0.95;
    for (let e = 0; e < model.edges.length; e += 1) {
      const [i, j, strength] = model.edges[e];
      const a = pts[i];
      const b = pts[j];
      if (!a || !b) continue;
      if (activeIdx >= 0 && (i === activeIdx || j === activeIdx)) continue;
      const edgeAlpha = clamp(
        (activeIdx >= 0 ? 0.16 : 0.26) + strength * (activeIdx >= 0 ? 0.20 : 0.34),
        0.10,
        0.64,
      );
      ctx.strokeStyle = rgba(PALETTE.inkSoftRgb, edgeAlpha);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    // Highlight direct vermilion dependency rays
    if (activeIdx >= 0 && pts[activeIdx]) {
      const srcPt = pts[activeIdx];
      const adj = model.adjacency[activeIdx] || [];
      ctx.strokeStyle = rgba(PALETTE.accentRgb, 0.92);
      ctx.lineWidth = 1.55;
      for (let k = 0; k < adj.length; k += 1) {
        const dstPt = pts[adj[k].neighbor];
        if (!dstPt) continue;
        ctx.beginPath();
        ctx.moveTo(srcPt.sx, srcPt.sy);
        ctx.lineTo(dstPt.sx, dstPt.sy);
        ctx.stroke();
      }
    }

    // Draw stars back-to-front by depth as shaded 3D spheres
    const drawOrder = [...projectedCache].sort((a, b) => b.depth - a.depth);
    const landmarkSet = new Set(model.landmarkIndices || []);
    for (let k = 0; k < drawOrder.length; k += 1) {
      const item = drawOrder[k];
      const s = model.stars[item.idx];
      const depthScale = clamp(32 / Math.max(item.depth, 10), 0.65, 1.5);
      const radius = clamp((2.3 + s.weight * 3.8) * depthScale, 2.0, 8.2);
      const isAct = item.idx === activeIdx;
      const isNb = neighborSet.has(item.idx);
      const isLandmark = landmarkSet.has(item.idx);

      if (isAct) {
        drawShadedSphere2D(ctx, item.sx, item.sy, Math.max(radius * 1.25, 4.4), 'accent', 1.0);
        drawSurveyReticle2D(ctx, item.sx, item.sy, Math.max(radius * 2.2, 10), PALETTE.accentRgb, 0.94);
      } else if (isNb) {
        drawShadedSphere2D(ctx, item.sx, item.sy, Math.max(radius * 1.08, 3.0), 'accent', 0.90);
      } else {
        const alpha = activeIdx >= 0 ? 0.48 : clamp(0.76 + s.weight * 0.24, 0.55, 0.98);
        drawShadedSphere2D(ctx, item.sx, item.sy, radius, isLandmark ? 'warm' : 'ivory', alpha);
        if (isLandmark) {
          drawSurveyReticle2D(ctx, item.sx, item.sy, radius + 3.2, PALETTE.warmMetalRgb, alpha * 0.56);
        }
      }
    }

    drawConstellationLabels2D(ctx, model, pts, activeIdx, width, height);

    ctx.restore();
    revealMountedAtlas(container);

    const settled =
      Math.abs(yaw - targetYaw) < 0.002 &&
      Math.abs(pitch - targetPitch) < 0.002 &&
      Math.abs(zoomScale - targetZoom) < 0.002;
    return settled;
  }

  function requestRender(snap = false) {
    if (destroyed || !model) return;
    if (reduced || snap) {
      renderFrame(true);
      return;
    }
    if (!isVisible || (typeof document !== 'undefined' && document.hidden)) return;
    if (rafId) return;
    const tick = () => {
      rafId = 0;
      if (destroyed || !isVisible || (typeof document !== 'undefined' && document.hidden)) return;
      const settled = renderFrame(false);
      if (!settled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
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
    canvas.style.cursor = 'grabbing';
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
    requestRender(reduced);
  }

  function onWindowPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    container.classList.remove('is-dragging');
    canvas.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'grab';
  }

  function onCanvasPointerMove(e) {
    if (!interactive || isDragging || destroyed || !model || model.isUnmapped) return;
    const rect = container.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const hit = pickAt(lx, ly, 22);
    const nextIdx = hit ? hit.idx : -1;
    if (nextIdx !== hoveredIdx) {
      hoveredIdx = nextIdx;
      canvas.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'grab';
      emitStarHover(hoveredIdx, hit ? hit.sx : 0, hit ? hit.sy : 0, e.clientX, e.clientY);
      requestRender(reduced);
    } else if (hit && hoveredIdx >= 0) {
      emitStarHover(hoveredIdx, hit.sx, hit.sy, e.clientX, e.clientY);
    }
  }

  function onCanvasPointerLeave() {
    if (hoveredIdx >= 0) {
      hoveredIdx = -1;
      emitStarHover(-1, 0, 0, 0, 0);
      requestRender(reduced);
    }
  }

  function onCanvasClick(e) {
    if (!interactive || draggedDist > 6 || destroyed || !model || model.isUnmapped) return;
    const rect = container.getBoundingClientRect();
    const hit = pickAt(e.clientX - rect.left, e.clientY - rect.top, 26);
    selectedIdx = hit ? hit.idx : -1;
    requestRender(reduced);
    if (hit && typeof onSelectStar === 'function') {
      onSelectStar({ project: model.project, star: model.stars[hit.idx] });
    }
  }

  if (interactive) {
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onCanvasPointerMove, { passive: true });
    canvas.addEventListener('pointerleave', onCanvasPointerLeave, { passive: true });
    canvas.addEventListener('click', onCanvasClick);
    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
      window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
    }
  }

  const onVisibilityChange = () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && isVisible) {
      requestRender(reduced);
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      measure();
      requestRender(true);
    });
    resizeObserver.observe(container);
  }

  let intersectionObserver = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry && entry.isIntersecting);
        if (!isVisible && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        } else if (isVisible) {
          requestRender(reduced);
        }
      },
      { threshold: 0 },
    );
    intersectionObserver.observe(container);
  }

  async function loadProject({ project: nextProject = null, detailUrl: nextUrl = null, data: nextData = null } = {}) {
    let payload = nextData;
    const resolvedUrl = nextUrl || nextProject?.detailUrl || null;
    if (!payload && resolvedUrl) {
      try {
        const resp = await fetch(resolvedUrl);
        if (resp.ok) payload = await resp.json();
      } catch {
        payload = null;
      }
    }
    if (destroyed) return null;
    model = normalizeConstellationData(payload, nextProject);
    hoveredIdx = -1;
    selectedIdx = -1;
    targetYaw = 0.42;
    targetPitch = 0.24;
    targetZoom = 1.0;
    measure();
    renderFrame(true);
    return { mode: 'canvas2d', project: model.project, starCount: model.stars.length };
  }

  const ready = loadProject({ project, detailUrl, data });

  function selectStar(starId) {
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
    targetYaw += dYaw;
    targetPitch = clamp(targetPitch + dPitch, -1.05, 1.05);
    requestRender(reduced);
  }

  function zoom(factor = 1) {
    targetZoom = clamp(targetZoom * factor, 0.65, 1.85);
    requestRender(reduced);
  }

  function resetView() {
    targetYaw = 0.42;
    targetPitch = 0.24;
    targetZoom = 1.0;
    selectedIdx = -1;
    hoveredIdx = -1;
    emitStarHover(-1, 0, 0, 0, 0);
    requestRender(reduced);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onCanvasPointerMove);
    canvas.removeEventListener('pointerleave', onCanvasPointerLeave);
    canvas.removeEventListener('click', onCanvasClick);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (resizeObserver) resizeObserver.disconnect();
    if (intersectionObserver) intersectionObserver.disconnect();
    canvas.remove();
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
      measure();
      requestRender(true);
    },
    destroy,
  };
}

/* -------------------------------------------------------------------------- */
/*  Fallback 3: Pure Deterministic Archival Cartographic SVG Generator        */
/* -------------------------------------------------------------------------- */

function svgNum(n) {
  return Number.isFinite(n) ? n.toFixed(1) : '0';
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderAtlasStaticSVG(
  atlasData,
  {
    width = 1200,
    height = 720,
    phase = 'peak',
    progress = 0.68,
    focusGalaxy = null,
    focusSlug = null,
    pose: explicitPose = null,
  } = {},
) {
  const model = atlasData && atlasData.rig ? atlasData : normalizeAtlasData(atlasData);
  const pose =
    explicitPose ||
    computeCameraPose(model, { phase, progress, focusGalaxy, focusSlug }, { width, height });
  const basis = buildCameraBasis(pose.pos, pose.target, pose.fov, width, height);

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The Systems Atlas Dark Cosmos 3D star chart">`,
  );
  parts.push(
    `<defs>` +
      `<radialGradient id="sc-star-ivory" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="58%" stop-color="${PALETTE.inkSoft}"/><stop offset="100%" stop-color="#4E5668"/></radialGradient>` +
      `<radialGradient id="sc-star-warm" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#FFE6BA"/><stop offset="58%" stop-color="${PALETTE.warmMetal}"/><stop offset="100%" stop-color="#6E4E1F"/></radialGradient>` +
      `<radialGradient id="sc-star-accent" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#FFB29F"/><stop offset="58%" stop-color="${PALETTE.accent}"/><stop offset="100%" stop-color="#7D2212"/></radialGradient>` +
      `</defs>`,
  );

  // Graticule rings in XY galactic sky plane + quadrant axes
  const center = model.rig.worldBounds.center;
  const R = model.rig.skyRadius;
  const ringRadii = [R * 0.48, R * 0.86, R * 1.18];
  parts.push(`<g fill="none" stroke="${PALETTE.sepia}" stroke-opacity="${pose.graticuleOpacity.toFixed(3)}" stroke-width="0.9">`);
  for (let r = 0; r < ringRadii.length; r += 1) {
    const rad = ringRadii[r];
    let d = '';
    for (let s = 0; s <= 72; s += 1) {
      const a = (s / 72) * Math.PI * 2;
      const pr = projectPoint(center[0] + Math.cos(a) * rad, center[1] + Math.sin(a) * rad, center[2], basis);
      if (!pr) continue;
      d += `${d ? 'L' : 'M'}${svgNum(pr.sx)} ${svgNum(pr.sy)}`;
    }
    if (d) parts.push(`<path d="${d}"/>`);
  }
  const axR = R * 1.24;
  const x0 = projectPoint(center[0] - axR, center[1], center[2], basis);
  const x1 = projectPoint(center[0] + axR, center[1], center[2], basis);
  const y0 = projectPoint(center[0], center[1] - axR, center[2], basis);
  const y1 = projectPoint(center[0], center[1] + axR, center[2], basis);
  if (x0 && x1) parts.push(`<line x1="${svgNum(x0.sx)}" y1="${svgNum(x0.sy)}" x2="${svgNum(x1.sx)}" y2="${svgNum(x1.sy)}" stroke-opacity="${(pose.graticuleOpacity * 0.65).toFixed(3)}"/>`);
  if (y0 && y1) parts.push(`<line x1="${svgNum(y0.sx)}" y1="${svgNum(y0.sy)}" x2="${svgNum(y1.sx)}" y2="${svgNum(y1.sy)}" stroke-opacity="${(pose.graticuleOpacity * 0.65).toFixed(3)}"/>`);
  parts.push('</g>');

  // Transit arcs
  if (pose.transitOpacity > 0.01 && model.transitArcs.length) {
    parts.push(`<g fill="none" stroke="${PALETTE.sepia}" stroke-opacity="${(pose.transitOpacity * 0.78).toFixed(3)}" stroke-width="0.9" stroke-dasharray="3 5">`);
    for (let i = 0; i < model.transitArcs.length; i += 1) {
      let d = '';
      const pts = model.transitArcs[i].points;
      for (let k = 0; k < pts.length; k += 1) {
        const pr = projectPoint(pts[k][0], pts[k][1], pts[k][2], basis);
        if (!pr) continue;
        d += `${d ? 'L' : 'M'}${svgNum(pr.sx)} ${svgNum(pr.sy)}`;
      }
      if (d) parts.push(`<path d="${d}"/>`);
    }
    parts.push('</g>');
  }

  // Uncharted outer sky marks
  if (pose.unchartedOpacity > 0.01) {
    parts.push(`<g stroke="${PALETTE.inkSoft}" fill="none" stroke-opacity="${(pose.unchartedOpacity * 0.5).toFixed(3)}" stroke-width="0.8">`);
    for (let i = 0; i < model.unchartedStars.length; i += 1) {
      const u = model.unchartedStars[i];
      const pr = projectPoint(u.wx, u.wy, u.wz, basis);
      if (!pr || pr.sx < -10 || pr.sx > width + 10 || pr.sy < -10 || pr.sy > height + 10) continue;
      const rad = clamp((u.size * 20) / Math.max(pr.depth, 18), 0.9, 2.8);
      parts.push(`<circle cx="${svgNum(pr.sx)}" cy="${svgNum(pr.sy)}" r="${svgNum(rad)}"/>`);
    }
    parts.push('</g>');
  }

  // Project constellation orbital ellipses, edges, and shaded 3D stars
  const orbitPaths = [];
  const edgePaths = [];
  const starNodes = [];
  for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
    const proj = model.projects[pIdx];
    const alpha = computeConstellationAlpha(proj, pose, null, null);
    if (alpha < 0.05) continue;
    const pts = proj.stars.map((s) => projectPoint(s.wx, s.wy, s.wz, basis));

    const rings = getProjectOrbitalRings(proj);
    for (let r = 0; r < rings.length; r += 1) {
      const ring = rings[r];
      const rPts = buildDiskRingPoints(ring.cx, ring.cy, ring.cz, ring.radius, ring.tiltX, ring.tiltY, 32);
      let rd = '';
      for (let k = 0; k < rPts.length; k += 1) {
        const pr = projectPoint(rPts[k][0], rPts[k][1], rPts[k][2], basis);
        if (!pr) continue;
        rd += `${rd ? 'L' : 'M'}${svgNum(pr.sx)} ${svgNum(pr.sy)}`;
      }
      if (rd) orbitPaths.push(`<path d="${rd}" stroke-opacity="${(alpha * 0.28).toFixed(3)}"/>`);
    }

    for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
      const st = proj.stars[sIdx];
      if (st.kind === 'file' && sIdx > 24 && st.weight < 0.55) continue;
      const pr = pts[sIdx];
      if (!pr) continue;
      const depthScale = clamp(48 / Math.max(pr.depth, 14), 0.52, 1.5);
      const isRepo = st.kind === 'repo' || sIdx === proj.hubIdx;
      const rad = isRepo
        ? clamp((proj.planetRadius || 1.8) * 1.9 * depthScale, 3.2, 12.0)
        : st.kind === 'dir'
          ? clamp((2.0 + st.weight * 2.4) * depthScale, 1.8, 5.8)
          : clamp((1.2 + st.weight * 1.8) * depthScale, 1.1, 3.8);
      const isFocused = focusSlug && focusSlug === proj.slug && sIdx === proj.hubIdx;
      const fill = isFocused ? 'url(#sc-star-accent)' : (isRepo || st.kind === 'dir') ? 'url(#sc-star-warm)' : 'url(#sc-star-ivory)';
      const stroke = isFocused ? PALETTE.accent : PALETTE.warmMetal;
      const op = clamp(alpha * (0.76 + st.weight * 0.24), 0.12, 0.98).toFixed(3);
      starNodes.push(
        `<circle cx="${svgNum(pr.sx)}" cy="${svgNum(pr.sy)}" r="${svgNum(rad)}" fill="${fill}" fill-opacity="${op}"><title>${escapeXml(proj.name)}: ${escapeXml(st.label)}</title></circle>`,
      );
      if (isRepo || isFocused) {
        starNodes.push(
          `<circle cx="${svgNum(pr.sx)}" cy="${svgNum(pr.sy)}" r="${svgNum(rad + 3.2)}" fill="none" stroke="${stroke}" stroke-opacity="${(alpha * 0.55).toFixed(3)}" stroke-width="0.9"/>`,
        );
      }
    }
  }

  parts.push(`<g fill="none" stroke="${PALETTE.sepia}" stroke-width="0.85">${orbitPaths.join('')}</g>`);
  parts.push(`<g>${starNodes.join('')}</g>`);

  parts.push('</svg>');
  return parts.join('');
}

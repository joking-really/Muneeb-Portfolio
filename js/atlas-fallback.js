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
  canvas: '#12161F',
  canvasRgb: [18, 22, 31],
  surface: '#1B202D',
  surfaceRgb: [27, 32, 45],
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
  paper: '#12161F',
});

export const GALAXY_ORDER = Object.freeze(['axovion', 'institutions', 'systems', 'record']);

const GALAXY_VIEW_ANGLES = Object.freeze({
  hero: { az: -0.22, el: 0.16 },
  axovion: { az: -0.46, el: 0.20 },
  institutions: { az: 0.34, el: 0.24 },
  systems: { az: 0.12, el: -0.10 },
  record: { az: -0.18, el: 0.28 },
  breath: { az: 0.04, el: 0.22 },
  peak: { az: 0.0, el: 0.26 },
});

const DEFAULT_GALAXY_CENTERS = Object.freeze({
  axovion: [-70, 34, 10],
  institutions: [70, 34, -5],
  systems: [-62, -42, -10],
  record: [62, -39, 10],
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

export function normalizeAtlasData(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const rawGalaxies = Array.isArray(data.galaxies) ? data.galaxies : [];
  const rawProjects = Array.isArray(data.projects) ? data.projects : [];
  const rawRecordStars = Array.isArray(data.recordStars) ? data.recordStars : [];

  const galaxyMap = new Map();
  const galaxies = [];
  for (let i = 0; i < rawGalaxies.length; i += 1) {
    const g = rawGalaxies[i];
    if (!g || !g.id) continue;
    const norm = {
      id: String(g.id),
      name: g.name || String(g.id),
      subtitle: g.subtitle || '',
      center: safeVec3(g.center, DEFAULT_GALAXY_CENTERS[g.id] || [0, 0, 0]),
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
  const allPoints = [];
  const flagshipPoints = [];
  const galaxyPoints = {
    axovion: [],
    institutions: [],
    systems: [],
    record: [],
  };

  for (let pIdx = 0; pIdx < rawProjects.length; pIdx += 1) {
    const p = rawProjects[pIdx];
    if (!p) continue;
    const galaxyId = galaxyMap.has(p.galaxy) ? p.galaxy : 'systems';
    const galaxyCenter = galaxyMap.get(galaxyId).center;
    const anchor = safeVec3(p.anchor, galaxyCenter);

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
      return {
        id: s.id != null ? String(s.id) : `${p.slug || pIdx}-s-${sIdx}`,
        kind,
        label: s.label || p.name || `Module ${sIdx + 1}`,
        dir: s.dir || (kind === 'repo' ? '.' : '(root)'),
        parentIdx: Number.isInteger(s.parentIdx) ? s.parentIdx : null,
        dirCount: isFiniteCoord(s.dirCount) ? s.dirCount : null,
        fileCount: isFiniteCoord(s.fileCount) ? s.fileCount : null,
        linkCount: isFiniteCoord(s.linkCount) ? s.linkCount : null,
        symbols: Array.isArray(s.symbols) ? s.symbols : null,
        orbitRadius: isFiniteCoord(s.orbitRadius) ? s.orbitRadius : null,
        orbitAngle: isFiniteCoord(s.orbitAngle) ? s.orbitAngle : null,
        orbitTilt: isFiniteCoord(s.orbitTilt) ? s.orbitTilt : 0.28,
        orbitSpeed: isFiniteCoord(s.orbitSpeed) ? s.orbitSpeed : (kind === 'dir' ? 0.048 : 0.09),
        x: lx,
        y: ly,
        z: lz,
        wx,
        wy,
        wz,
        baseWx: wx,
        baseWy: wy,
        baseWz: wz,
        relX: 0,
        relY: 0,
        relZ: 0,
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
          parentIdx: null,
          dirCount: 0,
          fileCount: 0,
          linkCount: 0,
          symbols: null,
          orbitRadius: 0,
          orbitAngle: 0,
          orbitTilt: 0,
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
          weight: p.isFlagship ? 0.85 : 0.55,
          file: '',
          nodeCount: null,
          isPlaceholder: true,
        },
      ];
    }

    // Cache parent-relative orbital offsets (dirs relative to planet anchor, files relative to parent dir)
    for (let sIdx = 0; sIdx < stars.length; sIdx += 1) {
      const s = stars[sIdx];
      if (s.kind === 'dir') {
        s.relX = s.baseWx - anchor[0];
        s.relY = s.baseWy - anchor[1];
        s.relZ = s.baseWz - anchor[2];
      } else if (s.kind === 'file') {
        const pStar = Number.isInteger(s.parentIdx) && stars[s.parentIdx] ? stars[s.parentIdx] : stars[0];
        s.relX = s.baseWx - pStar.baseWx;
        s.relY = s.baseWy - pStar.baseWy;
        s.relZ = s.baseWz - pStar.baseWz;
      }
    }

    // Identify the primary planetary hub star (prefer kind === 'repo', else highest weight)
    let hubIdx = stars.findIndex((s) => s.kind === 'repo');
    if (hubIdx < 0) {
      hubIdx = 0;
      for (let sIdx = 1; sIdx < stars.length; sIdx += 1) {
        if (stars[sIdx].weight > stars[hubIdx].weight) hubIdx = sIdx;
      }
    }

    const edges = resolveEdgeList(stars, p.edges);
    const adjacency = buildAdjacency(stars.length, edges);
    const pts = stars.map((s) => [s.wx, s.wy, s.wz]);
    const bounds = computePointsBounds(pts);
    const solarRadius = isFiniteCoord(p.solarRadius) ? Math.max(p.solarRadius, bounds.radius) : bounds.radius;
    const planetRadius = clamp(1.35 + Math.sqrt(Math.max(stars.length, 4)) * 0.14, 1.45, 3.1) + (p.isFlagship ? 0.25 : 0);

    const normProject = {
      ...p,
      index: pIdx,
      slug: p.slug || p.id || `project-${pIdx}`,
      name: p.name || p.slug || `Project ${pIdx + 1}`,
      galaxy: galaxyId,
      galaxyIdx: galaxyIndexMap.get(galaxyId) ?? 0,
      isFlagship: Boolean(p.isFlagship),
      isUnmapped,
      anchor,
      liveAnchor: [...anchor],
      centroid: [...anchor],
      radius: solarRadius,
      solarRadius,
      planetRadius,
      hubIdx,
      stars,
      edges,
      adjacency,
    };

    projects.push(normProject);

    for (let sIdx = 0; sIdx < stars.length; sIdx += 1) {
      const s = stars[sIdx];
      const pt = [s.wx, s.wy, s.wz];
      allPoints.push(pt);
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

  // Normalize Galaxy IV Record Stars
  const recordCenter = galaxyMap.get('record')?.center || DEFAULT_GALAXY_CENTERS.record;
  const recordWorldSpace = starsAlreadyInWorldSpace(rawRecordStars, recordCenter);
  const recordStars = rawRecordStars.map((rs, idx) => {
    const lx = isFiniteCoord(rs.x) ? rs.x : Math.cos(idx * 0.9) * 8;
    const ly = isFiniteCoord(rs.y) ? rs.y : Math.sin(idx * 0.9) * 5;
    const lz = isFiniteCoord(rs.z) ? rs.z : (idx - rawRecordStars.length * 0.5) * 1.4;
    const wx = recordWorldSpace ? lx : recordCenter[0] + lx;
    const wy = recordWorldSpace ? ly : recordCenter[1] + ly;
    const wz = recordWorldSpace ? lz : recordCenter[2] + lz;
    const weight = clamp(isFiniteCoord(rs.weight) ? rs.weight : 0.68, 0.25, 1);
    const norm = {
      ...rs,
      id: rs.id != null ? String(rs.id) : `record-${idx}`,
      label: rs.label || `Milestone ${idx + 1}`,
      detail: rs.detail || '',
      x: lx,
      y: ly,
      z: lz,
      wx,
      wy,
      wz,
      weight,
    };
    const pt = [wx, wy, wz];
    allPoints.push(pt);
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

  // Use real recordEdges from atlas-data.json if supplied; otherwise build chronological spine
  const rawRecordEdges = Array.isArray(data.recordEdges) ? data.recordEdges : [];
  let recordEdges = resolveEdgeList(recordStars, rawRecordEdges);
  if (!recordEdges.length && recordStars.length > 1) {
    recordEdges = [];
    for (let i = 0; i < recordStars.length - 1; i += 1) {
      recordEdges.push([i, i + 1, 0.42]);
    }
  }
  const recordAdjacency = buildAdjacency(recordStars.length, recordEdges);

  // Build bounding rig dynamically from real data coordinates
  const worldBounds = computePointsBounds(allPoints);
  const skyRadius = Math.max(worldBounds.radius, 22);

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

  // Flagship bounds for Hero composition: frame the Axovion flagship cluster
  // (Axovion CRM, PTUT Guard AI, n8n Automation Suite) as the primary hero specimen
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
      : worldBounds;

  const projectBySlug = new Map();
  projects.forEach((p) => projectBySlug.set(p.slug, p));

  // Assign deterministic genesis order (flagships lead each galaxy bloom)
  const galaxyBuckets = new Map();
  for (let i = 0; i < projects.length; i += 1) {
    const p = projects[i];
    if (!galaxyBuckets.has(p.galaxy)) galaxyBuckets.set(p.galaxy, []);
    galaxyBuckets.get(p.galaxy).push(p);
  }
  galaxyBuckets.forEach((list) => {
    list.sort((a, b) => (a.isFlagship === b.isFlagship ? a.index - b.index : a.isFlagship ? -1 : 1));
    for (let k = 0; k < list.length; k += 1) {
      list[k].galaxyRank = k;
      list[k].galaxyTotal = list.length;
    }
  });

  // Flagship-first keyboard cycle order
  const cycleOrder = [
    ...projects.filter((p) => p.isFlagship),
    ...projects.filter((p) => !p.isFlagship),
  ];

  // Uncharted outer sky halo (128+ subtle open-ring marks honoring 100+ off-laptop builds)
  const unchartedStars = generateUnchartedStars(worldBounds.center, skyRadius, 132);

  // Build inter-galaxy curved transit arcs between galaxy hubs
  const transitArcs = [];
  const hubOrder = GALAXY_ORDER.filter((id) => galaxyBounds[id]);
  const arcPairs = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [0, 2],
  ];
  for (let k = 0; k < arcPairs.length; k += 1) {
    const [ia, ib] = arcPairs[k];
    if (ia >= hubOrder.length || ib >= hubOrder.length) continue;
    const a = galaxyBounds[hubOrder[ia]].center;
    const b = galaxyBounds[hubOrder[ib]].center;
    const mid = [
      (a[0] + b[0]) * 0.5,
      (a[1] + b[1]) * 0.5 + skyRadius * 0.14 * (k % 2 === 0 ? 1 : -0.7),
      (a[2] + b[2]) * 0.5 + skyRadius * 0.08 * (k % 2 === 0 ? -1 : 1),
    ];
    const pts = [];
    const steps = 28;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const omt = 1 - t;
      pts.push([
        omt * omt * a[0] + 2 * omt * t * mid[0] + t * t * b[0],
        omt * omt * a[1] + 2 * omt * t * mid[1] + t * t * b[1],
        omt * omt * a[2] + 2 * omt * t * mid[2] + t * t * b[2],
      ]);
    }
    transitArcs.push({
      fromGalaxy: hubOrder[ia],
      toGalaxy: hubOrder[ib],
      points: pts,
    });
  }

  return {
    totals: data.totals || { mappedProjects: projects.length },
    galaxies,
    galaxyMap,
    galaxyIndexMap,
    projects,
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
  const cy = isNarrow ? top + bandH * 0.44 : (top + bottom) * 0.5;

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
  const fov = isCompact ? 46 : 42;
  const safeBox = viewport.heroBox || null;

  const phase = targetState.phase || 'hero';
  const progress = clamp(isFiniteCoord(targetState.progress) ? targetState.progress : 0, 0, 1);
  const scrollProgress = isFiniteCoord(targetState.scrollProgress) ? clamp(targetState.scrollProgress, 0, 1) : null;
  const focusGalaxy = targetState.focusGalaxy || null;
  const focusSlug = targetState.focusSlug || null;
  const flightSlug = targetState.flightSlug || null;
  const pointerX = clamp(targetState.pointerX || 0, -1, 1);
  const pointerY = clamp(targetState.pointerY || 0, -1, 1);
  const userOrbitYaw = isFiniteCoord(targetState.userOrbitYaw) ? targetState.userOrbitYaw : 0;
  const userOrbitPitch = clamp(isFiniteCoord(targetState.userOrbitPitch) ? targetState.userOrbitPitch : 0, -0.65, 0.65);
  const userZoom = clamp(isFiniteCoord(targetState.userZoom) ? targetState.userZoom : 1.0, 0.38, 2.15);
  const elapsed = isFiniteCoord(targetState.elapsed) ? targetState.elapsed : 0;
  const breatheAz = elapsed > 0 ? Math.sin(elapsed * 0.12) * 0.05 + elapsed * 0.015 : 0;
  const breatheEl = elapsed > 0 ? Math.cos(elapsed * 0.09) * 0.025 : 0;

  const worldCenter = rig.worldBounds.center;
  const peakDist = safeBox
    ? fitBoxInSafeRect(rig.worldBounds, fov, aspect, width, height, safeBox, isCompact ? 0.90 : 0.88) * 0.96
    : fitBoxDistance(rig.worldBounds, fov, aspect, isCompact ? 0.88 : 0.84) * 0.98;

  let lookTarget = [...worldCenter];
  let dist = peakDist;
  let az = 0;
  let el = 0.28;
  let shiftRightRatio = 0;
  let shiftDownRatio = 0;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  let inkOpacity = 0.94;
  let graticuleOpacity = 0.24;
  let transitOpacity = 0.26;
  let unchartedOpacity = 0.0;
  let activeGalaxy = focusGalaxy;
  let activeFlightSlug = null;

  if (flightSlug && model.projectBySlug.has(flightSlug)) {
    // Fly-Inside Project Universe mode: screen-filling solar view around the textured planet,
    // banded rings, revolving directory moons, and Graphify source file stars.
    const proj = model.projectBySlug.get(flightSlug);
    activeFlightSlug = proj.slug;
    activeGalaxy = proj.galaxy;
    lookTarget = [...proj.centroid];

    const safeHeightFill = safeBox
      ? clamp((safeBox.height / height) * (isCompact ? 0.90 : 0.88), 0.36, 0.82)
      : (isCompact ? 0.78 : 0.74);
    const solarR = Math.max((proj.solarRadius || proj.radius) * 0.72, 6.2);
    const idealDist = fitRadiusDistance(solarR, fov, aspect, safeHeightFill);
    dist = clamp(idealDist * 0.68, 10.5, safeBox ? 22.0 : 20.0);
    az = -0.34 + pointerX * 0.055 + userOrbitYaw + breatheAz;
    el = 0.30 + pointerY * 0.038 + userOrbitPitch + breatheEl;

    if (safeBox && (safeBox.isUniverse || phase === 'hero')) {
      viewOffsetX = width * 0.5 - safeBox.cx;
      viewOffsetY = height * 0.5 - safeBox.cy;
    } else if (phase === 'hero') {
      viewOffsetX = isCompact ? 0 : -width * 0.18;
      viewOffsetY = isCompact ? -height * 0.10 : 0;
    }

    inkOpacity = 1.0;
    graticuleOpacity = 0.20;
    transitOpacity = 0.22;
    unchartedOpacity = phase === 'peak' ? 0.48 : 0.22;
  } else if (phase === 'hero') {
    const focusedProj = focusSlug && model.projectBySlug.has(focusSlug)
      ? model.projectBySlug.get(focusSlug)
      : null;
    const heroGalaxyId = focusedProj ? focusedProj.galaxy : (focusGalaxy || 'axovion');
    activeGalaxy = heroGalaxyId;

    const heroBounds = heroGalaxyId === 'axovion' && rig.flagshipBounds
      ? rig.flagshipBounds
      : (rig.galaxyBounds[heroGalaxyId] || rig.flagshipBounds || rig.worldBounds);
    lookTarget = [...heroBounds.center];

    if (safeBox) {
      viewOffsetX = width * 0.5 - safeBox.cx;
      viewOffsetY = height * 0.5 - safeBox.cy;
      dist = fitBoxInSafeRect(heroBounds, fov, aspect, width, height, safeBox, isCompact ? 0.84 : 0.86) * (1.0 + progress * 0.12);
      shiftRightRatio = 0;
      shiftDownRatio = 0;
    } else {
      const baseDist = fitBoxDistance(heroBounds, fov, aspect, isCompact ? 0.78 : 0.66);
      dist = baseDist * (1.0 + progress * 0.14);
      viewOffsetX = isCompact ? 0 : -width * 0.20;
      viewOffsetY = isCompact ? -height * 0.12 : 0;
    }

    az = GALAXY_VIEW_ANGLES.hero.az * 0.85 - 0.14 + progress * 0.22 + userOrbitYaw + breatheAz;
    el = 0.28 - progress * 0.05 + userOrbitPitch + breatheEl;
    az += pointerX * 0.065;
    el += pointerY * 0.042;
    inkOpacity = 0.96;
    graticuleOpacity = 0.24;
    transitOpacity = 0.22;
    unchartedOpacity = 0.24;
  } else if (
    phase === 'axovion' ||
    phase === 'institutions' ||
    phase === 'systems' ||
    phase === 'record'
  ) {
    const gId = focusGalaxy || phase;
    activeGalaxy = gId;
    const gBounds = rig.galaxyBounds[gId] || rig.worldBounds;
    lookTarget = [...gBounds.center];
    const targetFill = gId === 'record' ? (isCompact ? 0.84 : 0.84) : (isCompact ? 0.88 : 0.88);
    const baseDist = safeBox && safeBox.isUniverse
      ? fitBoxInSafeRect(gBounds, fov, aspect, width, height, safeBox, targetFill)
      : fitBoxDistance(gBounds, fov, aspect, isCompact ? 0.82 : 0.76);
    dist = baseDist * (1.0 - Math.sin(progress * Math.PI) * 0.07);
    const baseAngles = GALAXY_VIEW_ANGLES[gId] || { az: 0, el: 0.24 };
    az = baseAngles.az * 0.75 + (progress - 0.5) * 0.28 + pointerX * 0.045 + userOrbitYaw + breatheAz;
    el = 0.28 + baseAngles.el * 0.35 + Math.sin(progress * Math.PI) * 0.05 + pointerY * 0.030 + userOrbitPitch + breatheEl;
    if (safeBox && safeBox.isUniverse) {
      shiftRightRatio = 0;
      shiftDownRatio = 0;
      viewOffsetX = width * 0.5 - safeBox.cx;
      viewOffsetY = height * 0.5 - safeBox.cy;
    } else {
      shiftRightRatio = isCompact ? 0.0 : (gId === 'systems' ? -0.08 : 0.10);
    }
    inkOpacity = 0.96;
    graticuleOpacity = 0.24;
    transitOpacity = 0.28;
    unchartedOpacity = 0.22;
  } else if (phase === 'breath') {
    lookTarget = [...worldCenter];
    dist = peakDist * lerp(0.84, 0.96, progress);
    az = GALAXY_VIEW_ANGLES.breath.az + (progress - 0.5) * 0.10 + userOrbitYaw + breatheAz;
    el = 0.28 + progress * 0.05 + userOrbitPitch + breatheEl;
    if (safeBox && safeBox.isUniverse) {
      viewOffsetX = width * 0.5 - safeBox.cx;
      viewOffsetY = height * 0.5 - safeBox.cy;
    }
    inkOpacity = 0.56;
    graticuleOpacity = 0.16;
    transitOpacity = 0.16;
    unchartedOpacity = 0.24 + progress * 0.24;
    activeGalaxy = null;
  } else if (phase === 'peak') {
    const pull = smoothstep(0.0, 0.54, progress);
    lookTarget = [...worldCenter];
    if (focusGalaxy && rig.galaxyBounds[focusGalaxy]) {
      const gc = rig.galaxyBounds[focusGalaxy].center;
      lookTarget[0] = lerp(lookTarget[0], gc[0], 0.32);
      lookTarget[1] = lerp(lookTarget[1], gc[1], 0.32);
      lookTarget[2] = lerp(lookTarget[2], gc[2], 0.32);
    }
    dist = peakDist * lerp(0.66, focusGalaxy ? 0.88 : 0.98, pull);
    az = -0.22 + progress * 0.36 + pointerX * 0.05 + userOrbitYaw + breatheAz;
    el = 0.26 + pull * 0.10 + pointerY * 0.035 + userOrbitPitch + breatheEl;
    if (safeBox && safeBox.isUniverse) {
      shiftRightRatio = 0;
      shiftDownRatio = 0;
      viewOffsetX = width * 0.5 - safeBox.cx;
      viewOffsetY = height * 0.5 - safeBox.cy;
    } else {
      shiftRightRatio = 0;
      shiftDownRatio = isCompact ? 0.02 : 0.01;
    }
    inkOpacity = lerp(0.88, 0.98, pull);
    graticuleOpacity = lerp(0.20, 0.28, pull);
    transitOpacity = lerp(0.24, 0.44, pull);
    unchartedOpacity = smoothstep(0.04, 0.52, progress) * 0.78;
    activeGalaxy = focusGalaxy || null;
  } else {
    lookTarget = [...worldCenter];
    dist = peakDist * 1.04;
    az = 0.14 + progress * 0.12 + userOrbitYaw + breatheAz;
    el = 0.28 + userOrbitPitch + breatheEl;
    inkOpacity = 0.42;
    graticuleOpacity = 0.16;
    transitOpacity = 0.16;
    unchartedOpacity = 0.30;
  }

  // Optional constellation focus steering (when not in dedicated flight mode and same galaxy when galaxy-locked)
  if (!activeFlightSlug && focusSlug && model.projectBySlug.has(focusSlug)) {
    const proj = model.projectBySlug.get(focusSlug);
    const sameGalaxy = !activeGalaxy || proj.galaxy === activeGalaxy;
    if (phase === 'hero' || phase === 'peak' || sameGalaxy) {
      const blend = phase === 'peak' ? 0.14 : (phase === 'hero' ? (isCompact ? 0.55 : 0.36) : 0.32);
      lookTarget[0] = lerp(lookTarget[0], proj.centroid[0], blend);
      lookTarget[1] = lerp(lookTarget[1], proj.centroid[1], blend);
      lookTarget[2] = lerp(lookTarget[2], proj.centroid[2], blend);
      if (phase !== 'peak' && !(safeBox && (safeBox.isUniverse || phase === 'hero'))) {
        const projDist = fitRadiusDistance(Math.max(proj.radius * 1.35, 11), fov, aspect, 0.70);
        dist = lerp(dist, projDist, 0.32);
      }
    }
  }

  dist = clamp(dist * userZoom, 9.5, peakDist * 2.25);
  el = clamp(el, -1.05, 1.05);

  // Spherical offset from lookTarget
  const cosEl = Math.cos(el);
  const dirX = Math.sin(az) * cosEl;
  const dirY = Math.sin(el);
  const dirZ = Math.cos(az) * cosEl;

  // Apply screen-space framing offset when viewOffset is not active
  const forward = vec3Norm([-dirX, -dirY, -dirZ]);
  const worldUp = [0, 1, 0];
  const right = vec3Norm(vec3Cross(forward, worldUp));
  const up = vec3Cross(right, forward);

  const halfFovTan = Math.tan(((fov * 0.5) * Math.PI) / 180);
  const viewHalfH = dist * halfFovTan;
  const viewHalfW = viewHalfH * aspect;

  const offsetX = -shiftRightRatio * viewHalfW;
  const offsetY = shiftDownRatio * viewHalfH;

  const finalTarget = [
    lookTarget[0] + right[0] * offsetX + up[0] * offsetY,
    lookTarget[1] + right[1] * offsetX + up[1] * offsetY,
    lookTarget[2] + right[2] * offsetX + up[2] * offsetY,
  ];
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
    flightSlug: activeFlightSlug,
    phase,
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
export function stepAtlasOrbits(model, elapsedSec, pose = null) {
  if (!model) return null;
  for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
    const proj = model.projects[pIdx];
    const anchor = proj.anchor;
    const bloom = computeProjectBloom(proj, pose);
    proj._bloom = bloom;
    const ax = anchor[0];
    const ay = anchor[1] + bloom.driftY;
    const az = anchor[2];
    if (!proj.liveAnchor) proj.liveAnchor = [ax, ay, az];
    else {
      proj.liveAnchor[0] = ax;
      proj.liveAnchor[1] = ay;
      proj.liveAnchor[2] = az;
    }

    for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
      const st = proj.stars[sIdx];
      if (st.kind === 'repo' || sIdx === proj.hubIdx) {
        st.wx = ax;
        st.wy = ay;
        st.wz = az;
      } else if (st.kind === 'dir') {
        const ang = elapsedSec * (st.orbitSpeed || 0.048) * 0.65;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const tilt = st.orbitTilt || 0.28;
        const rx = st.relX;
        const ry = st.relY;
        const rz = st.relZ;
        const x1 = rx * ca - rz * sa;
        const z1 = rx * sa + rz * ca;
        const y1 = ry * Math.cos(tilt * 0.08) + z1 * Math.sin(tilt * 0.08);
        st.wx = ax + x1 * bloom.dirs;
        st.wy = ay + y1 * bloom.dirs;
        st.wz = az + z1 * bloom.dirs;
      } else if (st.kind === 'file') {
        const pStar = Number.isInteger(st.parentIdx) && proj.stars[st.parentIdx]
          ? proj.stars[st.parentIdx]
          : proj.stars[0];
        const ang = elapsedSec * (st.orbitSpeed || 0.09) * 0.55;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const fx = st.relX * ca - st.relZ * sa;
        const fy = st.relY;
        const fz = st.relX * sa + st.relZ * ca;
        st.wx = pStar.wx + fx * bloom.files;
        st.wy = pStar.wy + fy * bloom.files;
        st.wz = pStar.wz + fz * bloom.files;
      }
      if (st.pickEntry) {
        st.pickEntry.wx = st.wx;
        st.pickEntry.wy = st.wy;
        st.pickEntry.wz = st.wz;
      }
    }
  }
  const wave = getActiveWavefrontProject(model, pose);
  model._wavefrontProj = wave;
  return wave;
}

export function computePlanetRadius(proj) {
  const starLen = proj?.stars?.length || 4;
  return clamp(1.35 + Math.sqrt(Math.max(starLen, 4)) * 0.14, 1.45, 3.1) + (proj?.isFlagship ? 0.25 : 0);
}

export function getProjectOrbitalRings(proj, baseRadius = null) {
  const cx = proj.centroid ? proj.centroid[0] : 0;
  const cy = proj.centroid ? proj.centroid[1] : 0;
  const cz = proj.centroid ? proj.centroid[2] : 0;
  const planetR = computePlanetRadius(proj);
  const r = baseRadius || Math.max(planetR * 1.85, 2.8);
  const seed = ((proj.index || 0) * 1.17) + 0.45;

  if (proj.galaxy === 'axovion') {
    return [
      { cx, cy, cz, radius: r * 1.08, tiltX: 0.96 + Math.sin(seed) * 0.16, tiltZ: 0.36, tint: 'warm' },
      { cx, cy, cz, radius: r * 0.84, tiltX: -0.44, tiltZ: 0.62, tint: 'slate' },
    ];
  }
  if (proj.galaxy === 'institutions') {
    return [
      { cx, cy, cz, radius: r * 1.14, tiltX: 1.04, tiltZ: 0.34, tint: 'slate' },
      { cx, cy, cz, radius: r * 0.86, tiltX: 0.42, tiltZ: -0.74, tint: 'warm' },
    ];
  }
  return [
    { cx, cy, cz, radius: r * 1.12, tiltX: 1.15, tiltZ: 0.22, tint: 'slate' },
    { cx, cy, cz, radius: r * 0.88, tiltX: 0.35, tiltZ: 0.92, tint: 'warm' },
  ];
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

/* -------------------------------------------------------------------------- */
/*  Fallback 1: Full Atlas Hero & Whole Sky (Canvas2D + SVG fallback)         */
/* -------------------------------------------------------------------------- */

export function createFallbackAtlasSky({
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
} = {}) {
  if (!container) {
    throw new Error('createFallbackAtlasSky requires a DOM container element.');
  }

  const reduced = prefersReducedMotion();
  const finePtr = hasFinePointer();
  let activeViewportEl = viewportEl;
  let isDormant = Boolean(initialDormant);
  let wakeSameTick = false;
  if (isDormant) {
    container.classList.add('is-dormant');
  }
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
  canvas.style.touchAction = 'pan-y';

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

  const labelOverlay = createCartographicLabelOverlay(container);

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
  let focusedPick = null;
  let selectedProject = null;
  let flightEntryPhase = null;
  let flightEntryGalaxy = null;
  let projectedPickCache = [];

  let isDragging = false;
  let downPtrX = 0;
  let downPtrY = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let draggedDist = 0;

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
    pos: [0, 14, 64],
    target: [0, 0, 0],
    fov: 42,
    offsetX: 0,
    offsetY: 0,
    inkOpacity: 0.94,
    graticuleOpacity: 0.24,
    transitOpacity: 0.26,
    unchartedOpacity: 0.2,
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

  function renderFrame(snap = false) {
    if (destroyed || !model) return;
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
    const pose = computeCameraPose(model, { ...targetState, elapsed: reduced ? 0 : targetState.elapsed, isPointerHover: Boolean(hoveredPick) }, { width, height, heroBox });
    const waveProj = stepAtlasOrbits(model, reduced ? 0 : targetState.elapsed, pose);
    if (waveProj && waveProj.slug !== lastWaveSlug && !hoveredPick && !pose.flightSlug) {
      lastWaveSlug = waveProj.slug;
      const hubStar = waveProj.stars[waveProj.hubIdx] || waveProj.stars[0] || null;
      if (typeof onScrollFocusChange === 'function') {
        onScrollFocusChange(waveProj, hubStar);
      }
    }
    const immediate = snap || reduced || !currentCam.initialized;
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

    const basis = buildCameraBasis(
      currentCam.pos,
      currentCam.target,
      currentCam.fov,
      width,
      height,
      currentCam.offsetX,
      currentCam.offsetY,
    );
    const activePick = getActivePick();

    if (!ctx && svgHost) {
      svgHost.innerHTML = renderAtlasStaticSVG(model, {
        width,
        height,
        phase: pose.phase,
        focusGalaxy: pose.activeGalaxy,
        focusSlug: pose.focusSlug,
        pose: { ...pose, pos: currentCam.pos, target: currentCam.target, fov: currentCam.fov },
      });
      labelOverlay.update({ model, pose, basis, activePick, selectedProject, width, height });
      const sig = computeVerifySignature(pose.phase, currentCam.pos, model.projects, basis, (p) =>
        computeConstellationAlpha(p, pose, activePick?.project, selectedProject),
      model.recordStars);
      if (sig !== lastVerifySig) {
        lastVerifySig = sig;
        container.setAttribute('data-sc-verify-state', sig);
      }
      revealMountedAtlas(container);
      return true;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 1. Subtle deep celestial guide rings & transit arcs (softened so galaxies shine cleanly)
    drawGraticule2D(ctx, model, basis, currentCam.graticuleOpacity * 0.32);
    drawTransitArcs2D(ctx, model, basis, currentCam.transitOpacity * 0.65, pose.activeGalaxy);

    // 2. Uncharted outer sky halo (100+ delicate open-ring survey marks during Peak)
    if (currentCam.unchartedOpacity > 0.01) {
      const uAlpha = currentCam.unchartedOpacity;
      ctx.save();
      for (let i = 0; i < model.unchartedStars.length; i += 1) {
        const u = model.unchartedStars[i];
        const pr = projectPoint(u.wx, u.wy, u.wz, basis);
        if (!pr || pr.sx < -12 || pr.sx > width + 12 || pr.sy < -12 || pr.sy > height + 12) continue;
        const r = clamp((u.size * 22) / Math.max(pr.depth, 18), 1.0, 3.2);
        if (u.isRing) {
          ctx.strokeStyle = rgba(PALETTE.inkRgb, uAlpha * 0.56);
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(pr.sx, pr.sy, r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = rgba(PALETTE.inkRgb, uAlpha * 0.50);
          ctx.beginPath();
          ctx.arc(pr.sx, pr.sy, Math.max(0.9, r * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Project universes: tilted 3D orbital rings, faceted cores, dependency beams, & 3D spheres
    projectedPickCache = [];
    const activeProject = activePick?.kind === 'project' ? activePick.project : null;

    const projectScreenPts = new Array(model.projects.length);
    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      const proj = model.projects[pIdx];
      const alpha = computeConstellationAlpha(proj, { ...pose, inkOpacity: currentCam.inkOpacity }, activeProject, selectedProject);
      const pts = new Array(proj.stars.length);
      for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
        const st = proj.stars[sIdx];
        pts[sIdx] = projectPoint(st.wx, st.wy, st.wz, basis);
      }
      projectScreenPts[pIdx] = { pts, alpha };

      if (alpha < 0.04) continue;
      const isActiveConstellation =
        (activeProject && activeProject.slug === proj.slug) ||
        (selectedProject && selectedProject.slug === proj.slug) ||
        (pose.focusSlug && pose.focusSlug === proj.slug) ||
        (pose.flightSlug && pose.flightSlug === proj.slug);

      // Projected tilted 3D planetary orbital rings around each project core
      const rings = getProjectOrbitalRings(proj);
      for (let r = 0; r < rings.length; r += 1) {
        const ring = rings[r];
        const rPts = buildTiltedRingPoints(ring.cx, ring.cy, ring.cz, ring.radius, ring.tiltX, ring.tiltZ, 40);
        ctx.strokeStyle = isActiveConstellation
          ? rgba(ring.tint === 'warm' ? PALETTE.warmMetalRgb : PALETTE.accentRgb, clamp(alpha * 0.44, 0.08, 0.55))
          : rgba(ring.tint === 'warm' ? PALETTE.warmMetalRgb : PALETTE.sepiaRgb, clamp(alpha * 0.28, 0.04, 0.36));
        ctx.lineWidth = isActiveConstellation ? 1.15 : 0.85;
        drawProjectedPolyline2D(ctx, rPts, basis);
      }

      // Shaded 3D gradient planet sphere + atmospheric glow at live blooming anchor
      const pBloom = proj._bloom || { planet: 1, dirs: 1, files: 1, total: 1 };
      const la = proj.liveAnchor || proj.anchor;
      const corePr = projectPoint(la[0], la[1], la[2], basis);
      if (corePr && pBloom.planet > 0.04 && corePr.sx >= -48 && corePr.sx <= width + 48 && corePr.sy >= -48 && corePr.sy <= height + 48) {
        const refD = Math.max(model.rig.skyRadius * 1.45, 52);
        const coreScale = clamp(refD / Math.max(corePr.depth, 14), 0.45, 2.5);
        const planetR = (proj.planetRadius || computePlanetRadius(proj)) * 2.35 * coreScale * pBloom.planet;
        drawProjectCore2D(ctx, proj, corePr, clamp(planetR, 3.2, 30), isActiveConstellation, alpha);
      }

      // Silky curved orbital light arcs (zero spiky wireframe sticks)
      const baseBranchA = isActiveConstellation ? 0.16 : 0.065 * alpha;
      const baseLinkA = isActiveConstellation ? 0.34 : 0.14 * alpha;

      ctx.lineWidth = isActiveConstellation ? 0.9 : 0.65;
      ctx.strokeStyle = rgba(PALETTE.slateMetalRgb, clamp(baseBranchA * pBloom.dirs, 0.02, 0.24));
      ctx.beginPath();
      for (let eIdx = 0; eIdx < proj.edges.length; eIdx += 1) {
        const [i, j, , edgeKind = 1] = proj.edges[eIdx];
        if (edgeKind !== 0) continue;
        const a = pts[i];
        const b = pts[j];
        if (!a || !b) continue;
        const dx = b.sx - a.sx;
        const dy = b.sy - a.sy;
        const bow = (eIdx % 2 === 0 ? 1 : -1) * Math.min(Math.hypot(dx, dy) * 0.16, 18);
        const cpx = (a.sx + b.sx) * 0.5 - dy * (bow / (Math.hypot(dx, dy) || 1));
        const cpy = (a.sy + b.sy) * 0.5 + dx * (bow / (Math.hypot(dx, dy) || 1));
        ctx.moveTo(a.sx, a.sy);
        ctx.quadraticCurveTo(cpx, cpy, b.sx, b.sy);
      }
      ctx.stroke();

      ctx.lineWidth = isActiveConstellation ? 1.15 : 0.78;
      ctx.strokeStyle = rgba(isActiveConstellation ? PALETTE.warmMetalRgb : PALETTE.inkSoftRgb, clamp(baseLinkA * pBloom.files, 0.03, 0.42));
      ctx.beginPath();
      for (let eIdx = 0; eIdx < proj.edges.length; eIdx += 1) {
        const [i, j, , edgeKind = 1] = proj.edges[eIdx];
        if (edgeKind === 0) continue;
        const a = pts[i];
        const b = pts[j];
        if (!a || !b) continue;
        const dx = b.sx - a.sx;
        const dy = b.sy - a.sy;
        const bow = (eIdx % 2 === 0 ? 1 : -1) * Math.min(Math.hypot(dx, dy) * 0.18, 22);
        const cpx = (a.sx + b.sx) * 0.5 - dy * (bow / (Math.hypot(dx, dy) || 1));
        const cpy = (a.sy + b.sy) * 0.5 + dx * (bow / (Math.hypot(dx, dy) || 1));
        ctx.moveTo(a.sx, a.sy);
        ctx.quadraticCurveTo(cpx, cpy, b.sx, b.sy);
      }
      ctx.stroke();
    }

    // 4. Galaxy IV Record orrery rings & spine
    const recordAlpha = computeRecordAlpha(
      { ...pose, inkOpacity: currentCam.inkOpacity },
      activePick?.kind === 'record',
    );
    const recordCenter = model.rig.galaxyBounds.record?.center;
    if (recordAlpha > 0.04 && recordCenter) {
      const recRings = [
        buildTiltedRingPoints(recordCenter[0], recordCenter[1], recordCenter[2], 7.2, 1.05, 0.25, 48),
        buildTiltedRingPoints(recordCenter[0], recordCenter[1], recordCenter[2], 4.8, 0.45, -0.65, 40),
      ];
      ctx.save();
      ctx.strokeStyle = rgba(PALETTE.warmMetalRgb, clamp(recordAlpha * 0.34, 0.06, 0.42));
      ctx.lineWidth = 0.95;
      recRings.forEach((pts3D) => drawProjectedPolyline2D(ctx, pts3D, basis));
      ctx.restore();
    }
    const recordPts = model.recordStars.map((rs) => projectPoint(rs.wx, rs.wy, rs.wz, basis));
    if (recordAlpha > 0.04 && model.recordEdges.length) {
      ctx.save();
      ctx.strokeStyle = rgba(PALETTE.warmMetalRgb, clamp(recordAlpha * 0.36, 0.06, 0.62));
      ctx.lineWidth = 0.95;
      for (let k = 0; k < model.recordEdges.length; k += 1) {
        const [i, j] = model.recordEdges[k];
        const a = recordPts[i];
        const b = recordPts[j];
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Direct dependency rays in luminous Survey Vermilion for active/hovered star
    const neighborSet = new Set();
    if (activePick && activePick.kind === 'project') {
      const proj = activePick.project;
      const pts = projectScreenPts[proj.index]?.pts;
      const adj = proj.adjacency[activePick.starIdx] || [];
      const srcPt = pts ? pts[activePick.starIdx] : null;
      if (srcPt && adj.length) {
        ctx.save();
        ctx.strokeStyle = rgba(PALETTE.accentRgb, 0.92);
        ctx.lineWidth = 1.55;
        for (let k = 0; k < adj.length; k += 1) {
          const nbIdx = adj[k].neighbor;
          neighborSet.add(`${proj.index}:${nbIdx}`);
          const dstPt = pts[nbIdx];
          if (!dstPt) continue;
          ctx.beginPath();
          ctx.moveTo(srcPt.sx, srcPt.sy);
          ctx.lineTo(dstPt.sx, dstPt.sy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 6. Draw module stars as shaded 3D radial-gradient spheres + flagship reticles
    let pickCursor = 0;
    for (let pIdx = 0; pIdx < model.projects.length; pIdx += 1) {
      const proj = model.projects[pIdx];
      const { pts, alpha } = projectScreenPts[pIdx];
      const isSelectedProj = selectedProject && selectedProject.slug === proj.slug;

      for (let sIdx = 0; sIdx < proj.stars.length; sIdx += 1) {
        const st = proj.stars[sIdx];
        const pr = pts[sIdx];
        const pickRecord = model.pickableStars[pickCursor++];
        if (alpha < 0.04 || !pr || pr.sx < -24 || pr.sx > width + 24 || pr.sy < -24 || pr.sy > height + 24) continue;

        if (alpha >= 0.14) {
          projectedPickCache.push({
            pick: pickRecord,
            sx: pr.sx,
            sy: pr.sy,
            depth: pr.depth,
          });
        }

        const isActiveStar =
          activePick &&
          activePick.kind === 'project' &&
          activePick.projectIdx === pIdx &&
          activePick.starIdx === sIdx;
        const isNeighbor = neighborSet.has(`${pIdx}:${sIdx}`);
        const isHub = sIdx === proj.hubIdx;

        const refDist = Math.max(model.rig.skyRadius * 1.45, 52);
        const depthScale = clamp(refDist / Math.max(pr.depth, 12), 0.52, 2.2);
        const isDir = st.kind === 'dir';
        const isRepo = st.kind === 'repo' || isHub;
        const radius = isRepo
          ? clamp((proj.planetRadius || 1.8) * 2.1 * depthScale, 4.0, 22)
          : isDir
            ? clamp((2.3 + st.weight * 2.5) * depthScale, 2.2, 7.2)
            : clamp((1.15 + st.weight * 1.55) * depthScale, 1.1, 4.2);

        if (isActiveStar) {
          if (!isRepo) drawShadedSphere2D(ctx, pr.sx, pr.sy, Math.max(radius * 1.25, 4.2), 'accent', 1.0);
          drawSurveyReticle2D(ctx, pr.sx, pr.sy, Math.max(isRepo ? radius * 1.35 : radius * 2.4, 11), PALETTE.accentRgb, 0.94);
        } else if (isNeighbor) {
          if (!isRepo) drawShadedSphere2D(ctx, pr.sx, pr.sy, Math.max(radius * 1.08, 2.8), 'accent', 0.90);
        } else if (st.isPlaceholder) {
          ctx.strokeStyle = rgba(PALETTE.inkSoftRgb, alpha * 0.78);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(pr.sx, pr.sy, Math.max(radius * 1.15, 3.2), 0, Math.PI * 2);
          ctx.stroke();
        } else if (!isRepo) {
          const kind = isDir ? 'warm' : alpha > 0.5 ? 'ivory' : 'steel';
          drawShadedSphere2D(ctx, pr.sx, pr.sy, radius, kind, clamp(alpha * (isDir ? 0.92 : 0.72 + st.weight * 0.24), 0.10, 0.98));

          if (isDir && (proj.isFlagship || isSelectedProj) && pose.flightSlug === proj.slug) {
            drawSurveyReticle2D(ctx, pr.sx, pr.sy, radius + 2.4, PALETTE.warmMetalRgb, clamp(alpha * 0.42, 0.08, 0.45));
          }
        } else if (proj.isFlagship || isSelectedProj) {
          const ringColor = isSelectedProj ? PALETTE.accentRgb : PALETTE.warmMetalRgb;
          const ringAlpha = isSelectedProj ? 0.84 : clamp(alpha * 0.44, 0.10, 0.50);
          drawSurveyReticle2D(ctx, pr.sx, pr.sy, radius + 3.8, ringColor, ringAlpha);
        }
      }
    }

    // 7. Draw Galaxy IV Record Stars (faceted warm-brass diamond crystals)
    for (let rIdx = 0; rIdx < model.recordStars.length; rIdx += 1) {
      const rs = model.recordStars[rIdx];
      const pr = recordPts[rIdx];
      const pickRecord = model.pickableStars[pickCursor++];
      if (recordAlpha < 0.04 || !pr || pr.sx < -24 || pr.sx > width + 24 || pr.sy < -24 || pr.sy > height + 24) continue;

      if (recordAlpha >= 0.14) {
        projectedPickCache.push({
          pick: pickRecord,
          sx: pr.sx,
          sy: pr.sy,
          depth: pr.depth,
        });
      }

      const isActiveRec = activePick && activePick.kind === 'record' && activePick.starIdx === rIdx;
      const refDist = Math.max(model.rig.skyRadius * 1.65, 52);
      const depthScale = clamp(refDist / Math.max(pr.depth, 14), 0.64, 1.85);
      const rad = clamp((2.8 + rs.weight * 3.1) * depthScale, 2.5, 7.6);

      ctx.save();
      ctx.translate(pr.sx, pr.sy);
      const g = ctx.createRadialGradient(-rad * 0.25, -rad * 0.25, 0.5, 0, 0, rad);
      g.addColorStop(0, '#FFF1D2');
      g.addColorStop(0.65, isActiveRec ? PALETTE.accent : PALETTE.warmMetal);
      g.addColorStop(1, '#5E421B');
      ctx.globalAlpha = clamp(recordAlpha, 0.12, 0.96);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -rad);
      ctx.lineTo(rad, 0);
      ctx.lineTo(0, rad);
      ctx.lineTo(-rad, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isActiveRec ? PALETTE.accent : rgba(PALETTE.warmMetalRgb, clamp(recordAlpha * 0.52, 0.10, 0.62));
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(0, 0, rad + 3.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Update cartographic label & vermilion leader overlay
    labelOverlay.update({ model, pose, basis, activePick, selectedProject, width, height });

    // Update verify-state ONLY when rounded rendered state changes
    const baseSig = computeVerifySignature(pose.phase, currentCam.pos, model.projects, basis, (p) =>
      computeConstellationAlpha(p, { ...pose, inkOpacity: currentCam.inkOpacity }, activeProject, selectedProject),
    model.recordStars);
    const sig = pose.flightSlug ? `${baseSig}:fly=${pose.flightSlug}` : baseSig;
    if (sig !== lastVerifySig) {
      lastVerifySig = sig;
      container.setAttribute('data-sc-verify-state', sig);
    }

    revealMountedAtlas(container);

    // Check convergence so idle frames stop spinning unnecessary GPU/CPU work
    const posDelta =
      Math.abs(currentCam.pos[0] - pose.pos[0]) +
      Math.abs(currentCam.pos[1] - pose.pos[1]) +
      Math.abs(currentCam.pos[2] - pose.pos[2]);
    const tgtDelta =
      Math.abs(currentCam.target[0] - pose.target[0]) +
      Math.abs(currentCam.target[1] - pose.target[1]) +
      Math.abs(currentCam.target[2] - pose.target[2]);
    const offDelta =
      Math.abs(currentCam.offsetX - (pose.viewOffsetX || 0)) +
      Math.abs(currentCam.offsetY - (pose.viewOffsetY || 0));
    const scalarDelta =
      Math.abs(currentCam.inkOpacity - pose.inkOpacity) +
      Math.abs(currentCam.unchartedOpacity - pose.unchartedOpacity);
    return posDelta < 0.015 && tgtDelta < 0.015 && offDelta < 0.25 && scalarDelta < 0.004;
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
      renderFrame(false);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  }

  function pickAtLocal(localX, localY, maxRadius = 24) {
    let best = null;
    let bestDistSq = Infinity;
    const fSlug = targetState.flightSlug;
    if (fSlug) {
      for (let i = 0; i < projectedPickCache.length; i += 1) {
        const item = projectedPickCache[i];
        if (item.pick.kind !== 'project' || item.pick.project?.slug !== fSlug) continue;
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
    }
    for (let i = 0; i < projectedPickCache.length; i += 1) {
      const item = projectedPickCache[i];
      const dx = item.sx - localX;
      const dy = item.sy - localY;
      const d2 = dx * dx + dy * dy;
      const hitR = item.pick.star?.kind === 'repo' ? Math.max(maxRadius, 30) : maxRadius;
      if (d2 < hitR * hitR && (!best || d2 < bestDistSq)) {
        bestDistSq = d2;
        best = item;
      }
    }
    return best;
  }

  function emitHover(hit, clientX, clientY) {
    const prevId = hoveredPick ? hoveredPick.pickId : -1;
    const nextId = hit ? hit.pick.pickId : -1;
    if (prevId === nextId && !hit) return;
    hoveredPick = hit ? hit.pick : null;
    if (canvas) {
      canvas.style.cursor = hoveredPick ? 'pointer' : '';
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
      requestRender(reduced);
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
    if (destroyed || isDormant || !model || isDragging) return;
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
        canvas.style.cursor = 'grabbing';
      }
      targetState.userOrbitYaw -= dx * 0.0055;
      targetState.userOrbitPitch = clamp(targetState.userOrbitPitch + dy * 0.0045, -0.65, 0.65);
      emitOrbitState();
      if (isVisible && !document.hidden) requestRender(reduced);
      return;
    }
    if (reduced || !finePtr) return;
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
    canvas.style.cursor = hoveredPick ? 'pointer' : '';
  }

  function onPointerLeave() {
    if (hoveredPick && !isDragging) {
      emitHover(null, 0, 0);
    }
  }

  function onClick(e) {
    if (destroyed || isDormant || !model || draggedDist > 6) return;
    const rect = container.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const hit = pickAtLocal(lx, ly, 32);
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
      requestRender(reduced);
      if (typeof onSelectProject === 'function') {
        onSelectProject(proj, hit.pick.star);
      }
    } else if (hit.pick.kind === 'record' && typeof onSelectRecord === 'function') {
      onSelectRecord(hit.pick.star);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
  canvas.addEventListener('click', onClick);
  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
    window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });
  }

  // Visibility, Scroll (hero viewport tracking), & Resize observers
  const onVisibilityChange = () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && isVisible && !isDormant) {
      requestRender(reduced);
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  const onHeroScroll = () => {
    if (destroyed || isDormant || !activeViewportEl || targetState.phase !== 'hero') return;
    requestRender(reduced);
  };
  if (typeof window !== 'undefined' && activeViewportEl) {
    window.addEventListener('scroll', onHeroScroll, { passive: true });
  }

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
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onWindowResize, { passive: true });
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
      if (!resp.ok) {
        throw new Error(`Failed to fetch atlas data (${resp.status}) from ${dataUrl}`);
      }
      rawData = await resp.json();
    }
    if (destroyed) return null;
    model = normalizeAtlasData(rawData);

    // Initialize focused constellation so vermilion highlight + leader + Next cycling work on frame 1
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

    measure();
    renderFrame(true);
    if (isDormant) {
      labelOverlay.clear();
    }
    const info = {
      mode: ctx ? 'canvas2d' : 'svg',
      totals: model.totals,
      projects: model.projects,
      galaxies: model.galaxies,
      initialProject: selectedProject,
      initialStar: focusedPick ? focusedPick.star : null,
    };
    if (typeof onReady === 'function') onReady(info);
    return info;
  })();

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
      if (hoveredPick) {
        emitHover(null, 0, 0);
      }
      labelOverlay.clear();
    } else {
      container.classList.remove('is-dormant');
      wakeSameTick = true;
      Promise.resolve().then(() => {
        wakeSameTick = false;
      });
      if (model) {
        measure();
        renderFrame(true);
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
    requestRender(Boolean(instant) || wakeSameTick || reduced);
  }

  function flyToProject(slug) {
    if (destroyed || !model || !slug) return null;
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
    requestRender(reduced);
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
    const wasFlying = Boolean(targetState.flightSlug);
    targetState.flightSlug = null;
    flightEntryPhase = null;
    flightEntryGalaxy = null;
    if (wasFlying) {
      requestRender(reduced);
      if (typeof onFlightChange === 'function') {
        onFlightChange(null);
      }
    }
  }

  function resetOrbit() {
    if (destroyed) return;
    targetState.userOrbitYaw = 0;
    targetState.userOrbitPitch = 0;
    targetState.userZoom = 1.0;
    emitOrbitState();
    requestRender(reduced);
  }

  function zoomBy(factor = 1) {
    if (destroyed) return;
    const f = isFiniteCoord(factor) && factor > 0 ? factor : 1;
    targetState.userZoom = clamp(targetState.userZoom * f, 0.38, 2.15);
    emitOrbitState();
    requestRender(reduced);
  }

  function focusProject(slug) {
    if (destroyed || !model) return null;
    if (!slug) {
      selectedProject = null;
      focusedPick = null;
      targetState.focusSlug = null;
      emitHover(null, 0, 0);
      requestRender(reduced);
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
    if (destroyed || !model || !model.cycleOrder.length) return null;
    const step = dir < 0 ? -1 : 1;
    const len = model.cycleOrder.length;
    if (cycleIdx < 0 && selectedProject) {
      cycleIdx = model.cycleOrder.findIndex((p) => p.slug === selectedProject.slug);
    }
    cycleIdx = ((cycleIdx + step) % len + len) % len;
    const proj = model.cycleOrder[cycleIdx];
    return focusProject(proj.slug);
  }

  function hitTestClientPoint(clientX, clientY, maxRadius = 28) {
    if (destroyed || !model) return null;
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
    if (resizeObserver) resizeObserver.disconnect();
    if (intersectionObserver) intersectionObserver.disconnect();
    labelOverlay.destroy();
    canvas.remove();
    if (svgHost) svgHost.remove();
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
      mode: ctx ? 'canvas2d' : 'svg',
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
      const rPts = buildTiltedRingPoints(ring.cx, ring.cy, ring.cz, ring.radius, ring.tiltX, ring.tiltZ, 32);
      let rd = '';
      for (let k = 0; k < rPts.length; k += 1) {
        const pr = projectPoint(rPts[k][0], rPts[k][1], rPts[k][2], basis);
        if (!pr) continue;
        rd += `${rd ? 'L' : 'M'}${svgNum(pr.sx)} ${svgNum(pr.sy)}`;
      }
      if (rd) orbitPaths.push(`<path d="${rd}" stroke-opacity="${(alpha * 0.28).toFixed(3)}"/>`);
    }

    const edgeOpacity = clamp(alpha * 0.34, 0.08, 0.62).toFixed(3);
    let d = '';
    for (let eIdx = 0; eIdx < proj.edges.length; eIdx += 1) {
      const [i, j, , edgeKind = 1] = proj.edges[eIdx];
      if (edgeKind === 0 && eIdx % 2 !== 0) continue;
      const a = pts[i];
      const b = pts[j];
      if (!a || !b) continue;
      d += `M${svgNum(a.sx)} ${svgNum(a.sy)}L${svgNum(b.sx)} ${svgNum(b.sy)}`;
    }
    if (d) {
      edgePaths.push(`<path d="${d}" stroke-opacity="${edgeOpacity}"/>`);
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
  parts.push(`<g fill="none" stroke="${PALETTE.inkSoft}" stroke-width="0.85">${edgePaths.join('')}</g>`);
  parts.push(`<g>${starNodes.join('')}</g>`);

  // Record stars (warm brass diamond crystals)
  const recordAlpha = computeRecordAlpha(pose, false);
  if (recordAlpha > 0.05 && model.recordStars.length) {
    parts.push(`<g fill="${PALETTE.warmMetal}" fill-opacity="${recordAlpha.toFixed(3)}">`);
    for (let i = 0; i < model.recordStars.length; i += 1) {
      const rs = model.recordStars[i];
      const pr = projectPoint(rs.wx, rs.wy, rs.wz, basis);
      if (!pr) continue;
      const r = 3.4;
      parts.push(
        `<polygon points="${svgNum(pr.sx)},${svgNum(pr.sy - r)} ${svgNum(pr.sx + r)},${svgNum(pr.sy)} ${svgNum(pr.sx)},${svgNum(pr.sy + r)} ${svgNum(pr.sx - r)},${svgNum(pr.sy)}"><title>${escapeXml(rs.label)}</title></polygon>`,
      );
    }
    parts.push('</g>');
  }

  parts.push('</svg>');
  return parts.join('');
}

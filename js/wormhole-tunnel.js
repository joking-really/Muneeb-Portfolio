/**
 * Act 2 Code-Walled Hyperspace Wormhole Tunnel
 *
 * Self-contained Three.js ES module (no external CDN imports, no line-primitive geometry)
 * providing a camera-locked curved 3D hyperspace tunnel textured with real
 * codebase directories, source files, symbols, and tech stack telemetry from
 * the clicked project.
 *
 * Exports:
 * - createWormholeController({ THREE, scene })
 */

const TEX_WIDTH = 2048;
const TEX_HEIGHT = 1024;
const HALF_HEIGHT = TEX_HEIGHT / 2;

const TUNNEL_RADIUS = 12.0;
const TUNNEL_REPEAT_U = 4.0;
const BASE_FOV = 46.0;
const WARP_FOV = 84.0;

const PHASE_ENTRY_END = 0.18;
const PHASE_TUNNEL_END = 0.84;
const MID_SWAP_U = 0.54;
const PROJECT_ARRIVE_U = 0.89;

const STREAK_COUNT = 160;
const RING_COUNT = 14;

const PRECISION_HEADER = /* glsl */ `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
`;

const TUNNEL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TUNNEL_FRAGMENT_SHADER = PRECISION_HEADER + /* glsl */ `
  uniform sampler2D uCodeMap;
  uniform float uTime;
  uniform float uScroll;
  uniform float uOpacity;
  uniform float uIrisOpen;
  uniform float uRepeatU;
  uniform vec3 uAccent;
  uniform vec3 uSecondary;

  varying vec2 vUv;

  void main() {
    float nearFade = smoothstep(0.0, 0.045, vUv.x);
    float swirlWave = sin(vUv.x * 14.0 - uTime * 3.8) * 0.006 * smoothstep(0.18, 0.92, vUv.x);

    vec2 codeUv = vec2(vUv.x * uRepeatU + uScroll, 1.0 - vUv.y + swirlWave);
    vec4 codeSample = texture2D(uCodeMap, codeUv);

    float angle = vUv.y * 6.2831853;
    float helixA = pow(0.5 + 0.5 * sin(angle * 4.0 + vUv.x * 22.0 - uScroll * 9.0), 6.0);
    float helixB = pow(0.5 + 0.5 * cos(angle * 6.0 - vUv.x * 18.0 + uScroll * 13.0), 8.0);
    float longitudinalPulse = pow(0.5 + 0.5 * sin(vUv.x * 38.0 + uScroll * 16.0), 10.0);

    vec3 plasmaGlow = uAccent * helixA * 0.36
      + uSecondary * helixB * 0.32
      + mix(uAccent, vec3(1.0), 0.55) * longitudinalPulse * 0.20;

    float depthFactor = smoothstep(0.52, 1.0, vUv.x);
    vec3 throatGlow = mix(uSecondary, uAccent, 0.55) * pow(depthFactor, 1.8) * 0.65
      + vec3(0.95, 0.98, 1.0) * pow(smoothstep(0.84, 1.0, vUv.x), 2.4) * 0.85;

    vec3 col = codeSample.rgb * 1.24 + plasmaGlow * (0.45 + 0.55 * nearFade) + throatGlow;

    float irisThreshold = 1.04 - uIrisOpen * 1.18;
    float irisMask = 1.0 - smoothstep(irisThreshold - 0.14, irisThreshold + 0.03, vUv.x);
    float irisLip = smoothstep(irisThreshold - 0.18, irisThreshold - 0.04, vUv.x)
      * (1.0 - smoothstep(irisThreshold - 0.04, irisThreshold + 0.04, vUv.x));
    col += mix(uAccent, vec3(1.0), 0.7) * irisLip * 1.65 * step(0.001, uIrisOpen);

    float alpha = clamp(uOpacity * nearFade * irisMask, 0.0, 1.0);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const STREAK_VERTEX_SHADER = /* glsl */ `
  attribute float aColorMix;
  attribute float aPhase;

  varying vec2 vUv;
  varying float vColorMix;
  varying float vPhase;

  void main() {
    vUv = uv;
    vColorMix = aColorMix;
    vPhase = aPhase;
    vec4 mvPos = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      mvPos = instanceMatrix * mvPos;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * mvPos;
  }
`;

const STREAK_FRAGMENT_SHADER = PRECISION_HEADER + /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uSecondary;
  uniform float uIntensity;
  uniform float uTime;

  varying vec2 vUv;
  varying float vColorMix;
  varying float vPhase;

  void main() {
    float across = abs(vUv.x - 0.5) * 2.0;
    float along = abs(vUv.y - 0.5) * 2.0;

    float coreWidth = exp(-across * across * 14.0);
    float haloWidth = exp(-across * across * 3.5) * 0.45;
    float lengthFade = smoothstep(1.0, 0.12, along);
    float headBoost = smoothstep(0.3, 0.92, vUv.y);

    float shimmer = 0.78 + 0.22 * sin(uTime * 12.0 + vPhase * 6.2831853);
    float lum = (coreWidth + haloWidth) * lengthFade * shimmer * uIntensity;
    if (lum <= 0.008) discard;

    vec3 tint = vColorMix < 0.46
      ? uAccent
      : (vColorMix < 0.84 ? uSecondary : vec3(0.92, 0.97, 1.0));
    vec3 col = mix(tint, vec3(1.0), coreWidth * (0.45 + 0.35 * headBoost));

    gl_FragColor = vec4(col * lum * 1.4, clamp(lum, 0.0, 1.0));
  }
`;

const RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT_SHADER = PRECISION_HEADER + /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSecondary;
  uniform float uOpacity;
  uniform float uPhase;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float angle = atan(p.y, p.x);

    float dMain = abs(r - 0.84) / 0.048;
    float mainBand = exp(-dMain * dMain * 3.2);

    float dInner = abs(r - 0.71) / 0.028;
    float innerBand = exp(-dInner * dInner * 4.5) * 0.55;

    float segmentMask = 0.62 + 0.38 * sin(angle * 8.0 + uTime * 3.2 + uPhase * 6.2831853);
    float dashArc = 0.5 + 0.5 * cos(angle * 3.0 - uTime * 2.4 + uPhase * 4.0);

    float lum = (mainBand * segmentMask + innerBand * dashArc) * uOpacity;
    if (lum <= 0.006) discard;

    vec3 baseCol = mix(uColor, uSecondary, 0.35 + 0.35 * sin(angle * 2.0 + uPhase * 6.28318));
    vec3 col = mix(baseCol, vec3(1.0), mainBand * 0.42);
    gl_FragColor = vec4(col * lum * 1.35, clamp(lum, 0.0, 1.0));
  }
`;

const APERTURE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const APERTURE_FRAGMENT_SHADER = PRECISION_HEADER + /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uSecondary;
  uniform float uIntensity;
  uniform float uIrisOpen;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float rays = pow(0.5 + 0.5 * cos(angle * 12.0 - uTime * 3.5), 4.0) * 0.45
      + pow(0.5 + 0.5 * sin(angle * 7.0 + uTime * 2.1), 3.0) * 0.35;

    float holeRadius = uIrisOpen * 0.88;
    float centerMask = smoothstep(max(holeRadius - 0.10, 0.0), holeRadius + 0.08, r);

    float coreGlow = exp(-r * r * 18.0) * (1.0 - smoothstep(0.05, 0.45, uIrisOpen));
    float ringRadius = mix(0.14, 0.78, uIrisOpen);
    float ringDist = abs(r - ringRadius) / mix(0.08, 0.14, uIrisOpen);
    float irisRing = exp(-ringDist * ringDist * 3.6);

    float outerCorona = exp(-r * r * 3.4) * (0.45 + rays) * centerMask;
    float lum = (coreGlow * 1.6 + irisRing * 1.45 + outerCorona * 0.85) * uIntensity;
    if (lum <= 0.005) discard;

    vec3 ringCol = mix(uSecondary, uAccent, 0.6 + 0.4 * sin(angle * 3.0 + uTime * 2.0));
    vec3 col = mix(ringCol, vec3(1.0, 0.99, 0.96), clamp(coreGlow + irisRing * 0.55, 0.0, 1.0));
    gl_FragColor = vec4(col * lum, clamp(lum, 0.0, 1.0));
  }
`;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function sanitizeLabel(text) {
  if (text == null) return '';
  return String(text).replace(/[\u2013\u2014]/g, '-').trim();
}

function truncateMiddle(str, maxLen) {
  const s = sanitizeLabel(str);
  if (s.length <= maxLen) return s;
  if (maxLen <= 5) return s.slice(0, maxLen);
  const head = Math.max(4, Math.floor((maxLen - 3) * 0.42));
  const tail = Math.max(4, maxLen - 3 - head);
  return `${s.slice(0, head)}...${s.slice(s.length - tail)}`;
}

function hexToRgba(hex, alpha = 1) {
  const raw = String(hex || '#38e8ff').replace('#', '').trim();
  let r = 56;
  let g = 232;
  let b = 255;
  if (raw.length === 3) {
    r = parseInt(raw[0] + raw[0], 16);
    g = parseInt(raw[1] + raw[1], 16);
    b = parseInt(raw[2] + raw[2], 16);
  } else if (raw.length >= 6) {
    r = parseInt(raw.slice(0, 2), 16);
    g = parseInt(raw.slice(2, 4), 16);
    b = parseInt(raw.slice(4, 6), 16);
  }
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    r = 56;
    g = 232;
    b = 255;
  }
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function pushUnique(list, seen, value) {
  const clean = sanitizeLabel(value);
  if (!clean || seen.has(clean)) return;
  seen.add(clean);
  list.push(clean);
}

/**
 * Extracts real directories, files, code symbols, and tech stack tags from a
 * project entry in atlas-data.json so the tunnel texture reflects its actual repo.
 */
function extractProjectCodeData(project) {
  const p = project && typeof project === 'object' ? project : {};
  const slug = sanitizeLabel(p.slug) || 'default';
  const name = sanitizeLabel(p.name) || 'Systems Atlas';
  const domain = sanitizeLabel(p.domain) || 'Software Architecture';
  const accentHex = /^#[0-9a-f]{3,8}$/i.test(p.accentHex || '') ? p.accentHex : '#38e8ff';
  const secondaryHex = /^#[0-9a-f]{3,8}$/i.test(p.secondaryHex || '') ? p.secondaryHex : '#a76bff';

  const stack = [];
  const stackSeen = new Set();
  if (Array.isArray(p.stack)) {
    for (let i = 0; i < p.stack.length; i += 1) {
      pushUnique(stack, stackSeen, p.stack[i]);
    }
  }
  if (!stack.length) stack.push('TypeScript', 'Node.js', 'WebGL');

  const dirs = [];
  const dirSeen = new Set();
  const files = [];
  const fileSeen = new Set();
  const symbols = [];
  const symbolSeen = new Set();

  const stars = Array.isArray(p.stars) ? p.stars : [];
  for (let i = 0; i < stars.length; i += 1) {
    const st = stars[i];
    if (!st) continue;
    const kind = st.kind || '';
    if (kind === 'dir') {
      const rawDir = sanitizeLabel(st.dir || st.label);
      if (rawDir && rawDir !== '.' && rawDir !== '(root)') {
        const formatted = rawDir.endsWith('/') ? rawDir : `${rawDir}/`;
        pushUnique(dirs, dirSeen, formatted);
      }
      if (st.file) pushUnique(files, fileSeen, st.file);
    } else if (kind === 'file') {
      const rawFile = sanitizeLabel(st.file || st.label);
      if (rawFile) pushUnique(files, fileSeen, rawFile);
      if (st.dir && st.dir !== '.' && st.dir !== '(root)') {
        const formatted = st.dir.endsWith('/') ? st.dir : `${st.dir}/`;
        pushUnique(dirs, dirSeen, formatted);
      }
    } else if (kind === 'symbol') {
      if (st.label) pushUnique(symbols, symbolSeen, st.label);
      if (st.file) pushUnique(files, fileSeen, st.file);
      if (Array.isArray(st.symbols)) {
        for (let k = 0; k < st.symbols.length; k += 1) {
          pushUnique(symbols, symbolSeen, st.symbols[k]);
        }
      }
    } else if (kind === 'repo' && st.file) {
      pushUnique(files, fileSeen, st.file);
    }
  }

  if (!dirs.length) dirs.push('src/', 'app/', 'lib/');
  if (!files.length) files.push(`${slug}/index.ts`, `${slug}/core.js`);
  if (!symbols.length) symbols.push('init()', 'mount()', 'render()');

  const stats = p.stats && typeof p.stats === 'object' ? p.stats : {};
  const nodeCount = Number.isFinite(stats.nodes) ? stats.nodes : stars.length;
  const fileCount = Number.isFinite(stats.files) ? stats.files : files.length;

  const sampleLabels = [];
  const sampleSeen = new Set();
  for (let i = 0; i < Math.min(dirs.length, 4); i += 1) pushUnique(sampleLabels, sampleSeen, dirs[i]);
  for (let i = 0; i < Math.min(files.length, 5); i += 1) pushUnique(sampleLabels, sampleSeen, files[i]);
  for (let i = 0; i < Math.min(symbols.length, 5); i += 1) pushUnique(sampleLabels, sampleSeen, symbols[i]);
  for (let i = 0; i < Math.min(stack.length, 3); i += 1) pushUnique(sampleLabels, sampleSeen, stack[i]);

  return {
    slug,
    name,
    domain,
    accentHex,
    secondaryHex,
    stack,
    dirs,
    files,
    symbols,
    nodeCount,
    fileCount,
    sampleLabels,
  };
}

function buildSyntaxLine(sym, file, idx) {
  const cleanSym = sanitizeLabel(sym || 'dispatch()');
  const cleanFile = sanitizeLabel(file || '');
  const ext = cleanFile.includes('.') ? cleanFile.slice(cleanFile.lastIndexOf('.')).toLowerCase() : '';

  if (ext === '.rs') {
    const fnName = cleanSym.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase() || 'handle_ipc';
    return idx % 2 === 0 ? `pub fn ${fnName}() -> Result<State>` : `impl Bridge for ${cleanSym}`;
  }
  if (ext === '.py') {
    const pyName = cleanSym.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase() || 'pipeline';
    return idx % 2 === 0 ? `async def ${pyName}(ctx: Context):` : `from app import ${cleanSym}`;
  }
  if (ext === '.php') {
    return idx % 2 === 0 ? `public function ${cleanSym}` : `require_once '${truncateMiddle(cleanFile, 22)}';`;
  }
  const templates = [
    `export const ${cleanSym}`,
    `import { ${cleanSym} } from '${truncateMiddle(cleanFile || './core', 20)}'`,
    `async function ${cleanSym.endsWith(')') ? cleanSym : `${cleanSym}()`}`,
    `type ${cleanSym.replace(/[()]/g, '')}Spec = NodeGraph;`,
  ];
  return templates[idx % templates.length];
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Paints one 2048x512 half-circumference code wall. Called normally on the top
 * half and rotated 180 degrees on the bottom half so left and right tunnel walls
 * both read upright and left-to-right from inside the tube.
 */
function paintCodeWallHalf(ctx, w, h, data, wallVariant) {
  const { accentHex, secondaryHex, name, domain, stack, dirs, files, symbols, nodeCount, fileCount } = data;

  // Base cosmic blueprint surface
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#02040d');
  bgGrad.addColorStop(0.22, '#04091b');
  bgGrad.addColorStop(0.5, '#060e26');
  bgGrad.addColorStop(0.78, '#04091b');
  bgGrad.addColorStop(1, '#02040d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal neon glow bands along the wall centerline
  const bandGrad = ctx.createLinearGradient(0, 48, 0, h - 48);
  bandGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bandGrad.addColorStop(0.28, hexToRgba(accentHex, 0.10));
  bandGrad.addColorStop(0.52, hexToRgba(secondaryHex, 0.13));
  bandGrad.addColorStop(0.82, hexToRgba(accentHex, 0.08));
  bandGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 48, w, h - 96);

  // Fine blueprint grid (64px) + major grid (256px), seamlessly aligned to 2048
  ctx.lineWidth = 1;
  ctx.strokeStyle = hexToRgba(accentHex, 0.13);
  ctx.beginPath();
  for (let gx = 0; gx <= w; gx += 64) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
  }
  for (let gy = 0; gy <= h; gy += 64) {
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
  }
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = hexToRgba(secondaryHex, 0.26);
  ctx.beginPath();
  for (let gx = 0; gx <= w; gx += 256) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
  }
  for (let gy = 0; gy <= h; gy += 128) {
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
  }
  ctx.stroke();

  // Horizontal luminous data conduit rails
  ctx.fillStyle = hexToRgba(accentHex, 0.72);
  ctx.fillRect(0, 44, w, 2);
  ctx.fillStyle = hexToRgba(secondaryHex, 0.72);
  ctx.fillRect(0, h - 44, w, 2);

  // Top header bar (y = 56..118)
  drawRoundedRect(ctx, 24, 56, w - 48, 60, 8);
  ctx.fillStyle = 'rgba(7, 13, 34, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hexToRgba(accentHex, 0.65);
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.fillRect(24, 56, 8, 60);

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.shadowColor = hexToRgba(accentHex, 0.85);
  ctx.shadowBlur = 10;
  ctx.font = '700 30px "JetBrains Mono", "Fira Code", Consolas, monospace';
  ctx.fillStyle = '#ffffff';
  const titleText = name.toUpperCase();
  ctx.fillText(titleText, 48, 86);
  const titleWidth = Math.min(ctx.measureText(titleText).width, 520);

  ctx.shadowColor = hexToRgba(secondaryHex, 0.7);
  ctx.shadowBlur = 6;
  ctx.font = '600 22px "JetBrains Mono", "Fira Code", Consolas, monospace';
  ctx.fillStyle = secondaryHex;
  ctx.fillText(`// ${truncateMiddle(domain, 30)}`, 68 + titleWidth, 86);
  ctx.restore();

  // Stack pills on the right side of header bar
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = '700 18px "JetBrains Mono", "Fira Code", Consolas, monospace';
  let pillRight = w - 44;
  const maxPills = Math.min(stack.length, 4);
  for (let i = maxPills - 1; i >= 0; i -= 1) {
    const tag = sanitizeLabel(stack[(i + wallVariant) % stack.length]);
    const textW = ctx.measureText(tag).width;
    const pillW = Math.min(textW + 26, 220);
    const pillX = pillRight - pillW;
    if (pillX < 920) break;

    drawRoundedRect(ctx, pillX, 68, pillW, 36, 18);
    ctx.fillStyle = hexToRgba(i % 2 === 0 ? accentHex : secondaryHex, 0.22);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = i % 2 === 0 ? accentHex : secondaryHex;
    ctx.stroke();

    ctx.fillStyle = '#f4f9ff';
    ctx.fillText(truncateMiddle(tag, 18), pillX + 13, 86);
    pillRight = pillX - 12;
  }
  ctx.restore();

  // 4 Code Blueprint Columns across 2048px
  const colCount = 4;
  const colGap = 24;
  const colMarginX = 24;
  const colWidth = (w - colMarginX * 2 - colGap * (colCount - 1)) / colCount;
  const colTop = 132;
  const colHeight = 286;

  for (let c = 0; c < colCount; c += 1) {
    const colX = colMarginX + c * (colWidth + colGap);
    const idxShift = c + wallVariant * colCount;

    drawRoundedRect(ctx, colX, colTop, colWidth, colHeight, 10);
    ctx.fillStyle = 'rgba(5, 10, 28, 0.86)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = hexToRgba(c % 2 === 0 ? accentHex : secondaryHex, 0.48);
    ctx.stroke();

    // Glowing corner brackets
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(colX, colTop + 18);
    ctx.lineTo(colX, colTop);
    ctx.lineTo(colX + 18, colTop);
    ctx.moveTo(colX + colWidth - 18, colTop + colHeight);
    ctx.lineTo(colX + colWidth, colTop + colHeight);
    ctx.lineTo(colX + colWidth, colTop + colHeight - 18);
    ctx.stroke();

    // Directory header strip
    const dirLabel = dirs[idxShift % dirs.length];
    ctx.fillStyle = hexToRgba(secondaryHex, 0.24);
    ctx.fillRect(colX + 2, colTop + 2, colWidth - 4, 44);
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(colX + 2, colTop + 44, colWidth - 4, 2);

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.shadowColor = hexToRgba(secondaryHex, 0.85);
    ctx.shadowBlur = 8;
    ctx.font = '700 22px "JetBrains Mono", "Fira Code", Consolas, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`DIR // ${truncateMiddle(dirLabel, 26)}`, colX + 16, colTop + 24);
    ctx.restore();

    // 3 Real source file paths
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = '600 20px "JetBrains Mono", "Fira Code", Consolas, monospace';
    for (let f = 0; f < 3; f += 1) {
      const fileItem = files[(idxShift * 3 + f) % files.length];
      const rowY = colTop + 74 + f * 38;
      ctx.fillStyle = f === 0 ? accentHex : '#e8f4ff';
      ctx.shadowColor = hexToRgba(accentHex, f === 0 ? 0.75 : 0.35);
      ctx.shadowBlur = f === 0 ? 8 : 3;
      ctx.fillText(`> ${truncateMiddle(fileItem, 32)}`, colX + 16, rowY);
    }
    ctx.restore();

    // Divider line
    ctx.fillStyle = hexToRgba(accentHex, 0.32);
    ctx.fillRect(colX + 14, colTop + 174, colWidth - 28, 1);

    // 2 Real code symbol snippet rows
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = '500 18px "JetBrains Mono", "Fira Code", Consolas, monospace';
    for (let s = 0; s < 2; s += 1) {
      const symItem = symbols[(idxShift * 2 + s) % symbols.length];
      const refFile = files[(idxShift + s) % files.length];
      const snippet = buildSyntaxLine(symItem, refFile, idxShift + s);
      const rowY = colTop + 202 + s * 36;
      ctx.fillStyle = s === 0 ? '#ffffff' : hexToRgba(accentHex, 0.95);
      ctx.shadowColor = hexToRgba(secondaryHex, 0.5);
      ctx.shadowBlur = 5;
      ctx.fillText(truncateMiddle(snippet, 35), colX + 16, rowY);
    }
    ctx.restore();

    // Column footer micro-telemetry
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = '600 14px "JetBrains Mono", "Fira Code", Consolas, monospace';
    ctx.fillStyle = hexToRgba(secondaryHex, 0.85);
    const hexAddr = `0x${((idxShift + 1) * 4096).toString(16).toUpperCase().padStart(4, '0')}`;
    ctx.fillText(`${hexAddr}  NODES:${nodeCount}  FILES:${fileCount}`, colX + 16, colTop + 266);
    ctx.restore();
  }

  // Bottom luminous telemetry ribbon (y = 432..468)
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = '700 18px "JetBrains Mono", "Fira Code", Consolas, monospace';
  ctx.fillStyle = accentHex;
  ctx.shadowColor = hexToRgba(accentHex, 0.7);
  ctx.shadowBlur = 6;
  const symStrip = symbols.slice(0, 6).map((s) => `[${truncateMiddle(s, 18)}]`).join('   ');
  ctx.fillText(`SYMBOLS // ${symStrip}`, 28, 450);
  ctx.restore();
}

function createTunnelCurve(THREE) {
  const controlPoints = [
    new THREE.Vector3(0, 0, 8),
    new THREE.Vector3(0, 0, -22),
    new THREE.Vector3(7.5, 3.8, -82),
    new THREE.Vector3(-6.5, 6.2, -162),
    new THREE.Vector3(0, 0, -260),
  ];
  return new THREE.CatmullRomCurve3(controlPoints, false, 'catmullrom', 0.5);
}

function createFallbackDataTexture(THREE) {
  const data = new Uint8Array([4, 10, 26, 255, 56, 232, 255, 255, 167, 107, 255, 255, 4, 10, 26, 255]);
  const tex = new THREE.DataTexture(data, 2, 2);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates the Act 2 Code-Walled Hyperspace Wormhole controller.
 */
export function createWormholeController({ THREE, scene }) {
  if (!THREE) {
    throw new Error('createWormholeController requires a Three.js module reference.');
  }

  const wormholeGroup = new THREE.Group();
  wormholeGroup.name = 'wormhole-tunnel-group';
  wormholeGroup.visible = false;
  if (scene && typeof scene.add === 'function') {
    scene.add(wormholeGroup);
  }

  const textureCache = new Map();
  const fallbackTexture = createFallbackDataTexture(THREE);

  // 1. Curved 3D code-walled tunnel mesh
  const curve = createTunnelCurve(THREE);
  const tubeGeo = new THREE.TubeGeometry(curve, 140, TUNNEL_RADIUS, 48, false);
  const tubeMat = new THREE.ShaderMaterial({
    uniforms: {
      uCodeMap: { value: fallbackTexture },
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uOpacity: { value: 0 },
      uIrisOpen: { value: 0 },
      uRepeatU: { value: TUNNEL_REPEAT_U },
      uAccent: { value: new THREE.Color('#38e8ff') },
      uSecondary: { value: new THREE.Color('#a76bff') },
    },
    vertexShader: TUNNEL_VERTEX_SHADER,
    fragmentShader: TUNNEL_FRAGMENT_SHADER,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
  tubeMesh.name = 'wormhole-code-tube';
  tubeMesh.renderOrder = 10;
  tubeMesh.frustumCulled = false;
  wormholeGroup.add(tubeMesh);

  // 2. Single InstancedMesh of stretched additive hyperspace light-ribbons (zero line primitives)
  const streakGeo = new THREE.PlaneGeometry(1, 1);
  const streakColorMix = new Float32Array(STREAK_COUNT);
  const streakPhase = new Float32Array(STREAK_COUNT);
  const streakMeta = [];

  for (let i = 0; i < STREAK_COUNT; i += 1) {
    const frac = i / STREAK_COUNT;
    const angle = ((i * 2.3999632) % (Math.PI * 2));
    const radius = TUNNEL_RADIUS * (0.42 + ((i * 0.6180339) % 1) * 0.48);
    const speed = 1.15 + ((i * 0.37) % 1) * 1.45;
    const baseLen = 7.5 + ((i * 0.53) % 1) * 16.0;
    const width = 0.08 + ((i * 0.29) % 1) * 0.14;
    streakColorMix[i] = (i * 0.41) % 1;
    streakPhase[i] = frac;
    streakMeta.push({
      t: frac,
      angle,
      radius,
      speed,
      baseLen,
      width,
    });
  }
  streakGeo.setAttribute('aColorMix', new THREE.InstancedBufferAttribute(streakColorMix, 1));
  streakGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(streakPhase, 1));

  const streakMat = new THREE.ShaderMaterial({
    uniforms: {
      uAccent: { value: new THREE.Color('#38e8ff') },
      uSecondary: { value: new THREE.Color('#a76bff') },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: STREAK_VERTEX_SHADER,
    fragmentShader: STREAK_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, STREAK_COUNT);
  streakMesh.name = 'wormhole-hyperspace-streaks';
  streakMesh.renderOrder = 12;
  streakMesh.frustumCulled = false;
  wormholeGroup.add(streakMesh);

  // 3. Concentric pulsing wormhole energy rings along the curve
  const ringGeo = new THREE.PlaneGeometry(TUNNEL_RADIUS * 1.92, TUNNEL_RADIUS * 1.92);
  const ringsGroup = new THREE.Group();
  ringsGroup.name = 'wormhole-energy-rings';
  const ringEntries = [];

  for (let i = 0; i < RING_COUNT; i += 1) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#38e8ff') },
        uSecondary: { value: new THREE.Color('#a76bff') },
        uOpacity: { value: 0 },
        uPhase: { value: i / RING_COUNT },
        uTime: { value: 0 },
      },
      vertexShader: RING_VERTEX_SHADER,
      fragmentShader: RING_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.renderOrder = 11;
    mesh.frustumCulled = false;
    ringsGroup.add(mesh);
    ringEntries.push({
      mesh,
      mat,
      t: i / RING_COUNT,
      spin: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.18),
    });
  }
  wormholeGroup.add(ringsGroup);

  // 4. Color-matched exit aperture iris and burst flare
  const apertureGeo = new THREE.PlaneGeometry(78, 78);
  const apertureMat = new THREE.ShaderMaterial({
    uniforms: {
      uAccent: { value: new THREE.Color('#38e8ff') },
      uSecondary: { value: new THREE.Color('#a76bff') },
      uIntensity: { value: 0 },
      uIrisOpen: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: APERTURE_VERTEX_SHADER,
    fragmentShader: APERTURE_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const apertureMesh = new THREE.Mesh(apertureGeo, apertureMat);
  apertureMesh.name = 'wormhole-exit-aperture';
  apertureMesh.position.set(0, 0, -252);
  apertureMesh.renderOrder = 13;
  apertureMesh.frustumCulled = false;
  wormholeGroup.add(apertureMesh);

  // Reusable scratch math objects for zero per-frame allocations
  const tmpPoint = new THREE.Vector3();
  const tmpTangent = new THREE.Vector3();
  const tmpNormal = new THREE.Vector3();
  const tmpBinormal = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpSpinQuat = new THREE.Quaternion();
  const tmpMat4 = new THREE.Matrix4();
  const tmpBasisMat = new THREE.Matrix4();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const upRef = new THREE.Vector3(0, 1, 0);
  const altUpRef = new THREE.Vector3(1, 0, 0);

  let state = {
    active: false,
    mode: 'project',
    phase: 'idle',
    duration: 1.55,
    warpElapsed: 0,
    progress: 0,
    scrollOffset: 0,
    projectSlug: null,
    sampleLabels: [],
    midSwapFired: false,
    arriveFired: false,
    onMidSwap: null,
    onArrive: null,
  };

  function bakeProjectCodeTexture(project) {
    const data = extractProjectCodeData(project);
    const cached = textureCache.get(data.slug);
    if (cached) {
      return {
        texture: cached.texture,
        sampleLabels: cached.sampleLabels.slice(),
      };
    }

    let texture;
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = TEX_WIDTH;
      canvas.height = TEX_HEIGHT;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Left tunnel wall half (y: 0..512)
        paintCodeWallHalf(ctx, TEX_WIDTH, HALF_HEIGHT, data, 0);

        // Right tunnel wall half (y: 512..1024), rotated 180 deg so text stays upright & L-to-R
        ctx.save();
        ctx.translate(TEX_WIDTH, TEX_HEIGHT);
        ctx.rotate(Math.PI);
        paintCodeWallHalf(ctx, TEX_WIDTH, HALF_HEIGHT, data, 1);
        ctx.restore();
      }

      texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
    } else {
      texture = fallbackTexture;
    }

    textureCache.set(data.slug, {
      texture,
      data,
      sampleLabels: data.sampleLabels.slice(),
    });

    return {
      texture,
      sampleLabels: data.sampleLabels.slice(),
    };
  }

  function applyProjectPalette(data) {
    tubeMat.uniforms.uAccent.value.set(data.accentHex);
    tubeMat.uniforms.uSecondary.value.set(data.secondaryHex);
    streakMat.uniforms.uAccent.value.set(data.accentHex);
    streakMat.uniforms.uSecondary.value.set(data.secondaryHex);
    apertureMat.uniforms.uAccent.value.set(data.accentHex);
    apertureMat.uniforms.uSecondary.value.set(data.secondaryHex);
    for (let i = 0; i < ringEntries.length; i += 1) {
      ringEntries[i].mat.uniforms.uColor.value.set(data.accentHex);
      ringEntries[i].mat.uniforms.uSecondary.value.set(data.secondaryHex);
    }
  }

  function updateStreaks(dt, elapsed, intensity, speedScale, stretchFactor) {
    streakMat.uniforms.uIntensity.value = intensity;
    streakMat.uniforms.uTime.value = elapsed;

    for (let i = 0; i < STREAK_COUNT; i += 1) {
      const m = streakMeta[i];
      m.t = (m.t - dt * m.speed * speedScale) % 1;
      if (m.t < 0) m.t += 1;

      curve.getPointAt(m.t, tmpPoint);
      curve.getTangentAt(m.t, tmpTangent);

      // Build orthonormal frame around curve tangent
      const ref = Math.abs(tmpTangent.y) < 0.94 ? upRef : altUpRef;
      tmpNormal.crossVectors(ref, tmpTangent).normalize();
      tmpBinormal.crossVectors(tmpTangent, tmpNormal).normalize();

      const cosA = Math.cos(m.angle);
      const sinA = Math.sin(m.angle);
      // Radial outward vector from centerline
      tmpPos.copy(tmpPoint)
        .addScaledVector(tmpNormal, cosA * m.radius)
        .addScaledVector(tmpBinormal, sinA * m.radius);

      // Orient ribbon quad so its local Y runs along tunnel tangent and face normal aims inward
      const inwardX = -(tmpNormal.x * cosA + tmpBinormal.x * sinA);
      const inwardY = -(tmpNormal.y * cosA + tmpBinormal.y * sinA);
      const inwardZ = -(tmpNormal.z * cosA + tmpBinormal.z * sinA);
      tmpBasisMat.makeBasis(
        tmpBinormal.clone().multiplyScalar(cosA).addScaledVector(tmpNormal, -sinA).normalize(),
        tmpTangent,
        tmpNormal.set(inwardX, inwardY, inwardZ).normalize(),
      );
      tmpQuat.setFromRotationMatrix(tmpBasisMat);
      tmpScale.set(m.width, m.baseLen * stretchFactor, 1);
      tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
      streakMesh.setMatrixAt(i, tmpMat4);
    }
    streakMesh.instanceMatrix.needsUpdate = true;
  }

  function updateRings(dt, elapsed, opacity, speedScale) {
    for (let i = 0; i < ringEntries.length; i += 1) {
      const entry = ringEntries[i];
      entry.t = (entry.t - dt * 0.92 * speedScale) % 1;
      if (entry.t < 0) entry.t += 1;

      curve.getPointAt(entry.t, tmpPoint);
      curve.getTangentAt(entry.t, tmpTangent);

      entry.mesh.position.copy(tmpPoint);
      tmpQuat.setFromUnitVectors(zAxis, tmpTangent);
      tmpSpinQuat.setFromAxisAngle(zAxis, elapsed * entry.spin);
      entry.mesh.quaternion.copy(tmpQuat).multiply(tmpSpinQuat);

      const nearFade = smoothstep(0.0, 0.08, entry.t);
      const farFade = 1.0 - smoothstep(0.90, 1.0, entry.t);
      entry.mat.uniforms.uOpacity.value = opacity * nearFade * farFade * (0.55 + 0.45 * (1 - entry.t));
      entry.mat.uniforms.uTime.value = elapsed;
    }
  }

  function resetVisualUniforms() {
    tubeMat.uniforms.uOpacity.value = 0;
    tubeMat.uniforms.uIrisOpen.value = 0;
    streakMat.uniforms.uIntensity.value = 0;
    apertureMat.uniforms.uIntensity.value = 0;
    apertureMat.uniforms.uIrisOpen.value = 0;
    for (let i = 0; i < ringEntries.length; i += 1) {
      ringEntries[i].mat.uniforms.uOpacity.value = 0;
    }
  }

  function startWarp(project, options = {}) {
    const mode = options.mode === 'case-study' ? 'case-study' : 'project';
    const fallbackDuration = mode === 'case-study' ? 0.60 : 1.55;
    const duration = Number.isFinite(options.duration) && options.duration > 0
      ? options.duration
      : fallbackDuration;

    const baked = bakeProjectCodeTexture(project);
    const cachedEntry = textureCache.get(extractProjectCodeData(project).slug);
    if (cachedEntry) {
      applyProjectPalette(cachedEntry.data);
    }

    tubeMat.uniforms.uCodeMap.value = baked.texture;
    tubeMat.uniforms.uScroll.value = 0;
    tubeMat.uniforms.uIrisOpen.value = 0;
    tubeMat.uniforms.uOpacity.value = 0;
    apertureMesh.position.set(0, 0, -252);
    apertureMesh.scale.setScalar(1);

    state.active = true;
    state.mode = mode;
    state.phase = 'entry';
    state.duration = duration;
    state.warpElapsed = 0;
    state.progress = 0;
    state.scrollOffset = 0;
    state.projectSlug = cachedEntry ? cachedEntry.data.slug : 'default';
    state.sampleLabels = baked.sampleLabels.slice();
    state.midSwapFired = false;
    state.arriveFired = false;
    state.onMidSwap = typeof options.onMidSwap === 'function' ? options.onMidSwap : null;
    state.onArrive = typeof options.onArrive === 'function' ? options.onArrive : null;

    wormholeGroup.visible = true;
  }

  function cancel() {
    state.active = false;
    state.phase = 'idle';
    state.warpElapsed = 0;
    state.progress = 0;
    state.scrollOffset = 0;
    state.midSwapFired = false;
    state.arriveFired = false;
    state.onMidSwap = null;
    state.onArrive = null;
    resetVisualUniforms();
    wormholeGroup.visible = false;
  }

  function isActive() {
    return Boolean(state.active);
  }

  function update(dt, elapsed, camera) {
    if (!state.active) {
      wormholeGroup.visible = false;
      return {
        active: false,
        phase: 'idle',
        progress: 0,
        fov: BASE_FOV,
        rollOffset: 0,
        bloomBoost: 0,
        hideUniverse: false,
      };
    }

    if (camera) {
      wormholeGroup.position.copy(camera.position);
      wormholeGroup.quaternion.copy(camera.quaternion);
    }

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
    state.warpElapsed += safeDt;
    const u = clamp(state.warpElapsed / Math.max(state.duration, 0.001), 0, 1);
    state.progress = u;

    let phase = 'entry';
    let fov = BASE_FOV;
    let rollOffset = 0;
    let bloomBoost = 0;
    let hideUniverse = false;

    let tubeOpacity = 0;
    let irisOpen = 0;
    let scrollRate = 1.0;
    let streakIntensity = 0;
    let streakStretch = 1.0;
    let ringOpacity = 0;
    let apertureIntensity = 0;
    let apertureZ = -252;
    let apertureScale = 1.0;

    if (u < PHASE_ENTRY_END) {
      phase = 'entry';
      const p = u / PHASE_ENTRY_END;
      const eased = easeOutCubic(p);
      fov = lerp(BASE_FOV, WARP_FOV, eased);
      rollOffset = Math.sin(p * Math.PI) * 0.032;
      bloomBoost = eased * 0.45;
      hideUniverse = false;

      tubeOpacity = smoothstep(0.08, 0.95, p) * 0.985;
      scrollRate = lerp(0.9, 2.5, eased);
      streakIntensity = lerp(0.25, 1.0, eased);
      streakStretch = lerp(0.75, 1.65, eased);
      ringOpacity = eased * 0.72;
      apertureIntensity = eased * 0.55;
    } else if (u < PHASE_TUNNEL_END) {
      phase = 'tunnel';
      const p = (u - PHASE_ENTRY_END) / (PHASE_TUNNEL_END - PHASE_ENTRY_END);
      fov = WARP_FOV + Math.sin(p * Math.PI * 2.0) * 1.1;
      rollOffset = Math.sin(p * Math.PI * 2.0) * 0.055;
      bloomBoost = 0.45 + 0.16 * Math.sin(p * Math.PI);
      hideUniverse = u >= 0.26;

      tubeOpacity = 0.985;
      scrollRate = 2.65;
      streakIntensity = 1.0;
      streakStretch = 1.85;
      ringOpacity = 0.92;
      apertureIntensity = 0.55 + p * 0.65;
      apertureScale = 1.0 + p * 0.35;
    } else {
      phase = 'exit';
      const p = (u - PHASE_TUNNEL_END) / (1.0 - PHASE_TUNNEL_END);
      const eased = easeInOutCubic(p);
      fov = lerp(WARP_FOV, BASE_FOV, eased);
      rollOffset = lerp(Math.sin(Math.PI * 2.0) * 0.055, 0, eased);
      const burstPulse = Math.sin(clamp(p, 0, 1) * Math.PI);
      bloomBoost = 0.45 * (1 - eased) + burstPulse * 0.55;
      hideUniverse = state.mode === 'case-study' && u < 0.94;

      irisOpen = easeOutCubic(p);
      tubeOpacity = 0.985 * (1.0 - smoothstep(0.15, 0.98, p));
      scrollRate = lerp(2.65, 1.1, eased);
      streakIntensity = 1.0 - smoothstep(0.25, 1.0, p);
      streakStretch = lerp(1.85, 0.85, eased);
      ringOpacity = 0.92 * (1.0 - smoothstep(0.0, 0.85, p));

      apertureIntensity = (1.15 + burstPulse * 0.95) * (1.0 - smoothstep(0.68, 1.0, p));
      apertureZ = lerp(-252, -52, eased);
      apertureScale = lerp(1.35, 2.35, eased);
    }

    state.phase = phase;
    state.scrollOffset += safeDt * scrollRate;

    tubeMat.uniforms.uTime.value = safeElapsed;
    tubeMat.uniforms.uScroll.value = state.scrollOffset;
    tubeMat.uniforms.uOpacity.value = tubeOpacity;
    tubeMat.uniforms.uIrisOpen.value = irisOpen;

    apertureMat.uniforms.uTime.value = safeElapsed;
    apertureMat.uniforms.uIntensity.value = apertureIntensity;
    apertureMat.uniforms.uIrisOpen.value = irisOpen;
    apertureMesh.position.set(0, 0, apertureZ);
    apertureMesh.scale.setScalar(apertureScale);

    updateStreaks(safeDt, safeElapsed, streakIntensity, scrollRate * 0.55, streakStretch);
    updateRings(safeDt, safeElapsed, ringOpacity, scrollRate * 0.55);

    // Trigger callbacks cleanly in deterministic order
    if (!state.midSwapFired && u >= MID_SWAP_U) {
      state.midSwapFired = true;
      const midCb = state.onMidSwap;
      state.onMidSwap = null;
      if (midCb) midCb();
    }

    const arriveThreshold = state.mode === 'case-study' ? 1.0 : PROJECT_ARRIVE_U;
    if (!state.arriveFired && u >= arriveThreshold) {
      state.arriveFired = true;
      const arriveCb = state.onArrive;
      state.onArrive = null;
      if (arriveCb) arriveCb();
    }

    if (u >= 1.0) {
      state.active = false;
      state.phase = 'idle';
      state.onMidSwap = null;
      state.onArrive = null;
      resetVisualUniforms();
      wormholeGroup.visible = false;
      return {
        active: false,
        phase: 'idle',
        progress: 1,
        fov: BASE_FOV,
        rollOffset: 0,
        bloomBoost: 0,
        hideUniverse: false,
      };
    }

    return {
      active: true,
      phase,
      progress: u,
      fov,
      rollOffset,
      bloomBoost,
      hideUniverse,
    };
  }

  function getStats() {
    return {
      active: Boolean(state.active),
      mode: state.mode,
      phase: state.phase,
      progress: state.progress,
      projectSlug: state.projectSlug,
      sampleLabels: state.sampleLabels.slice(),
      cachedTexturesCount: textureCache.size,
    };
  }

  function dispose() {
    cancel();
    if (wormholeGroup.parent) {
      wormholeGroup.parent.remove(wormholeGroup);
    }
    tubeGeo.dispose();
    tubeMat.dispose();
    streakGeo.dispose();
    streakMat.dispose();
    ringGeo.dispose();
    for (let i = 0; i < ringEntries.length; i += 1) {
      ringEntries[i].mat.dispose();
    }
    apertureGeo.dispose();
    apertureMat.dispose();
    fallbackTexture.dispose();
    for (const entry of textureCache.values()) {
      if (entry && entry.texture && typeof entry.texture.dispose === 'function') {
        entry.texture.dispose();
      }
    }
    textureCache.clear();
  }

  return {
    bakeProjectCodeTexture,
    startWarp,
    cancel,
    isActive,
    update,
    getStats,
    dispose,
  };
}

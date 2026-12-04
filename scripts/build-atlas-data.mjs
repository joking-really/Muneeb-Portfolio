#!/usr/bin/env node
/**
 * build-atlas-data.mjs
 *
 * Reads the real Graphify JSON exports in E:\All projects graphs\,
 * deduplicates overlapping exports, excludes third-party vendor/skill noise,
 * computes deterministic 3D spring-layout star constellations from real
 * inter-community dependency links, and writes:
 *   - portfolio/data/atlas-data.json
 *   - portfolio/data/constellations/<slug>.json (all 23 projects)
 *
 * Also runs strict verification checks:
 *   - Zero em/en dashes in any user-facing string
 *   - Zero phone numbers leaked
 *   - Zero overlapping constellation anchors in 3D and XY
 *   - Exact lifecycle honesty (DocAudit Studio v2.0 & AICA stay R&D Prototype)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORTFOLIO_DIR = path.resolve(__dirname, "..");
const SOURCE_DIR = path.resolve(PORTFOLIO_DIR, "..");
const DATA_DIR = path.join(PORTFOLIO_DIR, "data");
const CONSTELLATIONS_DIR = path.join(DATA_DIR, "constellations");
const MOCKUPS_DIR = path.join(PORTFOLIO_DIR, "assets", "mockups");

fs.mkdirSync(CONSTELLATIONS_DIR, { recursive: true });

/* -------------------------------------------------------------------------- */
/* Deterministic PRNG & Helpers                                               */
/* -------------------------------------------------------------------------- */

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function sanitizeText(str) {
  if (!str || typeof str !== "string") return "";
  return str
    .replace(/\u2014/g, ": ")
    .replace(/\u2013/g, " to ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.:;])/g, "$1")
    .trim();
}

function readPngDimensions(pngFileName) {
  const fullPath = path.join(SOURCE_DIR, pngFileName);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing source PNG: ${fullPath}`);
  }
  const buf = fs.readFileSync(fullPath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function verifyWebpAsset(webpFileName) {
  const fullPath = path.join(MOCKUPS_DIR, webpFileName);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing optimized WebP asset: ${fullPath}`);
  }
  return fs.statSync(fullPath).size;
}

/* -------------------------------------------------------------------------- */
/* Galaxies, XY-Facing 3D Solar-System Cloud & Jewel Palette (Schema 4.0.0)   */
/* -------------------------------------------------------------------------- */

const GALAXIES = [
  {
    id: "axovion",
    name: "Axovion.io",
    subtitle: "Commercial AI Automation & Multi-Agent Systems",
    accentHex: "#ffd166",
    center: [-32, 0, -28]
  },
  {
    id: "institutions",
    name: "PTUT, ASTC & HEC",
    subtitle: "Sovereign Institutional Platforms & EdTech",
    accentHex: "#38e8ff",
    center: [36, 4, 24]
  },
  {
    id: "systems",
    name: "Native Desktop & Systems",
    subtitle: "Local-First Rust, Tauri, ERP & Logistics",
    accentHex: "#f455d8",
    center: [-26, -6, 36]
  },
  {
    id: "record",
    name: "The Record",
    subtitle: "Milestones, Training & First-Principles Craft",
    accentHex: "#34e89e",
    center: [5, -92, -16]
  }
];

const UNIVERSE_CENTER_X = 5;

const RADIAL_SYSTEM_PLAN = [
  /* Inner Ring (0..7): 8 Flagships in an XY-facing 3D ellipse (rx ~ 44..50, ry ~ 34..38, z in [-16..+22]) */
  { slug: "axovion-crm", accentHex: "#ffd166", secondaryHex: "#ff9233", rx: 49, ry: 36, z: 18 },
  { slug: "astc-portal", accentHex: "#38e8ff", secondaryHex: "#4d8dff", rx: 46, ry: 35, z: -14 },
  { slug: "ptut-guard-ai", accentHex: "#ff4769", secondaryHex: "#ff9233", rx: 50, ry: 37, z: 21 },
  { slug: "ptut-100-projects", accentHex: "#34e89e", secondaryHex: "#38e8ff", rx: 45, ry: 34, z: -15 },
  { slug: "guidelens", accentHex: "#f455d8", secondaryHex: "#a76bff", rx: 48, ry: 36, z: 16 },
  { slug: "n8n-automation-suite", accentHex: "#ff9233", secondaryHex: "#ffd166", rx: 47, ry: 38, z: -16 },
  { slug: "sited-2027", accentHex: "#a76bff", secondaryHex: "#38e8ff", rx: 49, ry: 35, z: 22 },
  { slug: "taxflow-ai", accentHex: "#4d8dff", secondaryHex: "#34e89e", rx: 45, ry: 34, z: -13 },

  /* Outer Ring (8..22): 15 systems staggered around XY cloud (rx ~ 86..104, ry ~ 58..65, z in [-38..+34]) */
  { slug: "super-ai-business-os", accentHex: "#ff9233", secondaryHex: "#ffd166", rx: 92, ry: 60, z: 30 },
  { slug: "ptut-timetable-manager", accentHex: "#38e8ff", secondaryHex: "#34e89e", rx: 100, ry: 63, z: -32 },
  { slug: "docaudit-studio", accentHex: "#f455d8", secondaryHex: "#a76bff", rx: 88, ry: 59, z: 32 },
  { slug: "100-projects-student-portal", accentHex: "#34e89e", secondaryHex: "#38e8ff", rx: 103, ry: 64, z: -36 },
  { slug: "auto-qa", accentHex: "#ffd166", secondaryHex: "#ff4769", rx: 90, ry: 61, z: 28 },
  { slug: "school-management-system", accentHex: "#4d8dff", secondaryHex: "#38e8ff", rx: 101, ry: 65, z: -34 },
  { slug: "aica-erp", accentHex: "#ff4769", secondaryHex: "#f455d8", rx: 87, ry: 58, z: 34 },
  { slug: "exampaperpro", accentHex: "#a76bff", secondaryHex: "#38e8ff", rx: 104, ry: 64, z: -38 },
  { slug: "multimodal-google-agent", accentHex: "#ff9233", secondaryHex: "#ff4769", rx: 91, ry: 60, z: 29 },
  { slug: "ptut-lms-attendance", accentHex: "#34e89e", secondaryHex: "#ffd166", rx: 99, ry: 63, z: -30 },
  { slug: "pourify", accentHex: "#38e8ff", secondaryHex: "#4d8dff", rx: 89, ry: 61, z: 33 },
  { slug: "linkedin-content-generator", accentHex: "#ffd166", secondaryHex: "#ff9233", rx: 102, ry: 64, z: -35 },
  { slug: "marketintel-report", accentHex: "#f455d8", secondaryHex: "#4d8dff", rx: 93, ry: 59, z: 26 },
  { slug: "automation-analyzer", accentHex: "#ff4769", secondaryHex: "#a76bff", rx: 98, ry: 62, z: -37 },
  { slug: "aquadrop", accentHex: "#a76bff", secondaryHex: "#34e89e", rx: 95, ry: 60, z: -3 }
];

const RADIAL_META_BY_SLUG = Object.fromEntries(
  RADIAL_SYSTEM_PLAN.map((item, revealOrder) => {
    const isInner = revealOrder < 8;
    const theta = isInner
      ? (revealOrder / 8) * Math.PI * 2 + 0.39
      : (((revealOrder - 8) + 0.5) / 15) * Math.PI * 2 + 0.39;
    const x = round3(UNIVERSE_CENTER_X + Math.cos(theta) * item.rx);
    const y = round3(Math.sin(theta) * item.ry);
    const z = item.z;
    return [
      item.slug,
      {
        revealOrder,
        ringTier: isInner ? "inner" : "outer",
        accentHex: item.accentHex,
        secondaryHex: item.secondaryHex,
        anchor: [x, y, z]
      }
    ];
  })
);

/* -------------------------------------------------------------------------- */
/* Clean Community Label Overrides & Naming Helpers                           */
/* -------------------------------------------------------------------------- */

const COMMUNITY_LABEL_CLEANUPS = {
  "astc-portal": {
    "Lib: PATCH": "Database & Submissions API",
    "Lib: dynamic": "Auth & Session Library",
    "Project Root: Asset encoding": "Brand & Asset Pipeline",
    "Project Root: package.json": "Next.js Runtime Manifest",
    "Project Root: eslintrc.json": "Lint & Quality Config",
    "Project Root: jsconfig.json": "Module Path Config",
    "Project Root: next": "Next.js Server Config",
    "Project Root Module": "PM2 Process Ecosystem"
  },
  "aica-erp": {
    "User": "FastAPI Accounting Routers",
    "LLMProvider": "LLM Provider Router",
    "business_agent.py": "AI Business Agent Core",
    "books.py": "Books & General Ledger Views",
    "app.py": "Cloud Provisioning & App Core",
    "ERPAdapter": "ERP Adapter Interface",
    "store.py": "Cloud Store & Plan Engine",
    "ledger.py": "Double-Entry Ledger Core",
    "memory.py": "Agent Context Memory",
    "engine.py": "Core Execution Engine",
    "accounting.py": "Accounting Narrative Engine",
    "App.tsx": "Desktop Shell & Layout",
    "BooksPage.tsx": "Desktop Books & Ledger UI",
    "ERPNextAdapter": "ERPNext Sync Adapter",
    "api.ts": "Desktop Accounting API Client",
    "models.py": "SQLModel Database Schema",
    "BusinessService": "Domain Business Services",
    "AICA — AI Chartered Accountant": "AICA Architecture & Spec",
    "ChatPage.tsx": "Draft-and-Confirm Agent Chat",
    "CoreEngine": "Event Bus & Core Engine",
    "devDependencies": "Desktop Build Dependencies",
    "compilerOptions": "Desktop TypeScript Config"
  },
  "ptut-guard-ai": {
    "c_0": "Rules & Anomaly Evidence Engine",
    "c_1": "Camera Discovery & Stream Manager",
    "c_2": "FastAPI Routes & App State",
    "c_3": "Stage 1 CV Post-Processing & Tracker",
    "c_4": "Stage 1 Detector & ROI Pipeline",
    "c_5": "SQLite Camera & Incident Store",
    "c_6": "Alert Broadcast & Incident Service",
    "c_7": "Guard Operator Web Console",
    "c_8": "Stage 2 VLM Verifier Engine",
    "c_9": "Polygon Geofence & Dwell Rules",
    "c_10": "PyInstaller Desktop Packager",
    "c_11": "Core Surveillance Pipeline",
    "c_12": "Modal SmolVLM Cloud Verifier"
  },
  "auto-qa": {
    "c_0": "QA Scorecard & Review UI Kit",
    "c_1": "S3 Audio & Runtime Dependencies",
    "c_2": "tRPC Context & Session Auth",
    "c_3": "Workspace Package Manifest",
    "c_4": "Call Router, RBAC & DB Seed",
    "c_5": "App TypeScript Config",
    "c_6": "Drizzle & Build Tooling",
    "c_7": "Node TypeScript Config",
    "c_8": "Server TypeScript Config",
    "c_9": "UI Component Path Registry",
    "c_10": "Database & Build Scripts",
    "c_11": "Review Queue Menu Primitives",
    "c_12": "Vite & Vitest Test Harness",
    "c_13": "Root TypeScript Paths",
    "c_14": "API HTTP Client Wrapper",
    "c_15": "ESLint & Hooks Quality Config",
    "c_16": "Drizzle ORM Schema Config",
    "c_17": "Tailwind Design System Config"
  },
  "super-ai-business-os": {
    "c_0": "AI Brain & Core OS API Routes",
    "c_1": "Analytics Dashboard & App Providers",
    "c_2": "AI Knowledge Base Chat & RAG API",
    "c_3": "Mail-Wise Billing & Email API",
    "c_4": "Geo-Checker Generation & Checkout API",
    "c_5": "Prisma Database Seed & Config",
    "c_6": "Realtime AI Voice Agent (Python)",
    "c_7": "Social Scheduler Dependencies",
    "c_8": "Business OS Core Dependencies",
    "c_9": "Unified AI Chat & Auth Views",
    "c_10": "Geo-Checker Runtime Dependencies",
    "c_11": "Business OS Module Aliases",
    "c_12": "Marketing, Geo & Voice Dashboards",
    "c_13": "Monorepo Service Manifests",
    "c_14": "Billing, Settings & Login Pages",
    "c_15": "Business OS Build Tooling",
    "c_16": "Workspace App Configs",
    "c_17": "Knowledge Base Dependencies"
  }
};

const CONFIG_COMMUNITY_RE =
  /^(package\.json|devDependencies|dependencies|compilerOptions|tsconfig|eslint|postcss|tailwind|components\.json|Next\.js Runtime Manifest|Workspace Package Manifest|NPM Package Dependencies|Node\.js Package Dependencies|Frontend UI Package Dependencies|TypeScript and Build DevDependencies|TypeScript Compiler Configuration|App TypeScript Config|Node TypeScript Config|Server TypeScript Config|Root TypeScript Paths|Desktop Build Dependencies|Desktop TypeScript Config|Desktop Frontend Dependencies|Backend NPM Dependencies|Runtime NPM Dependencies|ESLint and Dev Dependencies|Lint & Quality Config|Module Path Config|Web App Package Dependencies|Remotion Package Dependencies|Web TypeScript Configuration|Remotion TypeScript Configuration|API Service Dependencies|Server Dependencies & Config|Root Workspace Config|Root Composer Dependencies Manifest|Shadcn Component Path Aliases|Social Scheduler Dependencies|Business OS Core Dependencies|Geo-Checker Runtime Dependencies|Business OS Module Aliases|Monorepo Service Manifests|Business OS Build Tooling|Workspace App Configs|Knowledge Base Dependencies|Drizzle & Build Tooling|UI Component Path Registry|Database & Build Scripts|ESLint & Hooks Quality Config|Tailwind Design System Config|Drizzle ORM Schema Config|Package Configuration & Scripts)/i;

function isConfigCommunity(label, files) {
  if (CONFIG_COMMUNITY_RE.test(label)) return true;
  if (files.length > 0 && files.every(f => /(^|\/)(package\.json|tsconfig.*\.json|jsconfig\.json|eslint.*|postcss.*|tailwind.*|components\.json|composer\.json)$/i.test(f))) {
    return true;
  }
  return false;
}

function deriveLabelFromCommunity(slug, rawKey, nodes) {
  const overrides = COMMUNITY_LABEL_CLEANUPS[slug];
  if (overrides && overrides[rawKey]) {
    return sanitizeText(overrides[rawKey]);
  }
  if (!/^c_\d+$/.test(rawKey)) {
    return sanitizeText(rawKey);
  }
  // Automatic clean naming for any unmapped numeric community ID
  const fileCounts = new Map();
  for (const n of nodes) {
    if (n.source_file) {
      const norm = n.source_file.replace(/\\/g, "/");
      fileCounts.set(norm, (fileCounts.get(norm) || 0) + 1);
    }
  }
  const topFile = [...fileCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  if (topFile) {
    const parts = topFile.split("/").filter(Boolean);
    const cleaned = parts
      .filter(p => !["src", "app", "lib", "pages"].includes(p))
      .slice(-2)
      .join(" / ")
      .replace(/\.(tsx|ts|jsx|js|py|rs|php|md|json|html)$/i, "")
      .replace(/[-_]+/g, " ");
    const title = cleaned
      .split(" ")
      .filter(Boolean)
      .map(w => (/^(ai|os|ui|ux|api|db|qa|crm|erp|lms|pdf|csv|ocr|rag|mcp|jwt|s3)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(" ");
    if (title.length >= 3) return sanitizeText(title);
  }
  const topSymbol = nodes.find(n => n.label && n.label.length > 2 && !/^(GET|POST|PUT|DELETE)\(\)$/.test(n.label))?.label;
  return sanitizeText(topSymbol || `Module ${rawKey.replace("c_", "")}`);
}

function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

function cleanFileLabel(filePath) {
  const norm = filePath.replace(/\\/g, "/").replace(/^\.\//, "");
  const parts = norm.split("/").filter(Boolean);
  const meaningful = parts.filter(p => !["src", "app", "apps", "packages"].includes(p));
  const picked = (meaningful.length >= 2 ? meaningful.slice(-2) : parts.slice(-2)).join(" / ");
  const withoutExt = picked.replace(/\.(tsx|ts|jsx|js|py|rs|php|md|json|html|css|yml|yaml|sh|sql)$/i, "");
  const formatted = withoutExt
    .replace(/\[([^\]]+)\]/g, "$1")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return sanitizeText(
    formatted
      .split(" ")
      .map(w => (w === "/" ? "/" : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(" ")
  );
}

const STUDENT_PORTAL_COMMUNITIES = new Set([
  "Student Dashboard & Submissions",
  "Authentication & Validation",
  "Shared Frontend Utilities",
  "SQLite Database Wrapper",
  "Email Notification Service",
  "Switch Requests & Settings",
  "AI Chat Interface",
  "Submission Review & Auditing",
  "Student CSV Import",
  "Auth Portal Pages",
  "Login Page Script",
  "Registration Page Script",
  "Faculty Advisor Persona",
  "PTUT University Branding"
]);

function keepFirstPartyNode(node, filterMode) {
  const sf = (node.source_file || "").replace(/\\/g, "/");
  if (sf.startsWith("vendor/") || (sf.includes("/vendor/") && !sf.includes("tiny-voca"))) return false;
  if (sf.startsWith(".agents/skills/") || sf.includes("/.agents/skills/")) return false;
  if (sf.includes("node_modules/")) return false;
  if (node.community_name && /^(Beautiful Article|Gpt Image 2|Web Video Presentation)/i.test(node.community_name)) {
    return false;
  }

  if (filterMode === "marketintel") {
    return !/(^|\/)(game|bomb)\.html$/i.test(sf);
  }
  if (filterMode === "linkedin") {
    return /linkedin/i.test(sf);
  }
  if (filterMode === "student-portal") {
    if (STUDENT_PORTAL_COMMUNITIES.has(node.community_name)) return true;
    return /student|auth|login|register|common\.js|database\.js|emailService|auditService/i.test(sf);
  }
  return true;
}

function loadFilteredGraph(jsonFileName, filterMode) {
  const fullPath = path.join(SOURCE_DIR, jsonFileName);
  const raw = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  const allNodes = raw.nodes || [];
  const allLinks = raw.links || raw.edges || [];

  // Pass 1: filter by path / slice
  const pass1 = allNodes.filter(n => keepFirstPartyNode(n, filterMode));
  const pass1Ids = new Set(pass1.map(n => n.id));
  const hasFileIds = new Set(pass1.filter(n => n.source_file && n.source_file.trim() !== "").map(n => n.id));

  // Keep no-file external/reference nodes ONLY if linked to at least one kept node with a real source_file
  const linkedToRealFile = new Set();
  for (const l of allLinks) {
    if (!pass1Ids.has(l.source) || !pass1Ids.has(l.target)) continue;
    if (hasFileIds.has(l.source)) linkedToRealFile.add(l.target);
    if (hasFileIds.has(l.target)) linkedToRealFile.add(l.source);
  }

  const keptNodes = pass1.filter(n => hasFileIds.has(n.id) || linkedToRealFile.has(n.id));
  const keptIds = new Set(keptNodes.map(n => n.id));
  const keptLinks = allLinks.filter(l => keptIds.has(l.source) && keptIds.has(l.target));

  const filesSet = new Set(keptNodes.map(n => n.source_file).filter(Boolean));
  const commSet = new Set(keptNodes.map(n => n.community_name || `c_${n.community}`));

  return {
    rawStats: {
      nodes: allNodes.length,
      links: allLinks.length,
      communities: new Set(allNodes.map(n => n.community_name || `c_${n.community}`)).size,
      files: new Set(allNodes.map(n => n.source_file).filter(Boolean)).size
    },
    stats: {
      nodes: keptNodes.length,
      links: keptLinks.length,
      communities: commSet.size,
      files: filesSet.size
    },
    nodes: keptNodes,
    links: keptLinks
  };
}

function extractDirPath(sourceFile) {
  const norm = String(sourceFile || "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .trim();
  if (!norm) return "(root)";
  const parts = norm.split("/").filter(Boolean);
  if (parts.length <= 1) return "(root)";
  const dirParts = parts.slice(0, -1);
  return sanitizeText(dirParts.slice(0, 3).join("/"));
}

const ENTRYPOINT_PRIORITY_RE =
  /(^|\/)(app\.py|main\.py|server\.(js|ts)|index\.(ts|js|php|html)|main\.(ts|tsx|rs)|app\.module\.ts|App\.tsx|app\/page\.(js|tsx)|public\/index\.php|README\.md)$/i;

const NOISY_SYMBOL_RE =
  /^(Props|Options|State|Callback|default|index|dependencies|devDependencies|scripts|compilerOptions|GET\(\)|POST\(\)|PUT\(\)|DELETE\(\)|PATCH\(\))$/;

function extractTopSymbols(nodesInFile, degreeMap, sf) {
  const baseName = path.basename(sf).replace(/\.[^.]+$/, "").toLowerCase();
  const seen = new Set();
  const scored = [];
  for (const n of nodesInFile) {
    let lbl = sanitizeText(n.label || "");
    if (!lbl || lbl.length < 2) continue;
    if (lbl.toLowerCase() === path.basename(sf).toLowerCase()) continue;
    if (lbl.toLowerCase() === baseName) continue;
    if (NOISY_SYMBOL_RE.test(lbl)) continue;
    if (lbl.startsWith(".") && sf) {
      const prefix = baseName.charAt(0).toUpperCase() + baseName.slice(1);
      lbl = sanitizeText(`${prefix}${lbl}`);
    }
    if (lbl.length > 44) lbl = `${lbl.slice(0, 41)}...`;
    if (seen.has(lbl)) continue;
    seen.add(lbl);
    const deg = degreeMap.get(n.id) || 0;
    const classBonus = n._callable_class ? 4 : n._callable ? 2 : 0;
    scored.push({ label: lbl, score: deg * 2 + classBonus });
  }
  scored.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
  return scored.slice(0, 2).map(s => s.label);
}

/* Legacy Primary Modules button IDs for the 8 flagship case study pages */
const LEGACY_CASE_MODULE_TARGETS = {
  "astc-portal": [
    { starId: "astc-portal-detail-s0", file: "lib/db.js" },
    { starId: "astc-portal-detail-s1", file: "lib/api.js" },
    { starId: "astc-portal-detail-s2", file: "lib/auth.js" },
    { starId: "astc-portal-detail-s3", file: "lib/student-auth.js" },
    { starId: "astc-portal-detail-s4", file: "app/admin/behaviour.js" }
  ],
  "axovion-crm": [
    { starId: "axovion-crm-detail-s0", file: "frontend/src/types/index.ts" },
    { starId: "axovion-crm-detail-s1", file: "src/chat/providers/vector.service.ts" },
    { starId: "axovion-crm-detail-s3", file: "src/broadcast/broadcast.service.ts" },
    { starId: "axovion-crm-detail-s4", file: "src/auth/roles.guard.ts" },
    { starId: "axovion-crm-detail-s5", file: "src/voice/voice.gateway.ts" }
  ],
  "guidelens": [
    { starId: "guidelens-detail-s0", file: "apps/desktop/src/lib/ipc.ts" },
    { starId: "guidelens-detail-s3", file: "apps/desktop/src-tauri/src/db/mod.rs" },
    { starId: "guidelens-detail-s5", file: "apps/desktop/src-tauri/src/brain/commands.rs" },
    { starId: "guidelens-detail-s6", file: "services/cloud/app/groq_service.py" },
    { starId: "guidelens-detail-s16", file: "apps/desktop/src-tauri/src/bridge/mod.rs" }
  ],
  "n8n-automation-suite": [
    { starId: "n8n-automation-suite-detail-s0", file: "app.js" },
    { starId: "n8n-automation-suite-detail-s2", file: "graphify-out/converted/linkedin_content_pipeline_c58f51cf.md", labelMatch: "LinkedIn Content Pipeline" },
    { starId: "n8n-automation-suite-detail-s6", file: "README.md", labelMatch: "Primary AI Agent (Llama 4 Scout)" },
    { starId: "n8n-automation-suite-detail-s12", file: "index.html" },
    { starId: "n8n-automation-suite-detail-s37", file: "README.md", labelMatch: "Google Calendar Tools (4x)" }
  ],
  "ptut-100-projects": [
    { starId: "ptut-100-projects-detail-s0", file: "public/js/admin/dashboard.js" },
    { starId: "ptut-100-projects-detail-s1", file: "src/controllers/studentController.js" },
    { starId: "ptut-100-projects-detail-s2", file: "src/db/database.js" },
    { starId: "ptut-100-projects-detail-s4", file: "public/js/student/dashboard.js" },
    { starId: "ptut-100-projects-detail-s14", file: "src/services/pdfService.js" }
  ],
  "ptut-guard-ai": [
    { starId: "ptut-guard-ai-detail-s0", file: "backend/routes.py" },
    { starId: "ptut-guard-ai-detail-s1", file: "app.py" },
    { starId: "ptut-guard-ai-detail-s4", file: "camera_engine/discovery.py" },
    { starId: "ptut-guard-ai-detail-s10", file: "models/stage2_vlm.py", labelMatch: "VLMVerifier" },
    { starId: "ptut-guard-ai-detail-s11", file: "services/rules_engine.py" }
  ],
  "sited-2027": [
    { starId: "sited-2027-detail-s1", file: "lib/pdfGenerator.js" },
    { starId: "sited-2027-detail-s2", file: "routes/staff.js" },
    { starId: "sited-2027-detail-s3", file: "lib/mailer.js" },
    { starId: "sited-2027-detail-s4", file: "test/e2e/tier2-boundaries/auth-boundaries.test.js" },
    { starId: "sited-2027-detail-s6", file: "lib/ai/fallbackManager.js" }
  ],
  "taxflow-ai": [
    { starId: "taxflow-ai-detail-s0", file: "texflow-ai/src/components/ui.tsx" },
    { starId: "taxflow-ai-detail-s1", file: "texflow-ai/src/lib/auth/session.ts" },
    { starId: "taxflow-ai-detail-s2", file: "texflow-ai/src/lib/ledger/service.ts" },
    { starId: "taxflow-ai-detail-s3", file: "texflow-ai/src/lib/copilot/tools.ts" },
    { starId: "taxflow-ai-detail-s6", file: "texflow-ai/src/lib/ingest/pipeline.ts" }
  ]
};

function buildHierarchyGraphData(spec, graph, options = {}) {
  const {
    maxFiles = 220,
    maxSymbols = 0,
    maxDepEdges = 240,
    targetRadius = clamp(8.0 + Math.sqrt(Math.max(1, graph.stats.files)) * 0.72, 8.0, 17.0),
    seedSuffix = "universe",
    applyLegacyCaseIds = false
  } = options;

  const slug = spec.slug;
  const rng = mulberry32(hashString(`${slug}:${seedSuffix}`));

  // Compute node degree & map nodes by source_file
  const nodeDegree = new Map();
  const nodeById = new Map();
  for (const n of graph.nodes) {
    nodeById.set(n.id, n);
  }
  for (const l of graph.links) {
    nodeDegree.set(l.source, (nodeDegree.get(l.source) || 0) + 1);
    nodeDegree.set(l.target, (nodeDegree.get(l.target) || 0) + 1);
  }

  const fileMap = new Map();
  for (const n of graph.nodes) {
    const sf = (n.source_file || "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
    if (!sf) continue;
    if (!fileMap.has(sf)) {
      fileMap.set(sf, {
        file: sf,
        dir: extractDirPath(sf),
        nodes: [],
        crossDeg: 0,
        isConfig: /(^|\/)(package\.json|tsconfig.*\.json|jsconfig\.json|eslint.*|postcss.*|tailwind.*|components\.json|composer\.json)$/i.test(sf)
      });
    }
    fileMap.get(sf).nodes.push(n);
  }

  // Roll up real Graphify links across files and across directories
  const f2fCounts = new Map();
  const d2dCounts = new Map();
  for (const l of graph.links) {
    const a = nodeById.get(l.source);
    const b = nodeById.get(l.target);
    if (!a || !b) continue;
    const fA = (a.source_file || "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
    const fB = (b.source_file || "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
    if (!fA || !fB || fA === fB) continue;
    const w = l.weight || 1;
    const fKey = fA < fB ? `${fA}|||${fB}` : `${fB}|||${fA}`;
    f2fCounts.set(fKey, (f2fCounts.get(fKey) || 0) + w);
    const recA = fileMap.get(fA);
    const recB = fileMap.get(fB);
    if (recA) recA.crossDeg += 1;
    if (recB) recB.crossDeg += 1;

    if (recA && recB && recA.dir !== recB.dir) {
      const dKey = recA.dir < recB.dir ? `${recA.dir}|||${recB.dir}` : `${recB.dir}|||${recA.dir}`;
      d2dCounts.set(dKey, (d2dCounts.get(dKey) || 0) + w);
    }
  }

  // Group files into directories
  const dirMap = new Map();
  for (const fRec of fileMap.values()) {
    if (!dirMap.has(fRec.dir)) {
      dirMap.set(fRec.dir, {
        dir: fRec.dir,
        files: [],
        nodeCount: 0,
        crossDeg: 0,
        isConfig: true
      });
    }
    const dRec = dirMap.get(fRec.dir);
    dRec.files.push(fRec);
    dRec.nodeCount += fRec.nodes.length;
    dRec.crossDeg += fRec.crossDeg;
    if (!fRec.isConfig) dRec.isConfig = false;
  }

  const allFiles = [...fileMap.values()].sort(
    (a, b) =>
      (b.isConfig ? 0.2 : 1) * (b.crossDeg * 2 + b.nodes.length) -
        (a.isConfig ? 0.2 : 1) * (a.crossDeg * 2 + a.nodes.length) || a.file.localeCompare(b.file)
  );

  // Pick topEntryFile cleanly
  const topEntryCandidate =
    [...allFiles].sort((a, b) => {
      const aP = ENTRYPOINT_PRIORITY_RE.test(a.file) ? 100 : 0;
      const bP = ENTRYPOINT_PRIORITY_RE.test(b.file) ? 100 : 0;
      const aScore = aP + (a.isConfig ? -50 : 0) + a.crossDeg * 2 + a.nodes.length;
      const bScore = bP + (b.isConfig ? -50 : 0) + b.crossDeg * 2 + b.nodes.length;
      return bScore - aScore || a.file.localeCompare(b.file);
    })[0]?.file || "";

  const dirEntries = [...dirMap.values()].sort(
    (a, b) =>
      (b.isConfig ? 0.25 : 1) * (b.files.length * 3 + Math.log1p(b.nodeCount) * 2 + b.crossDeg * 0.2) -
        (a.isConfig ? 0.25 : 1) * (a.files.length * 3 + Math.log1p(a.nodeCount) * 2 + a.crossDeg * 0.2) ||
      a.dir.localeCompare(b.dir)
  );

  const stars = [];
  const edges = [];

  // Node 0: Repository Planetary Core at (0, 0, 0)
  stars.push({
    id: `${slug}-repo`,
    kind: "repo",
    label: sanitizeText(spec.name),
    dir: ".",
    dirId: null,
    x: 0,
    y: 0,
    z: 0,
    weight: 1.0,
    file: topEntryCandidate,
    nodeCount: graph.stats.nodes,
    dirCount: dirEntries.length,
    fileCount: graph.stats.files,
    linkCount: graph.stats.links
  });

  // Directory Satellites (kind: "dir") on inclined 3D orbital shells
  const D = dirEntries.length;
  const dirMinR = Math.min(4.2, targetRadius * 0.44);
  const dirMaxR = targetRadius * 0.68;
  const maxDirMetric = Math.max(1, ...dirEntries.map(d => d.nodeCount + d.files.length * 2));
  const dirIndexByPath = new Map();
  const dirPositions = [];
  const hashAngleOffset = ((hashString(slug) % 360) * Math.PI) / 180;

  for (let dIdx = 0; dIdx < D; dIdx++) {
    const dRec = dirEntries[dIdx];
    const starIdx = stars.length;
    dirIndexByPath.set(dRec.dir, starIdx);

    const orbitRadius =
      D === 1
        ? 4.2
        : clamp(
            dirMinR + ((dIdx + 0.5) / D) * (dirMaxR - dirMinR) + (rng() - 0.5) * 0.65,
            3.6,
            targetRadius * 0.70
          );
    const orbitAngle = (dIdx * 2.39996323 + hashAngleOffset) % (Math.PI * 2);
    const orbitTilt = (dIdx % 2 === 0 ? 1 : -1) * (0.24 + rng() * 0.56);
    const orbitSpeed = ((dIdx % 2 === 0 ? 1 : -1) * (0.042 + rng() * 0.048)) / (1 + orbitRadius * 0.06);

    const dx = orbitRadius * Math.cos(orbitAngle);
    const flatY = orbitRadius * Math.sin(orbitAngle);
    const dy = flatY * Math.cos(orbitTilt);
    const dz = flatY * Math.sin(orbitTilt);

    const topFileInDir =
      [...dRec.files].sort((a, b) => b.crossDeg * 2 + b.nodes.length - (a.crossDeg * 2 + a.nodes.length))[0]?.file || "";

    const dirWeight = clamp(
      0.44 + 0.40 * (Math.log1p(dRec.nodeCount + dRec.files.length * 2) / Math.log1p(maxDirMetric)),
      0.44,
      0.84
    );

    const dirId = `${slug}-dir-${dIdx}`;
    stars.push({
      id: dirId,
      kind: "dir",
      label: sanitizeText(dRec.dir),
      dir: sanitizeText(dRec.dir),
      dirId,
      parentIdx: 0,
      orbitRadius: round3(orbitRadius),
      orbitAngle: round3(orbitAngle),
      orbitTilt: round3(orbitTilt),
      orbitSpeed: round3(orbitSpeed),
      x: round3(dx),
      y: round3(dy),
      z: round3(dz),
      weight: round3(dirWeight),
      file: topFileInDir,
      fileCount: dRec.files.length,
      nodeCount: dRec.nodeCount
    });
    dirPositions[starIdx] = { x: dx, y: dy, z: dz };

    // Structural hierarchy edge: repo -> dir
    const hStrength = round3(clamp(0.48 + dRec.files.length * 0.03, 0.48, 0.94));
    edges.push([0, starIdx, hStrength, 0]);
  }

  // Source File Stars (kind: "file") clustered around parentDirIdx
  const keptFiles = allFiles.slice(0, maxFiles);
  const maxFileMetric = Math.max(1, ...keptFiles.map(f => f.nodes.length + f.crossDeg));
  const filesByDir = new Map();
  for (const fRec of keptFiles) {
    if (!filesByDir.has(fRec.dir)) filesByDir.set(fRec.dir, []);
    filesByDir.get(fRec.dir).push(fRec);
  }

  const filePos = [];
  const fileIndexByPath = new Map();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const fileEntries = [];

  for (let fIdx = 0; fIdx < keptFiles.length; fIdx++) {
    const fRec = keptFiles[fIdx];
    const parentIdx = dirIndexByPath.get(fRec.dir);
    const parentPos = dirPositions[parentIdx] || { x: 0, y: 0, z: 0 };
    const siblings = filesByDir.get(fRec.dir) || [fRec];
    const sibIdx = siblings.indexOf(fRec);
    const K = siblings.length;

    const pLen = Math.hypot(parentPos.x, parentPos.y, parentPos.z) || 1;
    const ux = parentPos.x / pLen;
    const uy = parentPos.y / pLen;
    const uz = parentPos.z / pLen;

    const yUnit = K === 1 ? 0.25 : 1 - (sibIdx / Math.max(1, K - 1)) * 2;
    const rUnit = Math.sqrt(Math.max(0, 1 - yUnit * yUnit));
    const theta = goldenAngle * sibIdx + (rng() - 0.5) * 0.4;
    const localR = clamp(0.95 + Math.sqrt(K) * 0.44, 1.0, 3.4) * (0.65 + 0.35 * rng());

    // Bias slightly outward from planet center so files form natural halo wings
    let fx = parentPos.x + Math.cos(theta) * rUnit * localR + ux * 0.65;
    let fy = parentPos.y + yUnit * localR + uy * 0.65;
    let fz = parentPos.z + Math.sin(theta) * rUnit * localR * 0.78 + uz * 0.45;

    // Keep safely clear of planet core and within targetRadius
    const distFromCore = Math.hypot(fx, fy, fz);
    if (distFromCore < 2.2) {
      const push = 2.2 / Math.max(0.01, distFromCore);
      fx *= push;
      fy *= push;
      fz *= push;
    } else if (distFromCore > targetRadius) {
      const pull = targetRadius / distFromCore;
      fx *= pull;
      fy *= pull;
      fz *= pull;
    }

    const starIdx = stars.length;
    fileIndexByPath.set(fRec.file, starIdx);
    filePos.push({ starIdx, parentIdx, x: fx, y: fy, z: fz });
    fileEntries.push({ fRec, starIdx, parentIdx });

    const topSyms = extractTopSymbols(fRec.nodes, nodeDegree, fRec.file);
    const fWeight = clamp(
      0.18 + 0.34 * (Math.log1p(fRec.nodes.length + fRec.crossDeg) / Math.log1p(maxFileMetric)),
      0.18,
      0.52
    );

    stars.push({
      id: `${slug}-file-${fIdx}`,
      kind: "file",
      label: cleanFileLabel(fRec.file),
      dir: sanitizeText(fRec.dir),
      dirId: stars[parentIdx]?.id || null,
      parentIdx,
      file: fRec.file,
      symbols: topSyms,
      orbitRadius: 0,
      orbitSpeed: round3((fIdx % 2 === 0 ? 1 : -1) * (0.065 + rng() * 0.085)),
      x: round3(fx),
      y: round3(fy),
      z: round3(fz),
      weight: round3(fWeight),
      nodeCount: fRec.nodes.length
    });
  }

  // Lightweight seeded 3D spring relaxation for file stars around their parentDir + real file-to-file links
  const fileEdgesForSpring = [];
  for (const [fKey, count] of f2fCounts.entries()) {
    const [fA, fB] = fKey.split("|||");
    const u = fileIndexByPath.get(fA);
    const v = fileIndexByPath.get(fB);
    if (u !== undefined && v !== undefined) {
      fileEdgesForSpring.push([u - (1 + D), v - (1 + D), Math.min(1, Math.log1p(count) / 3)]);
    }
  }

  const F = filePos.length;
  if (F > 1) {
    const fStart = 1 + D;
    for (let iter = 0; iter < 42; iter++) {
      const forces = filePos.map(() => ({ x: 0, y: 0, z: 0 }));
      // Parent directory tether
      for (let i = 0; i < F; i++) {
        const fp = filePos[i];
        const par = dirPositions[fp.parentIdx];
        const dx = par.x - fp.x;
        const dy = par.y - fp.y;
        const dz = par.z - fp.z;
        const d = Math.hypot(dx, dy, dz) || 0.001;
        const rest = 1.65;
        const pull = (d - rest) * 0.24;
        forces[i].x += (dx / d) * pull;
        forces[i].y += (dy / d) * pull;
        forces[i].z += (dz / d) * pull;
      }
      // File-to-file real dependency pull
      for (const [a, b, str] of fileEdgesForSpring) {
        const dx = filePos[b].x - filePos[a].x;
        const dy = filePos[b].y - filePos[a].y;
        const dz = filePos[b].z - filePos[a].z;
        const d = Math.hypot(dx, dy, dz) || 0.001;
        if (d > 1.4) {
          const att = (d - 1.4) * (0.045 * str);
          forces[a].x += (dx / d) * att;
          forces[a].y += (dy / d) * att;
          forces[a].z += (dz / d) * att;
          forces[b].x -= (dx / d) * att;
          forces[b].y -= (dy / d) * att;
          forces[b].z -= (dz / d) * att;
        }
      }
      // Short-range pairwise separation so no two file stars overlap
      for (let i = 0; i < F; i++) {
        for (let j = i + 1; j < F; j++) {
          const dx = filePos[i].x - filePos[j].x;
          const dy = filePos[i].y - filePos[j].y;
          const dz = filePos[i].z - filePos[j].z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 0.9 && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const rep = (0.9 - d) * 0.28;
            forces[i].x += (dx / d) * rep;
            forces[i].y += (dy / d) * rep;
            forces[i].z += (dz / d) * rep;
            forces[j].x -= (dx / d) * rep;
            forces[j].y -= (dy / d) * rep;
            forces[j].z -= (dz / d) * rep;
          }
        }
      }
      const stepScale = 0.45 * (1 - iter / 50);
      for (let i = 0; i < F; i++) {
        const fp = filePos[i];
        fp.x += clamp(forces[i].x * stepScale, -0.5, 0.5);
        fp.y += clamp(forces[i].y * stepScale, -0.5, 0.5);
        fp.z += clamp(forces[i].z * stepScale, -0.5, 0.5);
        const r = Math.hypot(fp.x, fp.y, fp.z);
        if (r < 2.2 && r > 0.001) {
          const s = 2.2 / r;
          fp.x *= s;
          fp.y *= s;
          fp.z *= s;
        } else if (r > targetRadius) {
          const s = targetRadius / r;
          fp.x *= s;
          fp.y *= s;
          fp.z *= s;
        }
      }
    }

    for (let i = 0; i < F; i++) {
      const fp = filePos[i];
      const star = stars[fStart + i];
      const par = dirPositions[fp.parentIdx];
      star.x = round3(fp.x);
      star.y = round3(fp.y);
      star.z = round3(fp.z);
      star.orbitRadius = round3(Math.hypot(fp.x - par.x, fp.y - par.y, fp.z - par.z));
      const hStr = round3(clamp(0.34 + star.nodeCount * 0.02, 0.34, 0.78));
      edges.push([fp.parentIdx, fp.starIdx, hStr, 0]);
    }
  }

  // Optional top Symbol Nodes (kind: "symbol") for detailed per-project constellations
  const symbolIndexByNodeId = new Map();
  let symbolCount = 0;
  if (maxSymbols > 0) {
    const budget = Math.max(0, maxSymbols - stars.length);
    if (budget > 0) {
      // Gather candidate symbols per file, sorted by degree
      const perFileCandidates = [];
      for (const { fRec, starIdx } of fileEntries) {
        const list = [];
        const seenLbl = new Set();
        for (const n of fRec.nodes) {
          let lbl = sanitizeText(n.label || "");
          if (!lbl || lbl.length < 2) continue;
          if (NOISY_SYMBOL_RE.test(lbl)) continue;
          if (lbl.startsWith(".")) {
            const base = path.basename(fRec.file).replace(/\.[^.]+$/, "");
            lbl = sanitizeText(`${base.charAt(0).toUpperCase() + base.slice(1)}${lbl}`);
          }
          if (lbl.length > 52) lbl = `${lbl.slice(0, 49)}...`;
          if (seenLbl.has(lbl)) continue;
          seenLbl.add(lbl);
          const deg = nodeDegree.get(n.id) || 0;
          const bonus = n._callable_class ? 4 : n._callable ? 2 : 0;
          list.push({ node: n, label: lbl, fileStarIdx: starIdx, dir: fRec.dir, file: fRec.file, score: deg * 2 + bonus });
        }
        list.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
        if (list.length) perFileCandidates.push(list);
      }

      // Round-robin pick across files so broad codebase coverage is preserved up to budget
      const picked = [];
      let round = 0;
      while (picked.length < budget) {
        let addedInRound = false;
        for (const list of perFileCandidates) {
          if (round < list.length) {
            picked.push(list[round]);
            addedInRound = true;
            if (picked.length >= budget) break;
          }
        }
        if (!addedInRound) break;
        round++;
      }

      const maxSymScore = Math.max(1, ...picked.map(p => p.score));
      for (let sIdx = 0; sIdx < picked.length; sIdx++) {
        const item = picked[sIdx];
        const parentFile = stars[item.fileStarIdx];
        const symStarIdx = stars.length;
        symbolIndexByNodeId.set(item.node.id, symStarIdx);

        const yUnit = 1 - ((sIdx % 7) / 6) * 2;
        const rUnit = Math.sqrt(Math.max(0, 1 - yUnit * yUnit));
        const theta = goldenAngle * sIdx;
        const dist = 0.45 + 0.65 * rng();
        const sx = clamp(parentFile.x + Math.cos(theta) * rUnit * dist, -targetRadius * 1.05, targetRadius * 1.05);
        const sy = clamp(parentFile.y + yUnit * dist, -targetRadius * 1.05, targetRadius * 1.05);
        const sz = clamp(parentFile.z + Math.sin(theta) * rUnit * dist * 0.75, -targetRadius * 1.05, targetRadius * 1.05);
        const symWeight = clamp(0.14 + 0.16 * (item.score / maxSymScore), 0.14, 0.30);

        stars.push({
          id: `${slug}-sym-${sIdx}`,
          kind: "symbol",
          label: item.label,
          dir: sanitizeText(item.dir),
          dirId: parentFile?.dirId || null,
          parentIdx: item.fileStarIdx,
          file: item.file,
          x: round3(sx),
          y: round3(sy),
          z: round3(sz),
          weight: round3(symWeight),
          nodeCount: 1
        });
        edges.push([item.fileStarIdx, symStarIdx, 0.28, 0]);
        symbolCount++;
      }
    }
  }

  // Real Graphify Code Dependency Edges (edgeKind: 1)
  const dirEdgesRaw = [];
  for (const [dKey, count] of d2dCounts.entries()) {
    const [dA, dB] = dKey.split("|||");
    const u = dirIndexByPath.get(dA);
    const v = dirIndexByPath.get(dB);
    if (u !== undefined && v !== undefined && u !== v) {
      dirEdgesRaw.push([u, v, count]);
    }
  }
  dirEdgesRaw.sort((a, b) => b[2] - a[2]);

  const fileEdgesRaw = [];
  for (const [fKey, count] of f2fCounts.entries()) {
    const [fA, fB] = fKey.split("|||");
    const u = fileIndexByPath.get(fA);
    const v = fileIndexByPath.get(fB);
    if (u !== undefined && v !== undefined && u !== v) {
      fileEdgesRaw.push([u, v, count]);
    }
  }
  fileEdgesRaw.sort((a, b) => b[2] - a[2]);

  const symEdgesRaw = [];
  if (symbolIndexByNodeId.size > 0) {
    const seenSymPair = new Set();
    for (const l of graph.links) {
      const u = symbolIndexByNodeId.get(l.source);
      const v = symbolIndexByNodeId.get(l.target);
      if (u === undefined || v === undefined || u === v) continue;
      const a = Math.min(u, v);
      const b = Math.max(u, v);
      const key = `${a}:${b}`;
      if (seenSymPair.has(key)) continue;
      seenSymPair.add(key);
      symEdgesRaw.push([a, b, l.weight || 1]);
    }
  }

  const keptDepEdges = [];
  const usedPairs = new Set();
  for (const [u, v] of edges) {
    usedPairs.add(u < v ? `${u}:${v}` : `${v}:${u}`);
  }

  const maxRawDep = Math.max(
    1,
    dirEdgesRaw[0]?.[2] || 1,
    fileEdgesRaw[0]?.[2] || 1
  );

  // Reserve up to 48 top inter-directory dependency links
  const dirLimit = Math.min(48, Math.floor(maxDepEdges * 0.25), dirEdgesRaw.length);
  for (let i = 0; i < dirLimit; i++) {
    const [u, v, cnt] = dirEdgesRaw[i];
    const key = u < v ? `${u}:${v}` : `${v}:${u}`;
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);
    const str = round3(clamp(0.26 + 0.74 * (Math.log1p(cnt) / Math.log1p(maxRawDep)), 0.26, 1.0));
    keptDepEdges.push([u, v, str, 1]);
  }

  // Pass 1 for file edges: give every connected file at least 1 top dependency edge if budget permits
  const connectedFileSeen = new Set();
  for (const [u, v, cnt] of fileEdgesRaw) {
    if (keptDepEdges.length >= maxDepEdges) break;
    if (connectedFileSeen.has(u) && connectedFileSeen.has(v)) continue;
    const key = u < v ? `${u}:${v}` : `${v}:${u}`;
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);
    connectedFileSeen.add(u);
    connectedFileSeen.add(v);
    const str = round3(clamp(0.22 + 0.78 * (Math.log1p(cnt) / Math.log1p(maxRawDep)), 0.22, 1.0));
    keptDepEdges.push([u, v, str, 1]);
  }

  // Pass 2: fill remaining budget with strongest remaining file-to-file dependency links
  for (const [u, v, cnt] of fileEdgesRaw) {
    if (keptDepEdges.length >= maxDepEdges) break;
    const key = u < v ? `${u}:${v}` : `${v}:${u}`;
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);
    const str = round3(clamp(0.22 + 0.78 * (Math.log1p(cnt) / Math.log1p(maxRawDep)), 0.22, 1.0));
    keptDepEdges.push([u, v, str, 1]);
  }

  // Pass 3 (detailed constellations): fill remaining budget with symbol-to-symbol real links
  for (const [u, v, cnt] of symEdgesRaw) {
    if (keptDepEdges.length >= maxDepEdges) break;
    const key = u < v ? `${u}:${v}` : `${v}:${u}`;
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);
    const str = round3(clamp(0.20 + 0.60 * Math.min(1, cnt), 0.20, 0.85));
    keptDepEdges.push([u, v, str, 1]);
  }

  const hierarchyEdgeCount = edges.length;
  const dependencyEdgeCount = keptDepEdges.length;
  edges.push(...keptDepEdges);

  // Preserve 100% compatibility with existing 8 flagship case-study Primary Modules buttons
  if (applyLegacyCaseIds && LEGACY_CASE_MODULE_TARGETS[slug]) {
    for (const target of LEGACY_CASE_MODULE_TARGETS[slug]) {
      let match = null;
      if (target.labelMatch) {
        match = stars.find(s => s.kind === "symbol" && s.label === target.labelMatch && s.file === target.file);
      }
      if (!match) {
        match = stars.find(s => s.kind === "file" && s.file === target.file);
      }
      if (!match) {
        match = stars.find(s => s.file === target.file);
      }
      if (match) {
        match.id = target.starId;
      }
    }
  }

  return {
    solarRadius: round3(targetRadius),
    counts: {
      dirs: D,
      files: keptFiles.length,
      symbols: symbolCount,
      hierarchyEdges: hierarchyEdgeCount,
      dependencyEdges: dependencyEdgeCount
    },
    stars,
    edges
  };
}

function buildDetailedHierarchyConstellation(spec, graph) {
  const res = buildHierarchyGraphData(spec, graph, {
    maxFiles: 220,
    maxSymbols: 280,
    maxDepEdges: 320,
    targetRadius: clamp(8.5 + Math.sqrt(Math.max(1, graph.stats.files)) * 0.55, 8.5, 14.5),
    seedSuffix: "detail",
    applyLegacyCaseIds: true
  });
  return {
    granularity: "hierarchy",
    ...res
  };
}

function rotateDiskXY(px, py, pz, tiltX, tiltY) {
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const y1 = py * cosX - pz * sinX;
  const z1 = py * sinX + pz * cosX;
  const cosY = Math.cos(tiltY);
  const sinY = Math.sin(tiltY);
  const x2 = px * cosY + z1 * sinY;
  const z2 = -px * sinY + z1 * cosY;
  return { x: x2, y: y1, z: z2 };
}

function buildRadialUniverseConstellation(spec, detailRes, radialMeta, graph) {
  const rng = mulberry32(hashString(`${spec.slug}:radial-v4`));
  const starsIn = detailRes.stars;
  const edgesIn = detailRes.edges;
  const stats = graph.stats;

  const minLog = Math.log2(18);
  const maxLog = Math.log2(2996);
  const normLog = clamp((Math.log2(Math.max(18, stats.nodes)) - minLog) / (maxLog - minLog), 0, 1);
  const planetRadius = round3(3.3 + normLog * 1.7);
  const solarRadius = round3(clamp(13.5 + normLog * 8.5, 13.5, 22.0));

  const dirIndices = [];
  const fileIndices = [];
  const symIndices = [];
  for (let i = 0; i < starsIn.length; i++) {
    const k = starsIn[i].kind;
    if (k === "dir") dirIndices.push(i);
    else if (k === "file") fileIndices.push(i);
    else if (k === "symbol") symIndices.push(i);
  }

  const D = dirIndices.length;
  const ringCount = D >= 10 ? 7 : D >= 5 ? 6 : 5;
  const ringStart = planetRadius * 1.48;
  const ringRadii = [];
  for (let k = 0; k < ringCount; k++) {
    const t = k / (ringCount - 1);
    ringRadii.push(round3(ringStart + t * (solarRadius - ringStart)));
  }

  const hashOffset = ((hashString(spec.slug) % 360) * Math.PI) / 180;
  const tiltSignX = rng() < 0.5 ? -1 : 1;
  const tiltSignY = rng() < 0.5 ? -1 : 1;
  const diskTiltX = round3(tiltSignX * (0.14 + rng() * 0.21));
  const diskTiltY = round3(tiltSignY * (0.14 + rng() * 0.21));

  const outStars = new Array(starsIn.length);
  const dirOrbitInfo = new Map();
  const dirAngleByPath = new Map();
  const fileRadialInfo = new Map();

  // Tier 1: Planet Core at local (0, 0, 0)
  const s0 = starsIn[0];
  outStars[0] = {
    id: s0.id,
    kind: "repo",
    label: s0.label,
    dir: ".",
    dirId: null,
    file: s0.file,
    x: 0,
    y: 0,
    z: 0,
    weight: 1.0,
    nodeCount: s0.nodeCount,
    dirCount: s0.dirCount,
    fileCount: s0.fileCount,
    linkCount: s0.linkCount
  };

  // Tier 2: Orbiting Directory Moons snapped cleanly onto the 5-7 concentric XY orbital rings
  for (let dPos = 0; dPos < D; dPos++) {
    const idx = dirIndices[dPos];
    const s = starsIn[idx];
    const orbitRingIdx = dPos % ringRadii.length;
    const orbitRadius = ringRadii[orbitRingIdx];
    const orbitAngle = round3((dPos * 2.39996323 + hashOffset) % (Math.PI * 2));
    const orbitSpeed = round3(clamp(0.12 + rng() * 0.26, 0.12, 0.38));
    const orbitTiltX = round3(-0.08 + rng() * 0.16);
    const orbitTiltZ = round3(-0.08 + rng() * 0.16);

    const p = rotateDiskXY(
      orbitRadius * Math.cos(orbitAngle),
      orbitRadius * Math.sin(orbitAngle),
      0,
      diskTiltX,
      diskTiltY
    );

    dirOrbitInfo.set(idx, { orbitRadius, orbitRingIdx, orbitAngle, orbitTiltX, orbitTiltZ });
    if (s.dir) {
      dirAngleByPath.set(s.dir, { orbitAngle, orbitRingIdx });
    }
    outStars[idx] = {
      id: s.id,
      kind: "dir",
      label: s.label,
      dir: s.dir,
      dirId: s.id,
      file: s.file,
      x: round3(p.x),
      y: round3(p.y),
      z: round3(p.z),
      weight: s.weight,
      nodeCount: s.nodeCount,
      fileCount: s.fileCount,
      orbitRingIdx,
      orbitRadius,
      orbitAngle,
      orbitSpeed,
      orbitTiltX,
      orbitTiltZ
    };
  }

  // Group files by parent directory to fan spiral arms around each dir sector
  const filesByDirIdx = new Map();
  for (const idx of fileIndices) {
    const pIdx = starsIn[idx].parentIdx;
    if (!filesByDirIdx.has(pIdx)) filesByDirIdx.set(pIdx, []);
    filesByDirIdx.get(pIdx).push(idx);
  }

  const outerSpan = Math.max(1, solarRadius - ringStart);

  // Tier 3a: File Stars in XY-facing tilted galactic spiral disk
  for (const [parentIdx, list] of filesByDirIdx.entries()) {
    const dOrbit = dirOrbitInfo.get(parentIdx) || { orbitRadius: ringRadii[0], orbitAngle: hashOffset };
    const K = list.length;
    for (let k = 0; k < K; k++) {
      const idx = list[k];
      const s = starsIn[idx];
      const frac = K <= 1 ? 0.5 : k / (K - 1);
      const r = clamp(ringStart + Math.pow(frac * 0.85 + rng() * 0.15, 0.82) * outerSpan, ringStart, solarRadius);
      const spiralTwist = ((r - ringStart) / outerSpan) * 1.1;
      const sectorSpread = ((k % 5) - 2) * 0.18 + (rng() - 0.5) * 0.52;
      const angle = dOrbit.orbitAngle + spiralTwist + sectorSpread;
      const halfThick = 0.65 + (1 - frac * 0.35) * 0.85;
      const localZ = (rng() - 0.5) * 2 * halfThick;

      const p = rotateDiskXY(r * Math.cos(angle), r * Math.sin(angle), localZ, diskTiltX, diskTiltY);
      fileRadialInfo.set(idx, { r, angle, localZ });
      outStars[idx] = {
        id: s.id,
        kind: "file",
        label: s.label,
        dir: s.dir,
        dirId: outStars[parentIdx]?.id || s.dirId || null,
        file: s.file,
        x: round3(p.x),
        y: round3(p.y),
        z: round3(p.z),
        weight: s.weight,
        nodeCount: s.nodeCount
      };
    }
  }

  // Tier 3b: Symbol Stars clustered inside the tilted galactic disk around their parent file
  for (let sPos = 0; sPos < symIndices.length; sPos++) {
    const idx = symIndices[sPos];
    const s = starsIn[idx];
    const fInfo = fileRadialInfo.get(s.parentIdx) || { r: ringRadii[Math.min(1, ringRadii.length - 1)], angle: hashOffset + sPos * 0.5, localZ: 0 };
    const r = clamp(fInfo.r + (rng() - 0.5) * 2.1, ringStart, solarRadius);
    const angle = fInfo.angle + (rng() - 0.5) * 0.42;
    const localZ = clamp(fInfo.localZ + (rng() - 0.5) * 1.4, -1.5, 1.5);

    const p = rotateDiskXY(r * Math.cos(angle), r * Math.sin(angle), localZ, diskTiltX, diskTiltY);
    outStars[idx] = {
      id: s.id,
      kind: "symbol",
      label: s.label,
      dir: s.dir,
      dirId: s.dirId || outStars[s.parentIdx]?.dirId || null,
      file: s.file,
      x: round3(p.x),
      y: round3(p.y),
      z: round3(p.z),
      weight: s.weight
    };
  }

  // Tier 4: Full-Fidelity 1-Particle = 1-Real-Node/File Particle Cloud (stride-5 flat numeric array)
  const degreeMap = new Map();
  for (const l of graph.links) {
    degreeMap.set(l.source, (degreeMap.get(l.source) || 0) + 1);
    degreeMap.set(l.target, (degreeMap.get(l.target) || 0) + 1);
  }
  let maxDeg = 1;
  for (const v of degreeMap.values()) {
    if (v > maxDeg) maxDeg = v;
  }
  const logMaxDeg = Math.log2(maxDeg + 1);

  const cloudMinR = planetRadius * 1.28;
  const cloudMaxR = solarRadius * 1.06;
  const ringStep = ringRadii.length > 1 ? (solarRadius - ringStart) / (ringRadii.length - 1) : 2.2;
  const particleCloud = [];
  const N = graph.nodes.length;

  for (let nIdx = 0; nIdx < N; nIdx++) {
    const n = graph.nodes[nIdx];
    const deg = degreeMap.get(n.id) || 0;
    const degNorm = clamp(Math.log2(deg + 1) / Math.max(1, logMaxDeg), 0, 1);
    const dirKey = extractDirPath(n.source_file);
    const dirMatch = dirAngleByPath.get(dirKey);

    let ringIdx;
    if (dirMatch) {
      // Cluster module nodes around their directory ring and neighbors for coherent galactic arcs
      const ringBias = rng() < 0.55 ? dirMatch.orbitRingIdx : (dirMatch.orbitRingIdx + Math.floor(rng() * 3)) % ringRadii.length;
      ringIdx = ringBias;
    } else {
      ringIdx = (hashString(dirKey || n.id || String(nIdx)) + Math.floor(rng() * 2)) % ringRadii.length;
    }

    const baseRingR = ringRadii[ringIdx];
    const hugRing = rng() < 0.72;
    let rawR;
    if (hugRing) {
      // Dense glowing dust hugged cleanly along concentric orbital shells
      const radialSigma = (rng() + rng() - 1) * ringStep * 0.44;
      rawR = baseRingR + radialSigma;
    } else {
      // Soft galactic disk halo spanning inner coronas to outer halo edge
      rawR = cloudMinR + Math.pow(rng(), 0.78) * (cloudMaxR - cloudMinR);
    }
    const r = round2(clamp(rawR, cloudMinR, cloudMaxR));

    const sectorBase = dirMatch
      ? dirMatch.orbitAngle
      : (((hashString(dirKey || n.source_file || String(nIdx)) % 360) * Math.PI) / 180 + hashOffset);
    const spiralTwist = ((r - cloudMinR) / Math.max(1, cloudMaxR - cloudMinR)) * 0.85;
    const arcSpread = (rng() - 0.5) * (hugRing ? 1.55 : 2.45);
    const thetaRaw = (sectorBase + spiralTwist + arcSpread) % (Math.PI * 2);
    const theta = round2(thetaRaw < 0 ? thetaRaw + Math.PI * 2 : thetaRaw);

    const zSign = rng() < 0.5 ? -1 : 1;
    const zAmp = 0.35 + Math.pow(rng(), 1.15) * 1.15;
    const yOff = round2(zSign * clamp(zAmp, 0.35, 1.5));

    const callableBoost = n._callable_class ? 0.20 : n._callable ? 0.12 : 0;
    const weight = round2(clamp(0.25 + degNorm * 0.55 + callableBoost, 0.25, 1.0));

    particleCloud.push(r, theta, yOff, ringIdx, weight);
  }

  return {
    planetRadius,
    solarRadius,
    diskTilt: [diskTiltX, diskTiltY],
    orbitalRings: ringRadii,
    particleCount: graph.nodes.length,
    particleCloud,
    counts: detailRes.counts,
    stars: outStars,
    edges: edgesIn
  };
}

/* -------------------------------------------------------------------------- */
/* Canonical 23-Project Catalog (Grounded in Context Doc + CV + Real Graphs)  */
/* -------------------------------------------------------------------------- */

const PROJECT_SPECS = [
  /* ======================= TIER 1: 8 FLAGSHIPS (EXACT ORDER) ============== */
  {
    id: 1,
    slug: "astc-portal",
    name: "ASTC Institutional Portal",
    isFlagship: true,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: "https://astc.ptut.edu.pk",
    mockupPng: "06_astc_site.png",
    mockupWebp: "06_astc_site.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "ASTC Site.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [62, 39, 5],
    oneLiner:
      "Official Academic Support and Training Center platform at PTUT featuring AI Fluency enrollment, fee challan verification, and certification tracking.",
    stack: ["Next.js", "React", "Node.js", "SQLite / PostgreSQL", "PM2", "Cloudflare DNS"],
    narrative: {
      role: "Software Engineering Technologist & Program Builder, ASTC PTUT",
      period: "2026",
      problem:
        "PTUT's Academic Support and Training Center needed a sovereign institutional digital gateway to publish applied AI curricula, manage student and internship applications, verify fee challans, and track certifications without scattered spreadsheets.",
      architecture:
        "Engineered as a Next.js full-stack web platform with modular App Router routes for programs, admissions, internships, leadership, and showcase views, backed by a dedicated database and submissions API, authenticated admin dashboard, and PM2-managed production deployment.",
      outcome:
        "Deployed live at astc.ptut.edu.pk as the official institutional portal for ASTC PTUT, powering AI Fluency enrollment, internship intake, and the 100-project certification catalog.",
      highlights: [
        "Dedicated public enrollment flows for programs, admissions, and internships",
        "Authenticated admin dashboard for reviewing submissions and verifying fee challans",
        "Modular API layer handling session auth and submission state updates",
        "Operated alongside the ASTC 2-week sprint SDLC quality gates"
      ]
    }
  },
  {
    id: 2,
    slug: "ptut-100-projects",
    name: "PTUT 100 Projects Governance & Student Ecosystem",
    isFlagship: true,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: "https://project.ptut.edu.pk",
    mockupPng: "20_ptut_100_projects_governance.png",
    mockupWebp: "20_ptut_100_projects_governance.webp",
    pairedMockupPng: "04_100_projects_student_portal.png",
    pairedMockupWebp: "04_100_projects_student_portal.webp",
    graphFile: "100 Projrcts app.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [94, 44, -10],
    oneLiner:
      "Sovereign FYP governance platform managing 100+ university projects across a 16-week roadmap with 3-role portals, asynchronous Mistral AI Invisible Radar auditing, and Puppeteer PDF dossiers.",
    stack: ["Node.js", "Express", "SQLite", "Mistral AI", "Puppeteer PDF", "SMTP Mailer", "PM2"],
    narrative: {
      role: "Lead Systems Builder, ASTC PTUT",
      period: "2026",
      problem:
        "Coordinating over 100 industrial final-year projects across students, faculty advisors, and university leadership required structured milestone accountability rather than ad-hoc end-of-semester document dumps.",
      architecture:
        "Built as a three-role sovereign web platform (Student, Faculty Advisor, Admin) backed by a custom SQLite wrapper, CSV batch import/seeding tools, automated SMTP notifications, scheduled weekly checks, asynchronous Mistral AI submission auditing, and Puppeteer PDF dossier export.",
      outcome:
        "Running live at project.ptut.edu.pk, governing 100+ university projects across a structured 16-week milestone lifecycle with automated progress visibility for institutional leadership.",
      highlights: [
        "Three-role portal separating student weekly submissions, faculty reviews, and executive governance",
        "Asynchronous Mistral AI Invisible Radar auditing for technical quality checks",
        "Automated Puppeteer PDF dossier generation for milestone records",
        "Paired directly with the 100 Projects Student Portal workspace"
      ]
    }
  },
  {
    id: 3,
    slug: "sited-2027",
    name: "SITED 2027 Conference Portal",
    isFlagship: true,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: "https://sited.ptut.edu.pk",
    mockupPng: "05_sited_2027_portal.png",
    mockupWebp: "05_sited_2027_portal.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "SITED 2027.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [47, 68, -13],
    oneLiner:
      "International academic conference website and double-blind peer-review research paper submission portal for PTUT.",
    stack: ["Node.js", "Express", "Blind PDF Generation", "SMTP Notifications", "Multi-Provider AI Chatbot", "E2E Tests"],
    narrative: {
      role: "Platform Architect, PTUT",
      period: "2026",
      problem:
        "Hosting an international academic conference demanded a single reliable portal covering public call-for-papers information, manuscript uploads, double-blind PDF stripping, conflict-of-interest checks, and reviewer workflows.",
      architecture:
        "Architected with dedicated staff review and COI routes, blind PDF sanitization utilities, a full SMTP notification workflow, a multi-provider AI fallback chatbot backed by a local knowledge base and vector store, and an automated end-to-end API test suite.",
      outcome:
        "Published live at sited.ptut.edu.pk as PTUT's official international conference gateway and peer-review submission infrastructure.",
      highlights: [
        "Blind PDF generation and conflict-of-interest (COI) guardrails for fair peer review",
        "Multi-provider AI assistant with fallback manager and vector knowledge base",
        "End-to-end automated test fixtures verifying API and SMTP notification workflows",
        "Unified tracker and staff dashboard for manuscript status transitions"
      ]
    }
  },
  {
    id: 4,
    slug: "guidelens",
    name: "GuideLens",
    isFlagship: true,
    galaxy: "systems",
    domain: "Desktop & ERP",
    status: "In Development",
    liveUrl: null,
    mockupPng: "13_guidelens.png",
    mockupWebp: "13_guidelens.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "Guidelens.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-57, -29, 5],
    oneLiner:
      "Real-time Windows desktop visual copilot (Ctrl+Shift+Space) built with Tauri, Rust, React, hybrid Windows UIA plus VLM grounding, spotlight overlays, and a bi-directional MCP bridge.",
    stack: ["Rust", "Tauri", "React", "TypeScript", "Windows UIA", "SQLite", "FastAPI Cloud", "Groq Vision", "MCP"],
    narrative: {
      role: "Creator & Systems Architect",
      period: "2026",
      problem:
        "Text-only AI assistants force users to copy-paste errors and describe complex desktop interfaces manually, breaking flow when navigating unfamiliar software or multi-step technical workflows.",
      architecture:
        "Combines a Rust/Tauri native Windows runtime (screen capture engine, local SQLite store, Windows Credential Manager secrets, coding agent CLI brain, local HTTP bridge, and MCP package) with a floating spotlight overlay UI, Groq Vision / Whisper clients, and a FastAPI cloud gateway with Stripe billing and vision-grounding benchmarks.",
      outcome:
        "Active multi-package build spanning 161 source files and 139 graph communities, uniting native Windows desktop grounding with a bi-directional Model Context Protocol bridge.",
      highlights: [
        "Hybrid Windows UIA tree grounding paired with vision-language model fallback",
        "Native Rust capture, session engine, SQLite persistence, and Windows Credential Manager",
        "Bi-directional guidelens-mcp package connecting external coding agents to live screen context",
        "Dedicated vision-grounding benchmark harness measuring localization accuracy"
      ]
    }
  },
  {
    id: 5,
    slug: "taxflow-ai",
    name: "TaxFlow AI",
    isFlagship: true,
    galaxy: "systems",
    domain: "Desktop & ERP",
    status: "In Development",
    liveUrl: null,
    mockupPng: "01_texflow_ai.png",
    mockupWebp: "01_texflow_ai.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "taxflow.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-88, -36, -13],
    oneLiner:
      "Double-entry accounting and financial intelligence platform with integer Paisa arithmetic, selectable LLM backends (Groq Llama), multimodal receipt OCR, and automated ledger reconciliation.",
    stack: ["Next.js", "Node.js 20 LTS", "TypeScript", "SQLite WAL", "PostgreSQL", "Docker", "Vitest", "Vision OCR"],
    narrative: {
      role: "Lead Developer & QA Architect",
      period: "2026",
      problem:
        "Small and mid-sized businesses in Pakistan struggle with manual invoice entry, floating-point rounding drift in spreadsheets, duplicate receipt bookings, and FBR Section 73 cash-threshold compliance.",
      architecture:
        "Engineered as a 3-tier platform over a 9-table normalized relational schema using integer Paisa arithmetic (1 PKR = 100 Paisa), SQLite Write-Ahead Logging (WAL) with accounting period locks, SHA-256 duplicate document hashing, multimodal receipt extraction, and an AI accounting copilot.",
      outcome:
        "Verified with a Vitest unit and property test suite confirming 0.00 Paisa drift across 100-transaction batches, 100% double-entry debit-credit equality, SHA-256 duplicate rejection, and zero committed data loss across process-restart recovery drills.",
      highlights: [
        "Integer Paisa arithmetic eliminating floating-point rounding drift (100% Dr = Cr invariant)",
        "Multi-format ingestion (.jpg, .png, .pdf, .csv, .xlsx) with SHA-256 duplicate hash rejection",
        "Boundary-value verification on FBR Section 73 cash thresholds (> PKR 250,000)",
        "SQLite WAL concurrency, period_lock_date protection, and automated daily snapshot backups"
      ]
    }
  },
  {
    id: 6,
    slug: "axovion-crm",
    name: "Axovion CRM & AI Agent Orchestrator",
    isFlagship: true,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "In Development",
    liveUrl: "https://www.axovion.io/",
    mockupPng: "11_axovion_crm.png",
    mockupWebp: "11_axovion_crm.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "CRM.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-60, 39, 8],
    oneLiner:
      "Multi-tenant omnichannel AI revenue agent CRM (WhatsApp, Voice, Email, Shopify) featuring isolated database-per-tenant architecture, flow routing, and self-healing circuit breakers.",
    stack: ["NestJS", "Next.js", "TypeScript", "PostgreSQL", "Redis", "BullMQ", "WebSockets", "Stripe"],
    narrative: {
      role: "Founder & AI Systems Architect, Axovion.io",
      period: "2025 to Present",
      problem:
        "Commercial teams adopting AI across WhatsApp, voice, email, and e-commerce often end up with fragile shared-table bots that leak tenant state, miss business-hour rules, or fail silently under webhook bursts.",
      architecture:
        "Built with a NestJS backend and Next.js operator console implementing database-per-tenant connection isolation, BullMQ broadcast and webhook queues, WebSocket live chat, business-hour routing, rate-limit guards, and Stripe credit consumption metering.",
      outcome:
        "Core commercial platform under active development at Axovion.io, spanning 131 source files and 86 graph communities across tenant isolation, omnichannel messaging, and billing governance.",
      highlights: [
        "Isolated database-per-tenant connection manager preventing cross-tenant data leakage",
        "BullMQ broadcast and webhook queues with rate-limit guards and circuit-breaker safety",
        "Omnichannel chat and voice flows with business-hour awareness and live WebSockets",
        "Built-in Stripe billing and credit-consumption telemetry per workspace"
      ]
    }
  },
  {
    id: 7,
    slug: "ptut-guard-ai",
    name: "PTUT Guard AI",
    isFlagship: true,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "Live",
    liveUrl: null,
    mockupPng: "02_ptut_guard_ai.png",
    mockupWebp: "02_ptut_guard_ai.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "servailance.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-91, 47, -8],
    oneLiner:
      "Sovereign university AI assistant and local-first campus guard suite for PTUT featuring on-premise deployment, verified institutional responses, and two-stage vision-language monitoring.",
    stack: ["Python", "FastAPI", "SQLite", "Stage 1 CV + Tracker", "SmolVLM / Modal VLM", "PyInstaller"],
    narrative: {
      role: "Institutional AI Systems Builder, PTUT",
      period: "2026",
      problem:
        "Universities need trustworthy on-premise AI capabilities for campus policy queries and security monitoring without streaming sensitive institutional records or local feeds to unmanaged third-party clouds.",
      architecture:
        "Designed for sovereign local deployment at PTUT. The indexed PTUT Guard AI repository pairs a FastAPI backend, SQLite incident store, camera discovery and stream manager, Stage 1 computer-vision tracker, polygon geofence rules engine, Stage 2 SmolVLM/Modal VLM verifier, real-time alert broadcaster, and standalone PyInstaller executable packaging, alongside PTUT's local admissions and HR policy assistant interface.",
      outcome:
        "Deployed as a sovereign local-first PTUT system giving institutional operators verified, auditable responses and real-time local telemetry under university control.",
      highlights: [
        "Local-first sovereign deployment keeping institutional data inside campus boundaries",
        "Two-stage verification architecture pairing fast local triage with VLM confirmation",
        "Configurable polygon rules engine, incident SQLite ledger, and real-time alert broadcast",
        "Packaged with a PyInstaller desktop build spec for repeatable zero-cloud deployment"
      ]
    }
  },
  {
    id: 8,
    slug: "n8n-automation-suite",
    name: "n8n AI Business Automation Suite",
    isFlagship: true,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "Live",
    liveUrl: null,
    mockupPng: "15_n8n_automation_suite.png",
    mockupWebp: "15_n8n_automation_suite.webp",
    pairedMockupPng: "14_multimodal_google_agent.png",
    pairedMockupWebp: "14_multimodal_google_agent.webp",
    graphFile: "N8n automation.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-42, 65, -10],
    oneLiner:
      "Production library of 15+ end-to-end business workflows (WhatsApp lead follow-up, invoice sync, auto-booking, inventory reordering) paired with a unified multimodal Gmail and Calendar agent.",
    stack: ["n8n", "Groq Llama 4 Scout", "Groq Whisper", "Groq Vision", "REST Webhooks", "Gmail & Calendar APIs"],
    narrative: {
      role: "Founder & Automation Architect, Axovion.io",
      period: "2025 to Present",
      problem:
        "Growing businesses lose hours daily to repetitive operational glue work: following up leads on WhatsApp, routing invoices, booking appointments, chasing low-stock alerts, and publishing recurring content.",
      architecture:
        "Structured as a modular n8n webhook automation library covering 15+ operational blueprints (lead follow-up, appointment booking, invoice processing, low-stock auto-reorder, SEO audits, customer and employee onboarding, meeting notes, and WhatsApp order alerts) coupled to a lightweight browser command dashboard with voice, image, and PDF attachment handling.",
      outcome:
        "Live production workflow suite powering commercial delivery at Axovion.io alongside 45+ deployed AI and webhook pipelines across e-commerce, SaaS, healthcare, and B2B operations.",
      highlights: [
        "15+ reusable n8n business blueprints from lead follow-up to automated invoice processing",
        "Unified browser command UI with voice recording, file preview, and local session history",
        "Groq Whisper, Vision, and Llama 4 Scout routing for low-latency multimodal tool execution",
        "Paired directly with the Unified Multimodal Google Agent (8 Gmail + 4 Calendar tools)"
      ]
    }
  },

  /* ======================= TIER 2: 15 ARCHIVE PROJECTS ==================== */
  {
    id: 9,
    slug: "ptut-timetable-manager",
    name: "PTUT Timetable Manager",
    isFlagship: false,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: null,
    mockupPng: "03_ptut_timetable_manager.png",
    mockupWebp: "03_ptut_timetable_manager.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "ptut timetable.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [101, 18, 13],
    oneLiner:
      "Conflict-free university timetable and room allocation dashboard for departments, faculty, and semester cohorts powered by a constraint-satisfaction solver.",
    stack: ["TypeScript", "React", "Express", "CSP Solver Engine", "Tailwind CSS", "SQLite"],
    narrative: null
  },
  {
    id: 10,
    slug: "100-projects-student-portal",
    name: "100 Projects Student Portal",
    isFlagship: false,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: "https://project.ptut.edu.pk",
    mockupPng: "04_100_projects_student_portal.png",
    mockupWebp: "04_100_projects_student_portal.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "100 Projrcts app.json",
    filterMode: "student-portal",
    countsInTotals: false,
    graphSharedWith: "ptut-100-projects",
    anchor: [117, 57, 10],
    oneLiner:
      "Student-facing workspace for browsing 100+ industrial projects, tracking milestone gates, and submitting weekly lab reports.",
    stack: ["Node.js", "Express", "SQLite", "Vanilla JS", "Mistral AI Feedback"],
    narrative: null
  },
  {
    id: 11,
    slug: "super-ai-business-os",
    name: "Super: AI Business OS",
    isFlagship: false,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "In Development",
    liveUrl: null,
    mockupPng: "07_super_ai_business_os.png",
    mockupWebp: "07_super_ai_business_os.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "super.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-107, 21, 13],
    oneLiner:
      "Unified AI command center combining autonomous operations streams, knowledge-base RAG, marketing scheduler, voice agent, and revenue analytics.",
    stack: ["Next.js", "Prisma", "Python Voice Agent", "Stripe", "Multi-Service Monorepo"],
    narrative: null
  },
  {
    id: 12,
    slug: "school-management-system",
    name: "School Management System",
    isFlagship: false,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: null,
    mockupPng: "08_school_system.png",
    mockupWebp: "08_school_system.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "school.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [39, 16, 16],
    oneLiner:
      "K-12 and academy operations platform handling enrollment, daily attendance, report cards, parent management, bulk CSV uploads, and fee billing.",
    stack: ["PHP MVC", "MySQL", "CSV Bulk Pipeline", "Role-Based Auth"],
    narrative: null
  },
  {
    id: 13,
    slug: "pourify",
    name: "Pourify E-Commerce & Ops",
    isFlagship: false,
    galaxy: "systems",
    domain: "Web & Logistics",
    status: "Live",
    liveUrl: "https://pourify.pk",
    mockupPng: "09_pourify.png",
    mockupWebp: "09_pourify.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "Pourify.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-29, -47, 16],
    oneLiner:
      "High-conversion D2C water delivery storefront, customer CRM, invoicing, and live order fulfillment platform protected via Cloudflare DNS.",
    stack: ["PHP", "MySQL", "Cloudflare DNS", "Order & Invoice Ops"],
    narrative: null
  },
  {
    id: 14,
    slug: "auto-qa",
    name: "Auto QA",
    isFlagship: false,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "In Development",
    liveUrl: null,
    mockupPng: "10_auto_qa.png",
    mockupWebp: "10_auto_qa.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "Auto QA.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-75, 10, -18],
    oneLiner:
      "Automated AI call quality assurance SaaS with weighted custom scorecards, radial score gauges, waveform inspection, and human review queues.",
    stack: ["React", "TypeScript", "Hono / tRPC", "Drizzle ORM", "S3 Audio Storage", "Vitest"],
    narrative: null
  },
  {
    id: 15,
    slug: "docaudit-studio",
    name: "DocAudit Studio v2.0",
    isFlagship: false,
    galaxy: "systems",
    domain: "Desktop & ERP",
    status: "R&D Prototype",
    liveUrl: null,
    mockupPng: "12_docaudit_studio.png",
    mockupWebp: "12_docaudit_studio.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "DocAuditor.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-68, -62, 8],
    oneLiner:
      "Air-gapped Rust and Tauri enterprise compliance auditor running two-stage BM25 plus GBNF-constrained LLM checks under a strict 1.6 GB peak RAM ceiling on 4 GB hardware with portable USB launch.",
    stack: ["Rust", "Tauri", "React", "llama.cpp AVX2", "SQLite", "Windows DPAPI"],
    narrative: null
  },
  {
    id: 16,
    slug: "multimodal-google-agent",
    name: "Unified Multimodal Google Agent",
    isFlagship: false,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "Live",
    liveUrl: null,
    mockupPng: "14_multimodal_google_agent.png",
    mockupWebp: "14_multimodal_google_agent.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "gmail agent.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-34, 26, -13],
    oneLiner:
      "Single multimodal interface (Groq Whisper voice, Groq Vision screenshots and flyers, PDFs) orchestrating 8 Gmail and 4 Google Calendar tools via n8n.",
    stack: ["n8n", "Groq Whisper", "Groq Vision", "Llama 4 Scout", "Gmail API", "Google Calendar API"],
    narrative: null
  },
  {
    id: 17,
    slug: "marketintel-report",
    name: "MarketIntel: 3D Infinity Mirror Report",
    isFlagship: false,
    galaxy: "systems",
    domain: "Web & Logistics",
    status: "Live",
    liveUrl: null,
    mockupPng: "16_marketintel_report.png",
    mockupWebp: "16_marketintel_report.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "3graph.json",
    filterMode: "marketintel",
    countsInTotals: true,
    anchor: [-109, -60, 8],
    oneLiner:
      "Interactive Pakistan market intelligence dashboard combining vendor landscape tables, cost and growth charts, and a live profit-margin calculator.",
    stack: ["JavaScript", "HTML5", "Interactive Charts", "Margin Calculator"],
    narrative: null
  },
  {
    id: 18,
    slug: "linkedin-content-generator",
    name: "LinkedIn AI Content Generator",
    isFlagship: false,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "Live",
    liveUrl: null,
    mockupPng: "17_linkedin_content_generator.png",
    mockupWebp: "17_linkedin_content_generator.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "4graph.json",
    filterMode: "linkedin",
    countsInTotals: true,
    anchor: [-75, 68, 16],
    oneLiner:
      "Configurable n8n webhook content studio with persistent localStorage endpoints, quick-fill presets, and live connection diagnostics.",
    stack: ["HTML5", "JavaScript", "n8n Webhooks", "localStorage Persistence"],
    narrative: null
  },
  {
    id: 19,
    slug: "exampaperpro",
    name: "ExamPaperPro",
    isFlagship: false,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "In Development",
    liveUrl: null,
    mockupPng: "18_exampaperpro.png",
    mockupWebp: "18_exampaperpro.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "Paper generator.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [70, 10, -18],
    oneLiner:
      "Next.js, Genkit, Groq, and Tesseract OCR exam generator enforcing zero duplicate questions across unique student sets with print-ready A4 PDF export.",
    stack: ["Next.js", "TypeScript", "Genkit AI", "Firebase", "Tesseract OCR", "A4 PDF Export"],
    narrative: null
  },
  {
    id: 20,
    slug: "automation-analyzer",
    name: "AI Business Automation Analyzer",
    isFlagship: false,
    galaxy: "axovion",
    domain: "AI Systems & Agents",
    status: "In Development",
    liveUrl: null,
    mockupPng: "19_automation_analyzer.png",
    mockupWebp: "19_automation_analyzer.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "6graph.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-109, 62, 13],
    oneLiner:
      "Automated video audit pipeline (Fastify, BullMQ, Firecrawl, Apify, Gemini, ElevenLabs, Remotion) with strict per-job cost caps.",
    stack: ["Fastify", "BullMQ", "Next.js", "Firecrawl", "Apify", "Gemini", "ElevenLabs", "Remotion"],
    narrative: null
  },
  {
    id: 21,
    slug: "ptut-lms-attendance",
    name: "PTUT LMS + Attendance & Risk System",
    isFlagship: false,
    galaxy: "institutions",
    domain: "University & EdTech",
    status: "Live",
    liveUrl: null,
    mockupPng: "21_ptut_lms_attendance.png",
    mockupWebp: "21_ptut_lms_attendance.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "AI class.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [83, 73, 12],
    oneLiner:
      "Full university LMS (PHP MVC and MongoDB) combining rapid swipe-sheet attendance, automated under-75% early-warning emails, ticketing, and a hybrid RAG study assistant.",
    stack: ["PHP MVC", "MongoDB", "Hybrid RAG", "Mistral OCR", "SMTP Warning Service"],
    narrative: null
  },
  {
    id: 22,
    slug: "aica-erp",
    name: "AICA: AI Chartered Accountant",
    isFlagship: false,
    galaxy: "systems",
    domain: "Desktop & ERP",
    status: "R&D Prototype",
    liveUrl: null,
    mockupPng: "22_aica_erp.png",
    mockupWebp: "22_aica_erp.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "AICA.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-36, -70, -10],
    oneLiner:
      "Dual-mode AI-first ERP desktop OS (Tauri, React, FastAPI) uniting a double-entry general ledger with an Explain Before Execute draft-and-confirm AI Business Agent.",
    stack: ["Tauri", "React", "FastAPI", "SQLModel", "ERPNext Adapter", "Multi-LLM Router"],
    narrative: null
  },
  {
    id: 23,
    slug: "aquadrop",
    name: "AquaDrop",
    isFlagship: false,
    galaxy: "systems",
    domain: "Web & Logistics",
    status: "Live",
    liveUrl: null,
    mockupPng: "23_aquadrop.png",
    mockupWebp: "23_aquadrop.webp",
    pairedMockupPng: null,
    pairedMockupWebp: null,
    graphFile: "aquadrop-app.json",
    filterMode: "strip_vendor_skills",
    countsInTotals: true,
    anchor: [-98, -8, -5],
    oneLiner:
      "Multi-role water delivery management platform (Customer, Rider, Filter Plant Manager, Admin) with real-time AJAX order tracking and colony dispatch.",
    stack: ["PHP", "MySQL", "AJAX Dispatch", "4-Role Portals", "Shell Deploy"],
    narrative: null
  }
];

/* -------------------------------------------------------------------------- */
/* Galaxy IV: The Record (Timeless / Dated Milestones, Local to Record Center) */
/* -------------------------------------------------------------------------- */

const RECORD_STARS = [
  {
    id: "rec-axovion-2025",
    label: "Axovion.io Founded (2025)",
    category: "Venture",
    period: "2025 to Present",
    detail:
      "Co-founded Axovion.io in Lahore, architecting and shipping 45+ automated AI and webhook pipelines, voice agents, and multi-tenant CRM systems across e-commerce, SaaS, healthcare, and B2B operations.",
    accentHex: "#f5c26b",
    x: -44,
    y: 7,
    z: 3,
    weight: 1.0
  },
  {
    id: "rec-astc-2026",
    label: "ASTC PTUT Systems & Program Builder (2026)",
    category: "Institutional",
    period: "July 2026 to Present",
    detail:
      "Co-developed astc.ptut.edu.pk and the 100 Projects FYP Governance platform (project.ptut.edu.pk), and standardized the ASTC Vibe Coding SDLC with 2-week sprint quality gates.",
    accentHex: "#38bdf8",
    x: -24,
    y: 9,
    z: -3,
    weight: 0.96
  },
  {
    id: "rec-galaxai-2026",
    label: "GalaxAI x PTUT Sovereign AI Cohort (July 2026)",
    category: "Certification",
    period: "July 2026",
    detail:
      "Selected for the 8-member faculty and student cohort trained on the on-premise GalaxAI Sovereign AI Platform, RAG pipelines, and multi-agent orchestration.",
    accentHex: "#34d399",
    x: -5,
    y: 5,
    z: 4,
    weight: 0.88
  },
  {
    id: "rec-practicum-2026",
    label: "Autonomous AI Agents Practicum, 72h (2026)",
    category: "Training",
    period: "Aug to Sep 2026",
    detail:
      "Completed and shaped the 72-contact-hour Autonomous AI Agents and Vibe Coding Practicum at PTUT ASTC covering structured spec-first delivery.",
    accentHex: "#d946ef",
    x: 15,
    y: 8,
    z: -4,
    weight: 0.84
  },
  {
    id: "rec-aspire-2026",
    label: "Aspire Leaders Program Fellow (Oct 2026)",
    category: "Fellowship",
    period: "Oct 2026",
    detail:
      "Cohort 4 Fellow in the Aspire Leaders Program, connecting technical engineering leadership with global collaborative impact.",
    accentHex: "#818cf8",
    x: 34,
    y: 3,
    z: 2,
    weight: 0.78
  },
  {
    id: "rec-hec-trainer",
    label: "HEC Regional Center Applied AI Trainer",
    category: "Education",
    period: "2026",
    detail:
      "Delivered practical, non-hype applied AI training sessions for university officers and institutional teams focused on workflow automation, governance, and data privacy.",
    accentHex: "#38bdf8",
    x: -34,
    y: -4,
    z: 5,
    weight: 0.92
  },
  {
    id: "rec-sdlc-curriculum",
    label: "AI Fluency & 5-Station Spec-First SDLC",
    category: "Methodology",
    period: "2026",
    detail:
      "Authored the interactive 5-station workflow (50-question interview, 10 spec files, Stitch UI, AI Studio MVP, Antigravity IDE, recurring spec audits) and 100-project certification catalog.",
    accentHex: "#f5c26b",
    x: -14,
    y: -6,
    z: -3,
    weight: 0.86
  },
  {
    id: "rec-ptut-degree",
    label: "B.S. Software Engineering Technology, PTUT",
    category: "Foundation",
    period: "PTUT, Lahore",
    detail:
      "Systems foundation spanning Operating Systems and Linux concurrency in C/C++, Data Structures and Algorithms, OOP in C#, DBMS in MySQL, and IEEE Std 830-1998 V&V engineering.",
    accentHex: "#34d399",
    x: 8,
    y: -7,
    z: 4,
    weight: 0.82
  },
  {
    id: "rec-hardware-18650",
    label: "Beyond the Screen: 18650 Power Packs",
    category: "Hardware",
    period: "Ongoing Craft",
    detail:
      "Builds custom DIY 18650 lithium-ion battery packs and power-bank systems from scratch, applying first-principles safety, thermal, and efficiency discipline beyond software.",
    accentHex: "#ff8c42",
    x: 28,
    y: -5,
    z: -2,
    weight: 0.74
  },
  {
    id: "rec-talks-youtube",
    label: "Three.js 3D Talks & @axovionsi YouTube",
    category: "Communication",
    period: "Ongoing Craft",
    detail:
      "Replaces static slide decks with custom interactive Three.js 3D scroll-world presentations for live technical talks and publishes hands-on AI architecture breakdowns on @axovionsi.",
    accentHex: "#f43f5e",
    x: 45,
    y: -8,
    z: -4,
    weight: 0.76
  }
];

const RECORD_EDGES = [
  [0, 1, 0.92],
  [1, 2, 0.88],
  [1, 3, 0.84],
  [1, 5, 0.90],
  [1, 6, 0.86],
  [2, 3, 0.75],
  [3, 4, 0.65],
  [5, 6, 0.88],
  [0, 6, 0.72],
  [0, 9, 0.80],
  [7, 1, 0.76],
  [7, 8, 0.68],
  [8, 9, 0.62],
  [5, 9, 0.70]
];

/* -------------------------------------------------------------------------- */
/* 5-Station SDLC & 10 Spec Files (From Muneeb's 5 Playable Slides Deck)      */
/* -------------------------------------------------------------------------- */

const SDLC_DATA = {
  title: "From Raw Idea to Live Software",
  subtitle: "The 5-station spec-first workflow taught across ASTC PTUT and HEC workshops.",
  stations: [
    {
      index: 1,
      code: "01",
      phase: "Idea to Specs",
      title: "Dump the idea",
      summary:
        "Paste any raw idea into an AI interviewer. Answer 50 structured multiple-choice questions one at a time while the model recommends options and you keep full control.",
      output: "10 canonical specification files generated from your 50 answers."
    },
    {
      index: 2,
      code: "02",
      phase: "Design",
      title: "Stitch",
      summary:
        "Copy product-design.md directly into Google Stitch to generate complete visual screens, refine layouts in conversation, and export cleanly to code or AI Studio.",
      output: "Coherent visual screens ready for build handoff."
    },
    {
      index: 3,
      code: "03",
      phase: "The MVP",
      title: "Build",
      summary:
        "Pair the Stitch design with PRD.md, architecture.md, database.md, and security.md in Google AI Studio Build mode to produce a working React and Node.js MVP.",
      output: "Running full-stack application aligned to your written specs."
    },
    {
      index: 4,
      code: "04",
      phase: "Your Machine",
      title: "Antigravity",
      summary:
        "Download the MVP or sync via GitHub, open it in Antigravity, place the specs in docs/ with memory.md at the project root, and iterate locally with agent handoff discipline.",
      output: "Owned local codebase with persistent agent context in memory.md."
    },
    {
      index: 5,
      code: "05",
      phase: "Keep It Alive",
      title: "Maintain and audit",
      summary:
        "Software rots without cadence. Run scheduled diffs against PRD.md, security.md, and non-functional-requirements.md, verify backup restores, and keep memory.md current.",
      output: "Observable health score across every change, weekly, monthly, and quarterly."
    }
  ],
  specFiles: [
    {
      filename: "conversation.md",
      description:
        "Clean transcript of all 50 discovery questions asked, options provided, and final selected answers."
    },
    {
      filename: "product.md",
      description:
        "Product overview, vision statement, target audience personas, value proposition, and business goals."
    },
    {
      filename: "product-design.md",
      description:
        "UI/UX guidelines, user flows, wireframe descriptions, accessibility standards, and design system recommendations."
    },
    {
      filename: "architecture.md",
      description:
        "High-level system architecture, recommended frontend/backend/hosting stack, API design, and integrations."
    },
    {
      filename: "database.md",
      description:
        "Database type selection, entity-relationship descriptions, core tables or collections, indexing, and backup strategy."
    },
    {
      filename: "PRD.md",
      description:
        "Product Requirements Document: functional requirements, user stories, acceptance criteria, and MVP scope."
    },
    {
      filename: "non-functional-requirements.md",
      description:
        "Targets for uptime, load handling, error recovery, scalability, performance, and disaster resilience."
    },
    {
      filename: "development.md",
      description:
        "Step-by-step roadmap, milestone breakdown, local setup, CI/CD pipeline, testing strategy, and coding standards."
    },
    {
      filename: "security.md",
      description:
        "Authentication, authorization (RBAC), encryption, API security, OWASP Top 10 protections, and compliance."
    },
    {
      filename: "memory.md",
      description:
        "Structured AI Agent Handoff and Context Ledger read before work starts and updated after every completed task."
    }
  ]
};

/* -------------------------------------------------------------------------- */
/* Engineering Philosophy, Three 100-Project Universes & Beyond the Screen    */
/* -------------------------------------------------------------------------- */

const PHILOSOPHY = [
  {
    index: "01",
    title: "Local-First and Sovereign by Default",
    detail:
      "Sensitive institutional and financial workflows belong on controlled or air-gapped infrastructure, not blindly piped to third-party SaaS."
  },
  {
    index: "02",
    title: "Explain Before Execute",
    detail:
      "High-stakes AI in accounting, compliance, and governance must show exact human-verifiable impact previews before mutating state."
  },
  {
    index: "03",
    title: "Swiss-Modernist, Zero-Slop UI",
    detail:
      "High-contrast typography, disciplined surface hierarchy, tabular numerals, and zero generic AI gimmicks."
  },
  {
    index: "04",
    title: "Ship Real Systems",
    detail:
      "Prefer observable queues, strict per-job cost caps, invariant test suites, and live production deployments over fragile demos."
  }
];

const THREE_UNIVERSES = {
  offLaptopPersonal: {
    count: "100+",
    label: "Personal builds shipped off this laptop",
    detail: "Earlier WordPress, .NET, PHP, and commercial builds completed outside this workspace snapshot."
  },
  fypGoverned: {
    count: "100+",
    label: "University FYP projects governed live",
    detail: "Industrial final-year projects tracked across a 16-week milestone roadmap on project.ptut.edu.pk."
  },
  certificationCatalog: {
    count: "100",
    label: "AI Fluency certification project catalog",
    detail: "Curated practical project catalog structured inside the PTUT ASTC AI Fluency program."
  }
};

const BEYOND_SCREEN = [
  {
    title: "Hardware and Power Electronics",
    detail:
      "Builds custom DIY 18650 lithium-ion battery packs and power-bank systems from scratch, applying the same first-principles safety, thermal, and efficiency discipline used in software architecture."
  },
  {
    title: "Interactive 3D Technical Talks",
    detail:
      "Replaces static slide decks with custom Three.js interactive 3D scroll-world presentations for live technical talks and workshops."
  },
  {
    title: "Developer Content (@axovionsi)",
    detail:
      "Runs the @axovionsi YouTube channel sharing hands-on breakdowns of real AI engineering, workflow automation, and product architecture."
  },
  {
    title: "Visual Craft (BeyondArtist Standard)",
    detail:
      "Treats software presentation with Swiss-modernist editorial discipline: clean grids, purposeful typography, and zero visual clutter."
  }
];

/* -------------------------------------------------------------------------- */
/* Build Execution                                                            */
/* -------------------------------------------------------------------------- */

const auditRows = [];
const builtProjects = [];

let totals = {
  chartedProjects: PROJECT_SPECS.length,
  mappedProjects: 0,
  uniqueCodebases: 0,
  totalNodes: 0,
  totalLinks: 0,
  totalCommunities: 0,
  totalSourceFiles: 0,
  offLaptopUncharted: 100
};

let rawTotals = {
  totalNodes: 0,
  totalLinks: 0,
  totalCommunities: 0,
  totalSourceFiles: 0
};

for (const spec of PROJECT_SPECS) {
  const dims = readPngDimensions(spec.mockupPng);
  const webpBytes = verifyWebpAsset(spec.mockupWebp);
  let pairedDims = null;
  if (spec.pairedMockupPng && spec.pairedMockupWebp) {
    pairedDims = readPngDimensions(spec.pairedMockupPng);
    verifyWebpAsset(spec.pairedMockupWebp);
  }

  let graph = null;
  let overview = { planetRadius: 2.6, solarRadius: 11.0, orbitalRings: [4.5, 6.4, 8.4], counts: { dirs: 0, files: 0, symbols: 0, hierarchyEdges: 0, dependencyEdges: 0 }, stars: [], edges: [] };
  let detailed = { granularity: "none", solarRadius: 8.5, counts: { dirs: 0, files: 0, symbols: 0, hierarchyEdges: 0, dependencyEdges: 0 }, stars: [], edges: [] };

  const radialMeta = RADIAL_META_BY_SLUG[spec.slug];
  if (!radialMeta) {
    throw new Error(`Missing radial solar-system metadata for ${spec.slug}`);
  }

  if (spec.graphFile) {
    graph = loadFilteredGraph(spec.graphFile, spec.filterMode);
    detailed = buildDetailedHierarchyConstellation(spec, graph);
    overview = buildRadialUniverseConstellation(spec, detailed, radialMeta, graph);

    totals.mappedProjects += 1;
    if (spec.countsInTotals) {
      totals.uniqueCodebases += 1;
      totals.totalNodes += graph.stats.nodes;
      totals.totalLinks += graph.stats.links;
      totals.totalCommunities += graph.stats.communities;
      totals.totalSourceFiles += graph.stats.files;

      rawTotals.totalNodes += graph.rawStats.nodes;
      rawTotals.totalLinks += graph.rawStats.links;
      rawTotals.totalCommunities += graph.rawStats.communities;
      rawTotals.totalSourceFiles += graph.rawStats.files;
    }
  }

  const projectEntry = {
    id: spec.id,
    slug: spec.slug,
    name: sanitizeText(spec.name),
    isFlagship: spec.isFlagship,
    galaxy: spec.galaxy,
    domain: spec.domain,
    status: spec.status,
    liveUrl: spec.liveUrl,
    caseStudyUrl: spec.isFlagship ? `work/${spec.slug}/` : null,
    mockup: `assets/mockups/${spec.mockupWebp}`,
    mockupDimensions: { width: dims.width, height: dims.height },
    pairedMockup: spec.pairedMockupWebp ? `assets/mockups/${spec.pairedMockupWebp}` : null,
    pairedMockupDimensions: pairedDims,
    detailUrl: `data/constellations/${spec.slug}.json`,
    graphSource: spec.graphFile || null,
    graphSharedWith: spec.graphSharedWith || null,
    countsInTotals: spec.countsInTotals,
    revealOrder: radialMeta.revealOrder,
    ringTier: radialMeta.ringTier,
    accentHex: radialMeta.accentHex,
    secondaryHex: radialMeta.secondaryHex,
    oneLiner: sanitizeText(spec.oneLiner),
    stack: spec.stack.map(sanitizeText),
    stats: graph
      ? {
          nodes: graph.stats.nodes,
          links: graph.stats.links,
          communities: graph.stats.communities,
          files: graph.stats.files
        }
      : { nodes: 0, links: 0, communities: 0, files: 0 },
    planetRadius: overview.planetRadius,
    solarRadius: overview.solarRadius,
    diskTilt: overview.diskTilt,
    orbitalRings: overview.orbitalRings,
    anchor: radialMeta.anchor,
    particleCount: overview.particleCount,
    particleCloud: overview.particleCloud,
    stars: overview.stars,
    edges: overview.edges,
    narrative: spec.narrative
      ? {
          role: sanitizeText(spec.narrative.role),
          period: sanitizeText(spec.narrative.period),
          problem: sanitizeText(spec.narrative.problem),
          architecture: sanitizeText(spec.narrative.architecture),
          outcome: sanitizeText(spec.narrative.outcome),
          highlights: spec.narrative.highlights.map(sanitizeText)
        }
      : null
  };

  builtProjects.push(projectEntry);

  // Write detailed per-project constellation JSON (keeps 3D spherical layout for Dossier / Case Studies)
  const detailPayload = {
    slug: spec.slug,
    name: projectEntry.name,
    galaxy: spec.galaxy,
    domain: spec.domain,
    status: spec.status,
    accentHex: radialMeta.accentHex,
    secondaryHex: radialMeta.secondaryHex,
    planetRadius: overview.planetRadius,
    graphSource: spec.graphFile || null,
    graphSharedWith: spec.graphSharedWith || null,
    granularity: detailed.granularity,
    stats: projectEntry.stats,
    counts: detailed.counts,
    stars: detailed.stars,
    edges: detailed.edges
  };
  const detailPath = path.join(CONSTELLATIONS_DIR, `${spec.slug}.json`);
  fs.writeFileSync(detailPath, JSON.stringify(detailPayload, null, 2) + "\n", "utf8");

  auditRows.push({
    slug: spec.slug,
    order: radialMeta.revealOrder,
    ring: radialMeta.ringTier,
    accent: radialMeta.accentHex,
    nodes: projectEntry.stats.nodes,
    particles: projectEntry.particleCount,
    dirs: overview.counts.dirs,
    files: overview.counts.files,
    syms: overview.counts.symbols,
    stars: overview.stars.length,
    edges: overview.edges.length,
    planetR: overview.planetRadius,
    solarR: overview.solarRadius
  });
}

const atlasPayload = {
  schemaVersion: "4.0.0",
  generatedBy: "scripts/build-atlas-data.mjs",
  originNode: {
    id: "muneeb-core",
    label: "Muneeb Ur Rehman",
    subtitle: `23 Repositories \u00b7 ${totals.totalNodes.toLocaleString("en-US")} Indexed Nodes \u00b7 ${totals.totalLinks.toLocaleString("en-US")} Links`,
    x: 0,
    y: 0,
    z: 0
  },
  coordinateConvention: {
    layout: "XY-facing widescreen elliptical 3D cloud around originNode (0,0,0), shifted +5 on X to clear left sidebar",
    innerRing: "8 flagship systems (revealOrder 0..7), rx ~44..50, ry ~34..38, z in [-16..+22]",
    outerRing: "15 remaining systems (revealOrder 8..22), rx ~86..104, ry ~58..65, z in [-40..+34]",
    projectStars: "local offsets relative to project.anchor [x, y, z] rotated by diskTilt [tiltX, tiltY] around +Z",
    dirMoons: "tilted XY orbits snapped onto orbitalRings[orbitRingIdx], orbitSpeed (0.12..0.38)",
    particleCloud: "stride-5 flat array [r, theta, yOff, ringIdx, weight] for 100% of filtered graph.nodes",
    recordStars: "local offsets relative to galaxies[id='record'].center"
  },
  totals,
  rawDedupedTotals: rawTotals,
  deduplicationNotes: {
    duplicatesExcluded: [
      { file: "5graph.json", duplicateOf: "Paper generator.json", project: "exampaperpro" },
      { file: "graph1.json", duplicateOf: "gmail agent.json", project: "multimodal-google-agent" }
    ],
    sharedRepoSlices: [
      { project: "100-projects-student-portal", sharedWith: "ptut-100-projects", file: "100 Projrcts app.json" }
    ],
    unmappedWorkspaceGraphs: [
      { file: "Plaza Hub.json", reason: "Real estate plaza booking/CCR repository not included among the 23 portfolio mockups" }
    ],
    vendorNoiseFiltered: [
      { file: "ASTC Site.json", excludedPath: ".agents/skills/" },
      { file: "school.json", excludedPath: "vendor/ (Composer AWS SDK, Guzzle, PHPMailer)" },
      { file: "100 Projrcts app.json", excludedPath: ".agents/skills/" },
      { file: "3graph.json", excludedPath: "game.html, bomb.html (unrelated mini-games)" },
      { file: "4graph.json", excludedPath: "C++ DSA files and sales_tracking workbook outside LinkedinPost.html" }
    ]
  },
  threeUniverses: THREE_UNIVERSES,
  philosophy: PHILOSOPHY,
  beyondScreen: BEYOND_SCREEN,
  sdlc: SDLC_DATA,
  galaxies: GALAXIES,
  projects: builtProjects,
  recordStars: RECORD_STARS,
  recordEdges: RECORD_EDGES
};

const atlasPath = path.join(DATA_DIR, "atlas-data.json");
const atlasJson = JSON.stringify(atlasPayload) + "\n";
fs.writeFileSync(atlasPath, atlasJson, "utf8");

/* -------------------------------------------------------------------------- */
/* Automated Strict Verification Assertions                                   */
/* -------------------------------------------------------------------------- */

const errors = [];

// 1. Check zero em/en dashes and zero phone number across atlas-data.json, constellations/*.json, site.config.js
const filesToScan = [
  atlasPath,
  path.join(PORTFOLIO_DIR, "site.config.js"),
  ...builtProjects.map(p => path.join(CONSTELLATIONS_DIR, `${p.slug}.json`))
];
for (const fp of filesToScan) {
  const txt = fs.readFileSync(fp, "utf8");
  if (/[\u2013\u2014]/.test(txt)) {
    errors.push(`Em/en dash detected in ${path.relative(PORTFOLIO_DIR, fp)}`);
  }
  if (/0307|4475262/.test(txt)) {
    errors.push(`Phone number leaked in ${path.relative(PORTFOLIO_DIR, fp)}`);
  }
}

// 2. Verify exact flagship slugs & order
const expectedFlagships = [
  "astc-portal",
  "ptut-100-projects",
  "sited-2027",
  "guidelens",
  "taxflow-ai",
  "axovion-crm",
  "ptut-guard-ai",
  "n8n-automation-suite"
];
const actualFlagships = builtProjects.filter(p => p.isFlagship).map(p => p.slug);
if (JSON.stringify(actualFlagships) !== JSON.stringify(expectedFlagships)) {
  errors.push(`Flagship order mismatch: ${JSON.stringify(actualFlagships)}`);
}

// 3. Verify DocAudit Studio & AICA are R&D Prototype (never Live)
for (const protoSlug of ["docaudit-studio", "aica-erp"]) {
  const p = builtProjects.find(x => x.slug === protoSlug);
  if (!p || p.status !== "R&D Prototype") {
    errors.push(`Status honesty failed for ${protoSlug}: got ${p?.status}`);
  }
}

// 4. Verify v4.0.0 XY widescreen spacing, clearances, ring hues, bounding box, and origin clearance
const revealOrders = new Set();
let minClearance = Infinity;
let minSolarRatioGap = Infinity;
let minPlanetGap = Infinity;
let minDist3D = Infinity;
let closestPair = "";
let tightestPair = "";
let minX = Infinity, maxX = -Infinity;
let minY = Infinity, maxY = -Infinity;
let minZ = Infinity, maxZ = -Infinity;

const ordered = [...builtProjects].sort((a, b) => a.revealOrder - b.revealOrder);
const innerOrdered = ordered.filter(p => p.ringTier === "inner");
const outerOrdered = ordered.filter(p => p.ringTier === "outer");

for (const ringList of [innerOrdered, outerOrdered]) {
  for (let k = 0; k < ringList.length; k++) {
    const curr = ringList[k];
    const next = ringList[(k + 1) % ringList.length];
    if (curr.accentHex === next.accentHex) {
      errors.push(`Adjacent same accentHex on ${curr.ringTier} ring: ${curr.slug} & ${next.slug} (${curr.accentHex})`);
    }
  }
}

for (const p of ordered) {
  if (revealOrders.has(p.revealOrder)) errors.push(`Duplicate revealOrder ${p.revealOrder}`);
  revealOrders.add(p.revealOrder);
  if (!/^#[0-9a-f]{6}$/i.test(p.accentHex || "") || !/^#[0-9a-f]{6}$/i.test(p.secondaryHex || "")) {
    errors.push(`Invalid accentHex/secondaryHex for ${p.slug}`);
  }
  const [ax, ay, az] = p.anchor;
  if (ax < minX) minX = ax;
  if (ax > maxX) maxX = ax;
  if (ay < minY) minY = ay;
  if (ay > maxY) maxY = ay;
  if (az < minZ) minZ = az;
  if (az > maxZ) maxZ = az;

  if (ax < -104 || ax > 112 || ay < -66 || ay > 66 || az < -42 || az > 38) {
    errors.push(`Anchor out of XY widescreen bounds for ${p.slug}: [${ax}, ${ay}, ${az}]`);
  }
  if (p.planetRadius < 3.3 || p.planetRadius > 5.0) {
    errors.push(`planetRadius out of [3.3, 5.0] for ${p.slug}: ${p.planetRadius}`);
  }
  if (p.solarRadius < 13.5 || p.solarRadius > 22.0) {
    errors.push(`solarRadius out of [13.5, 22.0] for ${p.slug}: ${p.solarRadius}`);
  }
  if (!Array.isArray(p.orbitalRings) || p.orbitalRings.length < 5 || p.orbitalRings.length > 7) {
    errors.push(`orbitalRings count out of [5, 7] for ${p.slug}: ${p.orbitalRings?.length}`);
  }
  if (!Array.isArray(p.diskTilt) || p.diskTilt.length !== 2 || Math.abs(p.diskTilt[0]) > 0.36 || Math.abs(p.diskTilt[1]) > 0.36) {
    errors.push(`diskTilt invalid for ${p.slug}: ${JSON.stringify(p.diskTilt)}`);
  }

  const distToOrigin = Math.hypot(ax, ay, az);
  if (distToOrigin <= p.solarRadius + 12.0) {
    errors.push(`System ${p.slug} too close to originNode (dist=${distToOrigin.toFixed(2)}, req > ${(p.solarRadius + 12).toFixed(2)})`);
  }
}

for (let i = 0; i < builtProjects.length; i++) {
  for (let j = i + 1; j < builtProjects.length; j++) {
    const a = builtProjects[i];
    const b = builtProjects[j];
    const dx = a.anchor[0] - b.anchor[0];
    const dy = a.anchor[1] - b.anchor[1];
    const dz = a.anchor[2] - b.anchor[2];
    const d3 = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const clearance = d3 - (a.solarRadius + b.solarRadius);
    const solarReq = (a.solarRadius + b.solarRadius) * 0.78;
    const planetReq = a.planetRadius + b.planetRadius + 14.0;
    const solarGap = d3 - solarReq;
    const planetGap = d3 - planetReq;

    if (d3 < minDist3D) {
      minDist3D = d3;
      closestPair = `${a.slug} <-> ${b.slug}`;
    }
    if (solarGap < minSolarRatioGap) {
      minSolarRatioGap = solarGap;
      tightestPair = `${a.slug} <-> ${b.slug} (d3=${d3.toFixed(2)}, req78=${solarReq.toFixed(2)}, rSum=${(a.solarRadius + b.solarRadius).toFixed(2)})`;
    }
    if (planetGap < minPlanetGap) minPlanetGap = planetGap;
    if (clearance < minClearance) minClearance = clearance;

    if (d3 <= planetReq) {
      errors.push(`Planet clearance violation: ${a.slug} <-> ${b.slug} (d3=${d3.toFixed(2)} <= ${planetReq.toFixed(2)})`);
    }
    if (d3 <= solarReq) {
      errors.push(`Solar 0.78x overlap violation: ${a.slug} <-> ${b.slug} (d3=${d3.toFixed(2)} <= ${solarReq.toFixed(2)})`);
    }
  }
}

// Verify Galaxy IV recordStars don't collide with radial project systems
const recCenter = GALAXIES.find(g => g.id === "record").center;
for (const rs of RECORD_STARS) {
  const wx = recCenter[0] + rs.x;
  const wy = recCenter[1] + rs.y;
  const wz = recCenter[2] + rs.z;
  for (const p of builtProjects) {
    const d3 = Math.hypot(wx - p.anchor[0], wy - p.anchor[1], wz - p.anchor[2]);
    if (d3 < p.solarRadius + 6.0) {
      errors.push(`Record star ${rs.id} too close to ${p.slug} (d3=${d3.toFixed(2)})`);
    }
  }
}

// 5. Verify atlas-data.json matches constellations/*.json totals, 3-tier star fields, and 1:1 particleCloud
let sumUnivStars = 0;
let sumUnivEdges = 0;
let sumDetailStars = 0;
let sumDetailEdges = 0;
let sumParticles = 0;
const VALID_KINDS = new Set(["repo", "dir", "file", "symbol"]);
for (const p of builtProjects) {
  sumUnivStars += p.stars.length;
  sumUnivEdges += p.edges.length;
  sumParticles += p.particleCount;
  const detailObj = JSON.parse(fs.readFileSync(path.join(CONSTELLATIONS_DIR, `${p.slug}.json`), "utf8"));
  sumDetailStars += detailObj.stars.length;
  sumDetailEdges += detailObj.edges.length;
  if (p.stars.length !== detailObj.stars.length || p.edges.length !== detailObj.edges.length) {
    errors.push(`Mismatch between atlas-data.json and constellations/${p.slug}.json`);
  }
  if (p.stars.length === 0) errors.push(`Project ${p.slug} has 0 universe stars`);
  if (p.stars[0]?.kind !== "repo" || p.stars[0].x !== 0 || p.stars[0].y !== 0 || p.stars[0].z !== 0) {
    errors.push(`Project ${p.slug} star[0] must be kind="repo" at [0,0,0]`);
  }
  if (!Array.isArray(p.particleCloud) || p.particleCloud.length !== p.stats.nodes * 5 || p.particleCount !== p.stats.nodes) {
    errors.push(`particleCloud mismatch for ${p.slug}: len=${p.particleCloud?.length}, count=${p.particleCount}, stats.nodes=${p.stats.nodes}`);
  }
  for (let i = 0; i < p.particleCloud.length; i += 5) {
    const r = p.particleCloud[i];
    const theta = p.particleCloud[i + 1];
    const yOff = p.particleCloud[i + 2];
    const rIdx = p.particleCloud[i + 3];
    const w = p.particleCloud[i + 4];
    if (
      !Number.isFinite(r) ||
      !Number.isFinite(theta) ||
      !Number.isFinite(yOff) ||
      !Number.isInteger(rIdx) ||
      rIdx < 0 ||
      rIdx >= p.orbitalRings.length ||
      w < 0.25 ||
      w > 1.0
    ) {
      errors.push(`Invalid particle tuple in ${p.slug} at index ${i}`);
      break;
    }
  }
  for (const s of p.stars) {
    if (!s.label || !VALID_KINDS.has(s.kind) || Number.isNaN(s.x) || Number.isNaN(s.y) || Number.isNaN(s.z)) {
      errors.push(`Invalid star in ${p.slug}: ${JSON.stringify(s)}`);
    }
    if (s.kind === "dir") {
      if (!p.orbitalRings.includes(s.orbitRadius) || s.orbitSpeed < 0.12 || s.orbitSpeed > 0.38) {
        errors.push(`Dir orbital parameters not snapped/in-range in ${p.slug}: ${JSON.stringify(s)}`);
      }
    }
    if ((s.kind === "file" || s.kind === "symbol") && !s.dirId) {
      errors.push(`Missing dirId on ${s.kind} star in ${p.slug}: ${s.id}`);
    }
  }
  for (const e of p.edges) {
    const [u, v, w, ek] = e;
    if (u < 0 || v < 0 || u >= p.stars.length || v >= p.stars.length || u === v || Number.isNaN(w) || (ek !== 0 && ek !== 1)) {
      errors.push(`Invalid edge in ${p.slug}: ${JSON.stringify(e)}`);
    }
  }
}

const atlasSizeBytes = fs.statSync(atlasPath).size;
if (atlasSizeBytes >= 4 * 1024 * 1024) {
  errors.push(`atlas-data.json exceeds 4 MB limit: ${atlasSizeBytes} bytes`);
}

if (errors.length > 0) {
  console.error("BUILD VERIFICATION FAILED:");
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}

/* -------------------------------------------------------------------------- */
/* Print Summary Report                                                       */
/* -------------------------------------------------------------------------- */

const atlasSizeKB = (atlasSizeBytes / 1024).toFixed(1);
const detailTotalKB = (
  builtProjects.reduce((sum, p) => sum + fs.statSync(path.join(CONSTELLATIONS_DIR, `${p.slug}.json`)).size, 0) / 1024
).toFixed(1);

const universeTotals = {
  totalParticles: sumParticles,
  totalStars: sumUnivStars,
  totalEdges: sumUnivEdges,
  detailTotalStars: sumDetailStars,
  detailTotalEdges: sumDetailEdges,
  totalDirs: auditRows.reduce((s, r) => s + r.dirs, 0),
  totalFiles: auditRows.reduce((s, r) => s + r.files, 0),
  totalSymbols: auditRows.reduce((s, r) => s + r.syms, 0),
  uniqueRepos: totals.uniqueCodebases,
  boundingBox: {
    x: [round3(minX), round3(maxX)],
    y: [round3(minY), round3(maxY)],
    z: [round3(minZ), round3(maxZ)]
  }
};

console.log("ATLAS DATA BUILD SUCCEEDED (schemaVersion 4.0.0)\n");
console.log("Deduplicated First-Party Totals (22 unique repos -> 23 charted projects):");
console.log(JSON.stringify(totals, null, 2));
console.log("\nUniverse Particle Cloud & Hierarchy Totals:");
console.log(JSON.stringify(universeTotals, null, 2));
console.log(
  `\nXY Widescreen Spacing Check: minDist3D=${minDist3D.toFixed(2)} (${closestPair}), minSolarRatioGap=${minSolarRatioGap.toFixed(2)} (${tightestPair}), minPlanetGap=${minPlanetGap.toFixed(2)}, minClearance=${minClearance.toFixed(2)}`
);
console.log(`Output Sizes: atlas-data.json=${atlasSizeKB} KB (${atlasSizeBytes} bytes) | 23 detail constellations=${detailTotalKB} KB\n`);

console.table(auditRows);

// Keep llms.txt, robots.txt, sitemap.xml, and semantic crawler HTML in sync
import("./build-seo-assets.mjs").catch(err => {
  console.error("Failed to sync SEO assets:", err);
  process.exit(1);
});

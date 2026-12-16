#!/usr/bin/env node
/**
 * Build-time SEO, LLM-readability, and Semantic Crawler Layer generator.
 *
 * Reads `site.config.js` and `data/atlas-data.json` and synchronizes:
 *   1. `llms.txt`        (Markdown summary for LLMs & AI agents at /llms.txt)
 *   2. `robots.txt`      (Explicitly allows *, GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended)
 *   3. `sitemap.xml`     (Canonical XML sitemap for / and /work/<slug>/ routes)
 *   4. `index.html`      (Injects <head> metadata + JSON-LD + invisible .sr-only semantic HTML)
 *   5. `work/<slug>/index.html` (Injects canonical + OG/Twitter + CreativeWork JSON-LD)
 *
 * Strictly zero visual UI changes: injected semantic HTML uses `.sr-only` with
 * `pointer-events: none` and zero layout, scrollbar, or z-index impact.
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORTFOLIO_DIR = path.resolve(__dirname, "../dist");

const require = createRequire(import.meta.url);
const SITE_CONFIG = require(path.join(PORTFOLIO_DIR, "site.config.js"));
const atlasData = JSON.parse(fs.readFileSync(path.join(PORTFOLIO_DIR, "data", "atlas-data.json"), "utf8"));

for (const p of atlasData.projects) p.caseStudyUrl = 'work/' + p.slug + '/';
const BASE_URL = (SITE_CONFIG.links?.portfolioUrl || "https://muneebs-portfolio-alpha.vercel.app").replace(/\/+$/, "");
const TODAY = new Date().toISOString().slice(0, 10);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanInline(str) {
  return String(str ?? "").replace(/\s+/g, " ").trim();
}

function collectSkills(projects) {
  const seen = new Set();
  const skills = [];
  const coreSkills = [
    "Artificial Intelligence",
    "Multi-Agent Systems",
    "Full-Stack Web Engineering",
    "Rust & Tauri Desktop Software",
    "Windows UI Automation (UIA)",
    "Model Context Protocol (MCP)",
    "TypeScript",
    "Python",
    "FastAPI",
    "Next.js",
    "React",
    "Node.js",
    "Three.js & WebGL",
    "PostgreSQL",
    "SQLite",
    "n8n Workflow Automation",
    "Applied AI Training"
  ];
  for (const s of coreSkills) {
    if (!seen.has(s.toLowerCase())) {
      seen.add(s.toLowerCase());
      skills.push(s);
    }
  }
  for (const p of projects) {
    for (const item of p.stack || []) {
      const clean = cleanInline(item);
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        skills.push(clean);
      }
    }
  }
  return skills;
}

function resolveProjectLinks(project) {
  const override = SITE_CONFIG.projectOverrides?.[project.slug] || {};
  const liveUrl = project.liveUrl || "";
  const landingUrl = override.landingPageUrl || "";
  const caseStudyUrl = project.caseStudyUrl ? `${BASE_URL}/${project.caseStudyUrl.replace(/^\/+/, "")}` : "";
  return { liveUrl, landingUrl, caseStudyUrl };
}

function buildContactLinks() {
  const l = SITE_CONFIG.links || {};
  return [
    { label: "Portfolio", url: BASE_URL },
    { label: "Axovion.io (Company)", url: l.axovion },
    { label: "Email (Personal)", url: l.email ? `mailto:${l.email}` : "" },
    { label: "Email (Work)", url: l.workEmail ? `mailto:${l.workEmail}` : "" },
    { label: "LinkedIn", url: l.linkedin },
    { label: "GitHub (Primary)", url: l.github },
    { label: "GitHub (Secondary)", url: l.githubSecondary },
    { label: "YouTube (@axovionsi)", url: l.youtubeUrl },
    { label: "GuideLens Landing Page", url: l.guidelensLanding },
    { label: "GuideLens Demo Video", url: l.guidelensDemo }
  ].filter(item => Boolean(item.url));
}

function buildLlmsTxt(skills, contacts) {
  const id = SITE_CONFIG.identity || {};
  const totals = atlasData.totals || {};
  const lines = [];

  lines.push(`# ${id.name || "Muneeb Ur Rehman"} - The Systems Atlas`);
  lines.push("");
  lines.push(`> ${cleanInline(id.headline || "")}`);
  lines.push("");
  lines.push(`${cleanInline(id.subheadline || "")}`);
  lines.push("");
  lines.push(`- Location: ${id.location || "Lahore, Pakistan"}`);
  lines.push(`- Availability: ${id.availability || "Available globally for remote engineering, consulting and training"}`);
  lines.push(`- Canonical Portfolio: ${BASE_URL}/`);
  lines.push(
    `- Indexed Scale: ${totals.chartedProjects || 23} charted projects (${totals.uniqueCodebases || 22} unique codebases, ${(totals.totalNodes || 13488).toLocaleString("en-US")} Graphify nodes, ${(totals.totalLinks || 27537).toLocaleString("en-US")} dependency links, ${(totals.totalSourceFiles || 1585).toLocaleString("en-US")} source files)`
  );
  lines.push("");

  lines.push("## Contact & Social Links");
  lines.push("");
  for (const c of contacts) {
    lines.push(`- ${c.label}: ${c.url}`);
  }
  lines.push("");

  lines.push("## Skills & Technologies");
  lines.push("");
  lines.push(skills.join(", "));
  lines.push("");

  if (Array.isArray(atlasData.philosophy) && atlasData.philosophy.length > 0) {
    lines.push("## Engineering Philosophy");
    lines.push("");
    for (const item of atlasData.philosophy) {
      lines.push(`- **${cleanInline(item.title)}**: ${cleanInline(item.detail)}`);
    }
    lines.push("");
  }

  if (atlasData.threeUniverses) {
    lines.push("## Track Record");
    lines.push("");
    for (const u of Object.values(atlasData.threeUniverses)) {
      lines.push(`- **${cleanInline(u.count)} ${cleanInline(u.label)}**: ${cleanInline(u.detail)}`);
    }
    lines.push("");
  }

  if (Array.isArray(atlasData.beyondScreen) && atlasData.beyondScreen.length > 0) {
    lines.push("## Beyond the Screen");
    lines.push("");
    for (const b of atlasData.beyondScreen) {
      lines.push(`- **${cleanInline(b.title)}**: ${cleanInline(b.detail)}`);
    }
    lines.push("");
  }

  lines.push("## Projects (23 Charted Systems)");
  lines.push("");
  for (const p of atlasData.projects || []) {
    const { liveUrl, landingUrl, caseStudyUrl } = resolveProjectLinks(p);
    lines.push(`### ${cleanInline(p.name)} (${cleanInline(p.status)} | ${cleanInline(p.domain)})`);
    lines.push("");
    lines.push(`${cleanInline(p.oneLiner)}`);
    lines.push("");
    if (p.stats) {
      lines.push(
        `- Graphify Metrics: ${p.stats.nodes} nodes, ${p.stats.files} files, ${p.stats.communities} communities, ${p.stats.links} dependency links`
      );
    }
    if (Array.isArray(p.stack) && p.stack.length > 0) {
      lines.push(`- Tech Stack: ${p.stack.map(cleanInline).join(", ")}`);
    }
    if (p.narrative) {
      if (p.narrative.role) lines.push(`- Role: ${cleanInline(p.narrative.role)} (${cleanInline(p.narrative.period)})`);
      if (p.narrative.problem) lines.push(`- Problem: ${cleanInline(p.narrative.problem)}`);
      if (p.narrative.architecture) lines.push(`- Architecture: ${cleanInline(p.narrative.architecture)}`);
      if (p.narrative.outcome) lines.push(`- Outcome: ${cleanInline(p.narrative.outcome)}`);
    }
    if (liveUrl) lines.push(`- Live URL: ${liveUrl}`);
    if (landingUrl && landingUrl !== liveUrl) lines.push(`- Landing Page: ${landingUrl}`);
    if (caseStudyUrl) lines.push(`- Case Study: ${caseStudyUrl}`);
    lines.push("");
  }

  return lines.join("\n");
}

function buildRobotsTxt() {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
    "",
    `Sitemap: ${BASE_URL}/sitemap.xml`,
    ""
  ].join("\n");
}

function buildSitemapXml() {
  const urls = [
    { loc: `${BASE_URL}/`, priority: "1.0", changefreq: "weekly" },
    ...['work','business','education','hiring','ventures','about'].map(page=>({loc:BASE_URL+'/'+page+'/',priority:'0.8',changefreq:'weekly'})),
    { loc: `${BASE_URL}/llms.txt`, priority: "0.8", changefreq: "weekly" }
  ];
  for (const p of atlasData.projects || []) {
    if (p.caseStudyUrl) {
      urls.push({
        loc: `${BASE_URL}/${p.caseStudyUrl.replace(/^\/+/, "")}`,
        priority: "0.9",
        changefreq: "monthly"
      });
    }
  }
  const items = urls
    .map(
      u =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}

function buildJsonLd(skills) {
  const id = SITE_CONFIG.identity || {};
  const l = SITE_CONFIG.links || {};
  const sameAs = [l.axovion, l.linkedin, l.github, l.githubSecondary, l.youtubeUrl].filter(Boolean);

  const projectItems = (atlasData.projects || []).map((p, idx) => {
    const { liveUrl, landingUrl, caseStudyUrl } = resolveProjectLinks(p);
    const projectUrl = caseStudyUrl || liveUrl || landingUrl || `${BASE_URL}/#${p.slug}`;
    return {
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "SoftwareApplication",
        name: cleanInline(p.name),
        description: cleanInline(p.oneLiner),
        applicationCategory: cleanInline(p.domain),
        operatingSystem: "Web, Windows, Linux",
        url: projectUrl,
        ...(liveUrl && liveUrl !== projectUrl ? { sameAs: liveUrl } : {}),
        keywords: (p.stack || []).map(cleanInline).join(", "),
        author: { "@id": `${BASE_URL}/#person` }
      }
    };
  });

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${BASE_URL}/#person`,
        name: id.name || "Muneeb Ur Rehman",
        jobTitle: cleanInline(id.headline || "Full-Stack AI & Desktop Product Builder"),
        description: cleanInline(id.subheadline || ""),
        url: `${BASE_URL}/`,
        image: `${BASE_URL}/assets/muneeb.webp`,
        email: l.email ? `mailto:${l.email}` : undefined,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Lahore",
          addressRegion: "Punjab",
          addressCountry: "PK"
        },
        worksFor: {
          "@type": "Organization",
          name: "Axovion.io",
          url: l.axovion || "https://www.axovion.io/"
        },
        sameAs,
        knowsAbout: skills
      },
      {
        "@type": "WebSite",
        "@id": `${BASE_URL}/#website`,
        name: "Muneeb Ur Rehman, The Systems Atlas",
        url: `${BASE_URL}/`,
        description:
          "AI agents, Rust desktop tools, and sovereign university platforms built by Muneeb Ur Rehman in Lahore, charted live as a 3D radial galaxy from 23 projects across 22 codebases.",
        author: { "@id": `${BASE_URL}/#person` }
      },
      {
        "@type": "ItemList",
        "@id": `${BASE_URL}/#projects`,
        name: "Portfolio Projects by Muneeb Ur Rehman",
        numberOfItems: projectItems.length,
        itemListElement: projectItems
      }
    ]
  };

  return JSON.stringify(graph, null, 2).replace(/<\/script/gi, "<\\/script");
}

function buildHeadSeoBlock(skills) {
  const id = SITE_CONFIG.identity || {};
  const title = "Muneeb Ur Rehman, The Systems Atlas";
  const desc =
    "AI agents, Rust desktop tools, and sovereign university platforms built by Muneeb Ur Rehman in Lahore, charted live as a 3D radial galaxy from 23 projects across 22 codebases.";
  const ogImage = `${BASE_URL}/assets/muneeb.webp`;
  const jsonLd = buildJsonLd(skills);

  return [
    "  <!-- SEO:HEAD_START -->",
    `  <link rel="canonical" href="${escapeHtml(BASE_URL)}/">`,
    `  <link rel="alternate" type="text/plain" title="LLMs.txt" href="/llms.txt">`,
    `  <meta name="author" content="${escapeHtml(id.name || "Muneeb Ur Rehman")}">`,
    `  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">`,
    `  <meta property="og:type" content="website">`,
    `  <meta property="og:title" content="${escapeHtml(title)}">`,
    `  <meta property="og:description" content="${escapeHtml(desc)}">`,
    `  <meta property="og:url" content="${escapeHtml(BASE_URL)}/">`,
    `  <meta property="og:site_name" content="${escapeHtml(title)}">`,
    `  <meta property="og:image" content="${escapeHtml(ogImage)}">`,
    `  <meta property="og:image:alt" content="Portrait of Muneeb Ur Rehman, Founder of Axovion.io">`,
    `  <meta name="twitter:card" content="summary_large_image">`,
    `  <meta name="twitter:title" content="${escapeHtml(title)}">`,
    `  <meta name="twitter:description" content="${escapeHtml(desc)}">`,
    `  <meta name="twitter:image" content="${escapeHtml(ogImage)}">`,
    `  <script type="application/ld+json">\n${jsonLd}\n  </script>`,
    "  <!-- SEO:HEAD_END -->"
  ].join("\n");
}

function buildSemanticBodyBlock(skills, contacts) {
  const id = SITE_CONFIG.identity || {};
  const totals = atlasData.totals || {};

  const skillItems = skills.map(s => `          <li>${escapeHtml(s)}</li>`).join("\n");
  const contactItems = contacts
    .map(c => `          <li><a href="${escapeHtml(c.url)}">${escapeHtml(c.label)}: ${escapeHtml(c.url)}</a></li>`)
    .join("\n");

  const philosophyItems = (atlasData.philosophy || [])
    .map(p => `          <li><strong>${escapeHtml(p.title)}:</strong> ${escapeHtml(p.detail)}</li>`)
    .join("\n");

  const beyondItems = (atlasData.beyondScreen || [])
    .map(b => `          <li><strong>${escapeHtml(b.title)}:</strong> ${escapeHtml(b.detail)}</li>`)
    .join("\n");

  const projectArticles = (atlasData.projects || [])
    .map(p => {
      const { liveUrl, landingUrl, caseStudyUrl } = resolveProjectLinks(p);
      const stackHtml = (p.stack || []).map(s => `<li>${escapeHtml(s)}</li>`).join("");
      const links = [];
      if (liveUrl) links.push(`<a href="${escapeHtml(liveUrl)}">Live Deployment</a>`);
      if (landingUrl && landingUrl !== liveUrl) links.push(`<a href="${escapeHtml(landingUrl)}">Project Website</a>`);
      if (caseStudyUrl) links.push(`<a href="${escapeHtml(caseStudyUrl)}">Case Study</a>`);
      const statsLine = p.stats
        ? `${p.stats.nodes} Graphify nodes, ${p.stats.files} source files, ${p.stats.communities} communities, ${p.stats.links} dependency links.`
        : "";
      const nar = p.narrative
        ? `<p>Role: ${escapeHtml(p.narrative.role)} (${escapeHtml(p.narrative.period)}). Problem: ${escapeHtml(
            p.narrative.problem
          )} Architecture: ${escapeHtml(p.narrative.architecture)} Outcome: ${escapeHtml(p.narrative.outcome)}</p>`
        : "";
      return [
        `        <article>`,
        `          <h3>${escapeHtml(p.name)}</h3>`,
        `          <p>${escapeHtml(p.status)} | ${escapeHtml(p.domain)}. ${escapeHtml(p.oneLiner)}</p>`,
        statsLine ? `          <p>${escapeHtml(statsLine)}</p>` : "",
        nar ? `          ${nar}` : "",
        stackHtml ? `          <ul>${stackHtml}</ul>` : "",
        links.length > 0 ? `          <p>${links.join(" | ")}</p>` : "",
        `        </article>`
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return [
    "    <!-- SEO:BODY_START -->",
    '    <section class="sr-only" aria-label="Muneeb Ur Rehman Portfolio Overview and Project Directory">',
    `      <h1>${escapeHtml(id.name || "Muneeb Ur Rehman")} - ${escapeHtml(id.headline || "Full-Stack AI & Desktop Product Builder")}</h1>`,
    `      <p>${escapeHtml(id.subheadline || "")}</p>`,
    `      <p>Location: ${escapeHtml(id.location || "Lahore, Pakistan")}. ${escapeHtml(id.availability || "")}</p>`,
    `      <p>Portfolio Totals: ${totals.chartedProjects || 23} charted projects across ${totals.uniqueCodebases || 22} unique repositories, ${(totals.totalNodes || 13488).toLocaleString("en-US")} Graphify nodes, ${(totals.totalLinks || 27537).toLocaleString("en-US")} dependency links, and ${(totals.totalSourceFiles || 1585).toLocaleString("en-US")} source files.</p>`,
    "      <h2>Skills and Technologies</h2>",
    "      <ul>",
    skillItems,
    "      </ul>",
    "      <h2>Engineering Philosophy</h2>",
    "      <ul>",
    philosophyItems,
    "      </ul>",
    "      <h2>Beyond the Screen</h2>",
    "      <ul>",
    beyondItems,
    "      </ul>",
    "      <h2>Portfolio Projects</h2>",
    projectArticles,
    "      <h2>Contact and Links</h2>",
    "      <ul>",
    contactItems,
    "      </ul>",
    "    </section>",
    "    <!-- SEO:BODY_END -->"
  ].join("\n");
}

function replaceOrInsertBlock(content, startMarker, endMarker, newBlock, fallbackAnchor) {
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const lineStart = content.lastIndexOf("\n", startIdx);
    const prefix = lineStart === -1 ? "" : content.slice(0, lineStart + 1);
    const suffix = content.slice(endIdx + endMarker.length);
    return prefix + newBlock + suffix;
  }
  const anchorIdx = content.indexOf(fallbackAnchor);
  if (anchorIdx === -1) {
    throw new Error(`Anchor not found: ${fallbackAnchor}`);
  }
  return content.slice(0, anchorIdx) + newBlock + "\n" + content.slice(anchorIdx);
}

function updateCaseStudyPages() {
  let count = 0;
  for (const p of atlasData.projects || []) {
    if (!p.caseStudyUrl) continue;
    const htmlPath = path.join(PORTFOLIO_DIR, p.caseStudyUrl.replace(/^\/+/, ""), "index.html");
    if (!fs.existsSync(htmlPath)) continue;
    let html = fs.readFileSync(htmlPath, "utf8");
    const canonicalUrl = `${BASE_URL}/${p.caseStudyUrl.replace(/^\/+/, "")}`;
    const ogImage = p.mockup ? `${BASE_URL}/${p.mockup.replace(/^\/+/, "")}` : `${BASE_URL}/assets/muneeb.webp`;
    const jsonLd = JSON.stringify(
      {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: `${cleanInline(p.name)} Case Study`,
        description: cleanInline(p.oneLiner),
        url: canonicalUrl,
        image: ogImage,
        keywords: (p.stack || []).map(cleanInline).join(", "),
        author: {
          "@type": "Person",
          name: "Muneeb Ur Rehman",
          url: `${BASE_URL}/`
        }
      },
      null,
      2
    ).replace(/<\/script/gi, "<\\/script");

    const block = [
      "  <!-- SEO:CASE_START -->",
      `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">`,
      `  <meta property="og:type" content="article">`,
      `  <meta property="og:title" content="${escapeHtml(p.name)} Case Study, Muneeb Ur Rehman">`,
      `  <meta property="og:description" content="${escapeHtml(p.oneLiner)}">`,
      `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
      `  <meta property="og:image" content="${escapeHtml(ogImage)}">`,
      `  <meta name="twitter:card" content="summary_large_image">`,
      `  <meta name="twitter:title" content="${escapeHtml(p.name)} Case Study, Muneeb Ur Rehman">`,
      `  <meta name="twitter:description" content="${escapeHtml(p.oneLiner)}">`,
      `  <meta name="twitter:image" content="${escapeHtml(ogImage)}">`,
      `  <script type="application/ld+json">\n${jsonLd}\n  </script>`,
      "  <!-- SEO:CASE_END -->"
    ].join("\n");

    html = replaceOrInsertBlock(html, "<!-- SEO:CASE_START -->", "<!-- SEO:CASE_END -->", block, "</head>");
    fs.writeFileSync(htmlPath, html, "utf8");
    count += 1;
  }
  return count;
}

const skills = collectSkills(atlasData.projects || []);
const contacts = buildContactLinks();

fs.writeFileSync(path.join(PORTFOLIO_DIR, "llms.txt"), buildLlmsTxt(skills, contacts), "utf8");
fs.writeFileSync(path.join(PORTFOLIO_DIR, "robots.txt"), buildRobotsTxt(), "utf8");
fs.writeFileSync(path.join(PORTFOLIO_DIR, "sitemap.xml"), buildSitemapXml(), "utf8");

const indexPath = path.join(PORTFOLIO_DIR, "index.html");
let indexHtml = fs.readFileSync(indexPath, "utf8");
indexHtml = replaceOrInsertBlock(
  indexHtml,
  "<!-- SEO:HEAD_START -->",
  "<!-- SEO:HEAD_END -->",
  buildHeadSeoBlock(skills),
  "</head>"
);
indexHtml = replaceOrInsertBlock(
  indexHtml,
  "<!-- SEO:BODY_START -->",
  "<!-- SEO:BODY_END -->",
  buildSemanticBodyBlock(skills, contacts),
  "  </main>"
);
fs.writeFileSync(indexPath, indexHtml, "utf8");

const caseStudiesUpdated = updateCaseStudyPages();

console.log(
  JSON.stringify(
    {
      status: "ok",
      projects: (atlasData.projects || []).length,
      skills: skills.length,
      contacts: contacts.length,
      caseStudiesUpdated,
      files: ["llms.txt", "robots.txt", "sitemap.xml", "index.html"]
    },
    null,
    2
  )
);

import { mountFinder } from './finder.js';
import { mountAtlasHeroAndSky } from './atlas-canvas.js';

const ACCENT_KEY_MAP = {
  '#ffd166': 'gold',
  '#f5c26b': 'gold',
  '#ff9233': 'amber',
  '#ff8c42': 'amber',
  '#ff4769': 'crimson',
  '#f43f5e': 'crimson',
  '#f455d8': 'magenta',
  '#d946ef': 'magenta',
  '#38e8ff': 'cyan',
  '#38bdf8': 'cyan',
  '#4d8dff': 'blue',
  '#34e89e': 'emerald',
  '#34d399': 'emerald',
  '#a76bff': 'violet',
  '#818cf8': 'violet',
};

const GALAXY_ACCENT_DEFAULTS = {
  axovion: 'gold',
  institutions: 'cyan',
  systems: 'magenta',
  record: 'emerald',
};

const GALAXY_DISPLAY_NAMES = {
  axovion: 'Axovion.io',
  institutions: 'PTUT, ASTC & HEC',
  systems: 'Desktop & Systems',
  record: 'The Record',
};

const STATUS_BADGE_MAP = {
  Live: 'status-badge--live',
  'In Development': 'status-badge--dev',
  'R&D Prototype': 'status-badge--rd',
};

function formatNumber(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : String(n ?? '');
}

function accentHexToKey(hex, galaxyId) {
  const norm = typeof hex === 'string' ? hex.trim().toLowerCase() : '';
  return ACCENT_KEY_MAP[norm] || GALAXY_ACCENT_DEFAULTS[galaxyId] || 'gold';
}

function setStatusBadgeEl(el, statusText) {
  if (!el) return;
  el.textContent = statusText || 'Live';
  el.classList.remove('status-badge--live', 'status-badge--dev', 'status-badge--rd');
  el.classList.add(STATUS_BADGE_MAP[statusText] || 'status-badge--live');
}

function createLinkAnchor(href, label, primary = false, external = true) {
  const a = document.createElement('a');
  a.className = primary ? 'btn btn--primary' : 'btn btn--quiet';
  a.href = href;
  a.textContent = label;
  if (external) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

function createRightDrawer(onRequestClear, getAtlas) {
  const shell = document.querySelector('[data-universe-shell]');
  const drawer = document.getElementById('universe-drawer');
  const statusEl = drawer?.querySelector('[data-drawer-status]');
  const domainEl = drawer?.querySelector('[data-drawer-domain]');
  const titleEl = drawer?.querySelector('[data-drawer-title]');
  const closeBtn = drawer?.querySelector('[data-drawer-close]');
  const bodyEl = drawer?.querySelector('[data-drawer-body]');
  const nodeBox = drawer?.querySelector('[data-drawer-node-box]');
  const nodeKindEl = drawer?.querySelector('[data-drawer-node-kind]');
  const nodeLabelEl = drawer?.querySelector('[data-drawer-node-label]');
  const nodePathEl = drawer?.querySelector('[data-drawer-node-path]');
  const mediaEl = drawer?.querySelector('[data-drawer-media]');
  const imgEl = drawer?.querySelector('[data-drawer-img]');
  const statsEl = drawer?.querySelector('[data-drawer-stats]');
  const stackEl = drawer?.querySelector('[data-drawer-stack]');
  const overviewEl = drawer?.querySelector('[data-drawer-overview]');
  const linksEl = drawer?.querySelector('[data-drawer-links]');

  let catalogPromise;
  let currentSlug;
  const quickLink = drawer?.querySelector('[data-drawer-dossier]');
  function syncLocation(project, star) {
    const url = new URL(location.href);
    if (project) url.searchParams.set('project', project.slug);
    else url.searchParams.delete('project');
    if (star?.id && star.kind !== 'repo') url.searchParams.set('node', star.id);
    else url.searchParams.delete('node');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  function isOpen() {
    return Boolean(drawer && !drawer.hidden);
  }

  function close(notifyAtlas = true) {
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    shell?.classList.remove('is-drawer-open');
    if (notifyAtlas) syncLocation(null,null);
    if (notifyAtlas && typeof onRequestClear === 'function') {
      onRequestClear();
    }
  }

  function renderStats(entries) {
    if (!statsEl) return;
    statsEl.textContent = '';
    entries.forEach(([value, label]) => {
      const cell = document.createElement('div');
      cell.className = 'universe-drawer__stat';
      const valEl = document.createElement('span');
      valEl.className = 'universe-drawer__stat-val';
      valEl.textContent = value;
      const lblEl = document.createElement('span');
      lblEl.className = 'universe-drawer__stat-label';
      lblEl.textContent = label;
      cell.append(valEl, lblEl);
      statsEl.appendChild(cell);
    });
  }

  function renderStack(items) {
    if (!stackEl) return;
    stackEl.textContent = '';
    (Array.isArray(items) ? items : []).forEach((item) => {
      const li = document.createElement('li');
      li.className = 'universe-drawer__pill';
      li.textContent = item;
      stackEl.appendChild(li);
    });
  }

  function appendParagraph(parent, text, heading = null) {
    if (!parent || !text) return;
    if (heading) {
      const h = document.createElement('h3');
      h.className = 'universe-drawer__subhead';
      h.textContent = heading;
      parent.appendChild(h);
    }
    const p = document.createElement('p');
    p.className = 'universe-drawer__para';
    p.textContent = text;
    parent.appendChild(p);
  }

  function openProject(project, clickedStar = null) {
    if (!drawer || !project) return;
    const accentKey = accentHexToKey(project.accentHex, project.galaxy);
    drawer.setAttribute('data-accent-key', accentKey);

    setStatusBadgeEl(statusEl, project.status);
    if (domainEl) {
      domainEl.textContent = GALAXY_DISPLAY_NAMES[project.galaxy] || project.domain || 'Systems Atlas';
    }
    if (titleEl) {
      titleEl.textContent = project.name;
    }

    const star = clickedStar || project.stars?.[0] || null;
    currentSlug = project.slug;
    syncLocation(project, star);
    const starKind = star?.kind || 'repo';
    if (nodeBox) {
      if (star && starKind !== 'repo') {
        nodeBox.hidden = false;
        if (nodeKindEl) {
          nodeKindEl.textContent =
            starKind === 'dir' ? 'Directory Moon' : starKind === 'symbol' ? 'Code Symbol' : 'Source File';
        }
        if (nodeLabelEl) {
          nodeLabelEl.textContent = star.label || star.dir || project.name;
        }
        if (nodePathEl) {
          if (starKind === 'dir') {
            const symNote = star.nodeCount ? ` (${formatNumber(star.nodeCount)} modules)` : '';
            nodePathEl.textContent = `${star.dir || star.label}/${symNote}`;
          } else {
            nodePathEl.textContent = star.file || star.dir || project.graphSource || 'Graphify node';
          }
        }
      } else {
        nodeBox.hidden = true;
      }
    }

    const cfg = window.SITE_CONFIG || {};
    const override = cfg.projectOverrides?.[project.slug] || {};
    const links = cfg.links || {};

    if (mediaEl) mediaEl.classList.remove('is-portrait');
    if (imgEl) {
      imgEl.src = override.mockup || project.mockup;
      imgEl.alt = `${project.name} interface preview`;
      imgEl.width = 1344;
      imgEl.height = 756;
    }

    const dirCount = project.stars?.[0]?.dirCount ?? project.stars?.filter((s) => s.kind === 'dir').length ?? 0;
    const nodeCount = project.particleCount ?? project.stats?.nodes ?? 0;
    renderStats([
      [formatNumber(nodeCount), 'Modules'],
      [formatNumber(dirCount), 'Dirs'],
      [formatNumber(project.stats?.files ?? 0), 'Files'],
      [formatNumber(project.stats?.links ?? 0), 'Links'],
    ]);

    renderStack(project.stack);

    if (overviewEl) {
      overviewEl.textContent = '';
      appendParagraph(overviewEl, project.oneLiner);
      if (project.narrative?.problem) {
        appendParagraph(overviewEl, project.narrative.problem, 'Problem');
      }
      if (project.narrative?.architecture) {
        appendParagraph(overviewEl, project.narrative.architecture, 'Architecture');
      }
      if (project.narrative?.outcome) {
        appendParagraph(overviewEl, project.narrative.outcome, 'Outcome');
      }
      // Keep the full public catalog off the portrait's initial download path.
      if (!project.narrative) {
        catalogPromise ??= fetch('/portfolio.json').then(response => response.json());
        catalogPromise.then(({ projects }) => {
          if (currentSlug !== project.slug || overviewEl.querySelector('h3')) return;
          const story = projects.find(p => p.slug === currentSlug);
          if (!story) return;
          appendParagraph(overviewEl, story.problem, 'Problem');
          appendParagraph(overviewEl, story.design, 'Architecture');
          appendParagraph(overviewEl, story.outcome, 'Outcome');
        }).catch(() => { catalogPromise = null; });
      }
    }

    if (linksEl) {
      linksEl.textContent = '';
      if (project.slug) {
        const base = project.caseStudyUrl || '/work/' + project.slug + '/';
        const target = star && star.kind !== 'repo' ? base + '?node=' + encodeURIComponent(star.id) + '#constellation-title' : base;
        const dossierLink = createLinkAnchor(target, 'Dossier', true, false);
        const openDossier = (event) => {
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          const ctrl = typeof getAtlas === 'function' ? getAtlas() : null;
          if (
            reduced ||
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !ctrl ||
            typeof ctrl.warpToCaseStudy !== 'function'
          ) {
            return;
          }
          event.preventDefault();
          const targetHref = dossierLink.getAttribute('href');
          close(false);
          ctrl.warpToCaseStudy(project.slug, () => {
            window.location.href = targetHref;
          });
        };
        dossierLink.addEventListener('click', openDossier);
        if (quickLink) {
          quickLink.href = target;
          quickLink.hidden = false;
          quickLink.onclick = openDossier;
        }
        linksEl.appendChild(dossierLink);
      }
      const liveHref = override.landingPageUrl || project.liveUrl;
      if (liveHref) {
        linksEl.appendChild(createLinkAnchor(liveHref, project.status === 'Live' ? 'Live System' : 'Product site', false, true));
      }
      if (project.slug === 'guidelens' && links.guidelensDemo) {
        linksEl.appendChild(createLinkAnchor(links.guidelensDemo, 'Watch Demo', false, true));
      }
      if (links.axovion && liveHref !== links.axovion) {
        linksEl.appendChild(createLinkAnchor(links.axovion, 'Axovion.io', false, true));
      }
      if (links.youtubeUrl) {
        linksEl.appendChild(createLinkAnchor(links.youtubeUrl, links.youtubeHandle || '@axovionsi', false, true));
      }
      if (links.github) {
        linksEl.appendChild(createLinkAnchor(links.github, 'GitHub', false, true));
      }
      if (links.linkedin) {
        linksEl.appendChild(createLinkAnchor(links.linkedin, 'LinkedIn', false, true));
      }
    }

    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    shell?.classList.add('is-drawer-open');
    if (bodyEl) bodyEl.scrollTop = 0;
  }

  function openCoreProfile(totals = {}) {
    currentSlug = null;
    if (quickLink) quickLink.hidden = true;
    syncLocation(null,null);
    if (!drawer) return;
    drawer.setAttribute('data-accent-key', 'gold');

    const cfg = window.SITE_CONFIG || {};
    const identity = cfg.identity || {};
    const links = cfg.links || {};

    setStatusBadgeEl(statusEl, 'Founder & Architect');
    if (domainEl) domainEl.textContent = identity.location || 'Lahore, Pakistan';
    if (titleEl) titleEl.textContent = identity.name || 'Muneeb Ur Rehman';

    if (nodeBox) nodeBox.hidden = true;
    if (mediaEl) mediaEl.classList.add('is-portrait');
    if (imgEl) {
      imgEl.src = identity.photo || 'assets/muneeb.webp';
      imgEl.alt = 'Studio portrait of Muneeb Ur Rehman';
      imgEl.width = 662;
      imgEl.height = 732;
    }

    renderStats([
      [formatNumber(totals.chartedProjects ?? 23), 'Systems'],
      [formatNumber(totals.totalNodes ?? 13488), 'Modules'],
      [formatNumber(totals.totalLinks ?? 27537), 'Links'],
      ['100+', 'FYPs Governed'],
    ]);

    renderStack(['Axovion.io', 'Rust / Tauri', 'AI Agents', 'Next.js', 'SQLite / Postgres', 'PTUT ASTC', 'HEC Trainer']);

    if (overviewEl) {
      overviewEl.textContent = '';
      appendParagraph(
        overviewEl,
        identity.subheadline ||
          'Full-stack AI and desktop product builder, founder of Axovion.io, and institutional AI educator at PTUT and HEC.',
      );
      appendParagraph(
        overviewEl,
        'Built twenty-three projects across twenty-two codebases across omnichannel multi-tenant CRMs, sovereign university portals serving 100+ governed projects, and offline-first native Rust/Tauri desktop applications.',
        'Scope & Practice',
      );
      appendParagraph(
        overviewEl,
        `Work email: ${links.workEmail || 'ino@axovion.io'} | Direct email: ${links.email || 'muneebptut@gmail.com'}`,
        'Direct Contact',
      );
    }

    if (linksEl) {
      linksEl.textContent = '';
      linksEl.appendChild(createLinkAnchor('/about/', 'Background & résumé', true, false));
      if (links.axovion) linksEl.appendChild(createLinkAnchor(links.axovion, 'Axovion.io', true, true));
      if (links.workEmail) linksEl.appendChild(createLinkAnchor(`mailto:${links.workEmail}`, links.workEmail, false, false));
      if (links.email) linksEl.appendChild(createLinkAnchor(`mailto:${links.email}`, links.email, false, false));
      if (links.guidelensLanding) linksEl.appendChild(createLinkAnchor(links.guidelensLanding, 'GuideLens', false, true));
      if (links.guidelensDemo) linksEl.appendChild(createLinkAnchor(links.guidelensDemo, 'GuideLens Demo', false, true));
      if (links.youtubeUrl) linksEl.appendChild(createLinkAnchor(links.youtubeUrl, links.youtubeHandle || '@axovionsi', false, true));
      if (links.github) linksEl.appendChild(createLinkAnchor(links.github, 'GitHub', false, true));
      if (links.linkedin) linksEl.appendChild(createLinkAnchor(links.linkedin, 'LinkedIn', false, true));
    }

    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    shell?.classList.add('is-drawer-open');
    if (bodyEl) bodyEl.scrollTop = 0;
  }

  closeBtn?.addEventListener('click', () => close(true));

  return {
    openProject,
    openCoreProfile,
    close,
    isOpen,
  };
}

function buildAccordionSidebar(treeEl, projects, { onSelectProject, onSelectStar }) {
  if (!treeEl || !Array.isArray(projects)) {
    return {
      syncTourProject: () => {},
      setSelected: () => {},
      collapseAll: () => {},
    };
  }

  treeEl.textContent = '';
  const sorted = projects.slice().sort((a, b) => (a.revealOrder ?? 0) - (b.revealOrder ?? 0));
  const projectRefs = new Map();
  let autoExpandedSlug = null;
  let activeStarKey = null;

  function scrollChildIntoSidebar(el) {
    if (!el || !treeEl) return;
    const top = el.offsetTop;
    const bot = top + el.offsetHeight;
    const viewTop = treeEl.scrollTop;
    const viewBot = viewTop + treeEl.clientHeight;
    if (top < viewTop + 16) {
      treeEl.scrollTop = Math.max(0, top - 16);
    } else if (bot > viewBot - 16) {
      treeEl.scrollTop = Math.max(0, bot - treeEl.clientHeight + 16);
    }
  }

  function clearActiveHighlights() {
    treeEl.querySelectorAll('.is-active').forEach((n) => n.classList.remove('is-active'));
    treeEl.querySelectorAll('[aria-selected="true"]').forEach((n) => n.setAttribute('aria-selected', 'false'));
  }

  function ensureDirFilesRendered(proj, dirStar, dirWrap, filesContainer) {
    if (dirWrap.dataset.populated === 'true') return;
    dirWrap.dataset.populated = 'true';
    const children = proj.stars.filter(
      (s) => s.dirId === dirStar.id && (s.kind === 'file' || s.kind === 'symbol'),
    );
    children.sort((a, b) => (a.kind === 'file' ? -1 : 1) - (b.kind === 'file' ? -1 : 1));
    children.forEach((child) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tree-file-btn';
      btn.setAttribute('role', 'treeitem');
      btn.setAttribute('aria-selected', 'false');
      btn.dataset.starKey = `${proj.slug}::${child.id}`;

      const badge = document.createElement('span');
      badge.className = 'tree-file-btn__kind';
      badge.textContent = child.kind === 'file' ? 'F' : 'S';

      const lbl = document.createElement('span');
      lbl.className = 'tree-file-btn__label';
      lbl.textContent = child.label || child.file;

      btn.append(badge, lbl);
      btn.addEventListener('click', () => onSelectStar?.(proj, child));
      filesContainer.appendChild(btn);
    });
  }

  function setDirExpanded(proj, dirStar, dirWrap, caretBtn, filesContainer, expand) {
    if (expand) ensureDirFilesRendered(proj, dirStar, dirWrap, filesContainer);
    dirWrap.classList.toggle('is-open', expand);
    caretBtn.setAttribute('aria-expanded', expand ? 'true' : 'false');
    filesContainer.hidden = !expand;
  }

  function ensureProjectDirsRendered(proj, ref) {
    if (ref.populated) return;
    ref.populated = true;
    const dirs = proj.stars.filter((s) => s.kind === 'dir');
    dirs.forEach((dirStar) => {
      const dirWrap = document.createElement('div');
      dirWrap.className = 'tree-dir';
      dirWrap.dataset.dirKey = `${proj.slug}::${dirStar.id}`;

      const dirRow = document.createElement('div');
      dirRow.className = 'tree-dir__row';

      const caretBtn = document.createElement('button');
      caretBtn.type = 'button';
      caretBtn.className = 'tree-caret';
      caretBtn.setAttribute('aria-expanded', 'false');
      caretBtn.setAttribute('aria-label', `Toggle ${dirStar.label || dirStar.dir} files`);
      caretBtn.textContent = '>';

      const dirBtn = document.createElement('button');
      dirBtn.type = 'button';
      dirBtn.className = 'tree-dir__btn';
      dirBtn.setAttribute('role', 'treeitem');
      dirBtn.setAttribute('aria-selected', 'false');
      dirBtn.dataset.starKey = `${proj.slug}::${dirStar.id}`;
      dirBtn.textContent = dirStar.label || dirStar.dir || '.';

      const filesContainer = document.createElement('div');
      filesContainer.className = 'tree-files';
      filesContainer.hidden = true;

      caretBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        setDirExpanded(proj, dirStar, dirWrap, caretBtn, filesContainer, !dirWrap.classList.contains('is-open'));
      });

      dirBtn.addEventListener('click', () => {
        setDirExpanded(proj, dirStar, dirWrap, caretBtn, filesContainer, true);
        onSelectStar?.(proj, dirStar);
      });

      dirRow.append(caretBtn, dirBtn);
      dirWrap.append(dirRow, filesContainer);
      ref.dirsEl.appendChild(dirWrap);
    });
  }

  function setProjectExpanded(slug, expand) {
    const ref = projectRefs.get(slug);
    if (!ref) return;
    if (expand) ensureProjectDirsRendered(ref.proj, ref);
    ref.wrap.classList.toggle('is-open', expand);
    ref.caretBtn.setAttribute('aria-expanded', expand ? 'true' : 'false');
    ref.dirsEl.hidden = !expand;
  }

  sorted.forEach((proj) => {
    const wrap = document.createElement('div');
    wrap.className = 'tree-project';
    wrap.setAttribute('data-tree-project', proj.slug);
    wrap.setAttribute('data-accent-key', accentHexToKey(proj.accentHex, proj.galaxy));

    const row = document.createElement('div');
    row.className = 'tree-project__row';

    const caretBtn = document.createElement('button');
    caretBtn.type = 'button';
    caretBtn.className = 'tree-caret';
    caretBtn.setAttribute('aria-expanded', 'false');
    caretBtn.setAttribute('aria-label', `Toggle ${proj.name} directories`);
    caretBtn.textContent = '>';

    const projBtn = document.createElement('button');
    projBtn.type = 'button';
    projBtn.className = 'tree-project__btn';
    projBtn.setAttribute('role', 'treeitem');
    projBtn.setAttribute('aria-selected', 'false');
    projBtn.dataset.projectSlug = proj.slug;

    const swatch = document.createElement('span');
    swatch.className = 'tree-project__swatch';
    swatch.setAttribute('aria-hidden', 'true');

    const titleSpan = document.createElement('span');
    titleSpan.className = 'tree-project__label';
    titleSpan.textContent = proj.shortName || proj.name;

    const dirsEl = document.createElement('div');
    dirsEl.className = 'tree-dirs';
    dirsEl.hidden = true;

    const ref = { proj, wrap, row, caretBtn, projBtn, dirsEl, populated: false };
    projectRefs.set(proj.slug, ref);

    caretBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      setProjectExpanded(proj.slug, !wrap.classList.contains('is-open'));
    });

    projBtn.addEventListener('click', () => {
      setProjectExpanded(proj.slug, true);
      onSelectProject?.(proj);
    });

    projBtn.append(swatch, titleSpan);
    row.append(caretBtn, projBtn);
    wrap.append(row, dirsEl);
    treeEl.appendChild(wrap);
  });

  function syncTourProject(activeProj) {
    const nextSlug = activeProj?.slug || null;
    if (autoExpandedSlug && autoExpandedSlug !== nextSlug) {
      setProjectExpanded(autoExpandedSlug, false);
      const prevRef = projectRefs.get(autoExpandedSlug);
      prevRef?.wrap.classList.remove('is-touring');
    }
    autoExpandedSlug = nextSlug;
    if (nextSlug) {
      const ref = projectRefs.get(nextSlug);
      if (ref) {
        setProjectExpanded(nextSlug, true);
        ref.wrap.classList.add('is-touring');
        scrollChildIntoSidebar(ref.row);
      }
    }
  }

  function setSelected(project, star = null) {
    clearActiveHighlights();
    treeEl.querySelectorAll('.is-touring').forEach((n) => n.classList.remove('is-touring'));
    if (!project) {
      activeStarKey = null;
      return;
    }
    setProjectExpanded(project.slug, true);
    const ref = projectRefs.get(project.slug);
    if (!ref) return;
    ref.wrap.classList.add('is-active');

    if (star && star.kind !== 'repo') {
      activeStarKey = `${project.slug}::${star.id}`;
      if (star.dirId) {
        const dirWrap = ref.dirsEl.querySelector(`[data-dir-key="${project.slug}::${star.dirId}"]`);
        const dirStar = project.stars.find((s) => s.id === star.dirId);
        if (dirWrap && dirStar) {
          const caret = dirWrap.querySelector('.tree-caret');
          const filesBox = dirWrap.querySelector('.tree-files');
          if (caret && filesBox) {
            setDirExpanded(project, dirStar, dirWrap, caret, filesBox, true);
          }
        }
      }
      const starBtn = ref.dirsEl.querySelector(`[data-star-key="${activeStarKey}"]`);
      if (starBtn) {
        starBtn.classList.add('is-active');
        starBtn.setAttribute('aria-selected', 'true');
        scrollChildIntoSidebar(starBtn);
        return;
      }
    }

    activeStarKey = project.slug;
    ref.projBtn.setAttribute('aria-selected', 'true');
    scrollChildIntoSidebar(ref.row);
  }

  function collapseAll() {
    projectRefs.forEach((_, slug) => setProjectExpanded(slug, false));
  }

  return {
    syncTourProject,
    setSelected,
    collapseAll,
  };
}

function initSolarUniversePortfolio() {
  const shell = document.querySelector('[data-universe-shell]');
  const stage = document.querySelector('.atlas-stage');
  const canvasSlot = document.querySelector('[data-universe-slot]');
  const sidebarEl = document.getElementById('universe-sidebar');
  const collapseBtn = document.querySelector('[data-sidebar-collapse]');
  const expandBtn = document.querySelector('[data-sidebar-expand]');
  const coreBtn = document.querySelector('[data-select-core]');
  const treeEl = document.querySelector('[data-sidebar-tree]');
  const tourPill = document.querySelector('[data-tour-pill]');
  const scrollCue = document.querySelector('[data-origin-scroll-cue]');

  if (!stage) return null;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let atlas = null;
  let cachedTotals = {};
  let hasUserSelection = false;
  let coreActive = false;
  let focusedProjectSlug = null;

  if (reducedMotion) {
    shell?.classList.remove('is-origin');
    scrollCue?.classList.add('is-hidden');
  }

  let finder;
  function syncSidebarFocus() {
    const origin = shell.classList.contains('is-origin');
    if (sidebarEl) sidebarEl.inert = origin || shell.classList.contains('is-sidebar-collapsed');
    if (expandBtn) expandBtn.inert = origin;
  }
  syncSidebarFocus();

  function setSidebarCollapsed(collapsed) {
    shell?.classList.toggle('is-sidebar-collapsed', collapsed);
    syncSidebarFocus();
    if (sidebarEl) sidebarEl.setAttribute('aria-hidden', collapsed ? 'true' : 'false');
    collapseBtn?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    if (expandBtn) {
      expandBtn.hidden = !collapsed;
      expandBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    }
  }

  if (window.innerWidth < 768) {
    setSidebarCollapsed(true);
  }

  collapseBtn?.addEventListener('click', () => setSidebarCollapsed(true));
  const compactPanels = window.matchMedia('(max-width: 63.99rem)');
  let restoreTree = false;
  function fitPanels() {
    if (drawer.isOpen() && compactPanels.matches) {
      if (!shell.classList.contains('is-sidebar-collapsed')) {
        restoreTree = window.innerWidth >= 768;
        setSidebarCollapsed(true);
      }
    } else if (restoreTree) {
      restoreTree = false;
      setSidebarCollapsed(window.innerWidth < 768);
    }
  }
  compactPanels.addEventListener('change', fitPanels);
  expandBtn?.addEventListener('click', () => {
    if (compactPanels.matches && drawer.isOpen()) drawer.close(true);
    setSidebarCollapsed(false);
  });

  scrollCue?.addEventListener('click', () => {
    atlas?.igniteBigBang?.();
  });

  let sidebarApi = {
    syncTourProject: () => {},
    setSelected: () => {},
    collapseAll: () => {},
  };

  function setCoreButtonActive(active) {
    coreActive = Boolean(active);
    coreBtn?.setAttribute('aria-pressed', coreActive ? 'true' : 'false');
    coreBtn?.classList.toggle('is-active', coreActive);
  }

  const drawer = createRightDrawer(
    () => {
      hasUserSelection = false;
      focusedProjectSlug = null;
      setCoreButtonActive(false);
      sidebarApi.setSelected(null);
      fitPanels();
      atlas?.clearSelection?.();
    },
    () => atlas,
  );

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.isOpen()) {
      drawer.close(true);
    }
  });

  coreBtn?.addEventListener('click', () => {
    hasUserSelection = true;
    focusedProjectSlug = null;
    sidebarApi.setSelected(null);
    setCoreButtonActive(true);
    atlas?.focusCore?.();
    drawer.openCoreProfile(cachedTotals);
    fitPanels();
  });

  function updateTourPill(complete) {
    if (!tourPill || tourPill.dataset.tourState === (complete ? 'complete' : 'playing')) return;
    if (complete) {
      tourPill.textContent = 'Replay';
      tourPill.setAttribute('data-tour-state', 'complete');
      tourPill.setAttribute('aria-label', 'Replay radial galaxy intro');
    } else {
      tourPill.textContent = 'Skip';
      tourPill.setAttribute('data-tour-state', 'playing');
      tourPill.setAttribute('aria-label', 'Skip intro reveal and show all 23 systems');
    }
  }

  tourPill?.addEventListener('click', () => {
    const state = tourPill.getAttribute('data-tour-state');
    if (state === 'complete') {
      hasUserSelection = false;
      focusedProjectSlug = null;
      setCoreButtonActive(false);
      drawer.close(false);
      fitPanels();
      sidebarApi.collapseAll();
      const url = new URL(location.href);
      url.searchParams.delete('project');
      url.searchParams.delete('node');
      history.replaceState(history.state, '', url);
      sidebarApi.setSelected(null);
      updateTourPill(false);
      atlas?.replay?.();
    } else {
      updateTourPill(true);
      atlas?.skipIntro?.();
    }
  });

  atlas = mountAtlasHeroAndSky({
    container: stage,
    viewportEl: canvasSlot,
    dataUrl: './data/atlas-data.json',
    initialPhase: 'peak',
    initialFocusSlug: null,
    initialDormant: false,
    onReady: ({ projects, totals }) => {
      cachedTotals = totals || {};
      const fallback = document.querySelector('[data-atlas-fallback]');
      if (fallback) {
        fallback.setAttribute('data-atlas-mounted', 'true');
      }
      const actions = {
        onSelectProject: (proj, warp = true) => {
          hasUserSelection = true;
          setCoreButtonActive(false);
          const res = atlas?.focusProject?.(proj.slug, { warp });
          if (res?.warping) {
            if (window.innerWidth < 768) setSidebarCollapsed(true);
            return;
          }
          const hubStar = res?.star || proj.stars?.[0] || null;
          focusedProjectSlug = proj.slug;
          sidebarApi.setSelected(proj, hubStar);
          drawer.openProject(proj, hubStar);
          fitPanels();
        },
        onSelectStar: (proj, star, warp = true) => {
          hasUserSelection = true;
          setCoreButtonActive(false);
          const shouldWarp = warp && focusedProjectSlug !== proj.slug;
          const res = atlas?.focusNode?.(proj.slug, star.id, { warp: shouldWarp });
          if (res?.warping) {
            if (window.innerWidth < 768) setSidebarCollapsed(true);
            return;
          }
          focusedProjectSlug = proj.slug;
          sidebarApi.setSelected(proj, star);
          drawer.openProject(proj, star);
          fitPanels();
        },
      };
      sidebarApi = buildAccordionSidebar(treeEl, projects || [], actions);
      finder?.abort();
      finder = new AbortController();
      mountFinder(projects, actions, atlas, finder.signal);
    },
    onActStateChange: (actState) => {
      if (actState === 'origin') {
        if (!reducedMotion) shell?.classList.add('is-origin');
        scrollCue?.classList.remove('is-hidden');
        updateTourPill(false);
      } else if (actState === 'bigbang') {
        scrollCue?.classList.add('is-hidden');
      } else if (actState === 'universe') {
        shell?.classList.remove('is-origin');
        scrollCue?.classList.add('is-hidden');
      } else if (actState === 'wormhole') {
        drawer.close(false);
      }
      syncSidebarFocus();
    },
    onRevealProgress: (stats) => {
      if (!stats) return;
      updateTourPill(Boolean(stats.complete));
      if (!hasUserSelection && !stats.complete && stats.activeProject) {
        sidebarApi.syncTourProject(stats.activeProject);
      } else if (!hasUserSelection && stats.complete) {
        sidebarApi.syncTourProject(null);
      }
    },
    onSelectProject: (project, clickedStar) => {
      if (!project) return;
      hasUserSelection = true;
      focusedProjectSlug = project.slug;
      setCoreButtonActive(false);
      sidebarApi.setSelected(project, clickedStar);
      drawer.openProject(project, clickedStar);
      fitPanels();
    },
    onSelectCore: () => {
      hasUserSelection = true;
      focusedProjectSlug = null;
      sidebarApi.setSelected(null);
      setCoreButtonActive(true);
      drawer.openCoreProfile(cachedTotals);
      fitPanels();
    },
    onClearSelection: () => {
      hasUserSelection = false;
      focusedProjectSlug = null;
      setCoreButtonActive(false);
      sidebarApi.setSelected(null);
      drawer.close(true);
    },
  });

  window.__ATLAS_CONTROLLER__ = atlas;
  return atlas;
}

initSolarUniversePortfolio();

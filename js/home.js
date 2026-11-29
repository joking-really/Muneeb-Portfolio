import { mountAtlasHeroAndSky, mountConstellationViewer } from './atlas-canvas.js';

const INITIAL_HERO_SLUG = 'axovion-crm';
const DARK_SECTION_IDS = new Set(['hero', 'universe-portal', 'atlas-breath']);

const PORTFOLIO_TARGET_IDS = new Set([
  'galaxy-axovion',
  'galaxy-institutions',
  'galaxy-systems',
  'atlas-breath',
  'archive',
  'the-route',
  'record',
  'router',
  'site-footer',
]);

const UNIVERSE_CHAPTERS = [
  { id: 'axovion', start: 0.0, end: 0.22, label: '01 Axovion.io, 23 systems charted' },
  { id: 'institutions', start: 0.22, end: 0.44, label: '02 Institutions, campus platforms' },
  { id: 'systems', start: 0.44, end: 0.66, label: '03 Desktop and Systems, local-first' },
  { id: 'record', start: 0.66, end: 0.80, label: '04 The Record, 10 milestones' },
  { id: 'peak', start: 0.80, end: 1.0, label: '05 Whole Sky, 23 constellations' },
];

const STATUS_BADGE_MAP = {
  Live: 'status-badge--live',
  'In Development': 'status-badge--dev',
  'R&D Prototype': 'status-badge--rd',
};

const GALAXY_LABELS = {
  axovion: 'Axovion galaxy',
  institutions: 'Institutions galaxy',
  systems: 'Desktop & Systems',
  record: 'The Record',
};

const SPEC_FILES = [
  ['conversation.md', 'Clean transcript of all 50 discovery questions asked, options provided, and final selected answers.'],
  ['product.md', 'Product overview, vision statement, target audience personas, value proposition, and business goals.'],
  ['product-design.md', 'UI/UX guidelines, user flows, wireframe descriptions, accessibility standards, and design system recommendations.'],
  ['architecture.md', 'High-level system architecture, recommended frontend, backend, and hosting stack, API design, and integrations.'],
  ['database.md', 'Database type selection, entity-relationship descriptions, core tables or collections, indexing, and backup strategy.'],
  ['PRD.md', 'Product Requirements Document: functional requirements, user stories, acceptance criteria, and MVP scope.'],
  ['non-functional-requirements.md', 'Targets for uptime, load handling, error recovery, scalability, performance, and disaster resilience.'],
  ['development.md', 'Step-by-step roadmap, milestone breakdown, local setup, CI/CD pipeline, testing strategy, and coding standards.'],
  ['security.md', 'Authentication, authorization (RBAC), encryption, API security, OWASP Top 10 protections, and compliance.'],
  ['memory.md', 'Structured AI Agent Handoff and Context Ledger read before work starts and updated after every completed task so any new agent can resume work cleanly.'],
];

const ROUTER_TRACKS = {
  clients: {
    label: 'Build with Axovion.io',
    submitLabel: 'Book a discovery call',
    subject: 'Axovion.io project inquiry',
    placeholder: 'Describe the workflow, AI agent, or software product you want shipped and your target timeline.',
  },
  training: {
    label: 'Book applied AI training',
    submitLabel: 'Request a workshop',
    subject: 'Applied AI training and workshop request',
    placeholder: 'Share your institution, cohort size, focus areas, and preferred workshop schedule.',
  },
  ventures: {
    label: 'Collaborate on ventures and hackathons',
    submitLabel: 'Start a conversation',
    subject: 'Venture or hackathon collaboration',
    placeholder: 'Outline the venture, grant program, or technical collaboration you have in mind.',
  },
};

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function formatNumber(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : String(n ?? '');
}

function setStatusBadgeEl(el, statusText) {
  if (!el) return;
  el.textContent = statusText || 'Live';
  el.classList.remove('status-badge--live', 'status-badge--dev', 'status-badge--rd');
  el.classList.add(STATUS_BADGE_MAP[statusText] || 'status-badge--live');
}

function isReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function hydrateSiteConfig() {
  const cfg = window.SITE_CONFIG;
  if (!cfg) return;
  document.documentElement.dataset.atlasOwner = cfg.identity?.name || 'Muneeb Ur Rehman';

  const portraitEl = document.querySelector('[data-hero-portrait]');
  if (portraitEl && cfg.identity?.photo) {
    portraitEl.setAttribute('src', cfg.identity.photo);
  }

  const taglineEl = document.querySelector('[data-config-tagline]');
  if (taglineEl && cfg.identity?.tagline) {
    taglineEl.textContent = cfg.identity.tagline;
  }

  const links = cfg.links || {};
  document.querySelectorAll('[data-config-link]').forEach((el) => {
    const key = el.getAttribute('data-config-link');
    if (key && links[key]) {
      el.setAttribute('href', links[key]);
    }
  });

  if (links.email) {
    document.querySelectorAll('[data-config-email]').forEach((el) => {
      el.setAttribute('href', `mailto:${links.email}`);
      el.textContent = links.email;
    });
  }

  const form = document.querySelector('[data-router-form]');
  if (form && typeof links.formEndpoint === 'string') {
    form.setAttribute('data-endpoint', links.formEndpoint.trim());
  }

  const directLinks = document.querySelector('[data-direct-links]');
  if (directLinks) {
    if (links.bookingUrl) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'text-link';
      a.href = links.bookingUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = 'Direct booking calendar';
      li.appendChild(a);
      directLinks.appendChild(li);
    }
    if (links.youtubeUrl) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'text-link';
      a.href = links.youtubeUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `YouTube (${links.youtubeHandle || 'axovian.si'})`;
      li.appendChild(a);
      directLinks.appendChild(li);
    }
  }

  const overrides = cfg.projectOverrides || {};
  document.querySelectorAll('[data-project-img]').forEach((img) => {
    const slug = img.getAttribute('data-project-img');
    const override = slug ? overrides[slug] : null;
    if (override?.mockup) {
      img.setAttribute('src', override.mockup);
    }
  });
}

function initNavigation() {
  const nav = document.querySelector('[data-site-nav]');
  const toggleBtn = document.querySelector('[data-mobile-nav-toggle]');
  const mobileNav = document.getElementById('mobile-nav');
  const navLinks = Array.from(document.querySelectorAll('.site-nav__link'));

  const getTrackedSections = () =>
    navLinks
      .map((link) => {
        const href = link.getAttribute('href') || '';
        const id = href.startsWith('#') ? href.slice(1) : '';
        return id ? { link, section: document.getElementById(id) } : null;
      })
      .filter((item) => item && item.section);

  const getVisibleSections = () =>
    Array.from(
      document.querySelectorAll('#hero, #universe-portal, #portfolio-rest > section, #portfolio-rest > footer'),
    );

  const updateNavState = () => {
    const vh = window.innerHeight || 900;
    const sections = getVisibleSections();
    if (nav) {
      nav.classList.toggle('is-scrolled', window.scrollY > 24);
      const navProbeY = 32;
      let overDark = false;
      for (let i = 0; i < sections.length; i += 1) {
        const sec = sections[i];
        const rect = sec.getBoundingClientRect();
        if (rect.height > 0 && rect.top <= navProbeY && rect.bottom > navProbeY) {
          overDark = DARK_SECTION_IDS.has(sec.id);
          break;
        }
      }
      nav.classList.toggle('is-on-dark', overDark);
    }

    const probeY = vh * 0.4;
    let activeLink = null;
    const tracked = getTrackedSections();
    for (let i = 0; i < tracked.length; i += 1) {
      const { link, section } = tracked[i];
      const rect = section.getBoundingClientRect();
      if (rect.height > 0 && rect.top <= probeY && rect.bottom >= probeY) {
        activeLink = link;
        break;
      }
    }
    navLinks.forEach((link) => {
      if (link === activeLink) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  updateNavState();
  window.addEventListener('scroll', updateNavState, { passive: true });
  window.addEventListener('resize', updateNavState, { passive: true });

  if (!toggleBtn || !mobileNav) {
    return { refresh: updateNavState };
  }

  const setDrawerOpen = (open, restoreFocus = false) => {
    mobileNav.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggleBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    if (!open && restoreFocus) {
      toggleBtn.focus();
    }
  };

  toggleBtn.addEventListener('click', () => {
    setDrawerOpen(mobileNav.hidden, false);
  });

  mobileNav.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link) setDrawerOpen(false, false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !mobileNav.hidden) {
      setDrawerOpen(false, true);
    }
  });

  const desktopQuery = window.matchMedia('(min-width: 60.0625rem)');
  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', (event) => {
      if (event.matches && !mobileNav.hidden) {
        setDrawerOpen(false, false);
      }
    });
  }

  return { refresh: updateNavState };
}

function formatUniverseReadout(project, star) {
  if (!project) return '';
  const shortTitle = project.shortName || project.name.split(/\s*(?:&|:)\s*/)[0].trim();
  if (!star || star.kind === 'repo') {
    const repoCore = star || project.stars?.[project.hubIdx || 0] || project.stars?.[0];
    const dirCount = repoCore?.dirCount ?? project.stars?.filter((s) => s.kind === 'dir').length ?? 0;
    const fileCount = repoCore?.fileCount ?? project.stats?.files ?? 0;
    return `${shortTitle}, ${formatNumber(dirCount)} dirs, ${formatNumber(fileCount)} files`;
  }
  if (star.kind === 'dir') {
    const dirName = star.dir || star.label || '.';
    const fileCount = star.fileCount ?? 0;
    return `${shortTitle}: ${dirName}/ (${formatNumber(fileCount)} files)`;
  }
  if (star.kind === 'file') {
    const filePath = star.file || star.label || '';
    const symCount = star.nodeCount ?? 0;
    return symCount ? `${filePath} (${formatNumber(symCount)} symbols)` : filePath;
  }
  return star.label ? `${shortTitle}, ${star.label}` : shortTitle;
}

function createUniverseInspector() {
  const kindEl = document.querySelector('[data-inspector-kind]');
  const projectEl = document.querySelector('[data-inspector-project]');
  const statusEl = document.querySelector('[data-inspector-status]');
  const moduleEl = document.querySelector('[data-inspector-module]');
  const fileEl = document.querySelector('[data-inspector-file]');
  const linkEl = document.querySelector('[data-inspector-link]');

  function setKindBadge(kind) {
    if (!kindEl) return;
    kindEl.classList.remove('universe-kind-badge--repo', 'universe-kind-badge--dir', 'universe-kind-badge--file');
    if (kind === 'dir') {
      kindEl.textContent = 'Directory';
      kindEl.classList.add('universe-kind-badge--dir');
    } else if (kind === 'file') {
      kindEl.textContent = 'File';
      kindEl.classList.add('universe-kind-badge--file');
    } else if (kind === 'record') {
      kindEl.textContent = 'Record';
      kindEl.classList.add('universe-kind-badge--dir');
    } else {
      kindEl.textContent = 'Repo';
      kindEl.classList.add('universe-kind-badge--repo');
    }
  }

  function renderProjectStar(project, star) {
    if (!project) return;
    if (projectEl) projectEl.textContent = project.name;
    setStatusBadgeEl(statusEl, project.status);

    const activeStar = star || (Array.isArray(project.stars) ? project.stars[project.hubIdx || 0] : null);
    const kind = activeStar?.kind || 'repo';
    setKindBadge(kind);

    if (kind === 'dir' && activeStar) {
      const dirName = activeStar.dir || activeStar.label || '.';
      const fileCount = activeStar.fileCount ?? 0;
      const nodeCount = activeStar.nodeCount ?? 0;
      if (moduleEl) {
        moduleEl.textContent = `${dirName}/ directory, ${formatNumber(fileCount)} files, ${formatNumber(nodeCount)} modules`;
      }
      if (fileEl) {
        fileEl.textContent = `Repository: ${project.name}`;
      }
    } else if (kind === 'file' && activeStar) {
      const symbolsSuffix = Array.isArray(activeStar.symbols) && activeStar.symbols.length
        ? `: ${activeStar.symbols.slice(0, 2).join(', ')}`
        : activeStar.nodeCount
          ? `, ${formatNumber(activeStar.nodeCount)} indexed symbols`
          : '';
      if (moduleEl) {
        moduleEl.textContent = `${activeStar.label}${symbolsSuffix}`;
      }
      if (fileEl) {
        fileEl.textContent = activeStar.file || project.graphSource || 'Graphify source file';
      }
    } else {
      const repoCore = activeStar || project.stars?.[0];
      const dirCount = repoCore?.dirCount ?? project.stars?.filter((s) => s.kind === 'dir').length ?? 0;
      const fileCount = repoCore?.fileCount ?? project.stats?.files ?? 0;
      const nodeCount = repoCore?.nodeCount ?? project.stats?.nodes ?? 0;
      const linkCount = repoCore?.linkCount ?? project.stats?.links ?? 0;
      if (moduleEl) {
        moduleEl.textContent = `${formatNumber(dirCount)} directories, ${formatNumber(fileCount)} source files, ${formatNumber(nodeCount)} modules`;
      }
      if (fileEl) {
        fileEl.textContent = `${formatNumber(linkCount)} Graphify dependency links`;
      }
    }

    if (linkEl) {
      const override = window.SITE_CONFIG?.projectOverrides?.[project.slug];
      if (project.caseStudyUrl) {
        linkEl.setAttribute('href', project.caseStudyUrl);
        linkEl.textContent = 'Dossier';
      } else if (override?.landingPageUrl || project.liveUrl) {
        linkEl.setAttribute('href', override?.landingPageUrl || project.liveUrl);
        linkEl.textContent = 'Live';
      } else {
        linkEl.setAttribute('href', '#archive');
        linkEl.textContent = 'Archive';
      }
    }
  }

  function renderRecordStar(recordStar) {
    if (!recordStar) return;
    setKindBadge('record');
    if (projectEl) projectEl.textContent = recordStar.label || 'The Record';
    setStatusBadgeEl(statusEl, 'Live');
    if (moduleEl) {
      moduleEl.textContent = recordStar.detail || recordStar.category || 'Verified milestone';
    }
    if (fileEl) {
      fileEl.textContent = recordStar.period ? `Record ${recordStar.period}` : 'Galaxy IV milestone';
    }
    if (linkEl) {
      linkEl.setAttribute('href', '#record');
      linkEl.textContent = 'Record';
    }
  }

  return {
    renderProjectStar,
    renderRecordStar,
  };
}

function createArchiveAndDrawer(getProjects, onNavigateToPortfolio) {
  const tabs = Array.from(document.querySelectorAll('.filter-tab[data-domain]'));
  const cards = Array.from(document.querySelectorAll('.archive-card[data-domain]'));
  const countEl = document.querySelector('[data-archive-count]');

  function applyDomainFilter(domain) {
    let visible = 0;
    cards.forEach((card) => {
      const matches = domain === 'All' || card.getAttribute('data-domain') === domain;
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    tabs.forEach((tab) => {
      const selected = tab.getAttribute('data-domain') === domain;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    });
    if (countEl) {
      countEl.textContent = `${visible} of ${cards.length} systems`;
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      applyDomainFilter(tab.getAttribute('data-domain') || 'All');
    });
    tab.addEventListener('keydown', (event) => {
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx >= 0) {
        event.preventDefault();
        const targetTab = tabs[nextIdx];
        targetTab.focus();
        applyDomainFilter(targetTab.getAttribute('data-domain') || 'All');
      }
    });
  });

  const dialog = document.getElementById('project-drawer');
  const closeBtn = dialog?.querySelector('[data-drawer-close]');
  const titleEl = dialog?.querySelector('[data-drawer-title]');
  const statusEl = dialog?.querySelector('[data-drawer-status]');
  const imgEl = dialog?.querySelector('[data-drawer-img]');
  const captionEl = dialog?.querySelector('[data-drawer-caption]');
  const stageEl = dialog?.querySelector('[data-drawer-constellation]');
  const starEl = dialog?.querySelector('[data-drawer-star]');
  const summaryEl = dialog?.querySelector('[data-drawer-summary]');
  const metaEl = dialog?.querySelector('[data-drawer-meta]');
  const stackEl = dialog?.querySelector('[data-drawer-stack]');
  const actionsEl = dialog?.querySelector('[data-drawer-actions]');

  let drawerViewer = null;
  let lastTrigger = null;

  function renderDrawerStats(stats) {
    if (!metaEl) return;
    metaEl.textContent = '';
    const entries = [
      [formatNumber(stats?.nodes ?? 0), 'Modules'],
      [formatNumber(stats?.links ?? 0), 'Dependency links'],
      [formatNumber(stats?.files ?? 0), 'Source files'],
    ];
    entries.forEach(([value, label]) => {
      const cell = document.createElement('div');
      const num = document.createElement('div');
      num.className = 'atlas-stat-num';
      num.textContent = value;
      const desc = document.createElement('div');
      desc.className = 'atlas-coord';
      desc.textContent = label;
      cell.append(num, desc);
      metaEl.appendChild(cell);
    });
  }

  function renderDrawerStack(stack) {
    if (!stackEl) return;
    stackEl.textContent = '';
    (Array.isArray(stack) ? stack : []).forEach((item) => {
      const li = document.createElement('li');
      li.className = 'stack-item';
      li.textContent = item;
      stackEl.appendChild(li);
    });
  }

  function renderDrawerActions(project) {
    if (!actionsEl) return;
    actionsEl.textContent = '';
    const override = window.SITE_CONFIG?.projectOverrides?.[project.slug] || {};

    if (project.caseStudyUrl) {
      const dossierLink = document.createElement('a');
      dossierLink.className = 'btn btn--primary';
      dossierLink.href = project.caseStudyUrl;
      dossierLink.textContent = 'Read full case study';
      actionsEl.appendChild(dossierLink);
    }

    const externalUrl = override.landingPageUrl || project.liveUrl;
    if (externalUrl) {
      const liveLink = document.createElement('a');
      liveLink.className = 'btn btn--quiet';
      liveLink.href = externalUrl;
      liveLink.target = '_blank';
      liveLink.rel = 'noopener noreferrer';
      liveLink.textContent = 'Open live system';
      actionsEl.appendChild(liveLink);
    }

    const inquireLink = document.createElement('a');
    inquireLink.className = 'text-link';
    inquireLink.href = '#router';
    inquireLink.textContent = 'Discuss a similar build';
    inquireLink.addEventListener('click', (event) => {
      event.preventDefault();
      closeDrawer(false);
      onNavigateToPortfolio?.('#router');
    });
    actionsEl.appendChild(inquireLink);
  }

  function openDrawer(slug, triggerEl = null) {
    if (!dialog) return;
    const projects = getProjects();
    const project = Array.isArray(projects) ? projects.find((item) => item.slug === slug) : null;
    if (!project) return;

    lastTrigger = triggerEl || document.activeElement;
    const override = window.SITE_CONFIG?.projectOverrides?.[project.slug] || {};

    if (titleEl) titleEl.textContent = project.name;
    setStatusBadgeEl(statusEl, project.status);

    if (imgEl) {
      imgEl.src = override.mockup || project.mockup;
      imgEl.alt = `${project.name} interface preview`;
    }
    if (captionEl) {
      captionEl.textContent = override.mockup ? 'Production screenshot' : 'Product render';
    }
    if (summaryEl) {
      summaryEl.textContent = project.oneLiner || '';
    }
    if (starEl) {
      starEl.textContent = 'Drag to orbit, click any star to inspect its source file.';
    }

    renderDrawerStats(project.stats);
    renderDrawerStack(project.stack);
    renderDrawerActions(project);

    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }

    if (stageEl) {
      const detailUrl = project.detailUrl || `./data/constellations/${project.slug}.json`;
      if (!drawerViewer) {
        drawerViewer = mountConstellationViewer({
          container: stageEl,
          project,
          detailUrl,
          interactive: true,
          onHoverStar: (hit) => {
            if (!starEl) return;
            if (!hit || !hit.star) {
              starEl.textContent = 'Drag to orbit, click any star to inspect its source file.';
              return;
            }
            const filePart = hit.star.file ? ` (${hit.star.file})` : '';
            starEl.textContent = `${hit.star.label}${filePart}`;
          },
          onSelectStar: ({ star }) => {
            if (!starEl || !star) return;
            const filePart = star.file ? ` (${star.file})` : '';
            const countPart = star.nodeCount ? `, ${formatNumber(star.nodeCount)} nodes` : '';
            starEl.textContent = `${star.label}${countPart}${filePart}`;
          },
        });
      } else {
        drawerViewer.setProject({ project, detailUrl });
        requestAnimationFrame(() => drawerViewer?.resize());
      }
    }

    closeBtn?.focus();
  }

  function closeDrawer(restoreFocus = true) {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    if (restoreFocus && lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus();
    }
  }

  document.querySelectorAll('[data-open-drawer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.getAttribute('data-open-drawer');
      if (slug) openDrawer(slug, btn);
    });
  });

  closeBtn?.addEventListener('click', () => closeDrawer(true));
  dialog?.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDrawer(true);
  });
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) {
      closeDrawer(true);
    }
  });

  return { openDrawer, closeDrawer };
}

function initSdlcWorkbench() {
  const stationTabs = Array.from(document.querySelectorAll('[data-station-tab]'));
  const stationPanels = Array.from(document.querySelectorAll('[data-station-panel]'));

  function selectStation(stationNum) {
    stationTabs.forEach((tab) => {
      const active = tab.getAttribute('data-station-tab') === String(stationNum);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
    stationPanels.forEach((panel) => {
      panel.hidden = panel.getAttribute('data-station-panel') !== String(stationNum);
    });
  }

  stationTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      selectStation(tab.getAttribute('data-station-tab'));
    });
    tab.addEventListener('keydown', (event) => {
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (index + 1) % stationTabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + stationTabs.length) % stationTabs.length;
      if (nextIdx >= 0) {
        event.preventDefault();
        const nextTab = stationTabs[nextIdx];
        nextTab.focus();
        selectStation(nextTab.getAttribute('data-station-tab'));
      }
    });
  });

  const ideaInput = document.getElementById('sdlc-idea');
  const promptOut = document.getElementById('sdlc-prompt');

  function updateDiscoveryPrompt() {
    if (!promptOut) return;
    const rawIdea =
      (ideaInput?.value || '').trim() ||
      'Study-group matcher for exams';
    const fileLines = SPEC_FILES.map(([name, desc], idx) => `${idx + 1}. ${name}: ${desc}`).join('\n');
    promptOut.value =
      `You are my product-discovery interviewer.\n` +
      `My raw idea: ${rawIdea}\n\n` +
      `Rules:\n` +
      `1. Ask me exactly 50 multiple-choice questions, ONE at a time. Wait for my answer before asking the next.\n` +
      `2. Each question has 4 options (A-D). Mark ONE as Recommended and give a one-line reason.\n` +
      `3. Build on my earlier answers. Never repeat. Cover users, problem, features, data, security, scale, and business goals.\n` +
      `4. After question 50, generate these 10 files, each in its own markdown block headed by its filename:\n` +
      `${fileLines}\n\n` +
      `Ask question 1 now.`;
  }

  if (ideaInput && promptOut) {
    updateDiscoveryPrompt();
    ideaInput.addEventListener('input', updateDiscoveryPrompt);
  }

  const specButtons = Array.from(document.querySelectorAll('[data-spec-file]'));
  const specNameEl = document.querySelector('[data-spec-name]');
  const specDescEl = document.querySelector('[data-spec-desc]');
  const specMap = new Map(SPEC_FILES);

  specButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filename = btn.getAttribute('data-spec-file');
      specButtons.forEach((item) => {
        item.setAttribute('aria-pressed', item === btn ? 'true' : 'false');
      });
      if (specNameEl && filename) specNameEl.textContent = filename;
      if (specDescEl && filename) specDescEl.textContent = specMap.get(filename) || '';
    });
  });

  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetId = btn.getAttribute('data-copy-target');
      const statusId = btn.getAttribute('data-copy-status');
      const target = targetId ? document.getElementById(targetId) : null;
      const statusEl = statusId ? document.getElementById(statusId) : null;
      if (!target) return;
      const text = target.value || target.textContent || '';
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          target.select();
          document.execCommand('copy');
        }
        if (statusEl) statusEl.textContent = 'Copied to clipboard.';
      } catch {
        if (statusEl) statusEl.textContent = 'Select the prompt text and copy directly.';
      }
    });
  });

  const auditItems = Array.from(document.querySelectorAll('[data-audit-item]'));
  const auditScoreEl = document.querySelector('[data-audit-score]');
  const updateAuditScore = () => {
    if (!auditScoreEl || !auditItems.length) return;
    const activeCount = auditItems.filter((item) => item.getAttribute('aria-pressed') === 'true').length;
    const pct = Math.round((activeCount / auditItems.length) * 100);
    auditScoreEl.textContent = `${activeCount} of ${auditItems.length} maintenance gates active (${pct}%)`;
  };
  auditItems.forEach((item) => {
    item.addEventListener('click', () => {
      const next = item.getAttribute('aria-pressed') !== 'true';
      item.setAttribute('aria-pressed', next ? 'true' : 'false');
      updateAuditScore();
    });
  });
}

function initIntentRouter(onNavigateToPortfolio) {
  const trackRadios = Array.from(document.querySelectorAll('.router-track__input[name="intent-track"]'));
  const trackInput = document.querySelector('[data-track-input]');
  const submitBtn = document.querySelector('[data-router-submit]');
  const mailtoBtn = document.querySelector('[data-router-mailto]');
  const form = document.querySelector('[data-router-form]');
  const helpEl = document.querySelector('[data-form-help]');
  const nameInput = document.getElementById('brief-name');
  const emailInput = document.getElementById('brief-email');
  const msgInput = document.getElementById('brief-message');

  let activeTrackKey = 'clients';

  function buildMailtoHref() {
    const email = window.SITE_CONFIG?.links?.email || 'muneebptut@gmail.com';
    const meta = ROUTER_TRACKS[activeTrackKey] || ROUTER_TRACKS.clients;
    const name = (nameInput?.value || '').trim();
    const senderEmail = (emailInput?.value || '').trim();
    const message = (msgInput?.value || '').trim();
    const bodyLines = [
      `Track: ${meta.label}`,
      name ? `Name: ${name}` : null,
      senderEmail ? `Reply email: ${senderEmail}` : null,
      '',
      message || 'Sharing brief details below:',
    ].filter((line) => line !== null);
    const params = new URLSearchParams({
      subject: meta.subject,
      body: bodyLines.join('\n'),
    });
    return `mailto:${email}?${params.toString()}`;
  }

  function selectTrack(key) {
    const validKey = Object.prototype.hasOwnProperty.call(ROUTER_TRACKS, key) ? key : 'clients';
    activeTrackKey = validKey;
    const meta = ROUTER_TRACKS[validKey];

    trackRadios.forEach((radio) => {
      radio.checked = radio.value === validKey;
    });
    if (trackInput) trackInput.value = meta.label;
    if (submitBtn) submitBtn.textContent = meta.submitLabel;
    if (msgInput) msgInput.placeholder = meta.placeholder;
    if (mailtoBtn) mailtoBtn.setAttribute('href', buildMailtoHref());
  }

  trackRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        selectTrack(radio.value);
      }
    });
  });

  document.querySelectorAll('[data-select-track]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      const track = trigger.getAttribute('data-select-track');
      if (track) {
        event.preventDefault();
        selectTrack(track);
        onNavigateToPortfolio?.('#router');
      }
    });
  });

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const initialTrack = urlParams.get('track');
    if (initialTrack && ROUTER_TRACKS[initialTrack]) {
      selectTrack(initialTrack);
    } else {
      selectTrack('clients');
    }
  } catch {
    selectTrack('clients');
  }

  [nameInput, emailInput, msgInput].forEach((field) => {
    field?.addEventListener('input', () => {
      field.removeAttribute('aria-invalid');
      if (mailtoBtn) mailtoBtn.setAttribute('href', buildMailtoHref());
    });
  });

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = (nameInput?.value || '').trim();
    const email = (emailInput?.value || '').trim();
    const message = (msgInput?.value || '').trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    let firstInvalid = null;
    if (!name && nameInput) {
      nameInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || nameInput;
    }
    if (!emailValid && emailInput) {
      emailInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || emailInput;
    }
    if (!message && msgInput) {
      msgInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || msgInput;
    }

    if (firstInvalid) {
      if (helpEl) {
        helpEl.dataset.state = 'error';
        helpEl.textContent = 'Enter your name, a valid email address, and a short brief before continuing.';
      }
      firstInvalid.focus();
      return;
    }

    const preparedHref = buildMailtoHref();
    if (mailtoBtn) {
      mailtoBtn.setAttribute('href', preparedHref);
      mailtoBtn.textContent = 'Send prepared email';
    }

    const endpoint = (form.getAttribute('data-endpoint') || '').trim();
    if (!endpoint) {
      if (helpEl) {
        helpEl.dataset.state = 'info';
        helpEl.textContent =
          'Nothing was sent: this form is not connected yet. Use the prepared email link below to send your brief directly.';
      }
      return;
    }

    if (submitBtn) {
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.disabled = true;
    }
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          track: ROUTER_TRACKS[activeTrackKey]?.label || activeTrackKey,
          name,
          email,
          message,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (helpEl) {
        helpEl.dataset.state = 'success';
        helpEl.textContent = 'Brief received. Expect a reply by email shortly.';
      }
      form.reset();
      selectTrack(activeTrackKey);
    } catch {
      if (helpEl) {
        helpEl.dataset.state = 'error';
        helpEl.textContent = 'The form endpoint did not respond. Use the prepared email button beside Submit instead.';
      }
    } finally {
      if (submitBtn) {
        submitBtn.removeAttribute('aria-busy');
        submitBtn.disabled = false;
      }
    }
  });
}

function stripReducedMotionCounters() {
  if (!isReducedMotion()) return;
  document.querySelectorAll('#portfolio-rest [data-sc-count]').forEach((el) => {
    const parts = (el.getAttribute('data-sc-count') || '').trim().split(/\s+/);
    const finalVal = parts[parts.length - 1];
    el.removeAttribute('data-sc-count');
    el.removeAttribute('data-sc-count-at');
    if (finalVal) el.textContent = finalVal;
  });
}

function hasPortfolioDeepLink(portfolioRest) {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has('track') || params.get('portfolio') === 'open') {
      return true;
    }
  } catch {
    // Ignore malformed query strings
  }
  const hashId = (window.location.hash || '').replace(/^#/, '');
  if (!hashId) return false;
  if (PORTFOLIO_TARGET_IDS.has(hashId)) return true;
  const targetEl = document.getElementById(hashId);
  return Boolean(targetEl && portfolioRest && portfolioRest.contains(targetEl));
}

function mountScrollCraftOnce() {
  stripReducedMotionCounters();
  window.__SCROLLCRAFT_INSTANCE__?.destroy?.();
  if (window.ScrollCraft && typeof window.ScrollCraft.mount === 'function') {
    window.__SCROLLCRAFT_INSTANCE__ = window.ScrollCraft.mount(document);
  }
}

function resolveUniverseChapter(progress) {
  for (let i = 0; i < UNIVERSE_CHAPTERS.length; i += 1) {
    const ch = UNIVERSE_CHAPTERS[i];
    if (progress < ch.end || i === UNIVERSE_CHAPTERS.length - 1) {
      const span = Math.max(ch.end - ch.start, 0.0001);
      return {
        chapter: ch,
        localProgress: clamp01((progress - ch.start) / span),
      };
    }
  }
  return {
    chapter: UNIVERSE_CHAPTERS[0],
    localProgress: 0,
  };
}

function initPortfolioExperience() {
  const stage = document.querySelector('.atlas-stage');
  const heroSection = document.getElementById('hero');
  const portalSection = document.getElementById('universe-portal');
  const universeViewport = document.querySelector('[data-universe-viewport]');
  const portfolioRest = document.getElementById('portfolio-rest');
  const peakReadout = document.querySelector('[data-peak-readout]');
  const peakResetBtn = document.querySelector('[data-peak-reset]');
  const beaconFill = document.querySelector('[data-universe-beacon-fill]');
  const flyBtn = document.querySelector('[data-atlas-fly]');
  const galaxyChips = Array.from(document.querySelectorAll('.galaxy-chip[data-galaxy-filter]'));
  const chapterBtns = Array.from(document.querySelectorAll('[data-universe-chapter]'));
  const navApi = initNavigation();

  let atlas = null;
  let requestScrollSync = () => {};

  const initialUnlocked = hasPortfolioDeepLink(portfolioRest);
  if (portfolioRest) {
    portfolioRest.hidden = !initialUnlocked;
  }
  mountScrollCraftOnce();
  navApi?.refresh?.();

  function scrollToElement(el, focusTarget = false) {
    if (!el) return;
    const behavior = isReducedMotion() ? 'instant' : 'smooth';
    const docTop = Math.round(el.getBoundingClientRect().top + window.scrollY);
    const offset = el === portalSection ? 0 : el.classList.contains('milestone-row') ? -120 : 0;
    window.scrollTo({ top: Math.max(0, docTop + offset), behavior });
    if (focusTarget) {
      if (!el.hasAttribute('tabindex')) {
        el.setAttribute('tabindex', '-1');
      }
      el.focus({ preventScroll: true });
    }
  }

  function unlockPortfolio({ scrollTarget = '#galaxy-axovion', focusTarget = false } = {}) {
    const wasLocked = Boolean(portfolioRest && portfolioRest.hidden);
    if (portfolioRest && portfolioRest.hidden) {
      portfolioRest.hidden = false;
      void document.body.offsetHeight;
      mountScrollCraftOnce();
    }
    navApi?.refresh?.();
    if (wasLocked) {
      atlas?.resize?.();
    }
    requestScrollSync();

    if (scrollTarget) {
      const targetEl = typeof scrollTarget === 'string' ? document.querySelector(scrollTarget) : scrollTarget;
      scrollToElement(targetEl, focusTarget);
    }
  }

  function navigateToAnchor(href, focusTarget = false) {
    const id = (href || '').replace(/^#/, '');
    if (!id) return false;
    if (id === 'universe-portal') {
      scrollToElement(portalSection, focusTarget);
      return true;
    }
    if (id === 'hero') {
      window.scrollTo({ top: 0, behavior: isReducedMotion() ? 'instant' : 'smooth' });
      return true;
    }
    const targetEl = document.getElementById(id);
    if (targetEl && portfolioRest && portfolioRest.contains(targetEl)) {
      unlockPortfolio({ scrollTarget: targetEl, focusTarget });
      return true;
    }
    return false;
  }

  let projectsCache = [];
  const archiveApi = createArchiveAndDrawer(
    () => projectsCache,
    (hash) => navigateToAnchor(hash, true),
  );
  initSdlcWorkbench();
  initIntentRouter((hash) => navigateToAnchor(hash, true));

  document.querySelectorAll('[data-exit-universe]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-scroll-target') || '#galaxy-axovion';
      unlockPortfolio({ scrollTarget: target, focusTarget: true });
    });
  });

  document.querySelectorAll('[data-enter-universe]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      scrollToElement(portalSection, false);
    });
  });

  document.querySelectorAll('.site-nav__link, .mobile-nav__link, .site-nav__cta, .mobile-nav__cta').forEach((link) => {
    link.addEventListener('click', (event) => {
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('#')) return;
      const id = href.slice(1);
      if (id === 'universe-portal' || id === 'hero') {
        event.preventDefault();
        navigateToAnchor(href, false);
        return;
      }
      const targetEl = document.getElementById(id);
      if (targetEl && portfolioRest && portfolioRest.contains(targetEl) && portfolioRest.hidden) {
        event.preventDefault();
        unlockPortfolio({ scrollTarget: targetEl, focusTarget: false });
      }
    });
  });

  if (!stage) return null;

  const inspector = createUniverseInspector();
  const inspectorLink = document.querySelector('[data-inspector-link]');
  inspectorLink?.addEventListener('click', (event) => {
    const href = inspectorLink.getAttribute('href') || '';
    if (href.startsWith('#')) {
      event.preventDefault();
      navigateToAnchor(href, true);
    }
  });

  let pinnedSelection = null;
  let activeUniverseGalaxy = null;
  let activeChapterId = 'axovion';
  let flightProject = null;
  let isOrbitDirty = false;
  let defaultPortalReadout = UNIVERSE_CHAPTERS[0].label;

  function syncFlightAndResetUI() {
    const inFlight = Boolean(flightProject);
    if (flyBtn) {
      flyBtn.setAttribute('aria-pressed', inFlight ? 'true' : 'false');
      flyBtn.textContent = inFlight ? 'Exit 3D orbit' : 'Fly inside';
    }
    if (peakResetBtn) {
      peakResetBtn.hidden = !(isOrbitDirty || inFlight);
    }
  }

  function updateChapterButtons(activeId) {
    chapterBtns.forEach((btn) => {
      const isCurrent = btn.getAttribute('data-universe-chapter') === activeId;
      if (isCurrent) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }

  atlas = mountAtlasHeroAndSky({
    container: stage,
    viewportEl: universeViewport,
    dataUrl: './data/atlas-data.json',
    initialPhase: 'axovion',
    initialFocusSlug: INITIAL_HERO_SLUG,
    initialDormant: true,
    onReady: ({ initialProject, initialStar, projects }) => {
      projectsCache = Array.isArray(projects) ? projects : [];
      const fallback = document.querySelector('[data-atlas-fallback]');
      if (fallback) {
        fallback.setAttribute('data-atlas-mounted', 'true');
      }

      const featured =
        initialProject ||
        projectsCache.find((item) => item.slug === INITIAL_HERO_SLUG) ||
        projectsCache.find((item) => item.isFlagship) ||
        projectsCache[0] ||
        null;
      if (featured && !pinnedSelection) {
        const hubStar =
          initialStar || featured.stars?.[featured.hubIdx || 0] || featured.stars?.[0] || null;
        pinnedSelection = { project: featured, star: hubStar };
        inspector.renderProjectStar(featured, hubStar);
      }
      syncFlightAndResetUI();
      requestScrollSync();
    },
    onHoverStar: (hit) => {
      if (!hit) {
        if (pinnedSelection) {
          inspector.renderProjectStar(pinnedSelection.project, pinnedSelection.star);
        }
        if (peakReadout) {
          if (flightProject) {
            const activeStar =
              pinnedSelection?.project?.slug === flightProject.slug ? pinnedSelection.star : null;
            peakReadout.textContent = formatUniverseReadout(flightProject, activeStar);
          } else {
            peakReadout.textContent = defaultPortalReadout;
          }
        }
        return;
      }

      if (hit.isRecord) {
        inspector.renderRecordStar(hit.star);
        if (peakReadout && hit.star) {
          peakReadout.textContent = hit.star.label || 'The Record';
        }
      } else if (hit.project) {
        inspector.renderProjectStar(hit.project, hit.star);
        if (peakReadout) {
          peakReadout.textContent = formatUniverseReadout(hit.project, hit.star);
        }
      }
    },
    onSelectProject: (project, star) => {
      if (!project) return;
      pinnedSelection = { project, star };
      inspector.renderProjectStar(project, star);
      if (peakReadout) {
        peakReadout.textContent = formatUniverseReadout(project, star);
      }
      const currentFlight = atlas.getFlightProject?.();
      if (currentFlight && currentFlight.slug === project.slug) {
        if (!star || star.kind === 'repo') {
          archiveApi.openDrawer(project.slug);
        }
      } else {
        atlas.flyToProject?.(project.slug);
      }
    },
    onSelectRecord: (recordStar) => {
      if (!recordStar) return;
      inspector.renderRecordStar(recordStar);
      const row = document.querySelector(`.milestone-row[data-record-id="${recordStar.id}"]`);
      unlockPortfolio({
        scrollTarget: row || '#record',
        focusTarget: Boolean(row),
      });
    },
    onFlightChange: (projectOrNull) => {
      flightProject = projectOrNull || null;
      if (flightProject) {
        const hubStar =
          flightProject.stars?.[flightProject.hubIdx || 0] || flightProject.stars?.[0] || null;
        pinnedSelection = { project: flightProject, star: hubStar };
        inspector.renderProjectStar(flightProject, hubStar);
        if (peakReadout) {
          peakReadout.textContent = formatUniverseReadout(flightProject, hubStar);
        }
      } else if (peakReadout) {
        peakReadout.textContent = defaultPortalReadout;
      }
      syncFlightAndResetUI();
    },
    onScrollFocusChange: (proj, hubStar) => {
      if (!proj || flightProject) return;
      pinnedSelection = { project: proj, star: hubStar || proj.stars?.[proj.hubIdx || 0] || proj.stars?.[0] || null };
      inspector.renderProjectStar(proj, pinnedSelection.star);
    },
    onOrbitChange: (orbitState) => {
      const zoomVal = orbitState?.zoom ?? 1;
      isOrbitDirty = Boolean(orbitState?.isOrbitDirty) || Math.abs(zoomVal - 1) > 0.05;
      syncFlightAndResetUI();
    },
  });

  flyBtn?.addEventListener('click', () => {
    const activeFlight = atlas.getFlightProject?.();
    if (activeFlight) {
      atlas.exitProjectFlight?.();
      return;
    }
    const targetSlug = pinnedSelection?.project?.slug || INITIAL_HERO_SLUG;
    atlas.flyToProject?.(targetSlug);
  });

  document.querySelectorAll('[data-atlas-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.getAttribute('data-atlas-zoom');
      atlas.zoomBy?.(dir === 'in' ? 0.78 : 1.28);
    });
  });

  document.querySelectorAll('[data-atlas-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = Number(btn.getAttribute('data-atlas-cycle')) < 0 ? -1 : 1;
      const result = atlas.cycleFocusProject(dir);
      if (result?.project) {
        pinnedSelection = result;
        inspector.renderProjectStar(result.project, result.star);
        if (atlas.getFlightProject?.()) {
          atlas.flyToProject?.(result.project.slug);
        }
      }
    });
  });

  peakResetBtn?.addEventListener('click', () => {
    atlas.exitProjectFlight?.();
    atlas.resetOrbit?.();
    if (peakReadout) peakReadout.textContent = defaultPortalReadout;
    syncFlightAndResetUI();
  });

  galaxyChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const value = chip.getAttribute('data-galaxy-filter') || 'all';
      activeUniverseGalaxy = value === 'all' ? null : value;
      galaxyChips.forEach((item) => {
        item.setAttribute('aria-pressed', item === chip ? 'true' : 'false');
      });
      syncAtlasToScroll();
    });
  });

  chapterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chapterId = btn.getAttribute('data-universe-chapter');
      const chapter = UNIVERSE_CHAPTERS.find((item) => item.id === chapterId);
      if (!chapter || !portalSection) return;

      activeUniverseGalaxy = null;
      galaxyChips.forEach((chip) => {
        const isAll = chip.getAttribute('data-galaxy-filter') === 'all';
        chip.setAttribute('aria-pressed', isAll ? 'true' : 'false');
      });

      const vh = window.innerHeight || 900;
      const rect = portalSection.getBoundingClientRect();
      const travel = Math.max(rect.height - vh, 1);
      const midP = chapter.start + (chapter.end - chapter.start) * 0.42;
      const targetY = window.scrollY + rect.top + midP * travel;
      window.scrollTo({
        top: targetY,
        behavior: isReducedMotion() ? 'instant' : 'smooth',
      });
    });
  });

  portalSection?.addEventListener('focusin', () => {
    if (!portalSection) return;
    const rect = portalSection.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    if (rect.top > vh || rect.bottom < 0) {
      portalSection.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  });

  let scrollRaf = 0;

  function syncAtlasToScroll() {
    scrollRaf = 0;
    if (!portalSection) return;

    const vh = window.innerHeight || 900;
    const rect = portalSection.getBoundingClientRect();
    const heroRect = heroSection?.getBoundingClientRect();
    const isHeroBlocking = Boolean(heroRect && heroRect.bottom >= vh - 4);
    const isPortalVisible = !isHeroBlocking && rect.bottom > 4 && rect.top < vh - 4;

    if (!isPortalVisible) {
      atlas.setDormant?.(true);
      if (rect.bottom <= 4 && portfolioRest && portfolioRest.hidden) {
        unlockPortfolio({ scrollTarget: null });
      }
      return;
    }

    atlas.setDormant?.(false);

    const travel = Math.max(rect.height - vh, 1);
    const universeProgress =
      rect.height > vh
        ? clamp01(-rect.top / travel)
        : clamp01((vh * 0.5 - rect.top) / Math.max(rect.height, 1));

    if (universeProgress >= 0.94 && portfolioRest && portfolioRest.hidden) {
      unlockPortfolio({ scrollTarget: null });
    }

    const { chapter, localProgress } = resolveUniverseChapter(universeProgress);

    let targetPhase = chapter.id;
    let targetGalaxy = chapter.id === 'peak' ? null : chapter.id;
    let readoutText = chapter.label;
    activeChapterId = chapter.id;

    if (activeUniverseGalaxy) {
      targetPhase = activeUniverseGalaxy === 'record' ? 'record' : 'peak';
      targetGalaxy = activeUniverseGalaxy;
      activeChapterId = activeUniverseGalaxy;
      readoutText = `${GALAXY_LABELS[activeUniverseGalaxy] || 'Focused galaxy'} filter active`;
    }

    defaultPortalReadout = readoutText;
    updateChapterButtons(activeChapterId);
    if (beaconFill) {
      beaconFill.style.setProperty('--beacon-p', String(Math.max(0.05, Math.min(1, universeProgress))));
    }
    if (peakReadout && !flightProject) {
      peakReadout.textContent = defaultPortalReadout;
    }

    atlas.setAtlasTarget({
      phase: targetPhase,
      progress: localProgress,
      scrollProgress: universeProgress,
      focusGalaxy: targetGalaxy,
      focusSlug: null,
      viewportEl: universeViewport,
    });
  }

  requestScrollSync = () => {
    if (!scrollRaf) {
      scrollRaf = window.requestAnimationFrame(syncAtlasToScroll);
    }
  };

  window.addEventListener('scroll', requestScrollSync, { passive: true });
  window.addEventListener('resize', requestScrollSync, { passive: true });
  syncAtlasToScroll();

  window.__ATLAS_CONTROLLER__ = atlas;
  return atlas;
}

hydrateSiteConfig();
initPortfolioExperience();

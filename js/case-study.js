/**
 * Shared Case Study Controller for Muneeb Ur Rehman ("The Systems Atlas")
 *
 * Powers all eight flagship pages under /work/<slug>/index.html:
 * - Fixed survey navigation scrolled state and accessible mobile drawer
 * - window.SITE_CONFIG link hydration and projectOverrides[slug] swaps
 * - Interactive 3D Graphify constellation viewer via mountConstellationViewer
 * - Hover, click, cycle, orbit, zoom, reset, and top-module focus synchronization
 */

function initNavigation() {
  const nav = document.querySelector('[data-site-nav], .site-nav');
  const toggleBtn = document.querySelector('[data-mobile-nav-toggle], .site-nav__toggle');
  const mobileNav = document.getElementById('mobile-nav');

  if (nav) {
    const syncScrolled = () => {
      nav.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    syncScrolled();
    window.addEventListener('scroll', syncScrolled, { passive: true });
  }

  if (toggleBtn && mobileNav) {
    const setDrawerOpen = (open, returnFocus = false) => {
      mobileNav.hidden = !open;
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggleBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      if (!open && returnFocus) {
        toggleBtn.focus();
      }
    };

    toggleBtn.addEventListener('click', () => {
      const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
      setDrawerOpen(!isOpen);
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawerOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileNav.hidden) {
        setDrawerOpen(false, true);
      }
    });

    window.addEventListener(
      'resize',
      () => {
        if (window.innerWidth > 960 && !mobileNav.hidden) {
          setDrawerOpen(false);
        }
      },
      { passive: true },
    );
  }
}

function resolveRelativePath(rawPath) {
  const clean = String(rawPath || '').trim();
  if (!clean) return '';
  if (/^(https?:\/\/|\/|\.\.\/|data:)/i.test(clean)) {
    return clean;
  }
  return `../../${clean.replace(/^\.\//, '')}`;
}

function hydrateSiteConfig() {
  const config = typeof window !== 'undefined' ? window.SITE_CONFIG : null;
  if (!config || typeof config !== 'object') return;

  const links = config.links || {};
  document.querySelectorAll('[data-config-link]').forEach((el) => {
    const key = el.getAttribute('data-config-link');
    if (!key) return;
    const value = links[key];
    if (typeof value === 'string' && value.trim()) {
      const href = key === 'email' && !value.startsWith('mailto:') ? `mailto:${value.trim()}` : value.trim();
      el.setAttribute('href', href);
      if (el.hasAttribute('hidden')) {
        el.hidden = false;
      }
      const containerItem = el.closest('[data-config-optional]');
      if (containerItem) {
        containerItem.hidden = false;
      }
    }
  });

  const slug =
    document.body?.dataset?.caseSlug ||
    document.querySelector('[data-case-slug]')?.getAttribute('data-case-slug') ||
    '';

  const override = slug && config.projectOverrides ? config.projectOverrides[slug] : null;
  if (!override || typeof override !== 'object') return;

  if (typeof override.mockup === 'string' && override.mockup.trim()) {
    const mockupImg = document.querySelector('[data-case-mockup]');
    if (mockupImg) {
      mockupImg.setAttribute('src', resolveRelativePath(override.mockup));
    }
    const caption = document.querySelector('[data-case-caption]');
    if (caption) {
      caption.textContent = 'Production screenshot.';
    }
  }

  if (typeof override.landingPageUrl === 'string' && override.landingPageUrl.trim()) {
    const landingBtn = document.querySelector('[data-case-landing]');
    if (landingBtn) {
      landingBtn.setAttribute('href', override.landingPageUrl.trim());
      landingBtn.setAttribute('target', '_blank');
      landingBtn.setAttribute('rel', 'noopener noreferrer');
      landingBtn.hidden = false;
    }
  }
}

function formatStarMetrics(star, degree, granularity) {
  const linkLabel = `${degree} ${degree === 1 ? 'link' : 'links'}`;
  if (star.kind === 'symbol' || granularity === 'symbols') {
    return degree > 0 ? `Symbol, ${linkLabel}` : 'Symbol node';
  }
  if (typeof star.nodeCount === 'number' && Number.isFinite(star.nodeCount) && star.nodeCount > 1) {
    return `${star.nodeCount} nodes, ${linkLabel}`;
  }
  return degree > 0 ? linkLabel : 'Module cluster';
}

function initConstellation() {
  const stage = document.querySelector('.case-constellation__stage[data-constellation-url]');
  if (!stage) return;

  const detailUrl = stage.getAttribute('data-constellation-url');
  const labelEl = document.querySelector('[data-inspector-label]');
  const fileEl = document.querySelector('[data-inspector-file]');
  const countEl = document.querySelector('[data-inspector-count]');
  const stateEl = document.querySelector('[data-inspector-state]');
  const moduleButtons = Array.from(document.querySelectorAll('.case-top-modules [data-star-id]'));

  const prevBtn = document.querySelector('[data-constellation-prev]');
  const nextBtn = document.querySelector('[data-constellation-next]');
  const orbitLeftBtn = document.querySelector('[data-constellation-orbit-left]');
  const orbitRightBtn = document.querySelector('[data-constellation-orbit-right]');
  const zoomInBtn = document.querySelector('[data-constellation-zoom-in]');
  const zoomOutBtn = document.querySelector('[data-constellation-zoom-out]');
  const resetBtn = document.querySelector('[data-constellation-reset]');

  let viewer = null;
  let constellationData = null;
  let pinnedStar = null;
  let defaultStar = null;
  const degreeById = new Map();

  const syncModuleButtons = (activeStarId) => {
    const target = activeStarId ? String(activeStarId) : '';
    moduleButtons.forEach((btn) => {
      const isMatch = target !== '' && btn.getAttribute('data-star-id') === target;
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
  };

  const tools = document.querySelector('.node-tools');
  const jump = tools?.querySelector('a');
  const choices = tools?.querySelector('select');
  const search = tools?.querySelector('input');
  const renderInspector = (star, stateLabel) => {
    if (!star) return;
    const starId = star.id != null ? String(star.id) : '';
    if (jump && starId && !stateLabel.startsWith('Hovered')) {
      jump.href = '/?' + new URLSearchParams({project: document.body.dataset.caseSlug, node: starId});
      if (choices.value !== starId) choices.value = starId;
    }
    const degree = degreeById.get(starId) || 0;
    const granularity = constellationData?.granularity || 'communities';

    if (labelEl) {
      labelEl.textContent = star.label || 'Module cluster';
    }
    if (fileEl) {
      fileEl.textContent = star.file ? star.file : 'Graph cluster node';
    }
    if (countEl) {
      if (star.fallbackMeta) {
        countEl.textContent = star.fallbackMeta;
      } else {
        countEl.textContent = formatStarMetrics(star, degree, granularity);
      }
    }
    if (stateEl) {
      stateEl.textContent = stateLabel;
    }
    syncModuleButtons(pinnedStar ? pinnedStar.id : starId);
  };

  // Wire top-module list buttons immediately so they stay responsive even before WebGL loads
  moduleButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const starId = btn.getAttribute('data-star-id');
      if (!starId) return;

      if (viewer) {
        const selected = viewer.selectStar(starId);
        if (selected) {
          pinnedStar = selected;
          renderInspector(selected, 'Selected module');
          return;
        }
      }

      const fallbackStar = {
        id: starId,
        label: btn.getAttribute('data-star-label') || btn.textContent.trim(),
        file: btn.getAttribute('data-star-file') || '',
        fallbackMeta: btn.getAttribute('data-star-meta') || '',
      };
      pinnedStar = fallbackStar;
      renderInspector(fallbackStar, 'Selected module');
    });
  });

  if (!detailUrl) return;

  Promise.all([
    import('./atlas-canvas.js'),
    fetch(detailUrl)
    .then((resp) => {
      if (!resp.ok) throw new Error(`Failed to fetch ${detailUrl}`);
      return resp.json();
    }),
  ]).then(([{mountConstellationViewer}, payload]) => {
      constellationData = payload;
      const stars = Array.isArray(payload.stars) ? payload.stars : [];
      const edges = Array.isArray(payload.edges) ? payload.edges : [];

      const counts = new Array(stars.length).fill(0);
      for (let i = 0; i < edges.length; i += 1) {
        const edge = edges[i];
        if (Array.isArray(edge) && edge.length >= 2) {
          const a = edge[0];
          const b = edge[1];
          if (typeof a === 'number' && a >= 0 && a < stars.length) counts[a] += 1;
          if (typeof b === 'number' && b >= 0 && b < stars.length) counts[b] += 1;
        }
      }
      stars.forEach((star, idx) => {
        if (star && star.id != null) {
          degreeById.set(String(star.id), counts[idx]);
        }
      });

      defaultStar = stars[0] || null;
      if (defaultStar && !pinnedStar) {
        renderInspector(defaultStar, 'Primary hub');
        syncModuleButtons('');
      }

      viewer = mountConstellationViewer({
        container: stage,
        data: payload,
        interactive: true,
        onHoverStar: (hit) => {
          if (hit && hit.star) {
            renderInspector(hit.star, 'Hovered module');
          } else if (pinnedStar) {
            renderInspector(pinnedStar, 'Selected module');
          } else if (defaultStar) {
            renderInspector(defaultStar, 'Primary hub');
            syncModuleButtons('');
          }
        },
        onSelectStar: (hit) => {
          if (hit && hit.star) {
            pinnedStar = hit.star;
            renderInspector(hit.star, 'Selected module');
          } else {
            pinnedStar = null;
            if (defaultStar) {
              renderInspector(defaultStar, 'Primary hub');
            }
            syncModuleButtons('');
          }
        },
      });

      if (tools && stars.length) {
        function select(id) {
          const star = viewer.selectStar(id);
          if (!star) return;
          pinnedStar = star;
          renderInspector(star, 'Selected ' + (kinds[star.kind]?.toLowerCase() || 'module'));
        }
        const kinds = {repo:'Repository',dir:'Directory',file:'File',symbol:'Symbol'};
        function filter() {
          const words = search.value.toLowerCase().trim().split(/s+/);
          const results = stars.filter(s => {
            const key = [s.label, s.file, s.dir, s.kind].join(' ').toLowerCase();
            return words.every(w => key.includes(w));
          });
          choices.replaceChildren(new Option(results.length ? 'Select from ' + results.length + ' matches' : 'No matches', ''),
            ...results.map(s => new Option([kinds[s.kind], s.label, s.kind === 'dir' ? null : s.file].filter(Boolean).join(' · '),s.id)));
          choices.disabled = !results.length;
        }
        filter();
        search.oninput = filter;
        search.onkeydown = e => {
          if (e.key === 'Enter' && !choices.disabled) select(choices.options[1].value);
        };
        choices.onchange = () => { if (choices.value) select(choices.value); };
        tools.hidden = false;
        const target = new URLSearchParams(location.search).get('node') || pinnedStar?.id;
        if (target) Promise.resolve(viewer.ready).then(() => select(target));
      }

      const posterEl = stage.querySelector('[data-atlas-poster]');
      if (posterEl && viewer?.ready) {
        Promise.resolve(viewer.ready).then(() => {
          posterEl.setAttribute('data-atlas-mounted', 'true');
          posterEl.hidden = true;
        });
      }

      prevBtn?.addEventListener('click', () => {
        const next = viewer.cycleStar(-1);
        if (next) {
          pinnedStar = next;
          renderInspector(next, 'Selected module');
        }
      });

      nextBtn?.addEventListener('click', () => {
        const next = viewer.cycleStar(1);
        if (next) {
          pinnedStar = next;
          renderInspector(next, 'Selected module');
        }
      });

      orbitLeftBtn?.addEventListener('click', () => viewer.orbitBy(-0.45, 0));
      orbitRightBtn?.addEventListener('click', () => viewer.orbitBy(0.45, 0));
      zoomInBtn?.addEventListener('click', () => viewer.zoom(1.18));
      zoomOutBtn?.addEventListener('click', () => viewer.zoom(0.85));

      resetBtn?.addEventListener('click', () => {
        pinnedStar = null;
        viewer.resetView();
        if (defaultStar) {
          renderInspector(defaultStar, 'Primary hub');
        }
        syncModuleButtons('');
      });

      stage.addEventListener('keydown', (event) => {
        if (!viewer) return;
        switch (event.key) {
          case 'ArrowLeft':
            event.preventDefault();
            if (event.shiftKey) {
              const s = viewer.cycleStar(-1);
              if (s) {
                pinnedStar = s;
                renderInspector(s, 'Selected module');
              }
            } else {
              viewer.orbitBy(-0.32, 0);
            }
            break;
          case 'ArrowRight':
            event.preventDefault();
            if (event.shiftKey) {
              const s = viewer.cycleStar(1);
              if (s) {
                pinnedStar = s;
                renderInspector(s, 'Selected module');
              }
            } else {
              viewer.orbitBy(0.32, 0);
            }
            break;
          case 'ArrowUp':
            event.preventDefault();
            viewer.orbitBy(0, -0.22);
            break;
          case 'ArrowDown':
            event.preventDefault();
            viewer.orbitBy(0, 0.22);
            break;
          case '+':
          case '=':
            event.preventDefault();
            viewer.zoom(1.15);
            break;
          case '-':
          case '_':
            event.preventDefault();
            viewer.zoom(0.87);
            break;
          case '0':
          case 'Escape':
            pinnedStar = null;
            viewer.resetView();
            if (defaultStar) renderInspector(defaultStar, 'Primary hub');
            syncModuleButtons('');
            break;
          default:
            break;
        }
      });

      window.addEventListener(
        'pagehide',
        (event) => {
          if (!event.persisted) viewer?.destroy();
        },
      );
    })
    .catch(() => {
      // Static pre-rendered SVG poster inside .case-constellation__stage remains visible.
      if (stateEl) {
        stateEl.textContent = 'Static star plate';
      }
    });
}

function boot() {
  initNavigation();
  hydrateSiteConfig();
  initConstellation();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

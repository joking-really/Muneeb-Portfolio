// Search the in-memory atlas. Build the index only when the visitor opens it.
export function mountFinder(projects, actions, atlas, signal) {
  const dialog = document.querySelector('#atlas-finder');
  const input = dialog.querySelector('input');
  const list = dialog.querySelector('ul');
  const summary = dialog.querySelector('output');
  const triggers = document.querySelectorAll('[data-find]');

  let index;
  let matches;
  function record(project, star) {
    const label = star ? star.label : project.name;
    const detail = star
      ? [project.name, star.kind, star.file || star.dir].filter(Boolean).join(' · ')
      : [project.domain, project.status].join(' · ');
    const key = [label, detail, project.slug, star ? star.id : project.stack.join(' ')].join(' ').toLowerCase();
    return { project, star, label, detail, key };
  }
  function go({ project, star }, warp = true) {
    dialog.close();
    if (document.querySelector('.is-origin') || document.querySelector('[data-tour-state="playing"]')) atlas.skipIntro();
    if (star) actions.onSelectStar(project, star, warp);
    else actions.onSelectProject(project, warp);
  }
  function render() {
    const q = input.value.toLowerCase().trim();
    const words = q.split(/\s+/);
    index ??= projects.flatMap(p => [record(p), ...p.stars.filter(s => s.kind !== 'repo').map(s => record(p,s))]);
    matches = q ? index.filter(r => words.every(w => r.key.includes(w))) : index.filter(r => !r.star);
    const rank = r => {
      const direct = words.some(w => r.label.toLowerCase().includes(w));
      return (direct ? 0 : 4) + (r.star ? (r.star.kind === 'dir' ? 2 : 1) : 0);
    };
    if (q) matches.sort((a,b) => rank(a)-rank(b));
    summary.textContent = matches.length > 40 ? 'First 40 of ' + matches.length + ' matches. Type more to narrow.' :
      !q ? projects.length + ' galaxies' : matches.length ? matches.length + ' found' : 'No matches. Try a project name or a filename.';
    list.replaceChildren(...matches.slice(0,40).map(r => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      const sub = document.createElement('small');
      button.style.setProperty('--light', r.project.accentHex);
      button.textContent = r.label;
      sub.textContent = r.detail;
      button.append(sub);
      button.onclick = () => go(r);
      li.append(button);
      return li;
    }));
    list.scrollTop = 0;
  }
  function open() {
    input.value = '';
    render();
    dialog.showModal();
    input.focus();
  }
  triggers.forEach(b => { b.disabled = false; b.addEventListener('click',open,{signal}); });
  input.addEventListener('input',render,{signal});
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.target === input && e.key === 'Enter') {
      e.preventDefault();
      if (matches[0]) go(matches[0]);
    } else if (['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const buttons = [input,...list.querySelectorAll('button')];
      buttons[(buttons.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
    }
  },{signal});
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented || dialog.open || e.target.closest('input,select,textarea,[contenteditable]')) return;
    if (e.key==='/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k')) {
      e.preventDefault();
      open();
    }
  },{signal});
  function restoreLocation() {
    const shortcuts = new URLSearchParams(location.search);
    const project = projects.find(p => p.slug === shortcuts.get('project'));
    if (project) {
      const star = project.stars.find(s => s.id === shortcuts.get('node'));
      go({project,star},false);
    }
  }
  restoreLocation();
  window.addEventListener('pageshow',e => { if (e.persisted) restoreLocation(); },{signal});
}

import {esc,icon} from './ui.mjs'
export function atlas(ps){
 return `<section class="space"><div class="sky"><div class="skyhead"><div class="kicker">Explore my work</div><h1>Project atlas<span>.</span></h1><p id="hint">Drag to rotate · Scroll to zoom · Select a planet</p></div>
 <noscript><p class="fallback">The interactive map needs JavaScript. Every project is available in the list.</p></noscript><div id="scene" aria-label="Interactive 3D project map"><canvas aria-hidden="true"></canvas><div id="labels"></div></div>
 <div class="skytools" hidden>${[['minus','Zoom out'],['plus','Zoom in'],['reset','Reset view'],['pause','Pause rotation']].map(([k,n])=>`<button title="${n}" aria-label="${n}" data-action="${k}">${icon(k)}${k==='pause'?icon('play'):''}</button>`).join('')}</div>
 <div id="file-tip" role="status"></div></div>
 <div class="atlas-panel">
 <div class="atlas-title"><h2>Projects <span>${ps.length}</span></h2><a href="/work/">Grid ${icon('grid')}</a></div>
 <label class="search" hidden>${icon('search')}<input type="search" aria-label="Search atlas" placeholder="Find a project"></label>
 <div class="project-list">${ps.map(p=>`<a href="${p.path}" data-slug="${p.slug}"><i></i>${esc(p.short)}${icon('right')}</a>`).join('')}</div>
 <div class="atlas-detail" hidden></div>
 </div></section>`
}

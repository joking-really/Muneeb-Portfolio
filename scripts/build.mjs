// Static site. The original graph JSON, artwork, animation modules and eight authored
// case studies remain the sources of truth. Never publish the surrounding workspace.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {stories} from './stories.mjs'
import {briefs,info,record,faq,mail} from './profile.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n')
const out=(file,body)=>{
  const name=path.join(root,'dist',file)
  fs.mkdirSync(path.dirname(name),{recursive:true})
  fs.writeFileSync(name,body+'\n')
}
for(const f of ['assets','data','engine','css','js','index.html','site.config.js','Muneeb-Ur-Rehman.pdf']){
  fs.cpSync(path.join(root,f),path.join(root,'dist',f),{recursive:true})
}
const {projects,totals}=JSON.parse(read('data/atlas-data.json'))
const template=read('work/guidelens/index.html')
const between=(start,end)=>{
  const a=template.indexOf(start), b=template.indexOf(end,a+1)
  if(a<0||b<a)throw Error('Missing template section '+start)
  return template.slice(a,b)
}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const count=n=>n.toLocaleString('en-US')
const online=fs.existsSync(path.join(root,'api/chat.mjs'))&&Boolean(process.env.GROQ_API_KEY||process.env.COHERE_API_KEY)
const link=([label,href],primary=false)=>`<a class="btn btn--${primary?'primary':'quiet'}" href="${esc(href)}">${esc(label)}</a>`
const atlas=p=>'/?project='+p.slug
const dossier=p=>'/work/'+p.slug+'/'
const head=(title,description)=>between('<!doctype','  <!-- SEO:CASE_START -->')
  .replace(/<title>.*<\/title>/,`<title>${esc(title)} · Muneeb Ur Rehman</title>`)
  .replace(/<meta name="description".*>/,`<meta name="description" content="${esc(description)}">`)
const header=between('<a class="skip"','<section class="case-hero"')
const footer=template.slice(template.indexOf('<footer class="site-footer">'))
const controls=between('<div class="case-inspector__controls"','<ul class="case-top-modules">')
function finish(html,p){
  const discuss=mail(p?'Discuss '+p.name:'Project inquiry')
  return html.replaceAll('../../index.html#galaxy-axovion','/business/')
    .replaceAll('../../index.html#galaxy-institutions','/education/')
    .replaceAll('../../index.html#archive','/work/').replaceAll('>Archive</a>','>Projects</a>')
    .replaceAll('../../index.html#the-route','/about/').replaceAll('>The Route</a>','>About</a>')
    .replace(/\.\.\/\.\.\/index\.html(?:\?track=[^"#]*)?#router/g,discuss)
    .replace('class="case-breadcrumb" href="../../index.html"','class="case-breadcrumb" href="'+(p?atlas(p):'/')+'"')
    .replaceAll('../../index.html','/').replaceAll('../../','/')
    .replaceAll('https://axovian.io','https://www.axovion.io')
    .replace('</head>','<link rel="stylesheet" href="/css/companion.css">\n</head>')
    .replace('First-party modules','Graph nodes')
    .replace('class="case-constellation__inspector" aria-live="polite"','class="case-constellation__inspector"')
    .replace('class="case-inspector__head">','class="case-inspector__head" aria-live="polite">')
    .replace('<div class="case-inspector__controls"',`<div class="node-tools" hidden>
      <input type="search" aria-label="Search the graph" placeholder="Find a file or symbol" autocomplete="off">
      <select aria-label="Graph matches"></select>
      <a href="${p?atlas(p):'/'}">Open selection in universe ↗</a>
    </div><div class="case-inspector__controls"`)
    .replace('<ul class="site-footer__links">','<ul class="site-footer__links"><li><a href="/work/">All projects</a></li>')
}
function poster(p){
  const scale=195/Math.max(1,...p.stars.map(s=>Math.hypot(s.x,s.y,s.z)))
  const points=p.stars.map(s=>[Math.round(360+scale*s.x),Math.round(230-scale*(s.y*.8+s.z*.6))])
  const lines=p.edges.map(([a,b])=>'M'+points[a]+'L'+points[b]).join('')
  return `<svg viewBox="0 0 720 460" aria-label="${esc(p.name)} graph" role="img">
    <path stroke="currentColor" stroke-width=".85" opacity=".42" fill="none" d="${lines}"/>
    ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${[7,4,2,1.35][['repo','dir','file','symbol'].indexOf(p.stars[i].kind)]}" fill="currentColor"/>`).join('')}</svg>`
}
function navigation(p){
  const adjacent=delta=>projects[(projects.indexOf(p)+delta+projects.length)%projects.length]
  return `<section class="case-next"><nav class="container" aria-label="Adjacent projects"><div class="case-next__grid">
    ${[-1,1].map(d=>`<a class="case-next__link${d===1?' case-next__link--next':''}" href="${dossier(adjacent(d))}"><span class="case-next__dir">${d===1?'Next':'Previous'} case study</span><span class="case-next__name">${esc(adjacent(d).name)}</span></a>`).join('')}
  </div></nav></section>`
}
function page(p){
  if(p.caseStudyUrl){
    let s=read(p.caseStudyUrl+'index.html')
    if(p.slug==='guidelens')s=s.replace('<div class="atlas-hero__actions">',`<div class="atlas-hero__actions">${link(['Watch demo',info.demo],true)}${link(['Source code',info.github+'/GuideLens'])}`)
    return s.replace(/<section class="case-next"[\s\S]*?<\/section>/,navigation(p))
  }
  const [,summary,problem,design,outcome,flow]=stories[p.id]
  const {slug,stats,stack,domain,status,graphSource}=p
  const name=esc(p.name)
  const badge=status==='Live'?'live':status==='In Development'?'dev':'rd'
  const metrics=[[stats.nodes,'Graph nodes'],[stats.links,'Code links'],[stats.communities,'Module communities'],[stats.files,'Source files']]
  const hubs=p.stars.filter(s=>s.kind==='dir'||s.kind==='file').sort((a,b)=>b.nodeCount-a.nodeCount)
  const picks=[...hubs.filter(s=>s.kind==='dir'),...hubs.filter(s=>s.kind==='file')].slice(0,5)
  const cta=link(['Discuss this project',mail('Discuss '+p.name)],!p.liveUrl)
  const details=[['Domain',domain],['Status',status],['Graph',graphSource],['Stack',stack.join(', ')]]
  return `${head(p.name+' · Case study',summary)}</head>
<body data-case-slug="${slug}">
${header}
<section class="case-hero" aria-labelledby="case-title"><div class="container">
  <a class="case-breadcrumb" href="${atlas(p)}">Back to the atlas</a>
  <div class="case-hero__grid"><div class="case-hero__title-col">
    <h1 class="case-hero__title" id="case-title">${name}</h1>
    <div class="case-hero__meta"><span class="status-badge status-badge--${badge}">${esc(status)}</span>
    <span class="atlas-coord">${esc(domain)}</span></div></div>
    <div class="case-hero__lead-col"><p class="section-head__lede">${esc(summary)}</p>
      <div class="atlas-hero__actions">${p.liveUrl?link(['Visit project',p.liveUrl],true):''}${cta}
        <a class="btn btn--quiet" href="#" data-case-landing hidden>Visit product site</a></div>
    </div></div>
  <div class="case-metrics">${metrics.map(([n,label])=>`<div class="case-metric"><span class="case-metric__value">${count(n)}</span><span class="case-metric__label">${label}</span></div>`).join('')}</div>
  ${p.graphSharedWith?`<p>This student view shares its codebase with <a href="/work/${p.graphSharedWith}/">PTUT 100 Projects</a>. The atlas counts that repository once.</p>`:''}
  <figure class="case-figure"><div class="case-hero__media"><img src="/${p.mockup}" width="${p.mockupDimensions.width}" height="${p.mockupDimensions.height}" fetchpriority="high" alt="${name} product render" data-case-mockup></div>
    <figcaption class="case-figure__caption" data-case-caption>Product render.</figcaption></figure>
</div></section>
<section class="case-constellation" aria-labelledby="constellation-title"><div class="container">
  <div class="case-constellation__head"><h2 id="constellation-title">Codebase constellation</h2>
    <p class="case-constellation__source">Graphify source <code class="atlas-code">${esc(graphSource)}</code></p></div>
  <div class="case-constellation__grid">
    <div class="case-constellation__stage-wrap">
      <div class="case-constellation__stage" tabindex="0" role="region" aria-label="Interactive 3D dependency constellation for ${name}" data-constellation-url="/data/constellations/${slug}.json">
        <div class="case-stage__poster" data-atlas-poster>${poster(p)}</div>
      </div><p class="case-constellation__hint">Drag to orbit. Scroll to zoom. Select a node to inspect it.</p>
    </div>
    <div class="case-constellation__inspector">
      <div class="case-inspector__head" aria-live="polite">
        <span class="case-inspector__state" data-inspector-state>Repository</span>
        <span class="case-inspector__label" data-inspector-label>${name}</span>
        <span class="case-inspector__file" data-inspector-file>${esc(graphSource)}</span>
        <span class="case-inspector__count" data-inspector-count>${count(stats.nodes)} nodes</span>
      </div>
      ${controls}<ul class="case-top-modules">${picks.map(s=>`<li class="case-top-modules__item">
        <button class="case-module-item" type="button" aria-pressed="false" data-star-id="${esc(s.id)}" data-star-label="${esc(s.label)}" data-star-file="${esc(s.file||s.dir)}" data-star-meta="${s.nodeCount} nodes">
          <span class="case-module-item__name">${esc(s.label)}</span><span class="case-module-item__meta">${s.nodeCount} ${s.nodeCount===1?'node':'nodes'}</span></button></li>`).join('')}</ul>
    </div>
  </div>
</div></section>
<section class="case-narrative"><div class="container"><div class="case-narrative__grid">
  <div class="case-prose"><div class="case-prose__section"><h2>The problem</h2><p>${esc(problem)}</p></div>
    <div class="case-prose__section"><h2>How it works</h2><p>${esc(design)}</p></div></div>
  <aside class="case-sidebar"><h2 class="case-sidebar__heading">${name} build record</h2>
    <dl class="case-sidebar__dl">${details.map(([key,value])=>`<div><dt>${key}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    <div class="case-sidebar__cta">${cta}</div></aside>
</div></div></section>
<section class="case-outcome"><div class="container"><div class="case-outcome__grid">
  <div class="case-outcome__copy"><h2>Current state</h2><p>${esc(outcome)}</p></div>
  <div class="case-verification-plate"><h3 class="case-modules-heading">Workflow</h3>
    <ol class="case-verification-list">${flow.split('|').map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div>
</div></div></section>
${navigation(p)}</main>${footer}`
}
for(const p of projects)out(dossier(p)+'index.html',finish(page(p),p))

function rows(group) {
  return `<div class="catalog">${group.map(p=>{
    const [short,summary]=stories[p.id]
    return `<article data-status="${esc(p.status)}" data-key="${esc([p.name,p.domain,short,...p.stack,summary].join(' ').toLowerCase())}">
      <a href="${dossier(p)}" tabindex="-1" aria-hidden="true"><img src="/${p.mockup}" width="1344" height="756" loading="lazy" alt=""></a>
      <div><small>${String(p.id).padStart(2,'0')} / ${esc(p.domain)} · ${esc(p.status)}</small>
        <h2><a href="${dossier(p)}">${esc(p.name)}</a></h2>
        <p>${esc(summary)}</p><p class="tech">${esc(p.stack.join(' · '))}</p>
        <div class="entry-links"><a href="${dossier(p)}">Read dossier →</a><a href="${atlas(p)}">Locate in universe ↗</a></div>
      </div>
    </article>`
  }).join('')}</div>`
}
const routes=`<nav class="routes" aria-label="Explore by interest">${[...briefs,{route:'/about/',label:'About me'},{route:'/work/',label:'All projects'}].map(b=>`<a href="${b.route}">${esc(b.label)} ↗</a>`).join('')}</nav>`
const assistant=`<button type="button" class="ask" hidden aria-haspopup="dialog">✦ &nbsp; Ask about me</button>
<dialog id="chat" aria-labelledby="chat-heading">
  <div class="chat-head"><b id="chat-heading">Ask about Muneeb</b><button aria-label="Close chat">×</button></div>
  <div class="messages" role="log" aria-live="polite"><p>Ask me about Muneeb’s work, experience or availability.</p></div>
  <div class="prompts"><button>What does GuideLens do?</button><button>Which projects are live?</button><button>How can I hire Muneeb?</button></div>
  <form data-online="${online}"><input type="text" name="question" placeholder="Ask a question" aria-label="Ask a question" maxlength="400" required autocomplete="off"><button>Send</button></form>
  <small>${online?'AI replies may be inaccurate. Avoid private information.':'Answers from this portfolio · Runs in your browser'}</small>
</dialog><script type="module" src="/js/assistant.js"></script>`
function companion(route,title,description,content,image='assets/muneeb.webp'){
  const url=info.site+route
  const schema={'@context':'https://schema.org','@type':route==='/about/'?'ProfilePage':'CollectionPage',
    url,name:title,description,mainEntity:route==='/about/'?{'@type':'Person',name:info.name,url:info.site+'/',sameAs:[info.linkedin,info.github]}:undefined}
  const html=`${head(title,description)}
    <link rel="canonical" href="${url}"><meta property="og:url" content="${url}">
    <meta property="og:title" content="${esc(title)} · Muneeb Ur Rehman">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:image" content="${info.site}/${image}"><meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
  </head><body>${header}
  <div class="container companion"><a class="case-breadcrumb" href="/">Explore the 3D universe</a>
  ${content}</div></main>${assistant}${footer}`
  out(route+'index.html',finish(html))
}
const description='Explore 23 software projects by Muneeb Ur Rehman, from AI agents and Windows tools to university portals and logistics systems.'
companion('/work/','Project index',description,`
  <div class="intro"><h1>Project index</h1>
    <p>23 projects across 22 codebases. Open a dossier for the story behind a build, or jump straight to its galaxy.</p></div>
  ${routes}
  <div class="filters" hidden>
    <input type="search" placeholder="Search projects, tools or domains" aria-label="Search projects">
    <select aria-label="Project status"><option value="">All statuses</option>${Array.from(new Set(projects.map(p=>p.status)),s=>`<option>${esc(s)}</option>`).join('')}</select>
    <output aria-live="polite">23 projects</output>
  </div>
  ${rows(projects)}<script type="module" src="/js/catalog.js"></script>`,projects[3].mockup)
companion('/about/','About Muneeb',faq[0][1],`
  <div class="bio"><div><h1>Muneeb Ur Rehman</h1>
    <p>I build desktop software, AI tools and university platforms in Lahore, Pakistan. I also teach people how to test and use AI in their own work.</p>
    <div class="entry-links">${link(['Résumé PDF','/Muneeb-Ur-Rehman.pdf'],true)}${link(['Email me','mailto:'+info.email])}${link(['LinkedIn',info.linkedin])}</div></div>
    <img src="/assets/muneeb.webp" alt="Muneeb Ur Rehman"></div>
  ${routes}
  ${record.map(([dates,role,where,note])=>`<section class="record"><small>${esc(dates)}</small><div><h2>${esc(role)}</h2><h3>${esc(where)}</h3><p>${esc(note)}</p></div></section>`).join('')}
  <section class="answers"><h2>Common questions</h2>${faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`)
for(const b of briefs){
  const group=b.projects.map(id=>projects.find(p=>p.id===id))
  companion(b.route,b.title,b.description,`<div class="bio"><div><h1>${esc(b.headline)}</h1>
    <p>${esc(b.description)}</p><div class="entry-links">${link(b.primary,true)}${link(b.secondary)}</div></div>
    <a href="${dossier(group[0])}"><img src="/${group[0].mockup}" alt="${esc(group[0].name)} product render"></a></div>
    <section class="record"><h2>${esc(b.heading)}</h2><div><p>${esc(b.detail)}</p>${link(b.extra)}</div></section>
    ${routes}${rows(group)}`,group[0].mockup)
}
out('404.html','<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · Muneeb Ur Rehman</title><link rel="stylesheet" href="/css/tokens.css"><link rel="stylesheet" href="/css/base.css"><main class="container"><h1>Page not found</h1><p>Visit the <a href="/">3D universe</a> or browse <a href="/work/">all 23 projects</a>.</p></main>')
const catalog=projects.map(p=>{
  const {slug,name,status,domain,stack,stats,liveUrl,graphSharedWith}=p
  const [short,summary,problem,design,outcome,flow]=stories[p.id]
  return {slug,name,status,domain,short,summary,problem,design,outcome,flow:flow.split('|'),stack,stats,graphSharedWith,
    path:dossier(p),url:info.site+dossier(p),galaxy:info.site+atlas(p),graph:info.site+'/data/constellations/'+slug+'.json',liveUrl}
})
out('portfolio.json',JSON.stringify({profile:info,faq,experience:record,totals,projects:catalog},null,2))
await import('./build-seo-assets.mjs')
const map=read('dist/llms.txt')+'\n## Additional resources\n\n'+['work/','about/','portfolio.json','llms-full.txt',...briefs.map(b=>b.route.slice(1))].map(r=>'- '+info.site+'/'+r).join('\n')
out('llms.txt',map)
out('llms-full.txt',map+'\n\n'+catalog.map(p=>['## '+p.name,p.url,p.summary,p.problem,p.design,p.outcome,p.graph].join('\n\n')).join('\n\n'))

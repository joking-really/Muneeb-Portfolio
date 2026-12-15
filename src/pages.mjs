import {briefs} from './briefs.mjs'
import { info, icon, esc, portrait, availability, mail } from './ui.mjs'

export const faq = [
 ['Who is Muneeb Ur Rehman?', 'Muneeb Ur Rehman is a full-stack AI engineer, Axovion co-founder and applied AI educator in Lahore, Pakistan. He studies Software Engineering Technology at Punjab Tianjin University of Technology (PTUT).'],
 ['Which projects can I see in use?', 'The ASTC training portal, PTUT 100 Projects and SITED 2027 are live university platforms. Pourify is a public storefront. GuideLens has a video demo and is still in development.'],
 ['What does Muneeb build for businesses?', 'Through Axovion, Muneeb builds software for customer conversations, call reviews, appointment booking and invoice processing. His work includes WhatsApp, voice and email integrations, n8n workflows and desktop applications.'],
 ['What is his technical background?', 'Muneeb works with TypeScript, React, Next.js, Node.js, Python, FastAPI, SQL, Rust and Tauri. His AI work includes document retrieval, vision models, speech recognition and tool calling.'],
 ['Is Muneeb available for work?', 'Yes. Muneeb is based in Lahore and available for remote engineering work, consulting and applied AI training. For jobs, internships or partnerships, email '+info.email+'.']
]
export const record = [
 ['2025 – present','Co-founder & AI systems architect','Axovion','I design software for businesses that need to handle sales conversations, route orders or automate recurring work. My focus is on customer data isolation and what happens when an integration fails.'],
 ['July 2026 – present','Software & program development','ASTC · PTUT','I co-developed the training center portal and the 100 Projects platform. I also help students turn an idea into a specification, build in short sprints and test against the original requirements.'],
 ['2026','Applied AI trainer','HEC Regional Center','I’ve taught university officers how to automate everyday tasks, verify generated answers and decide which information should stay inside their institution.'],
 ['In progress','BS Software Engineering Technology','Punjab Tianjin University of Technology','I study operating systems, algorithms, databases and software verification. My coursework includes C++, C# and MySQL.']
]
const state=p=>`<span class="status s${p.status[0]}">${esc(p.status)}</span>`
export const tagList=items=>`<div class="tags">${items.map(s=>`<span>${esc(s)}</span>`).join('')}</div>`
function card(p,i){
 return `<article class="card" data-id="${p.id}" data-category="${esc(p.domain)}" data-state="${esc(p.status)}" data-tech="${esc(p.stack.join(' '))}">
 <a href="${p.path}"><div class="thumb"><img src="/${p.mockup}" alt="${esc(p.short)} interface concept" width="1344" height="756" loading="${i<2?'eager':'lazy'}"></div>
 <div class="card-info"><div class="meta">${esc(p.domain)} ${state(p)}</div><h3>${esc(p.short)} ${icon('out')}</h3><p>${esc(p.summary)}</p></div></a></article>`
}
const gallery=(ps,cls='')=>`<div class="gallery ${cls}">${ps.map(card).join('')}</div>`
export function home(ps){
 const selected=[4,2,8,3].map(i=>ps[i-1])
 return `<section class="intro"><div class="wrap hero">
 <div class="hero-copy">${availability}
 <h1>Muneeb<br>Ur Rehman<span>.</span></h1>
 <p class="role">AI engineer, founder &amp; educator.</p>
 <p class="bio">I co-founded Axovion, build software for universities and businesses, and teach applied AI at PTUT and HEC.</p>
 <div class="actions"><a class="btn blue" href="#selected">View my work ${icon('down')}</a><a class="btn outline" href="/atlas/">${icon('orbit')} Explore 3D atlas</a></div>
 </div>${portrait()}</div></section>
 <dl class="metrics wrap">${[[ps.length,'Projects built'],[ps.filter(p=>p.status==='Live').length,'Live systems'],['100+','University projects managed'],['15+','Automation workflows']].map(([n,t])=>`<div><dt>${t}</dt><dd>${String(n).replace('+','<span>+</span>')}</dd></div>`).join('')}</dl>
 <section class="wrap block" id="selected"><div class="section-top"><div><div class="kicker">Project highlights</div><h2>Selected work<span>.</span></h2></div><a class="link" href="/work/">All ${ps.length} projects ${icon('right')}</a></div>${byAudience()}${gallery(selected,'large')}</section>
 <section class="wrap portal"><div><div class="kicker">Interactive 3D atlas</div><h2>Inside the code.</h2><p>Explore 23 projects across 22 codebases. Select a planet to see the files and connections behind the software.</p><a class="btn light" href="/atlas/">${icon('orbit')} Open the atlas</a></div><div aria-hidden="true" class="planet"><i></i><i></i><i></i></div></section>
 <section class="wrap block split"><div><div class="kicker">About me</div><h2>From code <br>to classroom<span>.</span></h2></div><div class="copytext"><p>I’m based in Lahore, Pakistan. I co-founded <a href="${info.studio}">Axovion</a> to build software for businesses, and I study Software Engineering Technology at Punjab Tianjin University of Technology.</p><p>My students and I face the same question when we use AI to write software. How do we know the result works? In workshops, I start with a real task and ask people to define what a correct result looks like before they write a prompt.</p><a class="link" href="/about/">More about me ${icon('right')}</a></div></section>`
}
export function work(ps){
 const domains=[...new Set(ps.map(p=>p.domain))]
 return `<section class="wrap block archive"><div class="kicker">Portfolio / Project index</div><div class="section-top"><h1>Projects<span>.</span></h1><a class="link" href="/atlas/">${icon('orbit')} View in 3D</a></div>
 <div id="filters" hidden><div class="searchrow"><label class="search">${icon('search')}<input type="search" aria-label="Search projects" placeholder="Search projects or technologies"></label>
 <select aria-label="Project status"><option value="">All statuses</option>${['Live','In Development','R&D Prototype'].map(k=>`<option>${esc(k)}</option>`).join('')}</select>
 <div class="modes"><button aria-label="Grid view" aria-pressed="true">${icon('grid')}</button><button aria-label="List view" aria-pressed="false">${icon('list')}</button></div></div>
 <div class="categories">${['All',...domains].map((c,i)=>`<button aria-pressed="${!i}">${esc(c)}</button>`).join('')}<output aria-live="polite">${ps.length} projects</output></div></div>
 ${gallery(ps)}<div id="empty" hidden><h2>No matching projects.</h2><button class="btn outline">Clear filters</button></div></section>`
}
export function casePage(p,ps){
 const more=ps.filter(q=>q.id!==p.id&&p.domain===q.domain).sort((a,b)=>Math.abs(a.id-p.id)-Math.abs(b.id-p.id)).slice(0,2)
 const url=p.id===4?info.guide:p.liveUrl
 const linkLabel=p.id===6?'Visit Axovion':p.id===4?'Product site':[2,10].includes(p.id)?'Portal sign-in':'Visit live site'
 const map='/atlas/?project='+p.slug
 const stats=[[p.stats.files,'Source files'],[p.stats.nodes,'Indexed nodes'],[p.stats.links,'Graph links']]
 return `<article class="wrap case"><div class="crumb"><a href="/work/">${icon('back')} All projects</a><button class="copy" data-copy="url">${icon('copy')} Copy link</button></div>
 <div class="meta">${esc(p.domain)} ${state(p)}</div><h1>${esc(p.short)}<span>.</span></h1><p class="lead">${esc(p.summary)}</p>
 <div class="actions">${p.id===4?`<a class="btn blue" href="${info.demo}">${icon('play')} Watch demo</a>`:''}${url?`<a class="btn ${p.id===4?'outline':'blue'}" href="${url}">${linkLabel} ${icon('out')}</a>`:`<a class="btn blue" href="${mail(p.short+' inquiry')}">Discuss project ${icon('out')}</a>`}<a class="btn outline" href="${map}">${icon('orbit')} Explore in 3D</a></div>
 <figure><a href="/${p.mockup}"><img src="/${p.mockup}" alt="${esc(p.name)} product mockup" width="1344" height="756" fetchpriority="high"></a><figcaption>${esc(p.name)} · Interface concept</figcaption></figure>
 <div class="story"><aside><h3>Project details</h3>${p.role?`<h4>My role</h4><p>${esc(p.role)}</p><h4>Period</h4><p>${esc(p.period)}</p>`:''}<h4>Technology</h4>${tagList(p.stack)}${p.id===4?`<h4>Source code</h4><a class="link" href="https://github.com/joking-really/GuideLens">GuideLens on GitHub ${icon('out')}</a>`:''}<h4>Project status</h4>${state(p)}</aside>
 <div class="prose"><h2>The problem</h2><p>${esc(p.problem)}</p><h2>How it works</h2><p>${esc(p.design)}</p>
 <ol class="flow">${p.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
 <h2>${p.status==='Live'?'In use':p.status==='In Development'?'Current build':'Research focus'}</h2><p>${esc(p.outcome)}</p>
 ${[2,10,8,16].includes(p.id)?`<a class="link" href="${ps[({2:10,10:2,8:16,16:8})[p.id]-1].path}">See the companion project ${icon('right')}</a>`:''}
 </div></div>
 <section class="codeblock"><div><div class="kicker">Codebase snapshot</div><h2>Inside ${esc(p.short)}</h2>${[2,10].includes(p.id)?'<p>The student and governance views share a repository.</p>':''}</div><dl>${stats.map(([n,t])=>`<div><dt>${t}</dt><dd>${n.toLocaleString('en-US')}</dd></div>`).join('')}</dl><a href="${map}&amp;view=files" class="btn light">View file map ${icon('orbit')}</a></section>
 <section class="block"><div class="section-top"><h2>Related work<span>.</span></h2><a class="link" href="/work/">All projects ${icon('right')}</a></div>${gallery(more,'large')}</section></article>`
}
export function about(){
 return `<section class="wrap block about"><div class="split"><div class="bio-photo"><img src="/assets/muneeb.webp" alt="Muneeb Ur Rehman" width="662" height="732"></div>
 <div>${availability}<h1>About me<span>.</span></h1><div class="copytext"><p>I’m Muneeb Ur Rehman, an AI engineer, founder and educator from Lahore. I split my time between building products at Axovion, studying software engineering technology and teaching people how to work with AI.</p><p>One question shapes my work. What does the person using this tool need to see before they can trust it? For <a href="/work/guidelens/">GuideLens</a>, it’s the right button on screen. For <a href="/work/aica-erp/">AICA</a>, it’s a preview of the ledger entry before it changes the books.</p></div>
 <div class="actions"><a class="btn blue" href="/Muneeb-Ur-Rehman.pdf">Résumé PDF ${icon('down')}</a><a class="btn outline" href="${info.linkedin}">LinkedIn ${icon('out')}</a></div></div></div>
 <section class="block"><div class="kicker">Background</div><h2>Experience &amp; education<span>.</span></h2><div class="timeline">${record.map(([time,r,at,body])=>`<article><small>${esc(time)}</small><div><h3>${esc(r)}</h3><b>${esc(at)}</b></div><p>${esc(body)}</p></article>`).join('')}</div></section>
 <section class="split beyond"><h2>Beyond the screen<span>.</span></h2><div class="copytext"><p>I build battery packs and power banks, create interactive Three.js presentations for workshops and share engineering walkthroughs on <a href="${info.youtube}">YouTube</a>.</p><p>In 2026 I joined the GalaxAI × PTUT cohort on locally hosted AI and became an Aspire Leaders Program fellow.</p></div></section>
 <section class="block split questions"><h2>Common questions<span>.</span></h2><div>${faq.map(([q,a])=>`<details><summary>${esc(q)} ${icon('plus')}</summary><p>${esc(a)}</p></details>`).join('')}</div></section></section>`
}

function byAudience(){
 return `<div class="audiences"><span>Collections for</span>${briefs.map(b=>`<a href="${b.route}">${esc(b.label)} ${icon('out')}</a>`).join('')}</div>`
}
export function briefPage(b,ps){
 const cta=([label,url],color)=>`<a class="btn ${color}" href="${esc(url)}">${esc(label)} ${icon('out')}</a>`
 return `<section class="wrap brief"><div class="crumb"><a href="/">${icon('back')} Muneeb Ur Rehman</a><button data-copy="url" class="copy">${icon('copy')} Copy link</button></div>
 <div class="kicker">For ${esc(b.label)}</div><h1>${esc(b.headline)}<span>.</span></h1><p class="lead">${esc(b.description)}</p>
 <div class="actions">${cta(b.primary,'blue')}${cta(b.secondary,'outline')}</div>
 <section class="split"><h2>${esc(b.heading)}<span>.</span></h2><div class="copytext"><p>${esc(b.detail)}</p><a class="link" href="${b.extra[1]}">${esc(b.extra[0])} ${icon('right')}</a></div></section>
 <section class="block"><div class="section-top"><h2>Relevant work<span>.</span></h2><a class="link" href="/work/">All projects ${icon('right')}</a></div>${gallery(b.projects.map(id=>ps[id-1]),'large')}</section></section>`
}

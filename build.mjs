import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {info, header, footer, chat, mark, esc} from './src/ui.mjs'
import {briefs} from './src/briefs.mjs'
import {home,work,casePage,about,faq,record,briefPage} from './src/pages.mjs'
import {atlas} from './src/atlas.mjs'
import {stories} from './src/stories.mjs'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const {projects:catalog,totals}=JSON.parse(fs.readFileSync('src/catalog.json','utf8'))
const ps = catalog.map(({highlights,pairedMockup,...p})=>{
 const [short,summary,problem,design,outcome,flow]=stories[p.id]
 const slugPath='/work/'+p.slug+'/'
 return {...p,short,summary,problem,design,outcome,steps:flow.split('|'),path:slugPath,url:info.site+slugPath}
})
const write=(file,content)=>{
 const dest=path.join('public',file)
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.writeFileSync(dest,content)
}
fs.cpSync('static','public',{recursive:true})
const remote=fs.existsSync('api/chat.mjs')&&Boolean(process.env.GROQ_API_KEY||process.env.COHERE_API_KEY)
const person={'@type':'Person','@id':info.site+'/#muneeb',name:info.name,url:info.site+'/',image:info.site+'/assets/muneeb.webp',email:info.email,jobTitle:'Full-stack AI engineer',description:faq[0][1],homeLocation:{'@type':'Place',name:info.city},sameAs:[info.linkedin,info.github,info.youtube],worksFor:{'@type':'Organization',name:'Axovion',url:info.studio},knowsAbout:['Applied AI','Desktop software','Web development','Automation','AI education']}
const author={'@id':person['@id']}
const website={'@type':'WebSite','@id':info.site+'/#website',url:info.site+'/',name:info.name,author}
const list={'@type':'ItemList',numberOfItems:ps.length,itemListElement:ps.map((p,i)=>({'@type':'ListItem',position:i+1,url:p.url,name:p.name}))}
const pages=[]
function page(route,title,description,body,{project:p,extra=[],type='WebPage',active=route,noIndex=false}={}){
 const url=info.site+route, img=info.site+(p?'/'+p.mockup:'/social.jpg')
 const isAtlas=route==='/atlas/'
 const ld={'@context':'https://schema.org','@graph':[person,website,{'@type':type,'@id':url+'#page',url,name:title,description,isPartOf:{'@id':website['@id']},author,inLanguage:'en',...(type==='ProfilePage'?{mainEntity:author}:{}),...(p?{mainEntity:{'@type':'SoftwareSourceCode',name:p.name,description:p.summary,url,author,creativeWorkStatus:p.status,keywords:p.stack,image:img}}:{})},...extra]}
 const crumbs=route==='/'?[]:[['Home','/'],...(p?[['Projects','/work/']]:[]),[p?.short||title.split(' | ')[0],route]]
 if(crumbs.length)ld['@graph'].push({'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,r],i)=>({'@type':'ListItem',position:i+1,name,item:info.site+r}))})
 const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="author" content="${info.name}">
<link rel="canonical" href="${url}"><meta name="robots" content="${noIndex||process.env.VERCEL_ENV==='preview'?'noindex, follow':'index, follow, max-image-preview:large'}">
<meta property="og:type" content="${p?'article':'website'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta property="og:image:alt" content="${esc(p?p.short+' interface concept':info.name+' — AI engineer, founder and educator')}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${img}">
<link rel="icon" href="/mark.svg"><link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>${route==='/'?'<link rel="preload" href="/assets/muneeb.webp" as="image">':''}
<link rel="stylesheet" href="/style.css">${isAtlas?'<link rel="stylesheet" href="/atlas.css">':''}
<link rel="alternate" type="application/json" href="/portfolio.json" title="Portfolio data">
<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<','\\u003c')}</script>
<script type="module" src="/app.js"></script>${isAtlas?'<script type="module" src="/atlas.js"></script>':''}</head>
<body class="${isAtlas?'universe':''}">${header(active)}<main id="main">${body}</main>${isAtlas?'':footer+chat(remote)}</body></html>`
 write(noIndex?'404.html':route+'index.html',html)
 if(!noIndex)pages.push(url)
}
page('/',info.name+' | AI Engineer, Founder & Educator in Lahore','Explore Muneeb Ur Rehman’s 23 software projects, from a Windows AI copilot to university platforms at PTUT and business automation at Axovion.',home(ps))
page('/work/','Projects | '+info.name,'Browse all 23 software projects by Muneeb Ur Rehman, with detailed architecture, technology, release status and a file map for each project.',work(ps),{type:'CollectionPage',extra:[list]})
page('/about/','About Muneeb Ur Rehman | Experience & education',faq[0][1],about(),{type:'ProfilePage',extra:[{'@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}]})
page('/atlas/','3D Project Atlas | '+info.name,'Explore 23 projects and their source file maps across 22 distinct codebases in Muneeb Ur Rehman’s interactive 3D portfolio.',atlas(ps),{type:'CollectionPage',extra:[list]})
for(const brief of briefs)page(brief.route,brief.title+' | '+info.name,brief.description,briefPage(brief,ps),{type:'CollectionPage',active:'/work/'})
for(const p of ps) page(p.path,p.short+' | '+p.domain+' | '+info.name,p.summary,casePage(p,ps),{project:p,active:'/work/'})
page('/404.html','Page not found | '+info.name,'Find a portfolio project.', '<section class="wrap block"><h1>Page not found<span>.</span></h1><a href="/work/" class="btn blue">Browse projects</a></section>',{noIndex:true})
write('mark.svg',mark)
write('portfolio.json',JSON.stringify({profile:info,faq,experience:record,totals,projects:ps}))
write('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${info.site}/sitemap.xml\n`)
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(url=>'<url><loc>'+esc(url)+'</loc></url>').join('\n')}\n</urlset>`)
const text=`# ${info.name}

> ${faq[0][1]}

- [Portfolio](${info.site}/)
- [Professional background](${info.site}/about/)
- [Projects](${info.site}/work/)
- [Project atlas](${info.site}/atlas/)
- [Machine-readable portfolio](${info.site}/portfolio.json)
- [Complete project notes](${info.site}/llms-full.txt)

${briefs.map(b=>'- ['+b.title+']('+info.site+b.route+')').join('\n')}

Contact ${info.email} for roles, consulting, training or venture discussions.

## Projects

The catalog covers 23 project views across 22 distinct codebases. PTUT 100 Projects and its student portal share a repository. Project status describes the stage of work. Interface images are mockups.

${ps.map(p=>`- [${p.name}](${p.url}) — ${p.status}. ${p.summary}`).join('\n')}
`
write('llms.txt',text)
write('llms-full.txt',text+'\n'+faq.map(([q,a])=>'## '+q+'\n\n'+a).join('\n\n')+'\n\n'+ps.map(p=>`## ${p.name}\n\n${p.url}\n\n${p.status} · ${p.stack.join(', ')}\n\n${p.problem}\n\n${p.design}\n\n${p.outcome}`).join('\n\n'))
console.log(`Built ${pages.length} crawlable pages. Chat mode: ${remote?'provider':'local'}.`)

// Run after the build. Check that every dossier points at the correct, unmodified graph.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {info,briefs} from './profile.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const pathTo=f=>path.join(root,'dist',f)
const read=f=>fs.readFileSync(pathTo(f),'utf8')
const data=JSON.parse(read('data/atlas-data.json'))
const {projects}=data
const unique=projects.filter(p=>p.countsInTotals)
assert.equal(projects.length,23)
assert.equal(unique.length,22)
assert.equal(new Set(projects.map(p=>p.slug)).size,23)
for (const [k,value] of Object.entries({nodes:13488,links:27537,files:1585})){
  assert.equal(unique.reduce((n,p)=>n+p.stats[k],0),value,k)
}
for(const folder of ['assets','data','engine','js','css']){
  for(const file of fs.readdirSync(path.join(root,folder),{recursive:true})){
    const source=path.join(root,folder,file)
    if(fs.statSync(source).isFile())assert(fs.readFileSync(source).equals(fs.readFileSync(pathTo(path.join(folder,file)))),file)
  }
}
const sitemap=read('sitemap.xml')
const catalog=JSON.parse(read('portfolio.json'))
const routes=['/','/about/','/work/',...briefs.map(b=>b.route),...catalog.projects.map(p=>p.path)]
assert.equal(new Set(routes).size,30)
const errors=[]
let stars=0,edges=0,moons=0
for(const route of routes){
  const html=read(route+'index.html')
  const url=info.site+route
  assert(sitemap.includes('<loc>'+url+'</loc>'),url)
  assert(html.includes('rel="canonical" href="'+url+'"'),url)
  assert(!html.includes('undefined') && !html.includes('\uFFFD'),url)
  const blocks=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  assert(blocks.length,route)
  blocks.forEach(([,body])=>JSON.parse(body))
  for(const [,raw] of html.matchAll(/(?:href|src|data-constellation-url)="([^"]+)"/g)){
    const target=new URL(raw.replaceAll('&amp;','&'),url)
    if(target.origin!==info.site)continue
    const file=pathTo(target.pathname+(target.pathname.endsWith('/')?'index.html':''))
    if(!fs.existsSync(file))errors.push([route,raw])
    else if(target.hash && !fs.readFileSync(file,'utf8').includes('id="'+target.hash.slice(1)+'"'))errors.push([route,raw])
  }
}
for(const p of projects){
  const file='data/constellations/'+p.slug+'.json'
  const graph=JSON.parse(read(file))
  const page=read('work/'+p.slug+'/index.html')
  const ids=new Set(graph.stars.map(s=>s.id))
  assert.equal(graph.slug,p.slug)
  assert.equal(ids.size,graph.stars.length)
  assert.deepEqual(ids,new Set(p.stars.map(s=>s.id)))
  assert.equal(graph.edges.length,p.edges.length)
  for (const [a,b] of graph.edges)assert(graph.stars[a] && graph.stars[b],p.slug)
  assert(page.includes('data-constellation-url="/'+file+'"'),p.slug)
  assert(page.includes('href="/?project='+p.slug+'"'),p.slug)
  assert(page.includes('class="node-tools"'),p.slug)
  const buttons=Array.from(page.matchAll(/data-star-id="([^"]+)"/g))
  assert(buttons.length,p.slug)
  for(const [,id] of buttons)assert(ids.has(id),id)
  for(const name of ['index.html','work/index.html','llms.txt'])assert(read(name).includes('/work/'+p.slug+'/'),p.slug)
  stars+=ids.size
  edges+=graph.edges.length
  moons+=graph.stars.filter(s=>s.kind==='dir').length
}
assert.deepEqual(errors,[])
console.log('Verified',routes.length,'pages,',projects.length,'dossiers,',moons,'directory moons,',stars,'selectable stars,',edges,'display edges.')

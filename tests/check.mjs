import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import '../build.mjs'
import handler from '../optional/chat.mjs'
const read=name=>fs.readFileSync(path.join('public',name),'utf8')
const {projects,profile,totals}=JSON.parse(read('portfolio.json'))
const routes=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
assert.equal(routes.length,projects.length+8)
assert.equal(new Set(routes).size,routes.length)
const titles=new Set(),descriptions=new Set()
let references=0,files=0
for(const url of routes){
 const page=read(new URL(url).pathname+'index.html')
 assert(page.includes(`<link rel="canonical" href="${url}">`))
 assert.equal(page.match(/<h1>/g)?.length,1,url)
 const title=page.match(/<title>(.+?)<\/title>/)[1]
 titles.add(title);descriptions.add(page.match(/name="description" content="([^"]+)"/)[1])
 const ld=JSON.parse(page.match(/application\/ld\+json">(.+?)<\/script>/)[1])
 assert(ld['@graph'].some(n=>n.url===url),url)
 assert(!/undefined|\[object Object\]|FILL_IN|�/.test(page),url)
 for(const [,link] of page.matchAll(/(?:href|src|data-copy)="([/#][^"]*)"/g)){
  const target=new URL(link.replaceAll('&amp;','&'),url)
  const file=target.pathname+(target.pathname.endsWith('/')?'index.html':'')
  assert(fs.existsSync(path.join('public',file)),url+' → '+link)
  if(target.hash)assert(read(file).includes(`id="${target.hash.slice(1)}"`),link)
  references++
 }
}
assert.equal(titles.size,routes.length)
assert.equal(descriptions.size,routes.length)
for(const p of projects){
 assert(read('llms.txt').includes(p.url)&&routes.includes(p.url))
 assert(read('work/index.html').includes('href="'+p.path+'"'))
 assert(read('atlas/index.html').includes('href="'+p.path+'"'))
 const {nodes,edges}=JSON.parse(read('maps/'+p.slug+'.json'))
 const n=nodes.filter(s=>s[1]==='file').length
 assert.equal(n,p.stats.files,p.slug)
 if(p.slug!=='100-projects-student-portal')files+=n
 assert.equal(p.steps.length,4)
 for(const node of nodes)assert(node.slice(2,5).every(Number.isFinite))
 for(const [a,b] of edges)assert(nodes[a]&&nodes[b])
}
assert.equal(files,totals.totalSourceFiles)
assert.equal(projects.filter(p=>p.status==='Live').length,14)
assert.equal(projects.filter(p=>p.status==='R&D Prototype').length,2)
assert(read('robots.txt').includes(profile.site+'/sitemap.xml'))
for(const f of fs.readdirSync('public',{recursive:true})){
 if(!/\.(m?js|html|txt|css|json|xml)$/.test(f))continue
 assert(!/(?:github_pat_|ghp_[\w]{30}|gsk_[a-zA-Z0-9]{20}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(read(f)),f)
}
console.log(`Verified ${routes.length} unique pages, ${references} internal references and ${files} mapped source files. `)
const original=global.fetch
const req={headers:{'content-type':'application/json',host:'test.local',origin:'https://test.local'},method:'POST',body:{question:'Explain GuideLens',slug:'guidelens'}}
const res={status(n){this.code=n;return this},json(obj){this.body=obj},end(){},setHeader(){}}
const {GROQ_API_KEY,COHERE_API_KEY}=process.env
try{
 delete process.env.GROQ_API_KEY;delete process.env.COHERE_API_KEY
 await handler(req,res);assert.equal(res.code,503)
 await handler({...req,method:'GET'},res);assert.equal(res.code,405)
 await handler({...req,body:{question:'a'.repeat(401)}},res);assert.equal(res.code,400)
 await handler({...req,headers:{...req.headers,origin:'https://another.local'}},res);assert.equal(res.code,403)
 for(const provider of ['GROQ','COHERE']){
  process.env[provider+'_API_KEY']='simulated'
  global.fetch=async(url,opts)=>{
   const groq=provider==='GROQ'
   assert(url.includes(groq?'groq.com':'cohere.com'))
   const body=JSON.parse(opts.body)
   assert(body.messages[0].content.includes('GuideLens'))
   assert.equal(body.messages[1].content,req.body.question)
   return {ok:true,json:async()=>groq?{choices:[{message:{content:'test'}}]}:{message:{content:[{text:'test'}]}}}
  }
  await handler(req,res)
  assert.equal(res.code,200);assert.equal(res.body.answer,'test')
  delete process.env[provider+'_API_KEY']
 }
}finally{
 global.fetch=original
 if(GROQ_API_KEY)process.env.GROQ_API_KEY=GROQ_API_KEY
 if(COHERE_API_KEY)process.env.COHERE_API_KEY=COHERE_API_KEY
}
console.log('Optional chat request validation and simulated Groq/Cohere responses passed.')

import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
process.env.PORT='0'
const {server}=await import('../serve.mjs')
if(!server.listening)await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
const {projects}=await fetch(base+'/portfolio.json').then(r=>r.json())
const browser=await chromium.launch()
const errors=[]
try{
 const p=await browser.newPage({reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 const go=async path=>{await p.goto(base+path);await p.evaluate(()=>document.fonts.ready)}
 const click=s=>p.locator(s).first().click()
 for(const width of [320,390,768,1366]){
  await p.setViewportSize({width,height:840})
  const routes=['/','/work/','/about/','/business/','/ventures/','/hiring/','/education/',...(width===320||width===1366?projects.map(x=>x.path):[projects[3].path])]
  for(const route of routes){
   await go(route)
   const extra=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
   if(extra>1)errors.push('overflow '+route+' '+width+': '+extra)
   if(route==='/'){
    const lines=await p.locator('h1').evaluate(h=>h.clientHeight/parseFloat(getComputedStyle(h).lineHeight))
    assert(lines<2.1,'heading wraps '+width)
    if(width===390){await click('.hamburger');assert(await p.locator('#nav').isVisible());await click('nav a[href="/work/"]')}
   }
  }
  console.log('Screen width',width,'checked',routes.length,'pages')
 }
 await go('/work/')
 const cards=()=>p.locator('.card:visible').count()
 assert.equal(await cards(),23)
 await p.locator('select').selectOption({label:'Live'})
 assert.equal(await cards(),14)
 await p.getByRole('button',{name:'Desktop & ERP'}).click()
 assert.equal(await cards(),0)
 await click('#empty button');assert.equal(await cards(),23)
 await p.locator('input[type=search]').fill('Rust')
 assert.equal(await cards(),2)
 await p.reload();assert.equal(await cards(),2)
 await click('[aria-label="List view"]')
 assert(await p.locator('.rows').isVisible())
 await go('/')
 await click('.ask');await click('.prompts button:nth-child(2)')
 await p.locator('.messages a[href="/work/guidelens/"]').waitFor()
 await p.locator('#chat input').fill('What is its tech stack?')
 await click('#chat form button')
 await p.waitForFunction(()=>document.querySelector('.messages p:last-child').innerText.includes('Tauri'))
 await p.keyboard.press('Escape')
 await go('/atlas/')
 await p.locator('#labels button:visible').first().waitFor()
 await click('[data-action=plus]');await click('[data-action=reset]')
 const canvas=p.locator('canvas')
 const rect=await canvas.boundingBox()
 await p.mouse.move(rect.x+230,rect.y+130)
 await p.mouse.down();await p.mouse.move(rect.x+320,rect.y+175);await p.mouse.up()
 await p.locator('[aria-label="Search atlas"]').fill('GuideLens')
 await click('.project-list a:visible')
 assert.equal(await p.locator('.atlas-detail h2').innerText(),'GuideLens')
 await click('.atlas-detail .outline');await p.locator('.files button').first().waitFor()
 await p.locator('input[aria-label="Search paths"]').fill('ipc.ts')
 await click('.files button:visible')
 assert((await p.locator('#file-tip').textContent()).includes('ipc.ts'))
 await click('.atlas-detail .back');await click('.atlas-detail .back')
 assert.equal(await p.locator('.project-list a:visible').count(),1)
 for(const project of projects){
  await go('/atlas/?project='+project.slug+'&view=files')
  await p.locator('.files button').first().waitFor()
  assert.equal(await p.locator('.files [data-kind=file]').count(),project.stats.files)
  assert.equal(await p.locator('.atlas-detail .blue').getAttribute('href'),project.path)
 }
 const staticPage=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:850}})
 await staticPage.goto(base+'/work/')
 assert.equal(await staticPage.locator('.card a:visible').count(),23)
 assert(await staticPage.locator('nav').isVisible())
 assert.deepEqual(errors,[])
 console.log('Filters, history, assistant, atlas controls, all 23 file views and no-JavaScript index passed.')
}finally{
 if(errors.length)console.error(errors)
 await browser.close()
 server.close()
}

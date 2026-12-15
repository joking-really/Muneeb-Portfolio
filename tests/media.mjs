// Run with Playwright available to refresh the PDF and the social sharing card.
import {createRequire} from 'node:module'
import {info,esc,portrait,mark} from '../src/ui.mjs'
import {record} from '../src/pages.mjs'
import {stories} from '../src/stories.mjs'
import {once} from 'node:events'
const {chromium}=createRequire(import.meta.url)('playwright')
process.env.PORT='0'
const {server}=await import('../serve.mjs')
if(!server.listening)await once(server,'listening')
const local='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width:1200,height:630}})
 await page.goto(local+'/')
 const set=async html=>{
  await page.setContent('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Muneeb Ur Rehman | AI engineer, founder and educator</title><link rel="stylesheet" href="'+local+'/style.css"></head><body>'+html+'</body></html>')
  await page.evaluate(()=>document.fonts.ready)
 }
 await set(`<style>.media{position:relative;height:630px;padding:94px 0 0 68px}.media h1{font-size:101px;font-weight:660;letter-spacing:-.065em;line-height:.97;margin:54px 0 26px}.media p{font-size:26px;letter-spacing:-.04em;color:#111;font-weight:510}.media .portrait{right:-12px;width:54%}.media .brand{font-size:24px}.media .brand svg{margin-right:14px}</style>
 <div class="intro media"><div class="brand">${mark}Portfolio</div><h1>Muneeb<br>Ur Rehman<span>.</span></h1><p>AI engineer, founder &amp; educator.</p>${portrait()}</div>`)
 await page.screenshot({path:'static/social.jpg',quality:90})
 const {projects}=await fetch(local+'/portfolio.json').then(r=>r.json())
 await page.setViewportSize({width:794,height:1123})
 await set(`<style>
 @page{size:A4;margin:0}body{background:white;font-size:14px;line-height:1.46;letter-spacing:-.013em}
 .sheet{padding:48px 54px 38px}h1{font-size:49px;margin:0 0 10px}h2{font-size:24px;border-top:1px solid #b6bdce;padding-top:17px;margin:20px 0 14px;letter-spacing:-.042em}h3{font-size:16px;letter-spacing:-.018em;margin:0 0 4px;font-weight:660}
 .label{color:#2643d9;font-size:18px;font-weight:550;margin:0 0 13px}p{font-size:14px;color:#373c49;margin-top:4px}
 a{color:#153ecc;text-decoration:underline;text-underline-offset:2px}
 .row{display:flex;justify-content:space-between;align-items:baseline;gap:18px}
 .row span{font-size:13px;color:#535869;white-space:nowrap}article{margin-bottom:14px}.line{display:flex;gap:16px;font-size:13px}
 .line a{color:#18274f}strong{font-weight:650}
 </style>
 <div class="sheet">
 <h1>Muneeb Ur Rehman<span>.</span></h1><div class="label">Full-stack AI engineer · Co-founder · Educator</div>
 <div class="line"><span>Lahore, Pakistan</span><a href="mailto:${info.email}">${info.email}</a><a href="${info.site}/">Portfolio</a><a href="${info.github}">GitHub</a><a href="${info.linkedin}">LinkedIn</a></div>
 <h2>Experience</h2>${record.slice(0,3).map(([when,role,org],i)=>`<article><div class="row"><h3>${esc(role)} · ${esc(org)}</h3><span>${when}</span></div><p>${[
 'Co-founded an AI automation studio. Designed a library of 15+ n8n workflows for lead follow-up, scheduling, invoices and inventory. Building a multi-tenant CRM with separate databases per business.',
 'Co-developed the Academic Support and Training Center portal and a 16-week review platform for 100+ final-year projects at Punjab Tianjin University of Technology. Taught students to write specifications and test software against them.',
 'Delivered applied AI workshops for university officers on workflow automation, checking generated answers and handling institutional data.'
 ][i]}</p></article>`).join('')}
 <h2>Selected projects</h2>${[4,3,5].map(id=>{
 const p=projects[id-1]
 return `<article><div class="row"><h3><a href="${p.url}">${p.short}</a> · ${p.stack.slice(0,3).join(', ')}</h3><span>${p.status}</span></div><p>${({4:'Built a Windows copilot that combines UI Automation with vision models to locate controls, highlight the next step on screen and share context with coding agents over MCP.',3:'Designed a submission and review portal for PTUT’s international conference, with anonymized PDFs, conflict checks and email notifications.',5:'Implemented integer-paisa ledger arithmetic, duplicate receipt checks and tests for balanced entries and recovery after a restart.'})[id]}</p></article>`}).join('')}
 <h2>Technical skills</h2>
 <p><strong>Languages and frameworks</strong> &nbsp; TypeScript, JavaScript, Rust, Python, PHP, React, Next.js, Tauri, FastAPI</p>
 <p><strong>Data and automation</strong> &nbsp; PostgreSQL, SQLite, Redis, BullMQ, n8n, RAG, MCP, OCR, Docker</p>
 <h2>Education &amp; development</h2>
 <div class="row"><h3>BS Software Engineering Technology</h3><span>In progress</span></div>
 <p>Punjab Tianjin University of Technology, Lahore</p>
 <p>Aspire Leaders Program fellow · GalaxAI × PTUT sovereign AI cohort · 2026</p>
 </div>`)
 const height=await page.locator('.sheet').evaluate(n=>n.offsetHeight)
 console.log('Résumé height',height)
 if(height>1121)throw Error('Résumé exceeds one A4 page')
 await page.pdf({path:'static/Muneeb-Ur-Rehman.pdf',preferCSSPageSize:true,printBackground:true,tagged:true})
}finally{await browser.close();server.close()}

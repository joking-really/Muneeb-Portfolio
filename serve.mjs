import {createServer} from 'node:http'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import path from 'node:path'
import './scripts/build.mjs'
const root=path.resolve('dist')
const types={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',json:'application/json',xml:'application/xml',pdf:'application/pdf',jpg:'image/jpeg',txt:'text/plain'}
const port=Number(process.env.PORT||4537)
export const server=createServer((req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost')
  let f=path.resolve(root,'.'+decodeURIComponent(url.pathname))
  if(f!==root&&!f.startsWith(root+path.sep))throw Error()
  if(fs.statSync(f).isDirectory()){
   if(!url.pathname.endsWith('/')){res.writeHead(308,{Location:url.pathname+'/'+url.search});return res.end()}
   f=path.join(f,'index.html')
  }
  const ext=f.split('.').pop()
  res.setHeader('Content-Type',(types[ext]||'application/octet-stream')+(['js','html','css','txt','xml'].includes(ext)?'; charset=utf-8':''))
  res.end(fs.readFileSync(f))
 }catch{
  res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync('dist/404.html'))
 }
}).listen(port,'127.0.0.1',()=>{
 const local='http://127.0.0.1:'+server.address().port+'/'
 console.log('Portfolio at '+local)
 if(process.platform==='win32'&&process.argv.includes('--open'))spawn('explorer.exe',[local],{windowsHide:true})
})

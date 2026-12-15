// Perspective projection of the orbit plane and the original XYZ codebase maps.
// Sphere textures are lit once in object space and reused across frames.
const $=(s,root=document)=>root.querySelector(s)
const scene=$('#scene'),canvas=$('canvas'),ctx=canvas.getContext('2d'),labels=$('#labels')
const panel=$('.atlas-panel'),detail=$('.atlas-detail'),list=$('.project-list'),lookup=$('.atlas-panel>.search')
const input=$('input',lookup),tools=$('.skytools'),hint=$('#hint'),tip=$('#file-tip')
const tau=Math.PI*2,clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const tones={'Desktop & ERP':'#6c94ff','University & EdTech':'#45d3f6','AI Systems & Agents':'#ac89ff','Web & Logistics':'#ffae65'}
let seed=157
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function texture(hex,kind){
 const size=kind===0?256:112,r=size/2
 const surface=document.createElement('canvas')
 surface.width=surface.height=size
 const c=surface.getContext('2d'),image=c.createImageData(size,size)
 const color=hex.match(/\w\w/g).map(v=>parseInt(v,16))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=(x-r)/r,b=(y-r)/r,d=a*a+b*b
  if(d>1)continue
  const z=Math.sqrt(1-d),i=(y*size+x)*4
  const light=Math.max(0,-a*.52-b*.62+z*.52)
  const rim=(1-z)**3
  const u=b+.22*a+.038*Math.sin(6*a+3*z)+.03*Math.cos(7*b+4*z)
  const stripe=kind===0?.055*Math.sin(150*u)+.11*Math.sin(41*u+Math.sin(19*a)):kind%2?.09*Math.sin(23*u)+.04*Math.sin(92*u):.075*Math.sin(16*u+Math.sin(21*z))
  const shade=(.11+light**1.5*(.91+stripe+(random()-.5)*.14))
  for(let j=0;j<3;j++)image.data[i+j]=color[j]*shade+rim*(83+light*90)+light**9*64
  image.data[i+3]=255
 }
 c.putImageData(image,0,0)
 return surface
}
const stars=Array.from({length:1400},()=>[random(),random(),random()**4,random()])
const dust=Array.from({length:1600},()=>{
 const angle=random()*tau,r=.6+random()*3.9
 return [r*Math.cos(angle),r*Math.sin(angle),(random()-.5)*.36,random()]
})
const paths=[1.66,2.94,4.33].map(r=>Array.from({length:150},(_,i)=>[Math.cos(tau*i/150)*r,Math.sin(tau*i/150)*r,0]))
let projects=[],worlds=[],points=[],edges=[],fileMap=false
let w=0,h=0,zoom=1,yaw=.12,pitch=.84,roll=-.22,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
let hover=-1,focus=-1,drag=null,moved=false,frame=0,last=0,version=0,dirty=true
let centerX,centerY,scale,cy,sy,cp,sp,cr,sr,scaleMap=1
const linkEls=[...list.querySelectorAll('a')]
const none=document.createElement('p')
none.className='nothing';none.textContent='No matching projects.';none.hidden=true;list.append(none)
function resize(){
 const pixel=Math.min(2,devicePixelRatio)
 w=scene.clientWidth;h=scene.clientHeight;canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);ctx.setTransform(pixel,0,0,pixel,0,0)
 invalidate()
}
function project(x,y,z){
 x*=scaleMap;y*=scaleMap;z*=scaleMap
 const u=x*cy-y*sy,v=y*cy+x*sy
 const q=v*cp+z*sp,depth=v*sp-z*cp
 const k=scale*15/(15+depth)
 return [centerX+(u*cr+q*sr)*k,centerY+(u*sr-q*cr)*k,depth,k]
}
function draw(){
 ctx.clearRect(0,0,w,h)
 const mobile=w<570,ceiling=mobile?68:114
 centerX=w*.5;centerY=(h+ceiling-66)*.5-(fileMap||mobile?0:h*.067)
 scale=Math.min(w/10.4,(h-ceiling-46)/(fileMap?9.8:7.12))*zoom
 cy=Math.cos(yaw);sy=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);cr=Math.cos(roll);sr=Math.sin(roll)
 ctx.fillStyle='#c1d6ff'
 for(const [x,y,r,a] of stars){
  ctx.globalAlpha=.24+a*.62
  const s=.45+r*1.35;ctx.fillRect(x*w,y*h,s,s)
 }
 ctx.globalAlpha=1
 if(!fileMap){
  ctx.strokeStyle='#819ef070';ctx.lineWidth=.9
  for(const ring of paths){
   ctx.beginPath()
   for(const pt of ring){const [x,y]=project(...pt);ctx.lineTo(x,y)}
   ctx.closePath();ctx.stroke()
  }
  ctx.fillStyle='#97b5ff'
  for(const [a,b,c,s] of dust){
   const [x,y]=project(a,b,c)
   ctx.globalAlpha=.14+s*.52
   ctx.fillRect(x,y,s*1.3+.25,s*1.3+.25)
  }
  ctx.globalAlpha=1
 }
 const active=hover>=0?hover:focus
 for(const p of points){
  const [x,y,z,k]=project(...p.xyz)
  p.x=x;p.y=y;p.z=z;p.r=Math.max(p.min,k*p.size)
 }
 if(fileMap){
  for(const mode of [false,true]){
   ctx.beginPath()
   for(const [a,b] of edges){
    if((a===active||b===active)!==mode)continue
    ctx.moveTo(points[a].x,points[a].y);ctx.lineTo(points[b].x,points[b].y)
   }
   ctx.lineWidth=mode?1.4:.7;ctx.strokeStyle=mode?'#82dafdd9':'#7a9bfa5c';ctx.stroke()
  }
 }
 const ordered=points.slice().sort((a,b)=>b.z-a.z)
 for(const p of ordered){
  const {x,y,r}=p
  if(!Number.isFinite(x)||x< -r||x>w+r||y< -r||y>h+r)continue
  if(!p.show)ctx.globalAlpha=.11
  const hot=p.i===active
  if(p.texture){
   const radius=r*(hot?1.22:1)
   const glow=ctx.createRadialGradient(x,y,0,x,y,radius*2.25)
   glow.addColorStop(0,p.color+'ea');glow.addColorStop(.4,p.color+'56');glow.addColorStop(1,p.color+'00')
   ctx.fillStyle=glow;ctx.fillRect(x-radius*2.25,y-radius*2.25,4.5*radius,4.5*radius)
   ctx.drawImage(p.texture,x-radius,y-radius,radius*2,radius*2)
   if(p.ring){
    ctx.beginPath();ctx.ellipse(x,y,radius*1.68,radius*.33,-.35,-.45,Math.PI+.45)
    ctx.strokeStyle=p.color+'ea';ctx.lineWidth=radius*.15;ctx.stroke()
   }
  }else{
   ctx.fillStyle=p.color
   ctx.beginPath();ctx.arc(x,y,hot?r*1.45:r,0,tau);ctx.fill()
  }
  if(hot){
   ctx.beginPath();ctx.arc(x,y,r*1.28+4,0,tau);ctx.lineWidth=1.25;ctx.strokeStyle='white';ctx.stroke()
  }
  ctx.globalAlpha=1
 }
 // Reserve the header, controls and planet discs before placing high-priority labels.
 const used=[[0,0,Math.min(w,342),ceiling],[0,h-77,250,h]]
 const prioritized=points.filter(p=>p.label).sort((a,b)=>(b.i===active)-(a.i===active)||a.i-b.i)
 for(const p of prioritized){
  const bw=p.bw,bh=p.bh,hot=p.i===active
  const left=clamp(p.x-bw/2,6,w-6-bw),top=p.y+p.r+4
  const box=[left,top,left+bw,top+bh]
  const outside=top<0||top+bh>h||p.x<0||p.x>w
  const busy=used.some(([l,t,r,b])=>box[2]+4>l&&box[0]-4<r&&box[3]>t&&box[1]<b)||
   (!fileMap&&points.some(q=>q!==p&&q.x+q.r>box[0]&&q.x-q.r<box[2]&&q.y+q.r>box[1]&&q.y-q.r<box[3]))
  const hide=outside||!p.show||(!hot&&busy)
  p.label.hidden=hide
  if(!hide){
   p.label.style.transform=`translate3d(${Math.round(left)}px,${Math.round(top)}px,0)`
   p.label.classList.toggle('on',hot)
   used.push(box)
  }
 }
}
function tick(t){
 frame=0
 if(!dirty&&t-last<32){invalidate(false);return}
 if(!paused&&!drag&&hover<0&&!fileMap)yaw+=Math.min(65,t-last)*.000036
 draw();last=t;dirty=false
 if(!paused&&!drag&&hover<0&&!fileMap)invalidate(false)
}
function invalidate(force=true){
 if(force)dirty=true
 if(!frame)frame=requestAnimationFrame(tick)
}
function pause(state){
 paused=state
 const b=$('[data-action=pause]'),title=paused?'Play rotation':'Pause rotation'
 b.title=title;b.setAttribute('aria-label',title);invalidate()
}
function reset(){
 zoom=1;pitch=fileMap?.24:.84;yaw=fileMap?0:.12;roll=fileMap?0:-.22;invalidate()
}
function setHover(i){
 if(hover===i)return
 linkEls[hover-1]?.classList.remove('hot')
 hover=i
 if(!fileMap)linkEls[i-1]?.classList.add('hot')
 scene.style.cursor=i>=0?'pointer':''
 if(fileMap)tip.textContent=points[i>=0?i:focus]?.name||''
 invalidate()
}
function labelPoints(){
 labels.replaceChildren()
 for(const p of points){
  if(fileMap&&p.kind==='file')continue
  const el=document.createElement('button')
  el.textContent=p.name.split('/').slice(-2).join('/')
  if(el.textContent.length>26)el.textContent='…'+el.textContent.slice(-24)
  el.setAttribute('aria-label',p.name)
  el.className=p.i===0?'core':''
  el.onclick=()=>choose(p.i)
  el.onpointerenter=()=>setHover(p.i);el.onpointerleave=()=>setHover(-1)
  p.label=el;labels.append(el)
 }
 for(const p of points)if(p.label){p.bw=p.label.offsetWidth;p.bh=p.label.offsetHeight}
 invalidate()
}
function filter(){
 let count=0
 for(const p of worlds.slice(1)){
  p.show=[p.name,p.data.domain,...p.data.stack].join(' ').toLowerCase().includes(input.value.toLowerCase().trim())
  linkEls[p.i-1].hidden=!p.show
  if(p.show)count++
 }
 none.hidden=!!count;invalidate()
}
function choose(i){
 if(fileMap){
  focus=i;tip.textContent=points[i].name
  const item=$('.files [data-id="'+i+'"]')
  $('.files .active')?.classList.remove('active')
  item?.classList.add('active')
  if(item)detail.scrollTop+=item.getBoundingClientRect().top-detail.getBoundingClientRect().top-detail.clientHeight/2
  invalidate()
 }else if(i===0)location.assign('/about/')
 else navigate(projects[i-1])
}
function navigate(p,files=false){
 history.pushState({},'',p?'/atlas/?project='+p.slug+(files?'&view=files':''):'/atlas/')
 show(p,files)
}
function readURL(){
 const query=new URLSearchParams(location.search)
 show(projects.find(p=>p.slug===query.get('project')),query.get('view')==='files')
}
function viewSystem(){
 scaleMap=1;edges=[];points=worlds;fileMap=false
 for(const p of worlds)p.show=true
 hint.textContent=matchMedia('(pointer:coarse)').matches?'Drag to rotate · Tap a planet to explore':'Drag to rotate · Scroll to zoom · Select a planet'
 tools.lastElementChild.hidden=false
 labelPoints()
}
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
async function show(p,files){
 const token=++version
 setHover(-1);focus=-1
 tip.textContent='';detail.scrollTop=0;detail.hidden=!p
 for(const el of [$('.atlas-title'),list,lookup])el.hidden=!!p
 if(fileMap||!points.length){viewSystem();reset()}
 if(!p){filter();return}
 focus=p.id
 for(const node of worlds)node.show=true
 invalidate()
 if(matchMedia('(max-width:760px)').matches)window.scrollTo({top:0,behavior:'instant'})
 detail.innerHTML=`<button class="back">← ${files?'Project overview':'All projects'}</button>
 ${files?'':`<img src="/${p.mockup}" alt="${html(p.short)} concept">`}
 <small>${html(p.domain)} · ${html(p.status)}</small><h2>${html(p.short)}</h2>
 ${files?'':`<p>${html(p.summary)}</p>`}
 <p>${p.stats.files} source files · ${p.stats.links.toLocaleString('en-US')} graph links</p>
 <a class="btn blue" href="${p.path}">Read project dossier ↗</a>
 ${files?'<p class="loading">Loading file map…</p>':'<button class="btn outline">Explore file map</button>'}`
 $('.back',detail).onclick=()=>navigate(files?p:null)
 if(!files){$('.outline',detail).onclick=()=>navigate(p,true);return}
 try{
  const {nodes,edges:links}=await fetch('/maps/'+p.slug+'.json').then(r=>r.json())
  if(token!==version)return
  fileMap=true;focus=0;hover=-1
  tools.lastElementChild.hidden=true
  scaleMap=4.1/Math.max(...nodes.map(n=>Math.hypot(...n.slice(2,5))))
  points=nodes.map(([name,kind,x,y,z],i)=>({name:i?name:p.short,kind,i,xyz:[x,y,z],show:true,
   color:!i?'#457bff':kind==='dir'?'#60d9ff':'#bdcfff',size:!i?.28:kind==='dir'?.086:.029,
   min:!i?15:kind==='dir'?4:1.8,texture:i?null:worlds[0].texture}))
  edges=links;hint.textContent='Blue folders · White files · Select to trace links'
  $('.loading',detail).remove()
  detail.insertAdjacentHTML('beforeend','<label class="search"><input aria-label="Search paths" type="search" placeholder="Find a file or folder"></label><div class="files"></div>')
  const index=$('.files'),search=$('input',detail)
  for(const point of points.slice(1)){
   const b=document.createElement('button')
   b.dataset.kind=point.kind;b.dataset.id=point.i;b.textContent=(point.kind==='dir'?'▸ ':'')+point.name
   b.onclick=()=>choose(point.i);b.onpointerenter=()=>setHover(point.i);b.onpointerleave=()=>setHover(-1)
   index.append(b)
  }
  search.oninput=()=>{
   let first=0
   for(const el of index.children){
    const n=points[+el.dataset.id]
    n.show=n.name.toLowerCase().includes(search.value.toLowerCase());el.hidden=!n.show
    if(n.show&&!first)first=n.i
   }
   focus=search.value?first:0;tip.textContent=search.value?(points[first]?.i?points[first].name:'No matches'):''
   invalidate()
  }
  labelPoints();reset()
 }catch{if(token===version)$('.loading',detail).textContent='File map unavailable. Read the project dossier for the architecture.'}
}
function hit(e){
 const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
 let result=-1,best=Infinity
 for(const p of points)if(p.show){
  const d=Math.hypot(p.x-x,p.y-y)
  if(d<Math.max(p.r+5,fileMap?8:16)&&d<best){result=p.i;best=d}
 }
 return result
}
canvas.onpointerdown=e=>{
 drag={x:e.clientX,y:e.clientY,id:e.pointerId};moved=false;canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!drag){setHover(hit(e));return}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!moved&&Math.hypot(dx,dy)<4)return
 moved=true;setHover(-1);yaw+=dx*.006;pitch=clamp(pitch+dy*.006,-1.34,1.34)
 drag.x=e.clientX;drag.y=e.clientY;invalidate()
}
canvas.onpointerup=e=>{
 if(!drag)return
 drag=null
 if(!moved){const i=hit(e);if(i>=0)choose(i)}
 invalidate()
}
canvas.onpointercancel=()=>{drag=null;invalidate()}
canvas.onpointerleave=()=>setHover(-1)
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.6,3);invalidate()},{passive:false})
tools.onclick=e=>{
 const action=e.target.closest('button')?.dataset.action
 if(action==='pause')pause(!paused)
 if(action==='reset')reset()
 if(['plus','minus'].includes(action)){zoom=clamp(zoom*(action==='plus'?1.22:1/1.22),.6,3);invalidate()}
}
async function init(){
 const data=await fetch('/portfolio.json').then(r=>r.json())
 projects=data.projects
 worlds=[{name:'Muneeb',xyz:[0,0,0],color:'#3268ff',min:21,size:.52,i:0,texture:texture('#305eff',0),show:true}]
 for(const [i,p] of projects.entries()){
  const r=i<4?0:i<12?1:2,angle=(i-[0,4,12][r])*tau/[4,8,11][r]+[.42,.12,.31][r]
  const radius=[1.66,2.94,4.33][r],color=tones[p.domain]
  worlds.push({name:p.short,data:p,xyz:[Math.cos(angle)*radius,Math.sin(angle)*radius,0],color,min:6,size:i<8?.195:.115+random()*.052,i:i+1,texture:texture(color,i+1),show:true,ring:[1,5,12,17].includes(i)})
  const el=linkEls[i];el.style.setProperty('--hue',color)
  el.onclick=e=>{if(!e.metaKey&&!e.ctrlKey){e.preventDefault();navigate(p)}}
  el.onpointerenter=()=>setHover(i+1);el.onpointerleave=()=>setHover(-1)
  el.onfocus=()=>setHover(i+1);el.onblur=()=>setHover(-1)
 }
 await document.fonts.ready
 input.oninput=filter;tools.hidden=false
 resize();pause(paused);readURL()
 window.onpopstate=readURL
 new ResizeObserver(resize).observe(scene)
}
init().catch(()=>{hint.textContent='Use the project list to open a dossier.'})

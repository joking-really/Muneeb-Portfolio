const $=(s,root=document)=>root.querySelector(s)
const all=(s,root=document)=>Array.from(root.querySelectorAll(s))
const menu=$('.hamburger'), nav=$('#nav')
function toggleMenu(open){
 nav.classList.toggle('open',open)
 menu.setAttribute('aria-expanded',String(open))
}
menu.onclick=()=>toggleMenu(!nav.classList.contains('open'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggleMenu(false);menu.focus()}})
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggleMenu(false)})
for(const b of all('[data-copy]')){
 const initial=b.innerHTML
 let reset
 b.onclick=async()=>{
  const value=b.dataset.copy==='url'?location.origin+location.pathname:b.dataset.copy
  try{await navigator.clipboard.writeText(value);b.textContent='Copied';clearTimeout(reset);reset=setTimeout(()=>b.innerHTML=initial,1700)}
  catch{window.prompt('Copy this text',value)}
 }
}
const filters=$('#filters')
if(filters){
 const search=$('input',filters), state=$('select',filters), modes=all('.modes button'), cats=all('.categories button')
 const cards=all('.gallery article'),params=new URLSearchParams(location.search)
 let cat=cats.find(btn=>btn.textContent===params.get('category'))||cats[0]
 search.value=params.get('q')||''
 state.value=params.get('status')||''
 if(!state.value)state.selectedIndex=0
 function view(list){
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===list)))
  $('.gallery').classList.toggle('rows',list)
 }
 function apply(){
  const words=search.value.toLowerCase().trim().split(/\s+/)
  cats.forEach(b=>b.setAttribute('aria-pressed',String(b===cat)))
  let count=0
  for(const c of cards){
   const match=words.every(w=>(c.textContent+' '+c.dataset.tech).toLowerCase().includes(w))
   c.hidden=!match||(cat!==cats[0]&&c.dataset.category!==cat.textContent)||(state.value&&c.dataset.state!==state.value)
   if(!c.hidden)count++
  }
  $('output').textContent=count+' project'+(count===1?'':'s')
  $('#empty').hidden=!!count
  const next=new URLSearchParams()
  if(cat!==cats[0])next.set('category',cat.textContent)
  if(state.value)next.set('status',state.value)
  if(search.value)next.set('q',search.value)
  history.replaceState(null,'',location.pathname+(next.size?'?'+next:''))
 }
 cats.forEach(b=>b.onclick=()=>{cat=b;apply()})
 modes.forEach((b,i)=>b.onclick=()=>view(i===1))
 $('#empty button').onclick=()=>{search.value='';state.value='';cat=cats[0];apply();search.focus()}
 search.oninput=state.onchange=apply
 filters.hidden=false
 apply()
}
const ask=$('.ask')
if(ask){
 const chat=$('#chat'), form=$('form',chat), input=$('input',form), log=$('.messages',chat)
 ask.hidden=false
 let knowledge, previous
 ask.onclick=()=>{chat.showModal();input.focus()}
 $('.chat-head button').onclick=()=>chat.close()
 chat.addEventListener('click',e=>{if(e.target===chat){
  const r=chat.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)chat.close()
 }})
 function say(text,user=false){
  const p=document.createElement('p')
  p.textContent=text
  if(user)p.className='user'
  log.append(p);log.scrollTop=log.scrollHeight
  return p
 }
 function link(p,label,path){
  const a=document.createElement('a')
  a.textContent=label+' ↗';a.href=path;p.append(a)
 }
 function answer(question,{projects,faq,profile}){
  const q=question.toLowerCase(),hits=regex=>regex.test(q)
  if(hits(/^(hi|hey|hello|salam|who are you|tell me about yourself|introduce yourself)[!.? ]*$/))return [faq[0][1],[['See his projects','/work/'],['Professional background','/about/']]]
  if(hits(/\b(github|repository|source code)\b/))return ['Muneeb publishes code on GitHub. You can also explore the structure of all 23 projects in the atlas.',[['GitHub',profile.github],['GuideLens code','https://github.com/joking-really/GuideLens'],['Project atlas','/atlas/']]]
  if(hits(/\b(axovion|consulting|services|client work|business owners)\b/)&&!hits(/crm/))return [faq[2][1],[['Work for businesses','/business/'],['Visit Axovion',profile.studio]]]
  if(hits(/\b(hire|hiring|job|internship|contact|email|available|availability|reach|linkedin|resume|cv|connect|collaborate|funding|partner)\b/)&&!hits(/google|gmail|agent/))
   return [faq[4][1],[['Email Muneeb','mailto:'+profile.email],['Résumé','/Muneeb-Ur-Rehman.pdf'],['LinkedIn',profile.linkedin]]]
  if(hits(/\b(who is muneeb|about muneeb|where|location|based|educat\w*|background|study|degree|lahore|workshop|teach\w*|training)\b/)&&!hits(/portal|project/))
   return [faq[0][1]+' He teaches at PTUT and has trained university officers at the HEC Regional Center.',[['Experience & education','/about/']]]
  const named=projects.find(p=>q.includes(p.short.toLowerCase())||q.includes(p.name.toLowerCase())||['docaudit','exampaperpro','pourify','marketintel','taxflow'].includes(p.name.split(/[: ]/)[0].toLowerCase())&&q.split(/[^a-z0-9]+/).includes(p.name.split(/[: ]/)[0].toLowerCase()))
  const words=q.replace(/[^a-z0-9+#. ]/g,' ').replace(/[.]+$/,'').split(/\s+/).filter(w=>w.length>1&&!/^(tell|me|about|muneeb|his|he|what|the|this|that|an|is|in|how|who|does|do|has|have|and|can|you|your|which|my|of|on|for|used|projects?|work|with|are|show|some|any|built|build|did|using|use|to|it|was|there|please|give|examples?|system|app|software)$/.test(w))
  const matches=projects.map(p=>{
   const fields=[p.short,p.name,p.stack.join(' '),p.domain,p.summary,p.design].map(s=>s.toLowerCase())
   return [p,words.reduce((n,w)=>n+fields.reduce((s,f,i)=>s+(f.includes(w)?[16,9,8,3,2,1][i]:0),0),0)]
  }).filter(([,score])=>score).sort((a,b)=>b[1]-a[1])
  let project=named||(/\b(it|its|that project)\b/.test(q)&&previous)||matches[0]?.[0]
  if(!named&&hits(/live|deployed|production|prototype|in development|how many/)){
   const status=hits(/prototype/)?'R&D Prototype':hits(/in development/)?'In Development':'Live'
   const group=projects.filter(p=>p.status===status)
   return [`The portfolio covers ${projects.length} projects. ${group.length} are marked “${status}”. ${group.slice(0,3).map(p=>p.short).join(', ')}${group.length>3?' and more':''}.`,[[`View all ${group.length}`,'/work/?status='+encodeURIComponent(status)]]]
  }
  if(!named&&!/\b(it|its|that project)\b/.test(q)&&hits(/technolog|languages|skills|tech stack|experience/))return [faq[3][1],[['Browse by technology','/work/']]]
  if(project){
   previous=project
   const detail=hits(/stack|technolog|language|built with/)?project.stack.join(', ')+'.':hits(/how|architect|works?/)?project.design:project.summary+' '+project.outcome
   const links=[[project.short,project.path]]
   if(!named)links.push(...matches.filter(([p,s])=>p!==project&&s>=matches[0][1]*.6).slice(0,2).map(([p])=>[p.short,p.path]))
   return [project.short+' ('+project.status+'). '+detail,links]
  }
  if(hits(/business|clients|axovion|automat/))return [faq[2][1],[['Axovion',profile.studio]]]
  if(hits(/projects?|portfolio|best|featured|work|built/))return [faq[1][1],[['Explore the projects','/work/'],['3D atlas','/atlas/']]]
  return ['I can help with the published projects, Muneeb’s background and ways to reach him. Try “What does GuideLens do?” or “Show Rust projects.”',[['About Muneeb','/about/']]]
 }
 async function submit(question){
  if(!question.trim()||input.disabled)return
  input.value=''; input.disabled=true
  $('.prompts').hidden=true
  say(question,true)
  const reply=say('Looking through the portfolio…')
  try{
   knowledge??=await fetch('/portfolio.json').then(r=>r.json())
   const [text,links]=answer(question,knowledge)
   let message=text
   if(form.dataset.online==='true'){
    try{
     const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,slug:previous?.slug}),signal:AbortSignal.timeout(10000)})
     if(res.ok){const data=await res.json();if(data.answer)message=data.answer}
    }catch{/* The local result still works when the provider is unavailable. */}
   }
   reply.textContent=message;links.forEach(([name,url])=>link(reply,name,url))
  }catch{reply.textContent='I couldn’t load the index. You can browse the complete portfolio here.';link(reply,'View projects','/work/')}
  finally{log.scrollTop=log.scrollHeight;input.disabled=false;if(chat.open)input.focus()}
 }
 form.onsubmit=e=>{e.preventDefault();submit(input.value.trim())}
 all('.prompts button').forEach(b=>b.onclick=()=>submit(b.textContent))
}

export const info = {
  name:'Muneeb Ur Rehman', email:'muneebptut@gmail.com', city:'Lahore, Pakistan',
  site: new URL(process.env.SITE_URL || 'https://muneebs-portfolio-alpha.vercel.app').origin,
  github:'https://github.com/joking-really', linkedin:'https://linkedin.com/in/muneeb-rehman-403369255',
  studio:'https://www.axovion.io/', youtube:'https://www.youtube.com/@axovionsi',
  demo:'https://youtu.be/x-D5DxyOj_k', guide:'https://joking-really.github.io/GuideLens/'
}
const paths = {
  out:'<path d="M5 19 19 5M5 5h14v14"/>',right:'<path d="M3 12h18m-7-7 7 7-7 7"/>',back:'<path d="M21 12H3m7-7-7 7 7 7"/>',down:'<path d="M12 3v18M5 14l7 7 7-7"/>',
  orbit:'<circle cx="12" cy="12" r="8.3"/><ellipse cx="12" cy="12" rx="12.1" ry="3.8" transform="rotate(-34 12 12)"/>',
  more:'<path d="M3 7h18M3 16h18"/>', close:'<path d="M5 5l14 14M19 5 5 19"/>', mail:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  play:'<path d="m7 4 13 8-13 8z"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3V3h13v1"/>',
  chat:'<path d="M11 3c0 5 3 9 9 9-6 0-9 4-9 9 0-5-3-9-9-9 6 0 9-4 9-9Z" fill="currentColor"/><path d="M20 1v6m-3-3h6"/>',
  send:'<path d="M12 21V3m-7 7 7-7 7 7"/>',pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  grid:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',list:'<path d="M3 5h18M3 12h18M3 19h18"/>',
  reset:'<path d="M4 9a8.5 8.5 0 1 1 0 6M4 3v6h6"/>',plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',pause:'<path d="M8 4v16m8-16v16" stroke-width="4"/>'
}
export function icon(k){return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[k]}</svg>`}
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const mark=`<svg viewBox="0 0 46 35" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="#264eff" d="M0 34 10 1h8l5 15L33 1h8l5 33H35l-2-17-11 16h-3l-5-16-4 17Z"/></svg>`
export const brand=`<a class="brand" href="/" aria-label="Muneeb Ur Rehman home">${mark}Muneeb<span>.</span></a>`
export const availability=`<div class="availability"><span><i></i>Available for work</span><span>${icon("pin")}Lahore, Pakistan</span></div>`
export function header(active){
 return `<a href="#main" class="skip">Skip to content</a>
 <header><div class="wrap top">${brand}<nav id="nav" aria-label="Main navigation">${[['/','Home'],['/work/','Projects'],['/atlas/','3D Atlas'],['/about/','About']].map(([url,name])=>`<a ${active===url?'aria-current="page"':''} href="${url}">${name}</a>`).join('')}</nav>
 <a class="btn ink small" href="${active==='/atlas/'?'/':''}#contact">Let’s talk ${icon('out')}</a>
 <button class="hamburger" aria-label="Menu" aria-expanded="false" aria-controls="nav">${icon('more')}${icon('close')}</button></div></header>`
}
export function portrait(){
 // CSS clipping aligns this existing portrait with the orbit drawing.
 return `<div class="portrait">
 <svg viewBox="0 0 680 620" role="img" aria-label="Muneeb Ur Rehman in a dark suit, framed by a blue planet and orbital paths" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <clipPath id="silhouette"><path d="M0 732V570Q32 535 132 466L155 411L169 406L181 389Q185 343 171 314L153 270L142 245L130 180Q127 154 134 123L148 103L164 70L191 44Q216 9 285 6L328 2Q347 0 374 14Q395 7 424 24Q475 51 472 104L455 110Q466 136 469 163L479 202L478 213L468 233Q463 243 471 262Q476 269 473 324L472 326Q480 360 476 400Q493 465 478 490Q464 523 382 511Q431 547 451 620L508 732Z"/></clipPath>
 <radialGradient id="blue" cx=".28" cy=".14" r=".88"><stop stop-color="#8bbcff"/><stop offset=".37" stop-color="#426fff"/><stop offset=".8" stop-color="#224aff"/><stop offset="1" stop-color="#152bda"/></radialGradient>
 <radialGradient id="chrome" cx=".28" cy=".17" r=".84"><stop stop-color="white"/><stop offset=".36" stop-color="#e8edff"/><stop offset=".6" stop-color="#7082b7"/><stop offset=".82" stop-color="#0e1938"/><stop offset="1" stop-color="#576898"/></radialGradient>
 <pattern id="print" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#fff" opacity=".26"/></pattern>

 </defs>
 <g fill="none" stroke="#98a1b7" stroke-width="1"><circle cx="345" cy="329" r="275" stroke-dasharray="2 6"/><path d="M108 87h18m-9-9v18m467 409h18m-9-9v18M65 409h15m-7-7v14M527 56h14m-7-7v14"/></g>
 <circle cx="345" cy="329" r="246" fill="url(#blue)"/><circle cx="345" cy="329" r="246" fill="url(#print)"/>
 <g fill="none"><path transform="rotate(-23 345 329)" d="M5 329a340 116 0 1 1 680 0" stroke="#1e2b49" stroke-width="1.15"/>
 <ellipse cx="345" cy="329" rx="313" ry="116" transform="rotate(32 345 329)" stroke="#4d6dee" stroke-width="1"/></g>
 <path transform="translate(66 19) scale(.822)" d="M1 569Q-24 603-27 732H6V565Z" fill="#0a0a0a"/><image href="/assets/muneeb.webp" x="0" y="0" width="662" height="732" transform="translate(66 19) scale(.822)" clip-path="url(#silhouette)"/>
 <g transform="rotate(-23 345 329)" fill="none">
 <path d="M5 329a340 91 0 0 0 680 0" stroke="#15265c" stroke-width="1.4"/>
 <path d="M5 329a340 91 0 0 0 680 0" stroke="#fff" stroke-width="1.35" stroke-dasharray="351 500" stroke-dashoffset="-167"/>
 <circle cx="237" cy="415" r="12.5" fill="url(#blue)"/>
 <circle cx="654" cy="281" r="20" fill="url(#blue)"/>
 </g>
 <g transform="rotate(32 345 329)"><circle cx="52" cy="288" r="15" fill="url(#chrome)"/><circle cx="642" cy="365" r="8" fill="url(#chrome)"/></g>
 <path fill="#244eff" d="M560 94q0 26 26 26-26 0-26 26 0-26-26-26 26 0 26-26ZM52 285q0 13 13 13-13 0-13 13 0-13-13-13 13 0 13-13Z"/>
 </svg></div>`
}
export const mail=subject=>`mailto:${info.email}?subject=${encodeURIComponent(subject)}`
export const footer=`<footer id="contact"><div class="wrap"><div class="contact">
 <div><div class="kicker">Get in touch</div><h2>Let’s talk<span>.</span></h2><a class="email" href="mailto:${info.email}">${info.email}</a><button class="copy" data-copy="${info.email}" aria-label="Copy email address">${icon('copy')}</button></div>
 <div class="intents">${[['Hiring & internships','Engineering opportunity'],['Build a product or automate a workflow','Project inquiry'],['Funding & partnerships','Funding or partnership'],['Book an AI workshop','Applied AI training']].map(([label,topic])=>`<a href="${mail(topic)}">${label} ${icon('out')}</a>`).join('')}</div>
 </div><div class="foot"><span>© 2026 Muneeb Ur Rehman</span><div>${[['GitHub',info.github],['LinkedIn',info.linkedin],['YouTube',info.youtube],['Axovion',info.studio],['For AI agents','/llms.txt']].map(([n,h])=>`<a href="${h}">${n} ${icon('out')}</a>`).join('')}</div></div></div></footer>`
export function chat(remote){
 return `<button class="ask" aria-label="Ask about Muneeb" title="Ask about Muneeb" aria-haspopup="dialog" hidden>${icon('chat')}<span>Ask about me</span></button>
 <dialog id="chat" aria-labelledby="chat-heading"><div class="chat-head"><div>${icon('chat')}<b id="chat-heading">Portfolio assistant</b></div><button aria-label="Close chat">${icon('close')}</button></div>
 <div class="messages" role="log" aria-live="polite"><p>Ask about Muneeb’s work, skills or availability. I’ll point you to the relevant projects.</p>
 <div class="prompts">${['Which projects are live?','What is GuideLens?','Can I hire Muneeb?'].map(q=>`<button>${q}</button>`).join('')}</div></div>
 <form data-online="${remote}"><input type="text" name="question" placeholder="Ask a question…" aria-label="Ask a question" maxlength="400" required autocomplete="off"><button aria-label="Send question">${icon('send')}</button></form><small>${remote?'AI replies may be inaccurate. Avoid private information.':'Answers from this portfolio · Runs in your browser'}</small></dialog>`
}
